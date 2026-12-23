// Dùng chung trên trang chủ, đăng ký, khôi phục mật khẩu và hồ sơ.
(() => {
  const eye = '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'
  const hiddenEye = '<path d="m3 3 18 18M9.8 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-2.6 3.6M6 7a18 18 0 0 0-4 5s3.5 7 10 7c1.7 0 3.2-.4 4.5-1.1M10 10a3 3 0 0 0 4 4"/>'
  const cross = '<path d="m6 6 12 12M18 6 6 18"/>'
  function icon(button, drawing, label) {
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"
      fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
      stroke-linejoin="round">${drawing}</svg>`
    button.title = label
    button.setAttribute('aria-label', label)
  }

  const inputs = document.querySelectorAll('input[type=password],input[type=email],input[autocomplete=name],#displayNameInput')
  for (const input of inputs) {
    const wrapper = document.createElement('span')
    wrapper.className = 'zc-field'
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'field-action'
    button.setAttribute('aria-controls', input.id)
    input.before(wrapper)
    wrapper.append(input, button)
    button.addEventListener('mousedown', e => e.preventDefault())

    if (input.type === 'password') {
      button.dataset.toggle = input.id
      function reveal(visible) {
        input.type = visible ? 'text' : 'password'
        button.setAttribute('aria-pressed', String(visible))
        icon(button, visible ? hiddenEye : eye, visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu')
      }
      reveal(false)
      button.onclick = () => reveal(input.type === 'password')
      const hide = () => reveal(false)
      input.form.addEventListener('reset', hide)
      input.form.addEventListener('submit', hide)
      const dialog = input.closest('dialog')
      dialog?.addEventListener('close', hide)
      dialog?.querySelector('.switch')?.addEventListener('click', hide)
      window.addEventListener('pagehide', hide)
    } else {
      // :placeholder-shown cũng cập nhật khi trình duyệt tự điền hoặc form.reset().
      if (!input.placeholder) input.placeholder = ' '
      button.classList.add('field-clear')
      icon(button, cross, 'Xóa ' + (input.labels[0]?.textContent || 'nội dung').trim().toLowerCase())
      button.onclick = () => {
        input.value = ''
        input.dispatchEvent(new Event('input', {bubbles: true}))
        input.focus()
      }
    }
  }
})()
