import glob
import os
import sys
from PIL import Image, ImageDraw

sys.stdout.reconfigure(encoding='utf-8')

BASE = r'C:\Users\泡沫\AppData\Local\Temp'
files = sorted(glob.glob(os.path.join(BASE, 'frames', 'f*.jpg')))
print('frames:', len(files))

cols, rows = 4, 5
tw, th = 480, 270
per = cols * rows

for si in range(0, len(files), per):
    chunk = files[si:si + per]
    sheet = Image.new('RGB', (cols * tw, rows * (th + 18)), (12, 12, 12))
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(chunk):
        im = Image.open(f).convert('RGB').resize((tw, th))
        x = (i % cols) * tw
        y = (i // cols) * (th + 18)
        sheet.paste(im, (x, y + 18))
        d.text((x + 6, y + 4), os.path.basename(f).replace('.jpg', ''), fill=(255, 210, 140))
    out = os.path.join(BASE, 'sheet%d.jpg' % (si // per + 1))
    sheet.save(out, quality=88)
    print(out, sheet.size)
