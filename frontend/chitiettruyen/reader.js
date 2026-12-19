/* =========================================================
   ZeroChapter TV2 — reader.js (Sạch, đồng bộ theme & nối bìa)
   ========================================================= */

(function () {
  "use strict";

  const LIBRARY_URL = "../giaodien/index.html";
  const READER_URL = "./reader.html";
  const THEME_STORAGE_KEY = "zerochapter_tv2_theme";

  // Điền đường dẫn ảnh bìa riêng cho từng truyện vào `cover` (ví dụ: "./covers/tr001.jpg").
  // Nếu `cover` để trống `""`, code sẽ thử các đường dẫn ứng viên theo `id` nếu có khai báo ở COVER_CANDIDATES,
  // hoặc tự động quay về ô mã màu + mã truyện của truyện hiện tại (không bao giờ giữ ảnh truyện cũ).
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

  function applyTheme(theme) {
    const isDark = theme === "cosmic";
    if (isDark) {
      root.setAttribute("data-theme", "cosmic");
    } else {
      root.removeAttribute("data-theme");
    }

    if (themeBtn) {
      themeBtn.textContent = isDark ? "☀️ Sáng" : "🌙 Tối";
      themeBtn.setAttribute("aria-pressed", String(isDark));
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? "cosmic" : "light");
    } catch (_) {}
  }

  let savedTheme = "cosmic";
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "cosmic";
  } catch (_) {}
  applyTheme(savedTheme);

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      const currentlyDark = root.getAttribute("data-theme") === "cosmic";
      applyTheme(currentlyDark ? "light" : "cosmic");
    });
  }

  window.addEventListener("storage", function (e) {
    if (e.key === THEME_STORAGE_KEY) {
      applyTheme(e.newValue === "cosmic" ? "cosmic" : "light");
    }
  });

  // Cập nhật link về trang Thư viện
  document
    .querySelectorAll("#libraryLink, #libraryBtn, #breadcrumbLibraryLink")
    .forEach(function (link) {
      if (link.tagName === "A") {
        link.setAttribute("href", LIBRARY_URL);
      }
    });

  // --- 2. Nối & hiển thị bìa theo từng truyện ---
  function getCoverCandidates(comic) {
    const list = [];
    const explicit = String((comic && comic.cover) || "").trim();
    if (explicit) {
      list.push(explicit);
    }
    if (comic && comic.id) {
      const lowerId = String(comic.id).toLowerCase();
      list.push(`./covers/${lowerId}.jpg`);
      list.push(`./covers/${lowerId}.png`);
      list.push(`./covers/${lowerId}.webp`);
      list.push(`../giaodien/covers/${lowerId}.jpg`);
      list.push(`../giaodien/covers/${lowerId}.png`);
    }
    return list;
  }

  function showFallbackCode(container, comic) {
    container.innerHTML = "";
    const span = document.createElement("span");
    span.className = "cover-code";
    span.textContent = comic.id;
    container.appendChild(span);
  }

  function renderCoverElement(container, comic) {
    if (!container) return;
    // Luôn xóa sạch bìa của truyện trước đó trước khi nối bìa mới
    container.innerHTML = "";

    const candidates = getCoverCandidates(comic);
    if (candidates.length === 0) {
      showFallbackCode(container, comic);
      return;
    }

    let attemptIndex = 0;
    const img = document.createElement("img");
    img.alt = `Bìa ${comic.title}`;

    function tryNextCandidate() {
      if (attemptIndex >= candidates.length) {
        showFallbackCode(container, comic);
        return;
      }
      const nextSrc = candidates[attemptIndex++];
      img.src = nextSrc;
    }

    img.addEventListener("error", tryNextCandidate);
    container.appendChild(img);
    tryNextCandidate();
  }

  // --- 3. Trang Chi tiết & Đọc truyện ---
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
    return (
      COMICS.find(function (c) {
        return c.id.toLowerCase() === clean;
      }) || COMICS[0]
    );
  }

  function openChapter(index, shouldScroll) {
    const chapters = currentComic.chapters || [];
    if (chapters.length === 0) return;

    currentChapterIndex = Math.max(0, Math.min(index, chapters.length - 1));
    const chap = chapters[currentChapterIndex];

    if (readerStoryName) readerStoryName.textContent = `${currentComic.id} · ${currentComic.title}`;
    if (readerChapterTitle) readerChapterTitle.textContent = chap.title;
    if (readerMeta) readerMeta.textContent = chap.meta || "";
    if (chapterContent) chapterContent.textContent = chap.content || "";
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

    // Nối bìa mới của truyện hiện tại và xóa sạch bìa cũ
    renderCoverElement(comicCover, comic);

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

  if (comicSelect) {
    comicSelect.addEventListener("change", function () {
      const nextUrl = `${READER_URL}?comic=${encodeURIComponent(this.value)}`;
      try {
        window.history.replaceState(null, "", nextUrl);
      } catch (_) {}
      renderComic(this.value);
    });
  }

  if (readFirstBtn) {
    readFirstBtn.addEventListener("click", function () {
      openChapter(0, true);
    });
  }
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
  if (prevChapterBtn) {
    prevChapterBtn.addEventListener("click", function () {
      openChapter(currentChapterIndex - 1, false);
    });
  }
  if (prevChapterBottomBtn) {
    prevChapterBottomBtn.addEventListener("click", function () {
      openChapter(currentChapterIndex - 1, false);
    });
  }
  if (nextChapterBtn) {
    nextChapterBtn.addEventListener("click", function () {
      openChapter(currentChapterIndex + 1, false);
    });
  }
  if (nextChapterBottomBtn) {
    nextChapterBottomBtn.addEventListener("click", function () {
      openChapter(currentChapterIndex + 1, false);
    });
  }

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