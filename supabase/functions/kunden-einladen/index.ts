// OIKANIA: importierte Kunden (Tabelle kunden_kontakte) per Knopf in der Verwaltung zu einem Konto einladen.
// Aufruf nur durch eingeloggte Admins (Bearer-Token, Prüfung über admin_rollen).
// Je Kontakt: Supabase-Konto anlegen (Einladung), Profil mit Name/Firma/Telefon/Ort vorbelegen (nicht öffentlich),
// Mitgliedsstufe setzen (Body stufe: "premium" | "community"),
// Mail mit Link zum Passwort-Setzen. Mit BREVO_API_KEY kommt die Mail im OIKANIA-Design über Brevo,
// sonst verschickt Supabase seine eigene Einladungsmail (Vorlage „Invite user“).
// Hochladen: supabase functions deploy kunden-einladen --no-verify-jwt
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SEITE = (Deno.env.get("SEITE_URL") ?? "https://oikania.info").replace(/\/$/, "");
const URSPRUENGE = (Deno.env.get("ERLAUBTE_URSPRUENGE") ?? "https://oikania.info,https://www.oikania.info,https://oikania.com,https://www.oikania.com")
  .split(",").map((s) => s.trim());
const BREVO_API_KEY = Deno.env.get("BREVO_API_KEY") ?? "";
const ABSENDER_EMAIL = Deno.env.get("ABSENDER_EMAIL") ?? "info@oikania.com";
const ABSENDER_NAME = Deno.env.get("ABSENDER_NAME") ?? "OIKANIA";

function esc(s: string): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function mailHtml(vorname: string, link: string, premium: boolean): string {
  return `<!doctype html><html lang="de"><body style="margin:0;background:#f3f4f8;font-family:Arial,Helvetica,sans-serif;color:#171b34">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#1a1f41;color:#eef4ef;padding:22px 28px;font-size:18px;letter-spacing:3px;font-weight:bold">OIKANIA</td></tr>
<tr><td style="padding:28px;font-size:16px;line-height:1.6">
<p>Hallo${vorname ? " " + esc(vorname) : ""},</p>
<p>wir haben für dich ein persönliches Mitgliedskonto bei OIKANIA vorbereitet. Damit kannst du dein Profil und deine Visitenkarte gestalten, Veranstaltungen sehen und dich mit der Community vernetzen. ${premium ? "Deine Premium-Mitgliedschaft ist bereits hinterlegt." : "Die Mitgliedschaft „Community“ ist kostenlos."}</p>
<p>Bitte ergänze nach dem ersten Login deine persönlichen Angaben in „Mein Profil“.</p>
<p>Leg jetzt einfach dein eigenes Passwort fest:</p>
<p style="margin:26px 0"><a href="${link}" style="background:#b9822c;color:#1a1407;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:999px;display:inline-block">Passwort festlegen</a></p>
<p style="font-size:14px;color:#4f5470">Der Link ist aus Sicherheitsgründen nur begrenzt gültig. Ist er abgelaufen, geh auf <a href="${SEITE}/login.html" style="color:#4f5470">${SEITE.replace(/^https?:\/\//, "")}/login.html</a> und nutze „Passwort vergessen“ mit dieser E-Mail-Adresse.</p>
<p style="font-size:14px;color:#4f5470">Du möchtest kein Konto? Dann ignoriere diese Mail einfach oder schreib uns an info@oikania.com, dann löschen wir es.</p>
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #d9dcea;font-size:12px;color:#4f5470">OIKANIA · Gemeinsam Zukunft gestalten · <a href="${SEITE}/impressum.html" style="color:#4f5470">Impressum</a> · <a href="${SEITE}/datenschutz.html" style="color:#4f5470">Datenschutz</a></td></tr>
</table></td></tr></table></body></html>`;
}

