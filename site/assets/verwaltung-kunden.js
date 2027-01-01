// Verwaltung: alle Kunden exportieren (Excel/CSV) und Kundenlisten importieren (Excel/CSV)
// Export = alle Mitgliederkonten (admin_partner_liste, admin_stufen_liste, admin_partner_kontakte) + importierte Kontakte (kunden_kontakte).
// Import = Tabelle kunden_kontakte über RPC admin_kunden_import (SQL 20261230_kunden-export-import.sql). Es entstehen keine Konten, keine Mails.
// Vorschau: jede Zeile anwählbar. Neue Kunden vorausgewählt; Dubletten (gleicher Name und/oder gleiche E-Mail gegen Mitglieder,
// Kontakte, weiter oben in der Datei) markiert, nicht vorausgewählt, aber anwählbar (Zeile mit erzwingen:true).
// Beim Import wählbar: alle sofort freischalten oder von Hand freischalten (admin_kunde_freischalten).
(function () {
  'use strict';
  var kontakte = null, vorschau = null, offen = false, nurOffene = false, letzteDubletten = [];
  // Seitenweise Kontaktliste (Heiko 31.12.2026): 10 je Seite, wählbar 20/50/100 (gleiche Einstellung wie die Kontenliste)
  var kuSeite = 0;
  function kuProSeite() { var n = parseInt(localStorage.getItem('oik_verw_anzahl') || '10', 10); return [10, 20, 50, 100].indexOf(n) >= 0 ? n : 10; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (z) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]; }); }
  function box() { return document.getElementById('admKunden'); }
  function heute() { return new Date().toISOString().slice(0, 10); }
  function datum(d) { return d ? new Date(d).toLocaleDateString('de-DE') : ''; }
  function fehltTabelle(e) { return e && /kunden_kontakte|admin_kunden_import|PGRST20[25]|42P01|42883/i.test((e.code || '') + ' ' + (e.message || '')); }

  // ---------- Daten für den Export ----------
  var SPALTEN = ['Art', 'Name', 'Vorname', 'Nachname', 'Firma', 'E-Mail', 'Telefon', 'Straße', 'PLZ', 'Ort', 'Land',
    'Mitgliedschaft', 'Premium bis', 'Rolle', 'Profil öffentlich', 'Ausgeblendet', 'Visitenkarte', 'Angebote', 'Veranstaltungen',
    'Sucht', 'Bietet', 'Website', 'Telegram', 'Instagram', 'Facebook', 'TikTok', 'Termin-Link', 'Notiz', 'Registriert', 'Zuletzt eingeloggt', 'Quelle', 'Freigeschaltet'];

  function teilen(name) {
    var t = String(name || '').trim().split(/\s+/);
    if (t.length < 2) return [t[0] || '', ''];
    return [t.slice(0, -1).join(' '), t[t.length - 1]];
  }

  async function exportZeilen() {
    var r = await sb.rpc('admin_partner_liste');
    if (r.error) throw new Error('Mitglieder konnten nicht geladen werden: ' + r.error.message);
    var st = await sb.rpc('admin_stufen_liste'), stufen = {};
    if (!st.error && Array.isArray(st.data)) st.data.forEach(function (x) { stufen[x.user_id] = x; });
    var kt = await sb.rpc('admin_partner_kontakte'), kont = {}, mitTelefon = !kt.error;
    if (!kt.error && Array.isArray(kt.data)) kt.data.forEach(function (x) { kont[x.id] = x; });
    var zeilen = (r.data || []).map(function (p) {
      var s = stufen[p.id] || {}, k = kont[p.id] || {}, n = teilen(p.full_name);
      return ['Mitglied', p.full_name || '', n[0], n[1], p.company || '', p.email || '', k.phone || '', '', '', p.location || '', '',
        st.error ? '' : (s.aktiv || p.rolle ? 'Premium' : 'Community') + (s.wunsch === 'premium' && !s.aktiv ? ' (wünscht Premium)' : ''),
        s.premium_bis ? datum(s.premium_bis) : '', p.rolle === 'superadmin' ? 'Super-Admin' : p.rolle === 'admin' ? 'Admin' : '',
        p.is_public ? 'ja' : 'nein', p.admin_gesperrt ? 'ja' : 'nein', p.hat_visitenkarte ? 'ja' : 'nein', p.angebote || 0, p.veranstaltungen || 0,
        p.looking_for || '', p.offering || '', k.website || '', k.telegram || '', k.instagram || '', k.facebook || '', k.tiktok || '', k.termin_url || '',
        '', datum(p.registriert), datum(p.zuletzt_eingeloggt), 'Konto', ''];
    });
    var kk = await kontakteLaden();
    (kk || []).filter(function (c) { return !c.konto_id; }).forEach(function (c) {
      var name = [c.vorname, c.nachname].filter(Boolean).join(' ');
      zeilen.push(['Kontakt', name, c.vorname || '', c.nachname || '', c.firma || '', c.email || '', c.telefon || '', c.strasse || '', c.plz || '', c.ort || '', c.land || '',
        '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', c.notiz || '', datum(c.erstellt_am), '', c.quelle || 'Import', c.freigeschaltet ? 'ja' : 'nein (wartet)']);
    });
    return { zeilen: zeilen, mitTelefon: mitTelefon };
  }

  function laden(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  function csvText(kopf, zeilen) {
    return '\ufeff' + [kopf].concat(zeilen).map(function (z) {
      return z.map(function (v) { v = String(v == null ? '' : v); return /[";\r\n]/.test(v) || /^[=+\-@]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';');
    }).join('\r\n');
  }

  // ---------- Kleine ZIP-Hilfen für .xlsx ----------
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(dateien) { // [{name, text}] → Blob (ohne Kompression)
    var enc = new TextEncoder(), teile = [], zentral = [], pos = 0;
    dateien.forEach(function (d) {
      var name = enc.encode(d.name), daten = enc.encode(d.text), crc = crc32(daten);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, daten.length, true);
      h.setUint32(22, daten.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      var z = new DataView(new ArrayBuffer(46));
      z.setUint32(0, 0x02014b50, true); z.setUint16(4, 20, true); z.setUint16(6, 20, true); z.setUint16(8, 0x0800, true);
      z.setUint16(10, 0, true); z.setUint16(12, 0, true); z.setUint16(14, 0x21, true); z.setUint32(16, crc, true);
      z.setUint32(20, daten.length, true); z.setUint32(24, daten.length, true); z.setUint16(28, name.length, true);
      z.setUint32(42, pos, true);
      teile.push(h, name, daten); zentral.push(z, name);
      pos += 30 + name.length + daten.length;
    });
    var groesse = zentral.reduce(function (s, x) { return s + x.byteLength; }, 0);
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, dateien.length, true); e.setUint16(10, dateien.length, true);
    e.setUint32(12, groesse, true); e.setUint32(16, pos, true);
    return new Blob(teile.concat(zentral, [e]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xmlEsc(s) { return String(s).replace(/[&<>"]/g, function (z) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[z]; }).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); }
  function spalte(i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function xlsx(kopf, zeilen) {
    var rows = [kopf].concat(zeilen).map(function (z, r) {
      return '<row r="' + (r + 1) + '">' + z.map(function (v, c) {
        var ref = spalte(c) + (r + 1), st = r === 0 ? ' s="1"' : '';
        if (typeof v === 'number') return '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>';
        return '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + xmlEsc(v == null ? '' : v) + '</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    var cols = '<cols>' + kopf.map(function (k, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.max(10, Math.min(40, k.length + 6)) + '" customWidth="1"/>'; }).join('') + '</cols>';
    return zip([
      { name: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Kunden" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>' },
      { name: 'xl/worksheets/sheet1.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + cols + '<sheetData>' + rows + '</sheetData><autoFilter ref="A1:' + spalte(kopf.length - 1) + (zeilen.length + 1) + '"/></worksheet>' }
    ]);
  }

  async function exportieren(art) {
    var m = document.getElementById('kuMeldung');
    m.textContent = 'Export wird vorbereitet …';
    try {
      var d = await exportZeilen();
      if (art === 'csv') laden(new Blob([csvText(SPALTEN, d.zeilen)], { type: 'text/csv;charset=utf-8' }), 'oikania-kunden-' + heute() + '.csv');
      else laden(xlsx(SPALTEN, d.zeilen), 'oikania-kunden-' + heute() + '.xlsx');
      m.textContent = d.zeilen.length + ' Kunden exportiert.' + (d.mitTelefon ? '' : ' Telefonnummern fehlen noch, dafür einmal das SQL 20261230_kunden-export-import.sql ausführen.');
    } catch (e) { m.textContent = e.message; }
  }

  // ---------- Import lesen ----------
  async function entpacken(buf) { // → {name: Uint8Array}
    var dv = new DataView(buf), u8 = new Uint8Array(buf), e = -1;
    for (var i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Die Excel-Datei konnte nicht gelesen werden.');
    var anzahl = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), aus = {}, dec = new TextDecoder();
    for (var n = 0; n < anzahl; n++) {
      var methode = dv.getUint16(p + 10, true), groesse = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true),
        xl = dv.getUint16(p + 30, true), kl = dv.getUint16(p + 32, true), lokal = dv.getUint32(p + 42, true);
      var name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + kl;
      if (!/^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(name)) continue;
      var start = lokal + 30 + dv.getUint16(lokal + 26, true) + dv.getUint16(lokal + 28, true);
      var roh = u8.subarray(start, start + groesse);
      if (methode === 0) aus[name] = roh;
      else if (methode === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error('Dieser Browser kann keine Excel-Dateien lesen. Bitte als CSV speichern.');
        var s = new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        aus[name] = new Uint8Array(await new Response(s).arrayBuffer());
      }
    }
    return aus;
  }
  function xmlDoc(b) { return new DOMParser().parseFromString(new TextDecoder().decode(b), 'application/xml'); }
  function kinder(el, name) { return Array.prototype.filter.call(el.getElementsByTagName('*'), function (x) { return x.localName === name; }); }
  async function xlsxLesen(buf) {
    var f = await entpacken(buf), strings = [];
    if (f['xl/sharedStrings.xml']) kinder(xmlDoc(f['xl/sharedStrings.xml']).documentElement, 'si').forEach(function (si) {
      strings.push(kinder(si, 't').map(function (t) { return t.textContent; }).join(''));
    });
    var pfad = null;
    try { // erstes Blatt laut Arbeitsmappe
      var wb = xmlDoc(f['xl/workbook.xml']).documentElement, erstes = kinder(wb, 'sheet')[0];
      var rid = erstes.getAttribute('r:id') || erstes.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      kinder(xmlDoc(f['xl/_rels/workbook.xml.rels']).documentElement, 'Relationship').forEach(function (r) {
        if (r.getAttribute('Id') === rid) pfad = 'xl/' + r.getAttribute('Target').replace(/^\/?xl\//, '').replace(/^\//, '');
      });
    } catch (e) { }
    if (!pfad || !f[pfad]) pfad = Object.keys(f).filter(function (k) { return /^xl\/worksheets\//.test(k); }).sort()[0];
    if (!pfad) throw new Error('In der Excel-Datei wurde kein Tabellenblatt gefunden.');
    var zeilen = [];
    kinder(xmlDoc(f[pfad]).documentElement, 'row').forEach(function (row) {
      var z = [];
      kinder(row, 'c').forEach(function (c) {
        var ref = (c.getAttribute('r') || '').replace(/\d+/g, ''), idx = 0;
        for (var i = 0; i < ref.length; i++) idx = idx * 26 + ref.charCodeAt(i) - 64;
        idx = ref ? idx - 1 : z.length;
        var t = c.getAttribute('t'), v = kinder(c, 'v')[0], wert = '';
        if (t === 's') wert = strings[+(v && v.textContent)] || '';
        else if (t === 'inlineStr') wert = kinder(c, 't').map(function (x) { return x.textContent; }).join('');
        else wert = v ? v.textContent : '';
        z[idx] = wert;
      });
      for (var j = 0; j < z.length; j++) if (z[j] == null) z[j] = '';
      zeilen.push(z);
    });
    return zeilen;
  }
  function csvLesen(text) {
    text = text.replace(/^\ufeff/, '');
    var erste = text.split(/\r?\n/)[0] || '', trenner = ';';
    [',', '\t', ';'].forEach(function (t) { if (erste.split(t).length > erste.split(trenner).length) trenner = t; });
    var zeilen = [], z = [], feld = '', inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQ) { if (ch === '"') { if (text[i + 1] === '"') { feld += '"'; i++; } else inQ = false; } else feld += ch; }
      else if (ch === '"') inQ = true;
      else if (ch === trenner) { z.push(feld); feld = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; z.push(feld); zeilen.push(z); z = []; feld = ''; }
      else feld += ch;
    }
    if (feld || z.length) { z.push(feld); zeilen.push(z); }
    return zeilen.filter(function (r) { return r.some(function (v) { return String(v).trim(); }); });
  }
  function nameKey(s) { return String(s || '').toLowerCase().trim().replace(/\s+/g, ' '); }
  function norm(s) { return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, ''); }
  var NAMEN = {
    art: ['art'],
    vorname: ['vorname', 'firstname', 'givenname', 'rufname'],
    nachname: ['nachname', 'lastname', 'familienname', 'surname', 'zuname'],
    name: ['name', 'vollername', 'fullname', 'kontakt', 'kontaktname', 'kunde', 'kundenname', 'anzeigename'],
    firma: ['firma', 'unternehmen', 'company', 'organisation', 'organization', 'firmenname'],
    email: ['email', 'mail', 'emailadresse', 'mailadresse', 'emailaddress'],
    telefon: ['telefon', 'telefonnummer', 'phone', 'tel', 'mobil', 'mobilnummer', 'handy', 'handynummer', 'mobile', 'phonenumber', 'whatsapp'],
    strasse: ['strasse', 'strassehausnummer', 'adresse', 'anschrift', 'street', 'address'],
    plz: ['plz', 'postleitzahl', 'zip', 'zipcode', 'postalcode', 'postcode'],
    ort: ['ort', 'stadt', 'city', 'wohnort', 'standort'],
    land: ['land', 'country'],
    notiz: ['notiz', 'notizen', 'bemerkung', 'bemerkungen', 'kommentar', 'note', 'notes', 'info']
  };
  function zuordnen(kopf) {
    var m = {};
    kopf.forEach(function (k, i) {
      var n = norm(k);
      Object.keys(NAMEN).forEach(function (feld) { if (m[feld] == null && NAMEN[feld].indexOf(n) >= 0) m[feld] = i; });
    });
    return m;
  }

  async function dateiGewaehlt(datei) {
    var m = document.getElementById('kuMeldung'); vorschau = null; zeigen();
    if (!datei) return;
    m.textContent = 'Datei wird gelesen …';
    try {
      var buf = await datei.arrayBuffer(), u8 = new Uint8Array(buf), roh;
      if (u8[0] === 0x50 && u8[1] === 0x4B) roh = await xlsxLesen(buf);
      else if (/\.xls$/i.test(datei.name)) throw new Error('Alte .xls-Dateien gehen nicht. Bitte in Excel als .xlsx oder CSV speichern.');
      else {
        var text = new TextDecoder('utf-8').decode(buf);
        if (text.indexOf('\ufffd') >= 0) text = new TextDecoder('windows-1252').decode(buf);
        roh = csvLesen(text);
      }
      if (roh.length < 2) throw new Error('In der Datei stehen keine Kunden (erste Zeile = Überschriften, darunter je Kunde eine Zeile).');
      var kopf = roh[0].map(function (x) { return String(x).trim(); }), map = zuordnen(kopf);
      if (map.email == null && map.name == null && map.vorname == null && map.nachname == null && map.firma == null)
        throw new Error('Keine passenden Spalten gefunden. Erwartet werden Überschriften wie Vorname, Nachname, Firma, E-Mail, Telefon, Ort.');
      var mitglieder = {}, mitgliedNamen = {}, r = await sb.rpc('admin_partner_liste');
      (r.data || []).forEach(function (p) { if (p.email) mitglieder[String(p.email).toLowerCase()] = 1; if (p.full_name) mitgliedNamen[nameKey(p.full_name)] = 1; });
      if (kontakte === null) await kontakteLaden();
      var mails = {}, namen = {};
      (kontakte || []).forEach(function (c) { if (c.email) mails[String(c.email).toLowerCase()] = 1; var k = nameKey((c.vorname || '') + ' ' + (c.nachname || '')); if (c.vorname && c.nachname) (namen[k] = namen[k] || []).push(c); });
      var eintraege = [], schonMitglied = 0, dateiMails = {}, dateiNamen = {};
      roh.slice(1).forEach(function (z) {
        function w(f) { return map[f] == null ? '' : String(z[map[f]] == null ? '' : z[map[f]]).trim(); }
        if (map.art != null && /^mitglied$/i.test(w('art'))) { schonMitglied++; return; }
        var o = { vorname: w('vorname'), nachname: w('nachname'), firma: w('firma'), email: w('email').toLowerCase(), telefon: w('telefon'),
          strasse: w('strasse'), plz: w('plz'), ort: w('ort'), land: w('land'), notiz: w('notiz') };
        if (!o.vorname && !o.nachname && w('name')) { var t = teilen(w('name')); o.vorname = t[0]; o.nachname = t[1]; }
        if (o.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) { o.notiz = (o.notiz ? o.notiz + ' · ' : '') + 'E-Mail unklar: ' + o.email; o.email = ''; }
        if (!o.email && !o.vorname && !o.nachname && !o.firma) return;
        var nk = nameKey(o.vorname + ' ' + o.nachname), mitName = !!(o.vorname && o.nachname);
        var mailM = o.email && mitglieder[o.email], mailK = o.email && mails[o.email], mailD = o.email && dateiMails[o.email];
        var nameM = mitName && mitgliedNamen[nk], nameK = mitName && namen[nk], nameD = mitName && dateiNamen[nk];
        var g = [];
        if ((mailM && nameM) || (mailK && nameK)) g.push('Name und E-Mail schon vorhanden' + (mailM ? ' (Mitglied)' : ''));
        else {
          if (mailM) g.push('E-Mail gehört zu einem Mitglied'); else if (mailK) g.push('E-Mail schon als Kontakt vorhanden');
          if (nameM) g.push('Name gehört zu einem Mitglied'); else if (nameK) g.push('Name schon als Kontakt vorhanden');
        }
        if (!g.length && (mailD || nameD)) g.push((mailD && nameD ? 'Name und E-Mail' : mailD ? 'E-Mail' : 'Name') + ' steht schon weiter oben in der Datei');
        if (o.email) dateiMails[o.email] = 1; if (mitName) dateiNamen[nk] = 1;
        // gleicher Name wie genau ein bestehender Kontakt, aber neue E-Mail (noch nirgends vorhanden) → E-Mail dort ersetzen
        var ziel = null;
        if (nameK && !nameM && o.email && !mailK && !mailM && !mailD && namen[nk].length === 1 && String(namen[nk][0].email || '').toLowerCase() !== o.email) ziel = namen[nk][0];
        eintraege.push({ o: o, neu: !g.length, grund: ziel ? 'Name schon als Kontakt vorhanden, dort mit ' + (ziel.email || 'keiner E-Mail') : g.join(' · '),
          ziel: ziel, aktion: !g.length ? 'import' : ziel ? 'mail' : 'skip' });
      });
      var erkannt = Object.keys(map).filter(function (f) { return f !== 'art'; }).map(function (f) { return kopf[map[f]] + ' → ' + f; });
      vorschau = { datei: datei.name, eintraege: eintraege, schonMitglied: schonMitglied, freischalten: false, erkannt: erkannt, nurDubletten: false };
      m.textContent = '';
    } catch (e) { m.textContent = e.message; }
    zeigen();
  }

  function importListe() {
    if (!vorschau) return [];
    return vorschau.eintraege.filter(function (x) { return x.aktion === 'import'; }).map(function (x) { return x.neu ? x.o : Object.assign({}, x.o, { erzwingen: true }); });
  }
  function mailListe() {
    if (!vorschau) return [];
    return vorschau.eintraege.filter(function (x) { return x.aktion === 'mail' && x.ziel; }).map(function (x) { return { id: x.ziel.id, email: x.o.email }; });
  }
  async function importieren() {
    var liste = importListe(), mailUpd = mailListe(), ersetzt = 0;
    if (!liste.length && !mailUpd.length) return;
    var m = document.getElementById('kuMeldung'), summe = { neu: 0, uebersprungen: 0 }, dupListe = [];
    var quelle = 'Import ' + new Date().toLocaleDateString('de-DE') + ' · ' + vorschau.datei;
    var frei = !!vorschau.freischalten, nichtGewaehlt = vorschau.eintraege.filter(function (x) { return x.aktion === 'skip'; }).length;
    var dupGewaehlt = vorschau.eintraege.filter(function (x) { return x.aktion === 'import' && !x.neu; }).length;
    if (mailUpd.length) {
      m.textContent = 'E-Mail-Adressen werden aktualisiert …';
      var ru = await sb.rpc('admin_kunden_email_aktualisieren', { p_liste: mailUpd });
      if (ru.error) { m.textContent = fehltTabelle(ru.error) || /email_aktualisieren/.test(ru.error.message || '') ? 'Dafür bitte die neueste Fassung des SQL 20261230_kunden-export-import.sql ausführen.' : 'E-Mail-Aktualisierung abgebrochen: ' + ru.error.message; return; }
      ersetzt = ru.data || 0;
    }
    for (var i = 0; i < liste.length; i += 500) {
      m.textContent = 'Importiere … ' + Math.min(i + 500, liste.length) + ' von ' + liste.length;
      var r = await sb.rpc('admin_kunden_import', { p_zeilen: liste.slice(i, i + 500), p_quelle: quelle, p_freischalten: frei });
      if (r.error) { m.textContent = fehltTabelle(r.error) ? 'Der Import braucht einmal das SQL 20261230_kunden-export-import.sql in Supabase.' : 'Import abgebrochen: ' + r.error.message; return; }
      var x = (r.data && r.data[0]) || {};
      summe.neu += x.neu || 0; summe.uebersprungen += x.uebersprungen || 0; dupListe = dupListe.concat(x.dubletten_liste || []);
    }
    var schon = vorschau.schonMitglied;
    vorschau = null; kontakte = null; offen = true; nurOffene = !frei; letzteDubletten = dupListe;
    await kontakteLaden(); zeigen();
    document.getElementById('kuMeldung').textContent = 'Fertig: ' + summe.neu + ' importiert' + (frei ? ' und freigeschaltet' : ' (warten auf Freischaltung)') +
      (mailUpd.length ? ', bei ' + ersetzt + ' bestehenden Kontakten nur die E-Mail ersetzt' : '') +
      (dupGewaehlt ? ', davon ' + dupGewaehlt + ' bewusst trotz Dublette' : '') + (nichtGewaehlt ? ', ' + nichtGewaehlt + ' nicht ausgewählt' : '') +
      (dupListe.length ? ', ' + dupListe.length + ' vom Server als Dublette abgelehnt' : '') +
      (summe.uebersprungen ? ', ' + summe.uebersprungen + ' leere Zeilen übersprungen' : '') + (schon ? ', ' + schon + ' Mitglied-Zeilen aus einem Export übersprungen' : '') + '.';
  }

  // ---------- Kontaktliste ----------
  async function kontakteLaden() {
    var r = await sb.from('kunden_kontakte').select('*').order('nachname', { ascending: true, nullsFirst: false }).limit(10000);
    if (r.error) { kontakte = fehltTabelle(r.error) ? false : []; melden(); return []; }
    kontakte = r.data || []; melden(); return kontakte;
  }
  // Freigeschaltete Kontakte erscheinen auch in der Liste „Partner verwalten“ (verwaltung-k7m2q9.html)
  function melden() { document.dispatchEvent(new CustomEvent('oikania-kontakte')); }
  window.kundenFreigeschaltet = function () { return (kontakte || []).filter(function (c) { return c.freigeschaltet && !c.konto_id; }); };
  async function loeschen(id) {
    var c = (kontakte || []).filter(function (x) { return x.id === id; })[0];
    if (!c || !confirm('Kontakt „' + ([c.vorname, c.nachname].filter(Boolean).join(' ') || c.firma || c.email) + '“ löschen?')) return;
    var r = await sb.from('kunden_kontakte').delete().eq('id', id);
    if (r.error) { document.getElementById('kuMeldung').textContent = 'Löschen ging nicht: ' + r.error.message; return; }
    await kontakteLaden(); zeigen();
  }

  async function importLoeschen(q) {
    var alleQ = q === '__alle__', liste = (kontakte || []).filter(function (c) { return alleQ || (c.quelle || '') === q; });
    if (!liste.length) return;
    if (!confirm(alleQ ? 'Wirklich ALLE ' + liste.length + ' importierten Kontakte löschen? Mitgliederkonten bleiben erhalten.' : 'Den Import „' + (q || 'ohne Angabe') + '“ mit ' + liste.length + ' Kontakten löschen?')) return;
    var m = document.getElementById('kuMeldung'), ids = liste.map(function (c) { return c.id; });
    for (var i = 0; i < ids.length; i += 200) {
      var r = await sb.from('kunden_kontakte').delete().in('id', ids.slice(i, i + 200));
      if (r.error) { m.textContent = 'Löschen ging nicht: ' + r.error.message; await kontakteLaden(); zeigen(); return; }
    }
    letzteDubletten = [];
    await kontakteLaden(); zeigen();
    document.getElementById('kuMeldung').textContent = liste.length + ' Kontakte gelöscht. Du kannst jetzt eine neue Liste importieren.';
  }
  // ---------- Einladen (Edge Function kunden-einladen) ----------
  function einladbar(c) { return c.freigeschaltet && !c.konto_id && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email || ''); }
  async function einladen(ids) {
    var m = document.getElementById('kuMeldung'), stufe = (document.getElementById('kuStufe') || {}).value || 'premium';
    if (!ids.length) { m.textContent = 'Keine einladbaren Kontakte (freigeschaltet, mit E-Mail, noch nicht eingeladen).'; return; }
    if (!confirm(ids.length + ' Kontakt' + (ids.length === 1 ? '' : 'e') + ' jetzt einladen?\n\nJeder bekommt eine Mail mit einem Link zum Passwort-Festlegen und ein Konto mit der Stufe „' + (stufe === 'premium' ? 'Premium' : 'Community') + '“.')) return;
    var C = window.OIKANIA_CONFIG || {}, se = await sb.auth.getSession(), t = se && se.data && se.data.session && se.data.session.access_token;
    var ok = 0, fehler = [];
    for (var i = 0; i < ids.length; i += 25) {
      m.textContent = 'Einladungen werden verschickt … ' + Math.min(i + 25, ids.length) + ' von ' + ids.length;
      try {
        var r = await fetch(C.SUPABASE_URL + '/functions/v1/kunden-einladen', { method: 'POST',
          headers: { 'content-type': 'application/json', apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + t },
          body: JSON.stringify({ ids: ids.slice(i, i + 25), stufe: stufe }) });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) { m.textContent = r.status === 404 ? 'Die Einladungs-Funktion ist in Supabase noch nicht eingerichtet (kunden-einladen).' : 'Einladen ging nicht: ' + (d.fehler || r.status); break; }
        (d.ergebnis || []).forEach(function (x) { if (x.ok) ok++; else fehler.push(x); });
      } catch (e) { m.textContent = 'Die Einladungs-Funktion ist nicht erreichbar. Ist kunden-einladen in Supabase hochgeladen?'; break; }
    }
    await kontakteLaden(); zeigen();
    if (ok || fehler.length) document.getElementById('kuMeldung').textContent = ok + ' eingeladen.' + (fehler.length ? ' Nicht eingeladen: ' + fehler.map(function (x) {
      var c = (kontakte || []).filter(function (k) { return k.id === x.id; })[0]; return (c ? [c.vorname, c.nachname].filter(Boolean).join(' ') || c.email : '?') + ' (' + x.hinweis + ')'; }).join(', ') : '');
    if (ok) document.dispatchEvent(new CustomEvent('oikania-konten-neu'));
  }
  async function freischalten(id, frei) {
    var r = await sb.rpc('admin_kunde_freischalten', { p_id: id, p_frei: frei });
    if (r.error) { document.getElementById('kuMeldung').textContent = 'Freischalten ging nicht: ' + r.error.message; return; }
    (kontakte || []).forEach(function (c) { if (c.id === id) c.freigeschaltet = frei; });
    melden(); zeigen();
  }
  function marke(text, art) {
    var f = art === 'gut' ? 'background:#e3f1e6;border-color:rgba(46,125,70,.35);color:#235c34' : 'background:#fff1d6;border-color:rgba(190,120,20,.4);color:#7a4a05';
    return '<span class="adm-marke" style="' + f + '">' + text + '</span>';
  }
  function zeigen() {
    var b = box(); if (!b) return;
    var meldung = document.getElementById('kuMeldung'), alt = meldung ? meldung.textContent : '';
    var h = '<div class="eyebrow">Kunden</div><h2>Kunden exportieren &amp; importieren</h2>' +
      '<p>Exportiert alle Mitglieder und importierten Kontakte als Excel- oder CSV-Tabelle. Beim Import prüft die Vorschau, ob Name oder E-Mail schon vorhanden sind, und markiert solche Dubletten. Du wählst je Zeile oder mit „Alle“, wer übernommen wird. Ob neue Kontakte sofort oder von Hand freigeschaltet werden, wählst du beim Import. Es entstehen keine Konten und es gehen keine E-Mails raus.</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0">' +
      '<button class="btn small primary" type="button" data-ku="xlsx">⬇ Als Excel exportieren</button>' +
      '<button class="btn small" type="button" data-ku="csv">⬇ Als CSV exportieren</button>' +
      '<label class="btn small" style="cursor:pointer">⬆ Liste importieren (Excel oder CSV)<input type="file" id="kuDatei" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>' +
      '<a class="btn small" href="#" data-ku="vorlage">Vorlage herunterladen</a></div>' +
      '<p id="kuMeldung" class="help" style="margin:6px 0 0;font-weight:600"></p>';
    if (vorschau) {
      var E = vorschau.eintraege, nNeu = E.filter(function (x) { return x.neu; }).length, nDup = E.length - nNeu, nJa = E.filter(function (x) { return x.aktion === 'import'; }).length, nMail = E.filter(function (x) { return x.aktion === 'mail'; }).length, nZiel = E.filter(function (x) { return x.ziel; }).length;
      var sicht = E.map(function (x, i) { return [x, i]; }).filter(function (p) { return !vorschau.nurDubletten || !p[0].neu; });
      h += '<div style="margin:14px 0;padding:14px 16px;border:1px solid var(--line);border-radius:14px;background:#fffdf6">' +
        '<b>' + E.length + ' Kunden in „' + esc(vorschau.datei) + '“: ' + nNeu + ' neu' + (nDup ? ', <span style="color:#9a3412">' + nDup + ' schon vorhanden (Dublette)</span>' : '') + '</b>' +
        (vorschau.schonMitglied ? '<br><small>' + vorschau.schonMitglied + ' Mitglied-Zeilen (aus einem Export) werden übersprungen.</small>' : '') +
        '<br><small>Neue Kunden sind schon angehakt, Dubletten nicht. Du kannst jede Zeile einzeln an- oder abhaken, auch Dubletten.' + (nZiel ? ' Bei ' + nZiel + ' Dubletten mit gleichem Namen und neuer E-Mail ist „Nur E-Mail ersetzen“ vorgewählt: Der bestehende Kontakt bekommt die neue E-Mail, sonst ändert sich nichts.' : '') + '</small>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0">' +
          '<button class="btn small" type="button" data-ku="wahl-alle">Alle auswählen</button>' +
          '<button class="btn small" type="button" data-ku="wahl-neu">Nur neue</button>' +
          '<button class="btn small" type="button" data-ku="wahl-keine">Keine</button>' +
          (nZiel ? '<button class="btn small" type="button" data-ku="wahl-mail">Überall nur E-Mail ersetzen</button>' : '') +
          (nDup ? '<label style="margin-left:6px"><input type="checkbox" data-ku="nurdup"' + (vorschau.nurDubletten ? ' checked' : '') + '> nur Dubletten zeigen</label>' : '') +
        '</div>' +
        '<div style="overflow:auto;max-height:420px"><table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th></th><th align="left">Status</th><th align="left">Vorname</th><th align="left">Nachname</th><th align="left">E-Mail</th><th align="left">Firma</th><th align="left">Telefon</th><th align="left">Ort</th></tr>' +
        sicht.map(function (p) {
          var x = p[0], o = x.o;
          var wahl = x.ziel ? '<select data-ku-aktion="' + p[1] + '" style="font:inherit;font-size:12px;max-width:150px"><option value="mail"' + (x.aktion === 'mail' ? ' selected' : '') + '>Nur E-Mail ersetzen</option><option value="import"' + (x.aktion === 'import' ? ' selected' : '') + '>Neu anlegen</option><option value="skip"' + (x.aktion === 'skip' ? ' selected' : '') + '>Überspringen</option></select>'
            : '<input type="checkbox" data-ku-ja="' + p[1] + '"' + (x.aktion === 'import' ? ' checked' : '') + '>';
          return '<tr style="border-top:1px solid var(--line)' + (x.neu ? '' : ';background:#fff7e6') + '"><td>' + wahl + '</td>' +
            '<td>' + (x.neu ? marke('Neu', 'gut') : marke('Dublette') + '<br><small>' + esc(x.grund) + '</small>') + '</td>' +
            '<td>' + esc(o.vorname) + '</td><td>' + esc(o.nachname) + '</td><td>' + esc(o.email || '–') + '</td><td>' + esc(o.firma) + '</td><td>' + esc(o.telefon) + '</td><td>' + esc([o.plz, o.ort].filter(Boolean).join(' ')) + '</td></tr>';
        }).join('') + '</table></div>' +
        '<div style="margin:12px 0"><b>Nach dem Import:</b><br><label><input type="radio" name="kuFrei" data-ku="handfrei"' + (vorschau.freischalten ? '' : ' checked') + '> Von Hand freischalten (jeder Kontakt wartet, bis ein Admin ihn freigibt)</label><br>' +
          '<label><input type="radio" name="kuFrei" data-ku="allefrei"' + (vorschau.freischalten ? ' checked' : '') + '> Alle sofort freischalten</label></div>' +
        '<small>Erkannte Spalten: ' + esc(vorschau.erkannt.join(', ')) + '</small><br><br>' +
        '<button class="btn small primary" type="button" data-ku="los"' + (nJa || nMail ? '' : ' disabled') + '>' + nJa + ' Kunden importieren' + (nMail ? ' · ' + nMail + '× E-Mail ersetzen' : '') + '</button> <button class="btn small" type="button" data-ku="abbrechen">Abbrechen</button></div>';
    }
    if (kontakte === false) h += '<p class="help">Für Import und Kontaktliste muss einmal das SQL 20261230_kunden-export-import.sql in Supabase ausgeführt werden. Der Export funktioniert schon.</p>';
    else if (kontakte) {
      var wartend = kontakte.filter(function (c) { return !c.freigeschaltet; }).length;
      h += '<p style="margin-top:14px"><b>' + kontakte.length + ' importierte Kontakte</b>' + (wartend ? ' ' + marke('⏳ ' + wartend + ' warten auf Freischaltung') : (kontakte.length ? ' ' + marke('✓ alle freigeschaltet', 'gut') : '')) +
        (kontakte.length ? ' · <a href="#" data-ku="liste">' + (offen ? 'ausblenden' : 'anzeigen') + '</a>' : '') +
        (offen && kontakte.length ? ' · <label style="font-weight:400"><input type="checkbox" data-ku="nuroffen"' + (nurOffene ? ' checked' : '') + '> nur nicht freigeschaltete</label>' : '') + '</p>';
      if (kontakte.length) {
        var gruppen = {}; kontakte.forEach(function (c) { var q = c.quelle || ''; gruppen[q] = (gruppen[q] || 0) + 1; });
        h += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0 10px"><span>Import löschen:</span><select id="kuImporte" style="padding:8px 10px;border:1px solid var(--line);border-radius:10px;font:inherit;max-width:100%">' +
          Object.keys(gruppen).map(function (q) { return '<option value="' + esc(q) + '">' + esc(q || 'ohne Angabe') + ' (' + gruppen[q] + ')</option>'; }).join('') +
          '<option value="__alle__">Alle importierten Kontakte (' + kontakte.length + ')</option></select>' +
          '<button class="btn small" type="button" data-ku="importweg">Löschen</button></div>';
        var nEinl = kontakte.filter(einladbar).length, nEingel = kontakte.filter(function (c) { return c.konto_id; }).length;
        h += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0 10px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:#f6f8ff">' +
          '<b>Zu Konten einladen:</b> <span>Stufe</span><select id="kuStufe" style="padding:7px 10px;border:1px solid var(--line);border-radius:10px;font:inherit"><option value="premium">★ Premium</option><option value="community">Community</option></select>' +
          '<button class="btn small primary" type="button" data-ku="alleeinladen"' + (nEinl ? '' : ' disabled') + '>Alle ' + nEinl + ' freigeschalteten einladen</button>' +
          (nEingel ? '<small>' + nEingel + ' schon eingeladen (stehen jetzt unter den Konten)</small>' : '') +
          '<small style="flex-basis:100%">Jeder bekommt eine Mail mit Link zum Passwort-Festlegen. Name, Firma, Telefon und Ort werden ins Profil übernommen, das Profil ist zunächst nicht öffentlich.</small></div>';
      }
      if (letzteDubletten.length) h += '<details style="margin:6px 0 10px"><summary>' + letzteDubletten.length + ' Dubletten beim letzten Import nicht übernommen</summary><small>' +
        letzteDubletten.map(function (d) { return esc((d.name || '') + (d.email ? ' <' + d.email + '>' : '')) + ' (' + esc(d.grund) + ')'; }).join('<br>') + '</small></details>';
      var sichtAlle = kontakte.filter(function (c) { return !nurOffene || !c.freigeschaltet; });
      var kuN = kuProSeite(), kuSeiten = Math.max(1, Math.ceil(sichtAlle.length / kuN));
      if (kuSeite >= kuSeiten) kuSeite = kuSeiten - 1; if (kuSeite < 0) kuSeite = 0;
      var sicht = sichtAlle.slice(kuSeite * kuN, kuSeite * kuN + kuN);
      var kuLeiste = sichtAlle.length > 10 ? '<div class="adm-seiten"><button class="btn small" type="button" data-ku="seite-zurueck"' + (kuSeite <= 0 ? ' disabled' : '') + '>‹ Zurück</button><span>' + (kuSeite * kuN + 1) + '–' + Math.min(sichtAlle.length, kuSeite * kuN + kuN) + ' von ' + sichtAlle.length + ' · Seite ' + (kuSeite + 1) + ' von ' + kuSeiten + '</span><button class="btn small" type="button" data-ku="seite-weiter"' + (kuSeite >= kuSeiten - 1 ? ' disabled' : '') + '>Weiter ›</button><label>Anzeigen: <select data-ku-anzahl>' + [10, 20, 50, 100].map(function (x) { return '<option value="' + x + '"' + (x === kuN ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label></div>' : '';
      if (offen && kontakte.length) h += '<div style="overflow:auto;max-height:480px"><table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th align="left">Status</th><th align="left">Name</th><th align="left">Firma</th><th align="left">E-Mail</th><th align="left">Telefon</th><th align="left">Ort</th><th align="left">Quelle</th><th></th></tr>' +
        (sicht.length ? sicht.map(function (c) {
          return '<tr style="border-top:1px solid var(--line)' + (c.freigeschaltet ? '' : ';background:#fffaf0') + '"><td>' + (c.konto_id ? marke('✉ Eingeladen ' + datum(c.eingeladen_am), 'gut') : c.freigeschaltet ? marke('✓ Freigeschaltet', 'gut') : marke('⏳ Wartet')) + '</td><td>' + esc([c.vorname, c.nachname].filter(Boolean).join(' ')) + '</td><td>' + esc(c.firma) + '</td><td>' + (c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : '') + '</td><td>' + esc(c.telefon) + '</td><td>' + esc([c.plz, c.ort].filter(Boolean).join(' ')) + '</td><td><small>' + esc(c.quelle) + '</small></td><td style="white-space:nowrap">' +
            (einladbar(c) ? '<button class="btn small primary" type="button" data-ku-einladen="' + esc(c.id) + '">Einladen</button> ' : '') +
            (c.konto_id ? '' : c.freigeschaltet ? '<button class="btn small" type="button" data-ku-frei="0" data-id="' + esc(c.id) + '">Zurücknehmen</button> ' : '<button class="btn small primary" type="button" data-ku-frei="1" data-id="' + esc(c.id) + '">Freischalten</button> ') +
            '<button class="btn small" type="button" data-ku-weg="' + esc(c.id) + '">Löschen</button></td></tr>';
        }).join('') : '<tr><td colspan="8"><small>Alle Kontakte sind freigeschaltet.</small></td></tr>') + '</table></div>' + kuLeiste;
    }
    b.innerHTML = h;
    document.getElementById('kuMeldung').textContent = alt;
    document.getElementById('kuDatei').onchange = function () { dateiGewaehlt(this.files[0]); this.value = ''; };
  }

  function vorlage() {
    var kopf = ['Vorname', 'Nachname', 'Firma', 'E-Mail', 'Telefon', 'Straße', 'PLZ', 'Ort', 'Land', 'Notiz'];
    laden(xlsx(kopf, [['Max', 'Muster', 'Muster GmbH', 'max@beispiel.de', '+49 170 0000000', 'Musterweg 1', '12345', 'Musterstadt', 'Deutschland', 'kennt uns vom Infoabend']]), 'oikania-kunden-vorlage.xlsx');
  }

  window.kundenStart = async function () {
    var b = box(); if (!b || typeof sb === 'undefined' || !sb) return;
    if (b.dataset.kuStart) { await kontakteLaden(); zeigen(); return; }
    b.dataset.kuStart = '1';
    b.addEventListener('click', function (e) {
      var k = e.target.closest('[data-ku],[data-ku-weg],[data-ku-frei],[data-ku-ja],[data-ku-einladen]'); if (!k) return;
      if (k.hasAttribute('data-ku-einladen')) { einladen([k.getAttribute('data-ku-einladen')]); return; }
      if (k.getAttribute('data-ku') === 'alleeinladen') { einladen((kontakte || []).filter(einladbar).map(function (c) { return c.id; })); return; }
      if (k.hasAttribute('data-ku-frei')) { freischalten(k.getAttribute('data-id'), k.getAttribute('data-ku-frei') === '1'); return; }
      if (k.getAttribute('data-ku') === 'nuroffen') { nurOffene = k.checked; kuSeite = 0; zeigen(); return; }
      if (k.getAttribute('data-ku') === 'seite-weiter' || k.getAttribute('data-ku') === 'seite-zurueck') { kuSeite += k.getAttribute('data-ku') === 'seite-weiter' ? 1 : -1; zeigen(); return; }
      if (k.hasAttribute('data-ku-ja')) { vorschau.eintraege[+k.getAttribute('data-ku-ja')].aktion = k.checked ? 'import' : 'skip'; zeigen(); return; }
      var w = k.getAttribute('data-ku');
      if (w === 'allefrei' || w === 'handfrei') { vorschau.freischalten = w === 'allefrei'; zeigen(); return; }
      if (w === 'wahl-alle' || w === 'wahl-neu' || w === 'wahl-keine' || w === 'wahl-mail') {
        vorschau.eintraege.forEach(function (x) {
          if (w === 'wahl-mail') { if (x.ziel) x.aktion = 'mail'; return; }
          x.aktion = w === 'wahl-keine' ? 'skip' : x.neu ? 'import' : w === 'wahl-neu' ? 'skip' : x.ziel ? 'mail' : 'import';
        });
        zeigen(); return;
      }
      if (w === 'nurdup') { vorschau.nurDubletten = k.checked; zeigen(); return; }
      if (k.tagName === 'A') e.preventDefault();
      var a = k.getAttribute('data-ku');
      if (k.hasAttribute('data-ku-weg')) loeschen(k.getAttribute('data-ku-weg'));
      else if (a === 'xlsx' || a === 'csv') exportieren(a);
      else if (a === 'vorlage') vorlage();
      else if (a === 'los') importieren();
      else if (a === 'abbrechen') { vorschau = null; zeigen(); }
      else if (a === 'liste') { offen = !offen; zeigen(); }
      else if (a === 'importweg') importLoeschen(document.getElementById('kuImporte').value);
    });
    b.addEventListener('change', function (e) {
      if (e.target.hasAttribute('data-ku-anzahl')) { try { localStorage.setItem('oik_verw_anzahl', e.target.value); } catch (_) {} kuSeite = 0; zeigen(); return; }
      var sel = e.target.closest('[data-ku-aktion]'); if (!sel || !vorschau) return;
      vorschau.eintraege[+sel.getAttribute('data-ku-aktion')].aktion = sel.value; zeigen();
    });
    zeigen();
    await kontakteLaden(); zeigen();
  };
})();
