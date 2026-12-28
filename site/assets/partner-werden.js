// OIKANIA: „So wirst du Mitglied“ (Login) / „Das hast du davon“ + „Das hast du davon“ (Startseite, Tab „Registrieren“)
// und die Willkommens-Checkliste in „Mein Profil“. Texte stehen nur hier, damit sie an einer Stelle gepflegt werden.
(function () {
  'use strict';

  var ICONS = {
    sichtbar: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    koop: '<path d="M8 12l3 3 5-6"/><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M10 7h4a3 3 0 013 3v4"/>',
    wissen: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5V5.5"/><path d="M9 8h7M9 12h5"/>',
    gemeinschaft: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.5c3 0 6 1.8 6 5.5"/>',
    chancen: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; }

  var SCHRITTE = [
    ['Kostenlos registrieren', 'Name, E-Mail und Passwort, fertig in einer Minute.'],
    ['Visitenkarte anlegen', 'Dein Name, was du suchst und was du bietest.'],
    ['Link teilen und empfehlen', 'Teile deine Karte und verbinde Menschen mit passenden Lösungen.']
  ];

  var VORTEILE = [
    { icon: 'sichtbar', titel: 'Sichtbar werden & empfohlen werden', kurz: 'Deine digitale Visitenkarte zeigt, wer du bist und was du anbietest. Andere empfehlen dich weiter.',
      punkte: ['Deine persönliche digitale Visitenkarte', 'Von anderen empfohlen werden und Menschen erreichen, die du allein nie kennengelernt hättest', 'Neue Kunden und Interessenten über die Reichweite des Netzwerks', 'Nicht nur Produkte zeigen, sondern auch Erfahrung und Fähigkeiten', 'Mit KI deine Sichtbarkeit steigern'] },
    { icon: 'koop', titel: 'Kooperationen & Empfehlungen', kurz: 'Finde Partner, die dein Angebot ergänzen, und werde für deine Kunden zum Lösungsgeber.',
      punkte: ['Kooperationspartner finden, die dein Angebot sinnvoll ergänzen', 'Zum Lösungsgeber werden, auch über deine eigenen Leistungen hinaus', '5 bis 10 zusätzliche Lösungen anderer Partner anbieten', 'Empfehlungsgeber werden und Menschen mit den richtigen Experten verbinden', 'Für erfolgreiche Empfehlungen belohnt werden', 'Gemeinsam statt gegeneinander: aus Mitbewerbern werden Partner'] },
    { icon: 'wissen', titel: 'Wissen, Lernen & KI', kurz: 'Lerne von Unternehmern, Coaches und Praktikern und entdecke, wie KI deine Arbeit leichter macht.',
      punkte: ['Zugang zur Wissensplattform mit Erfahrungen und Expertenwissen', 'Von erfolgreichen Unternehmern, Coaches und Praktikern lernen', 'KI kennenlernen und im Alltag anwenden', 'Neue Fähigkeiten in Workshops und gemeinsamen Projekten', 'Dein eigenes Wissen als Experte oder Mentor weitergeben'] },
    { icon: 'gemeinschaft', titel: 'Gemeinschaft & Lebensqualität', kurz: 'Begegne Herzmenschen mit ähnlichen Werten, bei Online-Abenden, Netzwerktreffen und Workshops.',
      punkte: ['Herzmenschen mit ähnlichen Werten und Zielen finden', 'Echte Verbindungen statt oberflächlichem Netzwerken', 'Online-Veranstaltungen, Themenabende, Netzwerktreffen und Workshops', 'Austausch zu Business, Gesundheit, Energie, Finanzen und Lebensfreude', 'Teil einer Gemeinschaft, die sich gegenseitig unterstützt'] },
    { icon: 'chancen', titel: 'Neue Chancen & Mehrwert', kurz: 'Entdecke Fördermöglichkeiten, neue Geschäftsfelder und Projekte, die etwas bewegen.',
      punkte: ['Passende Förderprogramme für dich oder dein Unternehmen entdecken', 'Soziale Projekte wie OIKANIA KIDS unterstützen', 'Eigene Herzensprojekte vorstellen und Mitstreiter finden', 'Von der Schwarmintelligenz vieler Menschen profitieren', 'Innovative Projekte und Zukunftsfelder kennenlernen', 'Gemeinsam etwas bewegen: wirtschaftlicher Erfolg und menschlicher Mehrwert'] }
  ];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function schritteHtml() {
    return '<ol class="pw-steps">' + SCHRITTE.map(function (s, i) {
      return '<li><span class="pw-n">' + (i + 1) + '</span><b>' + esc(s[0]) + '</b><span class="pw-t">' + esc(s[1]) + '</span></li>';
    }).join('') + '</ol>';
  }
  function lesen(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function merken(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // ---------- Startseite ----------
  function startseite(el) {
    el.classList.add('pw');
    el.innerHTML =
      '<div class="wrap">' +
        '<span class="pw-label">Das hast du davon</span>' +
        '<h2>Deine Möglichkeiten. Dein Netzwerk. <em>Deine Zukunft.</em></h2>' +
        '<p class="pw-lead">Als Mitglied bist du Teil eines Netzwerks voller Menschen, Wissen, Ideen und Chancen.</p>' +
        '<div class="pw-tiles">' + VORTEILE.map(function (v) {
          return '<article class="pw-tile"><div class="pw-ico">' + icon(v.icon) + '</div><h4>' + esc(v.titel) + '</h4><p>' + esc(v.kurz) + '</p>' +
            '<details><summary>Mehr anzeigen</summary><ul>' + v.punkte.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></details></article>';
        }).join('') + '</div>' +
        '<p class="pw-claim">Werde sichtbar. Werde empfohlen. Werde zum Lösungsgeber.</p>' +
      '</div>';
  }

  // ---------- Tab „Registrieren“ auf login.html ----------
  function registrieren() {
    var karte = document.querySelector('.auth-card');
    var nameRow = document.getElementById('nameRow');
    if (!karte || !nameRow) return;
    var box = document.createElement('div');
    box.className = 'pw pw-kompakt';
    box.hidden = true;
    box.innerHTML = '<h3>So wirst du Mitglied</h3>' + schritteHtml() +
      '<h3 style="margin-top:16px">Das hast du davon</h3><ul class="pw-chips">' +
      VORTEILE.map(function (v) { return '<li>' + icon(v.icon) + esc(v.titel.split(' & ')[0]) + '</li>'; }).join('') +
      '</ul><a class="pw-mehr" href="index.html#partner-werden">Alle Vorteile ansehen →</a>';
    karte.appendChild(box);
    function pruefen() { box.hidden = getComputedStyle(nameRow).display === 'none'; }
    new MutationObserver(pruefen).observe(nameRow, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    document.addEventListener('click', function () { setTimeout(pruefen, 0); });
    if (/[?&]registrieren\b/.test(location.search)) {
      var tab = document.querySelector('.tab[data-mode="signup"]');
      if (tab) setTimeout(function () { tab.click(); pruefen(); }, 50);
    }
    pruefen();
  }

  // ---------- Willkommens-Checkliste in „Mein Profil“ ----------
  function meinProfil(anker) {
    var client = window.sb || (typeof sb !== 'undefined' ? sb : null);
    if (!client || !client.auth) return;
    var box = document.createElement('section');
    box.className = 'pw pw-willkommen';
    box.id = 'willkommen';
    box.hidden = true;
    anker.parentNode.insertBefore(box, anker);
    var uid = null, vorname = '', neu = false;

    function geteilt() { return lesen('oik_pw_geteilt') === '1'; }
    function eventGesehen() { return lesen('oik_pw_event') === '1'; }

    async function laden() {
      var s = await client.auth.getSession();
      var sitzung = s && s.data && s.data.session;
      if (!sitzung) return;
      uid = sitzung.user.id;
      neu = Date.now() - new Date(sitzung.user.created_at || 0).getTime() < 14 * 864e5;
      if (lesen('oik_pw_zu_' + uid) === '1') return;
      var r = await Promise.all([
        client.from('profiles').select('*').eq('id', uid).maybeSingle(),
        client.from('visitenkarten').select('id').eq('id', uid).maybeSingle(),
        client.from('offers').select('id', { count: 'exact', head: true }).eq('user_id', uid),
        client.from('events').select('id', { count: 'exact', head: true }).eq('user_id', uid)
      ].map(function (p) { return Promise.resolve(p).catch(function () { return {}; }); }));
      var p = (r[0] && r[0].data) || {};
      var voll = function (x) { return !!(x && String(x).trim()); };
      vorname = (p.full_name || '').trim().split(/\s+/)[0] || '';
      var punkte = [
        { ok: voll(p.full_name) && voll(p.avatar_url), titel: 'Name und Profilbild', text: 'Damit andere sofort sehen, wer du bist.', ziel: '#basis', los: 'Ausfüllen' },
        { ok: voll(p.looking_for) && voll(p.offering), titel: 'Was du suchst und was du bietest', text: 'Das Herzstück: so finden dich die richtigen Menschen.', ziel: '#vernetzung', los: 'Ausfüllen' },
        { ok: ['phone', 'website', 'social_url', 'telegram', 'instagram', 'facebook', 'tiktok'].some(function (f) { return voll(p[f]); }), titel: 'Kontaktwege ergänzen', text: 'Telefon, Website oder Social Media, damit Interessenten dich erreichen.', ziel: '#kontakt', los: 'Ergänzen' },
        { ok: !!(r[1] && r[1].data), titel: 'Visitenkarte anlegen', text: 'Teile deine Karte mit Kunden und Kontakten.', ziel: '#visitenkarte', los: 'Gestalten' },
        { ok: ((r[2] && r[2].count) || 0) > 0, titel: 'Erstes Angebot zeigen', text: 'Leistung, Produkt oder Kooperationsidee.', ziel: '#angebote', los: 'Anlegen' },
        { ok: ((r[3] && r[3].count) || 0) > 0 || eventGesehen(), titel: 'Beim nächsten Event dabei sein', text: 'Online-Abende, Netzwerktreffen und Workshops.', ziel: 'veranstaltungen.html', los: 'Events ansehen', event: true },
        { ok: geteilt(), titel: 'OIKANIA weiterempfehlen', text: 'Teile den Link mit Menschen, die gut ins Netzwerk passen.', teilen: true, los: 'Link teilen' }
      ];
      zeichnen(punkte);
    }

    function zeichnen(punkte) {
      var fertig = punkte.filter(function (x) { return x.ok; }).length;
      var prozent = Math.round(fertig / punkte.length * 100);
      var titel = fertig === punkte.length ? 'Stark' + (vorname ? ', ' + esc(vorname) : '') + '! Dein Profil ist komplett.'
        : neu ? 'Willkommen bei OIKANIA' + (vorname ? ', ' + esc(vorname) : '') + '!' : 'Dein Weg als Mitglied';
      box.innerHTML =
        '<div class="pw-top"><div><span class="pw-label">Deine nächsten Schritte</span><h2>' + titel + '</h2></div>' +
        '<button type="button" class="pw-zu" data-zu>Ausblenden</button></div>' +
        '<p>' + (fertig === punkte.length ? 'Du bist jetzt voll sichtbar im Netzwerk.' : 'Je vollständiger dein Profil, desto leichter finden dich die richtigen Menschen.') + '</p>' +
        '<div class="pw-fort"><div class="pw-balken" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + prozent + '"><i style="width:' + prozent + '%"></i></div><b>' + fertig + ' von ' + punkte.length + ' erledigt</b></div>' +
        '<ul class="pw-liste">' + punkte.map(function (x, i) {
          var knopf = x.teilen ? '<button type="button" class="pw-los" data-teilen>' + (x.ok ? 'Nochmal teilen' : x.los) + '</button>'
            : '<a class="pw-los" href="' + x.ziel + '"' + (x.event ? ' data-event' : '') + '>' + (x.ok ? 'Ansehen' : x.los + ' →') + '</a>';
          return '<li class="' + (x.ok ? 'ok' : '') + '"><span class="pw-haken" aria-label="' + (x.ok ? 'erledigt' : 'offen') + '"></span>' +
            '<span class="pw-txt"><b>' + esc(x.titel) + '</b><span>' + esc(x.text) + '</span></span>' + knopf + '</li>';
        }).join('') + '</ul>' +
        (fertig === punkte.length ? '<div class="pw-fertig">Alles erledigt. Du kannst diese Übersicht jetzt ausblenden.</div>' : '');
      box.hidden = false;
    }

    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-zu]')) { if (uid) merken('oik_pw_zu_' + uid, '1'); box.hidden = true; return; }
      if (e.target.closest('[data-event]')) { merken('oik_pw_event', '1'); return; }
      if (e.target.closest('[data-teilen]')) {
        var text = 'Ich bin Mitglied bei OIKANIA, einem Netzwerk für Unternehmer, Experten und Macher. Schau es dir an:';
        var url = 'https://oikania.com/';
        var fertig = function () { merken('oik_pw_geteilt', '1'); laden(); };
        if (navigator.share) { navigator.share({ title: 'OIKANIA', text: text, url: url }).then(fertig).catch(function () {}); }
        else if (navigator.clipboard) {
          navigator.clipboard.writeText(text + ' ' + url).then(function () {
            if (typeof window.toast === 'function') window.toast('Link kopiert. Füge ihn in WhatsApp, E-Mail oder LinkedIn ein.');
            fertig();
          });
        } else { prompt('Link kopieren:', url); fertig(); }
        return;
      }
      var a = e.target.closest('a[href^="#"]');
      if (a) { var z = document.querySelector(a.getAttribute('href')); if (z) { e.preventDefault(); springen(z); } }
    });

    // Sauber zum Abschnitt springen: Überschrift unter der festen Kopfzeile sichtbar lassen,
    // nachladende Inhalte darüber ausgleichen und den Abschnitt kurz hervorheben.
    function springen(z) {
      function ziel() {
        var kopf = document.querySelector('header');
        var h = kopf && /sticky|fixed/.test(getComputedStyle(kopf).position) ? kopf.getBoundingClientRect().height : 0;
        return Math.max(0, z.getBoundingClientRect().top + window.pageYOffset - h - 16);
      }
      window.scrollTo({ top: ziel(), behavior: 'smooth' });
      setTimeout(function () { if (Math.abs(ziel() - window.pageYOffset) > 4) window.scrollTo({ top: ziel(), behavior: 'smooth' }); }, 700);
      if (history.replaceState) history.replaceState(null, '', '#' + z.id);
      z.classList.remove('pw-ziel'); void z.offsetWidth; z.classList.add('pw-ziel');
      setTimeout(function () { z.classList.remove('pw-ziel'); }, 2200);
    }

    // Nach dem Speichern auf der Seite die Checkliste neu prüfen
    var t;
    document.addEventListener('click', function (e) {
      if (box.contains(e.target) || !e.target.closest('button')) return;
      clearTimeout(t); t = setTimeout(function () { if (!box.hidden) laden(); }, 1800);
    });
    setTimeout(laden, 400);
  }

  function start() {
    var s = document.getElementById('partner-werden');
    if (s) startseite(s);
    if (document.querySelector('.tab[data-mode="signup"]')) registrieren();
    var basis = document.getElementById('basis');
    if (basis && document.getElementById('vernetzung')) {
      var anker = basis.closest('section, .card, .panel') || basis;
      meinProfil(anker);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
