import unittest

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from api.exercise import (
    ExerciseCreate,
    ExerciseUpdate,
    create_exercise,
    delete_exercise,
    get_daily_exercise,
    get_exercise_history,
    update_exercise,
)
from database import Base
from models.exercise_record import ExerciseRecord
from models.user import UserProfile


class ExerciseTests(unittest.TestCase):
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
            "activity_type": "walking",
            "duration_minutes": 20,
            "record_date": "2026-11-26",
            "recorded_at": "2026-11-26T09:30:00",
        }
        payload.update(kwargs)
        return create_exercise(ExerciseCreate(**payload), self.db)

    def test_create_valid_record(self):
        result = self._create(notes="Walked around the park")
        self.assertEqual(result["record"]["activity_type"], "walking")
        self.assertEqual(result["record"]["duration_minutes"], 20)
        self.assertEqual(result["record"]["notes"], "Walked around the park")
        self.assertEqual(self.db.query(ExerciseRecord).count(), 1)

    def test_create_multiple_records(self):
        self._create(duration_minutes=20)
        self._create(activity_type="stretching", duration_minutes=10)
        self.assertEqual(self.db.query(ExerciseRecord).count(), 2)

    def test_retrieve_records_for_date(self):
        self._create(activity_type="walking", duration_minutes=20)
        self._create(activity_type="cycling", duration_minutes=30)
        result = get_daily_exercise(self.user_id, "2026-11-26", self.db)
        self.assertEqual(result["count"], 2)
        self.assertEqual(len(result["records"]), 2)

    def test_daily_total(self):
        self._create(duration_minutes=20)
        self._create(activity_type="stretching", duration_minutes=10)
        self._create(activity_type="exercise", duration_minutes=15)
        result = get_daily_exercise(self.user_id, "2026-11-26", self.db)
        self.assertEqual(result["total_minutes"], 45)

    def test_daily_count(self):
        self._create()
        self._create(activity_type="dancing", duration_minutes=25)
        result = get_daily_exercise(self.user_id, "2026-11-26", self.db)
        self.assertEqual(result["count"], 2)

    def test_empty_date(self):
        result = get_daily_exercise(self.user_id, "2026-12-31", self.db)
        self.assertEqual(result["count"], 0)
        self.assertEqual(result["total_minutes"], 0)
        self.assertEqual(result["records"], [])

    def test_history_ordered(self):
        self._create(record_date="2026-11-25", activity_type="walking")
        self._create(record_date="2026-11-26", activity_type="cycling")
        result = get_exercise_history(self.user_id, 10, self.db)
        self.assertEqual(result[0]["record_date"], "2026-11-26")

    def test_update_activity_type(self):
        rid = self._create()["record"]["id"]
        updated = update_exercise(rid, ExerciseUpdate(activity_type="cycling"), self.db)
        self.assertEqual(updated["record"]["activity_type"], "cycling")
        self.assertEqual(updated["record"]["duration_minutes"], 20)

    def test_update_duration(self):
        rid = self._create()["record"]["id"]
        updated = update_exercise(rid, ExerciseUpdate(duration_minutes=40), self.db)
        self.assertEqual(updated["record"]["duration_minutes"], 40)

    def test_update_datetime(self):
        rid = self._create()["record"]["id"]
        updated = update_exercise(
            rid,
            ExerciseUpdate(record_date="2026-11-27", recorded_at="2026-11-27T08:00:00"),
            self.db,
        )
        self.assertEqual(updated["record"]["record_date"], "2026-11-27")

    def test_update_notes(self):
        rid = self._create()["record"]["id"]
        updated = update_exercise(rid, ExerciseUpdate(notes="light stretch"), self.db)
        self.assertEqual(updated["record"]["notes"], "light stretch")

    def test_delete_existing(self):
        rid = self._create()["record"]["id"]
        result = delete_exercise(rid, self.db)
        self.assertEqual(result["message"], "Exercise record deleted")
        self.assertEqual(self.db.query(ExerciseRecord).count(), 0)

    def test_delete_nonexistent_404(self):
        with self.assertRaises(HTTPException) as error:
            delete_exercise(999, self.db)
        self.assertEqual(error.exception.status_code, 404)

    def test_invalid_activity_type(self):
        with self.assertRaises(ValidationError):
            ExerciseCreate(
                user_id=self.user_id,
                activity_type="swimming",
                duration_minutes=10,
                record_date="2026-11-26",
                recorded_at="2026-11-26T09:00:00",
            )

    def test_zero_duration_rejected(self):
        with self.assertRaises(ValidationError):
            self._create(duration_minutes=0)

    def test_negative_duration_rejected(self):
        with self.assertRaises(ValidationError):
            self._create(duration_minutes=-5)

    def test_invalid_duration_rejected(self):
        with self.assertRaises(ValidationError):
            ExerciseCreate(
                user_id=self.user_id,
                activity_type="walking",
                duration_minutes="abc",
                record_date="2026-11-26",
                recorded_at="2026-11-26T09:00:00",
            )

    def test_unknown_user_404(self):
        with self.assertRaises(HTTPException) as error:
            self._create(user_id=999)
        self.assertEqual(error.exception.status_code, 404)

    def test_invalid_date_rejected(self):
        with self.assertRaises(ValidationError):
            self._create(record_date="not-a-date")

    def test_missing_required_fields_rejected(self):
        with self.assertRaises(ValidationError):
            ExerciseCreate(user_id=self.user_id, activity_type="walking")


if __name__ == "__main__":
    unittest.main()