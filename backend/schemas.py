
from pydantic import BaseModel, Field, field_validator, ConfigDict
from datetime import date
from typing import Literal


class PatientCreate(BaseModel):
    name: str = Field(..., min_length=1)
    age: int = Field(..., ge=0, le=120)

    gender: Literal["Male", "Female", "Other"]

    ward: Literal[
        "General Ward",
        "ICU",
        "Emergency",
        "Private Ward",
        "Pediatrics",
    ]

    department: Literal[
        "Cardiology",
        "Neurology",
        "Orthopedics",
        "General Medicine",
        "Pediatrics",
    ]

    doctor: Literal[
        "Dr. Ananya Rao",
        "Dr. Rahul Sharma",
        "Dr. Priya Nair",
        "Dr. Kiran Kumar",
        "Dr Sharma",
    ]

    admission_date: date
    status: Literal["Admitted", "Discharged"] = "Admitted"

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        cleaned = value.strip()

        if not cleaned or not all(
            part.isalpha() for part in cleaned.split()
        ):
            raise ValueError("Name must contain letters only")

        return cleaned

    @field_validator("admission_date")
    @classmethod
    def validate_admission_date(cls, value):
        if value > date.today():
            raise ValueError("Admission date cannot be in the future")

        return value


class PatientResponse(PatientCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)
