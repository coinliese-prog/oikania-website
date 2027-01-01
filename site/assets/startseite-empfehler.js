// OIKANIA persönliche Startseite (28.12.2026): die komplette Startseite als Kopie eines Mitglieds.
//  /?m=<adresse>  -> Angaben aus dem Generator für OIKANIA (RPC landingpage_oeffentlich, Programm 'struktura')
//  /?ref=<Konto-ID> -> Name/Foto, sobald das Mitglied seinen Backoffice-Link eingetragen hat (RPC startseite_empfehler)
// Wirkung: Leiste „Persönlich empfohlen von …“ mit Kontaktwegen, Anmeldungen bei OIKANIA werden dem Mitglied
// zugeordnet (oik_ref wie werber.js), Backoffice-Affiliate-Links auf der Seite zeigen auf seinen Link.
(function () {
  'use strict';
  var c = window.OIKANIA_CONFIG;
  if (!c || !c.SUPABASE_URL) return;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var q = new URLSearchParams(location.search), slug = (q.get('m') || '').toLowerCase();
  var ref = window.OIKANIA_WERBER && window.OIKANIA_WERBER();
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  function rpc(name, body) {
    return fetch(c.SUPABASE_URL + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: c.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + c.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (d) { return Array.isArray(d) ? d[0] : null; });
  }
  function merken(id) {
    if (window.OIKANIA_WERBER_SETZEN) return window.OIKANIA_WERBER_SETZEN(id); // Cookie 400 Tage + Local Storage (werber.js)
    try { if (UUID.test(id || '') && !(window.OIKANIA_WERBER && window.OIKANIA_WERBER())) localStorage.setItem('oik_ref', JSON.stringify({ id: id.toLowerCase(), t: Date.now() })); } catch (e) {}
  }


  // /?ref= oder gemerkter Empfehler: hat das Mitglied eine OIKANIA-Landingpage, kommen deren freigegebene
  // Kontaktwege mit (RPC empfehler_reflinks liefert die Adresse), sonst nur Name und Foto.
  function viaRef(id) {
    return fetch(c.SUPABASE_URL + '/rest/v1/rpc/empfehler_reflinks', {
      method: 'POST', body: JSON.stringify({ p_ref: id }),
      headers: { apikey: c.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + c.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (d) {
      var s = (Array.isArray(d) ? d : []).filter(function (x) { return x.programm === 'struktura' && x.slug; })[0];
      return s ? rpc('landingpage_oeffentlich', { p_programm: 'struktura', p_slug: s.slug }) : null;
    }).catch(function () { return null; }).then(function (lp) {
      return lp && lp.reflink ? lp : rpc('startseite_empfehler', { p_ref: id });
    });
  }

  var laden = /^[a-z0-9-]{3,40}$/.test(slug)
    ? rpc('landingpage_oeffentlich', { p_programm: 'struktura', p_slug: slug })
    : ref ? viaRef(ref) : Promise.resolve(null);

  laden.then(function (d) {
    if (!d || !/^https?:\/\//i.test(d.reflink || '')) return;
    if (d.user_id) merken(d.user_id);
    var wid = d.user_id || ref; if (window.OIKANIA_WERBER_MERKEN) window.OIKANIA_WERBER_MERKEN(wid, d.anzeigename);
    zeigen(d);
  }).catch(function () {});

  function zeigen(d) {
    var name = d.anzeigename || 'einem OIKANIA-Mitglied';
    document.querySelectorAll('a[href*="structura-os.com/affiliate/"]').forEach(function (a) { a.href = d.reflink; });
    var k = window.OIKANIA_KONTAKTWEGE ? window.OIKANIA_KONTAKTWEGE(d, name, 'OIKANIA') : [];
    var st = document.createElement('style');
    st.textContent = '.oik-empf{background:#f6f1e6;border-bottom:1px solid #eadfc8}.oik-empf .in{max-width:1200px;margin:0 auto;padding:12px 22px;display:flex;align-items:center;gap:12px 16px;font-size:15px;color:#1a1f41;flex-wrap:wrap}' +
      '.oik-empf .bild{width:46px;height:46px;border-radius:50%;background:#efe3cc center/cover no-repeat;display:grid;place-items:center;font-weight:700;flex:none}' +
      '.oik-empf .txt{display:grid;line-height:1.3}.oik-empf .txt small{color:#4f5470;font-size:13px}' +
      '.oik-empf .wege{display:flex;gap:6px;flex-wrap:wrap}.oik-empf .wege a{padding:6px 12px;border-radius:999px;border:1px solid #d9cfb8;background:#fff;color:#1a1f41;text-decoration:none;font-weight:600;font-size:13.5px}' +
      '.oik-empf .cta{margin-left:auto;padding:9px 18px;border-radius:999px;background:#b9822c;color:#1a1407;text-decoration:none;font-weight:700;font-size:14px}' +
      '@media(max-width:700px){.oik-empf .cta{margin-left:0}}';
    document.head.appendChild(st);
    var foto = /^https?:\/\//i.test(d.foto || '') ? ' style="background-image:url(&quot;' + esc(String(d.foto).replace(/"/g, '%22')) + '&quot;)"' : '';
    var ini = foto ? '' : esc(name.split(/\s+/).map(function (w) { return w[0] || ''; }).join('').slice(0, 2).toUpperCase());
    var box = document.createElement('div');
    box.className = 'oik-empf';
    box.innerHTML = '<div class="in"><span class="bild"' + foto + '>' + ini + '</span>' +
      '<span class="txt"><small>Persönlich empfohlen von</small><b>' + esc(name) + '</b></span>' +
      (k.length ? '<span class="wege">' + window.OIKANIA_KONTAKT_HTML(k) + '</span>' : '') +
      '<a class="cta" href="login.html?registrieren">Kostenlos Mitglied werden</a></div>';
    var kopf = document.querySelector('header.oik-kopf') || document.querySelector('header');
    if (kopf && kopf.parentNode) kopf.parentNode.insertBefore(box, kopf.nextSibling); else document.body.insertBefore(box, document.body.firstChild);
  }
})();
