import {robots,sitemap,catalog as loadCatalog,decorate} from './seo.js'
import { randomBytes, createHash, timingSafeEqual, scryptSync } from 'node:crypto'
import { Buffer } from 'node:buffer'

const home = '/trang-chu'
const profile = '/trang-ca-nhan'
const pages = new Map([
  [home, '/giaodien/index.html'],
  ['/doc-truyen', '/chitiettruyen/reader.html'],
  [profile, '/trang-ca-nhan/trangcanhan.html'],
  ['/quen-mat-khau', '/login/forgot-password.html']
])
const redirects = new Map([
  ['/', home], ['/index.html', home], ['/frontend/index.html', home],
  ['/frontend/giaodien/', home], ['/frontend/login/profile.html', profile]
])
for (const [route, file] of pages) {
  redirects.set('/frontend' + file, route)
  redirects.set(route + '/', route)
}
const ttl = 7 * 86400
const digest = token => createHash('sha256').update(token).digest('hex')
const derive = (password, salt) => scryptSync(password, salt, 32, { N:16384, r:8, p:5 })
const random = () => randomBytes(32).toString('hex')
function encode(password) {
  if (password.length < 8) fail(400)
  const salt = random()
  return 'scrypt-v1:' + salt + ':' + derive(password,salt).toString('hex')
}
function matches(password, stored) {
  const [version,salt,hash] = stored.split(':')
  return version === 'scrypt-v1' && timingSafeEqual(derive(password,salt),Buffer.from(hash,'hex'))
}
function json(value,status=200,cookie) {
  const headers = {'Cache-Control':'no-store'}
  if (cookie) headers['Set-Cookie'] = cookie
  return status === 204 ? new Response(null,{status,headers}) : Response.json(value,{status,headers})
}
function fail(status) {
  const messages = {400:'Dữ liệu không hợp lệ.',401:'Cần đăng nhập hoặc kiểm tra thông tin đăng nhập.',
    403:'Không có quyền thực hiện.',404:'Không tìm thấy dữ liệu.',409:'Dữ liệu đã tồn tại hoặc đã thay đổi.',
    413:'Yêu cầu quá lớn.',415:'Cần gửi JSON.',501:'Chức năng này cần máy chủ Supabase.'}
  throw json({error:status,status:'error',message:messages[status]},status)
}
async function payload(request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') fail(415)
  if (+request.headers.get('content-length') > 16384) fail(413)
  const body = await request.json().catch(()=>null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400)
  return body
}
function field(body,key) {
  const s = body[key]
  if (typeof s !== 'string' || !s.trim() || s.length > 256) fail(400)
  if (key === 'name' && (s.trim().length < 2 || s.trim().length > 100)) fail(400)
  return /password$/i.test(key) ? s : s.trim()
}

const catalog = `SELECT MaTruyen id, TenTruyen title, MoTa description, AnhBia cover,
  TrangThai status, createdAt, updatedAt,
  (SELECT count(*) FROM CHUONG c WHERE c.MaTruyen=t.MaTruyen) totalChapters,
  (SELECT json_group_array(ButDanh) FROM TRUYEN_TACGIA JOIN TACGIA USING(MaTacGia)
    WHERE MaTruyen=t.MaTruyen) authors,
  (SELECT json_group_array(TenTheLoai) FROM TRUYEN_THELOAI JOIN THELOAI USING(MaTheLoai)
    WHERE MaTruyen=t.MaTruyen) genres FROM TRUYEN t`

