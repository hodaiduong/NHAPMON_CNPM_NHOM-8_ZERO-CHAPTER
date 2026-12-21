from functools import wraps

from flask import g, jsonify, request
from supabase_auth.errors import AuthApiError

from database.supabase_client import create_supabase_client


def error(message, status):
    return jsonify(status="error", error=status, message=message), status


def account(client, user, token):
    # Dùng JWT của chính người dùng để áp dụng RLS trên profiles.
    client.postgrest.auth(token)
    rows = (client.table("profiles").select("display_name,role,account_status")
            .eq("id", user.id).execute().data)
    if not rows or rows[0]["account_status"] != "active":
        return None
    return {"id": user.id, "email": user.email,
            "name": rows[0]["display_name"] or user.email.split("@")[0],
            "role": rows[0]["role"]}


def require_auth(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        scheme, _, token = request.headers.get("Authorization", "").partition(" ")
        token = token.strip()
        if scheme.lower() != "bearer" or not token:
            return error("Bạn chưa đăng nhập.", 401)
        client = create_supabase_client()
        try:
            result = client.auth.get_user(token)
        except AuthApiError as exc:
            if exc.status not in (400, 401, 403):
                raise
            return error("Phiên không hợp lệ hoặc đã hết hạn.", 401)
        if not result or not result.user:
            return error("Phiên không hợp lệ hoặc đã hết hạn.", 401)
        g.current_user = result.user
        g.client = client
        g.token = token
        g.account = account(client, result.user, token)
        if not g.account:
            return error("Tài khoản không khả dụng.", 403)
        return func(*args, **kwargs)

    return wrapper
