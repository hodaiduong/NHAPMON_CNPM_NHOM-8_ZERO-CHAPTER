const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const sessions = new Map();
const demoIdentities = [
  { id: 'superadmin', name: 'Super Admin', role: 'superadmin' },
  { id: 'moderator', name: 'Điều hành viên', role: 'moderator' },
  { id: 'uploader', name: 'Người đăng truyện', role: 'uploader' },
  { id: 'translator', name: 'Nhóm dịch', role: 'translator' },
  { id: 'author', name: 'Tác giả', role: 'author' }
];
const ROLES = ['superadmin', 'moderator', 'uploader', 'translator', 'author'];

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    req.body = {};
  }
  next();
});
app.use(express.static(path.resolve(__dirname, '..', 'frontend')));
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// 1. KHO DỮ LIỆU MẪU (IN-MEMORY DATABASE)
// ==========================================
let GENRES = [
  { id: 1, name: 'Tiên Hiệp' },
  { id: 2, name: 'Huyền Huyễn' },
  { id: 3, name: 'Đô Thị' },
  { id: 4, name: 'Kiếm Hiệp' },
  { id: 5, name: 'Trinh Thám' },
  { id: 6, name: 'Ngôn Tình' }
];

let AUTHORS = [
  { id: 1, name: 'Vong Ngữ' },
  { id: 2, name: 'Thiên Tằm Thổ Đậu' },
  { id: 3, name: 'Mây Xanh' },
  { id: 4, name: 'Bút Mực Đêm' }
];

let TRANSLATION_TEAMS = [
  { id: 1, name: 'Zero Chapter Team' },
  { id: 2, name: 'Nhóm dịch Sách Ảo' }
];
let nextGenreId = 7;
let nextAuthorId = 5;
let nextTeamId = 3;

let stories = [
  {
    id: 1,
    title: 'Phàm Nhân Tu Tiên',
    author: 'Vong Ngữ',
    description: 'Một thiếu niên bình thường ở một ngôi thôn nhỏ gia nhập Tiểu Môn phái, từng bước bước lên con đường tu tiên.',
    genres: [1, 2],
    cover: '',
    status: 'DANG_TIEN_HANH',
    labels: ['Hot'],
    authorId: 1,
    teamId: 1,
    hidden: false,
    format: 'text',
    createdAt: '2026-01-01T08:00:00+07:00',
    updatedAt: '2026-01-03T10:00:00+07:00'
  },
  {
    id: 2,
    title: 'Đấu Phá Thương Khung',
    author: 'Thiên Tằm Thổ Đậu',
    description: 'Trong thế giới đấu khí hùng mạnh, thiên tài sa sút Tiêu Viêm tìm lại niềm tin và ý chí để đột phá giới hạn.',
    genres: [2],
    cover: '',
    status: 'HOAN_THANH',
    labels: ['Full'],
    authorId: 2,
    teamId: 1,
    hidden: false,
    format: 'text',
    createdAt: '2026-01-01T08:00:00+07:00',
    updatedAt: '2026-01-03T10:00:00+07:00'
  },
  {
    id: 3,
    title: 'Lời Hẹn Dưới Trời Sao',
    author: 'Mây Xanh',
    description: 'Trên cao nguyên ven biển, hai người bạn cũ cùng khám phá bí mật của ngôi đền cổ và lời hứa đã được giữ suốt mười năm.',
    genres: [6, 3],
    cover: '',
    status: 'DANG_TIEN_HANH',
    labels: ['Mới'],
    authorId: 3,
    teamId: 2,
    ownerId: 'translator',
    hidden: false,
    format: 'text',
    createdAt: '2026-01-01T08:00:00+07:00',
    updatedAt: '2026-01-03T10:00:00+07:00'
  },
  {
    id: 4,
    title: 'Mật Mã Hòn Đảo',
    author: 'Bút Mực Đêm',
    description: 'Sau một chuyến du thuyền bất ngờ, nhà báo Lan An phát hiện hòn đảo bị bỏ hoang đang che giấu một âm mưu tội ác.',
    genres: [5, 3],
    cover: '',
    status: 'DANG_TIEN_HANH',
    labels: ['Hot'],
    authorId: 4,
    teamId: 1,
    hidden: false,
    format: 'text',
    createdAt: '2026-01-01T08:00:00+07:00',
    updatedAt: '2026-01-03T10:00:00+07:00'
  },
  {
    id: 5,
    title: 'Thành Phố Sau Màn Sương',
    author: 'Mây Xanh',
    description: 'Một người đưa thư lần theo những bức thư không người nhận để khám phá khu phố biến mất sau mỗi đêm sương.',
    genres: [3, 5],
    cover: 'https://www.gstatic.com/webp/gallery/1.jpg',
    status: 'DANG_TIEN_HANH',
    labels: ['Mới'],
    authorId: 3,
    teamId: 2,
    ownerId: 'translator',
    hidden: false,
    format: 'text',
    createdAt: '2026-01-04T08:00:00+07:00',
    updatedAt: '2026-01-04T08:00:00+07:00'
  },
  {
    id: 6,
    title: 'Kiếm Ảnh Trên Đỉnh Vân',
    author: 'Bút Mực Đêm',
    description: 'Một kiếm khách trẻ tìm lại những mảnh ký ức bị phong ấn trong các bức họa cổ.',
    genres: [4, 1],
    cover: 'https://www.gstatic.com/webp/gallery/2.jpg',
    status: 'DANG_TIEN_HANH',
    labels: ['Phiêu lưu'],
    authorId: 4,
    teamId: 1,
    ownerId: 'author',
    hidden: false,
    format: 'comic',
    createdAt: '2026-01-04T08:00:00+07:00',
    updatedAt: '2026-01-04T08:00:00+07:00'
  },
  {
    id: 7,
    title: 'Khu Vườn Mùa Hạ',
    author: 'Mây Xanh',
    description: 'Hai người bạn cùng chăm lại khu vườn cũ và dần hiểu những lá thư được cất dưới gốc cây.',
    genres: [6, 3],
    cover: 'https://www.gstatic.com/webp/gallery/3.jpg',
    status: 'HOAN_THANH',
    labels: ['Chữa lành'],
    authorId: 3,
    teamId: 2,
    ownerId: 'translator',
    hidden: false,
    format: 'text',
    createdAt: '2026-01-04T08:00:00+07:00',
    updatedAt: '2026-01-04T08:00:00+07:00'
  },
  {
    id: 8,
    title: 'Linh Đan Của Tiểu Y Sư',
    author: 'Vong Ngữ',
    description: 'Một tiểu y sư dùng kiến thức thảo mộc và lòng can đảm để giúp những người dân nơi biên giới.',
    genres: [1, 2],
    cover: 'https://www.gstatic.com/webp/gallery/4.jpg',
    status: 'DANG_TIEN_HANH',
    labels: ['Tiên hiệp'],
    authorId: 1,
    teamId: 1,
    ownerId: 'uploader',
    hidden: false,
    format: 'comic',
    createdAt: '2026-01-04T08:00:00+07:00',
    updatedAt: '2026-01-04T08:00:00+07:00'
  },
  {
    id: 9,
    title: 'Tín Hiệu Từ Ga Cuối',
    author: 'Bút Mực Đêm',
    description: 'Một kỹ sư âm thanh nghe thấy tín hiệu lạ trong bản ghi của chuyến tàu đêm đã dừng hoạt động.',
    genres: [5, 3],
    cover: 'https://www.gstatic.com/webp/gallery/5.jpg',
    status: 'DANG_TIEN_HANH',
    labels: ['Bí ẩn'],
    authorId: 4,
    teamId: 1,
    ownerId: 'author',
    hidden: false,
    format: 'text',
    createdAt: '2026-01-04T08:00:00+07:00',
    updatedAt: '2026-01-04T08:00:00+07:00'
  },
  {
    id: 10,
    title: 'Long Vân Ký',
    author: 'Thiên Tằm Thổ Đậu',
    description: 'Trên lục địa nơi những ngọn núi biết dịch chuyển, một học đồ lần theo dấu tích của đoàn thám hiểm mất tích.',
    genres: [2, 4],
    cover: 'https://www.gstatic.com/webp/gallery/1.jpg',
    status: 'DANG_TIEN_HANH',
    labels: ['Phiêu lưu'],
    authorId: 2,
    teamId: 2,
    ownerId: 'author',
    hidden: false,
    format: 'comic',
    createdAt: '2026-01-04T08:00:00+07:00',
    updatedAt: '2026-01-04T08:00:00+07:00'
  }
];

let chapters = [
  {
    id: 101,
    storyId: 1,
    chapterNumber: 1,
    title: 'Cậu bé núi rừng',
    content: 'Buổi sáng sương phủ trắng đường núi, Hàn Lập nắm chặt túi gạo mỏng manh bước theo cha đến trấn Thanh Ngưu. Cậu biết nhà mình nghèo, biết cậu phải học giỏi hơn người khác và biết con đường tu tiên sẽ không dành cho kẻ thiếu quyết tâm.'
  },
  {
    id: 102,
    storyId: 1,
    chapterNumber: 2,
    title: 'Thất Huyền Môn',
    content: 'Khi cánh cửa Thất Huyền Môn mở ra, Hàn Lập không dám ngẩng đầu nhìn những bậc tiền bối áo xanh đứng hai bên. Chỉ một câu nhắc nhở ngắn gọn về sự kiên trì khiến bàn tay cậu siết chặt dây đeo túi đồ. Từ hôm nay, con đường tu tiên của cậu bắt đầu.'
  },
  {
    id: 103,
    storyId: 2,
    chapterNumber: 1,
    title: 'Vẫn Lạc Thiên Tài',
    content: 'Trên bia kiểm tra cạnh quảng trường, ba chữ “Đấu Chi Khí, tam đoạn” ánh lên trong im lặng. Tiêu Viêm nắm chặt nắm tay, cúi đầu chịu lấy ánh mắt thương hại của mọi người. Nhưng phía sau ánh mắt thất vọng, cậu đã âm thầm nhặt lại lòng kiêu hãnh và quyết định luyện lại từ đầu.'
  },
  {
    id: 104,
    storyId: 3,
    chapterNumber: 1,
    title: 'Ngọn đèn dưới gác thuyền',
    content: 'Sau mười năm xa cách, Linh trở lại cao nguyên ven biển đúng lúc thủy triều rút. Ngoài cửa sổ cũ của ngôi nhà gỗ, ngọn đèn màu vàng vẫn lặng lẽ cháy. Tên gã lúc trước, dù đã là phóng viên nổi tiếng, vẫn nhớ lời hẹn rằng họ sẽ cùng tìm lại chiếc hộp gỗ dưới chân ngọn hải đăng.'
  },
  {
    id: 105,
    storyId: 3,
    chapterNumber: 2,
    title: 'Bức thư chưa gửi',
    content: 'Trong ngăn bí mật của chiếc bàn gỗ, Linh tìm thấy bức thư đã ngả vàng. Dòng chữ đầu tiên là tên cô, còn dòng cuối cùng khiến đôi tay cô run lên: “Nếu em đọc được thư này, xin đừng tin người đang canh đèn ở hải đăng.” Ngoài cửa, tiếng bước chân nặng nề dừng lại.'
  },
  {
    id: 106,
    storyId: 4,
    chapterNumber: 1,
    title: 'Cơn bão đêm',
    content: 'Tàu du lịch của Lan An mất liên lạc với cảng lúc nửa đêm. Giữa cơn bão, một tia chớp soi rõ mỏm đá cao nằm ngoài hải đồ. Khi trời sáng, cả đoàn lên bờ và phát hiện một ngôi trại thuỷ văn đã bỏ hoang từ ba thập kỷ trước.'
  },
  {
    id: 107,
    storyId: 4,
    chapterNumber: 2,
    title: 'Phòng thí nghiệm số ba',
    content: 'Bên trong phòng thí nghiệm số ba, Lan An tìm thấy một cuốn nhật ký và năm bản đồ có đánh dấu các ngôi sao. Tờ trang cuối ghi: “Tàu Mặt Trăng không chìm. Nó đang chờ tín hiệu.” Ngang qua hành lang, một bóng người áo trắng vừa lóe lên rồi biến mất.'
  }
];

