// Parcours « Devenir créateur » (page /createurs) : calculs, données et génération des matchs d'exemple.
// Porté le 02/12/2026 depuis la maquette Claude Design faite d'après la vidéo de TrendSaaS.ai (onboarding de ses clippers) :
// équipe, objectif en euros, style de jeu, moyen de paiement, potentiel de gains, génération avec attente, résultats.
// Les logos d'équipes viennent de lib/teams.js (les mêmes fichiers que le reste du site) ; ceux des moyens de paiement sont les
// fichiers officiels des marques, rangés dans public/pay/ et branchés dans PAYMENTS (voir le commentaire de PAYMENTS).
// Aucune dépendance à Next ni au réseau (tests sous Node : tests/createurs.mjs).
import { CREATOR_COMMISSION } from "./commission.js";
import { PRICES } from "./pricing.js";

export const CONTACT = "contact@basketlog-app.com";

export const GOAL_MIN = 100;
export const GOAL_MAX = 5000;
export const GOAL_STEP = 50;
export const GOAL_DEFAULT = 1000;
export const GOAL_CHIPS = [250, 500, 1000, 2000, 5000];
export const DAYS_PER_MONTH = 30;

// Attente avant l'affichage des matchs (la maquette : 8 s, réglable de 2 à 60 s avec ?attente=… dans l'adresse).
export const WAIT_DEFAULT = 8;
export const WAIT_MIN = 2;
export const WAIT_MAX = 60;
export const clampWait = (v) => Math.max(WAIT_MIN, Math.min(WAIT_MAX, Number(v) || WAIT_DEFAULT));

const round2 = (x) => Math.round(x * 100) / 100;

// Ce que touche un créateur : 40 % du prix HORS taxes (lib/commission.js), chaque mois pour un abonné Pro tant qu'il reste abonné,
// une seule fois pour un Lifetime. Les prix viennent de lib/pricing.js : un changement de prix met la page à jour toute seule.
export function commissionPlan(prices = PRICES.EUR, rate = CREATOR_COMMISSION) {
  return {
    pct: Math.round(rate * 100),
    proHt: prices.pro,
    lifetimeHt: prices.lifetime,
    perSub: round2(prices.pro * rate), // 9,99 € x 40 % = 4,00 €
    perLifetime: round2(prices.lifetime * rate), // 99,99 € x 40 % = 40,00 €
  };
}

export const clampGoal = (v) => Math.max(GOAL_MIN, Math.min(GOAL_MAX, parseInt(v, 10) || GOAL_DEFAULT));
// Abonnés Pro actifs pour atteindre l'objectif, chiffre d'affaires hors taxes que cela représente, objectif par jour.
export const subscribersFor = (goal, perSub) => Math.ceil(goal / perSub);
export const revenueFor = (subs, proHt) => round2(subs * proHt);
export const perDay = (goal) => goal / DAYS_PER_MONTH;

// Paliers (mêmes seuils que la maquette) : identifiant ; le nom affiché est dans lib/createurs-copy.js.
export function tierOf(goal) {
  if (goal >= 2500) return "mvp";
  if (goal >= 1000) return "allstar";
  if (goal >= 300) return "titulaire";
  return "rookie";
}

