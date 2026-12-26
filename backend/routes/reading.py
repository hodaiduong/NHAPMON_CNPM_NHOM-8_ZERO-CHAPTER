"""Public reader endpoints."""
import os
from urllib.parse import quote

from flask import Blueprint, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError

from database.supabase_client import SUPABASE_URL, get_supabase
from routes.auth.middleware import error

reading = Blueprint("reading", __name__, url_prefix="/api")
STATUS = {"ongoing": "DANG_TIEN_HANH", "completed": "HOAN_THANH", "paused": "TAM_NGUNG"}

@reading.errorhandler(APIError)
@reading.errorhandler(HTTPError)
@reading.errorhandler(AuthError)
def unavailable(_exc):
    return error("Chưa kết nối được thư viện.", 503)


DEFAULT_PUBLIC_BUCKET = "story-covers"
COVER_ALIASES = {
    "tayduki.png": "tayduki.jpg",
}


def asset(path):
    if not path or not isinstance(path, str):
        return None
    path = path.strip()
    if not path:
        return None
    if path.startswith(("https://", "http://")):
        return path
    bucket = os.getenv("SUPABASE_PUBLIC_BUCKET", "").strip() or DEFAULT_PUBLIC_BUCKET
    clean = path.lstrip("/")
    public_prefix = f"storage/v1/object/public/{bucket}/"
    if clean.startswith(public_prefix):
        clean = clean[len(public_prefix):]
    elif clean.startswith(f"{bucket}/"):
        clean = clean[len(bucket) + 1:]
    clean = COVER_ALIASES.get(clean, clean)
    if not clean:
        return None
    base_url = (SUPABASE_URL or "").rstrip("/")
    return f"{base_url}/storage/v1/object/public/{quote(bucket)}/{quote(clean, safe='/')}"


@reading.get("/stories/genres")
@reading.get("/genres")
def genres():
    return jsonify(get_supabase().table("genres").select("id,name").order("name").execute().data)


def _parse_paging():
    """Đọc limit/offset từ query; trả (limit, offset, message_lỗi).
    limit=None nghĩa là không phân trang (tương thích ngược)."""
    raw_limit = request.args.get("limit", "").strip()
    raw_offset = request.args.get("offset", "").strip()
    if not raw_limit:
        return None, 0, None
    try:
        limit = int(raw_limit)
        offset = int(raw_offset) if raw_offset else 0
    except ValueError:
        return None, None, "limit và offset phải là số nguyên."
    if not (1 <= limit <= 100) or offset < 0 or offset > 1000000:
        return None, None, "limit phải trong 1..100 và offset không âm."
    return limit, offset, None


def _escape_ilike(keyword):
    return (keyword.replace("\\", "\\\\")
            .replace("%", "\\%").replace("_", "\\_")
            .replace("(", "\\(").replace(")", "\\)")
            .replace(",", "\\,"))


