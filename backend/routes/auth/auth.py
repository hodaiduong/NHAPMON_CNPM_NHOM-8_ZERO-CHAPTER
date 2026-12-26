import os
import re
from urllib.parse import urljoin

from flask import Blueprint, g, jsonify, request
from httpx import HTTPError
from postgrest.exceptions import APIError
import supabase_auth
from supabase_auth.constants import STORAGE_KEY
from supabase_auth.errors import AuthApiError, AuthError
from supabase_auth.helpers import generate_pkce_challenge, generate_pkce_verifier

from database.supabase_client import create_supabase_client
from routes.auth.middleware import account_with_reason, error, require_auth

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
        detail = str(exc).lower()
        code = str(getattr(exc, "code", "") or "").lower()
        if exc.status == 429 or "rate" in detail or "over_email_send_rate_limit" in code:
            return error("Quá nhiều yêu cầu. Vui lòng thử lại sau.", 429)
        if request.endpoint == "auth.reset_password":
            return error("Liên kết không hợp lệ hoặc mật khẩu bị từ chối. Hãy yêu cầu liên kết mới.", 400)
        if request.endpoint == "auth.login":
            if "email not confirmed" in detail or code == "email_not_confirmed":
                return error("Email chưa được xác nhận. Hãy mở hộp thư (cả thư rác) và nhấn liên kết xác nhận.", 401)
            if "invalid login credentials" in detail or code == "invalid_credentials":
                return error("Email hoặc mật khẩu chưa đúng.", 401)
            if "banned" in detail or code == "user_banned":
                return error("Tài khoản đã bị khóa.", 403)
            return error("Thông tin đăng nhập hoặc phiên không hợp lệ.", 401)
        if request.endpoint == "auth.refresh":
            return error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", 401)
        if request.endpoint == "auth.register":
            if "already registered" in detail or "already exists" in detail or code == "user_already_exists":
                return error("Email này đã được đăng ký.", 409)
            if "password" in detail or "weak" in detail or "pwned" in detail:
                return error("Mật khẩu chưa đạt yêu cầu bảo mật (tối thiểu 8 ký tự).", 400)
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
    user, reason = account_with_reason(client, result.user, session.access_token)
    if not user:
        try:
            client.auth.admin.sign_out(session.access_token, scope="local")
        except AuthError:
            pass
        if reason == "missing_profile":
            return error("Tài khoản chưa có hồ sơ trên hệ thống. Hãy chạy script backfill profiles trên Supabase.", 403)
        return error("Tài khoản đã bị khóa.", 403)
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

    # Gu đọc: danh sách tên thể loại, tối đa 12 mục, mỗi mục <= 100 ký tự.
    data = request.get_json(silent=True)
    payload = {"display_name": name}
    if isinstance(data, dict) and "reading_taste" in data:
        taste = data.get("reading_taste")
        if not isinstance(taste, list) or len(taste) > 12:
            return error("Gu đọc phải là danh sách tối đa 12 thể loại.", 400)
        cleaned = []
        for item in taste:
            if not isinstance(item, str):
                return error("Mỗi thể loại trong gu đọc phải là chuỗi.", 400)
            value = item.strip()
            if not value or len(value) > 100:
                return error("Tên thể loại trong gu đọc không hợp lệ (1-100 ký tự).", 400)
            if value not in cleaned:
                cleaned.append(value)
        payload["reading_taste"] = cleaned

    rows = (g.client.table("profiles").update(payload)
            .eq("id", g.current_user.id).execute().data)
    if not rows:
        return error("Không lưu được tên.", 403)
    user = {**g.account, "name": name}
    saved_taste = rows[0].get("reading_taste")
    if isinstance(saved_taste, list):
        user["reading_taste"] = saved_taste
    return jsonify(status="success", user=user, **user)


@auth_bp.post("/auth/forgot-password")
def forgot_password():
    email = email_address()
    if not email:
        return error("Email không hợp lệ.", 400)
    client = create_supabase_client()
    login_url = os.getenv("SIGNUP_REDIRECT_URL", "").strip() or "http://localhost:5500/login/login.html"
    redirect = urljoin(login_url, "forgot-password.html")
    sdk_ver = tuple(int(p) for p in supabase_auth.__version__.split(".")[:2] if p.isdigit())
    if sdk_ver >= (2, 34):
        client.auth.reset_password_for_email(email, {"redirect_to": redirect})
        # Each request uses a fresh SDK client. Return only this request's PKCE verifier.
        stored = client.options.storage.get_item(f"{STORAGE_KEY}-code-verifier") or ""
        verifier, _, kind = stored.partition("/")
        if not verifier or kind != "PASSWORD_RECOVERY":
            return error("Không thể khởi tạo yêu cầu khôi phục.", 503)
    else:
        # Tương thích ngược cho supabase-auth 2.33.x trên Python <3.11 (chưa tự gắn PKCE khi recover).
        verifier = generate_pkce_verifier()
        challenge = generate_pkce_challenge(verifier)
        client.auth._request(
            "POST",
            "recover",
            body={
                "email": email,
                "code_challenge": challenge,
                "code_challenge_method": "plain" if verifier == challenge else "s256",
                "gotrue_meta_security": {"captcha_token": None},
            },
            redirect_to=redirect,
        )
    return jsonify(status="success", verifier=verifier), 202


def change_password(auth, password):
    try:
        auth.update_user({"password": password})
    finally:
        auth.sign_out({"scope": "local"})
    return jsonify(status="success")


@auth_bp.post("/auth/reset-password")
def reset_password():
    code, verifier, password = field("code"), field("verifier"), field("password")
    if (not re.fullmatch(r"[A-Za-z0-9._~-]{1,512}", code)
            or not re.fullmatch(r"[A-Za-z0-9._~-]{43,128}", verifier) or len(password) < 8):
        return error("Kiểm tra liên kết và mật khẩu mới.", 400)
    auth = create_supabase_client().auth
    result = auth.exchange_code_for_session({"auth_code": code, "code_verifier": verifier})
    if not result.session:
        return error("Liên kết đã hết hạn hoặc không hợp lệ.", 400)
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
    # change_password() signs out the newly created session; also revoke the caller's old token after success.
    if result.session.access_token != g.token:
        try:
            auth.admin.sign_out(g.token, scope="local")
        except AuthError:
            pass
    return "", 204
