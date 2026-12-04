#!/usr/bin/env python3
"""Maintain same-origin preload hints without changing script execution order.

The hints are advisory. The original script and stylesheet tags remain the
source of truth; the server's no-store policy and all URLs remain unchanged.
"""
from __future__ import annotations

import argparse
import html
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
BEGIN = '<!-- lifeos-asset-preloads:start -->'
END = '<!-- lifeos-asset-preloads:end -->'


class Resources(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.items: list[tuple[str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        kind = None
        url = None
        if tag == 'script' and values.get('src'):
            kind, url = 'script', values['src']
        elif tag == 'link' and values.get('rel', '').lower() == 'stylesheet' and values.get('href'):
            kind, url = 'style', values['href']
        if not kind or not url:
            return
        # These attributes change fetch semantics. Require a reviewed change
        # to this generator instead of emitting a potentially mismatched hint.
        if any(name in values for name in ('crossorigin', 'integrity', 'media', 'type', 'nomodule', 'async')):
            raise ValueError('A resource has fetch attributes requiring preload review: ' + url)
        parsed = urlsplit(url)
        if parsed.scheme or parsed.netloc or url.startswith('//') or not parsed.path or parsed.fragment:
            raise ValueError('Only same-origin application assets can be preloaded: ' + url)
        path = (ROOT / parsed.path.lstrip('/')).resolve()
        if ROOT not in path.parents or not path.is_file():
            raise ValueError('Application asset is unavailable: ' + url)
        item = (kind, url)
        if item not in self.items:
            self.items.append(item)


def generated(source: str) -> tuple[str, int]:
    parser = Resources()
    parser.feed(source)
    if not parser.items:
        raise ValueError('No application assets found')
    links = '\n'.join(
        '<link rel="preload" as="' + kind + '" href="' + html.escape(url, quote=True) + '">'
        for kind, url in parser.items
    )
    block = BEGIN + '\n' + links + '\n' + END
    if BEGIN in source or END in source:
        if source.count(BEGIN) != 1 or source.count(END) != 1:
            raise ValueError('Preload markers are missing or duplicated')
        start, finish = source.index(BEGIN), source.index(END) + len(END)
        if finish <= start:
            raise ValueError('Preload markers are out of order')
        return source[:start] + block + source[finish:], len(parser.items)
    title = re.search(r'<title\b[^>]*>.*?</title>', source, re.IGNORECASE | re.DOTALL)
    head_end = re.search(r'</head\s*>', source, re.IGNORECASE)
    if not title or not head_end or title.end() > head_end.start():
        raise ValueError('A document title within the head is required')
    # Charset, viewport and title remain before the hints.
    return source[:title.end()] + '\n' + block + source[title.end():], len(parser.items)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Fail if hints are missing or stale')
    parser.add_argument('--index', type=Path, default=ROOT / 'index.html', help='HTML file to check or update')
    args = parser.parse_args()
    source = args.index.read_text(encoding='utf-8')
    updated, count = generated(source)
    if args.check:
        if source != updated:
            print('Asset preload hints are missing or stale; run python3 scripts/generate_asset_preloads.py')
            return 1
        print(f'PASS: {count} same-origin asset preload hints match the application')
        return 0
    if source != updated:
        args.index.write_text(updated, encoding='utf-8')
        print(f'Updated {count} same-origin asset preload hints')
    else:
        print(f'Asset preload hints already match {count} application resources')
    return 0


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (OSError, ValueError) as error:
        print('Asset preload generation failed:', error)
        raise SystemExit(1)