let nextStoryId = 11;
let nextChapterId = 108;
const seededChapterPlans = [
  {
    storyId: 1,
    firstNumber: 3,
    titles: ['Luyện thể giữa rừng', 'Bí mật chiếc bình', 'Đêm ở dược viên', 'Lời nhắc của sư huynh', 'Con đường xuống núi', 'Dấu chân bên khe đá', 'Lần thử sức đầu tiên', 'Ánh sáng nơi chân trời'],
    beats: [
      'Hàn Lập bắt đầu những ngày luyện thể gian khổ và học cách quan sát mọi dấu vết quanh mình.',
      'Một món đồ cũ tưởng bình thường lại hé lộ điều kỳ lạ sau nhiều đêm được cất giữ.',
      'Ca trực muộn trong dược viên đưa cậu đến gần bí mật của những loại linh thảo.',
      'Một người đồng môn chỉ cho Hàn Lập cách giữ bình tĩnh trước thử thách.',
      'Lần đầu rời khỏi nơi tu luyện, cậu nhận ra thế giới rộng hơn những gì mình từng biết.',
      'Dấu chân lạ bên khe núi báo hiệu có người khác cũng đang tìm kiếm điều gì đó.',
      'Hàn Lập bước vào cuộc so tài đầu tiên với hành trang chỉ gồm sự kiên nhẫn.',
      'Một ánh sáng xa xăm khiến cậu quyết định tiếp tục tiến về phía trước.'
    ]
  },
  {
    storyId: 2,
    firstNumber: 2,
    titles: ['Người thầy bí ẩn', 'Ngọn lửa đầu tiên', 'Thử thách ở hậu sơn', 'Lời hẹn ba năm', 'Bước ngoặt của gia tộc', 'Đường đến học viện', 'Cuộc gặp trên đường', 'Ngày trở lại', 'Cuộc chiến dưới chân thành'],
    beats: [
      'Tiêu Viêm gặp một vị khách lạ, người nhận ra ý chí chưa từng tắt trong cậu.',
      'Một tia lửa nhỏ mở đầu cho quá trình rèn luyện mới đầy gian nan.',
      'Bài thử sức ở hậu sơn buộc cậu phải dựa vào sự khéo léo thay vì sức mạnh.',
      'Lời hẹn ba năm trở thành động lực để Tiêu Viêm đặt ra mục tiêu rõ ràng.',
      'Những biến động trong gia tộc khiến cậu phải đứng lên bảo vệ người thân.',
      'Chuyến đi đến học viện đưa cậu gặp những đối thủ và đồng đội mới.',
      'Một cuộc gặp bất ngờ làm sáng tỏ phần nào bí mật về chiếc nhẫn cổ.',
      'Tiêu Viêm trở lại quê nhà với lựa chọn đã thay đổi tương lai của mình.',
      'Trước trận chiến dưới chân thành, cậu cùng đồng đội lên kế hoạch bảo vệ những người dân vô tội.'
    ]
  },
  {
    storyId: 3,
    firstNumber: 3,
    titles: ['Con đường lên đền', 'Người giữ hải đăng', 'Bản đồ trong hộp gỗ', 'Đêm nghe sóng kể', 'Dấu khắc trên đá', 'Cơn mưa bất chợt', 'Lời hứa năm xưa', 'Bình minh mới'],
    beats: [
      'Linh và người bạn cũ men theo con đường ven biển để tìm dấu tích ngôi đền.',
      'Người giữ hải đăng kể một câu chuyện khác hẳn những gì họ nghe trước đó.',
      'Tấm bản đồ trong hộp gỗ dẫn cả hai đến một vịnh nhỏ không có trên hải đồ.',
      'Tiếng sóng đêm gợi lại kỷ niệm mà họ từng cố quên suốt nhiều năm.',
      'Một ký hiệu trên phiến đá kết nối ngôi đền với bí mật của gia đình Linh.',
      'Cơn mưa buộc họ trú lại trong căn chòi cũ, nơi có thêm một manh mối.',
      'Hai người đối diện lời hứa năm xưa và quyết định tin tưởng nhau lần nữa.',
      'Bình minh trên cao nguyên mở ra một khởi đầu mà cả hai cùng lựa chọn.'
    ]
  },
  {
    storyId: 4,
    firstNumber: 3,
    titles: ['Bản ghi bị xé', 'Người sống sót', 'Mốc tọa độ thứ hai', 'Căn nhà trên vách đá', 'Tín hiệu lúc nửa đêm', 'Cuốn sổ thủy văn', 'Lối đi dưới triều', 'Bí mật con tàu'],
    beats: [
      'Lan An ghép những mảnh bản ghi và phát hiện tên một người đã mất tích.',
      'Một người sống sót xuất hiện với câu chuyện không khớp lời khai của đoàn.',
      'Tọa độ thứ hai dẫn nhóm điều tra sâu hơn vào phần đảo bị che khuất.',
      'Trong căn nhà trên vách đá, Lan An tìm thấy dấu vết của một cuộc rời đi vội vã.',
      'Tín hiệu vô tuyến lúc nửa đêm lặp lại một câu nói từ hồ sơ cũ.',
      'Cuốn sổ thủy văn giúp cô hiểu vì sao con tàu biến mất khỏi hải đồ.',
      'Lối đi chỉ lộ ra khi triều xuống dẫn đến một khoang kín dưới bờ đá.',
      'Sự thật về con tàu buộc mọi người trên đảo phải chọn đứng về phía nào.'
    ]
  },
  {
    storyId: 5,
    firstNumber: 1,
    titles: ['Bức thư không địa chỉ', 'Con hẻm thứ mười ba', 'Người bán ô giấy', 'Bản đồ bằng mực xanh', 'Cánh cửa không số', 'Tiếng chuông cuối phố', 'Bưu kiện gửi ngày mai', 'Khu phố biến mất', 'Người nhận bí ẩn', 'Sáng mai có nắng'],
    beats: [
      'Người đưa thư An nhận một phong thư không ghi nơi đến, chỉ có tên con phố cậu chưa từng nghe.',
      'Con hẻm thứ mười ba hiện ra trong màn sương rồi biến mất khỏi bản đồ thành phố.',
      'Một người bán ô giấy nói rằng những con đường lạc lối luôn cần người nhớ tên chúng.',
      'Vệt mực xanh trên tấm bản đồ dẫn An đến căn nhà có cửa sổ sáng suốt đêm.',
      'Sau cánh cửa không số, cậu tìm thấy hàng trăm lá thư chưa từng được chuyển đi.',
      'Tiếng chuông cuối phố vang lên đúng lúc sương phủ kín mọi lối về.',
      'Một bưu kiện ghi ngày mai hé lộ điều sẽ xảy ra nếu An tiếp tục cuộc tìm kiếm.',
      'Khu phố biến mất trở lại và người dân nơi đó nhờ cậu chuyển một lời nhắn.',
      'An nhận ra người nhận bí ẩn có liên quan đến gia đình mình.',
      'Khi trời sáng, cậu chọn một địa chỉ mới và để lại cánh cửa mở cho những người lạc đường.'
    ]
  },
  {
    storyId: 6,
    firstNumber: 1,
    titles: ['Bức họa đầu tiên', 'Vết kiếm trên giấy', 'Đường lên đỉnh Vân', 'Trận đấu dưới trăng', 'Người thợ vẽ già', 'Mảnh ký ức thứ hai', 'Cây cầu mây', 'Bí mật trong thư phòng', 'Kiếm ảnh hợp nhất', 'Mây tan trên đỉnh núi'],
    beats: [
      'Kiếm khách Lạc Vân tìm thấy bức họa cũ có bóng người mang dáng kiếm pháp của mình.',
      'Một vết kiếm trên giấy dẫn cậu đến xưởng vẽ bị bỏ quên dưới chân núi.',
      'Con đường lên đỉnh Vân chỉ mở khi người đi đường biết buông bỏ nỗi sợ.',
      'Lạc Vân đối đầu một đối thủ bí ẩn trong trận đấu không phân thắng bại.',
      'Người thợ vẽ già kể về đoàn kiếm khách đã biến mất khỏi sử sách.',
      'Mảnh ký ức thứ hai cho thấy chính Lạc Vân từng xuất hiện trong bức họa.',
      'Cây cầu mây thử thách lòng tin giữa cậu và người bạn đồng hành.',
      'Trong thư phòng khóa kín, họ tìm thấy bản phác thảo của một thanh kiếm.',
      'Hai luồng kiếm ảnh hòa làm một khi Lạc Vân hiểu được điều người xưa muốn gửi gắm.',
      'Mây tan, cậu trở về chân núi với một câu chuyện mới để ghi lại.'
    ]
  },
  {
    storyId: 7,
    firstNumber: 1,
    titles: ['Chiếc chìa khóa đồng', 'Hạt giống đầu mùa', 'Bức thư dưới gốc táo', 'Cơn mưa đầu hạ', 'Ngôi nhà kính', 'Ngày hội khu phố', 'Mùi hương hoa nhài', 'Tấm ảnh bị phai', 'Lời xin lỗi muộn', 'Khu vườn nở hoa'],
    beats: [
      'Mai trở về căn nhà cũ và tìm thấy chiếc chìa khóa đồng trong hộp dụng cụ làm vườn.',
      'Hai người bạn gieo những hạt giống đầu mùa, mỗi người giữ một bí mật riêng.',
      'Bức thư dưới gốc táo nhắc đến một lời hẹn mà cả hai đều tưởng đã quên.',
      'Cơn mưa đầu hạ làm lộ ra lối đi lát đá dẫn đến cuối khu vườn.',
      'Trong ngôi nhà kính, họ tìm thấy những chậu cây được chăm sóc suốt nhiều năm.',
      'Ngày hội khu phố giúp Mai hiểu vì sao mọi người vẫn nhớ gia đình cô.',
      'Mùi hoa nhài đưa hai người trở lại buổi chiều họ gặp nhau lần đầu.',
      'Tấm ảnh phai màu hé lộ người đã âm thầm gửi những lá thư.',
      'Một lời xin lỗi muộn mở ra cuộc trò chuyện chân thành nhất của mùa hè.',
      'Khu vườn nở hoa, còn Mai quyết định giữ nơi này làm mái nhà của mình.'
    ]
  },
  {
    storyId: 8,
    firstNumber: 1,
    titles: ['Vị khách lúc bình minh', 'Cỏ thơm bên suối', 'Bài thuốc thất truyền', 'Đường qua đèo tuyết', 'Ngôi làng im lặng', 'Người hái thuốc áo đỏ', 'Lò luyện giữa đêm', 'Lời thề của y sư', 'Linh đan đầu tiên', 'Ánh nắng biên cương'],
    beats: [
      'Tiểu y sư Ninh An nhận chữa trị cho một vị khách lạ vừa đến làng lúc bình minh.',
      'Dấu vết cỏ thơm bên suối giúp cô tìm đúng thành phần còn thiếu trong phương thuốc.',
      'Một bài thuốc thất truyền được chép lại trên trang giấy giấu sau kệ sách.',
      'Ninh An vượt đèo tuyết để mang dược liệu đến trạm gác biên cương.',
      'Ngôi làng im lặng che giấu nguyên nhân khiến người dân lần lượt đổ bệnh.',
      'Người hái thuốc áo đỏ trao cho cô một manh mối về nguồn nước trên núi.',
      'Trong lò luyện giữa đêm, Ninh An thử kết hợp các loại thảo mộc theo cách mới.',
      'Cô giữ lời thề của y sư dù việc chữa trị khiến bản thân gặp nguy hiểm.',
      'Linh đan đầu tiên cứu được người bệnh và chứng minh phương thuốc đã thành công.',
      'Ánh nắng biên cương chào đón Ninh An khi cô tiếp tục hành trình cứu người.'
    ]
  },
  {
    storyId: 9,
    firstNumber: 1,
    titles: ['Bản thu lúc 0 giờ', 'Sân ga phủ bụi', 'Tiếng còi thứ ba', 'Người soát vé cũ', 'Mật mã trong nhiễu âm', 'Chuyến tàu không lịch', 'Căn phòng lưu trữ', 'Giọng nói quen thuộc', 'Cửa ga cuối', 'Tín hiệu bình minh'],
    beats: [
      'Kỹ sư âm thanh Khải nghe thấy một giọng nói lẫn trong bản thu cuối cùng của nhà ga.',
      'Sân ga phủ bụi vẫn còn dấu chân mới dẫn đến đường ray đã tháo dỡ.',
      'Tiếng còi thứ ba vang lên từ chiếc loa không còn được nối điện.',
      'Người soát vé cũ nhận ra giai điệu trong bản thu và kể về chuyến tàu năm ấy.',
      'Khải lọc lớp nhiễu âm và tìm được một dãy số lặp lại theo nhịp bánh xe.',
      'Một chuyến tàu không có trong lịch trình dừng lại sau màn mưa đêm.',
      'Căn phòng lưu trữ chứa những cuộn băng ghi âm chưa từng được kiểm kê.',
      'Giọng nói quen thuộc trong băng khiến Khải nghi ngờ ký ức của chính mình.',
      'Cánh cửa ga cuối chỉ mở khi cậu phát đúng tín hiệu đã giải mã.',
      'Tín hiệu bình minh khép lại bí ẩn và để lại lời nhắn cho người ở lại.'
    ]
  },
  {
    storyId: 10,
    firstNumber: 1,
    titles: ['Bản đồ biết đổi chỗ', 'Đoàn thám hiểm cũ', 'Ngọn núi phương Bắc', 'Cánh cổng đá', 'Dấu chân rồng', 'Thung lũng treo', 'Người dẫn đường nhỏ', 'Thành trì trong mây', 'Trang cuối nhật ký', 'Long Vân thức giấc'],
    beats: [
      'Học đồ Minh Kha nhận tấm bản đồ tự thay đổi vị trí các dãy núi mỗi đêm.',
      'Nhật ký của đoàn thám hiểm cũ ghi lại một con đường chưa ai từng tìm thấy.',
      'Ngọn núi phương Bắc dịch chuyển khi đoàn vừa đặt chân đến vùng chân núi.',
      'Cánh cổng đá mở ra trước một câu đố khắc bằng những ký hiệu cổ.',
      'Dấu chân rồng dẫn cả nhóm qua cánh đồng đá và đến một dòng suối ẩn.',
      'Thung lũng treo buộc mọi người phối hợp để vượt qua những cây cầu gió.',
      'Một người dẫn đường nhỏ tuổi tiết lộ mình từng gặp đoàn thám hiểm năm xưa.',
      'Thành trì trong mây lưu giữ bản đồ nguyên vẹn và manh mối về Long Vân.',
      'Trang cuối nhật ký giải thích vì sao đoàn cũ chọn ở lại trên núi.',
      'Long Vân thức giấc, mở ra hành trình mới cho Minh Kha và đồng đội.'
    ]
  }
];
const chapterImageUrls = [
  'https://www.gstatic.com/webp/gallery/1.jpg',
  'https://www.gstatic.com/webp/gallery/2.jpg',
  'https://www.gstatic.com/webp/gallery/3.jpg',
  'https://www.gstatic.com/webp/gallery/4.jpg',
  'https://www.gstatic.com/webp/gallery/5.jpg'
];
for (const plan of seededChapterPlans) {
  const story = stories.find(item => item.id === plan.storyId);
  plan.titles.forEach((title, index) => {
    const chapterNumber = plan.firstNumber + index;
    const beat = plan.beats[index];
    chapters.push({
      id: nextChapterId++,
      storyId: plan.storyId,
      chapterNumber,
      title,
      content: `${story.title} — ${title}. ${beat} ${story.description}`,
      images: [chapterImageUrls[(chapterNumber + plan.storyId - 2) % chapterImageUrls.length]]
    });
  });
}
stories[0].ownerId = 'uploader';
stories[1].ownerId = 'author';
stories[2].ownerId = 'translator';
stories[3].ownerId = 'author';

