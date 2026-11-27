import unittest

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from api.blood_pressure import (
    BloodPressureCreate,
    BloodPressureUpdate,
    create_blood_pressure,
    delete_blood_pressure,
    get_daily_blood_pressure,
    get_blood_pressure_history,
    update_blood_pressure,
)
from database import Base
from models.blood_pressure_record import BloodPressureRecord
from models.user import UserProfile


class BloodPressureTests(unittest.TestCase):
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
            "systolic": 120,
            "diastolic": 80,
            "heart_rate": 72,
            "record_date": "2026-11-26",
            "recorded_at": "2026-11-26T09:30:00",
        }
        payload.update(kwargs)
        return create_blood_pressure(BloodPressureCreate(**payload), self.db)

    def test_create_valid(self):
        result = self._create(notes="Measured after resting")
        self.assertEqual(result["record"]["systolic"], 120)
        self.assertEqual(result["record"]["diastolic"], 80)
        self.assertEqual(result["record"]["heart_rate"], 72)
        self.assertEqual(self.db.query(BloodPressureRecord).count(), 1)

    def test_create_multiple(self):
        self._create()
        self._create(systolic=130, diastolic=90, recorded_at="2026-11-26T18:00:00")
        self.assertEqual(self.db.query(BloodPressureRecord).count(), 2)

    def test_retrieve_by_date(self):
        self._create()
        self._create(systolic=130, diastolic=85, recorded_at="2026-11-26T18:00:00")
        result = get_daily_blood_pressure(self.user_id, "2026-11-26", self.db)
        self.assertEqual(result["count"], 2)
        self.assertEqual(len(result["records"]), 2)

    def test_empty_date(self):
        result = get_daily_blood_pressure(self.user_id, "2026-12-31", self.db)
        self.assertEqual(result["count"], 0)
        self.assertEqual(result["records"], [])

    def test_history_ordered(self):
        self._create(record_date="2026-11-25")
        self._create(record_date="2026-11-26")
        result = get_blood_pressure_history(self.user_id, 10, self.db)
        self.assertEqual(result[0]["record_date"], "2026-11-26")

    def test_update_systolic(self):
        rid = self._create()["record"]["id"]
        updated = update_blood_pressure(rid, BloodPressureUpdate(systolic=130), self.db)
        self.assertEqual(updated["record"]["systolic"], 130)
        self.assertEqual(updated["record"]["diastolic"], 80)

    def test_update_diastolic(self):
        rid = self._create()["record"]["id"]
        updated = update_blood_pressure(rid, BloodPressureUpdate(diastolic=90), self.db)
        self.assertEqual(updated["record"]["diastolic"], 90)

    def test_update_heart_rate(self):
        rid = self._create()["record"]["id"]
        updated = update_blood_pressure(rid, BloodPressureUpdate(heart_rate=65), self.db)
        self.assertEqual(updated["record"]["heart_rate"], 65)

    def test_update_timestamp(self):
        rid = self._create()["record"]["id"]
        updated = update_blood_pressure(
            rid,
            BloodPressureUpdate(record_date="2026-11-27", recorded_at="2026-11-27T08:00:00"),
            self.db,
        )
        self.assertEqual(updated["record"]["record_date"], "2026-11-27")

    def test_update_notes(self):
        rid = self._create()["record"]["id"]
        updated = update_blood_pressure(
            rid, BloodPressureUpdate(notes="before breakfast"), self.db
        )
        self.assertEqual(updated["record"]["notes"], "before breakfast")

    def test_delete_existing(self):
        rid = self._create()["record"]["id"]
        result = delete_blood_pressure(rid, self.db)
        self.assertEqual(result["message"], "Blood pressure record deleted")
        self.assertEqual(self.db.query(BloodPressureRecord).count(), 0)

    def test_delete_nonexistent_404(self):
        with self.assertRaises(HTTPException) as error:
            delete_blood_pressure(999, self.db)
        self.assertEqual(error.exception.status_code, 404)

    def test_invalid_systolic(self):
        with self.assertRaises(ValidationError):
            self._create(systolic=0)

    def test_invalid_diastolic(self):
        with self.assertRaises(ValidationError):
            self._create(diastolic=-5)

    def test_invalid_heart_rate(self):
        with self.assertRaises(ValidationError):
            self._create(heart_rate=0)

    def test_invalid_timestamp(self):
        with self.assertRaises(ValidationError):
            self._create(recorded_at="not-a-time")

    def test_invalid_date(self):
        with self.assertRaises(ValidationError):
            self._create(record_date="11/26/2026")

    def test_invalid_notes(self):
        with self.assertRaises(ValidationError):
            self._create(notes="x" * 1001)

    def test_missing_fields(self):
        with self.assertRaises(ValidationError):
            BloodPressureCreate(user_id=self.user_id, systolic=120)

    def test_unknown_user(self):
        with self.assertRaises(HTTPException) as error:
            self._create(user_id=999)
        self.assertEqual(error.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()