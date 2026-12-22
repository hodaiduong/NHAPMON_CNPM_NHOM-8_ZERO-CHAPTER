// Chỉ chạy với Wrangler cục bộ. Mỗi lần chạy tạo một tài khoản trong D1 local.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'

const base = 'http://127.0.0.1:' + Number(process.env.TEST_PORT || 8787) + '/api/'
let cookie = ''
async function call(route,status=200,method='GET',body) {
  const r = await fetch(base+route,{
    method, redirect:'error', headers:{cookie,'Content-Type':'application/json'},
    body:JSON.stringify(body)
  })
  assert.equal(r.status,status,method+' '+route)
  if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
  if (status !== 204) return r.json()
}
const email = randomUUID()+'@example.org'
const password = randomUUID()
const account = {name:'Độc giả',email,password}
await call('health')
await call('auth/me',401)
await call('auth/register',201,'POST',account)
await call('auth/register',409,'POST',account)
await call('auth/login',401,'POST',{email,password:'incorrect'})
await call('auth/login',200,'POST',account)
assert.equal((await call('auth/me')).email,email)
await call('profile',200,'PUT',{name:'Nguyễn Ánh'})
assert.equal((await call('profile')).name,'Nguyễn Ánh')
const [book] = await call('stories')
const genres = await call('genres')
assert.deepEqual(await call('stories/genres'),genres)
const genre = genres.find(g => book.genres.includes(g.name))
assert.ok((await call('stories/genre/'+genre.id)).some(b=>b.id===book.id))
assert.equal((await call('profile')).user.email,email)
assert.equal((await call('stories/'+book.id)).title,book.title)
const chapters = await call('stories/'+book.id+'/chapters')
assert.equal(chapters.length,book.totalChapters)
const chapter = await call('chapters/'+chapters[0].id)
assert.ok(chapter.text || chapter.pages.length)
assert.equal(chapters[0].storyId,book.id)
assert.equal(chapter.items[0].page_number,1)
assert.ok(chapter.items[0].content)
await call('favorites',204,'POST',{storyId:book.id})
await call('history',204,'PUT',{storyId:book.id,chapterId:chapters[0].id})
await call('history',204,'PUT',{storyId:book.id,chapterId:chapters.at(-1).id})
const history = await call('history')
assert.equal(history.length,1)
assert.equal(history[0].chapterId,chapters.at(-1).id)
assert.equal(history[0].title,book.title)
const previous = cookie
await call('auth/logout',204,'POST')
cookie = previous
await call('history',401)
await call('profile',401)
await call('auth/login',200,'POST',account)
assert.deepEqual(await call('favorites'),[book.id])
await call('favorites/'+book.id,204,'DELETE')
assert.deepEqual(await call('favorites'),[])
await call('profile/password',403,'PUT',{oldPassword:'incorrect',password})
const next = randomUUID()
await call('profile/password',204,'PUT',{oldPassword:password,password:next})
await call('auth/logout',204,'POST')
await call('auth/login',401,'POST',account)
await call('auth/login',200,'POST',{email,password:next})
await call('auth/logout',204,'POST')
console.log('PASS — tài khoản, phiên, hồ sơ, mật khẩu, yêu thích, truyện và chương')

