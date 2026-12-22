# THUYẾT MINH CƠ SỞ DỮ LIỆU DỰ ÁN ZEROCHAPTER

## 1. Tổng quan về cơ sở dữ liệu

### 1.1. Giới thiệu

ZeroChapter là hệ thống đọc truyện chữ trực tuyến, cho phép người dùng tìm kiếm, theo dõi và đọc các tác phẩm được đăng tải trên nền tảng. Hệ thống hỗ trợ quản lý thông tin truyện, tác giả, thể loại, chương truyện và các hoạt động cá nhân của người dùng như lưu truyện yêu thích, ghi nhận lịch sử đọc.

Để đáp ứng những yêu cầu trên, cơ sở dữ liệu ZeroChapter được thiết kế theo mô hình cơ sở dữ liệu quan hệ và triển khai trên nền tảng Supabase (PostgreSQL).

### 1.2. Mục tiêu thiết kế

Cơ sở dữ liệu được xây dựng nhằm:

- Lưu trữ và quản lý tập trung thông tin người dùng, tác giả, thể loại, truyện và chương truyện.
- Tổ chức mối liên kết giữa truyện với tác giả và thể loại.
- Quản lý danh sách truyện yêu thích và lịch sử đọc riêng biệt của từng người dùng.
- Đảm bảo tính toàn vẹn dữ liệu thông qua khóa chính, khóa ngoại và các ràng buộc.
- Phân quyền truy cập dữ liệu giữa người đọc và quản trị viên.
- Hỗ trợ quản lý nội dung truyện chữ, trong đó mỗi chương lưu trữ trực tiếp nội dung văn bản.

### 1.3. Cấu trúc tổng thể

Cơ sở dữ liệu gồm 10 bảng:

1. `profiles`: Lưu thông tin hồ sơ người dùng.
2. `authors`: Lưu thông tin tác giả thông qua bút danh.
3. `genres`: Lưu thông tin thể loại truyện.
4. `stories`: Lưu thông tin các tác phẩm.
5. `chapters`: Lưu thông tin và nội dung của từng chương truyện.
6. `story_authors`: Liên kết truyện với tác giả.
7. `story_genres`: Liên kết truyện với thể loại.
8. `favorites`: Quản lý danh sách truyện yêu thích của người dùng.
9. `reading_history`: Lưu lịch sử đọc truyện của người dùng.
10. `admin_activity_logs`: Lưu nhật ký hoạt động của quản trị viên.

## 2. Các tập thực thể, thuộc tính và ý nghĩa

Trong cơ sở dữ liệu ZeroChapter, mỗi bảng đại diện cho một tập thực thể hoặc một tập liên kết giữa các thực thể. Các thuộc tính được sử dụng để mô tả đặc điểm và lưu trữ thông tin tương ứng.

### 2.1. Thực thể PROFILES – Hồ sơ người dùng

| Thuộc tính | Ý nghĩa |
|---|---|
| id | Mã định danh người dùng, liên kết với tài khoản xác thực |
| username | Tên đăng nhập của người dùng |
| display_name | Tên hiển thị |
| avatar_url | Đường dẫn ảnh đại diện |
| bio | Thông tin giới thiệu người dùng |
| role | Vai trò của người dùng: reader hoặc admin |
| account_status | Trạng thái tài khoản: active hoặc locked |
| created_at | Thời điểm tạo hồ sơ |
| updated_at | Thời điểm cập nhật hồ sơ |

Khóa chính: `id`.

### 2.2. Thực thể AUTHORS – Tác giả

| Thuộc tính | Ý nghĩa |
|---|---|
| id | Mã định danh tác giả |
| pen_name | Bút danh của tác giả |

Khóa chính: `id`.

Bút danh là thông tin nhận diện chính của tác giả trong hệ thống. ZeroChapter không yêu cầu tác giả công khai họ tên thật hoặc thông tin giới thiệu cá nhân. Việc sử dụng bút danh giúp hệ thống vẫn có thể liên kết các tác phẩm của cùng một tác giả mà không cần lưu trữ thông tin cá nhân không cần thiết.

### 2.3. Thực thể GENRES – Thể loại

| Thuộc tính | Ý nghĩa |
|---|---|
| id | Mã định danh thể loại |
| name | Tên thể loại |
| description | Mô tả thể loại |
| created_at | Thời điểm tạo thể loại |
| updated_at | Thời điểm cập nhật thể loại |

Khóa chính: `id`.

