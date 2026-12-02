import { headers } from "next/headers";
import CreatorOnboarding from "../../components/CreatorOnboarding";
import { pageMeta } from "../../lib/seo";
import { getL } from "../../lib/lang-server";
import { TEAMS } from "../../lib/teams";
import { getELGames, currentSeasonCode } from "../../lib/euroleague";
import { PAYMENTS, clubsFromGames, commissionPlan, euroTiles, nbaTiles } from "../../lib/createurs-onboarding.js";

// Parcours « Devenir créateur » (maquette du 02/12/2026) : page non indexée et liée nulle part pour l'instant.
// Elle ne lit rien dans la base et n'écrit rien : seuls les clubs d'EuroLeague viennent de l'API (mise en cache 10 minutes, la même
// que les pages EuroLeague du site), avec une liste de secours si elle ne répond pas dans les 2,5 secondes.
// À la fin du parcours, la demande d'accès (prénom, nom, e-mail, pays, téléphone) part par e-mail vers la boîte de contact (app/api/createurs).
// Le pays de la connexion (en-tête de l'hébergeur) ne sert qu'à présélectionner le pays de la liste : rien n'est gardé.
export async function generateMetadata() {
  const L = await getL();
  return pageMeta({
    title: "Devenir créateur Basketlog",
    description: "Choisis ton équipe, ton objectif en euros et ton style de jeu, et vois ton potentiel de gains avec le programme créateurs Basketlog.",
    path: "/createurs",
    noindex: true,
    L,
  });
}

async function euroClubs() {
  let timer;
  try {
    const games = await Promise.race([
      getELGames(currentSeasonCode()),
      new Promise((resolve) => { timer = setTimeout(() => resolve([]), 2500); }),
    ]);
    return clubsFromGames(games);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function connectionCountry() {
  try {
    const c = String((await headers()).get("x-vercel-ip-country") || "").toUpperCase();
    return /^[A-Z]{2}$/.test(c) ? c : "";
  } catch {
    return "";
  }
}

export default async function CreateursPage() {
  const [clubs, geo] = await Promise.all([euroClubs(), connectionCountry()]);
  return <CreatorOnboarding nba={nbaTiles(TEAMS)} euro={euroTiles(clubs)} payments={PAYMENTS} plan={commissionPlan()} geo={geo} />;
}
