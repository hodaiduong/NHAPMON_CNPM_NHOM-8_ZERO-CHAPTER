"""Bình luận công khai theo truyện/chương — lưu trên Supabase (RLS via user JWT)."""
from datetime import datetime, timezone

from flask import Blueprint, g, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError

from database.supabase_client import create_supabase_client, get_supabase
from routes.auth.middleware import error, require_auth

comments_bp = Blueprint("comments", __name__, url_prefix="/api")

MAX_CONTENT = 5000
MAX_PAGE = 50


@comments_bp.after_request
def no_cache(response):
    response.headers["Cache-Control"] = "no-store"
    return response


@comments_bp.errorhandler(HTTPError)
@comments_bp.errorhandler(APIError)
@comments_bp.errorhandler(AuthError)
def unavailable(_exc):
    return error("Không thể kết nối dịch vụ bình luận.", 503)


def _valid_id(value):
    return not isinstance(value, bool) and isinstance(value, int) and value > 0


def _parse_paging():
    try:
        limit = int(request.args.get("limit", "20"))
        offset = int(request.args.get("offset", "0"))
    except ValueError:
        return None, None
    if not (1 <= limit <= MAX_PAGE) or offset < 0 or offset > 1000000:
        return None, None
    return limit, offset


def _public_client():
    """Client dùng chung cho endpoint công khai (g.client chỉ có sau xác thực)."""
    return g.get("client") or get_supabase()


def _try_optional_auth():
    """Xác thực tùy chọn cho endpoint công khai để nhận diện chủ bình luận và tên hiển thị."""
    if g.get("current_user"):
        return
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token:
        return
    try:
        client = create_supabase_client()
        result = client.auth.get_user(token)
        if result and result.user:
            client.postgrest.auth(token)
            g.current_user = result.user
            g.client = client
    except Exception:
        pass


def _published_story(client, story_id):
    rows = (client.table("stories").select("id")
            .eq("id", story_id).eq("visibility", "published")
            .limit(1).execute().data)
    return bool(rows)


def _serialize(row):
    profile = row.get("profiles") or {}
    author = (profile.get("display_name")
              or (row.get("user_email") or "").split("@")[0]
              or "Độc giả")
    return {
        "id": row["id"],
        "storyId": row["story_id"],
        "chapterId": row.get("chapter_id"),
        "content": row.get("content") or "",
        "createdAt": row.get("created_at"),
        "updatedAt": row.get("updated_at"),
        "userId": row.get("user_id"),
        "author": author,
        "avatarUrl": profile.get("avatar_url"),
        "own": bool(g.get("current_user") and row.get("user_id") == g.current_user.id),
    }


def _comment_select():
    # Không embed profiles: comments.user_id không có FK tới profiles nên PostgREST báo lỗi.
    return "id,story_id,chapter_id,content,created_at,updated_at,user_id"


def _with_profiles(rows):
    """Gắn display_name/avatar_url vào từng bình luận bằng truy vấn riêng (lỗi thì bỏ qua)."""
    ids = list({r.get("user_id") for r in rows if r.get("user_id")})
    if not ids:
        return rows
    by_id = {}
    try:
        profiles = (_public_client().table("profiles")
                    .select("id,display_name,avatar_url")
                    .in_("id", ids).execute().data) or []
        by_id = {p["id"]: p for p in profiles if p.get("id")}
    except Exception:
        by_id = {}
    current_user = g.get("current_user")
    account = g.get("account") or {}
    for r in rows:
        uid = r.get("user_id")
        prof = dict(by_id.get(uid) or {})
        if current_user and uid == current_user.id and not prof.get("display_name"):
            if account.get("name"):
                prof["display_name"] = account["name"]
        r["profiles"] = prof
    return rows


@comments_bp.get("/stories/<int:story_id>/comments")
def list_comments(story_id):
    _try_optional_auth()
    client = _public_client()
    limit, offset = _parse_paging()
    if limit is None:
        return error("limit phải trong 1..50 và offset không âm.", 400)
    if not _published_story(client, story_id):
        return error("Truyện không tồn tại hoặc chưa xuất bản.", 404)

    chapter_id = request.args.get("chapter_id", "").strip()
    query = (client.table("comments").select(_comment_select())
             .eq("story_id", story_id))
    if chapter_id:
        if not chapter_id.isdigit():
            return error("chapter_id không hợp lệ.", 400)
        query = query.eq("chapter_id", int(chapter_id))

    rows = (query.order("created_at", desc=True)
            .range(offset, offset + limit - 1).execute().data) or []
    return jsonify([_serialize(r) for r in _with_profiles(rows)])


