from flask import Blueprint, jsonify, current_app
from time import perf_counter

health_bp = Blueprint("health", __name__)


@health_bp.route("/api/live", methods=["GET"])
def liveness_check():
    return jsonify({
        "status": "ok",
        "service": "ZeroChapter Backend"
    }), 200


@health_bp.route("/api/health", methods=["GET"])
def health_check():
    start = perf_counter()

    try:
        supabase = current_app.extensions["supabase"]
        supabase.table("stories").select("id").limit(1).execute()

        return jsonify({
            "status": "success",
            "message": "Backend và Supabase hoạt động bình thường"
        }), 200

    except Exception as exc:
        current_app.logger.error(
            "Health check failed: %s (%.2fs)",
            type(exc).__name__,
            perf_counter() - start
        )
        return jsonify({
            "status": "error",
            "message": "Backend chạy nhưng không thể kết nối Supabase"
        }), 503

    finally:
        current_app.logger.info(
            "Health check duration: %.2fs", perf_counter() - start
        )
