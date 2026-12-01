#!/usr/bin/env python3
"""Compare the supplied Timeline reference with synthetic browser captures.

Run tests/today-timeline-quick-items.cjs with TODAY_TIMELINE_QUICK_ITEMS_CAPTURE=1
first. The prior dark capture uses the same reference-shaped synthetic data.
These images do not establish native Android or user acceptance.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DESIGN = ROOT / "docs/design/today"
CURRENT = DESIGN / "current"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def main():
    sources = [
        DESIGN / "reference/Timeline.png",
        CURRENT / "v1-timeline-balanced-compact-dark.png",
        CURRENT / "v1-timeline-quick-items-dark.png",
        CURRENT / "v1-timeline-quick-items-light.png",
    ]
    labels = [
        "Approved reference · illustrative",
        "Before · synthetic dark",
        "After · synthetic dark · 393 × 780",
        "After · synthetic light · 393 × 780",
    ]
    board = Image.new("RGB", (1680, 895), "#0c1929")
    draw = ImageDraw.Draw(board)
    draw.text((20, 14), "Today Timeline — ordered-item shortcut",
              font=ImageFont.truetype(BOLD, 24), fill="#e8f4ff")
    for index, (source, label) in enumerate(zip(sources, labels)):
        with Image.open(source) as opened:
            picture = opened.convert("RGB")
        picture.thumbnail((393, 780), Image.Resampling.LANCZOS)
        left = 20 + index * 415
        draw.text((left, 53), label, font=ImageFont.truetype(FONT, 14), fill="#b9ccdc")
        board.paste(picture, (left, 80))
    draw.text((20, 866),
              "Images retain their aspect ratios; synthetic browser data. Native Android and final visual acceptance remain open.",
              font=ImageFont.truetype(FONT, 14), fill="#b9ccdc")
    board.save(CURRENT / "v1-comparison-timeline-quick-items.png", optimize=True)


if __name__ == "__main__":
    main()
