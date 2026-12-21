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
        401: 'Email hoặc mật khẩu chưa đúng. Hãy kiểm tra xác nhận email.',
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
  const data = await api('auth/register', 'POST', {email, password, name})
  form.reset()
  if (!cookieMode && data?.access_token) return location.replace(home)
  return cookieMode ? 'Đã đăng ký. Bạn có thể đăng nhập.' :
    'Kiểm tra email để xác nhận tài khoản trước khi đăng nhập.'
})

bind('loginForm', 'loginMessage', async form => {
  await api('auth/login', 'POST', {
    email: byId('loginEmail').value.trim(), password: byId('loginPassword').value
  })
  form.reset()
  location.replace(home)
})

bind('forgotPasswordForm', 'forgotMessage', async (form, button) => {
  const email = byId('forgotEmail').value.trim()
  const fields = byId('resetFields')
  if (fields.hidden) {
    validate(!cookieMode, 'Bản máy chủ này chưa hỗ trợ khôi phục qua Supabase.')
    await api('auth/forgot-password', 'POST', {email})
    byId('forgotEmail').readOnly = true
    fields.hidden = byId('retry').hidden = false
    for (const input of fields.querySelectorAll('input')) input.disabled = false
    button.textContent = 'Đặt lại mật khẩu'
    byId('otp').focus()
    return 'Nếu email đã đăng ký, bạn sẽ nhận được mã xác nhận. Hãy kiểm tra cả thư rác.'
  }
  const password = byId('newPassword').value
  checkPassword(password)
  await api('auth/reset-password', 'POST', {email, password, otp: byId('otp').value.trim()})
  clearSession()
  form.reset()
  fields.hidden = button.hidden = byId('retry').hidden = true
  for (const input of fields.querySelectorAll('input')) input.disabled = true
  return 'Đã đặt lại mật khẩu. Hãy quay lại đăng nhập bằng mật khẩu mới.'
})
