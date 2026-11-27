from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from api.dependencies import require_user
from database import get_db
from models.exercise_record import ExerciseRecord


router = APIRouter(
    prefix="/exercise",
    tags=["Exercise"],
)

ACTIVITY_TYPES = {"walking", "stretching", "exercise", "cycling", "dancing", "other"}


def _validate_activity(value):
    normalized = (value or "").strip().lower()
    if normalized not in ACTIVITY_TYPES:
        raise ValueError("activity_type must be one of: " + ", ".join(sorted(ACTIVITY_TYPES)))
    return normalized


def _validate_duration(value):
    if not isinstance(value, int) or isinstance(value, bool) or value <= 0:
        raise ValueError("duration_minutes must be a positive integer")
    return value


def _validate_date(value):
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except (TypeError, ValueError):
        raise ValueError("record_date must be in YYYY-MM-DD format")
    return value


def _validate_recorded_at(value):
    try:
        datetime.fromisoformat(value)
    except (TypeError, ValueError):
        raise ValueError("recorded_at must be a valid ISO datetime")
    return value


def _validate_note(value):
    if value is not None and len(value) > 1000:
        raise ValueError("notes must be 1000 characters or fewer")
    return value


class ExerciseCreate(BaseModel):

    user_id: int

    activity_type: str

    duration_minutes: int

    record_date: str

    recorded_at: str

    notes: str | None = None

    @field_validator("activity_type")
    @classmethod
    def _v_activity(cls, v):
        return _validate_activity(v)

    @field_validator("duration_minutes")
    @classmethod
    def _v_duration(cls, v):
        return _validate_duration(v)

    @field_validator("record_date")
    @classmethod
    def _v_date(cls, v):
        return _validate_date(v)

    @field_validator("recorded_at")
    @classmethod
    def _v_recorded_at(cls, v):
        return _validate_recorded_at(v)

    @field_validator("notes")
    @classmethod
    def _v_note(cls, v):
        return _validate_note(v)


class ExerciseUpdate(BaseModel):

    activity_type: str | None = None

    duration_minutes: int | None = None

    record_date: str | None = None

    recorded_at: str | None = None

    notes: str | None = None

    @field_validator("activity_type")
    @classmethod
    def _vu_activity(cls, v):
        if v is None:
            raise ValueError("activity_type must not be null")
        return _validate_activity(v)

    @field_validator("duration_minutes")
    @classmethod
    def _vu_duration(cls, v):
        if v is None:
            raise ValueError("duration_minutes must not be null")
        return _validate_duration(v)

    @field_validator("record_date")
    @classmethod
    def _vu_date(cls, v):
        if v is None:
            raise ValueError("record_date must not be null")
        return _validate_date(v)

    @field_validator("recorded_at")
    @classmethod
    def _vu_recorded_at(cls, v):
        if v is None:
            raise ValueError("recorded_at must not be null")
        return _validate_recorded_at(v)

    @field_validator("notes")
    @classmethod
    def _vu_note(cls, v):
        return _validate_note(v)


def _serialize(record):
    return {
        "id": record.id,
        "user_id": record.user_id,
        "activity_type": record.activity_type,
        "duration_minutes": record.duration_minutes,
        "record_date": record.record_date,
        "recorded_at": record.recorded_at,
        "notes": record.notes,
    }


@router.post("/")
def create_exercise(exercise: ExerciseCreate, db: Session = Depends(get_db)):
    require_user(db, exercise.user_id)

    new_record = ExerciseRecord(
        user_id=exercise.user_id,
        activity_type=exercise.activity_type,
        duration_minutes=exercise.duration_minutes,
        record_date=exercise.record_date,
        recorded_at=exercise.recorded_at,
        notes=exercise.notes,
    )
    db.add(new_record)
    db.commit()
    db.refresh(new_record)
    return {
        "message": "Exercise recorded",
        "record": _serialize(new_record),
    }


@router.get("/history/")
def get_exercise_history(user_id: int, limit: int = 30, db: Session = Depends(get_db)):
    require_user(db, user_id)

    limit = max(1, min(limit, 100))

    records = (
        db.query(ExerciseRecord)
        .filter(ExerciseRecord.user_id == user_id)
        .order_by(ExerciseRecord.record_date.desc(), ExerciseRecord.id.desc())
        .limit(limit)
        .all()
    )

    return [_serialize(r) for r in records]


@router.get("/")
def get_daily_exercise(user_id: int, date: str, db: Session = Depends(get_db)):
    require_user(db, user_id)

    records = (
        db.query(ExerciseRecord)
        .filter(
            ExerciseRecord.user_id == user_id,
            ExerciseRecord.record_date == date,
        )
        .order_by(ExerciseRecord.recorded_at.asc())
        .all()
    )

    total = sum(r.duration_minutes for r in records)

    return {
        "date": date,
        "records": [_serialize(r) for r in records],
        "total_minutes": total,
        "count": len(records),
    }


@router.patch("/{record_id}")
def update_exercise(record_id: int, exercise: ExerciseUpdate, db: Session = Depends(get_db)):
    existing = db.query(ExerciseRecord).filter(ExerciseRecord.id == record_id).first()

    if not existing:
        raise HTTPException(status_code=404, detail="Exercise record not found")

    for field, value in exercise.model_dump(exclude_unset=True).items():
        setattr(existing, field, value)

    existing.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(existing)
    return {
        "message": "Exercise record updated",
        "record": _serialize(existing),
    }


@router.delete("/{record_id}")
def delete_exercise(record_id: int, db: Session = Depends(get_db)):
    record = db.query(ExerciseRecord).filter(ExerciseRecord.id == record_id).first()

    if not record:
        raise HTTPException(status_code=404, detail="Exercise record not found")

    db.delete(record)
    db.commit()
    return {"message": "Exercise record deleted"}