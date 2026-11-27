from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from api.dependencies import require_user
from database import get_db
from models.check_in import CheckIn


router = APIRouter(
    prefix="/check-ins",
    tags=["Check-Ins"],
)

MOODS = {"very_good", "good", "okay", "not_good", "bad"}


class CheckInCreate(BaseModel):

    user_id: int

    check_in_date: str

    mood: str

    note: str | None = None

    @field_validator("mood")
    @classmethod
    def _validate_mood(cls, value):
        normalized = (value or "").strip().lower()
        if normalized not in MOODS:
            raise ValueError("mood must be one of: " + ", ".join(sorted(MOODS)))
        return normalized

    @field_validator("check_in_date")
    @classmethod
    def _validate_date(cls, value):
        try:
            datetime.strptime(value, "%Y-%m-%d")
        except (TypeError, ValueError):
            raise ValueError("check_in_date must be in YYYY-MM-DD format")
        return value

    @field_validator("note")
    @classmethod
    def _validate_note(cls, value):
        if value is not None and len(value) > 1000:
            raise ValueError("note must be 1000 characters or fewer")
        return value


def _serialize(check_in: CheckIn):
    return {
        "id": check_in.id,
        "user_id": check_in.user_id,
        "check_in_date": check_in.check_in_date,
        "mood": check_in.mood,
        "note": check_in.note,
    }


# Create a check-in, or update it if one already exists for the same user/date.

@router.post("/")
def upsert_check_in(
    checkin: CheckInCreate,
    db: Session = Depends(get_db),
):
    require_user(db, checkin.user_id)

    existing = (
        db.query(CheckIn)
        .filter(
            CheckIn.user_id == checkin.user_id,
            CheckIn.check_in_date == checkin.check_in_date,
        )
        .first()
    )

    if existing:
        existing.mood = checkin.mood
        existing.note = checkin.note
        existing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        return {
            "message": "Check-in updated",
            "exists": True,
            "check_in": _serialize(existing),
        }

    new_check_in = CheckIn(
        user_id=checkin.user_id,
        check_in_date=checkin.check_in_date,
        mood=checkin.mood,
        note=checkin.note,
    )
    db.add(new_check_in)
    db.commit()
    db.refresh(new_check_in)
    return {
        "message": "Check-in saved",
        "exists": True,
        "check_in": _serialize(new_check_in),
    }


@router.get("/history/")
def get_check_in_history(
    user_id: int,
    limit: int = 30,
    db: Session = Depends(get_db),
):
    require_user(db, user_id)

    limit = max(1, min(limit, 100))

    records = (
        db.query(CheckIn)
        .filter(CheckIn.user_id == user_id)
        .order_by(CheckIn.check_in_date.desc())
        .limit(limit)
        .all()
    )

    return [_serialize(r) for r in records]


@router.get("/")
def get_check_in(
    user_id: int,
    date: str,
    db: Session = Depends(get_db),
):
    require_user(db, user_id)

    check_in = (
        db.query(CheckIn)
        .filter(
            CheckIn.user_id == user_id,
            CheckIn.check_in_date == date,
        )
        .first()
    )

    if not check_in:
        return {"exists": False, "check_in": None}

    return {"exists": True, "check_in": _serialize(check_in)}