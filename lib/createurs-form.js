// Étape finale du parcours « Devenir créateur » (page /createurs) : la demande d'accès au programme, avec prénom, nom, e-mail, pays et téléphone.
// Module pur, sans réseau ni dépendance. Le navigateur s'en sert pour vérifier le formulaire avant l'envoi ; le serveur (lib/createurs-lead.js)
// refait exactement les mêmes vérifications, parce que rien de ce qui arrive du navigateur n'est de confiance.
// Les règles de numéros sont volontairement larges : mieux vaut laisser passer un numéro douteux (Tim le verra en écrivant ou en appelant)
// que refuser le vrai numéro de quelqu'un qui veut rejoindre le programme.

export const LEAD_MIN_MS = 2500; // délai minimal entre l'arrivée sur l'écran et l'envoi : en dessous, c'est un robot (ou un envoi double). Le navigateur attend ce délai avant d'envoyer ; le serveur le vérifie.
export const PHONE_REQUIRED = true; // false : le téléphone devient facultatif (plus de demandes, mais moins de façons de joindre les gens)
export const OTHER = "XX"; // « Autre pays » : la personne tape son numéro en format international (+indicatif…)
export const PINNED = ["US", "ES", "FR", "BR"]; // pays en tête de liste, quelle que soit la langue

// [code ISO, indicatif, longueur min et max du numéro national (sans indicatif, sans 0 de tête), premier(s) chiffre(s) acceptés,
//  préfixe national que les gens tapent et qu'on retire (0 en France, 1 aux États-Unis…), exemple affiché dans le champ]
const ROWS = [
  ["US", "1", 10, 10, "[2-9]", "1", "(212) 555-0147"],
  ["CA", "1", 10, 10, "[2-9]", "1", "(416) 555-0147"],
  ["ES", "34", 9, 9, "[6-9]", "", "612 34 56 78"],
  ["FR", "33", 9, 9, "[1-9]", "0", "6 12 34 56 78"],
  ["BR", "55", 10, 11, "[1-9][1-9]", "0", "(11) 91234-5678"],
  ["PT", "351", 9, 9, "[239]", "", "912 345 678"],
  ["GB", "44", 9, 10, "[1-9]", "0", "7400 123456"],
  ["IE", "353", 8, 9, "[1-9]", "0", "85 123 4567"],
  ["MX", "52", 10, 10, "[1-9]", "", "55 1234 5678"],
  ["AR", "54", 10, 11, "[1-9]", "0", "11 2345-6789"],
  ["CO", "57", 8, 10, "[1-9]", "", "321 1234567"],
  ["CL", "56", 8, 9, "[2-9]", "", "9 1234 5678"],
  ["PE", "51", 7, 9, "[1-9]", "", "912 345 678"],
  ["DE", "49", 8, 12, "[1-9]", "0", "151 23456789"],
  ["IT", "39", 8, 11, "[0-9]", "", "312 345 6789"],
  ["BE", "32", 8, 9, "[1-9]", "0", "470 12 34 56"],
  ["NL", "31", 9, 9, "[1-9]", "0", "6 12345678"],
  ["CH", "41", 9, 9, "[1-9]", "0", "78 123 45 67"],
  ["AT", "43", 8, 13, "[1-9]", "0", "664 1234567"],
  ["PL", "48", 9, 9, "[1-9]", "", "512 345 678"],
  ["GR", "30", 10, 10, "[2-9]", "", "691 234 5678"],
  ["TR", "90", 10, 10, "[2-9]", "0", "501 234 56 78"],
  ["LT", "370", 8, 8, "[3-9]", "8", "612 34567"],
  ["RS", "381", 8, 9, "[1-9]", "0", "61 1234567"],
  ["HR", "385", 8, 9, "[1-9]", "0", "91 234 5678"],
  ["SI", "386", 8, 8, "[1-9]", "0", "31 234 567"],
  ["SE", "46", 7, 10, "[1-9]", "0", "70 123 45 67"],
  ["DK", "45", 8, 8, "[2-9]", "", "32 12 34 56"],
  ["NO", "47", 8, 8, "[2-9]", "", "412 34 567"],
  ["FI", "358", 6, 11, "[1-9]", "0", "41 2345678"],
  ["IL", "972", 8, 9, "[1-9]", "0", "50 123 4567"],
  ["AE", "971", 8, 9, "[1-9]", "0", "50 123 4567"],
  ["PH", "63", 10, 10, "[2-9]", "0", "917 123 4567"],
  ["AU", "61", 9, 9, "[2-9]", "0", "412 345 678"],
  ["NZ", "64", 8, 10, "[2-9]", "0", "21 123 4567"],
  ["IN", "91", 10, 10, "[1-9]", "0", "98765 43210"],
  ["JP", "81", 9, 10, "[1-9]", "0", "90 1234 5678"],
  ["NG", "234", 8, 10, "[1-9]", "0", "803 123 4567"],
  ["GH", "233", 9, 9, "[1-9]", "0", "24 123 4567"],
  ["KE", "254", 9, 9, "[1-9]", "0", "712 345678"],
  ["ZA", "27", 9, 9, "[1-9]", "0", "71 123 4567"],
  ["MA", "212", 9, 9, "[5-8]", "0", "6 12 34 56 78"],
  ["DZ", "213", 8, 9, "[1-9]", "0", "551 23 45 67"],
  ["TN", "216", 8, 8, "[2-9]", "", "20 123 456"],
  ["SN", "221", 9, 9, "[3-9]", "", "77 123 45 67"],
  ["CI", "225", 8, 10, "[0-9]", "", "01 23 45 67 89"],
  ["CM", "237", 9, 9, "[2-9]", "", "6 71 23 45 67"],
];

