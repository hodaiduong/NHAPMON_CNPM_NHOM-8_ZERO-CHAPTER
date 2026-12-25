from flask import Blueprint, jsonify, current_app

health_bp = Blueprint("health", __name__)

@health_bp.route("/api/health", methods=["GET"])
def health_check():
    try:
        # Lấy Supabase client đã khởi tạo trong app.py
        supabase = current_app.extensions["supabase"]

        # Thử truy vấn bảng stories
        supabase.table("stories").select("id").limit(1).execute()

        return jsonify({
            "status": "success",
            "message": "Backend và Supabase hoạt động bình thường"
        }), 200

    except Exception:
        return jsonify({
            "status": "error",
            "message": "Backend chạy nhưng không thể kết nối Supabase"
        }), 503
@health_bp.route("/api/live", methods=["GET"])
def liveness_check():
    return jsonify({
        "status": "success",
        "service": "ZeroChapter Backend"
    }), 200