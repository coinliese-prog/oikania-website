<?php
// Unternehmer-Check: gestaltete PDF-Auswertung (30.12.2026), wird von unternehmer-check-senden.php an die Kunden-Mail angehängt.
// Erzeugt mit Dompdf (lib/pdf/vendor). Schriften: DejaVu (in Dompdf enthalten, alle Umlaute).

function ucPdfErzeugen(array $d) {
  $auto = __DIR__ . '/pdf/vendor/autoload.php';
  if (!is_file($auto)) return null;
  require_once $auto;
  $h = function ($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); };

  $logo = '';
  $logoDatei = dirname(__DIR__) . '/assets/oikania-logo-512.png';
  if (is_file($logoDatei)) $logo = '<img src="data:image/png;base64,' . base64_encode(file_get_contents($logoDatei)) . '" style="width:54px;height:54px">';

  // Schwerpunkte
  $karten = '';
  foreach ($d['top'] as $n => $t) {
    $farbe = $t['hoch'] ? '#c0392b' : '#b9822c';
    $karten .= '<div class="karte" style="border-left:5px solid ' . $farbe . '">'
      . '<div class="kprio" style="color:' . $farbe . '">Schwerpunkt ' . ($n + 1) . ' · ' . ($t['hoch'] ? 'Hohe Priorität' : 'Mittlere Priorität') . '</div>'
      . '<div class="ktitel">' . $h($t['name']) . '</div>'
      . '<div class="kproblem">' . $h($t['problem']) . '</div>'
      . '<table class="drei" cellspacing="0" cellpadding="0"><tr>'
      . '<td style="width:33%"><div class="dk" style="color:#c0392b">Was es dich kosten kann</div>' . $h($t['risiko']) . '</td>'
      . '<td style="width:34%"><div class="dk" style="color:#2f8e94">Dein erster Schritt</div>' . $h($t['schritt']) . '</td>'
      . '<td style="width:33%"><div class="dk" style="color:#1a1f41">Mit Begleitung lösen</div>' . $h($t['loesung']) . '</td>'
      . '</tr></table></div>';
  }
  if (!$karten) $karten = '<p>Du hast aktuell bei keinem der zehn Themen Handlungsbedarf markiert. Ein regelmäßiger Blick lohnt sich trotzdem, zum Beispiel einmal im Jahr.</p>';
  $weitere = $d['rest'] ? '<p class="weitere">Außerdem auf deiner Liste: <b>' . $h(implode(', ', $d['rest'])) . '</b></p>' : '';

  $punkte = '';
  foreach ($d['gespraech'] as $p) $punkte .= '<li>' . $h($p) . '</li>';

  $html = '<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
    @page{margin:12mm 0 20mm 0}
    @page :first{margin-top:0}
    body{margin:0;font-family:"DejaVu Sans",sans-serif;font-size:10pt;line-height:1.5;color:#171b34}
    .seite{padding:0 18mm}
    .kopf{background:#1a1f41;color:#eef0f8;padding:11mm 18mm 9mm}
    .kopf td{vertical-align:middle}
    .marke{font-size:15pt;letter-spacing:4px;font-weight:bold;color:#fff}
    .unter{font-size:8.5pt;letter-spacing:2px;color:#e2b45e;text-transform:uppercase}
    .titel{font-family:"DejaVu Serif",serif;font-size:23pt;line-height:1.15;color:#fff;margin:7mm 0 2mm}
    .fuer{font-size:10.5pt;color:#bcc0da}
    .ergebnis{margin:6mm 0 3mm;border:1px solid #ecd9b0;background:#fbf5e9;border-radius:8px;padding:5mm 6mm}
    .ergebnis .gross{font-family:"DejaVu Serif",serif;font-size:17pt;color:#1a1f41;margin-bottom:2mm}
    .ergebnis table td{padding:1mm 6mm 1mm 0;font-size:9.5pt;color:#4f5470}
    .ergebnis b{color:#171b34}
    h2{font-family:"DejaVu Serif",serif;font-size:14pt;color:#1a1f41;margin:5mm 0 2.5mm}
    .karte{border:1px solid #d9dcea;border-radius:8px;padding:3.5mm 5mm;margin:0 0 3mm;page-break-inside:avoid}
    .kprio{font-size:7.5pt;font-weight:bold;letter-spacing:1px;text-transform:uppercase}
    .ktitel{font-size:13pt;font-weight:bold;color:#1a1f41;margin:1mm 0}
    .kproblem{color:#4f5470;margin-bottom:3mm}
    .drei{width:100%;border-top:1px solid #eceef6}
    .drei td{vertical-align:top;padding:2.5mm 4mm 0 0;font-size:8.6pt;line-height:1.45}
    .dk{font-size:7.5pt;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;margin-bottom:1mm}
    .weitere{color:#4f5470}
    .schritte td{vertical-align:top;padding:0 5mm 0 0;font-size:8.6pt;line-height:1.4;width:33%}
    .nr{font-family:"DejaVu Serif",serif;font-size:15pt;color:#b9822c;line-height:1}
    .cta{background:#1a1f41;color:#eef0f8;border-radius:8px;padding:5mm 7mm;margin:5mm 0 0;page-break-inside:avoid}
    .cta .ct{font-family:"DejaVu Serif",serif;font-size:13.5pt;color:#fff;margin-bottom:2mm}
    .cta{font-size:9pt;line-height:1.4}
    .cta ul{margin:2mm 0 0;padding-left:5mm}
    .cta li{margin-bottom:.5mm}
    .cta .kontakt{margin-top:2.5mm;padding-top:2.5mm;border-top:1px solid #323a6e;color:#e2b45e;font-weight:bold}
    .fuss{position:fixed;bottom:-14mm;left:18mm;right:18mm;height:9mm;padding-top:2mm;font-size:7pt;line-height:1.35;color:#8d92b5;border-top:1px solid #eceef6}
  </style></head><body>
  <div class="fuss">OIKANIA · Gemeinsam Zukunft gestalten · ' . $h($d['basis']) . ' · Erstellt am ' . $h($d['datum']) . '. Unverbindliche Erstorientierung auf Basis deiner eigenen Angaben, keine Rechts-, Steuer- oder Förderprüfung.</div>
  <div class="kopf"><table cellspacing="0" cellpadding="0"><tr><td style="width:62px">' . $logo . '</td><td><div class="marke">OIKANIA</div><div class="unter">Unternehmer-Check · Persönliche Auswertung</div></td></tr></table>
    <div class="titel">Deine Auswertung,<br>' . $h($d['anrede']) . '</div>
    <div class="fuer">' . $h($d['name']) . ($d['firma'] !== '' ? ' · ' . $h($d['firma']) : '') . ' · ' . $h($d['datum']) . '</div></div>
  <div class="seite">
    <div class="ergebnis"><div class="gross">' . $h($d['headline']) . '</div>
      <table cellspacing="0" cellpadding="0"><tr><td>Branche: <b>' . $h($d['branche']) . '</b></td><td>Größe: <b>' . $h($d['groesse']) . '</b></td></tr>
      <tr><td>Dein Ziel: <b>' . $h($d['ziel']) . '</b></td><td>Ergebnis: <b>' . $h($d['anzahl']) . '</b></td></tr></table>
      <p style="margin:3mm 0 0">' . $h($d['timingText']) . '</p></div>
    <h2>Deine wichtigsten Schwerpunkte</h2>' . $karten . $weitere . '
    <h2>Deine nächsten Schritte</h2>
    <table class="schritte" cellspacing="0" cellpadding="0"><tr>
      <td><div class="nr">01</div><b>Schwerpunkte konkretisieren</b><br>Was kosten dich die wichtigsten Themen heute an Zeit und Geld?</td>
      <td><div class="nr">02</div><b>Förderung prüfen</b><br>' . ($d['foerder'] ? 'Ob die Begleitung gefördert werden kann, zeigt der Förder-Check auf ' . $h($d['basis']) . '.' : 'Für Unternehmen ab 250 Mitarbeitenden passen BAFA und INQA meist nicht, Partner gibt es trotzdem.') . '</td>
      <td><div class="nr">03</div><b>Umsetzung planen</b><br>Passende Partner und Lösungen aus dem OIKANIA-Netzwerk vergleichst du danach in Ruhe.</td>
    </tr></table>
    <div class="cta"><div class="ct">Jetzt die Schwachstellen beseitigen, bevor sie mehr kosten</div>
      Den Unterschied macht die Umsetzung. Im kostenlosen Strategiegespräch klären wir mit dir:
      <ul>' . $punkte . '</ul>
      <div class="kontakt">Termin vereinbaren: ' . $h($d['kontakt']) . ' · oder einfach auf die E-Mail antworten</div></div>
  </div></body></html>';

  try {
    $opt = new \Dompdf\Options();
    $opt->set('isRemoteEnabled', false);
    $opt->set('defaultFont', 'DejaVu Sans');
    $tmp = dirname(__DIR__) . '/daten';
    if (is_dir($tmp) && is_writable($tmp)) $opt->set('tempDir', $tmp);
    $pdf = new \Dompdf\Dompdf($opt);
    $pdf->loadHtml($html, 'UTF-8');
    $pdf->setPaper('A4');
    $pdf->render();
    return $pdf->output();
  } catch (\Throwable $e) {
    error_log('Unternehmer-Check PDF: ' . $e->getMessage());
    return null;
  }
}
