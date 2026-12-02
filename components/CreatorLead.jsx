"use client";
// Étape finale du parcours « Devenir créateur » (page /createurs) : argumentaire de gains, formulaire de demande (prénom, nom, e-mail, pays,
// téléphone) et écran de confirmation. Le parcours (CreatorOnboarding.jsx) appelle useLeadForm() une fois et affiche ces blocs aux écrans 8 et 9.
// La demande part vers la route /api/createurs (lib/createurs-lead.js), qui prévient Tim par e-mail ; si l'envoi échoue, la personne
// peut écrire elle-même à la boîte de contact avec un e-mail déjà rempli. Les vérifications sont celles de lib/createurs-form.js (aussi
// refaites côté serveur). Textes en quatre langues dans lib/createurs-form-copy.js, chiffres calculés dans lib/createurs-onboarding.js.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { COUNTRIES, LEAD_MIN_MS, OTHER, PINNED, consentRegion, defaultCountry, dialOf, fallbackMailto, phoneExample, splitInternational, suggestEmail, validateLead } from "../lib/createurs-form.js";
import { CONTACT, fmtNum } from "../lib/createurs-onboarding.js";
import s from "./CreatorOnboarding.module.css";

const NB = "\u00a0";
const cx = (...a) => a.filter(Boolean).join(" ");
const FIELDS = ["prenom", "nom", "email", "pays", "tel", "consent"];
const EMPTY = { prenom: "", nom: "", email: "", pays: "", tel: "", consent: false, site: "" };

