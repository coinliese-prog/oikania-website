// OIKANIA KI-Matching (Supabase Edge Function "kontakt-matching")
// Läuft jeden Morgen per Zeitplan (pg_cron). Liest „Ich biete“ / „Ich suche“ aller Mitglieder,
// lässt Claude für jedes Mitglied die 3 am besten passenden anderen Mitglieder auswählen
// und speichert sie in public.kontakt_vorschlaege.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   ANTHROPIC_API_KEY   API-Schlüssel aus der Claude Console
//   MATCHING_SECRET     beliebiges langes Passwort, dasselbe steht im Zeitplan-SQL
//   MATCHING_MODELL     optional, z. B. claude-opus-5-6 (ohne Eintrag: claude-haiku-5-5)
// SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY stellt Supabase automatisch bereit.
// Beim Anlegen „Verify JWT“ ausschalten (Aufruf kommt vom Zeitplan mit MATCHING_SECRET).

import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

// Modell: über das Secret MATCHING_MODELL umstellbar (z. B. claude-opus-5-6), Standard ist Claude Haiku 5.5
const MODELL = Deno.env.get("MATCHING_MODELL") || "claude-haiku-5-5";
const VORSCHLAEGE = 3;
const GRUPPE = 10;        // so viele Mitglieder pro KI-Anfrage
const TEXT_MAX = 1200;    // Zeichen je „Ich biete“ / „Ich suche“ (lange Profile werden gekürzt)

type Mitglied = { id: string; kurz: string; name: string; bietet: string; sucht: string; oeffentlich: boolean };

function kuerzen(t: unknown): string {
  const s = String(t ?? "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  return s.length > TEXT_MAX ? s.slice(0, TEXT_MAX) + " …" : s;
}

const SYSTEM = `Du bist der Matching-Assistent von OIKANIA, einem Netzwerk für Unternehmer, Selbstständige und Menschen, die gemeinsam etwas bewegen wollen.
Du bekommst eine Liste von Mitgliedern mit „Ich biete“ und „Ich suche“. Für jedes Zielmitglied wählst du die ${VORSCHLAEGE} anderen Mitglieder, mit denen ein Kontakt am meisten Nutzen bringt.

So bewertest du:
- Am stärksten zählt, wenn das Angebot des anderen genau zu dem passt, was das Zielmitglied sucht, und umgekehrt.
- Passt es in beide Richtungen, ist das besser als nur in eine.
- Gemeinsame Werte, Themen oder Zielgruppen, aus denen eine Kooperation entstehen kann, zählen ebenfalls.
- Allgemeine Wörter wie „Menschen“, „Unternehmer“ oder „Vernetzung“ allein sind noch keine Übereinstimmung.

„prozent“ ist deine ehrliche Einschätzung der Übereinstimmung von 0 bis 100. Gib 90 oder mehr nur, wenn Suchen und Bieten klar und konkret zusammenpassen. Erfinde keine hohen Werte.
„grund“ ist ein Satz auf Deutsch in Du-Form an das Zielmitglied, höchstens 160 Zeichen, z. B. „Sie bietet Gesundheitsbegleitung, und du suchst Menschen, die ihre Vitalität stärken wollen.“ Nenne nur, was wirklich in den Profilen steht.
Schlage nie das Zielmitglied selbst vor und verwende nur IDs aus der Liste der möglichen Partner.
Wenn bei „bisher“ Vorschläge stehen, nimm lieber andere Partner, sofern sie ähnlich gut passen, damit es jeden Tag etwas Neues gibt.`;

const SCHEMA = {
  type: "object",
  properties: {
    ergebnisse: {
      type: "array",
      items: {
        type: "object",
        properties: {
          fuer: { type: "string" },
          vorschlaege: {
            type: "array",
            items: {
              type: "object",
              properties: {
                partner: { type: "string" },
                prozent: { type: "integer" },
                grund: { type: "string" },
              },
              required: ["partner", "prozent", "grund"],
              additionalProperties: false,
            },
          },
        },
        required: ["fuer", "vorschlaege"],
        additionalProperties: false,
      },
    },
  },
  required: ["ergebnisse"],
  additionalProperties: false,
};

type Ergebnis = { fuer: string; vorschlaege: { partner: string; prozent: number; grund: string }[] };

async function gruppeBerechnen(
  client: Anthropic, partnerListe: string, ziele: Mitglied[], bisher: Map<string, string[]>,
): Promise<Ergebnis[]> {
  const zielText = ziele.map((m) =>
    `ID: ${m.kurz}\nName: ${m.name}\nIch biete: ${m.bietet}\nIch suche: ${m.sucht}\nbisher: ${(bisher.get(m.id) ?? []).join(", ") || "–"}`
  ).join("\n\n");

  const antwort = await client.beta.messages.create({
    model: MODELL,
    max_tokens: 16000,
    // Ersatzmodell bei einer Ablehnung gibt es serverseitig nur für Opus/Sonnet/Fable, nicht für Haiku
    ...(MODELL.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }),
    output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
    system: SYSTEM,
    messages: [{
      role: "user",
      content: [
        // Die Partnerliste ist bei allen Anfragen gleich und wird zwischengespeichert (günstiger).
        { type: "text", text: `Mögliche Partner:\n\n${partnerListe}`, cache_control: { type: "ephemeral" } },
        { type: "text", text: `Zielmitglieder (für jedes genau ${VORSCHLAEGE} Vorschläge):\n\n${zielText}` },
      ],
    }],
  } as any);

  if (antwort.stop_reason !== "end_turn") {
    throw new Error(`KI-Antwort unbrauchbar: ${antwort.stop_reason}`);
  }
  const text = antwort.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  const daten = JSON.parse(text);
  return Array.isArray(daten?.ergebnisse) ? daten.ergebnisse : [];
}

