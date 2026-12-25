# ZEROCHAPTER_NHOM8_NHAPMON_CNPM

# ZEROCHAPTER — NHÓM 8 — NỀN TẢNG ĐỌC TRUYỆN TRỰC TUYẾN

> **Học phần:** Nhập môn Công nghệ Phần mềm  
> **Giảng viên hướng dẫn:** Trần Văn Long 
> **Đơn vị:** Khoa Tin học - Trường Đại học Sư phạm, Đại học Huế

# 📚 ZEROCHAPTER - NỀN TẢNG ĐỌC TRUYỆN TRỰC TUYẾN

## ZeroChapter là nền tảng đọc truyện trực tuyến được xây dựng nhằm mang đến cho người dùng không gian đọc truyện tiện lợi, thân thiện và dễ dàng tiếp cận nhiều thể loại nội dung khác nhau. Hệ thống cho phép độc giả tìm kiếm truyện, đọc từng chương, lưu truyện yêu thích, theo dõi lịch sử đọc . Đồng thời, ZeroChapter cung cấp các công cụ quản lý nội dung giúp quản trị viên dễ dàng đăng tải, chỉnh sửa và quản lý truyện.

---

## 🎯 1. Tầm nhìn Sản phẩm (Product Vision)

**Dành cho** những người yêu thích đọc truyện trực tuyến, đặc biệt là học sinh, sinh viên và những độc giả có nhu cầu giải trí trong thời gian rảnh. **ZeroChapter** là một **nền tảng đọc truyện trực tuyến** giúp người dùng dễ dàng khám phá, theo dõi và thưởng thức những câu chuyện yêu thích thông qua một giao diện thân thiện, dễ sử dụng. **Không giống như** việc tìm kiếm và đọc truyện từ nhiều nguồn riêng lẻ, **sản phẩm của chúng tôi** tập trung các chức năng tìm kiếm, đọc truyện, quản lý thư viện cá nhân và tương tác độc giả trên cùng một hệ thống.

---

## 👥 2. Danh sách Thành viên Nhóm (Scrum Team)

| **STT** | **Họ và Tên** | **Mã số Sinh viên** | **Vai trò** | **Tài khoản GitHub** |
| ------- | ------------- | ------------------- | ----------- | -------------------- |
| 1 | Nguyễn Đăng Khánh | 25S1020053 | Scrum Master / Developer | NguyenDangKhanh |
| 2 | Hồ Sỹ Hiếu | 25S1020036 | Developer | hosyhieu |
| 3 | Đào Hoàng Hải | 25S1020028 | Developer | hai20007 |
| 4 | Nguyễn Phương Nam | 25S1020072 | Developer | dpnam432007 |
| 5 | Lê Thị Nhi | 25S1020075 | Developer | nhile08 |
| 6 | Nguyễn Đắc Thông | 25S1020104 | Developer | thongdocthan404 |
| 7 | Hồ Đại Dương | 25S1020022 | Developer | hodaiduong |
---

## 🚀 3. Các Phân hệ Chức năng Chính (Key Features)

[Hướng dẫn chạy và kiểm thử TV3 với Flask và Supabase Auth](backend/TV3.md)

1. **Xác thực và Quản lý Tài khoản:** Đăng ký, đăng nhập, đăng xuất, quản lý thông tin cá nhân và phân quyền người dùng.
2. **Khám phá và Tìm kiếm Truyện:** Hiển thị danh sách truyện, phân loại theo thể loại, tìm kiếm theo tên truyện và tác giả.
3. **Quản lý Nội dung Truyện:** Hiển thị thông tin truyện, danh sách chương, nội dung từng chương và trạng thái cập nhật.
4. **Đọc Truyện Trực tuyến:** Cho phép người dùng đọc nội dung từng chương, chuyển chương trước/sau và điều chỉnh giao diện đọc.
5. **Thư viện Cá nhân và Lịch sử Đọc:** Lưu truyện yêu thích, theo dõi những truyện đang đọc và ghi nhận lịch sử đọc của người dùng.
6. **Quản trị Hệ thống (Admin Dashboard):** Quản lý tài khoản, truyện, thể loại, chương truyện và kiểm soát nội dung trên nền tảng.

---

