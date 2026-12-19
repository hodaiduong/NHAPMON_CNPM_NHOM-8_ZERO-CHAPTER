/* =========================================================
   ZeroChapter TV2 — reader.js (Hoàn chỉnh, dễ thêm bìa/truyện/tác giả)
   ========================================================= */

(function () {
  "use strict";

  const LIBRARY_URL = "./index.html";
  const READER_URL = "./reader.html";
  const THEME_STORAGE_KEY = "zerochapter_tv2_theme";

  // Thêm bìa bằng thuộc tính `cover: "./duong-dan-anh.jpg"` hoặc link ảnh; để "" nếu dùng ô mã màu
  const COMICS = [
    {
      id: "TR001",
      title: "Truyện mẫu 01",
      author: "Tác giả A",
      genres: "Phiêu lưu",
      status: "Đang tiến hành",
      cover: "",
      views: "1.2K",
      rating: "5.0",
      description:
        "Một hành trình rời thị trấn nhỏ để tìm lại bản đồ cổ và những dấu mốc đã bị thời gian che khuất. Từ những con hẻm lát đá cũ kỹ đến triền núi sương giăng, từng manh mối nhỏ dần nối thành bức tranh trọn vẹn.",
      chapters: [
        {
          id: "c1",
          title: "Chương 1: Khởi đầu chuyến đi",
          meta: "TR001 · Cập nhật hôm nay · 5 phút đọc",
          content:
            "Buổi sáng rời khỏi thị trấn nhỏ, sương sớm vẫn còn phủ mờ trên những mái ngói rêu phong và con đường lát đá dẫn ra cửa ngõ phía tây.\n\nTấm bản đồ da cũ được gấp gọn trong chiếc túi vải đeo chéo, bên cạnh cuốn sổ tay ghi chép những dòng chữ mực nhạt qua nhiều thế hệ."
        },
        {
          id: "c2",
          title: "Chương 2: Con đường trong sương",
          meta: "TR001 · Cập nhật hôm nay · 6 phút đọc",
          content:
            "Khi mặt trời lên cao hơn, lớp sương trắng dày đặc bắt đầu tan thành từng mảng nhẹ, để lộ những cột mốc đá cổ nằm rải rác dọc theo lối mòn.\n\nĐối chiếu từng cột mốc với bản đồ trong tay, hướng đi tưởng chừng quanh co bỗng trở nên rõ ràng."
        }
      ]
    },
    {
      id: "TR002",
      title: "Truyện mẫu 02",
      author: "Tác giả A",
      genres: "Giả tưởng",
      status: "Hoàn thành",
      cover: "",
      views: "2.4K",
      rating: "4.9",
      description:
        "Tại thành phố ven biển nơi những ngọn hải đăng giữ nhịp cho thủy triều và ký ức, một người lưu trữ trẻ tuổi tình cờ mở khóa cuốn nhật ký cổ bị thất lạc suốt nhiều thập kỷ.",
      chapters: [
        {
          id: "c1",
          title: "Chương 1: Ngọn hải đăng cuối phố",
          meta: "TR002 · Cập nhật hôm nay · 5 phút đọc",
          content:
            "Ánh đèn vàng ấm áp từ ngọn hải đăng cổ quét đều qua mặt biển tối sẫm mỗi đêm, như nhịp thở bền bỉ của cả khu cảng phía nam.\n\nBên trong căn phòng lưu trữ nhỏ nằm sát chân tháp, cuốn nhật ký bìa vải xanh hiện ra với những trang giấy dày còn giữ nguyên mùi muối biển."
        }
      ]
    },
    {
      id: "TR003",
      title: "Truyện mẫu 03",
      author: "Tác giả B",
      genres: "Trinh thám",
      status: "Đang tiến hành",
      cover: "",
      views: "980",
      rating: "4.8",
      description:
        "Những manh mối nhỏ để lại trong khu lưu trữ của một tòa nhà cổ dẫn dắt nhóm điều tra lần theo từng mốc thời gian và những bức thư chưa từng được gửi đi.",
      chapters: [
        {
          id: "c1",
          title: "Chương 1: Bức thư trong ngăn kéo",
          meta: "TR003 · Cập nhật hôm nay · 5 phút đọc",
          content:
            "Ngăn kéo dưới cùng của chiếc bàn làm việc bằng gỗ sồi đã kẹt cứng suốt nhiều năm cuối cùng cũng được mở ra, để lộ một phong bì giấy ngả màu cùng chiếc chìa khóa đánh số."
        }
      ]
    },
    {
      id: "TR004",
      title: "Truyện mẫu 04",
      author: "Tác giả C",
      genres: "Phiêu lưu",
      status: "Đang tiến hành",
      cover: "",
      views: "1.5K",
      rating: "4.9",
      description:
        "Chuyến vượt thác qua dãy núi phía bắc nhằm khảo sát và tìm lại trạm quan sát khí tượng bỏ hoang trước khi mùa mưa lớn kéo đến.",
      chapters: [
        {
          id: "c1",
          title: "Chương 1: Tiếng suối đầu nguồn",
          meta: "TR004 · Cập nhật hôm nay · 5 phút đọc",
          content:
            "Càng đi sâu vào thung lũng phía bắc, tiếng nước chảy từ các khe đá càng dội lớn, tạo thành làn sương mỏng bao phủ khắp những tảng đá cuội."
        }
      ]
    },
    {
      id: "TR005",
      title: "Truyện mẫu 05",
      author: "Tác giả B",
      genres: "Giả tưởng",
      status: "Hoàn thành",
      cover: "",
      views: "3.1K",
      rating: "5.0",
      description:
        "Giữa khu rừng pha lê tĩnh lặng nằm sâu trong vùng cao nguyên yên bình, mỗi mặt tinh thể đều phản chiếu ánh sáng và những câu chuyện khác nhau của thời gian.",
      chapters: [
        {
          id: "c1",
          title: "Chương 1: Khu rừng pha lê",
          meta: "TR005 · Cập nhật hôm nay · 5 phút đọc",
          content:
            "Ánh nắng ban mai xuyên qua những tán tinh thể trong suốt, tán sắc thành vô số vệt sáng xanh ngọc và vàng nhạt trải dài trên nền đất."
        }
      ]
    },
    {
      id: "TR006",
      title: "Truyện mẫu 06",
      author: "Tác giả C",
      genres: "Trinh thám",
      status: "Đang tiến hành",
      cover: "",
      views: "1.1K",
      rating: "4.7",
      description:
        "Một chuyến tàu đêm dừng lại bất ngờ bên sân ga vắng lặng giữa rừng, buộc những người có mặt cùng nhau kiểm chứng từng chi tiết nhỏ.",
      chapters: [
        {
          id: "c1",
          title: "Chương 1: Chuyến tàu lúc nửa đêm",
          meta: "TR006 · Cập nhật hôm nay · 5 phút đọc",
          content:
            "Tiếng còi tàu vang lên trầm ấm giữa màn đêm tĩnh mịch rồi chầm chậm giảm tốc khi tiến vào một sân ga nhỏ không có trên lịch trình thông thường."
        }
      ]
    }
  ];

  // --- 1. Theme sáng / tối ---
  const root = document.documentElement;
  const themeBtn = document.getElementById("themeToggleBtn");

<<<<<<< HEAD:frontend/reader.js
  function applyTheme(theme) {
    const isCosmic = theme === "cosmic";
    if (isCosmic) {
      root.setAttribute("data-theme", "cosmic");
    } else {
      root.removeAttribute("data-theme");
    }
    if (themeBtn) {
      themeBtn.textContent = isCosmic ? "☀️ Sáng" : "🌙 Tối";
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isCosmic ? "cosmic" : "light");
    } catch (_) {}
=======
const importDataCardEl = document.getElementById("importDataCard");
const jsonFileInputEl = document.getElementById("jsonFileInput");
const resetSampleBtnEl = document.getElementById("resetSampleBtn");
const jsonTextInputEl = document.getElementById("jsonTextInput");
const applyJsonBtnEl = document.getElementById("applyJsonBtn");
const closeImportBtnEl = document.getElementById("closeImportBtn");
const importErrorMsgEl = document.getElementById("importErrorMsg");

const errorCardEl = document.getElementById("errorCard");
const errorTitleEl = document.getElementById("errorTitle");
const errorDescEl = document.getElementById("errorDesc");
const recoverBtnEl = document.getElementById("recoverBtn");

const readerViewEl = document.getElementById("readerView");
const readerComicSubEl = document.getElementById("readerComicSub");
const readerChapterHeadingEl = document.getElementById("readerChapterHeading");
const chapterSelectEl = document.getElementById("chapterSelect");
const chapterPagesBoxEl = document.getElementById("chapterPagesBox");

const prevChapterTopEl = document.getElementById("prevChapterTop");
const nextChapterTopEl = document.getElementById("nextChapterTop");
const prevChapterBottomEl = document.getElementById("prevChapterBottom");
const nextChapterBottomEl = document.getElementById("nextChapterBottom");
const chapterIndicatorTopEl = document.getElementById("chapterIndicatorTop");
const chapterIndicatorBottomEl = document.getElementById("chapterIndicatorBottom");

const detailViewEl = document.getElementById("detailView");
const coverBoxEl = document.getElementById("coverBox");
const comicTitleEl = document.getElementById("comicTitle");
const comicAuthorEl = document.getElementById("comicAuthor");
const comicGenreEl = document.getElementById("comicGenre");
const comicStatusEl = document.getElementById("comicStatus");
const comicDescEl = document.getElementById("comicDesc");
const readFirstBtnEl = document.getElementById("readFirstBtn");
const readLatestBtnEl = document.getElementById("readLatestBtn");
const chapterCountLabelEl = document.getElementById("chapterCountLabel");
const chapterListEl = document.getElementById("chapterList");

function renderComicOptions() {
  comicSelectEl.innerHTML = "";
  comics.forEach((comic, idx) => {
    const id = comic.id || `test-${idx + 1}`;
    comic.id = id;
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = `${comic.code || id.toUpperCase()} — ${comic.title || "Truyện test"}`;
    if (id === currentComicId) opt.selected = true;
    comicSelectEl.appendChild(opt);
  });
}

function showError(title, desc) {
  readerViewEl.classList.add("hidden");
  detailViewEl.classList.add("hidden");
  backDetailBtnEl.classList.add("hidden");
  backReaderBtnEl.classList.add("hidden");
  errorTitleEl.textContent = title;
  errorDescEl.textContent = desc;
  errorCardEl.classList.remove("hidden");
}

async function showReader(comicId, chapterIdx) {
  const request = ++readerRequest;
  const comic = comics.find((item) => item.id === comicId);
  if (!comic) {
    showError("Không tìm thấy truyện", `Truyện với mã "${comicId}" không tồn tại.`);
    return;
>>>>>>> origin/main:frontend/chitiettruyen/reader.js
  }

  let savedTheme = "light";
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "light";
  } catch (_) {}
  applyTheme(savedTheme);

<<<<<<< HEAD:frontend/reader.js
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      const next = root.getAttribute("data-theme") === "cosmic" ? "light" : "cosmic";
      applyTheme(next);
=======
  if (comic.remote && !chapter.pages) {
    try {
      const content=await loadJSON('/api/chapters/'+chapter.id)
      if(request!==readerRequest)return
      chapter.pages=[...(content.text?[content.text]:[]),...(content.pages||[]).map(url=>new URL(url,location.href).href)]
    } catch {
      if(request===readerRequest)showError("Không tải được chương", "Hãy thử lại sau.")
      return
    }
  }
  if (comic.remote || comic.demo) {
    const url=new URL(location.href)
    url.searchParams.set('comic',comic.id)
    url.searchParams.set('chapter',chapter.id)
    history.replaceState(null,'',url)
  }
  document.title=chapter.title+' · '+comic.title+' | ZeroChapter'
  currentComicId = comic.id;
  currentChapterIndex = chapterIdx;
  renderComicOptions();

  errorCardEl.classList.add("hidden");
  detailViewEl.classList.add("hidden");
  backReaderBtnEl.classList.add("hidden");
  backDetailBtnEl.classList.remove("hidden");
  readerViewEl.classList.remove("hidden");

  readerComicSubEl.textContent = comic.title || "";
  readerChapterHeadingEl.textContent = chapter.title || `Chương ${chapterIdx + 1}`;

  chapterSelectEl.innerHTML = "";
  chapters.forEach((ch, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = ch.title || `Chương ${idx + 1}`;
    if (idx === chapterIdx) opt.selected = true;
    chapterSelectEl.appendChild(opt);
  });

  const isFirst = chapterIdx === 0;
  const isLast = chapterIdx === chapters.length - 1;

  prevChapterTopEl.disabled = isFirst;
  prevChapterBottomEl.disabled = isFirst;
  nextChapterTopEl.disabled = isLast;
  nextChapterBottomEl.disabled = isLast;

  const indicatorText = `Chương ${chapterIdx + 1} / ${chapters.length}`;
  chapterIndicatorTopEl.textContent = indicatorText;
  chapterIndicatorBottomEl.textContent = indicatorText;

  chapterPagesBoxEl.innerHTML = "";
  const pages = Array.isArray(chapter.pages) ? chapter.pages : [];
  if (pages.length === 0) {
    chapterPagesBoxEl.innerHTML = `<p class="muted-text">Chương này chưa có nội dung trang.</p>`;
  } else {
    pages.forEach((pageItem, pIdx) => {
      const panel = document.createElement("div");
      panel.className = "page-panel";

      const label = document.createElement("div");
      label.className = "page-panel-label";
      label.textContent = `Trang ${pIdx + 1}`;
      panel.appendChild(label);

      if (
        typeof pageItem === "string" &&
        (pageItem.startsWith("data:image") || pageItem.startsWith("http"))
      ) {
        const img = document.createElement("img");
        img.className = "page-panel-img";
        img.src = pageItem;
        img.alt = `${chapter.title || "Chương"} - Trang ${pIdx + 1}`;
        panel.appendChild(img);
      } else {
        const p = document.createElement("p");
        p.className = "page-panel-text";
        p.textContent = String(pageItem);
        panel.appendChild(p);
      }

      chapterPagesBoxEl.appendChild(panel);
>>>>>>> origin/main:frontend/chitiettruyen/reader.js
    });
  }

  window.addEventListener("storage", function (e) {
    if (e.key === THEME_STORAGE_KEY) {
      applyTheme(e.newValue === "cosmic" ? "cosmic" : "light");
    }
  });

<<<<<<< HEAD:frontend/reader.js
  document.querySelectorAll("#libraryLink, #libraryBtn").forEach(function (link) {
    link.setAttribute("href", LIBRARY_URL);
  });
=======
function showDetail(comicId) {
  ++readerRequest;
  const comic = comics.find((item) => item.id === comicId) || comics[0];
  currentComicId = comic.id;
  renderComicOptions();
>>>>>>> origin/main:frontend/chitiettruyen/reader.js

  function renderCoverContent(comic) {
    if (!comic.cover) {
      return `<span class="cover-code">${comic.id}</span>`;
    }
    return `
      <span class="cover-code">${comic.id}</span>
      <img src="${comic.cover}" alt="Bìa ${comic.title}" onerror="this.remove();" />
    `;
  }

<<<<<<< HEAD:frontend/reader.js
  // --- 2. Trang Thư viện (index.html) ---
  const coverGrid = document.getElementById("coverGrid");
  if (coverGrid) {
    const searchInput = document.getElementById("searchInput");
    const genreSelect = document.getElementById("genreSelect");
    const filterForm = document.getElementById("filterForm");
    const resetBtn = document.getElementById("resetBtn");
    const countEl = document.getElementById("libraryCount");

    function renderLibrary() {
      const kw = (searchInput ? searchInput.value : "").trim().toLowerCase();
      const genre = genreSelect ? genreSelect.value.trim().toLowerCase() : "";
=======
  document.title=comic.title+' | ZeroChapter'
  if(comic.remote||comic.demo){
    const url=new URL(location.href)
    url.searchParams.set('comic',comic.id)
    url.searchParams.delete('chapter')
    history.replaceState(null,'',url)
    backReaderBtnEl.classList.toggle("hidden", !comic.chapters.length)
  }
  coverBoxEl.textContent=comic.title
  if(comic.cover){
    const img=new Image()
    img.alt=comic.title
    img.onload=()=>coverBoxEl.replaceChildren(img)
    img.src=comic.cover
  }
  comicTitleEl.textContent = comic.title || "Chưa có tiêu đề";
  comicAuthorEl.textContent = comic.author || "—";
  comicGenreEl.textContent = comic.genre || "—";
  comicStatusEl.textContent = comic.status || "—";
  comicDescEl.textContent = comic.description || "Chưa có phần giới thiệu.";
>>>>>>> origin/main:frontend/chitiettruyen/reader.js

      const list = COMICS.filter(function (comic) {
        const matchKw =
          !kw ||
          comic.title.toLowerCase().includes(kw) ||
          comic.author.toLowerCase().includes(kw) ||
          comic.id.toLowerCase().includes(kw) ||
          comic.genres.toLowerCase().includes(kw);
        const matchGenre = !genre || comic.genres.toLowerCase() === genre;
        return matchKw && matchGenre;
      });

      if (countEl) {
        countEl.textContent = `${list.length} truyện`;
      }

      if (list.length === 0) {
        coverGrid.innerHTML = `<div class="card"><p class="muted">Không tìm thấy truyện phù hợp.</p></div>`;
        return;
      }

      coverGrid.innerHTML = list
        .map(function (comic) {
          const href = `${READER_URL}?comic=${encodeURIComponent(comic.id)}`;
          return `
            <a class="cover-item" href="${href}">
              <div class="cover-frame">
                <span class="cover-badge">${comic.status}</span>
                ${renderCoverContent(comic)}
              </div>
              <h2 class="cover-title">${comic.title}</h2>
              <p class="cover-sub">
                <span>${comic.author}</span>
                <span>${comic.genres}</span>
              </p>
            </a>
          `;
        })
        .join("");
    }

    if (filterForm) {
      filterForm.addEventListener("submit", function (e) {
        e.preventDefault();
        renderLibrary();
      });
    }
    if (searchInput) {
      searchInput.addEventListener("input", renderLibrary);
    }
    if (genreSelect) {
      genreSelect.addEventListener("change", renderLibrary);
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (searchInput) searchInput.value = "";
        if (genreSelect) genreSelect.value = "";
        renderLibrary();
      });
    }

    renderLibrary();
    return;
  }

<<<<<<< HEAD:frontend/reader.js
  // --- 3. Trang Chi tiết & Đọc truyện (reader.html) ---
  const comicSelect = document.getElementById("comicSelect");
  const bcComicTitle = document.getElementById("bcComicTitle");
  const comicStatusBadge = document.getElementById("comicStatusBadge");
  const comicCover = document.getElementById("comicCover");
  const comicTitle = document.getElementById("comicTitle");
  const comicAuthor = document.getElementById("comicAuthor");
  const comicGenres = document.getElementById("comicGenres");
  const comicStatus = document.getElementById("comicStatus");
  const statChapters = document.getElementById("statChapters");
  const statViews = document.getElementById("statViews");
  const statRating = document.getElementById("statRating");
  const comicDesc = document.getElementById("comicDesc");
=======
  chapters.forEach((chapter, idx) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chapter-item-btn";
    const title=document.createElement('span')
    title.className='chapter-item-title'
    title.textContent=chapter.title||'Chương '+(idx+1)
    const arrow=document.createElement('span')
    arrow.textContent='Đọc →'
    btn.append(title,arrow)
    btn.addEventListener("click", () => showReader(comic.id, idx));
    li.appendChild(btn);
    chapterListEl.appendChild(li);
  });
}
>>>>>>> origin/main:frontend/chitiettruyen/reader.js

  const readFirstBtn = document.getElementById("readFirstBtn");
  const readLatestBtn = document.getElementById("readLatestBtn");
  const chapterCountLabel = document.getElementById("chapterCountLabel");
  const chapterList = document.getElementById("chapterList");

  const readerSection = document.getElementById("readerSection");
  const readerStoryName = document.getElementById("readerStoryName");
  const readerChapterTitle = document.getElementById("readerChapterTitle");
  const readerMeta = document.getElementById("readerMeta");
  const chapterSelect = document.getElementById("chapterSelect");
  const chapterContent = document.getElementById("chapterContent");

  const prevChapterBtn = document.getElementById("prevChapterBtn");
  const nextChapterBtn = document.getElementById("nextChapterBtn");
  const prevChapterBottomBtn = document.getElementById("prevChapterBottomBtn");
  const nextChapterBottomBtn = document.getElementById("nextChapterBottomBtn");
  const backToDetailBtn = document.getElementById("backToDetailBtn");

  let currentComic = COMICS[0];
  let currentChapterIndex = 0;

  if (comicSelect) {
    comicSelect.innerHTML = "";
    COMICS.forEach(function (comic) {
      const opt = document.createElement("option");
      opt.value = comic.id;
      opt.textContent = `${comic.id} — ${comic.title}`;
      comicSelect.appendChild(opt);
    });
  }

  function findComicById(rawId) {
    const clean = String(rawId || "").trim().toLowerCase();
    if (!clean) return COMICS[0];
    return COMICS.find(function (c) { return c.id.toLowerCase() === clean; }) || COMICS[0];
  }

  function openChapter(index, shouldScroll) {
    const chapters = currentComic.chapters || [];
    if (chapters.length === 0) return;

    currentChapterIndex = Math.max(0, Math.min(index, chapters.length - 1));
    const chap = chapters[currentChapterIndex];

    if (readerStoryName) readerStoryName.textContent = `${currentComic.id} · ${currentComic.title}`;
    if (readerChapterTitle) readerChapterTitle.textContent = chap.title;
    if (readerMeta) readerMeta.textContent = chap.meta || "";
    if (chapterContent) chapterContent.textContent = chap.content;
    if (chapterSelect) chapterSelect.value = String(currentChapterIndex);

    const hasPrev = currentChapterIndex > 0;
    const hasNext = currentChapterIndex < chapters.length - 1;
    if (prevChapterBtn) prevChapterBtn.disabled = !hasPrev;
    if (prevChapterBottomBtn) prevChapterBottomBtn.disabled = !hasPrev;
    if (nextChapterBtn) nextChapterBtn.disabled = !hasNext;
    if (nextChapterBottomBtn) nextChapterBottomBtn.disabled = !hasNext;

    if (chapterList) {
      chapterList.querySelectorAll(".chapter-item-btn").forEach(function (btn) {
        btn.classList.toggle("is-active", Number(btn.dataset.index) === currentChapterIndex);
      });
    }

    if (readerSection) {
      readerSection.classList.remove("hidden");
      if (shouldScroll) {
        readerSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  function renderComic(comicId) {
    const comic = findComicById(comicId);
    currentComic = comic;
    currentChapterIndex = 0;

    document.title = `${comic.title} (${comic.id}) — ZeroChapter`;

    if (comicSelect) comicSelect.value = comic.id;
    if (bcComicTitle) bcComicTitle.textContent = `${comic.id} · ${comic.title}`;
    if (comicStatusBadge) comicStatusBadge.textContent = comic.status;
    if (comicCover) comicCover.innerHTML = renderCoverContent(comic);
    if (comicTitle) comicTitle.textContent = comic.title;
    if (comicAuthor) comicAuthor.textContent = comic.author;
    if (comicGenres) comicGenres.textContent = comic.genres;
    if (comicStatus) comicStatus.textContent = comic.status;
    if (statChapters) statChapters.textContent = String(comic.chapters.length);
    if (statViews) statViews.textContent = comic.views;
    if (statRating) statRating.textContent = comic.rating;
    if (comicDesc) comicDesc.textContent = comic.description;
    if (chapterCountLabel) chapterCountLabel.textContent = `${comic.chapters.length} chương`;

    if (chapterSelect) {
      chapterSelect.innerHTML = "";
      comic.chapters.forEach(function (chap, idx) {
        const opt = document.createElement("option");
        opt.value = String(idx);
        opt.textContent = chap.title;
        chapterSelect.appendChild(opt);
      });
    }

    if (chapterList) {
      chapterList.innerHTML = "";
      comic.chapters.forEach(function (chap, idx) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chapter-item-btn";
        btn.dataset.index = String(idx);
        btn.innerHTML = `<span>${chap.title}</span><span>Đọc →</span>`;
        btn.addEventListener("click", function () {
          openChapter(idx, true);
        });
        li.appendChild(btn);
        chapterList.appendChild(li);
      });
    }

    const hasChapters = comic.chapters.length > 0;
    if (readFirstBtn) readFirstBtn.disabled = !hasChapters;
    if (readLatestBtn) readLatestBtn.disabled = !hasChapters;
    if (readerSection) readerSection.classList.add("hidden");
  }

<<<<<<< HEAD:frontend/reader.js
  if (comicSelect) {
    comicSelect.addEventListener("change", function () {
      const nextUrl = `${READER_URL}?comic=${encodeURIComponent(this.value)}`;
      try {
        window.history.replaceState(null, "", nextUrl);
      } catch (_) {}
      renderComic(this.value);
    });
  }

  if (readFirstBtn) readFirstBtn.addEventListener("click", function () { openChapter(0, true); });
  if (readLatestBtn) {
    readLatestBtn.addEventListener("click", function () {
      openChapter(currentComic.chapters.length - 1, true);
    });
  }
  if (chapterSelect) {
    chapterSelect.addEventListener("change", function () {
      openChapter(Number(this.value), false);
    });
  }
  if (prevChapterBtn) prevChapterBtn.addEventListener("click", function () { openChapter(currentChapterIndex - 1, false); });
  if (prevChapterBottomBtn) prevChapterBottomBtn.addEventListener("click", function () { openChapter(currentChapterIndex - 1, false); });
  if (nextChapterBtn) nextChapterBtn.addEventListener("click", function () { openChapter(currentChapterIndex + 1, false); });
  if (nextChapterBottomBtn) nextChapterBottomBtn.addEventListener("click", function () { openChapter(currentChapterIndex + 1, false); });

  if (backToDetailBtn) {
    backToDetailBtn.addEventListener("click", function () {
      if (readerSection) readerSection.classList.add("hidden");
      const chaptersEl = document.getElementById("chaptersSection");
      if (chaptersEl) chaptersEl.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const params = new URLSearchParams(window.location.search);
  renderComic(params.get("comic") || COMICS[0].id);
})();
=======
prevChapterTopEl.addEventListener("click", () => goStep(-1));
prevChapterBottomEl.addEventListener("click", () => goStep(-1));
nextChapterTopEl.addEventListener("click", () => goStep(1));
nextChapterBottomEl.addEventListener("click", () => goStep(1));

let readerRequest=0
const themeBtn=document.getElementById('readerTheme')
function updateMode(){
 const dark=zcAppearance.current()==='cosmic'
 zcAppearance.apply(dark?'cosmic':'forest',false)
 themeBtn.textContent=dark?'☀':'☾'
 themeBtn.setAttribute('aria-pressed',String(dark))
}
themeBtn.onclick=()=>{
 zcAppearance.apply(zcAppearance.current()==='cosmic'?'forest':'cosmic')
 updateMode()
}
updateMode()
window.addEventListener('storage',updateMode)
window.addEventListener('pageshow',updateMode)
async function loadJSON(path){
 const res=await fetch(path,{credentials:'include',signal:AbortSignal.timeout(10000)})
 if(!res.ok)throw Error(path)
 return res.json()
}
async function openStory(){
 const id=params.get('comic')
 const requested=params.get('chapter')
 if(!id||id.startsWith('test-')){
  showReader(currentComicId,Number(requested||0))
  return
 }
 if(!/^[1-9][0-9]*$/.test(id))throw Error()
 const labels={HOAN_THANH:'Hoàn thành',DANG_TIEN_HANH:'Đang tiến hành',TAM_NGUNG:'Tạm ngưng'}
 const demo=params.get('demo')==='1'
 toggleImportBtnEl.hidden=true
 backReaderBtnEl.textContent='Đọc truyện'
 let source
 if(demo)source=zcSamples
 else{
  const [story,chapters]=await Promise.all([loadJSON('/api/stories/'+id),loadJSON('/api/stories/'+id+'/chapters')])
  source=[{...story,chapters}]
 }
 comics=source.map(b=>({
  id:String(b.id),demo,remote:!demo,title:b.title,author:b.authors.join(', '),
  genre:b.genres.join(', '),description:b.description,cover:b.cover,status:labels[b.status],
  chapters:b.chapters.map((ch,i)=>demo?
    {id:i+1,title:'Chương '+(i+1),pages:[ch]}:
    {id:ch.id,title:ch.title||'Chương '+ch.number})
 }))
 const comic=comics.find(c=>c.id===id)
 if(!comic)throw Error()
 if(!requested)showDetail(id)
 else showReader(id,comic.chapters.findIndex(c=>String(c.id)===requested))
}
openStory().catch(()=>showError('Không tải được truyện','Kiểm tra mã truyện hoặc kết nối máy chủ.'))
>>>>>>> origin/main:frontend/chitiettruyen/reader.js
