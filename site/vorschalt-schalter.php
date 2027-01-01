<?php
/*
 * Schalter für Wartung/Countdown aus der Verwaltung (30.12.2026).
 * POST JSON {token, aktion: "lesen"|"setzen", modus: "aus"|"wartung"|"countdown", ziel: "YYYY-MM-DD HH:MM"}
 * Prüft das Login-Token bei Supabase und erlaubt nur Admins/Super-Admins (admin_meine_rolle).
 */
define('OIK_NUR_FUNKTIONEN', true);
require __DIR__ . '/vorschalt.php';

const OIK_SB_URL = 'https://abpittlfxejcsggsbumz.supabase.co';
const OIK_SB_KEY = 'sb_publishable_LTW6lIiIq-522snMTFcfoQ_fVMFmmEk';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

function antwort($code, $daten) { http_response_code($code); echo json_encode($daten, JSON_UNESCAPED_UNICODE); exit; }
function sb($methode, $pfad, $token, $body = null) {
  $kopf = ['apikey: ' . OIK_SB_KEY, 'Authorization: Bearer ' . $token, 'Content-Type: application/json'];
  if (function_exists('curl_init')) {
    $c = curl_init(OIK_SB_URL . $pfad);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_CUSTOMREQUEST => $methode, CURLOPT_HTTPHEADER => $kopf]);
    if ($body !== null) curl_setopt($c, CURLOPT_POSTFIELDS, $body);
    $r = curl_exec($c); $s = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
  } else {
    $r = @file_get_contents(OIK_SB_URL . $pfad, false, stream_context_create(['http' => ['method' => $methode, 'header' => implode("\r\n", $kopf), 'content' => $body ?? '', 'timeout' => 10, 'ignore_errors' => true]]));
    $s = 0; if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) $s = (int)$m[1];
  }
  return [$s, $r === false ? null : json_decode($r, true)];
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') antwort(405, ['fehler' => 'Nur POST']);
$ein = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($ein)) antwort(400, ['fehler' => 'Ungültige Anfrage']);
$token = (string)($ein['token'] ?? '');
if (!preg_match('/^[A-Za-z0-9._-]{20,4000}$/', $token)) antwort(401, ['fehler' => 'Bitte neu einloggen.']);

[$s1, $nutzer] = sb('GET', '/auth/v1/user', $token);
if ($s1 !== 200 || empty($nutzer['id'])) antwort(401, ['fehler' => 'Login abgelaufen. Bitte neu einloggen.']);
[$s2, $rolle] = sb('POST', '/rest/v1/rpc/admin_meine_rolle', $token, '{}');
if ($s2 !== 200 || !in_array($rolle, ['admin', 'superadmin'], true)) antwort(403, ['fehler' => 'Nur für Admins.']);

// Admins sehen die echte Seite trotz Vorschaltung
oik_vorschau_cookie(true);

if (($ein['aktion'] ?? '') === 'setzen') {
  $modus = (string)($ein['modus'] ?? '');
  if (!in_array($modus, ['aus', 'wartung', 'countdown'], true)) antwort(400, ['fehler' => 'Unbekannter Modus']);
  $ab = trim((string)($ein['ab'] ?? '')); $ziel = trim((string)($ein['ziel'] ?? ''));
  if ($ab !== '' && !oik_zeit_ok($ab)) antwort(400, ['fehler' => 'Ungültiger Beginn']);
  if ($ziel !== '' && !oik_zeit_ok($ziel)) antwort(400, ['fehler' => 'Ungültiges Ende']);
  if ($modus === 'countdown' && $ziel === '') antwort(400, ['fehler' => 'Für den Countdown bitte das Ende (Startzeit der Website) eintragen.']);
  if ($modus !== 'aus' && $ziel !== '' && strtotime($ziel . ':00') <= time()) antwort(400, ['fehler' => 'Das Ende liegt in der Vergangenheit.']);
  if ($modus !== 'aus' && $ab !== '' && $ziel !== '' && strtotime($ab . ':00') >= strtotime($ziel . ':00')) antwort(400, ['fehler' => 'Der Beginn muss vor dem Ende liegen.']);
  if ($modus === 'aus') { $ab = ''; }
  $ordner = __DIR__ . '/daten';
  if (!is_dir($ordner)) @mkdir($ordner, 0755, true);
  if (!is_file($ordner . '/.htaccess')) @file_put_contents($ordner . '/.htaccess', "Require all denied\n");
  $neu = ['modus' => $modus, 'ab' => $ab, 'ziel' => $ziel, 'gesetzt_von' => (string)($nutzer['email'] ?? $nutzer['id']), 'gesetzt_am' => date('Y-m-d H:i')];
  $tmp = $ordner . '/vorschaltung.json.tmp';
  if (@file_put_contents($tmp, json_encode($neu, JSON_UNESCAPED_UNICODE)) === false || !@rename($tmp, $ordner . '/vorschaltung.json')) antwort(500, ['fehler' => 'Konnte nicht speichern (Schreibrechte im Ordner daten/).']);
  @file_put_contents($ordner . '/vorschaltung-protokoll.csv', implode(';', [$neu['gesetzt_am'], $neu['gesetzt_von'], $modus, $ab, $ziel]) . "\n", FILE_APPEND);
}

antwort(200, oik_zustand());
