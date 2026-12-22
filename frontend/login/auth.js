'use strict'

const byId = id => document.getElementById(id)
const {api, clearSession, cookieMode} = zcSession
const home = '../giaodien/index.html'

function bind(formId, messageId, submit) {
  const form = byId(formId)
  if (!form) return
  const button = form.querySelector('button[type="submit"]')
  const message = byId(messageId)
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (button.disabled) return
    button.disabled = true
    message.className = ''
    message.textContent = 'Đang xử lý…'
    try {
      const text = await submit(form, button)
      message.className = 'success'
      message.textContent = text || ''
    } catch (error) {
      message.className = 'error'
      const errors = {
        400: 'Kiểm tra lại thông tin đã nhập.',
        401: 'Kiểm tra email và mật khẩu. Nếu mới đăng ký, hãy xác nhận email trước.',
        403: 'Tài khoản không được phép truy cập.',
        409: 'Email đã được sử dụng.',
        429: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.'
      }
      message.textContent = errors[error.status] || error.validation ||
        'Không thể kết nối dịch vụ tài khoản. Vui lòng thử lại sau.'
    } finally {
      button.disabled = false
    }
  })
}

function validate(condition, validation) {
  if (!condition) throw Object.assign(Error(validation), {validation})
}

function checkPassword(password) {
  validate(password.length >= 8, 'Mật khẩu cần ít nhất 8 ký tự.')
  validate(password === byId('confirmPassword').value, 'Mật khẩu xác nhận không khớp.')
}

bind('registerForm', 'registerMessage', async form => {
  const name = byId('registerName').value.trim()
  const email = byId('registerEmail').value.trim()
  const password = byId('registerPassword').value
  validate(name.length >= 2 && name.length <= 100, 'Họ tên cần từ 2 đến 100 ký tự.')
  checkPassword(password)
  await api('auth/register', 'POST', {email, password, name})
  form.reset()
  return cookieMode ? 'Đã đăng ký. Bạn có thể đăng nhập.' :
    'Hãy mở thư xác nhận đăng ký, nhấn liên kết rồi quay lại đăng nhập. Kiểm tra cả thư rác.'
})

// Không giữ thông tin xác nhận Supabase trên thanh địa chỉ hoặc dùng
// phiên trả về trong liên kết để tự đăng nhập.
if (byId('loginForm') && location.hash) {
  const params = new URLSearchParams(location.hash.slice(1))
  if (params.get('type') === 'signup' || params.has('error_code')) {
    history.replaceState(null, '', location.pathname + location.search)
    byId('loginMessage').textContent = params.has('error_code')
      ? 'Liên kết không hợp lệ hoặc đã hết hạn. Hãy kiểm tra thư mới nhất.'
      : 'Hãy đăng nhập bằng email và mật khẩu đã đăng ký.'
  }
}

bind('loginForm', 'loginMessage', async form => {
  await api('auth/login', 'POST', {
    email: byId('loginEmail').value.trim(), password: byId('loginPassword').value
  })
  form.reset()
  location.replace(home)
})

if (byId('forgotPasswordForm')) setupRecovery()

