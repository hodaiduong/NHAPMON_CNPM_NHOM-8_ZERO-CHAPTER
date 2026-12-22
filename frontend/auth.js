(() => {
  const loginForm = document.querySelector('#loginForm');
  const registerForm = document.querySelector('#registerForm');
  const message = document.querySelector('#authMessage') || document.querySelector('#loginMessage');

  function redirectAfterAuth() {
    const requested = new URLSearchParams(location.search).get('return');
    if (requested) {
      try {
        const destination = new URL(requested, location.origin);
        if (destination.origin === location.origin && destination.pathname.startsWith('/')) {
          location.assign(destination.href);
          return;
        }
      } catch { }
    }
    location.assign('index.html');
  }

  function showError(text) {
    message.textContent = text;
    message.classList.add('auth-error');
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async event => {
      event.preventDefault();
      const button = document.querySelector('#loginSubmit') || loginForm.querySelector('button[type="submit"]');
      button.disabled = true;
      message.textContent = '';
      try {
        await ZeroApi.request('/auth/login', {
          method: 'POST',
          body: {
            email: document.querySelector('#loginEmail').value.trim(),
            password: document.querySelector('#loginPassword').value
          }
        });
        redirectAfterAuth();
      } catch (error) {
        showError(error.message);
        button.disabled = false;
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async event => {
      event.preventDefault();
      const password = document.querySelector('#registerPassword').value;
      const confirmation = document.querySelector('#registerConfirm').value;
      if (password !== confirmation) {
        showError('Mật khẩu nhập lại không khớp.');
        return;
      }
      const button = document.querySelector('#registerSubmit');
      button.disabled = true;
      message.textContent = '';
      try {
        await ZeroApi.request('/auth/register', {
          method: 'POST',
          body: {
            name: document.querySelector('#registerName').value.trim(),
            username: document.querySelector('#registerUsername').value.trim(),
            email: document.querySelector('#registerEmail').value.trim(),
            password
          }
        });
        redirectAfterAuth();
      } catch (error) {
        showError(error.message);
        button.disabled = false;
      }
    });
  }
})();