async function api(req,db,url) {
  const route = req.method + ' ' + url.pathname
  const origin = req.headers.get('Origin')
  if (req.method !== 'GET' && origin && origin !== url.origin) fail(403)
  const sql = (q,...args) => args.length ? db.prepare(q).bind(...args) : db.prepare(q)
  const all = async (...args) => (await sql(...args).all()).results
  const first = (...args) => sql(...args).first()
  const token = req.headers.get('Cookie')?.match(/(?:^|;\s*)zc_d1=([a-f0-9]{64})(?:;|$)/)?.[1]
  const session = digest(token || '')
  const cookie = value => 'zc_d1='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+
    (value ? ttl : 0)+(url.protocol === 'https:' ? '; Secure' : '')
  const now = Math.floor(Date.now()/1000)
  if (route === 'GET /api') return json({project:'ZeroChapter',message:'ZeroChapter Backend'})
  if (route === 'GET /api/health') {
    await first('SELECT 1 FROM TRUYEN LIMIT 1')
    return json({status:'success',message:'ZeroChapter Backend is running'})
  }
  if (route === 'GET /api/genres' || route === 'GET /api/stories/genres')
    return json(await all('SELECT MaTheLoai id, TenTheLoai name FROM THELOAI ORDER BY TenTheLoai'))
  const book = route.match(/^GET \/api\/stories(?:\/(\d+))?$/)
  const genre = route.match(/^GET \/api\/stories\/genre\/(\d+)$/)
  if (book || genre) {
    const rows = genre
      ? await all(catalog+' WHERE MaTruyen IN (SELECT MaTruyen FROM TRUYEN_THELOAI WHERE MaTheLoai=?) ORDER BY MaTruyen DESC',genre[1])
      : book[1] ? await all(catalog+' WHERE MaTruyen=?',book[1]) : await all(catalog+' ORDER BY MaTruyen DESC')
    for (const row of rows) {
      row.authors = JSON.parse(row.authors)
      row.genres = JSON.parse(row.genres)
    }
    if (book?.[1] && !rows.length) fail(404)
    return json(book?.[1] ? rows[0] : rows)
  }
  const list = route.match(/^GET \/api\/stories\/(\d+)\/chapters$/)
  if (list) return json(await all('SELECT MaChuong id, MaTruyen storyId, SoChuong number, \'Chương \' || SoChuong title FROM CHUONG WHERE MaTruyen=? ORDER BY SoChuong',list[1]))
  const chapter = route.match(/^GET \/api\/chapters\/(\d+)$/)
  if (chapter) {
    const row = await first('SELECT NoiDungChu text FROM CHUONG WHERE MaChuong=?',chapter[1])
    if (!row) fail(404)
    const pages = await all('SELECT DuongDanAnh url FROM ANH_CHUONG WHERE MaChuong=? ORDER BY SoTrang',chapter[1])
    const items = row.text ? [{page_number:1,page_type:'text',content:row.text}] : []
    for (const {url} of pages) items.push({page_number:items.length+1,page_type:'image',content:url})
    return json({text:row.text || '',pages:pages.map(p=>p.url),items})
  }
  if (route === 'POST /api/auth/register' || route === 'POST /api/auth/login') {
    const body = await payload(req)
    const email = field(body,'email').toLowerCase()
    const password = field(body,'password')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400)
    if (route.endsWith('register')) {
      const name = field(body,'name')
      const result = await sql('INSERT INTO NGUOIDUNG(TenDangNhap,HoTen,MatKhau) VALUES(?,?,?) ON CONFLICT(TenDangNhap) DO NOTHING',
        email,name,encode(password)).run()
      if (!result.meta.changes) fail(409)
      return json({status:'success',confirmation_required:false},201)
    }
    const row = await first('SELECT MaNguoiDung id, HoTen name, MatKhau hash FROM NGUOIDUNG WHERE TenDangNhap=?',email)
    if (!row || !matches(password,row.hash)) fail(401)
    const next = random()
    await db.batch([
      sql('DELETE FROM sessions WHERE tokenHash=? OR expires<=?',session,now),
      sql('INSERT INTO sessions VALUES(?,?,?)',digest(next),row.id,now+ttl)
    ])
    const account = {id:row.id,name:row.name,email}
    return json({...account,user:account,status:'success'},200,cookie(next))
  }
  if (route === 'POST /api/auth/logout') {
    await sql('DELETE FROM sessions WHERE tokenHash=?',session).run()
    return json(null,204,cookie(''))
  }
  if (['POST /api/auth/forgot-password','POST /api/auth/reset-password','POST /api/auth/refresh'].includes(route)) fail(501)
  const user = token && await first(`SELECT uid id, HoTen name, TenDangNhap email FROM sessions
    JOIN NGUOIDUNG ON uid=MaNguoiDung WHERE tokenHash=? AND expires>?`,session,now)
  if (!user) fail(401)
  if (route === 'GET /api/auth/me' || route === 'GET /api/profile') return json({...user,user,status:'success'})
  if (route === 'PUT /api/profile') {
    const name = field(await payload(req),'name')
    await sql('UPDATE NGUOIDUNG SET HoTen=? WHERE MaNguoiDung=?',name,user.id).run()
    return json({...user,name,user:{...user,name},status:'success'})
  }
  if (route === 'PUT /api/profile/password') {
    const body = await payload(req)
    const row = await first('SELECT MatKhau hash FROM NGUOIDUNG WHERE MaNguoiDung=?',user.id)
    if (!matches(field(body,'oldPassword'),row.hash)) fail(403)
    const [result] = await db.batch([
      sql('UPDATE NGUOIDUNG SET MatKhau=? WHERE MaNguoiDung=? AND MatKhau=?',encode(field(body,'password')),user.id,row.hash),
      sql('DELETE FROM sessions WHERE uid=? AND tokenHash<>?',user.id,session)
    ])
    if (!result.meta.changes) fail(409)
    return json(null,204)
  }
  if (route === 'GET /api/history') {
    return json(await all(`SELECT h.MaTruyen storyId,h.MaChuong chapterId,1 pageNumber,
      t.TenTruyen title,c.SoChuong chapterNumber FROM LICHSUDOC h
      JOIN TRUYEN t USING(MaTruyen) JOIN CHUONG c USING(MaTruyen,MaChuong)
      WHERE h.MaNguoiDung=? ORDER BY h.ThoiGianDoc DESC`,user.id))
  }
  if (route === 'PUT /api/history') {
    const {storyId,chapterId} = await payload(req)
    if (![storyId,chapterId].every(id => Number.isSafeInteger(id) && id > 0)) fail(400)
    if (!await first('SELECT 1 FROM CHUONG WHERE MaTruyen=? AND MaChuong=?',storyId,chapterId)) fail(404)
    await sql(`INSERT INTO LICHSUDOC(MaNguoiDung,MaTruyen,MaChuong) VALUES(?,?,?)
      ON CONFLICT(MaNguoiDung,MaTruyen) DO UPDATE SET MaChuong=excluded.MaChuong,
      ThoiGianDoc=CURRENT_TIMESTAMP`,user.id,storyId,chapterId).run()
    return json(null,204)
  }
  if (route === 'GET /api/favorites') return json((await all('SELECT story FROM favorites WHERE uid=?',user.id)).map(r=>r.story))
  if (route === 'POST /api/favorites') {
    const {storyId} = await payload(req)
    if (!Number.isSafeInteger(storyId) || storyId < 1) fail(400)
    if (!await first('SELECT 1 FROM TRUYEN WHERE MaTruyen=?',storyId)) fail(404)
    await sql('INSERT OR IGNORE INTO favorites VALUES(?,?)',user.id,storyId).run()
    return json(null,204)
  }
  const remove = route.match(/^DELETE \/api\/favorites\/(\d+)$/)
  if (remove) {
    await sql('DELETE FROM favorites WHERE uid=? AND story=?',user.id,remove[1]).run()
    return json(null,204)
  }
  fail(404)
}

