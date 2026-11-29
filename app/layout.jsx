// Polices hébergées sur Basketlog (aucun appel à Google Fonts : rien n'est transmis à Google)
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-800.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "@fontsource/tilt-warp/latin-400.css";
import "./globals.css";
import { cookies } from "next/headers";
import Nav from "../components/Nav";
import Analytics from "../components/Analytics";
import CookieBanner from "../components/CookieBanner";
import WelcomeToast from "../components/WelcomeToast";
import ParrainCapture from "../components/ParrainCapture";
import Onboarding from "../components/Onboarding";
import SourceAsk from "../components/SourceAsk";
import AuthHost from "../components/AuthHost";
import { googleReady } from "../lib/google-auth";
import PaymentReturn from "../components/PaymentReturn";
import PreviewBar from "../components/PreviewBar";
import JsonLd from "../components/JsonLd";
import { SITE, GOOGLE_SITE_VERIFICATION, BING_SITE_VERIFICATION } from "../lib/site";
import { getL, getPath } from "../lib/lang-server";
import LangProvider from "../components/LangProvider";
import { FxProvider } from "../lib/use-currency";
import { getCurrency } from "../lib/currency-server";
import InstallApp from "../components/InstallApp";
import PushInvite from "../components/PushInvite";
import SiteFooter from "../components/SiteFooter";
import SiteChrome from "../components/SiteChrome";
import ContestBar from "../components/ContestBar";
import BlackFridayBar from "../components/BlackFridayBar";
import { bfLive, bfPath } from "../lib/black-friday";
import { liveBf } from "../lib/exit-offer";
import { CONCOURS, concoursOuvert } from "../lib/concours";
import { stripLang } from "../lib/i18n";
import { COOKIE, decodeSession, aiReady } from "../lib/pro";
import { homeTitle } from "../lib/seo";

export async function generateMetadata() {
  const L = await getL();
  const title = homeTitle(L, aiReady());
  const description = L.t(
    "Analyse basket et pronostics NBA, EuroLeague pour chaque match : probabilités de victoire gratuites, score projeté, absences, forme. Taux de réussite public.",
    "NBA and EuroLeague predictions for every game: free win probabilities, projected score, injuries, form and scenarios. Public track record.",
    "Pronósticos de la NBA y la Euroliga para cada partido: probabilidades de victoria gratis, marcador proyectado, bajas, forma y escenarios. Balance público.", "Palpites da NBA e da Euroliga para cada jogo: probabilidades de vitória grátis, placar projetado, desfalques, fase e cenários. Desempenho público."
  );
  return {
    metadataBase: new URL(SITE),
    title,
    applicationName: "Basketlog",
    formatDetection: { telephone: false },
    twitter: { card: "summary_large_image", site: "@Basketlog" },
    description,
    openGraph: { title, description, type: "website", locale: L.og, siteName: "Basketlog" },
  };
}

export const viewport = { themeColor: "#040817", width: "device-width", initialScale: 1 };

const SITE_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE}/#organisation`,
    name: "Basketlog",
    alternateName: ["Basketlog App", "Basket Log", "basketlog-app.com"],
    url: SITE,
    // Logo carré en PNG (512 px) : format conseillé par Google pour le logo de marque dans les résultats.
    logo: { "@type": "ImageObject", url: `${SITE}/icons/icon-512.png`, width: 512, height: 512 },
    description: "Analyse basket et pronostics statistiques des matchs NBA et EuroLeague.",
    // Qui est derrière le site (page /a-propos) : signal de confiance demandé par les consignes qualité de Google.
    founder: { "@type": "Person", name: "Tim" },
    foundingDate: "2026",
    email: "contact@basketlog-app.com",
    areaServed: ["FR", "ES", "US"],
    // Comptes officiels de la marque (leur bio renvoie vers le site) : aide Google à relier « Basketlog » au site.
    sameAs: ["https://x.com/Basketlog", "https://www.youtube.com/@basketlog", "https://www.tiktok.com/@basketlog", "https://www.tiktok.com/@basketlogapp", "https://t.me/basketlog", "https://bsky.app/profile/basketlog.bsky.social", "https://www.linkedin.com/company/basketlog", "https://www.instagram.com/basketlog_app/", "https://www.facebook.com/profile.php?id=61596281440513"],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE}/#site`,
    name: "Basketlog",
    alternateName: ["Basketlog App", "Basket Log", "basketlog-app.com"],
    url: SITE,
    inLanguage: ["fr-FR", "en-US", "es-ES"],
    publisher: { "@id": `${SITE}/#organisation` },
  },
];

