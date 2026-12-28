// OIKANIA Empfehlungen (28.12.2026): merkt sich ?ref=<Konto-ID> 60 Tage im Browser und gibt den Werber
// bei der Registrierung als geworben_von in den Konto-Daten mit (Auswertung: SQL mein_werber).
(function () {
  'use strict';
  var KEY = 'oik_ref', TAGE = 60;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function lesen() {
    try { var d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && UUID.test(d.id) && Date.now() - d.t < TAGE * 864e5) return d.id; } catch (e) {}
    return null;
  }
  try {
    var ref = new URLSearchParams(location.search).get('ref');
    if (ref && UUID.test(ref) && !lesen()) localStorage.setItem(KEY, JSON.stringify({ id: ref.toLowerCase(), t: Date.now() }));
  } catch (e) {}
  window.OIKANIA_WERBER = lesen;
  // Name des Empfehlers (wird von der persönlichen Startseite/Landingpage gemerkt), für Anfragen und Förder-Check
  window.OIKANIA_WERBER_NAME = function () {
    try { var d = JSON.parse(localStorage.getItem('oik_ref_name') || 'null'); return d && d.id === lesen() ? d.name : ''; } catch (e) { return ''; }
  };
  window.OIKANIA_WERBER_MERKEN = function (id, name) {
    try { if (id && lesen() === String(id).toLowerCase() && name) localStorage.setItem('oik_ref_name', JSON.stringify({ id: String(id).toLowerCase(), name: String(name).slice(0, 120) })); } catch (e) {}
  };
  var client = window.sb;
  if (client && client.auth && typeof client.auth.signUp === 'function') {
    var orig = client.auth.signUp.bind(client.auth);
    client.auth.signUp = function (a) {
      var w = lesen();
      if (w) { a = a || {}; a.options = a.options || {}; a.options.data = Object.assign({}, a.options.data, { geworben_von: w }); }
      return orig(a);
    };
  }
})();
