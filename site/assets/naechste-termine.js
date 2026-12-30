/* OIKANIA – nächster Termin je Thema im Ökosystem-Kreis (Startseite, mitgliedschaft.html)
   Liest die öffentlichen Veranstaltungen aus dem Eventkalender (Supabase-Tabelle events, wie veranstaltungen.html)
   und liefert je Thema den nächsten kommenden Termin, bei Serien den nächsten Wiederholungstermin.
   Zuordnung: Zukunftsfeld (category) der Veranstaltung oder Stichwort im Titel, siehe THEMEN.
   Nach dem Laden kommt das Ereignis „oikania-termine“, dann zeichnet die Seite den Kasten neu. */
(function () {
  'use strict';
  var C = window.OIKANIA_CONFIG || {};
  var URL = C.SUPABASE_URL || 'https://abpittlfxejcsggsbumz.supabase.co';
  var KEY = C.SUPABASE_ANON_KEY || 'sb_publishable_LTW6lIiIq-522snMTFcfoQ_fVMFmmEk';

  // Thema im Kreis → Zukunftsfelder (Auswahl in „Meine Veranstaltungen“) und Stichwörter im Titel
  var THEMEN = {
    // Heiko 30.12.: Menschen & Kooperation → OIKANIA Infoabend (Mo 19 Uhr), Lebensfreude → Lebensfreude+ (Mo 20 Uhr)
    menschen:   { felder: [], wort: /^\s*oikania\s+info|vorstellung|kennenlern|kooperation/i },
    ki:         { felder: [], wort: /\bKI\b|künstliche|structura|backoffice|automatis|media studio|\bCRM\b/i },
    energie:    { felder: ['Energie'], wort: /voltag|strom|energie|speicher/i },
    freude:     { felder: [], wort: /lebensfreude/i },
    geld:       { felder: ['Geld'], wort: /novaro|cashback|geldkreislauf|zahlungs/i },
    sichtbar:   { felder: ['Marketing'], wort: /weinabend|sichtbar|empfehl/i },
    foerderung: { felder: [], wort: /förder|foerder|bafa|inqa/i },
    kids:       { felder: [], wort: /kids|care|kinder/i },
    events:     { alle: true }
  };

  var liste = [], geladen = false, fehler = false;

  function naechsterTermin(e, ab) {
    var start = new Date(e.starts_at), rec = e.recurrence;
    if (isNaN(start)) return null;
    if (rec !== 'daily' && rec !== 'weekly' && rec !== 'monthly') return start >= ab ? start : null;
    var bis = null;
    if (e.recurrence_until) { var p = String(e.recurrence_until).slice(0, 10).split('-').map(Number); bis = new Date(p[0], p[1] - 1, p[2], 23, 59, 59); }
    var tag = start.getDate();
    for (var n = 0; n < 800; n++) {
      var d = new Date(start);
      if (rec === 'daily') d.setDate(d.getDate() + n);
      else if (rec === 'weekly') d.setDate(d.getDate() + 7 * n);
      else { d.setDate(1); d.setMonth(d.getMonth() + n); if (tag > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) continue; d.setDate(tag); }
      if (bis && d > bis) return null;
      if (d >= ab) return d;
    }
    return null;
  }

  function passt(e, t) {
    if (t.alle) return true;
    return (t.felder || []).indexOf(e.category) >= 0 || (t.wort && t.wort.test(e.title || ''));
  }

  var fmtTag = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' });
  var fmtZeit = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });

  // { titel, datum (Date), wann ("Donnerstag, 8. Januar · 19:00 Uhr"), url, zoom, online } oder null
  function naechster(themaId) {
    var t = THEMEN[themaId];
    if (!t || !geladen) return null;
    var ab = new Date(Date.now() - 60 * 60000), best = null;
    liste.forEach(function (e) {
      if (!passt(e, t)) return;
      var d = naechsterTermin(e, ab);
      if (d && (!best || d < best.datum)) best = { e: e, datum: d };
    });
    if (!best) return null;
    var url = /^https?:\/\//i.test(best.e.event_url || '') ? best.e.event_url : '';
    return {
      titel: best.e.title || 'Veranstaltung',
      datum: best.datum,
      wann: fmtTag.format(best.datum) + ' · ' + fmtZeit.format(best.datum) + ' Uhr',
      url: url,
      zoom: /zoom\.us|oikania\.com\/zoom/i.test(url),
      online: !!best.e.is_online
    };
  }

  var since = new Date(Date.now() - 86400000).toISOString();
  var q = URL + '/rest/v1/events?select=title,starts_at,ends_at,event_url,category,is_online,recurrence,recurrence_until' +
    '&is_public=eq.true&or=' + encodeURIComponent('(starts_at.gte.' + since + ',recurrence.in.(daily,weekly,monthly))') + '&order=starts_at';
  fetch(q, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) { liste = Array.isArray(d) ? d : []; })
    .catch(function () { fehler = true; liste = []; })
    .then(function () { geladen = true; document.dispatchEvent(new CustomEvent('oikania-termine')); });

  window.OIKANIA_TERMINE = {
    naechster: naechster,
    geladen: function () { return geladen; },
    fehler: function () { return fehler; },
    hatThema: function (id) { return !!THEMEN[id]; }
  };
})();
