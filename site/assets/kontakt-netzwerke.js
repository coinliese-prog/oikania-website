// Telegram, Instagram, Facebook und TikTok in „Mein Profil“ (Spalten in public.profiles, SQL 20261117_kontakt-netzwerke.sql).
// Seit 20.11.2026 auch „Termin buchen“ (Spalte termin_url, SQL 20261120_termin-buchen.sql).
// profile.js bleibt unverändert: Dieses Skript lädt die Felder selbst und speichert sie nach „Profil speichern“ mit.
// Außerdem stellt es OikNetzwerke.link() bereit, damit members.js aus @name oder Link einen klickbaren Link macht.
(function () {
  var FELDER = ['telegram', 'instagram', 'facebook', 'tiktok'];
  var BASIS = { telegram: 'https://t.me/', instagram: 'https://www.instagram.com/', facebook: 'https://www.facebook.com/', tiktok: 'https://www.tiktok.com/@' };

  function link(art, wert) {
    var v = String(wert || '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    if (/^(www\.|t\.me\/|instagram\.com|facebook\.com|fb\.com|tiktok\.com)/i.test(v)) return 'https://' + v.replace(/^\/+/, '');
    return BASIS[art] + encodeURIComponent(v.replace(/^@/, ''));
  }
  // Buchungslink (Calendly, Google Kalender o. ä.): ohne http(s) wird https:// ergänzt
  function terminLink(wert) {
    var v = String(wert || '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    if (/^[a-z]+:/i.test(v)) return ''; // nur Web-Links zulassen
    return 'https://' + v.replace(/^\/+/, '');
  }
  window.OikNetzwerke = { FELDER: FELDER, link: link, terminLink: terminLink,
    NAMEN: { telegram: 'Telegram', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' } };

  // Ab hier nur in „Mein Profil“
  if (!document.getElementById('kontakt') || !document.getElementById('telegram')) return;
  function client() { return window.sb || (typeof sb !== 'undefined' ? sb : null); }
  function hinweis(t) { if (typeof window.toast === 'function') window.toast(t); }
  var spaltenFehlen = false;
  // Profilfeld-ID → Spalte in public.profiles
  var SPALTEN = { telegram: 'telegram', instagram: 'instagram', facebook: 'facebook', tiktok: 'tiktok', terminUrl: 'termin_url' };
  var IDS = Object.keys(SPALTEN);
  var FEHLT = /telegram|instagram|facebook|tiktok|termin_url|column/i;

  async function laden() {
    var c = client(); if (!c) return;
    var s = await c.auth.getSession(); var sitzung = s && s.data && s.data.session; if (!sitzung) return;
    var r = await c.from('profiles').select(IDS.map(function (i) { return SPALTEN[i]; }).join(',')).eq('id', sitzung.user.id).maybeSingle();
    if (r.error) { // termin_url evtl. noch nicht angelegt: Netzwerke trotzdem laden
      spaltenFehlen = FEHLT.test(r.error.message || '');
      r = await c.from('profiles').select(FELDER.join(',')).eq('id', sitzung.user.id).maybeSingle();
      if (r.error) return;
    }
    var p = r.data || {};
    IDS.forEach(function (i) { var el = document.getElementById(i); if (el && !el.value) el.value = p[SPALTEN[i]] || ''; });
  }

  async function speichern() {
    var c = client(); if (!c) return;
    var s = await c.auth.getSession(); var sitzung = s && s.data && s.data.session; if (!sitzung) return;
    var d = {};
    IDS.forEach(function (i) { var el = document.getElementById(i); if (el) d[SPALTEN[i]] = el.value.trim() || null; });
    if (d.termin_url) {
      var t = terminLink(d.termin_url);
      if (!t) { hinweis('Bitte bei „Termin buchen“ einen Web-Link eintragen (https://…).'); d.termin_url = null; }
      else { d.termin_url = t; var feld = document.getElementById('terminUrl'); if (feld) feld.value = t; }
    }
    var r = await c.from('profiles').update(d).eq('id', sitzung.user.id);
    if (r.error) {
      var fehlt = FEHLT.test(r.error.message || '');
      if (fehlt && Object.keys(d).every(function (k) { return !d[k]; })) return; // nichts eingetragen, kein Hinweis nötig
      hinweis(fehlt ? 'Soziale Netzwerke bzw. „Termin buchen“ können noch nicht gespeichert werden. Bitte OIKANIA kurz Bescheid geben.' : 'Kontaktfelder konnten nicht gespeichert werden: ' + r.error.message);
    }
  }

  function einhaken() {
    if (typeof window.saveProfile !== 'function' || window.saveProfile.__netzwerke) return;
    var original = window.saveProfile;
    var neu = async function () {
      var ergebnis = await original.apply(this, arguments);
      await speichern();
      return ergebnis;
    };
    neu.__netzwerke = true;
    window.saveProfile = neu;
  }

  function start() { einhaken(); setTimeout(laden, 300); setTimeout(laden, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
