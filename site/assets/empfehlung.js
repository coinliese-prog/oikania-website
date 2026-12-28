// OIKANIA persönliche Landingpage (28.12.2026): empfehlung.html?p=<programm>&m=<adresse>
// Daten: RPC landingpage_oeffentlich (SQL 20261228_mitgliedsstufen.sql). Der Hauptknopf führt mit dem
// Reflink des Mitglieds zum Partner, die Provision rechnet der Partner ab. Der OIKANIA-Knopf gibt die
// Konto-ID des Mitglieds als ?ref= mit, damit eine Anmeldung bei OIKANIA ihm zugeordnet wird.
(function () {
  'use strict';
  function esc(s) { return window.escapeHtml ? window.escapeHtml(s) : String(s == null ? '' : s); }
  var q = new URLSearchParams(location.search);
  var pid = (q.get('p') || '').toLowerCase(), slug = (q.get('m') || '').toLowerCase();
  var p = window.OIKANIA_PROGRAMM(pid), main = document.getElementById('lpInhalt');
  if (pid === 'struktura' && slug) { location.replace('./?m=' + encodeURIComponent(slug)); return; }

  function fehler() {
    document.title = 'Seite nicht gefunden – OIKANIA';
    main.innerHTML = '<div class="lp-fehler"><h1>Diese Empfehlung gibt es nicht mehr</h1><p>Vielleicht wurde der Link geändert. Frag am besten die Person, die ihn dir geschickt hat, oder lerne OIKANIA direkt kennen.</p><p><a class="lp-cta" href="index.html">Zu OIKANIA</a></p></div>';
  }

  async function laden() {
    if (!p || !/^[a-z0-9-]{3,40}$/.test(slug) || !window.sb) return fehler();
    var r = await window.sb.rpc('landingpage_oeffentlich', { p_programm: pid, p_slug: slug });
    var d = !r.error && Array.isArray(r.data) ? r.data[0] : null;
    if (!d || !/^https?:\/\//i.test(d.reflink || '')) return fehler();
    try { // Empfehler merken (wie werber.js), damit spätere Anfragen auf OIKANIA ihm zugeordnet werden
      var alt = JSON.parse(localStorage.getItem('oik_ref') || 'null');
      if (!alt || Date.now() - alt.t > 60 * 864e5) localStorage.setItem('oik_ref', JSON.stringify({ id: String(d.user_id).toLowerCase(), t: Date.now() }));
      alt = JSON.parse(localStorage.getItem('oik_ref'));
      if (alt.id === String(d.user_id).toLowerCase()) localStorage.setItem('oik_ref_name', JSON.stringify({ id: alt.id, name: String(d.anzeigename || '').slice(0, 120) }));
    } catch (e) {}
    if (p.lpZiel) return weiterleiten(d);
    var ziel = p.lpZielBauen && p.lpZielBauen(d);
    if (ziel) { location.replace(ziel); return; }
    zeigen(d);
  }

  // Eigene Partnerseite (z. B. voltag.oikania.com) liest die Kontaktdaten aus dem Link:
  // name, tel, wa, tg, email, ref_link. Nur sichtbar geschaltete Felder kommen aus dem RPC.
  function weiterleiten(d) {
    var u = new URLSearchParams();
    function setze(k, v) { v = String(v || '').trim(); if (v) u.set(k, v); }
    setze('name', d.anzeigename);
    setze('tel', d.telefon);
    setze('wa', String(d.whatsapp || '').replace(/\D/g, ''));
    setze('tg', d.telegram);
    setze('email', d.email);
    setze('ref_link', d.reflink);
    location.replace(p.lpZiel + '?' + u.toString());
  }

  function zeigen(d) {
    var lp = p.lp, name = d.anzeigename || 'OIKANIA-Mitglied';
    document.documentElement.style.setProperty('--akzent', p.farbe);
    document.title = lp.titel + ' – Empfehlung von ' + name;
    var bild = d.foto && /^https?:\/\//i.test(d.foto)
      ? '<span class="lp-bild" style="background-image:url(&quot;' + esc(String(d.foto).replace(/"/g, '%22')) + '&quot;)"></span>'
      : '<span class="lp-bild">' + esc(window.initials ? initials(name) : 'OI') + '</span>';
    var kontakt = window.OIKANIA_KONTAKTWEGE(d, name, p.name);
    main.innerHTML =
      '<section class="lp-held"><div>' +
        '<span class="lp-eyebrow">' + esc(p.name) + ' · ' + esc(p.bereich) + '</span>' +
        '<h1>' + esc(lp.titel) + '</h1><p class="lp-intro">' + esc(lp.intro) + '</p>' +
        '<ul class="lp-vorteile">' + lp.vorteile.map(function (v) { return '<li>' + esc(v) + '</li>'; }).join('') + '</ul>' +
        '<a class="lp-cta" href="' + esc(d.reflink) + '" target="_blank" rel="noopener">' + esc(lp.knopf) + ' →</a>' +
        '<span class="lp-sicher">Du kommst direkt zu ' + esc(p.name) + '. Die Empfehlung von ' + esc(name) + ' ist dabei schon hinterlegt.</span>' +
      '</div><aside class="lp-person"><div class="lp-person-kopf">' + bild + '<div><small>Deine Ansprechperson</small><strong>' + esc(name) + '</strong></div></div>' +
        (d.botschaft ? '<p class="lp-botschaft">„' + esc(d.botschaft) + '“</p>' : '') +
        (kontakt.length ? '<div class="lp-kontakt">' + window.OIKANIA_KONTAKT_HTML(kontakt) + '</div>' : '') +
      '</aside></section>' +
      '<section class="lp-oik"><div class="box"><div><h2>' + esc(name) + ' ist Mitglied bei OIKANIA</h2><p>OIKANIA verbindet Menschen und Unternehmen, die gemeinsam Zukunft gestalten. Die Mitgliedschaft in der Community ist kostenlos.</p></div>' +
        '<a href="login.html?registrieren&amp;ref=' + encodeURIComponent(d.user_id) + '">Kostenlos Mitglied werden</a></div></section>';
  }

  laden();
})();
