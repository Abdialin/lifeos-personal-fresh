"""Synthetic-only encrypted backup wrapper tests; no database or network."""
import os
from pathlib import Path
import secrets
import tempfile
import unittest
from unittest import mock

from scripts.encrypted_backup_file import BackupError, transform


@unittest.skipUnless(os.name == 'posix', 'Private POSIX files and descriptors are required')
class EncryptedBackupTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory(prefix='lifeos-encrypted-test-', dir=os.environ.get('LIFEOS_SYNTHETIC_TEST_TMP'))
        self.root = Path(self.folder.name)
        self.secret = secrets.token_urlsafe(32).encode()
        self.source = self.root / 'synthetic.bin'
        self.payload = b'synthetic-backup-marker-' + secrets.token_bytes(128_000)
        self.source.write_bytes(self.payload)
        os.chmod(self.source, 0o600)

    def tearDown(self): self.folder.cleanup()

    def test_roundtrip_is_private_and_never_puts_passphrase_in_arguments(self):
        encrypted, restored = self.root / 'backup.gpg', self.root / 'restored.bin'
        import subprocess
        original = subprocess.Popen
        calls = []
        def capture(args, *a, **kw):
            calls.append((args, kw.get('env', {})))
            return original(args, *a, **kw)
        with mock.patch('scripts.encrypted_backup_file.subprocess.Popen', side_effect=capture):
            transform(self.source, encrypted, self.secret)
            transform(encrypted, restored, self.secret, decrypt=True)
        self.assertEqual(restored.read_bytes(), self.payload)
        self.assertNotIn(b'synthetic-backup-marker-', encrypted.read_bytes())
        self.assertEqual(encrypted.stat().st_mode & 0o777, 0o600)
        self.assertEqual(restored.stat().st_mode & 0o777, 0o600)
        self.assertTrue(calls)
        for args, env in calls:
            self.assertNotIn(self.secret.decode(), repr(args))
            self.assertNotIn(self.secret.decode(), repr(env))
            self.assertNotIn('LIFEOS_DATABASE_URL', env)

    def test_wrong_passphrase_and_corruption_publish_no_plaintext(self):
        encrypted = self.root / 'backup.gpg'
        transform(self.source, encrypted, self.secret)
        wrong = self.root / 'wrong.bin'
        with self.assertRaises(BackupError): transform(encrypted, wrong, secrets.token_urlsafe(32).encode(), decrypt=True)
        self.assertFalse(wrong.exists())
        blob = bytearray(encrypted.read_bytes()); blob[len(blob)//2] ^= 0x40
        damaged = self.root / 'damaged.gpg'; damaged.write_bytes(blob)
        restored = self.root / 'damaged-output.bin'
        with self.assertRaises(BackupError): transform(damaged, restored, self.secret, decrypt=True)
        self.assertFalse(restored.exists())
        self.assertFalse(any(path.name.startswith('.lifeos-backup-') for path in self.root.iterdir()))

    def test_existing_files_symlinks_and_weak_passphrases_are_refused(self):
        existing = self.root / 'existing.bin'; existing.write_bytes(b'protected-synthetic')
        with self.assertRaises(BackupError): transform(self.source, existing, self.secret)
        self.assertEqual(existing.read_bytes(), b'protected-synthetic')
        link = self.root / 'source-link'; link.symlink_to(self.source)
        with self.assertRaises(BackupError): transform(link, self.root / 'not-created.gpg', self.secret)
        with self.assertRaises(BackupError): transform(self.source, self.root / 'weak.gpg', b'short')
        self.assertFalse((self.root / 'not-created.gpg').exists())
        self.assertFalse((self.root / 'weak.gpg').exists())

    def test_nonprivate_output_directory_is_refused(self):
        shared = self.root / 'shared'; shared.mkdir(mode=0o755)
        os.chmod(shared, 0o755)
        with self.assertRaises(BackupError): transform(self.source, shared / 'backup.gpg', self.secret)
        self.assertFalse((shared / 'backup.gpg').exists())
        with self.assertRaises(BackupError): transform(self.source, self.root / 'missing' / 'backup.gpg', self.secret)


if __name__ == '__main__': unittest.main()
