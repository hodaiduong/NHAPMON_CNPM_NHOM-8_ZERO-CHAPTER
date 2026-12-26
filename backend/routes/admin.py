"""Admin endpoints backed by Python Flask + Supabase PostgreSQL (RLS via user JWT)."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import math
import re
from unicodedata import normalize
from urllib.parse import urlparse
from uuid import UUID

from flask import Blueprint, g, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthError

from routes.auth.middleware import error, require_admin
from routes.reading import STATUS, asset

admin_bp = Blueprint("admin", __name__, url_prefix="/api")

VALID_STORY_STATUS = ("ongoing", "completed", "paused")
VALID_VISIBILITY = ("draft", "published", "hidden")
VALID_ACCOUNT_STATUS = ("active", "locked")
VALID_ROLES = ("reader", "admin")
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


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
            return error("Dữ liệu đã tồn tại (trùng slug, tên hoặc số chương).", 409)
        if exc.code == "23503":
            return error("Không thể thực hiện do ràng buộc dữ liệu liên quan (đang được sử dụng hoặc không tồn tại).", 409)
        if exc.code == "22P02":
            return error("Định dạng mã hoặc dữ liệu không hợp lệ.", 400)
        if exc.code == "23514":
            return error("Dữ liệu không đáp ứng ràng buộc hợp lệ của cơ sở dữ liệu.", 400)
        if exc.code == "42501":
            return error("Không được phép thực hiện thao tác này.", 403)
    return error("Chưa kết nối được dịch vụ quản trị.", 503)


def _is_positive_int(value):
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


def _parse_id_list(raw, field_name):
    if raw is None:
        return None, None
    if not isinstance(raw, list):
        return None, f"{field_name} phải là danh sách ID."
    ids = []
    seen = set()
    for item in raw:
        if isinstance(item, str) and item.strip().isdigit():
            item = int(item.strip())
        if not _is_positive_int(item):
            return None, f"{field_name} chứa ID không hợp lệ."
        if item not in seen:
            seen.add(item)
            ids.append(item)
    return ids, None


def _parse_chapter_number(raw):
    if isinstance(raw, bool) or raw is None:
        return None
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(value) or value <= 0 or value > 999999.99:
        return None
    rounded = round(value, 2)
    return int(rounded) if rounded.is_integer() else rounded


def _is_safe_path_or_url(value):
    text = value.strip()
    if not text:
        return True
    lower = text.lower()
    if lower.startswith(("javascript:", "vbscript:", "data:")):
        return False
    if "://" in text:
        parsed = urlparse(text)
        return parsed.scheme in ("http", "https") and bool(parsed.netloc)
    return True


def _validate_uuid(raw):
    try:
        return str(UUID(str(raw)))
    except (ValueError, TypeError, AttributeError):
        return None


def _log_admin_action(action, entity_type, entity_id=None, details=None):
    """Best-effort audit log insert into public.admin_activity_logs."""
    try:
        payload = {
            "admin_id": g.current_user.id,
            "action": str(action)[:100],
            "entity_type": str(entity_type)[:50],
            "entity_id": entity_id if _is_positive_int(entity_id) else None,
            "details": details if isinstance(details, dict) else {},
        }
        g.client.table("admin_activity_logs").insert(payload).execute()
    except (APIError, HTTPError, AuthError):
        pass


def _serialize_story(row):
    authors = row.get("authors") or []
    genres = row.get("genres") or []
    chapters = row.get("chapters") or []
    total_chapters = chapters[0].get("count", 0) if chapters and isinstance(chapters[0], dict) else 0
    return {
        "id": row["id"],
        "title": row["title"],
        "slug": row.get("slug") or "",
        "description": row.get("description") or "",
        "cover_path": row.get("cover_path"),
        "cover": asset(row.get("cover_path")),
        "story_status": row.get("story_status") or "ongoing",
        "status": STATUS.get(row.get("story_status"), "DANG_TIEN_HANH"),
        "visibility": row.get("visibility") or "draft",
        "created_by": row.get("created_by"),
        "createdAt": row.get("created_at"),
        "updatedAt": row.get("updated_at"),
        "authorIds": [a["id"] for a in authors if isinstance(a, dict) and "id" in a],
        "authors": [a["pen_name"] for a in authors if isinstance(a, dict) and a.get("pen_name")],
        "genreIds": [item["id"] for item in genres if isinstance(item, dict) and "id" in item],
        "genres": [item["name"] for item in genres if isinstance(item, dict) and item.get("name")],
        "totalChapters": total_chapters,
    }


def _story_select():
    return (
        "id,title,slug,description,cover_path,story_status,visibility,created_by,"
        "created_at,updated_at,authors(id,pen_name),genres(id,name),chapters(count)"
    )


def _sync_story_relations(story_id, author_ids=None, genre_ids=None):
    if author_ids is not None:
        g.client.table("story_authors").delete().eq("story_id", story_id).execute()
        if author_ids:
            g.client.table("story_authors").insert(
                [{"story_id": story_id, "author_id": aid} for aid in author_ids]
            ).execute()
    if genre_ids is not None:
        g.client.table("story_genres").delete().eq("story_id", story_id).execute()
        if genre_ids:
            g.client.table("story_genres").insert(
                [{"story_id": story_id, "genre_id": gid} for gid in genre_ids]
            ).execute()


def _replace_chapter_pages(chapter_id, text_content=None, image_urls=None):
    pages = []
    page_num = 1
    if isinstance(text_content, str) and text_content.strip():
        pages.append({
            "chapter_id": chapter_id,
            "page_number": page_num,
            "page_type": "text",
            "content": text_content.strip(),
        })
        page_num += 1
    if isinstance(image_urls, list):
        for raw in image_urls:
            if not isinstance(raw, str):
                continue
            item = raw.strip()
            if not item:
                continue
            pages.append({
                "chapter_id": chapter_id,
                "page_number": page_num,
                "page_type": "image",
                "content": item,
            })
            page_num += 1
    g.client.table("chapter_pages").delete().eq("chapter_id", chapter_id).execute()
    if pages:
        g.client.table("chapter_pages").insert(pages).execute()
    return len(pages)


def _slugify(value):
    """Chuyển chuỗi bất kỳ (kể cả tiếng Việt có dấu) thành slug an toàn."""
    base = normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    base = re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")
    return (base or "truyen")[:280]


def _validate_story_payload(data, partial=False):
    if not isinstance(data, dict):
        return None, None, None, "Dữ liệu truyện không hợp lệ."

    row = {}
    for field, limit in (("title", 255), ("slug", 280)):
        if partial and field not in data:
            continue
        value = data.get(field)
        if not isinstance(value, str) or not 1 <= len(value.strip()) <= limit:
            return None, None, None, f"{field} phải có từ 1 đến {limit} ký tự."
        cleaned = value.strip()
        if field == "slug" and not SLUG_RE.fullmatch(cleaned):
            # Slug sai định dạng (dấu tiếng Việt, ký tự lạ...) → tự tạo slug an toàn.
            cleaned = _slugify(cleaned)
        row[field] = cleaned

    for field in ("description", "cover_path"):
        if partial and field not in data:
            continue
        value = data.get(field)
        if value is not None and not isinstance(value, str):
            return None, None, None, f"{field} phải là chuỗi."
        if field == "cover_path" and isinstance(value, str):
            if not _is_safe_path_or_url(value):
                return None, None, None, "Đường dẫn ảnh bìa không hợp lệ."
            value = value.strip() or None
        row[field] = value

    if not partial or "story_status" in data:
        story_status = data.get("story_status", "ongoing")
        if story_status not in VALID_STORY_STATUS:
            return None, None, None, "Trạng thái truyện không hợp lệ."
        row["story_status"] = story_status

    if not partial or "visibility" in data:
        visibility = data.get("visibility", "draft")
        if visibility not in VALID_VISIBILITY:
            return None, None, None, "Trạng thái hiển thị không hợp lệ."
        row["visibility"] = visibility

    author_ids, author_err = _parse_id_list(data.get("author_ids"), "author_ids")
    if author_err:
        return None, None, None, author_err

    genre_ids, genre_err = _parse_id_list(data.get("genre_ids"), "genre_ids")
    if genre_err:
        return None, None, None, genre_err

    return row, author_ids, genre_ids, None


def _validate_images(raw_images):
    if raw_images is None:
        return [], None
    if isinstance(raw_images, str):
        raw_images = [part.strip() for part in raw_images.split(",") if part.strip()]
    if not isinstance(raw_images, list):
        return None, "Danh sách ảnh chương phải là mảng hoặc chuỗi phân cách bằng dấu phẩy."
    cleaned = []
    for item in raw_images:
        if not isinstance(item, str):
            return None, "Đường dẫn ảnh chương phải là chuỗi."
        text = item.strip()
        if not text:
            continue
        if not _is_safe_path_or_url(text):
            return None, "Đường dẫn ảnh chương không hợp lệ."
        cleaned.append(text)
    return cleaned, None


def _get_story_or_404(story_id):
    rows = g.client.table("stories").select(_story_select()).eq("id", story_id).limit(1).execute().data or []
    return rows[0] if rows else None


def _get_chapter_or_404(chapter_id):
    rows = (
        g.client.table("chapters")
        .select("id,story_id,chapter_number,title,visibility,published_at,created_at,updated_at")
        .eq("id", chapter_id)
        .limit(1)
        .execute()
        .data
        or []
    )
    return rows[0] if rows else None


# ------------------------------------------------------------
# Kiểm tra quyền Admin & Tổng quan
# ------------------------------------------------------------
@admin_bp.get("/auth/admin-check")
@require_admin
def admin_check():
    return jsonify(status="success", message="Bạn có quyền Admin", user=g.account)


@admin_bp.get("/admin/overview")
@require_admin
def overview():
    # g chỉ hợp lệ trên thread gốc — bắt client ở đây, worker chỉ dùng biến cục bộ.
    client = g.client

    def fetch(table, cols):
        return client.table(table).select(cols).execute().data or []

    # 5 đếm song song thay vì tuần tự — giảm ~5 RTT còn 1.
    with ThreadPoolExecutor(max_workers=5) as pool:
        f_stories = pool.submit(fetch, "stories", "id,story_status,visibility")
        f_chapters = pool.submit(fetch, "chapters", "id,visibility")
        f_genres = pool.submit(fetch, "genres", "id")
        f_authors = pool.submit(fetch, "authors", "id")
        f_profiles = pool.submit(fetch, "profiles", "id,role,account_status")
        stories = f_stories.result()
        chapters = f_chapters.result()
        genres = f_genres.result()
        authors = f_authors.result()
        profiles = f_profiles.result()
    return jsonify(
        status="success",
        data={
            "stories": {
                "total": len(stories),
                "published": sum(1 for s in stories if s.get("visibility") == "published"),
                "draft": sum(1 for s in stories if s.get("visibility") == "draft"),
                "hidden": sum(1 for s in stories if s.get("visibility") == "hidden"),
                "ongoing": sum(1 for s in stories if s.get("story_status") == "ongoing"),
                "completed": sum(1 for s in stories if s.get("story_status") == "completed"),
                "paused": sum(1 for s in stories if s.get("story_status") == "paused"),
            },
            "chapters": {
                "total": len(chapters),
                "published": sum(1 for c in chapters if c.get("visibility") == "published"),
            },
            "genres": len(genres),
            "authors": len(authors),
            "members": {
                "total": len(profiles),
                "active": sum(1 for p in profiles if p.get("account_status") == "active"),
                "locked": sum(1 for p in profiles if p.get("account_status") == "locked"),
                "admins": sum(1 for p in profiles if p.get("role") == "admin"),
            },
        },
    )


# ------------------------------------------------------------
# Quản lý Truyện
# ------------------------------------------------------------
@admin_bp.get("/admin/stories")
@require_admin
def list_stories():
    query = g.client.table("stories").select(_story_select()).order("updated_at", desc=True)
    visibility = request.args.get("visibility", "").strip()
    if visibility and visibility != "all":
        if visibility not in VALID_VISIBILITY:
            return error("Bộ lọc visibility không hợp lệ.", 400)
        query = query.eq("visibility", visibility)
    story_status = request.args.get("status", "").strip()
    if story_status and story_status != "all":
        if story_status not in VALID_STORY_STATUS:
            return error("Bộ lọc trạng thái truyện không hợp lệ.", 400)
        query = query.eq("story_status", story_status)
    keyword = request.args.get("q", "").strip()
    if keyword:
        escaped = keyword.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        query = query.ilike("title", f"%{escaped}%")
    rows = query.execute().data or []
    return jsonify([_serialize_story(row) for row in rows])


@admin_bp.get("/admin/stories/<int:story_id>")
@require_admin
def get_story(story_id):
    story = _get_story_or_404(story_id)
    if not story:
        return error("Không tìm thấy truyện.", 404)
    return jsonify(_serialize_story(story))


@admin_bp.post("/admin/stories")
@admin_bp.post("/stories")
@require_admin
def create_story():
    data = request.get_json(silent=True)
    row, author_ids, genre_ids, err = _validate_story_payload(data, partial=False)
    if err:
        return error(err, 400)
    row["created_by"] = g.current_user.id
    result = g.client.table("stories").insert(row).execute()
    created = result.data or []
    story_id = created[0].get("id") if created and isinstance(created[0], dict) else None
    if story_id and (author_ids is not None or genre_ids is not None):
        _sync_story_relations(story_id, author_ids, genre_ids)
    _log_admin_action(
        "create_story",
        "story",
        story_id,
        {"title": row["title"], "slug": row["slug"], "visibility": row["visibility"]},
    )
    return jsonify(status="success", message="Thêm truyện thành công", data=created), 201


@admin_bp.put("/admin/stories/<int:story_id>")
@require_admin
def update_story(story_id):
    if not _get_story_or_404(story_id):
        return error("Không tìm thấy truyện.", 404)
    data = request.get_json(silent=True)
    row, author_ids, genre_ids, err = _validate_story_payload(data, partial=True)
    if err:
        return error(err, 400)
    if row:
        g.client.table("stories").update(row).eq("id", story_id).execute()
    if author_ids is not None or genre_ids is not None:
        _sync_story_relations(story_id, author_ids, genre_ids)
    updated = _get_story_or_404(story_id)
    _log_admin_action("update_story", "story", story_id, {"fields": sorted(row.keys())})
    return jsonify(
        status="success",
        message="Cập nhật truyện thành công",
        data=_serialize_story(updated) if updated else None,
    )


@admin_bp.delete("/admin/stories/<int:story_id>")
@require_admin
def delete_story(story_id):
    story = _get_story_or_404(story_id)
    if not story:
        return error("Không tìm thấy truyện.", 404)
    g.client.table("stories").delete().eq("id", story_id).execute()
    _log_admin_action("delete_story", "story", story_id, {"title": story.get("title")})
    return jsonify(status="success", message="Đã xóa truyện và toàn bộ chương liên quan.")


# ------------------------------------------------------------
# Quản lý Chương & Trang nội dung
# ------------------------------------------------------------
@admin_bp.get("/admin/stories/<int:story_id>/chapters")
@require_admin
def list_chapters(story_id):
    if not _get_story_or_404(story_id):
        return error("Không tìm thấy truyện.", 404)
    rows = (
        g.client.table("chapters")
        .select("id,story_id,chapter_number,title,visibility,published_at,created_at,updated_at")
        .eq("story_id", story_id)
        .order("chapter_number")
        .execute()
        .data
        or []
    )
    return jsonify([
        {
            "id": row["id"],
            "storyId": row["story_id"],
            "number": float(row["chapter_number"]) if row.get("chapter_number") is not None else 0,
            "title": row.get("title") or "",
            "visibility": row.get("visibility") or "draft",
            "publishedAt": row.get("published_at"),
            "createdAt": row.get("created_at"),
            "updatedAt": row.get("updated_at"),
        }
        for row in rows
    ])


@admin_bp.get("/admin/chapters/<int:chapter_id>")
@require_admin
def get_chapter(chapter_id):
    chapter = _get_chapter_or_404(chapter_id)
    if not chapter:
        return error("Không tìm thấy chương.", 404)
    page_rows = (
        g.client.table("chapter_pages")
        .select("id,page_number,page_type,content")
        .eq("chapter_id", chapter_id)
        .order("page_number")
        .execute()
        .data
        or []
    )
    text_parts = [p["content"] for p in page_rows if p.get("page_type") == "text"]
    image_paths = [p["content"] for p in page_rows if p.get("page_type") == "image"]
    return jsonify({
        "id": chapter["id"],
        "storyId": chapter["story_id"],
        "number": float(chapter["chapter_number"]) if chapter.get("chapter_number") is not None else 0,
        "title": chapter.get("title") or "",
        "visibility": chapter.get("visibility") or "draft",
        "publishedAt": chapter.get("published_at"),
        "createdAt": chapter.get("created_at"),
        "updatedAt": chapter.get("updated_at"),
        "text": "\n".join(text_parts),
        "pages": image_paths,
        "items": page_rows,
    })


@admin_bp.post("/admin/stories/<int:story_id>/chapters")
@require_admin
def create_chapter(story_id):
    if not _get_story_or_404(story_id):
        return error("Không tìm thấy truyện.", 404)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu chương không hợp lệ.", 400)
    chapter_number = _parse_chapter_number(data.get("chapter_number", data.get("chapterNumber")))
    if chapter_number is None:
        return error("Số chương phải lớn hơn 0.", 400)
    title = data.get("title")
    if title is not None and not isinstance(title, str):
        return error("Tiêu đề chương phải là chuỗi.", 400)
    title = title.strip() if isinstance(title, str) and title.strip() else None
    if title and len(title) > 255:
        return error("Tiêu đề chương tối đa 255 ký tự.", 400)
    visibility = data.get("visibility", "draft")
    if visibility not in VALID_VISIBILITY:
        return error("Trạng thái hiển thị chương không hợp lệ.", 400)
    content = data.get("content", "")
    if content is not None and not isinstance(content, str):
        return error("Nội dung chương phải là chuỗi.", 400)
    images, img_err = _validate_images(data.get("images"))
    if img_err:
        return error(img_err, 400)
    if not (content and content.strip()) and not images:
        return error("Chương cần có nội dung chữ hoặc ít nhất một đường dẫn ảnh.", 400)

    payload = {
        "story_id": story_id,
        "chapter_number": chapter_number,
        "title": title,
        "visibility": visibility,
        "published_at": datetime.now(timezone.utc).isoformat() if visibility == "published" else None,
    }
    created = g.client.table("chapters").insert(payload).execute().data or []
    chapter_id = created[0]["id"] if created else None
    if chapter_id:
        try:
            _replace_chapter_pages(chapter_id, content, images)
        except Exception:
            g.client.table("chapters").delete().eq("id", chapter_id).execute()
            raise
    _log_admin_action(
        "create_chapter",
        "chapter",
        chapter_id,
        {"story_id": story_id, "chapter_number": chapter_number, "visibility": visibility},
    )
    return jsonify(status="success", message="Thêm chương thành công", data=created), 201


@admin_bp.post("/admin/stories/<int:story_id>/chapters/bulk")
@require_admin
def bulk_create_chapters(story_id):
    if not _get_story_or_404(story_id):
        return error("Không tìm thấy truyện.", 404)
    data = request.get_json(silent=True)
    items = data.get("items") if isinstance(data, dict) else None
    if not isinstance(items, list) or not items:
        return error("Danh sách chương không hợp lệ.", 400)
    if len(items) > 100:
        return error("Mỗi lần chỉ nhập tối đa 100 chương.", 400)

    existing_rows = (
        g.client.table("chapters")
        .select("chapter_number")
        .eq("story_id", story_id)
        .execute()
        .data
        or []
    )
    existing_numbers = {float(r["chapter_number"]) for r in existing_rows if r.get("chapter_number") is not None}

    created_count = 0
    skipped_count = 0
    for item in items:
        if not isinstance(item, dict):
            skipped_count += 1
            continue
        number = _parse_chapter_number(item.get("chapter_number", item.get("chapterNumber")))
        content = item.get("content")
        title = item.get("title")
        visibility = item.get("visibility", "draft")
        if (
            number is None
            or float(number) in existing_numbers
            or not isinstance(content, str)
            or not content.strip()
            or visibility not in VALID_VISIBILITY
        ):
            skipped_count += 1
            continue
        clean_title = title.strip()[:255] if isinstance(title, str) and title.strip() else None
        payload = {
            "story_id": story_id,
            "chapter_number": number,
            "title": clean_title,
            "visibility": visibility,
            "published_at": datetime.now(timezone.utc).isoformat() if visibility == "published" else None,
        }
        inserted = g.client.table("chapters").insert(payload).execute().data or []
        if inserted:
            cid = inserted[0]["id"]
            _replace_chapter_pages(cid, content, [])
            existing_numbers.add(float(number))
            created_count += 1
    _log_admin_action(
        "bulk_create_chapters",
        "story",
        story_id,
        {"created": created_count, "skipped": skipped_count},
    )
    return jsonify(
        status="success",
        message=f"Đã thêm {created_count} chương (bỏ qua {skipped_count} chương).",
        data={"count": created_count, "skipped": skipped_count},
    ), 201


@admin_bp.put("/admin/chapters/<int:chapter_id>")
@require_admin
def update_chapter(chapter_id):
    chapter = _get_chapter_or_404(chapter_id)
    if not chapter:
        return error("Không tìm thấy chương.", 404)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu chương không hợp lệ.", 400)

    updates = {}
    if "chapter_number" in data or "chapterNumber" in data:
        number = _parse_chapter_number(data.get("chapter_number", data.get("chapterNumber")))
        if number is None:
            return error("Số chương phải lớn hơn 0.", 400)
        updates["chapter_number"] = number
    if "title" in data:
        title = data.get("title")
        if title is not None and not isinstance(title, str):
            return error("Tiêu đề chương phải là chuỗi.", 400)
        clean_title = title.strip() if isinstance(title, str) and title.strip() else None
        if clean_title and len(clean_title) > 255:
            return error("Tiêu đề chương tối đa 255 ký tự.", 400)
        updates["title"] = clean_title
    if "visibility" in data:
        visibility = data.get("visibility")
        if visibility not in VALID_VISIBILITY:
            return error("Trạng thái hiển thị chương không hợp lệ.", 400)
        updates["visibility"] = visibility
        if visibility == "published" and not chapter.get("published_at"):
            updates["published_at"] = datetime.now(timezone.utc).isoformat()

    replace_pages = "content" in data or "images" in data
    content = data.get("content", "")
    images = []
    if replace_pages:
        if content is not None and not isinstance(content, str):
            return error("Nội dung chương phải là chuỗi.", 400)
        images, img_err = _validate_images(data.get("images"))
        if img_err:
            return error(img_err, 400)
        if not (content and content.strip()) and not images:
            return error("Chương cần có nội dung chữ hoặc ít nhất một đường dẫn ảnh.", 400)

    if updates:
        g.client.table("chapters").update(updates).eq("id", chapter_id).execute()
    if replace_pages:
        _replace_chapter_pages(chapter_id, content, images)
    _log_admin_action("update_chapter", "chapter", chapter_id, {"story_id": chapter["story_id"]})
    return jsonify(status="success", message="Cập nhật chương thành công.")


@admin_bp.delete("/admin/chapters/<int:chapter_id>")
@require_admin
def delete_chapter(chapter_id):
    chapter = _get_chapter_or_404(chapter_id)
    if not chapter:
        return error("Không tìm thấy chương.", 404)
    g.client.table("chapters").delete().eq("id", chapter_id).execute()
    _log_admin_action(
        "delete_chapter",
        "chapter",
        chapter_id,
        {"story_id": chapter["story_id"], "chapter_number": chapter.get("chapter_number")},
    )
    return jsonify(status="success", message="Đã xóa chương thành công.")


# ------------------------------------------------------------
# Quản lý Danh mục: Thể loại & Tác giả
# ------------------------------------------------------------
@admin_bp.get("/admin/genres")
@require_admin
def list_genres():
    rows = g.client.table("genres").select("id,name,description,created_at,updated_at").order("name").execute().data or []
    return jsonify(rows)


@admin_bp.post("/admin/genres")
@require_admin
def create_genre():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu thể loại không hợp lệ.", 400)
    name = data.get("name")
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 100:
        return error("Tên thể loại phải có từ 1 đến 100 ký tự.", 400)
    description = data.get("description")
    if description is not None and not isinstance(description, str):
        return error("Mô tả thể loại phải là chuỗi.", 400)
    payload = {"name": name.strip(), "description": description.strip() if isinstance(description, str) and description.strip() else None}
    created = g.client.table("genres").insert(payload).execute().data or []
    _log_admin_action("create_genre", "genre", created[0]["id"] if created else None, {"name": payload["name"]})
    return jsonify(status="success", message="Thêm thể loại thành công.", data=created), 201


@admin_bp.put("/admin/genres/<int:genre_id>")
@require_admin
def update_genre(genre_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu thể loại không hợp lệ.", 400)
    name = data.get("name")
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 100:
        return error("Tên thể loại phải có từ 1 đến 100 ký tự.", 400)
    description = data.get("description")
    if description is not None and not isinstance(description, str):
        return error("Mô tả thể loại phải là chuỗi.", 400)
    payload = {"name": name.strip(), "description": description.strip() if isinstance(description, str) and description.strip() else None}
    rows = g.client.table("genres").update(payload).eq("id", genre_id).execute().data or []
    if not rows:
        return error("Không tìm thấy thể loại.", 404)
    _log_admin_action("update_genre", "genre", genre_id, {"name": payload["name"]})
    return jsonify(status="success", message="Cập nhật thể loại thành công.", data=rows)


@admin_bp.delete("/admin/genres/<int:genre_id>")
@require_admin
def delete_genre(genre_id):
    rows = g.client.table("genres").delete().eq("id", genre_id).execute().data or []
    if not rows:
        return error("Không tìm thấy thể loại.", 404)
    _log_admin_action("delete_genre", "genre", genre_id, {"name": rows[0].get("name")})
    return jsonify(status="success", message="Đã xóa thể loại.")


@admin_bp.get("/admin/authors")
@require_admin
def list_authors():
    rows = (
        g.client.table("authors")
        .select("id,pen_name,full_name,bio,created_at,updated_at")
        .order("pen_name")
        .execute()
        .data
        or []
    )
    return jsonify(rows)


@admin_bp.post("/admin/authors")
@require_admin
def create_author():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu tác giả không hợp lệ.", 400)
    pen_name = data.get("pen_name")
    if not isinstance(pen_name, str) or not 1 <= len(pen_name.strip()) <= 150:
        return error("Bút danh tác giả phải có từ 1 đến 150 ký tự.", 400)
    full_name = data.get("full_name")
    if full_name is not None and not isinstance(full_name, str):
        return error("Họ tên tác giả phải là chuỗi.", 400)
    bio = data.get("bio")
    if bio is not None and not isinstance(bio, str):
        return error("Tiểu sử tác giả phải là chuỗi.", 400)
    payload = {
        "pen_name": pen_name.strip(),
        "full_name": full_name.strip()[:150] if isinstance(full_name, str) and full_name.strip() else None,
        "bio": bio.strip() if isinstance(bio, str) and bio.strip() else None,
    }
    created = g.client.table("authors").insert(payload).execute().data or []
    _log_admin_action("create_author", "author", created[0]["id"] if created else None, {"pen_name": payload["pen_name"]})
    return jsonify(status="success", message="Thêm tác giả thành công.", data=created), 201


@admin_bp.put("/admin/authors/<int:author_id>")
@require_admin
def update_author(author_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("Dữ liệu tác giả không hợp lệ.", 400)
    pen_name = data.get("pen_name")
    if not isinstance(pen_name, str) or not 1 <= len(pen_name.strip()) <= 150:
        return error("Bút danh tác giả phải có từ 1 đến 150 ký tự.", 400)
    full_name = data.get("full_name")
    if full_name is not None and not isinstance(full_name, str):
        return error("Họ tên tác giả phải là chuỗi.", 400)
    bio = data.get("bio")
    if bio is not None and not isinstance(bio, str):
        return error("Tiểu sử tác giả phải là chuỗi.", 400)
    payload = {
        "pen_name": pen_name.strip(),
        "full_name": full_name.strip()[:150] if isinstance(full_name, str) and full_name.strip() else None,
        "bio": bio.strip() if isinstance(bio, str) and bio.strip() else None,
    }
    rows = g.client.table("authors").update(payload).eq("id", author_id).execute().data or []
    if not rows:
        return error("Không tìm thấy tác giả.", 404)
    _log_admin_action("update_author", "author", author_id, {"pen_name": payload["pen_name"]})
    return jsonify(status="success", message="Cập nhật tác giả thành công.", data=rows)


@admin_bp.delete("/admin/authors/<int:author_id>")
@require_admin
def delete_author(author_id):
    rows = g.client.table("authors").delete().eq("id", author_id).execute().data or []
    if not rows:
        return error("Không tìm thấy tác giả.", 404)
    _log_admin_action("delete_author", "author", author_id, {"pen_name": rows[0].get("pen_name")})
    return jsonify(status="success", message="Đã xóa tác giả.")


# ------------------------------------------------------------
# Quản lý Thành viên & Phân quyền (public.profiles)
# ------------------------------------------------------------
def _escape_ilike(keyword):
    return (keyword.replace("\\", "\\\\")
            .replace("%", "\\%").replace("_", "\\_")
            .replace("(", "\\(").replace(")", "\\)")
            .replace(",", "\\,"))


@admin_bp.get("/admin/members")
@require_admin
def list_members():
    status_filter = request.args.get("status", "all").strip().lower()
    role_filter = request.args.get("role", "all").strip().lower()
    keyword = request.args.get("q", "").strip()
    if status_filter not in ("all", *VALID_ACCOUNT_STATUS):
        return error("Bộ lọc trạng thái không hợp lệ.", 400)
    if role_filter not in ("all", *VALID_ROLES):
        return error("Bộ lọc vai trò không hợp lệ.", 400)
    if len(keyword) > 100:
        return error("Từ khóa tìm kiếm quá dài.", 400)

    # Lọc và đếm ngay trên PostgREST (không tải toàn bộ về Python).
    cols = "id,username,display_name,avatar_url,role,account_status,created_at,updated_at"
    base = g.client.table("profiles").select(cols)
    if status_filter != "all":
        base = base.eq("account_status", status_filter)
    if role_filter != "all":
        base = base.eq("role", role_filter)
    if keyword:
        escaped = _escape_ilike(keyword)
        base = base.or_(f"display_name.ilike.%{escaped}%,username.ilike.%{escaped}%")

    filtered = base.order("created_at", desc=True).execute().data or []

    # Thống kê trên toàn bộ profiles (2 cột nhẹ, không phân trang).
    all_rows = (
        g.client.table("profiles")
        .select("account_status,role")
        .execute()
        .data
        or []
    )

    return jsonify(
        status="success",
        data=filtered,
        stats={
            "total": len(all_rows),
            "active": sum(1 for r in all_rows if r.get("account_status") == "active"),
            "locked": sum(1 for r in all_rows if r.get("account_status") == "locked"),
            "admins": sum(1 for r in all_rows if r.get("role") == "admin"),
        },
    )


@admin_bp.patch("/admin/members/<user_id>/status")
@require_admin
def update_member_status(user_id):
    uid = _validate_uuid(user_id)
    if not uid:
        return error("ID thành viên không hợp lệ.", 400)
    data = request.get_json(silent=True)
    account_status = data.get("account_status", data.get("status")) if isinstance(data, dict) else None
    if account_status not in VALID_ACCOUNT_STATUS:
        return error("Trạng thái tài khoản phải là 'active' hoặc 'locked'.", 400)
    if uid == g.current_user.id:
        return error("Bạn không thể tự khóa tài khoản của chính mình.", 400)

    rows = (
        g.client.table("profiles")
        .update({"account_status": account_status})
        .eq("id", uid)
        .execute()
        .data
        or []
    )
    if not rows:
        return error("Không tìm thấy hồ sơ thành viên.", 404)
    _log_admin_action(
        "update_member_status",
        "profile",
        None,
        {"target_user_id": uid, "account_status": account_status},
    )
    return jsonify(
        status="success",
        message="Đã khóa tài khoản thành viên." if account_status == "locked" else "Đã mở khóa tài khoản thành viên.",
        data=rows[0],
    )


@admin_bp.patch("/admin/members/<user_id>/role")
@require_admin
def update_member_role(user_id):
    uid = _validate_uuid(user_id)
    if not uid:
        return error("ID thành viên không hợp lệ.", 400)
    data = request.get_json(silent=True)
    role = data.get("role") if isinstance(data, dict) else None
    if role not in VALID_ROLES:
        return error("Vai trò phải là 'reader' hoặc 'admin'.", 400)
    if uid == g.current_user.id:
        return error("Bạn không thể tự thay đổi vai trò của chính mình.", 400)

    rows = (
        g.client.table("profiles")
        .update({"role": role})
        .eq("id", uid)
        .execute()
        .data
        or []
    )
    if not rows:
        return error("Không tìm thấy hồ sơ thành viên.", 404)
    _log_admin_action(
        "update_member_role",
        "profile",
        None,
        {"target_user_id": uid, "role": role},
    )
    return jsonify(
        status="success",
        message=f"Đã cập nhật vai trò thành '{role}'.",
        data=rows[0],
    )


# ------------------------------------------------------------
# Nhật ký hoạt động quản trị
# ------------------------------------------------------------
@admin_bp.get("/admin/logs")
@require_admin
def list_logs():
    raw_limit = request.args.get("limit", "50")
    try:
        limit = max(1, min(100, int(raw_limit)))
    except ValueError:
        limit = 50
    rows = (
        g.client.table("admin_activity_logs")
        .select("id,admin_id,action,entity_type,entity_id,details,created_at")
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
        .data
        or []
    )
    return jsonify(rows)
