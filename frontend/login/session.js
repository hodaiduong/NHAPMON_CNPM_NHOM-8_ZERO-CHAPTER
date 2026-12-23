// Cấu hình chung cho trang chủ, tài khoản và trang cá nhân.
window.zcSession = (() => {
  // Nếu Flask chạy khác tên miền, đặt URL HTTPS chung tại đây.
  const configured = '/api/'
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const live = local && location.port === '5500' && configured === '/api/'
  const base = new URL(live ? 'http://127.0.0.1:5000/api/' : configured.replace(/\/?$/, '/'), location.href)
  const worker = ['iamduonq.id.vn', 'www.iamduonq.id.vn', 'zerochapter.iamduonq.workers.dev'].includes(location.hostname)
  const apiMode = typeof document !== 'undefined' && document.querySelector?.('meta[name="zc-api"]')?.content
  const cookieMode = apiMode !== 'flask' && base.origin === location.origin && configured === '/api/' &&
    (apiMode === 'd1' || worker || (local && ['5050', '8787'].includes(location.port)))
  const key = 'zerochapter_session:' + base.href
  const sessionKey = 'zerochapter_current_user'
  let refreshing

  function read() {
    try { return JSON.parse(sessionStorage.getItem(key)) }
    catch { return null }
  }

  function clearSession() {
    sessionStorage.removeItem(key)
    sessionStorage.removeItem(sessionKey)
    sessionStorage.removeItem('zerochapter_access_token:' + base.href)
  }

  function save(data) {
    if (!data?.access_token || !data.refresh_token) throw Error('Phiên không hợp lệ')
    sessionStorage.setItem(key, JSON.stringify({
      access: data.access_token, refresh: data.refresh_token
    }))
  }

  async function api(path, method = 'GET', body, retry = true) {
    const url = new URL(path, base)
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) throw Error('API URL')
    const privateRoute = /^(auth\/(me|logout)|profile|favorites|history)(\/|$)/.test(path)
    const token = privateRoute && !cookieMode ? read()?.access : null
    const headers = {Accept: 'application/json'}
    if (token) headers.Authorization = 'Bearer ' + token
    if (body) headers['Content-Type'] = 'application/json'
    // Flask accepts story_id while the D1 Worker uses storyId.
    if (!cookieMode && path === 'favorites' && method === 'POST' && body?.storyId != null) {
      body = {...body, story_id: body.storyId}
    }
    const response = await fetch(url, {
      method, headers, body: JSON.stringify(body), cache: 'no-store', redirect: 'error',
      credentials: cookieMode ? 'same-origin' : 'omit', signal: AbortSignal.timeout(15000)
    })
    if (response.status === 401 && privateRoute) {
      const current = read()
      if (retry && token && current?.refresh) {
        // Các yêu cầu đồng thời chỉ đổi refresh token một lần.
        if (current.access === token) {
          refreshing ??= api('auth/refresh', 'POST', {refresh_token: current.refresh})
            .then(data => {
              if (read()?.access === token) save(data)
            }).catch(error => {
              if ([401,403].includes(error.status) && read()?.access === token) clearSession()
              throw error
            }).finally(() => { refreshing = null })
          await refreshing
        }
        if (read()?.access) return api(path, method, body, false)
      }
      if (cookieMode || current?.access === token) clearSession()
    }
    if (!response.ok) throw Object.assign(Error(path), {status: response.status})
    const data = response.status === 204 ? null : await response.json()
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
    if (!cookieMode && path === 'auth/login') save(data)
    return data
  }

  async function me() {
    if (!cookieMode && !read()?.access) return null
    try {
      const data = await api('auth/me')
      const user = data?.user ?? (cookieMode ? data : null)
      if (!user && cookieMode) return null
      if (!user?.id || !user.email) throw Error('auth/me')
      return {...user, name: user.name?.trim() || user.email.split('@')[0]}
    } catch (error) {
      if (error.status !== 401 && error.status !== 403) throw error
      clearSession()
      return null
    }
  }

  function hasSession() {
    return cookieMode || Boolean(read()?.access)
  }

  return {api, me, clearSession, base, cookieMode, configured, sessionKey, hasSession}
})()
