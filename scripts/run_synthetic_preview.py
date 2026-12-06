"""Start a disposable, synthetic-only LifeOS server with a scrubbed environment.

This launcher is only for the dedicated demo branch. It never reads a configured
production/staging database or account/calendar credentials. Every process gets
its own new temporary SQLite directory, which is lost when the host is reset.
"""
import os
from pathlib import Path
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
required = ('LIFEOS_DEMO_USERNAME', 'LIFEOS_DEMO_PASSWORD', 'LIFEOS_DEMO_TOKEN')
missing = [name for name in required if not os.environ.get(name, '').strip()]
if missing:
    raise SystemExit('Synthetic Preview requires its own demo username, password and token.')

# Do not pass inherited database, account, sync or calendar settings through.
# A fresh directory also prevents accidentally reusing another local database.
demo_dir = Path(tempfile.mkdtemp(prefix='lifeos-synthetic-render-'))
demo_env = {
    'PATH': os.defpath,
    'LANG': 'C.UTF-8',
    'PYTHONUNBUFFERED': '1',
    'PYTHONDONTWRITEBYTECODE': '1',
    'PORT': os.environ.get('PORT', '8080'),
    'LIFEOS_DB': str(demo_dir / 'synthetic.sqlite3'),
    'LIFEOS_DATABASE_URL': '',
    'LIFEOS_SYNTHETIC_PREVIEW': '1',
    'LIFEOS_ACCOUNT_API_ENABLED': '0',
    'LIFEOS_BETA_ACCOUNT_ENABLED': '0',
    'LIFEOS_USERNAME': os.environ['LIFEOS_DEMO_USERNAME'],
    'LIFEOS_PASSWORD': os.environ['LIFEOS_DEMO_PASSWORD'],
    'LIFEOS_TOKEN': os.environ['LIFEOS_DEMO_TOKEN'],
}
os.chdir(root)
os.execve(sys.executable, [sys.executable, '-u', str(root / 'server.py')], demo_env)
