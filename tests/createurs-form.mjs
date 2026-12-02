// Étape finale du parcours « Devenir créateur » (page /createurs) : pays et numéros de téléphone, validation du formulaire, textes en quatre
// langues, e-mail de notification et traitement de la demande côté serveur (avec de fausses dépendances : aucun réseau, aucun e-mail envoyé).
// Appelé par tests/unit.mjs.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  COUNTRIES, COUNTRY, LEAD_MIN_MS, OTHER, PHONE_REQUIRED, PINNED, checkPhone, cleanName, consentRegion, defaultCountry, dialOf, fallbackMailto, isEmail,
  phoneExample, splitInternational, suggestEmail, validateLead,
} from "../lib/createurs-form.js";
import { FORM, formCopyFor } from "../lib/createurs-form-copy.js";
import { LEAD_DAILY_MAX, LEAD_IP_MAX, LEAD_MAX_BODY, cleanAnswers, leadEmail, processLead } from "../lib/createurs-lead.js";
import { CONTACT, GOAL_MAX, GOAL_MIN, PAYMENTS, commissionPlan } from "../lib/createurs-onboarding.js";
import { UPDATED_BY_PAGE } from "../lib/legal.js";

const src = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const flat = (t) => String(t).replace(/ /g, " ");
const LANGS = ["fr", "en", "es", "pt"];
const GOOD = { prenom: "Timothé", nom: "Ramplou-Dupont", email: "tim@exemple.com", pays: "FR", tel: "06 12 34 56 78", consent: true };

