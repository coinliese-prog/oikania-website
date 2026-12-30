// TAO 365 (tao.html): Experten-Karten und TAO-Blog aus Supabase. Gleicher Aufbau wie kids-blog.js.
// Wer in der Verwaltung den Knopf „TAO“ bekommt (Tabelle tao_team), erscheint unter „Experten“
// und darf im TAO-Blog schreiben (SQL 20261230_tao-team-blog.sql).
// Ohne SQL bleiben die festen Kacheln und Beiträge der Seite stehen.
(function () {
  var c = window.OIKANIA_CONFIG || {};
  if (!c.SUPABASE_URL || !c.SUPABASE_ANON_KEY || /DEIN|PROJEKT-REF/.test(c.SUPABASE_URL)) return;
  var API = c.SUPABASE_URL + '/rest/v1/';
  var KOPF = { apikey: c.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + c.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
  var ERSATZ_IDS = ['ab35b91a-1b5c-419f-b0fb-7c08fc2edc26', 'b9ca2825-1147-4f67-adfd-f4f3cecfb404'];
  var KATEGORIEN = { tao365: 'TAO 365', impulse: 'Tagesimpulse', wissen: 'Expertenwissen' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (z) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]; }); }
  function holen(pfad, opt) {
    return fetch(API + pfad, Object.assign({ headers: KOPF }, opt || {})).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); });
  }
  function initialen(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }

  // ---------- 1) Experten ----------
  var ziel = document.getElementById('tao-karten');
  if (ziel && window.OIKANIA_VK) {
    holen('rpc/tao_team_oeffentlich', { method: 'POST', body: '{}' })
      .then(function (d) { return { ids: (d || []).map(function (x) { return x.user_id; }), ausDb: true }; },
            function () { return { ids: ERSATZ_IDS, ausDb: false }; })
      .then(function (team) {
        var ids = team.ids;
        if (team.ausDb) Array.prototype.forEach.call(document.querySelectorAll('.person[data-vk-id]'), function (el) { el.remove(); });
        if (!ids.length) return;
        var liste = '(' + ids.join(',') + ')';
        return Promise.all([
          holen('visitenkarten?select=id,firma,name,bietet,vorlage,farbe,logo_url,bild_url&id=in.' + liste).catch(function () { return []; }),
          team.ausDb ? holen('mitglieder_verzeichnis?select=id,full_name,company,role,avatar_url&id=in.' + liste).catch(function () { return []; }) : []
        ]).then(function (r) {
          var karten = {}, profile = {};
          (r[0] || []).forEach(function (k) { karten[k.id] = k; });
          (r[1] || []).forEach(function (p) { profile[p.id] = p; });
          var leute = document.querySelector('#experten .people') || document.querySelector('.people');
          // Platzhalter (z. B. Rica, solange sie noch kein Konto hat) weg, sobald die Person im Team ist
          Array.prototype.forEach.call(document.querySelectorAll('.person[data-platzhalter]'), function (el) {
            var muster = new RegExp(el.getAttribute('data-platzhalter'), 'i');
            ids.forEach(function (id) { var p = profile[id], k = karten[id]; if ((p && muster.test(p.full_name || '')) || (k && muster.test((k.name || '') + ' ' + (k.firma || '')))) el.remove(); });
          });
          ids.forEach(function (id) {
            var k = karten[id], p = profile[id];
            if (k) {
              k.link = 'mitglieder.html?p=' + encodeURIComponent(id);
              ziel.appendChild(window.OIKANIA_VK.render(k));
              var alt = document.querySelector('.person[data-vk-id="' + id + '"]');
              if (alt) alt.remove();
            } else if (p && leute) {
              // Noch keine Visitenkarte: einfache Kachel mit Profil-Link
              var a = document.createElement('article');
              a.className = 'person';
              a.innerHTML = '<span class="avatar" aria-hidden="true">' + esc(initialen(p.full_name)) +
                (p.avatar_url && /^https:\/\//.test(p.avatar_url) ? '<img src="' + esc(p.avatar_url) + '" alt="" loading="lazy">' : '') + '</span>' +
                '<div><h3>' + esc(p.full_name || 'Mitglied') + '</h3><p class="role">' + esc([p.role, p.company].filter(Boolean).join(' · ')) + '</p>' +
                '<div class="buttons"><a class="btn btn-gold" href="mitglieder.html?p=' + encodeURIComponent(id) + '">Profil ansehen</a></div></div>';
              var img = a.querySelector('img'); if (img) img.addEventListener('error', function () { img.remove(); });
              leute.appendChild(a);
            }
          });
          if (ziel.children.length) ziel.hidden = false;
        });
      })
      .catch(function () {});
  }

  // ---------- 2) TAO-Blog ----------
  var band = document.getElementById('blog');
  var posts = band && band.querySelector('.posts');
  if (!posts) return;
  var sb = null, redakteur = false, beitraege = [];

  function absaetze(t) {
    return String(t || '').split(/\n\s*\n/).map(function (abs) {
      var h = esc(abs.trim()).replace(/\n/g, '<br>');
      h = h.replace(/(https:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" rel="noopener">$1</a>');
      h = h.replace(/(^|[\s(])([\w.+-]+@[\w-]+\.[\w.-]+[a-z])/gi, '$1<a href="mailto:$2">$2</a>');
      return h ? '<p>' + h + '</p>' : '';
    }).join('');
  }
  function aktuellerFilter() {
    var k = document.querySelector('[data-filter][aria-pressed="true"]');
    return k ? k.getAttribute('data-filter') : 'alle';
  }
  function zeichnen() {
    var f = aktuellerFilter();
    posts.innerHTML = beitraege.map(function (b) {
      var kat = KATEGORIEN[b.kategorie] ? b.kategorie : 'tao365';
      return '<article class="post" data-cat="' + kat + '" data-id="' + esc(b.id) + '"' + (f !== 'alle' && f !== kat ? ' hidden' : '') + '>' +
        '<div class="meta"><span><span class="cat cat-' + kat + '">' + KATEGORIEN[kat] + '</span> ' +
        (b.stichwort ? '<span class="label">' + esc(b.stichwort) + '</span>' : '') +
        (b.veroeffentlicht ? '' : ' <span class="kb-entwurf">Entwurf, nur für TAO-Experten sichtbar</span>') + '</span>' +
        '<span>' + esc(b.zusatz || new Date(b.erstellt_am).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })) + '</span></div>' +
        '<h3>' + esc(b.titel) + '</h3>' + (b.kurz ? '<p>' + esc(b.kurz) + '</p>' : '') +
        (b.inhalt ? '<details><summary>Beitrag lesen</summary>' + absaetze(b.inhalt) + '</details>' : '') +
        (redakteur ? '<div class="kb-werkzeug"><button type="button" class="kb-knopf" data-kb="bearbeiten">Bearbeiten</button><button type="button" class="kb-knopf kb-rot" data-kb="loeschen">Löschen</button></div>' : '') +
        '</article>';
    }).join('') || '<p class="kb-leer">Noch keine Beiträge.' + (redakteur ? ' Schreib den ersten über „Neuer Beitrag“.' : '') + '</p>';
  }
  function laden(client) {
    var q = client
      ? client.from('tao_beitraege').select('*').order('erstellt_am', { ascending: false }).then(function (r) { if (r.error) throw r.error; return r.data; })
      : holen('tao_beitraege?select=*&veroeffentlicht=eq.true&order=erstellt_am.desc');
    return q.then(function (d) { if (Array.isArray(d)) { beitraege = d; zeichnen(); } });
  }
  laden(null).catch(function () {}); // ohne SQL bleiben die festen Beiträge

  // Filter-Knöpfe (die Beiträge können nachgeladen werden, darum jedes Mal neu suchen)
  Array.prototype.forEach.call(document.querySelectorAll('[data-filter]'), function (k) {
    k.addEventListener('click', function () {
      var f = k.getAttribute('data-filter');
      Array.prototype.forEach.call(document.querySelectorAll('[data-filter]'), function (x) { x.setAttribute('aria-pressed', x === k ? 'true' : 'false'); });
      Array.prototype.forEach.call(posts.querySelectorAll('.post'), function (b) { b.hidden = f !== 'alle' && b.getAttribute('data-cat') !== f; });
    });
  });

  // ---------- 3) Redaktion für die TAO-Experten ----------
  var angemeldet = false;
  try {
    for (var i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i))) angemeldet = true;
  } catch (e) {}
  if (!angemeldet) return;

  function sbLaden() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise(function (ok, fehler) {
      var s = document.createElement('script');
      s.src = 'assets/vendor/supabase-js-2.121.0.js';
      s.onload = ok; s.onerror = fehler; document.head.appendChild(s);
    });
  }
  sbLaden().then(function () {
    sb = window.sb && window.sb.rpc ? window.sb : window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    return sb.auth.getSession();
  }).then(function (s) {
    if (!s || !s.data || !s.data.session) return;
    return sb.rpc('ist_tao_redakteur').then(function (r) {
      if (r.error || r.data !== true) return;
      redakteur = true;
      redaktionEinbauen();
      return laden(sb);
    });
  }).catch(function () {});

  function redaktionEinbauen() {
    var st = document.createElement('style');
    st.textContent =
      '.kb-leiste{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;margin:-8px 0 22px;padding:12px 16px;border-radius:14px;background:var(--brass-soft);color:var(--ink)}' +
      '.kb-leiste p{margin:0;font-size:15px}.kb-leiste b{color:var(--brass)}' +
      '.kb-neu,.kb-knopf{font:600 14px var(--body);padding:8px 16px;border-radius:999px;border:1.5px solid var(--brass);background:var(--brass);color:#fff;cursor:pointer}' +
      '.kb-knopf{padding:6px 13px;font-size:13px;background:transparent;color:var(--brass)}.kb-knopf.kb-rot{border-color:#c0392b;color:#c0392b}' +
      '.kb-werkzeug{display:flex;gap:8px;margin-top:4px}.kb-entwurf{display:inline-block;margin-left:6px;font-size:11px;font-weight:700;padding:2px 9px;border-radius:999px;background:#fbf3e3;color:#7a5413}' +
      '.kb-leer{color:var(--muted)}' +
      '#kbDialog{border:0;border-radius:20px;padding:0;width:min(640px,94vw);max-height:92vh;background:var(--paper);color:var(--ink);box-shadow:0 30px 80px rgba(0,0,0,.35)}' +
      '#kbDialog::backdrop{background:rgba(17,20,43,.55)}#kbDialog form{display:grid;gap:14px;padding:26px 26px 22px}' +
      '#kbDialog h3{margin:0;font-size:24px}#kbDialog label{display:grid;gap:6px;font-size:14px;font-weight:600}' +
      '#kbDialog input[type=text],#kbDialog textarea,#kbDialog select{font:400 16px var(--body);padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);width:100%;box-sizing:border-box}' +
      '#kbDialog textarea{resize:vertical}#kbDialog small{font-weight:400;color:var(--muted)}' +
      '#kbDialog .kb-zwei{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:end}#kbDialog select{height:46px;padding-block:0}#kbDialog .kb-haken{display:flex;align-items:center;gap:10px;font-weight:500}' +
      '#kbDialog .kb-fuss{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap}#kbDialog .kb-fehler{color:#c0392b;font-size:14px;margin:0}' +
      '@media (max-width:560px){#kbDialog .kb-zwei{grid-template-columns:1fr}}';
    document.head.appendChild(st);

    var leiste = document.createElement('div');
    leiste.className = 'kb-leiste';
    leiste.innerHTML = '<p><b>Redaktion TAO:</b> Du bist TAO-Experte und kannst hier Beiträge schreiben.</p><button type="button" class="kb-neu">+ Neuer Beitrag</button>';
    posts.parentNode.insertBefore(leiste, posts);

    var dlg = document.createElement('dialog');
    dlg.id = 'kbDialog';
    dlg.innerHTML = '<form method="dialog" novalidate>' +
      '<h3 id="kbTitel">Neuer Beitrag</h3>' +
      '<div class="kb-zwei"><label>Kategorie<select name="kategorie"><option value="tao365">TAO 365</option><option value="impulse">Tagesimpulse</option><option value="wissen">Expertenwissen</option></select></label>' +
      '<label>Stichwort <small>z. B. „Januar · Wurzeln“</small><input type="text" name="stichwort" maxlength="80"></label></div>' +
      '<label>Überschrift<input type="text" name="titel" maxlength="140" required></label>' +
      '<label>Zusatz oben rechts <small>z. B. Datum und Uhrzeit oder ein Untertitel. Leer = Datum des Beitrags</small><input type="text" name="zusatz" maxlength="80"></label>' +
      '<label>Kurztext <small>ein bis zwei Sätze, immer sichtbar</small><textarea name="kurz" rows="2" maxlength="400"></textarea></label>' +
      '<label>Beitragstext <small>erscheint unter „Beitrag lesen“. Leerzeile = neuer Absatz. Links mit https:// und E-Mail-Adressen werden klickbar.</small><textarea name="inhalt" rows="8" maxlength="20000"></textarea></label>' +
      '<label class="kb-haken"><input type="checkbox" name="veroeffentlicht" checked> Veröffentlicht (sonst nur als Entwurf für TAO-Experten sichtbar)</label>' +
      '<p class="kb-fehler" hidden></p>' +
      '<div class="kb-fuss"><button type="button" class="kb-knopf" value="abbrechen">Abbrechen</button><button type="submit" class="kb-neu">Speichern</button></div>' +
      '</form>';
    document.body.appendChild(dlg);
    var form = dlg.querySelector('form'), fehler = dlg.querySelector('.kb-fehler'), aktuelleId = null;

    function oeffnen(b) {
      aktuelleId = b ? b.id : null;
      dlg.querySelector('#kbTitel').textContent = b ? 'Beitrag bearbeiten' : 'Neuer Beitrag';
      form.kategorie.value = b ? b.kategorie : (KATEGORIEN[aktuellerFilter()] ? aktuellerFilter() : 'tao365');
      ['stichwort', 'titel', 'zusatz', 'kurz', 'inhalt'].forEach(function (n) { form[n].value = b ? (b[n] || '') : ''; });
      form.veroeffentlicht.checked = b ? !!b.veroeffentlicht : true;
      fehler.hidden = true;
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      form.titel.focus();
    }
    leiste.querySelector('.kb-neu').addEventListener('click', function () { oeffnen(null); });
    form.querySelector('[value="abbrechen"]').addEventListener('click', function () { dlg.close(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var daten = { kategorie: form.kategorie.value, veroeffentlicht: form.veroeffentlicht.checked };
      ['stichwort', 'titel', 'zusatz', 'kurz', 'inhalt'].forEach(function (n) { var v = form[n].value.trim(); daten[n] = v || null; });
      if (!daten.titel) { fehler.textContent = 'Bitte eine Überschrift eintragen.'; fehler.hidden = false; form.titel.focus(); return; }
      var knopf = form.querySelector('[type=submit]'); knopf.disabled = true;
      var q = aktuelleId ? sb.from('tao_beitraege').update(daten).eq('id', aktuelleId) : sb.from('tao_beitraege').insert(daten);
      q.then(function (r) {
        knopf.disabled = false;
        if (r.error) { fehler.textContent = 'Speichern ging nicht: ' + r.error.message; fehler.hidden = false; return; }
        dlg.close(); laden(sb);
      });
    });

    posts.addEventListener('click', function (e) {
      var k = e.target.closest('[data-kb]'); if (!k) return;
      var id = k.closest('.post').getAttribute('data-id');
      var b = beitraege.filter(function (x) { return x.id === id; })[0]; if (!b) return;
      if (k.getAttribute('data-kb') === 'bearbeiten') { oeffnen(b); return; }
      if (!confirm('Beitrag „' + b.titel + '“ wirklich löschen?\n\nDas kann nicht rückgängig gemacht werden.')) return;
      k.disabled = true;
      sb.from('tao_beitraege').delete().eq('id', id).then(function (r) {
        if (r.error) { alert('Löschen ging nicht: ' + r.error.message); k.disabled = false; return; }
        laden(sb);
      });
    });
  }
})();
