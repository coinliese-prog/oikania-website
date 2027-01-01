# OIKANIA Telegram-Kanal (@oikania), automatisch

- `beitraege/JJJJ-MM-TT.json` – ein Beitrag pro Tag. Typen: `foto` (Bild + Text), `text`, `umfrage`, `quiz`.
- `bilder/` – fertige Bilder; erzeugt mit `python3 telegram/werkzeug/bilder.py` aus `bild_vorlage` (Fotos aus `site/assets/`).
- Platzhalter im Text: `{{link}}` (oikania.info), `{{termine:7}}` (Termine der nächsten 7 Tage aus dem Eventkalender),
  `{{umfrage:JJJJ-MM-TT}}` (Ergebnis der Umfrage von diesem Tag). Links auf oikania.info/.com bekommen automatisch
  `utm_source=telegram&utm_campaign=tg-JJJJMMTT`.
- `einstellungen.json` – `"aktiv": false` stoppt den Versand sofort.
- `daten/` – schreibt die GitHub Action: `gesendet.json` (Versandprotokoll), `umfragen.json` (Stimmen), `statistik.csv` (Aufrufe/Reaktionen je Beitrag und Tag, aus t.me/s/oikania).
- Versand: `.github/workflows/telegram.yml`, täglich 8:10 Uhr Berliner Zeit (nur vom Branch main), Secret `TELEGRAM_BOT_TOKEN`.
  Von Hand: Actions → Telegram-Kanal → Run workflow, Modus `pruefen` (nur Verbindung prüfen), `test` (an Test-Chat), `posten`, `statistik`.
