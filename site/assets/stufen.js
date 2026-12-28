// OIKANIA Mitgliedsstufen in „Mein Profil“ (28.12.2026)
// Community: Grundfunktionen offen, Premium-Bereiche sichtbar, aber mit Schloss und nicht bearbeitbar.
// Premium: alles offen. Die Stufe kommt aus Supabase (meine_stufe, SQL 20261228_mitgliedsstufen.sql).
// Solange das SQL fehlt, bleibt alles offen wie bisher.
(function () {
  'use strict';

  var PREMIUM_LINK = 'premium.html'; // Kaufseite Premium (Heiko, 28.12.)
  window.OIKANIA_PREMIUM_LINK = PREMIUM_LINK;
  // [PLATZHALTER] Adresse des Backoffice (Struktura). Leer = Knopf meldet „kommt bald“.
  var BACKOFFICE_URL = 'https://app.structura-os.com/dashboard'; // Willkommensseite Backoffice (Heiko, 28.12.)
  var LOCK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  // Kontaktfelder, die nur Premium bearbeiten kann (E-Mail und Telefon bleiben offen)
  var KONTAKT_PREMIUM = ['website', 'socialUrl', 'telegram', 'instagram', 'facebook', 'tiktok', 'terminUrl'];
  // Visitenkarte: nur Premium
  var VK_PREMIUM = ['vkLink', 'vkLogo', 'vkBild'];

  var css = document.createElement('style');
  css.textContent =
    '.st-badge{display:inline-flex;align-items:center;gap:6px;margin-top:6px;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:.02em}' +
    '.st-badge.premium{background:#b9822c;color:#1a1407}.st-badge.community{background:#ecedf5;color:#1a1f41}' +
    '.st-feld{position:relative;opacity:.55}.st-feld input,.st-feld select,.st-feld textarea{background:#eceef5!important;cursor:not-allowed}' +
    '.st-schloss{display:inline-flex;align-items:center;gap:5px;margin-left:6px;font-size:12px;font-weight:700;color:#b9822c;vertical-align:middle;text-decoration:none}' +
    '.st-gruppe{opacity:.5;pointer-events:none;filter:grayscale(.3)}' +
    '.st-sektion>*:not(.st-banner):not(h2):not(.eyebrow){opacity:.45;pointer-events:none;filter:grayscale(.3)}' +
    '.st-banner{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:10px 0 16px;padding:12px 14px;border-radius:12px;background:#f3e6cf;color:#4a3810;font-size:14px;line-height:1.45}' +
    '.st-banner b{color:#1a1407}.st-banner a{margin-left:auto;background:#b9822c;color:#1a1407;font-weight:700;text-decoration:none;padding:8px 14px;border-radius:999px;white-space:nowrap}' +
    '.st-upgrade{margin-top:16px;padding:14px;border-radius:14px;background:#1a1f41;color:#eef0f8;font-size:14px;line-height:1.5}' +
    '.st-upgrade b{display:block;font-size:15px;margin-bottom:4px}.st-upgrade a{display:inline-block;margin-top:10px;background:#b9822c;color:#1a1407;font-weight:700;text-decoration:none;padding:8px 14px;border-radius:999px}';
  document.head.appendChild(css);

  function $(id) { return document.getElementById(id); }
  function schloss() { return '<a class="st-schloss" href="' + PREMIUM_LINK + '">' + LOCK + 'Premium</a>'; }

  function feldSperren(input) {
    if (!input) return;
    var box = input.parentElement;
    if (!box || box.classList.contains('st-feld')) return;
    box.classList.add('st-feld');
    input.disabled = true;
    input.title = 'Mit Premium freischalten';
    var label = box.querySelector('label');
    if (label) label.insertAdjacentHTML('beforeend', schloss());
  }

  function sektionSperren(sec, text) {
    if (!sec || sec.classList.contains('st-sektion')) return;
    sec.classList.add('st-sektion');
    var b = document.createElement('div');
    b.className = 'st-banner';
    b.innerHTML = LOCK + '<span><b>Premium-Bereich.</b> ' + text + '</span><a href="' + PREMIUM_LINK + '">Mit Premium freischalten</a>';
    var h = sec.querySelector('h2');
    var nach = h;
    while (nach && nach.parentElement !== sec) nach = nach.parentElement;
    if (nach === h && h.nextElementSibling && h.nextElementSibling.tagName === 'P') nach = h.nextElementSibling;
    if (nach) nach.after(b); else sec.prepend(b);
    var aus = function (root) {
      Array.prototype.forEach.call(root.querySelectorAll('input,button,select,textarea'), function (el) {
        if (!b.contains(el)) { el.disabled = true; el.tabIndex = -1; }
      });
    };
    aus(sec);
    new MutationObserver(function () { aus(sec); }).observe(sec, { childList: true, subtree: true });
  }

  function visitenkarteStandard() {
    var r = document.querySelector('input[name="vkVorlage"][value="klassisch"]');
    if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
    var gold = document.querySelector('.vk-farben button[data-farbe="#b9822c"]');
    if (gold) gold.click();
  }

  function community() {
    // Visitenkarte: Standardkarte, Gestaltung nur mit Premium
    var vorlagen = document.querySelector('.vk-vorlagen'), farben = document.querySelector('.vk-farben');
    [vorlagen, farben].forEach(function (g) {
      if (!g) return;
      g.classList.add('st-gruppe');
      var l = g.previousElementSibling;
      if (l && l.tagName === 'LABEL') l.insertAdjacentHTML('beforeend', schloss());
      Array.prototype.forEach.call(g.querySelectorAll('input,button'), function (el) { el.disabled = true; });
    });
    VK_PREMIUM.forEach(function (id) { feldSperren($(id)); });
    var st = $('vkStatus');
    if (st) { st.className = 'vk-status'; st.innerHTML = 'Deine <b>Standard-Visitenkarte</b> kannst du über deinen Link teilen. Mit <a href="' + PREMIUM_LINK + '">Premium</a> gestaltest du sie mit Logo, Bild und eigener Vorlage, und sie erscheint auf der Startseite und oben im Mitgliederverzeichnis.'; }
    setTimeout(visitenkarteStandard, 1500);
    var speichern = $('vkSpeichern');
    if (speichern) speichern.addEventListener('click', visitenkarteStandard, true);

    sektionSperren($('angebote'), 'Zeige deine Leistungen und Produkte als Angebotskarten mit Bild und Preis.');
    sektionSperren($('veranstaltungen'), 'Lege eigene Veranstaltungen an, die im Kalender für alle sichtbar sind.');
    KONTAKT_PREMIUM.forEach(function (id) { feldSperren($(id)); });

    // Hinweis im Seitenmenü
    var aside = document.querySelector('.sidebar .side-menu');
    if (aside && !document.querySelector('.st-upgrade')) {
      aside.insertAdjacentHTML('afterend', '<div class="st-upgrade"><b>Mehr Kunden mit Premium</b>Angebote, Veranstaltungen, alle Kontaktwege, gestaltete Visitenkarte, Platz auf der Startseite und 5.000 KI-Token im Jahr.<br><a href="' + PREMIUM_LINK + '">Premium ansehen</a></div>');
    }
  }

  function badge(stufe) {
    var name = $('sideName');
    if (!name || document.querySelector('.st-badge')) return;
    name.insertAdjacentHTML('afterend', '<br><span class="st-badge ' + stufe + '">' + (stufe === 'premium' ? '★ Premium-Mitglied' : 'Community-Mitglied') + '</span>');
  }

  function backoffice() {
    var b = $('backofficeBtn');
    if (!b) return;
    if (BACKOFFICE_URL) { b.href = BACKOFFICE_URL; b.target = '_blank'; b.rel = 'noopener'; return; }
    b.addEventListener('click', function (e) { e.preventDefault(); if (typeof toast === 'function') toast('Dein Backoffice wird gerade angebunden und ist bald hier erreichbar.'); });
  }

  async function start() {
    backoffice();
    var client = window.sb || (typeof sb !== 'undefined' ? sb : null);
    if (!client || !client.auth) return;
    var s = await client.auth.getSession();
    if (!s || !s.data || !s.data.session) return;
    // Nur wenn die Funktion in der Datenbank fehlt (SQL nicht ausgeführt), bleibt alles offen.
    // Bei jedem anderen Fehler gilt sicherheitshalber Community.
    var stufe = 'community';
    try {
      var r = await client.rpc('meine_stufe');
      if (!r.error && (r.data === 'premium' || r.data === 'community')) stufe = r.data;
      else if (r.error && (r.error.code === 'PGRST202' || r.status === 404)) stufe = 'premium';
    } catch (e) { /* Netzfehler: Community */ }
    window.OIKANIA_STUFE = stufe;
    document.documentElement.setAttribute('data-stufe', stufe);
    badge(stufe);
    if (stufe === 'community') community();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
