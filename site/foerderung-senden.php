<?php
// Förderung: Paket-Anfragen und Bewerbungen als Förderpartner (foerderung.html), läuft direkt auf IONOS.
// 1. OIKANIA (bafa.bewerbung@oikania.com) bekommt alle Angaben per Mail.
// 2. Absender bekommt eine kurze Bestätigung.
// 3. Eintrag in daten/foerderung-anfragen.csv bzw. daten/foerderung-bewerbungen.csv (öffnet sich in Excel).

// ---- Einstellungen ----------------------------------------------------------
$ABSENDER      = 'bafa.bewerbung@oikania.com';  // muss ein Postfach eurer Domain bei IONOS sein
$ABSENDER_NAME = 'OIKANIA Förderung';
$EMPFAENGER    = 'bafa.bewerbung@oikania.com';
// ----------------------------------------------------------------------------

header('Content-Type: application/json; charset=utf-8');
function antwort($status, $daten) { http_response_code($status); echo json_encode($daten); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') antwort(405, ['fehler' => 'Nur POST erlaubt']);

$eingabe = json_decode(file_get_contents('php://input'), true);
if (!is_array($eingabe)) $eingabe = $_POST;
if (!empty($eingabe['website'])) antwort(200, ['ok' => true]); // Spam-Schutz

function feld($e, $name, $max = 200, $mehrzeilig = false) {
  $w = (string)($e[$name] ?? '');
  $w = $mehrzeilig ? preg_replace('/\r\n?/', "\n", $w) : preg_replace('/[\r\n\t]+/', ' ', $w);
  return mb_substr(trim($w), 0, $max);
}
$typ      = ($eingabe['typ'] ?? '') === 'partner' ? 'partner' : 'anfrage';
$name     = feld($eingabe, 'name', 120);
$firma    = feld($eingabe, 'firma', 160);
$email    = strtolower(feld($eingabe, 'email', 200));
$telefon  = feld($eingabe, 'telefon', 60);
$paket    = feld($eingabe, 'paket', 120);
$nachricht= feld($eingabe, 'nachricht', 3000, true);
$webseite = feld($eingabe, 'webseite', 300);
$programm = feld($eingabe, 'programm', 60);
$leistung = feld($eingabe, 'leistung', 3000, true);
$mitglied = feld($eingabe, 'mitglied', 10);
$empfehler = preg_match('/^[0-9a-f-]{36}$/i', (string)($eingabe['empfehler'] ?? '')) ? strtolower($eingabe['empfehler']) : '';
$empfehlerName = feld($eingabe, 'empfehler_name', 120);
$einwilligung = ($eingabe['einwilligung'] ?? false) === true || ($eingabe['einwilligung'] ?? '') === 'on';

if ($name === '' || $firma === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || !$einwilligung
    || ($typ === 'partner' && $leistung === '')) {
  antwort(400, ['fehler' => 'Bitte alle Pflichtfelder ausfüllen']);
}

// Mehrfaches Absenden innerhalb von 2 Minuten ignorieren
$ordner = __DIR__ . '/daten';
if (!is_dir($ordner)) { @mkdir($ordner, 0750, true); }
if (!file_exists("$ordner/.htaccess")) { @file_put_contents("$ordner/.htaccess", "Require all denied\nDeny from all\n"); }
$sperre = "$ordner/foerderung-" . md5($typ . $email);
if (file_exists($sperre) && time() - filemtime($sperre) < 120) antwort(200, ['ok' => true]);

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
$rahmen = function ($inhalt) {
  return '<!doctype html><html lang="de"><body style="margin:0;background:#f3f4f8;font-family:Arial,Helvetica,sans-serif;color:#171b34">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:24px 12px"><tr><td align="center">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">'
    . '<tr><td style="background:#1a1f41;color:#eef0f8;padding:22px 28px;font-size:18px;letter-spacing:3px;font-weight:bold">OIKANIA</td></tr>'
    . '<tr><td style="padding:28px;font-size:16px;line-height:1.6">' . $inhalt . '</td></tr>'
    . '<tr><td style="padding:18px 28px;border-top:1px solid #d9dcea;font-size:12px;color:#4f5470">OIKANIA · Gemeinsam Zukunft gestalten · <a href="https://oikania.com/impressum.html" style="color:#4f5470">Impressum</a> · <a href="https://oikania.com/datenschutz.html" style="color:#4f5470">Datenschutz</a></td></tr>'
    . '</table></td></tr></table></body></html>';
};

$jetzt = new DateTime('now', new DateTimeZone('Europe/Berlin'));
if ($typ === 'partner') {
  $zeilen = ['Name' => $name, 'Firma' => $firma, 'E-Mail' => $email, 'Telefon' => $telefon, 'Website' => $webseite,
             'Programm' => $programm, 'Mitglied' => $mitglied, 'Leistung' => $leistung];
  $betreffIntern = "Neue Bewerbung als Förderpartner: $firma";
  $betreffExtern = 'Deine Bewerbung als OIKANIA-Förderpartner';
  $dankeText = 'danke für deine Bewerbung als Förderpartner. Wir schauen sie uns in Ruhe an und melden uns persönlich bei dir.';
  $csvDatei = "$ordner/foerderung-bewerbungen.csv";
} else {
  $zeilen = ['Name' => $name, 'Firma' => $firma, 'E-Mail' => $email, 'Telefon' => $telefon,
             'Paket' => ($paket !== '' ? $paket : 'noch offen'), 'Nachricht' => $nachricht];
  $betreffIntern = "Neue Förder-Anfrage: $firma" . ($paket !== '' ? " ($paket)" : '');
  $betreffExtern = 'Deine Anfrage zur Förderung bei OIKANIA';
  $dankeText = 'danke für deine Anfrage. Wir melden uns persönlich bei dir, um dein Vorhaben und die Fördermöglichkeiten zu besprechen.';
  $csvDatei = "$ordner/foerderung-anfragen.csv";
}

// 1. Mail an OIKANIA (Antworten gehen direkt an den Absender)
$tabelle = ''; $text = '';
foreach ($zeilen as $k => $v) {
  if ($v === '') continue;
  $tabelle .= '<tr><td style="padding:6px 12px 6px 0;color:#4f5470;vertical-align:top;white-space:nowrap">' . $k . '</td><td style="padding:6px 0">' . $h($v) . '</td></tr>';
  $text .= "$k: $v\n";
}
// Empfehlung durch ein OIKANIA-Mitglied (persönliche Startseite/Landingpage), nur in der Mail an OIKANIA
if ($empfehler !== '') {
  $wer = ($empfehlerName !== '' ? "$empfehlerName " : '') . "(Konto $empfehler)";
  $tabelle .= '<tr><td style="padding:6px 12px 6px 0;color:#4f5470;vertical-align:top;white-space:nowrap">Empfohlen von</td><td style="padding:6px 0">' . $h($wer) . '</td></tr>';
  $text .= "Empfohlen von: $wer\n";
}
$ok = mailSenden($EMPFAENGER, $betreffIntern,
  $rahmen('<p><b>' . htmlspecialchars($betreffIntern, ENT_QUOTES, 'UTF-8') . '</b></p><table role="presentation" cellpadding="0" cellspacing="0">' . $tabelle . '</table>'),
  "$betreffIntern\n\n$text", $ABSENDER, $ABSENDER_NAME, $email);
if (!$ok) antwort(500, ['fehler' => 'Mailversand fehlgeschlagen']);
@touch($sperre);

// 2. Bestätigung an den Absender
$anrede = preg_split('/\s+/', $name)[0];
mailSenden($email, $betreffExtern,
  $rahmen('<p>Hallo ' . $h($anrede) . ',</p><p>' . $dankeText . '</p><p>Bis bald!<br>Dein OIKANIA-Team</p>'),
  "Hallo $anrede,\n\n$dankeText\n\nBis bald!\nDein OIKANIA-Team", $ABSENDER, $ABSENDER_NAME, $EMPFAENGER);

// 3. CSV
$neu = !file_exists($csvDatei);
if ($f = @fopen($csvDatei, 'a')) {
  $zelle = function ($s) { return '"' . str_replace('"', '""', $s) . '"'; };
  if ($neu) fwrite($f, "\xEF\xBB\xBF" . implode(';', array_merge(['Eingang'], array_keys($zeilen))) . "\r\n");
  fwrite($f, implode(';', array_map($zelle, array_merge([$jetzt->format('d.m.Y H:i')], array_values($zeilen)))) . "\r\n");
  fclose($f);
}

antwort(200, ['ok' => true]);