Deno.serve(async (req) => {
  const geheim = Deno.env.get("MATCHING_SECRET");
  if (!geheim || req.headers.get("x-matching-secret") !== geheim) {
    return new Response("nicht erlaubt", { status: 401 });
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

  const { data: profile, error } = await db.from("profiles")
    .select("id, full_name, offering, looking_for, is_public, admin_gesperrt");
  if (error) return new Response(JSON.stringify({ fehler: error.message }), { status: 500 });

  const alle: Mitglied[] = (profile ?? [])
    .filter((p: any) => !p.admin_gesperrt && kuerzen(p.offering) && kuerzen(p.looking_for))
    .map((p: any) => ({
      id: p.id, kurz: "", name: String(p.full_name ?? "").trim() || "Mitglied",
      bietet: kuerzen(p.offering), sucht: kuerzen(p.looking_for), oeffentlich: !!p.is_public,
    }));
  // Kurze IDs (M1, M2 …) statt langer UUIDs: die KI kann sie nicht verwechseln
  alle.forEach((m, i) => { m.kurz = "M" + (i + 1); });
  const nachKurz = new Map(alle.map((m) => [m.kurz, m.id]));
  // Vorgeschlagen werden nur Mitglieder, die im Verzeichnis sichtbar sind.
  const partner = alle.filter((m) => m.oeffentlich);
  const partnerIds = new Set(partner.map((m) => m.id));
  if (partner.length < 2) return new Response(JSON.stringify({ ok: true, hinweis: "zu wenige Profile" }));

  const partnerListe = partner.map((m) => `ID: ${m.kurz}\nName: ${m.name}\nIch biete: ${m.bietet}\nIch suche: ${m.sucht}`).join("\n\n");

  const { data: alt } = await db.from("kontakt_vorschlaege").select("fuer, partner");
  const bisher = new Map<string, string[]>();
  const kurzVon = new Map(alle.map((m) => [m.id, m.kurz]));
  for (const r of alt ?? []) {
    const k = kurzVon.get(r.partner);
    if (k) bisher.set(r.fuer, [...(bisher.get(r.fuer) ?? []), k]);
  }

  const zeilen: any[] = [];
  const fertig = new Set<string>();
  const fehler: string[] = [];

  function auswerten(liste: Ergebnis[]) {
    for (const erg of liste) {
      const fuer = nachKurz.get(String(erg.fuer).trim());
      if (!fuer || fertig.has(fuer)) continue;
      const gesehen = new Set<string>();
      const gueltig = (erg.vorschlaege ?? [])
        .map((v) => ({ ...v, partner: nachKurz.get(String(v.partner).trim()) ?? "" }))
        .filter((v) => partnerIds.has(v.partner) && v.partner !== fuer && !gesehen.has(v.partner) && gesehen.add(v.partner))
        .slice(0, VORSCHLAEGE);
      if (!gueltig.length) continue;
      fertig.add(fuer);
      gueltig.forEach((v, j) => zeilen.push({
        fuer, rang: j + 1, partner: v.partner,
        prozent: Math.max(0, Math.min(100, Math.round(Number(v.prozent) || 0))),
        grund: String(v.grund ?? "").slice(0, 240),
        erstellt_am: new Date().toISOString(),
      }));
    }
  }

  async function runde(ziele: Mitglied[], groesse: number, name: string) {
    const gruppen: Mitglied[][] = [];
    for (let i = 0; i < ziele.length; i += groesse) gruppen.push(ziele.slice(i, i + groesse));
    const erg = await Promise.allSettled(gruppen.map((g) => gruppeBerechnen(client, partnerListe, g, bisher)));
    erg.forEach((e, i) => {
      if (e.status === "rejected") fehler.push(`${name} ${i + 1}: ${e.reason}`);
      else auswerten(e.value);
    });
  }

  await runde(alle, GRUPPE, "Gruppe");
  // Wer in der ersten Runde nichts bekommen hat, wird in kleineren Gruppen noch einmal versucht
  const fehlt = alle.filter((m) => !fertig.has(m.id));
  if (fehlt.length) await runde(fehlt, 4, "Nachlauf");

  // Nur Mitglieder mit neuen Vorschlägen werden ersetzt; bei einem Fehler bleiben die alten stehen.
  if (fertig.size) {
    const ids = [...fertig];
    const del = await db.from("kontakt_vorschlaege").delete().in("fuer", ids);
    if (del.error) fehler.push(`Löschen: ${del.error.message}`);
    const ins = await db.from("kontakt_vorschlaege").insert(zeilen);
    if (ins.error) fehler.push(`Speichern: ${ins.error.message}`);
  }

  return new Response(JSON.stringify({ ok: !fehler.length, modell: MODELL, mitglieder: alle.length, mit_vorschlaegen: fertig.size, fehler }), {
    headers: { "Content-Type": "application/json" },
  });
});
