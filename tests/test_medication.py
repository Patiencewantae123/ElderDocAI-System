import unittest

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from api.medication import (
    MedicationCreate,
    MedicationUpdate,
    create_medication,
    delete_medication,
    get_medications,
    update_medication,
)
from database import Base
from models.medication import Medication
from models.user import UserProfile


class MedicationCrudTests(unittest.TestCase):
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
        payload = {"user_id": self.user_id, "medicine_name": "Aspirin"}
        payload.update(kwargs)
        return create_medication(MedicationCreate(**payload), self.db)

    # ---- CREATE ----

    def test_create_medication_success(self):
        result = self._create(dosage="100mg", time="08:00", frequency="daily")
        med = self.db.query(Medication).get(result["medication_id"])
        self.assertEqual(med.medicine_name, "Aspirin")
        self.assertEqual(med.dosage, "100mg")
        self.assertEqual(med.time, "08:00")
        self.assertEqual(med.frequency, "daily")

    def test_create_medication_optional_fields_default_none(self):
        result = self._create()
        med = self.db.query(Medication).get(result["medication_id"])
        self.assertIsNone(med.dosage)
        self.assertIsNone(med.time)
        self.assertIsNone(med.frequency)

    def test_create_requires_medicine_name(self):
        with self.assertRaises(ValidationError):
            MedicationCreate(user_id=self.user_id)

    # ---- READ ----

    def test_read_returns_created_medication(self):
        self._create(dosage="50mg")
        meds = get_medications(self.user_id, self.db)
        self.assertEqual(len(meds), 1)
        self.assertEqual(meds[0]["medicine_name"], "Aspirin")
        self.assertEqual(meds[0]["dosage"], "50mg")

    # ---- UPDATE ----

    def test_update_medicine_name_updates_in_place(self):
        mid = self._create()["medication_id"]
        result = update_medication(
            mid, MedicationUpdate(medicine_name="Ibuprofen"), self.db
        )
        self.assertEqual(result["medication"]["medicine_name"], "Ibuprofen")
        self.assertEqual(self.db.query(Medication).count(), 1)

    def test_update_single_field_preserves_others(self):
        mid = self._create(dosage="100mg", time="08:00")["medication_id"]
        result = update_medication(mid, MedicationUpdate(dosage="200mg"), self.db)
        self.assertEqual(result["medication"]["dosage"], "200mg")
        self.assertEqual(result["medication"]["time"], "08:00")
        self.assertEqual(result["medication"]["medicine_name"], "Aspirin")

    def test_update_multiple_fields(self):
        mid = self._create()["medication_id"]
        update_medication(
            mid,
            MedicationUpdate(time="20:00", frequency="nightly"),
            self.db,
        )
        med = self.db.query(Medication).get(mid)
        self.assertEqual(med.time, "20:00")
        self.assertEqual(med.frequency, "nightly")

    def test_update_nonexistent_returns_404(self):
        with self.assertRaises(HTTPException) as error:
            update_medication(999, MedicationUpdate(medicine_name="X"), self.db)
        self.assertEqual(error.exception.status_code, 404)

    def test_update_rejects_blank_medicine_name(self):
        with self.assertRaises(ValidationError):
            MedicationUpdate(medicine_name="   ")

    def test_update_rejects_null_medicine_name(self):
        with self.assertRaises(ValidationError):
            MedicationUpdate(medicine_name=None)

    # ---- DELETE ----

    def test_delete_removes_medication(self):
        mid = self._create()["medication_id"]
        result = delete_medication(mid, self.db)
        self.assertEqual(result["message"], "Medication deleted successfully")
        self.assertEqual(get_medications(self.user_id, self.db), [])

    def test_delete_nonexistent_returns_404(self):
        with self.assertRaises(HTTPException) as error:
            delete_medication(999, self.db)
        self.assertEqual(error.exception.status_code, 404)

    def test_delete_does_not_affect_unrelated_medications(self):
        mid1 = self._create(medicine_name="A")["medication_id"]
        self._create(medicine_name="B")
        delete_medication(mid1, self.db)
        meds = get_medications(self.user_id, self.db)
        self.assertEqual(len(meds), 1)
        self.assertEqual(meds[0]["medicine_name"], "B")

    # ---- REGRESSION (existing POST/GET behavior) ----

    def test_regression_create_and_read_still_work(self):
        created = self._create(dosage="10mg")
        self.assertIn("medication_id", created)
        meds = get_medications(self.user_id, self.db)
        self.assertEqual(meds[0]["dosage"], "10mg")


if __name__ == "__main__":
    unittest.main()