// Nombre dans la langue de la page (espace fine insécable pour les milliers en français).
export const fmtNum = (n, locale = "fr-FR", dec = 0) => new Intl.NumberFormat(locale, { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(n);

// Recherche sans accents ni majuscules : « Beşiktaş » se trouve avec « besiktas ».
export const normalize = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// ---------- Équipes ----------
// NBA : les 30 franchises de lib/teams.js, avec leurs logos (ESPN, redimensionnés par lib/img.js) : exactement ceux du reste du site.
// `key` distingue les ligues (le code « MIL » existe en NBA et en EuroLeague) ; la ville est le nom complet sans le surnom.
export const nbaTiles = (teams) =>
  teams.map((t) => ({
    key: `nba:${t.abbr}`,
    league: "NBA",
    abbr: t.abbr,
    city: t.name.endsWith(t.short) ? t.name.slice(0, t.name.length - t.short.length).trim() : "",
    nick: t.short,
    name: t.name,
    logo: t.logo || null,
  }));

// Clubs d'EuroLeague depuis les matchs de la saison (lib/euroleague.js : getELGames, mêmes données et mêmes écussons que les pages
// EuroLeague du site, gardées en cache 10 minutes).
export function clubsFromGames(games) {
  const seen = new Map();
  for (const g of games || []) {
    for (const c of [g?.home, g?.away]) {
      if (c?.id && !seen.has(c.id)) seen.set(c.id, { id: c.id, name: c.name, short: c.short, abbr: c.abbr, logo: c.logo || null });
    }
  }
  return [...seen.values()];
}

// Secours quand l'API EuroLeague ne répond pas à temps : les noms seulement (pas d'écusson), jamais de page vide.
export const EURO_FALLBACK = [
  ["EFS", "Anadolu Efes"], ["BSK", "Baskonia"], ["BJK", "Beşiktaş"], ["CZV", "Crvena Zvezda"], ["DUB", "Dubai Basketball"],
  ["BAR", "FC Barcelona"], ["BAY", "FC Bayern Munich"], ["FEN", "Fenerbahçe"], ["HTA", "Hapoel Tel Aviv"], ["ASV", "LDLC ASVEL"],
  ["MTA", "Maccabi Tel Aviv"], ["MIL", "Olimpia Milano"], ["OLY", "Olympiacos"], ["PAO", "Panathinaikos"], ["PRS", "Paris Basketball"],
  ["PAR", "Partizan"], ["MAD", "Real Madrid"], ["VAL", "Valencia Basket"], ["VIR", "Virtus Bologna"], ["ZAL", "Žalgiris"],
].map(([id, name]) => ({ id, name, short: name, abbr: id, logo: null }));

export function euroTiles(clubs) {
  const list = Array.isArray(clubs) && clubs.length ? clubs : EURO_FALLBACK;
  return list
    .map((c) => ({ key: `el:${c.id}`, league: "EuroLeague", abbr: c.abbr || c.id, city: "", nick: c.short || c.name, name: c.name || c.short, logo: c.logo || null }))
    .sort((a, b) => a.nick.localeCompare(b.nick, "fr"));
}

// Liste affichée à l'étape 1 : la ligue choisie, ou toutes les équipes dont le nom correspond à la recherche.
export function filterTeams(all, league, query) {
  const q = normalize(query).trim();
  if (!q) return all.filter((t) => t.league === league);
  return all.filter((t) => normalize(`${t.name} ${t.nick} ${t.city} ${t.abbr}`).includes(q));
}

// ---------- Moyens de paiement ----------
// Ordre demandé par Tim : PayPal, Boursorama, PixPay, Revolut. Les logos ne sont jamais dessinés ni recopiés à la main : seuls
// les fichiers officiels des marques sont placés dans public/pay/, puis renseignés dans `logo` ; la tuile les affiche sur fond blanc,
// sans les déformer. Sans fichier, la tuile reste neutre (initiale) et le nom s'affiche en texte.
// Fichiers en place (récupérés le 02/12/2026, avec l'accord de Tim, sur les pages des marques) :
// - PayPal : /pay/paypal.png = « PayPal-Logo-Black-RGB.png » du kit presse officiel https://newsroom.paypal-corp.com/media-resources
//   (PayPal-Logo-Black-2024.zip), réduit à 240 × 81 px dans les mêmes proportions, transparence à 16 niveaux pour le poids ;
// - Revolut : /pay/revolut.svg = « Revolut-01-retail-wordmark-FINAL-01.svg » du pack officiel
//   https://developer.revolut.com/docs/resources/open-banking-logo-guidelines (Main(Retail)-Logo-package.zip), fichier inchangé.
//   Règles de la marque : jamais sous 80 px de large, zone libre autour du logo, noir ou blanc seulement, ni déformé ni rogné.
// Pas encore de fichier officiel public pour BoursoBank et Pixpay (aucun kit publié) : à ajouter quand Tim les fournit.
// Chaque marque garde ses règles d'usage : à revérifier avant toute mise en production.
export const PAYMENTS = [
  { id: "paypal", name: "PayPal", letter: "P", logo: "/pay/paypal.png" },
  { id: "boursorama", name: "BoursoBank", letter: "B", logo: null },
  { id: "pixpay", name: "Pixpay", letter: "P", logo: null },
  { id: "revolut", name: "Revolut", letter: "R", logo: "/pay/revolut.svg" },
];

// ---------- Génération des matchs d'exemple ----------
// Générateur pseudo-aléatoire à graine : mêmes choix pour la même équipe et la même version, d'autres matchs à chaque « Régénérer ».
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// {T} : ton équipe, {O} : l'adversaire.
export const fillHook = (tpl, t, o) => tpl.split("{T}").join(t).split("{O}").join(o);

// Accroche d'exemple de l'étape 3 : adversaire choisi toujours de la même façon pour une équipe.
export function sampleHook(team, style, teams) {
  const rivals = teams.filter((t) => t.league === team.league && t.key !== team.key);
  if (!rivals.length) return "";
  return fillHook(style.hooks[0], team.nick, rivals[hash(team.key) % rivals.length].nick);
}

// Matchs d'EXEMPLE (aucun vrai calendrier ni vraie probabilité : l'écran le dit) : 4 matchs de l'équipe, jusqu'à 4 autres matchs
// de sa ligue. `copy` : jours, « à domicile / à l'extérieur » et niveaux de confiance dans la langue de la page.
export function buildMatches({ team, teams, style, gen, copy }) {
  const rnd = rng(hash(`${team.key}|${gen}`));
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  const pool = shuffle(teams.filter((t) => t.league === team.league && t.key !== team.key));
  const pick = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 4).sort((x, y) => x - y);
  const off = Math.floor(rnd() * style.hooks.length);
  const mine = pool.slice(0, 4).map((o, k) => {
    const home = rnd() < 0.5;
    const p = 40 + Math.floor(rnd() * 36);
    const diff = Math.abs(p - 50);
    return {
      a: team,
      b: o,
      when: copy.days[pick[k]],
      venue: home ? copy.home : copy.away,
      p,
      q: 100 - p,
      conf: diff >= 18 ? copy.conf.high : diff >= 9 ? copy.conf.mid : copy.conf.low,
      hook: fillHook(style.hooks[(off + k) % style.hooks.length], team.nick, o.nick),
      style: style.title,
    };
  });
  const rest = pool.slice(4);
  const others = [];
  for (let k = 0; k + 1 < rest.length && others.length < 4; k += 2) {
    const p = 38 + Math.floor(rnd() * 36);
    others.push({ a: rest[k], b: rest[k + 1], title: `${rest[k].nick} – ${rest[k + 1].nick}`, when: copy.days[Math.floor(rnd() * 6)], p, q: 100 - p });
  }
  return { mine, others };
}

// ---------- Écran de recherche (chrono d'attente) ----------
// Une ligne par réponse de la personne (équipe, objectif, style, paiement : l'ordre des questions), puis deux étapes fixes
// (probabilités, accroches). LOAD_THRESHOLDS : % de progression à partir duquel chaque ligne démarre ; elle est faite dès que la suivante démarre.
export const LOAD_ANSWERS = 4; // nombre de lignes qui sont des réponses de la personne
export const LOAD_THRESHOLDS = [0, 14, 28, 42, 58, 80];
export const LOAD_HOLD_MS = 700; // « Terminé » reste affiché un instant avant les matchs

// État d'une ligne : "done", "active" ou "todo".
export function loadState(pct, i) {
  const done = pct >= (i < LOAD_THRESHOLDS.length - 1 ? LOAD_THRESHOLDS[i + 1] : 100);
  if (done) return "done";
  return pct >= LOAD_THRESHOLDS[i] ? "active" : "todo";
}

// Phase du texte de progression : 0 pendant les quatre réponses, 1 pendant le calcul, 2 presque prêt, 3 terminé.
export function phaseOf(pct) {
  if (pct >= 100) return 3;
  if (pct >= LOAD_THRESHOLDS[LOAD_THRESHOLDS.length - 1]) return 2;
  return pct >= LOAD_THRESHOLDS[LOAD_ANSWERS] ? 1 : 0;
}

// Valeur affichée sur chaque ligne (c = textes de la langue) : les quatre réponses de la personne, puis les valeurs fixes des deux dernières.
export function loadValues(c, { team, goal, style, pay }) {
  return c.load.rows.map((r) => {
    if (r.id === "team") return team.name;
    if (r.id === "goal") return c.load.goalValue(c.eur(fmtNum(goal, c.locale)));
    if (r.id === "style") return style.title;
    if (r.id === "pay") return pay.name;
    return r.value || "";
  });
}

// Secondes restantes -> « 07 » et « 4 » (affiché 07.4).
export function clockParts(left) {
  const l = Math.max(0, Number(left) || 0);
  const whole = Math.floor(l);
  return { main: whole < 10 ? `0${whole}` : String(whole), dec: String(Math.min(9, Math.floor((l - whole) * 10))) };
}

// Lien « Rejoindre le programme » : un e-mail déjà rempli avec les choix de la personne.
export const mailtoHref = (subject, lines) => `mailto:${CONTACT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\r\n"))}`;
