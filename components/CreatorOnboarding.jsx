"use client";
// Parcours « Devenir créateur » (page /createurs), porté de la maquette Claude Design du 02/12/2026 (d'après la vidéo de TrendSaaS.ai) :
// Q1 équipe, Q2 objectif en euros, Q3 style de jeu, Q4 moyen de paiement, potentiel de gains, recherche avec chrono d'attente (les quatre réponses se valident une à une), matchs d'exemple,
// puis la demande d'accès (écran 8 : argumentaire de gains, prénom, nom, e-mail, pays, téléphone) et sa confirmation (écran 9).
// Plein écran par-dessus le site (comme les fenêtres d'accueil : piège à focus, défilement de la page bloqué), thème clair par défaut ;
// ?theme=sombre et ?attente=<secondes> (2 à 60) servent à tester. Rien n'est enregistré dans la base : la demande part par e-mail vers la boîte
// de contact (route /api/createurs, voir CreatorLead.jsx et lib/createurs-lead.js). Textes dans lib/createurs-copy.js (parcours) et
// lib/createurs-form-copy.js (écrans 8 et 9, en quatre langues), calculs dans lib/createurs-onboarding.js.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useL } from "./LangProvider";
import { useFocusTrap } from "./useFocusTrap";
import { copyFor } from "../lib/createurs-copy.js";
import { formCopyFor } from "../lib/createurs-form-copy.js";
import {
  GOAL_CHIPS, GOAL_MAX, GOAL_MIN, GOAL_STEP, LOAD_HOLD_MS, WAIT_DEFAULT, buildMatches, clampGoal, clampWait, clockParts, filterTeams,
  fmtNum, loadState, loadValues, perDay, phaseOf, revenueFor, sampleHook, subscribersFor, tierOf,
} from "../lib/createurs-onboarding.js";
import { LeadDone, LeadForm, LeadGain, LeadSpinner, LeadWhy, useLeadForm } from "./CreatorLead";
import s from "./CreatorOnboarding.module.css";

const NB = " ";
const cx = (...a) => a.filter(Boolean).join(" ");
const INITIAL = { step: 1, league: "NBA", q: "", team: "", goal: 1000, poste: "", pay: "", tab: "team", gen: 1, progress: 0, left: 0, enter: false };

// ---------- Petites icônes (SVG en ligne, mêmes tracés que la maquette) ----------
const Ico = ({ size = 20, w = 1.8, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Check = ({ size = 12, w = 3.4 }) => <Ico size={size} w={w}><path d="M5 12.5l4.5 4.5L19 7.5" /></Ico>;
const Arrow = () => <Ico size={20} w={2.4}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></Ico>;
const Star = ({ size = 15 }) => <Ico size={size} w={2}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z" /></Ico>;
const Play = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5z" /></svg>
);

// Image qui revient à l'initiale si le fichier ne se charge pas (hors-ligne, CDN indisponible) : jamais d'icône d'image cassée.
function useLogo(src) {
  const [bad, setBad] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const i = ref.current;
    if (i && i.complete && i.naturalWidth === 0) setBad(true); // erreur survenue avant l'hydratation
  }, []);
  return { src: src && !bad ? src : null, ref, onError: () => setBad(true) };
}

// Pastille d'équipe : le vrai logo (mêmes fichiers que le reste du site) sur fond blanc, sinon le code sur fond orange.
function Badge({ t, small }) {
  const lg = useLogo(t.logo);
  return (
    <span className={cx(s.badge, small && s.badgeSm, lg.src && s.badgeLogo)}>
      {lg.src ? <img ref={lg.ref} className={s.bimg} src={lg.src} alt="" loading="lazy" decoding="async" onError={lg.onError} /> : <span className={s.bcode}>{t.abbr}</span>}
    </span>
  );
}

// Tuile d'un moyen de paiement : le fichier officiel s'il a été fourni (public/pay/), sinon l'initiale sur fond orange.
function PayMark({ p }) {
  const lg = useLogo(p.logo);
  return (
    <span className={cx(s.mono, lg.src && s.monoLogo)}>
      {lg.src ? <img ref={lg.ref} className={s.bimg} src={lg.src} alt="" decoding="async" onError={lg.onError} /> : <span>{p.letter}</span>}
    </span>
  );
}

