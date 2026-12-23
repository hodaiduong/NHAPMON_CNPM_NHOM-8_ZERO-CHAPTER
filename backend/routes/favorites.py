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
    try:
        data = request.get_json(silent=True) or {}
        story_id = data.get("story_id")

        if story_id is None:
            return jsonify({
                "error": "Thiếu story_id"
            }), 400

        story = (
            g.client.table("stories")
            .select("id, visibility")
            .eq("id", story_id)
            .eq("visibility", "published")
            .maybe_single()
            .execute()
        )

        if not story.data:
            return jsonify({
                "error": "Truyện không tồn tại hoặc chưa xuất bản"
            }), 404

        result = (
            g.client.table("favorites")
            .upsert(
                {
                    "user_id": g.current_user.id,
                    "story_id": story_id
                },
                on_conflict="user_id,story_id",
                ignore_duplicates=True
            )
            .execute()
        )

        return jsonify({
            "message": "Đã thêm truyện vào yêu thích",
            "story_id": story_id
        }), 200

    except Exception as e:
        print("Lỗi add_favorite:", str(e))
        return jsonify({
            "error": "Không thể thêm truyện yêu thích"
        }), 500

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
