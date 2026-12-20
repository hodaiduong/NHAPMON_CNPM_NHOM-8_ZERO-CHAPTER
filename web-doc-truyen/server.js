const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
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

let nextStoryId = 5;
let nextChapterId = 108;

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
// 2. MIDDLEWARE KIỂM TRA QUYỀN ADMIN PHÍA SERVER
// ==========================================
function requireAdmin(req, res, next) {
  // Phiên đăng nhập thật chưa được triển khai trong module demo.
  // Không chấp nhận role hoặc UID do client gửi.
  if (req.headers.cookie?.includes('zc_admin=1') !== true) {
    return res.status(403).json({
      message: 'Chỉ tài khoản quản trị đã đăng nhập mới có quyền thực hiện thao tác này.'
    });
  }
  next();
}

// ==========================================
// 3. CÁC API ĐỌC DỮ LIỆU (MEMBER & ADMIN ĐỀU XEM ĐƯỢC)
// ==========================================
app.get('/api/genres', (req, res) => {
  res.json(GENRES);
});

app.get('/api/catalog', requireAdmin, (req, res) => {
  res.json({ success: true, data: { genres: GENRES, authors: AUTHORS, teams: TRANSLATION_TEAMS } });
});

app.post('/api/catalog/:type', requireAdmin, (req, res) => {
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
  const catalogStories = stories.map(story => ({
    id: story.id,
    title: story.title,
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

app.get('/api/members', requireAdmin, (req, res) => {
  const query = String(req.query.q || '').trim().toLocaleLowerCase();
  const status = String(req.query.status || 'all').toLowerCase();
  if (!['all', 'active', 'banned'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Bộ lọc trạng thái không hợp lệ.' });
  }

  const data = members
    .filter(member => status === 'all' || member.status === status)
    .filter(member => !query || [member.username, member.name, member.email]
      .some(value => value.toLocaleLowerCase().includes(query)))
    .map(member => ({
      ...member,
      readingHistory: member.readingHistory.map(item => {
        const story = stories.find(entry => entry.id === item.storyId);
        const chapter = chapters.find(entry => entry.storyId === item.storyId && entry.chapterNumber === item.chapterNumber);
        return {
          ...item,
          storyTitle: story ? story.title : 'Truyện không còn tồn tại',
          chapterTitle: chapter ? chapter.title : `Chương ${item.chapterNumber}`
        };
      })
    }));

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

app.patch('/api/members/:id/status', requireAdmin, (req, res) => {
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

app.get('/api/stories/:storyId/chapters', (req, res) => {
  const storyId = Number(req.params.storyId);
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
  if (!story) return res.status(404).json({ message: 'Không tìm thấy truyện.' });

  res.json({
    id: story.id,
    title: story.title,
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

  res.json({
    id: chapter.id,
    storyId: chapter.storyId,
    number: chapter.chapterNumber,
    title: chapter.title || `Chương ${chapter.chapterNumber}`,
    text: chapter.content || '',
    pages: Array.isArray(chapter.images) ? chapter.images : []
  });
});

app.get('/api/auth/me', (req, res) => {
  if (req.headers.cookie?.includes('zc_admin=1')) {
    return res.json({ authenticated: true, role: 'admin', name: 'Quản trị viên ZERO-CHAPTER' });
  }
  res.status(401).json({ message: 'Chưa đăng nhập.' });
});

app.post('/api/auth/demo-login', (req, res) => {
  res.setHeader('Set-Cookie', 'zc_admin=1; Path=/; HttpOnly; SameSite=Lax');
  res.json({ authenticated: true, role: 'admin', name: 'Quản trị viên ZERO-CHAPTER' });
});

app.post('/api/auth/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'zc_admin=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax');
  res.json({ authenticated: false });
});

app.post('/api/import-stories', requireAdmin, async (req, res) => {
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
app.post('/api/stories', requireAdmin, (req, res) => {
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

app.put('/api/stories/:id', requireAdmin, (req, res) => {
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

app.delete('/api/stories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const exists = stories.some(s => s.id === id);

  if (!exists) {
    return res.status(404).json({ success: false, message: 'Truyện không tồn tại!' });
  }

  stories = stories.filter(s => s.id !== id);
  // Xóa luôn các chương thuộc truyện này
  chapters = chapters.filter(c => c.storyId !== id);

  res.json({ success: true, message: 'Đã xóa truyện và toàn bộ chương liên quan!' });
});

// ==========================================
// 5. CÁC API QUẢN TRỊ CHƯƠNG (BẮT BUỘC QUYỀN ADMIN)
// ==========================================
app.post('/api/stories/:storyId/chapters', requireAdmin, (req, res) => {
  const storyId = Number(req.params.storyId);
  const storyExists = stories.some(s => s.id === storyId);
  if (!storyExists) {
    return res.status(404).json({ success: false, message: 'Truyện không tồn tại!' });
  }

  const { chapterNumber, title, content, images, scheduledAt } = req.body;
  if (!chapterNumber || Number(chapterNumber) <= 0 || !title || !title.trim() || !content || !content.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Số chương (> 0), tiêu đề chương và nội dung là bắt buộc!'
    });
  }

  const newChapter = {
    id: nextChapterId++,
    storyId,
    chapterNumber: Number(chapterNumber),
    title: title.trim(),
    content: content.trim(),
    images: Array.isArray(images) ? images : [],
    scheduledAt: scheduledAt || null
  };

  chapters.push(newChapter);
  res.status(201).json({ success: true, message: 'Thêm chương mới thành công!', data: newChapter });
});

app.put('/api/chapters/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const idx = chapters.findIndex(c => c.id === id);

  if (idx === -1) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy chương!' });
  }

  const { chapterNumber, title, content, images, scheduledAt } = req.body;
  if (!chapterNumber || Number(chapterNumber) <= 0 || !title || !title.trim() || !content || !content.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng nhập đầy đủ số chương, tiêu đề và nội dung!'
    });
  }

  chapters[idx] = {
    ...chapters[idx],
    chapterNumber: Number(chapterNumber),
    title: title.trim(),
    content: content.trim(),
    images: Array.isArray(images) ? images : [],
    scheduledAt: scheduledAt || null
  };

  res.json({ success: true, message: 'Cập nhật chương thành công!', data: chapters[idx] });
});

app.delete('/api/chapters/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const exists = chapters.some(c => c.id === id);

  if (!exists) {
    return res.status(404).json({ success: false, message: 'Chương không tồn tại!' });
  }

  chapters = chapters.filter(c => c.id !== id);
  res.json({ success: true, message: 'Đã xóa chương thành công!' });
});

app.post('/api/stories/:storyId/chapters/bulk', requireAdmin, (req, res) => {
  const storyId = Number(req.params.storyId);
  if (!stories.some(s => s.id === storyId)) return res.status(404).json({ success: false, message: 'Truyện không tồn tại!' });
  const items = req.body.items;
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ success: false, message: 'Danh sách chương không hợp lệ!' });

  let count = 0;
  for (const item of items) {
    const chapterNumber = Number(item.chapterNumber);
    const title = String(item.title || '').trim();
    const content = String(item.content || '').trim();
    if (chapterNumber <= 0 || !title || !content) continue;
    chapters.push({
      id: nextChapterId++,
      storyId,
      chapterNumber,
      title,
      content,
      images: Array.isArray(item.images) ? item.images : [],
      scheduledAt: item.scheduledAt || null,
      createdAt: new Date().toISOString()
    });
    count++;
  }
  res.status(201).json({ success: true, message: `Đã đăng ${count} chương!`, data: { count } });
});

app.post('/api/stories/:storyId/chapters/reorder', requireAdmin, (req, res) => {
  const storyId = Number(req.params.storyId);
  const order = req.body.order;
  if (!Array.isArray(order)) return res.status(400).json({ success: false, message: 'Thứ tự chương không hợp lệ!' });

  order.forEach((chapterId, index) => {
    const chapter = chapters.find(c => c.id === Number(chapterId) && c.storyId === storyId);
    if (chapter) chapter.chapterNumber = index + 1;
  });
  res.json({ success: true, message: 'Đã sắp xếp lại thứ tự chương!' });
});

app.post('/api/crawl', requireAdmin, async (req, res) => {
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

app.listen(PORT, () => {
  console.log(`Server đang chạy tại: http://localhost:${PORT}/admin.html`);
});