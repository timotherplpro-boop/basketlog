"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useProStatus } from "../lib/useProStatus";
import { track } from "../lib/analytics";
import { useL } from "./LangProvider";
import { price, money, amountOf, curOf, convert, shown, fxNote, PRO_TRIAL_DAYS, PRO_TRIAL_PRICE, trialFree, trialLabel, trialCta, cardNote } from "../lib/pricing";
import { pctOf } from "../lib/i18n";
import { CODE_RE, cleanCode, discounted, withPromo } from "../lib/promo";
import { BF, bfCodeLive, bfLive } from "../lib/black-friday";
import SwitchWatch from "./SwitchWatch";
import ContestNote from "./ContestNote";
import { ProExitIntent } from "./ExitOffer";
import { openAuth } from "../lib/auth-client";

const Icon = ({ name }) => {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
  if (name === "bolt") return <svg viewBox="0 0 24 24" {...p}><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>;
  if (name === "crown") return <svg viewBox="0 0 24 24" {...p}><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5L3 7z" /></svg>;
  return <svg viewBox="0 0 24 24" {...p}><path d="M18.2 8.2c2.4 0 3.8 1.7 3.8 3.8s-1.4 3.8-3.8 3.8c-3.4 0-5-7.6-8.8-7.6C7 8.2 5.6 9.9 5.6 12s1.4 3.8 3.8 3.8c3.8 0 5.4-7.6 8.8-7.6z" transform="translate(-1.8 0)" /></svg>;
};

