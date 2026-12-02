// Parcours « Devenir créateur » (page /createurs) : calculs de gains, équipes, générateur de matchs d'exemple, textes, e-mail « Rejoindre ».
// Aucun serveur ni réseau : tout vient de lib/createurs-onboarding.js et lib/createurs-copy.js. Appelé par tests/unit.mjs.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PRICES } from "../lib/pricing.js";
import { TEAMS } from "../lib/teams.js";
import { COPY, copyFor } from "../lib/createurs-copy.js";
import {
  CONTACT, EURO_FALLBACK, GOAL_CHIPS, GOAL_DEFAULT, GOAL_MAX, GOAL_MIN, GOAL_STEP, LOAD_HOLD_MS, LOAD_THRESHOLDS, PAYMENTS, WAIT_DEFAULT, WAIT_MAX, WAIT_MIN,
  buildMatches, clampGoal, clampWait, clockParts, clubsFromGames, commissionPlan, euroTiles, filterTeams, fmtNum, hash, loadState, loadValues,
  mailtoHref, nbaTiles, normalize, perDay, phaseOf, revenueFor, rng, sampleHook, subscribersFor, tierOf,
} from "../lib/createurs-onboarding.js";

const fr = COPY.fr;

export async function createursTests({ ok, ko, eq }) {
  console.log("Parcours créateur (/createurs)");

  // ----- Commission : mêmes sources que le reste du site (40 % du prix HT) -----
  const plan = commissionPlan(PRICES.EUR);
  eq("Plan : 40 % de commission", plan.pct, 40);
  eq("Plan : Pro à 9,99 € HT", plan.proHt, 9.99);
  eq("Plan : 4,00 € par abonné Pro et par mois", plan.perSub, 4);
  eq("Plan : 40,00 € par vente Lifetime (99,99 € HT)", [plan.lifetimeHt, plan.perLifetime], [99.99, 40]);
  eq("Plan : paramétré par les prix, pas en dur", commissionPlan({ pro: 20, lifetime: 100 }, 0.5), { pct: 50, proHt: 20, lifetimeHt: 100, perSub: 10, perLifetime: 50 });

  // ----- Objectif en euros -----
  eq("Objectif : 1 000 € → 250 abonnés", subscribersFor(1000, plan.perSub), 250);
  eq("Objectif : 250 € → 63 abonnés (arrondi au-dessus)", subscribersFor(250, plan.perSub), 63);
  eq("Objectif : 100 € → 25 abonnés", subscribersFor(100, plan.perSub), 25);
  eq("Objectif : 5 000 € → 1 250 abonnés", subscribersFor(5000, plan.perSub), 1250);
  eq("Objectif : l'arrondi ne descend jamais sous l'objectif", [100, 150, 250, 350, 1000, 4950].every((g) => subscribersFor(g, plan.perSub) * plan.perSub >= g), true);
  eq("Chiffre d'affaires HT : 250 abonnés × 9,99 €", revenueFor(250, plan.proHt), 2497.5);
  eq("Par jour : 1 000 € → 33,33 €", Math.round(perDay(1000) * 100) / 100, 33.33);
  eq("Curseur : 100 à 5 000 € par pas de 50, 1 000 € au départ", [GOAL_MIN, GOAL_MAX, GOAL_STEP, GOAL_DEFAULT], [100, 5000, 50, 1000]);
  eq("Montants proposés : tous dans la plage et sur le pas", GOAL_CHIPS.every((v) => v >= GOAL_MIN && v <= GOAL_MAX && v % GOAL_STEP === 0), true);
  eq("clampGoal : bornes, texte du curseur, valeur absente", [clampGoal(10), clampGoal(99999), clampGoal("750"), clampGoal("abc"), clampGoal(undefined)], [100, 5000, 750, 1000, 1000]);
  eq("Paliers : 299 / 300 / 999 / 1 000 / 2 499 / 2 500 €", [299, 300, 999, 1000, 2499, 2500].map(tierOf), ["rookie", "titulaire", "titulaire", "allstar", "allstar", "mvp"]);
  eq("Paliers : tous nommés dans le français", Object.keys(fr.tiers).sort(), ["allstar", "mvp", "rookie", "titulaire"]);

  // ----- Formats -----
  eq("Nombres : espace fine insécable en français", fmtNum(1000, "fr-FR").replace(/\s/g, " "), "1 000");
  eq("Nombres : décimales fixes", fmtNum(4, "fr-FR", 2), "4,00");
  eq("Temps d'attente : 8 s par défaut, 2 à 60 s", [WAIT_DEFAULT, WAIT_MIN, WAIT_MAX], [8, 2, 60]);
  eq("clampWait : bornes et valeur absente", [clampWait(0.5), clampWait("500"), clampWait("12"), clampWait("x"), clampWait(null)], [2, 60, 12, 8, 8]);
  eq("Chrono : 7,4 s → 07.4", clockParts(7.4), { main: "07", dec: "4" });
  eq("Chrono : 12 s → 12.0, négatif → 00.0", [clockParts(12), clockParts(-3)], [{ main: "12", dec: "0" }, { main: "00", dec: "0" }]);
  eq(
    "Écran de recherche : 6 lignes, chacune démarre plus tard que la précédente (a = en cours, d = faite, t = à venir)",
    [0, 13, 14, 27, 28, 41, 42, 57, 58, 79, 80, 99, 100].map((pct) => [0, 1, 2, 3, 4, 5].map((i) => loadState(pct, i)[0]).join("")),
    ["attttt", "attttt", "datttt", "datttt", "ddattt", "ddattt", "dddatt", "dddatt", "ddddat", "ddddat", "ddddda", "ddddda", "dddddd"]
  );
  eq("Écran de recherche : seuils croissants, de 0 % jusqu'à moins de 100 %", [LOAD_THRESHOLDS[0], LOAD_THRESHOLDS.every((t, i, a) => t < 100 && (i === 0 || t > a[i - 1]))], [0, true]);
  eq("Écran de recherche : phases du texte de progression", [0, 57, 58, 79, 80, 99, 100].map(phaseOf), [0, 0, 1, 1, 2, 2, 3]);
  eq("Écran de recherche : « Terminé » reste affiché un instant avant les matchs", LOAD_HOLD_MS >= 300 && LOAD_HOLD_MS <= 1500, true);

  // ----- Équipes -----
  const nba = nbaTiles(TEAMS);
  eq("NBA : 30 équipes", nba.length, 30);
  eq("NBA : clés uniques", new Set(nba.map((t) => t.key)).size, 30);
  eq("NBA : logos du site (ESPN)", nba.every((t) => /^https:\/\/a\.espncdn\.com\/combiner\/i\?img=/.test(t.logo)), true);
  const lakers = nba.find((t) => t.abbr === "LAL");
  eq("NBA : Lakers = ville + surnom", [lakers.city, lakers.nick, lakers.name], ["Los Angeles", "Lakers", "Los Angeles Lakers"]);
  const euroApi = clubsFromGames([
    { home: { id: "PRS", name: "Paris Basketball", short: "Paris", abbr: "PRS", logo: "https://exemple.test/prs.png" }, away: { id: "MIL", name: "Olimpia Milano", short: "Milano", abbr: "MIL" } },
    { home: { id: "PRS", name: "Paris Basketball", short: "Paris", abbr: "PRS" }, away: { id: "ASV", name: "LDLC ASVEL", short: "ASVEL", abbr: "ASV" } },
    { home: null, away: {} },
  ]);
  eq("EuroLeague : clubs dédoublonnés depuis les matchs", euroApi.map((c) => c.id), ["PRS", "MIL", "ASV"]);
  const el = euroTiles(euroApi);
  eq("EuroLeague : tuiles triées, écusson de l'API conservé", [el.map((t) => t.nick), el.find((t) => t.abbr === "PRS").logo], [["ASVEL", "Milano", "Paris"], "https://exemple.test/prs.png"]);
  const elFallback = euroTiles([]);
  eq("EuroLeague : liste de secours si l'API ne répond pas (≥ 18 clubs, sans écusson)", [elFallback.length >= 18, elFallback.every((t) => t.logo === null)], [true, true]);
  eq("EuroLeague : secours aussi sans liste du tout", euroTiles(null).length, EURO_FALLBACK.length);
  const all = [...nba, ...elFallback];
  eq("Clés : « MIL » existe en NBA et en EuroLeague, sans collision", [new Set(all.map((t) => t.key)).size, all.filter((t) => t.abbr === "MIL").length], [all.length, 2]);
  eq("Recherche : sans texte, la ligue choisie", [filterTeams(all, "NBA", "").length, filterTeams(all, "EuroLeague", "").length], [30, elFallback.length]);
  eq("Recherche : sans accent ni majuscule, dans toutes les ligues", [filterTeams(all, "NBA", "BESIKTAS").map((t) => t.abbr), filterTeams(all, "NBA", "zalgiris").map((t) => t.abbr)], [["BJK"], ["ZAL"]]);
  eq("Recherche : « lakers » trouve les Lakers", filterTeams(all, "EuroLeague", "lakers").map((t) => t.abbr), ["LAL"]);
  eq("Recherche : rien de correspondant", filterTeams(all, "NBA", "zzzz"), []);
  eq("normalize : accents et casse", [normalize("Beşiktaş"), normalize("Žalgiris"), normalize("  MIXTE ")], ["besiktas", "zalgiris", "  mixte "]);

  // ----- Moyens de paiement : logos officiels fournis par les marques, jamais redessinés -----
  eq("Paiements : ordre demandé (PayPal, BoursoBank, Pixpay, Revolut)", PAYMENTS.map((p) => p.id), ["paypal", "boursorama", "pixpay", "revolut"]);
  eq("Paiements : noms de marque en texte", PAYMENTS.map((p) => p.name), ["PayPal", "BoursoBank", "Pixpay", "Revolut"]);
  const withLogo = PAYMENTS.filter((p) => p.logo);
  eq("Paiements : un logo renseigné est un fichier de public/pay/ qui existe", withLogo.every((p) => /^\/pay\/[a-z0-9-]+\.(svg|png|webp)$/.test(p.logo) && existsSync(fileURLToPath(new URL(`../public${p.logo}`, import.meta.url)))), true);
  eq("Paiements : PayPal et Revolut ont leur logo officiel", PAYMENTS.filter((p) => p.logo).map((p) => p.id), ["paypal", "revolut"]);
  eq("Paiements : sans fichier officiel (BoursoBank, Pixpay), tuile neutre et jamais un faux logo", PAYMENTS.filter((p) => !p.logo).map((p) => [p.id, p.letter.length]), [["boursorama", 1], ["pixpay", 1]]);
  // Un SVG de marque est du code : on refuse tout ce qui peut exécuter ou charger quelque chose.
  const svgLogos = withLogo.filter((p) => p.logo.endsWith(".svg"));
  eq("Paiements : au moins un logo SVG à contrôler (Revolut)", svgLogos.map((p) => p.id), ["revolut"]);
  for (const p of svgLogos) {
    const code = readFileSync(fileURLToPath(new URL(`../public${p.logo}`, import.meta.url)), "utf8");
    eq(`Logo ${p.name} : SVG sans script, gestionnaire d'événement, lien, image ni foreignObject`, /<script|\son[a-z]+\s*=|href\s*=|<image|<foreignObject|javascript:/i.test(code), false);
    eq(`Logo ${p.name} : vrai SVG avec viewBox (taille respectée par le CSS)`, /<svg[^>]+viewBox=/.test(code), true);
  }
  // Un PNG de marque : signature PNG, et un poids raisonnable (page légère sur mobile).
  for (const p of withLogo.filter((q) => q.logo.endsWith(".png"))) {
    const bytes = readFileSync(fileURLToPath(new URL(`../public${p.logo}`, import.meta.url)));
    eq(`Logo ${p.name} : signature PNG valide`, bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    eq(`Logo ${p.name} : moins de 20 Ko`, bytes.length < 20 * 1024, true);
  }

  // ----- Matchs d'exemple -----
  const team = nba.find((t) => t.abbr === "BOS");
  const style = fr.styles.find((s) => s.id === "meneur");
  const run = (gen, tm = team, list = nba) => buildMatches({ team: tm, teams: list, style, gen, copy: fr.res });
  const a = run(1);
  eq("Matchs : 4 de l'équipe et 4 autres", [a.mine.length, a.others.length], [4, 4]);
  eq("Matchs : mêmes choix pour la même équipe et la même version", run(1), a);
  eq("Matchs : « Régénérer » change les matchs", JSON.stringify(run(2)) !== JSON.stringify(a), true);
  eq("Matchs : l'équipe n'affronte jamais elle-même, adversaires distincts", [a.mine.every((m) => m.a.key === team.key && m.b.key !== team.key), new Set(a.mine.map((m) => m.b.key)).size], [true, 4]);
  eq("Matchs : jours dans l'ordre, jamais deux fois le même", a.mine.map((m) => fr.res.days.indexOf(m.when)).every((v, i, arr) => v >= 0 && (i === 0 || v > arr[i - 1])), true);
  eq("Matchs : probabilités entre 40 et 75 %, somme 100", a.mine.every((m) => m.p >= 40 && m.p <= 75 && m.p + m.q === 100), true);
  eq("Matchs : confiance dans la langue de la page", a.mine.every((m) => Object.values(fr.res.conf).includes(m.conf)), true);
  eq("Matchs : domicile ou extérieur", a.mine.every((m) => [fr.res.home, fr.res.away].includes(m.venue)), true);
  eq("Matchs : accroche remplie (ni {T} ni {O}), avec le nom de l'équipe", a.mine.every((m) => !/[{}]/.test(m.hook) && m.hook.includes("Celtics")), true);
  eq("Matchs : autres matchs de la même ligue, 38 à 73 %", a.others.every((o) => o.a.league === "NBA" && o.b.league === "NBA" && o.p >= 38 && o.p <= 73 && o.p + o.q === 100), true);
  const e = run(1, elFallback[0], elFallback);
  eq("Matchs EuroLeague : restent en EuroLeague", [...e.mine.map((m) => m.b.league), ...e.others.flatMap((o) => [o.a.league, o.b.league])].every((l) => l === "EuroLeague"), true);
  const few = run(1, nba[0], nba.slice(0, 3));
  eq("Matchs : peu d'équipes, pas de plantage ni de doublon", [few.mine.length, few.others.length], [2, 0]);
  const sample = sampleHook(team, style, nba);
  eq("Accroche d'exemple : équipe et adversaire remplis, toujours la même", [sample.includes("Celtics"), /[{}]/.test(sample), sample === sampleHook(team, style, nba)], [true, false, true]);
  eq("Accroche d'exemple : vide s'il n'y a aucun adversaire", sampleHook(team, style, [team]), "");
  eq("Graine : hash et générateur stables", [hash("a"), rng(1)() === rng(1)()], [3826002220, true]);

  // ----- Textes -----
  eq("Textes : français par défaut, repli pour une langue absente", [copyFor("fr") === fr, copyFor("en") === fr, copyFor(undefined) === fr], [true, true, true]);
  eq("Q2 : formule demandée par Tim", fr.q2.title, "Combien d'euros souhaites-tu gagner ?");
  eq("Q1 : « Quelle équipe supportes-tu ? »", fr.q1.title, "Quelle équipe supportes-tu ?");
  eq("Q3 : six postes, hooks à 4 variantes avec {T} et {O}", [fr.styles.length, fr.styles.every((s) => s.hooks.length === 4 && s.hooks.every((h) => h.includes("{T}")))], [6, true]);
  eq("Q3 : postes numérotés 1 à 6, identifiants uniques", [fr.styles.map((s) => s.num).join(""), new Set(fr.styles.map((s) => s.id)).size], ["123456", 6]);
  eq("Final : les chiffres viennent du plan, pas des textes", [fr.q2.sub(plan).includes("40"), fr.final.sub(plan).includes("40"), fr.final.recurring("4,00 €").includes("4,00")], [true, true, true]);
  eq("Final : remise de l'audience sans pourcentage en dur", /\d\s*%/.test(fr.final.audience), false);
  eq("Recherche : une ligne par seuil, les quatre réponses dans l'ordre des questions puis deux étapes fixes", [fr.load.rows.length === LOAD_THRESHOLDS.length, fr.load.rows.map((r) => r.id).join()], [true, "team,goal,style,pay,odds,hooks"]);
  eq("Recherche : quatre phases de progression, trois états", [fr.load.phases.length, Object.keys(fr.load.states).join()], [4, "todo,active,done"]);
  const loadVals = loadValues(fr, { team, goal: 1000, style, pay: PAYMENTS[0] }).map((v) => v.replace(/\s/g, " "));
  eq("Recherche : les quatre réponses de la personne s'affichent, dans l'ordre", loadVals.slice(0, 4), ["Boston Celtics", "1 000 € / mois", "Meneur", "PayPal"]);
  eq("Recherche : chaque ligne a un libellé, une action et une valeur", fr.load.rows.every((r, i) => r.label && r.doing && loadVals[i]), true);
  eq("Recherche : le paiement choisi s'affiche, quel qu'il soit", PAYMENTS.map((p) => loadValues(fr, { team, goal: 250, style, pay: p })[3]), PAYMENTS.map((p) => p.name));
  // Textes fixes + textes fabriqués par les fonctions (avec des valeurs d'exemple).
  const dynamic = [
    fr.q1.next(team), fr.q2.sub(plan), fr.q3.sampleCap(style.title), fr.q3.next(style), fr.q4.next(PAYMENTS[0]), fr.final.sub(plan), fr.final.perDay("33"),
    fr.final.donut(plan), fr.final.recurring("4,00 €"), fr.final.lifetime("40 €"), fr.final.style(style.title), fr.load.sub, fr.load.goalValue("1 000 €"), ...loadValues(fr, { team, goal: 1000, style, pay: PAYMENTS[0] }),
    fr.res.sub(team, style, 1), fr.res.hook(style.title),
    fr.res.mailNote(CONTACT), ...fr.mail.lines({ team: team.name, goal: 1000, style: style.title, pay: "PayPal" }),
  ].join(" ");
  const allText = `${JSON.stringify(fr)} ${dynamic}`.toLowerCase();
  eq("Textes : aucun vocabulaire de paris (Basketlog est un outil d'analyse)", /\b(paris sportifs?|parier|pari|cotes?|mises?|bookmakers?|betting|bets?|gambling)\b/.test(allText), false);
  eq("Textes : aucun « undefined » ni « NaN » dans les phrases fabriquées", /undefined|nan\b|\[object/.test(dynamic.toLowerCase()), false);

  // ----- E-mail « Rejoindre le programme » -----
  const href = mailtoHref(fr.mail.subject, fr.mail.lines({ team: "Boston Celtics", goal: 1000, style: "Meneur", pay: "PayPal" }));
  const url = new URL(href);
  eq("E-mail : adresse de contact", [url.protocol, decodeURIComponent(url.pathname), CONTACT], ["mailto:", "contact@basketlog-app.com", "contact@basketlog-app.com"]);
  eq("E-mail : objet", url.searchParams.get("subject"), "Programme créateurs Basketlog");
  const body = url.searchParams.get("body");
  eq("E-mail : les choix sont dans le message", ["Boston Celtics", "1000 € par mois", "Meneur", "PayPal"].every((s) => body.includes(s)), true);
  const lines = fr.mail.lines({ team: "Boston Celtics", goal: 1000, style: "Meneur", pay: "PayPal" });
  eq("E-mail : une ligne par ligne du modèle, séparées par \\r\\n", [body.split("\r\n").length, body.replace(/\r\n/g, "").includes("\n")], [lines.length, false]);
}
