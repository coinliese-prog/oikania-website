// OIKANIA Angebotskarten: gemeinsame Bausteine (Mitgliederverzeichnis, Seite „Angebote“, Editor in Mein Profil)
window.OikAngebote = (function () {
  var FELDER = ["Energie", "Geld", "Community", "Leben & Wohnen", "Wirtschaft", "Marketing"];
  var ARTEN = ["Leistung", "Produkt", "Veranstaltung", "Kooperation"];
  var KLASSE = { "Energie": "ang-c-energie", "Geld": "ang-c-geld", "Community": "ang-c-community", "Leben & Wohnen": "ang-c-wohnen", "Wirtschaft": "ang-c-wirtschaft", "Marketing": "ang-c-marketing" };
  var NEUE_SPALTEN = "image_url,kind,field,price_text,perk,cta_label";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function sichereUrl(u) { return /^https:\/\/[^'"()\s<>]+$/.test(u || "") ? u : ""; }
  function linkUrl(u) { return /^https?:\/\/[^\s"'<>]+$/i.test(u || "") ? u : ""; }
  function initialen(n) { return String(n || "OI").split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0]; }).join("").toUpperCase() || "OI"; }
  // Themenfeld des Angebots, sonst das des Mitglieds
  function feld(o, m) { return o.field || (m && m.primary_topic) || ""; }
  function bildStil(o, m) {
    var u = sichereUrl(o.image_url);
    return { cls: u ? "" : (KLASSE[feld(o, m)] || "ang-c-wirtschaft"), style: u ? "background-image:url('" + u + "')" : "" };
  }
  function sortiert(offers) { return (offers || []).slice().sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); }); }
  // Eine Angebotskarte. m = Mitglied (optional), opt.who = Anbieter zeigen, opt.onWho = JS-Aufruf beim Klick auf Anbieter
  function karte(o, m, opt) {
    opt = opt || {};
    var b = bildStil(o, m), f = feld(o, m), url = linkUrl(o.url);
    var who = "";
    if (opt.who && m) {
      var ava = sichereUrl(m.avatar_url) ? '<img src="' + esc(m.avatar_url) + '" alt="">' : esc(initialen(m.full_name));
      who = '<button type="button" class="ang-who" data-profil="' + esc(m.id) + '"><span class="ang-mini">' + ava + "</span>" + esc(m.full_name || "OIKANIA Mitglied") + "</button>";
    }
    var cta = url ? '<a class="ang-cta" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(o.cta_label || "Angebot ansehen") + " →</a>" : "";
    return '<article class="ang-card"><div class="ang-img ' + b.cls + '" style="' + b.style + '">' + (b.cls ? '<span class="ang-glyph">' + esc(f.charAt(0)) + "</span>" : "") +
      (o.kind || f ? '<span class="ang-badge">' + esc(o.kind || f) + "</span>" : "") + "</div>" +
      '<div class="ang-body"><h3>' + esc(o.title || "Angebot") + "</h3>" + (o.description ? '<p class="ang-desc">' + esc(o.description) + "</p>" : "") +
      (o.price_text ? '<div class="ang-price">' + esc(o.price_text) + "</div>" : "") + (o.perk ? '<div class="ang-perk">' + esc(o.perk) + "</div>" : "") +
      (who || cta ? '<div class="ang-foot">' + who + cta + "</div>" : "") + "</div></article>";
  }
  // Großes erstes Angebot im Profilfenster
  function gross(o, m) {
    var b = bildStil(o, m), f = feld(o, m), url = linkUrl(o.url);
    var badge = [o.kind, f].filter(Boolean).join(" · ");
    return '<div class="ang-featured"><div class="ang-img ' + b.cls + '" style="' + b.style + '">' + (badge ? '<span class="ang-badge">' + esc(badge) + "</span>" : "") + "</div>" +
      '<div class="ang-body"><h3>' + esc(o.title || "Angebot") + "</h3>" + (o.description ? '<p class="ang-desc">' + esc(o.description) + "</p>" : "") +
      (o.price_text ? '<div class="ang-price">' + esc(o.price_text) + "</div>" : "") + (o.perk ? '<div class="ang-perk">' + esc(o.perk) + "</div>" : "") +
      (url ? '<div class="ang-foot"><a class="ang-cta" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(o.cta_label || "Angebot ansehen") + " →</a></div>" : "") + "</div></div>";
  }
  function profilAngebote(m) {
    var l = sortiert(m.offers);
    if (!l.length) return '<div class="contact-line">Keine Angebote hinterlegt.</div>';
    return gross(l[0], m) + (l.length > 1 ? '<div class="ang-small">' + l.slice(1).map(function (o) { return karte(o, m); }).join("") + "</div>" : "");
  }
  // Leiste „3 Angebote“ auf der Mitgliedskarte
  function leiste(m) {
    var l = sortiert(m.offers);
    if (!l.length) return "";
    var thumbs = l.slice(0, 3).map(function (o) { var b = bildStil(o, m); return '<span class="' + b.cls + '" style="' + b.style + '"></span>'; }).join("");
    var info = [l[0].price_text, l[0].title].filter(Boolean).join(" · ");
    return '<button type="button" class="ang-strip" data-profil="' + esc(m.id) + '" data-angebote="1"><span class="ang-thumbs">' + thumbs + '</span><span class="ang-t"><b>' + l.length + " " + (l.length === 1 ? "Angebot" : "Angebote") + "</b><span>" + esc(info) + "</span></span></button>";
  }
  return { FELDER: FELDER, ARTEN: ARTEN, KLASSE: KLASSE, NEUE_SPALTEN: NEUE_SPALTEN, esc: esc, sichereUrl: sichereUrl, initialen: initialen, feld: feld, sortiert: sortiert, karte: karte, gross: gross, profilAngebote: profilAngebote, leiste: leiste };
})();
