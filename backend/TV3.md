# TV3 – Tài khoản ZeroChapter

## Cấu hình Flask và Supabase

1. Dùng dự án đã có bảng `public.profiles`, trigger `on_auth_user_created` và các chính sách RLS trong [schema.sql](database/schema.sql). Chỉ chạy toàn bộ schema trên cơ sở dữ liệu mới. Tài khoản cũ thiếu hồ sơ cần được quản trị viên bổ sung hồ sơ trước khi đăng nhập.
2. Tạo `backend/.env` theo mẫu dưới đây. Dùng khóa publishable hoặc anon. Không đưa file này lên Git.
3. Bật Email trong Supabase Auth. Đặt Site URL trỏ đến trang đăng nhập, ví dụ `http://localhost:5500/login/login.html`. Nếu bật Confirm email, người dùng cần xác nhận trước khi đăng nhập.
4. Trong [mẫu thư Supabase Auth](https://supabase.com/docs/guides/auth/auth-email-templates), chỉnh **Reset password** để gửi mã một lần. Ví dụ nội dung HTML là `<p>Mã đặt lại mật khẩu ZeroChapter của bạn là <strong>{{ .Token }}</strong>. Nhập mã trên trang Quên mật khẩu. Không chia sẻ mã này.</p>`. Giao diện dùng mã nhập tay. Nếu chỉ gửi đường dẫn mặc định thì người dùng sẽ không có mã để nhập. Kiểm tra cấu hình SMTP và quyền gửi tới địa chỉ nhận.

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_KEY=YOUR_PUBLISHABLE_KEY
FRONTEND_URL=http://localhost:5500
FLASK_DEBUG=false
```

## Chạy từ thư mục gốc

Cửa sổ thứ nhất chạy Flask trong môi trường Python đã kích hoạt.

```sh
python -m pip install -r backend/requirements.txt
python backend/app.py
```

Cửa sổ thứ hai chạy máy chủ tĩnh chỉ phục vụ frontend.

```sh
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Với lệnh trên, mở [trang chủ](http://localhost:5500/giaodien/index.html). Nếu dùng Live Server từ gốc repo, đường dẫn có thêm `/frontend`.

Khi triển khai, ưu tiên cùng tên miền HTTPS với Flask tại `/api/`. Nếu dùng tên miền riêng, đặt `configured` trong `frontend/login/session.js` thành URL đầy đủ kết thúc bằng `/api/` và đặt FRONTEND_URL bằng origin của frontend. Bản Cloudflare D1 dùng cookie và cơ sở dữ liệu riêng, không hỗ trợ mã khôi phục Supabase. Trang mở bằng file chỉ xem được truyện mẫu. Các API kho truyện và thư viện chưa có trong Flask của nhánh này.

## Kiểm tra

```sh
node --test backend/test_session.mjs
cd backend
python -m unittest test_auth -v
```

Kiểm thử tự động giả lập phản hồi HTTP. Khi có cấu hình thật, đăng ký bằng email nhận được thư, xác nhận, đăng nhập rồi tải lại trang. Đổi tên ở trang cá nhân và kiểm tra tên trên trang chủ. Quyền lấy từ profiles, email lấy từ Auth. Thử mật khẩu cũ sai rồi đổi đúng, đăng nhập lại và đăng xuất. Cuối cùng yêu cầu mã ở Quên mật khẩu, nhập mã cùng mật khẩu mới và kiểm tra đăng nhập lại.

Phiên Flask lưu trong sessionStorage của tab. Khi API trả 401, trình duyệt thử làm mới một lần. Đăng xuất thu hồi phiên hiện tại tại Supabase và xóa phiên trên tab. JWT đã phát hành có thể còn hiệu lực tới khi hết hạn.
