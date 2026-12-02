import { NextResponse } from "next/server";
import { allowed } from "../../../lib/comptes";
import { clientIp, sameOrigin } from "../../../lib/auth-utils";
import { LEAD_MAX_BODY, processLead } from "../../../lib/createurs-lead.js";

export const dynamic = "force-dynamic";

// Demande d'accès au programme créateurs (étape finale de la page /createurs) : prénom, nom, e-mail, pays, téléphone.
// Rien n'est écrit dans la base : la demande part par e-mail (Resend) vers contact@basketlog-app.com, avec l'adresse de la personne en
// « répondre à ». Tout est vérifié ici, comme dans le navigateur (lib/createurs-form.js) ; le détail du traitement est dans lib/createurs-lead.js.
// Protections : même origine, corps limité, champ piège, délai minimal, 5 demandes par heure et par adresse IP, 40 par jour pour tout le site
// (l'envoi gratuit de Resend est limité à 100 e-mails par jour, partagés avec les autres e-mails du site).
const reply = (status, body) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req) {
  if (!sameOrigin(req.headers)) return reply(403, { ok: false, error: "origin" });
  if (Number(req.headers.get("content-length") || 0) > LEAD_MAX_BODY) return reply(413, { ok: false, error: "body" });
  let raw = "";
  try {
    raw = await req.text();
  } catch {
    return reply(400, { ok: false, error: "body" });
  }
  if (!raw || raw.length > LEAD_MAX_BODY) return reply(raw ? 413 : 400, { ok: false, error: "body" });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400, { ok: false, error: "body" });
  }
  const out = await processLead(body, { ip: clientIp(req.headers) }, { allowed });
  return reply(out.status, out.body);
}
