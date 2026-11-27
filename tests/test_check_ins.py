import unittest

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from api.check_ins import CheckInCreate, get_check_in, upsert_check_in
from database import Base
from models.check_in import CheckIn
from models.user import UserProfile


class CheckInTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.db = sessionmaker(bind=self.engine)()
        user = UserProfile(age=70)
        self.db.add(user)
        self.db.commit()
        self.user_id = user.id

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def _create(self, **kwargs):
        payload = {
            "user_id": self.user_id,
            "check_in_date": "2026-11-26",
            "mood": "good",
        }
        payload.update(kwargs)
        return upsert_check_in(CheckInCreate(**payload), self.db)

    # ---- Creation ----

    def test_create_check_in(self):
        result = self._create(mood="okay", note="Slept well")
        self.assertTrue(result["exists"])
        self.assertEqual(result["check_in"]["mood"], "okay")
        self.assertEqual(result["check_in"]["note"], "Slept well")
        self.assertEqual(self.db.query(CheckIn).count(), 1)

    def test_create_optional_note_defaults_none(self):
        result = self._create(mood="good")
        self.assertIsNone(result["check_in"]["note"])

    # ---- Retrieval ----

    def test_get_existing_check_in(self):
        self._create(mood="bad")
        result = get_check_in(self.user_id, "2026-11-26", self.db)
        self.assertTrue(result["exists"])
        self.assertEqual(result["check_in"]["mood"], "bad")

    def test_get_missing_check_in(self):
        result = get_check_in(self.user_id, "2026-11-27", self.db)
        self.assertFalse(result["exists"])
        self.assertIsNone(result["check_in"])

    # ---- Update (upsert, no duplicates) ----

    def test_update_existing_builds_single_record(self):
        self._create(mood="good", note="first")
        updated = self._create(mood="very_good", note="second")
        self.assertTrue(updated["exists"])
        self.assertEqual(updated["check_in"]["mood"], "very_good")
        self.assertEqual(updated["check_in"]["note"], "second")
        self.assertEqual(self.db.query(CheckIn).count(), 1)

    # ---- Validation ----

    def test_invalid_mood_rejected(self):
        with self.assertRaises(ValidationError):
            CheckInCreate(
                user_id=self.user_id,
                check_in_date="2026-11-26",
                mood="ecstatic",
            )

    def test_invalid_date_rejected(self):
        with self.assertRaises(ValidationError):
            CheckInCreate(
                user_id=self.user_id,
                check_in_date="not-a-date",
                mood="good",
            )

    def test_long_note_rejected(self):
        with self.assertRaises(ValidationError):
            CheckInCreate(
                user_id=self.user_id,
                check_in_date="2026-11-26",
                mood="good",
                note="x" * 1001,
            )

    def test_missing_required_fields_rejected(self):
        with self.assertRaises(ValidationError):
            CheckInCreate(user_id=self.user_id, check_in_date="2026-11-26")

    # ---- User validation ----

    def test_unknown_user_rejected(self):
        with self.assertRaises(HTTPException) as error:
            self._create(user_id=999)
        self.assertEqual(error.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()