// Mêmes offres que Visifoot, ligne par ligne. Les questions personnelles à l'IA n'apparaissent que si l'IA est
// configurée : on n'affiche jamais une fonction qui ne marche pas.
// Prix dans la monnaie du visiteur (`cur` : { cur: "EUR" } dans la zone euro, ailleurs { cur: "USD", rate } = euros convertis
// au taux du jour), choisie côté serveur. Le paiement reste en euros.
// `promo` : code promo de créateur appliqué sur la page ({ pct, mois } : remise en % et nombre de paiements remisés, 0 = tous) ;
// le prix plein s'affiche alors barré (`old`). Quand la remise ne couvre que les premiers paiements d'un abonnement, la carte
// l'annonce comme telle (« 11,19 € le 1er mois », puis « puis 13,99 €/mois ») : jamais un prix remisé présenté comme définitif.
// `trialOk` : la personne peut prendre l'essai Pro. Avec l'essai, le 1er paiement d'un code qui remise 2 paiements ou plus
// (Black Friday : BLACKFRIDAY, 2 paiements) est l'essai (1 € -> 0,70 €) : il ne reste alors que `mois - 1` mois de Pro remisés
// après l'essai (« 6,99 € le 1er mois, puis 9,99 €/mois »). Pour 0 (tous les paiements) et 1 (codes des créateurs), l'affichage
// reste celui d'avant.
const PLANS = (L, ai, cur, promo = null, trialOk = true) => {
  const pct = promo?.pct || 0;
  const mois = promo?.mois ?? 0;
  const show = (id) => (pct ? money(discounted(amountOf(id, cur), pct), curOf(cur), L) : price(id, cur, L));
  const was = (id) => (pct ? price(id, cur, L) : null);
  const withTrial = pct > 0 && mois >= 2 && PRO_TRIAL_DAYS > 0 && trialOk;
  // Essai gratuit (depuis le 28/11/2026) : il n'y a plus de paiement d'essai, tous les mois du code sont des mois de Pro
  // (vérifié sur la page de paiement Whop le 28/11 : BLACKFRIDAY = « 30 % de réduction, 2 premiers mois » après le jour gratuit).
  const cycles = withTrial && !trialFree() ? mois - 1 : mois; // mois de Pro remisés une fois l'essai passé
  const trialShown = trialFree() ? null : withTrial ? money(discounted(convert(PRO_TRIAL_PRICE, cur), pct), curOf(cur), L) : shown(PRO_TRIAL_PRICE, cur, L);
  const trialHead = trialLabel(L, cur, trialShown) + cardNote(L); // « 1 jour gratuit (carte demandée) » ou « 3 jours à 0,70 € »
  const limited = pct > 0 && cycles >= 1;
  const per = !limited ? L.t("/mois", "/month", "/mes", "/mês")
    : cycles === 1 ? L.t("le 1er mois", "first month", "el primer mes", "o primeiro mês")
    : L.t(`/mois pendant ${cycles} mois`, `/month for ${cycles} months`, `/mes durante ${cycles} meses`, `/mês durante ${cycles} meses`);
  const sep = limited && cycles === 1 ? " " : ""; // « 11,19 € le 1er mois » mais « 11,19 €/mois »
  const then = (id) => (limited ? L.t(`puis ${price(id, cur, L)}/mois`, `then ${price(id, cur, L)}/month`, `luego ${price(id, cur, L)}/mes`, `depois ${price(id, cur, L)}/mês`) : null);
  const trialThen = limited ? L.t(`, puis ${price("pro", cur, L)}/mois`, `, then ${price("pro", cur, L)}/month`, `, luego ${price("pro", cur, L)}/mes`, `, depois ${price("pro", cur, L)}/mês`) : "";
  return [
  {
    // 19/11/2026 : Starter n'est plus vendu (choix de Tim) ; la carte Gratuit le remplace. Les abonnés Starter gardent leur accès.
    id: "free", name: L.t("Gratuit", "Free", "Gratis", "Grátis"), icon: "bolt", price: money(0, curOf(cur), L), per: L.t("pour toujours", "forever", "para siempre", "para sempre"),
    sub: L.t("Pour suivre la NBA chaque soir", "To follow the NBA every night", "Para seguir la NBA cada noche", "Para acompanhar a NBA toda noite"),
    cta: L.t("Voir les matchs du jour", "See today's games", "Ver los partidos de hoy", "Ver os jogos de hoje"), href: "/app/matchs",
    items: [
      ["ok", L.t("Probabilités de victoire de tous les matchs", "Win probabilities for every game", "Probabilidades de victoria de todos los partidos", "Probabilidades de vitória de todos os jogos")],
      ["ok", L.t("Aperçu de chaque analyse", "Preview of every analysis", "Vista previa de cada análisis", "Prévia de cada análise")],
      ["ok", L.t("Forme récente et scénario n° 1", "Recent form and #1 scenario", "Forma reciente y escenario n.º 1", "Fase recente e cenário n.º 1")],
      ["no", L.t("Analyse complète", "Full analysis", "Análisis completo", "Análise completa")],
    ],
  },
  {
    id: "pro", name: "Pro", icon: "crown", price: show("pro"), old: was("pro"), per, then: then("pro"), sub: L.t("Pour les passionnés de basket", "For basketball fans", "Para los apasionados del baloncesto", "Para os apaixonados por basquete"), badge: L.t("Populaire", "Popular", "Popular", "Popular"),
    trial: PRO_TRIAL_DAYS ? L.t(`${trialHead}, puis ${show("pro")}${sep}${per}${trialThen} + taxes. Résiliable à tout moment.`, `${trialHead}, then ${show("pro")}${sep}${per}${trialThen} + tax. Cancel anytime.`, `${trialHead}, luego ${show("pro")}${sep}${per}${trialThen} + impuestos. Cancela cuando quieras.`, `${trialHead}, depois ${show("pro")}${sep}${per}${trialThen} + impostos. Cancele quando quiser.`) : null,
    ctaTrial: PRO_TRIAL_DAYS ? trialCta(L, cur, trialShown) : null,
    cta: `${L.t("Débloquer", "Unlock", "Desbloquear", "Desbloquear")} - ${show("pro")}${sep}${per}`,
    items: [
      ["ok", L.t("Analyses illimitées", "Unlimited analyses", "Análisis ilimitados", "Análises ilimitadas")],
      ["ok", L.t("Analyse complète détaillée", "Detailed full analysis", "Análisis completo detallado", "Análise completa detalhada")],
      ["ok", L.t("Scénarios probables détaillés", "Detailed likely scenarios", "Escenarios probables detallados", "Cenários prováveis detalhados")],
      ["ok", L.t("Analyse basée sur les statistiques", "Stats-based analysis", "Análisis basado en las estadísticas", "Análise baseada nas estatísticas")],
      ["ok", L.t("Actualités en temps réel", "Real-time news", "Noticias en tiempo real", "Notícias em tempo real")],
      ai && ["ai", L.t("Questions personnelles à l'IA", "Personal questions to the AI", "Preguntas personales a la IA", "Perguntas pessoais à IA"), L.t("(1 question/jour)", "(1 question/day)", "(1 pregunta/día)", "(1 pergunta/dia)")],
    ].filter(Boolean),
  },
  {
    id: "lifetime", name: "Lifetime", icon: "infinity", price: show("lifetime"), old: was("lifetime"), per: L.t("une seule fois", "one-time", "pago único", "pagamento único"), sub: L.t("Un seul paiement, à vie", "Pay once, yours for life", "Un solo pago, de por vida", "Um só pagamento, para sempre"), badge: L.t("À vie", "Lifetime", "De por vida", "Vitalício"), cta: L.t(`Débloquer - ${show("lifetime")}`, `Unlock - ${show("lifetime")}`, `Desbloquear - ${show("lifetime")}`, `Desbloquear - ${show("lifetime")}`),
    items: [
      ["ok", L.t("Analyses illimitées à vie", "Unlimited analyses for life", "Análisis ilimitados de por vida", "Análises ilimitadas para sempre")],
      ["ok", L.t("Analyse complète détaillée", "Detailed full analysis", "Análisis completo detallado", "Análise completa detalhada")],
      ["ok", L.t("Scénarios probables détaillés", "Detailed likely scenarios", "Escenarios probables detallados", "Cenários prováveis detalhados")],
      ["ok", L.t("Plus jamais de paiement mensuel", "No more monthly payments", "Se acabaron los pagos mensuales", "Chega de pagamentos mensais")],
      ["ok", L.t("Priorité nouvelles features", "Priority on new features", "Prioridad en nuevas funciones", "Prioridade nas novas funções")],
      ai && ["ai", L.t("Questions personnelles à l'IA illimitées", "Unlimited personal questions to the AI", "Preguntas personales a la IA ilimitadas", "Perguntas pessoais à IA ilimitadas")],
    ].filter(Boolean),
  },
  ];
};

