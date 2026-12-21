from flask import Blueprint, jsonify, current_app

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