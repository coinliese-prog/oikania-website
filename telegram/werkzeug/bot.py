#!/usr/bin/env python3
"""OIKANIA Telegram-Bot: täglicher Beitrag, Zahlen sammeln, Verbindung prüfen.

Aufruf (läuft in der GitHub Action .github/workflows/telegram.yml):
  python telegram/werkzeug/bot.py pruefen      # Bot + Admin-Rechte im Kanal prüfen, postet nichts
  python telegram/werkzeug/bot.py posten       # Beitrag von heute senden (nur wenn aktiv + Uhrzeit erreicht)
  python telegram/werkzeug/bot.py posten --datum 2027-01-04 --erzwingen
  python telegram/werkzeug/bot.py statistik    # Aufrufe/Reaktionen aus t.me/s/<kanal> + Umfrage-Stimmen speichern
  python telegram/werkzeug/bot.py vorschau --datum 2027-01-10   # Text mit ersetzten Platzhaltern anzeigen

Der Token kommt nur aus der Umgebungsvariable TELEGRAM_BOT_TOKEN (GitHub-Secret).
"""
import argparse, csv, datetime as dt, html, json, os, re, sys, urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

import requests

BASIS = Path(__file__).resolve().parent.parent
EINST = json.loads((BASIS / "einstellungen.json").read_text(encoding="utf-8"))
TZ = ZoneInfo(EINST.get("zeitzone", "Europe/Berlin"))
GESENDET = BASIS / "daten" / "gesendet.json"
UMFRAGEN = BASIS / "daten" / "umfragen.json"
STATISTIK = BASIS / "daten" / "statistik.csv"
SUPABASE_URL = "https://abpittlfxejcsggsbumz.supabase.co"
SUPABASE_KEY = "sb_publishable_LTW6lIiIq-522snMTFcfoQ_fVMFmmEk"  # öffentlicher Schlüssel (steht auch in site/assets/config.js)
WOCHENTAG = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]


def lade(p, leer):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return leer