// Only opt into Flask when a trusted HTTPS origin is configured on the Worker.
async function forwardApi(req, url, origin) {
  try {
    const upstream = new URL(origin)
    if (upstream.protocol !== 'https:' || upstream.hostname === url.hostname ||
        upstream.username || upstream.password || upstream.pathname !== '/' ||
        upstream.search || upstream.hash) throw Error('Invalid Flask origin')
    upstream.pathname = url.pathname
    upstream.search = url.search
    const headers = new Headers()
    for (const name of ['Accept','Content-Type','Authorization']) {
      if (req.headers.has(name)) headers.set(name,req.headers.get(name))
    }
    const result = await fetch(upstream, {
      headers, method:req.method, body:req.body, redirect:'manual', cache:'no-store'
    })
    if (result.status >= 300 && result.status < 400) {
      return json({error:502, message:'Flask trả chuyển hướng ngoài dự kiến.'},502)
    }
    const type = result.headers.get('Content-Type') || ''
    if (result.status !== 204 && !type.includes('application/json')) {
      return json({error:result.status === 404 ? 404 : 502, message:'API không khả dụng.'},
        result.status === 404 ? 404 : 502)
    }
    return new Response(result.body, {status:result.status,
      headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
  } catch {
    return json({error:502, message:'Không kết nối được máy chủ Flask.'},502)
  }
}

function notFound(req) {
  if (!req.headers.get('Accept')?.includes('text/html')) return new Response('Not found',{status:404})
  return new Response(`<!doctype html><html lang="vi"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Không tìm thấy trang · ZeroChapter</title>
    <link rel="stylesheet" href="/frontend/giaodien/fonts.css">
    <link rel="stylesheet" href="/frontend/giaodien/style.css">
    <main class="shell missing-page"><small>ZEROCHAPTER · 404</small>
    <h1>Không tìm thấy trang</h1><p>Liên kết này có thể đã thay đổi hoặc không còn tồn tại.</p>
    <a class="action" href="/trang-chu">Về kho truyện</a></main></html>`,
    {status:404,headers:{'Content-Type':'text/html; charset=utf-8'}})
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
      if (env.FLASK_ORIGIN) {
        const publicList = req.method === 'GET' && !url.search &&
          (path === '/api/stories' || path === '/api/genres') &&
          !req.headers.has('Authorization')
        if (!publicList) return forwardApi(req,url,env.FLASK_ORIGIN)
        // forwardApi never forwards cookies. Only cache anonymous catalog arrays.
        const key = new Request(url.origin + path + '?catalog=' + encodeURIComponent(env.FLASK_ORIGIN))
        let hit
        try { hit = await caches.default.match(key) } catch { /* Cache optional */ }
        if (hit) return new Response(hit.body,{headers:{
          'Content-Type':'application/json','Cache-Control':'no-store','X-Catalog-Cache':'HIT'
        }})
        const result = await forwardApi(req,url,env.FLASK_ORIGIN)
        if (result.status === 200 && ctx?.waitUntil) {
          result.headers.set('X-Catalog-Cache','MISS')
          const copy = result.clone()
          ctx.waitUntil((async()=>{
            const data = await copy.json()
            if (!Array.isArray(data)) return
            await caches.default.put(key,new Response(JSON.stringify(data),{headers:{
              'Content-Type':'application/json','Cache-Control':'public, max-age=120'
            }}))
          })().catch(()=>{}))
        }
        return result
      }
      try { return await api(req,env.DB,url) }
      catch (error) {
        if (error instanceof Response) return error
        console.error('Worker API',path,error.message)
        return json({error:500,status:'error',message:'Lỗi máy chủ.'},500)
      }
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
      const mode = env.FLASK_ORIGIN ? 'flask' : 'd1'
      const rewriter = new HTMLRewriter().on('head', {
        element(head) {
          head.prepend(`<base href="/frontend${file}"><meta name="zc-api" content="${mode}">`, {html:true})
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
      return env.ASSETS.fetch(new Request(url,req))
    }
    if (path === '/frontend/login/register.html') return Response.redirect(url.origin + home + '?access=register', 302)
    if (!path.startsWith('/frontend/')) return notFound(req)
    url.pathname = path.slice('/frontend'.length)
    const asset = await env.ASSETS.fetch(new Request(url,req))
    return asset.status === 404 ? notFound(req) : asset
  }
