"""Public reader endpoints and per-account reading progress."""
import os
from datetime import datetime, timezone
from urllib.parse import quote

from flask import Blueprint, g, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError

from database.supabase_client import SUPABASE_URL, get_supabase
from routes.auth.middleware import error, require_auth

reading = Blueprint("reading", __name__, url_prefix="/api")
STATUS = {"ongoing": "DANG_TIEN_HANH", "completed": "HOAN_THANH", "paused": "TAM_NGUNG"}


@reading.errorhandler(APIError)
@reading.errorhandler(HTTPError)
@reading.errorhandler(AuthError)
def unavailable(exc):
    return error("Chưa kết nối được thư viện.", 503)

def asset(path):
    if not path or path.startswith("https://"):
        return path
    bucket = os.getenv("SUPABASE_PUBLIC_BUCKET")
    if not bucket:
        return None
    return f"{SUPABASE_URL}/storage/v1/object/public/{quote(bucket)}/{quote(path)}"


@reading.get("/stories/genres")
@reading.get("/genres")
def genres():
    return jsonify(get_supabase().table("genres").select("id,name").order("name").execute().data)


@reading.get("/stories")
@reading.get("/stories/<int:story_id>")
@reading.get("/stories/genre/<int:genre_id>")
@reading.get("/stories/search", defaults={"search": True})
def stories(story_id=None, genre_id=None, search=False):
    relation = "story_genres!inner(genre_id)," if genre_id is not None else ""
    query = (get_supabase().table("stories")
             .select(relation + "id,title,description,cover_path,story_status,created_at,updated_at,"
                     "authors(pen_name),genres(name),chapters(count)")
             .eq("visibility", "published").eq("chapters.visibility", "published"))
    if search:
        keyword = request.args.get("keyword", "").strip()
        if not keyword or len(keyword) > 255:
            return error("Từ khóa cần từ 1 đến 255 ký tự.", 400)
        query = query.ilike("title", f"%{keyword}%")
    if genre_id is not None:
        query = query.eq("story_genres.genre_id", genre_id)
    if story_id is not None:
        query = query.eq("id", story_id)
    books = []
    for row in query.execute().data:
        books.append(dict(id=row["id"], title=row["title"], description=row["description"],
                          cover=asset(row["cover_path"]), status=STATUS[row["story_status"]],
                          createdAt=row["created_at"], updatedAt=row["updated_at"],
                          authors=[a["pen_name"] for a in row["authors"]],
                          genres=[item["name"] for item in row["genres"]],
                          totalChapters=row["chapters"][0]["count"] if row["chapters"] else 0))
    if story_id is None:
        return jsonify(books)
    return jsonify(books[0]) if books else error("Không tìm thấy truyện.", 404)


def published_chapters(client):
    return (client.table("chapters").select("id,title,chapter_number,stories!inner(id)")
            .eq("visibility", "published").eq("stories.visibility", "published"))


@reading.get("/stories/<int:story_id>/chapters")
def chapters(story_id):
    rows = (published_chapters(get_supabase()).eq("story_id", story_id)
            .order("chapter_number").execute().data)
    return jsonify([dict(id=c["id"], storyId=story_id, title=c["title"] or f"Chương {c['chapter_number']}", number=c["chapter_number"]) for c in rows])


@reading.get("/chapters/<int:chapter_id>")
@reading.get("/stories/<int:story_id>/chapters/<int:chapter_id>")
def pages(chapter_id, story_id=None):
    client = get_supabase()
    query = published_chapters(client).eq("id", chapter_id)
    if story_id is not None:
        query = query.eq("story_id", story_id)
    if not query.execute().data:
        return error("Không tìm thấy chương.", 404)
    rows = (client.table("chapter_pages").select("page_type,content,page_number")
            .eq("chapter_id", chapter_id).order("page_number").execute().data)
    for row in rows:
        if row["page_type"] == "image":
            row["content"] = asset(row["content"])
            if not row["content"]:
                return error("Chưa cấu hình kho ảnh.", 503)
    return jsonify(items=rows, text="\n".join(r["content"] for r in rows if r["page_type"] == "text"),
                   pages=[r["content"] for r in rows if r["page_type"] == "image"])


def valid_id(value):
    return type(value) is int and 0 < value <= 9007199254740991
