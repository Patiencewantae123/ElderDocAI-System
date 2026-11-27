from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint

from database import Base


class CheckIn(Base):

    __tablename__ = "check_ins"

    __table_args__ = (
        UniqueConstraint("user_id", "check_in_date", name="uq_check_in_user_date"),
    )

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

    check_in_date = Column(
        String,
        nullable=False,
    )

    mood = Column(
        String,
        nullable=False,
    )

    note = Column(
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