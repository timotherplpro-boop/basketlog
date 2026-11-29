// Offre Black Friday 2026 de Basketlog (décision de Tim, 27/11/2026 19 h 13 : « moins 25 % peut-être, ou moins 30 comme tu
// veux » ; choix retenu : -30 %) pour faire les premières ventes.
//   - Code BLACKFRIDAY, remise de 30 %, jusqu'au lundi 30/11/2026 à 23:59:59 heure de Paris (2026-11-30T22:59:59Z).
//   - Lifetime : paiement unique, 99,99 € -> 69,99 €.
//   - Pro : code remisé sur 2 mois chez Whop. Depuis le 28/11/2026, l'essai est 1 jour gratuit : 6,99 €/mois les 2 premiers
//     mois, ensuite 9,99 €/mois (vérifié le 28/11 sur la page de paiement Whop : « 30 % de réduction, 2 premiers mois »,
//     0,00 € aujourd'hui, 6,99 € par mois après l'essai). Avant, avec l'essai de 3 jours à 1 € : 0,70 € puis 6,99 €.
//   - Prix hors taxes, comme partout sur le site. Une seule utilisation par client. Prix de référence barrés : 99,99 € et 9,99 €
//     (prix le plus bas des 30 derniers jours, obligatoire en droit français).
//   - Demande de Tim du 29/11/2026 à 13 h 16 : « Enlève le Black Friday sur le site. » Depuis BF.SHOWN_UNTIL, le site n'affiche
//     plus rien du Black Friday (bfLive faux : bandeau, code mis tout seul sur /pro, offre de dernière chance, visuel, lignes des
//     posts automatiques, de la newsletter et des notifications). Puis à 14 h 14 (« il y a encore le Black Friday ») : le code
//     n'est plus accepté non plus (BF.CODE_UNTIL, bfCodeLive), il est désactivé chez Whop et retiré des CGV.
// Aucune dépendance (ni Next, ni le réseau) : importé par le serveur, par les pages et par les tests (tests/unit.mjs).
// La création du code chez Whop est dans lib/whop-promo.js (ensurePromo), sa vérification dans lib/exit-offer.js (liveBf).
// Les mêmes dates et le même code sont recopiés à la main dans scripts/short/texts.mjs (script autonome) : un test les compare.

export const BF = {
  CODE: "BLACKFRIDAY",
  PCT: 30,
  MONTHS: 2, // durée du code chez Whop : les 2 premiers mois de Pro (après le jour gratuit)
  END: "2026-11-30T22:59:59Z", // lundi 30/11/2026 23:59:59, heure de Paris (UTC+1) : fin de validité du code
  SHOWN_UNTIL: "2026-11-29T12:16:00Z", // dimanche 29/11/2026 13 h 16 à Paris : le site n'affiche plus l'offre (demande de Tim)
  CODE_UNTIL: "2026-11-29T13:14:00Z", // dimanche 29/11/2026 14 h 14 à Paris : le code n'est plus accepté (Tim : « Attention parce qu'il y a encore le Black Friday »)
  PATH: "/pro",
};
export const BF_END_MS = Date.parse(BF.END);
export const BF_SHOWN_UNTIL_MS = Math.min(BF_END_MS, Date.parse(BF.SHOWN_UNTIL));
export const BF_CODE_UNTIL_MS = Math.min(BF_END_MS, Date.parse(BF.CODE_UNTIL));

// Offre affichée par le site ? (bandeau, code mis tout seul, offre de dernière chance, posts, newsletter, notifications)
export const bfLive = (now = Date.now()) => Number(now) <= BF_SHOWN_UNTIL_MS;
// Code BLACKFRIDAY encore accepté ? (tapé à la main ou arrivé par le lien d'un post déjà publié). Prévu jusqu'au lundi 30/11,
// arrêté le dimanche 29/11 à 14 h 14 (Paris) à la demande de Tim : ensuite le site le refuse et la tâche /api/cron/relance le
// désactive chez Whop.
export const bfCodeLive = (now = Date.now()) => Number(now) <= BF_CODE_UNTIL_MS;