export const COUNTRY = Object.fromEntries(
  ROWS.map(([iso, dial, min, max, first, trunk, ex]) => [iso, { iso, dial, min, max, first: new RegExp(`^${first}`), trunk, ex }])
);
COUNTRY[OTHER] = { iso: OTHER, dial: "", min: 6, max: 14, first: /^[1-9]/, trunk: "", ex: "+44 7400 123456" };
export const COUNTRIES = ROWS.map(([iso, dial, , , , , ex]) => ({ iso, dial, ex }));

const BY_DIAL = {};
for (const [iso, dial] of ROWS) (BY_DIAL[dial] ||= []).push(iso);
const isoForDial = (dial, prefer = "") => {
  const l = BY_DIAL[dial];
  return l ? (l.includes(prefer) ? prefer : l[0]) : "";
};

export const phoneExample = (iso) => (COUNTRY[iso] || COUNTRY[OTHER]).ex;
export const dialOf = (iso) => (COUNTRY[iso] ? COUNTRY[iso].dial : "");
// États-Unis et Canada : la mention sur les frais de SMS et de données s'ajoute à l'accord.
export const consentRegion = (iso) => (iso === "US" || iso === "CA" ? "us" : "default");

// Pays présélectionné : celui de la connexion (en-tête de l'hébergeur), sinon la région de la langue du navigateur (fr-CA, en-GB, es-MX…),
// sinon un pays par défaut pour la langue de la page. Rien n'est enregistré : c'est seulement la valeur de départ de la liste.
const LANG_COUNTRY = { fr: "FR", en: "US", es: "ES", pt: "BR" };
export function defaultCountry({ geo = "", nav = "", lang = "fr" } = {}) {
  const g = String(geo || "").toUpperCase();
  if (g !== OTHER && COUNTRY[g]) return g;
  const m = /[-_]([A-Za-z]{2})\b/.exec(String(nav || ""));
  const r = m ? m[1].toUpperCase() : "";
  if (r !== OTHER && COUNTRY[r]) return r;
  return LANG_COUNTRY[lang] || "FR";
}

// Numéro tapé au format international (+33 6 12…, 0033 6 12…) : pays reconnu par l'indicatif (le plus long d'abord) et numéro national.
// Renvoie null si le texte n'est pas au format international, ou si l'indicatif n'est pas dans la liste.
export function splitInternational(raw, current = "") {
  const t = String(raw ?? "").trim();
  let digits;
  if (t.startsWith("+")) digits = t.replace(/\D/g, "");
  else if (/^00\d/.test(t.replace(/[\s().\-/]/g, ""))) digits = t.replace(/\D/g, "").slice(2);
  else return null;
  for (const n of [3, 2, 1]) {
    const dial = digits.slice(0, n);
    const iso = dial.length === n ? isoForDial(dial, current) : "";
    if (iso) return { iso, dial, national: digits.slice(n) };
  }
  return null;
}

// Vérifie un numéro pour un pays. { ok: true, iso, dial, national, e164 } ou { ok: false, error: "empty" | "chars" | "length" | "format" }.
// Un numéro international (+indicatif) l'emporte sur le pays choisi dans la liste : « iso » donne alors le pays réellement reconnu.
export function checkPhone(iso, raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: false, error: "empty" };
  if (text.length > 40 || !/^[+\d\s().\-/]+$/.test(text)) return { ok: false, error: "chars" };
  let country = COUNTRY[iso] || null;
  let digits = "";
  const intl = splitInternational(text, iso);
  const wantsIntl = text.startsWith("+") || /^00\d/.test(text.replace(/[\s().\-/]/g, ""));
  if (intl) {
    country = COUNTRY[intl.iso];
    digits = intl.national;
  } else if (wantsIntl) {
    // Indicatif absent de la liste : accepté seulement avec « Autre pays » (numéro international complet, 8 à 15 chiffres).
    if (iso !== OTHER) return { ok: false, error: "format" };
    const all = text.startsWith("+") ? text.replace(/\D/g, "") : text.replace(/\D/g, "").slice(2);
    if (all.length < 8 || all.length > 15 || !/^[1-9]/.test(all)) return { ok: false, error: all.length < 8 || all.length > 15 ? "length" : "format" };
    return { ok: true, iso: OTHER, dial: "", national: all, e164: `+${all}` };
  } else {
    if (!country) return { ok: false, error: "format" };
    if (iso === OTHER) return { ok: false, error: "format" }; // « Autre pays » demande le format international
    digits = text.replace(/\D/g, "");
  }
  if (!digits) return { ok: false, error: "empty" };
  // Formes possibles du numéro national : tel quel, ou sans le préfixe national (0 de tête, 1 américain…).
  const forms = [digits];
  if (country.trunk && digits.startsWith(country.trunk)) forms.push(digits.slice(country.trunk.length));
  let lengthOk = false;
  for (const d of forms) {
    if (d.length < country.min || d.length > country.max) continue;
    lengthOk = true;
    if (country.first.test(d)) return { ok: true, iso: country.iso, dial: country.dial, national: d, e164: `+${country.dial}${d}` };
  }
  return { ok: false, error: lengthOk ? "format" : "length" };
}

