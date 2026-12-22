(() => {
  const form = document.querySelector('#filters');
  const queryInput = document.querySelector('#query');
  const genreSelect = document.querySelector('#genre');
  const statusSelect = document.querySelector('#status');
  const sortSelect = document.querySelector('#sort');
  const booksList = document.querySelector('#books');
  const resultCount = document.querySelector('#result-count');
  const librarySection = document.querySelector('#library');
  const detailSection = document.querySelector('#detail');
  const messageBox = document.querySelector('#site-message');
  let currentUser = null;
  let currentStory = null;
  let currentChapters = [];
  let favoriteIds = new Set();
  let messageTimer;

  function showMessage(message, type = '') {
    messageBox.textContent = message;
    messageBox.className = `site-message ${type}`;
    messageBox.hidden = !message;
    clearTimeout(messageTimer);
    if (message) messageTimer = setTimeout(() => { messageBox.hidden = true; }, 5000);
  }

  function statusLabel(status) {
    return {
      DANG_TIEN_HANH: 'Đang tiến hành',
      HOAN_THANH: 'Hoàn thành',
      TAM_NGUNG: 'Tạm ngừng'
    }[status] || 'Chưa cập nhật';
  }

  function safeImageUrl(value) {
    try {
      const url = new URL(value, window.location.origin);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
      return '';
    }
  }

  async function loadGenres() {
    const genres = await ZeroApi.request('/genres');
    genreSelect.replaceChildren(new Option('Tất cả thể loại', ''));
    genres.forEach(item => genreSelect.add(new Option(item.name, item.id)));
  }

  async function loadFavorites() {
    if (currentUser?.role !== 'member') {
      favoriteIds = new Set();
      return;
    }
    const result = await ZeroApi.request('/favorites');
    favoriteIds = new Set(result.data);
  }

  async function loadStories() {
    const params = new URLSearchParams();
    if (queryInput.value.trim()) params.set('q', queryInput.value.trim());
    if (genreSelect.value) params.set('genreId', genreSelect.value);
    if (statusSelect.value) params.set('status', statusSelect.value);
    if (sortSelect.value !== 'default') params.set('sort', sortSelect.value);

    booksList.replaceChildren();
    resultCount.textContent = 'Đang tải truyện...';
    try {
      const items = await ZeroApi.request(`/stories${params.size ? `?${params}` : ''}`);
      resultCount.textContent = `${items.length} truyện`;
      if (!items.length) {
        resultCount.textContent = 'Không tìm thấy truyện phù hợp.';
        return;
      }

      const fragment = document.createDocumentFragment();
      items.forEach(story => {
        const li = document.createElement('li');
        const card = document.createElement('article');
        card.className = 'book';
        const link = document.createElement('a');
        link.className = 'book';
        link.href = `?truyen=${encodeURIComponent(story.id)}`;
        link.setAttribute('aria-label', `Xem truyện ${story.title}`);

        const cover = document.createElement('div');
        cover.className = 'cover';
        const imageUrl = safeImageUrl(story.cover);
        if (imageUrl) {
          const image = document.createElement('img');
          image.src = imageUrl;
          image.alt = `Bìa truyện ${story.title}`;
          image.loading = 'lazy';
          image.onerror = () => { image.remove(); cover.textContent = 'ZC'; };
          cover.append(image);
        } else {
          cover.textContent = 'ZC';
        }

        const info = document.createElement('div');
        info.className = 'book-info';
        const title = document.createElement('h2');
        title.textContent = story.title;
        const author = document.createElement('p');
        author.className = 'author';
        author.textContent = (story.authors || []).join(', ') || 'Chưa rõ tác giả';
        const genres = document.createElement('p');
        genres.className = 'genre';
        genres.textContent = (story.genres || []).join(' · ') || 'Chưa phân loại';
        const state = document.createElement('span');
        state.className = 'book-status';
        state.textContent = `${statusLabel(story.status)} · ${story.totalChapters || 0} chương`;
        info.append(title, author, genres, state);
        link.append(cover, info);
        card.append(link);

        if (currentUser?.role === 'member') {
          const favorite = document.createElement('button');
          favorite.type = 'button';
          favorite.className = 'favorite-toggle';
          favorite.dataset.favoriteStory = story.id;
          favorite.setAttribute('aria-pressed', String(favoriteIds.has(story.id)));
          favorite.textContent = favoriteIds.has(story.id) ? '♥ Đã lưu' : '♡ Lưu truyện';
          card.append(favorite);
        }
        li.append(card);
        fragment.append(li);
      });
      booksList.append(fragment);
    } catch (error) {
      resultCount.textContent = 'Không thể tải thư viện truyện.';
      showMessage(error.message, 'error');
    }
  }

  async function openStory(storyId, updateUrl = false) {
    try {
      const story = await ZeroApi.request(`/stories/${encodeURIComponent(storyId)}`);
      const chapters = await ZeroApi.request(`/stories/${encodeURIComponent(storyId)}/chapters`);
      currentStory = story;
      currentChapters = chapters;
      if (updateUrl) history.pushState({ storyId }, '', `?truyen=${encodeURIComponent(storyId)}`);
      librarySection.hidden = true;
      detailSection.hidden = false;
      document.querySelector('#detail-title').textContent = story.title;
      document.querySelector('#detail-meta').textContent =
        `${(story.authors || []).join(', ') || 'Chưa rõ tác giả'} · ${(story.genres || []).join(' · ')}`;
      document.querySelector('#detail-status').textContent = `${statusLabel(story.status)} · ${story.totalChapters || chapters.length} chương`;
      document.querySelector('#detail-description').textContent = story.description || 'Truyện chưa có phần giới thiệu.';
      const cover = document.querySelector('#detail-cover');
      cover.replaceChildren();
      const imageUrl = safeImageUrl(story.cover);
      if (imageUrl) {
        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = `Bìa truyện ${story.title}`;
        cover.append(image);
        image.onerror = () => { cover.textContent = 'ZC'; };
      } else {
        cover.textContent = 'ZC';
      }

      const firstLink = document.querySelector('#read-first');
      const latestLink = document.querySelector('#read-latest');
      firstLink.href = chapters.length ? `reader.html?story=${story.id}&chapter=${chapters[0].id}` : '#';
      latestLink.href = chapters.length ? `reader.html?story=${story.id}&chapter=${chapters[chapters.length - 1].id}` : '#';
      firstLink.setAttribute('aria-disabled', String(!chapters.length));
      latestLink.setAttribute('aria-disabled', String(!chapters.length));
      document.querySelector('#chapter-count').textContent = `${chapters.length} chương`;

      const list = document.querySelector('#chapter-list');
      list.replaceChildren();
      const reportChapter = document.querySelector('#report-chapter');
      reportChapter.replaceChildren(new Option('Không chọn chương', ''));
      chapters.forEach(chapter => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = `reader.html?story=${story.id}&chapter=${chapter.id}`;
        const title = document.createElement('span');
        title.textContent = `Chương ${chapter.number}: ${chapter.title}`;
        const arrow = document.createElement('span');
        arrow.textContent = 'Đọc →';
        link.append(title, arrow);
        item.append(link);
        list.append(item);
        reportChapter.add(new Option(`Chương ${chapter.number}: ${chapter.title}`, chapter.id));
      });

      const favoriteButton = document.querySelector('#favorite-button');
      favoriteButton.disabled = currentUser?.role !== 'member';
      favoriteButton.setAttribute('aria-pressed', String(favoriteIds.has(story.id)));
      favoriteButton.textContent = favoriteIds.has(story.id) ? '♥ Đã lưu vào tủ sách' : '♡ Lưu vào tủ sách';
      if (currentUser?.role !== 'member') favoriteButton.textContent = 'Đăng nhập để lưu truyện';
      await loadComments();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      showMessage(error.message, 'error');
      if (error.status === 404) {
        document.querySelector('#detail-title').textContent = 'Không tìm thấy truyện';
        document.querySelector('#detail-meta').textContent = '';
        document.querySelector('#detail-description').textContent = 'Truyện có thể đã bị gỡ hoặc đường dẫn không hợp lệ.';
        librarySection.hidden = true;
        detailSection.hidden = false;
      }
    }
  }

  async function loadComments() {
    const list = document.querySelector('#comment-list');
    list.replaceChildren();
    const comments = await ZeroApi.request(`/comments?storyId=${currentStory.id}`);
    if (!comments.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nhận.';
      list.append(empty);
      return;
    }
    comments.forEach(comment => {
      const article = document.createElement('article');
      article.className = 'comment-item';
      const author = document.createElement('strong');
      author.textContent = comment.authorName;
      const text = document.createElement('p');
      text.textContent = comment.content;
      const meta = document.createElement('small');
      meta.textContent = `Chương #${comment.chapterId}`;
      article.append(author, text, meta);
      list.append(article);
    });
  }

  document.querySelector('#favorite-button').addEventListener('click', async () => {
    if (currentUser?.role !== 'member' || !currentStory) {
      window.location.href = `login.html?return=${encodeURIComponent(window.location.href)}`;
      return;
    }
    try {
      if (favoriteIds.has(currentStory.id)) {
        await ZeroApi.request(`/favorites/${currentStory.id}`, { method: 'DELETE' });
        favoriteIds.delete(currentStory.id);
      } else {
        await ZeroApi.request('/favorites', { method: 'POST', body: { storyId: currentStory.id } });
        favoriteIds.add(currentStory.id);
      }
      await openStory(currentStory.id);
      showMessage('Đã cập nhật tủ sách của bạn.', 'success');
    } catch (error) { showMessage(error.message, 'error'); }
  });

  booksList.addEventListener('click', async event => {
    const button = event.target.closest('[data-favorite-story]');
    if (!button) return;
    event.preventDefault();
    try {
      const storyId = Number(button.dataset.favoriteStory);
      if (favoriteIds.has(storyId)) {
        await ZeroApi.request(`/favorites/${storyId}`, { method: 'DELETE' });
        favoriteIds.delete(storyId);
      } else {
        await ZeroApi.request('/favorites', { method: 'POST', body: { storyId } });
        favoriteIds.add(storyId);
      }
      await loadStories();
      showMessage('Đã cập nhật tủ sách của bạn.', 'success');
    } catch (error) { showMessage(error.message, 'error'); }
  });

  document.querySelector('#comment-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentUser) {
      window.location.href = `login.html?return=${encodeURIComponent(window.location.href)}`;
      return;
    }
    try {
      await ZeroApi.request('/comments', {
        method: 'POST',
        body: {
          storyId: currentStory.id,
          chapterId: currentChapters[0]?.id,
          content: document.querySelector('#comment-content').value.trim()
        }
      });
      event.target.reset();
      await loadComments();
      showMessage('Đã gửi bình luận.', 'success');
    } catch (error) { showMessage(error.message, 'error'); }
  });

  document.querySelector('#report-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentUser) {
      window.location.href = `login.html?return=${encodeURIComponent(window.location.href)}`;
      return;
    }
    try {
      const chapterId = document.querySelector('#report-chapter').value;
      await ZeroApi.request('/reports', {
        method: 'POST',
        body: {
          storyId: currentStory.id,
          chapterId: chapterId ? Number(chapterId) : undefined,
          type: document.querySelector('#report-type').value,
          detail: document.querySelector('#report-detail').value.trim()
        }
      });
      event.target.reset();
      showMessage('Đã gửi báo lỗi. Cảm ơn bạn đã giúp chúng tôi cải thiện nội dung.', 'success');
    } catch (error) { showMessage(error.message, 'error'); }
  });

  form.addEventListener('submit', event => { event.preventDefault(); loadStories(); });
  [genreSelect, statusSelect, sortSelect].forEach(select => select.addEventListener('change', loadStories));
  let searchTimer;
  queryInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadStories, 250);
  });
  document.querySelector('#back-to-library').addEventListener('click', () => {
    history.pushState({}, '', 'index.html');
    detailSection.hidden = true;
    librarySection.hidden = false;
  });
  window.addEventListener('popstate', () => {
    const storyId = new URLSearchParams(location.search).get('truyen');
    if (storyId) openStory(storyId);
    else {
      detailSection.hidden = true;
      librarySection.hidden = false;
    }
  });

  async function init() {
    document.querySelector('#footer-year').textContent = new Date().getFullYear();
    try {
      currentUser = await ZeroApi.updateHeader();
      await Promise.all([loadGenres(), loadFavorites()]);
      const config = await ZeroApi.request('/public/config');
      if (config.data.settings?.siteName) {
        document.querySelector('.brand > span:last-child').textContent = config.data.settings.siteName;
        document.title = `${config.data.settings.siteName} · Thư viện truyện`;
      }
      if (config.data.settings?.maintenanceEnabled) {
        showMessage(config.data.settings.maintenanceMessage || 'Hệ thống đang bảo trì.', 'error');
      }
      const storyId = new URLSearchParams(location.search).get('truyen');
      if (storyId) await openStory(storyId);
      else await loadStories();
    } catch (error) {
      resultCount.textContent = 'Không thể kết nối máy chủ.';
      showMessage(error.message, 'error');
    }
  }

  init();
})();
