// OIKANIA Empfehlungen (28.12.2026): merkt sich ?ref=<Konto-ID> im Browser und gibt den Werber
// bei der Registrierung als geworben_von in den Konto-Daten mit (Auswertung: SQL mein_werber).
// 30.12.2026 (Heiko: „Cookie für die längste Zeit“): Cookie oik_ref für 400 Tage (Höchstwert der Browser),
// vom Server gesetzt (.htaccess bei ?ref=, sonst ref-merken.php), dazu wie bisher Local Storage.
// Regel unverändert: Der erste Empfehler gilt.
(function () {
  'use strict';
  var KEY = 'oik_ref', TAGE = 400;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function cookie() {
    try { var m = document.cookie.match(/(?:^|;\s*)oik_ref=([0-9a-fA-F-]{36})(?:;|$)/); if (m && UUID.test(m[1])) return m[1].toLowerCase(); } catch (e) {}
    return null;
  }
  function speicher() {
    try { var d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && UUID.test(d.id) && Date.now() - d.t < TAGE * 864e5) return String(d.id).toLowerCase(); } catch (e) {}
    return null;
  }
  function lesen() { return cookie() || speicher(); }
  // Cookie vom Server setzen lassen (Safari kürzt per JavaScript gesetzte Cookies auf 7 Tage)
  function serverCookie(id) {
    try { if (window.fetch) fetch('/ref-merken.php?id=' + encodeURIComponent(id), { credentials: 'same-origin', cache: 'no-store', keepalive: true }).catch(function () {}); } catch (e) {}
  }
  // Empfehler merken, falls noch keiner gemerkt ist (erster Empfehler gilt)
  function setzen(id) {
    id = String(id || '').toLowerCase();
    if (!UUID.test(id)) return;
    var da = lesen();
    if (da && da !== id) return;
    try { if (!speicher()) localStorage.setItem(KEY, JSON.stringify({ id: id, t: Date.now() })); } catch (e) {}
    if (!cookie()) {
      try { document.cookie = 'oik_ref=' + id + '; Max-Age=' + (TAGE * 86400) + '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) {}
      serverCookie(id);
    }
  }
  try {
    var ref = new URLSearchParams(location.search).get('ref');
    if (ref && UUID.test(ref)) setzen(ref);
    // Bestand abgleichen: Cookie und Local Storage tragen denselben Empfehler
    var c0 = cookie(), s0 = speicher();
    if (c0 && !s0) localStorage.setItem(KEY, JSON.stringify({ id: c0, t: Date.now() }));
    if (s0 && !c0) setzen(s0);
  } catch (e) {}
  window.OIKANIA_WERBER_SETZEN = setzen;
  window.OIKANIA_WERBER = lesen;
  // Name des Empfehlers (wird von der persönlichen Startseite/Landingpage gemerkt), für Anfragen und Förder-Check
  window.OIKANIA_WERBER_NAME = function () {
    try { var d = JSON.parse(localStorage.getItem('oik_ref_name') || 'null'); return d && d.id === lesen() ? d.name : ''; } catch (e) { return ''; }
  };
  window.OIKANIA_WERBER_MERKEN = function (id, name) {
    try { if (id && lesen() === String(id).toLowerCase() && name) localStorage.setItem('oik_ref_name', JSON.stringify({ id: String(id).toLowerCase(), name: String(name).slice(0, 120) })); } catch (e) {}
  };
  // Name des Empfehlers nachladen, falls noch nicht bekannt (öffentliches Profil, RPC umfrage_einlader)
  try {
    var c = window.OIKANIA_CONFIG || {}, w0 = lesen();
    if (w0 && !window.OIKANIA_WERBER_NAME() && c.SUPABASE_URL && c.SUPABASE_ANON_KEY && window.fetch) {
      fetch(c.SUPABASE_URL + '/rest/v1/rpc/umfrage_einlader', { method: 'POST', body: JSON.stringify({ p_ref: w0 }),
        headers: { apikey: c.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + c.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (d) { var p = Array.isArray(d) ? d[0] : d; if (p && p.anzeigename && !window.OIKANIA_WERBER_NAME()) window.OIKANIA_WERBER_MERKEN(w0, p.anzeigename); })
        .catch(function () {});
    }
  } catch (e) {}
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
