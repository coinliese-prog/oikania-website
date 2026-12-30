// Ein Menüpunkt statt zwei: abgemeldet „Member-Bereich“, angemeldet „Mein Profil“.
// Supabase speichert die Anmeldung im Browser unter sb-<projekt>-auth-token.
(function () {
  var angemeldet = false;
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (/^sb-.+-auth-token$/.test(k)) {
        var t = JSON.parse(localStorage.getItem(k) || 'null');
        var s = t && (t.currentSession || t);
        if (s && s.access_token && (!s.expires_at || s.refresh_token || s.expires_at * 1000 > Date.now())) angemeldet = true;
      }
    }
  } catch (e) {}
  Array.prototype.forEach.call(document.querySelectorAll('[data-konto]'), function (a) {
    a.textContent = angemeldet ? 'Mein Profil' : 'Member-Bereich';
    a.href = angemeldet ? 'mein-profil.html' : 'login.html';
  });

  // Admins sehen in „Mein Profil“ einen Knopf zur Verwaltung (die Rechte prüft Supabase selbst).
  var seitenMenue = document.querySelector('.side-menu');
  if (!angemeldet || !seitenMenue || typeof sb === 'undefined' || !sb || !sb.rpc) return;
  sb.rpc('admin_meine_rolle').then(function (r) {
    var rolle = r && r.data;
    if (!rolle || document.querySelector('[data-verwaltung]')) return;
    // Direkt nach dem Login landen Admins auf der Partner-Verwaltung
    if (/\/login\.html/.test(document.referrer || '')) { location.replace('verwaltung-k7m2q9.html'); return; }
    var titel = rolle === 'superadmin' ? 'Super-Admin' : 'Admin';
    var eintrag = document.createElement('a');
    eintrag.href = 'verwaltung-k7m2q9.html';
    eintrag.setAttribute('data-verwaltung', '');
    eintrag.title = 'Partner-Verwaltung (' + titel + ')';
    eintrag.textContent = '\u2699 Verwaltung';
    eintrag.style.cssText = 'color:#b9822c;font-weight:700';
    var buch = document.createElement('a');
    buch.href = rolle === 'superadmin' ? 'handbuch-superadmin-r9t3.html' : 'handbuch-admin-p4w8.html';
    buch.textContent = '\ud83d\udcd6 Handbuch';
    buch.style.cssText = 'color:#b9822c;font-weight:700';
    // Ganz oben im Seitenmenü (Heiko, 30.12.2026)
    seitenMenue.insertBefore(buch, seitenMenue.firstChild);
    seitenMenue.insertBefore(eintrag, buch);
  }).catch(function () {});
})();