Thuộc tính `name` được đặt ràng buộc duy nhất nhằm tránh việc tạo nhiều thể loại có cùng tên.

### 2.4. Thực thể STORIES – Truyện

| Thuộc tính | Ý nghĩa |
|---|---|
| id | Mã định danh truyện |
| title | Tên truyện |
| slug | Đường dẫn định danh của truyện |
| description | Nội dung giới thiệu truyện |
| cover_path | Đường dẫn lưu ảnh bìa |
| story_status | Tình trạng sáng tác: ongoing, completed hoặc paused |
| visibility | Trạng thái hiển thị: draft, published hoặc hidden |
| created_by | Người dùng tạo truyện |
| created_at | Thời điểm tạo truyện |
| updated_at | Thời điểm cập nhật truyện |

Khóa chính: `id`.

Khóa ngoại: `created_by` tham chiếu đến `profiles(id)`.

Trong đó, `story_status` thể hiện tình trạng hoàn thành của tác phẩm, còn `visibility` thể hiện trạng thái hiển thị của truyện trên hệ thống.

Thuộc tính `cover_path` lưu đường dẫn ảnh bìa của truyện. Ảnh bìa được lưu trữ thông qua Supabase Storage, không lưu trực tiếp dữ liệu hình ảnh trong bảng.

### 2.5. Thực thể CHAPTERS – Chương truyện

| Thuộc tính | Ý nghĩa |
|---|---|
| id | Mã định danh chương truyện |
| story_id | Mã truyện chứa chương |
| chapter_number | Số thứ tự chương |
| content | Nội dung văn bản của chương truyện |
| visibility | Trạng thái hiển thị chương |
| published_at | Thời điểm xuất bản chương |
| created_at | Thời điểm tạo chương |
| updated_at | Thời điểm cập nhật chương |

Khóa chính: `id`.

Khóa ngoại: `story_id` tham chiếu đến `stories(id)`.

Một truyện có thể có nhiều chương, nhưng mỗi chương chỉ thuộc về một truyện. Thuộc tính `chapter_number` kết hợp với `story_id` được đặt ràng buộc duy nhất nhằm tránh trùng số chương trong cùng một truyện.

Thuộc tính `content` lưu toàn bộ nội dung văn bản của chương. Do ZeroChapter tập trung vào truyện chữ, nội dung không được chia thành các trang hoặc các phần hình ảnh riêng biệt.

### 2.6. Thực thể liên kết STORY_AUTHORS – Truyện và tác giả

| Thuộc tính | Ý nghĩa |
|---|---|
| story_id | Mã truyện |
| author_id | Mã tác giả |

Khóa chính: `(story_id, author_id)`.

Khóa ngoại:

- `story_id` tham chiếu đến `stories(id)`.
- `author_id` tham chiếu đến `authors(id)`.

Bảng này dùng để biểu diễn mối quan hệ nhiều – nhiều giữa truyện và tác giả. Một truyện có thể được sáng tác bởi nhiều tác giả, đồng thời một tác giả có thể tham gia sáng tác nhiều truyện.

### 2.7. Thực thể liên kết STORY_GENRES – Truyện và thể loại

| Thuộc tính | Ý nghĩa |
|---|---|
| story_id | Mã truyện |
| genre_id | Mã thể loại |

Khóa chính: `(story_id, genre_id)`.

Khóa ngoại:

- `story_id` tham chiếu đến `stories(id)`.
- `genre_id` tham chiếu đến `genres(id)`.

Bảng này dùng để biểu diễn mối quan hệ nhiều – nhiều giữa truyện và thể loại. Một truyện có thể thuộc nhiều thể loại khác nhau, đồng thời một thể loại có thể được sử dụng để phân loại nhiều truyện.

### 2.8. Thực thể FAVORITES – Danh sách yêu thích

| Thuộc tính | Ý nghĩa |
|---|---|
| user_id | Mã người dùng |
| story_id | Mã truyện được yêu thích |
| created_at | Thời điểm thêm truyện vào danh sách yêu thích |

Khóa chính: `(user_id, story_id)`.

Khóa ngoại:

- `user_id` tham chiếu đến `profiles(id)`.
- `story_id` tham chiếu đến `stories(id)`.

Bảng này lưu những truyện mà từng người dùng đánh dấu yêu thích. Một người dùng không thể thêm cùng một truyện nhiều lần vào danh sách của mình.

### 2.9. Thực thể READING_HISTORY – Lịch sử đọc

