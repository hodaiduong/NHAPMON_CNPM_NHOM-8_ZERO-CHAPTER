# Triển khai Flask và Supabase

Chạy từ thư mục backend bằng Python 3.11 trở lên.

    pip install -r requirements.txt
    flask --app app run --port 5000

Trên máy chủ Linux, đặt thư mục làm việc là backend và chạy

    gunicorn app:app --bind 0.0.0.0:$PORT

Cấu hình biến môi trường trên hosting

- SUPABASE_URL và SUPABASE_KEY của dự án Supabase. Dùng publishable/anon key cho API công khai và áp dụng RLS.
- FRONTEND_URL là origin của frontend, ví dụ https://iamduonq.id.vn. Có thể phân cách nhiều origin bằng dấu phẩy.
- SIGNUP_REDIRECT_URL là URL HTTPS trang đăng nhập đã được cho phép trong Supabase Auth.
- FLASK_DEBUG=false.

Không đưa file .env hoặc khóa bí mật lên Git. Chạy GET /api/health để kiểm tra kết nối đọc bảng stories.

## Định tuyến

Frontend mặc định gọi /api/ trên cùng tên miền. Cấu hình reverse proxy của hosting để chuyển toàn bộ /api/ tới Flask và giữ nguyên đường dẫn. Ví dụ trong Nginx, thay địa chỉ upstream bằng địa chỉ Flask thực tế

    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

Nếu Flask có tên miền HTTPS riêng, đổi configured trong frontend/login/session.js thành URL đầy đủ kết thúc bằng /api/ và đặt FRONTEND_URL trên Flask tương ứng.

Sau khi triển khai, kiểm tra /api/health, /api/stories và /api/chapters/<id>. Chỉ truyện và chương published được trả về. Dữ liệu D1 của Worker không tự chuyển sang Supabase.
