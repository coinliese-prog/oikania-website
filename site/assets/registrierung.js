// OIKANIA Registrierung (28.12.2026, Heikos Vorgabe): Vorname, Nachname, E-Mail, Passwort (mind. 8 Zeichen),
// Passwort wiederholen, Sprache, wie im Backoffice-Anmeldeformular. auth.js bleibt unverändert:
// Dieses Skript prüft die Felder vor dem Absenden, setzt #fullName = "Vorname Nachname" und gibt
// vorname, nachname und sprache bei der Registrierung in den Konto-Daten mit.
// Das Passwort wird NICHT gespeichert oder weitergegeben (Supabase speichert nur einen Hash).
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var tab = document.querySelector('.tab[data-mode="signup"]');
  if (!tab || !$('vorname')) return;

  function modus() {
    var reg = tab.classList.contains('active');
    document.body.classList.toggle('reg-modus', reg);
    $('password').setAttribute('autocomplete', reg ? 'new-password' : 'current-password');
    var b = $('submitBtn'); if (reg && b) b.textContent = 'Jetzt beitreten';
  }
  new MutationObserver(modus).observe(tab, { attributes: true, attributeFilter: ['class'] });
  document.querySelectorAll('.tab').forEach(function (t) { t.addEventListener('click', function () { setTimeout(modus, 0); }); });
  modus();

  // Stufe: Community (dauerhaft kostenlos) oder Premium (199 €/Jahr), vorgewählt über ?stufe=premium
  var STUFE_TEXT = {
    community: 'Du startest kostenlos und kannst jederzeit auf Premium wechseln.',
    premium: 'Du registrierst dich zuerst kostenlos und bestätigst deine E-Mail-Adresse. Der Link in der E-Mail führt dich direkt zur sicheren Bezahlung von Premium (199 € im Jahr, Endpreis) über Stripe. Es gelten die AGB.'
  };
  function stufe() { var r = document.querySelector('input[name="stufe"]:checked'); return r ? r.value : 'community'; }
  function stufeHinweis() { $('stufeHinweis').textContent = STUFE_TEXT[stufe()]; }
  try { if (new URLSearchParams(location.search).get('stufe') === 'premium') document.querySelector('input[name="stufe"][value="premium"]').checked = true; } catch (e) {}
  document.querySelectorAll('input[name="stufe"]').forEach(function (r) { r.addEventListener('change', stufeHinweis); });
  stufeHinweis();

  function fehler(t) { var el = $('status'); el.textContent = t; el.className = 'status show error'; }

  // Vor auth.js prüfen (Capture-Phase), bei Fehlern das Absenden stoppen
  $('submitBtn').addEventListener('click', function (e) {
    if (!tab.classList.contains('active')) return;
    var vn = $('vorname').value.trim(), nn = $('nachname').value.trim();
    var stopp = function (t, feld) { e.preventDefault(); e.stopImmediatePropagation(); fehler(t); if (feld) feld.focus(); };
    if (!vn) return stopp('Bitte deinen Vornamen eingeben.', $('vorname'));
    if (!nn) return stopp('Bitte deinen Nachnamen eingeben.', $('nachname'));
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test($('email').value.trim())) return stopp('Bitte eine gültige E-Mail-Adresse eingeben.', $('email'));
    if ($('password').value.length < 8) return stopp('Das Passwort braucht mindestens 8 Zeichen.', $('password'));
    if ($('password').value !== $('password2').value) return stopp('Die beiden Passwörter stimmen nicht überein.', $('password2'));
    $('fullName').value = vn + ' ' + nn;
  }, true);

  // auth.js ruft onclick="submitAuth()" auf; das inline-onclick läuft nach Capture-Listenern.
  var btn = $('submitBtn'), inline = btn.onclick;
  if (inline) {
    btn.onclick = null;
    btn.addEventListener('click', function (e) { if (!e.defaultPrevented) inline.call(btn, e); });
  }

  var client = window.sb;
  // Passwort vergessen: Link führt auf dem Testserver zu oikania.info/reset-password.html statt zu oikania.com
  if (client && client.auth && typeof client.auth.resetPasswordForEmail === 'function' && /(^|\.)oikania\.info$/i.test(location.hostname)) {
    var origReset = client.auth.resetPasswordForEmail.bind(client.auth);
    client.auth.resetPasswordForEmail = function (email, opt) {
      opt = Object.assign({}, opt, { redirectTo: location.origin + '/reset-password.html' });
      return origReset(email, opt);
    };
  }
  if (client && client.auth && typeof client.auth.signUp === 'function') {
    var orig = client.auth.signUp.bind(client.auth);
    client.auth.signUp = function (a) {
      a = a || {}; a.options = a.options || {};
      a.options.data = Object.assign({}, a.options.data, {
        vorname: $('vorname').value.trim(), nachname: $('nachname').value.trim(), sprache: $('sprache').value, gewuenschte_stufe: stufe()
      });
      // Bestätigungslink führt auf die Seite, auf der man sich registriert hat (Testserver statt oikania.com)
      if (/(^|\.)oikania\.info$/i.test(location.hostname)) a.options.emailRedirectTo = location.origin + '/mein-profil.html';
      // Premium gewählt: nach der Bestätigung direkt auf die Premium-Seite mit dem Bezahl-Knopf (Heiko, 29.12.)
      if (stufe() === 'premium') a.options.emailRedirectTo = location.origin + '/premium.html';
      return orig(a).then(function (r) {
        if (r && r.error && /sending confirmation/i.test(r.error.message || '')) {
          try { r.error.message = 'Die Bestätigungs-E-Mail konnte gerade nicht verschickt werden. Bitte versuche es später noch einmal oder schreib uns an info@oikania.com.'; } catch (e) {}
        }
        return r;
      });
    };
  }
})();
