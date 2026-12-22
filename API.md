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

## Quản trị

Express trong web-doc-truyen chạy độc lập với phiên demo và kho dữ liệu riêng. Không dùng đăng nhập demo làm tài khoản quản trị thật. Những thao tác ghi dưới đây chỉ có trên Express và vẫn cần quyền tương ứng.

| Chức năng | Đường dẫn |
|---|---|
| Danh mục | GET /catalog, POST /catalog/:type |
| Truyện | POST /stories, PUT hoặc DELETE /stories/:id |
| Chương | POST /stories/:storyId/chapters, PUT hoặc DELETE /chapters/:id |
| Nhập và sắp xếp chương | POST /stories/:storyId/chapters/bulk hoặc /reorder dưới cùng đường dẫn chapters |
| Thành viên | GET /members, PATCH /members/:id/status |
| Bình luận | GET hoặc POST /comments, DELETE /comments/:id |
| Nhập truyện | POST /import-stories, POST /crawl |

## Kiểm thử

- Trong backend chạy `python -m unittest test_auth` (giả lập Supabase) và `node --test test_session.mjs`.
- Trong cloudflare chạy `npm ci`, `npm run db:local` và `npm run dev`. Mở terminal thứ hai cùng thư mục chạy `npm test`. Chỉ dùng D1 cục bộ.
- Trong web-doc-truyen chạy `npm ci` rồi `npm test`.

## Flask – Tìm kiếm và quản trị

- GET `/stories/search?keyword=...` trả về mảng truyện đã xuất bản theo tên, cùng định dạng với GET `/stories`.
- GET `/stories/:storyId/chapters/:chapterId` trả nội dung như GET `/chapters/:chapterId`, kèm kiểm tra chương thuộc truyện.
- GET `/auth/admin-check` yêu cầu Bearer token của Admin đang hoạt động. Trả 401 nếu thiếu phiên, 403 nếu bị khóa hoặc thiếu quyền.
- POST `/admin/stories` và POST `/stories` cùng yêu cầu quyền Admin. Gửi `title` và `slug`, có thể thêm `description`, `cover_path`, `visibility` (draft, published, hidden) và `story_status` (ongoing, completed, paused). Mặc định là draft và ongoing. Máy chủ tự gán người tạo. Thành công trả 201 với `data` chứa mảng truyện vừa tạo, sai dữ liệu trả 400, trùng slug trả 409.
