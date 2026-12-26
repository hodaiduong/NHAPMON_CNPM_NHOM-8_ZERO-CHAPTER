import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

function browser(fetch, port = 5500, mode = 'flask') {
  const storage = new Map()
  const window = {zcBackendMode: mode}
  vm.runInNewContext(readFileSync(new URL('../frontend/login/session.js', import.meta.url), 'utf8'), {
    window, URL, AbortSignal, fetch, location: new URL('http://localhost:' + port + '/'),
    sessionStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    }
  })
  return window.zcSession
}

const session = {access_token: 'old', refresh_token: 'first'}
const user = {id: '123', email: 'a@example.com', name: 'Thông', role: 'reader'}

test('Concurrent requests refresh once and use the rotated token', async () => {
  let refreshes = 0
  const client = browser(async (url, options) => {
    if (url.pathname === '/api/auth/login') return Response.json(session)
    if (url.pathname === '/api/auth/refresh') {
      refreshes++
      assert.equal(JSON.parse(options.body).refresh_token, 'first')
      return Response.json({access_token: 'new', refresh_token: 'second'})
    }
    if (options.headers.Authorization === 'Bearer old') return new Response(null, {status: 401})
    assert.equal(options.headers.Authorization, 'Bearer new')
    return Response.json({user})
  })
  await client.api('auth/login', 'POST', {})
  const users = await Promise.all([client.me(), client.me()])
  assert.equal(refreshes, 1)
  assert.equal(users[1].name, user.name)
  client.clearSession()
  assert.equal(await client.me(), null)
})

test('Rejected refresh clears credentials', async () => {
  let calls = 0
  const client = browser(async url => {
    calls++
    if (url.pathname.endsWith('/login')) return Response.json(session)
    return new Response(null, {status: 401})
  })
  await client.api('auth/login', 'POST', {})
  assert.equal(await client.me(), null)
  assert.equal(await client.me(), null)
  assert.equal(calls, 3)
})

test('D1 continues to use same-origin cookies', async () => {
  const client = browser(async (url, options) => {
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.headers.Authorization, undefined)
    return Response.json(user)
  }, 8787, 'd1')
  assert.equal((await client.me()).name, user.name)
})

test('Docker Nginx port 8080 uses same-origin /api/ proxy with Bearer tokens while static dev port 5500 targets local Flask 5000', async () => {
  const seenDocker = []
  const dockerClient = browser(async (url, options) => {
    seenDocker.push({href: url.href, auth: options.headers.Authorization, credentials: options.credentials})
    if (url.pathname === '/api/auth/login') return Response.json(session)
    return Response.json({user})
  }, 8080, 'flask')
  assert.equal(dockerClient.configured, '/api/')
  assert.equal(dockerClient.base.href, 'http://localhost:8080/api/')
  assert.equal(dockerClient.cookieMode, false)
  await dockerClient.api('auth/login', 'POST', {})
  await dockerClient.me()
  assert.equal(seenDocker[0].href, 'http://localhost:8080/api/auth/login')
  assert.equal(seenDocker[1].href, 'http://localhost:8080/api/auth/me')
  assert.equal(seenDocker[1].auth, 'Bearer old')
  assert.equal(seenDocker[1].credentials, 'omit')

  const staticClient = browser(async () => Response.json([]), 5500, 'flask')
  assert.equal(staticClient.configured, 'http://127.0.0.1:5000/api/')
  assert.equal(staticClient.base.href, 'http://127.0.0.1:5000/api/')
})

test('Registration never saves a session, even if the server returns tokens', async () => {
  for (const data of [{confirmation_required: true}, session]) {
    const client = browser(async () => Response.json(data, {status: 201}))
    const pending = client.api('auth/register', 'POST', {})
    if (data.access_token) await assert.rejects(pending)
    else assert.equal((await pending).confirmation_required, true)
    assert.equal(client.hasSession(), false)
  }
})

test('Admin routes send Bearer token in Flask mode', async () => {
  const seen = []
  const client = browser(async (url, options) => {
    seen.push({path: url.pathname + url.search, auth: options.headers.Authorization})
    if (url.pathname === '/api/auth/login') return Response.json(session)
    return Response.json({status: 'success'})
  })
  await client.api('auth/login', 'POST', {})
  await client.api('auth/admin-check')
  await client.api('admin/stories?visibility=draft')
  await client.api('admin/overview')
  assert.equal(seen[1].auth, 'Bearer old')
  assert.equal(seen[2].auth, 'Bearer old')
  assert.equal(seen[3].auth, 'Bearer old')
})

test('Comment write and personal comment routes send Bearer token while public GET works for guests', async () => {
  const guestCalls = []
  const guestClient = browser(async (url, options) => {
    guestCalls.push({path: url.pathname + url.search, auth: options.headers.Authorization})
    return Response.json([])
  })
  assert.deepEqual(await guestClient.api('stories/2/comments?chapter_id=3'), [])
  assert.equal(guestCalls[0].auth, undefined)

  const seen = []
  const client = browser(async (url, options) => {
    seen.push({method: options.method, path: url.pathname + url.search, auth: options.headers.Authorization})
    if (url.pathname === '/api/auth/login') return Response.json(session)
    if (options.method === 'DELETE') return new Response(null, {status: 204})
    return Response.json({id: 1, content: 'truyện hay'})
  })
  await client.api('auth/login', 'POST', {})
  await client.api('stories/2/comments', 'POST', {content: 'truyện hay', chapterId: 3})
  await client.api('comments/1', 'PUT', {content: 'đã sửa'})
  await client.api('comments/1', 'DELETE')
  await client.api('my/comments?limit=20')
  await client.api('stories/2/comments?chapter_id=3')
  assert.equal(seen[1].auth, 'Bearer old')
  assert.equal(seen[2].auth, 'Bearer old')
  assert.equal(seen[3].auth, 'Bearer old')
  assert.equal(seen[4].auth, 'Bearer old')
  assert.equal(seen[5].auth, 'Bearer old')
})

test('A delayed 401 cannot replay a profile write under a new account', async () => {
  let finish
  let writes = 0
  const client = browser(async (url, opts) => {
    if (url.pathname.endsWith('/login')) return Response.json(JSON.parse(opts.body))
    if (url.pathname.endsWith('/profile')) {
      writes++
      if (writes > 1) return Response.json({})
      return new Promise(resolve => { finish = resolve })
    }
    throw Error('Unexpected request')
  })
  await client.api('auth/login', 'POST', session)
  const pending = client.api('profile', 'PUT', {name:'First'})
  client.clearSession()
  await client.api('auth/login', 'POST', {access_token:'other', refresh_token:'second'})
  finish(new Response(null, {status:401}))
  await assert.rejects(pending, /Phiên đã thay đổi/)
  assert.equal(writes, 1)
  assert.equal(client.hasSession(), true)
})

test('A temporary refresh outage keeps the session, a rejected token ends it', async () => {
  let status = 503
  const client = browser(async url => {
    if (url.pathname.endsWith('/login')) return Response.json(session)
    return new Response(null, {status:url.pathname.endsWith('/refresh') ? status : 401})
  })
  await client.api('auth/login', 'POST', {})
  await assert.rejects(client.me(), {status:503})
  assert.equal(client.hasSession(), true)
  status = 400
  assert.equal(await client.me(), null)
  assert.equal(client.hasSession(), false)
})