const ItemIcon = ({ kind }) => {
  const p = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (kind === "no") return <svg {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>;
  if (kind === "ai") return <svg {...p} strokeWidth={2}><path d="M20 11.5a7.5 7.5 0 0 1-11.1 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5z" /></svg>;
  return <svg {...p}><path d="M4.5 12.5l5 5L19.5 7" /></svg>;
};

const NOTICES = {
  ok: ["good", "Ton abonnement est actif. Bonnes analyses !", "Your subscription is active. Enjoy the analyses!", "Tu suscripción está activa. ¡Buenos análisis!"],
  compte: ["good", "Ton compte gratuit est actif. Pour débloquer les analyses complètes, choisis une formule ci-dessous.", "Your free account is active. To unlock full analyses, pick a plan below.", "Tu cuenta gratis está activa. Para desbloquear los análisis completos, elige un plan aquí abajo."],
  abonnement: ["warn", "Connexion réussie, mais aucun abonnement Basketlog actif n'a été trouvé sur ce compte Whop. Utilise le même compte que pour ton paiement.", "You're logged in, but no active Basketlog subscription was found on this Whop account. Use the same account you paid with.", "Has iniciado sesión, pero no hemos encontrado ninguna suscripción activa de Basketlog en esta cuenta de Whop. Usa la misma cuenta con la que pagaste."],
  connexion: ["warn", "La connexion avec Whop n'a pas abouti. Réessaie dans un instant.", "Logging in with Whop didn't work. Please try again in a moment.", "No se ha podido iniciar sesión con Whop. Vuelve a intentarlo en un momento."],
  config: ["warn", "Le paiement n'est pas encore activé sur Basketlog. Reviens très bientôt.", "Payments aren't enabled on Basketlog yet. Please come back soon.", "El pago todavía no está activado en Basketlog. Vuelve muy pronto."],
  whop_autre: ["warn", "Ce compte Whop est déjà relié à un autre compte Basketlog. Connecte-toi à Basketlog avec l'adresse e-mail de cet autre compte, ou écris-nous à contact@basketlog-app.com.", "This Whop account is already linked to another Basketlog account. Log in to Basketlog with that other account's email, or write to us at contact@basketlog-app.com.", "Esta cuenta de Whop ya está vinculada a otra cuenta de Basketlog. Inicia sesión en Basketlog con el correo de esa otra cuenta o escríbenos a contact@basketlog-app.com."],
  paiement_annule: ["warn", "Le paiement n'a pas abouti : rien n'a été prélevé. Tu peux réessayer ci-dessous.", "The payment didn't go through: nothing was charged. You can try again below.", "El pago no se ha completado: no se ha cobrado nada. Puedes volver a intentarlo abajo."],
  paiement_attente: ["warn", "Ton paiement est en cours de validation chez Whop. Patiente quelques secondes puis clique sur « Vérifier mon paiement ».", "Your payment is still being confirmed by Whop. Wait a few seconds, then click “Check my payment”.", "Whop todavía está validando tu pago. Espera unos segundos y haz clic en «Comprobar mi pago»."],
  paiement_inconnu: ["warn", "Nous n'avons pas pu relier ce paiement à ta visite. Si tu as été prélevé, écris-nous à contact@basketlog-app.com avec l'e-mail du paiement : on active ton accès tout de suite.", "We couldn't match this payment to your visit. If you were charged, email us at contact@basketlog-app.com with the payment email: we'll unlock your access right away.", "No hemos podido vincular este pago a tu visita. Si se te ha cobrado, escríbenos a contact@basketlog-app.com con el correo del pago: activamos tu acceso enseguida."],
  lien: ["warn", "Impossible de relier ton compte Whop pour le moment. Réessaie dans un instant.", "We couldn't link your Whop account right now. Please try again in a moment.", "No hemos podido vincular tu cuenta de Whop por ahora. Inténtalo de nuevo en un instante."],
};

// « Vérifier mon paiement » : relance la vérification du paiement intégré (le cookie du paiement est gardé dans ce cas).
function PayRetry({ L }) {
  const [href, setHref] = useState(null);
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search).get("payment");
      const l = L.en ? "en" : L.es ? "es" : L.pt ? "pt" : "fr";
      setHref(p && /^pay_[A-Za-z0-9]{4,60}$/.test(p) ? `/api/pay/retour?payment=${encodeURIComponent(p)}&status=succeeded&l=${l}` : `/api/pay/retour?l=${l}`);
    } catch {}
  }, [L]);
  if (!href) return null;
  return <> <a href={href} className="pro-login">{L.t("Vérifier mon paiement", "Check my payment", "Comprobar mi pago", "Verificar meu pagamento")}</a></>;
}

