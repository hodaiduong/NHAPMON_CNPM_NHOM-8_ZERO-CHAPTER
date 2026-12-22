# TV3 – Tài khoản ZeroChapter

## Cấu hình Flask và Supabase

1. Dự án zerochapter đã được khởi tạo. Không chạy lại schema trên dự án này. Dùng [verify_tv3.sql](database/verify_tv3.sql) trong SQL Editor để kiểm tra cấu trúc và quyền đọc. Danh mục trống có thể trả về `false`. Hàm `is_admin()` dùng trong các chính sách nằm trong schema `zerochapter_private`.

   Backend cần bảng `public.profiles`, trigger `on_auth_user_created` và các chính sách RLS trong [schema.sql](database/schema.sql). Chỉ chạy toàn bộ schema trên cơ sở dữ liệu mới. Tài khoản cũ thiếu hồ sơ cần được quản trị viên bổ sung hồ sơ trước khi đăng nhập.
2. Nếu chưa có `backend/.env`, sao chép [mẫu cấu hình](.env.example) thành `backend/.env` rồi điền thông tin của cùng dự án. Dùng khóa publishable hoặc anon. Không đưa file này lên Git.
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
python -m flask --app backend/app.py run --host 127.0.0.1 --port 5000
```

Cửa sổ thứ hai chạy máy chủ tĩnh chỉ phục vụ frontend.

```sh
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Với lệnh trên, mở [trang chủ](http://localhost:5500/giaodien/index.html). Nếu dùng Live Server từ gốc repo, đường dẫn có thêm `/frontend`.

Khi triển khai, ưu tiên cùng tên miền HTTPS với Flask tại `/api/`. Nếu dùng tên miền riêng, đặt `configured` trong `frontend/login/session.js` thành URL đầy đủ kết thúc bằng `/api/` và đặt FRONTEND_URL bằng origin của frontend. Bản Cloudflare D1 dùng cookie và cơ sở dữ liệu riêng, không hỗ trợ mã khôi phục Supabase. Trang mở bằng file chỉ xem được truyện mẫu.

## Truyện đang đọc

- Flask đọc danh sách truyện, chương và trang đã xuất bản từ Supabase. Đặt `SUPABASE_PUBLIC_BUCKET` trong `.env` nếu `cover_path` hoặc nội dung trang ảnh lưu đường dẫn tương đối trong một bucket công khai. URL ảnh HTTPS đầy đủ dùng trực tiếp.
- Mở một chương có nội dung khi đã đăng nhập. Trên Flask, `PUT /api/history` lưu truyện, chương và trang vào `reading_history` theo tài khoản đã xác thực. Mỗi truyện chỉ có một vị trí gần nhất. Bản D1 dùng bảng `LICHSUDOC` có sẵn và lưu tới chương.
- Vào **Trang cá nhân → Truyện đang đọc** rồi chọn **Đọc tiếp**. Kiểm tra truyện vừa mở nằm trên cùng và đổi chương không tạo bản trùng. Đăng nhập tài khoản khác để kiểm tra lịch sử riêng.
- Nếu danh sách trống, kiểm tra truyện và chương đều có `visibility = 'published'` và có nội dung trong `chapter_pages`. Dữ liệu mẫu và JSON nhập tay không ghi lịch sử.

## Kiểm tra

```sh
node --test backend/test_session.mjs
cd backend
python -m unittest test_auth -v
```

Kiểm thử tự động giả lập phản hồi HTTP. Khi có cấu hình thật, đăng ký bằng email nhận được thư, xác nhận, đăng nhập rồi tải lại trang. Đổi tên ở trang cá nhân và kiểm tra tên trên trang chủ. Quyền lấy từ profiles, email lấy từ Auth. Thử mật khẩu cũ sai rồi đổi đúng, đăng nhập lại và đăng xuất. Cuối cùng yêu cầu mã ở Quên mật khẩu, nhập mã cùng mật khẩu mới và kiểm tra đăng nhập lại.

Phiên Flask lưu trong sessionStorage của tab. Khi API trả 401, trình duyệt thử làm mới một lần. Đăng xuất thu hồi phiên hiện tại tại Supabase và xóa phiên trên tab. JWT đã phát hành có thể còn hiệu lực tới khi hết hạn.

## Kiểm thử đăng ký, đăng nhập và khôi phục với Supabase thật

Chạy riêng từ thư mục gốc sau khi cấu hình `backend/.env` và cài thư viện. Lệnh sử dụng Flask test client để gọi các route thật của ứng dụng, không cần mở máy chủ. Nó không tự chạy trong bộ unittest.

```sh
python backend/check_tv3_live.py
```

- Kiểm tra tên máy chủ trước khi nhập `TV3`. Chỉ dùng địa chỉ email mới do bạn quản lý, có thể nhận thư từ dự án. Với dịch vụ gửi thư mặc định, dùng địa chỉ thành viên của tổ chức Supabase.
- Lệnh tạo tài khoản thử có mật khẩu ngẫu nhiên. Nếu dự án yêu cầu xác nhận, mở thư đăng ký và nhấn xác nhận trước khi tiếp tục. Nếu đã đăng ký trước đây, dùng email thử khác.
- Lệnh đăng nhập, kiểm tra hồ sơ người đọc và đăng xuất. Sau đó lệnh yêu cầu thư khôi phục. Chỉ nhập mã và mật khẩu mới trong terminal riêng trên máy của bạn. Nếu thư chỉ có liên kết, kiểm tra mẫu Reset password ở trên.
- Kiểm thử chỉ hoàn tất khi tài khoản cũ đăng nhập được bằng mật khẩu mới và mật khẩu trước đó bị từ chối. Tài khoản thử vẫn tồn tại kể cả khi dừng giữa chừng. Không dùng lại mật khẩu cá nhân.
- HTTP 429 báo giới hạn yêu cầu. Chờ trước khi thử lại. HTTP 202 chỉ xác nhận máy chủ nhận yêu cầu gửi thư, chưa xác nhận email đã đến.
