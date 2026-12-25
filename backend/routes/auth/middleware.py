from functools import wraps

from flask import g, jsonify, request
from supabase_auth.errors import AuthApiError

from database.supabase_client import create_supabase_client


def error(message, status):
    return jsonify(status="error", error=status, message=message), status


def account_with_reason(client, user, token):
    # Dùng JWT của chính người dùng để áp dụng RLS trên profiles.
    client.postgrest.auth(token)
    rows = (client.table("profiles").select("display_name,role,account_status,reading_taste")
            .eq("id", user.id).execute().data)
    if not rows:
        # Tự động fallback tạo hồ sơ reader nếu RLS cho phép (tài khoản cũ trước khi có trigger).
        display_name = (
            (getattr(user, "user_metadata", None) or {}).get("display_name")
            or (user.email.split("@")[0] if user.email else "Độc giả")
        )[:100]
        try:
            inserted = (
                client.table("profiles")
                .insert({
                    "id": user.id,
                    "display_name": display_name,
                    "role": "reader",
                    "account_status": "active",
                })
                .execute()
                .data
            )
            if inserted:
                return {"id": user.id, "email": user.email,
                        "name": inserted[0].get("display_name") or display_name,
                        "role": inserted[0].get("role") or "reader"}, None
        except Exception:
            pass
        return None, "missing_profile"
    if rows[0]["account_status"] != "active":
        return None, "locked"
    taste = rows[0].get("reading_taste")
    return {"id": user.id, "email": user.email,
            "name": rows[0]["display_name"] or user.email.split("@")[0],
            "role": rows[0]["role"],
            **({"reading_taste": taste} if isinstance(taste, list) else {})}, None


def account(client, user, token):
    profile, _reason = account_with_reason(client, user, token)
    return profile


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
        profile, reason = account_with_reason(client, result.user, token)
        if not profile:
            if reason == "missing_profile":
                return error("Tài khoản chưa có hồ sơ trên hệ thống. Hãy liên hệ quản trị viên.", 403)
            return error("Tài khoản đã bị khóa.", 403)
        g.account = profile
        return func(*args, **kwargs)

    return wrapper


def require_admin(view):
    """require_auth verifies the JWT and loads the active profile under RLS."""
    @wraps(view)
    @require_auth
    def wrapper(*args, **kwargs):
        if g.account.get("role") != "admin":
            return error("Bạn không có quyền Admin.", 403)
        return view(*args, **kwargs)

    return wrapper
