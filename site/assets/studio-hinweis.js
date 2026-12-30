// Studio-Hinweis (30.12.2026): Vor dem ersten Gang ins Studio fragen, ob schon ein Zugang besteht.
// Ohne Zugang führt „Zugang anlegen“ zum Anmeldelink des Empfehlers (RPC empfehler_reflinks, programm 'struktura'),
// sonst zum OIKANIA-Hauptkonto. Kundenseitig heißt es nur „Studio-Zugang“.
(function () {
  'use strict';
  var STUDIO = 'https://demo.structura-os.com';
  var ANMELDEN_OIKANIA = 'https://app.structura-os.com/affiliate/BR5914';
  var MERKEN = 'oik_studio_zugang';
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var cfg = window.OIKANIA_CONFIG || { SUPABASE_URL: 'https://abpittlfxejcsggsbumz.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_LTW6lIiIq-522snMTFcfoQ_fVMFmmEk' };

  function werber() {
    try { var r = new URLSearchParams(location.search).get('ref'); if (r && UUID.test(r)) return r.toLowerCase(); } catch (e) {}
    try { var m = document.cookie.match(/(?:^|;\s*)oik_ref=([0-9a-fA-F-]{36})(?:;|$)/); if (m && UUID.test(m[1])) return m[1].toLowerCase(); } catch (e) {} // Cookie 400 Tage (30.12.)
    try { var d = JSON.parse(localStorage.getItem('oik_ref') || 'null'); if (d && UUID.test(d.id) && Date.now() - d.t < 400 * 864e5) return String(d.id).toLowerCase(); } catch (e) {}
    return null;
  }
  var anmeldung = null; // Promise { link, name }
  function anmeldelink() {
    if (anmeldung) return anmeldung;
    var id = werber();
    anmeldung = !id ? Promise.resolve({ link: ANMELDEN_OIKANIA, name: '' }) :
      fetch(cfg.SUPABASE_URL + '/rest/v1/rpc/empfehler_reflinks', {
        method: 'POST', body: JSON.stringify({ p_ref: id }),
        headers: { apikey: cfg.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + cfg.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }
      }).then(function (r) { return r.ok ? r.json() : []; }).then(function (d) {
        d = Array.isArray(d) ? d : [];
        var s = d.filter(function (x) { return x.programm === 'struktura' && /^https:\/\//i.test(x.reflink || ''); })[0];
        var name = (d[0] && d[0].anzeigename) || '';
        return { link: s ? s.reflink : ANMELDEN_OIKANIA, name: name };
      }).catch(function () { return { link: ANMELDEN_OIKANIA, name: '' }; });
    return anmeldung;
  }

  var CSS = '.osh-hg{position:fixed;inset:0;z-index:9999;background:rgba(10,13,32,.62);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:18px;animation:oshEin .2s ease}' +
    '.osh{position:relative;width:min(560px,100%);max-height:calc(100vh - 36px);overflow:auto;background:#1a1f41;color:#eef0f8;border-radius:22px;padding:30px 26px 22px;box-shadow:0 30px 80px rgba(0,0,0,.45);border:1px solid rgba(233,194,122,.35);font-family:Figtree,system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.osh-x{position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:#eef0f8;font-size:20px;cursor:pointer}' +
    '.osh-marke{display:inline-flex;align-items:center;gap:6px;color:#e9c27a;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}' +
    '.osh h2{font-family:"Instrument Serif",Georgia,serif;font-weight:400;font-size:clamp(28px,6vw,36px);line-height:1.1;margin:8px 0 10px;color:#fff}' +
    '.osh p{margin:0;color:#c9cce0;line-height:1.55;font-size:16px}' +
    '.osh-wege{display:grid;gap:12px;margin-top:20px}' +
    '.osh-weg{border-radius:16px;padding:16px 18px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}' +
    '.osh-weg.neu{background:linear-gradient(135deg,rgba(233,194,122,.16),rgba(127,208,196,.10));border-color:rgba(233,194,122,.5)}' +
    '.osh-weg b{display:block;color:#fff;font-size:17px;margin-bottom:4px}' +
    '.osh-weg small{display:block;color:#e9c27a;font-size:13px;margin-top:6px}' +
    '.osh-knopf{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-top:12px;padding:11px 20px;border-radius:999px;font-weight:700;font-size:15px;text-decoration:none;cursor:pointer;border:0}' +
    '.osh-gold{background:#b9822c;color:#1a1407}.osh-gold:hover{background:#d29a3d}' +
    '.osh-hell{background:transparent;color:#eef0f8;border:1.5px solid rgba(255,255,255,.35)}.osh-hell:hover{border-color:#e9c27a;color:#fff}' +
    '.osh-merk{display:flex;gap:8px;align-items:center;margin-top:16px;color:#a7abc6;font-size:14px;cursor:pointer}' +
    '@keyframes oshEin{from{opacity:0}to{opacity:1}}@media (prefers-reduced-motion:reduce){.osh-hg{animation:none}}';

  function zeigen(ziel) {
    if (!document.getElementById('osh-css')) { var st = document.createElement('style'); st.id = 'osh-css'; st.textContent = CSS; document.head.appendChild(st); }
    var hg = document.createElement('div'); hg.className = 'osh-hg';
    hg.innerHTML =
      '<div class="osh" role="dialog" aria-modal="true" aria-labelledby="osh-titel">' +
      '<button class="osh-x" type="button" aria-label="Schließen">×</button>' +
      '<span class="osh-marke">✦ OIKANIA Studio</span>' +
      '<h2 id="osh-titel">Bereit fürs Studio?</h2>' +
      '<p>Im Studio warten KI-Werkzeuge, deine Kundenverwaltung und Automatisierungen auf dich. Dafür brauchst du einen eigenen Studio-Zugang.</p>' +
      '<div class="osh-wege">' +
      '<div class="osh-weg neu"><b>Noch keinen Zugang?</b><p>Leg dir in wenigen Minuten deinen persönlichen Studio-Zugang an. Danach kannst du direkt loslegen.</p>' +
      '<a class="osh-knopf osh-gold" id="osh-anmelden" href="' + ANMELDEN_OIKANIA + '" target="_blank" rel="noopener">Jetzt Zugang anlegen →</a><small id="osh-empf" hidden></small></div>' +
      '<div class="osh-weg"><b>Ich habe schon einen Zugang</b><p>Dann geht es direkt weiter ins Studio.</p>' +
      '<a class="osh-knopf osh-hell" id="osh-weiter" href="" target="_blank" rel="noopener">Zum Studio gehen →</a></div>' +
      '</div>' +
      '<label class="osh-merk"><input type="checkbox" id="osh-merk"> Ich habe einen Zugang, diesen Hinweis nicht mehr zeigen</label>' +
      '</div>';
    hg.querySelector('#osh-weiter').href = ziel;
    document.body.appendChild(hg);
    var vorher = document.activeElement;
    function zu() { hg.remove(); document.removeEventListener('keydown', taste); if (vorher && vorher.focus) vorher.focus(); }
    function taste(e) { if (e.key === 'Escape') zu(); }
    document.addEventListener('keydown', taste);
    hg.addEventListener('click', function (e) { if (e.target === hg) zu(); });
    hg.querySelector('.osh-x').addEventListener('click', zu);
    hg.querySelector('#osh-weiter').addEventListener('click', function () {
      try { if (hg.querySelector('#osh-merk').checked) localStorage.setItem(MERKEN, '1'); } catch (e) {}
      setTimeout(zu, 50);
    });
    hg.querySelector('#osh-anmelden').addEventListener('click', function () { setTimeout(zu, 50); });
    anmeldelink().then(function (a) {
      hg.querySelector('#osh-anmelden').href = a.link;
      if (a.name) { var s = hg.querySelector('#osh-empf'); s.textContent = 'Persönlich empfohlen von ' + a.name; s.hidden = false; }
    });
    setTimeout(function () { var k = hg.querySelector('#osh-anmelden'); if (k) k.focus(); }, 30);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="' + STUDIO + '"]');
    if (!a || a.closest('.osh')) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return;
    try { if (localStorage.getItem(MERKEN) === '1') return; } catch (er) {}
    e.preventDefault();
    var menu = a.closest('details'); if (menu) menu.open = false;
    zeigen(a.href);
  }, true);
  // Anmeldelink schon vorladen, damit er beim Öffnen sofort stimmt
  if (werber()) setTimeout(anmeldelink, 1500);
})();
