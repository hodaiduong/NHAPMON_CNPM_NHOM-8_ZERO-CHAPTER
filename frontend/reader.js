(() => {
  const params = new URLSearchParams(location.search);
  const storyId = Number(params.get('story') || params.get('comic'));
  const requestedChapter = params.get('chapter');
  const content = document.querySelector('#readerContent');
  const errorSection = document.querySelector('#readerError');
  const message = document.querySelector('#readerMessage');
  const chapterSelect = document.querySelector('#chapterSelect');
  const chapterBody = document.querySelector('#chapterBody');
  let story;
  let chapters = [];
  let chapterIndex = 0;
  let currentUser = null;
  let messageTimer;

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.classList.toggle('error', isError);
    message.hidden = !text;
    clearTimeout(messageTimer);
    if (text) messageTimer = setTimeout(() => { message.hidden = true; }, 5000);
  }

  function showError(title, detail) {
    content.hidden = true;
    document.querySelector('#errorTitle').textContent = title;
    document.querySelector('#errorDescription').textContent = detail;
    errorSection.hidden = false;
  }

  function safeImageUrl(value) {
    try {
      const url = new URL(value, location.origin);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch { return ''; }
  }

  function renderBody(detail) {
    chapterBody.replaceChildren();
    const pages = Array.isArray(detail.pages) ? detail.pages : [];
    if (pages.length) {
      pages.forEach((value, index) => {
        const panel = document.createElement('section');
        panel.className = 'page-panel';
        const label = document.createElement('div');
        label.className = 'page-panel-label';
        label.textContent = `Trang ${index + 1}`;
        panel.append(label);
        const imageUrl = safeImageUrl(value);
        if (imageUrl) {
          const image = document.createElement('img');
          image.className = 'page-panel-img';
          image.src = imageUrl;
          image.alt = `${detail.title} · Trang ${index + 1}`;
          image.loading = 'lazy';
          image.onerror = () => {
            image.remove();
            const error = document.createElement('p');
            error.className = 'page-panel-text';
            error.textContent = 'Ảnh chương này hiện không tải được.';
            panel.append(error);
          };
          panel.append(image);
        } else {
          const text = document.createElement('p');
          text.className = 'page-panel-text';
          text.textContent = String(value);
          panel.append(text);
        }
        chapterBody.append(panel);
      });
      return;
    }

    const paragraphs = String(detail.text || '').split(/\n{2,}/).filter(Boolean);
    if (!paragraphs.length) {
      const empty = document.createElement('p');
      empty.className = 'muted-text';
      empty.textContent = 'Chương này chưa có nội dung.';
      chapterBody.append(empty);
      return;
    }
    paragraphs.forEach(paragraph => {
      const panel = document.createElement('section');
      panel.className = 'page-panel';
      const text = document.createElement('p');
      text.className = 'page-panel-text';
      text.textContent = paragraph;
      panel.append(text);
      chapterBody.append(panel);
    });
  }

  function updateNavigation() {
    const first = chapterIndex <= 0;
    const last = chapterIndex >= chapters.length - 1;
    ['#previousChapter', '#previousChapterBottom'].forEach(selector => {
      document.querySelector(selector).disabled = first;
    });
    ['#nextChapter', '#nextChapterBottom'].forEach(selector => {
      document.querySelector(selector).disabled = last;
    });
    const label = `Chương ${chapterIndex + 1} / ${chapters.length}`;
    document.querySelector('#chapterIndicator').textContent = label;
    document.querySelector('#bottomIndicator').textContent = label;
    document.querySelector('#chapterProgress').textContent = `${story.totalChapters || chapters.length} chương`;
    chapterSelect.value = String(chapterIndex);
  }

  async function loadComments(chapterId) {
    const list = document.querySelector('#readerComments');
    list.replaceChildren();
    try {
      const comments = await ZeroApi.request(`/comments?storyId=${story.id}`);
      const matching = comments.filter(item => item.chapterId === chapterId);
      if (!matching.length) {
        const empty = document.createElement('p');
        empty.className = 'muted-text';
        empty.textContent = 'Chưa có bình luận nào cho chương này.';
        list.append(empty);
        return;
      }
      matching.forEach(comment => {
        const article = document.createElement('article');
        article.className = 'reader-comment';
        const author = document.createElement('strong');
        author.textContent = comment.authorName;
        const text = document.createElement('p');
        text.textContent = comment.content;
        const date = document.createElement('small');
        date.textContent = comment.createdAt ? new Date(comment.createdAt).toLocaleString('vi-VN') : '';
        article.append(author, text, date);
        list.append(article);
      });
    } catch (error) { showMessage(error.message, true); }
  }

  async function showChapter(index, updateUrl = true) {
    if (!Number.isInteger(index) || index < 0 || index >= chapters.length) {
      showError('Không tìm thấy chương', 'Chương này không tồn tại hoặc chưa được đăng.');
      return;
    }
    chapterIndex = index;
    const chapter = chapters[index];
    try {
      const detail = await ZeroApi.request(`/chapters/${chapter.id}`);
      document.title = `${detail.title} · ${story.title} · ZeroChapter`;
      document.querySelector('#storyLink').textContent = story.title;
      document.querySelector('#storyLink').href = `index.html?truyen=${story.id}`;
      document.querySelector('#backDetailLink').href = `index.html?truyen=${story.id}`;
      document.querySelector('#chapterHeading').textContent = detail.title;
      renderBody(detail);
      updateNavigation();
      errorSection.hidden = true;
      content.hidden = false;
      if (updateUrl) {
        const nextParams = new URLSearchParams(location.search);
        nextParams.set('story', story.id);
        nextParams.set('chapter', chapter.id);
        history.pushState({ storyId: story.id, chapterId: chapter.id }, '', `?${nextParams}`);
      }
      if (currentUser?.role === 'member') {
        try {
          await ZeroApi.request('/history', {
            method: 'PUT',
            body: { storyId: story.id, chapterId: chapter.id }
          });
        } catch (error) {
          if (error.status !== 401 && error.status !== 403) showMessage(error.message, true);
        }
      }
      await loadComments(chapter.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      showError('Không thể tải chương', error.message);
    }
  }

  document.querySelector('#previousChapter').addEventListener('click', () => showChapter(chapterIndex - 1));
  document.querySelector('#previousChapterBottom').addEventListener('click', () => showChapter(chapterIndex - 1));
  document.querySelector('#nextChapter').addEventListener('click', () => showChapter(chapterIndex + 1));
  document.querySelector('#nextChapterBottom').addEventListener('click', () => showChapter(chapterIndex + 1));
  chapterSelect.addEventListener('change', () => showChapter(Number(chapterSelect.value)));

  document.querySelector('#readerCommentForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentUser) {
      location.assign(`login.html?return=${encodeURIComponent(location.href)}`);
      return;
    }
    try {
      await ZeroApi.request('/comments', {
        method: 'POST',
        body: {
          storyId: story.id,
          chapterId: chapters[chapterIndex].id,
          content: document.querySelector('#readerCommentInput').value.trim()
        }
      });
      event.target.reset();
      await loadComments(chapters[chapterIndex].id);
      showMessage('Đã gửi bình luận.');
    } catch (error) { showMessage(error.message, true); }
  });

  window.addEventListener('popstate', () => {
    const chapterId = Number(new URLSearchParams(location.search).get('chapter'));
    const index = chapters.findIndex(item => item.id === chapterId);
    if (index >= 0) showChapter(index, false);
  });

  async function init() {
    if (!Number.isInteger(storyId) || storyId <= 0) {
      showError('Thiếu mã truyện', 'Hãy mở chương từ trang chi tiết truyện.');
      return;
    }
    try {
      currentUser = await ZeroApi.currentUser();
      const profileLink = document.querySelector('#profileLink');
      if (currentUser) {
        profileLink.href = 'profile.html';
        profileLink.textContent = 'Tài khoản';
      }
      story = await ZeroApi.request(`/stories/${storyId}`);
      chapters = await ZeroApi.request(`/stories/${storyId}/chapters`);
      if (!chapters.length) {
        showError('Chưa có chương', 'Truyện này hiện chưa có chương để đọc.');
        return;
      }
      chapterSelect.replaceChildren();
      chapters.forEach((chapter, index) => {
        chapterSelect.add(new Option(`Chương ${chapter.number}: ${chapter.title}`, index));
      });
      let startIndex = requestedChapter
        ? chapters.findIndex(chapter => chapter.id === Number(requestedChapter))
        : 0;
      if (startIndex < 0 && /^\d+$/.test(requestedChapter || '')) {
        const legacyIndex = Number(requestedChapter);
        if (legacyIndex >= 0 && legacyIndex < chapters.length) startIndex = legacyIndex;
      }
      if (startIndex < 0) {
        showError('Không tìm thấy chương', 'Mã chương trong đường dẫn không tồn tại.');
        return;
      }
      await showChapter(startIndex, false);
    } catch (error) {
      showError('Không thể kết nối', error.message);
    }
  }

  init();
})();
