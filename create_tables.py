from database import engine, Base

from models.user import UserProfile
from models.medication import Medication
from models.appointment import Appointment
from models.check_in import CheckIn
from models.exercise_record import ExerciseRecord
from models.blood_pressure_record import BloodPressureRecord


print("Creating database tables...")


Base.metadata.create_all(
    bind=engine
)


print("Tables created successfully!")