
import pytest
from datetime import date, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from main import app
from database import Base, get_db


@pytest.fixture
def client():
    # Create a separate temporary test database
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=engine,
    )

    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


def valid_patient():
    return {
        "name": "Test Patient",
        "age": 30,
        "gender": "Male",
        "ward": "General Ward",
        "department": "Cardiology",
        "doctor": "Dr. Ananya Rao",
        "admission_date": date.today().isoformat(),
        "status": "Admitted",
    }


def test_home_api(client):
    response = client.get("/")
    assert response.status_code == 200


def test_add_patient(client):
    response = client.post("/patients", json=valid_patient())
    assert response.status_code == 200
    assert response.json()["name"] == "Test Patient"


def test_get_patients(client):
    client.post("/patients", json=valid_patient())
    response = client.get("/patients")
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_reject_age_above_120(client):
    data = valid_patient()
    data["age"] = 150
    response = client.post("/patients", json=data)
    assert response.status_code == 422


def test_reject_negative_age(client):
    data = valid_patient()
    data["age"] = -1
    response = client.post("/patients", json=data)
    assert response.status_code == 422


def test_reject_invalid_name(client):
    data = valid_patient()
    data["name"] = "Patient123"
    response = client.post("/patients", json=data)
    assert response.status_code == 422


def test_reject_invalid_gender(client):
    data = valid_patient()
    data["gender"] = "Unknown"
    response = client.post("/patients", json=data)
    assert response.status_code == 422


def test_reject_future_admission_date(client):
    data = valid_patient()
    data["admission_date"] = (
        date.today() + timedelta(days=1)
    ).isoformat()
    response = client.post("/patients", json=data)
    assert response.status_code == 422


def test_update_patient(client):
    created = client.post("/patients", json=valid_patient())
    patient_id = created.json()["id"]

    data = valid_patient()
    data["age"] = 35

    response = client.put(f"/patients/{patient_id}", json=data)
    assert response.status_code == 200
    assert response.json()["age"] == 35


def test_discharge_patient(client):
    created = client.post("/patients", json=valid_patient())
    patient_id = created.json()["id"]

    response = client.patch(f"/patients/{patient_id}/discharge")
    assert response.status_code == 200
    assert response.json()["status"] == "Discharged"


def test_delete_patient(client):
    created = client.post("/patients", json=valid_patient())
    patient_id = created.json()["id"]

    response = client.delete(f"/patients/{patient_id}")
    assert response.status_code == 200

    response = client.get("/patients")
    assert response.json() == []


def test_reject_invalid_ward(client):
    data = valid_patient()
    data["ward"] = "Invalid Ward"
    response = client.post("/patients", json=data)
    assert response.status_code == 422


def test_reject_invalid_department(client):
    data = valid_patient()
    data["department"] = "Invalid Department"
    response = client.post("/patients", json=data)
    assert response.status_code == 422


def test_reject_invalid_doctor(client):
    data = valid_patient()
    data["doctor"] = "Dr. Unknown"
    response = client.post("/patients", json=data)
    assert response.status_code == 422