## 🛠️ 4. Quy trình Làm việc Nhóm (Gitflow & Kanban)

- **Quản lý công việc:** Sử dụng GitHub Projects hoặc Jira với các cột Kanban: `Product Backlog`, `To Do`, `In Progress`, `Done`.
- **Quy trình quản lý mã nguồn:** Áp dụng Feature Branch Workflow:
  - Nhánh `main` lưu trữ phiên bản ổn định của dự án.
  - Mỗi thành viên phát triển chức năng trên một nhánh riêng (`feature/...`, `fix/...`).
  - Sau khi hoàn thành, thành viên tạo Pull Request (PR) để kiểm tra và hợp nhất mã nguồn vào `main`.
  - Hạn chế chỉnh sửa trực tiếp trên nhánh `main` để tránh xung đột mã nguồn.
- **Trao đổi và phối hợp:** Các thành viên thường xuyên cập nhật tiến độ, báo cáo khó khăn và hỗ trợ nhau trong quá trình phát triển.

---

## 💻 5. Công nghệ Sử dụng (Tech Stack)

| **Thành phần** | **Công nghệ** | **Mục đích** |
| -------------- | ------------- | ------------ |
| Frontend | HTML, JavaScript | Xây dựng giao diện người dùng |
| Backend | Python Flask | Xử lý nghiệp vụ và yêu cầu từ người dùng |
| Database | PostgreSQL (Supabase) | Lưu trữ tài khoản, truyện, chương và dữ liệu hệ thống |
| Deployment FE | Cloudflare Workers | Phục vụ frontend và proxy API |
| Deployment BE | Render | Chạy backend Flask |
| Code Editor | Visual Studio Code | Viết và chỉnh sửa mã nguồn |
| Version Control | GitHub | Quản lý mã nguồn và phối hợp nhóm |
| Project Management | Jira / GitHub Projects | Theo dõi và quản lý tiến độ dự án |

---

## 📁 6. Cấu trúc Dự án (Project Structure)

```
├── frontend/          # HTML/CSS/JS — giao diện (4 trang chính)
│   ├── giaodien/      # Trang chủ + thư viện truyện
│   ├── chitiettruyen/ # Trang đọc truyện
│   ├── login/         # Đăng nhập/đăng ký/quên mật khẩu
│   ├── trang-ca-nhan/ # Hồ sơ cá nhân
│   └── admin/         # Dashboard quản trị
├── backend/           # Flask API
│   ├── app.py         # Khởi tạo app, đăng ký blueprint
│   └── routes/        # auth, admin, reading, favorites, history, health
├── supabase/          # Migration SQL (schema + RLS)
├── cloudflare/        # Worker: phục vụ frontend + proxy /api → Render
└── backend/tests/     # pytest
```

### Cách chạy cục bộ (local)

```bash
# 1. Backend Flask (từ thư mục backend)
cd backend
venv\Scripts\python.exe app.py        # Windows
# Kiểm tra: http://127.0.0.1:5000/api/health

# 2. Frontend tĩnh (từ thư mục gốc, terminal thứ 2)
python -m http.server 5500 --directory frontend
# Mở: http://localhost:5500/giaodien/index.html
```

### 🐳 Chạy bằng Docker (dễ nhất — không cần cài Python)