let comments = [
  { id: 1, storyId: 1, chapterId: 101, authorId: 'uploader', authorName: 'Người đăng truyện', content: 'Bình luận mẫu để kiểm tra kiểm duyệt.', createdAt: '2026-12-20T09:10:00+07:00' },
  { id: 2, storyId: 3, chapterId: 104, authorId: 'translator', authorName: 'Nhóm dịch', content: 'Một bình luận mẫu khác.', createdAt: '2026-12-20T10:25:00+07:00' },
  { id: 3, storyId: 3, chapterId: 105, authorId: 'spam_commenter', authorName: 'Lê Văn Nam', content: 'Mua acc VIP giá rẻ tại http://spam-quangcao.example', createdAt: '2026-12-21T08:05:00+07:00' },
  { id: 4, storyId: 1, chapterId: 102, authorId: 'spam_commenter', authorName: 'Lê Văn Nam', content: 'Spoiler: nhân vật chính chết ở chương cuối!', createdAt: '2026-12-21T09:40:00+07:00' },
  { id: 5, storyId: 4, chapterId: 106, authorId: 'linhchi_2002', authorName: 'Phạm Linh Chi', content: 'Nội dung này có những từ ngữ thô tục và không phù hợp.', createdAt: '2026-12-21T11:15:00+07:00' }
];
let nextCommentId = 6;

let readerReports = [
  { id: 1, memberId: 1, memberName: 'Nguyễn Minh Thư', type: 'lost_chapter', storyId: 1, storyTitle: 'Phàm Nhân Tu Tiên', chapterId: 102, detail: 'Chương 2 không mở được trên điện thoại.', status: 'pending', createdAt: '2026-12-21T09:20:00+07:00', handledAt: null, note: '' },
  { id: 2, memberId: 2, memberName: 'Trần Quốc Bảo', type: 'image_error', storyId: 3, storyTitle: 'Lời Hẹn Dưới Trời Sao', chapterId: 104, detail: 'Một số ảnh minh họa bị hiển thị chấm than.', status: 'processing', createdAt: '2026-12-21T14:35:00+07:00', handledAt: null, note: 'Đã chuyển cho bộ phận nội dung.' },
  { id: 3, memberId: 4, memberName: 'Phạm Linh Chi', type: 'typo', storyId: 4, storyTitle: 'Mật Mã Hòn Đảo', chapterId: 106, detail: 'Câu đầu chương có lỗi chính tả “thủy văn”.', status: 'resolved', createdAt: '2026-12-20T18:10:00+07:00', handledAt: '2026-12-21T08:30:00+07:00', note: 'Đã sửa chính tả.' },
  { id: 4, memberId: 2, memberName: 'Trần Quốc Bảo', type: 'wrong_order', storyId: 2, storyTitle: 'Đấu Phá Thương Khung', chapterId: 103, detail: 'Thứ tự chương trên mục lục bị đảo.', status: 'pending', createdAt: '2026-12-22T07:45:00+07:00', handledAt: null, note: '' }
];
let nextReportId = 5;

let notifications = [
  { id: 1, title: 'Bảo trì hệ thống', message: 'Hệ thống sẽ bảo trì lúc 23:00 - 23:30 hôm nay.', scope: 'all', recipientId: null, priority: 'warning', status: 'active', createdAt: '2026-12-21T16:00:00+07:00' },
  { id: 2, title: 'Sự kiện mùa lễ', message: 'Đăng nhập mỗi ngày nhận thêm xu VIP.', scope: 'member', recipientId: 1, priority: 'info', status: 'active', createdAt: '2026-12-21T17:20:00+07:00' }
];
let nextNotificationId = 3;

let coinTransactions = [
  { id: 1, memberId: 1, memberName: 'Nguyễn Minh Thư', type: 'deposit', method: 'Chuyển khoản', amount: 500, balanceAfter: 1250, note: 'Nạp gói 500 xu', status: 'completed', createdAt: '2026-12-20T10:10:00+07:00' },
  { id: 2, memberId: 2, memberName: 'Trần Quốc Bảo', type: 'manual', method: 'Cộng xu thủ công', amount: 100, balanceAfter: 340, note: 'Bồi hoàn sự cố thanh toán', status: 'completed', createdAt: '2026-12-21T12:15:00+07:00' },
  { id: 3, memberId: 3, memberName: 'Lê Văn Nam', type: 'purchase', method: 'Xu VIP', amount: -50, balanceAfter: 0, note: 'Mở khóa chương VIP', status: 'completed', createdAt: '2026-12-21T13:40:00+07:00' }
];
let nextCoinTransactionId = 4;

let vipSettings = {
  enabled: true,
  adFreeEnabled: true,
  adFreePrice: 299000,
  memberPackages: [
    { id: 1, name: 'VIP Tháng', price: 79000, durationDays: 30, coinBonus: 100 },
    { id: 2, name: 'VIP 3 Tháng', price: 199000, durationDays: 90, coinBonus: 350 }
  ]
};
let vipChapterPrices = {
  102: 20, 105: 25, 106: 30
};

let banners = [
  { id: 1, title: 'Tu Tiên Mùa Mới', imageUrl: 'https://www.gstatic.com/webp/gallery/1.jpg', linkUrl: '/story/1', position: 'hero', active: true },
  { id: 2, title: 'Sự kiện Tháng 12', imageUrl: 'https://www.gstatic.com/webp/gallery/2.jpg', linkUrl: '/event', position: 'sidebar', active: true }
];
let nextBannerId = 3;
let ads = [
  { id: 1, name: 'Banner đầu trang', position: 'top', format: 'banner', code: '<div>Quảng cáo demo</div>', active: true },
  { id: 2, name: 'Popup khuyến mãi', position: 'popup', format: 'popup', code: '<div>Ưu đãi VIP</div>', active: false }
];
let nextAdId = 3;

let seoSettings = {
  title: 'ZERO-CHAPTER - Đọc truyện trực tuyến',
  description: 'Kho truyện chữ và truyện tranh miễn phí, cập nhật chương mới mỗi ngày.',
  keywords: 'đọc truyện, truyện chữ, truyện tranh, truyện mới',
  sitemapUrl: '/sitemap.xml',
  defaultUrl: 'https://zero-chapter.example'
};
let systemSettings = {
  siteName: 'ZERO-CHAPTER',
  logoUrl: '',
  faviconUrl: '',
  footerText: '© 2026 ZERO-CHAPTER. Mọi quyền được bảo lưu.',
  contactEmail: 'support@zero-chapter.example',
  maintenanceEnabled: false,
  maintenanceMessage: 'Hệ thống đang bảo trì, vui lòng quay lại sau.'
};

let members = [
  {
    id: 1,
    username: 'minhthu_88',
    name: 'Nguyễn Minh Thư',
    email: 'minhthu88@example.com',
    joinedAt: '2026-03-12T08:30:00+07:00',
    lastActiveAt: '2026-12-19T20:15:00+07:00',
    coins: 1250,
    status: 'active',
    readingHistory: [
      { storyId: 1, chapterNumber: 2, lastReadAt: '2026-12-19T20:10:00+07:00' },
      { storyId: 3, chapterNumber: 1, lastReadAt: '2026-12-17T19:40:00+07:00' }
    ]
  },
  {
    id: 2,
    username: 'doc_truyen_vui',
    name: 'Trần Quốc Bảo',
    email: 'quocbao.reader@example.com',
    joinedAt: '2026-04-05T14:00:00+07:00',
    lastActiveAt: '2026-12-18T21:05:00+07:00',
    coins: 340,
    status: 'active',
    readingHistory: [
      { storyId: 2, chapterNumber: 1, lastReadAt: '2026-12-18T21:00:00+07:00' }
    ]
  },
  {
    id: 3,
    username: 'spam_commenter',
    name: 'Lê Văn Nam',
    email: 'nam.reader@example.com',
    joinedAt: '2026-05-22T09:15:00+07:00',
    lastActiveAt: '2026-12-16T11:25:00+07:00',
    coins: 0,
    status: 'banned',
    readingHistory: [
      { storyId: 4, chapterNumber: 2, lastReadAt: '2026-12-15T10:20:00+07:00' }
    ]
  },
  {
    id: 4,
    username: 'linhchi_2002',
    name: 'Phạm Linh Chi',
    email: 'linhchi@example.com',
    joinedAt: '2026-08-03T17:45:00+07:00',
    lastActiveAt: '2026-12-20T08:40:00+07:00',
    coins: 780,
    status: 'active',
    readingHistory: [
      { storyId: 3, chapterNumber: 2, lastReadAt: '2026-12-20T08:35:00+07:00' },
      { storyId: 1, chapterNumber: 1, lastReadAt: '2026-12-11T22:10:00+07:00' }
    ]
  }
];

// ==========================================
// 1A. LƯU TRỮ BỀN VỮNG CHO BACKEND
// ==========================================
const persistenceEnabled = process.env.NODE_ENV !== 'test';
const dataDirectory = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
const dataFile = process.env.DATA_FILE
  ? path.resolve(process.env.DATA_FILE)
  : path.join(dataDirectory, 'backend-data.json');

