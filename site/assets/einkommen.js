// OIKANIA „Meine Einkommensströme“ (28.12.2026)
// Partnerprogramme stehen nur hier in PROGRAMME. Reflinks: Tabelle partner_reflinks, Werber: RPC mein_werber
// (SQL 20261228_mitgliedsstufen.sql). Registrierungslink: Reflink des Werbers, sonst OIKANIA-Standardlink
// (Reflinks des Super-Admin-Kontos), sonst die allgemeine Adresse des Partners.
(function () {
  'use strict';

  // [PLATZHALTER] Texte und Adressen von Heiko bestätigen lassen
  var PROGRAMME = [
    { id: 'voltag', name: 'VOLTAG', bereich: 'Energie', farbe: '#1f4e5f',
      text: 'Empfiehl Strom- und Energielösungen von VOLTAG an Privat- und Geschäftskunden.', url: 'https://voltag.oikania.com/' },
    { id: 'novaro', name: 'Novaro', bereich: 'Partnerprogramm', farbe: '#8b4a5c',
      text: 'Werde Novaro-Partner und biete deinen Kontakten die Lösungen von Novaro an.', url: '' },
    { id: 'lebensfreude', name: 'Lebensfreude Plus', bereich: 'Gesundheit & Lebensfreude', farbe: '#6f8f6a',
      text: 'Teile Produkte und Angebote rund um Gesundheit und Lebensfreude.', url: 'https://lebensfreude-steigern.de/' },
    { id: 'struktura', name: 'Struktura', bereich: 'Digitale Werkzeuge', farbe: '#1a1f41',
      text: 'Empfiehl das Backoffice mit Kundenverwaltung und KI-Werkzeugen an andere Unternehmer.', url: '' },
    { id: 'bafa', name: 'BAFA-Förderpartner', bereich: 'Fördermittel', farbe: '#b9822c',
      text: 'Biete deine Leistungen über BAFA- oder INQA-geförderte Pakete an und gewinne Kunden über Fördermittel.', url: 'foerderung.html', bewerbung: true }
  ];

  var client = window.sb, uid = null, meine = {}, werber = {}, werberName = '', sqlFehlt = false;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return window.escapeHtml ? window.escapeHtml(s) : String(s == null ? '' : s); }
  function sicherUrl(u) { return /^https?:\/\//i.test(u || '') || /^[a-z0-9-]+\.html/i.test(u || '') ? u : ''; }

  function karte(p) {
    var mein = meine[p.id], ziel = sicherUrl(werber[p.id] || p.url);
    var hinweis = werber[p.id] ? (werberName ? 'Über die Empfehlung von ' + esc(werberName) + '.' : 'Über deine Empfehlung bei OIKANIA.') : '';
    var werden = ziel
      ? '<a class="btn primary" href="' + esc(ziel) + '" target="_blank" rel="noopener">' + (p.bewerbung ? 'Als Förderpartner bewerben' : 'Jetzt Partner werden') + '</a>'
      : '<a class="btn primary" href="mailto:info@oikania.com?subject=' + encodeURIComponent('Partner werden: ' + p.name) + '">Jetzt Partner werden</a>';
    return '<article class="ek-karte' + (mein ? ' verbunden' : '') + '" data-id="' + p.id + '">' +
      '<div class="ek-top"><span class="ek-logo" style="background:' + p.farbe + '">' + esc(p.name.slice(0, 2).toUpperCase()) + '</span><div><h3>' + esc(p.name) + '</h3><span class="ek-tag">' + esc(p.bereich) + '</span></div></div>' +
      '<span class="ek-status">' + (mein ? '✓ Verbunden' : 'Noch nicht verbunden') + '</span>' +
      '<p>' + esc(p.text) + '</p>' +
      '<div class="ek-aktionen">' + (mein ? '' : werden) + '<button class="btn" type="button" data-auf="' + p.id + '">' + (mein ? 'Reflink ändern' : 'Ich bin schon Partner') + '</button></div>' +
      (hinweis && !mein ? '<span class="ek-hinweis">' + hinweis + '</span>' : '') +
      '<div class="ek-form" id="form-' + p.id + '"><label for="ref-' + p.id + '">Dein Reflink bei ' + esc(p.name) + '</label>' +
      '<input id="ref-' + p.id + '" type="url" placeholder="https://…" value="' + esc(mein || '') + '">' +
      '<button class="btn primary" type="button" data-speichern="' + p.id + '">Speichern</button></div>' +
      '</article>';
  }

  function zeichnen() {
    $('ekGrid').innerHTML = PROGRAMME.map(karte).join('');
    var n = PROGRAMME.filter(function (p) { return meine[p.id]; }).length;
    $('ekStandText').textContent = n + ' von ' + PROGRAMME.length + ' Einkommensströmen verbunden';
    $('ekBalken').style.width = Math.round(n / PROGRAMME.length * 100) + '%';
    $('ekFehlt').hidden = !sqlFehlt;
  }

  async function speichern(id) {
    var wert = $('ref-' + id).value.trim();
    if (sqlFehlt) { toast('Speichern ist in Kürze möglich.'); return; }
    if (wert && !/^https?:\/\/\S+$/i.test(wert)) { toast('Bitte den kompletten Link mit https:// eintragen.'); return; }
    var r = wert
      ? await client.from('partner_reflinks').upsert({ user_id: uid, programm: id, reflink: wert, geaendert_am: new Date().toISOString() })
      : await client.from('partner_reflinks').delete().eq('user_id', uid).eq('programm', id);
    if (r.error) { toast('Speichern hat nicht geklappt. Bitte später noch einmal versuchen.'); return; }
    if (wert) meine[id] = wert; else delete meine[id];
    toast(wert ? 'Reflink gespeichert.' : 'Reflink entfernt.');
    zeichnen();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-auf]'), s = e.target.closest('[data-speichern]');
    if (a) { var f = $('form-' + a.getAttribute('data-auf')); f.classList.toggle('offen'); if (f.classList.contains('offen')) f.querySelector('input').focus(); }
    if (s) speichern(s.getAttribute('data-speichern'));
  });

  async function start() {
    var s = await window.requireSession();
    if (!s) return;
    uid = s.user.id;
    $('accountEmail').textContent = s.user.email || '';
    var p = await client.from('profiles').select('full_name,avatar_url,role').eq('id', uid).maybeSingle();
    if (p.data) {
      $('sideName').textContent = p.data.full_name || 'OIKANIA Mitglied';
      $('sideRole').textContent = p.data.role || '';
      var av = $('sideAvatar');
      if (p.data.avatar_url) { av.textContent = ''; av.style.background = 'center/cover no-repeat url("' + String(p.data.avatar_url).replace(/"/g, '%22') + '")'; }
      else av.textContent = window.initials ? initials(p.data.full_name || '') : 'OI';
    }
    var link = location.origin + '/?ref=' + uid;
    $('ekRefLink').textContent = link;
    $('ekRef').hidden = false;
    $('ekKopieren').onclick = function () {
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { toast('Link kopiert.'); }, function () { toast('Bitte den Link markieren und kopieren.'); });
    };
    var r = await client.from('partner_reflinks').select('programm,reflink').eq('user_id', uid);
    if (r.error) sqlFehlt = true; else r.data.forEach(function (x) { meine[x.programm] = x.reflink; });
    var w = await client.rpc('mein_werber');
    if (!w.error && Array.isArray(w.data)) w.data.forEach(function (x) {
      if (x.werber_name) werberName = x.werber_name;
      if (x.programm && x.reflink) werber[x.programm] = x.reflink;
    });
    if (werberName) $('ekWerber').textContent = 'Du bist über ' + werberName + ' zu OIKANIA gekommen. Wer sich über deinen Link anmeldet, wird dir zugeordnet.';
    zeichnen();
  }

  zeichnen();
  start();
})();
