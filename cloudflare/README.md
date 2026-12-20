# ZeroChapter trên Cloudflare Workers + D1

Thư mục cloudflare/ nằm ngang hàng với frontend/. Worker phục vụ trực tiếp frontend/ và /api trên cùng một tên miền. Backend Flask vẫn có thể chạy riêng ở cổng 5050. Mỗi bản dùng một cơ sở dữ liệu riêng.

## 1. Thử trên máy Windows

Cài Node.js 24 LTS kèm npm từ https://nodejs.org/ rồi mở lại Git Bash. Nếu dùng ZIP, giải nén và mở Git Bash trong thư mục chứa frontend/ và cloudflare/, bỏ qua dòng cd đầu tiên.

```bash
cd ~/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER
cd cloudflare
node -v
npm -v
npm ci
npm run db:local
npm run dev
```

Mở http://127.0.0.1:8787/ và đăng ký tài khoản mới. Nếu cổng 8787 đang chạy bản kiểm tra, có thể dùng ngay hoặc dừng tiến trình cũ trước khi chạy lại. Ctrl+C để dừng. Mở cửa sổ Git Bash thứ hai trong cloudflare/ và chạy npm test để kiểm thử API. Mỗi lần kiểm tra tạo một tài khoản ngẫu nhiên ở D1 local.

## 2. Tạo D1 trên Cloudflare

Tạo tài khoản tại https://dash.cloudflare.com/ và xác minh email. Trong Workers & Pages, hoàn tất thiết lập tên miền phụ workers.dev nếu được hỏi. Trong mục Storage & databases → D1 SQL Database, chọn Create Database. Tạo cơ sở dữ liệu **mới, trống** tên zerochapter-db, dùng vị trí tự động. Sao chép Database ID.

Trong cloudflare/wrangler.jsonc thay chuỗi 00000000-0000-0000-0000-000000000000 bằng Database ID vừa tạo. Giữ binding DB. Nếu đổi tên database, sửa cả database_name. Nếu đã có Worker tên zerochapter, chọn tên Worker mới trong trường name để tránh ghi đè.

## 3. Đưa bản đầu tiên lên mạng

Trong Git Bash ở thư mục cloudflare/, chạy từng lệnh. Đồng ý đăng nhập trên trình duyệt và kiểm tra tài khoản ở bước whoami.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler d1 list
npm run db:remote
npm run deploy
```

Đối chiếu ID và tên D1 trước khi xác nhận db:remote. Lệnh đó áp dụng hai migration tạo bảng và nạp 8 truyện, 16 chương. Không nhập tài khoản Flask. Không dùng trên DB đã có dữ liệu. Các lần sau chỉ chạy db:remote khi có migration mới, trước khi phát hành code cần bảng mới. Không sửa migration đã áp dụng. Nếu cần thêm truyện hoặc chương, tạo migration tiếp theo và cập nhật updatedAt của truyện liên quan.

Mở địa chỉ workers.dev Wrangler in ra. Kiểm tra /api/health và /api/stories, đăng ký, đăng nhập, thả tim, đổi tên, đọc chương và đăng xuất. D1 online không dùng chung dữ liệu D1 local. Các tài khoản tạo ở localhost không đăng nhập được trên workers.dev.

## 4. Lưu bản đã kiểm tra lên GitHub

Nếu đang dùng repo trên máy này, kiểm tra git status trước khi tạo nhánh. Các tệp frontend đang có sửa đổi từ bản Flask trước. Nhóm cần đưa các thay đổi giao diện đó vào cùng PR để bản trên GitHub giống bản đang chạy. Không đưa database SQLite, phiên đăng nhập, file .env, .dev.vars, token hoặc thư mục .wrangler vào Git.

```bash
cd ~/NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER
git status -sb
git switch -c demo/cloudflare-d1
git add cloudflare
git add frontend/giaodien/{brand.css,index.html,script.js} frontend/login/auth.js
git add frontend/chitiettruyen/reader.{css,html} frontend/trang-ca-nhan/{profile.js,trangcanhan.html}
git diff --cached --stat
git diff --cached
git commit -m "Add ZeroChapter Worker and D1 with shared frontend"
git push -u origin demo/cloudflare-d1
```

Chỉ commit sau khi xem danh sách file. Các lệnh này để riêng phần sửa Flask tại máy. Tạo Pull Request từ demo/cloudflare-d1 vào main để nhóm xem và merge. GitHub Pages cũ vẫn là bản tĩnh, dùng link workers.dev để truy cập API thật.

## 5. Tự triển khai khi merge vào main

Sau khi main có cloudflare/ và frontend/, vào Workers & Pages → chọn Worker vừa deploy → Settings → Build → kết nối kho GitHub. Cấp quyền cho đúng repo NHAPMON_CNPM_NHOM-8_ZERO-CHAPTER. Nếu không thấy repo, chủ repo cần cấp quyền ứng dụng Cloudflare trên GitHub.

| Trường | Giá trị |
| --- | --- |
| Production branch | main |
| Root directory | cloudflare |
| Build command | Để trống nếu Cloudflare tự cài gói, nếu cần dùng npm ci |
| Deploy command | npx wrangler deploy |
| Node version | 24 |
| Watch paths | Giữ mặc định theo dõi toàn repo để nhận thay đổi cả frontend/ |
| Preview branches | Tắt để các nhánh thử không ghi vào D1 dùng chung |

Tên Worker phải khớp name trong wrangler.jsonc. Kiểm tra log lần build đầu. Nếu main có migration mới, chủ động chạy npm run db:remote từ bản code đã cập nhật. Không chạy lại seed thủ công mỗi lần push.

## Phạm vi và lỗi thường gặp

- Chỉ frontend/ được dùng làm tài nguyên tĩnh. Không đặt dữ liệu riêng tư trong đó.
- API hỗ trợ đăng ký, đăng nhập, đăng xuất, hồ sơ, đổi mật khẩu, yêu thích, thể loại, truyện và chương. Phiên tối đa 7 ngày. Đăng xuất hủy phiên hiện tại. Đổi mật khẩu hủy phiên khác.
- VIP, gửi email khôi phục, các mục phụ và đồng bộ lịch sử đọc chưa có API hoàn chỉnh từ bản Flask. D1 có bảng lịch sử nhưng bản này chưa ghi lịch sử tự động.
- Lỗi no such table thường do chưa chạy migration đúng môi trường. Kiểm tra DB trong Settings → Bindings và đúng Database ID.
- Bản này dùng scrypt để xử lý mật khẩu. Gói Workers Free giới hạn 10 ms CPU mỗi yêu cầu. Kiểm tra Workers Logs khi đăng ký, đăng nhập và đổi mật khẩu. Nếu gặp lỗi 1102 do CPU, cân nhắc dịch vụ xác thực quản lý sẵn hoặc gói có ngân sách CPU phù hợp. Không giảm độ mạnh bảo vệ mật khẩu. Trước khi mở đăng ký công khai, bổ sung giới hạn tần suất và chống bot.
- Tài liệu [D1](https://developers.cloudflare.com/d1/get-started/), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [giới hạn Workers](https://developers.cloudflare.com/workers/platform/limits/).

