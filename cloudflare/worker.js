import {robots,sitemap,catalog as loadCatalog,decorate} from './seo.js'

const home = '/trang-chu'
const profile = '/trang-ca-nhan'
const pages = new Map([
  [home, '/giaodien/index.html'],
  ['/doc-truyen', '/chitiettruyen/reader.html'],
  [profile, '/trang-ca-nhan/trangcanhan.html'],
  ['/quen-mat-khau', '/login/forgot-password.html'],
  ['/admin', '/admin/admin.html']
])
const redirects = new Map([
  ['/', home], ['/index.html', home], ['/frontend/index.html', home],
  ['/frontend/giaodien/', home], ['/frontend/login/profile.html', profile],
  ['/frontend/admin', '/admin'], ['/frontend/admin/', '/admin']
])
for (const [route, file] of pages) {
  redirects.set('/frontend' + file, route)
  redirects.set(route + '/', route)
}

function json(value, status = 200) {
  const headers = { 'Cache-Control': 'no-store' }
  return status === 204
    ? new Response(null, { status, headers })
    : Response.json(value, { status, headers })
}

const COVER_ALIASES = { 'tayduki.png': 'tayduki.jpg' }
let coverMapCache = { expires: 0, map: null }

function resolveCoverUrl(rawPath, env) {
  if (typeof rawPath !== 'string') return null
  const trimmed = rawPath.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed
  const baseUrl = String(env?.SUPABASE_URL || '').trim().replace(/\/+$/, '')
  if (!baseUrl) return null
  const bucket = String(env?.SUPABASE_PUBLIC_BUCKET || '').trim() || 'story-covers'
  let clean = trimmed.replace(/^\/+/, '')
  const publicPrefix = 'storage/v1/object/public/' + bucket + '/'
  if (clean.startsWith(publicPrefix)) clean = clean.slice(publicPrefix.length)
  else if (clean.startsWith(bucket + '/')) clean = clean.slice(bucket.length + 1)
  clean = COVER_ALIASES[clean] || clean
  if (!clean) return null
  const encodedPath = clean.split('/').map(encodeURIComponent).join('/')
  return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`
}

async function getStoryCoverMap(env) {
  const now = Date.now()
  if (coverMapCache.map && coverMapCache.expires > now) return coverMapCache.map
  const baseUrl = String(env?.SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const apiKey = String(env?.SUPABASE_PUBLISHABLE_KEY || '').trim()
  if (!baseUrl || !apiKey) return null
  const res = await fetch(`${baseUrl}/rest/v1/stories?select=id,cover_path`, {
    headers: { apikey: apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(5000)
  })
  if (!res.ok) return null
  const rows = await res.json()
  if (!Array.isArray(rows)) return null
  const map = new Map()
  for (const row of rows) {
    const url = resolveCoverUrl(row?.cover_path, env)
    if (row?.id != null && url) map.set(Number(row.id), url)
  }
  coverMapCache = { expires: now + 30000, map }
  return map
}

function needsCoverEnrichment(method, path) {
  if (method === 'GET') {
    return (
      path === '/api/stories' ||
      path === '/api/stories/search' ||
      /^\/api\/stories\/(genre\/\d+|\d+)$/.test(path) ||
      path === '/api/history' ||
      path === '/api/admin/stories'
    )
  }
  return (method === 'POST' || method === 'PUT') && /^\/api\/admin\/stories(\/\d+)?$/.test(path)
}

async function enrichCoversIfMissing(response, method, path, env) {
  if (response.status !== 200 && response.status !== 201) return response
  if (!needsCoverEnrichment(method, path)) return response
  try {
    const data = await response.clone().json()
    const items = Array.isArray(data)
      ? data
      : data && typeof data === 'object'
        ? [data.story && typeof data.story === 'object' ? data.story : data]
        : []
    if (!items.length) return response
    let changed = false
    let needMap = false
    for (const item of items) {
      if (!item || typeof item !== 'object' || item.cover) continue
      if (typeof item.cover_path === 'string' && item.cover_path.trim()) {
        const resolved = resolveCoverUrl(item.cover_path, env)
        if (resolved) {
          item.cover = resolved
          changed = true
        }
      } else if (item.id != null || item.storyId != null) {
        needMap = true
      }
    }
    if (needMap) {
      const map = await getStoryCoverMap(env)
      if (map) {
        for (const item of items) {
          if (!item || typeof item !== 'object' || item.cover) continue
          const sid = Number(item.storyId ?? item.id)
          const resolved = map.get(sid)
          if (resolved) {
            item.cover = resolved
            changed = true
          }
        }
      }
    }
    if (!changed) return response
    const headers = new Headers(response.headers)
    headers.set('Content-Type', 'application/json')
    return new Response(JSON.stringify(data), { status: response.status, headers })
  } catch {
    return response
  }
}

async function enforceCommentMutationAuth(req, path, env) {
  const match = /^\/api\/comments\/(\d+)$/.exec(path)
  if (!match || (req.method !== 'PUT' && req.method !== 'DELETE')) return null
  const baseUrl = String(env?.SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const apiKey = String(env?.SUPABASE_PUBLISHABLE_KEY || '').trim()
  if (!baseUrl || !apiKey) return null

  const authHeader = req.headers.get('Authorization') || ''
  const [scheme, rawToken] = authHeader.split(' ')
  const token = (rawToken || '').trim()
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return json({ error: 401, status: 'error', message: 'Bạn chưa đăng nhập.' }, 401)
  }

  try {
    const userRes = await fetch(`${baseUrl}/auth/v1/user`, {
      headers: { apikey: apiKey, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000)
    })
    if (userRes.status === 401 || userRes.status === 403 || userRes.status === 400) {
      return json({ error: 401, status: 'error', message: 'Phiên không hợp lệ hoặc đã hết hạn.' }, 401)
    }
    if (!userRes.ok) return null
    const caller = await userRes.json()
    const callerId = String(caller?.id || '').trim()
    if (!callerId) {
      return json({ error: 401, status: 'error', message: 'Phiên không hợp lệ hoặc đã hết hạn.' }, 401)
    }

    const commentId = match[1]
    const commentRes = await fetch(
      `${baseUrl}/rest/v1/comments?select=id,user_id&id=eq.${encodeURIComponent(commentId)}&limit=1`,
      {
        headers: { apikey: apiKey, Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000)
      }
    )
    if (!commentRes.ok) return null
    const comments = await commentRes.json()
    if (!Array.isArray(comments) || !comments.length) {
      return json({ error: 404, status: 'error', message: 'Không tìm thấy bình luận.' }, 404)
    }
    const ownerId = String(comments[0]?.user_id || '').trim()

    if (req.method === 'PUT') {
      if (ownerId !== callerId) {
        return json({ error: 403, status: 'error', message: 'Bạn chỉ có thể sửa bình luận của chính mình.' }, 403)
      }
      return null
    }

    // DELETE: chỉ chủ bình luận hoặc tài khoản có role === 'admin' đang active mới được xóa.
    if (ownerId === callerId) return null

    const profRes = await fetch(
      `${baseUrl}/rest/v1/profiles?select=role,account_status&id=eq.${encodeURIComponent(callerId)}&limit=1`,
      {
        headers: { apikey: apiKey, Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000)
      }
    )
    if (!profRes.ok) {
      return json({ error: 403, status: 'error', message: 'Chỉ người đăng hoặc Admin mới được xóa bình luận này.' }, 403)
    }
    const profiles = await profRes.json()
    const prof = Array.isArray(profiles) ? profiles[0] : null
    if (!prof || prof.account_status !== 'active' || prof.role !== 'admin') {
      return json({ error: 403, status: 'error', message: 'Chỉ người đăng hoặc Admin mới được xóa bình luận này.' }, 403)
    }
    return null
  } catch {
    return null
  }
}

// Proxy /api/* to the Flask backend deployed on Render via env.FLASK_ORIGIN.
async function forwardApi(req, url, origin, env) {
  const denied = await enforceCommentMutationAuth(req, url.pathname, env)
  if (denied) return denied
  let upstream
  try {
    upstream = new URL(String(origin || '').trim())
    if (
      upstream.protocol !== 'https:' ||
      upstream.hostname === url.hostname ||
      upstream.username ||
      upstream.password ||
      upstream.pathname !== '/' ||
      upstream.search ||
      upstream.hash
    ) {
      throw new Error('Invalid Flask origin')
    }
  } catch {
    return json(
      { error: 503, status: 'error', message: 'Cấu hình FLASK_ORIGIN không hợp lệ.' },
      503
    )
  }

  upstream.pathname = url.pathname
  upstream.search = url.search

  const headers = new Headers()
  for (const name of ['Accept', 'Content-Type', 'Authorization']) {
    if (req.headers.has(name)) headers.set(name, req.headers.get(name))
  }

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  try {
    const result = await fetch(upstream, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(45000)
    })

    if (result.status >= 300 && result.status < 400) {
      return json(
        { error: 502, status: 'error', upstreamStatus: result.status, message: 'Flask trả chuyển hướng ngoài dự kiến.' },
        502
      )
    }

    const type = result.headers.get('Content-Type') || ''
    if (result.status !== 204 && !type.toLowerCase().includes('application/json')) {
      if (result.status === 404) {
        return json({ error: 404, status: 'error', message: 'Không tìm thấy API.' }, 404)
      }
      if (result.status === 503) {
        return json(
          {
            error: 503,
            status: 'error',
            upstreamStatus: 503,
            message: 'Máy chủ Flask trên Render đang khởi động lại. Vui lòng thử lại sau vài giây.'
          },
          503
        )
      }
      return json(
        {
          error: 502,
          status: 'error',
          upstreamStatus: result.status,
          message: 'Máy chủ API tạm thời chưa sẵn sàng.'
        },
        502
      )
    }

    const responseHeaders = { 'Cache-Control': 'no-store' }
    if (result.status !== 204) responseHeaders['Content-Type'] = type || 'application/json'
    const proxied = new Response(result.status === 204 ? null : result.body, {
      status: result.status,
      headers: responseHeaders
    })
    return enrichCoversIfMissing(proxied, req.method, url.pathname, env)
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError'
    return json(
      {
        error: isTimeout ? 504 : 502,
        status: 'error',
        message: isTimeout
          ? 'Máy chủ Flask phản hồi quá chậm. Vui lòng thử lại sau giây lát.'
          : 'Không kết nối được máy chủ Flask.'
      },
      isTimeout ? 504 : 502
    )
  }
}

function notFound(req) {
  if (!req.headers.get('Accept')?.includes('text/html')) {
    return new Response('Not found', { status: 404 })
  }
  return new Response(`<!doctype html><html lang="vi"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Không tìm thấy trang · ZeroChapter</title>
    <link rel="stylesheet" href="/frontend/giaodien/fonts.css">
    <link rel="stylesheet" href="/frontend/giaodien/style.css">
    <main class="shell missing-page"><small>ZEROCHAPTER · 404</small>
    <h1>Không tìm thấy trang</h1><p>Liên kết này có thể đã thay đổi hoặc không còn tồn tại.</p>
    <a class="action" href="/trang-chu">Về kho truyện</a></main></html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}

