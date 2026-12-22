# ZERO-CHAPTER Backend API

## Khởi động

```powershell
npm start
```

Server mặc định chạy tại `http://localhost:3000`.

## Dữ liệu

- Backend lưu dữ liệu trong `data/backend-data.json`.
- Có thể đổi thư mục bằng `DATA_DIR`.
- Có thể chỉ định file bằng `DATA_FILE`.
- File được ghi nguyên tử để tránh làm hỏng dữ liệu khi dừng server.
- Chế độ test không ghi dữ liệu ra đĩa.

## Xác thực

Frontend gửi cookie cùng request bằng `credentials: "include"`.

| Phương thức | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/auth/register` | Đăng ký thành viên |
| POST | `/api/auth/login` | Đăng nhập thành viên |
| POST | `/api/auth/demo-login` | Đăng nhập tài khoản demo |
| GET | `/api/auth/me` | Lấy tài khoản hiện tại |
| PATCH | `/api/auth/me` | Cập nhật hồ sơ thành viên |
| POST | `/api/auth/logout` | Đăng xuất |

Ví dụ đăng nhập:

```javascript
const response = await fetch('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify({
    username: 'minhthu_88',
    password: '123456'
  })
});
const result = await response.json();
```

## API công khai

| Phương thức | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/health` | Kiểm tra trạng thái backend |
| GET | `/api/docs` | Danh sách endpoint |
| GET | `/api/stories` | Danh sách truyện |
| GET | `/api/stories/:storyId` | Chi tiết truyện |
| GET | `/api/stories/:storyId/chapters` | Danh sách chương |
| GET | `/api/chapters/:chapterId` | Nội dung chương |
| GET | `/api/public/config` | Banner, quảng cáo, SEO và cấu hình công khai |
| GET | `/api/comments` | Danh sách bình luận |

`GET /api/stories` hỗ trợ các query `q`, `genre`, `status` và `sort` để tìm kiếm, lọc và sắp xếp danh sách.

## API thành viên

| Phương thức | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/favorites` | Lấy danh sách ID truyện yêu thích |
| POST | `/api/favorites` | Thêm truyện yêu thích (`{ "storyId": 1 }`) |
| DELETE | `/api/favorites/:storyId` | Xóa truyện yêu thích |
| GET | `/api/history` | Xem lịch sử đọc |
| PUT | `/api/history` | Cập nhật chương đọc gần nhất (`{ "storyId": 1, "chapterId": 101 }`) |
| DELETE | `/api/history/:storyId` | Xóa lịch sử đọc của truyện |
| POST | `/api/comments` | Gửi bình luận |
| POST | `/api/reports` | Gửi báo lỗi |
| GET | `/api/notifications/me` | Xem thông báo của tài khoản |

Các endpoint thành viên yêu cầu đăng nhập và dùng cookie phiên.

## API quản trị

Các endpoint quản trị yêu cầu cookie phiên đăng nhập và vai trò phù hợp.

| Nhóm | Endpoint mẫu |
|---|---|
| Thành viên | `/api/members`, `/api/members/:id/status` |
| Bình luận | `/api/comments/:id`, `/api/comments/bulk` |
| Báo lỗi | `/api/reports`, `/api/reports/:id` |
| Thông báo | `/api/notifications`, `/api/notifications/:id/status` |
| Thống kê | `/api/analytics` |
| Tài chính | `/api/finance`, `/api/finance/coin-adjustment`, `/api/finance/settings` |
| Hệ thống | `/api/system`, `/api/system/settings`, `/api/system/seo` |
| Banner/quảng cáo | `/api/system/banners`, `/api/system/ads` |

## Định dạng phản hồi

Thành công thường có `success: true` và dữ liệu trong `data`. Lỗi trả JSON:

```json
{
  "success": false,
  "message": "Mô tả lỗi"
}
```