| Thuộc tính | Ý nghĩa |
|---|---|
| user_id | Mã người dùng |
| story_id | Mã truyện đã đọc |
| last_chapter_id | Mã chương được đọc gần nhất |
| last_read_at | Thời điểm đọc gần nhất |

Khóa chính: `(user_id, story_id)`.

Khóa ngoại:

- `user_id` tham chiếu đến `profiles(id)`.
- `story_id` tham chiếu đến `stories(id)`.
- `last_chapter_id` kết hợp với `story_id` tham chiếu đến cặp thuộc tính tương ứng trong bảng `chapters`, nhằm đảm bảo chương được ghi nhận thuộc đúng truyện.

Bảng này giúp hệ thống ghi nhận lịch sử đọc của từng người dùng và hỗ trợ người dùng tiếp tục theo dõi truyện đã đọc. Mỗi người dùng chỉ có một bản ghi lịch sử cho một truyện, trong đó hệ thống cập nhật chương được đọc gần nhất.

### 2.10. Thực thể ADMIN_ACTIVITY_LOGS – Nhật ký hoạt động quản trị

| Thuộc tính | Ý nghĩa |
|---|---|
| id | Mã định danh bản ghi nhật ký |
| admin_id | Mã quản trị viên thực hiện hoạt động |
| action | Hành động được thực hiện |
| entity_type | Loại đối tượng bị tác động |
| entity_id | Mã đối tượng bị tác động |
| details | Thông tin chi tiết về hoạt động, lưu dưới dạng JSONB |
| created_at | Thời điểm thực hiện hoạt động |

Khóa chính: `id`.

Khóa ngoại: `admin_id` tham chiếu đến `profiles(id)`.

Bảng này hỗ trợ theo dõi các hoạt động quản trị và phục vụ việc kiểm tra, giám sát hệ thống.

## 3. Các mối quan hệ giữa những tập thực thể

Dựa trên yêu cầu nghiệp vụ, cơ sở dữ liệu ZeroChapter xác định các mối quan hệ chính như sau:

| STT | Mối quan hệ | Bản số | Giải thích |
|---|---|---|---|
| 1 | PROFILES – STORIES | 1 – N | Một người dùng có thể tạo nhiều truyện; mỗi truyện được gắn với người tạo. |
| 2 | STORIES – CHAPTERS | 1 – N | Một truyện có nhiều chương; mỗi chương thuộc về một truyện. |
| 3 | STORIES – AUTHORS | N – N | Một truyện có thể có nhiều tác giả và một tác giả có thể tham gia nhiều truyện. |
| 4 | STORIES – GENRES | N – N | Một truyện có thể thuộc nhiều thể loại và một thể loại có thể áp dụng cho nhiều truyện. |
| 5 | PROFILES – FAVORITES | 1 – N | Một người dùng có thể có nhiều bản ghi yêu thích. |
| 6 | STORIES – FAVORITES | 1 – N | Một truyện có thể được nhiều người dùng yêu thích. |
| 7 | PROFILES – READING_HISTORY | 1 – N | Một người dùng có thể có nhiều bản ghi lịch sử đọc. |
| 8 | STORIES – READING_HISTORY | 1 – N | Một truyện có thể xuất hiện trong lịch sử đọc của nhiều người dùng. |
| 9 | CHAPTERS – READING_HISTORY | 1 – N | Một chương có thể được ghi nhận là chương đọc gần nhất trong lịch sử của nhiều người dùng. |
| 10 | PROFILES – ADMIN_ACTIVITY_LOGS | 1 – N | Một quản trị viên có thể tạo nhiều bản ghi nhật ký hoạt động. |

### Giải thích các quan hệ nhiều – nhiều

**Quan hệ giữa STORIES và AUTHORS**

Một truyện có thể được sáng tác bởi nhiều tác giả. Ngược lại, một tác giả có thể tham gia sáng tác nhiều truyện. Vì vậy, đây là quan hệ N – N và được tách thành bảng trung gian `story_authors`.

**Quan hệ giữa STORIES và GENRES**

Một truyện có thể được phân loại vào nhiều thể loại khác nhau. Đồng thời, một thể loại có thể được sử dụng để phân loại nhiều truyện. Vì vậy, đây cũng là quan hệ N – N và được triển khai thông qua bảng trung gian `story_genres`.

**Quan hệ giữa PROFILES và STORIES thông qua FAVORITES**

Một người dùng có thể yêu thích nhiều truyện và một truyện có thể được nhiều người dùng yêu thích. Đây là quan hệ N – N được triển khai bằng bảng `favorites`.