export async function createursFormTests({ ok, ko, eq }) {
  console.log("Parcours créateur : demande d'accès (prénom, nom, e-mail, pays, téléphone)");

  // ----- Pays : table cohérente, exemples valides, noms localisés -----
  const isos = COUNTRIES.map((c) => c.iso);
  eq("Pays : codes uniques", new Set(isos).size, isos.length);
  eq("Pays : indicatifs numériques", COUNTRIES.every((c) => /^\d{1,3}$/.test(c.dial)), true);
  eq("Pays : les quatre pays en tête existent", PINNED.every((p) => COUNTRY[p]), true);
  const badExamples = COUNTRIES.filter((c) => !checkPhone(c.iso, phoneExample(c.iso)).ok).map((c) => c.iso);
  eq("Pays : l'exemple affiché dans le champ est un numéro accepté (tous les pays)", badExamples, []);
  const intlExamples = COUNTRIES.filter((c) => { const r = checkPhone(c.iso, `+${c.dial} ${phoneExample(c.iso)}`); return !r.ok && !/^\+/.test(phoneExample(c.iso)); }).map((c) => c.iso);
  eq("Pays : l'exemple précédé de l'indicatif est accepté aussi", intlExamples, []);
  for (const lang of LANGS) {
    const dn = new Intl.DisplayNames([lang], { type: "region" });
    const unknown = isos.filter((i) => dn.of(i) === i);
    eq(`Pays : nom localisé pour chaque pays (${lang})`, unknown, []);
  }
  eq("Pays : « Autre pays » demande le format international", [checkPhone(OTHER, "7400 123456").ok, phoneExample(OTHER).startsWith("+")], [false, true]);
  eq("Pays : indicatif par pays", [dialOf("FR"), dialOf("US"), dialOf("BR"), dialOf("ES"), dialOf(OTHER), dialOf("ZZ")], ["33", "1", "55", "34", "", ""]);
  eq("Pays : mention des frais de SMS réservée aux États-Unis et au Canada", ["US", "CA", "FR", "ES", "BR", "GB"].map(consentRegion), ["us", "us", "default", "default", "default", "default"]);

  // ----- Pays présélectionné -----
  eq("Pays par défaut : celui de la connexion d'abord", defaultCountry({ geo: "ES", nav: "fr-FR", lang: "fr" }), "ES");
  eq("Pays par défaut : un pays inconnu de la liste est ignoré", defaultCountry({ geo: "ZZ", nav: "en-GB", lang: "fr" }), "GB");
  eq("Pays par défaut : région de la langue du navigateur (fr-CA)", defaultCountry({ nav: "fr-CA", lang: "fr" }), "CA");
  eq("Pays par défaut : sinon un pays par langue de la page", ["fr", "en", "es", "pt", "xx"].map((lang) => defaultCountry({ lang })), ["FR", "US", "ES", "BR", "FR"]);
  eq("Pays par défaut : « XX » (inconnu chez l'hébergeur) est ignoré", defaultCountry({ geo: "XX", lang: "es" }), "ES");

  // ----- Téléphone -----
  const ph = (iso, raw) => { const r = checkPhone(iso, raw); return r.ok ? r.e164 : r.error; };
  eq("Tél. France : 06 12 34 56 78", ph("FR", "06 12 34 56 78"), "+33612345678");
  eq("Tél. France : sans le 0", ph("FR", "6 12 34 56 78"), "+33612345678");
  eq("Tél. France : +33", ph("FR", "+33 6 12 34 56 78"), "+33612345678");
  eq("Tél. France : 0033", ph("FR", "0033 6 12 34 56 78"), "+33612345678");
  eq("Tél. France : +33 (0)6…", ph("FR", "+33 (0)6 12 34 56 78"), "+33612345678");
  eq("Tél. France : points et tirets", ph("FR", "06.12.34.56.78"), "+33612345678");
  eq("Tél. États-Unis : (212) 555-0147", ph("US", "(212) 555-0147"), "+12125550147");
  eq("Tél. États-Unis : avec le 1 de tête", ph("US", "1 212 555 0147"), "+12125550147");
  eq("Tél. États-Unis : un indicatif régional ne commence pas par 0", ph("US", "(012) 555-0147"), "format");
  eq("Tél. Espagne : 612 34 56 78", ph("ES", "612 34 56 78"), "+34612345678");
  eq("Tél. Espagne : un mobile ne commence pas par 5", ph("ES", "512 34 56 78"), "format");
  eq("Tél. Brésil : (11) 91234-5678 (11 chiffres)", ph("BR", "(11) 91234-5678"), "+5511912345678");
  eq("Tél. Brésil : fixe à 10 chiffres", ph("BR", "11 1234-5678"), "+551112345678");
  eq("Tél. Brésil : avec le 0 de tête", ph("BR", "011 91234-5678"), "+5511912345678");
  eq("Tél. Royaume-Uni : 07400 123456", ph("GB", "07400 123456"), "+447400123456");
  eq("Tél. : champ vide", ph("FR", "   "), "empty");
  eq("Tél. : lettres refusées", ph("FR", "06 12 34 56 7a"), "chars");
  eq("Tél. : trop court", ph("FR", "06 12 34"), "length");
  eq("Tél. : trop long", ph("FR", "06 12 34 56 78 90 12"), "length");
  eq("Tél. : texte trop long", ph("FR", "1".repeat(41)), "chars");
  eq("Tél. : un numéro international l'emporte sur le pays de la liste", checkPhone("FR", "+34 612 34 56 78").iso, "ES");
  eq("Tél. : « Autre pays » + indicatif connu", ph(OTHER, "+44 7400 123456"), "+447400123456");
  eq("Tél. : « Autre pays » + indicatif hors liste (+7)", ph(OTHER, "+7 912 345 67 89"), "+79123456789");
  eq("Tél. : indicatif hors liste refusé si ce n'est pas « Autre pays »", ph("FR", "+7 912 345 67 89"), "format");
  eq("Tél. : « Autre pays » trop court", ph(OTHER, "+7 123"), "length");
  eq("Tél. : pays inconnu", ph("ZZ", "0612345678"), "format");
  eq("Tél. : international détecté (+, 00) ou non", [splitInternational("+33 6 12", "").iso, splitInternational("0033 6 12", "").iso, splitInternational("06 12", "")], ["FR", "FR", null]);
  eq("Tél. : +1 garde le pays déjà choisi (Canada) plutôt que les États-Unis", [splitInternational("+1 416 555 0147", "CA").iso, splitInternational("+1 416 555 0147", "").iso], ["CA", "US"]);

  // ----- Noms et e-mail -----
  eq("Nom : espaces nettoyés", cleanName("  Jean   Pierre  "), "Jean Pierre");
  const nameOk = (n) => !validateLead({ ...GOOD, prenom: n }).errors.prenom;
  eq("Prénom : accents, tirets, apostrophes, autres alphabets acceptés", ["Jean-Pierre", "O'Connor", "María José", "Zoë", "Nguyễn", "李", "Ñandú", "D’Artagnan"].map(nameOk), Array(8).fill(true));
  eq("Prénom : chiffres, balises et vide refusés", ["Tim2", "<b>x</b>", "", "   ", "a".repeat(61), "!!"].map(nameOk), Array(6).fill(false));
  eq("E-mail : adresses valides", ["toi@exemple.com", "a.b+c@sub.domaine.fr", "prénom@exemple.com".replace("é", "e"), "x_y@ex-emple.co.uk"].map(isEmail), Array(4).fill(true));
  eq("E-mail : adresses refusées", ["toi@exemple", "toi@@exemple.com", "toi exemple@a.com", "toi@exemple..com", "a@b.c", "@exemple.com", "toi@", "toi", `${"a".repeat(250)}@b.com`].map(isEmail), Array(9).fill(false));
  eq("E-mail : faute de frappe courante proposée", [suggestEmail("toi@gmial.com"), suggestEmail("toi@hotmail.con"), suggestEmail("toi@gmail.com"), suggestEmail("n'importe quoi")], ["toi@gmail.com", "toi@hotmail.com", "", ""]);

  // ----- Formulaire complet -----
  const v = validateLead(GOOD);
  eq("Formulaire : demande complète acceptée", [v.ok, v.errors], [true, {}]);
  eq("Formulaire : données nettoyées (numéro au format international)", v.clean, { prenom: "Timothé", nom: "Ramplou-Dupont", email: "tim@exemple.com", pays: "FR", dial: "33", national: "612345678", e164: "+33612345678" });
  eq("Formulaire : un champ manquant par champ", Object.keys(validateLead({ consent: false }).errors).sort(), ["consent", "email", "nom", "pays", "prenom", "tel"]);
  eq("Formulaire : l'accord doit être coché (true exactement)", [validateLead({ ...GOOD, consent: false }).errors.consent, validateLead({ ...GOOD, consent: "true" }).errors.consent, validateLead({ ...GOOD, consent: 1 }).errors.consent], ["required", "required", "required"]);
  eq("Formulaire : le téléphone est demandé par défaut", [PHONE_REQUIRED, validateLead({ ...GOOD, tel: "" }).errors.tel], [true, "empty"]);
  eq("Formulaire : téléphone facultatif si le réglage change", validateLead({ ...GOOD, tel: "" }, { phoneRequired: false }).ok, true);
  eq("Formulaire : pays inconnu refusé", validateLead({ ...GOOD, pays: "ZZ" }).errors.pays, "required");
  eq("Formulaire : le numéro international corrige le pays", validateLead({ ...GOOD, tel: "+34 612 34 56 78" }).clean.pays, "ES");
  eq("Formulaire : entrées absurdes sans plantage", [validateLead(null).ok, validateLead("x").ok, validateLead([]).ok, validateLead({ prenom: {}, nom: [], email: 5, pays: null, tel: undefined }).ok], [false, false, false, false]);

  // ----- E-mail de secours (si l'envoi automatique échoue) -----
  const mt = new URL(fallbackMailto(CONTACT, { prenom: "Tim", nom: "Ramplou", email: "tim@exemple.com", tel: "06 12 34 56 78", pays: "FR", team: "Boston Celtics", goal: 1000, style: "Meneur", pay: "PayPal" }));
  const mb = mt.searchParams.get("body");
  eq("Secours : adresse, objet et contenu", [mt.protocol, decodeURIComponent(mt.pathname), mt.searchParams.get("subject"), ["Tim", "Ramplou", "tim@exemple.com", "+33 06 12 34 56 78", "Boston Celtics", "1000 € par mois", "Meneur", "PayPal"].every((x) => mb.includes(x))], ["mailto:", CONTACT, "Programme créateurs Basketlog", true]);

  // ----- Textes : quatre langues, même structure, rien d'inventé -----
  const shape = (o, p = "") => Object.entries(o).flatMap(([k, x]) => (typeof x === "function" ? [`${p}${k}()`] : Array.isArray(x) ? [`${p}${k}[${x.length}]`] : typeof x === "object" ? shape(x, `${p}${k}.`) : [`${p}${k}`]));
  eq("Textes : quatre langues, même structure", LANGS.map((l) => shape(FORM[l]).join("|") === shape(FORM.fr).join("|")), Array(4).fill(true));
  eq("Textes : langue inconnue → français", [formCopyFor("de").lang, formCopyFor(undefined).lang, formCopyFor("es").lang], ["fr", "fr", "es"]);
  const plan = commissionPlan();
  const sample = (f, region) => [
    f.eyebrow, f.title, f.sub, f.joinNote, f.dossier, f.gain.head, f.gain.perSub, f.gain.rowSubs("10"), f.gain.rowGoal, f.gain.perMonth("40"), f.gain.lifetime("40"), f.gain.note("4,00"),
    f.why.ready.title, f.why.ready.text("Meneur"), f.why.audience.title, f.why.audience.text, f.why.paid.title, f.why.paid.text("PayPal"),
    ...Object.values(f.form).filter((x) => typeof x === "string"), f.form.ph.first, f.form.ph.last, f.form.ph.email, f.form.dial("+33"), f.form.suggest("a@b.com"), f.form.consent(region),
    f.errors.prenom.required, f.errors.prenom.format, f.errors.nom.required, f.errors.nom.format, f.errors.email.required, f.errors.email.format, f.errors.pays.required,
    f.errors.tel.required, f.errors.tel.chars, f.errors.tel.length("612 34 56 78"), f.errors.tel.format("612 34 56 78"), f.errors.consent.required,
    ...Object.values(f.fail), f.done.eyebrow, f.done.title("Tim"), f.done.sub("tim@exemple.com"), f.done.recap, ...Object.values(f.done.labels), f.done.next, ...f.done.steps, f.done.matches, f.done.home,
  ];
  for (const lang of LANGS) {
    const f = FORM[lang];
    const all = [...sample(f, "us"), ...sample(f, "default")].join(" ");
    const low = all.toLowerCase();
    eq(`Textes (${lang}) : aucun « undefined », « NaN » ni objet affiché`, /undefined|\bnan\b|\[object|\{\w+\}/.test(low), false);
    eq(`Textes (${lang}) : aucun vocabulaire de paris (Basketlog est un outil d'analyse)`, /\b(paris sportifs?|parier|pari|cotes?|mises?|bookmakers?|betting|bets?|bet|gambling|apuestas?|apostar|cuotas?|apostas?|casas? de apostas?|odds)\b/.test(low), false);
    eq(`Textes (${lang}) : aucun pourcentage (jamais de remise chiffrée dans ce texte)`, /%|pour ?cent/.test(low), false);
    eq(`Textes (${lang}) : aucune promesse de revenus ni de facilité`, /garanti|guarante|garantiz|sans effort|effortless|easy money|facilement|easily|dinero f[aá]cil|dinheiro f[aá]cil|sin esfuerzo|sem esfor[cç]o|\bris(k|que)[- ]?free/.test(low), false);
    eq(`Textes (${lang}) : les phrases dites « exemples », pas « promesses »`, /promesses de revenus|income promises|promesas de ingresos|promessas de renda/.test(f.gain.note("X").toLowerCase()), true);
    eq(`Textes (${lang}) : mention SMS seulement pour les États-Unis et le Canada`, [f.form.consent("us") !== f.form.consent("default"), f.form.consent("us").startsWith(f.form.consent("default"))], [true, true]);
    eq(`Textes (${lang}) : le prénom et l'adresse apparaissent à la confirmation`, [f.done.title("Tim").includes("Tim"), f.done.sub("tim@exemple.com").includes("tim@exemple.com")], [true, true]);
    eq(`Textes (${lang}) : les montants viennent des paramètres (4,00 € et 40 € dans la carte)`, [f.gain.lifetime(f.eur("40")).includes(f.eur("40")), f.eur("4,00").includes("4,00")], [true, true]);
  }
  eq("Textes : le tutoiement du parcours (fr), pas de « vous »", /\b(vous|votre|vos)\b/.test(JSON.stringify(sample(FORM.fr, "us")).toLowerCase()), false);
  eq("Textes : argent mis en forme par langue", [flat(FORM.fr.eur("40")), FORM.en.eur("40"), flat(FORM.es.eur("40")), flat(FORM.pt.eur("40"))], ["40 €", "€40", "40 €", "€ 40"].map(flat));
  eq("Textes : la carte reprend la commission du plan (4,00 € / 40 €)", [plan.perSub, plan.perLifetime], [4, 40]);

  // ----- Demande côté serveur : e-mail de notification -----
  const lead = { ...v.clean };
  const mail = leadEmail({ lead, answers: { team: "Boston Celtics", goal: 1000, style: "Meneur", pay: "PayPal" }, lang: "en", consentText: "J'accepte…", at: new Date("2026-12-02T20:58:00Z") });
  eq("E-mail reçu : objet avec le nom et le pays", flat(mail.subject), "Nouvelle demande créateur : Timothé Ramplou-Dupont (France)");
  eq("E-mail reçu : toutes les coordonnées et les choix", ["Timothé", "Ramplou-Dupont", "tim@exemple.com", "+33612345678", "France", "Boston Celtics", "1000 € par mois", "Meneur", "PayPal", "Langue de la page : en"].every((x) => mail.text.includes(x)), true);
  eq("E-mail reçu : liens e-mail et téléphone cliquables", [mail.html.includes('href="mailto:tim@exemple.com"'), mail.html.includes('href="tel:+33612345678"')], [true, true]);
  eq("E-mail reçu : l'accord est enregistré avec la date (heure de Paris)", [mail.text.includes("Son accord : case cochée le"), mail.text.includes("21:58") || mail.text.includes("21 h 58")], [true, true]);
  eq("E-mail reçu : dit qu'aucun message automatique n'est parti", /Rien n'a été envoyé automatiquement/.test(mail.text), true);
  const evil = leadEmail({ lead: { ...lead, prenom: "A", nom: "B" }, answers: { team: '<img src=x onerror=alert(1)>', goal: 5, style: '"><script>1</script>', pay: "PayPal" }, consentText: "<b>x</b>" });
  eq("E-mail reçu : le HTML venu du navigateur est neutralisé", [evil.html.includes("<img"), evil.html.includes("<script"), evil.html.includes("<b>x"), evil.html.includes("&lt;img")], [false, false, false, true]);
  eq("E-mail reçu : pays inconnu ou « Autre pays »", [flat(leadEmail({ lead: { ...lead, pays: OTHER } }).subject).endsWith("(Autre pays)"), leadEmail({ lead: { ...lead, e164: "" } }).text.includes("non renseigné")], [true, true]);

  // ----- Demande côté serveur : réponses du parcours nettoyées -----
  eq("Réponses : objectif ramené dans la plage du curseur", [cleanAnswers({ goal: 1 }).goal, cleanAnswers({ goal: 999999 }).goal, cleanAnswers({ goal: "1000" }).goal, cleanAnswers({ goal: "abc" }).goal], [GOAL_MIN, GOAL_MAX, 1000, 0]);
  eq("Réponses : textes courts, sans caractères de contrôle", [cleanAnswers({ team: `${"A".repeat(200)}` }).team.length, cleanAnswers({ pay: "Pay\u0000Pal\n\n" }).pay, cleanAnswers(null), cleanAnswers([1]).team], [80, "Pay Pal", { team: "", goal: 0, style: "", pay: "" }, ""]);

  // ----- Demande côté serveur : traitement complet avec de fausses dépendances -----
  const T0 = 1_800_000_000_000;
  const body = (over = {}) => ({ ...GOOD, site: "", elapsed: LEAD_MIN_MS + 500, lang: "fr", answers: { team: "Boston Celtics", goal: 1000, style: "Meneur", pay: PAYMENTS[0].name }, consentText: "J'accepte que…", ...over });
  const rig = (over = {}) => {
    const calls = { send: [], allowed: [] };
    const deps = {
      seen: new Map(),
      ready: () => true,
      allowed: async (...a) => { calls.allowed.push(a); return true; },
      send: async (m) => { calls.send.push(m); },
      ...over,
    };
    return { calls, deps };
  };
  let r = rig();
  let out = await processLead(body(), { ip: "1.2.3.4", now: T0 }, r.deps);
  eq("Serveur : demande valide acceptée", [out.status, out.body], [200, { ok: true }]);
  eq("Serveur : un seul e-mail, à la boîte de contact, répondre = la personne", [r.calls.send.length, r.calls.send[0].to, r.calls.send[0].replyTo, typeof r.calls.send[0].subject, typeof r.calls.send[0].html, typeof r.calls.send[0].text], [1, CONTACT, "tim@exemple.com", "string", "string", "string"]);
  eq("Serveur : rien n'est envoyé à la personne elle-même (pas de réponse automatique)", r.calls.send.every((m) => m.to === CONTACT), true);
  eq("Serveur : limites par adresse IP (par heure) et pour tout le site (par jour)", r.calls.allowed, [["createurs-ip", "1.2.3.4", LEAD_IP_MAX, 60], ["createurs-jour", "tous", LEAD_DAILY_MAX, 1440]]);
  eq("Serveur : e-mail reçu contient le numéro au format international", r.calls.send[0].text.includes("+33612345678"), true);

  r = rig();
  out = await processLead(body({ site: "http://spam.example" }), { now: T0 }, r.deps);
  eq("Serveur : champ piège rempli → réponse « ok » mais rien d'envoyé", [out.status, out.body, r.calls.send.length], [200, { ok: true }, 0]);
  r = rig();
  out = await processLead(body({ prenom: "" }), { now: T0 }, r.deps);
  eq("Serveur : champ invalide → 400 avec le détail", [out.status, out.body.error, out.body.errors.prenom, r.calls.send.length], [400, "invalid", "required", 0]);
  out = await processLead(body({ consent: false }), { now: T0 }, r.deps);
  eq("Serveur : sans accord → 400", [out.status, out.body.errors.consent], [400, "required"]);
  for (const bad of [null, "x", [1], 5]) {
    out = await processLead(bad, { now: T0 }, r.deps);
    eq(`Serveur : corps illisible (${JSON.stringify(bad)}) → 400`, [out.status, out.body.error], [400, "body"]);
  }
  out = await processLead(body({ elapsed: 800 }), { now: T0 }, r.deps);
  eq("Serveur : envoyé trop vite → 429 « fast »", [out.status, out.body.error, r.calls.send.length], [429, "fast", 0]);
  out = await processLead(body({ elapsed: undefined }), { now: T0 }, r.deps);
  eq("Serveur : délai absent → 429 « fast »", [out.status, out.body.error], [429, "fast"]);
  r = rig({ ready: () => false });
  out = await processLead(body(), { now: T0 }, r.deps);
  eq("Serveur : envoi d'e-mails non configuré → 503 « mail »", [out.status, out.body.error, r.calls.send.length], [503, "mail", 0]);
  r = rig({ allowed: async (name) => name !== "createurs-ip" });
  out = await processLead(body(), { now: T0 }, r.deps);
  eq("Serveur : trop de demandes depuis la même adresse → 429 « rate »", [out.status, out.body.error, r.calls.send.length], [429, "rate", 0]);
  r = rig({ allowed: async (name) => name !== "createurs-jour" });
  out = await processLead(body(), { now: T0 }, r.deps);
  eq("Serveur : plafond du jour atteint → 429 « rate »", [out.status, out.body.error, r.calls.send.length], [429, "rate", 0]);
  r = rig({ send: async () => { throw new Error("Resend 500"); } });
  out = await processLead(body(), { now: T0 }, r.deps);
  eq("Serveur : échec de l'envoi → 502 « send » (la demande n'est pas marquée envoyée)", [out.status, out.body.error, r.deps.seen.size], [502, "send", 0]);
  out = await processLead(body(), { now: T0 + 1000 }, { ...r.deps, send: async (m) => { r.calls.send.push(m); } });
  eq("Serveur : après un échec, la même demande peut être renvoyée", [out.status, r.calls.send.length], [200, 1]);
  r = rig();
  await processLead(body(), { now: T0 }, r.deps);
  out = await processLead(body(), { now: T0 + 60_000 }, r.deps);
  eq("Serveur : même demande renvoyée dans les 10 minutes → une seule notification", [out.status, out.body, r.calls.send.length], [200, { ok: true }, 1]);
  out = await processLead(body(), { now: T0 + 11 * 60_000 }, r.deps);
  eq("Serveur : mêmes coordonnées 11 minutes plus tard → nouvelle notification", [out.status, r.calls.send.length], [200, 2]);
  out = await processLead(body({ email: "autre@exemple.com" }), { now: T0 + 61_000 }, r.deps);
  eq("Serveur : une autre personne n'est jamais prise pour un doublon", [out.status, r.calls.send.length], [200, 3]);
  eq("Serveur : plafond de taille du corps", LEAD_MAX_BODY, 6000);
  eq("Serveur : l'objectif envoyé est ramené dans la plage", cleanAnswers({ goal: 10 }).goal >= GOAL_MIN, true);

  // ----- Garde-fous dans le code (lecture des fichiers) -----
  const lead2 = src("../components/CreatorLead.jsx");
  const main = src("../components/CreatorOnboarding.jsx");
  const route = src("../app/api/createurs/route.js");
  const importsOf = (t) => [...t.matchAll(/^import[^\n]*from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
  eq("Code : le navigateur n'importe jamais le code serveur (e-mail, base de données)", [lead2, main].map((t) => importsOf(t).filter((i) => /createurs-lead|\/mail|comptes|supabase|auth-utils/.test(i)).concat(/process\.env/.test(t) ? ["process.env"] : [])), [[], []]);
  eq("Code : la route vérifie l'origine, la taille et ne se met pas en cache", [/sameOrigin/.test(route), /LEAD_MAX_BODY/.test(route), /force-dynamic/.test(route), /processLead/.test(route), /no-store/.test(route)], [true, true, true, true, true]);
  eq("Code : le formulaire envoie vers /api/createurs et attend le délai minimal", [/fetch\("\/api\/createurs"/.test(lead2), /LEAD_MIN_MS/.test(lead2)], [true, true]);
  eq("Code : écrans 8 et 9 branchés, retour de l'écran 8 vers l'écran 7", [/step === 8/.test(main), /step === 9/.test(main), /if \(step === 8\) go\(7\)/.test(main), /form="cr-lead"/.test(main)], [true, true, true, true]);
  eq("Code : plus de mailto prérempli comme action principale de l'écran 7", /href=\{mail\}/.test(main), false);

  // ----- Politique de confidentialité : la nouvelle collecte y figure -----
  const priv = src("../app/confidentialite/page.jsx");
  eq("Confidentialité : une ligne « demande pour devenir créateur » dans les trois langues", ["Demande pour devenir créateur", "Request to become a creator", "Solicitud para ser creador"].map((t) => priv.split(`["${t}"`).length - 1), [1, 1, 1]);
  eq("Confidentialité : Resend et Zoho mentionnent la demande créateur", [/Resend[^\n]*devenir créateur/.test(priv), /Resend[^\n]*become a creator/.test(priv), /Resend[^\n]*ser creador/.test(priv), /Zoho[^\n]*devenir créateur/.test(priv)], [true, true, true, true]);
  eq("Confidentialité : date de mise à jour propre à la page", [UPDATED_BY_PAGE["/confidentialite"].fr, UPDATED_BY_PAGE["/confidentialite"].en, UPDATED_BY_PAGE["/confidentialite"].es], ["2 décembre 2026", "December 2, 2026", "2 de diciembre de 2026"]);
}
