<?php
// Unternehmer-Check (unternehmer-check.html): vollständige Auswertung per E-Mail, läuft direkt auf IONOS (30.12.2026).
// Die Seite zeigt nur eine Kostprobe. Hier wird die Auswertung aus den Angaben (nur Kennungen) neu berechnet,
// damit niemand über das Formular eigene Texte an fremde Adressen verschicken kann.
// 1. Kunde bekommt die komplette Auswertung mit Knopf für ein kostenloses Gespräch.
// 2. OIKANIA (info@oikania.com) bekommt Name, Kontakt, Schwerpunkte und ob eine Werbe-Einwilligung vorliegt.
// 3. Eintrag in daten/unternehmer-check.csv (Ordner ist gesperrt), inkl. Zeitpunkt der Einwilligung als Nachweis.

// ---- Einstellungen ----------------------------------------------------------
$ABSENDER      = 'zoom@oikania.com';   // Postfach der Domain bei IONOS (versendet bereits die Infoabend-Mails)
$ABSENDER_NAME = 'OIKANIA';
$EMPFAENGER    = 'info@oikania.com';
$GESPRAECH     = 'info@oikania.com';   // Knopf „Kostenloses Gespräch vereinbaren“ (mailto)
$MAX_JE_STUNDE = 6;                    // Anfragen je IP-Adresse und Stunde
// ----------------------------------------------------------------------------

date_default_timezone_set('Europe/Berlin');
header('Content-Type: application/json; charset=utf-8');
function antwort($status, $daten) { http_response_code($status); echo json_encode($daten); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') antwort(405, ['fehler' => 'Nur POST erlaubt']);

$eingabe = json_decode(file_get_contents('php://input'), true);
if (!is_array($eingabe)) antwort(400, ['fehler' => 'Ungültige Anfrage']);
if (!empty($eingabe['website'])) antwort(200, ['ok' => true]); // Spam-Schutz

function feld($e, $name, $max = 200) {
  $w = preg_replace('/[\r\n\t]+/', ' ', (string)($e[$name] ?? ''));
  return mb_substr(trim($w), 0, $max);
}
$name    = feld($eingabe, 'name', 120);
$email   = strtolower(feld($eingabe, 'email', 200));
$telefon = feld($eingabe, 'telefon', 60);
$firma   = feld($eingabe, 'firma', 160);
$werbung = ($eingabe['werbung'] ?? false) === true;
$empfehler = preg_match('/^[0-9a-f-]{36}$/i', (string)($eingabe['empfehler'] ?? '')) ? strtolower($eingabe['empfehler']) : '';
$empfehlerName = feld($eingabe, 'empfehler_name', 120);
if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) antwort(400, ['fehler' => 'Bitte Name und eine gültige E-Mail-Adresse angeben.']);

