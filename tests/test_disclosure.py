import sqlite3
import unittest
from src.rights.disclosure import connect, prepare_one

class DisclosureTests(unittest.TestCase):
    def setUp(self):
        self.db = connect()
        self.addCleanup(self.db.close)
        self.db.executescript("""
          INSERT INTO device_binding VALUES ('D','V',0,50),('D','W',50,100);
          INSERT INTO consent VALUES ('A','D','V',0,50,1,0), ('B','D','W',50,100,0,0);
          INSERT INTO grant_to_view VALUES ('viewer','V'),('viewer','W');
          INSERT INTO fix_event VALUES (1,'D','V',49),(2,'D','W',50),(3,'D','V',50);
        """)

    def count(self, table):
        return self.db.execute("SELECT count(*) FROM " + table).fetchone()[0]

    def test_repeated_preparation_queues_one_notice(self):
        for attempt in range(2):
            self.assertEqual(prepare_one(self.db, 'viewer', 1), 1)
        self.assertEqual((self.count('prepared'), self.count('notice')), (1, 1))

    def test_rechecks_consent_even_after_prior_success(self):
        prepare_one(self.db, 'viewer', 1)
        self.db.execute("UPDATE consent SET withdrawn=1 WHERE driver='A'")
        self.assertIsNone(prepare_one(self.db, 'viewer', 1))

    def test_boundary_pending_and_unrelated_recipient(self):
        for viewer, event in [('viewer', 2), ('viewer', 3), ('outsider', 1)]:
            self.assertIsNone(prepare_one(self.db, viewer, event))
        self.assertEqual(self.count('notice'), 0)

    def test_overlapping_claim_is_not_resolved_by_guessing(self):
        self.db.execute("INSERT INTO consent VALUES ('C','D','V',40,50,1,0)")
        self.assertIsNone(prepare_one(self.db, 'viewer', 1))

    def test_notice_failure_rolls_back_preparation(self):
        self.db.execute("""CREATE TRIGGER fail_notice BEFORE INSERT ON notice
                           BEGIN SELECT RAISE(ABORT, 'fixture failure'); END""")
        with self.assertRaises(sqlite3.IntegrityError):
            prepare_one(self.db, 'viewer', 1)
        self.assertEqual(self.count('prepared'), 0)