Chỉ cần cài [Docker Desktop](https://www.docker.com/products/docker-desktop/), sau đó:

```bash
# 1. (Lần đầu) Tạo file cấu hình .env — chỉ cần điền SUPABASE_URL và SUPABASE_KEY
copy backend\.env.example backend\.env    # Windows
# cp backend/.env.example backend/.env    # macOS / Linux

# 2. Khởi chạy toàn bộ dự án
docker compose up --build

# 3. Mở trình duyệt
#    Frontend: http://localhost:8080/giaodien/index.html
#    API:      http://localhost:8080/api/health
```

Chi tiết đầy đủ (dừng, khởi động lại, xem log, xử lý lỗi) xem mục **10. Docker** ở dưới.

### Triển khai trực tuyến

- Website: [https://iamduonq.id.vn](https://iamduonq.id.vn)
- Frontend phục vụ bởi Cloudflare Workers (`cloudflare/worker.js`), API proxy về Flask trên Render (`render.yaml`).

## 📌 7. Mục tiêu Dự án (Project Goals)

- Xây dựng một website đọc truyện trực tuyến có giao diện thân thiện và dễ sử dụng.
- Hoàn thiện các chức năng cơ bản dành cho độc giả và quản trị viên.
- Thiết kế cơ sở dữ liệu đảm bảo lưu trữ và quản lý thông tin hiệu quả.
- Áp dụng quy trình phát triển phần mềm và quản lý mã nguồn bằng Git/GitHub.
- Tăng cường khả năng làm việc nhóm, phân chia nhiệm vụ và phối hợp phát triển sản phẩm.

---

## 📦 8. Kết quả Dự kiến (Expected Deliverables)

- Website ZeroChapter với các chức năng đọc truyện trực tuyến cơ bản.
- Hệ thống đăng ký, đăng nhập và quản lý tài khoản.
- Các chức năng tìm kiếm, phân loại, đọc và lưu truyện.
- Cơ sở dữ liệu quản lý truyện, chương truyện và thông tin người dùng.
- Giao diện quản trị dành cho Admin.
- Mã nguồn và tài liệu dự án được lưu trữ trên GitHub.

---


## 🐳 10. Chạy bằng Docker (chi tiết)

### Kiến trúc Docker

```
Trình duyệt ──► http://localhost:8080
                    │
              Nginx (container frontend)
              ├── phục vụ file tĩnh trong frontend/
              └── proxy /api/* ──► Flask + Gunicorn (container backend)
                                        │
                                        └──► Supabase (cloud, qua HTTPS)
```

- **Không có database nào chạy trong Docker** — Supabase vẫn là cơ sở dữ liệu chính.
- Backend đọc cấu hình từ biến môi trường (`SUPABASE_URL`, `SUPABASE_KEY`...), không chứa khóa nào trong Dockerfile.

### Cấu hình lần đầu

Backend cần 2 biến môi trường để kết nối Supabase:

1. Sao chép mẫu: `copy backend\.env.example backend\.env`
2. Mở `backend\.env`, điền `SUPABASE_URL` và `SUPABASE_KEY` (khóa **publishable/anon**, lấy trong Dashboard Supabase → Project Settings → API).
3. Nếu đã có `backend/.env` sẵn (máy của nhóm) — không cần làm gì, compose tự đọc.

File `.env` đã có trong `.gitignore`, không bao giờ được commit.

### Các lệnh thường dùng

| Mục đích | Lệnh |
| --- | --- |
| Khởi chạy lần đầu | `docker compose up --build` |
| Chạy nền (đóng terminal vẫn chạy) | `docker compose up -d --build` |
| Dừng | `docker compose down` (thêm `-v` nếu muốn dọn sạch) |
| Khởi động lại sau khi sửa code backend | `docker compose up -d --build backend` |
| Khởi động lại sau khi sửa code frontend | chỉ cần refresh trình duyệt (Nginx mount trực tiếp thư mục) |
| Xem log | `docker compose logs -f backend` hoặc `logs -f frontend` |
| Kiểm tra trạng thái | `docker compose ps` |

### Kiểm tra nhanh

- Trang chủ: `http://localhost:8080/giaodien/index.html`
- API health: `http://localhost:8080/api/health` → trả về `{"status": "success", ...}`
- Đăng nhập/đọc truyện: dùng chính giao diện website như bản triển khai online.

### Lỗi thường gặp

| Triệu chứng | Nguyên nhân & cách xử lý |
| --- | --- |
| Backend thoát ngay với lỗi "Thiếu SUPABASE_URL hoặc SUPABASE_KEY" | Chưa tạo `backend/.env` — xem **Cấu hình lần đầu** |
| `/api/health` trả 503 | Supabase không truy cập được — kiểm tra URL/key, hoặc mạng chặn HTTPS |
| Port 5000/8080 đã bận | Sửa phần `ports` trong `docker-compose.yml` (ví dụ `8081:80`) |
| Trang trắng, lỗi CORS trong Console | `FRONTEND_URL` trong compose chưa chứa origin đang dùng |
| Lần đầu `docker compose up` tải image rất lâu | Bình thường — các lần sau sẽ dùng cache |

