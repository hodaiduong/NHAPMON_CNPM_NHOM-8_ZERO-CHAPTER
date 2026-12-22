from flask import Blueprint, g, jsonify, request

from routes.auth.middleware import require_auth, error

favorites_bp = Blueprint("favorites", __name__, url_prefix="/api")


# GET /api/favorites
# Lấy danh sách ID truyện yêu thích của tài khoản hiện tại.
@favorites_bp.get("/favorites")
@require_auth
def get_favorites():
    try:
        rows = (
            g.client.table("favorites")
            .select("story_id")
            .eq("user_id", g.current_user.id)
            .order("created_at", desc=True)
            .execute()
            .data
        )

        story_ids = [row["story_id"] for row in rows]

        return jsonify(story_ids), 200

    except Exception:
        return error("Không thể lấy danh sách truyện yêu thích.", 500)


# POST /api/favorites
# Thêm một truyện vào danh sách yêu thích.
@favorites_bp.post("/favorites")
@require_auth
def add_favorite():

    from flask import request
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return error("Dữ liệu gửi lên không hợp lệ.", 400)

    story_id = data.get("storyId")

    if isinstance(story_id, bool) or not isinstance(story_id, int) or story_id <= 0:
        return error("storyId phải là số nguyên dương.", 400)

    try:
        # Kiểm tra truyện có tồn tại và được xuất bản.
        story = (
            g.client.table("stories")
            .select("id")
            .eq("id", story_id)
            .eq("visibility", "published")
            .limit(1)
            .execute()
            .data
        )

        if not story:
            return error("Truyện không tồn tại hoặc chưa được xuất bản.", 404)

        # Tránh tạo bản ghi trùng khi nhấn yêu thích nhiều lần.
        existing = (
            g.client.table("favorites")
            .select("story_id")
            .eq("user_id", g.current_user.id)
            .eq("story_id", story_id)
            .limit(1)
            .execute()
            .data
        )

        if not existing:
            g.client.table("favorites").insert({
                "user_id": g.current_user.id,
                "story_id": story_id
            }).execute()

        return "", 204

    except Exception:
        return error("Không thể lưu truyện yêu thích.", 500)


# DELETE /api/favorites/<story_id>
# Xóa truyện khỏi danh sách yêu thích.
@favorites_bp.delete("/favorites/<int:story_id>")
@require_auth
def delete_favorite(story_id):
    if story_id <= 0:
        return error("ID truyện không hợp lệ.", 400)

    try:
        g.client.table("favorites") \
            .delete() \
            .eq("user_id", g.current_user.id) \
            .eq("story_id", story_id) \
            .execute()

        return "", 204

    except Exception:
        return error("Không thể xóa truyện yêu thích.", 500)
