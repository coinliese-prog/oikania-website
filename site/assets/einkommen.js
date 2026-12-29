// OIKANIA „Meine Einkommensströme“ (28.12.2026)
// Programme: assets/programme.js. Reflinks: Tabelle partner_reflinks, Landingpages: partner_landingpages,
// Werber: RPC mein_werber (alles in SQL 20261228_mitgliedsstufen.sql).
// Ablauf je Einkommensstrom (Generator, für alle Programme gleich):
//   1. Beim Partner anmelden (über den Reflink des Werbers, sonst OIKANIA-Standardlink, sonst Partner-Adresse)
//      und den eigenen Reflink vom Partner eintragen. Die Provision rechnet der Partner direkt ab.
//   2. Angaben für die persönliche Landingpage.
//   3. Fertig: persönlicher Empfehlungslink empfehlung.html?p=<programm>&m=<adresse>.
(function () {
  'use strict';

  var PROGRAMME = window.OIKANIA_PROGRAMME || [];
  // Weitere Kontaktwege: [Schlüssel in partner_landingpages.weitere, Spalte in profiles]
  var WEITERE = [['termin', 'termin_url'], ['website', 'website'], ['social', 'social_url'], ['instagram', 'instagram'], ['facebook', 'facebook'], ['tiktok', 'tiktok']];
  var client = window.sb, uid = null, profil = {}, meine = {}, seiten = {}, werber = {}, werberName = '', sqlFehlt = false, aktuell = null;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return window.escapeHtml ? window.escapeHtml(s) : String(s == null ? '' : s); }
  function sicherUrl(u) { return /^https?:\/\//i.test(u || '') || /^[a-z0-9-]+\.html/i.test(u || '') ? u : ''; }
  function slugAus(t) {
    return String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  }
  function basis() { return location.origin + location.pathname.replace(/[^/]*$/, ''); }
  // OIKANIA (id 'struktura'): die komplette Startseite als persönliche Kopie, sonst die Landingpage des Partners
  function lpLink(p, slug) {
    if (p === 'struktura') return basis() + '?m=' + encodeURIComponent(slug);
    return basis() + 'empfehlung.html?p=' + encodeURIComponent(p) + '&m=' + encodeURIComponent(slug);
  }
  function registrierZiel(p) { return sicherUrl(werber[p.id] || p.url); }

  function karte(p) {
    var mein = meine[p.id], seite = seiten[p.id];
    var status = seite ? '✓ Landingpage aktiv' : mein ? '✓ Verbunden' : 'Noch nicht verbunden';
    return '<article class="ek-karte' + (mein ? ' verbunden' : '') + (p.id === 'struktura' ? ' ek-gross' : '') + '" data-id="' + p.id + '">' +
      '<div class="ek-top"><span class="ek-logo" style="background:' + p.farbe + '">' + esc(p.name.slice(0, 2).toUpperCase()) + '</span><div><h3>' + esc(p.name) + '</h3><span class="ek-tag">' + esc(p.bereich) + '</span></div></div>' +
      '<span class="ek-status">' + status + '</span>' +
      '<p>' + esc(p.text) + '</p>' +
      (seite ? '<code class="ek-lplink">' + esc(lpLink(p.id, seite.slug)) + '</code>' : '') +
      '<div class="ek-aktionen"><button class="btn primary" type="button" data-gen="' + p.id + '">' + (p.id === 'struktura' ? (seite ? 'Persönliche Startseite bearbeiten' : 'Persönliche Startseite erstellen') : (seite ? 'Landingpage bearbeiten' : 'Landingpage erstellen')) + '</button>' +
      (seite ? '<button class="btn" type="button" data-kopie="' + p.id + '">Link kopieren</button>' : '') + '</div>' +
      '</article>';
  }

  function zeichnen() {
    // OIKANIA (id 'struktura') steht als breite Karte zuerst über allen anderen (Heiko, 28.12.)
    var reihe = PROGRAMME.filter(function (p) { return p.id === 'struktura'; }).concat(PROGRAMME.filter(function (p) { return p.id !== 'struktura'; }));
    $('ekGrid').innerHTML = reihe.map(karte).join('');
    var n = PROGRAMME.filter(function (p) { return seiten[p.id]; }).length;
    $('ekStandText').textContent = n + ' von ' + PROGRAMME.length + ' Einkommensströmen mit Landingpage';
    $('ekBalken').style.width = Math.round(n / PROGRAMME.length * 100) + '%';
    $('ekFehlt').hidden = !sqlFehlt;
  }

  function kopieren(text) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast('Link kopiert.'); }, function () { toast('Bitte den Link markieren und kopieren.'); });
  }

  // ---------- Generator ----------
  // Partner ohne Affiliate-Programm (reflinkVorlage): Link = Vorlage mit der Adresse der Landingpage
  function vorlageLink() {
    var v = aktuell && aktuell.reflinkVorlage; if (!v) return '';
    return v.replace('{adresse}', slugAus($('genSlug').value) || slugAus(profil.full_name || '') || 'mitglied');
  }
  function schritt1Ok() { return /^https?:\/\/\S+$/i.test($('genRef').value.trim()); }
  function sperren() {
    if (aktuell && aktuell.reflinkVorlage) $('genRef').value = vorlageLink();
    var ok = schritt1Ok();
    $('genSchritt2').classList.toggle('gesperrt', !ok);
    $('genSchritt2').querySelectorAll('input,textarea,button').forEach(function (el) { el.disabled = !ok; });
    $('genAdresseVoll').textContent = lpLink(aktuell.id, slugAus($('genSlug').value) || '…');
  }

  function letzteSeite() {
    var alle = Object.keys(seiten).map(function (k) { return seiten[k]; });
    alle.sort(function (a, b) { return String(b.geaendert_am || '').localeCompare(String(a.geaendert_am || '')); });
    return alle[0] || null;
  }

  function oeffnen(id) {
    var p = window.OIKANIA_PROGRAMM(id); if (!p) return;
    aktuell = p;
    var seite = seiten[id] || {}, ziel = registrierZiel(p);
    $('genLogo').style.background = p.farbe;
    $('genLogo').textContent = p.name.slice(0, 2).toUpperCase();
    $('genTitel').textContent = p.id === 'struktura' ? 'Deine persönliche OIKANIA-Startseite' : 'Landingpage für ' + p.name;
    $('genPartner').textContent = p.name;
    $('genPartner2').textContent = p.name;
    var st1 = $('genSchritt1Text');
    if (st1) { if (!st1.dataset.std) st1.dataset.std = st1.textContent; st1.textContent = p.schritt1 || st1.dataset.std; }
    var reg = $('genRegistrieren');
    if (ziel) { reg.href = ziel; reg.target = '_blank'; reg.rel = 'noopener'; }
    else { reg.href = 'mailto:info@oikania.com?subject=' + encodeURIComponent('Partner werden: ' + p.name); reg.removeAttribute('target'); }
    reg.textContent = p.bewerbung ? 'Als Förderpartner bewerben ↗' : 'Jetzt bei ' + p.name + ' registrieren ↗';
    $('genWerberHinweis').textContent = werber[p.id]
      ? (werberName ? 'Du wirst dabei ' + werberName + ' zugeordnet, der dich zu OIKANIA gebracht hat.' : 'Du wirst dabei OIKANIA zugeordnet.')
      : (p.oikaniaRef ? 'Du wirst dabei OIKANIA zugeordnet.' : '');
    $('genRef').value = meine[id] || '';
    $('genRef').readOnly = !!p.reflinkVorlage;
    $('genRef').title = p.reflinkVorlage ? 'Wird automatisch aus der Adresse deiner Seite gebaut.' : '';
    if (p.reflinkVorlage) $('genWerberHinweis').textContent = p.name + ' hat kein eigenes Partnerprogramm. Dein Link wird automatisch aus der Adresse deiner Seite gebaut, so sieht ' + p.name + ', dass der Besuch von dir kommt.';
    // Neue Seite: Kontaktwege aus der zuletzt bearbeiteten Landingpage, sonst aus den Kontaktdaten im Profil
    var neu = !seite.slug, letzte = neu ? letzteSeite() : null, v = neu ? (letzte || {}) : seite;
    function wert(feld, ausProfil) { return neu ? (ausProfil || v[feld] || '') : (seite[feld] || ''); }
    $('genName').value = neu ? ((letzte && letzte.anzeigename) || profil.full_name || '') : (seite.anzeigename || '');
    $('genSlug').value = seite.slug || (letzte && letzte.slug) || slugAus(profil.full_name || '');
    $('genBotschaft').value = neu ? p.lp.botschaft : (seite.botschaft || '');
    $('genTelefon').value = wert('telefon', profil.phone);
    $('genEmail').value = wert('email', profil.email);
    $('genWhatsappNr').value = wert('whatsapp', profil.whatsapp);
    $('genTelegram').value = wert('telegram', profil.telegram);
    var vw = v.weitere || {}, sw = seite.weitere || {};
    WEITERE.forEach(function (f) { $('genW_' + f[0]).value = neu ? (profil[f[1]] || vw[f[0]] || '') : (sw[f[0]] || ''); });
    $('genFoto').checked = neu ? (letzte ? !!letzte.mit_foto : true) : !!seite.mit_foto;
    var sicht = v.sichtbar || {};
    document.querySelectorAll('[data-zeigen]').forEach(function (c) { c.checked = sicht[c.getAttribute('data-zeigen')] !== false; });
    $('genFertig').hidden = true;
    $('genForm').hidden = false;
    $('genSchritt1').classList.toggle('erledigt', !!meine[id]);
    $('genLoeschen').hidden = !seite.slug;
    sperren();
    $('genDialog').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { (meine[id] ? $('genName') : $('genRef')).focus(); }, 30);
  }
  function schliessen() { $('genDialog').hidden = true; document.body.style.overflow = ''; aktuell = null; }

  function fertigZeigen(link) {
    $('genForm').hidden = true;
    $('genFertig').hidden = false;
    $('genLink').textContent = link;
    $('genOeffnen').href = link;
    $('genWhatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(aktuell.lp.titel + ': ' + link);
  }

  function weitereWerte() {
    var o = {};
    WEITERE.forEach(function (f) { var x = $('genW_' + f[0]).value.trim().slice(0, 300); if (x) o[f[0]] = x; });
    return o;
  }

  function sichtbarkeit() {
    var o = {};
    document.querySelectorAll('[data-zeigen]').forEach(function (c) { o[c.getAttribute('data-zeigen')] = c.checked; });
    return o;
  }

  async function erzeugen(e) {
    e.preventDefault();
    if (!aktuell) return;
    if (sqlFehlt) { toast('Der Generator wird gerade eingerichtet und ist in Kürze nutzbar.'); return; }
    var id = aktuell.id, ref = $('genRef').value.trim(), name = $('genName').value.trim(), slug = slugAus($('genSlug').value);
    if (!schritt1Ok()) { toast('Bitte zuerst deinen Reflink von ' + aktuell.name + ' mit https:// eintragen.'); $('genRef').focus(); return; }
    if (name.length < 2) { toast('Bitte deinen Namen eintragen.'); $('genName').focus(); return; }
    if (slug.length < 3) { toast('Die Adresse braucht mindestens 3 Zeichen.'); $('genSlug').focus(); return; }
    var knopf = $('genErzeugen'); knopf.disabled = true; knopf.textContent = 'Wird erstellt …';
    try {
      var r = await client.from('partner_reflinks').upsert({ user_id: uid, programm: id, reflink: ref, geaendert_am: new Date().toISOString() });
      if (r.error) throw r.error;
      meine[id] = ref;
      var daten = { user_id: uid, programm: id, slug: slug, anzeigename: name.slice(0, 80),
        botschaft: $('genBotschaft').value.trim().slice(0, 600), telefon: $('genTelefon').value.trim().slice(0, 40),
        email: $('genEmail').value.trim().slice(0, 120),
        whatsapp: $('genWhatsappNr').value.trim().slice(0, 40), telegram: $('genTelegram').value.trim().slice(0, 80), mit_foto: $('genFoto').checked, sichtbar: sichtbarkeit(), weitere: weitereWerte(), aktiv: true, geaendert_am: new Date().toISOString() };
      var l = await client.from('partner_landingpages').upsert(daten);
      if (l.error && /weitere/.test(l.error.message || '')) { // SQL-Abschnitt mit „weitere“ noch nicht ausgeführt
        var ohne = Object.assign({}, daten); delete ohne.weitere;
        l = await client.from('partner_landingpages').upsert(ohne);
      }
      if (l.error) {
        if (l.error.code === '23505') { toast('Diese Adresse ist bei ' + aktuell.name + ' schon vergeben. Bitte eine andere wählen.'); $('genSlug').focus(); return; }
        throw l.error;
      }
      seiten[id] = daten;
      zeichnen();
      fertigZeigen(lpLink(id, slug));
    } catch (err) {
      toast('Das hat nicht geklappt. Bitte prüfe deine Angaben und versuche es noch einmal.');
    } finally { knopf.disabled = false; knopf.textContent = 'Landingpage erzeugen'; }
  }

  async function loeschen() {
    if (!aktuell || !seiten[aktuell.id]) return;
    if (!confirm('Landingpage für ' + aktuell.name + ' wirklich entfernen? Der Link funktioniert danach nicht mehr.')) return;
    var r = await client.from('partner_landingpages').delete().eq('user_id', uid).eq('programm', aktuell.id);
    if (r.error) { toast('Entfernen hat nicht geklappt.'); return; }
    delete seiten[aktuell.id];
    toast('Landingpage entfernt.');
    zeichnen(); schliessen();
  }

  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-gen]'), k = e.target.closest('[data-kopie]');
    if (g) oeffnen(g.getAttribute('data-gen'));
    if (k) kopieren(lpLink(k.getAttribute('data-kopie'), seiten[k.getAttribute('data-kopie')].slug));
    if (e.target.closest('[data-zu]') || e.target.id === 'genDialog') schliessen();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('genDialog').hidden) schliessen(); });

  async function start() {
    $('genForm').addEventListener('submit', erzeugen);
    $('genRef').addEventListener('input', sperren);
    $('genSlug').addEventListener('input', sperren);
    $('genSlug').addEventListener('blur', function () { this.value = slugAus(this.value); sperren(); });
    $('genKopieren').onclick = function () { kopieren($('genLink').textContent); };
    $('genLoeschen').onclick = loeschen;
    var s = await window.requireSession();
    if (!s) return;
    uid = s.user.id;
    $('accountEmail').textContent = s.user.email || '';
    var p = await client.from('profiles').select('full_name,avatar_url,role,phone,email,website,social_url,telegram,instagram,facebook,tiktok,termin_url').eq('id', uid).maybeSingle();
    if (p.error) p = await client.from('profiles').select('full_name,avatar_url,role,phone,email,telegram').eq('id', uid).maybeSingle();
    if (p.error) p = await client.from('profiles').select('full_name,avatar_url,role,phone,email').eq('id', uid).maybeSingle();
    if (p.error) p = await client.from('profiles').select('full_name,avatar_url,role').eq('id', uid).maybeSingle();
    profil = p.data || {};
    if (!profil.email) profil.email = s.user.email || '';
    $('sideName').textContent = profil.full_name || 'OIKANIA Mitglied';
    $('sideRole').textContent = profil.role || '';
    var av = $('sideAvatar');
    if (profil.avatar_url) { av.textContent = ''; av.style.background = 'center/cover no-repeat url("' + String(profil.avatar_url).replace(/"/g, '%22') + '")'; }
    else av.textContent = window.initials ? initials(profil.full_name || '') : 'OI';
    var r = await client.from('partner_reflinks').select('programm,reflink').eq('user_id', uid);
    if (r.error) sqlFehlt = true; else r.data.forEach(function (x) { meine[x.programm] = x.reflink; });
    var l = await client.from('partner_landingpages').select('*').eq('user_id', uid);
    if (l.error) sqlFehlt = true; else l.data.forEach(function (x) { seiten[x.programm] = x; });
    var w = await client.rpc('mein_werber');
    if (!w.error && Array.isArray(w.data)) w.data.forEach(function (x) {
      if (x.werber_name) werberName = x.werber_name;
      if (x.programm && x.reflink && x.quelle === 'werber') werber[x.programm] = x.reflink; // sonst gilt der OIKANIA-Link aus programme.js
    });
    zeichnen();
  }

  zeichnen();
  start();
})();
