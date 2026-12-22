"""Tests for favorites endpoints."""
def test_get_favorites_is_scoped_to_current_user(client, fake_db, user_a):
    fake_db.tables["favorites"] = [
        {"user_id": "user-a", "story_id": 101},
        {"user_id": "user-b", "story_id": 103},
    ]
    response = client.get("/api/favorites", headers=user_a)
    assert response.status_code == 200
    assert response.get_json() == [101]


def test_add_favorite(client, fake_db, user_a):
    response = client.post("/api/favorites", json={"storyId": 101}, headers=user_a)
    assert response.status_code == 204
    assert fake_db.tables["favorites"] == [{"user_id": "user-a", "story_id": 101}]


def test_add_favorite_twice_does_not_duplicate(client, fake_db, user_a):
    for _ in range(2):
        assert client.post("/api/favorites", json={"storyId": 101}, headers=user_a).status_code == 204
    assert len(fake_db.tables["favorites"]) == 1


def test_add_favorite_rejects_invalid_id(client, user_a):
    for value in (0, -1, "101", True, None):
        response = client.post("/api/favorites", json={"storyId": value}, headers=user_a)
        assert response.status_code == 400


def test_add_favorite_rejects_unpublished_story(client, fake_db, user_a):
    response = client.post("/api/favorites", json={"storyId": 102}, headers=user_a)
    assert response.status_code == 404
    assert fake_db.tables["favorites"] == []


def test_delete_favorite_does_not_delete_other_users_row(client, fake_db, user_a):
    fake_db.tables["favorites"] = [
        {"user_id": "user-a", "story_id": 101},
        {"user_id": "user-b", "story_id": 101},
    ]
    response = client.delete("/api/favorites/101", headers=user_a)
    assert response.status_code == 204
    assert fake_db.tables["favorites"] == [{"user_id": "user-b", "story_id": 101}]


def test_favorites_requires_auth(client):
    assert client.get("/api/favorites").status_code == 401
