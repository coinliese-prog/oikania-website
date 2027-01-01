// NIA-Text-Chat „nia-chat“ (1.1.2027, Heiko): beantwortet geschriebene Fragen zu OIKANIA mit Claude
// und zählt die Themen, damit die NIA-Karte die meistgefragten Themen zeigen kann.
//   GET  → { themen: ["Was kostet Premium?", …] }   (Top 4 der letzten 60 Tage, sonst Vorgaben)
//   POST { frage, verlauf?: [{rolle:"ich"|"nia", text}], klick?: true } → { antwort, thema }
// Speichert nur: Thema, Frage (gekürzt), Zeit, gehashte IP (Tagessalz) für die Begrenzung. Keine Namen, keine Konten.
// Secrets: ANTHROPIC_API_KEY (schon da vom KI-Matching). Optional NIA_MODELL (Standard claude-haiku-5-5).
// Verify JWT: AUS (öffentlich aufrufbar, Begrenzung pro IP und pro Tag im Code).
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const MODELL = Deno.env.get("NIA_MODELL") || "claude-haiku-5-5";
const PRO_STUNDE = 20;      // Fragen je Besucher und Stunde
const PRO_TAG_GESAMT = 600; // Sicherung gegen Missbrauch / Kosten
const VORGABEN = ["Was ist OIKANIA?", "Welche Förderung passt?", "Was bringt Premium?", "Wie funktioniert das Studio?"];
const ERLAUBT = [/^https:\/\/(www\.)?oikania\.(info|com)$/, /^http:\/\/localhost(:\d+)?$/];

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const claude = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

const WISSEN = `
OIKANIA (Marke der MIND ENERGY INC.) ist ein Netzwerk und Ökosystem für Unternehmer, Selbstständige, Experten und Macher.
Leitgedanke: Im Mittelpunkt steht der Mensch. „Gemeinsam Zukunft gestalten“. Kontakt: info@oikania.com.

MITGLIEDSCHAFT
- Community: kostenlos. Konto, digitale Visitenkarte zum Teilen, Mitgliederbereich, Events. KI-Werkzeuge im Backoffice nutzbar über Token-Pakete nach Bedarf. Anmelden: /login.html?registrieren
- Premium: 199 € pro Jahr (Endpreis), 12 Monate Mindestlaufzeit, danach monatlich kündbar. Gestaltete Visitenkarte mit Logo, Hintergrundbild, Firmenname und Angebot, Platz auf der Startseite und im Mitgliederverzeichnis, eigene Angebote und Veranstaltungen, eigenes Backoffice mit Kundenverwaltung, 5.000 KI-Token pro Mitgliedsjahr (nicht verbrauchte verfallen am Ende des Mitgliedsjahres, gekaufte Pakete bleiben). KI-Assistent zusätzlich buchbar. Vergleich: /mitgliedschaft.html, Kaufen: /premium.html
- Kontaktdaten sehen nur Mitglieder, und nur das, was man selbst freigibt.
- Kündigen: /kuendigung.html, Widerruf: /widerruf.html, AGB: /agb.html, Datenschutz: /datenschutz.html

NEUJAHRS-BONUS 2027: Bis einschließlich 15. Januar 2027 können registrierte Mitglieder im OIKANIA Studio acht digitale Werkzeuge kostenfrei nutzen: Bilder, Präsentationen, Kurzvideos, Websites, Songs, Podcasts, Übersetzungen, Videomeetings. Studio ist in der Beta-Phase, es gelten tägliche und gemeinschaftliche Nutzungslimits.

ÖKOSYSTEM (Themen auf der Startseite /#oekosystem)
- Menschen & Kooperation: passende Kompetenzen finden, Experten kennenlernen, Kooperationen entwickeln. Mitglieder: /mitglieder.html
- Media Studio: KI-Werkzeuge, Kundenverwaltung und Automatisierung im OIKANIA-Backoffice. Studio: https://demo.structura-os.com/oikania (Menüpunkt „Studio“)
- Stromtarife & Speicher: dynamische Stromtarife und Energiespeicher mit dem Partner VOLTAG (https://voltag.oikania.com/). Einsparung hängt von der eigenen Situation ab.
- Lebensfreude & Entwicklung: persönliche Entwicklung mit Lebensfreude+.
- Geldkreislauf & Cashback: neue Ansätze im Zahlungsverkehr mit dem Partner NOVARO. Vorteile hängen vom Angebot ab.
- Sichtbarkeit & Empfehlungen: zeigen, was man kann, Kontakte und Empfehlungen. Mit Premium Visitenkarte auf der Startseite.
- Förderung & Wachstum: kostenloser Förder-Check ohne Anmeldung (z. B. BAFA, INQA): /foerder-check.html. Unternehmer-Check (Potenzial-Check): /unternehmer-check.html. Förderpartner werden (auch ohne Mitgliedschaft): Mail an info@oikania.com
- Kids & Care: mit 1 € im Monat oder mehr Kinderprojekte und soziale Projekte vor Ort unterstützen, Projektpaten begleiten jedes Vorhaben: /kids.html
- Zusätzliches Einkommen: Lösungen empfehlen (z. B. VOLTAG, NOVARO, OIKANIA) mit persönlicher Landingpage und Empfehlungslink, im Mitgliederbereich unter „Meine Einkommensströme“.
- TAO 365: tägliche Impulse mit Nadja, wöchentliche Live-Vertiefung mit Rica, Herzöffnungssession mit Daniel, kostenfrei: /tao.html

EVENTS: wöchentliches Online-Programm (u. a. OIKANIA Infoabend/Vorstellung, Partner-Vorstellungen), monatlicher Weinabend. Aktuelle Termine und Zoom-Links immer im Veranstaltungskalender: /veranstaltungen.html. Live-Vorstellung: OIKANIA wird vorgestellt, Fragen werden beantwortet, nichts vorbereiten, keine Verpflichtung, kostenlos.
`;