export default async function RootLayout({ children }) {
  const L = await getL();
  const path = await getPath();
  const fx = await getCurrency(L); // euros, ou dollars convertis au taux du jour hors zone euro
  // Membre connecté : dans l'espace analyse (/app, /pro), la barre latérale remplace l'en-tête et le pied de page du site.
  const jar = await cookies();
  const sess = decodeSession(jar.get(COOKIE)?.value);
  const member = !!sess?.uid;
  const preview = sess?.admin && sess?.preview ? sess.preview : null; // admin qui regarde le site comme un client
  // Bandeau du jeu de Noël : pages françaises, inscriptions ouvertes, pas sur la page du jeu, pas si le visiteur l'a fermé.
  const contestBar = (L.fr || L.en || L.es) && concoursOuvert() && !jar.get("bl_cbar") && !stripLang(path || "/").startsWith(CONCOURS.path);
  // Bandeau Black Friday (au-dessus de celui du jeu, qui reste) : jusqu'à BF.SHOWN_UNTIL (retiré le 29/11 à la demande de Tim), seulement si Whop confirme le code (mêmes
  // vérifications que /api/promo, gardées en mémoire 5 minutes) ; la vérification n'attend jamais plus de 1,5 s (sans réponse : pas de bandeau).
  let bfBar = false;
  if (bfLive() && !jar.get("bl_bfbar") && !stripLang(path || "/").startsWith("/paiement")) {
    const ok = await Promise.race([liveBf().then((r) => r.ok === true).catch(() => false), new Promise((r) => setTimeout(() => r(false), 1500))]);
    bfBar = ok;
  }
  return (
    <html lang={L.lang}>
      <head>
        {/* Validations Search Console et Bing : écrites en dur pour être toujours dans le <head>, quel que soit le visiteur */}
        <meta name="google-site-verification" content={GOOGLE_SITE_VERIFICATION} />
        <meta name="msvalidate.01" content={BING_SITE_VERIFICATION} />
        <link rel="preconnect" href="https://images.unsplash.com" />
        {/* Appli installable : manifeste et icônes dans le <head> dès le premier octet (requis par Chrome et Safari) */}
        <link rel="manifest" href={L.t("/manifest.webmanifest", "/manifest-en.webmanifest", "/manifest-es.webmanifest", "/manifest-pt.webmanifest")} />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Basketlog" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        <LangProvider lang={L.lang} path={path}>
          <FxProvider fx={fx}>
          <JsonLd data={SITE_LD} />
          <Analytics />
          <SiteChrome member={member}>{bfBar && <BlackFridayBar lang={L.lang} href={bfPath(L.lang)} />}{contestBar && <ContestBar lang={L.lang} href={L.href(CONCOURS.path)} />}<Nav /></SiteChrome>
          {children}
          <SiteChrome member={member}><SiteFooter L={L} /></SiteChrome>
          <WelcomeToast />
          {/* Arrivée par un lien de parrainage (?parrain=…) : code gardé 30 jours pour le paiement, message d'accueil */}
          <ParrainCapture />
          {/* Questions d'accueil après l'inscription, et « comment as-tu connu Basketlog ? » après le paiement : ouvertes par WelcomeToast */}
          <Onboarding />
          <SourceAsk />
          {/* Fenêtre « Créer un compte / Se connecter » (e-mail ou Google), ouverte par les boutons du site */}
          <AuthHost googleOn={googleReady()} />
          <PaymentReturn />
          <CookieBanner />
          <InstallApp />
          {/* Appli installée, dès la 2e ouverture : invitation aux notifications du soir (carte en bas, non bloquante) */}
          <PushInvite />
          {preview && <PreviewBar tier={preview} />}
          </FxProvider>
        </LangProvider>
      </body>
    </html>
  );
}
