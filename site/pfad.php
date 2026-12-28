<?php
// NUR TESTSERVER: zeigt den Serverpfad für die .htaccess an. Nach dem Einrichten löschen.
header('Content-Type: text/plain; charset=utf-8');
echo "Pfad für AuthUserFile:\n" . __DIR__ . "/.htpasswd\n";
