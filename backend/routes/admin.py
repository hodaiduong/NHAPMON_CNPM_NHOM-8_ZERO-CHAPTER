"""Admin endpoints use the signed-in Supabase client, including RLS."""
from flask import Blueprint, g, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError

from routes.auth.middleware import error, require_admin

admin_bp = Blueprint("admin", __name__, url_prefix="/api")


@admin_bp.after_request
def no_cache(response):
    response.headers["Cache-Control"] = "no-store"
    return response


@admin_bp.errorhandler(HTTPError)
@admin_bp.errorhandler(AuthError)
@admin_bp.errorhandler(APIError)
def unavailable(exc):
    if isinstance(exc, APIError):
        if exc.code == "23505":
            return error("Slug đã tồn tại.", 409)
        if exc.code == "42501":
            return error("Không được phép thực hiện thao tác này.", 403)
    return error("Chưa kết nối được dịch vụ quản trị.", 503)


@admin_bp.get("/auth/admin-check")
@require_admin
def admin_check():
    return jsonify(status="success", message="Bạn có quyền Admin")


@admin_bp.post("/admin/stories")
@admin_bp.post("/stories")
@require_admin
def create_story():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu truyện không hợp lệ.", 400)
    row = {"created_by": g.current_user.id}
    for field, limit in (("title", 255), ("slug", 280)):
        value = data.get(field)
        if not isinstance(value, str) or not 1 <= len(value.strip()) <= limit:
            return error(f"{field} phải có từ 1 đến {limit} ký tự.", 400)
        row[field] = value.strip()
    for field in ("description", "cover_path"):
        value = data.get(field)
        if value is not None and not isinstance(value, str):
            return error(f"{field} phải là chuỗi.", 400)
        row[field] = value
    row["story_status"] = data.get("story_status", "ongoing")
    row["visibility"] = data.get("visibility", "draft")
    if row["story_status"] not in ("ongoing", "completed", "paused"):
        return error("Trạng thái truyện không hợp lệ.", 400)
    if row["visibility"] not in ("draft", "published", "hidden"):
        return error("Trạng thái hiển thị không hợp lệ.", 400)
    result = g.client.table("stories").insert(row).execute()
    return jsonify(status="success", message="Thêm truyện thành công", data=result.data), 201
