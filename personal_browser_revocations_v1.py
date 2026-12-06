"""Single-user browser session revocations; no activity payloads or credentials."""
import re
import sqlite3
import time

def init_sqlite(path):
    with sqlite3.connect(path) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS browser_session_revocations (
            session_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
        )""")
        db.commit()

def init_postgres(cursor):
    cursor.execute("""CREATE TABLE IF NOT EXISTS lifeos.browser_session_revocations (
        session_hash text PRIMARY KEY, expires_at bigint NOT NULL
    )""")

def validate(session_hash, expires_at=None):
    if not isinstance(session_hash, str) or not re.fullmatch(r"[a-f0-9]{64}", session_hash):
        raise ValueError("Invalid session identifier")
    if expires_at is not None and (type(expires_at) is not int or expires_at < 0):
        raise ValueError("Invalid session expiry")

def revoke(path, database_url, psycopg, session_hash, expires_at):
    validate(session_hash, expires_at)
    now = int(time.time())
    if database_url:
        with psycopg.connect(database_url, connect_timeout=10) as db:
            with db.cursor() as cur:
                cur.execute("DELETE FROM lifeos.browser_session_revocations WHERE expires_at < %s", (now,))
                cur.execute("""INSERT INTO lifeos.browser_session_revocations(session_hash,expires_at)
                    VALUES(%s,%s) ON CONFLICT(session_hash) DO UPDATE SET expires_at=EXCLUDED.expires_at""",
                    (session_hash, expires_at))
        return
    with sqlite3.connect(path, timeout=10) as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("DELETE FROM browser_session_revocations WHERE expires_at < ?", (now,))
        db.execute("""INSERT INTO browser_session_revocations(session_hash,expires_at)
            VALUES(?,?) ON CONFLICT(session_hash) DO UPDATE SET expires_at=excluded.expires_at""",
            (session_hash, expires_at))
        db.commit()

def ensure_available(path, database_url, psycopg):
    """Fail closed if the durable revocation table cannot be read."""
    if database_url:
        with psycopg.connect(database_url, connect_timeout=10) as db:
            with db.cursor() as cur:
                cur.execute("SELECT session_hash FROM lifeos.browser_session_revocations LIMIT 1")
                cur.fetchone()
        return
    with sqlite3.connect(path, timeout=10) as db:
        db.execute("SELECT session_hash FROM browser_session_revocations LIMIT 1").fetchone()

def is_revoked(path, database_url, psycopg, session_hash):
    validate(session_hash)
    now = int(time.time())
    if database_url:
        with psycopg.connect(database_url, connect_timeout=10) as db:
            with db.cursor() as cur:
                cur.execute("SELECT 1 FROM lifeos.browser_session_revocations WHERE session_hash=%s AND expires_at >= %s",
                            (session_hash, now))
                return cur.fetchone() is not None
    with sqlite3.connect(path, timeout=10) as db:
        return db.execute("SELECT 1 FROM browser_session_revocations WHERE session_hash=? AND expires_at >= ?",
                          (session_hash, now)).fetchone() is not None