// Valeur de la ligne « Paiement » de l'écran de recherche : le logo officiel dans une pastille blanche s'il existe (assez large pour
// respecter la taille minimale de Revolut, 80 px), sinon le nom en texte. Le nom reste lu par les lecteurs d'écran.
function PayValue({ p, text }) {
  const lg = useLogo(p.logo);
  if (!lg.src) return text;
  return (
    <>
      <span className={s.plogo}><img ref={lg.ref} className={s.plimg} src={lg.src} alt="" decoding="async" onError={lg.onError} /></span>
      <span className={s.sr}>{text}</span>
    </>
  );
}

const Names = ({ t }) => (
  <span className={s.tname}>
    {t.city ? <span className={s.tcity}>{t.city}</span> : null}
    <span className={s.tnick}>{t.nick}</span>
  </span>
);

// Maillot numéroté d'un poste (écran du style, écran de recherche).
const Jersey = ({ num }) => (
  <span className={s.jer} aria-hidden="true">
    <svg width="44" height="44" viewBox="0 0 44 44"><path d="M12 3H17C17 8 19 12 22 12S27 8 27 3H32C32 12 36 13 36 19L37 41H7L8 19C8 13 12 12 12 3Z" /></svg>
    <span className={s.jn}>{num}</span>
  </span>
);

// Ligne de l'écran de recherche : une réponse de la personne (ou une étape fixe) avec son visuel ; elle se valide pendant l'attente.
function LoadRow({ state, label, doing, value, word, rowRef, children }) {
  return (
    <li ref={rowRef} className={s.lrow} data-state={state}>
      <span className={s.lvis} aria-hidden="true">{children}</span>
      <span className={s.lbody}>
        <span className={cx(s.lcap, state === "active" && s.lcapOn)}>{state === "active" ? doing : label}</span>
        <span className={s.lval}>{value}</span>
      </span>
      <span className={cx(s.dot, state === "done" && s.dotDone, state === "active" && s.dotActive)} aria-hidden="true"><Check /></span>
      <span className={s.sr}>{word}</span>
    </li>
  );
}

