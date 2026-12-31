// Neujahrs-Pop-up „8 Tools. Null Euro.“ (Heiko 31.12.2026)
// - öffnet 2 s nach dem Laden, einmal je Browsersitzung (sessionStorage), bis einschließlich 15.01.2027 (Berliner Zeit)
// - angemeldete Mitglieder: Hauptknopf führt direkt ins Studio, sonst zur Registrierung
// - Vorschau jederzeit: ?neujahr=1 (ignoriert Datum und Sitzung)
(function () {
  'use strict';
  var ENDE = new Date('2027-01-15T23:59:59+01:00');
  var STUDIO = 'https://demo.structura-os.com/oikania';
  var REGISTRIEREN = 'login.html?registrieren';
  var MERKEN = 'oik_neujahr_2027';
  var vorschau = /[?&]neujahr=1\b/.test(location.search);
  if (!vorschau) {
    if (Date.now() > ENDE.getTime()) return;
    try { if (sessionStorage.getItem(MERKEN)) return; } catch (e) {}
  }
  var reduziert = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function angemeldet() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^sb-.*-auth-token$/.test(k)) {
          var d = JSON.parse(localStorage.getItem(k) || 'null');
          if (d && (d.refresh_token || (d.expires_at && d.expires_at * 1000 > Date.now()))) return true;
        }
      }
    } catch (e) {}
    return false;
  }

  var WERKZEUGE = [['🎨', 'Bilder'], ['📊', 'Präsentationen'], ['🎬', 'Kurzvideos'], ['🌐', 'Websites'],
    ['🎵', 'Songs'], ['🎙️', 'Podcasts'], ['🌍', 'Übersetzungen'], ['📹', 'Videomeetings']];

  var CSS = [
    '.nj-hg{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:14px;background:radial-gradient(ellipse at 50% 30%,rgba(26,31,65,.55),rgba(6,8,22,.82));backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .45s ease}',
    '.nj-hg.an{opacity:1}',
    '.nj{position:relative;width:min(620px,100%);max-height:calc(100dvh - 28px);overflow:auto;overscroll-behavior:contain;border-radius:28px;padding:26px 26px 20px;color:#eef0f8;text-align:center;font-family:Figtree,system-ui,-apple-system,"Segoe UI",sans-serif;',
    'background:radial-gradient(circle at 50% 0%,#2c3474 0%,#1a1f41 46%,#0f1230 100%);border:1.5px solid rgba(233,194,122,.55);box-shadow:0 0 0 6px rgba(233,194,122,.07),0 40px 120px rgba(0,0,0,.6),0 0 60px rgba(233,194,122,.18) inset;',
    'transform:translateY(40px) scale(.86) rotate(-1.5deg);opacity:0;transition:transform .7s cubic-bezier(.2,1.4,.4,1),opacity .4s ease}',
    '.nj-hg.an .nj{transform:none;opacity:1}',
    '.nj canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;border-radius:28px}',
    '.nj-x{position:absolute;top:12px;right:12px;z-index:3;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(15,18,48,.7);color:#fff;font-size:22px;line-height:1;cursor:pointer}',
    '.nj-x:hover,.nj-x:focus-visible{background:#e9c27a;color:#1a1407;outline:none}',
    '.nj-in{position:relative;z-index:2}',
    '.nj-logo{display:inline-flex;align-items:center;gap:8px;font-size:13px;letter-spacing:.2em;font-weight:700;color:#fff}.nj-logo img{width:28px;height:28px}',
    '.nj-bonus{display:inline-block;margin:8px 0 0;padding:6px 14px;border-radius:999px;background:linear-gradient(90deg,#b9822c,#e9c27a,#b9822c);background-size:200% 100%;color:#1a1407;font-weight:800;font-size:13px;letter-spacing:.08em;animation:njGlanz 3s linear infinite}',
    /* Geschenkbox */
    '.nj-box{position:relative;width:300px;max-width:100%;height:150px;margin:0 auto}',
    '.nj-box .k{position:absolute;left:calc(50% - 52px);bottom:0;width:104px;height:74px;border-radius:8px;background:linear-gradient(135deg,#e9c27a,#b9822c 60%,#8f621d);box-shadow:0 12px 24px rgba(0,0,0,.35),inset 0 -8px 0 rgba(0,0,0,.12)}',
    '.nj-box .k::before{content:"";position:absolute;left:44px;top:0;width:16px;height:100%;background:#1a1f41;opacity:.9}',
    '.nj-box .d{position:absolute;left:calc(50% - 60px);bottom:68px;width:120px;height:26px;border-radius:7px;background:linear-gradient(135deg,#f3d595,#c8923a);box-shadow:0 6px 12px rgba(0,0,0,.3);transform-origin:12% 100%;animation:njDeckel 1s .5s cubic-bezier(.3,1.6,.5,1) forwards}',
    '.nj-box .d::before{content:"";position:absolute;left:52px;top:0;width:16px;height:100%;background:#1a1f41;opacity:.9}',
    '.nj-box .d::after{content:"";position:absolute;left:38px;top:-20px;width:44px;height:22px;border:6px solid #1a1f41;border-bottom:0;border-radius:22px 22px 0 0;opacity:.9}',
    '.nj-box .w{position:absolute;left:calc(50% - 13px);bottom:50px;font-size:26px;opacity:0;filter:drop-shadow(0 4px 6px rgba(0,0,0,.4));animation:njFlug 1.3s cubic-bezier(.2,.9,.3,1) forwards}',
    /* 3D-Schrift */
    '.nj h2{margin:2px 0 0;font-family:"Instrument Serif",Georgia,serif;font-weight:400;font-size:clamp(34px,8vw,54px);line-height:1;color:#fff;text-shadow:0 1px 0 #c9cde6,0 2px 0 #a9aed0,0 3px 0 #8c92b8,0 6px 14px rgba(0,0,0,.5)}',
    '.nj-null{display:block;margin:2px 0 0;text-shadow:none;font-weight:900;font-size:clamp(46px,12vw,84px);line-height:.95;letter-spacing:.02em;text-transform:uppercase;',
    'background:linear-gradient(180deg,#fff6d8 0%,#f3d595 30%,#e9c27a 55%,#b9822c 100%);-webkit-background-clip:text;background-clip:text;color:transparent;',
    'filter:drop-shadow(0 1px 0 #a87521) drop-shadow(0 2px 0 #8f621d) drop-shadow(0 3px 0 #74500f) drop-shadow(0 8px 16px rgba(0,0,0,.55));animation:njPuls 2.6s 1.6s ease-in-out infinite}',
    '.nj-witz{display:inline-block;margin:6px 0 0;padding:3px 10px;border-radius:6px;background:#fff;color:#1a1f41;font-size:12px;font-weight:700;transform:rotate(-2.5deg);box-shadow:0 4px 10px rgba(0,0,0,.3)}',
    '.nj h3{margin:10px 0 4px;font-size:clamp(17px,3.6vw,21px);font-weight:600;color:#f7e7c6}',
    '.nj p{margin:0 auto;max-width:480px;color:#c9cce0;font-size:15px;line-height:1.5}.nj p b{color:#fff}',
    '.nj-tools{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:12px 0 2px;padding:0;list-style:none}',
    '.nj-tools li{display:flex;align-items:center;justify-content:center;gap:6px;padding:7px 6px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(233,194,122,.22);font-size:12.5px;color:#eef0f8;opacity:0;transform:translateY(10px);animation:njRein .5s forwards}',
    '.nj-tools li span{font-size:17px;line-height:1}',
    '.nj-uhr{display:flex;justify-content:center;align-items:center;gap:6px;margin:10px 0 0;font-size:12px;color:#a7abc6}',
    '.nj-uhr div{min-width:48px;padding:4px 4px;border-radius:12px;background:rgba(0,0,0,.28);border:1px solid rgba(233,194,122,.3)}',
    '.nj-uhr b{display:block;font-size:18px;color:#fff;font-variant-numeric:tabular-nums}.nj-uhr small{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:#e9c27a}',
    '.nj-cta{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:12px}',
    '.nj-knopf{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:min(100%,380px);padding:15px 22px;border-radius:999px;background:linear-gradient(180deg,#f0c979,#b9822c);color:#1a1407!important;font-weight:800;font-size:17px;text-decoration:none!important;box-shadow:0 10px 26px rgba(185,130,44,.45),inset 0 1px 0 rgba(255,255,255,.5);transition:transform .15s}',
    '.nj-knopf:hover{transform:translateY(-2px) scale(1.02)}',
    '.nj-alt{color:#e9c27a!important;font-size:14px;text-decoration:underline!important}',
    '.nj-klein{margin-top:12px!important;font-size:11.5px!important;color:#8f93b3!important}',
    '@keyframes njDeckel{0%{transform:none}60%{transform:translate(-14px,-34px) rotate(-28deg)}100%{transform:translate(-10px,-26px) rotate(-22deg)}}',
    '@keyframes njFlug{0%{opacity:0;transform:translate(0,20px) scale(.3)}25%{opacity:1}100%{opacity:1;transform:translate(var(--x),var(--y)) scale(1) rotate(var(--r))}}',
    '@keyframes njPuls{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}',
    '@keyframes njGlanz{0%{background-position:0 0}100%{background-position:200% 0}}',
    '@keyframes njRein{to{opacity:1;transform:none}}',
    '@media (max-width:520px){.nj{padding:18px 12px 0;border-radius:22px}.nj-box{height:112px;transform:scale(.72);transform-origin:50% 100%;margin:4px auto 0}.nj-tools{grid-template-columns:repeat(4,1fr);gap:4px}.nj-tools li{flex-direction:column;gap:2px;border-radius:12px;font-size:10.5px;padding:6px 2px}.nj-tools li span{font-size:18px}.nj-cta{position:sticky;bottom:0;z-index:4;margin:10px -12px 0;padding:12px 12px 14px;background:linear-gradient(180deg,rgba(15,18,48,0),#12153a 30%)}.nj-klein{padding-bottom:14px}.nj-logo{font-size:11px}.nj p{font-size:14px}.nj-uhr div{min-width:42px}.nj-uhr b{font-size:16px}.nj-knopf{font-size:16px;padding:13px 18px}}',
    '@media (max-height:860px) and (min-width:521px){.nj-box{height:120px;transform:scale(.8);transform-origin:50% 100%;margin-top:-16px}}',
    '@media (prefers-reduced-motion:reduce){.nj-hg,.nj,.nj *{animation:none!important;transition:none!important}.nj-tools li,.nj-box .w{opacity:1;transform:none}.nj-box .w{display:none}}'
  ].join('');

  function baue() {
    var drin = angemeldet();
    var st = document.createElement('style'); st.id = 'nj-css'; st.textContent = CSS; document.head.appendChild(st);
    var hg = document.createElement('div'); hg.className = 'nj-hg';
    var flieger = WERKZEUGE.map(function (w, i) {
      var a = (-170 + i * (160 / 7)) * Math.PI / 180, rx = Math.round(Math.cos(a) * 128), ry = Math.round(Math.sin(a) * 78) + 4;
      return '<span class="w" aria-hidden="true" style="--x:' + rx + 'px;--y:' + ry + 'px;--r:' + (i % 2 ? 12 : -12) + 'deg;animation-delay:' + (0.9 + i * 0.09).toFixed(2) + 's">' + w[0] + '</span>';
    }).join('');
    hg.innerHTML =
      '<div class="nj" role="dialog" aria-modal="true" aria-labelledby="nj-titel">' +
      '<canvas aria-hidden="true"></canvas>' +
      '<button class="nj-x" type="button" aria-label="Schließen">×</button>' +
      '<div class="nj-in">' +
      '<div class="nj-logo"><img src="assets/oikania-logo-2026.png" alt="">OIKANIA STUDIO</div>' +
      '<div class="nj-box" aria-hidden="true"><span class="k"></span><span class="d"></span>' + flieger + '</div>' +
      '<span class="nj-bonus">🎁 DEIN NEUJAHRS-BONUS 2027</span><br>' +
      '<h2 id="nj-titel">8 Tools.<span class="nj-null">Null Euro.</span></h2>' +
      '<span class="nj-witz">Kein Haken. Ehrlich. Wir haben nachgeschaut. 🔍</span>' +
      '<h3>Unzählige kreative Möglichkeiten.</h3>' +
      '<p>Entdecke unser OIKANIA Studio und nutze bis einschließlich <b>15. Januar 2027</b> acht digitale Werkzeuge kostenfrei als registriertes OIKANIA-Mitglied.</p>' +
      '<ul class="nj-tools">' + WERKZEUGE.map(function (w, i) { return '<li style="animation-delay:' + (1.3 + i * 0.07).toFixed(2) + 's"><span aria-hidden="true">' + w[0] + '</span>' + w[1] + '</li>'; }).join('') + '</ul>' +
      '<div class="nj-uhr" aria-label="Verbleibende Zeit"><span>Noch</span><div><b data-u="t">–</b><small>Tage</small></div><div><b data-u="h">–</b><small>Std</small></div><div><b data-u="m">–</b><small>Min</small></div><div><b data-u="s">–</b><small>Sek</small></div></div>' +
      '<div class="nj-cta">' +
      (drin
        ? '<a class="nj-knopf" href="' + STUDIO + '" target="_blank" rel="noopener">✦ Jetzt ins Studio →</a>'
        : '<a class="nj-knopf" href="' + REGISTRIEREN + '">Jetzt kostenfrei registrieren →</a><a class="nj-alt" href="' + STUDIO + '" target="_blank" rel="noopener">Bereits registriert? Zum Studio.</a>') +
      '</div>' +
      '<p class="nj-klein">Kleiner Hinweis: Studio befindet sich in der Beta-Phase. Es gelten tägliche und gemeinschaftliche Nutzungslimits.</p>' +
      '</div></div>';
    document.body.appendChild(hg);
    try { sessionStorage.setItem(MERKEN, '1'); } catch (e) {}

    var vorher = document.activeElement, timer = null, konf = null;
    function zu() {
      hg.classList.remove('an'); clearInterval(timer); if (konf) konf.stop();
      document.removeEventListener('keydown', taste);
      setTimeout(function () { hg.remove(); }, 450);
      if (vorher && vorher.focus) try { vorher.focus(); } catch (e) {}
    }
    function taste(e) { if (e.key === 'Escape') zu(); }
    document.addEventListener('keydown', taste);
    hg.addEventListener('click', function (e) { if (e.target === hg) zu(); });
    hg.querySelector('.nj-x').addEventListener('click', zu);
    hg.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setTimeout(zu, 30); }); });

    // Countdown bis Aktionsende
    function uhr() {
      var r = Math.max(0, ENDE.getTime() - Date.now()), s = Math.floor(r / 1000);
      var w = { t: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
      Object.keys(w).forEach(function (k) { var el = hg.querySelector('[data-u="' + k + '"]'); if (el) el.textContent = (k === 't' ? w[k] : String(w[k]).padStart(2, '0')); });
    }
    uhr(); timer = setInterval(uhr, 1000);

    requestAnimationFrame(function () { requestAnimationFrame(function () { hg.classList.add('an'); }); });
    setTimeout(function () { var k = hg.querySelector('.nj-knopf'); if (k) k.focus({ preventScroll: true }); }, 500);
    if (!reduziert) konf = konfetti(hg.querySelector('canvas'));
  }

  // Goldenes Konfetti + Glitzer (läuft ca. 5 s, danach nur noch leises Funkeln)
  function konfetti(cv) {
    var ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = 0, H = 0, teile = [], lauf = true, start = performance.now();
    function groesse() { var r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    groesse();
    var FARBEN = ['#e9c27a', '#f3d595', '#b9822c', '#fff6d8', '#ffffff'];
    function neu(knall) {
      return { x: knall ? W / 2 + (Math.random() - .5) * 60 : Math.random() * W, y: knall ? H * .28 : -10,
        vx: knall ? (Math.random() - .5) * 9 : (Math.random() - .5) * .6, vy: knall ? -Math.random() * 7 - 2 : Math.random() * 1.2 + .6,
        g: .12, r: Math.random() * 4 + 2, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, f: FARBEN[Math.floor(Math.random() * FARBEN.length)],
        form: Math.random() < .35 ? 'stern' : 'blatt', leben: 1 };
    }
    setTimeout(function () { for (var i = 0; i < 70; i++) teile.push(neu(true)); }, 900);
    function stern(x, y, r) { ctx.beginPath(); for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6); } ctx.lineWidth = 1.4; ctx.stroke(); }
    function schritt(t) {
      if (!lauf) return;
      ctx.clearRect(0, 0, W, H);
      var alt = t - start;
      if (alt < 4500 && Math.random() < .28) teile.push(neu(false));
      if (alt >= 5000 && Math.random() < .04) { var p = neu(false); p.y = Math.random() * H; p.vy = 0; p.vx = 0; p.g = 0; p.form = 'stern'; p.leben = .99; teile.push(p); }
      teile = teile.filter(function (p) { return p.y < H + 20 && p.leben > .02; });
      teile.forEach(function (p) {
        p.vy += p.g * (p.vy > 2.4 ? 0 : 1); p.vx *= .99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        if (p.leben < 1) p.leben *= .975;
        ctx.globalAlpha = Math.min(1, p.leben); ctx.fillStyle = ctx.strokeStyle = p.f;
        if (p.form === 'stern') stern(p.x, p.y, p.r * (0.6 + Math.abs(Math.sin(t / 180 + p.x))));
        else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25); ctx.restore(); }
      });
      ctx.globalAlpha = 1;
      requestAnimationFrame(schritt);
    }
    requestAnimationFrame(schritt);
    window.addEventListener('resize', groesse);
    return { stop: function () { lauf = false; window.removeEventListener('resize', groesse); } };
  }

  function los() { setTimeout(baue, vorschau ? 600 : 2000); }
  if (document.readyState === 'complete') los(); else window.addEventListener('load', los);
})();
