from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from api.dependencies import require_user
from database import get_db
from models.blood_pressure_record import BloodPressureRecord


router = APIRouter(
    prefix="/blood-pressure",
    tags=["Blood Pressure"],
)


def _validate_positive_int(value, label):
    if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
        raise ValueError(label + " must be a positive integer")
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


class BloodPressureCreate(BaseModel):

    user_id: int

    systolic: int

    diastolic: int

    heart_rate: int | None = None

    record_date: str | None = None

    recorded_at: str

    notes: str | None = None

    @field_validator("systolic")
    @classmethod
    def _v_systolic(cls, v):
        return _validate_positive_int(v, "systolic")

    @field_validator("diastolic")
    @classmethod
    def _v_diastolic(cls, v):
        return _validate_positive_int(v, "diastolic")

    @field_validator("heart_rate")
    @classmethod
    def _v_heart_rate(cls, v):
        if v is None:
            return None
        return _validate_positive_int(v, "heart_rate")

    @field_validator("record_date")
    @classmethod
    def _v_record_date(cls, v):
        if v is None:
            return None
        return _validate_date(v)

    @field_validator("recorded_at")
    @classmethod
    def _v_recorded_at(cls, v):
        return _validate_recorded_at(v)

    @field_validator("notes")
    @classmethod
    def _v_note(cls, v):
        return _validate_note(v)


class BloodPressureUpdate(BaseModel):

    systolic: int | None = None

    diastolic: int | None = None

    heart_rate: int | None = None

    record_date: str | None = None

    recorded_at: str | None = None

    notes: str | None = None

    @field_validator("systolic")
    @classmethod
    def _vu_systolic(cls, v):
        if v is None:
            raise ValueError("systolic must not be null")
        return _validate_positive_int(v, "systolic")

    @field_validator("diastolic")
    @classmethod
    def _vu_diastolic(cls, v):
        if v is None:
            raise ValueError("diastolic must not be null")
        return _validate_positive_int(v, "diastolic")

    @field_validator("heart_rate")
    @classmethod
    def _vu_heart_rate(cls, v):
        if v is None:
            return None
        return _validate_positive_int(v, "heart_rate")

    @field_validator("record_date")
    @classmethod
    def _vu_record_date(cls, v):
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
        "systolic": record.systolic,
        "diastolic": record.diastolic,
        "heart_rate": record.heart_rate,
        "record_date": record.record_date,
        "recorded_at": record.recorded_at,
        "notes": record.notes,
    }


@router.post("/")
def create_blood_pressure(
    bp: BloodPressureCreate,
    db: Session = Depends(get_db),
):
    require_user(db, bp.user_id)

    record_date = (bp.record_date or "").strip() or bp.recorded_at.split("T")[0]

    new_record = BloodPressureRecord(
        user_id=bp.user_id,
        systolic=bp.systolic,
        diastolic=bp.diastolic,
        heart_rate=bp.heart_rate,
        record_date=record_date,
        recorded_at=bp.recorded_at,
        notes=bp.notes,
    )
    db.add(new_record)
    db.commit()
    db.refresh(new_record)
    return {
        "message": "Blood pressure recorded",
        "record": _serialize(new_record),
    }


@router.get("/history/")
def get_blood_pressure_history(
    user_id: int,
    limit: int = 30,
    db: Session = Depends(get_db),
):
    require_user(db, user_id)

    limit = max(1, min(limit, 100))

    records = (
        db.query(BloodPressureRecord)
        .filter(BloodPressureRecord.user_id == user_id)
        .order_by(BloodPressureRecord.record_date.desc(), BloodPressureRecord.id.desc())
        .limit(limit)
        .all()
    )

    return [_serialize(r) for r in records]


@router.get("/")
def get_daily_blood_pressure(
    user_id: int,
    date: str,
    db: Session = Depends(get_db),
):
    require_user(db, user_id)

    records = (
        db.query(BloodPressureRecord)
        .filter(
            BloodPressureRecord.user_id == user_id,
            BloodPressureRecord.record_date == date,
        )
        .order_by(BloodPressureRecord.recorded_at.asc())
        .all()
    )

    return {
        "date": date,
        "records": [_serialize(r) for r in records],
        "count": len(records),
    }


@router.patch("/{record_id}")
def update_blood_pressure(
    record_id: int,
    bp: BloodPressureUpdate,
    db: Session = Depends(get_db),
):
    existing = (
        db.query(BloodPressureRecord)
        .filter(BloodPressureRecord.id == record_id)
        .first()
    )

    if not existing:
        raise HTTPException(status_code=404, detail="Blood pressure record not found")

    for field, value in bp.model_dump(exclude_unset=True).items():
        setattr(existing, field, value)

    existing.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(existing)
    return {
        "message": "Blood pressure record updated",
        "record": _serialize(existing),
    }


@router.delete("/{record_id}")
def delete_blood_pressure(
    record_id: int,
    db: Session = Depends(get_db),
):
    record = (
        db.query(BloodPressureRecord)
        .filter(BloodPressureRecord.id == record_id)
        .first()
    )

    if not record:
        raise HTTPException(status_code=404, detail="Blood pressure record not found")

    db.delete(record)
    db.commit()
    return {"message": "Blood pressure record deleted"}