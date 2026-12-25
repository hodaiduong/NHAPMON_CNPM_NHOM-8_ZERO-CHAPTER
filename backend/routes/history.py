from datetime import datetime, timezone

from flask import Blueprint, g, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError

from routes.auth.middleware import error, require_auth
from routes.reading import asset

history_bp = Blueprint("history", __name__, url_prefix="/api")
MAX_SAFE_INT = 9007199254740991


def _valid_id(value):
    return isinstance(value, int) and not isinstance(value, bool) and 0 < value <= MAX_SAFE_INT


@history_bp.errorhandler(HTTPError)
@history_bp.errorhandler(APIError)
@history_bp.errorhandler(AuthError)
def history_unavailable(_exc):
    return error("Không thể kết nối dịch vụ lịch sử đọc.", 503)


# GET /api/history
# Lấy danh sách truyện người dùng đã đọc.
@history_bp.get("/history")
@require_auth
def get_history():
    rows = (
        g.client.table("reading_history")
        .select("story_id,last_chapter_id,last_page_number,last_read_at,stories(title,cover_path),chapters(chapter_number)")
        .eq("user_id", g.current_user.id)
        .order("last_read_at", desc=True)
        .execute()
        .data
    ) or []

    items = []
    for row in rows:
        if row.get("last_chapter_id") is None:
            continue
        story = row.get("stories") or {}
        chapter = row.get("chapters") or {}
        cover = asset(story.get("cover_path"))
        item = {
            "storyId": row["story_id"],
            "chapterId": row["last_chapter_id"],
            "pageNumber": row["last_page_number"],
            "lastReadAt": row["last_read_at"],
            "title": story.get("title") or "",
            "chapterNumber": chapter.get("chapter_number"),
        }
        if cover:
            item["cover"] = cover
        items.append(item)
    return jsonify(items), 200


# PUT /api/history
# Lưu hoặc cập nhật vị trí đọc gần nhất.
@history_bp.put("/history")
@require_auth
def save_history():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu gửi lên không hợp lệ.", 400)

    story_id = data.get("storyId")
    chapter_id = data.get("chapterId")
    page_number = data.get("pageNumber", 1)

    if not (_valid_id(story_id) and _valid_id(chapter_id) and _valid_id(page_number)):
        return error("storyId, chapterId và pageNumber không hợp lệ.", 400)

    # Kiểm tra truyện đã xuất bản.
    stories = (
        g.client.table("stories")
        .select("id")
        .eq("id", story_id)
        .eq("visibility", "published")
        .limit(1)
        .execute()
        .data
    )
    if not stories:
        return error("Truyện không tồn tại hoặc chưa xuất bản.", 404)

    # Đảm bảo chương thuộc đúng truyện.
    chapters = (
        g.client.table("chapters")
        .select("id")
        .eq("id", chapter_id)
        .eq("story_id", story_id)
        .eq("visibility", "published")
        .limit(1)
        .execute()
        .data
    )
    if not chapters:
        return error("Chương không thuộc truyện hoặc chưa xuất bản.", 404)

    # Kiểm tra trang thực sự tồn tại.
    pages = (
        g.client.table("chapter_pages")
        .select("id")
        .eq("chapter_id", chapter_id)
        .eq("page_number", page_number)
        .limit(1)
        .execute()
        .data
    )
    if not pages:
        return error("Trang đọc không tồn tại.", 404)

    payload = {
        "user_id": g.current_user.id,
        "story_id": story_id,
        "last_chapter_id": chapter_id,
        "last_page_number": page_number,
        "last_read_at": datetime.now(timezone.utc).isoformat(),
    }

    g.client.table("reading_history").upsert(
        payload,
        on_conflict="user_id,story_id",
    ).execute()

    return "", 204


# DELETE /api/history/<story_id>
# Xóa lịch sử đọc của một truyện.
@history_bp.delete("/history/<int:story_id>")
@require_auth
def delete_history_item(story_id):
    if not _valid_id(story_id):
        return error("ID truyện không hợp lệ.", 400)

    (
        g.client.table("reading_history")
        .delete()
        .eq("user_id", g.current_user.id)
        .eq("story_id", story_id)
        .execute()
    )
    return "", 204


# DELETE /api/history
# Xóa toàn bộ lịch sử đọc của tài khoản hiện tại.
@history_bp.delete("/history")
@require_auth
def delete_all_history():
    (
        g.client.table("reading_history")
        .delete()
        .eq("user_id", g.current_user.id)
        .execute()
    )
    return "", 204