// ---------- Nom, prénom, e-mail ----------
export const cleanName = (v) => String(v ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}'’.\- ]*$/u;
// Forme usuelle des adresses (celle des formulaires HTML) : pas d'espace, pas de virgule, un point dans le domaine.
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
export const isEmail = (v) => {
  const e = String(v ?? "").trim();
  return e.length <= 254 && e.indexOf("@") <= 64 && EMAIL_RE.test(e) && /[A-Za-z]{2,}$/.test(e.split("@")[1] || "") && !e.includes("..");
};

// Fautes de frappe courantes dans le domaine : proposées à la personne, jamais imposées.
const TYPOS = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmaill.com": "gmail.com", "gmail.con": "gmail.com", "gnail.com": "gmail.com", "gamil.com": "gmail.com", "gmail.fr": "gmail.com",
  "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmail.con": "hotmail.com", "yahooo.com": "yahoo.com", "yaho.com": "yahoo.com", "yahoo.con": "yahoo.com",
  "outlok.com": "outlook.com", "outlook.con": "outlook.com", "iclod.com": "icloud.com", "icloud.con": "icloud.com", "icoud.com": "icloud.com",
};
export function suggestEmail(v) {
  const e = String(v ?? "").trim();
  const at = e.lastIndexOf("@");
  if (at < 1) return "";
  const fix = TYPOS[e.slice(at + 1).toLowerCase()];
  return fix ? `${e.slice(0, at)}@${fix}` : "";
}

// ---------- Formulaire complet ----------
// Renvoie { ok, errors, clean }. errors : champ → code (« required », « format », « chars », « length »), à traduire par l'écran.
export function validateLead(input, { phoneRequired = PHONE_REQUIRED } = {}) {
  const src = input && typeof input === "object" ? input : {};
  const errors = {};
  const prenom = cleanName(src.prenom);
  const nom = cleanName(src.nom);
  if (!prenom) errors.prenom = "required";
  else if (prenom.length > 60 || !NAME_RE.test(prenom)) errors.prenom = "format";
  if (!nom) errors.nom = "required";
  else if (nom.length > 60 || !NAME_RE.test(nom)) errors.nom = "format";
  const email = String(src.email ?? "").trim();
  if (!email) errors.email = "required";
  else if (!isEmail(email)) errors.email = "format";
  const pays = String(src.pays ?? "").toUpperCase();
  if (!COUNTRY[pays]) errors.pays = "required";
  let phone = null;
  const tel = String(src.tel ?? "").trim();
  if (!tel && !phoneRequired) phone = { ok: true, iso: pays, dial: dialOf(pays), national: "", e164: "" };
  else if (COUNTRY[pays]) {
    const p = checkPhone(pays, tel);
    if (p.ok) phone = p;
    else errors.tel = p.error;
  } else if (!tel) errors.tel = "empty";
  if (src.consent !== true) errors.consent = "required";
  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    clean: ok ? { prenom, nom, email, pays: phone.iso || pays, dial: phone.dial, national: phone.national, e164: phone.e164 } : null,
  };
}

// E-mail préparé (mailto) quand l'envoi automatique ne marche pas : la personne l'envoie elle-même. Toujours en français : c'est Tim qui le lit.
export function fallbackMailto(contact, d) {
  const lines = [
    "Bonjour,", "", "Je souhaite rejoindre le programme créateurs Basketlog.", "",
    `Prénom : ${cleanName(d.prenom)}`, `Nom : ${cleanName(d.nom)}`, `E-mail : ${String(d.email ?? "").trim()}`,
    `Téléphone : ${d.tel ? `${dialOf(d.pays) ? `+${dialOf(d.pays)} ` : ""}${String(d.tel).trim()}` : ""}`, `Pays : ${d.pays || ""}`, "",
    `Équipe : ${d.team || ""}`, `Objectif : ${d.goal || ""} € par mois`, `Style de jeu : ${d.style || ""}`, `Paiement : ${d.pay || ""}`, "", "Merci !",
  ];
  return `mailto:${contact}?subject=${encodeURIComponent("Programme créateurs Basketlog")}&body=${encodeURIComponent(lines.join("\r\n"))}`;
}
