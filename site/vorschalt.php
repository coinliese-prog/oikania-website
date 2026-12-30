<?php
/*
 * Vorschaltseite für oikania.info (30.12.2026)
 * Wird nur benutzt, wenn in .htaccess eine der Zeilen "VORSCHALTUNG" aktiv ist.
 *   modus=wartung   -> Wartungsseite (HTTP 503) für alle Seiten
 *   modus=countdown -> Countdown bis 31.12.2026 23:59 Uhr (Europe/Berlin), danach normale Seite
 * Team-Vorschau trotz Vorschaltung: /vorschalt.php?vorschau=SCHLUESSEL (Cookie 7 Tage),
 * beenden mit /vorschalt.php?vorschau=aus
 */
date_default_timezone_set('Europe/Berlin');
const OIK_VORSCHAU = 'cfbbe23f42936da7';
const OIK_ZIEL = '2026-12-31 23:59:00';

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store, no-cache, must-revalidate');

// Vorschau-Cookie setzen oder löschen
if (isset($_GET['vorschau'])) {
  if (hash_equals(OIK_VORSCHAU, (string)$_GET['vorschau'])) {
    setcookie('oik_vorschau', OIK_VORSCHAU, ['expires' => time() + 7 * 86400, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
  } else {
    setcookie('oik_vorschau', '', ['expires' => 1, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
  }
  header('Location: /', true, 302);
  exit;
}

// Welche Seite war eigentlich gewünscht? Nur / und *.html werden hierher umgeleitet.
$pfad = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
if (substr($pfad, -1) === '/') $pfad .= 'index.html';
$basis = realpath(__DIR__);
$datei = realpath(__DIR__ . '/' . ltrim($pfad, '/'));
$gueltig = $datei && strpos($datei, $basis . DIRECTORY_SEPARATOR) === 0 && substr($datei, -5) === '.html' && is_file($datei);

function oik_original($datei, $gueltig) {
  if (!$gueltig) { http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); echo 'Seite nicht gefunden'; exit; }
  header('Content-Type: text/html; charset=utf-8');
  readfile($datei);
  exit;
}

$vorschau = isset($_COOKIE['oik_vorschau']) && hash_equals(OIK_VORSCHAU, (string)$_COOKIE['oik_vorschau']);
$modus = $_GET['modus'] ?? '';
if ($vorschau || ($modus !== 'wartung' && $modus !== 'countdown')) oik_original($datei, $gueltig);

if ($modus === 'wartung') {
  http_response_code(503);
  header('Retry-After: 3600');
  header('Content-Type: text/html; charset=utf-8');
  readfile(__DIR__ . '/wartung.html');
  exit;
}

// Countdown
$jetzt = time();
$ziel = strtotime(OIK_ZIEL);
// Kleine Toleranz, falls der Countdown im Browser schon auf 0 steht, die Serveruhr aber knapp nachgeht
if ($jetzt >= $ziel || (!empty($_COOKIE['oik_countdown_vorbei']) && $jetzt >= $ziel - 120)) oik_original($datei, $gueltig);

header('Content-Type: text/html; charset=utf-8');
$html = file_get_contents(__DIR__ . '/countdown.html');
echo str_replace('<!--OIK_SERVERZEIT-->', '<script>window.OIK_SERVER_MS=' . (int)round(microtime(true) * 1000) . ';</script>', $html);
