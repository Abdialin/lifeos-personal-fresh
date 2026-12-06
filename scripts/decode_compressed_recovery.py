#!/usr/bin/env python3
"""Decode an experimental LifeOS compressed recovery JSON locally.

This never uploads data or overwrites an existing file. Both files are private,
unencrypted personal data. Do not run this on a backup until the format is
actually delivered and independently verified on the user's device.
"""
import argparse
import base64
import binascii
import json
import os
import sys
import zlib
from pathlib import Path

MAX_INPUT = 10_000_000
MAX_PAYLOAD = 9_500_000
MAX_OUTPUT = 32 * 1024 * 1024
KEYS = {'format', 'encoding', 'uncompressedBytes', 'payload', 'warning'}
WARNING = 'Unencrypted private LifeOS data. Keep this file private.'


def decode_envelope(raw):
    if len(raw) > MAX_INPUT:
        raise ValueError('Input exceeds the supported size')
    try:
        envelope = json.loads(raw)
        if not isinstance(envelope, dict) or set(envelope) != KEYS:
            raise ValueError('Unsupported recovery envelope')
        expected = envelope['uncompressedBytes']
        payload = envelope['payload']
        if (envelope['format'] != 'lifeos-recovery-compressed-v1' or
                envelope['encoding'] != 'gzip-json-base64-v1' or envelope['warning'] != WARNING or
                type(expected) is not int or not 0 < expected <= MAX_OUTPUT or
                not isinstance(payload, str) or len(payload) > MAX_PAYLOAD):
            raise ValueError('Unsupported recovery envelope')
        compressed = base64.b64decode(payload, validate=True)
        stream = zlib.decompressobj(16 + zlib.MAX_WBITS)
        decoded = stream.decompress(compressed, expected + 1)
        if len(decoded) != expected or not stream.eof or stream.unused_data or stream.unconsumed_tail:
            raise ValueError('Compressed recovery integrity check failed')
        document = json.loads(decoded.decode('utf-8'))
        workspace = document.get('workspace') if isinstance(document, dict) else None
        if (not isinstance(document, dict) or document.get('format') != 'lifeos-recovery-v1' or
                not isinstance(workspace, dict) or workspace.get('version') != 1 or
                not isinstance(workspace.get('sessions'), list) or not isinstance(workspace.get('events'), list)):
            raise ValueError('Decoded recovery bundle is unsupported')
        return decoded
    except (KeyError, TypeError, UnicodeError, json.JSONDecodeError, binascii.Error, zlib.error) as error:
        raise ValueError('Recovery envelope is invalid or damaged') from error


def main():
    parser = argparse.ArgumentParser(description='Decode a private compressed LifeOS recovery JSON; no existing file is overwritten.')
    parser.add_argument('input', help='Compressed recovery JSON')
    parser.add_argument('--output', required=True, help='New private destination file')
    args = parser.parse_args()
    try:
        source = Path(args.input)
        if source.stat().st_size > MAX_INPUT:
            raise ValueError('Input exceeds the supported size')
        decoded = decode_envelope(source.read_bytes())
        flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0)
        fd = os.open(args.output, flags, 0o600)
        with os.fdopen(fd, 'wb') as output:
            output.write(decoded)
            output.flush()
            os.fsync(output.fileno())
        print('Recovery JSON decoded. Keep both unencrypted files private.')
        return 0
    except (OSError, ValueError) as error:
        print('Recovery JSON was not decoded: ' + str(error), file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
