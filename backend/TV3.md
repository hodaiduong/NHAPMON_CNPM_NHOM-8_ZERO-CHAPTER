# TV3 – Tài khoản ZeroChapter

## Cấu hình Flask và Supabase

1. Dự án chung [ZERO-CHAPER](https://supabase.com/dashboard/project/dxuafczqfbhxiomocrxf) đã được khởi tạo. Không chạy lại schema trên dự án này. Dùng [verify_tv3.sql](database/verify_tv3.sql) trong SQL Editor để kiểm tra cấu trúc và quyền đọc. Danh mục trống có thể trả về `false`. Hàm `is_admin()` dùng trong các chính sách nằm trong schema `zerochapter_private`.

   Backend cần bảng `public.profiles`, trigger `on_auth_user_created` và các chính sách RLS trong [schema.sql](database/schema.sql). Chỉ chạy toàn bộ schema trên cơ sở dữ liệu mới. Tài khoản cũ thiếu hồ sơ cần được quản trị viên bổ sung hồ sơ trước khi đăng nhập.
2. Sao chép [mẫu cấu hình](.env.example) thành `backend/.env`. Nếu đã có file, kiểm tra lại cả URL và khóa. Điền khóa publishable của cùng dự án từ Dashboard → Settings → API Keys. Không dùng service role và không đưa file .env lên Git.
3. Trong Authentication → Sign In / Providers, bật Email và **Confirm email**. Thư đăng ký dùng liên kết xác nhận. Người dùng mở liên kết rồi tự đăng nhập bằng mật khẩu. Đăng nhập đúng, sai và đăng xuất đều không yêu cầu gửi thư. Đăng ký lại không đổi mật khẩu cũ.
4. Khi chạy thử theo hướng dẫn bên dưới, đặt `SIGNUP_REDIRECT_URL=http://localhost:5500/login/login.html`. Với Live Server từ gốc repo, thêm `/frontend` trước `/login`. URL cần nằm trong Redirect URLs của Supabase. Khi triển khai, bỏ biến này để dùng Site URL của nhóm hoặc đặt URL HTTPS đã được nhóm cho phép.
5. **Quên mật khẩu** dùng liên kết mặc định của Supabase (hoặc [mẫu tùy chọn](reset-password.html) dùng `{{ .ConfirmationURL }}`). Flask chuyển về `forgot-password.html` cùng thư mục với `SIGNUP_REDIRECT_URL`, mặc định là `http://localhost:5500/login/forgot-password.html`. Khi triển khai cần đặt biến này và cho phép cả hai URL trong Redirect URLs. Hãy dùng cùng tên miền, cổng và trình duyệt khi yêu cầu và mở thư. Trình duyệt giữ thông tin PKCE tối đa một giờ để kiểm tra liên kết mới nhất. Sau khi mở thư, đặt mật khẩu ngay, không tải lại trang. Nếu liên kết hết hạn, hãy yêu cầu thư mới.

```dotenv
SUPABASE_URL=https://dxuafczqfbhxiomocrxf.supabase.co
SUPABASE_KEY=YOUR_PROJECT_PUBLISHABLE_KEY
SIGNUP_REDIRECT_URL=http://localhost:5500/login/login.html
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

Frontend chỉ gọi Flask và sử dụng phiên Supabase. Khi chạy thử, mở giao diện ở `http://localhost:5500` và Flask ở `http://127.0.0.1:5000`.

Trên Cloudflare, nhóm trưởng đặt `FLASK_ORIGIN` thành origin HTTPS của Flask, không thêm đường dẫn /api. Worker chuyển tiếp /api và gắn thẻ `<meta name="zc-api" content="flask">` vào các trang. Nếu thiếu thẻ hoặc chế độ khác Flask, frontend trên tên miền chính ngừng gọi API và thông báo chưa kết nối. Chỉ phát hành frontend sau khi xác nhận /api/health đã trả kết quả Flask và đã cấu hình các URL xác nhận, khôi phục trên Supabase.

Khi kết nối trực tiếp đến Flask ở tên miền khác, đặt `configured` trong `frontend/login/session.js` thành URL HTTPS tin cậy kết thúc bằng /api/ và thêm origin của giao diện vào FRONTEND_URL của Flask.

## Truyện đang đọc

- Flask đọc danh sách truyện, chương và trang đã xuất bản từ Supabase. Đặt `SUPABASE_PUBLIC_BUCKET` trong `.env` nếu `cover_path` hoặc nội dung trang ảnh lưu đường dẫn tương đối trong một bucket công khai. URL ảnh HTTPS đầy đủ dùng trực tiếp.
- Mở một chương có nội dung khi đã đăng nhập. Trên Flask, `PUT /api/history` lưu truyện, chương và trang vào `reading_history` theo tài khoản đã xác thực. Mỗi truyện chỉ có một vị trí gần nhất.
- Vào **Trang cá nhân → Truyện đang đọc** rồi chọn **Đọc tiếp**. Kiểm tra truyện vừa mở nằm trên cùng và đổi chương không tạo bản trùng. Đăng nhập tài khoản khác để kiểm tra lịch sử riêng.
- Nếu danh sách trống, kiểm tra truyện và chương đều có `visibility = 'published'` và có nội dung trong `chapter_pages`. Dữ liệu mẫu và JSON nhập tay không ghi lịch sử.

## Kiểm tra

```sh
node --test backend/test_session.mjs
cd backend
python -m unittest test_auth -v
```

Kiểm thử tự động giả lập phản hồi HTTP. Khi có cấu hình thật, đăng ký bằng email nhận được thư, xác nhận, đăng nhập rồi tải lại trang. Đổi tên ở trang cá nhân và kiểm tra tên trên trang chủ. Quyền lấy từ profiles, email lấy từ Auth. Thử mật khẩu cũ sai rồi đổi đúng, đăng nhập lại và đăng xuất. Cuối cùng yêu cầu thư ở Quên mật khẩu, mở liên kết, nhập mật khẩu mới hai lần và kiểm tra đăng nhập lại.

Phiên Flask lưu trong sessionStorage của tab. Khi API trả 401, trình duyệt thử làm mới một lần. Đăng xuất thu hồi phiên hiện tại tại Supabase và xóa phiên trên tab. JWT đã phát hành có thể còn hiệu lực tới khi hết hạn.

## Kiểm thử đăng ký, đăng nhập và khôi phục với Supabase thật

Chạy riêng từ thư mục gốc sau khi cấu hình `backend/.env` và cài thư viện. Lệnh sử dụng Flask test client để gọi các route thật của ứng dụng, cần mở cả frontend và Flask để thử liên kết trên web. Nó không tự chạy trong bộ unittest.

```sh
python backend/check_tv3_live.py
```

- Kiểm tra tên máy chủ trước khi nhập `TV3`. Chỉ dùng địa chỉ email mới do bạn quản lý, có thể nhận thư từ dự án. Với dịch vụ gửi thư mặc định, dùng địa chỉ thành viên của tổ chức Supabase.
- Lệnh tạo tài khoản thử có mật khẩu ngẫu nhiên. Mở thư đăng ký và nhấn xác nhận trước khi tiếp tục. Nếu đã đăng ký trước đây, dùng email thử khác.
- Sau khi lệnh kiểm tra đăng nhập, hồ sơ và đăng xuất, mở trang Quên mật khẩu, yêu cầu thư và mở liên kết trên cùng trình duyệt. Sau khi đặt lại trên web, nhập mật khẩu thử nghiệm mới tại terminal riêng để kiểm tra đăng nhập.
- Kiểm thử chỉ hoàn tất khi tài khoản cũ đăng nhập được bằng mật khẩu mới và mật khẩu trước đó bị từ chối. Tài khoản thử vẫn tồn tại kể cả khi dừng giữa chừng. Không dùng lại mật khẩu cá nhân.
- HTTP 429 báo giới hạn yêu cầu. Chờ trước khi thử lại. HTTP 202 chỉ xác nhận máy chủ nhận yêu cầu gửi thư, chưa xác nhận email đã đến.
