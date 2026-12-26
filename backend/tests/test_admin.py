"""Regression tests for the integrated Flask app and admin API. No real Supabase requests."""
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from postgrest.exceptions import APIError

from app import app as flask_app


@pytest.fixture
def admin():
    db = MagicMock()
    db.auth.get_user.return_value.user = SimpleNamespace(
        id="00000000-0000-4000-8000-000000000001",
        email="admin@example.com",
    )
    profile = {"display_name": "Admin", "role": "admin", "account_status": "active"}

    story_row = {
        "id": 7,
        "title": "Truyện mới",
        "slug": "truyen-moi",
        "description": "",
        "cover_path": None,
        "story_status": "ongoing",
        "visibility": "draft",
        "created_by": "00000000-0000-4000-8000-000000000001",
        "created_at": "2026-01-01T00:00:00Z",
        "updated_at": "2026-01-01T00:00:00Z",
        "authors": [{"id": 1, "pen_name": "Nam Cao"}],
        "genres": [{"id": 2, "name": "Tiên hiệp"}],
        "chapters": [{"count": 1}],
    }
    chapter_row = {
        "id": 11,
        "story_id": 7,
        "chapter_number": 1,
        "title": "Mở đầu",
        "visibility": "draft",
        "published_at": None,
        "created_at": "2026-01-01T00:00:00Z",
        "updated_at": "2026-01-01T00:00:00Z",
    }

    tables = {}

    def make_table(name):
        if name not in tables:
            t = MagicMock()
            q = t.select.return_value
            q.eq.return_value = q
            q.ilike.return_value = q
            q.order.return_value = q
            q.limit.return_value = q
            t.insert.return_value.execute.return_value.data = [{"id": 7}]
            t.update.return_value.eq.return_value.execute.return_value.data = [{"id": 7}]
            t.delete.return_value.eq.return_value.execute.return_value.data = [{"id": 7, "title": "Truyện mới", "name": "Tiên hiệp", "pen_name": "Nam Cao"}]
            if name == "profiles":
                q.execute.return_value.data = [profile]
            elif name == "stories":
                q.execute.return_value.data = [story_row]
            elif name == "chapters":
                q.execute.return_value.data = [chapter_row]
            elif name == "chapter_pages":
                q.execute.return_value.data = [{"id": 1, "page_number": 1, "page_type": "text", "content": "Nội dung"}]
            elif name == "genres":
                q.execute.return_value.data = [{"id": 2, "name": "Tiên hiệp", "description": None}]
            elif name == "authors":
                q.execute.return_value.data = [{"id": 1, "pen_name": "Nam Cao", "full_name": None, "bio": None}]
            elif name == "admin_activity_logs":
                q.execute.return_value.data = [{"id": 1, "action": "create_story", "entity_type": "story", "entity_id": 7, "details": {}}]
            else:
                q.execute.return_value.data = []
            tables[name] = t
        return tables[name]

    db.table.side_effect = make_table
    with patch("routes.auth.middleware.create_supabase_client", return_value=db):
        yield flask_app.test_client(), db, profile, tables


HEADERS = {"Authorization": "Bearer test"}
BOOK = {"title": "Truyện mới", "slug": "truyen-moi"}
OTHER_UID = "00000000-0000-4000-8000-000000000002"
SELF_UID = "00000000-0000-4000-8000-000000000001"


@pytest.mark.parametrize("role,status,expected", [
    ("reader", "active", 403), ("admin", "locked", 403), ("admin", "active", 200)
])
def test_permissions(admin, role, status, expected):
    client, db, profile, tables = admin
    profile.update(role=role, account_status=status)
    assert client.get("/api/auth/admin-check", headers=HEADERS).status_code == expected
    for path in ("/api/stories", "/api/admin/stories"):
        assert client.post(path, json=BOOK).status_code == 401
        response = client.post(path, json={**BOOK, "created_by": "ignore"}, headers=HEADERS)
        stories_table = tables.get("stories")
        if expected == 403:
            assert response.status_code == 403
            if stories_table:
                stories_table.insert.assert_not_called()
        else:
            assert response.status_code == 201
            row = stories_table.insert.call_args.args[0]
            assert row["created_by"] == SELF_UID and row["visibility"] == "draft"
            db.postgrest.auth.assert_called_with("test")


