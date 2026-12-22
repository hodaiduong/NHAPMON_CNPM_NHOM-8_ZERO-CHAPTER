"""Run from backend with python -m unittest test_auth. No real network calls."""
import io
import json
import os
import unittest
from contextlib import redirect_stdout
from unittest.mock import Mock, patch

import httpx
from supabase_auth.helpers import generate_pkce_challenge

from check_tv3_live import run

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
        self.signup_redirect = None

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
            elif path == "/rest/v1/genres":
                data = [{"id": 2, "name": "Kiếm hiệp"}]
            elif path == "/rest/v1/stories":
                if req.url.params.get("select") == "id" and req.url.params.get("limit") == "1":
                    if "id" not in req.url.params:  # Health probe, no story filter.
                        return httpx.Response(200, json=[], request=req)
                    self.assertEqual(req.url.params["visibility"], "eq.published")
                    found = [{"id": 7}] if req.url.params["id"] == "eq.7" else []
                    return httpx.Response(200, json=found, request=req)
                self.assertEqual(req.url.params["visibility"], "eq.published")
                if "story_genres.genre_id" in req.url.params:
                    self.assertEqual(req.url.params["story_genres.genre_id"], "eq.2")
                data = [{"id": 7, "title": "Truyện", "description": "", "cover_path": None,
                         "story_status": "ongoing", "created_at": "2026-01-01T00:00:00Z",
                         "updated_at": "2026-01-02T00:00:00Z", "authors": [{"pen_name": "An"}],
                         "genres": [{"name": "Kiếm hiệp"}], "chapters": [{"count": 1}]}]
            elif path == "/rest/v1/chapters" and req.url.params.get("select") == "id":
                self.assertEqual(req.url.params["visibility"], "eq.published")
                self.assertEqual(req.url.params["story_id"], "eq.7")
                data = [{"id": 4}] if req.url.params["id"] == "eq.4" else []
            elif path == "/rest/v1/chapters":
                self.assertEqual(req.url.params["stories.visibility"], "eq.published")
                data = [{"id": 4, "title": "Mở đầu", "chapter_number": 1}]
            elif path == "/rest/v1/chapter_pages" and req.url.params.get("select") == "id":
                self.assertEqual(req.url.params["chapter_id"], "eq.4")
                data = [{"id": 9}] if req.url.params["page_number"] == "eq.2" else []
            elif path == "/rest/v1/chapter_pages":
                data = [{"page_type": "text", "content": "Xin chào", "page_number": 1}]
            elif path == "/rest/v1/reading_history":
                self.assertEqual(req.headers["Authorization"], "Bearer access")
                if req.method == "POST":
                    self.assertEqual(body["user_id"], USER["id"])
                    self.assertEqual(req.url.params["on_conflict"], "user_id,story_id")
                    data = [body]
                else:
                    self.assertEqual(req.url.params["user_id"], "eq." + USER["id"])
                    data = [{"story_id": 7, "last_chapter_id": 4, "last_page_number": 2,
                             "last_read_at": "2026-01-02T00:00:00Z",
                             "stories": {"title": "Truyện"}, "chapters": {"chapter_number": 3}}]
            elif path == "/auth/v1/signup":
                self.signup_redirect = req.url.params.get("redirect_to")
                data = SESSION if self.auto_confirm else USER
            elif path == "/auth/v1/user":
                data = USER
            elif path == "/auth/v1/token":
                if req.url.params.get("grant_type") == "pkce":
                    if (body["auth_code"] != "valid-link" or
                            generate_pkce_challenge(body["code_verifier"]) != self.challenge):
                        return httpx.Response(400, json={"msg": "invalid"}, request=req)
                    self.challenge = None
                changed = next((data["password"] for method, url, data in self.calls
                                if method == "PUT" and url == "/auth/v1/user" and "password" in data), None)
                if (body.get("password") == "wrong" or body.get("token") == "bad"
                        or (changed and "password" in body and body["password"] != changed)):
                    return httpx.Response(400, json={"msg": "invalid"}, request=req)
                data = SESSION
            elif path == "/auth/v1/logout":
                self.assertEqual(req.headers["Authorization"], "Bearer access")
                self.assertEqual(req.url.params["scope"], "local")
                return httpx.Response(204, request=req)
            else:
                self.assertEqual(path, "/auth/v1/recover")
                self.challenge = body["code_challenge"]
                self.assertEqual(body["code_challenge_method"].lower(), "s256")
                self.redirect = req.url.params["redirect_to"]
            return httpx.Response(200, json=data, request=req)

        mock = patch.object(httpx.Client, "send", send)
        mock.start()
        self.addCleanup(mock.stop)

    def test_reader_contract(self):
        get = self.client.get
        self.assertEqual(get("/api/genres").json, get("/api/stories/genres").json)
        books = get("/api/stories").json
        self.assertEqual(books, get("/api/stories/genre/2").json)
        self.assertEqual(books[0], get("/api/stories/7").json)
        self.assertEqual(books[0]["authors"], ["An"])
        self.assertEqual(books[0]["status"], "DANG_TIEN_HANH")
        chapters = get("/api/stories/7/chapters").json
        self.assertEqual(len(chapters), books[0]["totalChapters"])
        self.assertEqual(chapters[0]["storyId"], 7)
        content = get("/api/chapters/4").json
        self.assertEqual(content["items"][0]["content"], content["text"])
        self.assertEqual(content["pages"], [])
        self.assertEqual(get("/api/profile").status_code, 401)
        self.assertEqual(get("/api/profile", headers=HEADERS).json["name"], "Thông")

    def test_register(self):
        response = self.client.post("/api/auth/register", json={
            **CREDENTIALS, "name": "Thông", "role": "admin"})
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json["confirmation_required"])
        self.assertEqual(self.calls[0][2]["data"], {"display_name": "Thông"})

        self.assertEqual(response.json, {"status": "success", "confirmation_required": True})
        self.assertEqual([url for _, url, _ in self.calls], ["/auth/v1/signup"])

    def test_signup_redirect_is_server_controlled(self):
        url = "http://localhost:5500/login/login.html"
        with patch.dict(os.environ, SIGNUP_REDIRECT_URL=url):
            response = self.client.post("/api/auth/register", json={
                **CREDENTIALS, "name": "Thông", "redirect_to": "https://example.org"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.signup_redirect, url)

    def test_password_login_never_requests_email(self):
        for password, expected in [("wrong", 401), (CREDENTIALS["password"], 200)]:
            self.calls.clear()
            result = self.client.post("/api/auth/login", json={**CREDENTIALS, "password": password})
            self.assertEqual(result.status_code, expected)
            self.assertEqual([url for method, url, _ in self.calls if method == "POST"],
                             ["/auth/v1/token"])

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

    @patch.dict(os.environ, SIGNUP_REDIRECT_URL="http://localhost:5500/login/login.html")
    def test_recovery(self):
        sent = self.client.post("/api/auth/forgot-password",
                                json={"email": USER["email"], "redirect_to": "https://example.org"})
        self.assertEqual(sent.status_code, 202)
        self.assertEqual(self.redirect, "http://localhost:5500/login/forgot-password.html")
        body = {"code": "valid-link", "verifier": sent.json["verifier"], "password": "NewPassword1!"}
        reset = "/api/auth/reset-password"
        for invalid in [{"otp": "123456", **CREDENTIALS}, {**body, "code": "expired"},
                        {**body, "verifier": "x"*64}, {**body, "password": "short"}]:
            self.assertEqual(self.client.post(reset, json=invalid).status_code, 400)
        self.assertFalse(any(method == "PUT" for method, _, _ in self.calls))
        self.assertEqual(self.client.post(reset, json=body).json, {"status": "success"})
        self.assertEqual(self.calls[-2][2]["password"], body["password"])
        self.assertEqual(self.calls[-1][1], "/auth/v1/logout")
        self.assertEqual(self.client.post(reset, json=body).status_code, 400)

    def test_change_password(self):
        for old, status in [("wrong", 403), ("correct", 204)]:
            response = self.client.put("/api/profile/password", headers=HEADERS,
                                       json={**CREDENTIALS, "oldPassword": old})
            self.assertEqual(response.status_code, status)
        self.assertEqual(self.calls[-2][2]["password"], CREDENTIALS["password"])

    def test_history_is_private(self):
        self.assertEqual(self.client.get("/api/history").status_code, 401)
        response = self.client.get("/api/history", headers=HEADERS)
        self.assertEqual(response.json, [{"storyId": 7, "chapterId": 4, "pageNumber": 2,
                                         "lastReadAt": "2026-01-02T00:00:00Z",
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
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("access_token", response.json)
        self.assertNotIn("refresh_token", response.json)
        self.assertEqual(self.calls[-1][1], "/auth/v1/logout")

    def test_live_flow_with_mocked_supabase(self):
        confirm = Mock()
        def read(prompt):
            sent = self.client.post("/api/auth/forgot-password", json={"email": USER["email"]})
            result = self.client.post("/api/auth/reset-password", json={
                "code": "valid-link", "verifier": sent.json["verifier"], "password": "NewPassword1!"})
            self.assertEqual(result.status_code, 200)
            return "NewPassword1!"
        output = io.StringIO()
        with redirect_stdout(output):
            run(self.client, USER["email"], confirm, read)
        confirm.assert_called_once()
        self.assertEqual(sum(url == "/auth/v1/recover" for _, url, _ in self.calls), 1)
        self.assertIn("Từ chối mật khẩu cũ", output.getvalue())
        for value in ("NewPassword1!", USER["email"]):
            self.assertNotIn(value, output.getvalue())

    def test_cancel_manual_recovery(self):
        with redirect_stdout(io.StringIO()), self.assertRaisesRegex(RuntimeError, "Thiếu mật khẩu"):
            run(self.client, USER["email"], Mock(), Mock(return_value=""))
        self.assertFalse(any(url == "/auth/v1/recover" for _, url, _ in self.calls))