const Ico = ({ size = 20, w = 1.8, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const LeadSpinner = () => <span className={s.spin} aria-hidden="true" />;

// ---------- État du formulaire ----------
// answers : { team, goal, style, pay } (les quatre réponses du parcours, jointes à la demande). onDone : appelé une fois la demande envoyée.
export function useLeadForm({ lang, geo, f, answers, onDone }) {
  const [v, setV] = useState(() => ({ ...EMPTY, pays: defaultCountry({ geo, lang }) }));
  const [touched, setTouched] = useState({});
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | sending | done
  const [fail, setFail] = useState(""); // "" | net | rate | mail | fast | send
  const [sent, setSent] = useState(null);
  const vRef = useRef(v);
  vRef.current = v;
  const statusRef = useRef(status);
  statusRef.current = status;
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const t0 = useRef(0);
  const paysTouched = useRef(false);
  const refs = useRef({});
  const failRef = useRef(null);

  // À l'arrivée sur l'écran : le chrono du délai minimal démarre, et le pays se règle sur la langue du navigateur si l'hébergeur n'en a pas donné.
  const begin = useCallback(() => {
    t0.current = Date.now();
    if (paysTouched.current || geo) return;
    let nav = "";
    try { nav = navigator.language || (navigator.languages && navigator.languages[0]) || ""; } catch {}
    const iso = defaultCountry({ geo, nav, lang });
    setV((x) => (x.pays === iso ? x : { ...x, pays: iso }));
  }, [geo, lang]);

  const set = useCallback((field, value) => {
    if (field === "pays") paysTouched.current = true;
    setV((x) => ({ ...x, [field]: value }));
  }, []);

  const blur = useCallback((field) => {
    setTouched((t) => (t[field] ? t : { ...t, [field]: true }));
    if (field === "tel") {
      // Numéro tapé au format international d'un autre pays que celui de la liste : la liste suit.
      const cur = vRef.current;
      const m = splitInternational(cur.tel, cur.pays);
      if (m && m.iso !== cur.pays) {
        paysTouched.current = true;
        setV((x) => ({ ...x, pays: m.iso }));
      }
    }
  }, []);

  const check = useMemo(() => validateLead(v), [v]);
  const code = (field) => {
    const c = check.errors[field];
    if (!c) return "";
    const typed = field === "consent" || field === "pays" ? false : String(v[field] || "").trim() !== "";
    return attempted || (touched[field] && typed) ? c : "";
  };
  const invalid = (field) => !!code(field);
  const text = (field) => {
    const c = code(field);
    if (!c) return "";
    const table = f.errors[field] || {};
    const m = table[c === "empty" ? "required" : c] ?? table.format ?? table.required ?? "";
    return typeof m === "function" ? m(phoneExample(v.pays)) : m;
  };
  const suggestion = touched.email && !check.errors.email ? suggestEmail(v.email) : "";

  const submit = useCallback(async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (statusRef.current === "sending") return;
    const cur = vRef.current;
    const chk = validateLead(cur);
    setAttempted(true);
    if (!chk.ok) {
      const first = FIELDS.find((k) => chk.errors[k]);
      // Les messages s'affichent d'abord ; le focus va ensuite sur le premier champ à corriger (le navigateur le fait défiler dans la vue).
      setTimeout(() => { const el = refs.current[first]; if (el && el.focus) el.focus(); }, 30);
      return;
    }
    setStatus("sending");
    statusRef.current = "sending";
    setFail("");
    let problem = "";
    try {
      // Sous le délai minimal (remplissage automatique du navigateur, par exemple), on attend un instant plutôt que d'être refusé.
      const wait = LEAD_MIN_MS + 200 - (Date.now() - t0.current);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      const a = answersRef.current || {};
      const res = await fetch("/api/createurs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prenom: cur.prenom, nom: cur.nom, email: cur.email, pays: cur.pays, tel: cur.tel, consent: cur.consent === true,
          site: cur.site, elapsed: Date.now() - t0.current, lang,
          answers: { team: a.team || "", goal: a.goal || 0, style: a.style || "", pay: a.pay || "" },
          consentText: f.form.consent(consentRegion(cur.pays)),
        }),
      });
      let data = null;
      try { data = await res.json(); } catch {}
      if (res.ok && data && data.ok) {
        setSent({ prenom: chk.clean.prenom, email: chk.clean.email, e164: chk.clean.e164 || "" });
        setStatus("done");
        statusRef.current = "done";
        if (doneRef.current) doneRef.current();
        return;
      }
      const k = data && data.error;
      problem = k === "rate" || k === "mail" || k === "fast" ? k : "send";
    } catch {
      problem = "net";
    }
    setFail(problem);
    setStatus("idle");
    statusRef.current = "idle";
  }, [lang, f]);

  // Un échec : le message (avec le lien de secours) vient dans la vue et reçoit le focus.
  useEffect(() => {
    if (!fail) return;
    const el = failRef.current;
    if (!el) return;
    let calm = false;
    try { calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch {}
    if (el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    if (el.focus) el.focus({ preventScroll: true });
  }, [fail]);

  const a = answers || {};
  const mailto = fail
    ? fallbackMailto(CONTACT, { prenom: v.prenom, nom: v.nom, email: v.email, tel: v.tel, pays: v.pays, team: a.team, goal: a.goal, style: a.style, pay: a.pay })
    : "";
  return { v, set, blur, text, invalid, suggestion, status, fail, sent, submit, begin, refs, failRef, mailto };
}

// Liste des pays dans la langue de la page : États-Unis, Espagne, France, Brésil en tête, puis l'ordre alphabétique, puis « Autre pays ».
function countryOptions(lang, other) {
  let dn = null;
  try { dn = new Intl.DisplayNames([lang], { type: "region" }); } catch {}
  const label = (iso) => { try { return (dn && dn.of(iso)) || iso; } catch { return iso; } };
  const all = COUNTRIES.map((c) => ({ iso: c.iso, label: label(c.iso) }));
  const head = PINNED.map((iso) => all.find((o) => o.iso === iso)).filter(Boolean);
  const rest = all.filter((o) => !PINNED.includes(o.iso)).sort((a, b) => a.label.localeCompare(b.label, lang));
  return [...head, ...rest, { iso: OTHER, label: other }];
}

// ---------- Argumentaire : ce que le code peut rapporter ----------
// Calcul pur : 4,00 € par abonné Pro et par mois (commission du programme). Trois exemples fixes, plus la ligne de l'objectif choisi à la Q2.
// Ce sont des exemples de calcul, dits comme tels : aucune promesse de revenus.
export function LeadGain({ f, plan, goal, subs }) {
  const money = (n) => f.eur(fmtNum(n, f.locale, n % 1 ? 2 : 0));
  const rows = useMemo(() => {
    const ns = [...new Set([10, 50, 100, subs])].sort((a, b) => a - b);
    const list = ns.map((n) => ({ n, goal: n === subs, amount: n === subs ? goal : n * plan.perSub }));
    const max = Math.max(...list.map((r) => r.amount));
    return list.map((r) => ({ ...r, w: Math.max(4, Math.round((r.amount / max) * 100)) }));
  }, [plan.perSub, goal, subs]);
  return (
    <section className={s.gain} aria-labelledby="cr-gain-h">
      <h2 id="cr-gain-h" className={s.gHead}>{f.gain.head}</h2>
      <div className={s.gTop}>
        <span className={s.gBig}>{f.eur(fmtNum(plan.perSub, f.locale, 2))}</span>
        <span className={s.gPer}>{f.gain.perSub}</span>
      </div>
      <ul className={s.ladder}>
        {rows.map((r) => (
          <li key={r.n} className={s.lad} data-goal={r.goal ? "1" : "0"}>
            <span className={s.ladN}>
              <span>{f.gain.rowSubs(`${r.goal ? `≈${NB}` : ""}${fmtNum(r.n, f.locale)}`)}</span>
              {r.goal ? <>{" "}<span className={s.ladTag}>{f.gain.rowGoal}</span></> : null}
            </span>{" "}
            <span className={s.ladV}>{f.gain.perMonth(money(r.amount))}</span>
            <span className={s.ladBar} aria-hidden="true"><span className={s.ladFill} style={{ width: `${r.w}%` }} /></span>
          </li>
        ))}
      </ul>
      <div className={s.gLife}>
        <Ico size={18} w={2.2}><path d="M12 3v18" /><path d="M16.5 7.5c-.8-1.1-2.3-1.7-4.5-1.7-2.6 0-4 1.1-4 2.7 0 4 9 1.8 9 6 0 1.7-1.7 2.9-4.5 2.9-2.2 0-3.8-.7-4.8-2" /></Ico>
        <span>{f.gain.lifetime(money(plan.perLifetime))}</span>
      </div>
      <p className={s.gNote}>{f.gain.note(f.eur(fmtNum(plan.perSub, f.locale, 2)))}</p>
    </section>
  );
}

// Trois raisons de rejoindre, liées aux réponses de la personne (son style, son moyen de paiement). Mêmes puces que l'écran du potentiel.
export function LeadWhy({ f, style, pay }) {
  return (
    <div className={s.facts}>
      <div className={s.fact}>
        <span className={s.fico}><Ico><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></Ico></span>
        <span><strong>{f.why.ready.title}</strong> {f.why.ready.text(style)}</span>
      </div>
      <div className={s.fact}>
        <span className={s.fico}><Ico><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.2" /></Ico></span>
        <span><strong>{f.why.audience.title}</strong> {f.why.audience.text}</span>
      </div>
      <div className={s.fact}>
        <span className={s.fico}><Ico><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18" /><path d="M16.5 15h.01" /></Ico></span>
        <span><strong>{f.why.paid.title}</strong> {f.why.paid.text(pay)}</span>
      </div>
    </div>
  );
}

// ---------- Formulaire ----------
export function LeadForm({ lf, f, lang, privacyHref }) {
  const { v, set, blur, text, invalid, suggestion, fail, mailto, refs, failRef } = lf;
  const options = useMemo(() => countryOptions(lang, f.form.other), [lang, f.form.other]);
  const dial = dialOf(v.pays);
  const region = consentRegion(v.pays);
  const reg = (k) => (el) => { refs.current[k] = el; };
  const bad = (k) => (invalid(k) ? "true" : undefined);
  const ids = (k, ...more) => [text(k) ? `cr-${k}-e` : "", ...more].filter(Boolean).join(" ") || undefined;
  const err = (k) => {
    const t = text(k);
    return t ? (
      <p id={`cr-${k}-e`} className={s.err}>
        <Ico size={16} w={2.2}><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5" /><path d="M12 16.2h.01" /></Ico>
        <span>{t}</span>
      </p>
    ) : null;
  };
  return (
    <form id="cr-lead" className={cx(s.card, s.form)} onSubmit={lf.submit} noValidate>
      <h2 className={s.formHead}>{f.form.head}</h2>
      <div className={s.row2}>
        <div className={s.fld}>
          <label className={s.lbl} htmlFor="cr-prenom">{f.form.first}</label>
          <input id="cr-prenom" ref={reg("prenom")} className={s.inp} type="text" name="given-name" autoComplete="given-name" autoCapitalize="words" maxLength={60} enterKeyHint="next"
            placeholder={f.form.ph.first} value={v.prenom} aria-invalid={bad("prenom")} aria-describedby={ids("prenom")} onChange={(e) => set("prenom", e.target.value)} onBlur={() => blur("prenom")} />
          {err("prenom")}
        </div>
        <div className={s.fld}>
          <label className={s.lbl} htmlFor="cr-nom">{f.form.last}</label>
          <input id="cr-nom" ref={reg("nom")} className={s.inp} type="text" name="family-name" autoComplete="family-name" autoCapitalize="words" maxLength={60} enterKeyHint="next"
            placeholder={f.form.ph.last} value={v.nom} aria-invalid={bad("nom")} aria-describedby={ids("nom")} onChange={(e) => set("nom", e.target.value)} onBlur={() => blur("nom")} />
          {err("nom")}
        </div>
      </div>

      <div className={s.fld}>
        <label className={s.lbl} htmlFor="cr-email">{f.form.email}</label>
        <input id="cr-email" ref={reg("email")} className={s.inp} type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={254} enterKeyHint="next"
          placeholder={f.form.ph.email} value={v.email} aria-invalid={bad("email")} aria-describedby={ids("email", suggestion ? "cr-email-s" : "")} onChange={(e) => set("email", e.target.value)} onBlur={() => blur("email")} />
        {err("email")}
        {suggestion ? (
          <p id="cr-email-s" className={s.help}>
            <span>{f.form.suggest(suggestion)}</span>{" "}
            <button type="button" className={s.linkBtn} onClick={() => set("email", suggestion)}>{f.form.suggestUse}</button>
          </p>
        ) : null}
      </div>

      <div className={s.fld}>
        <label className={s.lbl} htmlFor="cr-pays">{f.form.country}</label>
        <div className={s.selWrap}>
          <select id="cr-pays" ref={reg("pays")} className={cx(s.inp, s.sel)} name="country" autoComplete="country" value={v.pays} aria-invalid={bad("pays")} aria-describedby={ids("pays")}
            onChange={(e) => set("pays", e.target.value)} onBlur={() => blur("pays")}>
            {options.map((o) => <option key={o.iso} value={o.iso}>{o.label}</option>)}
          </select>
        </div>
        {err("pays")}
      </div>

      <div className={s.fld}>
        <label className={s.lbl} htmlFor="cr-tel">{f.form.phone}</label>
        <div className={s.telRow}>
          {dial ? <span className={s.telPre} aria-hidden="true">+{dial}</span> : null}
          <input id="cr-tel" ref={reg("tel")} className={cx(s.inp, s.telInp)} type="tel" name="tel" autoComplete="tel-national" inputMode="tel" maxLength={40} enterKeyHint="done"
            placeholder={phoneExample(v.pays)} value={v.tel} aria-invalid={bad("tel")} aria-describedby={ids("tel", "cr-tel-h", dial ? "cr-tel-d" : "")} onChange={(e) => set("tel", e.target.value)} onBlur={() => blur("tel")} />
        </div>
        {dial ? <span id="cr-tel-d" className={s.sr}>{f.form.dial(`+${dial}`)}</span> : null}
        {err("tel")}
        <p id="cr-tel-h" className={s.help}>{f.form.phoneHelp}</p>
      </div>

      <div className={s.consentBox}>
        <label className={cx(s.consent, invalid("consent") && s.consentBad)} htmlFor="cr-consent">
          <input id="cr-consent" ref={reg("consent")} className={s.cb} type="checkbox" checked={v.consent} aria-invalid={bad("consent")} aria-describedby={ids("consent")}
            onChange={(e) => set("consent", e.target.checked)} onBlur={() => blur("consent")} />
          <span>{f.form.consent(region)}</span>
        </label>
        <Link className={s.privacy} href={privacyHref} prefetch={false} target="_blank" rel="noopener noreferrer">{f.form.privacy}</Link>
        {err("consent")}
      </div>

      {/* Champ piège : invisible pour les personnes, rempli par certains robots. */}
      <div className={s.hp} aria-hidden="true">
        <label>Site<input type="text" name="site" tabIndex={-1} autoComplete="off" value={v.site} onChange={(e) => set("site", e.target.value)} /></label>
      </div>

      {fail ? (
        <div className={s.fail} role="alert" tabIndex={-1} ref={failRef}>
          <p>{f.fail[fail]}</p>
          {fail !== "fast" ? <a className={cx(s.btn2, s.failBtn)} href={mailto}>{f.fail.mailto}</a> : null}
        </div>
      ) : null}
    </form>
  );
}

// ---------- Confirmation ----------
// Écran 9 : la demande est partie. Rappel de ce qui a été envoyé, puis ce qui se passe ensuite (sans promesse de délai ni de résultat).
export function LeadDone({ f, sent, answers, h1 }) {
  const a = answers || {};
  const rows = [
    [f.done.labels.team, a.team],
    [f.done.labels.goal, a.goal ? f.gain.perMonth(f.eur(fmtNum(a.goal, f.locale))) : ""],
    [f.done.labels.style, a.style],
    [f.done.labels.pay, a.pay],
    [f.done.labels.phone, sent && sent.e164],
  ].filter(([, val]) => val);
  return (
    <>
      <div className={s.doneMark} aria-hidden="true"><Ico size={30} w={3}><path d="M5 12.5l4.5 4.5L19 7.5" /></Ico></div>
      <div className={s.intro}>
        <span className={s.eyebrow}>{f.done.eyebrow}</span>
        <h1 className={s.h1} ref={h1} tabIndex={-1}>{f.done.title(sent ? sent.prenom : "")}</h1>
        <p className={s.sub}>{f.done.sub(sent ? sent.email : "")}</p>
      </div>
      <div className={cx(s.card, s.sum)}>
        <span className={s.howTitle}>{f.done.recap}</span>
        {rows.map(([k, val]) => (
          <div key={k} className={s.sumRow}><span className={s.sumK}>{k}</span><span className={s.sumV}>{val}</span></div>
        ))}
      </div>
      <div className={cx(s.card, s.how)}>
        <span className={s.howTitle}>{f.done.next}</span>
        {f.done.steps.map((txt, i) => (
          <div key={i} className={s.howRow}><span className={s.num}>{i + 1}</span><span>{txt}</span></div>
        ))}
      </div>
    </>
  );
}