def speichere(p, daten):
    p.write_text(json.dumps(daten, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def api(methode, daten=None, dateien=None):
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    if not token:
        sys.exit("::error::Secret TELEGRAM_BOT_TOKEN fehlt (GitHub > Settings > Secrets and variables > Actions)")
    r = requests.post(f"https://api.telegram.org/bot{token}/{methode}", data=daten, files=dateien, timeout=60)
    j = r.json()
    if not j.get("ok"):
        sys.exit(f"::error::Telegram {methode}: {j.get('description')}")
    return j["result"]


# ---------- Platzhalter ----------

def termine(tage, ab):
    """Öffentliche Termine aus dem Eventkalender der Website (inkl. wöchentlicher Wiederholungen)."""
    r = requests.get(f"{SUPABASE_URL}/rest/v1/events", timeout=30, headers={"apikey": SUPABASE_KEY},
                     params={"select": "title,starts_at,recurrence,recurrence_until", "is_public": "eq.true"})
    r.raise_for_status()
    bis = ab + dt.timedelta(days=tage)
    liste = []
    for e in r.json():
        start = dt.datetime.fromisoformat(e["starts_at"].replace("Z", "+00:00")).astimezone(TZ)
        ende = dt.date.fromisoformat(e["recurrence_until"][:10]) if e.get("recurrence_until") else None
        schritt = {"daily": 1, "weekly": 7}.get(e.get("recurrence"))
        t = start
        if schritt and t.date() < ab:
            t += dt.timedelta(days=((ab - t.date()).days // schritt) * schritt)
            while t.date() < ab:
                t += dt.timedelta(days=schritt)
        while ab <= t.date() < bis and (not ende or t.date() <= ende):
            liste.append((t, e["title"]))
            if not schritt:
                break
            t += dt.timedelta(days=schritt)
    liste.sort()
    if not liste:
        return "Diese Woche stehen noch keine Termine im Kalender."
    return "\n".join(f"▫️ {WOCHENTAG[t.weekday()]} {t:%d.%m.}, {t:%H:%M} Uhr: {html.escape(titel)}" for t, titel in liste)


def umfrage_ergebnis(datum):
    info = lade(GESENDET, {}).get(datum, {})
    poll = lade(UMFRAGEN, {}).get(str(info.get("poll_id")), {})
    optionen = poll.get("optionen") or []
    gesamt = sum(o["stimmen"] for o in optionen)
    if not gesamt:
        return "Noch keine Stimmen, du kannst weiterhin abstimmen."
    zeilen = [f"▫️ {html.escape(o['text'])}: {round(100 * o['stimmen'] / gesamt)} %"
              for o in sorted(optionen, key=lambda o: -o["stimmen"])]
    return "\n".join(zeilen) + f"\n({gesamt} Stimmen)"


def ersetze(text, heute):
    text = text.replace("{{link}}", EINST["link_basis"])
    text = re.sub(r"\{\{termine:(\d+)\}\}", lambda m: termine(int(m.group(1)), heute), text)
    text = re.sub(r"\{\{umfrage:(\d{4}-\d\d-\d\d)\}\}", lambda m: umfrage_ergebnis(m.group(1)), text)
    return text


def link_mit_herkunft(text, datum):
    """Hängt an Links auf oikania.info/.com eine Herkunft an, damit Klicks und Registrierungen zuordenbar sind."""
    kennung = "tg-" + datum.replace("-", "")
    def f(m):
        url = m.group(0)
        if "utm_source=" in url:
            return url
        return url + ("&" if "?" in url else "?") + f"utm_source=telegram&utm_campaign={kennung}"
    return re.sub(r"https://(?:www\.)?oikania\.(?:info|com)[^\s\"<)]*", f, text)


# ---------- Befehle ----------

def pruefen(_):
    ich = api("getMe")
    print(f"Bot: @{ich['username']} ({ich['first_name']})")
    chat = api("getChat", {"chat_id": EINST["kanal"]})
    print(f"Kanal: {chat.get('title')} ({EINST['kanal']})", "Diskussionsgruppe verknüpft" if chat.get("linked_chat_id") else "KEINE Diskussionsgruppe verknüpft")
    rk = chat.get("available_reactions")
    print("Erlaubte Reaktionen:", "alle" if rk is None else " ".join(r.get("emoji", r.get("type", "?")) for r in rk) or "keine")
    m = api("getChatMember", {"chat_id": EINST["kanal"], "user_id": ich["id"]})
    print("Rolle im Kanal:", m.get("status"), "| darf posten:", m.get("can_post_messages"))
    if m.get("status") != "administrator" or not m.get("can_post_messages"):
        sys.exit("::error::Bot ist noch kein Admin mit Recht 'Nachrichten senden'")
    print("Alles bereit. Versand aktiv:", EINST.get("aktiv"))


def beitrag_laden(datum):
    p = BASIS / "beitraege" / f"{datum}.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def posten(a):
    jetzt = dt.datetime.now(TZ)
    datum = a.datum or jetzt.date().isoformat()
    if not a.erzwingen:
        if not EINST.get("aktiv"):
            print("Versand ist ausgeschaltet (einstellungen.json: aktiv=false).")
            return
        h, m = map(int, EINST["uhrzeit"].split(":"))
        if jetzt.hour * 60 + jetzt.minute < h * 60 + m - 15:  # GitHub startet geplante Läufe oft etwas später
            print(f"Noch zu früh ({jetzt:%H:%M}, Versand ab {EINST['uhrzeit']}).")
            return
    gesendet = lade(GESENDET, {})
    if datum in gesendet and not a.nochmal:
        print(f"Beitrag {datum} wurde schon gesendet.")
        return
    b = beitrag_laden(datum)
    if not b:
        print(f"::warning::Kein Beitrag für {datum} geplant.")
        return
    tag = dt.date.fromisoformat(datum)
    text = link_mit_herkunft(ersetze(b.get("text", ""), tag), datum)
    ziel = a.ziel or EINST["kanal"]
    basis = {"chat_id": ziel, "parse_mode": "HTML"}
    typ = b["typ"]
    if typ == "foto":
        with open(BASIS / "bilder" / b["bild"], "rb") as f:
            r = api("sendPhoto", {**basis, "caption": text}, {"photo": f})
    elif typ == "text":
        r = api("sendMessage", {**basis, "text": text, "link_preview_options": json.dumps({"is_disabled": not b.get("vorschau", False)})})
    elif typ in ("umfrage", "quiz"):
        daten = {"chat_id": ziel, "question": b["frage"], "options": json.dumps([{"text": o} for o in b["optionen"]]),
                 "is_anonymous": "true"}
        if typ == "quiz":
            daten.update(type="quiz", correct_option_id=b["richtig"], explanation=b.get("erklaerung", ""))
        r = api("sendPoll", daten)
    else:
        sys.exit(f"::error::Unbekannter Typ {typ}")
    eintrag = {"message_id": r["message_id"], "typ": typ, "gesendet": jetzt.isoformat(timespec="seconds"), "ziel": ziel}
    if r.get("poll"):
        eintrag["poll_id"] = r["poll"]["id"]
        u = lade(UMFRAGEN, {})
        u[r["poll"]["id"]] = {"datum": datum, "frage": r["poll"]["question"],
                              "optionen": [{"text": o["text"], "stimmen": o["voter_count"]} for o in r["poll"]["options"]]}
        speichere(UMFRAGEN, u)
    if ziel == EINST["kanal"]:
        gesendet[datum] = eintrag
        speichere(GESENDET, gesendet)
    print(f"Gesendet: {datum} ({typ}) an {ziel}, Nachricht {r['message_id']}")


def zahl(s):
    s = s.strip().replace(",", ".")
    f = {"K": 1e3, "M": 1e6}.get(s[-1:].upper(), 1)
    return int(float(s.rstrip("KkMm")) * f) if s else 0


def statistik(_):
    # 1) Umfrage-Stimmen: Telegram schickt dem Bot Updates zu seinen eigenen Umfragen
    if os.environ.get("TELEGRAM_BOT_TOKEN"):
        u = lade(UMFRAGEN, {})
        letzte = None
        for upd in api("getUpdates", {"allowed_updates": json.dumps(["poll"]), "timeout": 0}):
            p = upd.get("poll")
            if p and p["id"] in u:
                u[p["id"]]["optionen"] = [{"text": o["text"], "stimmen": o["voter_count"]} for o in p["options"]]
                u[p["id"]]["gesamt"] = p.get("total_voter_count")
            letzte = upd["update_id"]
        if letzte:
            api("getUpdates", {"offset": letzte + 1, "timeout": 0})  # bestätigt die gelesenen Updates
        speichere(UMFRAGEN, u)
    # 2) Aufrufe + Reaktionen aus der öffentlichen Kanal-Vorschau
    req = urllib.request.Request(f"https://t.me/s/{EINST['kanal_name']}", headers={"User-Agent": "Mozilla/5.0"})
    seite = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")
    abo = re.search(r'tgme_header_counter">([\d.,\sKM]+)\s*(?:subscribers|Abonnenten)', seite)
    abonnenten = zahl(abo.group(1).replace(" ", "")) if abo else ""
    heute = dt.datetime.now(TZ).date().isoformat()
    zeilen = []
    for block in re.split(r'(?=<div class="tgme_widget_message_wrap)', seite)[1:]:
        post = re.search(r'data-post="[^"/]+/(\d+)"', block)
        if not post:
            continue
        views = re.search(r'tgme_widget_message_views">([^<]+)<', block)
        reaktionen = re.findall(r'class="tgme_reaction[^"]*">(.*?)</span>', block, re.S)
        detail, summe = [], 0
        for rk in reaktionen:
            emoji = re.search(r"<b>([^<]+)</b>", rk)
            anzahl = re.sub(r"<[^>]+>", "", rk).strip()
            anzahl = re.search(r"([\d.,]+[KM]?)\s*$", anzahl)
            n = zahl(anzahl.group(1)) if anzahl else 0
            summe += n
            detail.append(f"{emoji.group(1) if emoji else '?'}{n}")
        zeilen.append([heute, post.group(1), zahl(views.group(1)) if views else "", summe, " ".join(detail), abonnenten])
    # pro Tag und Beitrag nur eine Zeile (neuester Stand ersetzt älteren vom selben Tag)
    alt = []
    if STATISTIK.exists():
        with open(STATISTIK, encoding="utf-8") as f:
            alt = list(csv.reader(f, delimiter=";"))[1:]
    neu_keys = {(z[0], z[1]) for z in zeilen}
    alle = [z for z in alt if (z[0], z[1]) not in neu_keys] + [[str(x) for x in z] for z in zeilen]
    with open(STATISTIK, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["datum", "beitrag", "aufrufe", "reaktionen", "reaktionen_detail", "abonnenten"])
        w.writerows(alle)
    print(f"Abonnenten: {abonnenten}, {len(zeilen)} Beiträge gelesen.")
    for z in zeilen[-5:]:
        print("  ", z)


def vorschau(a):
    datum = a.datum or dt.datetime.now(TZ).date().isoformat()
    b = beitrag_laden(datum)
    if not b:
        sys.exit(f"Kein Beitrag für {datum}")
    print(json.dumps(b, ensure_ascii=False, indent=2))
    if b.get("text"):
        print("---\n" + link_mit_herkunft(ersetze(b["text"], dt.date.fromisoformat(datum)), datum))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("befehl", choices=["pruefen", "posten", "statistik", "vorschau"])
    ap.add_argument("--datum")
    ap.add_argument("--erzwingen", action="store_true", help="ohne Prüfung von aktiv/Uhrzeit senden")
    ap.add_argument("--nochmal", action="store_true", help="auch senden, wenn schon gesendet")
    ap.add_argument("--ziel", help="anderer Chat statt Kanal, z. B. für Testbeiträge")
    a = ap.parse_args()
    {"pruefen": pruefen, "posten": posten, "statistik": statistik, "vorschau": vorschau}[a.befehl](a)
