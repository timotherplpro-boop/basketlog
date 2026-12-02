// Demande d'accès au programme créateurs (formulaire de l'étape finale de /createurs, route app/api/createurs/route.js).
// Ce module fabrique l'e-mail de notification envoyé à la boîte de contact et traite la demande de bout en bout (champ piège, délai minimal,
// vérifications, limites, doublons). Les dépendances (limite, envoi) sont injectées : la route y met les vraies, les tests y mettent des fausses.
// Aucune base de données : la demande n'existe que dans l'e-mail reçu par Tim. Aucun e-mail automatique n'est envoyé à la personne :
// rien ne part au nom de Tim sans qu'il ait validé le texte exact.
import { CONTACT, mailReady as mailReadyDefault, sendMail } from "./mail.js";
import { LEAD_MIN_MS, OTHER, validateLead } from "./createurs-form.js";
import { GOAL_MAX, GOAL_MIN } from "./createurs-onboarding.js";

export { LEAD_MIN_MS }; // défini dans createurs-form.js (le navigateur s'en sert aussi)
export const LEAD_IP_MAX = 5; // demandes par adresse IP et par heure
export const LEAD_DAILY_MAX = 40; // demandes par jour pour tout le site : l'envoi d'e-mails gratuit (Resend) est limité à 100 par jour, partagés avec les autres e-mails du site
export const LEAD_MAX_BODY = 6000; // octets maximum acceptés
const DUP_MS = 10 * 60e3; // la même personne qui renvoie la même demande dans les 10 minutes : une seule notification
const SEEN = new Map();

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const LANGS = ["fr", "en", "es", "pt"];

function countryName(iso, lang = "fr") {
  if (iso === OTHER) return "Autre pays";
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(iso) || iso;
  } catch {
    return iso;
  }
}
const parisDate = (d) => {
  try {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" }).format(d);
  } catch {
    return d.toISOString();
  }
};

// Les quatre réponses du parcours, nettoyées (texte court, objectif dans la plage du curseur) : de l'information pour Tim, rien d'autre.
export function cleanAnswers(a) {
  const o = a && typeof a === "object" && !Array.isArray(a) ? a : {};
  const g = Math.round(Number(o.goal));
  return { team: txt(o.team, 80), goal: Number.isFinite(g) ? Math.max(GOAL_MIN, Math.min(GOAL_MAX, g)) : 0, style: txt(o.style, 40), pay: txt(o.pay, 40) };
}