@comments_bp.get("/my/comments")
@require_auth
def my_comments():
    limit, offset = _parse_paging()
    if limit is None:
        return error("limit phải trong 1..50 và offset không âm.", 400)
    rows = (g.client.table("comments").select(_comment_select() + ",stories(title)")
            .eq("user_id", g.current_user.id)
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1).execute().data) or []
    items = []
    for r in _with_profiles(rows):
        item = _serialize(r)
        item["storyTitle"] = (r.get("stories") or {}).get("title") or ""
        items.append(item)
    return jsonify(items)


@comments_bp.post("/stories/<int:story_id>/comments")
@require_auth
def create_comment(story_id):
    client = g.client
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu gửi lên không hợp lệ.", 400)

    content = (data.get("content") or "").strip()
    if not content or len(content) > MAX_CONTENT:
        return error(f"Nội dung bình luận cần từ 1 đến {MAX_CONTENT} ký tự.", 400)

    if not _published_story(client, story_id):
        return error("Truyện không tồn tại hoặc chưa xuất bản.", 404)

    chapter_id = data.get("chapterId")
    if chapter_id is not None:
        if not _valid_id(chapter_id):
            return error("chapterId không hợp lệ.", 400)
        chapters = (client.table("chapters").select("id")
                    .eq("id", chapter_id).eq("story_id", story_id)
                    .eq("visibility", "published").limit(1).execute().data)
        if not chapters:
            return error("Chương không thuộc truyện hoặc chưa xuất bản.", 404)

    payload = {
        "user_id": g.current_user.id,
        "story_id": story_id,
        "chapter_id": chapter_id,
        "content": content,
    }
    rows = client.table("comments").insert(payload).execute().data or []
    if not rows:
        return error("Không gửi được bình luận.", 503)
    # Lấy lại kèm profile để trả tên người dùng.
    saved = (client.table("comments").select(_comment_select())
             .eq("id", rows[0]["id"]).limit(1).execute().data) or rows
    return jsonify(_serialize(_with_profiles(saved)[0])), 201


def _get_comment(comment_id):
    rows = (g.client.table("comments").select(_comment_select())
            .eq("id", comment_id).limit(1).execute().data)
    return _with_profiles(rows)[0] if rows else None


@comments_bp.put("/comments/<int:comment_id>")
@require_auth
def update_comment(comment_id):
    comment = _get_comment(comment_id)
    if not comment:
        return error("Không tìm thấy bình luận.", 404)
    owner_id = str(comment.get("user_id") or "").strip()
    caller_id = str(g.current_user.id or "").strip()
    if not caller_id or owner_id != caller_id:
        return error("Bạn chỉ có thể sửa bình luận của chính mình.", 403)

    data = request.get_json(silent=True)
    content = (data.get("content") or "").strip() if isinstance(data, dict) else ""
    if not content or len(content) > MAX_CONTENT:
        return error(f"Nội dung bình luận cần từ 1 đến {MAX_CONTENT} ký tự.", 400)

    rows = (g.client.table("comments")
            .update({"content": content, "updated_at": datetime.now(timezone.utc).isoformat()})
            .eq("id", comment_id).eq("user_id", caller_id).execute().data or [])
    if not rows:
        return error("Không cập nhật được bình luận.", 503)
    saved = _get_comment(comment_id) or rows[0]
    return jsonify(_serialize(saved))


@comments_bp.delete("/comments/<int:comment_id>")
@require_auth
def delete_comment(comment_id):
    comment = _get_comment(comment_id)
    if not comment:
        return error("Không tìm thấy bình luận.", 404)
    owner_id = str(comment.get("user_id") or "").strip()
    caller_id = str(g.current_user.id or "").strip()
    is_admin = g.account.get("role") == "admin"
    if not caller_id or (owner_id != caller_id and not is_admin):
        return error("Chỉ người đăng hoặc Admin mới được xóa bình luận này.", 403)

    deleted = (g.client.table("comments").delete()
               .eq("id", comment_id).execute().data)
    if not deleted:
        return error("Chỉ người đăng hoặc Admin mới được xóa bình luận này.", 403)
    return "", 204
