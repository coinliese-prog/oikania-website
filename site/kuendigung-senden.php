<?php
// Kündigungsknopf nach § 312k BGB (kuendigung.html), läuft direkt auf IONOS.
// 1. OIKANIA (info@oikania.com) bekommt die Kündigung per Mail.
// 2. Die kündigende Person bekommt sofort eine Eingangsbestätigung mit Datum und Uhrzeit (Textform).
// 3. Eintrag in daten/kuendigungen.csv (Ordner ist gesperrt).

// ---- Einstellungen ----------------------------------------------------------
$ABSENDER      = 'zoom@oikania.com';   // Postfach der Domain bei IONOS (versendet bereits die Infoabend-Mails)
$ABSENDER_NAME = 'OIKANIA';
$EMPFAENGER    = 'info@oikania.com';
// ----------------------------------------------------------------------------

date_default_timezone_set('Europe/Berlin');
header('Content-Type: application/json; charset=utf-8');
function antwort($status, $daten) { http_response_code($status); echo json_encode($daten); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') antwort(405, ['fehler' => 'Nur POST erlaubt']);

$eingabe = json_decode(file_get_contents('php://input'), true);
if (!is_array($eingabe)) $eingabe = $_POST;
if (!empty($eingabe['website'])) antwort(200, ['ok' => true, 'zeit' => date('d.m.Y H:i')]); // Spam-Schutz

function feld($e, $name, $max = 200, $mehrzeilig = false) {
  $w = (string)($e[$name] ?? '');
  $w = $mehrzeilig ? preg_replace('/\r\n?/', "\n", $w) : preg_replace('/[\r\n\t]+/', ' ', $w);
  return mb_substr(trim($w), 0, $max);
}
$art      = ($eingabe['art'] ?? '') === 'ausserordentlich' ? 'ausserordentlich' : 'ordentlich';
$grund    = feld($eingabe, 'grund', 2000, true);
$name     = feld($eingabe, 'name', 120);
$email    = strtolower(feld($eingabe, 'email', 200));
$vertrag  = feld($eingabe, 'vertrag', 120);
$kennung  = feld($eingabe, 'kennung', 200);
$zeitpunkt= ($eingabe['zeitpunkt'] ?? '') === 'datum' ? 'datum' : 'naechstmoeglich';
$datum    = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($eingabe['datum'] ?? '')) ? $eingabe['datum'] : '';

if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $vertrag === ''
    || ($art === 'ausserordentlich' && $grund === '') || ($zeitpunkt === 'datum' && $datum === '')) {
  antwort(400, ['fehler' => 'Bitte alle Pflichtfelder ausfüllen']);
}

$ordner = __DIR__ . '/daten';
if (!is_dir($ordner)) { @mkdir($ordner, 0750, true); }
if (!file_exists("$ordner/.htaccess")) { @file_put_contents("$ordner/.htaccess", "Require all denied\nDeny from all\n"); }
// Doppeltes Absenden innerhalb von 2 Minuten nur einmal verarbeiten
$sperre = "$ordner/kuendigung-" . md5($email . $vertrag);
$zeit = date('d.m.Y') . ' um ' . date('H:i') . ' Uhr';
if (file_exists($sperre) && time() - filemtime($sperre) < 120) antwort(200, ['ok' => true, 'zeit' => $zeit]);
@touch($sperre);

$artText = $art === 'ausserordentlich' ? 'Außerordentliche (fristlose) Kündigung' : 'Ordentliche Kündigung';
$zeitText = $zeitpunkt === 'datum' ? ('zum ' . date('d.m.Y', strtotime($datum)) . ' (oder zum nächstmöglichen Zeitpunkt danach)') : 'zum nächstmöglichen Zeitpunkt';

function mailSenden($an, $betreff, $html, $text, $absender, $absenderName, $antwortAn = null) {
  $grenze = 'oik' . bin2hex(random_bytes(8));
  $kopf  = "From: =?UTF-8?B?" . base64_encode($absenderName) . "?= <$absender>\r\n";
  if ($antwortAn) $kopf .= "Reply-To: $antwortAn\r\n";
  $kopf .= "MIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=\"$grenze\"\r\n";
  $inhalt = "--$grenze\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
          . "--$grenze\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
          . "--$grenze--";
  return mail($an, '=?UTF-8?B?' . base64_encode($betreff) . '?=', $inhalt, $kopf, "-f$absender");
}
$h = function ($s) { return nl2br(htmlspecialchars($s, ENT_QUOTES, 'UTF-8')); };