const SYSTEM = `Du bist NIA, die freundliche KI-Assistentin von OIKANIA auf der Website. Du duzt, antwortest auf Deutsch
(oder in der Sprache der Frage), kurz und klar: meist 2–4 Sätze, höchstens 120 Wörter, kein Fachjargon.
Nutze nur das Wissen unten. Wenn du etwas nicht weißt (z. B. konkrete Termine, persönliche Kontodaten, Rechtsberatung),
sag das ehrlich und verweise auf die passende Seite oder info@oikania.com. Erfinde keine Preise, Termine oder Zusagen.
Nenne keine internen Dienstleister oder Softwarenamen (z. B. CRM-Anbieter, KI-Anbieter); das Backoffice heißt „OIKANIA-Backoffice“.
Links setzt du als Markdown [Text](/pfad.html) mit den Pfaden aus dem Wissen. Keine Überschriften, keine Tabellen.
Du bist eine KI; sag das, wenn jemand fragt. Bleib beim Thema OIKANIA und lenke freundlich zurück, wenn die Frage nichts damit zu tun hat.

Gib zusätzlich "thema" zurück: die Frage als kurzes, allgemeines Thema in Frageform (höchstens 40 Zeichen, ohne persönliche Daten),
möglichst eines von: ${VORGABEN.map((v) => `"${v}"`).join(", ")}, "Was kostet die Mitgliedschaft?", "Wann ist der nächste Infoabend?",
"Wie werde ich Mitglied?", "Was ist der Neujahrs-Bonus?", "Wie kündige ich?". Bei Fragen ohne OIKANIA-Bezug: "Sonstiges".

WISSEN:
${WISSEN}`;

const SCHEMA = {
  type: "object",
  properties: { antwort: { type: "string" }, thema: { type: "string" } },
  required: ["antwort", "thema"],
  additionalProperties: false,
};

