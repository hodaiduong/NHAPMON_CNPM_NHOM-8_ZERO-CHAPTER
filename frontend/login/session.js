// Cấu hình chung cho trang chủ, tài khoản và trang cá nhân.
window.zcSession = (() => {
  // Ưu tiên biến toàn cục nếu có, sau đó đọc thẻ <meta name="zc-api"> do Worker chèn.
  const metaMode = typeof document !== 'undefined'
    ? document.querySelector('meta[name="zc-api"]')?.getAttribute('content')
    : null
  const mode = window.zcBackendMode || metaMode || 'flask'
  // Chỉ gọi trực tiếp Flask cục bộ (127.0.0.1:5000) khi mở bằng máy chủ tệp tĩnh không có reverse proxy
  // (http.server / Live Server ở cổng 5500-5502). Khi chạy qua Docker Nginx (8080/...) hoặc Worker/production,
  // luôn gọi '/api/' cùng origin để đi qua reverse proxy mà không phụ thuộc cổng 5000 trên máy host.
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const isStaticDevPort = ['5500', '5501', '5502'].includes(location.port)
  const configured = isLocal && isStaticDevPort && mode !== 'd1'
    ? 'http://127.0.0.1:5000/api/'
    : '/api/'
  const base = new URL(configured, location.href)
  // Flask dùng Bearer token. Chỉ bật cookie nếu chủ động dùng chế độ cookie cùng origin.
  const cookieMode = mode === 'd1' && base.origin === location.origin
  const key = 'zerochapter_session:' + base.href
  const sessionKey = 'zerochapter_current_user'
  const syncKey = 'zerochapter_auth_sync:' + base.origin
  const sharedStorage = (() => {
    try {
      return typeof localStorage !== 'undefined' && localStorage ? localStorage : null
    } catch {
      return null
    }
  })()
  let refreshing
  let generation = 0

  // Đồng bộ phiên cũ từ sessionStorage sang localStorage nếu tab đang giữ phiên hợp lệ.
  try {
    if (sharedStorage && !sharedStorage.getItem(key)) {
      const existing = sessionStorage.getItem(key)
      if (existing) sharedStorage.setItem(key, existing)
    }
  } catch { /* Ignore storage quota/privacy errors */ }

  function read() {
    try {
      const raw = sharedStorage
        ? (sharedStorage.getItem(key) ?? sessionStorage.getItem(key))
        : sessionStorage.getItem(key)
      return raw ? JSON.parse(raw) : null
    } catch { return null }
  }

  function clearSession(broadcast = true) {
    generation++
    refreshing = null
    try {
      sessionStorage.removeItem(key)
      sessionStorage.removeItem(sessionKey)
      sessionStorage.removeItem('zerochapter_access_token:' + base.href)
    } catch { /* Ignore */ }
    if (sharedStorage) {
      try {
        sharedStorage.removeItem(key)
        sharedStorage.removeItem(sessionKey)
        sharedStorage.removeItem('zerochapter_access_token:' + base.href)
        if (broadcast) sharedStorage.setItem(syncKey, JSON.stringify({type: 'logout', at: Date.now()}))
      } catch { /* Ignore */ }
    }
  }

  function save(data, broadcast = true) {
    if (!data?.access_token || !data.refresh_token) throw Error('Phiên không hợp lệ')
    const serialized = JSON.stringify({
      access: data.access_token, refresh: data.refresh_token
    })
    sessionStorage.setItem(key, serialized)
    if (sharedStorage) {
      try {
        sharedStorage.setItem(key, serialized)
        if (broadcast) sharedStorage.setItem(syncKey, JSON.stringify({type: 'login', at: Date.now()}))
      } catch { /* Ignore */ }
    }
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', event => {
      if (event.key !== key && event.key !== syncKey && event.key !== null) return
      generation++
      refreshing = null
      try {
        const latest = sharedStorage?.getItem(key)
        if (latest) {
          sessionStorage.setItem(key, latest)
        } else {
          sessionStorage.removeItem(key)
          sessionStorage.removeItem(sessionKey)
          sessionStorage.removeItem('zerochapter_access_token:' + base.href)
        }
      } catch { /* Ignore */ }
      if (typeof window.dispatchEvent === 'function' && typeof Event === 'function') {
        window.dispatchEvent(new Event('zc:auth-change'))
      }
    })
  }

  async function api(path, method = 'GET', body, retry = true) {
    const url = new URL(path, base)
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) throw Error('API URL')
    const privateRoute = /^(auth\/(me|logout|admin-check)|profile|favorites|history|admin|comments|my\/comments)(\/|\?|$)/.test(path) ||
      (method !== 'GET' && /^stories\/\d+\/comments(\/|\?|$)/.test(path))
    const optionalAuth = !privateRoute && method === 'GET' && /^stories\/\d+\/comments(\/|\?|$)/.test(path)
    const started = generation
    const token = (privateRoute || optionalAuth) && !cookieMode ? read()?.access : null
    const headers = {Accept: 'application/json'}
    if (token) headers.Authorization = 'Bearer ' + token
    if (body) headers['Content-Type'] = 'application/json'
    const response = await fetch(url, {
      method, headers, body: JSON.stringify(body), cache: 'no-store', redirect: 'error',
      credentials: cookieMode ? 'same-origin' : 'omit', signal: AbortSignal.timeout(45000)
    })
    // Không gửi lại yêu cầu cũ bằng phiên của tài khoản khác.
    if (privateRoute && started !== generation) throw Error('Phiên đã thay đổi')
    if (response.status === 401 && privateRoute) {
      const current = read()
      if (retry && token && current?.refresh) {
        // Các yêu cầu đồng thời chỉ đổi refresh token một lần.
        if (current.access === token) {
          refreshing ??= api('auth/refresh', 'POST', {refresh_token: current.refresh})
            .then(data => {
              if (started === generation && read()?.access === token) save(data)
            }).catch(error => {
              if (started === generation && [400,401,403].includes(error.status) && read()?.access === token) clearSession()
              throw error
            }).finally(() => { if (started === generation) refreshing = null })
          await refreshing
        }
        if (started !== generation) throw Error('Phiên đã thay đổi')
        if (read()?.access) return api(path, method, body, false)
      }
      if (cookieMode || current?.access === token) clearSession()
    }
    if (!response.ok) {
      let serverMessage = ''
      try {
        const errBody = await response.json()
        if (typeof errBody?.message === 'string') serverMessage = errBody.message.trim()
      } catch { /* Non-JSON error body */ }
      throw Object.assign(Error(serverMessage || path), {status: response.status, serverMessage})
    }
    const data = response.status === 204 ? null : await response.json()
    if (privateRoute && started !== generation) throw Error('Phiên đã thay đổi')
    if (path === 'history' && method === 'GET' && Array.isArray(data)) {
      return data.map(item => ({
        ...item, storyId:item.storyId ?? item.story_id,
        chapterId:item.chapterId ?? item.last_chapter_id,
        pageNumber:item.pageNumber ?? item.last_page_number,
        lastReadAt:item.lastReadAt ?? item.last_read_at
      }))
    }
    if (!cookieMode && path === 'auth/register' &&
        (data?.confirmation_required !== true || data.access_token || data.refresh_token)) {
      throw new Error('Máy chủ chưa yêu cầu xác nhận email.')
    }
    if (!cookieMode && path === 'auth/login') {
      if (started !== generation) throw Error('Phiên đã thay đổi')
      save(data)
      generation++
      refreshing = null
    }
    return data
  }

  async function me() {
    const started = generation
    if (!cookieMode && !read()?.access) return null
    try {
      const data = await api('auth/me')
      const user = data?.user ?? (cookieMode ? data : null)
      if (!user && cookieMode) return null
      if (!user?.id || !user.email) throw Error('auth/me')
      return {...user, name: user.name?.trim() || user.email.split('@')[0]}
    } catch (error) {
      if (error.status === 400 && !hasSession()) return null
      if (error.status !== 401 && error.status !== 403) throw error
      if (started === generation) clearSession()
      return null
    }
  }

  function hasSession() {
    return cookieMode || Boolean(read()?.access)
  }

  return {api, me, clearSession, base, cookieMode, configured, sessionKey, hasSession}
})()
