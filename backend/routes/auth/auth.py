import os
import re

from flask import Blueprint, g, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
from supabase_auth.errors import AuthApiError, AuthError

from database.supabase_client import create_supabase_client
from routes.auth.middleware import account, error, require_auth

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


@auth_bp.after_request
def no_cache(response):
    response.headers["Cache-Control"] = "no-store"
    return response


@auth_bp.errorhandler(HTTPError)
@auth_bp.errorhandler(APIError)
@auth_bp.errorhandler(AuthError)
def auth_failure(exc):
    if isinstance(exc, AuthApiError) and exc.status < 500:
        if exc.status == 429:
            return error("Vui lòng thử lại sau.", 429)
        if request.endpoint in ("auth.login", "auth.refresh"):
            return error("Thông tin đăng nhập hoặc phiên không hợp lệ.", 401)
        return error("Thông tin không hợp lệ hoặc mã đã hết hạn.", 400)
    return error("Không thể kết nối dịch vụ tài khoản.", 503)


def field(name):
    data = request.get_json(silent=True)
    value = data.get(name) if isinstance(data, dict) else None
    return value if isinstance(value, str) else ""


def email_address():
    email = field("email").strip().lower()
    return email if re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) else ""


def session_response(client, result, status=200):
    session = result.session
    if not session or not result.user:
        return error("Phiên không hợp lệ.", 401)
    user = account(client, result.user, session.access_token)
    if not user:
        client.auth.admin.sign_out(session.access_token, scope="local")
        return error("Tài khoản không khả dụng.", 403)
    return jsonify(status="success", user=user, access_token=session.access_token,
                   refresh_token=session.refresh_token, expires_at=session.expires_at), status


@auth_bp.post("/auth/register")
def register():
    name, email, password = field("name").strip(), email_address(), field("password")
    if not email or not 2 <= len(name) <= 100 or len(password) < 8:
        return error("Kiểm tra họ tên, email và mật khẩu (ít nhất 8 ký tự).", 400)
    client = create_supabase_client()
    options = {"data": {"display_name": name}}
    # Chỉ lấy URL từ cấu hình máy chủ, không lấy từ nội dung đăng ký.
    redirect = os.getenv("SIGNUP_REDIRECT_URL", "").strip()
    if redirect:
        options["email_redirect_to"] = redirect
    result = client.auth.sign_up({
        "email": email, "password": password, "options": options
    })
    if result.session:
        # Confirm email đã bị tắt. Không cấp phiên hoặc báo đã gửi thư.
        client.auth.sign_out({"scope": "local"})
        return error("Dự án chưa bật xác nhận email. Hãy liên hệ quản trị viên.", 503)
    return jsonify(status="success", confirmation_required=True), 201


@auth_bp.post("/auth/login")
def login():
    email, password = email_address(), field("password")
    if not email or not password:
        return error("Vui lòng nhập email và mật khẩu.", 400)
    client = create_supabase_client()
    result = client.auth.sign_in_with_password({"email": email, "password": password})
    return session_response(client, result)


@auth_bp.post("/auth/refresh")
def refresh():
    token = field("refresh_token")
    if not token:
        return error("Thiếu mã làm mới phiên.", 401)
    client = create_supabase_client()
    return session_response(client, client.auth.refresh_session(token))


@auth_bp.get("/profile")
@auth_bp.get("/auth/me")
@require_auth
def get_current_user():
    return jsonify(status="success", user=g.account, **g.account)


@auth_bp.post("/auth/logout")
@require_auth
def logout():
    g.client.auth.admin.sign_out(g.token, scope="local")
    return "", 204


@auth_bp.put("/profile")
@require_auth
def update_profile():
    name = field("name").strip()
    if not 2 <= len(name) <= 100:
        return error("Tên phải có từ 2 đến 100 ký tự.", 400)
    rows = (g.client.table("profiles").update({"display_name": name})
            .eq("id", g.current_user.id).execute().data)
    if not rows:
        return error("Không lưu được tên.", 403)
    user = {**g.account, "name": name}
    return jsonify(status="success", user=user, **user)


@auth_bp.post("/auth/forgot-password")
def forgot_password():
    email = email_address()
    if not email:
        return error("Email không hợp lệ.", 400)
    create_supabase_client().auth.reset_password_for_email(email)
    return jsonify(status="success"), 202


def change_password(auth, password):
    try:
        auth.update_user({"password": password})
    finally:
        auth.sign_out({"scope": "local"})
    return jsonify(status="success")


@auth_bp.post("/auth/reset-password")
def reset_password():
    email, otp, password = email_address(), field("otp").strip(), field("password")
    if not email or not re.fullmatch(r"[0-9]{6,10}", otp) or len(password) < 8:
        return error("Kiểm tra email, mã xác nhận và mật khẩu mới.", 400)
    auth = create_supabase_client().auth
    result = auth.verify_otp({"type": "recovery", "email": email, "token": otp})
    if not result.session:
        return error("Mã xác nhận không hợp lệ.", 400)
    return change_password(auth, password)


@auth_bp.put("/profile/password")
@require_auth
def update_password():
    old, password = field("oldPassword"), field("password")
    if not old or len(password) < 8 or old == password:
        return error("Vui lòng chọn mật khẩu mới có ít nhất 8 ký tự.", 400)
    auth = g.client.auth
    try:
        result = auth.sign_in_with_password({"email": g.current_user.email, "password": old})
    except AuthApiError as exc:
        if exc.status != 400:
            raise
        return error("Mật khẩu hiện tại chưa đúng.", 403)
    if not result.session or result.user.id != g.current_user.id:
        return error("Không xác minh được tài khoản.", 403)
    change_password(auth, password)
    return "", 204
