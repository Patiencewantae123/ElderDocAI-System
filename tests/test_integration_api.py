"""Isolated backend API integration tests.

Uses FastAPI TestClient with an in-memory SQLite database (StaticPool,
shared across threads) and a ``get_db`` dependency override. The real
``carebuddy.db`` is never accessed, queried, or created.
"""
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import models  # noqa: F401  (register all tables on Base.metadata)
from api.main import app
from database import Base, get_db


class IntegrationApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        cls.SessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=cls.engine
        )
        Base.metadata.create_all(cls.engine)

        def override_get_db():
            db = cls.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        cls._saved_overrides = dict(app.dependency_overrides)
        app.dependency_overrides[get_db] = override_get_db
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        app.dependency_overrides.update(cls._saved_overrides)
        cls.engine.dispose()

    def _create_user(self, **kwargs):
        payload = {"age": 70, "location": "Test City"}
        payload.update(kwargs)
        resp = self.client.post("/profile/", json=payload)
        self.assertEqual(resp.status_code, 200, resp.text)
        return resp.json()["user_id"]

    # ---------- A. connectivity & isolation ----------

    def test_a_root_health(self):
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json().get("status"), "running")

    def test_a_isolated_engine_is_in_memory(self):
        # sqlite:// (no path) => in-memory; database component is None.
        self.assertIsNone(self.engine.url.database)

    def test_a_get_db_override_active(self):
        self.assertIn(get_db, app.dependency_overrides)

    # ---------- B. profile ----------

    def test_b_create_profile(self):
        resp = self.client.post("/profile/", json={"age": 72, "location": "Seoul"})
        self.assertEqual(resp.status_code, 200, resp.text)
        body = resp.json()
        self.assertIn("user_id", body)
        self.assertEqual(body["profile"]["age"], 72)
        self.assertEqual(body["profile"]["location"], "Seoul")

    def test_b_profile_invalid_age(self):
        resp = self.client.post("/profile/", json={"age": "not-a-number"})
        self.assertEqual(resp.status_code, 422)

    # ---------- C. medications ----------

    def test_c_medication_full_lifecycle(self):
        uid = self._create_user()
        created = self.client.post(
            "/medications/",
            json={"user_id": uid, "medicine_name": "Aspirin",
                  "dosage": "100mg", "time": "08:00", "frequency": "daily"},
        )
        self.assertEqual(created.status_code, 200, created.text)
        med_id = created.json()["medication_id"]

        listed = self.client.get(f"/medications/{uid}").json()
        self.assertEqual(len(listed), 1)
        self.assertEqual(listed[0]["medicine_name"], "Aspirin")

        updated = self.client.patch(f"/medications/{med_id}", json={"dosage": "200mg"})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["medication"]["dosage"], "200mg")

        self.assertEqual(self.client.delete(f"/medications/{med_id}").status_code, 200)
        self.assertEqual(self.client.get(f"/medications/{uid}").json(), [])

    def test_c_medication_missing_name(self):
        uid = self._create_user()
        resp = self.client.post("/medications/", json={"user_id": uid})
        self.assertEqual(resp.status_code, 422)

    def test_c_medication_nonexistent(self):
        self.assertEqual(
            self.client.patch("/medications/999999", json={"dosage": "x"}).status_code, 404
        )
        self.assertEqual(self.client.delete("/medications/999999").status_code, 404)

    def test_c_medication_unknown_user(self):
        resp = self.client.post("/medications/", json={"user_id": 999999, "medicine_name": "A"})
        self.assertEqual(resp.status_code, 404)

    # ---------- D. appointments ----------

    def test_d_appointment_lifecycle(self):
        uid = self._create_user()
        r = self.client.post("/appointments/", json={
            "user_id": uid, "title": "Checkup",
            "appointment_date": "2026-12-01", "appointment_time": "09:00",
            "location": "Hospital",
        })
        self.assertEqual(r.status_code, 200, r.text)
        appt_id = r.json()["appointment_id"]

        listed = self.client.get(f"/appointments/?user_id={uid}").json()
        self.assertEqual(len(listed), 1)
        self.assertEqual(listed[0]["title"], "Checkup")

        self.assertEqual(self.client.delete(f"/appointments/{appt_id}").status_code, 200)
        self.assertEqual(self.client.get(f"/appointments/?user_id={uid}").json(), [])

    def test_d_appointment_missing_title(self):
        uid = self._create_user()
        r = self.client.post("/appointments/", json={
            "user_id": uid, "appointment_date": "2026-12-01", "appointment_time": "09:00",
        })
        self.assertEqual(r.status_code, 422)

    def test_d_appointment_nonexistent(self):
        self.assertEqual(self.client.delete("/appointments/999999").status_code, 404)

    # ---------- E. daily check-ins ----------

    def test_e_checkin_upsert_no_duplicate(self):
        uid = self._create_user()
        date = "2026-11-26"
        self.assertEqual(self.client.post("/check-ins/", json={
            "user_id": uid, "check_in_date": date, "mood": "good", "note": "first",
        }).status_code, 200)
        self.assertEqual(self.client.post("/check-ins/", json={
            "user_id": uid, "check_in_date": date, "mood": "bad", "note": "second",
        }).status_code, 200)

        got = self.client.get(f"/check-ins/?user_id={uid}&date={date}").json()
        self.assertTrue(got["exists"])
        self.assertEqual(got["check_in"]["mood"], "bad")

        hist = self.client.get(f"/check-ins/history/?user_id={uid}&limit=10").json()
        self.assertEqual(len(hist), 1)

    def test_e_checkin_invalid_mood(self):
        uid = self._create_user()
        r = self.client.post("/check-ins/", json={
            "user_id": uid, "check_in_date": "2026-11-26", "mood": "ecstatic",
        })
        self.assertEqual(r.status_code, 422)

    # ---------- F. exercise ----------

    def test_f_exercise_lifecycle_and_total(self):
        uid = self._create_user()
        date = "2026-11-26"
        c1 = self.client.post("/exercise/", json={
            "user_id": uid, "activity_type": "walking", "duration_minutes": 20,
            "record_date": date, "recorded_at": "2026-11-26T09:00:00",
        })
        self.assertEqual(c1.status_code, 200, c1.text)
        rid = c1.json()["record"]["id"]
        self.client.post("/exercise/", json={
            "user_id": uid, "activity_type": "cycling", "duration_minutes": 30,
            "record_date": date, "recorded_at": "2026-11-26T10:00:00",
        })

        daily = self.client.get(f"/exercise/?user_id={uid}&date={date}").json()
        self.assertEqual(daily["count"], 2)
        self.assertEqual(daily["total_minutes"], 50)

        upd = self.client.patch(f"/exercise/{rid}", json={"duration_minutes": 40})
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["record"]["duration_minutes"], 40)

        hist = self.client.get(f"/exercise/history/?user_id={uid}&limit=10").json()
        self.assertEqual(len(hist), 2)

        self.assertEqual(self.client.delete(f"/exercise/{rid}").status_code, 200)

    def test_f_exercise_invalid_duration(self):
        uid = self._create_user()
        r = self.client.post("/exercise/", json={
            "user_id": uid, "activity_type": "walking", "duration_minutes": 0,
            "record_date": "2026-11-26", "recorded_at": "2026-11-26T09:00:00",
        })
        self.assertEqual(r.status_code, 422)

    # ---------- G. blood pressure ----------

    def test_g_bp_lifecycle(self):
        uid = self._create_user()
        date = "2026-11-26"
        c = self.client.post("/blood-pressure/", json={
            "user_id": uid, "systolic": 120, "diastolic": 80, "heart_rate": 72,
            "record_date": date, "recorded_at": "2026-11-26T09:30:00", "notes": "rest",
        })
        self.assertEqual(c.status_code, 200, c.text)
        rid = c.json()["record"]["id"]

        daily = self.client.get(f"/blood-pressure/?user_id={uid}&date={date}").json()
        self.assertEqual(daily["count"], 1)
        rec = daily["records"][0]
        self.assertEqual(rec["systolic"], 120)
        self.assertEqual(rec["heart_rate"], 72)
        self.assertEqual(rec["notes"], "rest")

        self.assertEqual(
            self.client.patch(f"/blood-pressure/{rid}", json={"diastolic": 90}).status_code, 200
        )

        hist = self.client.get(f"/blood-pressure/history/?user_id={uid}&limit=10").json()
        self.assertEqual(len(hist), 1)

        self.assertEqual(self.client.delete(f"/blood-pressure/{rid}").status_code, 200)

    def test_g_bp_invalid_systolic(self):
        uid = self._create_user()
        r = self.client.post("/blood-pressure/", json={
            "user_id": uid, "systolic": 0, "diastolic": 80,
            "record_date": "2026-11-26", "recorded_at": "2026-11-26T09:30:00",
        })
        self.assertEqual(r.status_code, 422)

    # ---------- H. history + user isolation ----------

    def test_h_user_isolation(self):
        u1 = self._create_user(age=71)
        u2 = self._create_user(age=72)
        self.client.post("/check-ins/", json={"user_id": u1, "check_in_date": "2026-11-26", "mood": "good"})
        self.client.post("/check-ins/", json={"user_id": u2, "check_in_date": "2026-11-27", "mood": "bad"})

        h1 = self.client.get(f"/check-ins/history/?user_id={u1}&limit=10").json()
        h2 = self.client.get(f"/check-ins/history/?user_id={u2}&limit=10").json()
        self.assertEqual(len(h1), 1)
        self.assertEqual(len(h2), 1)
        self.assertEqual(h1[0]["mood"], "good")
        self.assertEqual(h2[0]["mood"], "bad")

    def test_h_history_empty(self):
        uid = self._create_user()
        self.assertEqual(self.client.get(f"/check-ins/history/?user_id={uid}&limit=10").json(), [])
        self.assertEqual(self.client.get(f"/exercise/history/?user_id={uid}&limit=10").json(), [])
        self.assertEqual(self.client.get(f"/blood-pressure/history/?user_id={uid}&limit=10").json(), [])

    # ---------- I. reminders (derived) ----------

    def test_i_reminders_derived(self):
        uid = self._create_user()
        self.client.post("/medications/", json={"user_id": uid, "medicine_name": "Aspirin", "dosage": "100mg", "time": "08:00"})
        self.client.post("/appointments/", json={"user_id": uid, "title": "Checkup", "appointment_date": "2026-12-01", "appointment_time": "09:00"})
        reminders = self.client.get(f"/reminders/{uid}").json()
        self.assertEqual(sorted(r["type"] for r in reminders), ["appointment", "medication"])

    def test_i_reminders_empty(self):
        uid = self._create_user()
        self.assertEqual(self.client.get(f"/reminders/{uid}").json(), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)