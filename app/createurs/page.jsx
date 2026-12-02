import CreatorOnboarding from "../../components/CreatorOnboarding";
import { pageMeta } from "../../lib/seo";
import { getL } from "../../lib/lang-server";
import { TEAMS } from "../../lib/teams";
import { getELGames, currentSeasonCode } from "../../lib/euroleague";
import { PAYMENTS, clubsFromGames, commissionPlan, euroTiles, nbaTiles } from "../../lib/createurs-onboarding.js";

// Parcours « Devenir créateur » (maquette du 02/12/2026) : page de présentation, non indexée et liée nulle part pour l'instant.
// Elle ne lit rien dans la base et n'écrit rien : seuls les clubs d'EuroLeague viennent de l'API (mise en cache 10 minutes, la même
// que les pages EuroLeague du site), avec une liste de secours si elle ne répond pas dans les 2,5 secondes.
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

export default async function CreateursPage() {
  const clubs = await euroClubs();
  return <CreatorOnboarding nba={nbaTiles(TEAMS)} euro={euroTiles(clubs)} payments={PAYMENTS} plan={commissionPlan()} />;
}
