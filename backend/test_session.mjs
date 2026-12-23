import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

function browser(fetch, href = 'http://localhost:5500/', mode = null) {
  const storage = new Map()
  const window = {}
  const document = {
    querySelector(selector) {
      assert.equal(selector, 'meta[name="zc-api"]')
      return mode ? {content: mode} : null
    }
  }
  vm.runInNewContext(readFileSync(new URL('../frontend/login/session.js', import.meta.url), 'utf8'), {
    window, document, URL, AbortSignal, fetch, location: new URL(href),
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

test('Only a Flask proxy can receive credentials on the public site', async () => {
  for (const mode of ['d1', null, 'unknown']) {
    let calls = 0
    const client = browser(async () => { calls++ }, 'https://iamduonq.id.vn/trang-chu', mode)
    assert.equal(client.flaskReady, false)
    for (const path of ['auth/login', 'auth/register', 'auth/forgot-password', 'auth/reset-password', 'auth/refresh', 'auth/logout', 'favorites']) {
      await assert.rejects(client.api(path, 'POST', {}), /Flask/)
    }
    assert.equal(await client.me(), null)
    assert.equal(calls, 0)
  }
})

test('Flask proxy uses bearer tokens without cookies', async () => {
  const client = browser(async (url, options) => {
    assert.equal(url.origin, 'https://iamduonq.id.vn')
    assert.equal(options.credentials, 'omit')
    if (url.pathname === '/api/auth/login') {
      assert.equal(options.headers.Authorization, undefined)
      return Response.json(session)
    }
    assert.equal(options.headers.Authorization, 'Bearer old')
    if (url.pathname === '/api/favorites') {
      assert.deepEqual(JSON.parse(options.body), {story_id: 5})
    }
    return Response.json({user})
  }, 'https://iamduonq.id.vn/trang-chu', 'flask')
  await client.api('auth/login', 'POST', {})
  assert.equal((await client.me()).id, user.id)
  await client.api('favorites', 'POST', {storyId: 5})
  await assert.rejects(client.api('https://other.example/api/profile'), /API URL/)
})

test('Local frontend uses Flask and rejects a login response without tokens', async () => {
  const client = browser(async (url, options) => {
    assert.equal(url.href, 'http://127.0.0.1:5000/api/auth/login')
    assert.equal(options.credentials, 'omit')
    return Response.json({user})
  })
  await assert.rejects(client.api('auth/login', 'POST', {}), /Phiên không hợp lệ/)
  assert.equal(client.hasSession(), false)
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
