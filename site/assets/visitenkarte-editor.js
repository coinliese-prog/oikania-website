// Editor für die Partner-Visitenkarte in „Mein Profil“ (Tabelle visitenkarten, Bucket visitenkarten)
(function () {
  var box = document.getElementById('visitenkarte');
  if (!box || !window.OIKANIA_VK) return;
  var $ = function (id) { return document.getElementById(id); };
  var karte = { vorlage: 'foto', farbe: '#b9822c', firma: '', name: '', bietet: '', link: '', logo_url: '', bild_url: '' };
  var dateien = { logo: null, bild: null };
  var vorschauUrls = { logo: '', bild: '' };
  var gespeichert = false;

  function hinweis(text) { if (typeof window.toast === 'function') window.toast(text); else alert(text); }
  function client() { return window.sb || null; }

  function zeichnen() {
    var p = Object.assign({}, karte, {
      logo_url: vorschauUrls.logo || karte.logo_url,
      bild_url: vorschauUrls.bild || karte.bild_url
    });
    var v = $('vkVorschau');
    v.textContent = '';
    v.appendChild(window.OIKANIA_VK.render(p, { tag: 'div' }));
    $('vkZaehler').textContent = (karte.bietet || '').length + '/70';
    Array.prototype.forEach.call(box.querySelectorAll('[data-farbe]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-farbe').toLowerCase() === karte.farbe.toLowerCase()));
    });
  }

  function formularFuellen() {
    $('vkFirma').value = karte.firma || '';
    $('vkName').value = karte.name || '';
    $('vkBietet').value = karte.bietet || '';
    $('vkLink').value = karte.link || '';
    $('vkFarbe').value = karte.farbe || '#b9822c';
    var r = box.querySelector('input[name="vkVorlage"][value="' + karte.vorlage + '"]');
    if (r) r.checked = true;
  }

  function statusZeigen(bezahltBis, kostenlos) {
    var s = $('vkStatus');
    var heute = new Date().toISOString().slice(0, 10);
    var datum = bezahltBis ? bezahltBis.split('-').reverse().join('.') : '';
    var b = $('vkBezahlen');
    // Community-Mitglieder: Karte erscheint nicht auf der Startseite, kein Kauf-Hinweis (Stufen, 28.12.)
    if (window.OIKANIA_STUFE === 'community') {
      if (b) b.hidden = true;
      s.className = 'vk-status';
      s.innerHTML = 'Deine <b>Standard-Visitenkarte</b> ist gespeichert. Du kannst sie über deinen Link teilen. Mit <a href="' + (window.OIKANIA_PREMIUM_LINK || 'premium.html') + '">Premium</a> gestaltest du sie mit Logo, Bild und eigener Vorlage, und sie erscheint auf der Startseite und oben im Mitgliederverzeichnis.';
      return;
    }
    if (b) b.textContent = kostenlos ? 'Schon jetzt für 199 € sichern' : (bezahltBis ? 'Um ein Jahr verlängern (199 €)' : 'Jetzt für 199 € freischalten');
    if (kostenlos && bezahltBis === '2099-12-31') {
      s.className = 'vk-status aktiv';
      s.textContent = 'Kostenlos in der Startphase: Deine Karte ist sichtbar auf der Startseite und im Mitgliederverzeichnis. Danach kostet sie 199 € für 12 Monate, kein Abo. Wir informieren dich rechtzeitig per Mail.';
    } else if (kostenlos && bezahltBis >= heute) {
      s.className = 'vk-status';
      s.textContent = 'Die kostenlose Startphase endet am ' + datum + '. Sichere dir deine Karte bis dahin für 199 € (12 Monate, kein Abo), sonst wird sie deaktiviert.';
    } else if (bezahltBis && bezahltBis >= heute) {
      s.className = 'vk-status aktiv';
      s.textContent = 'Aktiv bis ' + datum + '. Deine Karte erscheint auf der Startseite und im Mitgliederverzeichnis.';
    } else {
      s.className = 'vk-status';
      s.textContent = bezahltBis
        ? 'Abgelaufen am ' + datum + '. Mit einer Verlängerung für 199 € ist deine Karte wieder sichtbar.'
        : 'Noch nicht freigeschaltet. Nach Zahlung der 199 € für 12 Monate ist deine Karte sichtbar.';
    }
  }


  // Eingaben
  ['vkFirma', 'vkName', 'vkBietet', 'vkLink'].forEach(function (id) {
    var feld = { vkFirma: 'firma', vkName: 'name', vkBietet: 'bietet', vkLink: 'link' }[id];
    $(id).addEventListener('input', function () { karte[feld] = this.value.trim() ? this.value : ''; zeichnen(); });
  });
  Array.prototype.forEach.call(box.querySelectorAll('input[name="vkVorlage"]'), function (r) {
    r.addEventListener('change', function () { karte.vorlage = this.value; zeichnen(); });
  });
  $('vkFarbe').addEventListener('input', function () { karte.farbe = this.value; zeichnen(); });
  Array.prototype.forEach.call(box.querySelectorAll('[data-farbe]'), function (b) {
    b.addEventListener('click', function () { karte.farbe = b.getAttribute('data-farbe'); $('vkFarbe').value = karte.farbe; zeichnen(); });
  });
  // Bilder werden direkt nach der Auswahl hochgeladen, damit Fehler sofort sichtbar sind
  function fehlertext(e) {
    var m = String((e && (e.message || e.error)) || e || '');
    if (/bucket not found/i.test(m)) return 'Der Bildspeicher „visitenkarten“ fehlt noch. Bitte die Datei 20261019_visitenkarten.sql in Supabase ausführen.';
    if (/row-level security|policy|unauthorized|403/i.test(m)) return 'Keine Berechtigung zum Hochladen. Bitte neu anmelden oder die SQL-Datei 20261019_visitenkarten.sql erneut ausführen.';
    if (/mime|type/i.test(m)) return 'Dieses Dateiformat geht nicht. Bitte PNG, JPG, WebP oder SVG verwenden.';
    if (/size|large/i.test(m)) return 'Die Datei ist zu groß (max. 5 MB).';
    return 'Hochladen fehlgeschlagen: ' + m;
  }
  // Fotos (auch große Handyfotos) werden im Browser verkleinert und
  // in PNG (Logo, Transparenz bleibt) bzw. JPG (Hintergrundbild) umgewandelt.
  var MAX_SEITE = { logo: 800, bild: 2000 };
  function bildLaden(f) {
    return new Promise(function (ok, fehler) {
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () { ok(img); };
      img.onerror = function () { URL.revokeObjectURL(url); fehler(new Error('unlesbar')); };
      img.src = url;
    });
  }
  async function aufbereiten(f, art) {
    if (f.type === 'image/svg+xml') return f;
    var img = await bildLaden(f);
    var faktor = Math.min(1, MAX_SEITE[art] / Math.max(img.naturalWidth, img.naturalHeight));
    var c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * faktor);
    c.height = Math.round(img.naturalHeight * faktor);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    var typ = art === 'logo' ? 'image/png' : 'image/jpeg';
    var blob = await new Promise(function (ok) { c.toBlob(ok, typ, 0.86); });
    if (!blob) throw new Error('unlesbar');
    blob.endung = art === 'logo' ? 'png' : 'jpg';
    return blob;
  }
  function dateiWahl(art, eingabe) {
    var info = document.createElement('div');
    info.className = 'help vk-upload-info';
    eingabe.insertAdjacentElement('afterend', info);
    return async function () {
      var f = this.files && this.files[0];
      if (!f) return;
      if (f.size > 30 * 1024 * 1024) { info.textContent = 'Die Datei ist größer als 30 MB.'; this.value = ''; return; }
      info.textContent = 'Bild wird vorbereitet …';
      try {
        dateien[art] = await aufbereiten(f, art);
      } catch (e) {
        info.textContent = 'Dieses Bild kann dein Browser nicht lesen. Bitte als JPG oder PNG speichern und erneut wählen (iPhone-Fotos im Format HEIC klappen z. B. nur in Safari).';
        this.value = '';
        return;
      }
      if (vorschauUrls[art]) URL.revokeObjectURL(vorschauUrls[art]);
      vorschauUrls[art] = URL.createObjectURL(dateien[art]);
      zeichnen();
      var sb = client();
      var sitzung = sb && (await sb.auth.getSession()).data.session;
      if (!sitzung) { info.textContent = 'Bitte melde dich an, um Bilder hochzuladen.'; return; }
      info.textContent = 'Wird hochgeladen …';
      try {
        karte[art + '_url'] = await hochladen(sitzung.user.id, art);
        dateien[art] = null;
        info.textContent = '✓ Hochgeladen. Klicke auf „Visitenkarte speichern“, damit es auf der Karte bleibt.';
      } catch (e) {
        console.error(e);
        info.textContent = fehlertext(e);
        hinweis(info.textContent);
      }
    };
  }
  $('vkLogo').addEventListener('change', dateiWahl('logo', $('vkLogo')));
  $('vkBild').addEventListener('change', dateiWahl('bild', $('vkBild')));

  async function hochladen(uid, art) {
    var f = dateien[art];
    var endung = f.endung || 'svg';
    var pfad = uid + '/' + art + '.' + endung;
    var r = await client().storage.from('visitenkarten').upload(pfad, f, { upsert: true, contentType: f.type || 'image/svg+xml' });
    if (r.error) throw r.error;
    // Zeitstempel verhindert, dass Browser ein altes Bild aus dem Cache zeigen
    return client().storage.from('visitenkarten').getPublicUrl(pfad).data.publicUrl + '?v=' + Date.now();
  }

  $('vkSpeichern').addEventListener('click', async function () {
    var sb = client();
    if (!sb) { hinweis('Supabase ist noch nicht eingerichtet.'); return; }
    if (!karte.firma || !karte.name) { hinweis('Bitte Firmenbezeichnung und Namen eintragen.'); return; }
    if (karte.link && !/^https?:\/\//i.test(karte.link)) { hinweis('Der Link muss mit https:// beginnen.'); return; }
    var knopf = this;
    knopf.disabled = true;
    try {
      var sitzung = (await sb.auth.getSession()).data.session;
      if (!sitzung) { location.href = 'login.html'; return; }
      var uid = sitzung.user.id;
      if (dateien.logo) { karte.logo_url = await hochladen(uid, 'logo'); dateien.logo = null; }
      if (dateien.bild) { karte.bild_url = await hochladen(uid, 'bild'); dateien.bild = null; }
      var r = await sb.from('visitenkarten').upsert({
        id: uid, firma: karte.firma, name: karte.name, bietet: karte.bietet || null,
        vorlage: karte.vorlage, farbe: karte.farbe, link: karte.link || null,
        logo_url: karte.logo_url || null, bild_url: karte.bild_url || null
      }).select('bezahlt_bis, kostenlos').single();
      if (r.error) throw r.error;
      gespeichert = true;
      statusZeigen(r.data && r.data.bezahlt_bis, r.data && r.data.kostenlos);
      hinweis('Visitenkarte gespeichert.');
    } catch (e) {
      console.error(e);
      hinweis(/relation .*visitenkarten|does not exist|schema cache/i.test(String(e.message || e)) ? 'Die Tabelle „visitenkarten“ fehlt noch. Bitte die Datei 20261019_visitenkarten.sql in Supabase ausführen.' : (/bucket|upload/i.test(String(e.message || e)) ? fehlertext(e) : 'Speichern fehlgeschlagen: ' + (e.message || e)));
    } finally {
      knopf.disabled = false;
    }
  });

  // Bezahlen über einen Stripe-Zahlungslink. Die Nutzer-ID wird mitgegeben,
  // damit die Funktion stripe-zahlung nach der Zahlung die richtige Karte freischaltet.
  var bezahlen = $('vkBezahlen');
  if (bezahlen) bezahlen.addEventListener('click', async function (e) {
    var link = bezahlen.getAttribute('data-stripe-link') || '';
    if (!/^https:\/\/buy\.stripe\.com\/(?!DEIN-LINK)/.test(link)) return; // noch kein Link: Mail an info@oikania.com
    e.preventDefault();
    var sb = client();
    var sitzung = sb && (await sb.auth.getSession()).data.session;
    if (!sitzung) { location.href = 'login.html'; return; }
    if (!gespeichert) { hinweis('Bitte speichere deine Visitenkarte zuerst.'); return; }
    location.href = link + '?client_reference_id=' + encodeURIComponent(sitzung.user.id) +
      '&prefilled_email=' + encodeURIComponent(sitzung.user.email || '');
  });

  async function laden() {
    var sb = client();
    if (!sb) return;
    var sitzung = (await sb.auth.getSession()).data.session;
    if (!sitzung) return;
    var r = await sb.from('visitenkarten').select('*').eq('id', sitzung.user.id).maybeSingle();
    if (r.data) {
      gespeichert = true;
      ['vorlage', 'farbe', 'firma', 'name', 'bietet', 'link', 'logo_url', 'bild_url'].forEach(function (k) { if (r.data[k]) karte[k] = r.data[k]; });
      statusZeigen(r.data.bezahlt_bis, r.data.kostenlos);
    } else {
      // Erste Karte: Werte aus dem Profil vorschlagen
      var pr = await sb.from('profiles').select('full_name,company,offering').eq('id', sitzung.user.id).maybeSingle();
      if (pr.data) {
        karte.name = pr.data.full_name || '';
        karte.firma = pr.data.company || '';
        karte.bietet = (pr.data.offering || '').slice(0, 70);
      }
    }
    formularFuellen();
    zeichnen();
  }

  zeichnen();
  if (/[?&]bezahlt=1/.test(location.search)) hinweis('Danke für deine Zahlung! Deine Visitenkarte wird in wenigen Sekunden freigeschaltet.');
  laden().catch(function (e) { console.error(e); });
})();
