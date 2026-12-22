
/* ==========================================
   ZERO CHAPTER - TV2
   Chi tiết truyện và trải nghiệm đọc
   ========================================== */

(() => {
    "use strict";

    const $ = id => document.getElementById(id);

    const params = new URLSearchParams(location.search);

    const demo = params.get("demo") === "1";

    const state = {
        user: null,
        sessionKnown: false,
        favoritesReady: false,

        stories: [],
        story: null,
        chapters: [],
        chapterIndex: -1,

        favorites: new Set(),
        history: [],

        request: 0,
        busy: false,
        favoriteBusy: false,

        editingNote: null,
        noteKey: null
    };

    let saveQueue = Promise.resolve();
    let stopTracking = () => {};
    let saveCurrentPage = () => {};

    const DEFAULT_SETTINGS = {
        font: "Georgia",
        size: 20,
        line: "1.9",
        background: "default"
    };

    const SETTINGS_KEY = "zerochapter_tv2_reader_settings";

    // Dùng chung với thư viện của TV1.
    const GUEST_FAVORITES_KEY =
        demo ? "zerochapter_tv1_sample_favorites:guest" : "zerochapter_tv1_guest_favorites";

    let settings = { ...DEFAULT_SETTINGS };

    /* ==============================
       HÀM HỖ TRỢ
       ============================== */

    // Bản tĩnh dùng cùng kho mẫu với trang chủ, không ghi vào tài khoản thật.
    async function sampleData(path) {
        const stories = window.zcSamples;
        if (path === "stories") return stories;
        const [type, id, part] = path.split("/");
        const story = stories.find(book => sameId(book.id,
            type === "chapters" ? state.story?.id : id));
        if (!story) throw new Error("Không tìm thấy truyện mẫu");
        if (type === "stories" && !part) return story;
        if (type === "stories" && part === "chapters") {
            return story.chapters.map((_, i) => ({
                id: i + 1, storyId: story.id, number: i + 1, title: "Chương " + (i + 1)
            }));
        }
        if (type === "chapters" && story.chapters[id - 1]) {
            return {id: Number(id), storyId: story.id, text: story.chapters[id - 1]};
        }
        throw new Error("Không tìm thấy chương mẫu");
    }

    function api(path, method = "GET", body) {
        if (demo) return sampleData(path);
        if (!window.zcSession) {
            return Promise.reject(
                new Error("Thiếu session.js")
            );
        }

        return window.zcSession.api(path, method, body);
    }

    function sameId(a, b) {
        return String(a) === String(b);
    }

    function validId(id) {
        const number = Number(id);

        return Number.isSafeInteger(number) &&
               number > 0;
    }

    function readLocal(key, fallback) {
        try {
            return JSON.parse(
                localStorage.getItem(key) || "null"
            ) ?? fallback;
        } catch {
            return fallback;
        }
    }

    function writeLocal(key, value) {
        try {
            localStorage.setItem(
                key,
                JSON.stringify(value)
            );

            return true;
        } catch {
            return false;
        }
    }

    function safeImage(value) {
        if (typeof value !== "string" || !value.trim()) {
            return null;
        }

        try {
            const url = new URL(
                value,
                zcSession.base
            );

            if (["http:", "https:"].includes(url.protocol)) {
                return url.href;
            }
        } catch {
            return null;
        }

        return null;
    }

    function listText(value) {
        if (Array.isArray(value)) {
            return value.map(item => {
                if (typeof item === "string") {
                    return item;
                }

                return item?.name || "";
            }).filter(Boolean).join(", ") || "Chưa cập nhật";
        }

        return value || "Chưa cập nhật";
    }

    function statusText(status) {
        const labels = {
            HOAN_THANH: "Hoàn thành",
            DANG_TIEN_HANH: "Đang tiến hành",
            TAM_NGUNG: "Tạm ngưng"
        };

        return labels[status] ||
               status ||
               "Chưa cập nhật";
    }

    function chapterTitle(chapter) {
        return chapter.title ||
               `Chương ${chapter.number ?? ""}`;
    }

    function showMessage(message, retry = true) {
        $("messageText").textContent = message;
        $("messageBox").hidden = false;
        $("retryBtn").hidden = !retry;
    }

    function hideMessage() {
        $("messageBox").hidden = true;
    }

    function formatNumber(value) {
        if (
            value === null ||
            value === undefined ||
            value === "" ||
            !Number.isFinite(Number(value))
        ) {
            return "—";
        }

        return Number(value).toLocaleString("vi-VN");
    }

    function updateUrl(chapter = null, page = 1) {
        if (!state.story) return;

        const url = new URL(location.href);

        url.searchParams.set(
            "comic",
            state.story.id
        );

        if (!demo) url.searchParams.delete("demo");

        if (chapter) {
            url.searchParams.set("chapter", chapter.id);
            url.searchParams.set("page", page);
        } else {
            url.searchParams.delete("chapter");
            url.searchParams.delete("page");
        }

        history.replaceState(null, "", url);
    }

    function option(value, title) {
        const element = document.createElement("option");

        element.value = value;
        element.textContent = title;

        return element;
    }

    /* ==============================
       ĐĂNG NHẬP VÀ TÀI KHOẢN
       ============================== */

    async function loadAccount() {
        try {
            state.user = await zcSession.me();
            state.sessionKnown = true;

            if (state.user) {
                $("accountLink").textContent =
                    state.user.name ||
                    state.user.email ||
                    "Trang cá nhân";

                $("accountLink").href =
                    "../trang-ca-nhan/trangcanhan.html";

            } else {
                $("accountLink").textContent =
                    "Đăng nhập";

                $("accountLink").href =
                    "../login/login.html";
            }

        } catch {
            state.sessionKnown = false;
            state.user = null;

            $("accountNotice").textContent =
                "Chưa thể xác minh phiên đăng nhập.";
        }
    }

    async function loadPersonalData() {
        state.favoritesReady = false;

        if (!state.sessionKnown) return;

        if (!state.user) {
            const saved = readLocal(
                GUEST_FAVORITES_KEY, []
            );

            state.favorites = new Set(
                Array.isArray(saved)
                    ? saved.filter(validId).map(Number)
                    : []
            );

            state.history = [];
            state.favoritesReady = true;
            return;
        }

        const results = await Promise.allSettled([
            api("favorites"),
            api("history")
        ]);

        if (
            results[0].status === "fulfilled" &&
            Array.isArray(results[0].value)
        ) {
            state.favorites = new Set(
                results[0].value
                    .filter(validId)
                    .map(Number)
            );

            state.favoritesReady = true;

        } else {
            $("accountNotice").textContent =
                "Không tải được danh sách yêu thích.";
        }

        if (
            results[1].status === "fulfilled" &&
            Array.isArray(results[1].value)
        ) {
            state.history = results[1].value;

        } else {
            $("accountNotice").textContent +=
                " Không tải được lịch sử đọc.";
        }
    }

    /* ==============================
       GIAO DIỆN SÁNG / TỐI
       ============================== */

    function refreshTheme() {
        if (!window.zcAppearance) return;

        const theme = zcAppearance.current();

        zcAppearance.apply(theme, false);

        const dark = theme === "cosmic";

        $("themeToggle").textContent =
            dark ? "☀" : "☾";

        $("themeToggle").setAttribute(
            "aria-pressed",
            String(dark)
        );

        $("themeToggle").setAttribute(
            "aria-label",
            dark ? "Chế độ sáng" : "Chế độ tối"
        );
    }

    $("themeToggle").onclick = () => {
        if (!window.zcAppearance) return;

        const dark =
            zcAppearance.current() === "cosmic";

        zcAppearance.apply(
            dark ? "forest" : "cosmic"
        );

        refreshTheme();
    };

    window.addEventListener(
        "storage", refreshTheme
    );

    /* ==============================
       DANH SÁCH TRUYỆN
       ============================== */

    async function loadStories() {
        const result = await api("stories");

        if (!Array.isArray(result)) {
            throw new Error(
                "Dữ liệu danh sách truyện không hợp lệ."
            );
        }

        state.stories = result.filter(
            story => validId(story.id)
        );

        $("comicSelect").replaceChildren();

        for (const story of state.stories) {
            $("comicSelect").append(
                option(
                    story.id,
                    `${story.id} — ${story.title}`
                )
            );
        }
    }

    /* ==============================
       CHI TIẾT TRUYỆN
       ============================== */

    async function loadStory(
        id,
        chapterId = null,
        initialPage = 1
    ) {
        if (!validId(id)) {
            showMessage("Mã truyện không hợp lệ.");
            return;
        }

        saveCurrentPage();
        stopTracking();

        const request = ++state.request;

        state.busy = true;
        state.story = null;

        $("detailView").hidden = true;
        $("readerView").hidden = true;
        $("journalPanel").hidden = true;
        $("backDetailBtn").hidden = true;
        $("comicSelect").disabled = true;

        showMessage("Đang tải thông tin truyện...", false);

        try {
            const [story, chapters] = await Promise.all([
                api(`stories/${id}`),
                api(`stories/${id}/chapters`)
            ]);

            if (request !== state.request) return;

            if (!story || !sameId(story.id, id)) {
                throw new Error("Không tìm thấy truyện");
            }

            if (!Array.isArray(chapters)) {
                throw new Error("Danh sách chương không hợp lệ");
            }

            state.story = story;

            state.chapters = chapters
                .filter(chapter =>
                    validId(chapter.id) &&
                    (
                        chapter.storyId == null ||
                        sameId(chapter.storyId, story.id)
                    )
                )
                .sort((a, b) =>
                    Number(a.number) - Number(b.number)
                );

            state.chapterIndex = -1;

            const select = $("comicSelect");

            if (
                !Array.from(select.options).some(
                    item => sameId(item.value, id)
                )
            ) {
                select.append(
                    option(id, `${id} — ${story.title}`)
                );
            }

            select.value = String(id);

            renderStory();
            renderChapters();

            state.busy = false;

            showDetail();

            if (chapterId !== null) {
                const index = state.chapters.findIndex(
                    chapter => sameId(chapter.id, chapterId)
                );

                if (index >= 0) {
                    await openChapter(index, initialPage);
                } else {
                    showMessage(
                        "Chương không còn tồn tại. " +
                        "Vui lòng chọn chương khác."
                    );
                }
            }

        } catch (error) {
            if (request !== state.request) return;

            showMessage(
                error.status === 404
                    ? "Truyện không tồn tại hoặc đã bị xóa."
                    : "Không tải được truyện. Kiểm tra Backend."
            );

        } finally {
            if (request === state.request) {
                state.busy = false;
                $("comicSelect").disabled = false;
            }
        }
    }

    function renderStory() {
        const story = state.story;

        if (!story) return;

        document.title =
            `${story.title} — ZeroChapter`;

        $("comicTitle").textContent =
            story.title || "Chưa có tên";

        $("comicAuthor").textContent =
            listText(story.authors ?? story.author);

        $("comicGenre").textContent =
            listText(story.genres ?? story.genre);

        $("comicStatus").textContent =
            statusText(story.status);

        $("comicDesc").textContent =
            story.description || "Chưa có giới thiệu.";

        // Chỉ hiển thị rating và lượt xem nếu API có dữ liệu.
        $("comicRating").textContent = formatNumber(
            story.rating ??
            story.averageRating ??
            story.average_rating
        );

        $("comicViews").textContent = formatNumber(
            story.views ??
            story.viewCount ??
            story.view_count
        );

        const cover = $("comicCover");
        const fallback = $("coverFallback");

        fallback.textContent =
            story.title || "ZERO CHAPTER";

        fallback.hidden = false;
        cover.hidden = true;
        cover.removeAttribute("src");

        const source = safeImage(story.cover);

        if (source) {
            cover.onload = () => {
                cover.hidden = false;
                fallback.hidden = true;
            };

            cover.onerror = () => {
                cover.hidden = true;
                fallback.hidden = false;
            };

            cover.src = source;
        }

        renderFavorite();
        renderContinue();
    }

    function renderChapters() {
        const container = $("chapterList");

        container.replaceChildren();

        $("chapterCountLabel").textContent =
            `${state.chapters.length} chương`;

        $("chapterSelect").replaceChildren();

        const empty = state.chapters.length === 0;

        $("readFirstBtn").disabled = empty;
        $("readLatestBtn").disabled = empty;

        if (empty) {
            const li = document.createElement("li");

            li.className = "muted";
            li.textContent =
                "Truyện này chưa có chương.";

            container.append(li);

            return;
        }

        state.chapters.forEach((chapter, index) => {
            const li = document.createElement("li");

            const button = document.createElement("button");
            button.type = "button";
            button.className = "chapter-item";

            const name = document.createElement("span");
            name.textContent = chapterTitle(chapter);

            const text = document.createElement("span");
            text.textContent = "Đọc →";

            button.append(name, text);

            button.onclick = () => openChapter(index);

            li.append(button);
            container.append(li);

            $("chapterSelect").append(
                option(index, chapterTitle(chapter))
            );
        });
    }

    function showDetail() {
        if (!state.story) return;

        saveCurrentPage();
        stopTracking();

        ++state.request;

        state.busy = false;
        state.chapterIndex = -1;

        hideMessage();

        $("comicSelect").disabled = false;
        $("detailView").hidden = false;
        $("readerView").hidden = true;
        $("backDetailBtn").hidden = true;
        $("journalPanel").hidden = false;

        updateUrl();
        renderContinue();
        renderNotes();

        window.scrollTo(0, 0);
    }

    /* ==============================
       YÊU THÍCH
       ============================== */

    function renderFavorite() {
        if (!state.story) return;

        const active = state.favorites.has(
            Number(state.story.id)
        );

        $("favoriteBtn").textContent =
            active ? "♥ Đã yêu thích" : "♡ Yêu thích";

        $("favoriteBtn").setAttribute(
            "aria-pressed",
            String(active)
        );

        $("favoriteBtn").disabled =
            !state.favoritesReady || state.favoriteBusy;
    }

    async function toggleFavorite() {
        if (
            !state.story ||
            !state.favoritesReady ||
            state.favoriteBusy
        ) {
            return;
        }

        const id = Number(state.story.id);
        const active = state.favorites.has(id);

        state.favoriteBusy = true;
        renderFavorite();

        try {
            if (state.user) {
                if (active) {
                    await api(
                        `favorites/${id}`,
                        "DELETE"
                    );
                } else {
                    await api(
                        "favorites",
                        "POST",
                        { storyId: id }
                    );
                }
            }

            const next = new Set(state.favorites);

            if (active) {
                next.delete(id);
            } else {
                next.add(id);
            }

            if (!state.user) {
                if (!writeLocal(
                    GUEST_FAVORITES_KEY,
                    [...next]
                )) {
                    throw new Error("Không lưu được");
                }
            }

            state.favorites = next;

            $("accountNotice").textContent = "";

        } catch {
            $("accountNotice").textContent =
                "Không cập nhật được yêu thích. Hãy thử lại.";

        } finally {
            state.favoriteBusy = false;
            renderFavorite();
        }
    }

    $("favoriteBtn").onclick = toggleFavorite;

    /* ==============================
       NỘI DUNG CHƯƠNG
       ============================== */

    function makeReadingItems(data) {
        if (
            Array.isArray(data.items) &&
            data.items.length
        ) {
            return data.items;
        }

        // Hỗ trợ phản hồi từ các phiên bản API cũ.
        const items = [];

        if (typeof data.text === "string" && data.text.trim()) {
            items.push({
                page_number: 1,
                page_type: "text",
                content: data.text
            });
        }

        if (Array.isArray(data.pages)) {
            for (const page of data.pages) {
                const number = items.length + 1;

                if (typeof page === "object" && page !== null) {
                    items.push({
                        page_number: number,
                        page_type: page.page_type || "image",
                        content:
                            page.content ??
                            page.imageUrl ??
                            page.url ??
                            ""
                    });

                } else if (typeof page === "string") {
                    items.push({
                        page_number: number,
                        page_type: /^https?:\/\//i.test(page)
                            ? "image"
                            : "text",
                        content: page
                    });
                }
            }
        }

        return items;
    }

    function renderReadingItems(items) {
        const container = $("chapterPagesBox");

        container.replaceChildren();

        for (const item of items) {
            const section = document.createElement("section");

            section.className = "reading-page";

            section.dataset.pageNumber =
                String(
                    Math.max(
                        1,
                        Number(item.page_number) || 1
                    )
                );

            if (item.page_type === "image") {
                const url = safeImage(item.content);

                if (url) {
                    const image = document.createElement("img");

                    image.src = url;

                    image.alt =
                        `Trang ${section.dataset.pageNumber}`;

                    image.referrerPolicy = "no-referrer";

                    image.onerror = () => {
                        const message =
                            document.createElement("p");

                        message.textContent =
                            "Không tải được ảnh trang này.";

                        image.replaceWith(message);
                    };

                    section.append(image);

                } else {
                    section.textContent =
                        "Đường dẫn hình ảnh không hợp lệ.";
                }

            } else if (item.page_type === "text") {
                const text = document.createElement("p");

                // Không dùng innerHTML với dữ liệu API.
                text.textContent =
                    String(item.content ?? "");

                section.append(text);
            }

            container.append(section);
        }

        if (!container.children.length) {
            container.textContent =
                "Chương này chưa có nội dung.";
        }
    }

    async function openChapter(index, initialPage = 1) {
        if (!state.story) return;

        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= state.chapters.length
        ) {
            return;
        }

        saveCurrentPage();
        stopTracking();

        const request = ++state.request;
        const story = state.story;
        const chapter = state.chapters[index];

        state.busy = true;

        $("comicSelect").disabled = true;
        $("detailView").hidden = true;
        $("readerView").hidden = true;
        $("journalPanel").hidden = true;
        $("backDetailBtn").hidden = false;

        showMessage("Đang tải nội dung chương...", false);

        try {
            const data = await api(
                `chapters/${chapter.id}`
            );

            if (request !== state.request) return;

            if (!data || typeof data !== "object") {
                throw new Error("Nội dung không hợp lệ");
            }

            if (
                data.storyId != null &&
                !sameId(data.storyId, story.id)
            ) {
                throw new Error("Chương không thuộc truyện");
            }

            if (
                data.id != null &&
                !sameId(data.id, chapter.id)
            ) {
                throw new Error("Sai mã chương");
            }

            state.chapterIndex = index;

            $("readerComicSub").textContent =
                story.title;

            $("readerChapterHeading").textContent =
                chapterTitle(chapter);

            $("chapterSelect").value = String(index);

            $("saveStatus").textContent = "";

            const items = makeReadingItems(data);

            renderReadingItems(items);
            updateChapterControls();

            hideMessage();

            $("readerView").hidden = false;
            $("journalPanel").hidden = false;

            const page = Math.max(
                1,
                Math.floor(Number(initialPage) || 1)
            );

            updateUrl(chapter, page);

            applySettings();
            renderNotes();

            await restorePosition(page);

            if (request !== state.request) return;

            if (items.length) {
                startTracking(story, chapter);
            }

        } catch (error) {
            if (request !== state.request) return;

            showDetail();

            showMessage(
                error.status === 404
                    ? "Chương đã bị xóa hoặc không còn tồn tại."
                    : "Không tải được nội dung chương."
            );

        } finally {
            if (request === state.request) {
                state.busy = false;
                $("comicSelect").disabled = false;
            }
        }
    }

    function updateChapterControls() {
        const index = state.chapterIndex;
        const total = state.chapters.length;

        const indicator = `${index + 1} / ${total}`;

        $("chapterIndicatorTop").textContent = indicator;
        $("chapterIndicatorBottom").textContent = indicator;

        $("prevChapterTop").disabled = index <= 0;
        $("prevChapterBottom").disabled = index <= 0;

        $("nextChapterTop").disabled =
            index >= total - 1;

        $("nextChapterBottom").disabled =
            index >= total - 1;
    }

    function stepChapter(step) {
        if (state.busy) return;

        openChapter(state.chapterIndex + step);
    }

    $("readFirstBtn").onclick =
        () => openChapter(0);

    $("readLatestBtn").onclick =
        () => openChapter(state.chapters.length - 1);

    $("prevChapterTop").onclick =
        () => stepChapter(-1);

    $("prevChapterBottom").onclick =
        () => stepChapter(-1);

    $("nextChapterTop").onclick =
        () => stepChapter(1);

    $("nextChapterBottom").onclick =
        () => stepChapter(1);

    $("chapterSelect").onchange = event => {
        openChapter(Number(event.target.value));
    };

    $("backDetailBtn").onclick = showDetail;

    $("comicSelect").onchange = event => {
        loadStory(event.target.value);
    };

    /* ==============================
       LƯU VÀ KHÔI PHỤC TIẾN ĐỘ
       ============================== */

    function renderContinue() {
        const button = $("continueBtn");

        button.hidden = true;

        if (!state.story || !state.user) return;

        const last = state.history.find(item =>
            sameId(item.storyId, state.story.id)
        );

        if (!last) return;

        const index = state.chapters.findIndex(
            chapter => sameId(chapter.id, last.chapterId)
        );

        if (index < 0) return;

        button.hidden = false;

        button.textContent =
            `Đọc tiếp · Chương ${
                state.chapters[index].number ?? index + 1
            }`;

        button.onclick = () =>
            openChapter(index, last.pageNumber);
    }

    async function restorePosition(pageNumber) {
        const pages = Array.from(
            $("chapterPagesBox").querySelectorAll(
                ".reading-page"
            )
        );

        const target = pages.find(page =>
            sameId(page.dataset.pageNumber, pageNumber)
        );

        await new Promise(resolve => {
            requestAnimationFrame(() => {
                requestAnimationFrame(resolve);
            });
        });

        if (target && pageNumber > 1) {
            // Chờ ảnh phía trước ổn định để hạn chế lệch vị trí.
            const previousPages = pages.slice(
                0, pages.indexOf(target)
            );

            const images = previousPages.flatMap(
                page => Array.from(
                    page.querySelectorAll("img")
                )
            );

            await Promise.race([
                Promise.allSettled(
                    images.map(image =>
                        image.decode()
                    )
                ),
                new Promise(resolve =>
                    setTimeout(resolve, 2500)
                )
            ]);

            if (target.isConnected) {
                target.scrollIntoView({
                    block: "start",
                    behavior: "instant"
                });
            }

        } else {
            window.scrollTo(0, 0);
        }
    }

    function startTracking(story, chapter) {
        stopTracking();

        const pages = Array.from(
            $("chapterPagesBox").querySelectorAll(
                ".reading-page"
            )
        );

        if (!pages.length) return;

        let timer;
        let lastSaved = null;

        const accountId = state.user?.id;
        const request = state.request;

        function currentPage() {
            let selected = pages[0];

            for (const page of pages) {
                if (
                    page.getBoundingClientRect().top
                    <= window.innerHeight * 0.4
                ) {
                    selected = page;
                }
            }

            return Math.max(
                1,
                Number(selected.dataset.pageNumber) || 1
            );
        }

        function save() {
            if (request !== state.request) return;

            const pageNumber = currentPage();

            updateUrl(chapter, pageNumber);

            if (!accountId) {
                $("saveStatus").textContent =
                    "Đăng nhập để lưu tiến độ đọc.";

                return;
            }

            if (pageNumber === lastSaved) return;

            lastSaved = pageNumber;

            const body = {
                storyId: Number(story.id),
                chapterId: Number(chapter.id),
                pageNumber
            };

            $("saveStatus").textContent =
                "Đang lưu tiến độ...";

            // Gửi tuần tự để tránh ghi đè sai thứ tự.
            saveQueue = saveQueue
                .then(async () => {
                    if (!sameId(state.user?.id, accountId)) {
                        return;
                    }

                    await api("history", "PUT", body);

                    const oldIndex = state.history.findIndex(
                        item => sameId(
                            item.storyId,
                            story.id
                        )
                    );

                    if (oldIndex >= 0) {
                        state.history[oldIndex] = body;
                    } else {
                        state.history.push(body);
                    }

                    if (request === state.request) {
                        $("saveStatus").textContent =
                            "Đã lưu tiến độ đọc.";
                    }
                })
                .catch(() => {
                    lastSaved = null;

                    if (request === state.request) {
                        $("saveStatus").textContent =
                            "Chưa lưu được tiến độ đọc.";
                    }
                });
        }

        function onScroll() {
            clearTimeout(timer);
            timer = setTimeout(save, 350);
        }

        window.addEventListener(
            "scroll", onScroll, { passive: true }
        );

        saveCurrentPage = save;

        stopTracking = () => {
            clearTimeout(timer);

            window.removeEventListener(
                "scroll", onScroll
            );

            stopTracking = () => {};
            saveCurrentPage = () => {};
        };

        save();
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            saveCurrentPage();
        }
    });

    window.addEventListener("pagehide", () => {
        saveCurrentPage();
    });

    /* ==============================
       TÙY CHỈNH TRÌNH ĐỌC
       ============================== */

    function loadSettings() {
        const stored = readLocal(SETTINGS_KEY, {});

        settings = {
            ...DEFAULT_SETTINGS,
            ...(stored && typeof stored === "object"
                ? stored
                : {})
        };

        const allowedFonts = [
            "Georgia",
            "Be Vietnam Pro",
            "Arial",
            "Times New Roman"
        ];

        if (!allowedFonts.includes(settings.font)) {
            settings.font = DEFAULT_SETTINGS.font;
        }

        settings.size = Math.min(
            32,
            Math.max(14, Number(settings.size) || 20)
        );

        if (
            !["1.6", "1.9", "2.2"].includes(
                String(settings.line)
            )
        ) {
            settings.line = "1.9";
        }

        if (
            !["default", "white", "sepia", "dark"].includes(
                settings.background
            )
        ) {
            settings.background = "default";
        }

        syncSettingsControls();
        applySettings();
    }

    function syncSettingsControls() {
        $("fontFamily").value = settings.font;
        $("fontSize").value = settings.size;
        $("fontSizeLabel").textContent = settings.size;
        $("lineHeight").value = settings.line;
        $("readingBackground").value = settings.background;
    }

    function applySettings() {
        const content = $("chapterPagesBox");

        content.style.setProperty(
            "--reading-font",
            `"${settings.font}", serif`
        );

        content.style.setProperty(
            "--reading-size",
            `${settings.size}px`
        );

        content.style.setProperty(
            "--reading-line",
            settings.line
        );

        content.dataset.background =
            settings.background;
    }

    function saveSettings() {
        settings = {
            font: $("fontFamily").value,
            size: Number($("fontSize").value),
            line: $("lineHeight").value,
            background: $("readingBackground").value
        };

        $("fontSizeLabel").textContent =
            settings.size;

        applySettings();

        writeLocal(SETTINGS_KEY, settings);
    }

    $("fontFamily").onchange = saveSettings;
    $("fontSize").oninput = saveSettings;
    $("lineHeight").onchange = saveSettings;
    $("readingBackground").onchange = saveSettings;

    $("resetSettings").onclick = () => {
        settings = { ...DEFAULT_SETTINGS };

        syncSettingsControls();
        applySettings();

        writeLocal(SETTINGS_KEY, settings);
    };

    /* ==============================
       NHẬT KÝ CÁ NHÂN CỤC BỘ
       Không gửi dữ liệu lên Backend
       ============================== */

    function journalKey() {
        if (!state.story || !state.sessionKnown) {
            return null;
        }

        const account = state.user
            ? `user:${state.user.id}`
            : "guest";

        // Tách dữ liệu theo môi trường Backend, tài khoản
        // và mã truyện để tránh trộn lẫn ghi chú.
        return [
            "zerochapter_tv2_notes",
            demo ? "sample" : zcSession.base.href,
            account,
            state.story.id
        ].map(encodeURIComponent).join(":");
    }

    function getNotes() {
        const key = journalKey();

        if (!key) return [];

        const notes = readLocal(key, []);

        return Array.isArray(notes)
            ? notes.filter(item =>
                item &&
                typeof item.id === "string" &&
                typeof item.content === "string"
            )
            : [];
    }

    function setNotes(notes) {
        const key = journalKey();

        return key
            ? writeLocal(key, notes)
            : false;
    }

    function resetNoteForm() {
        state.editingNote = null;

        $("noteInput").value = "";

        $("saveNoteBtn").textContent =
            "Lưu ghi chú";

        $("cancelNoteBtn").hidden = true;
    }

    function renderNotes() {
        const key = journalKey();

        if (state.noteKey !== key) {
            resetNoteForm();
            state.noteKey = key;
        }

        const list = $("noteList");

        list.replaceChildren();

        $("noteInput").disabled = !key;
        $("saveNoteBtn").disabled = !key;

        if (!key) {
            $("noteStatus").textContent =
                "Chưa xác minh được tài khoản.";

            return;
        }

        $("noteStatus").textContent =
            state.user
                ? "Nhật ký của tài khoản trên thiết bị này."
                : "Nhật ký của khách trên thiết bị này.";

        const notes = getNotes();

        if (!notes.length) {
            const empty = document.createElement("p");

            empty.className = "muted";
            empty.textContent = "Chưa có ghi chú nào.";

            list.append(empty);

            return;
        }

        notes.forEach(note => {
            const card = document.createElement("article");
            card.className = "note-card";

            const meta = document.createElement("div");
            meta.className = "note-meta";

            const date = new Date(
                note.updatedAt || note.createdAt
            );

            const dateLabel = Number.isNaN(date.getTime())
                ? ""
                : date.toLocaleString("vi-VN");

            meta.textContent = [
                note.chapterTitle,
                dateLabel
            ].filter(Boolean).join(" · ");

            const content = document.createElement("p");

            content.className = "note-content";
            content.textContent = note.content;

            const actions = document.createElement("div");
            actions.className = "note-actions";

            const edit = document.createElement("button");

            edit.type = "button";
            edit.className = "btn btn-outline";
            edit.textContent = "Chỉnh sửa";

            edit.onclick = () => {
                state.editingNote = note.id;

                $("noteInput").value = note.content;

                $("saveNoteBtn").textContent =
                    "Cập nhật ghi chú";

                $("cancelNoteBtn").hidden = false;

                $("noteInput").focus();
            };

            const remove = document.createElement("button");

            remove.type = "button";
            remove.className = "btn btn-danger";
            remove.textContent = "Xóa";

            remove.onclick = () => {
                if (!confirm("Xóa ghi chú này?")) return;

                const next = getNotes().filter(
                    item => item.id !== note.id
                );

                if (setNotes(next)) {
                    if (state.editingNote === note.id) {
                        resetNoteForm();
                    }

                    renderNotes();

                    $("noteStatus").textContent =
                        "Đã xóa ghi chú.";

                } else {
                    $("noteStatus").textContent =
                        "Không thể xóa ghi chú.";
                }
            };

            actions.append(edit, remove);
            card.append(meta, content, actions);
            list.append(card);
        });
    }

    $("noteForm").onsubmit = event => {
        event.preventDefault();

        if (!journalKey()) return;

        const content = $("noteInput").value.trim();

        if (!content) return;

        const notes = getNotes();

        const now = new Date().toISOString();

        if (state.editingNote) {
            const note = notes.find(item =>
                item.id === state.editingNote
            );

            if (!note) {
                resetNoteForm();
                renderNotes();
                return;
            }

            note.content = content;
            note.updatedAt = now;

        } else {
            const chapter =
                state.chapters[state.chapterIndex];

            notes.unshift({
                id: crypto.randomUUID
                    ? crypto.randomUUID()
                    : `${Date.now()}-${Math.random()}`,

                chapterId: chapter?.id ?? null,

                chapterTitle: chapter
                    ? chapterTitle(chapter)
                    : "Ghi chú về truyện",

                content,
                createdAt: now,
                updatedAt: now
            });
        }

        if (!setNotes(notes)) {
            $("noteStatus").textContent =
                "Không lưu được. Bộ nhớ trình duyệt có thể đã đầy.";

            return;
        }

        resetNoteForm();
        renderNotes();

        $("noteStatus").textContent =
            "Đã lưu ghi chú trên thiết bị này.";
    };

    $("cancelNoteBtn").onclick = resetNoteForm;

    /* ==============================
       ĐỒNG BỘ KHI QUAY LẠI TRANG
       ============================== */

    window.addEventListener("storage", event => {
        if (
            !state.user &&
            event.key === GUEST_FAVORITES_KEY
        ) {
            const saved = readLocal(
                GUEST_FAVORITES_KEY, []
            );

            state.favorites = new Set(
                Array.isArray(saved)
                    ? saved.filter(validId).map(Number)
                    : []
            );

            renderFavorite();
        }

        if (event.key === journalKey()) {
            renderNotes();
        }
    });

    window.addEventListener("pageshow", event => {
        refreshTheme();

        if (event.persisted) {
            // Xác minh lại phiên và dữ liệu nếu quay lại
            // từ bộ nhớ đệm lịch sử của trình duyệt.
            location.reload();
        }
    });

    $("retryBtn").onclick = () => location.reload();

    /* ==============================
       KHỞI ĐỘNG TRANG
       ============================== */

    async function init() {
        refreshTheme();
        loadSettings();

        showMessage("Đang kết nối ZeroChapter...", false);

        try {
            if (!window.zcSession) {
                throw new Error("Thiếu session.js");
            }

            if (demo) {
                state.sessionKnown = true;
                $("accountNotice").textContent = "Đang đọc truyện mẫu.";
            } else {
                await loadAccount();
            }
            await loadPersonalData();

            await loadStories();

            const id =
                params.get("comic") ||
                params.get("id") ||
                state.stories[0]?.id;

            if (!id) {
                showMessage(
                    "Thư viện chưa có truyện."
                );

                return;
            }

            await loadStory(
                id,
                params.get("chapter"),
                params.get("page") || 1
            );

        } catch (error) {
            console.error("TV2:", error);

            showMessage(
                "Không kết nối được Backend ZeroChapter. " +
                "Vui lòng kiểm tra máy chủ và cấu hình API."
            );
        }
    }

    init();

})();
