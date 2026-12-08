#!/usr/bin/env python3
"""
tools/make-icons.py — همهٔ آیکن‌های APEX را از یک لوگو می‌سازد.

    python3 tools/make-icons.py            (نیاز: pip install pillow)

ورودی : branding/apex-logo.png   — مربعی، دست‌کم 1024×1024، ترجیحاً با پس‌زمینهٔ شفاف
         branding/brand.json      — رنگِ پس‌زمینهٔ آیکنِ اندروید و صفحهٔ آغاز
خروجی:
  apex/icons/                         وب و صفحهٔ آغاز (favicon، 192، 512، maskable، apple-touch)
  branding/generated/android/         ورودیِ @capacitor/assets (icon-only، foreground، background، splash)
آیکنِ ویندوز را خودِ ورک‌فلو با «cargo tauri icon branding/apex-logo.png» می‌سازد.
"""
import json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'branding', 'apex-logo.png')
BRAND = json.load(open(os.path.join(ROOT, 'branding', 'brand.json'), encoding='utf-8'))
BG = BRAND.get('background', '#0f2a4a')
WEB = os.path.join(ROOT, 'apex', 'icons')
AND = os.path.join(ROOT, 'branding', 'generated', 'android')

def rgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

logo = Image.open(SRC).convert('RGBA')
if logo.width != logo.height:
    s = max(logo.width, logo.height); sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    sq.paste(logo, ((s - logo.width) // 2, (s - logo.height) // 2)); logo = sq
if logo.width < 512:
    print('هشدار: لوگو کوچک است (%dpx). دست‌کم 1024px پیشنهاد می‌شود.' % logo.width, file=sys.stderr)

def fit(img, size, scale=1.0, bg=None):
    canvas = Image.new('RGBA', (size, size), (rgb(bg) + (255,)) if bg else (0, 0, 0, 0))
    inner = max(1, int(size * scale))
    im = img.resize((inner, inner), Image.LANCZOS)
    canvas.paste(im, ((size - inner) // 2, (size - inner) // 2), im)
    return canvas

os.makedirs(WEB, exist_ok=True); os.makedirs(AND, exist_ok=True)
fit(logo, 192).save(os.path.join(WEB, 'icon-192.png'))
fit(logo, 512).save(os.path.join(WEB, 'icon-512.png'))
fit(logo, 192, 0.72, BG).save(os.path.join(WEB, 'icon-maskable-192.png'))
fit(logo, 512, 0.72, BG).save(os.path.join(WEB, 'icon-maskable-512.png'))
fit(logo, 180, 0.86, BG).convert('RGB').save(os.path.join(WEB, 'apple-touch-icon.png'))
fit(logo, 64).save(os.path.join(WEB, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])

fit(logo, 1024).save(os.path.join(AND, 'icon-only.png'))
fit(logo, 1024, 0.62).save(os.path.join(AND, 'icon-foreground.png'))
Image.new('RGBA', (1024, 1024), rgb(BG) + (255,)).save(os.path.join(AND, 'icon-background.png'))
for name, bg in (('splash.png', BRAND.get('splash', '#ffffff')), ('splash-dark.png', BRAND.get('splash_dark', '#0b1220'))):
    fit(logo, 2732, 0.22, bg).convert('RGB').save(os.path.join(AND, name))
print('✓ آیکن‌ها ساخته شد: apex/icons/ و branding/generated/android/')
