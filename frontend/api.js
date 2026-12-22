(function () {
  const api = {
    async request(path, options = {}) {
      const headers = new Headers(options.headers || {});
      let body = options.body;
      if (body !== undefined && typeof body !== 'string' && !(body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
        body = JSON.stringify(body);
      }

      const response = await fetch(path.startsWith('/api/') ? path : `/api${path}`, {
        ...options,
        headers,
        body,
        credentials: 'include'
      });
      if (response.status === 204) return null;

      const contentType = response.headers.get('content-type') || '';
      const result = contentType.includes('application/json')
        ? await response.json()
        : { message: await response.text() };
      if (!response.ok) {
        const error = new Error(result.message || `Yêu cầu thất bại (${response.status}).`);
        error.status = response.status;
        throw error;
      }
      return result;
    },

    async currentUser() {
      try {
        const result = await api.request('/auth/me');
        return result.authenticated ? result : null;
      } catch (error) {
        if (error.status === 401) return null;
        throw error;
      }
    },

    async updateHeader() {
      const link = document.querySelector('#account-link');
      const label = document.querySelector('#account-label');
      const status = document.querySelector('#account-status');
      const avatar = document.querySelector('#account-avatar');
      if (!link || !label || !status || !avatar) return null;

      const user = await api.currentUser();
      const name = user?.name || '';
      link.href = user ? 'profile.html' : 'login.html';
      label.textContent = name || 'Đăng nhập';
      status.textContent = name ? 'Đã đăng nhập' : 'Chưa đăng nhập';
      avatar.hidden = !name;
      avatar.textContent = name ? Array.from(name)[0].toLocaleUpperCase('vi') : '';
      return user;
    }
  };

  window.ZeroApi = api;
})();
