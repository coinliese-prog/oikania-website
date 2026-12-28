# OIKANIA Website

- `site/` ist der komplette Stand für den Testserver **oikania.info**.
- Jede Änderung an `site/` auf `main` wird automatisch per SFTP nach oikania.info hochgeladen (`.github/workflows/testserver.yml`).
- Zugangsdaten liegen nur als Repository-Secrets (`SFTP_SERVER`, `SFTP_BENUTZER`, `SFTP_PASSWORT`).

## Nur für den Testserver (nie auf oikania.com kopieren)
`site/.htaccess`, `site/.htpasswd`, `site/robots.txt`, `site/pfad.php`

## Server-eigene Dateien
`assets/styles.css`, `assets/config.js`, `assets/profile.js`, `assets/common.js` stammen vom Live-Server und werden nicht umgeschrieben.
