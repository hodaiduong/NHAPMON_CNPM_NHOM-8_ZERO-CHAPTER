from functools import wraps
from flask import request, jsonify, g

from database.supabase_client import (
    create_supabase_client,
    get_user_supabase
)


def require_auth(func):
    @wraps(func)
    def wrapper(*args, **kwargs):

        auth_header = request.headers.get("Authorization")

        if not auth_header or not auth_header.startswith("Bearer "):
            return jsonify({
                "status": "error",
                "message": "Bạn chưa đăng nhập"
            }), 401

        token = auth_header.split(" ", 1)[1].strip()

        if not token:
            return jsonify({
                "status": "error",
                "message": "Token không hợp lệ"
            }), 401

        try:
            # Xác thực token
            auth_client = create_supabase_client()
            result = auth_client.auth.get_user(token)

            if not result.user:
                return jsonify({
                    "status": "error",
                    "message": "Token không hợp lệ hoặc đã hết hạn"
                }), 401

            # Lưu thông tin người dùng
            g.current_user = result.user

            # Client Database gắn JWT của người dùng
            g.supabase = get_user_supabase(token)

            return func(*args, **kwargs)

        except Exception as e:
            print("LỖI XÁC THỰC:", repr(e))

            return jsonify({
                "status": "error",
                "message": "Lỗi xác thực token"
            }), 401

    return wrapper

def require_admin(func):
    @wraps(func)
    @require_auth
    def wrapper(*args, **kwargs):
        try:
            result = (
                g.supabase.table("profiles")
                .select("role")
                .eq("id", g.current_user.id)
                .execute()
            )

            if not result.data:
                return jsonify({
                    "status": "error",
                    "message": "Không tìm thấy thông tin tài khoản"
                }), 403

            if result.data[0]["role"] != "admin":
                return jsonify({
                    "status": "error",
                    "message": "Bạn không có quyền Admin"
                }), 403

            return func(*args, **kwargs)

        except Exception as e:
            return jsonify({
                "status": "error",
                "message": str(e)
            }), 500

    return wrapper