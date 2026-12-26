import os

# Cấu hình Supabase giả cho môi trường kiểm thử.
# Không sử dụng thông tin Supabase thật.
os.environ.setdefault(
    "SUPABASE_URL",
    "https://dxuafczqfbhxiomocrxf.supabase.co"
)

os.environ.setdefault(
    "SUPABASE_KEY",
    "sb_publishable_QAc7CcmLWsHdv6-FEW2AOA_Vq0F10eK"
)

from functools import wraps
from types import SimpleNamespace
import pytest
from flask import Flask, g, jsonify, request
from routes.auth import middleware

class Result:
    def __init__(self, data):
        self.data = data


class Query:
    def __init__(self, db, table):
        self.db, self.name = db, table
        self.filters, self.op, self.payload = [], "select", None
        self.conflict, self.ignore, self.sort, self.max_rows = None, False, None, None

    def select(self, *_): self.op = "select"; return self
    def insert(self, payload): self.op, self.payload = "insert", payload; return self
    def upsert(self, payload, on_conflict=None, ignore_duplicates=False):
        self.op, self.payload = "upsert", payload
        self.conflict, self.ignore = on_conflict, ignore_duplicates
        return self
    def delete(self): self.op = "delete"; return self
    def eq(self, key, value): self.filters.append((key, value)); return self
    def order(self, key, desc=False): self.sort = (key, desc); return self
    def limit(self, count): self.max_rows = count; return self

    def matches(self, row):
        return all(row.get(k) == v for k, v in self.filters)

    def execute(self):
        rows = self.db.tables.setdefault(self.name, [])
        if self.op == "select":
            found = [dict(r) for r in rows if self.matches(r)]
            if self.name == "reading_history":
                for r in found:
                    story = next((x for x in self.db.tables["stories"] if x["id"] == r["story_id"]), {})
                    chapter = next((x for x in self.db.tables["chapters"] if x["id"] == r["last_chapter_id"]), {})
                    r["stories"] = {"title": story.get("title"), "cover_path": story.get("cover_path")}
                    r["chapters"] = {"chapter_number": chapter.get("chapter_number")}
            if self.sort:
                found.sort(key=lambda x: x.get(self.sort[0]) or "", reverse=self.sort[1])
            if self.max_rows is not None: found = found[:self.max_rows]
            return Result(found)
        if self.op == "insert":
            values = self.payload if isinstance(self.payload, list) else [self.payload]
            rows.extend(dict(x) for x in values)
            return Result(values)
        if self.op == "upsert":
            value = dict(self.payload)
            keys = (self.conflict or "").split(",")
            old = next((r for r in rows if keys and all(r.get(k) == value.get(k) for k in keys)), None)
            if old:
                if not self.ignore: old.update(value)
            else: rows.append(value)
            return Result([value])
        if self.op == "delete":
            removed = [r for r in rows if self.matches(r)]
            self.db.tables[self.name] = [r for r in rows if not self.matches(r)]
            return Result(removed)
        raise AssertionError(self.op)


class FakeSupabase:
    def __init__(self):
        self.tables = {
            "favorites": [], "reading_history": [],
            "stories": [
                {"id": 101, "title": "Published", "visibility": "published", "cover_path": "sodo.png"},
                {"id": 102, "title": "Draft", "visibility": "draft"},
                {"id": 103, "title": "Second", "visibility": "published"},
            ],
            "chapters": [
                {"id": 201, "story_id": 101, "chapter_number": 1, "visibility": "published"},
                {"id": 202, "story_id": 101, "chapter_number": 2, "visibility": "published"},
                {"id": 203, "story_id": 102, "chapter_number": 1, "visibility": "published"},
                {"id": 204, "story_id": 103, "chapter_number": 1, "visibility": "published"},
            ],
            "chapter_pages": [
                {"id": 301, "chapter_id": 201, "page_number": 1},
                {"id": 302, "chapter_id": 201, "page_number": 2},
                {"id": 303, "chapter_id": 202, "page_number": 1},
                {"id": 304, "chapter_id": 204, "page_number": 1},
            ],
        }
    def table(self, name): return Query(self, name)


@pytest.fixture
def fake_db():
    return FakeSupabase()


@pytest.fixture
def app(fake_db, monkeypatch):
    def test_error(message, status=400):
        return jsonify({"error": message}), status

    def test_require_auth(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            uid = request.headers.get("X-Test-User")
            if not uid: return test_error("Unauthorized", 401)
            g.current_user, g.client = SimpleNamespace(id=uid), fake_db
            return view(*args, **kwargs)
        return wrapped

    # Patch decorators before importing/reloading route modules.
    monkeypatch.setattr(middleware, "require_auth", test_require_auth)
    monkeypatch.setattr(middleware, "error", test_error)
    import importlib
    import routes.favorites as fav
    import routes.history as hist
    importlib.reload(fav)
    importlib.reload(hist)

    application = Flask(__name__)
    application.config["TESTING"] = True
    application.register_blueprint(fav.favorites_bp)
    application.register_blueprint(hist.history_bp)
    return application


@pytest.fixture
def client(app): return app.test_client()


@pytest.fixture
def user_a(): return {"X-Test-User": "user-a"}


@pytest.fixture
def user_b(): return {"X-Test-User": "user-b"}
