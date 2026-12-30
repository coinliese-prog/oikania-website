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
$GESPRAECH     = 'info@oikania.com';   // Knopf „Kostenloses Strategiegespräch vereinbaren“ (mailto)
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
  'personal'  => ['Personal & Fachkräfte', 'Geeignete Mitarbeitende gewinnen, einarbeiten und halten.', 'Personalstrategie, Recruiting-Prozesse, Mitarbeiterbindung und Weiterbildung.', 'personal', 'Jede offene Stelle bremst Aufträge, belastet dein Team und kostet Umsatz, Woche für Woche.', 'Schreib auf, welche Aufgaben heute liegen bleiben und welche Rolle sie lösen würde. Das ist die Grundlage für jede gezielte Suche.'],
  'buero'     => ['Bürokratie & Verwaltung', 'Dokumentation, Rechnungen, Nachweise und administrative Abläufe.', 'Prozessanalyse, klare Zuständigkeiten und einfachere Verwaltung.', 'digital', 'Verwaltung frisst die Zeit, die dir für Kunden und Wachstum fehlt. Fehler in Nachweisen können zusätzlich teuer werden.', 'Notiere eine Woche lang, welche Verwaltungsaufgaben du selbst erledigst und wie lange sie dauern.'],
  'finanzen'  => ['Liquidität & Finanzen', 'Zahlungseingänge, laufende Kosten und finanzielle Planung.', 'Liquiditätsplanung, Kennzahlen, Forderungsmanagement und Kostenstruktur.', 'finanzen', 'Ohne klaren Blick auf die Liquidität entscheidest du aus dem Bauch, und Engpässe kommen oft überraschend.', 'Erstelle eine einfache Übersicht deiner Ein- und Ausgaben für die nächsten 13 Wochen.'],
  'zeit'      => ['Zeit & Organisation', 'Zu viele Aufgaben, Engpässe und Abhängigkeit von der Geschäftsführung.', 'Prioritäten, Delegation, Ablauf- und Ressourcenplanung.', 'digital', 'Wenn alles über deinen Tisch läuft, wird dein Kalender zum Engpass des ganzen Unternehmens.', 'Markiere drei Aufgaben, die heute nur du machst, die aber nicht nur du machen müsstest.'],
  'preise'    => ['Kalkulation & Preise', 'Unsichere Margen, steigende Kosten und schwer kalkulierbare Angebote.', 'Deckungsbeitragsanalyse, Preismodell und Nachkalkulation.', 'finanzen', 'Unklare Margen bedeuten: Du arbeitest womöglich viel und verdienst an einzelnen Aufträgen kaum etwas.', 'Rechne deine letzten drei Aufträge nach: geplante Stunden und Kosten gegen die tatsächlichen.'],
  'digital'   => ['Digitalisierung & KI', 'Doppelte Dateneingaben, manuelle Prozesse und fehlende Systemübersicht.', 'Digitalisierungsstrategie, Prozessautomatisierung und KI-Einsatzkonzept.', 'digital', 'Doppelte Eingaben und Insellösungen kosten jeden Tag Zeit und machen Fehler wahrscheinlicher.', 'Liste die Programme und Listen auf, in die ihr dieselben Daten mehrfach eintragt.'],
  'kunden'    => ['Marketing & Kundengewinnung', 'Schwankende Nachfrage, geringe Sichtbarkeit oder fehlende Vertriebsstruktur.', 'Positionierung, Kundenreise, Empfehlungs- und Vertriebsstrategie.', 'strategie', 'Ohne planbaren Kundenzufluss schwankt dein Umsatz, und gute Kapazitäten bleiben ungenutzt.', 'Frag deine fünf besten Kunden, warum sie bei dir kaufen. Ihre Antworten sind deine stärkste Botschaft.'],
  'energie'   => ['Energie- & Betriebskosten', 'Hohe oder schwer planbare Energie- und laufende Betriebsausgaben.', 'Kostenanalyse, Verbrauchstransparenz und strategische Optimierungsoptionen.', 'finanzen', 'Steigende und schwer planbare Betriebskosten fressen deine Marge, oft ohne dass es sofort auffällt.', 'Leg die Energie- und Fixkostenabrechnungen der letzten 12 Monate nebeneinander und markiere die größten Posten.'],
  'foerder'   => ['Fördermittel & Finanzierung', 'Unübersichtliche Programme und Unsicherheit über Voraussetzungen.', 'Förderorientierung, Vorprüfung und Planung der nächsten Antragsschritte.', 'offen', 'Wer die passenden Programme nicht kennt, lässt womöglich Zuschüsse liegen, die seinem Unternehmen zustehen könnten.', 'Mach den Förder-Check, deine Angaben sind dort schon eingetragen. Das dauert nur wenige Minuten.'],
  'strategie' => ['Strategie & Zukunft', 'Fehlende Wachstumsplanung, Nachfolge oder klare Zukunftsrichtung.', 'Geschäftsmodell-, Wachstums- und Zukunftsstrategie.', 'strategie', 'Ohne klare Richtung reagierst du nur noch, statt dein Unternehmen aktiv zu gestalten.', 'Beantworte für dich: Wo soll dein Unternehmen in drei Jahren stehen, und was hält dich heute davon ab?'],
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
function mailSenden($an, $betreff, $html, $text, $absender, $absenderName, $antwortAn = null, $anhang = null) {
  $grenze = 'oik' . bin2hex(random_bytes(8));
  $kopf  = "From: =?UTF-8?B?" . base64_encode($absenderName) . "?= <$absender>\r\n";
  if ($antwortAn) $kopf .= "Reply-To: $antwortAn\r\n";
  $alt = "--$grenze\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
       . "--$grenze\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
       . "--$grenze--";
  if ($anhang) {
    $aussen = 'oikm' . bin2hex(random_bytes(8));
    $kopf .= "MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"$aussen\"\r\n";
    $inhalt = "--$aussen\r\nContent-Type: multipart/alternative; boundary=\"$grenze\"\r\n\r\n$alt\r\n"
            . "--$aussen\r\nContent-Type: application/pdf; name=\"{$anhang['name']}\"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"{$anhang['name']}\"\r\n\r\n"
            . chunk_split(base64_encode($anhang['daten'])) . "--$aussen--";
  } else {
    $kopf .= "MIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=\"$grenze\"\r\n";
    $inhalt = $alt;
  }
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
$gespraechUrl = "mailto:$GESPRAECH?subject=" . rawurlencode('Kostenloses Strategiegespräch zum Unternehmer-Check') . '&body=' . rawurlencode("Hallo OIKANIA-Team,\n\nich habe den Unternehmer-Check gemacht und hätte gern ein kostenloses Gespräch.\n\nSo erreicht ihr mich gut: \n\nViele Grüße\n$name");

// ---- 1. Auswertung an den Kunden -------------------------------------------------
$anrede = preg_split('/\s+/', $name)[0];
$groesse = $wahl['size'] === 'solo' ? $FRAGEN['size']['solo'] : $FRAGEN['size'][$wahl['size']] . ' Mitarbeitende';
$ziel = $FRAGEN['goal'][$wahl['goal']];
$TIMING_TEXT = [
  'bald' => 'Du möchtest möglichst bald etwas verändern. Gut so: Je früher du deine wichtigsten Baustellen angehst, desto schneller spürst du Entlastung im Alltag und im Ergebnis.',
  'q'    => 'Du willst in den nächsten drei Monaten etwas verändern. Wenn du jetzt die Weichen stellst, sind in diesem Zeitraum schon spürbare Ergebnisse drin, zumal Förderanträge Vorlauf brauchen.',
  'jahr' => 'Du möchtest im nächsten Jahr etwas verändern. Nutze die Zeit bis dahin: Wer früh plant, kann Fördermittel rechtzeitig beantragen und startet ohne Hektik.',
  'info' => 'Du möchtest dich erst einmal informieren. Diese Auswertung ist dein Startpunkt, und ein kurzes Gespräch zeigt dir, welche Schritte sich für dich wirklich lohnen.',
];
$anzahlText = $liste ? (count($liste) === 1 ? '1 Schwerpunkt' : count($liste) . ' Schwerpunkte') . ($dringend ? ", davon $dringend dringend" : '') : 'kein akuter Handlungsbedarf';
$html = '<p>Hallo ' . $h($anrede) . ',</p><p>danke, dass du dir die Zeit für den OIKANIA Unternehmer-Check genommen hast. Hier ist deine persönliche, kostenlose Auswertung.</p>'
  . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;background:#1a1f41;border-radius:14px"><tr><td style="padding:24px 24px 22px;color:#eef0f8">'
  . '<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#e2b45e;font-weight:bold">Dein Ergebnis</div>'
  . '<div style="font-size:26px;line-height:1.25;font-weight:bold;margin:6px 0 10px;color:#ffffff">' . $h($headline) . '</div>'
  . '<div style="font-size:15px;color:#bcc0da">' . $h($FRAGEN['sector'][$wahl['sector']]) . ' · ' . $h($groesse) . '<br>Dein Ziel: <b style="color:#ffffff">' . $h($ziel) . '</b><br>Ergebnis: <b style="color:#e2b45e">' . $h($anzahlText) . '</b></div>'
  . '</td></tr></table>'
  . '<p>' . $h($TIMING_TEXT[$wahl['timing']]) . '</p>';
$text = "Hallo $anrede,\n\ndanke, dass du dir die Zeit für den OIKANIA Unternehmer-Check genommen hast. Hier ist deine persönliche, kostenlose Auswertung.\n\n"
  . "DEIN ERGEBNIS: $headline\n" . $FRAGEN['sector'][$wahl['sector']] . " · $groesse\nDein Ziel: $ziel\nErgebnis: $anzahlText\n\n" . $TIMING_TEXT[$wahl['timing']] . "\n\n";
if ($top) {
  $html .= '<p style="margin:24px 0 10px;font-size:18px"><b>Deine wichtigsten Schwerpunkte</b></p>';
  $text .= "DEINE WICHTIGSTEN SCHWERPUNKTE\n";
  foreach ($top as $n => $x) {
    $t = $THEMEN[$x['id']]; $hoch = $x['v'] === 3;
    $farbe = $hoch ? '#c0392b' : '#b9822c'; $prio = $hoch ? 'Hohe Priorität' : 'Mittlere Priorität';
    $html .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px;border:1px solid #d9dcea;border-left:5px solid ' . $farbe . ';border-radius:12px"><tr><td style="padding:18px 20px">'
      . '<div style="font-size:12px;color:' . $farbe . ';font-weight:bold;letter-spacing:1px;text-transform:uppercase">Schwerpunkt ' . ($n + 1) . ' · ' . $prio . '</div>'
      . '<div style="font-size:20px;font-weight:bold;color:#1a1f41;margin:4px 0 6px">' . $h($t[0]) . '</div>'
      . '<div style="font-size:15px;color:#4f5470;margin-bottom:12px">' . $h($t[1]) . '</div>'
      . '<div style="font-size:15px;margin:0 0 10px"><b style="color:#c0392b">Was es dich kosten kann:</b> ' . $h($t[4]) . '</div>'
      . '<div style="font-size:15px;margin:0 0 10px"><b style="color:#2f8e94">Dein erster Schritt, heute machbar:</b> ' . $h($t[5]) . '</div>'
      . '<div style="font-size:15px;padding-top:10px;border-top:1px solid #eceef6"><b style="color:#1a1f41">Mit Begleitung lösen:</b> ' . $h($t[2]) . '</div>'
      . '</td></tr></table>';
    $text .= ($n + 1) . ". {$t[0]} ($prio)\n   {$t[1]}\n   Was es dich kosten kann: {$t[4]}\n   Dein erster Schritt: {$t[5]}\n   Mit Begleitung lösen: {$t[2]}\n\n";
  }
  if ($rest) {
    $namen = array_map(function ($x) use ($THEMEN) { return $THEMEN[$x['id']][0]; }, $rest);
    $html .= '<p style="color:#4f5470">Außerdem auf deiner Liste: <b>' . $h(implode(', ', $namen)) . '</b>. Auch diese Themen schauen wir uns im Gespräch gern mit dir an.</p>';
    $text .= "Außerdem auf deiner Liste: " . implode(', ', $namen) . "\n\n";
  }
} else {
  $html .= '<p>Du hast aktuell bei keinem der zehn Themen Handlungsbedarf markiert. Schön! Ein regelmäßiger Blick lohnt sich trotzdem, zum Beispiel einmal im Jahr.</p>';
  $text .= "Du hast aktuell bei keinem der zehn Themen Handlungsbedarf markiert. Ein regelmäßiger Blick lohnt sich trotzdem, zum Beispiel einmal im Jahr.\n\n";
}
$hebel = $top ? 'welcher deiner Schwerpunkte den größten Hebel für dein Ziel „' . $ziel . '“ hat' : 'wo in deinem Unternehmen noch ungenutztes Potenzial steckt';
$html .= '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 8px;background:#fbf5e9;border:1px solid #ecd9b0;border-radius:14px"><tr><td style="padding:22px 22px 18px">'
  . '<div style="font-size:20px;font-weight:bold;color:#1a1f41;margin-bottom:8px">Jetzt die Schwachstellen beseitigen, bevor sie mehr kosten</div>'
  . '<p style="margin:0 0 10px">Erkennen ist der erste Schritt. Den Unterschied macht die Umsetzung. In einem <b>kostenlosen Strategiegespräch</b> klären wir gemeinsam mit dir:</p>'
  . '<ul style="margin:0 0 14px;padding-left:20px">'
  . '<li>' . $h($hebel) . ',</li>'
  . '<li>welche Lösungen und Partner aus dem OIKANIA-Netzwerk zu deinem Unternehmen passen,</li>'
  . ($foerderMoeglich ? '<li>ob und wie die Begleitung deiner Unternehmensentwicklung gefördert werden kann.</li>' : '<li>wie du die nächsten Schritte konkret und ohne Umwege planst.</li>')
  . '</ul>'
  . $knopf($gespraechUrl, 'Kostenloses Strategiegespräch vereinbaren')
  . ($foerderMoeglich ? $knopf($fcUrl, 'Fördermöglichkeiten prüfen', true) : '')
  . '<div style="font-size:13px;color:#4f5470;margin-top:8px">Kostenlos und unverbindlich. Du kannst auch einfach auf diese E-Mail antworten.</div>'
  . '</td></tr></table>'
  . ($foerderMoeglich ? '<p style="font-size:14px;color:#4f5470">Im Förder-Check sind deine Themen und die Größe deines Unternehmens schon eingetragen. Für Themen wie diese gibt es oft Zuschüsse über BAFA oder INQA.</p>'
                      : '<p style="font-size:14px;color:#4f5470">Förderprogramme wie BAFA und INQA richten sich an kleine und mittlere Unternehmen. Im OIKANIA-Netzwerk gibt es trotzdem Partner für deine Themen.</p>')
  . '<p>Herzliche Grüße<br>Dein OIKANIA-Team</p>'
  . '<p style="font-size:14px;color:#4f5470"><b>P.S.</b> Jeder Monat, in dem ein dringendes Thema liegen bleibt, kostet Zeit, Nerven und Geld. Antworte einfach mit deinem Terminwunsch, dann melden wir uns persönlich bei dir.</p>';
$text .= "JETZT DIE SCHWACHSTELLEN BESEITIGEN, BEVOR SIE MEHR KOSTEN\nIn einem kostenlosen Strategiegespräch klären wir mit dir, $hebel, welche Lösungen und Partner passen"
  . ($foerderMoeglich ? " und ob die Begleitung gefördert werden kann" : '') . ".\nAntworte einfach auf diese E-Mail mit deinem Terminwunsch oder schreib an $GESPRAECH.\n"
  . ($foerderMoeglich ? "FÖRDERMÖGLICHKEITEN PRÜFEN: $fcUrl\n" : '') . "\nHerzliche Grüße\nDein OIKANIA-Team\n\nP.S. Jeder Monat, in dem ein dringendes Thema liegen bleibt, kostet Zeit, Nerven und Geld.\n";

// PDF-Auswertung zum Anhängen (falls die Erzeugung scheitert, geht die Mail ohne PDF raus)
$pdf = null;
if (is_file(__DIR__ . '/lib/uc-pdf.php')) {
  require_once __DIR__ . '/lib/uc-pdf.php';
  $pdf = ucPdfErzeugen([
    'anrede' => $anrede, 'name' => $name, 'firma' => $firma, 'datum' => date('d.m.Y'), 'basis' => preg_replace('#^https://#', '', $basis),
    'headline' => $headline, 'branche' => $FRAGEN['sector'][$wahl['sector']], 'groesse' => $groesse, 'ziel' => $ziel, 'anzahl' => $anzahlText,
    'timingText' => $TIMING_TEXT[$wahl['timing']], 'foerder' => $foerderMoeglich, 'kontakt' => $GESPRAECH,
    'top' => array_map(function ($x) use ($THEMEN) { $t = $THEMEN[$x['id']];
      return ['name' => $t[0], 'problem' => $t[1], 'loesung' => $t[2], 'risiko' => $t[4], 'schritt' => $t[5], 'hoch' => $x['v'] === 3]; }, $top),
    'rest' => array_map(function ($x) use ($THEMEN) { return $THEMEN[$x['id']][0]; }, $rest),
    'gespraech' => array_values(array_filter([
      $top ? 'welcher deiner Schwerpunkte den größten Hebel für dein Ziel „' . $ziel . '“ hat' : 'wo in deinem Unternehmen noch ungenutztes Potenzial steckt',
      'welche Lösungen und Partner aus dem OIKANIA-Netzwerk zu deinem Unternehmen passen',
      $foerderMoeglich ? 'ob und wie die Begleitung deiner Unternehmensentwicklung gefördert werden kann' : 'wie du die nächsten Schritte konkret planst',
    ])),
  ]);
}
if ($pdf) {
  $html = str_replace('Hier ist deine persönliche, kostenlose Auswertung.</p>', 'Hier ist deine persönliche, kostenlose Auswertung. <b>Im Anhang findest du sie zusätzlich als PDF</b> zum Speichern, Ausdrucken oder Weitergeben.</p>', $html);
  $text = str_replace('Hier ist deine persönliche, kostenlose Auswertung.', 'Hier ist deine persönliche, kostenlose Auswertung. Im Anhang findest du sie zusätzlich als PDF.', $text);
}
$pdfName = 'OIKANIA-Unternehmer-Check-' . date('Y-m-d') . '.pdf';

$ok = mailSenden($email, 'Deine kostenlose Auswertung: OIKANIA Unternehmer-Check', $rahmen($html), $text, $ABSENDER, $ABSENDER_NAME, $EMPFAENGER,
  $pdf ? ['name' => $pdfName, 'daten' => $pdf] : null);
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

antwort(200, ['ok' => true, 'pdf' => (bool)$pdf]);
