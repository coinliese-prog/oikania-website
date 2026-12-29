// OIKANIA Einkommensströme (28.12.2026): die Partnerprogramme an EINER Stelle.
// Genutzt vom Cockpit (einkommen.html) und von den persönlichen Landingpages (empfehlung.html).
// [PLATZHALTER] Texte, Adressen und Vorteile von Heiko bestätigen lassen.
//   url      = Registrierung beim Partner, wenn der Empfehler keinen Reflink hinterlegt hat
//   oikaniaRef = url ist der Empfehlungslink des OIKANIA-Hauptkontos
//   lp       = Inhalte der persönlichen Landingpage (für alle Programme gleich aufgebaut)
// BAFA-Förderpartner entfernt (Heiko 28.12.): Förderung läuft über die persönliche OIKANIA-Startseite.
window.OIKANIA_PROGRAMME = [
  { id: 'voltag', name: 'VOLTAG', bereich: 'Energie', farbe: '#1f4e5f', url: 'https://app.voltagenergie.at/empfehlung?ref=KKADZNHZ', oikaniaRef: true, lpZiel: 'https://voltag.oikania.com/',
    schritt1: 'Registriere dich kostenlos als Businesspartner. Bist du schon registriert, trage einfach deinen Ref-Link unten ein.', // Heiko, 28.12.
    // Landingpage = persönliche Fassung von voltag.oikania.com (Heiko, 28.12.)
    // OIKANIA-Empfehlungslink (Heiko, 28.12.)
    text: 'Empfiehl Strom- und Energielösungen von VOLTAG an Privat- und Geschäftskunden.',
    lp: { titel: 'Faire Energie für Zuhause und Unternehmen',
          intro: 'Mit VOLTAG bekommst du Strom- und Energielösungen, die sich rechnen und gut für die Zukunft sind.',
          vorteile: ['Tarif in wenigen Minuten prüfen', 'Für Privat- und Geschäftskunden', 'Persönliche Begleitung beim Wechsel'],
          knopf: 'Jetzt Tarif prüfen',
          botschaft: 'Ich nutze VOLTAG selbst und bin überzeugt. Schau es dir an, und wenn du Fragen hast, melde dich gern bei mir.' } },
  { id: 'novaro', name: 'Novaro', bereich: 'Partnerprogramm', farbe: '#8b4a5c', url: 'https://home.novaro.vip/Account/Start/33D276DA5CFFD8B3', oikaniaRef: true,
    // Landingpage = Novaro-Seite mit dem Code aus dem Reflink des Mitglieds (Heiko, 28.12.)
    lpZielBauen: function (d) {
      var m = String(d.reflink || '').match(/(?:Account\/Start\/|[?&]ref=)([A-Za-z0-9]{6,40})/);
      return m ? 'https://home.novaro.vip/landing/index.html?ref=' + m[1] : '';
    }, // OIKANIA-Empfehlungslink (Heiko, 28.12.)
   
    text: 'Werde Novaro-Partner und biete deinen Kontakten die Lösungen von Novaro an.',
    lp: { titel: 'Entdecke die Lösungen von Novaro',
          intro: 'Novaro bietet Lösungen, die ich dir persönlich empfehlen kann.',
          vorteile: ['Unverbindlich informieren', 'Persönliche Beratung', 'Einfacher Start'],
          knopf: 'Jetzt Novaro entdecken',
          botschaft: 'Ich arbeite mit Novaro und empfehle es dir gern weiter. Bei Fragen bin ich für dich da.' } },
  { id: 'lebensfreude', name: 'Lebensfreude Plus', bereich: 'Gesundheit & Lebensfreude', farbe: '#6f8f6a', url: 'https://lebensfreude-steigern.de/',
    // Kein Affiliate-Programm: der Link wird aus der Adresse der Landingpage gebaut (Heiko, 29.12.)
    reflinkVorlage: 'https://lebensfreude-steigern.de/ratgeber/?von=oikania-{adresse}',
    // Die Landingpage ist die Ratgeber-Seite von Lebensfreude Plus selbst (Heiko, 29.12.): empfehlung.html leitet dorthin weiter
    lpZielBauen: function (d) { return /^https:\/\/lebensfreude-steigern\.de\//.test(d.reflink || '') ? d.reflink : ''; },
    text: 'Teile Produkte und Angebote rund um Gesundheit und Lebensfreude.',
    lp: { titel: 'Mehr Energie, Gesundheit und Lebensfreude',
          intro: 'Produkte und Angebote, die dir im Alltag guttun.',
          vorteile: ['Ausgewählte Produkte', 'Für mehr Wohlbefinden im Alltag', 'Persönliche Empfehlung'],
          knopf: 'Jetzt Lebensfreude Plus entdecken',
          botschaft: 'Mir tun diese Produkte richtig gut. Ich zeige dir gern, was zu dir passt.' } },
  { id: 'struktura', name: 'OIKANIA', bereich: 'Backoffice & KI-Werkzeuge', farbe: '#1a1f41', url: 'https://app.structura-os.com/affiliate/BR5914', oikaniaRef: true, // OIKANIA-Hauptkonto (Heiko, 28.12.); id bleibt 'struktura'
    text: 'Empfiehl das OIKANIA-Backoffice mit Kundenverwaltung und KI-Werkzeugen an andere Unternehmer.',
    lp: { titel: 'Dein digitales Backoffice mit KI',
          intro: 'Kundenverwaltung, Abläufe und KI-Werkzeuge an einem Ort, damit du mehr Zeit für deine Kunden hast.',
          vorteile: ['Kunden und Kontakte im Blick', 'KI-Werkzeuge für den Alltag', 'Einfach starten'],
          knopf: 'Jetzt kostenlos ansehen',
          botschaft: 'Ich organisiere mein Geschäft mit dem OIKANIA-Backoffice und spare viel Zeit. Probier es aus.' } }
];
window.OIKANIA_PROGRAMM = function (id) {
  return (window.OIKANIA_PROGRAMME || []).filter(function (p) { return p.id === id; })[0] || null;
};

// Kontaktwege für Landingpages und persönliche Startseite (gleiche Reihenfolge überall).
// d = Ergebnis von landingpage_oeffentlich (telefon, whatsapp, telegram, email, weitere{...}).
window.OIKANIA_KONTAKTWEGE = function (d, name, thema) {
  d = d || {}; var w = d.weitere || {}, k = [];
  function nummer(x) { return String(x || '').replace(/[^\d+]/g, ''); }
  function url(x) { x = String(x || '').trim(); if (!x) return ''; if (!/^https?:\/\//i.test(x)) x = 'https://' + x.replace(/^\/+/, ''); return /^https:\/\/[^\s"<>]+\.[^\s"<>]+$/i.test(x) || /^http:\/\/[^\s"<>]+\.[^\s"<>]+$/i.test(x) ? x : ''; }
  function handle(x, basis) {
    x = String(x || '').trim(); if (!x) return '';
    if (/^https?:\/\//i.test(x)) return url(x);
    x = x.replace(/^@/, '').replace(/[^A-Za-z0-9._-]/g, ''); return x ? basis + x : '';
  }
  var tel = nummer(d.telefon), wa = nummer(d.whatsapp).replace(/^\+/, '').replace(/^00/, '').replace(/^0/, '49');
  var tg = String(d.telegram || '').trim().replace(/^https?:\/\/(www\.)?(t|telegram)\.me\//i, '').replace(/^@/, '').replace(/[^A-Za-z0-9_+]/g, '');
  if (tel) k.push({ label: 'Anrufen', href: 'tel:' + tel });
  if (wa) k.push({ label: 'WhatsApp', href: 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Hallo ' + (name || '') + ', ich habe deine Empfehlung' + (thema ? ' zu ' + thema : '') + ' gesehen.'), neu: true });
  if (tg) k.push({ label: 'Telegram', href: 'https://t.me/' + tg, neu: true });
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '')) k.push({ label: 'E-Mail', href: 'mailto:' + d.email + '?subject=' + encodeURIComponent(thema || 'OIKANIA') });
  var termin = url(w.termin); if (termin) k.push({ label: 'Termin buchen', href: termin, neu: true });
  var web = url(w.website); if (web) k.push({ label: 'Website', href: web, neu: true });
  var li = url(w.social); if (li) k.push({ label: 'LinkedIn', href: li, neu: true });
  var ig = handle(w.instagram, 'https://www.instagram.com/'); if (ig) k.push({ label: 'Instagram', href: ig, neu: true });
  var fb = handle(w.facebook, 'https://www.facebook.com/'); if (fb) k.push({ label: 'Facebook', href: fb, neu: true });
  var tt = handle(w.tiktok, 'https://www.tiktok.com/@'); if (tt) k.push({ label: 'TikTok', href: tt, neu: true });
  return k;
};
window.OIKANIA_KONTAKT_HTML = function (liste) {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  return liste.map(function (x) { return '<a href="' + esc(x.href) + '"' + (x.neu ? ' target="_blank" rel="noopener"' : '') + '>' + esc(x.label) + '</a>'; }).join('');
};