export default function CreatorOnboarding({ nba, euro, payments, plan, geo = "" }) {
  const L = useL();
  const c = copyFor(L.lang);
  const [st, setSt] = useState(INITIAL);
  const [theme, setTheme] = useState("clair");
  const [wait, setWait] = useState(WAIT_DEFAULT);
  const frame = useRef(null);
  const main = useRef(null);
  const h1 = useRef(null);
  const first = useRef(true);
  const rowRefs = useRef([]);
  useFocusTrap(frame, true, null);
  const patch = useCallback((p) => setSt((x) => ({ ...x, ...p })), []);

  // Réglages de test dans l'adresse.
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get("theme") === "sombre") setTheme("sombre");
      if (q.get("attente")) setWait(clampWait(q.get("attente")));
    } catch {}
  }, []);

  // La page du site derrière ne défile pas pendant le parcours.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Attente (8 secondes, réglable), puis « Terminé » un instant, puis les matchs.
  useEffect(() => {
    if (st.step !== 6) return;
    const secs = wait;
    const t0 = Date.now();
    const id = setInterval(() => {
      const ms = Date.now() - t0;
      if (ms >= secs * 1000 + LOAD_HOLD_MS) {
        clearInterval(id);
        setSt((p) => ({ ...p, step: 7, progress: 100, left: 0, enter: true }));
      } else {
        const x = Math.min(1, ms / (secs * 1000));
        setSt((p) => ({ ...p, progress: x * 100, left: Math.max(0, secs * (1 - x)) }));
      }
    }, 120);
    return () => clearInterval(id);
  }, [st.step, wait]);

  // L'animation d'arrivée d'un écran ne dure que quelques instants.
  useEffect(() => {
    if (!st.enter) return;
    const t = setTimeout(() => setSt((p) => ({ ...p, enter: false })), 900);
    return () => clearTimeout(t);
  }, [st.enter, st.step]);

  // À chaque nouvel écran : retour en haut, et le titre reçoit le focus (lecteurs d'écran).
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (main.current) main.current.scrollTop = 0;
    h1.current?.focus({ preventScroll: true });
  }, [st.step]);

  const teams = useMemo(() => [...nba, ...euro], [nba, euro]);
  const team = teams.find((t) => t.key === st.team) || null;
  const style = c.styles.find((a) => a.id === st.poste) || null;
  const pay = payments.find((p) => p.id === st.pay) || null;
  const goal = clampGoal(st.goal);
  const subs = subscribersFor(goal, plan.perSub);
  const step = st.step;
  // Écrans 8 et 9 (demande d'accès) : textes dans la langue de la page, état du formulaire gardé ici pour survivre à un retour à l'écran 7.
  const f = formCopyFor(L.lang);
  const answers = { team: team ? team.name : "", goal, style: style ? style.title : "", pay: pay ? pay.name : "" };
  const lf = useLeadForm({ lang: L.lang, geo, f, answers, onDone: () => patch({ step: 9, enter: true }) });
  useEffect(() => {
    if (st.step === 8) lf.begin(); // le délai minimal avant l'envoi (anti-robots) démarre à l'arrivée sur l'écran
  }, [st.step, lf.begin]);
  const can = step === 1 ? !!team : step === 3 ? !!style : step === 4 ? !!pay : step <= 5;
  const shown = useMemo(() => filterTeams(teams, st.league, st.q), [teams, st.league, st.q]);
  const res = useMemo(
    () => (step === 7 && team && style ? buildMatches({ team, teams, style, gen: st.gen, copy: c.res }) : { mine: [], others: [] }),
    [step, team, style, teams, st.gen, c]
  );

  const go = (n) => patch({ step: n, enter: true });
  const next = () => {
    if (step === 5) patch({ step: 6, enter: true, progress: 0, left: wait });
    else if (step < 5 && can) go(step + 1);
  };
  const back = () => {
    if (step === 8) go(7);
    else if (step === 7) go(5);
    else if (step > 1 && step <= 5) go(step - 1);
  };
  const regenerate = () => patch({ step: 6, enter: true, progress: 0, left: wait, gen: st.gen + 1 });

  const nextLabel = step === 1 ? c.q1.next(team) : step === 2 ? c.q2.next : step === 3 ? c.q3.next(style) : step === 4 ? c.q4.next(pay) : c.final.next;
  const pct = Math.round(st.progress);
  const clock = clockParts(st.left);
  const tier = c.tiers[tierOf(goal)];
  const money2 = (n) => c.eur(fmtNum(n, c.locale, 2));
  const moneyAuto = (n) => c.eur(fmtNum(n, c.locale, n % 1 ? 2 : 0));
  const ring = 2 * Math.PI * 29;
  // Écran de recherche : ligne en cours, phase du texte de progression, valeurs affichées (les quatre réponses de la personne).
  const phase = phaseOf(pct);
  const activeIdx = step === 6 ? c.load.rows.findIndex((_, i) => loadState(pct, i) === "active") : -1;
  const activeRow = activeIdx >= 0 ? c.load.rows[activeIdx] : null;
  const loadVals = step === 6 && team && style && pay ? loadValues(c, { team, goal, style, pay }) : [];
  useEffect(() => {
    // Sur un écran peu haut, la ligne en cours reste visible (défilement doux, sauf si la personne demande moins d'animations).
    if (activeIdx < 0) return;
    let calm = false;
    try { calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch {}
    rowRefs.current[activeIdx]?.scrollIntoView?.({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [activeIdx]);

  return (
    <div className={s.stage} lang={c.lang} data-theme={theme} data-anim={st.enter ? "on" : "off"}>
      <div className={s.frame} ref={frame} tabIndex={-1} role="dialog" aria-modal="true" aria-label={c.dialog}>
        <div className={s.glow} aria-hidden="true" />
        <svg className={s.arcs} viewBox="0 0 390 260" fill="none" aria-hidden="true">
          <circle className={s.arc} cx="372" cy="-24" r="170" />
          <circle className={s.arc} cx="372" cy="-24" r="124" />
          <circle className={s.arc} cx="372" cy="-24" r="78" />
        </svg>

        <header className={s.head}>
          <div className={s.headRow}>
            <div className={s.headSide}>
              {step >= 2 && step !== 6 && step !== 9 ? (
                <button type="button" className={s.back} aria-label={c.back} onClick={back}>
                  <Ico size={20} w={2.2}><path d="M15 5l-7 7 7 7" /></Ico>
                </button>
              ) : null}
            </div>
            <Link href={L.href("/")} prefetch={false} className={s.brand} aria-label="Basketlog">
              <Ico size={24}><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2v20" /><path d="M5.2 5c3.4 3.4 3.4 10.6 0 14M18.8 5c-3.4 3.4-3.4 10.6 0 14" /></Ico>
              <span className={s.wm}>Basketlog</span>
            </Link>
            <div className={s.cnt}>{c.counters[step] || ""}</div>
          </div>
          <div className={s.segs} aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => <div key={n} className={cx(s.seg, n <= Math.min(step, 5) && s.segOn)} />)}
          </div>
        </header>

        <main className={s.main} ref={main}>
          {step === 1 && (
            <section className={s.step}>
              <div className={s.intro}>
                <span className={s.eyebrow}>{c.q1.eyebrow}</span>
                <h1 className={s.h1} ref={h1} tabIndex={-1}>{c.q1.title}</h1>
                <p className={s.sub}>{c.q1.sub}</p>
              </div>
              <div role="group" aria-label={c.q1.tabs} className={s.tabs}>
                <button type="button" className={s.tab} aria-pressed={st.league === "NBA"} onClick={() => patch({ league: "NBA" })}>{c.q1.nba}</button>
                <button type="button" className={s.tab} aria-pressed={st.league === "EuroLeague"} onClick={() => patch({ league: "EuroLeague" })}>{c.q1.euro}</button>
              </div>
              <div>
                <label htmlFor="cr-q" className={s.sr}>{c.q1.search}</label>
                <div className={s.field}>
                  <Ico size={18} w={2}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Ico>
                  <input id="cr-q" type="search" placeholder={c.q1.search} value={st.q} autoComplete="off" onChange={(e) => patch({ q: e.target.value })} />
                </div>
              </div>
              <div className={s.grid2}>
                {shown.map((t) => (
                  <button type="button" key={t.key} className={cx(s.opt, s.team)} aria-pressed={st.team === t.key} onClick={() => patch({ team: t.key })}>
                    <span className={s.bwrap}>
                      <Badge t={t} />
                      <span className={s.mtick}><Check size={10} w={3.6} /></span>
                    </span>
                    <Names t={t} />
                  </button>
                ))}
              </div>
              {!shown.length && <p className={s.sub}>{c.q1.none}</p>}
            </section>
          )}

          {step === 2 && (
            <section className={cx(s.step, s.stepWide)}>
              <div className={s.intro}>
                <span className={s.eyebrow}>{c.q2.eyebrow}</span>
                <h1 className={s.h1} ref={h1} tabIndex={-1}>{c.q2.title}</h1>
                <p className={s.sub}>{c.q2.sub(plan)}</p>
              </div>
              <div className={cx(s.card, s.goalCard)}>
                <div className={s.goalTop}>
                  <span className={cx(s.pill, s.tier)}><Star /><span>{c.tierWord} {tier}</span></span>
                  <span className={s.goalHint}>{c.q2.perMonth}</span>
                </div>
                <div className={s.goalNum}>
                  <span className={s.big}>{fmtNum(goal, c.locale)}</span>
                  <span className={s.bigcur}>€</span>
                </div>
                <div>
                  <label htmlFor="cr-goal" className={s.sr}>{c.q2.slider}</label>
                  <div className={s.slider}>
                    <div className={s.slTrack}><div className={s.slFill} style={{ width: `calc(15px + (100% - 30px) * ${(goal - GOAL_MIN) / (GOAL_MAX - GOAL_MIN)})` }} /></div>
                    <input id="cr-goal" className={s.slInput} type="range" min={GOAL_MIN} max={GOAL_MAX} step={GOAL_STEP} value={goal} onChange={(e) => patch({ goal: clampGoal(e.target.value) })} />
                  </div>
                </div>
                <div className={s.range}><span>{c.eur(fmtNum(GOAL_MIN, c.locale))}</span><span>{c.eur(fmtNum(GOAL_MAX, c.locale))}</span></div>
              </div>
              <div role="group" aria-label={c.q2.chips} className={s.chips}>
                {GOAL_CHIPS.map((v) => (
                  <button type="button" key={v} className={s.chip} aria-pressed={goal === v} onClick={() => patch({ goal: v })}>{c.eur(fmtNum(v, c.locale))}</button>
                ))}
              </div>
              <div className={s.grid2}>
                <div className={s.tile}><span className={s.tv}>≈{NB}{fmtNum(subs, c.locale)}</span><span className={s.tl}>{c.q2.subs}</span></div>
                <div className={s.tile}><span className={s.tv}>{c.eur(fmtNum(perDay(goal), c.locale))}</span><span className={s.tl}>{c.q2.perDay}</span></div>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className={s.step}>
              <div className={s.intro}>
                <span className={s.eyebrow}>{c.q3.eyebrow}</span>
                <h1 className={s.h1} ref={h1} tabIndex={-1}>{c.q3.title}</h1>
                <p className={s.sub}>{c.q3.sub}</p>
              </div>
              <div className={cx(s.card, s.sampleCard)}>
                <span className={s.play}><Play /></span>
                <span className={s.sampleBody} aria-live="polite">
                  <span className={s.cap}>{c.q3.sampleCap(style?.title)}</span>
                  <span className={cx(s.smp, !(style && team) && s.smpOff)}>{style && team ? `«${NB}${sampleHook(team, style, teams)}${NB}»` : c.q3.sampleEmpty}</span>
                </span>
              </div>
              <div className={s.col10}>
                {c.styles.map((a) => (
                  <button type="button" key={a.id} className={s.opt} aria-pressed={st.poste === a.id} onClick={() => patch({ poste: a.id })}>
                    <Jersey num={a.num} />
                    <span className={s.styleBody}>
                      <span className={s.styleTitle}>{a.title}</span>
                      <span className={s.styleDesc}>{a.desc}</span>
                    </span>
                    <span className={s.tick}><Check /></span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 4 && (
            <section className={cx(s.step, s.stepWide)}>
              <div className={s.intro}>
                <span className={s.eyebrow}>{c.q4.eyebrow}</span>
                <h1 className={s.h1} ref={h1} tabIndex={-1}>{c.q4.title}</h1>
                <p className={s.sub}>{c.q4.sub}</p>
              </div>
              <div className={cx(s.grid2, s.gridPay)}>
                {payments.map((p) => (
                  <button type="button" key={p.id} className={cx(s.opt, s.pay)} aria-pressed={st.pay === p.id} onClick={() => patch({ pay: p.id })}>
                    <PayMark p={p} />
                    <span className={s.payName}>{p.name}</span>
                    <span className={s.tick}><Check /></span>
                  </button>
                ))}
              </div>
              <div className={s.secure}>
                <Ico size={18}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Ico>
                <span>{c.q4.note}</span>
              </div>
            </section>
          )}

          {step === 5 && (
            <section className={s.step}>
              <div className={s.intro}>
                <span className={s.eyebrow}>{c.final.eyebrow}</span>
                <h1 className={s.h1} ref={h1} tabIndex={-1}>{c.final.title}</h1>
                <p className={s.sub}>{c.final.sub(plan)}</p>
              </div>
              <div className={s.hero}>
                <div className={s.heroTop}>
                  <div className={s.heroLeft}>
                    <span className={s.hl}>{c.final.goal}</span>
                    <div className={s.heroNum}>
                      <span className={s.hbig}>{fmtNum(goal, c.locale)}</span>
                      <span className={s.hcur}>{c.final.perMonthCur}</span>
                    </div>
                    <span className={s.hsub}>{c.final.perDay(fmtNum(perDay(goal), c.locale))}</span>
                  </div>
                  <svg className={s.donut} width="72" height="72" viewBox="0 0 72 72" role="img" aria-label={c.final.donut(plan)}>
                    <circle className={s.dBg} cx="36" cy="36" r="29" fill="none" strokeWidth="9" />
                    <circle className={s.dFg} cx="36" cy="36" r="29" fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(ring * plan.pct) / 100} ${ring}`} transform="rotate(-90 36 36)" />
                    <text className={s.dT} x="36" y="41" textAnchor="middle">{plan.pct}{NB}%</text>
                  </svg>
                </div>
                <div className={s.heroStats}>
                  <div className={s.heroStat}><span className={s.hv}>{fmtNum(subs, c.locale)}</span><span className={s.hk}>{c.final.subs}</span></div>
                  <div className={s.heroStat}><span className={s.hv}>{c.eur(fmtNum(revenueFor(subs, plan.proHt), c.locale))}</span><span className={s.hk}>{c.final.revenue}</span></div>
                  <div className={s.heroStat}><span className={s.hv}>{money2(plan.perSub)}</span><span className={s.hk}>{c.final.perSub}</span></div>
                </div>
                <span className={s.hpill}><Star size={14} /><span>{c.tierWord} {tier}</span></span>
              </div>
              <div className={s.facts}>
                <div className={s.fact}>
                  <span className={s.fico}><Ico><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></Ico></span>
                  <span><strong>{c.final.recurringHead}</strong> {c.final.recurring(money2(plan.perSub))}</span>
                </div>
                <div className={s.fact}>
                  <span className={s.fico}><Ico><circle cx="12" cy="12" r="9" /><path d="M15 9.5a4 4 0 1 0 0 5" /><path d="M8 11h5M8 13h5" /></Ico></span>
                  <span><strong>{c.final.lifetimeHead}</strong> {c.final.lifetime(moneyAuto(plan.perLifetime))}</span>
                </div>
                <div className={s.fact}>
                  <span className={s.fico}><Ico><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.2" /></Ico></span>
                  <span><strong>{c.final.audienceHead}</strong> {c.final.audience}</span>
                </div>
              </div>
              <div className={s.recap}>
                <span className={s.rc}>{team?.name}</span>
                <span className={s.rc}>{style ? c.final.style(style.title) : ""}</span>
                <span className={s.rc}>{pay?.name}</span>
              </div>
              <p className={s.fine}>{c.final.disclaimer}</p>
            </section>
          )}

          {step === 6 && team && style && pay && (
            <section className={cx(s.step, s.stepLoad)} aria-busy={pct < 100}>
              <div className={s.intro}>
                <span className={s.eyebrow}>{c.load.eyebrow}</span>
                <h1 className={s.h1} ref={h1} tabIndex={-1}>{st.gen > 1 ? c.load.titleAgain : c.load.title}</h1>
                <p className={s.sub}>{c.load.sub}</p>
              </div>
              <div className={s.clock}>
                <span className={s.sr} role="status">{activeRow ? `${activeRow.label} : ${activeRow.doing}` : c.load.phases[3]}</span>
                <div className={s.clockTop} aria-hidden="true">
                  <span className={s.live}><span className={s.ldot} />{c.load.live}</span>
                  <span className={s.live}>{c.load.shotClock}</span>
                </div>
                <div className={s.digits} aria-hidden="true"><span>{clock.main}</span><span className={s.dec}>.{clock.dec}</span></div>
                <div className={s.cbar} role="progressbar" aria-label={c.load.bar} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <div className={s.cbarFill} style={{ width: `${pct}%` }} />
                </div>
                <div className={s.clockMeta} aria-hidden="true"><span>{pct}{NB}%</span><span>{c.load.phases[phase]}</span></div>
              </div>
              <ul className={cx(s.card, s.lrows)}>
                {c.load.rows.map((r, i) => {
                  const state = loadState(pct, i);
                  const vis = r.id === "team" ? <Badge t={team} />
                    : r.id === "goal" ? <span className={s.mono}><span>€</span></span>
                    : r.id === "style" ? <Jersey num={style.num} />
                    : r.id === "pay" ? <span className={s.gico}><Ico size={20} w={2}><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10.5h18" /><path d="M7 15.5h3" /></Ico></span>
                    : r.id === "odds" ? <span className={s.gico}><Ico size={20} w={2}><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.3" /><circle cx="17" cy="17" r="2.3" /></Ico></span>
                    : <span className={s.play}><Play /></span>;
                  return (
                    <LoadRow key={r.id} state={state} label={r.label} doing={r.doing} value={r.id === "pay" ? <PayValue p={pay} text={loadVals[i]} /> : loadVals[i]} word={c.load.states[state]} rowRef={(el) => { rowRefs.current[i] = el; }}>{vis}</LoadRow>
                  );
                })}
              </ul>
            </section>
          )}

          {step === 7 && team && style && (
            <section className={cx(s.step, s.stepTight)}>
              <div className={s.resHead}>
                <div className={s.intro}>
                  <span className={s.eyebrow}>{c.res.eyebrow}</span>
                  <h1 className={s.h1} ref={h1} tabIndex={-1}>{c.res.title}</h1>
                  <p className={cx(s.sub, s.subSm)}>{c.res.sub(team, style, st.gen)}</p>
                </div>
                <button type="button" className={cx(s.btn2, s.resRegen)} onClick={regenerate}>
                  <Ico size={16} w={2}><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></Ico>
                  <span>{c.res.regenerate}</span>
                </button>
              </div>
              <div className={s.previewNote}>
                <Ico size={18}><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 7.5h.01" /></Ico>
                <span>{c.res.previewBefore}<Link href={L.href("/app/matchs")} prefetch={false} target="_blank" rel="noopener noreferrer">{c.res.previewLink}</Link>{c.res.previewAfter}</span>
              </div>
              <div role="group" aria-label={c.res.tabs} className={s.tabs}>
                <button type="button" className={s.tab} aria-pressed={st.tab === "team"} onClick={() => patch({ tab: "team" })}>{team.nick}</button>
                <button type="button" className={s.tab} aria-pressed={st.tab === "others"} onClick={() => patch({ tab: "others" })}>{c.res.others}</button>
              </div>
              {st.tab === "team" ? (
                <div className={s.matches}>
                  {res.mine.map((m, i) => (
                    <article key={i} className={cx(s.card, s.match)}>
                      <div className={s.matchTop}>
                        <span className={s.whenBox}><span className={s.when}>{m.when}</span><span className={s.venue}>{m.venue}</span></span>
                        <span className={s.conf}>{c.res.confidence} {m.conf}</span>
                      </div>
                      <div className={s.vsRow}>
                        <div className={s.side}><Badge t={m.a} /><Names t={m.a} /></div>
                        <span className={s.vs}>VS</span>
                        <div className={cx(s.side, s.sideR)}><Names t={m.b} /><Badge t={m.b} /></div>
                      </div>
                      <div className={s.pBox}>
                        <div className={s.pNums}>
                          <span className={s.pnum}>{m.p}<span className={s.pu}>{NB}%</span></span>
                          <span className={cx(s.pnum, s.pnumMuted)}>{m.q}<span className={s.pu}>{NB}%</span></span>
                        </div>
                        <div className={s.pbar}><div className={s.pa} style={{ flex: `${m.p} 1 0%` }} /><div className={s.pb} style={{ flex: `${m.q} 1 0%` }} /></div>
                      </div>
                      <div className={s.hook}>
                        <span className={s.play}><Play /></span>
                        <span className={s.hookBody}>
                          <span className={s.cap}>{c.res.hook(m.style)}</span>
                          <span className={s.hookTxt}>«{NB}{m.hook}{NB}»</span>
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className={s.others}>
                  {res.others.map((o, i) => (
                    <article key={i} className={cx(s.card, s.other)}>
                      <div className={s.otherTop}>
                        <div className={s.otherTeams}><Badge t={o.a} small /><span className={s.vs}>VS</span><Badge t={o.b} small /></div>
                        <span className={s.when}>{o.when}</span>
                      </div>
                      <span className={s.otherTitle}>{o.title}</span>
                      <div className={s.pbar}><div className={s.pa} style={{ flex: `${o.p} 1 0%` }} /><div className={s.pb} style={{ flex: `${o.q} 1 0%` }} /></div>
                      <div className={s.otherNums}><span>{o.a.abbr} {o.p}{NB}%</span><span>{o.q}{NB}% {o.b.abbr}</span></div>
                    </article>
                  ))}
                </div>
              )}
              <div className={cx(s.card, s.how)}>
                <span className={s.howTitle}>{c.res.how}</span>
                {c.res.steps.map((txt, i) => (
                  <div key={i} className={s.howRow}><span className={s.num}>{i + 1}</span><span>{txt}</span></div>
                ))}
              </div>
            </section>
          )}

          {step === 8 && team && style && pay && (
            <section className={s.step}>
              <div className={s.intro}>
                <span className={s.eyebrow}>{f.eyebrow}</span>
                <h1 className={s.h1} ref={h1} tabIndex={-1}>{f.title}</h1>
                <p className={s.sub}>{f.sub}</p>
              </div>
              <div className={s.dossier}>
                <span className={s.dlabel}>{f.dossier}</span>
                <div className={s.recap}>
                  <span className={cx(s.rc, s.rcB)}><Badge t={team} small /><span>{team.name}</span></span>
                  <span className={s.rc}>{f.gain.perMonth(f.eur(fmtNum(goal, f.locale)))}</span>
                  <span className={s.rc}>{style.title}</span>
                  <span className={s.rc}>{pay.name}</span>
                </div>
              </div>
              <LeadGain f={f} plan={plan} goal={goal} subs={subs} />
              <LeadWhy f={f} style={style.title} pay={pay.name} />
              <LeadForm lf={lf} f={f} lang={L.lang} privacyHref={L.href("/confidentialite")} />
            </section>
          )}

          {step === 9 && team && style && pay && (
            <section className={s.step}>
              <LeadDone f={f} sent={lf.sent} answers={answers} h1={h1} />
            </section>
          )}
        </main>

        <div className={s.foot}>
          {step <= 5 && (can ? (
            <button type="button" className={s.btn} onClick={next}><span>{nextLabel}</span><Arrow /></button>
          ) : (
            <button type="button" className={s.btn} disabled>{nextLabel}</button>
          ))}
          {step === 6 && <button type="button" className={cx(s.btn2, s.block)} onClick={() => go(5)}>{c.load.cancel}</button>}
          {step === 7 && (
            <div className={s.footCol}>
              <button type="button" className={s.btn} onClick={() => go(8)}><span>{c.res.join}</span><Arrow /></button>
              <p className={s.footNote}>{f.joinNote}</p>
            </div>
          )}
          {step === 8 && (
            <div className={s.footCol}>
              <button type="submit" form="cr-lead" className={cx(s.btn, lf.status === "sending" && s.btnBusy)} aria-disabled={lf.status === "sending" ? "true" : undefined}>
                <span>{lf.status === "sending" ? f.form.sending : f.form.submit}</span>
                {lf.status === "sending" ? <LeadSpinner /> : <Arrow />}
              </button>
              <p className={s.footNote}>{f.form.trust}</p>
            </div>
          )}
          {step === 9 && (
            <div className={s.footCol}>
              <Link className={s.btn} href={L.href("/app/matchs")} prefetch={false}><span>{f.done.matches}</span><Arrow /></Link>
              <Link className={cx(s.btn2, s.block)} href={L.href("/")} prefetch={false}>{f.done.home}</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
