// Stripe-Webhook „stripe-zahlung“ (29.12.2026)
// - Premium-Abo (Zahlungslink im Abo-Modus): schaltet Premium frei, verlängert bei jeder Jahreszahlung,
//   merkt sich Kündigungen und setzt nach Abo-Ende auf Community zurück.
// - Einmalzahlung (alte Partner-Visitenkarte): verlängert visitenkarten.bezahlt_bis um ein Jahr.
// Zuordnung: Der Zahlungslink bekommt die Konto-ID als client_reference_id (assets/premium.js),
// sonst über die E-Mail-Adresse. Alles wird in stripe_ereignisse protokolliert (Admin sieht es in Supabase).
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET. Verify JWT: AUS.
import Stripe from "npm:stripe@17.7.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2024-06-20" as any });
const WEBHOOK_SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KULANZ_TAGE = 3; // Premium läuft so viele Tage über das bezahlte Ende hinaus (Zahlung kann sich verzögern)

const tag = (unix: number | null | undefined, plus = 0) =>
  unix ? new Date((unix + plus * 86400) * 1000).toISOString().slice(0, 10) : null;
const heute = () => new Date().toISOString().slice(0, 10);
// Je nach API-Version des Webhooks liegen Felder an anderer Stelle – daher robust auslesen
const periodeEnde = (sub: any): number | null => sub?.current_period_end ?? sub?.items?.data?.[0]?.current_period_end ?? null;
const aboVonRechnung = (inv: any): string | null => {
  const s = inv?.subscription ?? inv?.parent?.subscription_details?.subscription ?? inv?.lines?.data?.[0]?.subscription ?? null;
  return typeof s === "string" ? s : s?.id ?? null;
};

async function protokoll(ev: Stripe.Event, userId: string | null, email: string | null, info: Record<string, unknown>) {
  await db.from("stripe_ereignisse").update({ user_id: userId, email, info }).eq("id", ev.id);
}

async function kontoPerEmail(email: string | null | undefined): Promise<string | null> {
  if (!email) return null;
  const { data } = await db.rpc("stripe_konto_per_email", { p_email: email });
  return typeof data === "string" && UUID.test(data) ? data : null;
}

async function premiumSetzen(userId: string, bis: string | null) {
  // Nie eine händisch gesetzte unbefristete Premium-Stufe verkürzen
  const { data: alt } = await db.from("mitglied_stufen").select("stufe, premium_bis").eq("user_id", userId).maybeSingle();
  if (alt?.stufe === "premium" && alt.premium_bis === null) return "schon unbefristet";
  const neuBis = alt?.stufe === "premium" && alt.premium_bis && bis && alt.premium_bis > bis ? alt.premium_bis : bis;
  const { error } = await db.from("mitglied_stufen").upsert({
    user_id: userId, stufe: "premium", premium_bis: neuBis, geaendert_am: new Date().toISOString(), geaendert_von: null,
  });
  if (error) throw error;
  return `premium bis ${neuBis}`;
}

async function aboSpeichern(userId: string, sub: Stripe.Subscription) {
  const { error } = await db.from("stripe_abos").upsert({
    user_id: userId,
    customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    subscription_id: sub.id,
    status: sub.status,
    laeuft_bis: tag(periodeEnde(sub)),
    kuendigung_zum: sub.cancel_at_period_end ? tag(periodeEnde(sub)) : (sub.cancel_at ? tag(sub.cancel_at) : null),
    aktualisiert_am: new Date().toISOString(),
  });
  if (error) throw error;
}

async function kontoZumAbo(subId: string): Promise<string | null> {
  const { data } = await db.from("stripe_abos").select("user_id").eq("subscription_id", subId).maybeSingle();
  return data?.user_id ?? null;
}

// ---- Ereignisse --------------------------------------------------------------
async function checkoutFertig(ev: Stripe.Event) {
  const s = ev.data.object as Stripe.Checkout.Session;
  const email = s.customer_details?.email ?? s.customer_email ?? null;
  if (s.payment_status !== "paid" && s.payment_status !== "no_payment_required") {
    await protokoll(ev, null, email, { ergebnis: "noch nicht bezahlt (z. B. SEPA), warte auf async_payment_succeeded" });
    return;
  }
  const userId = UUID.test(s.client_reference_id ?? "") ? s.client_reference_id! : await kontoPerEmail(email);
  if (!userId) {
    await protokoll(ev, null, email, { ergebnis: "NICHT ZUGEORDNET – bitte in der Verwaltung von Hand freischalten", session: s.id });
    return;
  }
  if (s.mode === "subscription" && s.subscription) {
    const sub = await stripe.subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id);
    await aboSpeichern(userId, sub);
    const r = await premiumSetzen(userId, tag(periodeEnde(sub), KULANZ_TAGE));
    await protokoll(ev, userId, email, { ergebnis: r, abo: sub.id });
    return;
  }
  // Einmalzahlung: Partner-Visitenkarte ein Jahr verlängern
  const { data: karte } = await db.from("visitenkarten").select("bezahlt_bis").eq("id", userId).maybeSingle();
  if (!karte) { await protokoll(ev, userId, email, { ergebnis: "Einmalzahlung ohne Visitenkarte – bitte prüfen" }); return; }
  const ab = karte.bezahlt_bis && karte.bezahlt_bis !== "2099-12-31" && karte.bezahlt_bis > heute() ? karte.bezahlt_bis : heute();
  const d = new Date(ab + "T00:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() + 1);
  const bis = d.toISOString().slice(0, 10);
  const { error } = await db.from("visitenkarten").update({ bezahlt_bis: bis, kostenlos: false }).eq("id", userId);
  if (error) throw error;
  await protokoll(ev, userId, email, { ergebnis: `Visitenkarte bis ${bis}` });
}