@pytest.mark.parametrize("bad", [
    {"title": None}, {"slug": 42}, {"slug": " "}, {"title": "x" * 256},
    {"visibility": "public"}, {"story_status": "published"},
    {"description": []}, {"cover_path": "javascript:alert(1)"}, {"genre_ids": ["bad"]},
])
def test_invalid_story(admin, bad):
    client, _db, _profile, tables = admin
    response = client.post("/api/admin/stories", headers=HEADERS, json={**BOOK, **bad})
    assert response.status_code == 400
    if "stories" in tables:
        tables["stories"].insert.assert_not_called()

@pytest.mark.parametrize("raw,expected", [
    ("Truyện Kiếm!", "truyen-kiem"),
    ("Tấm Cám", "tam-cam"),
    ("---", "truyen"),
    ("has space", "has-space"),
    ("ok-slug-123", "ok-slug-123"),
])
def test_slug_auto_clean(admin, raw, expected):
    client, _db, _profile, tables = admin
    response = client.post("/api/admin/stories", headers=HEADERS,
                           json={"title": "Test", "slug": raw})
    assert response.status_code == 201
    row = tables["stories"].insert.call_args.args[0]
    assert row["slug"] == expected


def test_duplicate_slug(admin):
    client, db, _profile, _tables = admin
    db.table("stories").insert.return_value.execute.side_effect = APIError(
        {"code": "23505", "message": "internal detail"})
    response = client.post("/api/admin/stories", headers=HEADERS, json=BOOK)
    assert response.status_code == 409
    assert b"internal detail" not in response.data


def test_admin_stories_chapters_catalog_members_logs(admin):
    client, db, _profile, tables = admin

    # Overview & lists
    assert client.get("/api/admin/overview", headers=HEADERS).status_code == 200
    assert client.get("/api/admin/stories", headers=HEADERS).get_json()[0]["slug"] == "truyen-moi"
    assert client.get("/api/admin/stories/7", headers=HEADERS).get_json()["id"] == 7
    assert client.get("/api/admin/genres", headers=HEADERS).get_json()[0]["name"] == "Tiên hiệp"
    assert client.get("/api/admin/authors", headers=HEADERS).get_json()[0]["pen_name"] == "Nam Cao"
    assert client.get("/api/admin/logs", headers=HEADERS).status_code == 200

    # Create story with relations
    res = client.post(
        "/api/admin/stories",
        headers=HEADERS,
        json={**BOOK, "genre_ids": [2], "author_ids": [1]},
    )
    assert res.status_code == 201
    tables["story_genres"].insert.assert_called_once()
    tables["story_authors"].insert.assert_called_once()
    tables["admin_activity_logs"].insert.assert_called()

    # Update & delete story
    assert client.put("/api/admin/stories/7", headers=HEADERS, json={"visibility": "published"}).status_code == 200
    assert client.delete("/api/admin/stories/7", headers=HEADERS).status_code == 200

    # Chapters CRUD & bulk
    assert client.get("/api/admin/stories/7/chapters", headers=HEADERS).get_json()[0]["title"] == "Mở đầu"
    detail = client.get("/api/admin/chapters/11", headers=HEADERS).get_json()
    assert detail["text"] == "Nội dung"
    assert client.post(
        "/api/admin/stories/7/chapters",
        headers=HEADERS,
        json={"chapter_number": 2, "title": "Chương 2", "content": "Hello", "visibility": "published"},
    ).status_code == 201
    assert client.post(
        "/api/admin/stories/7/chapters",
        headers=HEADERS,
        json={"chapter_number": 0, "content": "Bad"},
    ).status_code == 400
    assert client.post(
        "/api/admin/stories/7/chapters/bulk",
        headers=HEADERS,
        json={"items": [{"chapter_number": 3, "title": "C3", "content": "Text"}]},
    ).status_code == 201
    assert client.put("/api/admin/chapters/11", headers=HEADERS, json={"title": "Sửa", "content": "Mới"}).status_code == 200
    assert client.delete("/api/admin/chapters/11", headers=HEADERS).status_code == 200

    # Genres & Authors CRUD
    assert client.post("/api/admin/genres", headers=HEADERS, json={"name": "Hành động"}).status_code == 201
    assert client.put("/api/admin/genres/2", headers=HEADERS, json={"name": "Tiên hiệp 2"}).status_code == 200
    assert client.delete("/api/admin/genres/2", headers=HEADERS).status_code == 200
    assert client.post("/api/admin/authors", headers=HEADERS, json={"pen_name": "Tô Hoài"}).status_code == 201
    assert client.put("/api/admin/authors/1", headers=HEADERS, json={"pen_name": "Nam Cao 2"}).status_code == 200
    assert client.delete("/api/admin/authors/1", headers=HEADERS).status_code == 200

    # Members & privilege guards
    members_res = client.get("/api/admin/members", headers=HEADERS)
    assert members_res.status_code == 200
    assert members_res.get_json()["stats"]["admins"] == 1
    assert client.patch(f"/api/admin/members/{SELF_UID}/status", headers=HEADERS, json={"account_status": "locked"}).status_code == 400
    assert client.patch(f"/api/admin/members/{SELF_UID}/role", headers=HEADERS, json={"role": "reader"}).status_code == 400
    assert client.patch("/api/admin/members/not-a-uuid/role", headers=HEADERS, json={"role": "admin"}).status_code == 400
    assert client.patch(f"/api/admin/members/{OTHER_UID}/status", headers=HEADERS, json={"account_status": "locked"}).status_code == 200
    assert client.patch(f"/api/admin/members/{OTHER_UID}/role", headers=HEADERS, json={"role": "admin"}).status_code == 200


