<?php
// OIKANIA Empfehlungs-Cookie (30.12.2026): merkt das empfehlende Mitglied (Konto-ID) als Cookie "oik_ref".
// Vom Server gesetzt, damit Safari ihn nicht auf 7 Tage kürzt wie per JavaScript gesetzte Cookies.
// Laufzeit 400 Tage = Höchstwert, den Chrome, Edge und Firefox zulassen.
// Regel: Der erste Empfehler gilt. Ein vorhandener Cookie wird nicht überschrieben.
// Aufruf: ref-merken.php?id=<Konto-ID> (von werber.js und empfehlung.js). Antwort ohne Inhalt.
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
$muster = '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/';
$id = strtolower(trim((string)($_GET['id'] ?? '')));
$alt = strtolower((string)($_COOKIE['oik_ref'] ?? ''));
// Gleicher Empfehler: neu setzen, damit ein per JavaScript gesetzter Cookie zum Server-Cookie wird
if (preg_match($muster, $id) && (!preg_match($muster, $alt) || $alt === $id)) {
  setcookie('oik_ref', $id, [
    'expires'  => time() + 400 * 86400,
    'path'     => '/',
    'secure'   => true,
    'httponly' => false, // die Seite liest ihn, um Empfehler-Links und Registrierung zuzuordnen
    'samesite' => 'Lax',
  ]);
}
http_response_code(204);
