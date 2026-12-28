// „Profilbild löschen“ in Mein Profil: setzt profiles.avatar_url zurück, danach erscheinen wieder die Initialen.
// Das Hochladen selbst bleibt in profile.js (Server-Datei). Damit „Profil speichern“ ein gelöschtes Bild
// nicht wieder einträgt, wird avatar_url beim Speichern des eigenen Profils dann auf leer gesetzt.
(function () {
  var knopf = document.getElementById('avatarEntfernen');
  var sb = window.sb;
  if (!knopf || !sb) return;
  var geloescht = false, uid = null;

  var vorher = sb.from.bind(sb);
  sb.from = function (t) {
    var q = vorher(t);
    if (t !== 'profiles') return q;
    return new Proxy(q, { get: function (ziel, k) {
      var v = ziel[k];
      if ((k === 'update' || k === 'upsert') && typeof v === 'function') return function (daten) {
        var args = Array.prototype.slice.call(arguments);
        if (geloescht && daten && typeof daten === 'object' && !Array.isArray(daten) && 'avatar_url' in daten && daten.avatar_url) {
          args[0] = Object.assign({}, daten, { avatar_url: null });
        }
        return v.apply(ziel, args);
      };
      return typeof v === 'function' ? v.bind(ziel) : v;
    } });
  };

  function initialen() {
    var n = (document.getElementById('fullName') || {}).value || '';
    return n.split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase() || 'OI';
  }
  function hatBild() {
    return ['avatarBox', 'sideAvatar'].some(function (id) { var e = document.getElementById(id); return e && e.querySelector('img'); });
  }
  // profile.js zeichnet das Profilbild selbst; den Knopf nur zeigen, wenn eins da ist
  ['avatarBox', 'sideAvatar'].forEach(function (id) {
    var e = document.getElementById(id);
    if (e) new MutationObserver(function () { knopf.hidden = !hatBild(); if (hatBild()) geloescht = false; }).observe(e, { childList: true, subtree: true });
  });
  knopf.hidden = !hatBild();

  knopf.addEventListener('click', async function () {
    if (knopf.dataset.sicher !== '1') { knopf.dataset.sicher = '1'; knopf.textContent = 'Wirklich löschen?'; return; }
    knopf.dataset.sicher = ''; knopf.textContent = 'Profilbild löschen';
    var s = (await sb.auth.getSession()).data.session;
    if (!s) return;
    uid = s.user.id;
    var r = await vorher('profiles').update({ avatar_url: null }).eq('id', uid);
    if (r.error) { if (typeof window.toast === 'function') window.toast('Löschen fehlgeschlagen: ' + r.error.message); return; }
    geloescht = true;
    ['avatarBox', 'sideAvatar'].forEach(function (id) { var e = document.getElementById(id); if (e) e.textContent = initialen(); });
    var f = document.getElementById('avatarFile'); if (f) f.value = '';
    knopf.hidden = true;
    if (typeof window.toast === 'function') window.toast('Profilbild gelöscht. Es werden wieder deine Initialen gezeigt.');
  });
})();
