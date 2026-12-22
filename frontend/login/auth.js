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
        400: 'Kiểm tra lại thông tin đã nhập hoặc yêu cầu mã mới.',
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
  const otp = byId('otp')
  const submit = byId('submitRecovery')
  const retry = byId('retry')
  const change = byId('changeEmail')
  const status = byId('forgotMessage')
  const key = 'zc:recovery:next'
  let until = 0
  let busy = false
  let timer
  try { until = Number(sessionStorage.getItem(key)) || 0 } catch {}

  function message(text, error = false) {
    status.className = error ? 'error' : ''
    status.textContent = text
  }

  function render() {
    const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000))
    retry.disabled = busy || seconds > 0
    retry.textContent = seconds ? 'Gửi lại sau ' + seconds + ' giây' : 'Gửi lại mã'
    change.disabled = submit.disabled = busy
    email.readOnly = busy || !fields.hidden
    fields.disabled = busy || fields.hidden
    submit.textContent = busy ? 'Đang xử lý…' : fields.hidden ? 'Gửi mã xác nhận' : 'Đặt lại mật khẩu'
    clearTimeout(timer)
    if (seconds) timer = setTimeout(render, 1000)
  }

  function cooldown() {
    until = Date.now() + 60000
    try { sessionStorage.setItem(key, String(until)) } catch {}
  }

  function step(reset) {
    fields.hidden = !reset
    byId('step').textContent = reset ? 'Bước 2 / 2' : 'Bước 1 / 2'
    byId('heading').textContent = reset ? 'Đặt mật khẩu mới' : 'Quên mật khẩu?'
    byId('intro').textContent = reset ?
      'Nếu email đã đăng ký, hãy nhập mã trong thư mới nhất. Nhớ kiểm tra cả thư rác.' :
      'Nhập email đã đăng ký để nhận mã xác nhận từ ZeroChapter.'
    render()
    if (reset) otp.focus()
    else email.focus()
  }

  change.onclick = () => {
    fields.querySelectorAll('input').forEach(input => { input.value = '' })
    fields.querySelectorAll('[data-toggle]').forEach(button => {
      if (byId(button.dataset.toggle).type === 'text') button.click()
    })
    message('')
    step(false)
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

  async function run(send) {
    if (busy) return
    if (cookieMode) return message('Máy chủ này chưa hỗ trợ khôi phục tài khoản Supabase.', true)
    const address = email.value.trim()
    if (send && until > Date.now()) {
      step(true)
      message('Nếu vừa yêu cầu mã, hãy dùng mã trong thư hoặc chờ để gửi lại.')
      return
    }
    busy = true
    render()
    message('')
    try {
      if (send) {
        const response = await api('auth/forgot-password', 'POST', {email: address})
        validate(response?.status === 'success', 'Chưa xác nhận được yêu cầu gửi mã.')
        cooldown()
        otp.value = ''
      } else {
        const password = byId('newPassword').value
        checkPassword(password)
        const token = otp.value.trim()
        validate(/^[0-9]{6,10}$/.test(token), 'Mã xác nhận cần có từ 6 đến 10 chữ số.')
        const data = await api('auth/reset-password', 'POST', {email: address, otp: token, password})
        validate(data?.status === 'success', 'Chưa xác nhận được kết quả. Hãy thử đăng nhập.')
        clearSession()
        clearTimeout(timer)
        form.reset()
        form.hidden = true
        byId('step').textContent = 'Hoàn tất'
        byId('heading').textContent = 'Đã đổi mật khẩu'
        byId('intro').textContent = 'Bạn có thể đăng nhập bằng mật khẩu mới.'
        byId('back').textContent = 'Đăng nhập ngay →'
        byId('back').focus()
      }
    } catch (error) {
      if (error.status === 429) cooldown()
      const errors = {
        400: send ? 'Hãy kiểm tra địa chỉ email.' : 'Mã sai, đã hết hạn hoặc mật khẩu không được chấp nhận. Hãy kiểm tra lại hoặc yêu cầu mã mới.',
        429: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.'
      }
      message(error.validation || errors[error.status] || 'Không thể kết nối dịch vụ tài khoản. Hãy thử lại sau.', true)
      return
    } finally {
      busy = false
      if (!form.hidden) render()
    }
    if (send) {
      if (!fields.hidden) message('Đã gửi lại yêu cầu. Hãy dùng mã mới nhất.')
      step(true)
    }
  }
  retry.onclick = () => run(true)
  form.onsubmit = event => {
    event.preventDefault()
    run(fields.hidden)
  }
  render()
}
