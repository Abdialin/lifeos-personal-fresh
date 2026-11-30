#!/usr/bin/env python3
"""Compare synthetic browser captures of Track's light navigation contrast."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1] / 'docs/design/track'
sources = [root / 'before/v1-track-navigation-light-low-contrast.png',
           root / 'current/v1-short-category-light.png']
canvas = Image.new('RGB', (840, 195), '#0b1828')
draw = ImageDraw.Draw(canvas)
title = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
text = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
draw.text((16, 10), 'Track light navigation — synthetic browser comparison', fill='#f1f6fb', font=title)
for x, label, source in zip((16, 430), ('Before · inactive text 1.30:1', 'After · inactive text 8.73:1'), sources):
    draw.text((x, 45), label, fill='#b7cbdc', font=text)
    with Image.open(source) as opened:
        image = opened.convert('RGB')
    canvas.paste(image.crop((0, image.height - 80, image.width, image.height)), (x, 70))
draw.text((16, 169), 'Browser evidence only; Android system insets and device behavior remain unverified.', fill='#b7cbdc', font=text)
canvas.save(root / 'current/v1-comparison-track-navigation-light.png', optimize=True)
