from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String

from database import Base


class ExerciseRecord(Base):

    __tablename__ = "exercise_records"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    user_id = Column(
        Integer,
        ForeignKey("user_profiles.id"),
        nullable=False,
        index=True,
    )

    activity_type = Column(
        String,
        nullable=False,
    )

    duration_minutes = Column(
        Integer,
        nullable=False,
    )

    record_date = Column(
        String,
        nullable=False,
    )

    recorded_at = Column(
        String,
        nullable=False,
    )

    notes = Column(
        String,
        nullable=True,
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    updated_at = Column(
        DateTime,
        nullable=True,
    )