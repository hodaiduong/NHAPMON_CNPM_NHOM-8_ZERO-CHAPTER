

# ZEROCHAPTER_NHOM8_NHAPMON_CNPM


# ZEROCHAPTER — NHÓM 8 — NỀN TẢNG ĐỌC TRUYỆN TRỰC TUYẾN

> **Học phần:** Nhập môn Công nghệ Phần mềm  
> **Giảng viên hướng dẫn:** Trần Văn Long  
> **Đơn vị:** Khoa Tin học - Trường Đại học Sư phạm, Đại học Huế

## Giới thiệu

- **Nhóm:** 8
- **Đề tài:** Nền tảng đọc truyện trực tuyến ZeroChapter.
- **Mô tả:** ZeroChapter giúp độc giả tìm kiếm truyện theo tên, tác giả và thể loại, đọc truyện theo chương, lưu truyện yêu thích, theo dõi lịch sử đọc và tương tác qua bình luận. Hệ thống cung cấp giao diện quản trị để quản lý truyện, chương, thể loại, tác giả và tài khoản người dùng.
- **Công nghệ sử dụng:**
  - Frontend: HTML5, CSS3, Vanilla JavaScript (ES6+), giao tiếp REST API qua `fetch`.
  - Backend: Python 3.12, Flask, Flask-Cors, supabase-py, python-dotenv, PyJWT, Gunicorn.
  - Cơ sở dữ liệu: PostgreSQL 17.12 trên Supabase Cloud; Supabase Auth, Storage và Row Level Security (RLS).
  - Đóng gói và triển khai: Docker, Docker Compose, Nginx; Cloudflare Workers (frontend) và Render (backend).
  - Kiểm thử: pytest, unittest, Node.js Test Runner (`node:test`).
  - Quản lý dự án và mã nguồn: Jira, Git, GitHub.
