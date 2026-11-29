#!/usr/bin/env python3
"""Compare Today references with offline synthetic responsive captures.

Run tests/today-overview-acceptance.cjs with TODAY_SECTION_ACCEPTANCE_CAPTURE=1
in a disposable checkout, then pass its docs/design/today/current directory.
The screenshots contain synthetic records only and do not verify Android.
"""

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DESIGN = ROOT / "docs/design/today"
OUTPUT = DESIGN / "current"
REFERENCES = {
    "overview": ("reference/Overview.png", None),
    "timeline": ("reference/Timeline.png", None),
    "agenda": ("reference/Full_section_board.png", (638, 0, 874, 490)),
    "review": ("reference/Full_section_board.png", (874, 0, 1114, 490)),
}
SIZES = (("360", "360 × 650"), ("412", "412 × 780"), ("short", "393 × 460"))


def paste_fit(canvas, source, box, crop=None):
    with Image.open(source) as opened:
        picture = opened.convert("RGB")
    if crop:
        picture = picture.crop(crop)
    left, top, width, height = box
    scale = min(width / picture.width, height / picture.height)
    picture = picture.resize((round(picture.width * scale), round(picture.height * scale)), Image.Resampling.LANCZOS)
    canvas.paste(picture, (left + (width - picture.width) // 2, top))


def main(captures):
    title_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
    label_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    for section, (reference, crop) in REFERENCES.items():
        canvas = Image.new("RGB", (1630, 1310), "#0b1828")
        draw = ImageDraw.Draw(canvas)
        draw.text((20, 14), f"Today {section.title()} — responsive visual comparison", fill="#f1f6fb", font=title_font)
        draw.text((20, 52), "Reference · illustrative", fill="#b7cbdc", font=label_font)
        paste_fit(canvas, DESIGN / reference, (20, 80, 250, 550), crop)
        for row, theme in enumerate(("dark", "light")):
            for column, (suffix, label) in enumerate(SIZES):
                left, top = 290 + column * 445, 80 + row * 590
                draw.text((left, top - 28), f"Synthetic {theme} · {label}", fill="#b7cbdc", font=label_font)
                prefix = "v1-overview-acceptance" if section == "overview" else f"v1-section-acceptance-{section}"
                paste_fit(canvas, captures / f"{prefix}-{theme}-{suffix}.png", (left, top, 420, 550))
        draw.text((20, 1280), "Browser captures retain their aspect ratios; native Android and visual acceptance remain unverified.", fill="#b7cbdc", font=label_font)
        canvas.save(OUTPUT / f"v1-width-comparison-{section}.png", optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captures", type=Path, help="Directory containing the synthetic acceptance PNGs")
    main(parser.parse_args().captures)
