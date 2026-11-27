"""TEMPORARY Phase 8C-4 test-only server harness.

Runs the existing FastAPI app with an ISOLATED file-based SQLite database
located in the system temp directory (default connection pooling,
check_same_thread=False) and a ``get_db`` dependency override.
It NEVER connects to the real ``carebuddy.db``. All seed data is artificial.

This file is test-only and separate from production code; production
``api/main.py`` and ``database.py`` are not modified.
"""
import os
import sys
import atexit
import tempfile
import uuid

import uvicorn
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from api.main import app  # noqa: E402
from database import Base, get_db  # noqa: E402

TEST_DB_PATH = os.path.join(
    tempfile.gettempdir(),
    "elderdocai_integration_" + uuid.uuid4().hex + ".db",
)

# File-based SQLite with SQLAlchemy's default QueuePool: each request
# thread gets its own connection (fixes the StaticPool concurrency bug).
engine = create_engine(
    "sqlite:///" + TEST_DB_PATH,
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(engine)


def _cleanup():
    try:
        engine.dispose()
    except Exception:
        pass
    for suffix in ("", "-journal", "-wal", "-shm"):
        path = TEST_DB_PATH + suffix
        if os.path.exists(path):
            try:
                os.remove(path)
            except Exception:
                pass


atexit.register(_cleanup)


def override_get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


def seed():
    from models.appointment import Appointment
    from models.blood_pressure_record import BloodPressureRecord
    from models.check_in import CheckIn
    from models.exercise_record import ExerciseRecord
    from models.medication import Medication
    from models.user import UserProfile

    db = SessionLocal()
    try:
        rich = UserProfile(age=68, location="Test City")
        sparse = UserProfile(age=75, location="Test Town")
        db.add_all([rich, sparse])
        db.flush()

        db.add_all([
            Medication(user_id=rich.id, medicine_name="Aspirin", dosage="100mg",
                       time="08:00", frequency="daily"),
            Medication(user_id=rich.id, medicine_name="Metformin", dosage="500mg",
                       time="20:00", frequency="daily"),
            Medication(user_id=sparse.id, medicine_name="Vitamin D", dosage="1000IU",
                       time="09:00", frequency="daily"),
            Appointment(user_id=rich.id, title="Checkup", appointment_date="2026-12-01",
                        appointment_time="09:00", location="Hospital"),
            CheckIn(user_id=rich.id, check_in_date="2026-11-26", mood="good", note="seed"),
            CheckIn(user_id=rich.id, check_in_date="2026-11-25", mood="okay"),
            ExerciseRecord(user_id=rich.id, activity_type="walking", duration_minutes=20,
                           record_date="2026-11-26", recorded_at="2026-11-26T09:00:00"),
            ExerciseRecord(user_id=rich.id, activity_type="cycling", duration_minutes=30,
                           record_date="2026-11-25", recorded_at="2026-11-25T10:00:00"),
            BloodPressureRecord(user_id=rich.id, systolic=120, diastolic=80, heart_rate=72,
                                record_date="2026-11-26", recorded_at="2026-11-26T09:30:00"),
            BloodPressureRecord(user_id=rich.id, systolic=118, diastolic=78, heart_rate=70,
                                record_date="2026-11-25", recorded_at="2026-11-25T09:30:00"),
        ])
        db.commit()
        print("SEEDED_RICH_USER_ID", rich.id)
        print("SEEDED_SPARSE_USER_ID", sparse.id)
    finally:
        db.close()


seed()
print("TEST_DB_PATH", TEST_DB_PATH, flush=True)
try:
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")
finally:
    _cleanup()