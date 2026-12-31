/* NIA – KI-Assistentin von OIKANIA (30.12.2026)
 * Lädt das Sprach-Widget unseres CRM-/KI-Dienstleisters erst, wenn die Besucherin / der Besucher
 * auf „Mit NIA sprechen“ klickt und zustimmt (Datenschutz: vorher keine Verbindung zum Dienstleister).
 * Die Zustimmung bleibt im Browser gespeichert (localStorage „oik_nia“), danach lädt NIA auf allen Seiten direkt.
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
    '.nia-knopf{position:fixed;right:18px;bottom:18px;z-index:9000;display:flex;align-items:center;gap:10px;' +
    'padding:10px 18px 10px 10px;border:1px solid rgba(226,180,94,.6);border-radius:999px;background:#1a1f41;color:#fff;cursor:pointer;' +
    'font:600 15px/1.2 Figtree,system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 10px 28px rgba(10,13,32,.28)}' +
    '.nia-knopf:hover{background:#262c5c}.nia-knopf:focus-visible{outline:3px solid #e2b45e;outline-offset:2px}' +
    '.nia-punkt{width:34px;height:34px;border-radius:50%;background:#e2b45e;display:grid;place-items:center;flex:none}' +
    '.nia-punkt svg{width:18px;height:18px}' +
    'body.nia-hat-entwurf .nia-knopf,body.nia-hat-entwurf .nia-box{bottom:64px}' +
    '.nia-box{position:fixed;right:18px;bottom:18px;z-index:9001;width:min(360px,calc(100vw - 36px));background:#fff;color:#171b34;' +
    'border-radius:18px;padding:20px 20px 16px;box-shadow:0 18px 50px rgba(10,13,32,.32);' +
    'font:400 15px/1.5 Figtree,system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.nia-box h3{margin:0 0 8px;font:700 18px/1.3 Figtree,system-ui,sans-serif;letter-spacing:0;color:#1a1f41}.nia-box p{margin:0 0 10px}' +
    '.nia-box small{display:block;color:#4f5470;font-size:13px;line-height:1.45;margin-bottom:14px}' +
    '.nia-box a{color:#1a1f41}' +
    '.nia-zeile{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}' +
    '.nia-zeile button{border:0;border-radius:999px;padding:10px 16px;font:600 14px Figtree,system-ui,sans-serif;cursor:pointer}' +
    '.nia-ja{background:#1a1f41;color:#fff}.nia-nein{background:#eef0f6;color:#1a1f41}' +
    '@media print{.nia-knopf,.nia-box{display:none}}';

  var MIKRO = '<svg viewBox="0 0 24 24" fill="none" stroke="#1a1f41" stroke-width="2.2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/>' +
    '<path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

  function knopfZeigen() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    if (document.querySelector('.e27-entwurf')) document.body.classList.add('nia-hat-entwurf');

    var knopf = document.createElement('button');
    knopf.type = 'button'; knopf.className = 'nia-knopf';
    knopf.setAttribute('aria-haspopup', 'dialog');
    knopf.innerHTML = '<span class="nia-punkt">' + MIKRO + '</span><span>Mit NIA sprechen</span>';
    document.body.appendChild(knopf);

    knopf.addEventListener('click', function () {
      knopf.style.display = 'none';
      var box = document.createElement('div');
      box.className = 'nia-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Gespräch mit NIA');
      box.innerHTML =
        '<h3>Hallo, ich bin NIA</h3>' +
        '<p>Die KI-Assistentin von OIKANIA. Stell mir deine Fragen einfach per Sprache.</p>' +
        '<small>Wenn du startest, wird NIA von unserem KI-Dienstleister geladen. Dabei werden deine IP-Adresse und ' +
        'im Gespräch deine Sprache verarbeitet; dein Browser fragt nach dem Mikrofon. Bitte nenne keine sensiblen Daten. ' +
        'Mehr in der <a href="/datenschutz.html#nia">Datenschutzerklärung</a>.</small>' +
        '<div class="nia-zeile"><button type="button" class="nia-nein">Lieber nicht</button>' +
        '<button type="button" class="nia-ja">Gespräch starten</button></div>';
      document.body.appendChild(box);
      box.querySelector('.nia-ja').focus();
      box.querySelector('.nia-nein').addEventListener('click', function () {
        box.remove(); knopf.style.display = ''; knopf.focus();
      });
      box.querySelector('.nia-ja').addEventListener('click', function () {
        speichern(true); box.remove(); knopf.remove(); laden();
      });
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

  function start() { (SOFORT_LADEN || gespeichert()) ? laden() : knopfZeigen(); }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
