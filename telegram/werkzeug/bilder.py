#!/usr/bin/env python3
"""Erstellt die Bilder für geplante Beiträge im OIKANIA-Stil (Foto oben, Spruch + Frage unten).

Aufruf: python3 telegram/werkzeug/bilder.py            # alle Beiträge mit "bild_vorlage", deren Bild fehlt
        python3 telegram/werkzeug/bilder.py --alle     # alle neu erstellen
Braucht Node.js mit Playwright (Chromium). Fotos kommen aus site/assets/.
"""
import base64, html, json, subprocess, sys, tempfile
from pathlib import Path

BASIS = Path(__file__).resolve().parent.parent
ASSETS = BASIS.parent / "site" / "assets"
MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2"}


def daten_url(p):
    return f"data:{MIME[p.suffix.lower()]};base64," + base64.b64encode(p.read_bytes()).decode()


def font(name, datei, gewicht, stil="normal"):
    return f"@font-face{{font-family:'{name}';src:url({daten_url(ASSETS / 'fonts' / datei)});font-weight:{gewicht};font-style:{stil}}}"


FONTS = "".join([
    font("Serif", "InstrumentSerif-normal-400-latin-2d243d.woff2", 400),
    font("Serif", "InstrumentSerif-normal-400-latin-ext-28cfb3.woff2", 400),
    font("Serif", "InstrumentSerif-italic-400-latin-52a6c2.woff2", 400, "italic"),
    font("Sans", "Figtree-normal-600-latin-dab710.woff2", 600),
    font("Sans", "Figtree-normal-600-latin-ext-c15953.woff2", 600),
    font("Sans", "Figtree-normal-400-latin-dab710.woff2", 400),
])


def seite(v):
    foto = daten_url(ASSETS / v["foto"])
    logo = daten_url(ASSETS / "oikania-logo-2026.png")
    pos = v.get("foto_position", "center")
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{FONTS}
*{{margin:0;box-sizing:border-box}}
body{{width:1080px;height:1350px;background:#1a1f41;font-family:Sans;color:#eef0f8;overflow:hidden}}
.foto{{height:900px;background:url({foto}) {pos}/cover;position:relative}}
.foto:after{{content:"";position:absolute;inset:auto 0 0 0;height:260px;background:linear-gradient(to bottom,rgba(26,31,65,0),#1a1f41)}}
.marke{{position:absolute;top:44px;left:48px;display:flex;align-items:center;gap:14px;background:rgba(255,255,255,.92);color:#1a1f41;padding:10px 24px 10px 12px;border-radius:40px;z-index:2}}
.marke img{{width:46px;height:46px}} .marke span{{font-weight:600;letter-spacing:.18em;font-size:24px}}
.etikett{{position:absolute;top:50px;right:48px;z-index:2;background:#b9822c;color:#1a1407;font-weight:600;font-size:24px;padding:10px 22px;border-radius:30px;letter-spacing:.04em}}
.text{{position:absolute;left:84px;right:84px;top:700px;bottom:110px;z-index:2;display:flex;flex-direction:column;justify-content:center}}
.spruch{{font-family:Serif;font-size:{v.get('groesse', 96)}px;line-height:1.08;color:#fff}}
.spruch em{{color:#d9a54a;font-style:italic}}
.linie{{width:90px;height:4px;background:#b9822c;margin:36px 0 28px}}
.frage{{font-size:40px;line-height:1.35;color:#eef0f8;font-weight:600}}
.klein{{position:absolute;bottom:48px;left:84px;right:84px;display:flex;justify-content:space-between;font-size:24px;color:#bcc0da}}
</style></head><body>
<div class="foto"><div class="marke"><img src="{logo}"><span>OIKANIA</span></div>
{f'<div class="etikett">{html.escape(v["etikett"])}</div>' if v.get("etikett") else ''}</div>
<div class="text"><div class="spruch">{v["spruch"]}</div><div class="linie"></div>
<div class="frage">{v.get("frage", "")}</div></div>
<div class="klein"><span>t.me/oikania</span><span>oikania.info</span></div>
</body></html>"""


NODE = r"""
const {chromium}=require('playwright');const auftraege=JSON.parse(process.argv[1]);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
for(const [html,ziel] of auftraege){await p.goto('file://'+html);await p.waitForTimeout(300);
await p.screenshot({path:ziel,type:'jpeg',quality:88});console.log('Bild:',ziel)}await b.close()})();
"""


def main():
    alle = "--alle" in sys.argv
    tmp = Path(tempfile.mkdtemp())
    auftraege = []
    for p in sorted((BASIS / "beitraege").glob("*.json")):
        b = json.loads(p.read_text(encoding="utf-8"))
        v = b.get("bild_vorlage")
        if not v:
            continue
        ziel = BASIS / "bilder" / b["bild"]
        if ziel.exists() and not alle:
            continue
        h = tmp / (p.stem + ".html")
        h.write_text(seite(v), encoding="utf-8")
        auftraege.append([str(h), str(ziel)])
    if auftraege:
        subprocess.run(["node", "-e", NODE, json.dumps(auftraege)], check=True)


if __name__ == "__main__":
    main()
