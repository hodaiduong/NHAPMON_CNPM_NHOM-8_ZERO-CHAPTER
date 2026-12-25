# ZeroChapter · API chung

Mọi đường dẫn dưới đây bắt đầu bằng `/api`. Gửi JSON với `Content-Type: application/json`. Các trang độc giả dùng `zcSession.api(path, method, body)` trong [session.js](frontend/login/session.js), ví dụ `await zcSession.api('favorites', 'POST', {storyId: 7})`. Không gửi userId để chọn tài khoản.

## Kho truyện và trình đọc

Các máy chủ Flask, Worker và Express trả mảng trực tiếp cho danh sách, đối tượng cho chi tiết. Client cũ của Flask cần bỏ bước lấy `response.data`. Không ghép ID từ hai cơ sở dữ liệu khác nhau.

| GET | Kết quả |
|---|---|
| `/genres` hoặc `/stories/genres` | Mảng thể loại gồm id, name |
| `/stories` | Mảng truyện |
| `/stories/genre/:genreId` | Mảng truyện có thể loại đã chọn |
| `/stories/:storyId` | Một truyện |
| `/stories/:storyId/chapters` | Mảng chương gồm id, storyId, number, title |
| `/chapters/:chapterId` | items theo thứ tự trang, kèm text và pages cho client cũ |

Truyện gồm id, title, description, cover, authors và genres (mảng chuỗi), status, totalChapters, createdAt, updatedAt. Mỗi phần tử items có page_number bắt đầu từ 1, page_type là text hoặc image và content là nội dung hoặc URL. Ưu tiên items để giữ đúng thứ tự chữ và ảnh.

## Tài khoản, yêu thích, đọc tiếp

Flask dùng Supabase Bearer token. Worker dùng cookie HttpOnly cùng origin. Đọc tài khoản từ trường user. ID tài khoản có thể là UUID hoặc số. Đọc mã HTTP trước khi xử lý JSON. Phản hồi 204 không có body.

| Phương thức | Đường dẫn | Dữ liệu gửi hoặc kết quả |
|---|---|---|
| GET | /health | Trạng thái dịch vụ |
| POST | /auth/register | name, email, password → 201. Nếu confirmation_required thì xác nhận email trước khi đăng nhập |
| POST | /auth/login | email, password → user và thông tin phiên theo máy chủ |
| GET | /auth/me hoặc /profile | Tài khoản hiện tại |
| PUT | /profile | name → user |
| PUT | /profile/password | oldPassword, password → 204 |
| POST | /auth/logout | 204 |
| GET | /favorites | Mảng ID truyện |
| POST | /favorites | storyId → 204 |
| DELETE | /favorites/:storyId | 204 |
| GET | /history | Mảng gồm storyId, chapterId, pageNumber, lastReadAt, title, chapterNumber |
| PUT | /history | storyId, chapterId, pageNumber → 204. Một vị trí gần nhất cho mỗi truyện và tài khoản |
| DELETE | /history/:storyId | Xóa lịch sử của một truyện → 204 |
| DELETE | /history | Xóa toàn bộ lịch sử của tài khoản → 204 |


Flask lưu tới trang. D1 lưu tới chương, trả pageNumber bằng 1. Riêng Flask hỗ trợ POST /auth/refresh (refresh_token), /auth/forgot-password (email, trả 202 kèm verifier PKCE) và /auth/reset-password (code từ liên kết email, verifier của trình duyệt yêu cầu, password mới). Worker trả 501 cho ba đường dẫn này. Xem [cấu hình Supabase](backend/TV3.md).

## Quản trị (Python Flask + Supabase PostgreSQL)

Mọi API quản trị chạy trực tiếp trên backend Python Flask (`backend/routes/admin.py`), sử dụng Bearer JWT của tài khoản có `role = 'admin'` và `account_status = 'active'` trong bảng `public.profiles` trên Supabase (tuân thủ RLS). Giao diện quản trị nằm tại `frontend/admin/admin.html` (đường dẫn `/admin` trên Cloudflare).

Thiếu phiên trả `401`, bị khóa hoặc không phải admin trả `403`, sai dữ liệu trả `400`, trùng slug/tên/số chương hoặc vướng khóa ngoại trả `409`.

| Chức năng | Đường dẫn |
|---|---|
| Kiểm tra quyền | `GET /auth/admin-check` |
| Tổng quan | `GET /admin/overview` |
| Truyện | `GET /admin/stories`, `GET /admin/stories/:id`, `POST /admin/stories` (hoặc `POST /stories`), `PUT /admin/stories/:id`, `DELETE /admin/stories/:id` |
| Chương | `GET /admin/stories/:storyId/chapters`, `GET /admin/chapters/:id`, `POST /admin/stories/:storyId/chapters`, `POST /admin/stories/:storyId/chapters/bulk`, `PUT /admin/chapters/:id`, `DELETE /admin/chapters/:id` |
| Thể loại | `GET /admin/genres`, `POST /admin/genres`, `PUT /admin/genres/:id`, `DELETE /admin/genres/:id` |
| Tác giả | `GET /admin/authors`, `POST /admin/authors`, `PUT /admin/authors/:id`, `DELETE /admin/authors/:id` |
| Thành viên & quyền | `GET /admin/members`, `PATCH /admin/members/:uuid/status`, `PATCH /admin/members/:uuid/role` |
| Nhật ký | `GET /admin/logs` |

Khi tạo/sửa truyện, gửi `title`, `slug`, có thể kèm `description`, `cover_path`, `visibility` (`draft`, `published`, `hidden`), `story_status` (`ongoing`, `completed`, `paused`), `genre_ids` và `author_ids`. Máy chủ tự gán `created_by` và ghi nhật ký vào `admin_activity_logs`.

## Kiểm thử

- Trong `backend`: chạy `python -m unittest test_auth` và `pytest tests/` (giả lập Supabase).
- Từ thư mục gốc: chạy `npm test` (`node --test backend/test_session.mjs`) và `npm run build`.
- Trong `cloudflare`: chạy `npm ci`, `npm run db:local` và `npm run dev` (nếu kiểm thử D1 cục bộ riêng).

## Flask – Tìm kiếm công khai

- GET `/stories/search?keyword=...` trả về mảng truyện đã xuất bản theo tên, cùng định dạng với GET `/stories`.
- GET `/stories/:storyId/chapters/:chapterId` trả nội dung như GET `/chapters/:chapterId`, kèm kiểm tra chương thuộc truyện.
