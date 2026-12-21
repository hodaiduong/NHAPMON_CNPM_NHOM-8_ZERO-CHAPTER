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

        except Exception:
            return jsonify({
                "status": "error",
                "message": "Token không hợp lệ hoặc đã hết hạn"
            }), 401

    return wrapper