function setupRecovery() {
  const form = byId('forgotPasswordForm')
  const email = byId('forgotEmail')
  const fields = byId('resetFields')
  const submit = byId('submitRecovery')
  const status = byId('forgotMessage')
  const key = 'zc:recovery:' + zcSession.base.href
  const query = new URLSearchParams(location.search)
  let code = query.get('code')
  const failed = query.has('error') || Boolean(location.hash)
  if (location.search || location.hash) history.replaceState(null, '', location.pathname)
  let pending
  try {
    pending = JSON.parse(localStorage.getItem(key))
    if (!(pending?.expires > Date.now())) {
      localStorage.removeItem(key)
      pending = null
    }
  } catch {}
  let busy = false
  let timer

  function message(text, error = false) {
    status.className = error ? 'error' : ''
    status.textContent = text
  }

  for (const button of fields.querySelectorAll('[data-toggle]')) {
    button.onclick = () => {
      const input = byId(button.dataset.toggle)
      const show = input.type === 'password'
      input.type = show ? 'text' : 'password'
      button.textContent = show ? 'Ẩn' : 'Hiện'
      button.setAttribute('aria-pressed', String(show))
    }
  }

  function render() {
    const reset = Boolean(code)
    byId('emailFields').hidden = reset
    byId('emailFields').disabled = reset || busy
    fields.hidden = !reset
    fields.disabled = !reset || busy
    byId('step').textContent = reset ? 'Bước 2 / 2' : 'Bước 1 / 2'
    byId('heading').textContent = reset ? 'Đặt mật khẩu mới' : 'Quên mật khẩu?'
    byId('intro').textContent = reset ? 'Nhập mật khẩu mới hai lần để xác nhận.' :
      'Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.'
    const seconds = reset ? 0 : Math.max(0, Math.ceil(((pending?.retry || 0) - Date.now()) / 1000))
    submit.disabled = busy || seconds > 0
    submit.textContent = busy ? 'Đang xử lý…' : reset ? 'Đặt lại mật khẩu' :
      seconds ? 'Gửi lại sau ' + seconds + ' giây' : 'Gửi liên kết'
    clearTimeout(timer)
    if (seconds) timer = setTimeout(render, 1000)
  }

  if (failed || (code && !pending?.verifier)) {
    code = null
    message('Liên kết hết hạn hoặc mở sai trình duyệt. Hãy yêu cầu liên kết mới và mở trong cùng trình duyệt.', true)
  }
  render()

  form.onsubmit = async event => {
    event.preventDefault()
    if (busy || submit.disabled) return
    if (cookieMode) return message('Máy chủ này chưa hỗ trợ khôi phục tài khoản Supabase.', true)
    const password = byId('newPassword').value
    if (code && password !== byId('confirmPassword').value) {
      return message('Hai mật khẩu không khớp.', true)
    }
    busy = true
    message('')
    render()
    try {
      if (!code) {
        const result = await api('auth/forgot-password', 'POST', {email: email.value.trim()})
        if (!result?.verifier) throw new Error()
        pending = {verifier: result.verifier, expires: Date.now() + 3600000, retry: Date.now() + 60000}
        try {
          localStorage.setItem(key, JSON.stringify(pending))
        } catch {
          return message('Hãy bật lưu trữ trang web rồi gửi lại yêu cầu.', true)
        }
        message('Nếu email đã đăng ký, hãy kiểm tra hộp thư và thư rác. Mở liên kết mới nhất trong cùng trình duyệt để đặt mật khẩu mới.')
        return
      }
      const result = await api('auth/reset-password', 'POST', {code, verifier: pending.verifier, password})
      if (result?.status !== 'success') throw new Error()
      code = null
      form.reset()
      form.hidden = true
      try { localStorage.removeItem(key) } catch {}
      clearSession()
      byId('step').textContent = 'Hoàn tất'
      byId('heading').textContent = 'Đã đổi mật khẩu'
      byId('intro').textContent = 'Bạn có thể đăng nhập bằng mật khẩu mới.'
      byId('back').textContent = 'Đăng nhập ngay →'
      byId('back').focus()
    } catch (error) {
      if (error.status === 429) {
        pending = {...pending, retry: Date.now() + 60000}
        message('Quá nhiều yêu cầu. Vui lòng thử lại sau.', true)
      } else if (code && [400, 401, 403].includes(error.status)) {
        code = null
        form.reset()
        message('Liên kết không hợp lệ, đã hết hạn hoặc mật khẩu bị từ chối. Hãy yêu cầu liên kết mới.', true)
      } else {
        message(error.status === 400 ? 'Hãy kiểm tra địa chỉ email.' :
          'Không thể kết nối dịch vụ tài khoản. Hãy thử lại sau.', true)
      }
    } finally {
      busy = false
      if (!form.hidden) render()
    }
  }
}
