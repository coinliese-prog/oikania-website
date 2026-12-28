// „Meine Angebote“ in Mein Profil: Angebotskarten mit Bild, Art, Themenfeld, Preis, Vorteil und Live-Vorschau.
// Ersetzt den bisherigen Angebots-Editor aus profile.js. profile.js bleibt unverändert; ihre Schreibzugriffe
// auf die Tabelle offers werden abgefangen, damit „Profil speichern“ die neuen Angebotskarten nicht überschreibt.
(function () {
  var A = window.OikAngebote, sb = window.sb;
  var bereich = document.getElementById("angebote");
  if (!A || !sb || !bereich) return;
  var BESITZER = "profile_id"; // Spalte in offers, die auf das Profil zeigt (wird beim Laden geprüft)
  var KANDIDATEN = ["profile_id", "user_id", "owner_id", "member_id"];
  var BUCKET = "visitenkarten";
  var esc = A.esc;

  // 1) Schreibzugriffe von profile.js auf offers neutralisieren (Lesen bleibt erlaubt)
  var echtFrom = sb.from.bind(sb);
  function leer() {
    var ergebnis = Promise.resolve({ data: [], error: null, count: 0, status: 200 });
    var p = new Proxy(function () {}, {
      get: function (_, k) { if (k === "then") return ergebnis.then.bind(ergebnis); if (k === "catch") return ergebnis.catch.bind(ergebnis); if (k === "finally") return ergebnis.finally.bind(ergebnis); return function () { return p; }; },
      apply: function () { return p; }
    });
    return p;
  }
  sb.from = function (t) {
    var q = echtFrom(t);
    if (t !== "offers") return q;
    return new Proxy(q, { get: function (ziel, k) {
      if (k === "insert" || k === "upsert" || k === "update" || k === "delete") return function () { return leer(); };
      var v = ziel[k]; return typeof v === "function" ? v.bind(ziel) : v;
    } });
  };

  // 2) Oberfläche aufbauen; der alte Editor bleibt versteckt bestehen, damit profile.js nicht auf Fehler läuft
  bereich.innerHTML = '<h2>Meine Angebote</h2><p>Produkte, Leistungen, Veranstaltungen oder Kooperationen. Jedes Angebot erscheint als Karte in deinem Profil und auf der Seite <a href="angebote.html">Angebote</a>. Änderungen speicherst du direkt am Angebot.</p>' +
    '<div id="angListe" class="ang-ed-list"><div class="help">Angebote werden geladen …</div></div>' +
    '<button class="btn small" type="button" id="angNeu" style="margin-top:12px">+ Angebot hinzufügen</button>' +
    '<div id="offerEditor" hidden></div>';
  var liste = document.getElementById("angListe");
  var uid = null, eintraege = [], offen = null, zaehler = 0;

  function fehlertext(e) {
    var m = String((e && e.message) || e || "");
    if (/image_url|price_text|cta_label|perk|kind|field/.test(m) && /column|schema/i.test(m)) return "Die neuen Angebotsfelder fehlen noch. Bitte die Datei 20261112_angebote.sql in Supabase ausführen.";
    if (/bucket not found/i.test(m)) return "Der Bildspeicher fehlt noch. Bitte die Datei 20261019_visitenkarten.sql in Supabase ausführen.";
    if (/unlesbar/.test(m)) return "Dieses Bild kann dein Browser nicht lesen. Bitte als JPG oder PNG speichern.";
    return "Speichern fehlgeschlagen: " + m;
  }
  function verkleinern(f) {
    return new Promise(function (ok, fehler) {
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () {
        var faktor = Math.min(1, 1200 / img.naturalWidth), c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * faktor); c.height = Math.round(img.naturalHeight * faktor);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : fehler(new Error("unlesbar")); }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); fehler(new Error("unlesbar")); };
      img.src = url;
    });
  }
  function optionen(werte, gewaehlt, leerText) {
    return '<option value="">' + esc(leerText) + "</option>" + werte.map(function (w) { return '<option' + (w === gewaehlt ? " selected" : "") + ">" + esc(w) + "</option>"; }).join("");
  }
  function vorschauMitglied() { return { id: uid, full_name: (document.getElementById("fullName") || {}).value || "", primary_topic: (document.getElementById("topic") || {}).value || "" }; }

  function zeichnen() {
    if (!eintraege.length) { liste.innerHTML = '<div class="help">Noch keine Angebote. Leg dein erstes Angebot an, es erscheint dann als Karte in deinem Profil.</div>'; return; }
    liste.innerHTML = eintraege.map(function (o, i) {
      var b = A.sichereUrl(o.image_url) ? "background-image:url('" + o.image_url + "')" : "";
      var kl = b ? "" : (A.KLASSE[A.feld(o, vorschauMitglied())] || "ang-c-wirtschaft");
      var auf = offen === o._k;
      return '<div class="ang-ed-item" data-k="' + o._k + '"><div class="ang-ed-head" data-aktion="auf"><span class="ang-ed-thumb ' + kl + '" style="' + b + '"></span>' +
        '<span class="ang-ed-title">' + esc(o.title || "Neues Angebot") + (o.id ? "" : ' <span class="ang-ed-hint">(noch nicht gespeichert)</span>') + "</span>" +
        '<span class="ang-ed-btns"><button type="button" data-aktion="hoch" title="Nach oben"' + (i === 0 || !o.id ? " disabled" : "") + '>↑</button><button type="button" data-aktion="runter" title="Nach unten"' + (i === eintraege.length - 1 || !o.id || !eintraege[i + 1].id ? " disabled" : "") + '>↓</button><button type="button" data-aktion="auf" title="Bearbeiten">' + (auf ? "▴" : "✎") + "</button></span></div>" +
        (auf ? formular(o) : "") + "</div>";
    }).join("");
    if (offen) vorschau(offen);
  }
  function formular(o) {
    return '<div class="ang-ed-body"><div class="ang-ed-form">' +
      '<div><label>Titel *</label><input data-f="title" maxlength="80" value="' + esc(o.title) + '"></div>' +
      '<div><label>Kurzbeschreibung <span class="ang-ed-hint">erscheint auf der Karte, gut sind 2 bis 3 Sätze</span></label><textarea data-f="description" maxlength="600">' + esc(o.description) + "</textarea></div>" +
      '<div class="ang-ed-row"><div><label>Art</label><select data-f="kind">' + optionen(A.ARTEN, o.kind, "Bitte wählen") + '</select></div><div><label>Themenfeld</label><select data-f="field">' + optionen(A.FELDER, o.field, "Wie mein Profil") + "</select></div></div>" +
      '<div class="ang-ed-row"><div><label>Preis <span class="ang-ed-hint">z. B. „ab 49 €“, „auf Anfrage“</span></label><input data-f="price_text" maxlength="40" value="' + esc(o.price_text) + '"></div><div><label>Button-Text</label><input data-f="cta_label" maxlength="24" placeholder="Angebot ansehen" value="' + esc(o.cta_label) + '"></div></div>' +
      '<div><label>Mitgliedervorteil <span class="ang-ed-hint">optional, z. B. „10 % für OIKANIA-Mitglieder“</span></label><input data-f="perk" maxlength="80" value="' + esc(o.perk) + '"></div>' +
      '<div><label>Link zum Angebot <span class="ang-ed-hint">für den Button, z. B. Buchungsseite</span></label><input data-f="url" type="url" placeholder="https://" value="' + esc(o.url) + '"></div>' +
      '<div><label>Bild <span class="ang-ed-hint">Querformat 16:9, wird automatisch verkleinert</span></label><input type="file" accept="image/*" data-aktion="bild">' +
      (o.image_url ? ' <button type="button" class="btn small" data-aktion="bildweg" style="margin-top:6px">Bild entfernen</button>' : "") + "</div>" +
      '<div class="ang-ed-actions"><button type="button" class="btn primary small" data-aktion="speichern">Angebot speichern</button><button type="button" class="btn small" data-aktion="loeschen">' + (o.id ? "Löschen" : "Verwerfen") + '</button><span class="ang-ed-status" data-status></span></div>' +
      '</div><div class="ang-ed-prev"><div class="eyebrow" style="font-size:11px">Vorschau</div><div data-vorschau></div></div></div>';
  }
  function element(k) { return liste.querySelector('.ang-ed-item[data-k="' + k + '"]'); }
  function eintrag(k) { for (var i = 0; i < eintraege.length; i++) if (eintraege[i]._k === k) return eintraege[i]; return null; }
  function status(k, text, art) { var e = element(k); var s = e && e.querySelector("[data-status]"); if (s) { s.textContent = text; s.className = "ang-ed-status " + (art || ""); } }
  function uebernehmen(k) {
    var o = eintrag(k), e = element(k); if (!o || !e) return;
    e.querySelectorAll("[data-f]").forEach(function (f) { o[f.dataset.f] = f.value.trim(); });
  }
  function vorschau(k) {
    var o = eintrag(k), e = element(k); if (!o || !e) return;
    var ziel = e.querySelector("[data-vorschau]"); if (ziel) ziel.innerHTML = A.karte(o, vorschauMitglied(), { who: true });
    var t = e.querySelector(".ang-ed-title"); if (t) t.firstChild.textContent = o.title || "Neues Angebot";
  }
  function datensatz(o) {
    return { title: o.title, description: o.description || null, url: o.url || null, kind: o.kind || null, field: o.field || null,
      price_text: o.price_text || null, perk: o.perk || null, cta_label: o.cta_label || null, image_url: o.image_url || null };
  }
  async function speichern(k) {
    uebernehmen(k);
    var o = eintrag(k);
    if (!o.title) { status(k, "Bitte gib einen Titel ein.", "err"); return; }
    if (o.url && !/^https?:\/\//i.test(o.url)) o.url = "https://" + o.url;
    status(k, "Wird gespeichert …");
    var r;
    if (o.id) r = await echtFrom("offers").update(datensatz(o)).eq("id", o.id).select().single();
    else {
      var d = datensatz(o); d[BESITZER] = uid; d.sort_order = eintraege.indexOf(o);
      r = await echtFrom("offers").insert(d).select().single();
    }
    if (r.error) { status(k, fehlertext(r.error), "err"); return; }
    Object.assign(o, r.data);
    zeichnen(); status(k, "✓ Gespeichert. So erscheint das Angebot jetzt im Mitgliederverzeichnis.", "ok");
  }
  async function loeschen(k, knopf) {
    var o = eintrag(k);
    if (o.id && knopf.dataset.sicher !== "1") { knopf.dataset.sicher = "1"; knopf.textContent = "Wirklich löschen?"; return; }
    if (o.id) {
      var r = await echtFrom("offers").delete().eq("id", o.id);
      if (r.error) { status(k, fehlertext(r.error), "err"); return; }
      bildEntfernen(o.image_url);
    }
    eintraege = eintraege.filter(function (x) { return x !== o; }); offen = null; zeichnen();
  }
  function bildPfad(url) { var m = String(url || "").match(new RegExp("/" + BUCKET + "/(" + uid + "/angebot-[^?]+)")); return m ? m[1] : null; }
  function bildEntfernen(url) { var p = bildPfad(url); if (p) sb.storage.from(BUCKET).remove([p]).catch(function () {}); }
  async function bildHochladen(k, datei) {
    uebernehmen(k);
    var o = eintrag(k); status(k, "Bild wird hochgeladen …");
    try {
      var blob = await verkleinern(datei);
      var pfad = uid + "/angebot-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + ".jpg";
      var r = await sb.storage.from(BUCKET).upload(pfad, blob, { upsert: true, contentType: "image/jpeg" });
      if (r.error) throw r.error;
      var alt = o.image_url;
      o.image_url = sb.storage.from(BUCKET).getPublicUrl(pfad).data.publicUrl;
      zeichnen();
      if (o.id) { await speichern(k); bildEntfernen(alt); } else status(k, "Bild bereit. Jetzt „Angebot speichern“ klicken.", "ok");
    } catch (e) { console.error(e); status(k, fehlertext(e), "err"); }
  }
  async function verschieben(k, richtung) {
    var i = eintraege.findIndex(function (x) { return x._k === k; }), j = i + richtung;
    if (j < 0 || j >= eintraege.length || !eintraege[j].id) return;
    var t = eintraege[i]; eintraege[i] = eintraege[j]; eintraege[j] = t; zeichnen();
    var fehler = null;
    for (var n = 0; n < eintraege.length; n++) {
      if (!eintraege[n].id || eintraege[n].sort_order === n) continue;
      var r = await echtFrom("offers").update({ sort_order: n }).eq("id", eintraege[n].id);
      if (r.error) fehler = r.error; else eintraege[n].sort_order = n;
    }
    if (fehler) alert("Reihenfolge konnte nicht gespeichert werden: " + fehler.message);
  }

  liste.addEventListener("click", function (e) {
    var item = e.target.closest(".ang-ed-item"); if (!item) return;
    var k = Number(item.dataset.k), a = e.target.closest("[data-aktion]"); if (!a) return;
    var akt = a.dataset.aktion;
    if (akt === "auf") { if (offen && offen !== k) uebernehmen(offen); offen = offen === k ? null : k; zeichnen(); }
    else if (akt === "hoch" || akt === "runter") { e.stopPropagation(); verschieben(k, akt === "hoch" ? -1 : 1); }
    else if (akt === "speichern") speichern(k);
    else if (akt === "loeschen") loeschen(k, a);
    else if (akt === "bildweg") { uebernehmen(k); var o = eintrag(k), alt = o.image_url; o.image_url = ""; zeichnen(); if (o.id) speichern(k).then(function () { bildEntfernen(alt); }); }
  });
  liste.addEventListener("input", function (e) { var item = e.target.closest(".ang-ed-item"); if (item && e.target.dataset.f) { uebernehmen(Number(item.dataset.k)); vorschau(Number(item.dataset.k)); } });
  liste.addEventListener("change", function (e) {
    var item = e.target.closest(".ang-ed-item"); if (!item) return;
    if (e.target.dataset.aktion === "bild" && e.target.files && e.target.files[0]) bildHochladen(Number(item.dataset.k), e.target.files[0]);
    else if (e.target.dataset.f) { uebernehmen(Number(item.dataset.k)); vorschau(Number(item.dataset.k)); }
  });
  document.getElementById("angNeu").addEventListener("click", function () {
    if (!uid) { alert("Bitte melde dich zuerst an."); return; }
    if (offen) uebernehmen(offen);
    var o = { _k: ++zaehler, title: "", description: "", url: "" };
    eintraege.push(o); offen = o._k; zeichnen();
    var e = element(o._k); if (e) { e.scrollIntoView({ behavior: "smooth", block: "center" }); var t = e.querySelector('[data-f="title"]'); if (t) t.focus(); }
  });

  (async function laden() {
    var s = (await sb.auth.getSession()).data.session;
    if (!s) { liste.innerHTML = '<div class="help">Bitte melde dich an, um deine Angebote zu bearbeiten.</div>'; return; }
    uid = s.user.id;
    var r;
    for (var i = 0; i < KANDIDATEN.length; i++) {
      r = await echtFrom("offers").select("*").eq(KANDIDATEN[i], uid).order("sort_order", { ascending: true });
      if (!r.error) { BESITZER = KANDIDATEN[i]; break; }
      if (!/column|does not exist|schema cache/i.test(r.error.message || "")) break;
    }
    if (r.error) { liste.innerHTML = '<div class="help">' + esc(fehlertext(r.error)) + "</div>"; return; }
    eintraege = (r.data || []).map(function (o) { o._k = ++zaehler; return o; });
    zeichnen();
  })().catch(function (e) { console.error(e); liste.innerHTML = '<div class="help">Angebote konnten nicht geladen werden.</div>'; });
})();
