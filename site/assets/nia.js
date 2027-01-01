/* NIA – KI-Assistentin von OIKANIA (30.12.2026)
 * Lädt das Sprach-Widget unseres CRM-/KI-Dienstleisters erst, wenn die Besucherin / der Besucher
 * auf „Mit NIA sprechen“ klickt und zustimmt (Datenschutz: vorher keine Verbindung zum Dienstleister).
 * Die Zustimmung wird gespeichert (localStorage „oik_nia“). Seit 1.1.2027 zeigt NIA immer zuerst die Karte mit Text-Chat (Funktion nia-chat) und „Lieber sprechen“.
 * Widerruf: Link mit data-nia-widerruf (z. B. in datenschutz.html) oder window.oikNiaWiderruf().
 * SOFORT_LADEN = true lädt das Widget ohne vorherige Zustimmung (nur nach Rücksprache mit dem Anwalt).
 */
(function () {
  'use strict';
  var SOFORT_LADEN = false;
  var SPEICHER = 'oik_nia';
  var WIDGET = {
    src: 'https://app.structura-os.com/voice-widget.js',
    'data-structuraos-base': 'https://app.structura-os.com',
    'data-structuraos-agent': '7a76e33a-8da1-46f9-98b0-e1d210306fc5',
    'data-structuraos-action-text': 'Starte ein Gespräch mit NIA, unserer KI-Assistentin',
    'data-structuraos-language': 'de'
  };

  function gespeichert() { try { return localStorage.getItem(SPEICHER) === 'ja'; } catch (e) { return false; } }
  function speichern(v) { try { v ? localStorage.setItem(SPEICHER, 'ja') : localStorage.removeItem(SPEICHER); } catch (e) {} }

  window.oikNiaWiderruf = function () {
    speichern(false);
    alert('Deine Zustimmung für NIA ist widerrufen. NIA wird erst wieder geladen, wenn du erneut zustimmst.');
    location.reload();
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-nia-widerruf]');
    if (a) { e.preventDefault(); window.oikNiaWiderruf(); }
  });

  function laden() {
    if (document.querySelector('script[data-structuraos-agent]')) return;
    var s = document.createElement('script');
    Object.keys(WIDGET).forEach(function (k) { s.setAttribute(k, WIDGET[k]); });
    s.defer = true;
    document.body.appendChild(s);
  }

  var CSS =
    '.nia-knopf,.nia-box{font-family:Figtree,system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.nia-knopf{position:fixed;right:18px;bottom:18px;z-index:9000;display:flex;align-items:center;gap:12px;text-align:left;' +
    'padding:8px 18px 8px 8px;border:1px solid rgba(226,180,94,.55);border-radius:999px;background:#1a1f41;color:#fff;cursor:pointer;' +
    'box-shadow:0 12px 30px rgba(10,13,32,.3)}' +
    '.nia-knopf:hover{background:#232a5a}.nia-knopf:focus-visible,.nia-box button:focus-visible{outline:3px solid #e2b45e;outline-offset:2px}' +
    '.nia-n{display:block;font:700 16px/1.1 Figtree,system-ui,sans-serif}' +
    '.nia-ki{font:800 10px/1 Figtree,system-ui,sans-serif;color:#fff;background:linear-gradient(90deg,#e2b45e,#8b6cff);padding:3px 6px;border-radius:6px;margin-left:6px;vertical-align:2px}' +
    '.nia-s{display:flex;align-items:center;gap:6px;margin-top:3px;font:500 12.5px/1.2 Figtree,system-ui,sans-serif;color:#c9cce0}' +
    '.nia-live{width:8px;height:8px;border-radius:50%;background:#3ddc84;flex:none;animation:niaPuls 2s infinite}' +
    '@keyframes niaPuls{0%{box-shadow:0 0 0 0 rgba(61,220,132,.6)}70%{box-shadow:0 0 0 7px rgba(61,220,132,0)}100%{box-shadow:0 0 0 0 rgba(61,220,132,0)}}' +
    '.nia-orb{position:relative;width:44px;height:44px;border-radius:50%;flex:none;background:conic-gradient(from 0deg,#e2b45e,#8b6cff,#3fd0ff,#e2b45e);' +
    'animation:niaDreh 6s linear infinite;box-shadow:0 0 16px rgba(139,108,255,.5),0 0 30px rgba(226,180,94,.3)}' +
    '.nia-orb::after{content:"";position:absolute;inset:3px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#3a4390,#141838 70%)}' +
    '.nia-welle{position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;gap:3px;animation:niaDreh 6s linear infinite reverse}' +
    '.nia-welle i{width:3px;border-radius:3px;background:#fff;animation:niaWelle 1.1s ease-in-out infinite}' +
    '.nia-welle i:nth-child(1){height:7px;animation-delay:-.2s}.nia-welle i:nth-child(2){height:14px;animation-delay:-.5s}.nia-welle i:nth-child(3){height:20px}' +
    '.nia-welle i:nth-child(4){height:12px;animation-delay:-.7s}.nia-welle i:nth-child(5){height:7px;animation-delay:-.35s}' +
    '@keyframes niaDreh{to{transform:rotate(360deg)}}@keyframes niaWelle{50%{transform:scaleY(.4)}}' +
    'body.nia-hat-entwurf .nia-knopf,body.nia-hat-entwurf .nia-box{bottom:64px}' +
    '.nia-box{position:fixed;right:18px;bottom:18px;z-index:9001;width:min(330px,calc(100vw - 36px));max-height:calc(100vh - 36px);overflow:auto;' +
    'background:#fff;color:#171b34;border-radius:20px;box-shadow:0 18px 50px rgba(10,13,32,.32);animation:niaAuf .25s ease-out}' +
    '@keyframes niaAuf{from{opacity:0;transform:translateY(12px) scale(.97)}}' +
    '.nia-kopf{position:relative;display:flex;gap:12px;align-items:center;padding:14px 44px 14px 16px;background:linear-gradient(135deg,#1a1f41,#2d2f6e);color:#fff}' +
    '.nia-kopf .nia-orb{width:46px;height:46px}' +
    '.nia-zu{position:absolute;right:10px;top:10px;width:30px;height:30px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font:400 18px/1 system-ui;cursor:pointer}' +
    '.nia-zu:hover{background:rgba(255,255,255,.22)}' +
    '.nia-inh{padding:12px 16px 14px;font:400 14px/1.45 Figtree,system-ui,sans-serif}.nia-inh p{margin:0}' +
    '.nia-chips{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0 12px}' +
    '.nia-chips button{border:0;border-radius:999px;padding:7px 11px;background:#eef0f8;color:#1a1f41;font:600 12.5px Figtree,system-ui,sans-serif;cursor:pointer}' +
    '.nia-chips button:hover{background:#e2e5f3}' +
    '.nia-los{display:flex;width:100%;justify-content:center;align-items:center;gap:8px;border:0;border-radius:999px;padding:12px;background:#1a1f41;color:#fff;' +
    'font:700 14.5px Figtree,system-ui,sans-serif;cursor:pointer}.nia-los:hover{background:#262c5c}.nia-los svg{width:17px;height:17px}' +
    '.nia-inh small{display:block;margin-top:10px;color:#5a5f7a;font-size:11.5px;line-height:1.45}.nia-inh small a{color:#1a1f41}' +
    '.nia-box [hidden]{display:none!important}' +
    '.nia-verlauf{display:flex;flex-direction:column;gap:8px;max-height:min(44vh,340px);overflow:auto;margin:0 -4px;padding:0 4px}' +
    '.nia-m{max-width:88%;padding:9px 12px;border-radius:14px;font:400 14px/1.45 Figtree,system-ui,sans-serif;word-wrap:break-word}' +
    '.nia-m.nia{align-self:flex-start;background:#f1f2f8;color:#171b34;border-bottom-left-radius:4px}' +
    '.nia-m.ich{align-self:flex-end;background:#1a1f41;color:#fff;border-bottom-right-radius:4px}' +
    '.nia-m a{color:#8a5a00;font-weight:600}.nia-m.ich a{color:#e2b45e}' +
    '.nia-tippt{display:inline-flex;gap:4px}.nia-tippt i{width:6px;height:6px;border-radius:50%;background:#8b8fa8;animation:niaTipp 1s infinite}' +
    '.nia-tippt i:nth-child(2){animation-delay:.15s}.nia-tippt i:nth-child(3){animation-delay:.3s}@keyframes niaTipp{50%{opacity:.25}}' +
    '.nia-form{display:flex;gap:8px;margin-top:10px}.nia-form input{flex:1;min-width:0;border:1px solid #d9dcea;border-radius:999px;padding:11px 14px;' +
    'font:400 14.5px Figtree,system-ui,sans-serif;color:#171b34;background:#fff}.nia-form input:focus{outline:2px solid #e2b45e;border-color:transparent}' +
    '.nia-senden{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:#1a1f41;color:#fff;cursor:pointer;display:grid;place-items:center}' +
    '.nia-senden:disabled{opacity:.5;cursor:default}.nia-senden svg{width:18px;height:18px}' +
    '.nia-los.nia-zweit{margin-top:8px;background:#eef0f8;color:#1a1f41}.nia-los.nia-zweit:hover{background:#e2e5f3}' +
    '@media (prefers-reduced-motion:reduce){.nia-orb,.nia-welle,.nia-welle i,.nia-live,.nia-box{animation:none}}' +
    '@media print{.nia-knopf,.nia-box{display:none}}';

  var ORB = '<span class="nia-orb" aria-hidden="true"><span class="nia-welle"><i></i><i></i><i></i><i></i><i></i></span></span>';
  var MIKRO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/>' +
    '<path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var THEMEN = ['Was ist OIKANIA?', 'Welche Förderung passt?', 'Was bringt Premium?', 'Wie funktioniert das Studio?'];
  var PFEIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  // Text-Chat über die Supabase-Funktion nia-chat (Claude). Fehlt sie, bleibt NIA reine Sprach-Assistentin.
  var CHAT_URL = ((window.OIKANIA_CONFIG && window.OIKANIA_CONFIG.SUPABASE_URL) || 'https://abpittlfxejcsggsbumz.supabase.co') + '/functions/v1/nia-chat';
  var VERLAUF_KEY = 'oik_nia_chat';
  var chatDa = null; // null = unbekannt, true/false nach dem ersten Abruf
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function formatieren(t) {
    return esc(t)
      .replace(/\[([^\]]{1,80})\]\(((?:https:\/\/|\/)[^\s)]{0,200})\)/g, function (m, txt, url) {
        var extern = /^https:/.test(url);
        return '<a href="' + url + '"' + (extern ? ' target="_blank" rel="noopener"' : '') + '>' + txt + '</a>';
      })
      .replace(/\*\*([^*]{1,120})\*\*/g, '<b>$1</b>')
      .replace(/\n/g, '<br>');
  }
  function verlaufLesen() { try { return JSON.parse(sessionStorage.getItem(VERLAUF_KEY)) || []; } catch (e) { return []; } }
  function verlaufSpeichern(v) { try { sessionStorage.setItem(VERLAUF_KEY, JSON.stringify(v.slice(-20))); } catch (e) {} }
  function themenLaden() {
    return fetch(CHAT_URL, { method: 'GET' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { chatDa = true; return (d.themen && d.themen.length) ? d.themen.slice(0, 4) : THEMEN; })
      .catch(function () { chatDa = false; return THEMEN; });
  }

  function knopfZeigen() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    if (document.querySelector('.e27-entwurf')) document.body.classList.add('nia-hat-entwurf');

    var knopf = document.createElement('button');
    knopf.type = 'button'; knopf.className = 'nia-knopf';
    knopf.setAttribute('aria-haspopup', 'dialog');
    knopf.setAttribute('aria-label', 'NIA, die KI-Assistentin von OIKANIA, öffnen');
    knopf.innerHTML = ORB + '<span><span class="nia-n">NIA<span class="nia-ki">KI</span></span>' +
      '<span class="nia-s"><span class="nia-live"></span>KI-Assistentin · online</span></span>';
    document.body.appendChild(knopf);
    var themen = themenLaden();

    knopf.addEventListener('click', function () {
      knopf.style.display = 'none';
      var box = document.createElement('div');
      box.className = 'nia-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'NIA, KI-Assistentin von OIKANIA');
      box.innerHTML =
        '<div class="nia-kopf">' + ORB + '<div><span class="nia-n">NIA<span class="nia-ki">KI</span></span>' +
        '<span class="nia-s"><span class="nia-live"></span>KI-Assistentin von OIKANIA</span></div>' +
        '<button type="button" class="nia-zu" aria-label="Schließen">×</button></div>' +
        '<div class="nia-inh"><div class="nia-verlauf" aria-live="polite"></div>' +
        '<div class="nia-chips"></div>' +
        '<form class="nia-form" hidden><input type="text" maxlength="600" placeholder="Schreib mir deine Frage …" aria-label="Deine Frage an NIA">' +
        '<button type="submit" class="nia-senden" aria-label="Frage senden">' + PFEIL + '</button></form>' +
        '<button type="button" class="nia-los">' + MIKRO + 'Jetzt mit NIA sprechen</button>' +
        '<small class="nia-hinweis"></small></div>';
      document.body.appendChild(box);
      var verlaufEl = box.querySelector('.nia-verlauf'), chips = box.querySelector('.nia-chips'),
        form = box.querySelector('.nia-form'), feld = form.querySelector('input'), senden = form.querySelector('.nia-senden'),
        sprechen = box.querySelector('.nia-los'), hinweis = box.querySelector('.nia-hinweis');
      var verlauf = verlaufLesen(), laeuft = false;

      function blase(rolle, text, html) {
        var d = document.createElement('div'); d.className = 'nia-m ' + rolle;
        d.innerHTML = html ? text : formatieren(text);
        verlaufEl.appendChild(d); verlaufEl.scrollTop = verlaufEl.scrollHeight; return d;
      }
      function zeichnen() {
        verlaufEl.innerHTML = '';
        blase('nia', chatDa ? 'Hallo, ich bin NIA! Schreib mir deine Frage oder sprich mit mir. Häufig gefragt:'
          : 'Hallo, ich bin NIA! Ich beantworte deine Fragen per Sprache, rund um die Uhr. Frag mich zum Beispiel:');
        verlauf.forEach(function (m) { blase(m.rolle, m.text); });
      }
      function hinweisSetzen() {
        hinweis.innerHTML = (chatDa ? 'Deine geschriebenen Fragen beantwortet unser KI-Dienstleister; die Frage wird ohne Namen gespeichert, ' +
          'damit wir häufige Themen zeigen können. ' : '') +
          'Beim Sprechen wird NIA von unserem KI-Dienstleister geladen; dabei werden deine IP-Adresse und im Gespräch deine Sprache verarbeitet, ' +
          'dein Browser fragt nach dem Mikrofon. Bitte nenne keine sensiblen Daten. Mehr in der <a href="/datenschutz.html#nia">Datenschutzerklärung</a>.';
      }
      function fragen(text, klick) {
        text = String(text || '').trim(); if (!text || laeuft) return;
        if (!chatDa) { sprachStart(); return; }
        laeuft = true; senden.disabled = true; chips.hidden = true;
        blase('ich', text);
        var tippt = blase('nia', '<span class="nia-tippt" aria-label="NIA schreibt"><i></i><i></i><i></i></span>', true);
        var vorher = verlauf.slice(-8);
        verlauf.push({ rolle: 'ich', text: text });
        fetch(CHAT_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ frage: text, verlauf: vorher, klick: !!klick }) })
          .then(function (r) { return r.json(); })
          .then(function (d) { return d.antwort || d.fehler || 'Das hat leider nicht geklappt.'; })
          .catch(function () { return 'Ich bin gerade nicht erreichbar. Versuch es bitte gleich noch einmal, oder schreib an info@oikania.com.'; })
          .then(function (antwort) {
            tippt.remove(); blase('nia', antwort);
            verlauf.push({ rolle: 'nia', text: antwort }); verlaufSpeichern(verlauf);
            laeuft = false; senden.disabled = false; feld.focus();
          });
      }
      function sprachStart() { speichern(true); box.remove(); knopf.remove(); laden(); }
      function zu() { box.remove(); knopf.style.display = ''; knopf.focus(); }

      zeichnen(); hinweisSetzen();
      themen.then(function (liste) {
        zeichnen(); hinweisSetzen();
        chips.innerHTML = liste.map(function (t) { return '<button type="button">' + esc(t) + '</button>'; }).join('');
        chips.hidden = chatDa && verlauf.length > 0;
        if (chatDa) {
          form.hidden = false;
          sprechen.classList.add('nia-zweit'); sprechen.innerHTML = MIKRO + 'Lieber sprechen';
          feld.focus();
        } else { sprechen.focus(); }
      });
      box.querySelector('.nia-zu').addEventListener('click', zu);
      box.addEventListener('keydown', function (e) { if (e.key === 'Escape') zu(); });
      sprechen.addEventListener('click', sprachStart);
      chips.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) fragen(b.textContent, true); });
      form.addEventListener('submit', function (e) { e.preventDefault(); var t = feld.value; feld.value = ''; fragen(t, false); });
    });
  }

  // NIA bleibt über dem Footer: sobald der Footer ins Bild kommt, rutschen Knopf, Hinweis und Widget nach oben.
  var hoehe = 0;
  function ziele() {
    return document.querySelectorAll('.nia-knopf,.nia-box,[data-structuraos-voice-widget]');
  }
  function anpassen() {
    var basis = document.body.classList.contains('nia-hat-entwurf') ? 64 : 18;
    var f = document.querySelector('footer.ok-fuss') || document.querySelector('footer');
    var b = basis;
    if (f) {
      var r = f.getBoundingClientRect();
      var sicht = window.innerHeight - r.top;
      if (sicht > 0) b = Math.max(basis, sicht + 14);
    }
    b = Math.min(b, Math.max(basis, window.innerHeight - (hoehe || 70) - 12));
    ziele().forEach(function (el) {
      el.style.setProperty('bottom', b + 'px', 'important');
      el.style.setProperty('transition', 'bottom .2s ease-out');
    });
  }
  var geplant = false;
  function bald() {
    if (geplant) return; geplant = true;
    requestAnimationFrame(function () {
      geplant = false;
      var k = document.querySelector('.nia-box,.nia-knopf,[data-structuraos-voice-widget]');
      hoehe = k ? k.offsetHeight : 0;
      anpassen();
    });
  }
  window.addEventListener('scroll', bald, { passive: true });
  window.addEventListener('resize', bald);
  if (window.MutationObserver) {
    new MutationObserver(bald).observe(document.documentElement, { childList: true, subtree: true });
  }

  // Seit 1.1.2027 immer zuerst unsere Karte (Text-Chat + Sprechen); SOFORT_LADEN lädt das Sprach-Widget direkt.
  function start() { SOFORT_LADEN ? laden() : knopfZeigen(); }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
