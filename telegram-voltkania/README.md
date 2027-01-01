# Voltkania Telegram-Kanal (@voltag_oikania)

Dieser Kanal wird von Claude betrieben, nicht von der GitHub Action in `telegram/` (die ist für @oikania).
Der Ordner verbindet ihn mit dem OIKANIA-Cockpit:

- `schalter.json` – vom Cockpit gesetzt, wird vor jedem Post gelesen.
  `aktiv` stoppt alles, `news_aktiv` / `strompreis_aktiv` / `infoabend_aktiv` stoppen einzelne Teile.
- `status.json` – schreibt Claude nach jedem Lauf: heutige Posts (Strompreis, Infoabend, News mit Status),
  Zeitplan und die letzten 30 Posts. Nur öffentliche Inhalte, keine Zugangsdaten.

Zeitplan (Berliner Zeit): 06:47 News-Entwürfe, 08:07 / 12:07 / 20:07 je ein News-Post,
18:00 Strompreis für morgen (DE + AT), donnerstags zusätzlich der Zoom-Infoabend.
Der Inhalt dieses Ordners wird von keiner GitHub Action verarbeitet.
