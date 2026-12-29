// OIKANIA Premium buchen (28.12.2026). Alle Premium-Hinweise im Profil führen hierher (stufen.js PREMIUM_LINK).
// KAUF_URL = Zahlungslink (z. B. Stripe Payment Link). Solange leer, wird der Wunsch am Konto gespeichert
// (user_metadata gewuenschte_stufe = premium, die Verwaltung zeigt „wünscht Premium“) und OIKANIA meldet sich.
(function () {
  'use strict';
  var KAUF_URL = 'https://buy.stripe.com/aFa14nfwR0hIcbBgwb6sw01'; // Stripe-Zahlungslink Premium (Heiko, 29.12.2026)
  var knopf = document.getElementById('prKaufen'), hinweis = document.getElementById('prHinweis');
  function zeigen(text, fehler) { hinweis.textContent = text; hinweis.className = 'pr-hinweis' + (fehler ? ' fehler' : ''); hinweis.hidden = false; }

  async function sitzung() {
    var c = window.sb; if (!c || !c.auth) return null;
    var s = await c.auth.getSession(); return s && s.data && s.data.session ? s.data.session : null;
  }

  async function start() {
    var s = await sitzung();
    if (!s) { knopf.textContent = 'Premium-Mitglied werden →'; return; }
    try {
      var r = await window.sb.rpc('meine_stufe');
      if (!r.error && r.data === 'premium') { knopf.hidden = true; zeigen('Du bist bereits Premium-Mitglied. Viel Erfolg!'); return; }
    } catch (e) {}
    var meta = s.user && s.user.user_metadata || {};
    if (!KAUF_URL && meta.gewuenschte_stufe === 'premium') zeigen('Deine Anfrage für Premium liegt uns schon vor. Wir melden uns bei dir.');
    if (KAUF_URL && meta.gewuenschte_stufe === 'premium') { knopf.textContent = 'Jetzt Premium bezahlen →'; zeigen('Dein Konto ist bereit. Schließe jetzt deine Premium-Mitgliedschaft über die sichere Bezahlung bei Stripe ab.'); }
  }

  knopf.addEventListener('click', async function () {
    var s = await sitzung();
    if (!s) { location.href = 'login.html?registrieren&stufe=premium'; return; }
    if (KAUF_URL) {
      var agb = document.getElementById('prAgb');
      if (agb && !agb.checked) { zeigen('Bitte bestätige zuerst die AGB und die Widerrufsbelehrung.', true); agb.focus(); return; }
      knopf.disabled = true;
      // Wunsch am Konto merken, damit die Verwaltung „wünscht Premium“ zeigt (Freischaltung nach Zahlungseingang)
      try { await window.sb.auth.updateUser({ data: { gewuenschte_stufe: 'premium', premium_angefragt_am: new Date().toISOString() } }); } catch (e) {}
      var u = new URL(KAUF_URL);
      if (s.user.email) u.searchParams.set('prefilled_email', s.user.email);
      u.searchParams.set('client_reference_id', s.user.id);
      location.href = u.toString();
      return;
    }
    knopf.disabled = true;
    var r = await window.sb.auth.updateUser({ data: { gewuenschte_stufe: 'premium', premium_angefragt_am: new Date().toISOString() } });
    knopf.disabled = false;
    if (r.error) { zeigen('Das hat leider nicht geklappt. Bitte schreib uns an info@oikania.com.', true); return; }
    zeigen('Danke! Deine Anfrage für Premium ist bei uns. Die Online-Bezahlung wird gerade eingerichtet, wir melden uns in Kürze bei dir.');
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
