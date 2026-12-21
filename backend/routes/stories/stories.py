from flask import g
from routes.auth.middleware import require_admin

from flask import Blueprint, jsonify, current_app, request

stories_bp = Blueprint("stories", __name__, url_prefix="/api/stories")


@stories_bp.route("", methods=["GET"])
def get_stories():
    try:
        supabase = current_app.extensions["supabase"]

        result = (
            supabase.table("stories")
            .select("*")
            .eq("visibility", "public")
            .eq("story_status", "published")
            .order("created_at", desc=True)
            .execute()
        )

        return jsonify({
            "status": "success",
            "data": result.data
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500
@stories_bp.route("/<int:story_id>", methods=["GET"])
def get_story_detail(story_id):
    try:
        supabase = current_app.extensions["supabase"]

        result = (
            supabase.table("stories")
            .select("*")
            .eq("id", story_id)
            .eq("visibility", "public")
            .eq("story_status", "published")
            .execute()
        )

        if not result.data:
            return jsonify({
                "status": "error",
                "message": "Không tìm thấy truyện"
            }), 404

        return jsonify({
            "status": "success",
            "data": result.data
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@stories_bp.route("/genres", methods=["GET"])
def get_genres():
    try:
        supabase = current_app.extensions["supabase"]

        result = (
            supabase.table("genres")
            .select("*")
            .order("name")
            .execute()
        )

        return jsonify({
            "status": "success",
            "data": result.data
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@stories_bp.route("/genre/<int:genre_id>", methods=["GET"])
def get_stories_by_genre(genre_id):
    try:
        supabase = current_app.extensions["supabase"]

        relations = (
            supabase.table("story_genres")
            .select("story_id")
            .eq("genre_id", genre_id)
            .execute()
        )

        story_ids = [item["story_id"] for item in relations.data]

        if not story_ids:
            return jsonify({
                "status": "success",
                "data": []
            }), 200

        result = (
            supabase.table("stories")
            .select("*")
            .in_("id", story_ids)
            .eq("visibility", "public")
            .eq("story_status", "published")
            .order("created_at", desc=True)
            .execute()
        )

        return jsonify({
            "status": "success",
            "data": result.data
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@stories_bp.route("/search", methods=["GET"])
def search_stories():
    try:
        supabase = current_app.extensions["supabase"]

        keyword = request.args.get("keyword", "").strip()

        if not keyword:
            return jsonify({
                "status": "error",
                "message": "Vui lòng nhập từ khóa tìm kiếm"
            }), 400

        result = (
            supabase.table("stories")
            .select("*")
            .ilike("title", f"%{keyword}%")
            .eq("visibility", "public")
            .eq("story_status", "published")
            .order("created_at", desc=True)
            .execute()
        )

        return jsonify({
            "status": "success",
            "data": result.data
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@stories_bp.route("/<int:story_id>/chapters", methods=["GET"])
def get_story_chapters(story_id):
    try:
        supabase = current_app.extensions["supabase"]

        result = (
            supabase.table("chapters")
            .select("*")
            .eq("story_id", story_id)
            .eq("visibility", "public")
            .order("chapter_number")
            .execute()
        )

        return jsonify({
            "status": "success",
            "data": result.data
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@stories_bp.route("/<int:story_id>/chapters/<int:chapter_id>", methods=["GET"])
def get_chapter_content(story_id, chapter_id):
    try:
        supabase = current_app.extensions["supabase"]

        # Kiểm tra truyện có tồn tại và được công khai không
        story = (
            supabase.table("stories")
            .select("id")
            .eq("id", story_id)
            .eq("visibility", "public")
            .eq("story_status", "published")
            .execute()
        )

        if not story.data:
            return jsonify({
                "status": "error",
                "message": "Không tìm thấy truyện"
            }), 404

        # Lấy thông tin chương
        chapter = (
            supabase.table("chapters")
            .select("*")
            .eq("id", chapter_id)
            .eq("story_id", story_id)
            .eq("visibility", "public")
            .execute()
        )

        if not chapter.data:
            return jsonify({
                "status": "error",
                "message": "Không tìm thấy chương"
            }), 404

        # Lấy nội dung các trang
        pages = (
            supabase.table("chapter_pages")
            .select("*")
            .eq("chapter_id", chapter_id)
            .order("page_number")
            .execute()
        )

        return jsonify({
            "status": "success",
            "chapter": chapter.data[0],
            "pages": pages.data
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@stories_bp.route("", methods=["POST"])
@require_admin
def create_story():
    data = request.get_json(silent=True) or {}

    title = data.get("title", "").strip()
    slug = data.get("slug", "").strip()

    if not title or not slug:
        return jsonify({
            "status": "error",
            "message": "Tên truyện và slug không được để trống"
        }), 400

    story_status = data.get("story_status", "ongoing")
    visibility = data.get("visibility", "draft")

    if story_status not in ["ongoing", "completed", "paused"]:
        return jsonify({
            "status": "error",
            "message": "Trạng thái truyện không hợp lệ"
        }), 400

    if visibility not in ["draft", "published", "hidden"]:
        return jsonify({
            "status": "error",
            "message": "Trạng thái hiển thị không hợp lệ"
        }), 400

    try:
        supabase = g.supabase

        result = supabase.table("stories").insert({
            "title": title,
            "slug": slug,
            "description": data.get("description"),
            "cover_path": data.get("cover_path"),
            "story_status": story_status,
            "visibility": visibility,
            "created_by": g.current_user.id
        }).execute()

        return jsonify({
            "status": "success",
            "message": "Thêm truyện thành công",
            "data": result.data
        }), 201

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500