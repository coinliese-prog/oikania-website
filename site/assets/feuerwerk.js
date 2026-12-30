/* OIKANIA Feuerwerk für die Countdown-Seite (30.12.2026)
   Feuerwerk.stufe(0) = ruhig im Hintergrund, 1 = letzte 10 Sekunden, 2 = Finale bei 0 */
(function () {
  var c = document.getElementById('feuerwerk'); if (!c) return;
  var x = c.getContext('2d'), w, h, d = Math.min(window.devicePixelRatio || 1, 2);
  var ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raketen = [], funken = [], stufe = 0, naechste = 0;
  var FARBEN = ['#e2b45e', '#f5d48a', '#ffffff', '#7fd3c4', '#9fb4ff', '#f29ac0', '#ffb36b', '#b5e48c'];
  function groesse() { w = c.width = innerWidth * d; h = c.height = innerHeight * d; }
  groesse(); addEventListener('resize', groesse);
  function zufall(a, b) { return a + Math.random() * (b - a); }
  function rakete() {
    var zx = zufall(.12, .88) * w, zy = zufall(.1, stufe ? .45 : .38) * h;
    raketen.push({ x: zx + zufall(-60, 60) * d, y: h, zx: zx, zy: zy, v: zufall(9, 13) * d * (stufe ? 1.15 : 1),
      f: FARBEN[Math.floor(Math.random() * FARBEN.length)] });
  }
  function explosion(r) {
    var n = stufe === 2 ? 110 : stufe ? 90 : 60, art = Math.random(), f2 = FARBEN[Math.floor(Math.random() * FARBEN.length)];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + zufall(-.05, .05), s = (art < .35 ? zufall(2.6, 3.2) : zufall(.6, 3.4)) * d * (stufe ? 1.25 : 1);
      funken.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, ab: zufall(.008, .016),
        f: art > .7 && i % 2 ? f2 : r.f, g: art > .85 });
    }
  }
  function bild(t) {
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    var abstand = stufe === 2 ? 140 : stufe ? 320 : 2600;
    if (t > naechste) { rakete(); if (stufe) rakete(); naechste = t + abstand * zufall(.6, 1.4); }
    for (var i = raketen.length - 1; i >= 0; i--) {
      var r = raketen[i], dx = r.zx - r.x, dy = r.zy - r.y, dist = Math.hypot(dx, dy);
      if (dist < r.v * 1.5) { explosion(r); raketen.splice(i, 1); continue; }
      r.x += dx / dist * r.v; r.y += dy / dist * r.v;
      x.fillStyle = r.f; x.globalAlpha = .9; x.beginPath(); x.arc(r.x, r.y, 1.8 * d, 0, 6.283); x.fill();
    }
    for (var j = funken.length - 1; j >= 0; j--) {
      var p = funken[j];
      p.vx *= .985; p.vy = p.vy * .985 + .035 * d; p.x += p.vx; p.y += p.vy; p.l -= p.ab;
      if (p.l <= 0) { funken.splice(j, 1); continue; }
      x.globalAlpha = p.g ? p.l * (Math.random() > .5 ? 1 : .3) : p.l;
      x.fillStyle = p.f; x.beginPath(); x.arc(p.x, p.y, 1.6 * d, 0, 6.283); x.fill();
    }
    x.globalAlpha = 1;
    requestAnimationFrame(bild);
  }
  if (!ruhig) requestAnimationFrame(bild);
  window.Feuerwerk = { stufe: function (s) { if (s > stufe) naechste = 0; stufe = s; } };
})();