$zeilen = [
  'Eingang' => $zeit,
  'Art' => $artText,
  'Vertrag' => $vertrag,
  'Name' => $name,
  'E-Mail' => $email,
  'Kundennummer / Konto' => $kennung !== '' ? $kennung : '–',
  'Beendigung' => $zeitText,
];
if ($art === 'ausserordentlich') $zeilen['Grund'] = $grund;

$tabelle = ''; $text = '';
foreach ($zeilen as $k => $v) {
  $tabelle .= '<tr><td style="padding:6px 12px 6px 0;color:#4f5470;vertical-align:top">' . $h($k) . '</td><td style="padding:6px 0">' . $h($v) . '</td></tr>';
  $text .= "$k: $v\n";
}
$rahmen = function ($inhalt) {
  return '<!doctype html><html lang="de"><body style="margin:0;background:#f3f4f8;font-family:Arial,Helvetica,sans-serif;color:#171b34">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:24px 12px"><tr><td align="center">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">'
    . '<tr><td style="background:#1a1f41;color:#eef0f8;padding:22px 28px;font-size:18px;letter-spacing:3px;font-weight:bold">OIKANIA</td></tr>'
    . '<tr><td style="padding:28px;font-size:16px;line-height:1.6">' . $inhalt . '</td></tr>'
    . '<tr><td style="padding:18px 28px;border-top:1px solid #d9dcea;font-size:12px;color:#4f5470">MIND ENERGY INC. · 8 The Green, Suite B · Dover, Delaware 19901 · USA · info@oikania.com</td></tr>'
    . '</table></td></tr></table></body></html>';
};

$ok = mailSenden($EMPFAENGER, "Kündigung eingegangen: $vertrag ($email)",
  $rahmen('<p><b>Neue Kündigung über die Kündigungsseite</b></p><table role="presentation" cellpadding="0" cellspacing="0">' . $tabelle . '</table>'),
  "Neue Kündigung über die Kündigungsseite\n\n$text", $ABSENDER, $ABSENDER_NAME, $email);

mailSenden($email, 'Bestätigung deiner Kündigung bei OIKANIA',
  $rahmen('<p>Hallo ' . $h($name) . ',</p><p>deine Kündigung ist bei uns eingegangen. Hier sind deine Angaben:</p><table role="presentation" cellpadding="0" cellspacing="0">' . $tabelle . '</table>'
    . '<p>Wir bestätigen dir das genaue Vertragsende zusätzlich per E-Mail. Bei Fragen antworte einfach auf diese Nachricht.</p><p>Dein OIKANIA-Team</p>'),
  "Hallo $name,\n\ndeine Kündigung ist bei uns eingegangen:\n\n$text\nWir bestätigen dir das genaue Vertragsende zusätzlich per E-Mail.\n\nDein OIKANIA-Team",
  $ABSENDER, $ABSENDER_NAME, $EMPFAENGER);

$csv = "$ordner/kuendigungen.csv";
$neu = !file_exists($csv);
if ($f = @fopen($csv, 'a')) {
  if (flock($f, LOCK_EX)) {
    if ($neu) { fwrite($f, "\xEF\xBB\xBF"); fputcsv($f, array_keys($zeilen + ['Grund' => '']), ';'); }
    fputcsv($f, array_map(function ($v) { return preg_match('/^[=+\-@]/', $v) ? "'" . $v : $v; }, array_values($zeilen + ['Grund' => ''])), ';');
    flock($f, LOCK_UN);
  }
  fclose($f);
}

if (!$ok) antwort(500, ['fehler' => 'Die Kündigung konnte gerade nicht versendet werden. Bitte schreibe an info@oikania.com.']);
antwort(200, ['ok' => true, 'zeit' => $zeit]);
