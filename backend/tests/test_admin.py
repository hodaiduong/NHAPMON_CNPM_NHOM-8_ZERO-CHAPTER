"""Regression tests for the integrated Flask app. No real Supabase requests."""
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from postgrest.exceptions import APIError

from app import app as flask_app


@pytest.fixture
def admin():
    db = MagicMock()
    db.auth.get_user.return_value.user = SimpleNamespace(id="test-id", email="admin@example.com")
    profile = {"display_name": "Admin", "role": "admin", "account_status": "active"}
    db.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [profile]
    db.table.return_value.insert.return_value.execute.return_value.data = [{"id": 7}]
    with patch("routes.auth.middleware.create_supabase_client", return_value=db):
        yield flask_app.test_client(), db, profile


HEADERS = {"Authorization": "Bearer test"}
BOOK = {"title": "Truyện mới", "slug": "truyen-moi"}


@pytest.mark.parametrize("role,status,expected", [
    ("reader", "active", 403), ("admin", "locked", 403), ("admin", "active", 200)
])
def test_permissions(admin, role, status, expected):
    client, db, profile = admin
    profile.update(role=role, account_status=status)
    assert client.get("/api/auth/admin-check", headers=HEADERS).status_code == expected
    for path in ("/api/stories", "/api/admin/stories"):
        assert client.post(path, json=BOOK).status_code == 401
        response = client.post(path, json={**BOOK, "created_by": "ignore"}, headers=HEADERS)
        insert = db.table.return_value.insert
        if expected == 403:
            assert response.status_code == 403
            insert.assert_not_called()
        else:
            assert response.status_code == 201
            row = insert.call_args.args[0]
            assert row["created_by"] == "test-id" and row["visibility"] == "draft"
            db.postgrest.auth.assert_called_with("test")


@pytest.mark.parametrize("bad", [
    {"title": None}, {"slug": 42}, {"slug": " "}, {"title": "x"*256},
    {"visibility": "public"}, {"story_status": "published"}, {"description": []}
])
def test_invalid_story(admin, bad):
    client, db, _ = admin
    response = client.post("/api/admin/stories", headers=HEADERS, json={**BOOK, **bad})
    assert response.status_code == 400
    db.table.return_value.insert.assert_not_called()


def test_duplicate_slug(admin):
    client, db, _ = admin
    db.table.return_value.insert.return_value.execute.side_effect = APIError(
        {"code": "23505", "message": "internal detail"})
    response = client.post("/api/admin/stories", headers=HEADERS, json=BOOK)
    assert response.status_code == 409
    assert b"internal detail" not in response.data


def test_published_search_and_reader():
    client = flask_app.test_client()
    with patch("routes.reading.get_supabase") as get_db:
        q = get_db.return_value.table.return_value.select.return_value
        q.eq.return_value = q
        q.ilike.return_value = q
        q.execute.return_value.data = [dict(id=7, title="Demo", story_status="ongoing",
            description="", cover_path=None, created_at="", updated_at="",
            authors=[], genres=[], chapters=[{"count": 2}])]
        for path in ("/api/stories", "/api/stories/search?keyword=Demo"):
            books = client.get(path).get_json()
            assert books[0]["totalChapters"] == 2
            assert books[0]["status"] == "DANG_TIEN_HANH"
        q.eq.assert_any_call("visibility", "published")
        q.ilike.assert_called_once_with("title", "%Demo%")
        assert client.get("/api/stories/search").status_code == 400
        q.execute.return_value.data = []
        assert client.get("/api/stories/7/chapters/5").status_code == 404
        q.eq.assert_any_call("story_id", 7)


def test_integrated_routes():
    paths = [(method, rule.rule) for rule in flask_app.url_map.iter_rules()
             for method in rule.methods - {"OPTIONS", "HEAD"}]
    assert len(paths) == len(set(paths))
    for path in ("genres", "favorites", "history", "profile", "chapters/<int:chapter_id>"):
        assert ("GET", "/api/" + path) in paths
