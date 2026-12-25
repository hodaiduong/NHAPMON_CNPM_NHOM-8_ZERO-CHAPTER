
import {robots,sitemap,catalog as loadCatalog,decorate} from './seo.js'
import { randomBytes, createHash, timingSafeEqual, scryptSync } from 'node:crypto'
import { Buffer } from 'node:buffer'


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

// Proxy /api/* to the Flask backend deployed on Render via env.FLASK_ORIGIN.
async function forwardApi(req, url, origin) {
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
    return new Response(result.status === 204 ? null : result.body, {
      status: result.status,
      headers: responseHeaders
    })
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

  async fetch(req, env, ctx) {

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
      if (!publicList) return forwardApi(req, url, env.FLASK_ORIGIN)
      // forwardApi never forwards cookies. Only cache anonymous catalog arrays.
      const key = new Request(url.origin + path + '?catalog=' + encodeURIComponent(env.FLASK_ORIGIN))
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
      const result = await forwardApi(req, url, env.FLASK_ORIGIN)
      if (result.status === 200 && ctx?.waitUntil) {
        result.headers.set('X-Catalog-Cache', 'MISS')
        const copy = result.clone()
        ctx.waitUntil((async () => {
          const data = await copy.json()
          if (!Array.isArray(data)) return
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


    const target = redirects.get(path)
    if (target) return Response.redirect(url.origin + target + url.search, 302)


    const file = pages.get(path)
    if (file) {
      const page = new URL(req.url)
      const publicPage = path === home || path === '/doc-truyen'
      const books = publicPage && req.method === 'GET' ? loadCatalog(load,ctx) : null
      url.pathname = file
      const response = await env.ASSETS.fetch(new Request(url, req))
      if (response.status !== 200 || req.method !== 'GET') return response
      // Send the base before the browser preloads scripts and styles.

      const mode = env.FLASK_ORIGIN ? 'flask' : 'd1'
      const rewriter = new HTMLRewriter().on('head', {

      const html = new HTMLRewriter().on('head', {

        element(head) {
          head.prepend(`<base href="/frontend${file}"><meta name="zc-api" content="flask">`, { html: true })
        }

      })
      const noindex = decorate(rewriter,page,await books)
      const html = rewriter.transform(response)
      if (noindex) html.headers.set('X-Robots-Tag','noindex')
      html.headers.set('Cache-Control','no-store')

      }).transform(response)
      html.headers.set('Cache-Control', 'no-store')

      return html
    }

    // Let the original login page handle email confirmation query and fragment.
    if (path === '/frontend/login/login.html') {
      url.pathname = '/login/login.html'
      return env.ASSETS.fetch(new Request(url, req))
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
