<?php
// Abmeldung von den Einladungen zu den OIKANIA-Info-Calls, läuft direkt auf IONOS.
// Aufruf per POST mit e (E-Mail) und t (Token aus dem Abmeldelink der Einladung),
// entweder von infoabend-abmelden.html oder per One-Click-Abmeldung des Mailprogramms (List-Unsubscribe-Post).
// 1. Die Abmeldung wird in daten/infoabend-abmeldungen.csv gespeichert.
// 2. zoom@oikania.com bekommt eine Nachricht, damit der Kontakt auch in STRUCTURA ausgetragen wird.

// ---- Einstellungen ----------------------------------------------------------
$ABSENDER      = 'zoom@oikania.com';
$ABSENDER_NAME = 'OIKANIA';
$BENACHRICHTIGUNG_AN = 'zoom@oikania.com';
// ----------------------------------------------------------------------------

header('Content-Type: application/json; charset=utf-8');
function antwort($status, $daten) { http_response_code($status); echo json_encode($daten); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') antwort(405, ['fehler' => 'Nur POST erlaubt']);

$eingabe = json_decode(file_get_contents('php://input'), true);
if (!is_array($eingabe)) $eingabe = $_POST;
$email = strtolower(trim((string)($eingabe['e'] ?? $_GET['e'] ?? '')));
$token = (string)($eingabe['t'] ?? $_GET['t'] ?? '');

$ordner = __DIR__ . '/daten';
$schluessel = trim((string)@file_get_contents("$ordner/.schluessel"));
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $schluessel === ''
    || !hash_equals(substr(hash_hmac('sha256', $email, $schluessel), 0, 32), $token)) {
  antwort(400, ['fehler' => 'ungueltig']);
}

// Schon abgemeldet? Dann nichts doppelt eintragen.
$csv = "$ordner/infoabend-abmeldungen.csv";
$vorhanden = file_exists($csv) ? (string)file_get_contents($csv) : '';
if (strpos($vorhanden, '"' . str_replace('"', '""', $email) . '"') !== false) antwort(200, ['ok' => true]);

$jetzt = new DateTime('now', new DateTimeZone('Europe/Berlin'));
if ($f = @fopen($csv, 'a')) {
  if ($vorhanden === '') fwrite($f, "\xEF\xBB\xBF" . "E-Mail;Abgemeldet am\r\n");
  fwrite($f, '"' . str_replace('"', '""', $email) . '";"' . $jetzt->format('d.m.Y H:i') . "\"\r\n");
  fclose($f);
}

$e = htmlspecialchars($email, ENT_QUOTES, 'UTF-8');
$html = '<!doctype html><html lang="de"><body style="margin:0;background:#f3f4f8;font-family:Arial,Helvetica,sans-serif;color:#171b34">'
  . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:24px 12px"><tr><td align="center">'
  . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">'
  . '<tr><td style="background:#1a1f41;color:#eef0f8;padding:22px 28px;font-size:18px;letter-spacing:3px;font-weight:bold">OIKANIA</td></tr>'
  . "<tr><td style=\"padding:28px;font-size:16px;line-height:1.6\"><p><b>$e</b> hat sich von den Einladungen zu den Info-Calls abgemeldet.</p>"
  . '<p>Bitte den Kontakt auch in STRUCTURA austragen, damit keine weiteren Einladungen mehr verschickt werden.</p></td></tr>'
  . '</table></td></tr></table></body></html>';
$text = "$email hat sich von den Einladungen zu den Info-Calls abgemeldet.\nBitte den Kontakt auch in STRUCTURA austragen.";
$grenze = 'oik' . bin2hex(random_bytes(8));
$kopf = "From: =?UTF-8?B?" . base64_encode($ABSENDER_NAME) . "?= <$ABSENDER>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=\"$grenze\"\r\n";
$inhalt = "--$grenze\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
        . "--$grenze\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
        . "--$grenze--";
@mail($BENACHRICHTIGUNG_AN, '=?UTF-8?B?' . base64_encode("Abmeldung vom Infoabend: $email") . '?=', $inhalt, $kopf, "-f$ABSENDER");

antwort(200, ['ok' => true]);
