// Eigenes Titelbild für die Karte im Mitgliederverzeichnis (Spalte profiles.cover_url).
(function () {
  var eingabe = document.getElementById('coverFile');
  if (!eingabe) return;
  var vorschau = document.getElementById('coverVorschau');
  var info = document.getElementById('coverInfo');
  var entfernen = document.getElementById('coverEntfernen');
  var STANDARD = 'assets/oikania-standard-hintergrund.jpg';

  function zeigen(url) {
    vorschau.style.backgroundImage = 'url("' + String(url || STANDARD).replace(/"/g, '%22') + '")';
    vorschau.style.backgroundPosition = url ? 'center' : 'center top';
    entfernen.hidden = !url;
  }
  function fehlertext(e) {
    var m = String((e && e.message) || e || '');
    if (/cover_url/.test(m)) return 'Das Feld für Titelbilder fehlt noch. Bitte die Datei 20261019_titelbild.sql in Supabase ausführen.';
    if (/bucket not found/i.test(m)) return 'Der Bildspeicher fehlt noch. Bitte die Datei 20261019_visitenkarten.sql in Supabase ausführen.';
    return 'Hochladen fehlgeschlagen: ' + m;
  }
  // Verkleinert Fotos auf max. 1600 px Breite und speichert sie als JPG
  function verkleinern(f) {
    return new Promise(function (ok, fehler) {
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () {
        var faktor = Math.min(1, 1600 / img.naturalWidth);
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * faktor);
        c.height = Math.round(img.naturalHeight * faktor);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : fehler(new Error('unlesbar')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); fehler(new Error('unlesbar')); };
      img.src = url;
    });
  }
  async function sitzung() {
    var sb = window.sb;
    return sb ? (await sb.auth.getSession()).data.session : null;
  }

  eingabe.addEventListener('change', async function () {
    var f = this.files && this.files[0];
    if (!f) return;
    var s = await sitzung();
    if (!s) { info.textContent = 'Bitte melde dich an.'; return; }
    info.textContent = 'Wird hochgeladen …';
    try {
      var blob = await verkleinern(f);
      var pfad = s.user.id + '/titel.jpg';
      var r = await window.sb.storage.from('visitenkarten').upload(pfad, blob, { upsert: true, contentType: 'image/jpeg' });
      if (r.error) throw r.error;
      var url = window.sb.storage.from('visitenkarten').getPublicUrl(pfad).data.publicUrl + '?v=' + Date.now();
      var u = await window.sb.from('profiles').update({ cover_url: url }).eq('id', s.user.id);
      if (u.error) throw u.error;
      zeigen(url);
      info.textContent = '✓ Gespeichert. So erscheint deine Karte jetzt im Mitgliederverzeichnis.';
    } catch (e) {
      console.error(e);
      info.textContent = /unlesbar/.test(e.message) ? 'Dieses Bild kann dein Browser nicht lesen. Bitte als JPG oder PNG speichern.' : fehlertext(e);
    }
    this.value = '';
  });

  entfernen.addEventListener('click', async function () {
    var s = await sitzung();
    if (!s) return;
    var u = await window.sb.from('profiles').update({ cover_url: null }).eq('id', s.user.id);
    if (u.error) { info.textContent = fehlertext(u.error); return; }
    zeigen(null);
    info.textContent = 'Titelbild entfernt. Es wird wieder das OIKANIA-Standardbild gezeigt.';
  });

  (async function laden() {
    zeigen(null);
    var s = await sitzung();
    if (!s) return;
    var r = await window.sb.from('profiles').select('cover_url').eq('id', s.user.id).maybeSingle();
    if (r.data && r.data.cover_url) zeigen(r.data.cover_url);
  })().catch(function (e) { console.error(e); });
})();
