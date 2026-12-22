"""Kiểm thử tích hợp TV3. Chỉ chạy thủ công với email thử nghiệm mới."""
from getpass import getpass
from secrets import token_urlsafe
from urllib.parse import urlsplit


def check(response, status, step):
    if response.status_code != status:
        raise RuntimeError(f"{step} trả HTTP {response.status_code}, cần {status}.")
    print(f"OK · {step} (HTTP {status})")
    return response.get_json(silent=True) or {}


def run(client, email, wait_for_confirmation, read_secret):
    def post(action, body, status, title, token=None):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        response = client.post("/api/auth/" + action, json=body, headers=headers)
        return check(response, status, title)

    def logout(token):
        post("logout", {}, 204, "Đăng xuất", token)

    def login(password, expected_id=None):
        data = post("login", {"email": email, "password": password}, 200, "Đăng nhập")
        token = data.get("access_token")
        if not token:
            raise RuntimeError("Không nhận được phiên đăng nhập.")
        try:
            response = client.get("/api/profile", headers={"Authorization": f"Bearer {token}"})
            user = check(response, 200, "Đọc hồ sơ")
            if (not user.get("id") or user.get("email") != email
                    or user.get("role") != "reader"
                    or (expected_id and user["id"] != expected_id)):
                raise RuntimeError("Hồ sơ không khớp tài khoản thử nghiệm.")
            return user["id"]
        finally:
            logout(token)

    check(client.get("/api/health"), 200, "Đọc bảng stories")
    old = "Aa1!" + token_urlsafe(24)
    credentials = {"email": email, "password": old}
    registration = post("register", {**credentials, "name": "TV3 Demo"}, 201, "Yêu cầu đăng ký")
    if registration.get("confirmation_required"):
        wait_for_confirmation("Mở thư xác nhận đăng ký, xác nhận xong rồi nhấn Enter. ")
    elif registration.get("access_token"):
        logout(registration["access_token"])
        raise RuntimeError("Cần bật Confirm email trong Supabase.")
    else:
        raise RuntimeError("Thiếu trạng thái xác nhận hoặc phiên đăng ký.")

    user_id = login(old)
    post("forgot-password", {"email": email}, 202, "Yêu cầu thư khôi phục")
    otp = read_secret("Mã khôi phục trong email, chỉ nhập tại máy của bạn: ").strip()
    if not otp:
        raise RuntimeError("Thiếu mã. Kiểm tra mẫu thư Reset password trong Supabase.")
    new = read_secret("Mật khẩu mới riêng cho tài khoản thử nghiệm (ít nhất 8 ký tự): ")
    if len(new) < 8 or new != read_secret("Nhập lại mật khẩu mới: "):
        raise RuntimeError("Mật khẩu quá ngắn hoặc hai lần nhập không khớp.")
    post("reset-password", {"email": email, "otp": otp, "password": new}, 200, "Đặt lại mật khẩu")
    login(new, user_id)
    previous = client.post("/api/auth/login", json=credentials)
    if previous.status_code == 200:
        token = (previous.get_json(silent=True) or {}).get("access_token")
        if token:
            logout(token)
    check(previous, 401, "Từ chối mật khẩu cũ")
    print("Hoàn tất. Tài khoản thử nghiệm vẫn tồn tại trên Supabase.")


def main():
    from app import app
    from database.supabase_client import SUPABASE_URL

    print("Dự án:", urlsplit(SUPABASE_URL).hostname)
    print("Tạo tài khoản thật, gửi email và đổi mật khẩu. Chỉ dùng email mới của bạn.")
    email = input("Email thử nghiệm: ").strip().lower()
    if not email or input("Gõ TV3 để chạy: ").strip() != "TV3":
        raise SystemExit("Đã hủy trước khi gửi yêu cầu.")
    run(app.test_client(), email, input, getpass)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, EOFError, KeyboardInterrupt) as exc:
        raise SystemExit(f"Dừng kiểm thử. {exc}") from None
