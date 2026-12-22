
from datetime import datetime, timezone

from flask import Blueprint, g, jsonify, request

from routes.auth.middleware import require_auth, error

history_bp = Blueprint("history", __name__, url_prefix="/api")


# GET /api/history
# Lấy danh sách truyện người dùng đã đọc.
@history_bp.get("/history")
@require_auth
def get_history():
    try:
        rows = (
            g.client.table("reading_history")
            .select(
                "story_id,last_chapter_id,last_page_number,"
                "last_read_at,stories(title),chapters(chapter_number)"
            )
            .eq("user_id", g.current_user.id)
            .order("last_read_at", desc=True)
            .execute()
            .data
        )

        result = []

        for row in rows:
            story = row.get("stories") or {}
            chapter = row.get("chapters") or {}

            result.append({
                "storyId": row["story_id"],
                "chapterId": row["last_chapter_id"],
                "pageNumber": row["last_page_number"],
                "lastReadAt": row["last_read_at"],
                "title": story.get("title"),
                "chapterNumber": chapter.get("chapter_number")
            })

        return jsonify(result), 200

    except Exception:
        return error("Không thể lấy lịch sử đọc.", 500)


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

    if (
        isinstance(story_id, bool)
        or not isinstance(story_id, int)
        or story_id <= 0
        or isinstance(chapter_id, bool)
        or not isinstance(chapter_id, int)
        or chapter_id <= 0
        or isinstance(page_number, bool)
        or not isinstance(page_number, int)
        or page_number <= 0
    ):
        return error("storyId, chapterId và pageNumber không hợp lệ.", 400)

    try:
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
            "last_read_at": datetime.now(timezone.utc).isoformat()
        }

        # Nếu đã có lịch sử truyện này thì cập nhật.
        # Nếu chưa có thì tạo bản ghi mới.
        g.client.table("reading_history").upsert(
            payload,
            on_conflict="user_id,story_id"
        ).execute()

        return "", 204

    except Exception:
        return error("Không thể lưu vị trí đọc.", 500)


# DELETE /api/history/<story_id>
# Xóa lịch sử đọc của một truyện.
@history_bp.delete("/history/<int:story_id>")
@require_auth
def delete_history_item(story_id):
    if story_id <= 0:
        return error("ID truyện không hợp lệ.", 400)

    try:
        g.client.table("reading_history") \
            .delete() \
            .eq("user_id", g.current_user.id) \
            .eq("story_id", story_id) \
            .execute()

        return "", 204

    except Exception:
        return error("Không thể xóa lịch sử đọc.", 500)


# DELETE /api/history
# Xóa toàn bộ lịch sử đọc của tài khoản hiện tại.
@history_bp.delete("/history")
@require_auth
def delete_all_history():
    try:
        g.client.table("reading_history") \
            .delete() \
            .eq("user_id", g.current_user.id) \
            .execute()

        return "", 204

    except Exception:
        return error("Không thể xóa toàn bộ lịch sử đọc.", 500)