// ---- Inhalte (gleich wie in unternehmer-check.html) -------------------------
$THEMEN = [
  'personal'  => ['Personal & Fachkräfte', 'Geeignete Mitarbeitende gewinnen, einarbeiten und halten.', 'Personalstrategie, Recruiting-Prozesse, Mitarbeiterbindung und Weiterbildung.', 'personal'],
  'buero'     => ['Bürokratie & Verwaltung', 'Dokumentation, Rechnungen, Nachweise und administrative Abläufe.', 'Prozessanalyse, klare Zuständigkeiten und einfachere Verwaltung.', 'digital'],
  'finanzen'  => ['Liquidität & Finanzen', 'Zahlungseingänge, laufende Kosten und finanzielle Planung.', 'Liquiditätsplanung, Kennzahlen, Forderungsmanagement und Kostenstruktur.', 'finanzen'],
  'zeit'      => ['Zeit & Organisation', 'Zu viele Aufgaben, Engpässe und Abhängigkeit von der Geschäftsführung.', 'Prioritäten, Delegation, Ablauf- und Ressourcenplanung.', 'digital'],
  'preise'    => ['Kalkulation & Preise', 'Unsichere Margen, steigende Kosten und schwer kalkulierbare Angebote.', 'Deckungsbeitragsanalyse, Preismodell und Nachkalkulation.', 'finanzen'],
  'digital'   => ['Digitalisierung & KI', 'Doppelte Dateneingaben, manuelle Prozesse und fehlende Systemübersicht.', 'Digitalisierungsstrategie, Prozessautomatisierung und KI-Einsatzkonzept.', 'digital'],
  'kunden'    => ['Marketing & Kundengewinnung', 'Schwankende Nachfrage, geringe Sichtbarkeit oder fehlende Vertriebsstruktur.', 'Positionierung, Kundenreise, Empfehlungs- und Vertriebsstrategie.', 'strategie'],
  'energie'   => ['Energie- & Betriebskosten', 'Hohe oder schwer planbare Energie- und laufende Betriebsausgaben.', 'Kostenanalyse, Verbrauchstransparenz und strategische Optimierungsoptionen.', 'finanzen'],
  'foerder'   => ['Fördermittel & Finanzierung', 'Unübersichtliche Programme und Unsicherheit über Voraussetzungen.', 'Förderorientierung, Vorprüfung und Planung der nächsten Antragsschritte.', 'offen'],
  'strategie' => ['Strategie & Zukunft', 'Fehlende Wachstumsplanung, Nachfolge oder klare Zukunftsrichtung.', 'Geschäftsmodell-, Wachstums- und Zukunftsstrategie.', 'strategie'],
];
$FRAGEN = [
  'sector' => ['bau' => 'Handwerk & Bau', 'dienst' => 'Dienstleistung & freie Berufe', 'handel' => 'Handel & E-Commerce', 'gastro' => 'Gastronomie & Tourismus',
               'prod' => 'Produktion & Industrie', 'gesund' => 'Gesundheit & Soziales', 'sonst' => 'Sonstige Branche'],
  'size'   => ['solo' => 'Solo-selbstständig', 's2' => '2 bis 9', 's10' => '10 bis 49', 's50' => '50 bis 249', 's250' => '250 oder mehr'],
  'goal'   => ['kosten' => 'Kosten senken, Gewinn verbessern', 'zeit' => 'Zeit gewinnen, Abläufe vereinfachen', 'wachstum' => 'Mehr Kunden, planbares Wachstum',
               'team' => 'Mitarbeitende gewinnen und entlasten', 'foerder' => 'Fördermöglichkeiten prüfen', 'weiter' => 'Mein Unternehmen weiterentwickeln'],
  'timing' => ['bald' => 'Möglichst bald', 'q' => 'In 3 Monaten', 'jahr' => 'Im nächsten Jahr', 'info' => 'Erst informieren'],
];
$STAFF = ['solo' => 'solo', 's2' => 's1', 's10' => 's10', 's50' => 's50', 's250' => 's250'];
$LV = [2 => 'Spürbar', 3 => 'Dringend'];

$sel = is_array($eingabe['sel'] ?? null) ? $eingabe['sel'] : [];
$wahl = [];
foreach ($FRAGEN as $q => $opts) {
  $k = (string)($sel[$q] ?? '');
  if (!isset($opts[$k])) antwort(400, ['fehler' => 'Bitte zuerst alle Fragen im Check beantworten.']);
  $wahl[$q] = $k;
}
$scores = is_array($eingabe['scores'] ?? null) ? $eingabe['scores'] : [];
$liste = [];
$i = 0;
foreach ($THEMEN as $id => $t) { $v = (int)($scores[$id] ?? 0); if ($v === 2 || $v === 3) $liste[] = ['id' => $id, 'v' => $v, 'i' => $i]; $i++; }
usort($liste, function ($a, $b) { return ($b['v'] - $a['v']) ?: ($a['i'] - $b['i']); });
$top = array_slice($liste, 0, 3); $rest = array_slice($liste, 3);
$dringend = count(array_filter($liste, function ($x) { return $x['v'] === 3; }));
if (!$liste) $headline = 'Aktuell wenig Handlungsdruck';
elseif ($dringend >= 3 || count($liste) >= 5) $headline = 'Mehrere wichtige Handlungsfelder';
else $headline = 'Gezielte Verbesserungsmöglichkeiten';
$foerderMoeglich = $wahl['size'] !== 's250';

// ---- Missbrauchsschutz --------------------------------------------------------
$ordner = __DIR__ . '/daten';
if (!is_dir($ordner)) { @mkdir($ordner, 0750, true); }
if (!file_exists("$ordner/.htaccess")) { @file_put_contents("$ordner/.htaccess", "Require all denied\nDeny from all\n"); }
$sperre = "$ordner/uc-" . md5($email);
if (file_exists($sperre) && time() - filemtime($sperre) < 120) antwort(200, ['ok' => true]); // doppelt abgeschickt
$ipDatei = "$ordner/uc-ip-" . md5(($_SERVER['REMOTE_ADDR'] ?? '') . 'oik');
$zeiten = array_filter(array_map('intval', explode(',', (string)@file_get_contents($ipDatei))), function ($t) { return $t > time() - 3600; });
if (count($zeiten) >= $MAX_JE_STUNDE) antwort(429, ['fehler' => 'Zu viele Anfragen in kurzer Zeit.']);
$zeiten[] = time(); @file_put_contents($ipDatei, implode(',', $zeiten));

