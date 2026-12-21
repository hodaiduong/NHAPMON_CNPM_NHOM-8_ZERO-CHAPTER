

from flask import g
from routes.auth.middleware import require_auth, require_admin

from flask import Blueprint, request, jsonify
from database.supabase_client import create_supabase_client

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({
            "status": "error",
            "message": "Vui lòng nhập email và mật khẩu"
        }), 400

    if len(password) < 6:
        return jsonify({
            "status": "error",
            "message": "Mật khẩu phải có ít nhất 6 ký tự"
        }), 400

    try:
        supabase = create_supabase_client()

        result = supabase.auth.sign_up({
            "email": email,
            "password": password
        })

        user = result.user
        session = result.session

        return jsonify({
            "status": "success",
            "message": "Đăng ký thành công",
            "user": {
                "id": user.id,
                "email": user.email
            } if user else None,
            "access_token": session.access_token if session else None
        }), 201

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 400


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({
            "status": "error",
            "message": "Vui lòng nhập email và mật khẩu"
        }), 400

    try:
        supabase = create_supabase_client()

        result = supabase.auth.sign_in_with_password({
            "email": email,
            "password": password
        })

        user = result.user
        session = result.session

        return jsonify({
            "status": "success",
            "message": "Đăng nhập thành công",
            "user": {
                "id": user.id,
                "email": user.email
            },
            "access_token": session.access_token
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 401

@auth_bp.route("/me", methods=["GET"])
@require_auth
def get_current_user():
    user = g.current_user

    return jsonify({
        "status": "success",
        "message": "Xác thực thành công",
        "user": {
            "id": user.id,
            "email": user.email
        }
    }), 200

@auth_bp.route("/admin-check", methods=["GET"])
@require_admin
def admin_check():
    return jsonify({
        "status": "success",
        "message": "Bạn có quyền Admin"
    }), 200