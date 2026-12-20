"""Run from backend with python -m unittest test_auth. No real network calls."""
import json
import os
import unittest
from unittest.mock import patch

import httpx

with patch.dict(os.environ, SUPABASE_URL="https://example.supabase.co", SUPABASE_KEY="test"):
    from app import app

USER = {"id": "11111111-1111-4111-8111-111111111111", "email": "a@example.com",
        "aud": "authenticated", "created_at": "2026-01-01T00:00:00Z",
        "app_metadata": {}, "user_metadata": {"role": "admin"}}
SESSION = {"access_token": "access", "refresh_token": "refresh",
           "expires_in": 3600, "token_type": "bearer", "user": USER}
HEADERS = {"Authorization": "Bearer access"}
CREDENTIALS = {"email": USER["email"], "password": "testing-123"}


class AuthTest(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        self.calls = []
        self.locked = False
        self.auto_confirm = False

        def send(client, req, **kwargs):
            path = req.url.path
            body = json.loads(req.content or b"{}")
            self.calls.append((req.method, path, body))
            data = {}
            if path == "/rest/v1/profiles":
                self.assertEqual(req.headers["Authorization"], "Bearer access")
                self.assertEqual(req.url.params["id"], "eq." + USER["id"])
                data = [{"display_name": "Thông", "role": "reader",
                         "account_status": "locked" if self.locked else "active"}]
            elif path == "/rest/v1/chapter_pages":
                self.assertEqual(req.url.params["chapters.story_id"], "eq.7")
                data = [{"id": 9}] if req.url.params["chapter_id"] == "eq.4" else []
            elif path == "/rest/v1/reading_history":
                self.assertEqual(req.headers["Authorization"], "Bearer access")
                if req.method == "POST":
                    self.assertEqual(body["user_id"], USER["id"])
                    self.assertEqual(req.url.params["on_conflict"], "user_id,story_id")
                    data = [body]
                else:
                    self.assertEqual(req.url.params["user_id"], "eq." + USER["id"])
                    data = [{"story_id": 7, "last_chapter_id": 4, "last_page_number": 2,
                             "stories": {"title": "Truyện"}, "chapters": {"chapter_number": 3}}]
            elif path == "/auth/v1/signup":
                data = SESSION if self.auto_confirm else USER
            elif path == "/auth/v1/user":
                data = USER
            elif path in ("/auth/v1/token", "/auth/v1/verify"):
                if body.get("password") == "wrong" or body.get("token") == "bad":
                    return httpx.Response(400, json={"msg": "invalid"}, request=req)
                data = SESSION
            elif path == "/auth/v1/logout":
                self.assertEqual(req.headers["Authorization"], "Bearer access")
                self.assertEqual(req.url.params["scope"], "local")
                return httpx.Response(204, request=req)
            else:
                self.assertEqual(path, "/auth/v1/recover")
            return httpx.Response(200, json=data, request=req)

        mock = patch.object(httpx.Client, "send", send)
        mock.start()
        self.addCleanup(mock.stop)

    def test_register(self):
        response = self.client.post("/api/auth/register", json={
            **CREDENTIALS, "name": "Thông", "role": "admin"})
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json["confirmation_required"])
        self.assertEqual(self.calls[0][2]["data"], {"display_name": "Thông"})

    def test_login_and_refresh(self):
        for route, body in [("login", CREDENTIALS), ("refresh", {"refresh_token": "refresh"})]:
            response = self.client.post("/api/auth/" + route, json=body)
            self.assertEqual(response.json["refresh_token"], "refresh")
            self.assertEqual(response.json["user"]["role"], "reader")
            self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_profile(self):
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        me = self.client.get("/api/auth/me", headers=HEADERS)
        self.assertEqual(me.json["user"]["name"], "Thông")
        result = self.client.put("/api/profile", headers=HEADERS,
                                 json={"name": "Tên mới", "role": "admin"})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(self.calls[-1][2], {"display_name": "Tên mới"})
        self.locked = True
        self.assertEqual(self.client.get("/api/auth/me", headers=HEADERS).status_code, 403)

    def test_logout(self):
        self.assertEqual(self.client.post("/api/auth/logout", headers=HEADERS).status_code, 204)
        self.assertEqual(self.calls[-1][1], "/auth/v1/logout")

    def test_recovery(self):
        self.assertEqual(self.client.post("/api/auth/forgot-password",
                         json={"email": USER["email"]}).status_code, 202)
        self.assertEqual(self.calls[-1][1], "/auth/v1/recover")
        for otp, status in [("bad", 400), ("123456", 200)]:
            response = self.client.post("/api/auth/reset-password", json={**CREDENTIALS, "otp": otp})
            self.assertEqual(response.status_code, status)
        self.assertEqual(self.calls[-3][2]["type"], "recovery")
        self.assertEqual(self.calls[-2][:2], ("PUT", "/auth/v1/user"))

    def test_change_password(self):
        for old, status in [("wrong", 403), ("correct", 200)]:
            response = self.client.put("/api/profile/password", headers=HEADERS,
                                       json={**CREDENTIALS, "oldPassword": old})
            self.assertEqual(response.status_code, status)
        self.assertEqual(self.calls[-2][2]["password"], CREDENTIALS["password"])

    def test_history_is_private(self):
        self.assertEqual(self.client.get("/api/history").status_code, 401)
        response = self.client.get("/api/history", headers=HEADERS)
        self.assertEqual(response.json, [{"storyId": 7, "chapterId": 4, "pageNumber": 2,
                                         "title": "Truyện", "chapterNumber": 3}])
        self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_save_progress(self):
        body = {"storyId": 7, "chapterId": 4, "pageNumber": 2, "user_id": "ignored"}
        self.assertEqual(self.client.put("/api/history", json=body).status_code, 401)
        for chapter, status in [(False, 400), (123, 404), (4, 204)]:
            response = self.client.put("/api/history", headers=HEADERS,
                                       json={**body, "chapterId": chapter})
            self.assertEqual(response.status_code, status)
        self.assertEqual(self.calls[-1][2]["last_page_number"], 2)

    def test_signup_with_auto_confirmation(self):
        self.auto_confirm = True
        response = self.client.post("/api/auth/register", json={**CREDENTIALS, "name": "Thông"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json["user"]["name"], "Thông")
        self.assertEqual(response.json["refresh_token"], "refresh")