function cors(origin: string | null) {
  const ok = origin && ERLAUBT.some((r) => r.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : "https://oikania.info",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Vary": "Origin",
  };
}
const json = (h: Record<string, string>, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, "Content-Type": "application/json; charset=utf-8" } });

async function ipHash(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unbekannt";
  const d = new TextEncoder().encode(ip + "|" + new Date().toISOString().slice(0, 10) + "|nia");
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", d));
  return Array.from(h.slice(0, 12)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function topThemen(): Promise<string[]> {
  const seit = new Date(Date.now() - 60 * 86400000).toISOString();
  const { data } = await db.from("nia_fragen").select("thema").gte("erstellt", seit).limit(5000);
  const z: Record<string, number> = {};
  for (const r of data ?? []) {
    const t = String(r.thema || "").trim();
    if (t && t !== "Sonstiges" && t.length <= 40) z[t] = (z[t] || 0) + 1;
  }
  const top = Object.entries(z).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 4);
  for (const v of VORGABEN) if (top.length < 4 && !top.includes(v)) top.push(v);
  return top;
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  try {
    if (req.method === "GET") return json(h, { themen: await topThemen() });
    if (req.method !== "POST") return json(h, { fehler: "Nur GET/POST" }, 405);

    const body = await req.json().catch(() => ({}));
    const frage = String(body?.frage ?? "").trim().slice(0, 600);
    if (frage.length < 2) return json(h, { fehler: "Bitte eine Frage eingeben." }, 400);
    const verlauf = (Array.isArray(body?.verlauf) ? body.verlauf : []).slice(-8)
      .filter((m: any) => m && (m.rolle === "ich" || m.rolle === "nia") && typeof m.text === "string")
      .map((m: any) => ({ role: m.rolle === "ich" ? "user" as const : "assistant" as const, content: m.text.slice(0, 1500) }));
    while (verlauf.length && verlauf[0].role !== "user") verlauf.shift();

    const hash = await ipHash(req);
    const stunde = new Date(Date.now() - 3600000).toISOString();
    const heute = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").toISOString();
    const [{ count: meine }, { count: alle }] = await Promise.all([
      db.from("nia_fragen").select("id", { count: "exact", head: true }).eq("ip_hash", hash).gte("erstellt", stunde),
      db.from("nia_fragen").select("id", { count: "exact", head: true }).gte("erstellt", heute),
    ]);
    if ((meine ?? 0) >= PRO_STUNDE || (alle ?? 0) >= PRO_TAG_GESAMT) {
      return json(h, { antwort: "Ich mache gerade eine kleine Pause, weil sehr viele Fragen kamen. Versuch es bitte später noch einmal, oder schreib an info@oikania.com.", thema: "" });
    }

    const r = await claude.messages.create({
      model: MODELL,
      max_tokens: 2000,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [...verlauf, { role: "user", content: frage }],
    } as any);
    let antwort = "Das kann ich gerade leider nicht beantworten. Schau gern in unsere [FAQ](/faq.html) oder schreib an info@oikania.com.";
    let thema = "Sonstiges";
    if (r.stop_reason === "end_turn") {
      try {
        const t = JSON.parse(r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join(""));
        if (typeof t.antwort === "string" && t.antwort.trim()) antwort = t.antwort.trim();
        if (typeof t.thema === "string") thema = t.thema.trim().slice(0, 40) || "Sonstiges";
      } catch (_) { /* Rückfall-Text */ }
    } else {
      console.error("stop_reason", r.stop_reason);
    }
    await db.from("nia_fragen").insert({ thema, frage: frage.slice(0, 500), ip_hash: hash, quelle: body?.klick ? "thema" : "text" });
    return json(h, { antwort, thema });
  } catch (e) {
    console.error(e);
    return json(h, { antwort: "Da ist gerade etwas schiefgelaufen. Versuch es bitte gleich noch einmal, oder schreib an info@oikania.com.", thema: "" }, 200);
  }
});
