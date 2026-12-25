
/* ==========================================
   ZERO CHAPTER - TV2
   Chi tiết truyện và trải nghiệm đọc
   ========================================== */

(() => {
    "use strict";

    const $ = id => document.getElementById(id);

    const params = new URLSearchParams(location.search);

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
        font: "Lora",
        size: 20,
        line: "1.9",
        background: "default"
    };

    const SETTINGS_KEY =
        "zerochapter_tv2_reader_settings";

    const GUEST_FAVORITES_KEY =
        "zerochapter_tv1_guest_favorites";

    let settings = { ...DEFAULT_SETTINGS };


    /* ======================================
       01. CÁC HÀM HỖ TRỢ
       ====================================== */

    function api(path, method = "GET", body) {
        if (!window.zcSession) {
            return Promise.reject(
                new Error("Không tìm thấy session.js")
            );
        }

        return window.zcSession.api(
            path,
            method,
            body
        );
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
        if (
            typeof value !== "string" ||
            !value.trim()
        ) {
            return null;
        }

        try {
            const url = new URL(
                value,
                window.zcSession?.base || location.href
            );

            if (
                ["http:", "https:"].includes(
                    url.protocol
                )
            ) {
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

            }).filter(Boolean).join(", ")
                || "Chưa cập nhật";
        }

        if (typeof value === "object" && value) {
            return value.name || "Chưa cập nhật";
        }

        return value || "Chưa cập nhật";
    }

    function statusText(status) {
        const labels = {
            HOAN_THANH: "Hoàn thành",
            DANG_TIEN_HANH: "Đang tiến hành",
            TAM_NGUNG: "Tạm ngưng",
            completed: "Hoàn thành",
            ongoing: "Đang tiến hành"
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

        url.searchParams.delete("demo");

        if (chapter) {

            url.searchParams.set(
                "chapter",
                chapter.id
            );

            url.searchParams.set(
                "page",
                page
            );

        } else {

            url.searchParams.delete("chapter");
            url.searchParams.delete("page");
        }

        history.replaceState(null, "", url);
    }

    function option(value, title) {
        const element =
            document.createElement("option");

        element.value = value;
        element.textContent = title;

        return element;
    }


    /* ======================================
       02. TÀI KHOẢN
       ====================================== */

    async function loadAccount() {
        try {
            const result = await zcSession.me();

            state.user = result?.user ?? result;

            if (!state.user?.id) {
                state.user = null;
            }

            state.sessionKnown = true;

            if (state.user) {

                const label =
                    state.user.name ||
                    state.user.email ||
                    "Trang cá nhân";

                $("accountLink").textContent =
                    state.user.role === "admin"
                        ? `${label} (Admin)`
                        : label;

                $("accountLink").href =
                    "../trang-ca-nhan/trangcanhan.html";

                if ($("readerLogoutBtn")) {
                    $("readerLogoutBtn").hidden = false;
                }

            } else {

                $("accountLink").textContent =
                    "Đăng nhập";

                $("accountLink").href =
                    "../login/login.html";

                if ($("readerLogoutBtn")) {
                    $("readerLogoutBtn").hidden = true;
                }
            }

        } catch (error) {

            state.user = null;

            if ($("readerLogoutBtn")) {
                $("readerLogoutBtn").hidden = true;
            }

            state.sessionKnown =
                Number(error?.status) === 401;

            if (!state.sessionKnown) {

                $("accountNotice").textContent =
                    "Chưa thể xác minh phiên đăng nhập.";
            }
        }

        refreshCommentUser();

        if (typeof renderNotes === "function" && state.story) {
            renderNotes();
        }
    }

    function currentUsername() {
        return String(
            state.user?.displayName ||
            state.user?.display_name ||
            state.user?.name ||
            state.user?.email?.split("@")[0] ||
            "Khách"
        );
    }

    function refreshCommentUser() {
        const name = currentUsername();

        $("currentCommentUser").textContent =
            state.user?.role === "admin"
                ? `${name} (Admin)`
                : name;

        $("currentAvatar").textContent =
            name.charAt(0).toUpperCase() || "K";
    }

    if ($("readerLogoutBtn")) {
        $("readerLogoutBtn").onclick = async () => {
            const btn = $("readerLogoutBtn");
            btn.disabled = true;
            try {
                await api("auth/logout", "POST");
            } catch {
                /* Xóa phiên cục bộ kể cả khi máy chủ không phản hồi */
            } finally {
                btn.disabled = false;
                zcSession.clearSession();
                state.user = null;
                state.sessionKnown = true;
                if (state.editingNote !== null) {
                    resetNoteForm();
                }
                $("accountLink").textContent = "Đăng nhập";
                $("accountLink").href = "../login/login.html";
                btn.hidden = true;
                state.favorites = getGuestFavorites();
                state.history = [];
                state.favoritesReady = true;
                renderFavorite();
                renderContinue();
                renderNotes();
            }
        };
    }

    function getGuestFavorites() {
        const saved = readLocal(
            GUEST_FAVORITES_KEY,
            []
        );

        return new Set(
            Array.isArray(saved)
                ? saved.filter(validId).map(Number)
                : []
        );
    }

    async function loadPersonalData() {

        state.favoritesReady = false;

        if (!state.sessionKnown) return;

        if (!state.user) {

            state.favorites = getGuestFavorites();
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
                results[0].value.map(item => {
                    return typeof item === "object"
                        ? item.storyId ?? item.story_id
                        : item;
                }).filter(validId).map(Number)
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


    /* ======================================
       03. GIAO DIỆN SÁNG / TỐI
       ====================================== */

    function refreshTheme() {

        let theme =
            document.documentElement.dataset.theme ||
            "forest";

        if (window.zcAppearance) {

            theme = zcAppearance.current();

            zcAppearance.apply(theme, false);
        }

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

        if (window.zcAppearance) {

            const dark =
                zcAppearance.current() === "cosmic";

            zcAppearance.apply(
                dark ? "forest" : "cosmic"
            );

        } else {

            const root = document.documentElement;

            root.dataset.theme =
                root.dataset.theme === "cosmic"
                    ? "forest"
                    : "cosmic";
        }

        refreshTheme();
    };


    /* ======================================
       04. DANH SÁCH TRUYỆN
       ====================================== */

    async function loadStories() {

        const result = await api("stories");

        if (!Array.isArray(result)) {

            throw new Error(
                "Danh sách truyện không hợp lệ."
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


    /* ======================================
       05. CHI TIẾT TRUYỆN
       ====================================== */

    async function loadStory(
        id,
        chapterId = null,
        initialPage = 1
    ) {

        if (!validId(id)) {

            showMessage(
                "Mã truyện không hợp lệ."
            );

            return;
        }

        saveCurrentPage();
        stopTracking();

        const request = ++state.request;

        state.busy = true;
        state.story = null;
        state.chapterIndex = -1;

        $("detailView").hidden = true;
        $("readerView").hidden = true;
        $("journalPanel").hidden = true;
        $("backDetailBtn").hidden = true;
        $("comicSelect").disabled = true;

        showMessage(
            "Đang tải thông tin truyện...",
            false
        );

        try {

            const [story, chapters] =
                await Promise.all([
                    api(`stories/${id}`),
                    api(`stories/${id}/chapters`)
                ]);

            if (request !== state.request) return;

            if (
                !story ||
                !sameId(story.id, id)
            ) {

                throw new Error(
                    "Không tìm thấy truyện."
                );
            }

            if (!Array.isArray(chapters)) {

                throw new Error(
                    "Danh sách chương không hợp lệ."
                );
            }

            state.story = story;

            state.chapters = chapters
                .filter(chapter => {

                    const parent =
                        chapter.storyId ??
                        chapter.story_id;

                    return validId(chapter.id) &&
                        (
                            parent == null ||
                            sameId(parent, story.id)
                        );
                })
                .sort((a, b) =>

                    Number(
                        a.number ?? a.chapter_number
                    ) -

                    Number(
                        b.number ?? b.chapter_number
                    )
                );

            const select = $("comicSelect");

            if (
                !Array.from(select.options).some(
                    item => sameId(item.value, id)
                )
            ) {

                select.append(
                    option(
                        id,
                        `${id} — ${story.title}`
                    )
                );
            }

            select.value = String(id);

            renderStory();
            renderChapters();

            state.busy = false;

            showDetail();

            if (chapterId !== null) {

                const index =
                    state.chapters.findIndex(
                        chapter =>
                            sameId(chapter.id, chapterId)
                    );

                if (index >= 0) {

                    await openChapter(
                        index,
                        initialPage
                    );

                } else {

                    showMessage(
                        "Chương không còn tồn tại. " +
                        "Vui lòng chọn chương khác."
                    );
                }
            }

        } catch (error) {

            if (request !== state.request) return;

            console.error("TV2 loadStory:", error);

            showMessage(
                Number(error.status) === 404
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
            story.description ||
            "Chưa có giới thiệu.";


        const cover = $("comicCover");
        const fallback = $("coverFallback");

        fallback.textContent =
            story.title || "ZERO CHAPTER";

        fallback.hidden = false;

        cover.hidden = true;
        cover.onload = null;
        cover.onerror = null;
        cover.removeAttribute("src");
        cover.alt = story.title
            ? `Ảnh bìa ${story.title}`
            : "Ảnh bìa truyện";

        const source = safeImage(
            story.cover ??
            story.coverUrl ??
            story.cover_url
        );

        if (source) {

            const showCover = () => {

                cover.hidden = false;
                fallback.hidden = true;
            };

            cover.onload = showCover;

            cover.onerror = () => {

                cover.hidden = true;
                fallback.hidden = false;
            };

            cover.src = source;

            if (cover.complete && cover.naturalWidth > 0) {
                showCover();
            }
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

        const empty =
            state.chapters.length === 0;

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

            const li =
                document.createElement("li");

            const button =
                document.createElement("button");

            button.type = "button";
            button.className = "chapter-item";

            const name =
                document.createElement("span");

            name.textContent =
                chapterTitle(chapter);

            const text =
                document.createElement("span");

            text.textContent = "Đọc →";

            button.append(name, text);

            button.onclick = () =>
                openChapter(index);

            li.append(button);
            container.append(li);

            $("chapterSelect").append(
                option(
                    index,
                    chapterTitle(chapter)
                )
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

        // Hiển thị khu vực bình luận.
        $("journalPanel").hidden = false;

        updateUrl();

        renderContinue();
        loadComments();

        window.scrollTo(0, 0);
    }

    $("commentShortcut").onclick = () => {

        $("journalPanel").hidden = false;

        renderNotes();

        $("journalPanel").scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    };


    /* ======================================
       06. YÊU THÍCH
       ====================================== */

    function renderFavorite() {

        if (!state.story) return;

        const active = state.favorites.has(
            Number(state.story.id)
        );

        $("favoriteBtn").textContent =
            active
                ? "♥ Đã yêu thích"
                : "♡ Yêu thích";

        $("favoriteBtn").setAttribute(
            "aria-pressed",
            String(active)
        );

        $("favoriteBtn").disabled =
            !state.favoritesReady ||
            state.favoriteBusy;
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

        const active =
            state.favorites.has(id);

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

            const next = state.user
                ? new Set(state.favorites)
                : getGuestFavorites();

            if (active) {

                next.delete(id);

            } else {

                next.add(id);
            }

            if (!state.user) {

                const success = writeLocal(
                    GUEST_FAVORITES_KEY,
                    [...next]
                );

                if (!success) {

                    throw new Error(
                        "Không lưu được yêu thích."
                    );
                }
            }

            state.favorites = next;

            $("accountNotice").textContent = "";

        } catch (error) {

            console.error("TV2 favorites:", error);

            $("accountNotice").textContent =
                "Không cập nhật được yêu thích. Hãy thử lại.";

        } finally {

            state.favoriteBusy = false;

            renderFavorite();
        }
    }

    $("favoriteBtn").onclick = toggleFavorite;


    /* ======================================
       07. NỘI DUNG CHƯƠNG
       ====================================== */

    function makeReadingItems(data) {

        if (
            Array.isArray(data.items) &&
            data.items.length
        ) {

            return data.items;
        }

        const items = [];

        if (
            typeof data.text === "string" &&
            data.text.trim()
        ) {

            items.push({

                page_number: 1,
                page_type: "text",
                content: data.text

            });

        } else if (
            typeof data.content === "string" &&
            data.content.trim()
        ) {

            items.push({

                page_number: 1,
                page_type: "text",
                content: data.content

            });
        }

        if (Array.isArray(data.pages)) {

            for (const page of data.pages) {

                const number = items.length + 1;

                if (
                    typeof page === "object" &&
                    page !== null
                ) {

                    items.push({

                        page_number:
                            page.page_number ??
                            page.pageNumber ??
                            number,

                        page_type:
                            page.page_type ??
                            page.pageType ??
                            (
                                page.imageUrl || page.url
                                    ? "image"
                                    : "text"
                            ),

                        content:
                            page.content ??
                            page.imageUrl ??
                            page.url ??
                            page.text ??
                            ""

                    });

                } else if (
                    typeof page === "string"
                ) {

                    items.push({

                        page_number: number,

                        page_type:
                            /^https?:\/\//i.test(page)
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

            const section =
                document.createElement("section");

            section.className = "reading-page";

            section.dataset.pageNumber =
                String(
                    Math.max(
                        1,
                        Number(
                            item.page_number ??
                            item.pageNumber
                        ) || 1
                    )
                );

            const type =
                item.page_type ??
                item.pageType ??
                "text";

            if (type === "image") {

                const url = safeImage(
                    item.content
                );

                if (url) {

                    const image =
                        document.createElement("img");

                    image.src = url;

                    image.alt =
                        `Trang ${section.dataset.pageNumber}`;

                    image.referrerPolicy =
                        "no-referrer";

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

            } else if (type === "text") {

                const text =
                    document.createElement("p");

                // Không chèn HTML trực tiếp từ API.
                text.textContent =
                    String(item.content ?? "");

                section.append(text);

            } else {

                continue;
            }

            container.append(section);
        }

        if (!container.children.length) {

            container.textContent =
                "Chương này chưa có nội dung.";
        }
    }

    async function openChapter(
        index,
        initialPage = 1
    ) {

        if (!state.story || state.busy) return;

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

        showMessage(
            "Đang tải nội dung chương...",
            false
        );

        try {

            const data = await api(
                `chapters/${chapter.id}`
            );

            if (request !== state.request) return;

            if (
                !data ||
                typeof data !== "object"
            ) {

                throw new Error(
                    "Nội dung không hợp lệ."
                );
            }

            const parent =
                data.storyId ?? data.story_id;

            if (
                parent != null &&
                !sameId(parent, story.id)
            ) {

                throw new Error(
                    "Chương không thuộc truyện."
                );
            }

            if (
                data.id != null &&
                !sameId(data.id, chapter.id)
            ) {

                throw new Error("Sai mã chương.");
            }

            state.chapterIndex = index;

            $("readerComicSub").textContent =
                story.title;

            $("readerChapterHeading").textContent =
                chapterTitle(chapter);

            // SEO/UX: tiêu đề tab theo chương đang đọc.
            document.title =
                `${chapterTitle(chapter)} — ${story.title} | ZeroChapter`;

            $("chapterSelect").value =
                String(index);

            $("saveStatus").textContent = "";

            const items = makeReadingItems(data);

            renderReadingItems(items);
            updateChapterControls();

            hideMessage();

            $("readerView").hidden = false;

            // Hiện bình luận bên dưới nội dung chương.
            $("journalPanel").hidden = false;

            const page = Math.max(
                1,
                Math.floor(
                    Number(initialPage) || 1
                )
            );

            updateUrl(chapter, page);

            applySettings();
            loadComments();

            await restorePosition(page, request);

            if (request !== state.request) return;

            if (
                $("chapterPagesBox").querySelector(
                    ".reading-page"
                )
            ) {

                startTracking(story, chapter);
            }

        } catch (error) {

            if (request !== state.request) return;

            console.error("TV2 chapter:", error);

            showDetail();

            showMessage(

                Number(error.status) === 404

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

        const indicator =
            `${index + 1} / ${total}`;

        $("chapterIndicatorTop").textContent =
            indicator;

        $("chapterIndicatorBottom").textContent =
            indicator;

        $("prevChapterTop").disabled =
            index <= 0;

        $("prevChapterBottom").disabled =
            index <= 0;

        $("nextChapterTop").disabled =
            index >= total - 1;

        $("nextChapterBottom").disabled =
            index >= total - 1;
    }

    function stepChapter(step) {

        if (state.busy) return;

        openChapter(
            state.chapterIndex + step
        );
    }

    $("readFirstBtn").onclick =
        () => openChapter(0);

    $("readLatestBtn").onclick =
        () => openChapter(
            state.chapters.length - 1
        );

    $("prevChapterTop").onclick =
        () => stepChapter(-1);

    $("prevChapterBottom").onclick =
        () => stepChapter(-1);

    $("nextChapterTop").onclick =
        () => stepChapter(1);

    $("nextChapterBottom").onclick =
        () => stepChapter(1);

    $("chapterSelect").onchange = event => {

        openChapter(
            Number(event.target.value)
        );
    };

    $("backDetailBtn").onclick = showDetail;

    $("comicSelect").onchange = event => {

        loadStory(event.target.value);
    };


    /* ======================================
       08. LỊCH SỬ VÀ TIẾN ĐỘ ĐỌC
       ====================================== */

    function renderContinue() {

        const button = $("continueBtn");

        button.hidden = true;

        if (!state.story || !state.user) return;

        const last = state.history.find(item =>

            sameId(
                item.storyId ?? item.story_id,
                state.story.id
            )
        );

        if (!last) return;

        const lastChapter =
            last.chapterId ??
            last.last_chapter_id;

        const lastPage =
            last.pageNumber ??
            last.last_page_number ??
            1;

        const index =
            state.chapters.findIndex(
                chapter =>
                    sameId(chapter.id, lastChapter)
            );

        if (index < 0) return;

        button.hidden = false;

        button.textContent =
            `Đọc tiếp · ${chapterTitle(
                state.chapters[index]
            )}`;

        button.onclick = () =>

            openChapter(index, lastPage);
    }

    async function restorePosition(
        pageNumber,
        request
    ) {

        const pages = Array.from(

            $("chapterPagesBox").querySelectorAll(
                ".reading-page"
            )
        );

        const target = pages.find(page =>

            sameId(
                page.dataset.pageNumber,
                pageNumber
            )
        );

        await new Promise(resolve => {

            requestAnimationFrame(() => {

                requestAnimationFrame(resolve);
            });
        });

        if (request !== state.request) return;

        if (target && pageNumber > 1) {

            const previousPages = pages.slice(
                0,
                pages.indexOf(target)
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

            if (
                request === state.request &&
                target.isConnected
            ) {

                target.scrollIntoView({
                    block: "start",
                    behavior: "auto"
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
                Number(
                    selected.dataset.pageNumber
                ) || 1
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

            saveQueue = saveQueue

                .then(async () => {

                    if (
                        !sameId(
                            state.user?.id,
                            accountId
                        )
                    ) {
                        return;
                    }

                    await api(
                        "history",
                        "PUT",
                        body
                    );

                    const oldIndex =
                        state.history.findIndex(item =>

                            sameId(
                                item.storyId ??
                                item.story_id,
                                story.id
                            )
                        );

                    if (oldIndex >= 0) {

                        state.history[oldIndex] =
                            body;

                    } else {

                        state.history.push(body);
                    }

                    if (request === state.request) {

                        $("saveStatus").textContent =
                            "Đã lưu tiến độ đọc.";
                    }

                    renderContinue();
                })

                .catch(error => {

                    lastSaved = null;

                    console.error(
                        "TV2 reading history:",
                        error
                    );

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

            "scroll",

            onScroll,

            { passive: true }
        );

        saveCurrentPage = save;

        stopTracking = () => {

            clearTimeout(timer);

            window.removeEventListener(
                "scroll",
                onScroll
            );

            stopTracking = () => {};
            saveCurrentPage = () => {};
        };

        save();
    }

    document.addEventListener(
        "visibilitychange",
        () => {

            if (document.hidden) {

                saveCurrentPage();
            }
        }
    );

    window.addEventListener(
        "pagehide",
        () => {

            saveCurrentPage();
        }
    );


    /* ======================================
       09. CÀI ĐẶT TRÌNH ĐỌC
       ====================================== */

    function loadSettings() {

        const stored = readLocal(
            SETTINGS_KEY,
            {}
        );

        settings = {

            ...DEFAULT_SETTINGS,

            ...(
                stored &&
                typeof stored === "object"

                    ? stored

                    : {}
            )

        };

        const allowedFonts = [

            "Lora",
            "Georgia",
            "Be Vietnam Pro",
            "Arial",
            "Times New Roman"

        ];

        if (
            !allowedFonts.includes(settings.font)
        ) {

            settings.font =
                DEFAULT_SETTINGS.font;
        }

        settings.size = Math.min(

            32,

            Math.max(
                14,
                Number(settings.size) || 20
            )
        );

        settings.line = String(settings.line);

        if (

            !["1.6", "1.9", "2.2"].includes(
                settings.line
            )

        ) {

            settings.line = "1.9";
        }

        if (

            ![
                "default",
                "white",
                "sepia",
                "dark"
            ].includes(settings.background)

        ) {

            settings.background = "default";
        }

        syncSettingsControls();
        applySettings();
    }

    function syncSettingsControls() {

        $("fontFamily").value =
            settings.font;

        $("fontSize").value =
            settings.size;

        $("fontSizeLabel").textContent =
            settings.size;

        $("lineHeight").value =
            settings.line;

        $("readingBackground").value =
            settings.background;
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

            font:
                $("fontFamily").value,

            size:
                Number($("fontSize").value),

            line:
                $("lineHeight").value,

            background:
                $("readingBackground").value
        };

        $("fontSizeLabel").textContent =
            settings.size;

        applySettings();

        writeLocal(
            SETTINGS_KEY,
            settings
        );
    }

    $("fontFamily").onchange = saveSettings;
    $("fontSize").oninput = saveSettings;
    $("lineHeight").onchange = saveSettings;
    $("readingBackground").onchange = saveSettings;

    $("resetSettings").onclick = () => {

        settings = {
            ...DEFAULT_SETTINGS
        };

        syncSettingsControls();

        applySettings();

        writeLocal(
            SETTINGS_KEY,
            settings
        );
    };


    /* ======================================
       10. BÌNH LUẬN CÔNG KHAI
       Lưu trên Supabase qua API
       ====================================== */

    /* Bình luận công khai — lưu trên Supabase qua API (/api/stories/<id>/comments).
       Đăng nhập bắt buộc để gửi; khách vẫn đọc được bình luận. */

    function currentStoryId() {

        return state.story
            ? Number(state.story.id)
            : null;
    }

    function currentChapterId() {

        const chapter =
            state.chapters[state.chapterIndex];

        return chapter
            ? Number(chapter.id)
            : null;
    }

    function commentsEnabled() {

        return Boolean(
            state.story &&
            state.sessionKnown
        );
    }

    function updateCharacterCount() {

        const length =
            $("noteInput").value.length;

        $("characterCount").textContent =
            `${length} / 5000`;
    }

    $("noteInput").oninput =
        updateCharacterCount;

    function resetNoteForm() {

        state.editingNote = null;

        $("noteInput").value = "";

        $("saveNoteBtn").textContent =
            "Gửi bình luận";

        $("cancelNoteBtn").hidden = true;

        updateCharacterCount();
    }

    let notesCache = [];

    function commentCanSubmit() {

        return Boolean(state.story && state.user);
    }

    function updateCommentForm() {

        const canSubmit = commentCanSubmit();

        $("noteInput").disabled = !canSubmit;
        $("saveNoteBtn").disabled = !canSubmit;

        $("noteInput").placeholder = canSubmit
            ? "Nhập bình luận của bạn..."
            : "Vui lòng đăng nhập để bình luận.";

        return canSubmit;
    }

    async function loadComments() {

        const list = $("noteList");

        list.replaceChildren();

        $("commentCount").textContent = "…";

        $("noteInput").disabled = true;
        $("saveNoteBtn").disabled = true;

        $("noteStatus").textContent = "";

        const storyId = currentStoryId();

        if (!storyId) return;

        try {

            const query = new URLSearchParams();

            const chapterId = currentChapterId();

            if (chapterId) query.set("chapter_id", String(chapterId));

            const notes = await api(
                `stories/${storyId}/comments?` + query
            );

            notesCache = Array.isArray(notes) ? notes : [];

        } catch (error) {

            notesCache = [];

            updateCommentForm();

            $("commentCount").textContent = "0";

            $("noteStatus").textContent =
                "Chưa tải được bình luận. " +
                (error.status >= 500
                    ? "Máy chủ bận, thử lại sau."
                    : "Truyện chưa mở bình luận.");

            return;
        }

        renderNotes();
    }

    function renderNotes() {

        refreshCommentUser();

        const list = $("noteList");

        list.replaceChildren();

        const canSubmit = updateCommentForm();

        if (canSubmit) $("noteStatus").textContent = "";

        const notes = notesCache;

        $("commentCount").textContent =
            String(notes.length);

        if (!notes.length) {

            const empty =
                document.createElement("div");

            empty.className =
                "empty-comments";

            empty.textContent =
                "Chưa có bình luận nào. " +
                "Hãy viết cảm nhận đầu tiên!";

            list.append(empty);

            return;
        }

        notes.forEach(note => {

            const card =
                document.createElement("article");

            card.className = "note-card";

            const currentUserId =
                state.sessionKnown && state.user?.id
                    ? String(state.user.id).trim()
                    : "";

            const noteOwnerId =
                note.userId != null
                    ? String(note.userId).trim()
                    : "";

            const isOwn = Boolean(
                currentUserId &&
                noteOwnerId &&
                currentUserId === noteOwnerId
            );

            const isAdmin = Boolean(
                currentUserId &&
                state.user?.role === "admin"
            );

            const canDelete = Boolean(
                isOwn || isAdmin
            );

            // THÔNG TIN TÁC GIẢ

            const author =
                document.createElement("div");

            author.className =
                "comment-author";

            const rawAuthor = String(note.author || "").trim();

            const username =
                isOwn && (!rawAuthor || rawAuthor === "Độc giả") && state.user
                    ? currentUsername()
                    : rawAuthor || "Độc giả";

            const avatar =
                document.createElement("div");

            avatar.className =
                "comment-avatar";

            avatar.textContent =

                username.charAt(0)
                    .toUpperCase() || "K";

            const info =
                document.createElement("div");

            const name =
                document.createElement("div");

            name.className =
                "comment-name";

            name.textContent = username;

            const meta =
                document.createElement("div");

            meta.className = "note-meta";

            const date = new Date(

                note.updatedAt ||
                note.createdAt
            );

            const dateLabel =

                Number.isNaN(date.getTime())

                    ? ""

                    : date.toLocaleString("vi-VN");

            meta.textContent = [

                dateLabel,

                note.updatedAt !== note.createdAt

                    ? "Đã chỉnh sửa"

                    : ""

            ].filter(Boolean).join(" · ");

            info.append(name, meta);

            author.append(avatar, info);

            // NỘI DUNG BÌNH LUẬN

            const content =
                document.createElement("p");

            content.className =
                "note-content";

            // Sử dụng textContent để tránh XSS.
            content.textContent =
                note.content;

            // NÚT THAO TÁC — chủ sở hữu được sửa/xóa, admin được xóa (API kiểm tra lại bằng token).

            if (isOwn || canDelete) {

                const actions =
                    document.createElement("div");

                actions.className =
                    "note-actions";

                if (isOwn) {

                    const edit =
                        document.createElement("button");

                    edit.type = "button";

                    edit.className =
                        "btn btn-outline";

                    edit.textContent =
                        "Chỉnh sửa";

                    edit.onclick = () => {

                        state.editingNote =
                            note.id;

                        $("noteInput").value =
                            note.content;

                        $("saveNoteBtn").textContent =
                            "Cập nhật bình luận";

                        $("cancelNoteBtn").hidden =
                            false;

                        updateCharacterCount();

                        $("noteInput").focus();

                        $("noteInput").scrollIntoView({

                            behavior: "smooth",

                            block: "center"
                        });
                    };

                    actions.append(edit);
                }

                const remove =
                    document.createElement("button");

                remove.type = "button";

                remove.className =
                    "btn btn-danger";

                remove.textContent =
                    !isOwn && isAdmin
                        ? "Xóa (Admin)"
                        : "Xóa";

                remove.onclick = async () => {

                    if (

                        !confirm(
                            "Bạn muốn xóa bình luận này?"
                        )

                    ) {
                        return;
                    }

                    remove.disabled = true;

                    try {

                        await api(
                            `comments/${note.id}`,
                            "DELETE"
                        );

                        notesCache = notesCache.filter(

                            item => item.id !== note.id
                        );

                        if (
                            state.editingNote === note.id
                        ) {

                            resetNoteForm();
                        }

                        renderNotes();

                        $("noteStatus").textContent =
                            "Đã xóa bình luận.";

                    } catch (error) {

                        remove.disabled = false;

                        $("noteStatus").textContent =

                            error.status === 401
                                ? "Bạn cần đăng nhập để xóa bình luận."
                                : error.status === 403
                                    ? "Chỉ người đăng hoặc Admin mới được xóa bình luận này."
                                    : error.serverMessage ||
                                      "Không thể xóa bình luận. Vui lòng thử lại.";
                    }
                };

                actions.append(remove);

                card.append(

                    author,

                    content,

                    actions
                );

            } else {

                card.append(

                    author,

                    content
                );
            }

            list.append(card);
        });
    }

    /* GỬI VÀ CẬP NHẬT BÌNH LUẬN — qua API */

    $("noteForm").onsubmit = async event => {

        event.preventDefault();

        if (!commentCanSubmit()) {

            $("noteStatus").textContent =
                state.user
                    ? "Chưa mở truyện để bình luận."
                    : "Đăng nhập để gửi bình luận.";

            return;
        }

        const content =
            $("noteInput").value.trim();

        if (!content) {

            $("noteStatus").textContent =
                "Vui lòng nhập nội dung bình luận.";

            return;
        }

        if (content.length > 5000) {

            $("noteStatus").textContent =
                "Bình luận không được vượt quá 5000 ký tự.";

            return;
        }

        const submitBtn =
            $("saveNoteBtn");

        submitBtn.disabled = true;

        const editing =
            state.editingNote !== null;

        const storyId = currentStoryId();

        try {

            let saved;

            if (editing) {

                saved = await api(
                    `comments/${state.editingNote}`,
                    "PUT",
                    { content }
                );

            } else {

                saved = await api(
                    `stories/${storyId}/comments`,
                    "POST",
                    {
                        content,
                        chapterId: currentChapterId()
                    }
                );
            }

            if (editing) {

                const index = notesCache.findIndex(

                    item => item.id === saved.id
                );

                if (index >= 0) notesCache[index] = saved;

                else notesCache.unshift(saved);

            } else {

                notesCache.unshift(saved);
            }

            resetNoteForm();

            renderNotes();

            $("noteStatus").textContent =

                editing

                    ? "Đã cập nhật bình luận."

                    : "Đã gửi bình luận.";

        } catch (error) {

            submitBtn.disabled = false;

            $("noteStatus").textContent =

                error.status === 401
                    ? "Phiên đã hết hạn. Vui lòng đăng nhập lại."
                    : error.status === 403
                        ? "Bạn không có quyền với bình luận này."
                        : error.serverMessage ||
                          "Không lưu được bình luận. Vui lòng thử lại.";
        }
    };

    $("cancelNoteBtn").onclick = () => {

        resetNoteForm();

        $("noteStatus").textContent = "";
    };

    /* ======================================
       11. ĐỒNG BỘ TRẠNG THÁI
       ====================================== */

    window.addEventListener(
        "zc:auth-change",
        async () => {
            if (state.editingNote !== null) {
                resetNoteForm();
            }
            await loadAccount();
            await loadPersonalData();
            renderFavorite();
            renderContinue();
            renderNotes();
        }
    );

    window.addEventListener(
        "storage",
        event => {

            refreshTheme();

            if (

                !state.user &&

                event.key === GUEST_FAVORITES_KEY

            ) {

                state.favorites =
                    getGuestFavorites();

                renderFavorite();
            }

        }
    );

    window.addEventListener(
        "pageshow",
        event => {

            refreshTheme();

            if (event.persisted) {

                location.reload();
            }
        }
    );

    $("retryBtn").onclick = () => {

        location.reload();
    };


    /* ======================================
       12. KHỞI ĐỘNG WEBSITE
       ====================================== */

    async function init() {

        refreshTheme();

        loadSettings();

        showMessage(
            "Đang kết nối ZeroChapter...",
            false
        );

        try {

            if (!window.zcSession) {

                throw new Error(
                    "Không tìm thấy session.js"
                );
            }

            if (params.get("demo") === "1") {

                showMessage(

                    "Đây là liên kết dữ liệu mẫu. " +

                    "Hãy mở website đã kết nối Backend."
                );

                return;
            }

            await loadAccount();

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

            console.error(
                "ZeroChapter TV2:",
                error
            );

            showMessage(

                "Không kết nối được Backend ZeroChapter. " +

                "Vui lòng kiểm tra máy chủ và cấu hình API."
            );
        }
    }

    init();

})();