// E-mail reçu par Tim : { subject, html, text }. « Répondre » écrit directement à la personne (reply-to).
export function leadEmail({ lead, answers = {}, lang = "fr", consentText = "", at = new Date() }) {
  const pays = countryName(lead.pays);
  const phone = lead.e164 || "";
  const when = parisDate(at);
  const goal = answers.goal ? `${answers.goal} € par mois` : "";
  const subject = `Nouvelle demande créateur : ${lead.prenom} ${lead.nom} (${pays})`;
  const rows = [
    ["Prénom", lead.prenom], ["Nom", lead.nom], ["E-mail", lead.email, `<a href="mailto:${esc(lead.email)}" style="color:#b7380a">${esc(lead.email)}</a>`],
    ["Téléphone", phone || "non renseigné", phone ? `<a href="tel:${esc(phone)}" style="color:#b7380a">${esc(phone)}</a>` : null],
    ["Pays", pays], ["Langue de la page", lang],
  ];
  const picks = [["Équipe", answers.team], ["Objectif", goal], ["Style de jeu", answers.style], ["Paiement choisi", answers.pay]].filter(([, v]) => v);
  const cell = (k, v, raw) => `<tr><td style="padding:5px 14px 5px 0;color:#6b7180;font-size:13px;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:5px 0;font-size:15px;font-weight:600;word-break:break-word">${raw ?? esc(v)}</td></tr>`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#f4f5f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#14161c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;padding:30px">
<tr><td style="font-size:21px;font-weight:800;letter-spacing:-.3px;padding-bottom:6px">🏀 Nouvelle demande créateur</td></tr>
<tr><td style="font-size:14px;color:#4b5160;padding-bottom:18px">Reçue le ${esc(when)} (heure de Paris) depuis la page /createurs.</td></tr>
<tr><td><table role="presentation" cellpadding="0" cellspacing="0">${rows.map(([k, v, raw]) => cell(k, v, raw)).join("")}</table></td></tr>
${picks.length ? `<tr><td style="padding:18px 0 6px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6b7180">Ses choix dans le parcours</td></tr>
<tr><td><table role="presentation" cellpadding="0" cellspacing="0">${picks.map(([k, v]) => cell(k, v)).join("")}</table></td></tr>` : ""}
<tr><td style="padding:18px 0 6px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6b7180">Son accord</td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:#4b5160">Case cochée le ${esc(when)}${consentText ? ` avec ce texte : « ${esc(consentText)} »` : ""}</td></tr>
<tr><td style="padding-top:20px;font-size:13px;color:#6b7180">« Répondre » à cet e-mail écrit directement à ${esc(lead.email)}. Rien n'a été envoyé automatiquement à cette personne.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    "Nouvelle demande créateur", `Reçue le ${when} (heure de Paris) depuis la page /createurs.`, "",
    ...rows.map(([k, v]) => `${k} : ${v}`), "",
    ...(picks.length ? ["Ses choix dans le parcours", ...picks.map(([k, v]) => `${k} : ${v}`), ""] : []),
    `Son accord : case cochée le ${when}${consentText ? ` avec ce texte : « ${consentText} »` : ""}`, "",
    `« Répondre » écrit directement à ${lead.email}. Rien n'a été envoyé automatiquement à cette personne.`, `Contact : ${CONTACT}`,
  ].join("\n");
  return { subject, html, text };
}

// Traite une demande. Renvoie { status, body } (la route en fait la réponse HTTP). Codes d'erreur de body.error :
// body (illisible), invalid (champs : body.errors), fast (envoyé trop vite), mail (envoi non configuré), rate (trop de demandes), send (échec de l'envoi).
export async function processLead(body, ctx = {}, deps = {}) {
  const { ip = "inconnue", now = Date.now() } = ctx;
  const { allowed = async () => true, send = sendMail, ready = mailReadyDefault, seen = SEEN } = deps;
  const res = (status, b) => ({ status, body: b });
  if (!body || typeof body !== "object" || Array.isArray(body)) return res(400, { ok: false, error: "body" });
  if (body.site) return res(200, { ok: true }); // champ piège invisible rempli : un robot, on ne lui dit rien
  const v = validateLead(body);
  if (!v.ok) return res(400, { ok: false, error: "invalid", errors: v.errors });
  if (!(Number(body.elapsed) >= LEAD_MIN_MS)) return res(429, { ok: false, error: "fast" });
  const key = `${v.clean.email.toLowerCase()}|${v.clean.e164}`;
  const last = seen.get(key);
  if (last && now - last < DUP_MS) return res(200, { ok: true });
  if (!ready()) return res(503, { ok: false, error: "mail" });
  const [okIp, okAll] = await Promise.all([allowed("createurs-ip", ip, LEAD_IP_MAX, 60), allowed("createurs-jour", "tous", LEAD_DAILY_MAX, 1440)]);
  if (!okIp || !okAll) return res(429, { ok: false, error: "rate" });
  const lang = LANGS.includes(body.lang) ? body.lang : "fr";
  const mail = leadEmail({ lead: v.clean, answers: cleanAnswers(body.answers), lang, consentText: txt(body.consentText, 600), at: new Date(now) });
  try {
    await send({ to: CONTACT, subject: mail.subject, html: mail.html, text: mail.text, replyTo: v.clean.email });
  } catch {
    return res(502, { ok: false, error: "send" });
  }
  seen.set(key, now);
  if (seen.size > 500) for (const [k, t] of seen) if (now - t >= DUP_MS) seen.delete(k);
  return res(200, { ok: true });
}