// Prix de référence (barrés) et prix remisés, en euros, arrondis au centime comme Whop. Hors taxes.
const cents = (eur) => Math.round(eur * (100 - BF.PCT)) / 100;
export const BF_PRICES = {
  trialWas: 0, trial: 0, // essai Pro : 1 jour gratuit depuis le 28/11/2026 (avant : 3 jours à 1 €, soit 0,70 €)
  proWas: 9.99, pro: cents(9.99), // 2 premiers mois de Pro, puis 9,99 €/mois
  lifetimeWas: 99.99, lifetime: cents(99.99), // paiement unique
};

const LANGS = ["fr", "en", "es", "pt"];
export const bfLang = (lang) => (LANGS.includes(lang) ? lang : "fr");

// « 69,99 € » (français, espagnol, portugais) ; « €69.99 » (anglais). Prix toujours en euros : le paiement se fait en euros.
export function bfEur(n, lang = "fr") {
  const s = (Math.round(n * 100) / 100).toFixed(2);
  return bfLang(lang) === "en" ? `€${s}` : `${s.replace(".", ",")} €`;
}

// Lien de l'offre dans la langue : /pro?code=BLACKFRIDAY (français sans préfixe, /en, /es, /pt). `utm` : repère de campagne facultatif.
export function bfPath(lang = "fr", utm = "") {
  const l = bfLang(lang);
  return `${l === "fr" ? "" : `/${l}`}${BF.PATH}?code=${BF.CODE}${utm ? `&${utm}` : ""}`;
}

const pct = (lang) => (bfLang(lang) === "en" ? `${BF.PCT}%` : `-${BF.PCT} %`);

// Bandeau du haut des pages (components/BlackFridayBar.jsx).
export function bfBar(lang = "fr") {
  const l = bfLang(lang);
  return {
    fr: { title: "Black Friday", full: `${pct(l)} sur Pro et Lifetime avec le code ${BF.CODE}, jusqu'à lundi minuit`, short: `${pct(l)} avec le code ${BF.CODE}`, close: "Masquer le bandeau Black Friday" },
    en: { title: "Black Friday", full: `${pct(l)} off Pro and Lifetime with code ${BF.CODE}, until Monday midnight`, short: `${pct(l)} off with code ${BF.CODE}`, close: "Hide the Black Friday banner" },
    es: { title: "Black Friday", full: `${pct(l)} en Pro y Lifetime con el código ${BF.CODE}, hasta el lunes a medianoche`, short: `${pct(l)} con el código ${BF.CODE}`, close: "Ocultar el banner del Black Friday" },
    pt: { title: "Black Friday", full: `${pct(l)} no Pro e no Lifetime com o código ${BF.CODE}, até segunda-feira à meia-noite`, short: `${pct(l)} com o código ${BF.CODE}`, close: "Ocultar o banner da Black Friday" },
  }[l];
}

// Ligne courte des posts automatiques (Bluesky, Telegram, X, Facebook, LinkedIn), sans le lien ni l'émoji de tête.
export function bfLine(lang = "fr") {
  const l = bfLang(lang);
  return {
    fr: `Black Friday : ${pct(l)} sur Pro et Lifetime avec le code ${BF.CODE}`,
    en: `Black Friday: ${pct(l)} off Pro and Lifetime with code ${BF.CODE}`,
    es: `Black Friday: ${pct(l)} en Pro y Lifetime con el código ${BF.CODE}`,
    pt: `Black Friday: ${pct(l)} no Pro e no Lifetime com o código ${BF.CODE}`,
  }[l];
}

