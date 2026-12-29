// OIKANIA: „Deine Kontakt-Vorschläge“ in Mein Profil (KI-Matching, täglich morgens neu)
// Daten: RPC meine_kontaktvorschlaege() (supabase/20261229_kontakt-matching.sql).
// Fehlt die Funktion in der Datenbank, bleibt der Bereich ausgeblendet.
(function () {
  'use strict';

  var CSS = '' +
        '.kv-kopf{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:16px}' +
    '.kv-kopf h2{margin:4px 0 6px}' +
    '.kv-kopf p{margin:0;color:var(--muted,#5b607e);font-size:14.5px}' +
    '.kv-ki{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#b9822c}' +
    '.kv-liste{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}' +
    '@media(max-width:900px){.kv-liste{grid-template-columns:1fr}}' +
    '.kv-karte{position:relative;display:flex;flex-direction:column;gap:10px;padding:18px;border:1px solid #e3e5ef;border-radius:18px;background:linear-gradient(180deg,#fff, #fbf8f1)}' +
    '.kv-oben{display:flex;align-items:center;gap:12px}' +
    '.kv-bild{flex:none;width:52px;height:52px;border-radius:50%;background:#1a1f41 center/cover;color:#fff;display:grid;place-items:center;font-weight:700;font-size:17px}' +
    '.kv-name{font-weight:700;color:#1a1f41;line-height:1.25}' +
    '.kv-rolle{font-size:13px;color:var(--muted,#5b607e);line-height:1.3}' +
    '.kv-passt{display:flex;align-items:center;gap:10px}' +
    '.kv-ring{--p:0;flex:none;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#b9822c calc(var(--p)*1%),#eee6d6 0)}' +
    '.kv-ring b{width:46px;height:46px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:15px;color:#1a1f41}' +
    '.kv-passt span{font-size:13.5px;line-height:1.35;color:#1a1f41}' +
    '.kv-grund{margin:0;font-size:14px;line-height:1.5;color:#3d4263;flex:1}' +
    '.kv-karte .btn{align-self:flex-start}' +
    '.kv-leer{padding:18px;border:1px dashed #d8dbe8;border-radius:16px;color:#3d4263;font-size:14.5px;line-height:1.55}';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function initialen(name) {
    return String(name || 'O').trim().split(/\s+/).map(function (w) { return w[0] || ''; }).join('').slice(0, 2).toUpperCase();
  }

  function sicherBild(url) {
    return /^https:\/\//i.test(url || '') ? 'url("' + String(url).replace(/"/g, '%22') + '")' : '';
  }

  function datumText(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var heute = new Date();
    if (d.toDateString() === heute.toDateString()) return 'heute';
    return 'am ' + d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  }

  function karte(v) {
    var k = el('article', 'kv-karte');
    var oben = el('div', 'kv-oben');
    var bild = el('div', 'kv-bild');
    var b = sicherBild(v.avatar_url);
    if (b) bild.style.backgroundImage = b; else bild.textContent = initialen(v.full_name);
    bild.setAttribute('aria-hidden', 'true');
    var wer = el('div');
    wer.appendChild(el('div', 'kv-name', v.full_name || 'Mitglied'));
    var rolle = [v.role, v.company].filter(Boolean).join(' · ');
    if (rolle) wer.appendChild(el('div', 'kv-rolle', rolle));
    oben.appendChild(bild); oben.appendChild(wer);
    k.appendChild(oben);

    var p = Math.max(0, Math.min(100, Number(v.prozent) || 0));
    var passt = el('div', 'kv-passt');
    var ring = el('div', 'kv-ring');
    ring.style.setProperty('--p', p);
    ring.appendChild(el('b', null, p + ' %'));
    passt.appendChild(ring);
    passt.appendChild(el('span', null, 'passt zu ' + p + ' % zu deinem „Ich biete“ und „Ich suche“'));
    k.appendChild(passt);

    if (v.grund) k.appendChild(el('p', 'kv-grund', v.grund));
    var a = el('a', 'btn primary small', 'Profil ansehen →');
    a.href = 'mitglieder.html?p=' + encodeURIComponent(v.partner);
    k.appendChild(a);
    return k;
  }

  async function start() {
    var client = window.sb || (typeof sb !== 'undefined' ? sb : null);
    var bereich = document.getElementById('kontaktvorschlaege');
    if (!client || !client.auth || !bereich) return;
    var s = await client.auth.getSession();
    if (!s || !s.data || !s.data.session) return;

    var r;
    try { r = await client.rpc('meine_kontaktvorschlaege'); } catch (e) { return; }
    if (r.error) return; // Funktion fehlt (SQL noch nicht ausgeführt) oder anderer Fehler: Bereich bleibt aus

    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var liste = bereich.querySelector('.kv-liste');
    var info = bereich.querySelector('.kv-stand');
    var daten = r.data || [];
    liste.textContent = '';
    if (daten.length) {
      daten.forEach(function (v) { liste.appendChild(karte(v)); });
      var wann = datumText(daten[0].erstellt_am);
      if (info && wann) info.textContent = 'Ausgewählt ' + wann + ' von der OIKANIA-KI. Jeden Morgen gibt es neue Vorschläge.';
    } else {
      liste.style.display = 'block';
      var leer = el('div', 'kv-leer');
      leer.textContent = 'Deine ersten Kontakt-Vorschläge bekommst du am nächsten Morgen. Wichtig dafür: Fülle im Vernetzungsprofil „Ich biete“ und „Ich suche“ möglichst konkret aus, dann findet die KI die Menschen, die wirklich zu dir passen.';
      var link = el('a', null, ' Zum Vernetzungsprofil →');
      link.href = '#vernetzung';
      leer.appendChild(link);
      liste.appendChild(leer);
    }
    bereich.style.display = '';
    var menue = document.querySelector('.side-menu a[href="#kontaktvorschlaege"]');
    if (menue) menue.style.display = '';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
