"""Generate Coda's original icon and optional store tiles. Pillow; no network or fonts in the upload ZIP."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import os

root = Path(__file__).resolve().parents[1]
out = root / 'docs/launch/store-0.6.0/images'
out.mkdir(parents=True, exist_ok=True)
icons = root / 'icons'
icons.mkdir(exist_ok=True)
forest, paper, ink, gold = '#214a3c', '#fcfaf3', '#203e32', '#f1cd72'

def mark(n):
    im = Image.new('RGBA', (512,512)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((64,64,447,447), 86, fill=forest)
    # Open C like the edge of a turned page. The gold stroke is a margin annotation.
    d.arc((133,113,385,365), 44, 316, fill=paper, width=37)
    d.rounded_rectangle((249,378,396,404), 13, fill=gold)
    return im.resize((n,n), Image.Resampling.LANCZOS)
for n in (16,32,48,128): mark(n).save(icons / f'{n}.png')
mark(128).save(out/'icon-128.png'); mark(300).save(out/'edge-logo-300.png')

def font(size, kind):
    name = {'latin':'/System/Library/Fonts/Avenir Next.ttc','serif':'/System/Library/Fonts/Supplemental/Baskerville.ttc','zh':'/System/Library/Fonts/STHeiti Medium.ttc'}[kind]
    return ImageFont.truetype(os.environ.get('CODA_FONT_'+kind.upper(), name), size)
for lang in ('en','zh'):
    for w,h,slug in ((440,280,'small'),(1400,560,'marquee')):
        # Large full-bleed canvases, no store badges or pricing claims.
        s = 3; im=Image.new('RGB',(w*s,h*s),paper); d=ImageDraw.Draw(im)
        def text(x,y,value,sz,kind,fill=ink): d.text((x*s,y*s),value,font=font(sz*s,kind), fill=fill,anchor='lt')
        x = 33 if w==440 else 96; top = 30 if w==440 else 62
        z = 48 if w==440 else 84; logo=mark(z*s); im.paste(logo,((x-z//8)*s,(top-z//8)*s),logo)
        text(x+z,top+3,'Coda',23 if w==440 else 46,'latin')
        y = 107 if w==440 else 215
        lines = ('Keep reading.', 'Discuss at the end.') if lang=='en' else ('继续读。','到文末再讨论。')
        sz=(38 if w==440 else 77) if lang=='en' else (32 if w==440 else 65)
        for i,l in enumerate(lines): text(x,y+i*int(sz*1.24),l,sz,'serif' if lang=='en' else 'zh')
        d.rounded_rectangle((x*s,(h-41)*s,(x+(68 if w==440 else 140))*s,(h-35)*s),radius=3*s,fill='#c9a746')
        im.resize((w,h),Image.Resampling.LANCZOS).save(out/f'{lang}-{slug}-{w}x{h}.png')
