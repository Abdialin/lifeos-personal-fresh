"""Encrypt or verify/decrypt a private backup file with the system GnuPG.

This file wrapper does not connect to any database, select data, or upload it.
The caller must make a complete authorized export and keep the encrypted output
and recovery passphrase independently. No passphrase is accepted in arguments,
environment variables, or logs. Decryption publishes no plaintext until GnuPG
has verified integrity. Existing files are never replaced.
"""
import argparse
import getpass
import hmac
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile


class BackupError(Exception):
    pass


def _secret(value):
    if not isinstance(value, bytes) or not 20 <= len(value) <= 1024 or any(c in value for c in (b'\n', b'\r', b'\0')):
        raise BackupError('A sufficiently long single-line passphrase is required')
    return value


def _private_parent(destination):
    path = Path(destination)
    if not path.name or path.name in ('.', '..'):
        raise BackupError('Invalid destination')
    parent = path.parent.resolve(strict=True)
    info = parent.stat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise BackupError('Destination must be a private directory owned by the current user')
    if os.path.lexists(parent / path.name):
        raise BackupError('Destination already exists')
    return parent, path.name


def _open_source(source):
    if not hasattr(os, 'O_NOFOLLOW'):
        raise BackupError('Safe source handling is unavailable')
    flags = os.O_RDONLY | os.O_NOFOLLOW
    fd = os.open(source, flags)
    try:
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            raise BackupError('Source must be a regular file')
        return os.fdopen(fd, 'rb')
    except BaseException:
        os.close(fd)
        raise


def transform(source, destination, passphrase, *, decrypt=False):
    """Publish a new private file only after encryption or verified decryption."""
    secret = _secret(passphrase)
    gpg = shutil.which('gpg')
    if not gpg:
        raise BackupError('GnuPG is unavailable')
    try:
        parent, name = _private_parent(destination)
    except (OSError, ValueError):
        raise BackupError('Backup destination is unavailable') from None
    temporary = None
    published = False
    try:
        with _open_source(source) as incoming, tempfile.TemporaryDirectory(prefix='.lifeos-gpg-', dir=parent) as home:
            fd, temporary = tempfile.mkstemp(prefix='.lifeos-backup-', dir=parent)
            with os.fdopen(fd, 'wb') as outgoing:
                with tempfile.TemporaryFile(dir=home) as status_file:
                    secret_read, secret_write = os.pipe()
                    process = None
                    try:
                        args = [gpg, '--homedir', home, '--no-options', '--batch', '--pinentry-mode', 'loopback',
                                '--no-symkey-cache', '--passphrase-fd', str(secret_read),
                                '--status-fd', str(status_file.fileno()), '--output', '-']
                        if decrypt:
                            args += ['--decrypt']
                        else:
                            args += ['--symmetric', '--cipher-algo', 'AES256', '--s2k-mode', '3',
                                     '--s2k-digest-algo', 'SHA512', '--s2k-count', '65011712', '--force-mdc']
                        process = subprocess.Popen(args, stdin=incoming, stdout=outgoing, stderr=subprocess.DEVNULL,
                            pass_fds=(secret_read, status_file.fileno()),
                            env={'PATH': os.defpath, 'LANG': 'C.UTF-8', 'GNUPGHOME': home})
                        os.close(secret_read); secret_read = -1
                        try:
                            os.write(secret_write, secret + b'\n')
                        except BrokenPipeError:
                            pass
                        finally:
                            os.close(secret_write); secret_write = -1
                        result = process.wait()
                        status_file.seek(0)
                        status = status_file.read(65_537)
                        if result != 0 or len(status) > 65_536 or (decrypt and b'[GNUPG:] GOODMDC\n' not in status):
                            raise BackupError('Backup encryption or integrity verification failed')
                    finally:
                        if secret_read >= 0: os.close(secret_read)
                        if secret_write >= 0: os.close(secret_write)
                        if process is not None and process.poll() is None:
                            process.terminate()
                            try: process.wait(timeout=5)
                            except subprocess.TimeoutExpired:
                                process.kill(); process.wait(timeout=5)
                outgoing.flush(); os.fsync(outgoing.fileno())
                if os.fstat(outgoing.fileno()).st_size == 0:
                    raise BackupError('Backup output was empty')
            os.chmod(temporary, 0o600)
            os.link(temporary, parent / name, follow_symlinks=False)
            published = True
            os.unlink(temporary); temporary = None
            directory = os.open(parent, os.O_RDONLY | getattr(os, 'O_DIRECTORY', 0))
            try: os.fsync(directory)
            finally: os.close(directory)
    except BackupError:
        raise
    except (OSError, ValueError, subprocess.SubprocessError):
        if published:
            raise BackupError('Backup file was created, but durability was not confirmed; verify it before use') from None
        raise BackupError('Backup operation failed; no replacement was made') from None
    finally:
        if temporary is not None:
            try: os.unlink(temporary)
            except FileNotFoundError: pass


def main():
    parser = argparse.ArgumentParser(description='Encrypt or verify/decrypt a private backup file.')
    parser.add_argument('action', choices=('encrypt', 'decrypt'))
    parser.add_argument('source')
    parser.add_argument('destination')
    args = parser.parse_args()
    try:
        password = getpass.getpass('Backup passphrase: ').encode('utf-8')
        if args.action == 'encrypt':
            confirmation = getpass.getpass('Confirm backup passphrase: ').encode('utf-8')
            if not hmac.compare_digest(password, confirmation):
                raise BackupError('Passphrases did not match')
        transform(args.source, args.destination, password, decrypt=args.action == 'decrypt')
        print('Private backup operation completed. Keep the passphrase separately and verify recovery.')
        return 0
    except (BackupError, EOFError, KeyboardInterrupt):
        print('Backup operation could not be completed. Existing files were not replaced.', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