// ---- Mail-Helfer ----------------------------------------------------------------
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
$h = function ($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); };
$basis = 'https://' . (preg_match('/^(www\.)?oikania\.(com|info)$/', $_SERVER['HTTP_HOST'] ?? '') ? $_SERVER['HTTP_HOST'] : 'oikania.com');
$rahmen = function ($inhalt) use ($basis) {
  return '<!doctype html><html lang="de"><body style="margin:0;background:#f3f4f8;font-family:Arial,Helvetica,sans-serif;color:#171b34">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:24px 12px"><tr><td align="center">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">'
    . '<tr><td style="background:#1a1f41;color:#eef0f8;padding:22px 28px;font-size:18px;letter-spacing:3px;font-weight:bold">OIKANIA <span style="font-size:12px;letter-spacing:1px;font-weight:normal;color:#bcc0da">· Unternehmer-Check</span></td></tr>'
    . '<tr><td style="padding:28px;font-size:16px;line-height:1.6">' . $inhalt . '</td></tr>'
    . '<tr><td style="padding:18px 28px;border-top:1px solid #d9dcea;font-size:12px;color:#4f5470">OIKANIA · Gemeinsam Zukunft gestalten · <a href="' . $basis . '/impressum.html" style="color:#4f5470">Impressum</a> · <a href="' . $basis . '/datenschutz.html" style="color:#4f5470">Datenschutz</a><br>Diese Auswertung ist eine unverbindliche Erstorientierung auf Basis deiner eigenen Angaben und ersetzt keine individuelle Rechts-, Steuer- oder Förderprüfung.</td></tr>'
    . '</table></td></tr></table></body></html>';
};
$knopf = function ($href, $text, $hell = false) use ($h) {
  $stil = $hell ? 'background:#ffffff;color:#1a1f41;border:2px solid #1a1f41' : 'background:#b9822c;color:#ffffff;border:2px solid #b9822c';
  return '<a href="' . $h($href) . '" style="display:inline-block;' . $stil . ';text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:999px;margin:4px 8px 4px 0">' . $h($text) . '</a>';
};

// Förder-Check-Link mit übernommenen Themen und Größe
$th = array_values(array_unique(array_map(function ($x) use ($THEMEN) { return $THEMEN[$x['id']][3]; }, $liste)));
if (count($th) > 1) $th = array_values(array_diff($th, ['offen']));
if (!$th) $th = ['offen'];
$fcUrl = "$basis/foerder-check.html?" . http_build_query(['thema' => implode(',', $th), 'staff' => $STAFF[$wahl['size']], 'von' => 'unternehmer-check']);
$gespraechUrl = "mailto:$GESPRAECH?subject=" . rawurlencode('Kostenloses Gespräch zum Unternehmer-Check') . '&body=' . rawurlencode("Hallo OIKANIA-Team,\n\nich habe den Unternehmer-Check gemacht und hätte gern ein kostenloses Gespräch.\n\nSo erreicht ihr mich gut: \n\nViele Grüße\n$name");

// ---- 1. Auswertung an den Kunden -------------------------------------------------
$anrede = preg_split('/\s+/', $name)[0];
$groesse = $wahl['size'] === 'solo' ? $FRAGEN['size']['solo'] : $FRAGEN['size'][$wahl['size']] . ' Mitarbeitende';
$html = '<p>Hallo ' . $h($anrede) . ',</p><p>danke, dass du den OIKANIA Unternehmer-Check gemacht hast. Hier ist deine kostenlose Auswertung.</p>'
  . '<h2 style="font-size:24px;line-height:1.25;margin:22px 0 6px;color:#1a1f41">' . $h($headline) . '</h2>'
  . '<p style="margin:0 0 14px;color:#4f5470">' . $h($FRAGEN['sector'][$wahl['sector']]) . ' · ' . $h($groesse) . '<br>'
  . 'Dein Ziel: <b>' . $h($FRAGEN['goal'][$wahl['goal']]) . '</b> · Zeitpunkt: <b>' . $h($FRAGEN['timing'][$wahl['timing']]) . '</b></p>';
