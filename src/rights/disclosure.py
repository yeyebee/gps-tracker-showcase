"""Offline, synthetic projection and transactional notice example (Python / SQLite).

Readable adaptation of the product rules. A record means the response was prepared;
it does not attest to receipt. All times are integer ticks in the same clock.
"""
from contextlib import contextmanager
import sqlite3

SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE device_binding
    (device TEXT, vehicle TEXT, since INTEGER, until INTEGER, CHECK (since < until));
CREATE TABLE consent
    (driver TEXT, device TEXT, vehicle TEXT, since INTEGER, until INTEGER,
     confirmed INTEGER, withdrawn INTEGER DEFAULT 0, CHECK (since < until));
CREATE TABLE grant_to_view (recipient TEXT, vehicle TEXT, PRIMARY KEY(recipient, vehicle));
CREATE TABLE fix_event
    (id INTEGER PRIMARY KEY, device TEXT NOT NULL, vehicle TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE prepared
    (recipient TEXT, event_id INTEGER REFERENCES fix_event, driver TEXT,
     PRIMARY KEY(recipient, event_id, driver));
CREATE TABLE notice
    (recipient TEXT, event_id INTEGER, driver TEXT, state TEXT DEFAULT 'queued',
     PRIMARY KEY(recipient, event_id, driver),
     FOREIGN KEY(recipient, event_id, driver) REFERENCES prepared);
"""

def connect():
    db = sqlite3.connect(":memory:", isolation_level=None)
    db.executescript(SCHEMA)
    return db

@contextmanager
def transaction(db):
    db.execute("BEGIN IMMEDIATE")
    try:
        yield
        db.commit()
    except BaseException:
        db.rollback()
        raise

def prepare_one(db, recipient, event_id):
    """Prepare a recipient view and a notice atomically. Recheck consent on each call."""
    with transaction(db):
        rows = db.execute("""
            SELECT c.driver, c.confirmed, c.withdrawn
              FROM fix_event e
              JOIN grant_to_view g ON g.vehicle = e.vehicle AND g.recipient = ?
              JOIN device_binding b ON b.device = e.device AND b.vehicle = e.vehicle
                                   AND e.at >= b.since AND e.at < b.until
              JOIN consent c ON c.vehicle = e.vehicle AND c.device = e.device
                            AND e.at >= c.since AND e.at < c.until
             WHERE e.id = ?
        """, (recipient, event_id)).fetchall()
        if len(rows) != 1 or rows[0][1:] != (1, 0):
            return None
        driver = rows[0][0]
        key = (recipient, event_id, driver)
        db.execute("INSERT INTO prepared VALUES (?,?,?) ON CONFLICT DO NOTHING", key)
        db.execute("INSERT INTO notice(recipient,event_id,driver) VALUES (?,?,?) ON CONFLICT DO NOTHING", key)
        return event_id
