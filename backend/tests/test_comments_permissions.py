"""Strict authorization tests for comment edit/delete permissions."""
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from app import app as flask_app


def _make_comment_env(comments_store, profiles_by_id, users_by_token):
    current_token = {"value": None}

    class FakeQuery:
        def __init__(self, table):
            self.table = table
            self.op = "select"
            self.filters = {}
            self.in_filter = None
            self.payload = None

        def select(self, *_a, **_k):
            self.op = "select"
            return self

        def insert(self, payload):
            self.op = "insert"
            self.payload = payload
            return self

        def update(self, payload):
            self.op = "update"
            self.payload = payload
            return self

        def delete(self):
            self.op = "delete"
            return self

        def eq(self, key, val):
            self.filters[key] = val
            return self

        def in_(self, key, vals):
            self.in_filter = (key, set(vals))
            return self

        def order(self, *_a, **_k):
            return self

        def range(self, *_a, **_k):
            return self

        def limit(self, *_a, **_k):
            return self

        def _match(self, row):
            for k, v in self.filters.items():
                if row.get(k) != v:
                    return False
            if self.in_filter:
                k, vals = self.in_filter
                if row.get(k) not in vals:
                    return False
            return True

        def execute(self):
            if self.table == "profiles":
                rows = [dict(p) for p in profiles_by_id.values() if self._match(p)]
                return SimpleNamespace(data=rows)
            if self.table == "stories":
                return SimpleNamespace(data=[{"id": 2}])
            if self.table == "comments":
                if self.op == "select":
                    return SimpleNamespace(data=[dict(c) for c in comments_store if self._match(c)])
                if self.op == "update":
                    updated = []
                    for c in comments_store:
                        if self._match(c):
                            c.update(self.payload)
                            updated.append(dict(c))
                    return SimpleNamespace(data=updated)
                if self.op == "delete":
                    kept, removed = [], []
                    for c in comments_store:
                        if self._match(c):
                            removed.append(dict(c))
                        else:
                            kept.append(c)
                    comments_store[:] = kept
                    return SimpleNamespace(data=removed)
            return SimpleNamespace(data=[])

    def make_client():
        sb = MagicMock()

        def get_user(token):
            current_token["value"] = token
            u = users_by_token.get(token)
            return SimpleNamespace(user=u) if u else None

        sb.auth.get_user.side_effect = get_user
        sb.table.side_effect = lambda name: FakeQuery(name)
        return sb

    return make_client


def test_only_owner_or_admin_can_delete_and_only_owner_can_edit():
    user_a = SimpleNamespace(id="aaaa-1111", email="author@example.com")
    user_b = SimpleNamespace(id="bbbb-2222", email="other@example.com")
    admin_u = SimpleNamespace(id="cccc-3333", email="admin@example.com")

    profiles = {
        "aaaa-1111": {"id": "aaaa-1111", "display_name": "Tác giả A", "avatar_url": None, "role": "reader", "account_status": "active", "reading_taste": []},
        "bbbb-2222": {"id": "bbbb-2222", "display_name": "Độc giả B", "avatar_url": None, "role": "reader", "account_status": "active", "reading_taste": []},
        "cccc-3333": {"id": "cccc-3333", "display_name": "Quản trị", "avatar_url": None, "role": "admin", "account_status": "active", "reading_taste": []},
    }
    tokens = {
        "token-a": user_a,
        "token-b": user_b,
        "token-admin": admin_u,
    }
    comments = [
        {"id": 10, "story_id": 2, "chapter_id": None, "content": "Bình luận gốc", "created_at": "2026-12-25T10:00:00Z", "updated_at": "2026-12-25T10:00:00Z", "user_id": "aaaa-1111"},
        {"id": 11, "story_id": 2, "chapter_id": None, "content": "Bình luận thứ 2", "created_at": "2026-12-25T10:05:00Z", "updated_at": "2026-12-25T10:05:00Z", "user_id": "aaaa-1111"},
    ]

    factory = _make_comment_env(comments, profiles, tokens)
    client = flask_app.test_client()

    with patch("routes.auth.middleware.create_supabase_client", side_effect=factory), \
         patch("routes.comments.create_supabase_client", side_effect=factory), \
         patch("routes.comments.get_supabase", side_effect=factory):

        # 1. Khách chưa đăng nhập không thể sửa hoặc xóa
        assert client.delete("/api/comments/10").status_code == 401
        assert client.put("/api/comments/10", json={"content": "hack"}).status_code == 401
        assert len(comments) == 2

        # 2. Người dùng khác (User B - reader) KHÔNG THỂ sửa hoặc xóa bình luận của User A
        res_edit_b = client.put("/api/comments/10", json={"content": "B sửa"}, headers={"Authorization": "Bearer token-b"})
        assert res_edit_b.status_code == 403

        res_del_b = client.delete("/api/comments/10", headers={"Authorization": "Bearer token-b"})
        assert res_del_b.status_code == 403
        assert len(comments) == 2

        # 3. Admin KHÔNG được sửa chữ của User A, nhưng ĐƯỢC xóa bình luận của User A
        res_edit_admin = client.put("/api/comments/10", json={"content": "Admin sửa"}, headers={"Authorization": "Bearer token-admin"})
        assert res_edit_admin.status_code == 403

        res_del_admin = client.delete("/api/comments/10", headers={"Authorization": "Bearer token-admin"})
        assert res_del_admin.status_code == 204
        assert [c["id"] for c in comments] == [11]

        # 4. Chính chủ (User A) sửa và xóa được bình luận của chính mình
        res_edit_a = client.put("/api/comments/11", json={"content": "A tự sửa"}, headers={"Authorization": "Bearer token-a"})
        assert res_edit_a.status_code == 200
        assert res_edit_a.get_json()["content"] == "A tự sửa"

        res_del_a = client.delete("/api/comments/11", headers={"Authorization": "Bearer token-a"})
        assert res_del_a.status_code == 204
        assert comments == []