// Bloc de la newsletter du dimanche : texte complet (prix en euros, hors taxes) et libellé du bouton.
export function bfNewsletter(lang = "fr") {
  const l = bfLang(lang);
  const P = BF_PRICES, e = (n) => bfEur(n, l);
  return {
    fr: { text: `🖤 Black Friday, jusqu'à lundi minuit : ${pct(l)} sur Pro et Lifetime avec le code ${BF.CODE}. Lifetime à ${e(P.lifetime)} au lieu de ${e(P.lifetimeWas)} ; Pro : 1 jour gratuit, puis ${e(P.pro)}/mois pendant ${BF.MONTHS} mois (${e(P.proWas)}/mois ensuite). Prix hors taxes.`, label: "Profiter du Black Friday" },
    en: { text: `🖤 Black Friday, until Monday midnight: ${pct(l)} off Pro and Lifetime with code ${BF.CODE}. Lifetime for ${e(P.lifetime)} instead of ${e(P.lifetimeWas)}; Pro: 1 free day, then ${e(P.pro)}/month for ${BF.MONTHS} months (${e(P.proWas)}/month after that). Prices exclude tax.`, label: "Get the Black Friday deal" },
    es: { text: `🖤 Black Friday, hasta el lunes a medianoche: ${pct(l)} en Pro y Lifetime con el código ${BF.CODE}. Lifetime por ${e(P.lifetime)} en lugar de ${e(P.lifetimeWas)}; Pro: 1 día gratis, luego ${e(P.pro)}/mes durante ${BF.MONTHS} meses (${e(P.proWas)}/mes después). Precios sin impuestos.`, label: "Aprovechar el Black Friday" },
    pt: { text: `🖤 Black Friday, até segunda-feira à meia-noite: ${pct(l)} no Pro e no Lifetime com o código ${BF.CODE}. Lifetime por ${e(P.lifetime)} em vez de ${e(P.lifetimeWas)}; Pro: 1 dia grátis, depois ${e(P.pro)}/mês durante ${BF.MONTHS} meses (${e(P.proWas)}/mês depois). Preços sem impostos.`, label: "Aproveitar a Black Friday" },
  }[l];
}

// Notification (web push), une par langue : titre court, corps d'une ligne, lien dans la langue.
export function bfPush(lang = "fr") {
  const l = bfLang(lang);
  const url = `${bfPath(l, "utm_source=push&utm_medium=notification&utm_campaign=black-friday")}`;
  return {
    fr: { title: "🖤 Black Friday Basketlog", body: `${pct(l)} sur Pro et Lifetime avec le code ${BF.CODE}, jusqu'à lundi minuit →`, url },
    en: { title: "🖤 Basketlog Black Friday", body: `${pct(l)} off Pro and Lifetime with code ${BF.CODE}, until Monday midnight →`, url },
    es: { title: "🖤 Black Friday Basketlog", body: `${pct(l)} en Pro y Lifetime con el código ${BF.CODE}, hasta el lunes a medianoche →`, url },
    pt: { title: "🖤 Black Friday Basketlog", body: `${pct(l)} no Pro e no Lifetime com o código ${BF.CODE}, até segunda-feira à meia-noite →`, url },
  }[l];
}

// Texte de l'annonce unique (?bf=1) : Bluesky (300 graphèmes au plus) et Telegram (HTML), en français comme tous les réseaux
// de Basketlog depuis le 24/11/2026. `shown` : adresse affichée (sans https://), la même que celle du lien cliquable.
export const BF_MARK = "🖤 BLACK FRIDAY";
export const BF_SHOWN = `basketlog-app.com${bfPath("fr")}`;
export function bfAnnounce() {
  const P = BF_PRICES, e = (n) => bfEur(n, "fr");
  return {
    mark: BF_MARK,
    shown: BF_SHOWN,
    url: `https://${BF_SHOWN}`,
    // Bluesky : court (la limite est de 300 signes, l'adresse comprise).
    bluesky: (tags) => `${BF_MARK}\n\n${pct("fr")} sur Pro et Lifetime avec le code ${BF.CODE}, jusqu'à lundi minuit.\nLifetime ${e(P.lifetime)} au lieu de ${e(P.lifetimeWas)} · Pro : 1 jour gratuit, puis ${e(P.pro)}/mois pendant ${BF.MONTHS} mois (hors taxes)\n\n👉 ${BF_SHOWN}\n\n${tags.map((t) => `#${t}`).join(" ")}`,
    // Telegram : un peu plus complet. `link` : l'adresse déjà balisée en lien HTML.
    telegram: (link, tags) => `${BF_MARK} 🏀\n\n${pct("fr")} sur Basketlog Pro et Lifetime avec le code ${BF.CODE}, jusqu'à lundi minuit.\n\n• Lifetime : ${e(P.lifetime)} au lieu de ${e(P.lifetimeWas)} (paiement unique)\n• Pro : 1 jour gratuit, puis ${e(P.pro)}/mois pendant ${BF.MONTHS} mois (${e(P.proWas)}/mois ensuite)\n\nPrix hors taxes, une seule utilisation par client.\n👉 ${link}\n\n${tags.map((t) => `#${t}`).join(" ")}`,
    tags: ["BlackFriday", "NBA", "Basket"],
  };
}
