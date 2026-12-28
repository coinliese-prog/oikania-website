<?php
// Anmeldung zum OIKANIA-Infoabend, läuft direkt auf IONOS (ohne Supabase).
// 1. Interessent bekommt sofort die Einladung mit Datum, Uhrzeit und Zoom-Link.
// 2. zoom@oikania.com bekommt eine Benachrichtigung.
// 3. Die Anmeldung wird in daten/infoabend-anmeldungen.csv gespeichert (für den Struktura-Import).

// ---- Einstellungen ----------------------------------------------------------
$ABSENDER      = 'zoom@oikania.com';          // muss ein Postfach eurer Domain bei IONOS sein
$ABSENDER_NAME = 'OIKANIA';
$BENACHRICHTIGUNG_AN = 'zoom@oikania.com';
$ZOOM_LINK     = 'https://oikania.com/zoom';  // Kurzlink, leitet auf das Zoom-Meeting weiter
$WOCHENTAG     = 3;                           // 1 = Montag … 3 = Mittwoch … 7 = Sonntag
$UHRZEIT       = '18:00';
// ----------------------------------------------------------------------------

header('Content-Type: application/json; charset=utf-8');
function antwort($status, $daten) { http_response_code($status); echo json_encode($daten); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') antwort(405, ['fehler' => 'Nur POST erlaubt']);

$eingabe = json_decode(file_get_contents('php://input'), true);
if (!is_array($eingabe)) $eingabe = $_POST;

// Spam-Schutz: verstecktes Feld muss leer sein
if (!empty($eingabe['website'])) antwort(200, ['ok' => true]);

$vorname = trim(preg_replace('/[\r\n\t]+/', ' ', (string)($eingabe['vorname'] ?? '')));
$vorname = mb_substr($vorname, 0, 120);           // Vor- und Familienname
$anrede  = preg_split('/\s+/', $vorname)[0];     // Vorname für die Anrede
$email   = strtolower(trim((string)($eingabe['email'] ?? '')));
$einwilligung = ($eingabe['einwilligung'] ?? false) === true || ($eingabe['einwilligung'] ?? '') === 'on';

if ($vorname === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || !$einwilligung) {
  antwort(400, ['fehler' => 'Bitte Name, gültige E-Mail und Einwilligung angeben']);
}

// Mehrfaches Absenden derselben Adresse innerhalb von 2 Minuten ignorieren
$ordner = __DIR__ . '/daten';
if (!is_dir($ordner)) { @mkdir($ordner, 0750, true); }
if (!file_exists("$ordner/.htaccess")) { @file_put_contents("$ordner/.htaccess", "Require all denied\nDeny from all\n"); }
$sperre = "$ordner/letzte-" . md5($email);
if (file_exists($sperre) && time() - filemtime($sperre) < 120) antwort(200, ['ok' => true]);

// Persönlicher Abmeldelink (Token = HMAC der E-Mail mit geheimem Schlüssel in daten/.schluessel)
$schluesselDatei = "$ordner/.schluessel";
if (!file_exists($schluesselDatei)) { @file_put_contents($schluesselDatei, bin2hex(random_bytes(32))); @chmod($schluesselDatei, 0600); }
$schluessel = trim((string)@file_get_contents($schluesselDatei));
$abmeldeToken = substr(hash_hmac('sha256', $email, $schluessel), 0, 32);
$abmeldeLink = 'https://oikania.com/infoabend-abmelden.html?e=' . rawurlencode($email) . '&t=' . $abmeldeToken;
$abmeldeLinkHtml = htmlspecialchars($abmeldeLink, ENT_QUOTES, 'UTF-8');
$abmeldeApi  = 'https://oikania.com/infoabend-abmelden.php?e=' . rawurlencode($email) . '&t=' . $abmeldeToken;

// Nächster Infoabend (deutsche Zeit); hat er heute schon begonnen, dann nächste Woche
$tz = new DateTimeZone('Europe/Berlin');
$jetzt = new DateTime('now', $tz);
[$h, $m] = array_map('intval', explode(':', $UHRZEIT));
$termin = (clone $jetzt)->setTime($h, $m);
$tage = ($WOCHENTAG - (int)$jetzt->format('N') + 7) % 7;
if ($tage === 0 && $jetzt >= $termin) $tage = 7;
$termin->modify("+$tage days");
$wochentage = [1 => 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
$monate = [1 => 'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
$datumText = $wochentage[(int)$termin->format('N')] . ', ' . (int)$termin->format('j') . '. ' . $monate[(int)$termin->format('n')] . ' ' . $termin->format('Y');
$uhrzeitText = "$UHRZEIT Uhr";

function mailSenden($an, $betreff, $html, $text, $absender, $absenderName, $antwortAn = null, $extraKopf = '') {
  $grenze = 'oik' . bin2hex(random_bytes(8));
  $kopf  = "From: =?UTF-8?B?" . base64_encode($absenderName) . "?= <$absender>\r\n";
  if ($antwortAn) $kopf .= "Reply-To: $antwortAn\r\n";
  $kopf .= $extraKopf;
  $kopf .= "MIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=\"$grenze\"\r\n";
  $inhalt = "--$grenze\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
          . "--$grenze\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
          . "--$grenze--";
  return mail($an, '=?UTF-8?B?' . base64_encode($betreff) . '?=', $inhalt, $kopf, "-f$absender");
}

$v = htmlspecialchars($vorname, ENT_QUOTES, 'UTF-8');
$a = htmlspecialchars($anrede, ENT_QUOTES, 'UTF-8');
$e = htmlspecialchars($email, ENT_QUOTES, 'UTF-8');
$rahmen = function ($inhalt) {
  return '<!doctype html><html lang="de"><body style="margin:0;background:#f3f4f8;font-family:Arial,Helvetica,sans-serif;color:#171b34">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:24px 12px"><tr><td align="center">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">'
    . '<tr><td style="background:#1a1f41;color:#eef0f8;padding:22px 28px;font-size:18px;letter-spacing:3px;font-weight:bold">OIKANIA</td></tr>'
    . '<tr><td style="padding:28px;font-size:16px;line-height:1.6">' . $inhalt . '</td></tr>'
    . '<tr><td style="padding:18px 28px;border-top:1px solid #d9dcea;font-size:12px;color:#4f5470">OIKANIA · Gemeinsam Zukunft gestalten · <a href="https://oikania.com/impressum.html" style="color:#4f5470">Impressum</a> · <a href="https://oikania.com/datenschutz.html" style="color:#4f5470">Datenschutz</a></td></tr>'
    . '</table></td></tr></table></body></html>';
};

// 1. Einladung an den Interessenten
$html = $rahmen("<p>Hallo $a,</p>
  <p>schön, dass du dabei bist! Hier ist deine persönliche Einladung zum nächsten OIKANIA-Infoabend:</p>
  <table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f3f4f8;border-radius:12px;width:100%;margin:18px 0\"><tr><td style=\"padding:18px 20px;font-size:16px;line-height:1.7\">
    <b>Wann:</b> $datumText, $uhrzeitText<br><b>Wo:</b> online über Zoom<br><b>Kosten:</b> keine</td></tr></table>
  <p style=\"margin:26px 0\"><a href=\"$ZOOM_LINK\" style=\"background:#b9822c;color:#1a1407;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:999px;display:inline-block\">Zum Infoabend auf Zoom</a></p>
  <p style=\"font-size:14px;color:#4f5470\">Falls der Button nicht funktioniert: <a href=\"$ZOOM_LINK\" style=\"color:#1a1f41\">$ZOOM_LINK</a></p>
  <p>Du erfährst, wie OIKANIA funktioniert, siehst das Mitgliederverzeichnis live und kannst alle Fragen stellen.</p>
  <p>Bis bald!<br>Dein OIKANIA-Team</p>
  <p style=\"margin-top:28px;font-size:13px;color:#4f5470\">Du möchtest keine Einladungen zu den OIKANIA-Info-Calls mehr bekommen? <a href=\"$abmeldeLinkHtml\" style=\"color:#4f5470\">Hier mit einem Klick abmelden</a>.</p>");
$text = "Hallo $anrede,\n\nhier ist deine Einladung zum nächsten OIKANIA-Infoabend.\n\nWann: $datumText, $uhrzeitText\nWo: online über Zoom\nLink: $ZOOM_LINK\n\nBis bald!\nDein OIKANIA-Team\n\nKeine Einladungen mehr? Hier abmelden: $abmeldeLink";
// List-Unsubscribe: Gmail, Apple Mail & Co. zeigen damit selbst einen „Abmelden“-Knopf an
$abmeldeKopf = "List-Unsubscribe: <$abmeldeApi>, <mailto:$BENACHRICHTIGUNG_AN?subject=Abmelden%20Infoabend>\r\nList-Unsubscribe-Post: List-Unsubscribe=One-Click\r\n";
$ok = mailSenden($email, "Deine Einladung: OIKANIA-Infoabend am $datumText", $html, $text, $ABSENDER, $ABSENDER_NAME, $ABSENDER, $abmeldeKopf);
if (!$ok) antwort(500, ['fehler' => 'Mailversand fehlgeschlagen']);
@touch($sperre);

// 2. Benachrichtigung an OIKANIA
$infoHtml = $rahmen("<p>Neue Anmeldung zum Zoom-Infoabend über die Website:</p>
  <p><b>Name:</b> $v<br><b>E-Mail:</b> $e<br><b>Infoabend:</b> $datumText, $uhrzeitText</p>
  <p style=\"font-size:14px;color:#4f5470\">Die Einladung mit Zoom-Link ist bereits automatisch verschickt.</p>");
mailSenden($BENACHRICHTIGUNG_AN, "Neue Anmeldung zum Infoabend: $vorname", $infoHtml,
  "Neue Anmeldung zum Infoabend\nName: $vorname\nE-Mail: $email\nInfoabend: $datumText, $uhrzeitText",
  $ABSENDER, $ABSENDER_NAME, $email);

// 3. Für den CRM-Import speichern (Semikolon-getrennt, öffnet sich direkt in Excel)
$csv = "$ordner/infoabend-anmeldungen.csv";
$neu = !file_exists($csv);
if ($f = @fopen($csv, 'a')) {
  if ($neu) fwrite($f, "\xEF\xBB\xBF" . "Name;E-Mail;Angemeldet am;Infoabend;Quelle\r\n");
  $zelle = function ($s) { return '"' . str_replace('"', '""', $s) . '"'; };
  fwrite($f, implode(';', array_map($zelle, [$vorname, $email, $jetzt->format('d.m.Y H:i'), "$datumText, $uhrzeitText", 'OIKANIA Infoabend'])) . "\r\n");
  fclose($f);
}

antwort(200, ['ok' => true]);