function getPersistedState() {
  return {
    GENRES,
    AUTHORS,
    TRANSLATION_TEAMS,
    nextGenreId,
    nextAuthorId,
    nextTeamId,
    stories,
    nextStoryId,
    chapters,
    nextChapterId,
    comments,
    nextCommentId,
    readerReports,
    nextReportId,
    notifications,
    nextNotificationId,
    coinTransactions,
    nextCoinTransactionId,
    vipSettings,
    vipChapterPrices,
    banners,
    nextBannerId,
    ads,
    nextAdId,
    seoSettings,
    systemSettings,
    members
  };
}

function loadPersistedState() {
  if (!persistenceEnabled || !fs.existsSync(dataFile)) return;
  try {
    const saved = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    if (saved.GENRES) GENRES = saved.GENRES;
    if (saved.AUTHORS) AUTHORS = saved.AUTHORS;
    if (saved.TRANSLATION_TEAMS) TRANSLATION_TEAMS = saved.TRANSLATION_TEAMS;
    if (Number.isInteger(saved.nextGenreId)) nextGenreId = saved.nextGenreId;
    if (Number.isInteger(saved.nextAuthorId)) nextAuthorId = saved.nextAuthorId;
    if (Number.isInteger(saved.nextTeamId)) nextTeamId = saved.nextTeamId;
    if (saved.stories) stories = saved.stories;
    if (Number.isInteger(saved.nextStoryId)) nextStoryId = saved.nextStoryId;
    if (saved.chapters) chapters = saved.chapters;
    if (Number.isInteger(saved.nextChapterId)) nextChapterId = saved.nextChapterId;
    if (saved.comments) comments = saved.comments;
    if (Number.isInteger(saved.nextCommentId)) nextCommentId = saved.nextCommentId;
    if (saved.readerReports) readerReports = saved.readerReports;
    if (Number.isInteger(saved.nextReportId)) nextReportId = saved.nextReportId;
    if (saved.notifications) notifications = saved.notifications;
    if (Number.isInteger(saved.nextNotificationId)) nextNotificationId = saved.nextNotificationId;
    if (saved.coinTransactions) coinTransactions = saved.coinTransactions;
    if (Number.isInteger(saved.nextCoinTransactionId)) nextCoinTransactionId = saved.nextCoinTransactionId;
    if (saved.vipSettings) vipSettings = saved.vipSettings;
    if (saved.vipChapterPrices) vipChapterPrices = saved.vipChapterPrices;
    if (saved.banners) banners = saved.banners;
    if (Number.isInteger(saved.nextBannerId)) nextBannerId = saved.nextBannerId;
    if (saved.ads) ads = saved.ads;
    if (Number.isInteger(saved.nextAdId)) nextAdId = saved.nextAdId;
    if (saved.seoSettings) seoSettings = saved.seoSettings;
    if (saved.systemSettings) systemSettings = saved.systemSettings;
    if (saved.members) {
      members = saved.members.map(member => ({
        ...member,
        favorites: Array.isArray(member.favorites) ? member.favorites : [],
        readingHistory: Array.isArray(member.readingHistory) ? member.readingHistory : []
      }));
    }
  } catch (error) {
    console.error(`Không thể đọc dữ liệu bền vững ${dataFile}: ${error.message}`);
  }
}

