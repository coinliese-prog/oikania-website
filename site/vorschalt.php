<?php
/*
 * Vorschaltung für oikania.info (30.12.2026): Wartung oder Countdown.
 * Alle Seitenaufrufe (/ und *.html, außer Ausnahmen in .htaccess) laufen hier durch.
 * Den Zustand stellen Admins in der Verwaltung ein (vorschalt-schalter.php),
 * gespeichert in daten/vorschaltung.json. Fehlt die Datei oder steht modus auf "aus",
 * wird die gewünschte Seite ganz normal ausgeliefert.
 * Team-Vorschau trotz Vorschaltung: /vorschalt.php?vorschau=SCHLUESSEL (Cookie 7 Tage),
 * beenden mit /vorschalt.php?vorschau=aus. Admins bekommen das Cookie beim Schalten automatisch.
 */
date_default_timezone_set('Europe/Berlin');
const OIK_VORSCHAU = 'cfbbe23f42936da7';
const OIK_ZIEL_STANDARD = '2026-12-31 23:59';

function oik_zustand() {
  $z = @json_decode((string)@file_get_contents(__DIR__ . '/daten/vorschaltung.json'), true);
  if (!is_array($z)) $z = [];
  $modus = in_array($z['modus'] ?? '', ['wartung', 'countdown'], true) ? $z['modus'] : 'aus';
  $ziel = (is_string($z['ziel'] ?? null) && preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/', $z['ziel'])) ? $z['ziel'] : OIK_ZIEL_STANDARD;
  return ['modus' => $modus, 'ziel' => $ziel, 'gesetzt_von' => $z['gesetzt_von'] ?? '', 'gesetzt_am' => $z['gesetzt_am'] ?? ''];
}
function oik_vorschau_cookie($an) {
  setcookie('oik_vorschau', $an ? OIK_VORSCHAU : '', ['expires' => $an ? time() + 7 * 86400 : 1, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
}
// Nur als Bibliothek eingebunden (vom Schalter)? Dann hier aufhören.
if (defined('OIK_NUR_FUNKTIONEN')) return;

// Vorschau-Cookie setzen oder löschen
if (isset($_GET['vorschau'])) {
  oik_vorschau_cookie(hash_equals(OIK_VORSCHAU, (string)$_GET['vorschau']));
  header('Location: /', true, 302);
  exit;
}

// Gewünschte Seite ermitteln (nur / und *.html werden hierher umgeleitet)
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

$z = oik_zustand();
$vorschau = isset($_COOKIE['oik_vorschau']) && hash_equals(OIK_VORSCHAU, (string)$_COOKIE['oik_vorschau']);
if ($z['modus'] === 'aus' || $vorschau) oik_original($datei, $gueltig);

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store, no-cache, must-revalidate');

if ($z['modus'] === 'wartung') {
  http_response_code(503);
  header('Retry-After: 3600');
  header('Content-Type: text/html; charset=utf-8');
  readfile(__DIR__ . '/wartung.html');
  exit;
}

// Countdown: nach Ablauf (Serverzeit, deutsche Zeit) normale Seite.
// Kleine Toleranz, falls der Countdown im Browser schon auf 0 steht, die Serveruhr aber knapp nachgeht.
$jetzt = time();
$ziel = strtotime($z['ziel'] . ':00');
if ($jetzt >= $ziel || (!empty($_COOKIE['oik_countdown_vorbei']) && $jetzt >= $ziel - 120)) oik_original($datei, $gueltig);

header('Content-Type: text/html; charset=utf-8');
$html = file_get_contents(__DIR__ . '/countdown.html');
$js = '<script>window.OIK_SERVER_MS=' . (int)round(microtime(true) * 1000) . ';window.OIK_ZIEL_MS=' . ($ziel * 1000) . ';</script>';
echo str_replace('<!--OIK_SERVERZEIT-->', $js, $html);