def test_admin_fk_conflict_and_unauthorized_routes(admin):
    client, db, profile, _tables = admin
    db.table("genres").delete.return_value.eq.return_value.execute.side_effect = APIError(
        {"code": "23503", "message": "fk detail"}
    )
    res = client.delete("/api/admin/genres/2", headers=HEADERS)
    assert res.status_code == 409
    assert b"fk detail" not in res.data

    # Every /api/admin/* route must reject unauthenticated calls and readers
    for method, path in (
        ("GET", "/api/admin/overview"),
        ("GET", "/api/admin/stories"),
        ("GET", "/api/admin/genres"),
        ("GET", "/api/admin/authors"),
        ("GET", "/api/admin/members"),
        ("GET", "/api/admin/logs"),
    ):
        assert client.open(path, method=method).status_code == 401
    profile["role"] = "reader"
    for method, path in (
        ("GET", "/api/admin/overview"),
        ("GET", "/api/admin/stories"),
        ("GET", "/api/admin/members"),
        ("GET", "/api/admin/logs"),
    ):
        assert client.open(path, method=method, headers=HEADERS).status_code == 403


def test_published_search_and_reader():
    client = flask_app.test_client()
    with patch("routes.reading.get_supabase") as get_db:
        q = get_db.return_value.table.return_value.select.return_value
        q.eq.return_value = q
        q.ilike.return_value = q
        q.or_.return_value = q
        q.in_.return_value = q
        q.range.return_value = q
        q.execute.return_value.data = [dict(
            id=7, title="Demo", story_status="ongoing",
            description="", cover_path=None, created_at="", updated_at="",
            authors=[], genres=[], chapters=[{"count": 2}],
        )]
        for path in ("/api/stories", "/api/stories/search?keyword=Demo"):
            books = client.get(path).get_json()
            assert books[0]["totalChapters"] == 2
            assert books[0]["status"] == "DANG_TIEN_HANH"
        q.eq.assert_any_call("visibility", "published")
        # Tìm theo tên truyện: ilike title (tác giả được tra qua 2 query riêng).
        q.ilike.assert_any_call("title", "%Demo%")
        assert client.get("/api/stories/search").status_code == 400
        q.execute.return_value.data = []
        assert client.get("/api/stories/7/chapters/5").status_code == 404
        q.eq.assert_any_call("story_id", 7)


def test_integrated_routes():
    paths = [
        (method, rule.rule)
        for rule in flask_app.url_map.iter_rules()
        for method in rule.methods - {"OPTIONS", "HEAD"}
    ]
    assert len(paths) == len(set(paths))
    for path in (
        "genres", "favorites", "history", "profile",
        "chapters/<int:chapter_id>", "admin/overview", "admin/stories",
        "admin/members", "admin/logs",
    ):
        assert ("GET", "/api/" + path) in paths