function persistState() {
  if (!persistenceEnabled) return;
  try {
    fs.mkdirSync(dataDirectory, { recursive: true });
    const temporaryFile = `${dataFile}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(getPersistedState(), null, 2), 'utf8');
    fs.renameSync(temporaryFile, dataFile);
  } catch (error) {
    console.error(`Không thể lưu dữ liệu backend: ${error.message}`);
  }
}

loadPersistedState();

app.use((req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400) persistState();
    });
  }
  next();
});

// ==========================================
// 2. PHIÊN DEMO VÀ MIDDLEWARE PHÂN QUYỀN PHÍA SERVER
// ==========================================
function currentIdentity(req) {
  const cookie = req.headers.cookie || '';
  const token = cookie.split(';').map(part => part.trim())
    .find(part => part.startsWith('zc_session='));
  return token ? sessions.get(decodeURIComponent(token.slice('zc_session='.length))) : null;
}

function canViewStory(req, story) {
  if (!story.hidden) return true;
  const identity = currentIdentity(req);
  return Boolean(identity && (
    ['superadmin', 'moderator'].includes(identity.role) ||
    story.ownerId === identity.id
  ));
}

function requireAuth(req, res, next) {
  req.user = currentIdentity(req);
  if (!req.user) return res.status(401).json({ message: 'Vui lòng đăng nhập bằng tài khoản demo.' });
  next();
}

function requireMember(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'member' || !req.user.memberId) {
      return res.status(403).json({ success: false, message: 'Chức năng này chỉ dành cho tài khoản độc giả.' });
    }
    const member = members.find(item => item.id === req.user.memberId);
    if (!member || member.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Tài khoản không còn quyền truy cập.' });
    }
    req.member = member;
    next();
  });
}

function hasPermission(user, resource, action, entity) {
  if (!user) return false;
  if (user.role === 'superadmin') return true;
  if (resource === 'catalog') return action === 'read';
  if (resource === 'stories') {
    if (action === 'read') return true;
    if (user.role === 'moderator') return action === 'delete';
    if (['uploader', 'translator', 'author'].includes(user.role)) {
      return action === 'create' || (entity && entity.ownerId === user.id);
    }
  }
  if (resource === 'chapters') {
    if (action === 'read') return true;
    if (user.role === 'moderator') return action === 'delete';
    if (['uploader', 'translator', 'author'].includes(user.role) && entity) {
      const storyId = entity.storyId || entity.id;
      const story = stories.find(item => item.id === storyId);
      return Boolean(story && story.ownerId === user.id);
    }
  }
  if (resource === 'comments') {
    if (action === 'read' || action === 'create') return true;
    return action === 'delete' && (user.role === 'moderator' ||
      (entity && entity.authorId === user.id));
  }
  if (resource === 'members') {
    return user.role === 'moderator' && ['read', 'status'].includes(action);
  }
  if (['reports', 'notifications', 'analytics', 'finance', 'system'].includes(resource)) {
    if (action === 'read' && ['reports', 'notifications', 'analytics'].includes(resource)) return user.role === 'moderator';
    if (resource === 'reports' && action === 'status') return user.role === 'moderator';
    if (resource === 'notifications' && action === 'write') return user.role === 'moderator';
  }
  if (resource === 'roles') return false;
  return false;
}

function authorize(resource, action, findEntity) {
  return (req, res, next) => {
    requireAuth(req, res, () => {
      const entity = findEntity ? findEntity(req) : null;
      if (findEntity && !entity) return res.status(404).json({ success: false, message: 'Không tìm thấy dữ liệu.' });
      if (!hasPermission(req.user, resource, action, entity)) {
        return res.status(403).json({ success: false, message: 'Tài khoản không có quyền thực hiện thao tác này.' });
      }
      next();
    });
  };
}

// ==========================================
// 3. API ĐỌC CÔNG KHAI VÀ CÁC API QUẢN LÝ CÓ PHÂN QUYỀN
// ==========================================
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'online',
    persistence: persistenceEnabled,
    dataFile: persistenceEnabled ? dataFile : null,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/docs', (req, res) => {
  res.json({
    success: true,
    data: {
      baseUrl: '/api',
      authentication: {
        memberRegister: 'POST /api/auth/register',
        memberLogin: 'POST /api/auth/login',
        memberLogout: 'POST /api/auth/logout',
        currentUser: 'GET /api/auth/me',
        demoLogin: 'POST /api/auth/demo-login'
      },
      public: [
        'GET /api/health',
        'GET /api/stories',
        'GET /api/stories/:storyId',
        'GET /api/stories/:storyId/chapters',
        'GET /api/chapters/:chapterId',
        'GET /api/comments',
        'GET /api/public/config',
        'GET /api/notifications/me'
      ],
      note: 'Các endpoint quản trị yêu cầu Cookie zc_session và vai trò Super Admin hoặc Moderator.'
    }
  });
});

app.get('/api/genres', (req, res) => {
  res.json(GENRES);
});

app.get('/api/catalog', authorize('catalog', 'read'), (req, res) => {
  res.json({ success: true, data: { genres: GENRES, authors: AUTHORS, teams: TRANSLATION_TEAMS } });
});

app.post('/api/catalog/:type', authorize('catalog', 'write'), (req, res) => {
  const { type } = req.params;
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ success: false, message: 'Tên danh mục không được để trống!' });

  if (type === 'genres') {
    const id = nextGenreId++;
    if (GENRES.some(g => g.id === id)) return res.status(409).json({ success: false, message: 'Thể loại đã tồn tại!' });
    GENRES.push({ id, name });
    return res.status(201).json({ success: true, message: 'Thêm thể loại thành công!', data: GENRES });
  }
  if (type === 'authors') {
    const item = { id: nextAuthorId++, name };
    AUTHORS.push(item);
    return res.status(201).json({ success: true, message: 'Thêm tác giả thành công!', data: AUTHORS });
  }
  if (type === 'teams') {
    const item = { id: nextTeamId++, name };
    TRANSLATION_TEAMS.push(item);
    return res.status(201).json({ success: true, message: 'Thêm nhóm dịch thành công!', data: TRANSLATION_TEAMS });
  }
  res.status(400).json({ success: false, message: 'Loại danh mục không hợp lệ!' });
});

app.get('/api/stories', (req, res) => {
  const query = String(req.query.q || req.query.search || '').trim().toLocaleLowerCase('vi-VN');
  const genreFilter = String(req.query.genreId || req.query.genre || '').trim();
  const statusFilter = String(req.query.status || '').trim();
  const sort = String(req.query.sort || 'default');
  if (query.length > 100) return res.status(400).json({ success: false, message: 'Từ khóa tìm kiếm tối đa 100 ký tự.' });
  if (statusFilter && !['DANG_TIEN_HANH', 'HOAN_THANH', 'TAM_NGUNG'].includes(statusFilter)) {
    return res.status(400).json({ success: false, message: 'Trạng thái truyện không hợp lệ.' });
  }
  if (!['default', 'newest', 'title', 'chapters'].includes(sort)) {
    return res.status(400).json({ success: false, message: 'Kiểu sắp xếp không hợp lệ.' });
  }

  const filteredStories = stories.filter(story => {
    if (!canViewStory(req, story)) return false;
    if (query && !`${story.title} ${story.author} ${story.description}`.toLocaleLowerCase('vi-VN').includes(query)) return false;
    if (statusFilter && story.status !== statusFilter) return false;
    if (genreFilter) {
      const genreId = Number(genreFilter);
      if (Number.isInteger(genreId)) {
        if (!story.genres.includes(genreId)) return false;
      } else {
        const genre = GENRES.find(item => item.name.toLocaleLowerCase('vi-VN') === genreFilter.toLocaleLowerCase('vi-VN'));
        if (!genre || !story.genres.includes(genre.id)) return false;
      }
    }
    return true;
  });
  if (sort === 'newest') filteredStories.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  if (sort === 'title') filteredStories.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
  if (sort === 'chapters') filteredStories.sort((a, b) =>
    chapters.filter(chapter => chapter.storyId === b.id).length -
    chapters.filter(chapter => chapter.storyId === a.id).length
  );

  const catalogStories = filteredStories.map(story => ({
    id: story.id,
    title: story.title,
    ownerId: story.ownerId,
    labels: story.labels || [],
    format: story.format || 'text',
    teamId: story.teamId || null,
    hidden: Boolean(story.hidden),
    authors: story.author ? [story.author] : [],
    genres: story.genres.map(genreId => {
      const genre = GENRES.find(item => item.id === genreId);
      return genre ? genre.name : '';
    }).filter(Boolean),
    cover: story.cover || null,
    description: story.description || '',
    status: story.status,
    totalChapters: chapters.filter(chapter => chapter.storyId === story.id).length,
    createdAt: story.createdAt || new Date().toISOString(),
    updatedAt: story.updatedAt || new Date().toISOString()
  }));
  res.json(catalogStories);
});

app.get('/api/members', authorize('members', 'read'), (req, res) => {
  const query = String(req.query.q || '').trim().toLocaleLowerCase();
  const status = String(req.query.status || 'all').toLowerCase();
  if (!['all', 'active', 'banned'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Bộ lọc trạng thái không hợp lệ.' });
  }

  const data = members
    .filter(member => status === 'all' || member.status === status)
    .filter(member => !query || [member.username, member.name, member.email]
      .some(value => value.toLocaleLowerCase().includes(query)))
    .map(member => {
      const { passwordHash, ...safeMember } = member;
      return {
      ...safeMember,
      readingHistory: (member.readingHistory || []).map(item => {
        const story = stories.find(entry => entry.id === item.storyId);
        const chapter = chapters.find(entry => entry.storyId === item.storyId && entry.chapterNumber === item.chapterNumber);
        return {
          ...item,
          storyTitle: story ? story.title : 'Truyện không còn tồn tại',
          chapterTitle: chapter ? chapter.title : `Chương ${item.chapterNumber}`
        };
      })
    };
  });

  res.json({
    success: true,
    data,
    stats: {
      total: members.length,
      active: members.filter(member => member.status === 'active').length,
      banned: members.filter(member => member.status === 'banned').length
    }
  });
});

app.patch('/api/members/:id/status', authorize('members', 'status', req =>
  members.find(item => item.id === Number(req.params.id))), (req, res) => {
  const id = Number(req.params.id);
  const member = members.find(item => item.id === id);
  if (!member) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản thành viên.' });

  const status = String(req.body.status || '').toLowerCase();
  if (!['active', 'banned'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Trạng thái tài khoản không hợp lệ.' });
  }

  member.status = status;
  res.json({
    success: true,
    message: status === 'banned' ? 'Đã khóa tài khoản thành viên.' : 'Đã mở khóa tài khoản thành viên.',
    data: { id: member.id, status: member.status }
  });
});

app.get('/api/favorites', requireMember, (req, res) => {
  res.json({ success: true, data: req.member.favorites || [] });
});

app.post('/api/favorites', requireMember, (req, res) => {
  const storyId = Number(req.body.storyId);
  if (!Number.isInteger(storyId) || !stories.some(story => story.id === storyId && !story.hidden)) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy truyện để thêm vào thư viện.' });
  }
  if (!Array.isArray(req.member.favorites)) req.member.favorites = [];
  if (!req.member.favorites.includes(storyId)) req.member.favorites.push(storyId);
  res.status(200).json({ success: true, message: 'Đã thêm truyện vào thư viện.', data: req.member.favorites });
});

app.delete('/api/favorites/:storyId', requireMember, (req, res) => {
  const storyId = Number(req.params.storyId);
  if (!Number.isInteger(storyId) || storyId <= 0) {
    return res.status(400).json({ success: false, message: 'Mã truyện không hợp lệ.' });
  }
  req.member.favorites = (req.member.favorites || []).filter(id => id !== storyId);
  res.status(204).end();
});

app.get('/api/history', requireMember, (req, res) => {
  const data = (req.member.readingHistory || [])
    .map(entry => {
      const story = stories.find(item => item.id === entry.storyId);
      if (!story) return null;
      const chapter = entry.chapterId
        ? chapters.find(item => item.id === entry.chapterId && item.storyId === story.id)
        : chapters.find(item => item.storyId === story.id && item.chapterNumber === entry.chapterNumber);
      return {
        storyId: story.id,
        storyTitle: story.title,
        cover: story.cover || null,
        chapterId: chapter ? chapter.id : null,
        chapterNumber: chapter ? chapter.chapterNumber : entry.chapterNumber,
        chapterTitle: chapter ? chapter.title : `Chương ${entry.chapterNumber}`,
        lastReadAt: entry.lastReadAt
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.lastReadAt) - new Date(a.lastReadAt));
  res.json({ success: true, data });
});

app.put('/api/history', requireMember, (req, res) => {
  const storyId = Number(req.body.storyId);
  const chapterId = Number(req.body.chapterId);
  const story = stories.find(item => item.id === storyId && !item.hidden);
  const chapter = chapters.find(item => item.id === chapterId && item.storyId === storyId);
  if (!story || !chapter) {
    return res.status(400).json({ success: false, message: 'Truyện hoặc chương không hợp lệ.' });
  }
  if (!Array.isArray(req.member.readingHistory)) req.member.readingHistory = [];
  const entry = {
    storyId,
    chapterId,
    chapterNumber: chapter.chapterNumber,
    lastReadAt: new Date().toISOString()
  };
  const existingIndex = req.member.readingHistory.findIndex(item => item.storyId === storyId);
  if (existingIndex === -1) req.member.readingHistory.push(entry);
  else req.member.readingHistory[existingIndex] = entry;
  res.json({ success: true, message: 'Đã cập nhật lịch sử đọc.', data: entry });
});

app.delete('/api/history/:storyId', requireMember, (req, res) => {
  const storyId = Number(req.params.storyId);
  if (!Number.isInteger(storyId) || storyId <= 0) {
    return res.status(400).json({ success: false, message: 'Mã truyện không hợp lệ.' });
  }
  req.member.readingHistory = (req.member.readingHistory || []).filter(item => item.storyId !== storyId);
  res.status(204).end();
});

app.get('/api/stories/:storyId/chapters', (req, res) => {
  const storyId = Number(req.params.storyId);
  const story = stories.find(item => item.id === storyId);
  if (!story || !canViewStory(req, story)) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy truyện.' });
  }
  const storyChapters = chapters
    .filter(c => c.storyId === storyId)
    .sort((a, b) => a.chapterNumber - b.chapterNumber)
    .map(chapter => ({
      id: chapter.id,
      storyId: chapter.storyId,
      number: chapter.chapterNumber,
      title: chapter.title || `Chương ${chapter.chapterNumber}`
    }));
  res.json(storyChapters);
});

app.get('/api/stories/:storyId', (req, res) => {
  const storyId = Number(req.params.storyId);
  const story = stories.find(item => item.id === storyId);
  if (!story || !canViewStory(req, story)) return res.status(404).json({ message: 'Không tìm thấy truyện.' });

  res.json({
    id: story.id,
    title: story.title,
    ownerId: story.ownerId,
    authors: story.author ? [story.author] : [],
    genres: story.genres.map(genreId => GENRES.find(item => item.id === genreId)?.name).filter(Boolean),
    cover: story.cover || null,
    description: story.description || '',
    status: story.status,
    totalChapters: chapters.filter(chapter => chapter.storyId === story.id).length,
    createdAt: story.createdAt || new Date().toISOString(),
    updatedAt: story.updatedAt || new Date().toISOString()
  });
});

app.get('/api/chapters/:chapterId', (req, res) => {
  const chapterId = Number(req.params.chapterId);
  const chapter = chapters.find(item => item.id === chapterId);
  if (!chapter) return res.status(404).json({ message: 'Không tìm thấy chương.' });
  const story = stories.find(item => item.id === chapter.storyId);
  if (!story || !canViewStory(req, story)) return res.status(404).json({ message: 'Không tìm thấy chương.' });

  res.json({
    id: chapter.id,
    storyId: chapter.storyId,
    number: chapter.chapterNumber,
    title: chapter.title || `Chương ${chapter.chapterNumber}`,
    text: chapter.content || '',
    pages: Array.isArray(chapter.images) ? chapter.images : []
  });
});

function classifyComment(content) {
  const text = String(content || '').toLocaleLowerCase('vi-VN');
  const categories = [];

  const spamPatterns = [
    /https?:\/\//i, /\bwww\./i, /\b(?:bit\.ly|t\.me|zalo\.me)\b/i,
    /quảng cáo|quang cao|mua acc|bán acc|ban acc|mua hàng|mua hang|khuyến mãi|khuyen mai|link \d*$/i
  ];
  const spoilerPatterns = [
    /\bspoiler\b/i, /tiết lộ|tiet lo|kết thúc|ket thuc|chết ở|chet o|cái kết|cai ket|chap cuối|chapter cuối/i
  ];
  const sensitivePatterns = [
    /\b(?:dm|dcm|cặc|cak|lồn|lon|địt|dit|chửi|chui)\b/i,
    /từ ngữ thô tục|tục tĩu|xúc phạm|xuc pham/i
  ];

  if (spamPatterns.some(pattern => pattern.test(text))) categories.push('spam');
  if (spoilerPatterns.some(pattern => pattern.test(text))) categories.push('spoil');
  if (sensitivePatterns.some(pattern => pattern.test(text))) categories.push('sensitive');

  return {
    categories,
    riskLevel: categories.length >= 2 ? 'high' : categories.length === 1 ? 'medium' : 'clean',
    primaryCategory: categories[0] || 'clean'
  };
}

app.get('/api/comments', (req, res) => {
  const storyId = req.query.storyId ? Number(req.query.storyId) : null;
  if (req.query.storyId && (!Number.isInteger(storyId) || storyId <= 0)) {
    return res.status(400).json({ success: false, message: 'storyId không hợp lệ.' });
  }
  const category = String(req.query.category || req.query.filter || 'all').toLocaleLowerCase('vi-VN');
  const search = String(req.query.search || req.query.q || '').trim().toLocaleLowerCase('vi-VN');
  if (!['all', 'clean', 'sensitive', 'spam', 'spoil'].includes(category)) {
    return res.status(400).json({ success: false, message: 'Bộ lọc bình luận không hợp lệ.' });
  }
  if (search.length > 100) {
    return res.status(400).json({ success: false, message: 'Từ khóa tìm kiếm tối đa 100 ký tự.' });
  }

  const filtered = comments
    .filter(comment => !storyId || comment.storyId === storyId)
    .filter(comment => {
      const classification = classifyComment(comment.content);
      if (category === 'all') return true;
      if (category === 'clean') return classification.categories.length === 0;
      return classification.categories.includes(category);
    })
    .filter(comment => {
      if (!search) return true;
      const haystack = `${comment.content} ${comment.authorName} ${comment.storyId} ${comment.chapterId}`.toLocaleLowerCase('vi-VN');
      return haystack.includes(search);
    })
    .map(comment => ({ ...comment, ...classifyComment(comment.content) }));

  res.json(filtered);
});

app.delete('/api/comments/bulk', authorize('comments', 'delete'), (req, res) => {
  if (!Array.isArray(req.body.ids) || req.body.ids.length === 0 || req.body.ids.length > 100) {
    return res.status(400).json({ success: false, message: 'Chọn từ 1 đến 100 bình luận để xóa.' });
  }
  const ids = req.body.ids.map(Number);
  if (ids.some(id => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ success: false, message: 'Danh sách mã bình luận không hợp lệ.' });
  }
  const idSet = new Set(ids);
  if (idSet.size !== ids.length) {
    return res.status(400).json({ success: false, message: 'Danh sách mã bình luận không được trùng lặp.' });
  }
  const existingIds = new Set(comments.map(comment => comment.id));
  if (ids.some(id => !existingIds.has(id))) {
    return res.status(404).json({ success: false, message: 'Một hoặc nhiều bình luận không còn tồn tại.' });
  }
  const deletedCount = ids.length;
  comments = comments.filter(comment => !idSet.has(comment.id));
  res.json({ success: true, message: `Đã xóa ${deletedCount} bình luận vi phạm.`, deletedCount });
});

app.post('/api/comments', authorize('comments', 'create'), (req, res) => {
  const storyId = Number(req.body.storyId);
  const chapterId = Number(req.body.chapterId);
  const content = String(req.body.content || '').trim();
  if (!stories.some(story => story.id === storyId) ||
      !chapters.some(chapter => chapter.id === chapterId && chapter.storyId === storyId) ||
      !content || content.length > 2000) {
    return res.status(400).json({ success: false, message: 'Truyện, chương và nội dung bình luận (tối đa 2000 ký tự) là bắt buộc.' });
  }
  const comment = {
    id: nextCommentId++,
    storyId,
    chapterId,
    authorId: req.user.id,
    authorName: req.user.name,
    content,
    createdAt: new Date().toISOString()
  };
  comments.push(comment);
  res.status(201).json({ success: true, data: { ...comment, ...classifyComment(comment.content) } });
});

app.delete('/api/comments/:id', authorize('comments', 'delete', req =>
  comments.find(comment => comment.id === Number(req.params.id))), (req, res) => {
  const id = Number(req.params.id);
  comments = comments.filter(comment => comment.id !== id);
  res.json({ success: true, message: 'Đã xóa bình luận.' });
});

app.get('/api/reports', authorize('reports', 'read'), (req, res) => {
  const status = String(req.query.status || 'all');
  const type = String(req.query.type || 'all');
  if (!['all', 'pending', 'processing', 'resolved'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Bộ lọc trạng thái báo lỗi không hợp lệ.' });
  }
  if (!['all', 'image_error', 'lost_chapter', 'wrong_order', 'typo', 'other'].includes(type)) {
    return res.status(400).json({ success: false, message: 'Loại báo lỗi không hợp lệ.' });
  }
  const query = String(req.query.q || '').trim().toLocaleLowerCase();
  const data = readerReports
    .filter(report => status === 'all' || report.status === status)
    .filter(report => type === 'all' || report.type === type)
    .filter(report => !query || `${report.memberName} ${report.storyTitle} ${report.detail}`.toLocaleLowerCase().includes(query));
  res.json({
    success: true,
    data,
    stats: {
      total: readerReports.length,
      pending: readerReports.filter(item => item.status === 'pending').length,
      processing: readerReports.filter(item => item.status === 'processing').length,
      resolved: readerReports.filter(item => item.status === 'resolved').length
    }
  });
});

app.patch('/api/reports/:id', authorize('reports', 'status', req =>
  readerReports.find(report => report.id === Number(req.params.id))), (req, res) => {
  const report = readerReports.find(item => item.id === Number(req.params.id));
  if (!report) return res.status(404).json({ success: false, message: 'Không tìm thấy phản hồi.' });
  const status = String(req.body.status || '').trim();
  if (!['pending', 'processing', 'resolved'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Trạng thái xử lý không hợp lệ.' });
  }
  report.status = status;
  report.note = String(req.body.note || report.note).trim();
  report.handledAt = status === 'resolved' ? new Date().toISOString() : null;
  res.json({ success: true, message: 'Đã cập nhật trạng thái phản hồi.', data: report });
});

app.post('/api/reports', requireAuth, (req, res) => {
  const storyId = Number(req.body.storyId);
  const chapterId = req.body.chapterId ? Number(req.body.chapterId) : null;
  const type = String(req.body.type || 'other');
  const detail = String(req.body.detail || '').trim();
  if (!['image_error', 'lost_chapter', 'wrong_order', 'typo', 'other'].includes(type)) {
    return res.status(400).json({ success: false, message: 'Loại báo lỗi không hợp lệ.' });
  }
  const story = stories.find(item => item.id === storyId);
  if (!story) return res.status(404).json({ success: false, message: 'Không tìm thấy truyện.' });
  if (chapterId !== null && !chapters.some(chapter => chapter.id === chapterId && chapter.storyId === storyId)) {
    return res.status(400).json({ success: false, message: 'Chương không thuộc truyện đã chọn.' });
  }
  if (!detail || detail.length > 2000) {
    return res.status(400).json({ success: false, message: 'Nội dung phản hồi là bắt buộc và tối đa 2000 ký tự.' });
  }
  const report = {
    id: nextReportId++,
    memberId: req.user.id,
    memberName: req.user.name,
    type,
    storyId,
    storyTitle: story.title,
    chapterId,
    detail,
    status: 'pending',
    createdAt: new Date().toISOString(),
    handledAt: null,
    note: ''
  };
  readerReports.unshift(report);
  res.status(201).json({ success: true, message: 'Đã gửi phản hồi cho quản trị viên.', data: report });
});

app.get('/api/notifications', authorize('notifications', 'read'), (req, res) => res.json({ success: true, data: notifications }));

app.post('/api/notifications', authorize('notifications', 'write'), (req, res) => {
  const title = String(req.body.title || '').trim();
  const message = String(req.body.message || '').trim();
  const scope = req.body.scope === 'member' ? 'member' : 'all';
  const recipientId = scope === 'member' ? Number(req.body.recipientId) : null;
  if (!title || !message) return res.status(400).json({ success: false, message: 'Tiêu đề và nội dung thông báo là bắt buộc.' });
  if (scope === 'member' && !members.some(member => member.id === recipientId)) {
    return res.status(400).json({ success: false, message: 'Tài khoản nhận thông báo không tồn tại.' });
  }
  const notification = {
    id: nextNotificationId++,
    title,
    message,
    scope,
    recipientId,
    recipientName: scope === 'member' ? members.find(member => member.id === recipientId)?.name : null,
    priority: ['info', 'warning', 'success'].includes(req.body.priority) ? req.body.priority : 'info',
    status: 'active',
    createdAt: new Date().toISOString()
  };
  notifications.unshift(notification);
  res.status(201).json({ success: true, message: 'Đã gửi thông báo.', data: notification });
});

app.patch('/api/notifications/:id/status', authorize('notifications', 'write', req =>
  notifications.find(item => item.id === Number(req.params.id))), (req, res) => {
  const notification = notifications.find(item => item.id === Number(req.params.id));
  if (!notification) return res.status(404).json({ success: false, message: 'Không tìm thấy thông báo.' });
  const status = String(req.body.status || '').trim();
  if (!['active', 'inactive'].includes(status)) return res.status(400).json({ success: false, message: 'Trạng thái thông báo không hợp lệ.' });
  notification.status = status;
  res.json({ success: true, message: 'Đã cập nhật thông báo.', data: notification });
});

app.get('/api/analytics', authorize('analytics', 'read'), (req, res) => {
  const period = String(req.query.period || 'week');
  if (!['day', 'week', 'month'].includes(period)) {
    return res.status(400).json({ success: false, message: 'Khoảng thời gian thống kê không hợp lệ.' });
  }
  const views = period === 'month'
    ? [6200, 7350, 8120, 9050, 8840, 10240, 11580, 12010, 10890, 12440, 13120, 13750]
    : period === 'day'
      ? [820, 960, 1040, 980, 1180, 1320, 1450]
      : [34200, 38600, 42100, 39800, 45100, 48200, 51200];
  const topViews = [...stories]
    .sort((a, b) => b.id - a.id)
    .slice(0, 5)
    .map((story, index) => ({ id: story.id, title: story.title, views: [18420, 15100, 12880, 10440, 8920][index] || 5000, followers: [980, 840, 720, 610, 530][index] || 300, searches: [1320, 1180, 950, 760, 640][index] || 200 }));
  res.json({
    success: true,
    data: {
      period,
      views,
      labels: period === 'month'
        ? ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12']
        : period === 'day'
          ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
          : ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'CN'],
      topViews,
      newMembers: members.length,
      newChaptersToday: chapters.filter(chapter => {
        if (!chapter.scheduledAt) return false;
        const date = new Date(chapter.scheduledAt);
        return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
      }).length || 3,
      totalViews: views.reduce((sum, value) => sum + value, 0)
    }
  });
});

app.get('/api/finance', authorize('finance', 'read'), (req, res) => {
  res.json({
    success: true,
    data: {
      transactions: coinTransactions,
      vipSettings,
      vipChapterPrices,
      revenue: {
        gross: coinTransactions.filter(item => item.amount > 0).reduce((sum, item) => sum + item.amount * 100, 0),
        authorShare: 0.7,
        teamShare: 0.3
      }
    }
  });
});

app.post('/api/finance/coin-adjustment', authorize('finance', 'write'), (req, res) => {
  const memberId = Number(req.body.memberId);
  const amount = Number(req.body.amount);
  const member = members.find(item => item.id === memberId);
  if (!member) return res.status(404).json({ success: false, message: 'Không tìm thấy thành viên.' });
  if (!Number.isInteger(amount) || amount === 0) return res.status(400).json({ success: false, message: 'Số xu điều chỉnh phải là số nguyên khác 0.' });
  if (member.coins + amount < 0) return res.status(400).json({ success: false, message: 'Số xu không đủ để trừ.' });
  member.coins += amount;
  const transaction = {
    id: nextCoinTransactionId++,
    memberId,
    memberName: member.name,
    type: 'manual',
    method: amount > 0 ? 'Cộng xu thủ công' : 'Trừ xu thủ công',
    amount,
    balanceAfter: member.coins,
    note: String(req.body.note || 'Điều chỉnh thủ công').trim(),
    status: 'completed',
    createdAt: new Date().toISOString()
  };
  coinTransactions.unshift(transaction);
  res.status(201).json({ success: true, message: 'Đã điều chỉnh số xu.', data: transaction });
});

app.put('/api/finance/settings', authorize('finance', 'write'), (req, res) => {
  vipSettings = {
    ...vipSettings,
    enabled: req.body.enabled !== false,
    adFreeEnabled: req.body.adFreeEnabled !== false,
    adFreePrice: Math.max(0, Number(req.body.adFreePrice) || 0),
    memberPackages: Array.isArray(req.body.memberPackages) ? req.body.memberPackages.map((item, index) => ({
      id: Number(item.id) || index + 1,
      name: String(item.name || '').trim(),
      price: Math.max(0, Number(item.price) || 0),
      durationDays: Math.max(1, Number(item.durationDays) || 30),
      coinBonus: Math.max(0, Number(item.coinBonus) || 0)
    })).filter(item => item.name) : vipSettings.memberPackages
  };
  res.json({ success: true, message: 'Đã lưu cấu hình VIP.', data: vipSettings });
});

app.put('/api/finance/vip-chapters', authorize('finance', 'write'), (req, res) => {
  if (!req.body.prices || typeof req.body.prices !== 'object') {
    return res.status(400).json({ success: false, message: 'Danh sách giá VIP không hợp lệ.' });
  }
  vipChapterPrices = Object.fromEntries(Object.entries(req.body.prices).map(([chapterId, price]) => [chapterId, Math.max(0, Number(price) || 0)]));
  res.json({ success: true, message: 'Đã cập nhật giá chương VIP.', data: vipChapterPrices });
});

app.get('/api/system', authorize('system', 'read'), (req, res) => {
  res.json({ success: true, data: { banners, ads, seo: seoSettings, settings: systemSettings } });
});

app.get('/api/public/config', (req, res) => {
  res.json({
    success: true,
    data: {
      settings: systemSettings,
      seo: seoSettings,
      banners: banners.filter(item => item.active),
      ads: ads.filter(item => item.active),
      vip: vipSettings
    }
  });
});

app.get('/api/notifications/me', requireAuth, (req, res) => {
  const visible = notifications.filter(item =>
    item.status === 'active' &&
    (item.scope === 'all' || String(item.recipientId) === String(req.user.id))
  );
  res.json({ success: true, data: visible });
});

app.put('/api/system/settings', authorize('system', 'write'), (req, res) => {
  systemSettings = {
    siteName: String(req.body.siteName ?? systemSettings.siteName).trim() || systemSettings.siteName,
    logoUrl: String(req.body.logoUrl ?? systemSettings.logoUrl).trim(),
    faviconUrl: String(req.body.faviconUrl ?? systemSettings.faviconUrl).trim(),
    footerText: String(req.body.footerText ?? systemSettings.footerText).trim(),
    contactEmail: String(req.body.contactEmail ?? systemSettings.contactEmail).trim(),
    maintenanceEnabled: req.body.maintenanceEnabled === true,
    maintenanceMessage: String(req.body.maintenanceMessage ?? systemSettings.maintenanceMessage).trim()
  };
  res.json({ success: true, message: 'Đã lưu cài đặt chung.', data: systemSettings });
});

app.put('/api/system/seo', authorize('system', 'write'), (req, res) => {
  seoSettings = {
    title: String(req.body.title ?? seoSettings.title).trim(),
    description: String(req.body.description ?? seoSettings.description).trim(),
    keywords: String(req.body.keywords ?? seoSettings.keywords).trim(),
    sitemapUrl: String(req.body.sitemapUrl ?? seoSettings.sitemapUrl).trim(),
    defaultUrl: String(req.body.defaultUrl ?? seoSettings.defaultUrl).trim()
  };
  res.json({ success: true, message: 'Đã lưu cấu hình SEO.', data: seoSettings });
});

app.post('/api/system/banners', authorize('system', 'write'), (req, res) => {
  const title = String(req.body.title || '').trim();
  const imageUrl = String(req.body.imageUrl || '').trim();
  if (!title || !imageUrl) return res.status(400).json({ success: false, message: 'Tên banner và URL ảnh là bắt buộc.' });
  const banner = { id: nextBannerId++, title, imageUrl, linkUrl: String(req.body.linkUrl || '').trim(), position: String(req.body.position || 'hero'), active: req.body.active !== false };
  banners.push(banner);
  res.status(201).json({ success: true, message: 'Đã thêm banner.', data: banner });
});

app.patch('/api/system/banners/:id', authorize('system', 'write'), (req, res) => {
  const banner = banners.find(item => item.id === Number(req.params.id));
  if (!banner) return res.status(404).json({ success: false, message: 'Không tìm thấy banner.' });
  if (req.body.title !== undefined) banner.title = String(req.body.title).trim();
  if (req.body.imageUrl !== undefined) banner.imageUrl = String(req.body.imageUrl).trim();
  if (req.body.linkUrl !== undefined) banner.linkUrl = String(req.body.linkUrl).trim();
  if (req.body.position !== undefined) banner.position = String(req.body.position).trim();
  if (req.body.active !== undefined) banner.active = req.body.active === true;
  res.json({ success: true, message: 'Đã cập nhật banner.', data: banner });
});

app.delete('/api/system/banners/:id', authorize('system', 'write', req =>
  banners.find(item => item.id === Number(req.params.id))), (req, res) => {
  const id = Number(req.params.id);
  banners = banners.filter(item => item.id !== id);
  res.json({ success: true, message: 'Đã xóa banner.' });
});

app.post('/api/system/ads', authorize('system', 'write'), (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ success: false, message: 'Tên quảng cáo là bắt buộc.' });
  const ad = { id: nextAdId++, name, position: String(req.body.position || 'top'), format: String(req.body.format || 'banner'), code: String(req.body.code || ''), active: req.body.active !== false };
  ads.push(ad);
  res.status(201).json({ success: true, message: 'Đã thêm quảng cáo.', data: ad });
});

app.patch('/api/system/ads/:id', authorize('system', 'write'), (req, res) => {
  const ad = ads.find(item => item.id === Number(req.params.id));
  if (!ad) return res.status(404).json({ success: false, message: 'Không tìm thấy quảng cáo.' });
  if (req.body.name !== undefined) ad.name = String(req.body.name).trim();
  if (req.body.position !== undefined) ad.position = String(req.body.position).trim();
  if (req.body.format !== undefined) ad.format = String(req.body.format).trim();
  if (req.body.code !== undefined) ad.code = String(req.body.code).trim();
  if (req.body.active !== undefined) ad.active = req.body.active === true;
  res.json({ success: true, message: 'Đã cập nhật quảng cáo.', data: ad });
});

app.delete('/api/system/ads/:id', authorize('system', 'write', req =>
  ads.find(item => item.id === Number(req.params.id))), (req, res) => {
  const id = Number(req.params.id);
  ads = ads.filter(item => item.id !== id);
  res.json({ success: true, message: 'Đã xóa quảng cáo.' });
});

app.get('/api/auth/demo-identities', (req, res) => {
  res.json(demoIdentities.map(({ id, name, role }) => ({ id, name, role })));
});

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash) return password === '123456';
  const [algorithm, salt, derived] = String(storedHash).split(':');
  if (algorithm !== 'scrypt' || !salt || !derived) return false;
  if (!/^[a-f0-9]{128}$/.test(derived)) return false;
  const candidate = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(derived, 'hex'));
}

app.post('/api/auth/register', (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase();
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!/^[a-z0-9_.-]{3,30}$/.test(username)) {
    return res.status(400).json({ success: false, message: 'Tên đăng nhập chỉ gồm chữ thường, số, dấu chấm, gạch dưới hoặc gạch ngang (3-30 ký tự).' });
  }
  if (!name || name.length > 100) return res.status(400).json({ success: false, message: 'Tên hiển thị không hợp lệ.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Email không hợp lệ.' });
  if (password.length < 6 || password.length > 128) return res.status(400).json({ success: false, message: 'Mật khẩu phải từ 6 đến 128 ký tự.' });
  if (members.some(member => member.username.toLowerCase() === username || member.email.toLowerCase() === email)) {
    return res.status(409).json({ success: false, message: 'Tên đăng nhập hoặc email đã được sử dụng.' });
  }
  const id = members.reduce((max, member) => Math.max(max, Number(member.id) || 0), 0) + 1;
  const member = {
    id,
    username,
    name,
    email,
    passwordHash: hashPassword(password),
    joinedAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
    coins: 0,
    status: 'active',
    role: 'member',
    favorites: [],
    readingHistory: []
  };
  members.push(member);
  const sessionId = crypto.randomBytes(24).toString('hex');
  sessions.set(sessionId, { id: String(member.id), name: member.name, role: 'member', memberId: member.id });
  res.setHeader('Set-Cookie', `zc_session=${sessionId}; Path=/; HttpOnly; SameSite=Lax`);
  const { passwordHash, ...publicMember } = member;
  res.status(201).json({ success: true, message: 'Đăng ký tài khoản thành công.', authenticated: true, data: publicMember });
});

app.post('/api/auth/login', (req, res) => {
  const login = String(req.body.username || req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!login || !password) return res.status(400).json({ success: false, message: 'Tên đăng nhập/email và mật khẩu là bắt buộc.' });
  const member = members.find(item =>
    item.username.toLowerCase() === login || item.email.toLowerCase() === login
  );
  if (!member || member.status !== 'active' || !verifyPassword(password, member.passwordHash)) {
    return res.status(401).json({ success: false, message: 'Thông tin đăng nhập không đúng hoặc tài khoản đã bị khóa.' });
  }
  member.lastActiveAt = new Date().toISOString();
  const sessionId = crypto.randomBytes(24).toString('hex');
  sessions.set(sessionId, { id: String(member.id), name: member.name, role: 'member', memberId: member.id });
  res.setHeader('Set-Cookie', `zc_session=${sessionId}; Path=/; HttpOnly; SameSite=Lax`);
  const { passwordHash, ...publicMember } = member;
  res.json({ success: true, message: 'Đăng nhập thành công.', authenticated: true, data: publicMember });
});

app.patch('/api/auth/me', requireAuth, (req, res) => {
  if (req.user.role !== 'member') {
    return res.status(400).json({ success: false, message: 'Chỉ tài khoản thành viên mới có thể cập nhật hồ sơ tại endpoint này.' });
  }
  const member = members.find(item => item.id === req.user.memberId);
  if (!member) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản thành viên.' });

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name || name.length > 100) return res.status(400).json({ success: false, message: 'Tên hiển thị không hợp lệ.' });
    member.name = name;
  }
  if (req.body.email !== undefined) {
    const email = String(req.body.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Email không hợp lệ.' });
    if (members.some(item => item.id !== member.id && item.email.toLowerCase() === email)) {
      return res.status(409).json({ success: false, message: 'Email đã được sử dụng.' });
    }
    member.email = email;
  }
  if (req.body.password !== undefined) {
    const password = String(req.body.password);
    if (password.length < 6 || password.length > 128) return res.status(400).json({ success: false, message: 'Mật khẩu mới phải từ 6 đến 128 ký tự.' });
    member.passwordHash = hashPassword(password);
  }
  member.lastActiveAt = new Date().toISOString();
  req.user.name = member.name;
  const { passwordHash, ...publicMember } = member;
  res.json({ success: true, message: 'Đã cập nhật hồ sơ.', data: publicMember });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  if (req.user.role === 'member' && req.user.memberId) {
    const member = members.find(item => item.id === req.user.memberId);
    if (!member || member.status !== 'active') {
      return res.status(401).json({ authenticated: false, message: 'Phiên đăng nhập không còn hợp lệ.' });
    }
    const { passwordHash, ...publicMember } = member;
    return res.json({ authenticated: true, ...publicMember, role: 'member' });
  }
  res.json({ authenticated: true, ...req.user });
});

app.post('/api/auth/demo-login', (req, res) => {
  const identityId = String(req.body?.identity || '');
  if (!identityId) {
    return res.status(400).json({ success: false, message: 'Vui lòng chọn tài khoản demo.' });
  }
  const identity = demoIdentities.find(user => user.id === identityId);
  if (!identity) return res.status(400).json({ success: false, message: 'Tài khoản demo không hợp lệ.' });
  const sessionId = crypto.randomBytes(24).toString('hex');
  sessions.set(sessionId, identity);
  res.setHeader('Set-Cookie', `zc_session=${sessionId}; Path=/; HttpOnly; SameSite=Lax`);
  res.json({ authenticated: true, ...identity });
});

app.post('/api/auth/logout', (req, res) => {
  const cookie = req.headers.cookie || '';
  const token = cookie.split(';').map(part => part.trim())
    .find(part => part.startsWith('zc_session='));
  if (token) sessions.delete(decodeURIComponent(token.slice('zc_session='.length)));
  res.setHeader('Set-Cookie', 'zc_session=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax');
  res.json({ authenticated: false });
});

app.put('/api/auth/demo-identities/:id/role', authorize('roles', 'assign'), (req, res) => {
  const identity = demoIdentities.find(user => user.id === req.params.id);
  if (!identity) return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản demo.' });
  const role = String(req.body.role || '').toLowerCase();
  if (!ROLES.includes(role)) return res.status(400).json({ success: false, message: 'Vai trò không hợp lệ.' });
  identity.role = role;
  res.json({ success: true, data: { id: identity.id, name: identity.name, role: identity.role } });
});

app.post('/api/import-stories', authorize('roles', 'assign'), async (req, res) => {
  const { sourceUrl } = req.body;

  let url;
  try {
    url = new URL(sourceUrl);
  } catch {
    return res.status(400).json({ success: false, message: 'URL nguồn truyện không hợp lệ!' });
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    return res.status(400).json({ success: false, message: 'Nguồn truyện phải sử dụng giao thức HTTP hoặc HTTPS!' });
  }

  const hostname = url.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '::1' ||
      /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname)) {
    return res.status(400).json({ success: false, message: 'Không cho phép nhập truyện từ địa chỉ nội bộ.' });
  }

  try {
    const response = await fetch(url.toString(), {
      headers: { 'Accept': 'application/json,text/plain,*/*', 'User-Agent': 'ZERO-CHAPTER-Admin/1.0' },
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      throw new Error(`Nguồn trả về mã HTTP ${response.status}`);
    }

    const payload = await response.json();
    const sourceItems = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload.stories)
          ? payload.stories
          : null;

    if (!sourceItems) {
      return res.status(422).json({
        success: false,
        message: 'API nguồn phải trả về mảng truyện hoặc một trường data/stories chứa mảng.'
      });
    }

    let importedCount = 0;
    for (const item of sourceItems) {
      const title = String(item.title || item.name || '').trim();
      const author = String(item.author || item.writer || 'Chưa rõ').trim();
      if (!title) continue;

      let genreIds = Array.isArray(item.genres)
        ? item.genres
        : String(item.genre || item.category || '').split(/[|,]/);

      genreIds = genreIds
        .map(value => String(value).trim())
        .map(value => {
          const genre = GENRES.find(g =>
            g.id === value.toLowerCase().replace(/\s+/g, '-') ||
            g.name.toLowerCase() === value.toLowerCase()
          );
          return genre ? genre.id : null;
        })
        .filter(Boolean);

      if (genreIds.length === 0) genreIds = ['do-thi'];

      stories.push({
        id: nextStoryId++,
        title,
        author,
        ownerId: req.user.id,
        description: String(item.description || item.summary || '').trim(),
        genres: [...new Set(genreIds)],
        updatedAt: new Date().toISOString()
      });
      importedCount++;
    }

    if (importedCount === 0) {
      return res.status(422).json({ success: false, message: 'API không có truyện hợp lệ để nhập.' });
    }

    res.status(201).json({
      success: true,
      message: `Đã nhập thành công ${importedCount} truyện từ nguồn.`,
      data: { importedCount }
    });
  } catch (error) {
    res.status(502).json({
      success: false,
      message: `Không thể kết nối API nguồn: ${error.message}`
    });
  }
});

// ==========================================
// 4. CÁC API QUẢN TRỊ TRUYỆN (BẮT BUỘC QUYỀN ADMIN)
// ==========================================
app.post('/api/stories', authorize('stories', 'create'), (req, res) => {
  const { title, author, description, genres, cover, status, labels, authorId, teamId, format, hidden } = req.body;

  // Validate dữ liệu phía server
  if (!title || !title.trim() || !author || !author.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Tên truyện và tên tác giả là trường bắt buộc!'
    });
  }
  if (!Array.isArray(genres) || genres.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng gán ít nhất 1 thể loại cho truyện!'
    });
  }

  const newStory = {
    id: nextStoryId++,
    title: title.trim(),
    author: author.trim(),
    description: (description || '').trim(),
    genres,
    cover: String(cover || '').trim(),
    status: ['DANG_TIEN_HANH', 'HOAN_THANH', 'TAM_NGUNG'].includes(status) ? status : 'DANG_TIEN_HANH',
    labels: Array.isArray(labels) ? labels : [],
    ownerId: req.user.id,
    authorId: authorId ? Number(authorId) : null,
    teamId: teamId ? Number(teamId) : null,
    hidden: Boolean(hidden),
    format: format === 'comic' ? 'comic' : 'text',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  stories.push(newStory);
  res.status(201).json({ success: true, message: 'Thêm truyện thành công!', data: newStory });
});

app.put('/api/stories/:id', authorize('stories', 'update', req =>
  stories.find(story => story.id === Number(req.params.id))), (req, res) => {
  const id = Number(req.params.id);
  const storyIndex = stories.findIndex(s => s.id === id);

  if (storyIndex === -1) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy truyện!' });
  }

  const { title, author, description, genres, cover, status, labels, authorId, teamId, format, hidden } = req.body;
  if (!title || !title.trim() || !author || !author.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Tên truyện và tên tác giả không được để trống!'
    });
  }
  if (!Array.isArray(genres) || genres.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Truyện phải có ít nhất 1 thể loại!'
    });
  }

  stories[storyIndex] = {
    ...stories[storyIndex],
    title: title.trim(),
    author: author.trim(),
    description: (description || '').trim(),
    genres,
    cover: String(cover || '').trim(),
    status: ['DANG_TIEN_HANH', 'HOAN_THANH', 'TAM_NGUNG'].includes(status) ? status : 'DANG_TIEN_HANH',
    labels: Array.isArray(labels) ? labels : [],
    authorId: authorId ? Number(authorId) : null,
    teamId: teamId ? Number(teamId) : null,
    hidden: Boolean(hidden),
    format: format === 'comic' ? 'comic' : 'text',
    updatedAt: new Date().toISOString()
  };

  res.json({ success: true, message: 'Cập nhật truyện thành công!', data: stories[storyIndex] });
});

app.delete('/api/stories/:id', authorize('stories', 'delete', req =>
  stories.find(story => story.id === Number(req.params.id))), (req, res) => {
  const id = Number(req.params.id);
  const exists = stories.some(s => s.id === id);

  if (!exists) {
    return res.status(404).json({ success: false, message: 'Truyện không tồn tại!' });
  }

  const removedChapterIds = new Set(chapters.filter(chapter => chapter.storyId === id).map(chapter => chapter.id));
  stories = stories.filter(s => s.id !== id);
  // Xóa luôn các chương thuộc truyện này
  chapters = chapters.filter(c => c.storyId !== id);
  comments = comments.filter(comment => comment.storyId !== id);
  readerReports = readerReports.filter(report => report.storyId !== id);
  for (const chapterId of removedChapterIds) {
    delete vipChapterPrices[chapterId];
  }
  members.forEach(member => {
    member.favorites = (member.favorites || []).filter(storyId => storyId !== id);
    member.readingHistory = (member.readingHistory || []).filter(entry => entry.storyId !== id);
  });

  res.json({ success: true, message: 'Đã xóa truyện và toàn bộ chương liên quan!' });
});

// ==========================================
// 5. CÁC API QUẢN TRỊ CHƯƠNG (BẮT BUỘC QUYỀN ADMIN)
// ==========================================
app.post('/api/stories/:storyId/chapters', authorize('chapters', 'create', req =>
  stories.find(story => story.id === Number(req.params.storyId))), (req, res) => {
  const storyId = Number(req.params.storyId);
  const storyExists = stories.some(s => s.id === storyId);
  if (!storyExists) {
    return res.status(404).json({ success: false, message: 'Truyện không tồn tại!' });
  }

  const { chapterNumber, title, content, images, scheduledAt } = req.body;
  const parsedChapterNumber = Number(chapterNumber);
  if (!Number.isInteger(parsedChapterNumber) || parsedChapterNumber <= 0 ||
      typeof title !== 'string' || !title.trim() ||
      typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Số chương (> 0), tiêu đề chương và nội dung là bắt buộc!'
    });
  }
  if (chapters.some(chapter => chapter.storyId === storyId && chapter.chapterNumber === parsedChapterNumber)) {
    return res.status(409).json({ success: false, message: 'Số chương đã tồn tại trong truyện.' });
  }
  if (images !== undefined && (!Array.isArray(images) || images.some(image => typeof image !== 'string'))) {
    return res.status(400).json({ success: false, message: 'Danh sách ảnh chương không hợp lệ.' });
  }

  const newChapter = {
    id: nextChapterId++,
    storyId,
    chapterNumber: parsedChapterNumber,
    title: title.trim(),
    content: content.trim(),
    images: Array.isArray(images) ? images : [],
    scheduledAt: scheduledAt || null
  };

  chapters.push(newChapter);
  res.status(201).json({ success: true, message: 'Thêm chương mới thành công!', data: newChapter });
});

app.put('/api/chapters/:id', authorize('chapters', 'update', req =>
  chapters.find(chapter => chapter.id === Number(req.params.id))), (req, res) => {
  const id = Number(req.params.id);
  const idx = chapters.findIndex(c => c.id === id);

  if (idx === -1) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy chương!' });
  }

  const { chapterNumber, title, content, images, scheduledAt } = req.body;
  const parsedChapterNumber = Number(chapterNumber);
  if (!Number.isInteger(parsedChapterNumber) || parsedChapterNumber <= 0 ||
      typeof title !== 'string' || !title.trim() ||
      typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng nhập đầy đủ số chương, tiêu đề và nội dung!'
    });
  }
  if (chapters.some(chapter =>
    chapter.storyId === chapters[idx].storyId &&
    chapter.id !== id &&
    chapter.chapterNumber === parsedChapterNumber
  )) {
    return res.status(409).json({ success: false, message: 'Số chương đã tồn tại trong truyện.' });
  }
  if (images !== undefined && (!Array.isArray(images) || images.some(image => typeof image !== 'string'))) {
    return res.status(400).json({ success: false, message: 'Danh sách ảnh chương không hợp lệ.' });
  }

  chapters[idx] = {
    ...chapters[idx],
    chapterNumber: parsedChapterNumber,
    title: title.trim(),
    content: content.trim(),
    images: Array.isArray(images) ? images : [],
    scheduledAt: scheduledAt || null
  };

  res.json({ success: true, message: 'Cập nhật chương thành công!', data: chapters[idx] });
});

app.delete('/api/chapters/:id', authorize('chapters', 'delete', req =>
  chapters.find(chapter => chapter.id === Number(req.params.id))), (req, res) => {
  const id = Number(req.params.id);
  const exists = chapters.some(c => c.id === id);

  if (!exists) {
    return res.status(404).json({ success: false, message: 'Chương không tồn tại!' });
  }

  chapters = chapters.filter(c => c.id !== id);
  comments = comments.filter(comment => comment.chapterId !== id);
  readerReports = readerReports.filter(report => report.chapterId !== id);
  delete vipChapterPrices[id];
  res.json({ success: true, message: 'Đã xóa chương thành công!' });
});

app.post('/api/stories/:storyId/chapters/bulk', authorize('chapters', 'create', req =>
  stories.find(story => story.id === Number(req.params.storyId))), (req, res) => {
  const storyId = Number(req.params.storyId);
  if (!stories.some(s => s.id === storyId)) return res.status(404).json({ success: false, message: 'Truyện không tồn tại!' });
  const items = req.body.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 500) {
    return res.status(400).json({ success: false, message: 'Danh sách chương phải có từ 1 đến 500 mục.' });
  }

  const submittedNumbers = new Set();
  const normalizedItems = [];
  for (const [index, item] of items.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return res.status(400).json({ success: false, message: `Dữ liệu chương thứ ${index + 1} không hợp lệ.` });
    }
    const chapterNumber = Number(item.chapterNumber);
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const content = typeof item.content === 'string' ? item.content.trim() : '';
    if (!Number.isInteger(chapterNumber) || chapterNumber <= 0 || !title || !content) {
      return res.status(400).json({ success: false, message: `Số chương, tiêu đề hoặc nội dung ở mục ${index + 1} không hợp lệ.` });
    }
    if (submittedNumbers.has(chapterNumber) || chapters.some(chapter =>
      chapter.storyId === storyId && chapter.chapterNumber === chapterNumber
    )) {
      return res.status(409).json({ success: false, message: `Số chương ${chapterNumber} đã tồn tại hoặc bị lặp trong danh sách.` });
    }
    if (item.images !== undefined && (!Array.isArray(item.images) || item.images.some(image => typeof image !== 'string'))) {
      return res.status(400).json({ success: false, message: `Danh sách ảnh ở mục ${index + 1} không hợp lệ.` });
    }
    submittedNumbers.add(chapterNumber);
    normalizedItems.push({
      chapterNumber,
      title,
      content,
      images: item.images || [],
      scheduledAt: item.scheduledAt || null
    });
  }

  const createdAt = new Date().toISOString();
  const createdChapters = normalizedItems.map(item => ({
    id: nextChapterId++,
    storyId,
    ...item,
    createdAt
  }));
  chapters.push(...createdChapters);
  res.status(201).json({
    success: true,
    message: `Đã đăng ${createdChapters.length} chương!`,
    data: { count: createdChapters.length, chapters: createdChapters }
  });
});

app.post('/api/stories/:storyId/chapters/reorder', authorize('chapters', 'update', req =>
  stories.find(story => story.id === Number(req.params.storyId))), (req, res) => {
  const storyId = Number(req.params.storyId);
  const order = req.body.order;
  const storyChapters = chapters.filter(chapter => chapter.storyId === storyId);
  if (!Array.isArray(order) || order.length !== storyChapters.length ||
      order.some(chapterId => !Number.isInteger(Number(chapterId))) ||
      new Set(order.map(Number)).size !== storyChapters.length) {
    return res.status(400).json({ success: false, message: 'Thứ tự phải chứa đủ mã chương, không trùng lặp.' });
  }
  const chapterById = new Map(storyChapters.map(chapter => [chapter.id, chapter]));
  const orderedChapters = order.map(chapterId => chapterById.get(Number(chapterId)));
  if (orderedChapters.some(chapter => !chapter)) {
    return res.status(400).json({ success: false, message: 'Danh sách chứa chương không thuộc truyện này.' });
  }
  orderedChapters.forEach((chapter, index) => {
    chapter.chapterNumber = index + 1;
  });
  res.json({ success: true, message: 'Đã sắp xếp lại thứ tự chương!' });
});

app.post('/api/crawl', authorize('roles', 'assign'), async (req, res) => {
  const sourceUrl = String(req.body.sourceUrl || '').trim();
  const storyId = Number(req.body.storyId);
  if (!sourceUrl || !storyId) return res.status(400).json({ success: false, message: 'Thiếu nguồn crawl hoặc truyện đích!' });
  if (!stories.some(s => s.id === storyId)) return res.status(404).json({ success: false, message: 'Truyện không tồn tại!' });

  let url;
  try { url = new URL(sourceUrl); } catch { return res.status(400).json({ success: false, message: 'URL crawl không hợp lệ!' }); }
  if (!['http:', 'https:'].includes(url.protocol)) return res.status(400).json({ success: false, message: 'URL crawl không hợp lệ!' });

  const hostname = url.hostname.toLowerCase();
  if (hostname === 'localhost' || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname)) {
    return res.status(400).json({ success: false, message: 'Không cho phép crawl địa chỉ nội bộ.' });
  }

  try {
    const response = await fetch(url.toString(), { headers: { 'User-Agent': 'ZERO-CHAPTER-Crawler/1.0' }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    await response.text();
    res.json({ success: true, message: `Đã kiểm tra nguồn crawl thành công. Chương mới sẽ được đồng bộ khi API nguồn cung cấp dữ liệu chương.`, data: { sourceUrl } });
  } catch (error) {
    res.status(502).json({ success: false, message: `Crawl thất bại: ${error.message}` });
  }
});

// Điều hướng mặc định về trang admin
app.get('/', (req, res) => {
  res.redirect('/admin.html');
});

app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint không tồn tại.' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ success: false, message: 'JSON trong yêu cầu không hợp lệ.' });
  }
  const status = Number(error.status) >= 400 && Number(error.status) < 600 ? Number(error.status) : 500;
  res.status(status).json({
    success: false,
    message: status === 500 ? 'Lỗi máy chủ nội bộ.' : String(error.message || 'Yêu cầu không hợp lệ.')
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server đang chạy tại: http://localhost:${PORT}/admin.html`);
  });
}

module.exports = app;