export default {
  async fetch(req,env,ctx) {
    const response = await handle(req,env,ctx)
    const path = new URL(req.url).pathname
    if (path.startsWith('/api/') || path === '/frontend/login/login.html') {
      const copy = new Response(response.body,response)
      copy.headers.set('X-Robots-Tag','noindex')
      return copy
    }
    return response
  }
}

async function handle(req,env,ctx) {
    const url = new URL(req.url)
    const path = url.pathname

    if (path === '/api' || path.startsWith('/api/')) {
      if (!env.FLASK_ORIGIN) {
        return json(
          { error: 503, status: 'error', message: 'Chưa cấu hình FLASK_ORIGIN cho máy chủ Flask trên Render.' },
          503
        )
      }
      const publicList = req.method === 'GET' && !url.search &&
        (path === '/api/stories' || path === '/api/genres') &&
        !req.headers.has('Authorization')
      if (!publicList) return forwardApi(req, url, env.FLASK_ORIGIN, env)
      // forwardApi never forwards cookies. Only cache anonymous catalog arrays.
      const key = new Request(url.origin + path + '?catalog=v3:' + encodeURIComponent(env.FLASK_ORIGIN))
      let hit
      try { hit = await caches.default.match(key) } catch { /* Cache optional */ }
      if (hit) {
        return new Response(hit.body, {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            'X-Catalog-Cache': 'HIT'
          }
        })
      }
      const result = await forwardApi(req, url, env.FLASK_ORIGIN, env)
      if (result.status === 200 && ctx?.waitUntil) {
        result.headers.set('X-Catalog-Cache', 'MISS')
        const copy = result.clone()
        ctx.waitUntil((async () => {
          const data = await copy.json()
          if (!Array.isArray(data)) return
          if (path === '/api/stories' && data.length > 1 && data.filter(b => b?.cover).length <= 1) return
          await caches.default.put(key, new Response(JSON.stringify(data), {
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'public, max-age=120'
            }
          }))
        })().catch(() => {}))
      }
      return result
    }

    const load = () => handle(new Request(new URL('/api/stories',req.url)),env,ctx)
    if (path === '/robots.txt') return robots()
    if (path === '/sitemap.xml') return sitemap(await loadCatalog(load,ctx,10000))
    const target = redirects.get(path)
    if (target) return Response.redirect(url.origin + target + url.search, path === "/" ? 301 : 302)

    const file = pages.get(path)
    if (file) {
      const page = new URL(req.url)
      const publicPage = path === home || path === '/doc-truyen'
      const books = publicPage && req.method === 'GET' ? loadCatalog(load,ctx) : null
      url.pathname = file
      const response = await env.ASSETS.fetch(new Request(url, req))
      if (response.status !== 200 || req.method !== 'GET') return response
      // Send the base before the browser preloads scripts and styles.
      const rewriter = new HTMLRewriter().on('head', {
        element(head) {
          head.prepend(`<base href="/frontend${file}"><meta name="zc-api" content="flask">`, { html: true })
        }
      })
      const noindex = decorate(rewriter,page,await books)
      const html = rewriter.transform(response)
      if (noindex) html.headers.set('X-Robots-Tag','noindex')
      html.headers.set('Cache-Control','no-store')
      return html
    }

    // Let the original login page handle email confirmation query and fragment.
    if (path === '/frontend/login/login.html') {
      url.pathname = '/login/login.html'
      return env.ASSETS.fetch(new Request(url, req))
    }
    // SEO: bots đọc /robots.txt và /sitemap.xml ở gốc domain.
    if (path === '/robots.txt' || path === '/sitemap.xml') {
      return env.ASSETS.fetch(new Request(new URL(path, url.origin), req))
    }
    if (path === '/frontend/login/register.html') {
      const next = new URL(home, url.origin)
      next.search = url.search
      next.searchParams.set('access', 'register')
      return Response.redirect(next.href, 302)
    }
    if (!path.startsWith('/frontend/')) return notFound(req)
    url.pathname = path.slice('/frontend'.length)
    const asset = await env.ASSETS.fetch(new Request(url, req))
    return asset.status === 404 ? notFound(req) : asset
  }
