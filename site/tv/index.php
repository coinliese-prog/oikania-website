<?php
// OIKANIA TV – Zugang nur mit Passwort.
// Passwort ändern: Claude bitten (hier steht nur ein verschlüsselter Wert).
$PASSWORT_HASH = '$2y$10$Lk1i104cmQvOWT5Er/TSTOa0GxSxVd2Q7yJUnNNpnAe1bcMGRdoV2';
$TOKEN = '16315079744bc4b715209b789a7a65d3aeb5cb57f8ef05a5'; // muss gleich sein wie in .htaccess
$TAGE = 30;            // so lange bleibt man angemeldet

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');
$cookieOpt = ['path' => '/tv/', 'secure' => !empty($_SERVER['HTTPS']), 'httponly' => true, 'samesite' => 'Lax'];

if (isset($_GET['abmelden'])) {
  setcookie('oiktv', '', ['expires' => time() - 3600] + $cookieOpt);
  header('Location: ./'); exit;
}

$fehler = false;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  if (password_verify((string)($_POST['passwort'] ?? ''), $PASSWORT_HASH)) {
    setcookie('oiktv', $TOKEN, ['expires' => time() + $TAGE * 86400] + $cookieOpt);
    header('Location: ./', true, 303); exit;
  }
  sleep(2); // bremst Rateversuche
  $fehler = true;
}

if (hash_equals($TOKEN, (string)($_COOKIE['oiktv'] ?? ''))) {
  readfile(__DIR__ . '/sendung.html');
  exit;
}
http_response_code($fehler ? 401 : 200);
?><!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>OIKANIA TV – Anmeldung</title>
<link rel="icon" type="image/png" href="../assets/favicon-2026.png">
<link rel="stylesheet" href="../assets/fonts/fonts.css">
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;
    background:radial-gradient(circle at 50% 0,#2a3166,#1a1f41 60%);font-family:Figtree,system-ui,sans-serif;color:#f4f1ea}
  .box{width:100%;max-width:380px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);
    border-radius:18px;padding:32px 26px;text-align:center}
  img{width:64px;height:64px}
  h1{font-family:"Instrument Serif",serif;font-weight:400;font-size:34px;margin:12px 0 4px}
  p{margin:0 0 22px;opacity:.8;font-size:15px}
  input{width:100%;padding:13px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.25);
    background:rgba(0,0,0,.25);color:#fff;font-size:16px}
  button{width:100%;margin-top:12px;padding:13px;border:0;border-radius:10px;background:#c9a24b;
    color:#1a1f41;font-weight:600;font-size:16px;cursor:pointer}
  .fehler{color:#ffb4a8;margin:12px 0 0;font-size:14px;opacity:1}
  a{color:#c9a24b}
  .klein{margin-top:20px;font-size:13px}
</style>
</head>
<body>
  <form class="box" method="post" action="./">
    <img src="../assets/oikania-logo-2026.png" alt="OIKANIA">
    <h1>OIKANIA TV</h1>
    <p>Bitte gib das Passwort ein.</p>
    <input type="password" name="passwort" placeholder="Passwort" autocomplete="current-password" required autofocus>
    <button type="submit">Weiter</button>
    <?php if ($fehler): ?><p class="fehler">Das Passwort stimmt nicht. Bitte versuche es noch einmal.</p><?php endif; ?>
    <p class="klein"><a href="../index.html">Zurück zu oikania.com</a></p>
  </form>
<footer style="text-align:center;font:14px/1.6 system-ui,-apple-system,'Segoe UI',sans-serif;color:#6b6f80;padding:24px 16px">© <span data-oik-jahr>2027</span> MIND ENERGY INC. · <a href="../faq.html" style="color:inherit">FAQ</a> · <a href="../impressum.html" style="color:inherit">Impressum</a> · <a href="../datenschutz.html" style="color:inherit">Datenschutz</a> · <a href="../agb.html" style="color:inherit">AGB</a> · <a href="../widerruf.html" style="color:inherit">Widerruf</a> · <a href="../kuendigung.html" style="color:inherit">Verträge hier kündigen</a></footer>
<script>document.querySelectorAll("[data-oik-jahr]").forEach(function(e){e.textContent=new Date().getFullYear()})</script>
</body>
</html>
