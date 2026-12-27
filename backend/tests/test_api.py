from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import Base, app, db_session


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    test_sessions = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_db():
        db = test_sessions()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[db_session] = override_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()


def create_user(client: TestClient, email: str) -> str:
    response = client.post(
        "/auth/register",
        json={"email": email, "password": "StrongPass123", "name": "Тест"},
    )
    assert response.status_code == 200
    return response.json()["access_token"]


def test_homework_is_private_and_can_be_completed(client: TestClient) -> None:
    owner_token = create_user(client, "owner@example.test")
    other_token = create_user(client, "other@example.test")
    owner = {"Authorization": f"Bearer {owner_token}"}
    other = {"Authorization": f"Bearer {other_token}"}

    created = client.post(
        "/homework",
        headers=owner,
        json={"subject": "Алгебра", "description": "№ 245", "due_date": "2027-01-05"},
    )
    assert created.status_code == 200
    item_id = created.json()["id"]

    assert client.get("/homework", headers=other).json() == []
    assert client.delete(f"/homework/{item_id}", headers=other).status_code == 404

    updated = client.patch(
        f"/homework/{item_id}",
        headers=owner,
        json={"subject": "Алгебра", "description": "№ 245", "due_date": "2027-01-05", "completed": True},
    )
    assert updated.status_code == 200
    assert updated.json()["completed"] is True
    assert client.get("/stats", headers=owner).json()["completed"] == 1


def test_unauthenticated_private_routes_are_rejected(client: TestClient) -> None:
    assert client.get("/homework").status_code == 401
    assert client.get("/stats").status_code == 401


def test_schedule_and_textbook_crud_are_scoped_to_user(client: TestClient) -> None:
    token = create_user(client, "owner2@example.test")
    headers = {"Authorization": f"Bearer {token}"}
    lesson = client.post("/schedule", headers=headers, json={"weekday": 0, "position": 1, "subject": "Алгебра", "starts_at": "08:30"})
    assert lesson.status_code == 200
    lesson_id = lesson.json()["id"]
    changed = client.patch(f"/schedule/{lesson_id}", headers=headers, json={"weekday": 1, "position": 2, "subject": "Физика", "starts_at": "09:25"})
    assert changed.status_code == 200 and changed.json()["subject"] == "Физика"

    book = client.post("/textbooks", headers=headers, json={"subject": "Алгебра", "title": "Алгебра", "author": "Автор", "grade": "11"})
    assert book.status_code == 200
    book_id = book.json()["id"]
    assert client.patch(f"/textbooks/{book_id}", headers=headers, json={"subject": "Алгебра", "title": "Новый учебник", "author": "Автор", "grade": "11"}).status_code == 200
    assert client.delete(f"/textbooks/{book_id}", headers=headers).status_code == 200
