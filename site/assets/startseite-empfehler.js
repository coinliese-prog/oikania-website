// OIKANIA persönliche Startseite (28.12.2026): /?ref=<Konto-ID> zeigt die Startseite als Kopie des Mitglieds,
// sobald es im Backoffice angemeldet ist (eigener Reflink 'struktura', RPC startseite_empfehler).
// Anmeldungen bei OIKANIA laufen über werber.js (geworben_von), Backoffice-Links auf der Seite werden auf
// den Empfehlungslink des Mitglieds umgestellt. Braucht werber.js davor.
(function () {
  'use strict';
  var c = window.OIKANIA_CONFIG, ref = window.OIKANIA_WERBER && window.OIKANIA_WERBER();
  if (!c || !c.SUPABASE_URL || !ref) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  fetch(c.SUPABASE_URL + '/rest/v1/rpc/startseite_empfehler', {
    method: 'POST',
    headers: { apikey: c.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + c.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_ref: ref })
  }).then(function (r) { return r.ok ? r.json() : []; }).then(function (d) {
    d = Array.isArray(d) ? d[0] : null;
    if (!d || !/^https?:\/\//i.test(d.reflink || '')) return;
    var name = d.anzeigename || 'einem OIKANIA-Mitglied';
    document.querySelectorAll('a[href*="structura-os.com/affiliate/"]').forEach(function (a) { a.href = d.reflink; });
    var st = document.createElement('style');
    st.textContent = '.oik-empf{background:#f6f1e6;border-bottom:1px solid #eadfc8}.oik-empf .in{max-width:1200px;margin:0 auto;padding:10px 22px;display:flex;align-items:center;gap:12px;font-size:15px;color:#1a1f41;flex-wrap:wrap}' +
      '.oik-empf .bild{width:38px;height:38px;border-radius:50%;background:#efe3cc center/cover no-repeat;display:grid;place-items:center;font-weight:700;flex:none}' +
      '.oik-empf a{margin-left:auto;padding:8px 16px;border-radius:999px;background:#b9822c;color:#1a1407;text-decoration:none;font-weight:700;font-size:14px}';
    document.head.appendChild(st);
    var foto = /^https?:\/\//i.test(d.foto || '') ? ' style="background-image:url(&quot;' + esc(String(d.foto).replace(/"/g, '%22')) + '&quot;)"' : '';
    var ini = foto ? '' : esc(name.split(/\s+/).map(function (w) { return w[0] || ''; }).join('').slice(0, 2).toUpperCase());
    var box = document.createElement('div');
    box.className = 'oik-empf';
    box.innerHTML = '<div class="in"><span class="bild"' + foto + '>' + ini + '</span><span>Persönlich empfohlen von <b>' + esc(name) + '</b></span>' +
      '<a href="login.html?registrieren">Kostenlos Mitglied werden</a></div>';
    var kopf = document.querySelector('header.oik-kopf') || document.querySelector('header');
    if (kopf && kopf.parentNode) kopf.parentNode.insertBefore(box, kopf.nextSibling); else document.body.insertBefore(box, document.body.firstChild);
  }).catch(function () {});
})();