$text = "Hallo $anrede,\n\ndanke, dass du den OIKANIA Unternehmer-Check gemacht hast. Hier ist deine kostenlose Auswertung.\n\n$headline\n"
  . $FRAGEN['sector'][$wahl['sector']] . ' · ' . $groesse . "\nDein Ziel: " . $FRAGEN['goal'][$wahl['goal']] . "\nZeitpunkt: " . $FRAGEN['timing'][$wahl['timing']] . "\n\n";
if ($top) {
  $html .= '<p style="margin:18px 0 8px"><b>Deine wichtigsten Schwerpunkte</b></p>';
  $text .= "DEINE WICHTIGSTEN SCHWERPUNKTE\n";
  foreach ($top as $n => $x) {
    $t = $THEMEN[$x['id']]; $prio = $x['v'] === 3 ? 'Hohe Priorität' : 'Mittlere Priorität';
    $html .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border:1px solid #d9dcea;border-radius:12px"><tr><td style="padding:16px 18px">'
      . '<div style="font-size:12px;color:#b9822c;font-weight:bold;letter-spacing:1px;text-transform:uppercase">' . ($n + 1) . ' · ' . $prio . '</div>'
      . '<div style="font-size:19px;font-weight:bold;color:#1a1f41;margin:4px 0">' . $h($t[0]) . '</div>'
      . '<div style="font-size:15px;color:#4f5470">' . $h($t[1]) . '</div>'
      . '<div style="font-size:15px;margin-top:10px;padding-top:10px;border-top:1px solid #eceef6"><b>Möglicher Entwicklungsansatz:</b> ' . $h($t[2]) . '</div>'
      . '</td></tr></table>';
    $text .= ($n + 1) . ". {$t[0]} ($prio)\n   {$t[1]}\n   Möglicher Entwicklungsansatz: {$t[2]}\n";
  }
  if ($rest) {
    $namen = array_map(function ($x) use ($THEMEN) { return $THEMEN[$x['id']][0]; }, $rest);
    $html .= '<p style="color:#4f5470">Außerdem auf deiner Liste: <b>' . $h(implode(', ', $namen)) . '</b></p>';
    $text .= "\nAußerdem auf deiner Liste: " . implode(', ', $namen) . "\n";
  }
} else {
  $html .= '<p>Du hast aktuell bei keinem der zehn Themen Handlungsbedarf markiert. Schön! Ein regelmäßiger Blick lohnt sich trotzdem, zum Beispiel einmal im Jahr.</p>';
  $text .= "Du hast aktuell bei keinem der zehn Themen Handlungsbedarf markiert. Ein regelmäßiger Blick lohnt sich trotzdem, zum Beispiel einmal im Jahr.\n";
}
$html .= '<p style="margin:22px 0 8px"><b>Deine nächsten Schritte</b></p><ol style="padding-left:20px;margin:0 0 16px;color:#171b34">'
  . '<li><b>Schwerpunkte konkretisieren:</b> Was kosten dich die wichtigsten Themen heute an Zeit und Geld?</li>'
  . '<li><b>Förderung prüfen:</b> Ob die Begleitung deiner Unternehmensentwicklung gefördert werden kann, zeigt der Förder-Check.</li>'
  . '<li><b>Umsetzung planen:</b> Passende Partner und Lösungen vergleichst du danach in Ruhe.</li></ol>';
$text .= "\nDEINE NÄCHSTEN SCHRITTE\n1. Schwerpunkte konkretisieren: Was kosten dich die wichtigsten Themen heute an Zeit und Geld?\n2. Förderung prüfen: Ob die Begleitung deiner Unternehmensentwicklung gefördert werden kann, zeigt der Förder-Check.\n3. Umsetzung planen: Passende Partner und Lösungen vergleichst du danach in Ruhe.\n\n";
$html .= '<p style="background:#f3f4f8;border-radius:12px;padding:16px 18px;margin:18px 0"><b>Lass uns sprechen.</b> In einem kostenlosen Gespräch schauen wir gemeinsam auf deine Schwerpunkte und die sinnvollsten nächsten Schritte. Unverbindlich.<br><br>'
  . $knopf($gespraechUrl, 'Kostenloses Gespräch vereinbaren')
  . ($foerderMoeglich ? $knopf($fcUrl, 'Fördermöglichkeiten prüfen', true) : '') . '</p>'
  . ($foerderMoeglich ? '<p style="font-size:14px;color:#4f5470">Im Förder-Check sind deine Themen und die Größe deines Unternehmens schon eingetragen. Für Themen wie diese gibt es oft Zuschüsse über BAFA oder INQA.</p>'
                      : '<p style="font-size:14px;color:#4f5470">Förderprogramme wie BAFA und INQA richten sich an kleine und mittlere Unternehmen. Im OIKANIA-Netzwerk gibt es trotzdem Partner für deine Themen.</p>')
  . '<p>Du kannst einfach auf diese E-Mail antworten.<br>Herzliche Grüße<br>Dein OIKANIA-Team</p>';
