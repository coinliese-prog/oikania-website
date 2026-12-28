// OIKANIA Einkommensströme (28.12.2026): die Partnerprogramme an EINER Stelle.
// Genutzt vom Cockpit (einkommen.html) und von den persönlichen Landingpages (empfehlung.html).
// [PLATZHALTER] Texte, Adressen und Vorteile von Heiko bestätigen lassen.
//   url      = allgemeine Registrierung beim Partner (wenn weder Werber noch OIKANIA einen Reflink haben)
//   lp       = Inhalte der persönlichen Landingpage (für alle Programme gleich aufgebaut)
window.OIKANIA_PROGRAMME = [
  { id: 'voltag', name: 'VOLTAG', bereich: 'Energie', farbe: '#1f4e5f', url: 'https://voltag.oikania.com/',
    text: 'Empfiehl Strom- und Energielösungen von VOLTAG an Privat- und Geschäftskunden.',
    lp: { titel: 'Faire Energie für Zuhause und Unternehmen',
          intro: 'Mit VOLTAG bekommst du Strom- und Energielösungen, die sich rechnen und gut für die Zukunft sind.',
          vorteile: ['Tarif in wenigen Minuten prüfen', 'Für Privat- und Geschäftskunden', 'Persönliche Begleitung beim Wechsel'],
          knopf: 'Jetzt Tarif prüfen',
          botschaft: 'Ich nutze VOLTAG selbst und bin überzeugt. Schau es dir an, und wenn du Fragen hast, melde dich gern bei mir.' } },
  { id: 'novaro', name: 'Novaro', bereich: 'Partnerprogramm', farbe: '#8b4a5c', url: '',
    text: 'Werde Novaro-Partner und biete deinen Kontakten die Lösungen von Novaro an.',
    lp: { titel: 'Entdecke die Lösungen von Novaro',
          intro: 'Novaro bietet Lösungen, die ich dir persönlich empfehlen kann.',
          vorteile: ['Unverbindlich informieren', 'Persönliche Beratung', 'Einfacher Start'],
          knopf: 'Jetzt Novaro entdecken',
          botschaft: 'Ich arbeite mit Novaro und empfehle es dir gern weiter. Bei Fragen bin ich für dich da.' } },
  { id: 'lebensfreude', name: 'Lebensfreude Plus', bereich: 'Gesundheit & Lebensfreude', farbe: '#6f8f6a', url: 'https://lebensfreude-steigern.de/',
    text: 'Teile Produkte und Angebote rund um Gesundheit und Lebensfreude.',
    lp: { titel: 'Mehr Energie, Gesundheit und Lebensfreude',
          intro: 'Produkte und Angebote, die dir im Alltag guttun.',
          vorteile: ['Ausgewählte Produkte', 'Für mehr Wohlbefinden im Alltag', 'Persönliche Empfehlung'],
          knopf: 'Jetzt Lebensfreude Plus entdecken',
          botschaft: 'Mir tun diese Produkte richtig gut. Ich zeige dir gern, was zu dir passt.' } },
  { id: 'struktura', name: 'OIKANIA', bereich: 'Backoffice & KI-Werkzeuge', farbe: '#1a1f41', url: 'https://app.structura-os.com/affiliate/BR5914', // OIKANIA-Hauptkonto (Heiko, 28.12.); id bleibt 'struktura'
    text: 'Empfiehl das OIKANIA-Backoffice mit Kundenverwaltung und KI-Werkzeugen an andere Unternehmer.',
    lp: { titel: 'Dein digitales Backoffice mit KI',
          intro: 'Kundenverwaltung, Abläufe und KI-Werkzeuge an einem Ort, damit du mehr Zeit für deine Kunden hast.',
          vorteile: ['Kunden und Kontakte im Blick', 'KI-Werkzeuge für den Alltag', 'Einfach starten'],
          knopf: 'Jetzt kostenlos ansehen',
          botschaft: 'Ich organisiere mein Geschäft mit dem OIKANIA-Backoffice und spare viel Zeit. Probier es aus.' } },
  { id: 'bafa', name: 'BAFA-Förderpartner', bereich: 'Fördermittel', farbe: '#b9822c', url: 'foerderung.html', bewerbung: true,
    text: 'Biete deine Leistungen über BAFA- oder INQA-geförderte Pakete an und gewinne Kunden über Fördermittel.',
    lp: { titel: 'Fördermittel für dein Unternehmen nutzen',
          intro: 'Viele Beratungen und Weiterbildungen werden mit staatlichen Mitteln gefördert. Ich zeige dir, was für dich möglich ist.',
          vorteile: ['Förderfähigkeit schnell prüfen', 'Ein großer Teil der Kosten kann gefördert werden', 'Begleitung durch den Antrag'],
          knopf: 'Jetzt Förderung prüfen',
          botschaft: 'Ich helfe Unternehmern, Fördermittel zu nutzen. Lass uns gemeinsam schauen, was für dich drin ist.' } }
];
window.OIKANIA_PROGRAMM = function (id) {
  return (window.OIKANIA_PROGRAMME || []).filter(function (p) { return p.id === id; })[0] || null;
};
