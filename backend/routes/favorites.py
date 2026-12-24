from flask import Blueprint, g, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError

from routes.auth.middleware import error, require_auth

favorites_bp = Blueprint("favorites", __name__, url_prefix="/api")
MAX_SAFE_INT = 9007199254740991


def _valid_story_id(value):
    return isinstance(value, int) and not isinstance(value, bool) and 0 < value <= MAX_SAFE_INT


@favorites_bp.errorhandler(HTTPError)
@favorites_bp.errorhandler(APIError)
@favorites_bp.errorhandler(AuthError)
def favorites_unavailable(_exc):
    return error("Không thể kết nối dịch vụ yêu thích.", 503)


# GET /api/favorites
# Lấy danh sách ID truyện yêu thích của tài khoản hiện tại.
@favorites_bp.get("/favorites")
@require_auth
def get_favorites():
    rows = (
        g.client.table("favorites")
        .select("story_id")
        .eq("user_id", g.current_user.id)
        .order("created_at", desc=True)
        .execute()
        .data
    ) or []
    return jsonify([row["story_id"] for row in rows]), 200


# POST /api/favorites
# Thêm một truyện vào danh sách yêu thích.
@favorites_bp.post("/favorites")
@require_auth
def add_favorite():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu gửi lên không hợp lệ.", 400)

    story_id = data.get("storyId")
    if not _valid_story_id(story_id):
        return error("storyId không hợp lệ.", 400)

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

    (
        g.client.table("favorites")
        .upsert(
            {
                "user_id": g.current_user.id,
                "story_id": story_id,
            },
            on_conflict="user_id,story_id",
            ignore_duplicates=True,
        )
        .execute()
    )
    return "", 204


# DELETE /api/favorites/<story_id>
# Xóa truyện khỏi danh sách yêu thích.
@favorites_bp.delete("/favorites/<int:story_id>")
@require_auth
def delete_favorite(story_id):
    if not _valid_story_id(story_id):
        return error("ID truyện không hợp lệ.", 400)

    (
        g.client.table("favorites")
        .delete()
        .eq("user_id", g.current_user.id)
        .eq("story_id", story_id)
        .execute()
    )
    return "", 204
