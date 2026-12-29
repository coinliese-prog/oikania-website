// Verwaltung: Auswertung der Umfrage „1000 Stimmen. 1000 Möglichkeiten.“ (umfrage.html)
// RPCs admin_umfrage_antworten / admin_umfrage_loeschen (SQL 20261229_umfrage-kids.sql). Ohne SQL bleibt der Kasten unsichtbar.
(function () {
  var daten = [], offen = false, filterWerber = '';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (z) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]; }); }
  function zaehlen(liste, fn) {
    var m = {}; liste.forEach(function (a) { [].concat(fn(a)).forEach(function (k) { if (k) m[k] = (m[k] || 0) + 1; }); });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  }
  function balken(titel, paare, gesamt) {
    if (!paare.length) return '';
    return '<div class="um-block"><h3>' + esc(titel) + '</h3>' + paare.map(function (p) {
      var pz = gesamt ? Math.round(p[1] / gesamt * 100) : 0;
      return '<div class="um-zeile"><span>' + esc(p[0]) + '</span><b>' + p[1] + '</b><i style="--w:' + pz + '%"></i></div>';
    }).join('') + '</div>';
  }
  function csv() {
    var kopf = ['Datum', 'Perspektive', 'Größte Herausforderung', 'Gewünschte Unterstützung', 'Was ich teilen kann', 'Herzenswunsch', 'Mehr erfahren', 'Eingeladen von'];
    var zeilen = daten.map(function (a) {
      return [new Date(a.erstellt_am).toLocaleString('de-DE'), a.perspektive, a.herausforderung, a.unterstuetzung, (a.ressourcen || []).join(', '), a.herzenswunsch, a.interesse ? 'ja' : 'nein', a.werber_name || ''];
    });
    var text = [kopf].concat(zeilen).map(function (z) { return z.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
    a.download = 'umfrage-kids-care-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function zeigen() {
    var box = document.getElementById('admUmfrage'); if (!box) return;
    var n = daten.length, ja = daten.filter(function (a) { return a.interesse; }).length;
    var zugeordnet = daten.filter(function (a) { return a.werber; }).length;
    var liste = filterWerber ? daten.filter(function (a) { return (a.werber || 'ohne') === filterWerber; }) : daten;
    var werberPaare = zaehlen(daten, function (a) { return a.werber_name || (a.werber ? 'Unbekanntes Konto' : 'Ohne Empfehler'); });
    var werberIds = {}; daten.forEach(function (a) { werberIds[a.werber_name || (a.werber ? 'Unbekanntes Konto' : 'Ohne Empfehler')] = a.werber || 'ohne'; });
    box.innerHTML =
      '<div class="eyebrow">KIDS &amp; CARE</div><h2>Umfrage „1000 Stimmen. 1000 Möglichkeiten.“</h2>' +
      '<p>Antworten von <a href="umfrage.html" target="_blank" rel="noopener">umfrage.html</a>. Jedes Mitglied teilt seinen eigenen Link (umfrage.html?ref=Konto-ID, angemeldet steht er oben auf der Umfrage-Seite). So wird jede Stimme dem Mitglied zugeordnet.</p>' +
      '<div class="adm-zahlen">' +
      '<div class="adm-zahl"><b>' + n + '</b><span>Stimmen</span></div>' +
      '<div class="adm-zahl"><b>' + ja + '</b><span>wollen mehr erfahren</span></div>' +
      '<div class="adm-zahl"><b>' + zugeordnet + '</b><span>einem Mitglied zugeordnet</span></div></div>' +
      (n ? '<div class="um-raster">' +
        balken('Perspektive', zaehlen(daten, function (a) { return a.perspektive; }), n) +
        balken('Was ich teilen kann', zaehlen(daten, function (a) { return a.ressourcen || []; }), n) +
        balken('Eingeladen von', werberPaare, n) + '</div>' +
        '<div class="um-werkzeug"><button class="btn small" type="button" id="umOffen">' + (offen ? 'Antworten ausblenden' : 'Alle Antworten lesen') + '</button>' +
        '<button class="btn small" type="button" id="umCsv">Als Tabelle herunterladen (CSV)</button>' +
        (offen ? '<select id="umWerber"><option value="">Alle Empfehler</option>' + werberPaare.map(function (p) { var id = werberIds[p[0]]; return '<option value="' + esc(id) + '"' + (id === filterWerber ? ' selected' : '') + '>' + esc(p[0]) + ' (' + p[1] + ')</option>'; }).join('') + '</select>' : '') + '</div>' +
        (offen ? '<div class="um-liste">' + liste.map(function (a) {
          return '<article class="um-antwort"><div class="um-kopf"><b>' + esc(a.perspektive) + '</b><span>' + esc(new Date(a.erstellt_am).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })) + '</span>' +
            (a.interesse ? '<span class="adm-marke gut">will mehr erfahren</span>' : '') +
            '<span class="adm-marke">' + esc(a.werber_name ? 'über ' + a.werber_name : 'ohne Empfehler') + '</span>' +
            '<button class="um-weg" type="button" data-um-weg="' + esc(a.id) + '" title="Antwort löschen">Löschen</button></div>' +
            '<dl><dt>1. Größte Herausforderung</dt><dd>' + esc(a.herausforderung) + '</dd>' +
            (a.unterstuetzung ? '<dt>2. Gewünschte Unterstützung</dt><dd>' + esc(a.unterstuetzung) + '</dd>' : '') +
            ((a.ressourcen || []).length ? '<dt>3. Kann teilen</dt><dd>' + esc(a.ressourcen.join(', ')) + '</dd>' : '') +
            (a.herzenswunsch ? '<dt>4. Herzenswunsch</dt><dd>' + esc(a.herzenswunsch) + '</dd>' : '') + '</dl></article>';
        }).join('') + '</div>' : '')
        : '<p class="um-leer">Noch keine Antworten. Sobald jemand die Umfrage ausfüllt, erscheint die Auswertung hier.</p>');
    box.hidden = false;
    var b;
    if ((b = document.getElementById('umOffen'))) b.onclick = function () { offen = !offen; zeigen(); };
    if ((b = document.getElementById('umCsv'))) b.onclick = csv;
    if ((b = document.getElementById('umWerber'))) b.onchange = function () { filterWerber = this.value; zeigen(); };
    box.querySelectorAll('[data-um-weg]').forEach(function (k) {
      k.onclick = async function () {
        if (!confirm('Diese Antwort endgültig löschen? (z. B. bei Spam)')) return;
        var r = await sb.rpc('admin_umfrage_loeschen', { p_id: k.getAttribute('data-um-weg') });
        if (r.error) { alert('Löschen ging nicht: ' + r.error.message); return; }
        window.umfrageLaden();
      };
    });
  }
  window.umfrageLaden = async function () {
    if (typeof sb === 'undefined' || !sb) return;
    if (!document.getElementById('um-stil')) {
      var st = document.createElement('style'); st.id = 'um-stil';
      st.textContent = '.um-raster{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:16px 0}' +
        '.um-block h3{font-size:15px;margin:0 0 8px}.um-zeile{position:relative;display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:5px 8px;border-radius:6px;overflow:hidden;margin-bottom:4px;background:var(--surface-2,#f3f7f4)}' +
        '.um-zeile span,.um-zeile b{position:relative;z-index:1}.um-zeile i{position:absolute;inset:0 auto 0 0;width:var(--w);background:rgba(185,130,44,.22)}' +
        '.um-werkzeug{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.um-werkzeug select{padding:7px 10px;border-radius:8px}' +
        '.um-liste{display:grid;gap:10px;margin-top:10px;max-height:70vh;overflow:auto}.um-antwort{border:1px solid var(--line);border-radius:12px;padding:12px 14px}' +
        '.um-kopf{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px;margin-bottom:6px}.um-kopf span:first-of-type{color:var(--muted)}' +
        '.um-weg{margin-left:auto;font-size:12px;border:1px solid rgba(192,57,43,.4);color:#9b2c20;background:transparent;border-radius:999px;padding:3px 10px;cursor:pointer}' +
        '.um-antwort dl{margin:0;font-size:14px}.um-antwort dt{font-weight:600;margin-top:6px}.um-antwort dd{margin:2px 0 0;white-space:pre-wrap}.um-leer{color:var(--muted)}';
      document.head.appendChild(st);
    }
    var r = await sb.rpc('admin_umfrage_antworten');
    if (r.error || !Array.isArray(r.data)) return;
    daten = r.data; zeigen();
  };
})();
