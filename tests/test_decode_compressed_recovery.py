import base64
import gzip
import json
import os
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from decode_compressed_recovery import decode_envelope, MAX_OUTPUT

class DecodeRecoveryTest(unittest.TestCase):
    def setUp(self):
        self.bundle = {'format': 'lifeos-recovery-v1', 'workspace': {'version': 1, 'sessions': [{'id': 'synthetic', 'name': 'Å'}], 'events': [], 'unknown': {'keep': True}}, 'localPreferencesRaw': {'exerciseProgress': '[]'}}
        self.raw = json.dumps(self.bundle, ensure_ascii=False, separators=(',', ':')).encode()
        self.envelope = {'format': 'lifeos-recovery-compressed-v1', 'encoding': 'gzip-json-base64-v1', 'uncompressedBytes': len(self.raw), 'payload': base64.b64encode(gzip.compress(self.raw)).decode(), 'warning': 'Unencrypted private LifeOS data. Keep this file private.'}

    def encoded(self, envelope=None):
        return json.dumps(envelope or self.envelope).encode()

    def test_roundtrip(self):
        self.assertEqual(decode_envelope(self.encoded()), self.raw)

    def test_corruption_and_bounds_fail_closed(self):
        for update in ({'format': 'other'}, {'uncompressedBytes': MAX_OUTPUT + 1}, {'uncompressedBytes': 1}, {'payload': '!!!!'}, {'payload': self.envelope['payload'][:-4]}, {'future': 'unknown'}):
            with self.subTest(update=update), self.assertRaises(ValueError):
                decode_envelope(self.encoded({**self.envelope, **update}))

    def test_cli_writes_private_new_file_and_never_overwrites(self):
        with tempfile.TemporaryDirectory() as directory:
            source, target = Path(directory) / 'synthetic.json', Path(directory) / 'decoded.json'
            source.write_bytes(self.encoded())
            script = Path(__file__).resolve().parents[1] / 'scripts' / 'decode_compressed_recovery.py'
            result = subprocess.run([sys.executable, str(script), str(source), '--output', str(target)], capture_output=True)
            self.assertEqual(result.returncode, 0)
            self.assertEqual(target.read_bytes(), self.raw)
            self.assertEqual(stat.S_IMODE(os.stat(target).st_mode), 0o600)
            again = subprocess.run([sys.executable, str(script), str(source), '--output', str(target)], capture_output=True)
            self.assertNotEqual(again.returncode, 0)
            self.assertEqual(target.read_bytes(), self.raw)

if __name__ == '__main__':
    unittest.main()