$text .= "KOSTENLOSES GESPRÄCH: Antworte einfach auf diese E-Mail oder schreib an $GESPRAECH.\n"
  . ($foerderMoeglich ? "FÖRDERMÖGLICHKEITEN PRÜFEN: $fcUrl\n" : '') . "\nHerzliche Grüße\nDein OIKANIA-Team\n";

$ok = mailSenden($email, 'Deine kostenlose Auswertung: OIKANIA Unternehmer-Check', $rahmen($html), $text, $ABSENDER, $ABSENDER_NAME, $EMPFAENGER);
if (!$ok) antwort(500, ['fehler' => 'Die E-Mail konnte gerade nicht verschickt werden.']);
@touch($sperre);

// ---- 2. Info an OIKANIA ----------------------------------------------------------
$jetzt = date('d.m.Y H:i');
$schwer = $liste ? implode(', ', array_map(function ($x) use ($THEMEN, $LV) { return $THEMEN[$x['id']][0] . ' (' . $LV[$x['v']] . ')'; }, $liste)) : 'keine markiert';
$zeilen = [
  'Name' => $name, 'E-Mail' => $email, 'Telefon' => $telefon, 'Firma' => $firma,
  'Branche' => $FRAGEN['sector'][$wahl['sector']], 'Größe' => $FRAGEN['size'][$wahl['size']],
  'Ziel' => $FRAGEN['goal'][$wahl['goal']], 'Zeitpunkt' => $FRAGEN['timing'][$wahl['timing']],
  'Schwerpunkte' => $schwer,
  'Werbe-Einwilligung' => $werbung ? "JA, erteilt am $jetzt (darf zu Angeboten kontaktiert werden)" : 'NEIN (nur Auswertung angefordert, keine Werbung schicken)',
  'Empfohlen von' => $empfehler !== '' ? (($empfehlerName !== '' ? "$empfehlerName " : '') . "(Konto $empfehler)") : '',
];
$tabelle = ''; $txt = '';
foreach ($zeilen as $k => $v) {
  if ($v === '') continue;
  $tabelle .= '<tr><td style="padding:6px 12px 6px 0;color:#4f5470;vertical-align:top;white-space:nowrap">' . $k . '</td><td style="padding:6px 0">' . $h($v) . '</td></tr>';
  $txt .= "$k: $v\n";
}
$betreff = "Unternehmer-Check: $name" . ($firma !== '' ? " ($firma)" : '') . ($werbung ? '' : ' · ohne Werbe-Einwilligung');
mailSenden($EMPFAENGER, $betreff,
  $rahmen('<p><b>Neue Auswertung angefordert</b></p><p style="font-size:14px;color:#4f5470">Die Auswertung wurde automatisch an ' . $h($email) . ' geschickt. Antworten auf diese Mail gehen direkt an den Kunden.</p><table role="presentation" cellpadding="0" cellspacing="0">' . $tabelle . '</table>'),
  "Neue Auswertung angefordert\n\n$txt", $ABSENDER, $ABSENDER_NAME, $email);

// ---- 3. CSV (öffnet sich in Excel) ---------------------------------------------------
$csvDatei = "$ordner/unternehmer-check.csv";
$neu = !file_exists($csvDatei);
if ($f = @fopen($csvDatei, 'a')) {
  $zelle = function ($s) { $s = (string)$s; if ($s !== '' && strpos('=+-@', $s[0]) !== false) $s = "'" . $s; return '"' . str_replace('"', '""', $s) . '"'; };
  $spalten = array_merge(['Eingang' => $jetzt], $zeilen, ['Werbe-Einwilligung' => $werbung ? 'ja' : 'nein']);
  if ($neu) fwrite($f, "\xEF\xBB\xBF" . implode(';', array_keys($spalten)) . "\r\n");
  fwrite($f, implode(';', array_map($zelle, array_values($spalten))) . "\r\n");
  fclose($f);
}

antwort(200, ['ok' => true]);
