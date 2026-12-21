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


@reading.after_request
def private_data(response):
    if request.path.startswith(("/api/history", "/api/favorites")):
        response.headers["Cache-Control"] = "no-store"
    return response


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
def stories(story_id=None, genre_id=None):
    relation = "story_genres!inner(genre_id)," if genre_id is not None else ""
    query = (get_supabase().table("stories")
             .select(relation + "id,title,description,cover_path,story_status,created_at,updated_at,"
                     "authors(pen_name),genres(name),chapters(count)")
             .eq("visibility", "published").eq("chapters.visibility", "published"))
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
def pages(chapter_id):
    client = get_supabase()
    if not published_chapters(client).eq("id", chapter_id).execute().data:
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


@reading.get("/history")
@require_auth
def history():
    rows = (g.client.table("reading_history")
            .select("story_id,last_chapter_id,last_page_number,stories!inner(title),"
                    "chapters!inner(chapter_number)")
            .eq("user_id", g.current_user.id).eq("stories.visibility", "published")
            .eq("chapters.visibility", "published").order("last_read_at", desc=True)
            .execute().data)
    return jsonify([dict(storyId=r["story_id"], chapterId=r["last_chapter_id"],
                         pageNumber=r["last_page_number"], title=r["stories"]["title"],
                         chapterNumber=r["chapters"]["chapter_number"]) for r in rows])


@reading.put("/history")
@require_auth
def save_history():
    body = request.get_json(silent=True)
    if isinstance(body, dict):
        body.setdefault("pageNumber", 1)
    if not isinstance(body, dict) or not all(valid_id(body.get(k)) for k in ("storyId", "chapterId", "pageNumber")):
        return error("Thông tin đọc không hợp lệ.", 400)
    story, chapter, page = body["storyId"], body["chapterId"], body["pageNumber"]
    if page > 2147483647:
        return error("Số trang không hợp lệ.", 400)
    match = (g.client.table("chapter_pages").select("id,chapters!inner(stories!inner(id))")
             .eq("chapter_id", chapter).eq("page_number", page).eq("chapters.story_id", story)
             .eq("chapters.visibility", "published").eq("chapters.stories.visibility", "published")
             .execute().data)
    if not match:
        return error("Không tìm thấy trang truyện.", 404)
    g.client.table("reading_history").upsert({
        "user_id": g.current_user.id, "story_id": story, "last_chapter_id": chapter,
        "last_page_number": page, "last_read_at": datetime.now(timezone.utc).isoformat()
    }, on_conflict="user_id,story_id").execute()
    return "", 204


@reading.get("/favorites")
@require_auth
def favorites():
    rows = (g.client.table("favorites").select("story_id")
            .eq("user_id", g.current_user.id).execute().data)
    return jsonify([r["story_id"] for r in rows])


@reading.post("/favorites")
@require_auth
def add_favorite():
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or not valid_id(body.get("storyId")):
        return error("Mã truyện không hợp lệ.", 400)
    story = body["storyId"]
    if not (g.client.table("stories").select("id").eq("id", story)
            .eq("visibility", "published").execute().data):
        return error("Không tìm thấy truyện.", 404)
    g.client.table("favorites").upsert({"user_id": g.current_user.id, "story_id": story},
                                       ignore_duplicates=True).execute()
    return "", 204


@reading.delete("/favorites/<int:story_id>")
@require_auth
def remove_favorite(story_id):
    (g.client.table("favorites").delete().eq("user_id", g.current_user.id)
     .eq("story_id", story_id).execute())
    return "", 204
