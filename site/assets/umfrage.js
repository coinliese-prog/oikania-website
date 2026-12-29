// Umfrage „1000 Stimmen. 1000 Möglichkeiten.“ (umfrage.html), SQL 20261229_umfrage-kids.sql
// Zuordnung: umfrage.html?ref=<Konto-ID> (sonst der gemerkte Empfehler aus werber.js).
// „Ja, ich möchte mehr erfahren“ führt nach dem Absenden zur Registrierung mit demselben Empfehler.
(function () {
  var c = window.OIKANIA_CONFIG || {};
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var KOPF = { apikey: c.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + c.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
  function rpc(name, body) {
    return fetch(c.SUPABASE_URL + '/rest/v1/rpc/' + name, { method: 'POST', headers: KOPF, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error((d && d.message) || 'Fehler'); return d; }); });
  }
  function $(id) { return document.getElementById(id); }

  // Wer hat eingeladen?
  var urlRef = '';
  try { urlRef = (new URLSearchParams(location.search).get('ref') || '').toLowerCase(); } catch (e) {}
  if (!UUID.test(urlRef)) urlRef = '';
  var werber = urlRef || (window.OIKANIA_WERBER && window.OIKANIA_WERBER()) || '';

  // Eigenes Konto (angemeldetes Mitglied) aus der gespeicherten Anmeldung
  var ich = '', token = '';
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (/^sb-.+-auth-token$/.test(k)) {
        var t = JSON.parse(localStorage.getItem(k) || 'null'), s = t && (t.currentSession || t);
        if (s && s.user && UUID.test(s.user.id)) { ich = s.user.id; token = s.access_token || ''; }
      }
    }
  } catch (e) {}

  if (werber && werber !== ich) {
    rpc('umfrage_einlader', { p_ref: werber }).then(function (d) {
      var p = Array.isArray(d) ? d[0] : d; if (!p || !p.anzeigename) return;
      $('einlader-name').textContent = p.anzeigename;
      var ava = $('einlader-ava');
      ava.textContent = p.anzeigename.trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
      if (p.foto && /^https:\/\//.test(p.foto)) { var img = new Image(); img.alt = ''; img.onload = function () { ava.textContent = ''; ava.appendChild(img); }; img.src = p.foto; }
      $('einlader').hidden = false;
      if (window.OIKANIA_WERBER_MERKEN) window.OIKANIA_WERBER_MERKEN(werber, p.anzeigename);
    }).catch(function () {});
  }

  var EINLADUNG = 'Hallo! 👋 Wir möchten Kindern gemeinsam eine wirklich bessere Zukunft ermöglichen, und dafür brauchen wir deine Sicht. Ob als Mutter oder Vater, Oma oder Opa, Lehrkraft, Erzieher*in, Trainer*in oder Nachbar*in: Du erlebst Kinder aus deiner ganz eigenen Rolle, und genau diese Erfahrung zählt. Nimm dir 3 Minuten und mach mit bei „1000 Stimmen. 1000 Möglichkeiten.“ von OIKANIA KIDS & CARE. Danke, dass du mithilfst! 💛';
  var basis = location.origin + location.pathname.replace(/[^/]*$/, '') + 'umfrage.html';
  var meinLink = ich ? basis + '?ref=' + ich : '';
  var teilenLink = meinLink || (werber ? basis + '?ref=' + werber : basis);

  // Mitglieder sehen ihren persönlichen Link und ihre Stimmen
  if (ich) {
    $('mein-url').value = meinLink;
    $('mein-link').hidden = false;
    $('mein-wa').href = 'https://wa.me/?text=' + encodeURIComponent(EINLADUNG + '\n\n' + meinLink);
    $('mein-kopieren').addEventListener('click', function () {
      var b = this;
      var text = EINLADUNG + '\n\n' + meinLink;
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).catch(function () {
        var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }).then(function () { b.textContent = 'Kopiert ✓'; setTimeout(function () { b.textContent = 'Einladung kopieren'; }, 2000); });
    });
    if (token) fetch(c.SUPABASE_URL + '/rest/v1/rpc/meine_umfrage_stimmen', { method: 'POST', body: '{}', headers: { apikey: c.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var z = Array.isArray(d) ? d[0] : d; if (!z) return;
        var n = Number(z.stimmen) || 0, j = Number(z.interessiert) || 0;
        $('mein-zahl').textContent = 'Bisher: ' + n + (n === 1 ? ' Stimme' : ' Stimmen') + (j ? ', davon ' + j + ' mit Interesse an OIKANIA.' : '.');
      }).catch(function () {});
  }

  // Formular
  var form = $('kc-form'), contact = $('contact'), adult = $('adult'), result = $('result'), fehler = $('error'), knopf = $('submit');
  function istJa() { var r = form.querySelector('[name="interesse"]:checked'); return !!r && r.value === 'ja'; }
  function istKind() { var r = form.querySelector('[name="perspektive"]:checked'); return !!r && r.value === 'Kinder und Jugendliche'; }
  function aktualisieren() {
    var ja = istJa(), kind = istKind();
    contact.hidden = !ja;
    $('parent-note').hidden = !kind;
    $('parent-confirm').hidden = !kind;
    adult.disabled = !(ja && kind);
    adult.required = ja && kind;
    if (!ja || !kind) adult.checked = false;
    knopf.textContent = ja ? 'Stimme abgeben und weiter zur Registrierung' : 'Meine Stimme beitragen';
  }
  form.addEventListener('change', aktualisieren);
  aktualisieren();

  function registrierLink() {
    return 'login.html?registrieren&stufe=community' + (werber ? '&ref=' + encodeURIComponent(werber) : '');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    fehler.hidden = true;
    if (!form.reportValidity()) return;
    var d = new FormData(form);
    if (d.get('webseite')) return; // Spam-Falle
    if (!c.SUPABASE_URL) { fehler.textContent = 'Die Umfrage ist gerade nicht erreichbar.'; fehler.hidden = false; return; }
    var ja = istJa();
    knopf.disabled = true;
    rpc('umfrage_absenden', {
      p_perspektive: d.get('perspektive'),
      p_herausforderung: d.get('herausforderung'),
      p_unterstuetzung: d.get('unterstuetzung') || null,
      p_ressourcen: d.getAll('ressourcen'),
      p_herzenswunsch: d.get('herzenswunsch') || null,
      p_interesse: ja,
      p_ref: werber || null
    }).then(function () {
      try { localStorage.setItem('oik_umfrage_kids', String(Date.now())); } catch (e) {}
      $('result-title').textContent = 'Danke für deine Stimme!';
      $('result-copy').textContent = ja
        ? 'Deine Antworten sind gespeichert. Gleich geht es weiter zur kostenlosen Registrierung.'
        : 'Deine Antworten sind gespeichert. Lade gern drei Menschen ein, deren Stimme auch gehört werden sollte.';
      var w = $('weiter'); w.href = registrierLink(); w.hidden = !ja;
      form.hidden = true;
      result.hidden = false;
      result.focus();
      if (ja) setTimeout(function () { location.href = registrierLink(); }, 2500);
    }).catch(function (err) {
      fehler.textContent = 'Die Übermittlung ist fehlgeschlagen' + (err && err.message && !/fetch/i.test(err.message) ? ': ' + err.message : '. Bitte versuche es später erneut.');
      fehler.hidden = false;
    }).then(function () { knopf.disabled = false; });
  });

  $('share').addEventListener('click', function () {
    var status = $('share-status');
    var text = EINLADUNG;
    var teilen = navigator.share ? navigator.share({ title: 'OIKANIA Kids & Care', text: text, url: teilenLink })
      : navigator.clipboard.writeText(text + '\n\n' + teilenLink).then(function () { status.textContent = 'Einladung wurde kopiert.'; });
    teilen.catch(function () { status.textContent = 'Teilen wurde abgebrochen oder ist nicht möglich.'; });
  });
})();
