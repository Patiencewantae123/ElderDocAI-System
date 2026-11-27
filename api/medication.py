from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, field_validator

from database import get_db
from models.medication import Medication
from api.dependencies import require_user


router = APIRouter(
    prefix="/medications",
    tags=["Medications"]
)



# Request Schema

class MedicationCreate(BaseModel):

    user_id: int

    medicine_name: str

    dosage: str | None = None

    time: str | None = None

    frequency: str | None = None


# Update Medication (partial update — only provided fields are changed)

class MedicationUpdate(BaseModel):

    medicine_name: str | None = None

    dosage: str | None = None

    time: str | None = None

    frequency: str | None = None

    @field_validator("medicine_name")
    @classmethod
    def _validate_medicine_name(cls, value):
        if value is None:
            raise ValueError("medicine_name must not be empty")
        value = value.strip()
        if not value:
            raise ValueError("medicine_name must not be empty")
        return value


# Save Medication

@router.post("/")
def create_medication(
    medication: MedicationCreate,
    db: Session = Depends(get_db)
):
    require_user(db, medication.user_id)

    new_medication = Medication(

        user_id=medication.user_id,

        medicine_name=medication.medicine_name,

        dosage=medication.dosage,

        time=medication.time,

        frequency=medication.frequency

    )

    db.add(new_medication)

    db.commit()

    db.refresh(new_medication)

    return {

        "message": "Medication saved successfully",

        "medication_id": new_medication.id

    }


# Get User Medications
@router.get("/{user_id}")
def get_medications(
    user_id: int,
    db: Session = Depends(get_db)
):
    require_user(db, user_id)

    medications = db.query(Medication).filter(
        Medication.user_id == user_id
    ).all()

    return [

        {
            "id": med.id,
            "medicine_name": med.medicine_name,
            "dosage": med.dosage,
            "time": med.time,
            "frequency": med.frequency
        }

        for med in medications

    ]


# Update User Medication (partial update)

@router.patch("/{medication_id}")
def update_medication(
    medication_id: int,
    medication: MedicationUpdate,
    db: Session = Depends(get_db)
):
    existing = (
        db.query(Medication)
        .filter(Medication.id == medication_id)
        .first()
    )

    if not existing:
        raise HTTPException(status_code=404, detail="Medication not found")

    updates = medication.model_dump(exclude_unset=True)

    for field, value in updates.items():
        setattr(existing, field, value)

    db.commit()
    db.refresh(existing)

    return {
        "message": "Medication updated successfully",
        "medication": {
            "id": existing.id,
            "user_id": existing.user_id,
            "medicine_name": existing.medicine_name,
            "dosage": existing.dosage,
            "time": existing.time,
            "frequency": existing.frequency,
        },
    }


# Delete User Medication

@router.delete("/{medication_id}")
def delete_medication(
    medication_id: int,
    db: Session = Depends(get_db)
):
    medication = (
        db.query(Medication)
        .filter(Medication.id == medication_id)
        .first()
    )

    if not medication:
        raise HTTPException(status_code=404, detail="Medication not found")

    db.delete(medication)
    db.commit()

    return {
        "message": "Medication deleted successfully"
    }