async function rechnungBezahlt(ev: Stripe.Event) {
  const inv = ev.data.object as Stripe.Invoice;
  const subId = aboVonRechnung(inv);
  if (!subId) { await protokoll(ev, null, inv.customer_email, { ergebnis: "Rechnung ohne Abo, ignoriert" }); return; }
  const userId = await kontoZumAbo(subId);
  // Die erste Rechnung kommt oft vor checkout.session.completed – dann übernimmt das der Checkout
  if (!userId) { await protokoll(ev, null, inv.customer_email, { ergebnis: "Abo noch unbekannt (Checkout folgt)", abo: subId }); return; }
  const sub = await stripe.subscriptions.retrieve(subId);
  await aboSpeichern(userId, sub);
  const r = await premiumSetzen(userId, tag(periodeEnde(sub), KULANZ_TAGE));
  await protokoll(ev, userId, inv.customer_email, { ergebnis: `Verlängert: ${r}`, abo: subId, grund: inv.billing_reason });
}

async function rechnungFehlgeschlagen(ev: Stripe.Event) {
  const inv = ev.data.object as Stripe.Invoice;
  const subId = aboVonRechnung(inv);
  const userId = subId ? await kontoZumAbo(subId) : null;
  if (userId) await db.from("stripe_abos").update({ status: "zahlung_fehlgeschlagen", aktualisiert_am: new Date().toISOString() }).eq("user_id", userId);
  await protokoll(ev, userId, inv.customer_email, { ergebnis: "Zahlung fehlgeschlagen – Premium läuft bis zum bezahlten Ende weiter, Stripe versucht es erneut", abo: subId });
}

async function aboGeaendert(ev: Stripe.Event) {
  const roh = ev.data.object as Stripe.Subscription;
  const userId = await kontoZumAbo(roh.id);
  if (!userId) { await protokoll(ev, null, null, { ergebnis: "Abo unbekannt, ignoriert", abo: roh.id }); return; }
  const sub = await stripe.subscriptions.retrieve(roh.id); // aktueller Stand in fester API-Version
  await aboSpeichern(userId, sub);
  const beendet = ev.type === "customer.subscription.deleted" || ["canceled", "unpaid", "incomplete_expired"].includes(sub.status);
  if (beendet) {
    // Nur zurücksetzen, wenn Premium aus diesem Abo stammt (nicht bei händisch unbefristetem Premium)
    const { data: alt } = await db.from("mitglied_stufen").select("stufe, premium_bis").eq("user_id", userId).maybeSingle();
    if (alt?.stufe === "premium" && alt.premium_bis !== null) {
      await db.from("mitglied_stufen").update({ stufe: "community", premium_bis: null, geaendert_am: new Date().toISOString(), geaendert_von: null }).eq("user_id", userId);
      await protokoll(ev, userId, null, { ergebnis: "Abo beendet → Community", abo: sub.id });
    } else {
      await protokoll(ev, userId, null, { ergebnis: "Abo beendet, Stufe unverändert (händisch gesetzt)", abo: sub.id });
    }
    return;
  }
  const r = sub.status === "active" || sub.status === "trialing" ? await premiumSetzen(userId, tag(periodeEnde(sub), KULANZ_TAGE)) : "Stufe unverändert";
  await protokoll(ev, userId, null, {
    ergebnis: sub.cancel_at_period_end ? `Gekündigt zum ${tag(periodeEnde(sub))} – ${r}` : r, status: sub.status, abo: sub.id,
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Nur POST", { status: 405 });
  const body = await req.text();
  let ev: Stripe.Event;
  try {
    ev = await stripe.webhooks.constructEventAsync(body, req.headers.get("stripe-signature") ?? "", WEBHOOK_SECRET,
      undefined, Stripe.createSubtleCryptoProvider());
  } catch (e) {
    console.error("Signatur ungültig", e);
    return new Response("Signatur ungültig", { status: 400 });
  }
  // Jedes Ereignis nur einmal verarbeiten (Stripe schickt bei Zeitüberschreitung erneut)
  const { error: dopp } = await db.from("stripe_ereignisse").insert({ id: ev.id, typ: ev.type });
  if (dopp) {
    if (dopp.code === "23505") return new Response("schon verarbeitet", { status: 200 });
    console.error(dopp); return new Response("Fehler", { status: 500 });
  }
  try {
    switch (ev.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": await checkoutFertig(ev); break;
      case "invoice.paid": await rechnungBezahlt(ev); break;
      case "invoice.payment_failed": await rechnungFehlgeschlagen(ev); break;
      case "customer.subscription.updated":
      case "customer.subscription.deleted": await aboGeaendert(ev); break;
      default: await protokoll(ev, null, null, { ergebnis: "nicht benötigt, ignoriert" });
    }
  } catch (e) {
    console.error(ev.type, e);
    await db.from("stripe_ereignisse").delete().eq("id", ev.id); // Stripe darf es erneut schicken
    return new Response("Fehler", { status: 500 });
  }
  return new Response("ok", { status: 200 });
});