@reading.get("/stories")
@reading.get("/stories/<int:story_id>")
@reading.get("/stories/genre/<int:genre_id>")
@reading.get("/stories/search", defaults={"search": True})
def stories(story_id=None, genre_id=None, search=False):
    limit, offset, paging_err = _parse_paging()
    if paging_err:
        return error(paging_err, 400)
    relation = "story_genres!inner(genre_id)," if genre_id is not None else ""
    query = (get_supabase().table("stories")
             .select(relation + "id,title,description,cover_path,story_status,created_at,updated_at,"
                     "authors(pen_name),genres(name),chapters(count)")
             .eq("visibility", "published").eq("chapters.visibility", "published"))
    if search:
        keyword = request.args.get("keyword", "").strip()
        if not keyword or len(keyword) > 255:
            return error("Từ khóa cần từ 1 đến 255 ký tự.", 400)
        client = get_supabase()
        escaped = _escape_ilike(keyword)
        base_cols = (relation + "id,title,description,cover_path,story_status,created_at,updated_at,"
                     "authors(pen_name),genres(name),chapters(count)")
        # or_ của PostgREST không đi qua quan hệ lồng — tìm 2 nhánh riêng rồi gộp theo id.
        title_rows = (client.table("stories").select(base_cols)
                      .eq("visibility", "published")
                      .eq("chapters.visibility", "published")
                      .ilike("title", f"%{escaped}%").execute().data or [])
        author_ids = [a["id"] for a in (client.table("authors")
                      .select("id").ilike("pen_name", f"%{escaped}%")
                      .execute().data or [])]
        author_rows = []
        if author_ids:
            story_ids = [
                s["story_id"] for s in (client.table("story_authors")
                                        .select("story_id").in_("author_id", author_ids)
                                        .execute().data or [])
                if isinstance(s, dict) and s.get("story_id") is not None
            ]
            if story_ids:
                author_rows = (client.table("stories").select(base_cols)
                               .eq("visibility", "published")
                               .eq("chapters.visibility", "published")
                               .in_("id", list(dict.fromkeys(story_ids)))
                               .execute().data or [])
        merged = {row["id"]: row for row in title_rows}
        for row in author_rows:
            merged.setdefault(row["id"], row)
        rows = list(merged.values())
        rows.sort(key=lambda r: r["id"])
        if limit is not None:
            rows = rows[offset:offset + limit]
    else:
        if genre_id is not None:
            query = query.eq("story_genres.genre_id", genre_id)
        if story_id is not None:
            query = query.eq("id", story_id)
        if limit is not None:
            query = query.range(offset, offset + limit - 1)
        rows = query.execute().data or []
    books = []
    for row in rows:
        books.append(dict(id=row["id"], title=row["title"], description=row["description"],
                          cover=asset(row["cover_path"]),
                          status=STATUS.get(row.get("story_status"), "DANG_TIEN_HANH"),
                          createdAt=row["created_at"], updatedAt=row["updated_at"],
                          authors=[a["pen_name"] for a in row.get("authors") or []],
                          genres=[item["name"] for item in row.get("genres") or []],
                          totalChapters=row["chapters"][0]["count"] if row.get("chapters") else 0))
    if story_id is None:
        return jsonify(books)
    return jsonify(books[0]) if books else error("Không tìm thấy truyện.", 404)


def published_chapters(client):
    return (client.table("chapters").select("id,title,chapter_number,stories!inner(id)")
            .eq("visibility", "published").eq("stories.visibility", "published"))


@reading.get("/stories/<int:story_id>/chapters")
def chapters(story_id):
    rows = (published_chapters(get_supabase()).eq("story_id", story_id)
            .order("chapter_number").execute().data) or []
    return jsonify([
        dict(
            id=c["id"],
            storyId=story_id,
            title=c["title"] or f"Chương {c['chapter_number']}",
            number=c["chapter_number"],
        )
        for c in rows
    ])


@reading.get("/chapters/<int:chapter_id>")
@reading.get("/stories/<int:story_id>/chapters/<int:chapter_id>")
def pages(chapter_id, story_id=None):
    client = get_supabase()
    query = published_chapters(client).eq("id", chapter_id)
    if story_id is not None:
        query = query.eq("story_id", story_id)
    if not query.execute().data:
        return error("Không tìm thấy chương.", 404)
    # Trả cả trang chữ và trang ảnh theo đúng thứ tự page_number.
    rows = (client.table("chapter_pages").select("page_type,content,page_number")
            .eq("chapter_id", chapter_id)
            .order("page_number").execute().data) or []
    items = []
    for row in rows:
        page_type = row.get("page_type")
        if page_type == "text":
            items.append({
                "page_number": row["page_number"],
                "page_type": "text",
                "content": row["content"],
            })
        elif page_type == "image":
            url = asset(row.get("content"))
            if url:
                items.append({
                    "page_number": row["page_number"],
                    "page_type": "image",
                    "content": url,
                })
    text = "\n".join(item["content"] for item in items if item["page_type"] == "text")
    image_pages = [item["content"] for item in items if item["page_type"] == "image"]
    return jsonify(items=items, text=text, pages=image_pages)
