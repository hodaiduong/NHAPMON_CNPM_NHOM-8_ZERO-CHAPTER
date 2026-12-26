"""Tests for reading-history endpoints."""
def test_get_history_is_scoped_to_current_user(client, fake_db, user_a):
    fake_db.tables["reading_history"] = [
        {"user_id": "user-a", "story_id": 101, "last_chapter_id": 201,
         "last_page_number": 2, "last_read_at": "2026-01-02T00:00:00+00:00"},
        {"user_id": "user-b", "story_id": 103, "last_chapter_id": 204,
         "last_page_number": 1, "last_read_at": "2026-01-03T00:00:00+00:00"},
    ]
    response = client.get("/api/history", headers=user_a)
    assert response.status_code == 200
    data = response.get_json()
    assert len(data) == 1
    assert data[0]["storyId"] == 101
    assert data[0]["chapterId"] == 201
    assert data[0]["pageNumber"] == 2
    assert data[0]["cover"].endswith("/storage/v1/object/public/story-covers/sodo.png")


def test_save_history_creates_reading_position(client, fake_db, user_a):
    response = client.put("/api/history", json={
        "storyId": 101, "chapterId": 201, "pageNumber": 2
    }, headers=user_a)
    assert response.status_code == 204
    saved = fake_db.tables["reading_history"][0]
    assert saved["user_id"] == "user-a"
    assert saved["story_id"] == 101
    assert saved["last_chapter_id"] == 201
    assert saved["last_page_number"] == 2


def test_save_history_updates_existing_position(client, fake_db, user_a):
    fake_db.tables["reading_history"] = [{
        "user_id": "user-a", "story_id": 101, "last_chapter_id": 201,
        "last_page_number": 1, "last_read_at": "old"
    }]
    response = client.put("/api/history", json={
        "storyId": 101, "chapterId": 202, "pageNumber": 1
    }, headers=user_a)
    assert response.status_code == 204
    assert len(fake_db.tables["reading_history"]) == 1
    assert fake_db.tables["reading_history"][0]["last_chapter_id"] == 202


def test_save_history_rejects_invalid_payload(client, user_a):
    payloads = [
        {}, {"storyId": 0, "chapterId": 201, "pageNumber": 1},
        {"storyId": 101, "chapterId": -1, "pageNumber": 1},
        {"storyId": 101, "chapterId": 201, "pageNumber": 0},
        {"storyId": True, "chapterId": 201, "pageNumber": 1},
    ]
    for payload in payloads:
        assert client.put("/api/history", json=payload, headers=user_a).status_code == 400


def test_save_history_rejects_unpublished_story(client, user_a):
    response = client.put("/api/history", json={
        "storyId": 102, "chapterId": 203, "pageNumber": 1
    }, headers=user_a)
    assert response.status_code == 404


def test_save_history_rejects_chapter_from_another_story(client, user_a):
    response = client.put("/api/history", json={
        "storyId": 101, "chapterId": 204, "pageNumber": 1
    }, headers=user_a)
    assert response.status_code == 404


def test_save_history_rejects_missing_page(client, user_a):
    response = client.put("/api/history", json={
        "storyId": 101, "chapterId": 201, "pageNumber": 999
    }, headers=user_a)
    assert response.status_code == 404


def test_delete_one_history_is_user_scoped(client, fake_db, user_a):
    fake_db.tables["reading_history"] = [
        {"user_id": "user-a", "story_id": 101},
        {"user_id": "user-b", "story_id": 101},
    ]
    response = client.delete("/api/history/101", headers=user_a)
    assert response.status_code == 204
    assert fake_db.tables["reading_history"] == [{"user_id": "user-b", "story_id": 101}]


def test_delete_all_history_is_user_scoped(client, fake_db, user_a):
    fake_db.tables["reading_history"] = [
        {"user_id": "user-a", "story_id": 101},
        {"user_id": "user-a", "story_id": 103},
        {"user_id": "user-b", "story_id": 101},
    ]
    response = client.delete("/api/history", headers=user_a)
    assert response.status_code == 204
    assert fake_db.tables["reading_history"] == [{"user_id": "user-b", "story_id": 101}]


def test_history_requires_auth(client):
    assert client.get("/api/history").status_code == 401
