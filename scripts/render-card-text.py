# Renders fixed Bangla lines for share cards to transparent PNGs with real text shaping (Chrome).
import sys, pathlib, base64
from playwright.sync_api import sync_playwright
root = pathlib.Path(sys.argv[1])
fonts = root / "public/fonts"
out = root / "assets/card-text"
LINES = {
  "my-prediction": ("আমার প্রেডিকশন", 700, 44, "#94A3B8"),
  "what-do-you-think": ("তুমি কী মনে করো?", 700, 52, "#F8FAFC"),
  "predict-cta": ("প্রেডিক্ট করো MatchMind-এ", 600, 34, "#22C55E"),
  "badge-exact": ("মিলে গেছে! হুবহু স্কোর", 700, 40, "#052E16"),
  "badge-close": ("ব্যবধানও মিলেছে!", 700, 40, "#052E16"),
  "badge-outcome": ("ফলাফল মিলেছে!", 700, 40, "#052E16"),
  "badge-miss": ("এবার মেলেনি", 700, 40, "#F8FAFC"),
  "points": ("পয়েন্ট", 700, 40, "#052E16"),
  "match-cta": ("কে জিতবে? প্রেডিক্ট করো", 700, 56, "#F8FAFC"),
  "free-game": ("ফ্রি খেলা · পয়েন্ট জেতো · বন্ধুদের চ্যালেঞ্জ করো", 600, 30, "#94A3B8"),
}
def data_url(name):
  return "data:font/woff2;base64," + base64.b64encode((fonts / name).read_bytes()).decode()
# Fonts are inlined as data URLs so Chrome never needs file:// or network access.
css = "".join(
  f"@font-face{{font-family:H;font-weight:{w};src:url('{data_url(f'hind-siliguri-bengali-{w}-normal.woff2')}') format('woff2')}}"
  f"@font-face{{font-family:H;font-weight:{w};src:url('{data_url(f'hind-siliguri-latin-{w}-normal.woff2')}') format('woff2');unicode-range:U+0000-00FF}}"
  for w in (400,600,700))
with sync_playwright() as p:
  b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
  pg = b.new_page(device_scale_factor=2)
  for key,(text,w,size,color) in LINES.items():
    pg.set_content(f"<html><head><style>{css} body{{margin:0;background:transparent}} span{{font-family:H;font-weight:{w};font-size:{size}px;color:{color};line-height:1.35;padding:0 2px;display:inline-block;white-space:nowrap}}</style></head><body><span id=t>{text}</span></body></html>")
    pg.evaluate(f"document.fonts.load('{w} {size}px H', 'Aa' + {text!r}).then(() => document.fonts.ready)")
    pg.wait_for_timeout(200)
    pg.locator("#t").screenshot(path=str(out/f"{key}.png"), omit_background=True)
    print(key)
  b.close()
