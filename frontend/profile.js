(() => {
  const message = document.querySelector('#profile-message');
  const favoriteList = document.querySelector('#favorite-list');
  const historyList = document.querySelector('#history-list');

  function showMessage(text, type = '') {
    message.textContent = text;
    message.className = `site-message ${type}`;
    message.hidden = !text;
  }

  function emptyMessage(container, text) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = text;
    container.replaceChildren(empty);
  }

  function dateLabel(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('vi-VN');
  }

  function renderFavorites(ids, stories) {
    favoriteList.replaceChildren();
    const items = ids.map(id => stories.find(story => story.id === id)).filter(Boolean);
    document.querySelector('#favorite-count').textContent = `${items.length} truyện`;
    if (!items.length) return emptyMessage(favoriteList, 'Tủ sách của bạn đang trống.');
    items.forEach(story => {
      const row = document.createElement('article');
      row.className = 'profile-row';
      const link = document.createElement('a');
      link.href = `index.html?truyen=${story.id}`;
      link.textContent = story.title;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.removeFavorite = story.id;
      button.textContent = 'Bỏ lưu';
      row.append(link, button);
      favoriteList.append(row);
    });
  }

  function renderHistory(items) {
    historyList.replaceChildren();
    document.querySelector('#history-count').textContent = `${items.length} truyện`;
    if (!items.length) return emptyMessage(historyList, 'Bạn chưa có lịch sử đọc.');
    items.forEach(entry => {
      const row = document.createElement('article');
      row.className = 'profile-row';
      const block = document.createElement('div');
      const link = document.createElement('a');
      link.href = entry.chapterId
        ? `reader.html?story=${entry.storyId}&chapter=${entry.chapterId}`
        : `index.html?truyen=${entry.storyId}`;
      link.textContent = entry.storyTitle;
      const info = document.createElement('small');
      info.textContent = `${entry.chapterTitle} · ${dateLabel(entry.lastReadAt)}`;
      block.append(link, info);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.removeHistory = entry.storyId;
      remove.textContent = 'Xóa';
      row.append(block, remove);
      historyList.append(row);
    });
  }

  async function loadPage() {
    try {
      const user = await ZeroApi.currentUser();
      if (!user || user.role !== 'member') {
        location.replace(`login.html?return=${encodeURIComponent(location.href)}`);
        return;
      }
      await ZeroApi.updateHeader();
      document.querySelector('#profile-name').value = user.name || '';
      document.querySelector('#profile-email').value = user.email || '';
      document.querySelector('#member-since').textContent =
        user.joinedAt ? `Thành viên từ ${dateLabel(user.joinedAt)}` : `Xin chào, ${user.name}`;

      const [favorites, history, stories, notifications] = await Promise.all([
        ZeroApi.request('/favorites'),
        ZeroApi.request('/history'),
        ZeroApi.request('/stories'),
        ZeroApi.request('/notifications/me')
      ]);
      renderFavorites(favorites.data, stories);
      renderHistory(history.data);
      const notificationList = document.querySelector('#notification-list');
      notificationList.replaceChildren();
      if (!notifications.data.length) {
        emptyMessage(notificationList, 'Bạn chưa có thông báo mới.');
      } else {
        notifications.data.forEach(item => {
          const row = document.createElement('article');
          row.className = 'profile-row';
          const block = document.createElement('div');
          const title = document.createElement('strong');
          title.textContent = item.title;
          const detail = document.createElement('small');
          detail.textContent = item.message;
          block.append(title, detail);
          row.append(block);
          notificationList.append(row);
        });
      }
    } catch (error) {
      showMessage(error.message, 'error');
    }
  }

  document.querySelector('#profile-form').addEventListener('submit', async event => {
    event.preventDefault();
    const body = {
      name: document.querySelector('#profile-name').value.trim(),
      email: document.querySelector('#profile-email').value.trim()
    };
    const password = document.querySelector('#profile-password').value;
    if (password) body.password = password;
    try {
      const result = await ZeroApi.request('/auth/me', { method: 'PATCH', body });
      document.querySelector('#profile-password').value = '';
      document.querySelector('#member-since').textContent = `Xin chào, ${result.data.name}`;
      await ZeroApi.updateHeader();
      showMessage('Hồ sơ đã được cập nhật.', 'success');
    } catch (error) { showMessage(error.message, 'error'); }
  });

  favoriteList.addEventListener('click', async event => {
    const button = event.target.closest('[data-remove-favorite]');
    if (!button) return;
    try {
      await ZeroApi.request(`/favorites/${button.dataset.removeFavorite}`, { method: 'DELETE' });
      await loadPage();
    } catch (error) { showMessage(error.message, 'error'); }
  });

  historyList.addEventListener('click', async event => {
    const button = event.target.closest('[data-remove-history]');
    if (!button) return;
    try {
      await ZeroApi.request(`/history/${button.dataset.removeHistory}`, { method: 'DELETE' });
      await loadPage();
    } catch (error) { showMessage(error.message, 'error'); }
  });

  document.querySelector('#logout-button').addEventListener('click', async () => {
    try {
      await ZeroApi.request('/auth/logout', { method: 'POST' });
      location.assign('index.html');
    } catch (error) { showMessage(error.message, 'error'); }
  });

  loadPage();
})();