- **Link Jira:** [Backlog dự án](https://kurumiftchloe.atlassian.net/jira/software/projects/BDTT/boards/4/backlog)
- **Link GitHub:** [Repository ZeroChapter](https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER)
- **Website triển khai trực tuyến:** [https://iamduonq.id.vn](https://iamduonq.id.vn)

## Cài đặt và chạy

### 1. Yêu cầu

- Git để tải mã nguồn.
- Docker Desktop hoặc Docker Engine có Docker Compose v2.24.0 trở lên (cần hỗ trợ `env_file.required`).
- Kết nối Internet để tải Docker image, cài thư viện và kết nối Supabase.
- Hệ quản trị cơ sở dữ liệu: PostgreSQL 17 trên Supabase Cloud. Không cần cài PostgreSQL trên máy cá nhân.
- Python 3.12 và Node.js 22 LTS nếu muốn chạy các bộ kiểm thử ngoài Docker. Không bắt buộc cài hai môi trường này trên máy host khi chỉ chạy ứng dụng bằng Docker.

Kiểm tra môi trường:

```bash
git --version
docker --version
docker compose version
```

### 2. Cài thư viện

Không cần cài thủ công khi dùng Docker. Trong quá trình build, `backend/Dockerfile` tự cài các thư viện trong [backend/requirements.txt](backend/requirements.txt). Nginx phục vụ trực tiếp HTML, CSS và JavaScript của frontend.

### 3. Tạo cơ sở dữ liệu

Không cần tạo cơ sở dữ liệu mới để chạy bản demo sử dụng Supabase Cloud của nhóm. Docker Compose nạp cấu hình publishable từ [backend/.env.example](backend/.env.example); nếu có `backend/.env`, các giá trị trong file đó được dùng để ghi đè cấu hình mẫu.

Các script cơ sở dữ liệu:

- [supabase/migrations/](supabase/migrations/): schema ban đầu và các bản migration theo thứ tự thời gian.
- [backend/database/schema.sql](backend/database/schema.sql): tài liệu/script schema.
- [backend/database/verify_tv3.sql](backend/database/verify_tv3.sql): kiểm tra cấu trúc và quyền đọc liên quan đến tài khoản.

**Không chạy lại schema hoặc migration trên cơ sở dữ liệu đang vận hành.** Khi khởi tạo một dự án Supabase mới, cần áp dụng các migration theo thứ tự và cấu hình Auth, Storage, dữ liệu mẫu, URL chuyển hướng phù hợp với dự án mới. Không đưa khóa `service_role`, secret key hoặc file `.env` cá nhân lên GitHub.

### 4. Chạy chương trình

Khởi động Docker Desktop (hoặc Docker Engine), mở Terminal/Git Bash và thực hiện:

```bash
git clone https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER.git
cd NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER
docker compose up --build
```

Mở trình duyệt sau khi container backend và frontend đã khởi động:


| Thành phần | Địa chỉ |
| --- | --- |
| Trang chủ cục bộ | <http://localhost:8080> |
| Trang chủ (đường dẫn trực tiếp) | <http://localhost:8080/giaodien/index.html> |
| Trang đăng nhập | <http://localhost:8080/login/login.html> |
| Trang quản trị | <http://localhost:8080/admin/admin.html> |
| API kiểm tra tiến trình backend | <http://localhost:8080/api/live> |
| API kiểm tra kết nối cơ sở dữ liệu | <http://localhost:8080/api/health> |
| Website trực tuyến | <https://iamduonq.id.vn> |



Kiểm tra trạng thái container:

```bash
docker compose ps
docker compose logs backend
```

Nếu cổng 8080 bị chiếm, có thể đổi cổng bằng biến `FRONTEND_PORT` trong Git Bash:

```bash
FRONTEND_PORT=8081 docker compose up --build
```

Mở <http://localhost:8081>. Các luồng xác thực qua email cần URL chuyển hướng tương ứng được Supabase cho phép.

Dừng chương trình:

```bash
docker compose down
```

Lệnh này không xóa dữ liệu Supabase Cloud.


### 5. Tài khoản dùng thử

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

| Loại tài khoản | Email đăng nhập | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | hoduong122007@gmail.com | duong#07 |

Thông tin tài khoản demo được cung cấp riêng cho giảng viên. Không công khai mật khẩu cá nhân hoặc tài khoản quản trị trên repository.

## Thành viên

Mã SV | Họ Và Tên | GitHub | Email commit | Vai trò | 

| 25S1020053 | Nguyễn Đăng Khánh | NguyenDangKhanh-Lang | kurumiftchloe@gmail.com | thành viên  — cơ sở dữ liệu |
| 25S1020036 | Hồ Sỹ Hiếu | hosyhieu | hosyhieu22022007@gmail.com | thành viên — tích hợp backend và triển khai |
| 25S1020028 | Đào Hoàng Hải | hai20007 | daoh27706@gmail.com | thành viên — quản trị nội dung |
| 25S1020072 | Nguyễn Phương Nam | pnam432007-beep | pnam432007@gmail.com | thành viên — API yêu thích và lịch sử đọc, kiểm thử |
| 25S1020075 | Lê Thị Nhi | nhile08 | nhile24cp@gmail.com | thành viên — chi tiết truyện, chương và trình đọc |
| 25S1020104 | Nguyễn Đắc Thông | thongdocthan404 | thongviptom1@gmail.com | thành viên — xác thực và tài khoản |
| 25S1020022 | Hồ Đại Dương | hodaiduong & daiho007 | hoduong122007@gmail.com | Nhóm Trưởng — trang chủ, tích hợp giao diện và hỗ trợ triển khai |



## Phân công và đóng góp

| Mã SV | Họ tên | Công việc phụ trách | Đóng góp (%) |
| --- | --- | --- | ---: |
| 25S1020053 | Nguyễn Đăng Khánh | Cập nhật backend và cơ sở dữ liệu; chuyển từ SQLite sang Supabase; chuẩn hóa schema; xây dựng dữ liệu mẫu và bổ sung ảnh bìa. Minh chứng: [#11][pr11], [#17][pr17], [#25][pr25], [#50][pr50], [#54][pr54], [#69][pr69], [#83][pr83] | 100% |
| 25S1020036 | Hồ Sỹ Hiếu | Tích hợp Flask–Supabase; xây dựng API tài khoản, phân quyền admin và thao tác chương truyện; cấu hình Render, proxy Cloudflare, phiên làm việc; xử lý health check, bình luận, ảnh bìa và hoàn thiện kiểm thử. Minh chứng: [#27][pr27], [#38][pr38], [#41][pr41], [#65][pr65], [#68][pr68], [#73][pr73], [#74][pr74], [#85][pr85], [#93][pr93], [#98][pr98] | 100% |
| 25S1020028 | Đào Hoàng Hải | Xây dựng giao diện quản trị truyện và chương; cập nhật quản lý bình luận; chuyển Admin sang HTML/JavaScript, Flask và Supabase; hỗ trợ xử lý thiếu hồ sơ, lỗi API và lọc truyện. Minh chứng: [#28][pr28], [#31][pr31], [#33][pr33], [#37][pr37], [#59][pr59], [#80][pr80], [#81][pr81], [#82][pr82] | 95% |
| 25S1020072 | Nguyễn Phương Nam | Xây dựng API yêu thích và lịch sử đọc; loại bỏ API trùng lặp; chỉnh sửa API đọc truyện để tích hợp với thư viện; kiểm thử và sửa lỗi lưu lịch sử. Minh chứng: [#48][pr48], [#51][pr51], [#56][pr56], [#64][pr64], [#70][pr70] | 90% |
| 25S1020075 | Lê Thị Nhi | Xây dựng trang chi tiết, giao diện đọc truyện; đồng bộ thư viện và trình đọc; bổ sung bình luận cá nhân, cải thiện trải nghiệm đọc và sửa lỗi hiển thị logo. Minh chứng: [#5][pr5], [#29][pr29], [#58][pr58], [#60][pr60], [#61][pr61], [#62][pr62] | 100% |
| 25S1020104 | Nguyễn Đắc Thông | Xây dựng đăng ký, đăng nhập, đăng xuất, quên mật khẩu, hồ sơ; tích hợp Flask và Supabase Auth, xác nhận email, khôi phục mật khẩu và quản lý phiên; bổ sung kiểm thử xác thực và sửa chuyển tiếp API. Minh chứng: [#3][pr3], [#8][pr8], [#10][pr10], [#13][pr13], [#16][pr16], [#20][pr20], [#43][pr43], [#53][pr53], [#55][pr55], [#88][pr88], [#89][pr89] | 100% |
| 25S1020022 | Hồ Đại Dương | Xây dựng danh sách truyện, tìm kiếm, lọc thể loại; kết nối API Flask–Supabase; đồng bộ đăng nhập, trang cá nhân, thư viện, chi tiết truyện và đọc tiếp; xử lý loading, URL, cache; triển khai Cloudflare, sửa lỗi backend và chuẩn hóa tài liệu/thông tin commit. Minh chứng: [#1][pr1], [#18][pr18], [#22][pr22], [#30][pr30], [#35][pr35], [#52][pr52], [#66][pr66], [#76][pr76], [#86][pr86], [#95][pr95], [#97][pr97] | 100% |

<!-- Đóng góp (%) là mức đánh giá tương đối của nhóm: người đóng góp nhiều nhất = 100, những người khác là số nguyên theo tỷ lệ so với người đó. Chưa có mức đánh giá thống nhất nên giữ trống để cả 7 thành viên xác nhận. Nếu nhóm thống nhất lấy số commit thường làm một chỉ báo tham khảo, số quy đổi là: Khánh 32; Hiếu 100; Hải 29; Nam 15; Nhi 22; Thông 95; Dương 63. Không mặc định số commit là mức đóng góp thực tế. -->

Nhóm đánh giá đóng góp dựa trên công việc đã thực hiện, chất lượng kết quả và minh chứng trên GitHub/Jira. Mọi lần sửa mục **Phân công và đóng góp** phải thông qua một Pull Request và tất cả 7 thành viên bấm Approve; chỉ merge sau khi đáp ứng quy định của giảng viên. Điểm đóng góp chưa được nhóm thống nhất nên để trống trong bản này.

## Thông tin bổ sung

### Tầm nhìn và chức năng sản phẩm

**Dành cho** những người yêu thích đọc truyện trực tuyến, đặc biệt là học sinh, sinh viên và những độc giả có nhu cầu giải trí trong thời gian rảnh. **ZeroChapter** là một **nền tảng đọc truyện trực tuyến** giúp người dùng dễ dàng khám phá, theo dõi và thưởng thức những câu chuyện yêu thích thông qua một giao diện thân thiện, dễ sử dụng. **Không giống như** việc tìm kiếm và đọc truyện từ nhiều nguồn riêng lẻ, **sản phẩm của chúng tôi** tập trung các chức năng tìm kiếm, đọc truyện, quản lý thư viện cá nhân và tương tác độc giả trên cùng một hệ thống.

| Phân hệ | Chức năng |
| --- | --- |
| Trang chủ | Danh sách truyện, tìm kiếm theo tên hoặc tác giả, lọc thể loại |
| Đọc truyện | Thông tin truyện, danh sách chương, nội dung chữ/ảnh, chuyển chương, tùy chỉnh giao diện |
| Tài khoản | Đăng ký, đăng nhập, đăng xuất, khôi phục mật khẩu, hồ sơ cá nhân |
| Thư viện | Lưu truyện yêu thích, lịch sử đọc, đọc tiếp |
| Tương tác | Bình luận và phân quyền xóa bình luận |
| Quản trị | Quản lý truyện, chương, thể loại, tác giả, thành viên và nhật ký quản trị |


Tài liệu API: [API.md](API.md). Hướng dẫn xác thực: [backend/TV3.md](backend/TV3.md).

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


### Mục tiêu dự án

- Xây dựng một website đọc truyện trực tuyến có giao diện thân thiện và dễ sử dụng.
- Hoàn thiện các chức năng cơ bản dành cho độc giả và quản trị viên.
- Thiết kế cơ sở dữ liệu đảm bảo lưu trữ và quản lý thông tin hiệu quả.
- Áp dụng quy trình phát triển phần mềm và quản lý mã nguồn bằng Git/GitHub.
- Tăng cường khả năng làm việc nhóm, phân chia nhiệm vụ và phối hợp phát triển sản phẩm.

### Kết quả dự kiến

- Website ZeroChapter với các chức năng đọc truyện trực tuyến cơ bản.
- Hệ thống đăng ký, đăng nhập và quản lý tài khoản.
- Các chức năng tìm kiếm, phân loại, đọc và lưu truyện.
- Cơ sở dữ liệu quản lý truyện, chương truyện và thông tin người dùng.
- Giao diện quản trị dành cho Admin.
- Mã nguồn và tài liệu dự án được lưu trữ trên GitHub.

### Cấu trúc dự án

```text
.
├── frontend/
│   ├── index.html          # Điều hướng tới trang chủ
│   ├── giaodien/           # Trang chủ và danh sách truyện
│   ├── chitiettruyen/      # Trình đọc truyện
│   ├── login/              # Xác thực tài khoản
│   ├── trang-ca-nhan/      # Hồ sơ và thư viện cá nhân
│   └── admin/              # Giao diện quản trị
├── backend/
│   ├── app.py              # Khởi tạo Flask và đăng ký blueprint
│   ├── routes/             # Các API nghiệp vụ
│   ├── database/           # Kết nối và script cơ sở dữ liệu
│   ├── tests/              # Kiểm thử pytest
│   ├── requirements.txt
│   └── Dockerfile
├── supabase/migrations/    # Migration PostgreSQL
├── cloudflare/             # Worker phục vụ frontend và chuyển tiếp API
├── docker/nginx.conf       # Cấu hình Nginx và reverse proxy
├── docker-compose.yml
├── render.yaml
└── API.md
```

### Minh chứng lịch sử GitHub

Tại commit `b7fc7519b13083b9f5d64f06bb82174adc8647c6`, lịch sử `main` có 260 commit (146 commit thường và 114 merge commit), 98 PR đã tạo và 95 PR đã merge (94 PR vào `main`, một PR vào nhánh review). Số lượng commit không đồng nhất với mức đóng góp thực tế. Riêng Hồ Đại Dương có 26 commit thường và 44 merge commit khi gộp các danh tính commit đã đối chiếu; 23 commit thường mang email mẫu chưa được liên kết với GitHub. Có 12 commit ghi đồng tác giả AI (11 Claude, 1 Copilot), đã nằm trong thống kê tác giả chính, không tính như thành viên riêng.

Minh chứng: [lịch sử commit][commits], [Pull Request][pulls], [Contributors][contributors].

### Kiểm thử

#### Kiểm tra nhanh sau khi chạy Docker

```bash
curl -i http://localhost:8080/api/live
curl -i http://localhost:8080/api/health
curl -i http://localhost:8080/api/genres
curl -i http://localhost:8080/api/stories
```

Kết quả mong đợi: HTTP 200; `/api/live` trả `status: ok`, `/api/health` trả `status: success`; danh mục thể loại và truyện trả dữ liệu JSON.

#### Kiểm thử tự động

Cài Python 3.12 và Node.js 22 nếu chưa có. Tại thư mục gốc:

```bash
python -m pip install -r backend/requirements.txt pytest
npm test
npm run build
```

Kiểm thử backend (từ thư mục gốc):

```bash
cd backend
python -m unittest test_auth -v
python -m pytest tests/ -v
```

Các bộ kiểm thử này sử dụng dữ liệu/phản hồi giả lập ở những kịch bản được thiết kế tương ứng. Kết quả kiểm thử tự động không thay thế việc kiểm tra luồng người dùng trên website thật.

#### Kịch bản nghiệm thu thủ công

| Mã | Kịch bản | Kết quả mong đợi | Kết quả thực tế |
| --- | --- | --- | --- |
| TC01 | Mở trang chủ | Hiển thị danh sách truyện và ảnh bìa | |
| TC02 | Tìm kiếm, lọc thể loại | Danh sách phù hợp điều kiện lọc | |
| TC03 | Mở truyện, chuyển chương | Nội dung chương hiển thị đúng | |
| TC04 | Đăng nhập đúng/sai mật khẩu | Xác thực đúng, từ chối thông tin sai | |
| TC05 | Thêm/xóa yêu thích | Thư viện cập nhật theo tài khoản | |
| TC06 | Đọc tiếp | Mở lại vị trí đọc đã lưu | |
| TC07 | Bình luận, xóa bình luận | Đúng quyền chủ bình luận/quản trị viên | |
| TC08 | Đăng xuất | Phiên người dùng được xóa | |
| TC09 | Đăng ký, quên mật khẩu | Luồng xác thực email hoạt động | |
| TC10 | Quản trị truyện và tài khoản | Đúng quyền và nghiệp vụ | |

#### Kết quả kiểm tra đã xác minh

| Hạng mục | Kết quả kiểm tra |
| --- | --- |
| PostgreSQL | 17.12 |
| Đọc dữ liệu bằng role `anon` | Đọc được 32 truyện, 96 chương, 40 thể loại và 96 trang nội dung |
| GitHub Pages | Workflow [51965976803][pagesrun] thành công tại commit đối chiếu |
| Chạy Docker thực tế | |
| Chạy bộ kiểm thử tự động | |
| Kiểm thử website production và các chức năng người dùng | |

Chi tiết phạm vi kiểm tra: [TEST-RESULTS.md](TEST-RESULTS.md). Các ô trống là hạng mục chưa xác minh, không phải kết quả đạt.

### Quản lý mã nguồn và triển khai

Nhóm sử dụng Jira để theo dõi công việc theo Kanban (Product Backlog, To Do, In Progress, Done) và Feature Branch Workflow trên GitHub. Nhánh `main` được bảo vệ bằng Ruleset; thay đổi mới được đưa vào `main` thông qua Pull Request, không push trực tiếp. Lịch sử commit và Pull Request được giữ nguyên để đối chiếu quá trình phát triển.

- [Lịch sử Pull Request](https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pulls?q=is%3Apr)
- [Lịch sử commit](https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/commits/main/)
- [GitHub Actions](https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/actions)

**Kiến trúc triển khai:**

```text
Cục bộ:      Trình duyệt → Nginx :8080 → Flask/Gunicorn :5000 → Supabase
Trực tuyến:  Trình duyệt → Cloudflare Workers → Flask trên Render → Supabase
```

- Website: <https://iamduonq.id.vn>
- Backend Render: <https://zero-chapter-flask.onrender.com>
- Cấu hình triển khai: [cloudflare/worker.js](cloudflare/worker.js), [render.yaml](render.yaml).


[pr1]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/1
[pr3]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/3
[pr5]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/5
[pr8]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/8
[pr10]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/10
[pr11]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/11
[pr13]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/13
[pr16]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/16
[pr17]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/17
[pr18]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/18
[pr20]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/20
[pr22]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/22
[pr25]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/25
[pr27]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/27
[pr28]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/28
[pr29]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/29
[pr30]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/30
[pr31]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/31
[pr33]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/33
[pr35]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/35
[pr37]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/37
[pr38]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/38
[pr41]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/41
[pr43]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/43
[pr48]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/48
[pr50]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/50
[pr51]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/51
[pr52]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/52
[pr53]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/53
[pr54]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/54
[pr55]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/55
[pr56]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/56
[pr58]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/58
[pr59]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/59
[pr60]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/60
[pr61]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/61
[pr62]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/62
[pr64]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/64
[pr65]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/65
[pr66]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/66
[pr68]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/68
[pr69]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/69
[pr70]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/70
[pr73]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/73
[pr74]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/74
[pr76]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/76
[pr80]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/80
[pr81]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/81
[pr82]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/82
[pr83]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/83
[pr85]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/85
[pr86]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/86
[pr88]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/88
[pr89]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/89
[pr93]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/93
[pr95]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/95
[pr97]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/97
[pr98]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pull/98
[commits]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/commits/main/
[pulls]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/pulls?q=is%3Apr
[contributors]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/graphs/contributors
[pagesrun]: https://github.com/hodaiduong/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER/actions/runs/51965976803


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


