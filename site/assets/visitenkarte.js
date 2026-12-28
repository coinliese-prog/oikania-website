// Baut eine OIKANIA Partner-Visitenkarte aus einem Datensatz.
// Wird auf der Startseite und im Editor in „Mein Profil“ verwendet.
(function () {
  var VORLAGEN = ['foto', 'klassisch', 'farbe', 'geteilt'];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function kuerzel(firma) {
    var w = String(firma || '').split(/\s+/).filter(function (x) { return /^[A-ZÄÖÜ0-9]/.test(x); });
    return (w.length ? w : [firma || 'O']).map(function (x) { return x[0]; }).join('').slice(0, 3).toUpperCase();
  }

  function render(p, opts) {
    opts = opts || {};
    var vorlage = VORLAGEN.indexOf(p.vorlage) > -1 ? p.vorlage : 'foto';
    var a = el(opts.tag || 'a', 'vk vk--' + vorlage);
    if (a.tagName === 'A') a.href = p.link || 'mitglieder.html';
    a.style.setProperty('--vk-farbe', /^#[0-9a-f]{6}$/i.test(p.farbe || '') ? p.farbe : '#b9822c');
    a.setAttribute('aria-label', [p.firma, p.name, p.bietet].filter(Boolean).join(', '));

    var bild = el('span', 'vk-bild');
    // Ohne eigenes Bild bekommen echte Karten das OIKANIA-Standardbild, Beispiele einen Farbverlauf
    var bildUrl = p.bild_url || (p.beispiel ? '' : 'assets/oikania-standard-hintergrund.jpg');
    if (bildUrl && (vorlage === 'foto' || vorlage === 'geteilt')) {
      bild.style.backgroundImage = 'url("' + String(bildUrl).replace(/"/g, '%22') + '")';
    } else if (vorlage === 'foto') {
      bild.style.backgroundImage = 'radial-gradient(circle at 80% 15%, ' + (p.farbe || '#b9822c') + ', #1a1f41 72%)';
    }
    a.appendChild(bild);

    var logo = el('span', 'vk-logo');
    logo.setAttribute('aria-hidden', 'true');
    if (p.logo_url) { var img = document.createElement('img'); img.src = p.logo_url; img.alt = ''; img.loading = 'lazy'; logo.appendChild(img); }
    else logo.textContent = kuerzel(p.firma);
    a.appendChild(logo);

    var t = el('span', 'vk-txt');
    t.appendChild(el('span', 'vk-firma', p.firma || 'Deine Firma'));
    t.appendChild(el('span', 'vk-name', p.name || 'Dein Name'));
    if (p.bietet) t.appendChild(el('span', 'vk-bietet', p.bietet));
    a.appendChild(t);

    if (vorlage === 'klassisch') a.appendChild(el('span', 'vk-linie'));
    if (p.beispiel) a.appendChild(el('span', 'vk-badge', 'Beispiel'));
    return a;
  }

  window.OIKANIA_VK = { render: render, VORLAGEN: VORLAGEN };
})();
