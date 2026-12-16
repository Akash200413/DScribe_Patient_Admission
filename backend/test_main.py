
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from main import app
from database import Base, get_db


@pytest.fixture
def client():
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )

    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine
    )

    Base.metadata.create_all(bind=test_engine)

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
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


def valid_patient():
    return {
        "name": "Test Patient",
        "age": 30,
        "gender": "Male",
        "ward": "General Ward",
        "department": "Cardiology",
        "doctor": "Dr. Ananya Rao",
        "admission_date": "2026-12-15",
        "status": "Admitted"
    }


def test_home(client):
    assert client.get("/").status_code == 200


def test_get_patients(client):
    assert client.get("/patients").status_code == 200


def test_add_patient(client):
    response = client.post("/patients", json=valid_patient())

    assert response.status_code == 200
    assert response.json()["name"] == "Test Patient"


def test_edit_patient(client):
    created = client.post("/patients", json=valid_patient())
    patient_id = created.json()["id"]

    updated_data = valid_patient()
    updated_data["age"] = 31

    response = client.put(
        f"/patients/{patient_id}",
        json=updated_data
    )

    assert response.status_code == 200
    assert response.json()["age"] == 31


def test_discharge_patient(client):
    created = client.post("/patients", json=valid_patient())
    patient_id = created.json()["id"]

    response = client.patch(
        f"/patients/{patient_id}/discharge"
    )

    assert response.status_code == 200
    assert response.json()["status"] == "Discharged"


def test_delete_patient(client):
    created = client.post("/patients", json=valid_patient())
    patient_id = created.json()["id"]

    response = client.delete(f"/patients/{patient_id}")

    assert response.status_code == 200

    check = client.get(f"/patients/{patient_id}")
    assert check.status_code == 404


def test_reject_age_above_120(client):
    data = valid_patient()
    data["age"] = 150

    assert client.post("/patients", json=data).status_code == 422


def test_reject_negative_age(client):
    data = valid_patient()
    data["age"] = -5

    assert client.post("/patients", json=data).status_code == 422


def test_reject_invalid_name(client):
    data = valid_patient()
    data["name"] = "Rahul123"

    assert client.post("/patients", json=data).status_code == 422


def test_reject_invalid_ward(client):
    data = valid_patient()
    data["ward"] = "Invalid Ward"

    assert client.post("/patients", json=data).status_code == 422


def test_reject_invalid_department(client):
    data = valid_patient()
    data["department"] = "Invalid Department"

    assert client.post("/patients", json=data).status_code == 422


def test_reject_invalid_doctor(client):
    data = valid_patient()
    data["doctor"] = "Dr. Unknown"

    assert client.post("/patients", json=data).status_code == 422


def test_reject_future_date(client):
    data = valid_patient()
    data["admission_date"] = "2026-12-17"

    assert client.post("/patients", json=data).status_code == 422