async function brevo(to: string, name: string, vorname: string, link: string, premium: boolean) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: ABSENDER_EMAIL, name: ABSENDER_NAME },
      to: [{ email: to, name: name || undefined }],
      subject: "Dein OIKANIA-Konto ist bereit",
      htmlContent: mailHtml(vorname, link, premium),
      textContent: `Hallo${vorname ? " " + vorname : ""},\n\nwir haben für dich ein Mitgliedskonto bei OIKANIA vorbereitet. ${premium ? "Deine Premium-Mitgliedschaft ist bereits hinterlegt. " : ""}Leg hier dein Passwort fest:\n${link}\n\nBitte ergänze danach deine persönlichen Angaben in „Mein Profil“.\n\nIst der Link abgelaufen, nutze auf ${SEITE}/login.html „Passwort vergessen“.\n\nOIKANIA · Gemeinsam Zukunft gestalten`,
    }),
  });
  if (!res.ok) throw new Error(`Mailversand fehlgeschlagen (${res.status})`);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = {
    "Access-Control-Allow-Origin": origin && URSPRUENGE.includes(origin) ? origin : URSPRUENGE[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Vary": "Origin",
  };
  const antwort = (status: number, body: object) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, "content-type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return antwort(405, { fehler: "Nur POST erlaubt" });

  // Admin prüfen
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u, error: ue } = await db.auth.getUser(token);
  if (ue || !u?.user) return antwort(401, { fehler: "Bitte einloggen" });
  const { data: rolle } = await db.from("admin_rollen").select("rolle").eq("user_id", u.user.id).maybeSingle();
  if (!rolle) return antwort(403, { fehler: "Nur für Admins" });

  let ids: string[] = [], stufe = "community";
  try {
    const b = await req.json();
    ids = (b.ids ?? []).filter((x: unknown) => typeof x === "string").slice(0, 25);
    if (b.stufe === "premium") stufe = "premium";
  } catch { /* leer */ }
  const premium = stufe === "premium";
  if (!ids.length) return antwort(400, { fehler: "Keine Kontakte gewählt" });

  const { data: kontakte, error: ke } = await db.from("kunden_kontakte").select("*").in("id", ids);
  if (ke) return antwort(500, { fehler: ke.message });

  const ergebnis: { id: string; ok: boolean; hinweis?: string }[] = [];
  for (const k of kontakte ?? []) {
    const email = String(k.email ?? "").trim().toLowerCase();
    const name = [k.vorname, k.nachname].filter(Boolean).join(" ");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { ergebnis.push({ id: k.id, ok: false, hinweis: "keine gültige E-Mail" }); continue; }
    if (k.konto_id) { ergebnis.push({ id: k.id, ok: false, hinweis: "schon eingeladen" }); continue; }
    try {
      const opts = { data: { full_name: name }, redirectTo: `${SEITE}/reset-password.html` };
      let userId: string | undefined;
      if (BREVO_API_KEY) {
        const { data, error } = await db.auth.admin.generateLink({ type: "invite", email, options: opts });
        if (error) throw error;
        userId = data.user?.id;
        await brevo(email, name, k.vorname ?? "", data.properties.action_link, premium);
      } else {
        const { data, error } = await db.auth.admin.inviteUserByEmail(email, opts);
        if (error) throw error;
        userId = data.user?.id;
      }
      if (userId) {
        // Profil vorbelegen, NICHT öffentlich: das Mitglied entscheidet selbst, was es zeigt
        await db.from("profiles").upsert({
          id: userId, full_name: name || null, company: k.firma || null, phone: k.telefon || null,
          location: [k.plz, k.ort].filter(Boolean).join(" ") || null, email, is_public: false, contact_visible: false,
        }, { onConflict: "id", ignoreDuplicates: true });
        // Mitgliedsstufe (Tabelle mitglied_stufen, SQL 20261228_mitgliedsstufen.sql); Premium ohne Ablaufdatum
        await db.from("mitglied_stufen").upsert({ user_id: userId, stufe, premium_bis: null, geaendert_am: new Date().toISOString(), geaendert_von: u.user.id }, { onConflict: "user_id" });
        await db.from("kunden_kontakte").update({ konto_id: userId, eingeladen_am: new Date().toISOString() }).eq("id", k.id);
      }
      ergebnis.push({ id: k.id, ok: true });
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      ergebnis.push({ id: k.id, ok: false, hinweis: /already|registered|exists/i.test(msg) ? "E-Mail hat schon ein Konto" : msg.slice(0, 160) });
    }
  }
  return antwort(200, { ergebnis });
});