**Quan hệ giữa PROFILES và STORIES thông qua READING_HISTORY**

Một người dùng có thể đọc nhiều truyện và một truyện có thể được nhiều người dùng đọc. Đây là quan hệ N – N được triển khai bằng bảng `reading_history`. Bảng này còn lưu thông tin chương được đọc gần nhất để hỗ trợ chức năng tiếp tục đọc.

## 4. Các loại khóa được sử dụng

Trong cơ sở dữ liệu ZeroChapter, các loại khóa được sử dụng nhằm xác định duy nhất từng bản ghi và thiết lập mối liên kết giữa các bảng.

### 4.1. Khóa chính (Primary Key – PK)

Khóa chính là thuộc tính hoặc tập hợp thuộc tính dùng để xác định duy nhất mỗi bản ghi trong một bảng. Giá trị khóa chính không được trùng lặp và không được để trống.

Các khóa chính trong cơ sở dữ liệu:

- `profiles`: `id`.
- `authors`: `id`.
- `genres`: `id`.
- `stories`: `id`.
- `chapters`: `id`.
- `story_authors`: `(story_id, author_id)`.
- `story_genres`: `(story_id, genre_id)`.
- `favorites`: `(user_id, story_id)`.
- `reading_history`: `(user_id, story_id)`.
- `admin_activity_logs`: `id`.

Đối với các bảng trung gian, khóa chính được tạo từ nhiều thuộc tính, gọi là khóa chính ghép. Cách thiết kế này giúp ngăn chặn việc tạo các cặp liên kết trùng lặp.

### 4.2. Khóa ngoại (Foreign Key – FK)

Khóa ngoại là thuộc tính hoặc tập hợp thuộc tính trong một bảng dùng để tham chiếu đến khóa chính hoặc khóa duy nhất của bảng khác. Khóa ngoại giúp thiết lập mối quan hệ và đảm bảo tính toàn vẹn tham chiếu.

Các khóa ngoại tiêu biểu:

- `stories.created_by` → `profiles.id`.
- `chapters.story_id` → `stories.id`.
- `story_authors.story_id` → `stories.id`.
- `story_authors.author_id` → `authors.id`.
- `story_genres.story_id` → `stories.id`.
- `story_genres.genre_id` → `genres.id`.
- `favorites.user_id` → `profiles.id`.
- `favorites.story_id` → `stories.id`.
- `reading_history.user_id` → `profiles.id`.
- `reading_history.story_id` → `stories.id`.
- `admin_activity_logs.admin_id` → `profiles.id`.

Ngoài ra, `reading_history` sử dụng khóa ngoại kết hợp giữa `(last_chapter_id, story_id)` để đảm bảo chương được ghi nhận thuộc đúng truyện tương ứng.

### 4.3. Khóa duy nhất (Unique Key – UK)

Khóa duy nhất đảm bảo giá trị của một thuộc tính hoặc một nhóm thuộc tính không bị trùng lặp.

Một số ràng buộc duy nhất tiêu biểu:

- `profiles.username`: tên đăng nhập không trùng nhau.
- `authors.pen_name`: bút danh không trùng nhau.
- `genres.name`: tên thể loại không trùng nhau.
- `stories.slug`: đường dẫn định danh truyện không trùng nhau.
- `(chapters.story_id, chapters.chapter_number)`: số chương không trùng trong cùng một truyện.

### 4.4. Khóa ghép (Composite Key)

Khóa ghép là khóa được tạo thành từ hai hoặc nhiều thuộc tính. Trong ZeroChapter, khóa ghép được sử dụng chủ yếu ở những bảng biểu diễn quan hệ nhiều – nhiều và những bảng cần xác định một bản ghi bằng sự kết hợp của nhiều đối tượng.

Ví dụ:

- `story_authors`: `(story_id, author_id)`.
- `story_genres`: `(story_id, genre_id)`.
- `favorites`: `(user_id, story_id)`.
- `reading_history`: `(user_id, story_id)`.

## 5. Các ràng buộc toàn vẹn dữ liệu

Các ràng buộc toàn vẹn được thiết lập nhằm đảm bảo dữ liệu trong cơ sở dữ liệu luôn hợp lệ, nhất quán và phù hợp với các quy tắc nghiệp vụ của hệ thống.

### 5.1. Ràng buộc toàn vẹn miền giá trị

Ràng buộc miền giá trị quy định phạm vi giá trị hợp lệ mà một thuộc tính có thể nhận.

Một số ràng buộc tiêu biểu:

- `profiles.role` chỉ nhận các giá trị `reader` hoặc `admin`.
- `profiles.account_status` chỉ nhận các giá trị `active` hoặc `locked`.
- `stories.story_status` chỉ nhận các giá trị `ongoing`, `completed` hoặc `paused`.
- `stories.visibility` chỉ nhận các giá trị `draft`, `published` hoặc `hidden`.
- `chapters.chapter_number` phải là số nguyên dương.
- Các thuộc tính bắt buộc như tên truyện, bút danh và nội dung chương không được để trống.

### 5.2. Ràng buộc toàn vẹn thực thể

Ràng buộc toàn vẹn thực thể đảm bảo mỗi bản ghi trong bảng có thể được xác định duy nhất thông qua khóa chính.

Các khóa chính không được trùng lặp và không được nhận giá trị NULL. Đối với các bảng sử dụng khóa chính ghép, toàn bộ tổ hợp thuộc tính trong khóa phải xác định duy nhất một bản ghi.

### 5.3. Ràng buộc toàn vẹn tham chiếu

Ràng buộc toàn vẹn tham chiếu đảm bảo giá trị khóa ngoại phải tương ứng với một bản ghi hợp lệ ở bảng được tham chiếu.

Ví dụ:

- Một chương không thể thuộc về một truyện không tồn tại.
- Một bản ghi yêu thích không thể tham chiếu đến người dùng hoặc truyện không tồn tại.
- Một bản ghi liên kết tác giả không thể tham chiếu đến tác giả không tồn tại.
- Chương được ghi nhận trong lịch sử đọc phải thuộc về đúng truyện tương ứng.

Các ràng buộc này giúp hạn chế tình trạng dữ liệu mồ côi và đảm bảo tính nhất quán giữa các bảng.

### 5.4. Ràng buộc toàn vẹn theo nghiệp vụ

Ngoài các ràng buộc về khóa và miền giá trị, hệ thống còn cần đảm bảo một số quy tắc nghiệp vụ:

- Mỗi truyện không được có hai chương trùng số thứ tự.
- Một người dùng không thể thêm cùng một truyện nhiều lần vào danh sách yêu thích.
- Một người dùng chỉ có một bản ghi lịch sử cho mỗi truyện.
- Mỗi truyện phải được liên kết với tác giả và thể loại phù hợp theo yêu cầu quản lý nội dung.
- Chỉ quản trị viên có quyền thực hiện các thao tác quản trị được phân quyền.

## 6. Phân quyền và bảo mật dữ liệu

Cơ sở dữ liệu ZeroChapter được triển khai trên Supabase (PostgreSQL), sử dụng cơ chế Row Level Security (RLS) để kiểm soát quyền truy cập dữ liệu ở cấp độ từng bản ghi.

Việc phân quyền được tổ chức dựa trên vai trò và quyền hạn của người dùng:

- **Người đọc (reader):** Có thể truy cập các nội dung được phép công khai, quản lý danh sách truyện yêu thích và lịch sử đọc của chính mình.
- **Quản trị viên (admin):** Có quyền quản lý nội dung truyện, chương truyện, tác giả, thể loại và thực hiện các hoạt động quản trị theo chức năng được cấp phép.

Đối với dữ liệu cá nhân, người dùng chỉ được phép xem hoặc thay đổi những thông tin thuộc quyền quản lý của mình. Các thao tác quản trị được kiểm soát nhằm hạn chế truy cập trái phép và đảm bảo an toàn dữ liệu.

Ngoài ra, bảng `admin_activity_logs` được sử dụng để ghi nhận các hoạt động quản trị quan trọng, hỗ trợ kiểm tra và theo dõi quá trình vận hành hệ thống.

## 7. Kết luận

Cơ sở dữ liệu ZeroChapter được xây dựng theo mô hình quan hệ với 10 bảng, đáp ứng các chức năng chính của một nền tảng đọc truyện chữ trực tuyến. Việc phân chia dữ liệu thành các bảng thực thể và bảng liên kết giúp hạn chế sự trùng lặp, tổ chức các mối quan hệ rõ ràng và hỗ trợ quản lý dữ liệu hiệu quả.

Thông qua việc sử dụng khóa chính, khóa ngoại, khóa duy nhất và các ràng buộc toàn vẹn, cơ sở dữ liệu đảm bảo tính nhất quán và hợp lệ của dữ liệu. Đồng thời, cơ chế phân quyền và bảo mật giúp bảo vệ thông tin người dùng cũng như kiểm soát các hoạt động quản trị trên hệ thống.
