#!/usr/bin/env python3
"""Compare the approved Overview with before/after synthetic mobile captures.

Run tests/today-overview-first-view.cjs with TODAY_FIRST_VIEW_CAPTURE=1 first.
The saved before captures use the same synthetic fixture. This is browser
evidence, not native Android or user acceptance. Requires Pillow.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DESIGN = ROOT / "docs/design/today"
CURRENT = DESIGN / "current"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def main():
    for width in (360, 375):
        sources = [
            DESIGN / "reference/Overview.png",
            CURRENT / f"v1-overview-narrow-before-dark-{width}.png",
            CURRENT / f"v1-overview-narrow-dark-{width}.png",
            CURRENT / f"v1-overview-narrow-light-{width}.png",
        ]
        labels = [
            "Approved reference · illustrative",
            "Before · synthetic dark",
            f"After · synthetic dark · {width} × 780",
            f"After · synthetic light · {width} × 780",
        ]
        board = Image.new("RGB", (1600, 895), "#0c1929")
        draw = ImageDraw.Draw(board)
        draw.text((20, 14), f"Today Overview — {width} px browser comparison",
                  font=ImageFont.truetype(BOLD, 24), fill="#e8f4ff")
        for index, (source, label) in enumerate(zip(sources, labels)):
            with Image.open(source) as opened:
                picture = opened.convert("RGB")
            picture.thumbnail((375, 780), Image.Resampling.LANCZOS)
            left = 20 + index * 395
            draw.text((left, 53), label, font=ImageFont.truetype(FONT, 14), fill="#b9ccdc")
            board.paste(picture, (left, 80))
        draw.text((20, 866),
                  "Images retain their aspect ratios; synthetic browser data. Native Android and final visual acceptance remain open.",
                  font=ImageFont.truetype(FONT, 14), fill="#b9ccdc")
        board.save(CURRENT / f"v1-comparison-overview-narrow-{width}.png", optimize=True)


if __name__ == "__main__":
    main()