export default function ProPlans({ checkout, loginReady, notice, ai = false, cur = "EUR", switching = false, embed = false }) {
  const L = useL();
  const pro = useProStatus();
  const [agree, setAgree] = useState(false);
  const [nudge, setNudge] = useState(false);
  // Code promo d'un créateur : saisi ici, ou pré-rempli par le lien du créateur (/pro?code=NOM20). Vérifié par /api/promo
  // (seuls les codes déjà créés chez Whop passent), puis ajouté aux liens de paiement Whop (paramètre promoCode) ;
  // les prix affichés tiennent compte de la remise.
  const [promo, setPromo] = useState(null); // { code, pct } une fois le code vérifié
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promoState, setPromoState] = useState("idle"); // idle | checking | invalid | down
  // silent : application automatique (Black Friday) : si Whop ne confirme pas le code, rien ne s'affiche.
  const applyPromo = useCallback(async (raw, { silent = false } = {}) => {
    const code = cleanCode(raw);
    if (!CODE_RE.test(code)) { if (!silent) { setPromo(null); setPromoState("invalid"); } return; }
    if (!silent) setPromoState("checking");
    try {
      const res = await fetch(`/api/promo?code=${encodeURIComponent(code)}`, { cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (j.ok && CODE_RE.test(j.code) && Number.isInteger(j.pct) && j.pct > 0 && j.pct < 100) {
        // mois : paiements remisés (1 : le premier seulement, 0 : tous). Inconnu : on annonce la remise la plus courte.
        const mois = Number.isInteger(j.mois) && j.mois >= 0 && j.mois <= 36 ? j.mois : 1;
        setPromo({ code: j.code, pct: j.pct, mois });
        setPromoInput(j.code);
        setPromoState("idle");
        track("Code promo", { etape: silent ? "appliqué automatiquement" : "appliqué", code: j.code, remise: j.pct });
      } else if (!silent) {
        setPromo(null);
        setPromoState(res.status >= 500 ? "down" : "invalid");
      }
    } catch {
      if (!silent) { setPromo(null); setPromoState("down"); }
    }
  }, []);
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const raw = q.get("code") || q.get("promo");
      // Lien d'un ancien post Black Friday (?code=BLACKFRIDAY) après l'arrêt de l'offre : page normale, sans code ni message.
      const c = raw && !(cleanCode(raw) === BF.CODE && !bfCodeLive()) ? raw : null;
      if (c) { setPromoOpen(true); setPromoInput(cleanCode(c)); applyPromo(c); }
      // Black Friday : sans autre code dans l'adresse, BLACKFRIDAY est appliqué tout seul (vérifié par /api/promo ; sans
      // confirmation de Whop, rien ne s'affiche et la page reste telle quelle).
      else if (bfLive()) applyPromo(BF.CODE, { silent: true });
    } catch { /* adresse illisible : pas de code pré-rempli */ }
  }, [applyPromo]);
  // Avant le paiement : acceptation des CGV et demande d'accès immédiat (renonciation à la rétractation, art. L221-28 13°).
  // Depuis le 16/11/2026, plus de compte à créer ni de passage sur whop.com : le clic mène à la page /paiement du site, où le
  // formulaire Whop s'affiche ; l'accès s'ouvre dès le paiement (lib/whop-pay.js). Un compte Basketlog connecté reçoit
  // l'abonnement automatiquement.
  const buy = (id) => (e) => {
    if (!agree) { e.preventDefault(); setNudge(true); document.getElementById("pro-agree")?.focus(); return; }
    if (!embed) { try { localStorage.setItem("bl_paiement", JSON.stringify({ plan: id, at: Date.now() })); } catch {} }
    track("Clic abonnement", { formule: id, devise: curOf(cur), integre: embed, ...(promo ? { code_promo: promo.code } : {}) });
  };
  // embed : paiement intégré activé (PAY_EMBED=1 dans Vercel, ou /pro?paiement=test pour l'essayer avant). Sinon, lien de
  // paiement Whop habituel (avec le code promo), sans compte Basketlog à créer avant.
  const payHref = (id) => embed
    ? L.href(`/paiement?plan=${id}${promo?.code ? `&code=${encodeURIComponent(promo.code)}` : ""}`)
    : withPromo(checkout[id], promo?.code);
  useEffect(() => {
    if (!pro) return;
    track("Page Pro vue", { formule: pro.tier });
    if (notice === "ok") track("Abonnement activé", { formule: pro.tier });
    else if (notice) track("Connexion Whop", { etape: "erreur", raison: notice });
  }, [pro, notice]);
  // Retour de « Continuer avec Google » après un clic sur une formule (?payer=pro) : le compte est prêt, on montre la formule
  // choisie ; le visiteur coche la case des CGV et part payer.
  const [payer, setPayer] = useState(null);
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      const p = u.searchParams.get("payer");
      if (!p) return;
      u.searchParams.delete("payer");
      history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
      if (["starter", "pro", "lifetime"].includes(p)) {
        setPayer(p);
        setTimeout(() => document.querySelector(`.plan-${p}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
      }
    } catch { /* adresse illisible */ }
  }, []);
  const current = pro?.tier || "gratuit";
  const trialOk = current === "gratuit" || current === "compte"; // l'essai Pro ne concerne que les non-abonnés
  const TIER_LABEL = L.t(
    { gratuit: "Gratuit", compte: "Compte gratuit", starter: "Starter", pro: "Pro", lifetime: "Lifetime" },
    { gratuit: "Free", compte: "Free account", starter: "Starter", pro: "Pro", lifetime: "Lifetime" },
    { gratuit: "Gratis", compte: "Cuenta gratis", starter: "Starter", pro: "Pro", lifetime: "Lifetime" }, { gratuit: "Grátis", compte: "Conta grátis", starter: "Starter", pro: "Pro", lifetime: "Lifetime" }
  );
  const n = NOTICES[notice];

  return (
    <>
      {n && !payer && <div className={`pro-notice ${n[0]}`} role="status">{L.t(n[1], n[2], n[3], n[3])}{notice === "paiement_attente" && <PayRetry L={L} />}</div>}
      {payer && pro?.connected && (
        <div className="pro-notice good" role="status">{L.t(
          "Ton compte est prêt ! Coche la case ci-dessous, puis clique sur « Débloquer » pour payer ta formule.",
          "Your account is ready! Tick the box below, then click “Unlock” to pay for your plan.",
          "¡Tu cuenta está lista! Marca la casilla de abajo y haz clic en «Desbloquear» para pagar tu plan.", "Sua conta está pronta! Marque a caixa abaixo e clique em «Desbloquear» para pagar seu plano."
        )}</div>
      )}
      {switching && <SwitchWatch />}
      {/* Offre de dernière chance (éteinte par défaut, voir lib/exit-offer.js) : ordinateur, sortie de la souris par le haut
          de la fenêtre ; jamais à quelqu'un qui paie déjà ni par-dessus un code de créateur déjà appliqué. */}
      <ProExitIntent enabled={!!pro && !switching && !promo && (current === "gratuit" || current === "compte")} onApply={applyPromo} />
      <div className="pro-promo">
        {promo ? (
          <div className="pro-promo-ok" role="status">
            <span className="pro-promo-tick" aria-hidden>✓</span>
            <span>
              {L.t(
                `Code ${promo.code} appliqué : −${pctOf(promo.pct / 100, L)} ${promo.mois === 0 ? "sur ta formule" : promo.mois === 1 ? "sur ton premier paiement" : `sur tes ${promo.mois} premiers paiements`}.`,
                `Code ${promo.code} applied: ${pctOf(promo.pct / 100, L)} off ${promo.mois === 0 ? "your plan" : promo.mois === 1 ? "your first payment" : `your first ${promo.mois} payments`}.`,
                `Código ${promo.code} aplicado: −${pctOf(promo.pct / 100, L)} en ${promo.mois === 0 ? "tu plan" : promo.mois === 1 ? "tu primer pago" : `tus ${promo.mois} primeros pagos`}.`, `Código ${promo.code} aplicado: −${pctOf(promo.pct / 100, L)} ${promo.mois === 0 ? "no seu plano" : promo.mois === 1 ? "no seu primeiro pagamento" : `nos seus ${promo.mois} primeiros pagamentos`}.`
              )}
              <small>{L.t("Les prix ci-dessous sont indicatifs : le montant exact s'affiche sur la page de paiement.", "Prices below are indicative: the exact amount is shown on the checkout page.", "Los precios de abajo son orientativos: el importe exacto se muestra en la página de pago.", "Os preços abaixo são indicativos: o valor exato aparece na página de pagamento.")}</small>
            </span>
            <button type="button" className="pro-promo-x" onClick={() => { setPromo(null); setPromoInput(""); setPromoOpen(false); setPromoState("idle"); }}>{L.t("Retirer", "Remove", "Quitar", "Remover")}</button>
          </div>
        ) : !promoOpen ? (
          <button type="button" className="pro-promo-toggle" aria-expanded="false" onClick={() => { setPromoOpen(true); setTimeout(() => document.getElementById("pro-promo-input")?.focus(), 0); }}>
            {L.t("J'ai un code promo", "I have a promo code", "Tengo un código promocional", "Tenho um código promocional")}
          </button>
        ) : (
          <>
            <form className="pro-promo-form" onSubmit={(e) => { e.preventDefault(); applyPromo(promoInput); }}>
              <label className="vh" htmlFor="pro-promo-input">{L.t("Code promo", "Promo code", "Código promocional", "Código promocional")}</label>
              <input
                id="pro-promo-input"
                value={promoInput}
                onChange={(e) => { setPromoInput(cleanCode(e.target.value)); if (promoState !== "checking") setPromoState("idle"); }}
                placeholder={L.t("CODE PROMO", "PROMO CODE", "CÓDIGO", "CÓDIGO")}
                maxLength={24}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-invalid={promoState === "invalid"}
              />
              <button type="submit" disabled={promoState === "checking" || !promoInput}>{promoState === "checking" ? "…" : L.t("Appliquer", "Apply", "Aplicar", "Aplicar")}</button>
            </form>
            {promoState === "invalid" && <p className="pro-promo-msg" role="alert">{L.t("Ce code n'est pas valide ou n'est plus actif.", "This code isn't valid or is no longer active.", "Este código no es válido o ya no está activo.", "Este código não é válido ou não está mais ativo.")}</p>}
            {promoState === "down" && <p className="pro-promo-msg" role="alert">{L.t("Vérification impossible pour le moment, réessaie dans un instant.", "Couldn't check the code right now, please try again in a moment.", "No se ha podido comprobar el código por ahora, inténtalo de nuevo en un instante.", "Não foi possível verificar o código agora, tente novamente em instantes.")}</p>}
          </>
        )}
      </div>
      <label className={`pro-agree ${nudge && !agree ? "nudge" : ""}`}>
        <input id="pro-agree" type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setNudge(false); }} />
        {L.t(
          <span>J&apos;accepte les <Link href="/cgv" target="_blank">CGV</Link> et les <Link href="/cgu" target="_blank">CGU</Link>, et je demande l&apos;accès immédiat à mes analyses : je reconnais perdre mon droit de rétractation de 14 jours.</span>,
          <span>I accept the <Link href={L.href("/cgv")} target="_blank">Terms of Sale</Link> and <Link href={L.href("/cgu")} target="_blank">Terms of Use</Link>, and I request immediate access to my analyses: I acknowledge that I lose my 14-day right of withdrawal.</span>,
          <span>Acepto las <Link href={L.href("/cgv")} target="_blank">Condiciones de venta</Link> y las <Link href={L.href("/cgu")} target="_blank">Condiciones de uso</Link>, y pido el acceso inmediato a mis análisis: reconozco que pierdo mi derecho de desistimiento de 14 días.</span>, <span>Aceito as <Link href={L.href("/cgv")} target="_blank">Condições de venda</Link> e os <Link href={L.href("/cgu")} target="_blank">Termos de uso</Link>, e peço o acesso imediato às minhas análises: reconheço que perco meu direito de arrependimento de 14 dias.</span>
        )}
      </label>
      {nudge && !agree && <p className="pro-agree-hint" role="alert">{L.t("Coche la case ci-dessus pour continuer vers le paiement.", "Tick the box above to continue to checkout.", "Marca la casilla de arriba para continuar con el pago.", "Marque a caixa acima para continuar com o pagamento.")}</p>}
      <ContestNote L={L} className="contest-note contest-note-plans" />
      <div className="plans" id="plans">
        {PLANS(L, ai, cur, promo, trialOk).map((p, i) => {
          const url = checkout[p.id];
          return (
            <article key={p.id} className={`plan plan-${p.id} reveal-in${payer === p.id ? " plan-picked" : ""}`} style={{ animationDelay: `${i * 90}ms` }}>
              {p.badge && <span className="plan-badge">{p.id === "pro" ? "⭐⭐ " : "∞∞ "}{p.badge}</span>}
              <h3><span className="plan-ic"><Icon name={p.icon} /></span>{p.name}</h3>
              <div className="plan-price">
                {p.old && <s className="plan-old"><span className="vh">{L.t("Prix sans le code : ", "Price without the code: ", "Precio sin el código: ", "Preço sem o código: ")}</span>{p.old}</s>}
                <b>{p.price}</b><span>{p.per}</span>
              </div>
              {p.id !== "free" && <div className="plan-tax">{L.t("+ taxes de ton pays, ajoutées au paiement", "+ your local tax, added at checkout", "+ impuestos de tu país, añadidos al pagar", "+ impostos do seu país, somados no pagamento")}</div>}
              {p.then && <div className="plan-then">{p.then}</div>}
              {p.trial && trialOk && <div className="plan-trial">🎁 {p.trial}</div>}
              <div className="plan-sub">{p.sub}</div>
              <ul>{p.items.map(([kind, text, extra]) => (
                <li key={text} className={`pi pi-${kind}`}>
                  <span className="pi-ic"><ItemIcon kind={kind} /></span>
                  <span>{kind === "no" && <span className="vh">{L.t("Non inclus : ", "Not included: ", "No incluido: ", "Não incluído: ")}</span>}{kind === "ai" ? <b>{text}</b> : text}{extra ? <> {extra}</> : null}</span>
                </li>
              ))}</ul>
              {pro?.connected && current === p.id ? (
                <span className="plan-cta plan-current">{L.t("Ta formule actuelle", "Your current plan", "Tu plan actual", "Seu plano atual")}</span>
              ) : p.href ? (
                <Link href={L.href(p.href)} className="plan-cta plan-free">{p.cta}</Link>
              ) : url ? (
                <a href={payHref(p.id)} className={`plan-cta plan-buy ${agree ? "" : "plan-wait"}`} aria-disabled={!agree} onClick={buy(p.id)}>{p.ctaTrial && trialOk ? p.ctaTrial : p.cta}</a>
              ) : (
                <span className="plan-cta plan-soon">{L.t("Bientôt disponible", "Coming soon", "Próximamente", "Em breve")}</span>
              )}
            </article>
          );
        })}
      </div>
      {fxNote(L, cur) && <p className="pro-legal pro-fx">{fxNote(L, cur)}</p>}
      <p className="pro-legal">
        {L.t(
          <>Pro est sans engagement : tu arrêtes quand tu veux depuis la page Mon compte de ce site, et tu gardes l&apos;accès jusqu&apos;à la fin du mois payé. Une période commencée n&apos;est pas remboursée. Réservé aux 18 ans et plus. </>,
          <>Pro has no commitment: cancel anytime from the My account page on this site and keep access until the end of the paid month. A started period is not refunded. For adults 18 and over. </>,
          <>Pro no tiene permanencia: cancelas cuando quieras desde la página Mi cuenta de este sitio y mantienes el acceso hasta el final del mes pagado. Un periodo empezado no se reembolsa. Solo para mayores de 18 años. </>, <>O Pro não tem fidelidade: você cancela quando quiser pela página Minha conta deste site e mantém o acesso até o fim do mês pago. Um período iniciado não é reembolsado. Somente para maiores de 18 anos. </>
        )}
        <Link href={L.href("/cgv")}>{L.t("Conditions générales de vente", "Terms of Sale", "Condiciones generales de venta", "Condições gerais de venda")}</Link>
      </p>
      <p className="pro-free">{L.t("Sans abonnement, les probabilités de victoire de tous les matchs restent gratuites.", "Without a subscription, win probabilities for every game stay free.", "Sin suscripción, las probabilidades de victoria de todos los partidos siguen siendo gratis.", "Sem assinatura, as probabilidades de vitória de todos os jogos continuam grátis.")} <Link href={L.href("/app/matchs")}>{L.t("Voir les matchs du jour", "See today's games", "Ver los partidos de hoy", "Ver os jogos de hoje")}</Link></p>
      <div className="pro-account">
        {pro?.connected ? (
          <p>
            {pro.acct ? L.t("Connecté", "Logged in", "Conectado", "Conectado") : L.t("Connecté avec Whop", "Logged in with Whop", "Conectado con Whop", "Conectado com a Whop")}{pro.name ? <> {L.t("en tant que", "as", "como", "como")} <b>{pro.name}</b></> : ""} · {L.t("formule", "plan", "plan", "plano")} <b>{TIER_LABEL[current] || current}</b>
            {(current === "compte" || current === "starter") && <>{" · "}<a href={`/api/whop/login?next=${encodeURIComponent(L.href("/pro"))}`} className="pro-login" onClick={() => track("Connexion Whop", { etape: "actualiser", source: "page_pro" })}>{pro.acct ? L.t("Tu viens de payer ? Activer mon abonnement", "Just paid? Activate my subscription", "¿Acabas de pagar? Activar mi suscripción", "Acabou de pagar? Ativar minha assinatura") : L.t("Tu viens de t'abonner ? Actualiser mon accès", "Just subscribed? Refresh my access", "¿Te acabas de suscribir? Actualizar mi acceso", "Acabou de assinar? Atualizar meu acesso")}</a></>}
            {" · "}<Link href={L.href("/app/compte")}>{L.t("Gérer mon abonnement", "Manage my subscription", "Gestionar mi suscripción", "Gerenciar minha assinatura")}</Link>
            {" · "}<a href={`/api/pro/logout?next=${encodeURIComponent(L.href("/pro"))}`}>{L.t("Se déconnecter", "Log out", "Cerrar sesión", "Sair")}</a>
          </p>
        ) : (
          <p>
            {L.t("Pas de compte à créer : ton accès s'ouvre dès le paiement.", "No account needed: your access opens as soon as you pay.", "Sin cuenta que crear: tu acceso se abre en cuanto pagas.", "Sem conta para criar: seu acesso é liberado assim que você paga.")}
            {" · "}{L.t("Déjà abonné ?", "Already subscribed?", "¿Ya estás suscrito?", "Já é assinante?")} <button type="button" className="pro-login" onClick={() => openAuth({ mode: "connexion", source: "page_pro" })}>{L.t("Me connecter", "Log in", "Iniciar sesión", "Entrar")}</button>
          </p>
        )}
        {pro?.connected && pro.acct && (current === "compte" || current === "starter") && (
          <p className="pro-secure">{L.t(
            "Le paiement se fait ici, sur Basketlog (formulaire sécurisé Whop) : ta formule se débloque tout de suite sur ton compte. Tu as payé sur l'ancienne page Whop ? Clique sur « Activer mon abonnement ».",
            "You pay right here on Basketlog (secure Whop form): your plan unlocks on your account right away. Paid on the old Whop page? Click “Activate my subscription”.",
            "El pago se hace aquí, en Basketlog (formulario seguro de Whop): tu plan se desbloquea enseguida en tu cuenta. ¿Pagaste en la antigua página de Whop? Haz clic en «Activar mi suscripción».", "O pagamento é feito aqui, no Basketlog (formulário seguro da Whop): seu plano é desbloqueado na hora na sua conta. Pagou na antiga página da Whop? Clique em «Ativar minha assinatura»."
          )}</p>
        )}
        <p className="pro-secure">{L.t("Tu peux arrêter ton abonnement à tout moment. Toutes nos analyses sont fournies à titre informatif uniquement.", "You can cancel your subscription anytime. All our analyses are provided for information only.", "Puedes cancelar tu suscripción en cualquier momento. Todos nuestros análisis se ofrecen solo a título informativo.", "Você pode cancelar sua assinatura a qualquer momento. Todas as nossas análises são oferecidas apenas a título informativo.")}</p>
        {pro?.connected && (current === "starter" || current === "pro") && (
          <p className="pro-secure">{L.t("Déjà abonné ? Passe à une formule supérieure en un clic depuis", "Already subscribed? Switch to a higher plan in one click from", "¿Ya estás suscrito? Pasa a un plan superior con un clic desde", "Já é assinante? Passe para um plano superior com um clique em")} <Link href={L.href("/app/compte")}>{L.t("Mon compte", "My account", "Mi cuenta", "Minha conta")}</Link>{L.t(" : ton abonnement actuel s'arrête tout seul à la fin de sa période.", ": your current subscription stops by itself at the end of its period.", ": tu suscripción actual se detiene sola al final de su periodo.", ": sua assinatura atual termina sozinha no fim do período.")}</p>
        )}
        <p className="pro-secure">{L.t("Une question sur nos offres ?", "A question about our plans?", "¿Una pregunta sobre nuestros planes?", "Uma dúvida sobre nossos planos?")} <a href="mailto:contact@basketlog-app.com">contact@basketlog-app.com</a></p>
      </div>
    </>
  );
}
