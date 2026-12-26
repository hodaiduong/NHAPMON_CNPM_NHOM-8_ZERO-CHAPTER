    let notesCache = [];

    function commentCanSubmit() {

        return commentsEnabled() && state.user;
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

        const canSubmit = commentCanSubmit();

        $("noteInput").disabled = !canSubmit;
        $("saveNoteBtn").disabled = !canSubmit;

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

            // THÔNG TIN TÁC GIẢ

            const author =
                document.createElement("div");

            author.className =
                "comment-author";

            const username =
                String(note.author || "Độc giả");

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

            // NÚT THAO TÁC — chỉ chủ sở hữu (API kiểm tra lại bằng token).

            if (note.own) {

                const actions =
                    document.createElement("div");

                actions.className =
                    "note-actions";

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

                const remove =
                    document.createElement("button");

                remove.type = "button";

                remove.className =
                    "btn btn-danger";

                remove.textContent = "Xóa";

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

                            error.status === 403
                                ? "Bạn chỉ có thể xóa bình luận của chính mình."
                                : "Không thể xóa bình luận. Vui lòng thử lại.";
                    }
                };

                actions.append(edit, remove);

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

