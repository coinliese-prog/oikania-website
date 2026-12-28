// Seite „Angebote“: alle Angebote öffentlicher Mitgliedsprofile als Karten, mit Filter nach Themenfeld, Art und Vorteil.
(function () {
  var A = window.OikAngebote, grid = document.getElementById("angGrid");
  var aktiv = "Alle", alle = [];
  function filterLeiste() {
    var el = document.getElementById("filters");
    el.innerHTML = ["Alle"].concat(A.FELDER).map(function (x) { return '<button class="filter ' + (x === aktiv ? "active" : "") + '" data-filter="' + A.esc(x) + '">' + A.esc(x) + "</button>"; }).join("");
    el.querySelectorAll(".filter").forEach(function (b) { b.onclick = function () { aktiv = b.dataset.filter; filterLeiste(); zeichnen(); }; });
  }
  function zeichnen() {
    var q = (document.getElementById("search").value || "").toLowerCase().trim(), art = document.getElementById("fArt").value, vorteil = document.getElementById("fVorteil").checked;
    var l = alle.filter(function (x) {
      var o = x.o, m = x.m;
      if (aktiv !== "Alle" && A.feld(o, m) !== aktiv) return false;
      if (art && o.kind !== art) return false;
      if (vorteil && !o.perk) return false;
      return [o.title, o.description, o.kind, A.feld(o, m), o.perk, o.price_text, m.full_name, m.company, m.location].join(" ").toLowerCase().indexOf(q) >= 0;
    });
    document.getElementById("count").textContent = l.length + " " + (l.length === 1 ? "Angebot" : "Angebote");
    grid.innerHTML = l.length ? l.map(function (x) { return A.karte(x.o, x.m, { who: true }); }).join("") : '<div class="empty">Keine passenden Angebote gefunden.</div>';
  }
  grid.addEventListener("click", function (e) { var b = e.target.closest("[data-profil]"); if (b) location.href = "mitglieder.html?p=" + encodeURIComponent(b.dataset.profil) + "&angebote=1"; });
  ["search", "fArt", "fVorteil"].forEach(function (id) { document.getElementById(id).addEventListener("input", zeichnen); document.getElementById(id).addEventListener("change", zeichnen); });
  async function laden() {
    if (typeof showSetupWarning === "function") showSetupWarning();
    var sb = window.sb;
    if (!sb) { grid.innerHTML = '<div class="empty">Supabase ist noch nicht verbunden.</div>'; return; }
    var felder = "id,full_name,company,location,primary_topic,avatar_url,offers(id,title,description,url,sort_order," + A.NEUE_SPALTEN + ")";
    // Neuer, geschützter Weg (SQL 20261228_kontaktdaten-schutz.sql): Verzeichnis ohne Kontaktdaten + Angebote getrennt laden
    var v = await sb.from("mitglieder_verzeichnis").select("id,full_name,company,location,primary_topic,avatar_url").order("full_name");
    if (!v.error) {
      var o = await sb.from("offers").select("id,user_id,title,description,url,sort_order," + A.NEUE_SPALTEN);
      if (o.error) o = await sb.from("offers").select("id,user_id,title,description,url,sort_order");
      var nachId = {};
      (v.data || []).forEach(function (m) { m.offers = []; nachId[m.id] = m; });
      (o.data || []).forEach(function (a) { if (nachId[a.user_id]) nachId[a.user_id].offers.push(a); });
      return fertig(v.data || []);
    }
    var r = await sb.from("profiles").select(felder).eq("is_public", true).order("full_name");
    if (r.error && /image_url|kind|field|price_text|perk|cta_label/.test(r.error.message || "")) r = await sb.from("profiles").select(felder.replace("," + A.NEUE_SPALTEN, "")).eq("is_public", true).order("full_name");
    if (r.error) { grid.innerHTML = '<div class="empty">Daten konnten nicht geladen werden: ' + A.esc(r.error.message) + "</div>"; return; }
    fertig(r.data || []);
  }
  function fertig(profile) {
    alle = [];
    profile.forEach(function (m) { A.sortiert(m.offers).forEach(function (o) { alle.push({ o: o, m: m }); }); });
    // Angebote mit Bild und Vorteil zuerst, sonst gemischt nach Mitglied
    alle.sort(function (a, b) { return (b.o.image_url ? 2 : 0) + (b.o.perk ? 1 : 0) - (a.o.image_url ? 2 : 0) - (a.o.perk ? 1 : 0); });
    zeichnen();
  }
  filterLeiste(); laden().catch(function (e) { console.error(e); grid.innerHTML = '<div class="empty">Angebote konnten nicht geladen werden.</div>'; });
})();
