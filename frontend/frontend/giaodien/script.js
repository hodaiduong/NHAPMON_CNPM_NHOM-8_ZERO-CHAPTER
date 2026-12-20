'use strict'
const $=s=>document.querySelector(s)
const genre=$('#genre'), q=$('#query'), tabs=[...document.querySelectorAll('#tabs button')]
const sample=window.zcSamples
function theme(d){
 document.body.classList.toggle('dark',d)
 $('#theme').textContent=d?'☀':'☾'
 $('#theme').setAttribute('aria-pressed',d)
}
function refreshAppearance(){
 const name=zcAppearance.current()
 zcAppearance.apply(name,false)
 theme(name==='cosmic')
}
refreshAppearance()
$('#theme').onclick=()=>{
 const light='forest'
 zcAppearance.apply(zcAppearance.current()==='cosmic'?light:'cosmic')
 refreshAppearance()
}
window.addEventListener('storage',refreshAppearance)
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d')
// API_BASE dùng chung trong TV1. Đổi meta api-base trong index.html khi triển khai Flask riêng.
const configured=$('meta[name="api-base"]').content.trim()
const localHost=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const liveServer=localHost&&location.port==='5500'&&configured==='/api/'
const base=new URL(liveServer?'http://127.0.0.1:5000/api/':configured.replace(/\/?$/, '/'),location.href)
// Hai bản Flask SQLite và D1 cũ trên máy chỉ dùng cookie. Không chuyển chế độ khi API lỗi.
const workerHost=['iamduonq.id.vn','www.iamduonq.id.vn','zerochapter.iamduonq.workers.dev'].includes(location.hostname)
const cookieMode=base.origin===location.origin&&configured==='/api/'&&
 (workerHost||(localHost&&['5050','8787'].includes(location.port)))
const tokenKey='zerochapter_access_token:'+base.href
const progress=new Map()
const pageSize=24
let books=[], favorites=new Set(), mode=0, term='', limit=pageSize
// Bản Pages tĩnh chỉ dùng mẫu cho đến khi nhóm cấu hình URL Flask.
const staticPages=location.hostname==='hodaiduong.github.io'&&configured==='/api/'
const preview=location.protocol==='file:'||staticPages
let account=null, sessionKnown=false, favoritesReady=false
const pending=new Set()
const isId=id=>Number.isSafeInteger(id)&&id>0
const guestKey='zerochapter_tv1_guest_favorites'
const sessionKey='zerochapter_current_user'
const demoAuth=preview
const storageKey=()=>preview?'zerochapter_tv1_sample_favorites:'+(account?.userId??account?.id??'guest'):guestKey
function guestFavorites(){
 try{return new Set(JSON.parse(localStorage.getItem(storageKey())||'[]').filter(isId))}
 catch{return new Set()}
}
function clearSession(){
 sessionStorage.removeItem(tokenKey)
 sessionStorage.removeItem(sessionKey)
}
async function api(path,method='GET',body){
 const url=new URL(path,base)
 if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))throw Error('API URL')
 const options={method,credentials:cookieMode?'same-origin':'omit',cache:'no-store',redirect:'error',
  headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)}
 const privateRoute=/^(auth\/(me|logout)|favorites|history)(\/|$)/.test(path)
 const token=privateRoute&&!cookieMode?sessionStorage.getItem(tokenKey):null
 if(token)options.headers.Authorization='Bearer '+token
 if(body){
  options.headers['Content-Type']='application/json'
  options.body=JSON.stringify(body)
 }
 const response=await fetch(url,options)
 if(!response.ok){
  if(response.status===401&&privateRoute&&(!token||sessionStorage.getItem(tokenKey)===token)){
   clearSession()
   if(account&&path!=='auth/logout')location.reload()
  }
  throw Object.assign(Error(path),{status:response.status})
 }
 return response.status===204?null:response.json()
}
function notice(message,retry=false){
 const box=$('#api-status')
 box.textContent=message
 if(retry){
  const button=document.createElement('button')
  button.textContent='Thử lại'
  button.onclick=()=>location.reload()
  box.append(' ',button)
 }
}
function storyUrl(book){
 return '../chitiettruyen/reader.html?comic='+book.id+(preview?'&demo=1':'')
}
function matches(b,key){
 return fold([b.title,...b.authors].join(' ')).includes(key)
}
function card(book){
 const li=document.createElement('li')
 // Chỉ dùng HTML cố định. Dữ liệu API được gán qua textContent.
 li.innerHTML='<a><div class="cover" aria-hidden="true"><b></b></div><h3></h3></a><p></p><span></span><button></button>'
 li.querySelector('a').href=storyUrl(book)
 const cover=li.querySelector('.cover')
 cover.style.setProperty('--h',[0,195,65,300,140,36,224,100][(book.id-1)%8]+'deg')
 cover.firstChild.textContent=book.title
 if(book.cover){
  try{
   const url=new URL(book.cover,base)
   if(['http:','https:'].includes(url.protocol)){
    const image=new Image()
    image.loading='lazy'
    image.alt=''
    image.style.cssText='width:100%;height:100%;position:absolute;inset:0;object-fit:cover'
    image.onload=()=>{cover.style.filter='none'}
    image.onerror=()=>image.remove()
    cover.style.position='relative'
    cover.append(image)
    image.src=url.href
   }
  }catch{/* Giữ bìa mặc định nếu URL sai. */}
 }
 li.querySelector('h3').textContent=book.title
 li.querySelector('p').textContent=[...book.authors,...book.genres].join(' · ')
 const last=progress.get(book.id)
 if(last){
  const resume=document.createElement('a')
  resume.href=storyUrl(book)+'&chapter='+last.chapterId+'&page='+last.pageNumber
  resume.textContent='Đọc tiếp'
  resume.setAttribute('aria-label','Đọc tiếp '+book.title)
  li.querySelector('span').after(' · ',resume)
 }
 li.querySelector('span').textContent=book.totalChapters+' chương'+(book.status==='HOAN_THANH'?' · Hoàn thành':book.status==='TAM_NGUNG'?' · Tạm ngưng':'')
 const button=li.querySelector('button')
 button.dataset.id=book.id
 button.setAttribute('aria-label','Yêu thích '+book.title)
 button.setAttribute('aria-pressed',favorites.has(book.id))
 button.textContent=favorites.has(book.id)?'♥':'♡'
 button.disabled=!favoritesReady||pending.has(book.id)
 return li
}
function draw(){
 $('.heart').classList.toggle('active',mode===2)
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i===mode))
 const key=fold(term),field=mode===1?'createdAt':'updatedAt'
 const results=books.filter(b=>
  (!genre.value||b.genres.includes(genre.value))&&matches(b,key)&&
  (mode!==2||favorites.has(b.id))&&(mode!==3||b.status==='HOAN_THANH')
 ).sort((a,b)=>(Date.parse(b[field])||0)-(Date.parse(a[field])||0)||b.id-a.id)
 $('#result-count').textContent=results.length?results.length+' truyện':mode===2?
  (favoritesReady?'Không có truyện yêu thích phù hợp.':'Chưa tải được danh sách yêu thích.'):'Không tìm thấy truyện phù hợp.'
 $('#books').replaceChildren(...results.slice(0,limit).map(card))
 $('#more').hidden=results.length<=limit
}
$('#more').onclick=()=>{limit+=pageSize;draw()}
$('#books').onclick=async e=>{
 const button=e.target.closest('button[data-id]')
 if(!button||!favoritesReady)return
 const id=Number(button.dataset.id)
 if(pending.has(id))return
 pending.add(id)
 button.disabled=true
 const liked=favorites.has(id)
 try{
  if(account&&!preview)await (liked?api('favorites/'+id,'DELETE'):api('favorites','POST',{storyId:id}))
  const next=new Set(favorites)
  if(liked)next.delete(id);else next.add(id)
  if(!account||preview)localStorage.setItem(storageKey(),JSON.stringify([...next]))
  favorites=next
  if(!preview)notice('')
  const heart=$('.heart svg')
  heart.classList.remove('pulse')
  requestAnimationFrame(()=>requestAnimationFrame(()=>heart.classList.add('pulse')))
 }catch(err){
  if(err.status===401){location.reload();return}
  notice('Không lưu được yêu thích. Hãy tải lại để kiểm tra.',true)
 }finally{
  pending.delete(id)
  draw()
  const current=$('[data-id="'+id+'"]')
  if(current){current.focus({preventScroll:true});current.classList.add('pulse')}
 }
}
tabs.forEach((t,i)=>t.onclick=()=>{mode=i;limit=pageSize;draw()})
genre.onchange=()=>{limit=pageSize;draw()}
const box=$('#searchBox'),trigger=$('#toggleSearch'),form=$('#searchForm')
function openSearch(open){
 form.hidden=!open
 trigger.setAttribute('aria-expanded',open)
}
function suggest(){
 const key=fold(q.value.trim()),container=$('#matches')
 container.replaceChildren()
 if(!key)return
 for(const b of books.filter(b=>matches(b,key)).slice(0,5)){
  const link=document.createElement('a')
  link.href=storyUrl(b)
  link.textContent=[b.title,...b.authors].join(' · ')
  container.append(link)
 }
 if(!container.childElementCount)container.textContent='Không tìm thấy truyện'
}
q.oninput=suggest
box.onpointerenter=e=>{if(e.pointerType==='mouse')openSearch(true)}
box.onpointerleave=()=>{if(!box.contains(document.activeElement))openSearch(false)}
trigger.onclick=()=>{openSearch(true);q.focus()}
box.onkeydown=e=>{if(e.key==='Escape'){trigger.focus();openSearch(false)}}
box.onfocusout=e=>{if(!box.contains(e.relatedTarget))openSearch(false)}
document.addEventListener('pointerdown',e=>{if(!box.contains(e.target))openSearch(false)})
const homeTitle=document.title
function route(){
 document.title=homeTitle
 const id=new URLSearchParams(location.search).get('story')
 limit=pageSize
 if(!location.hash&&books.some(b=>b.id===Number(id))){
  location.replace(storyUrl(books.find(b=>b.id===Number(id))))
  return
 }
 mode=location.hash==='#fav'?2:location.hash==='#full'?3:0
 term=(!location.hash||location.hash==='#results')?(new URLSearchParams(location.search).get('q')||'').trim():''
 q.value=term;genre.value='';$('#clear').hidden=!term
 $('.section-title').textContent=term?'Kết quả cho “'+term+'”':'Kho truyện'
 suggest();draw()
 if(location.hash)$('#filters').scrollIntoView()
}
window.onhashchange=route
document.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=e=>{if(location.hash===a.hash){e.preventDefault();route()}})

// Thanh đầu trang: bỏ qua rung nhẹ và độ nảy ở hai đầu trang.
const header=$('.site-header')
let lastY=Math.max(0,scrollY)
function showHeader(){header.classList.remove('is-hidden')}
function measureHeader(){
 document.documentElement.style.setProperty('--nav-height',header.offsetHeight+'px')
}
measureHeader()
new ResizeObserver(measureHeader).observe(header)
header.addEventListener('focusin',showHeader)
window.addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse' && e.clientY<=16)showHeader()
},{passive:true})
window.addEventListener('scroll',()=>{
 const y=Math.max(0,Math.min(scrollY,document.documentElement.scrollHeight-innerHeight))
 const delta=y-lastY
 if(y<=12 || !$("#user-menu").hidden || !form.hidden || header.querySelector(':focus-visible')){
  showHeader()
 }else if(Math.abs(delta)<8){
  return
 }else if(delta<0){
  showHeader()
 }else if(y>header.offsetHeight){
  header.classList.add('is-hidden')
 }
 lastY=y
},{passive:true})

function validBook(b){
 return isId(b?.id)&&typeof b.title==='string'&&Array.isArray(b.authors)&&
  b.authors.every(v=>typeof v==='string')&&Array.isArray(b.genres)&&b.genres.every(v=>typeof v==='string')&&Number.isInteger(b.totalChapters)&&b.totalChapters>=0&&
  ['DANG_TIEN_HANH','HOAN_THANH','TAM_NGUNG'].includes(b.status)&&
  Number.isFinite(Date.parse(b.createdAt))&&Number.isFinite(Date.parse(b.updatedAt))
}
async function loadAccount(){
 if(!cookieMode&&!sessionStorage.getItem(tokenKey)){
  sessionKnown=true
  return
 }
 try{
  const data=await api('auth/me')
  const user=cookieMode?data:data?.user
  if(!user&&cookieMode){sessionKnown=true;return}
  const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
  if(!(cookieMode?isId(user?.id):uuid.test(user?.id)))throw Error('auth/me')
  // main hiện chỉ trả email. Dùng phần trước @ cho tới khi API bổ sung name.
  const name=user.name?.trim()||user.email?.split('@')[0]
  if(!name)throw Error('auth/me')
  account={...user,name}
 }catch(err){
  if(err.status!==401)throw err
  account=null
 }
 sessionKnown=true
}
let pendingAccountLink=null
function bindAccount(){
 const dialog=$('#access')
 const logged=!!account
 renderHomeAccount(logged?{displayName:account.name}:null)
 $('#register-link').hidden=logged
 $('#logout').hidden=!logged
 if(!demoAuth&&sessionKnown){
  // Chỉ chia sẻ thông tin hiển thị, không chép token vào hồ sơ.
  if(account){
   const {id,name,email,role}=account
   sessionStorage.setItem(sessionKey,JSON.stringify({userId:id,name,email,role,source:'api'}))
  }else sessionStorage.removeItem(sessionKey)
 }
 $('#logout').onclick=async()=>{
  $('#logout').disabled=true
  let failed=false
  try{
   if(!demoAuth)await api('auth/logout','POST')
  }catch(err){failed=err.status!==401}
  finally{
   clearSession()
   location.replace(failed?'index.html?logout=local':'index.html')
  }
 }
 if(logged){
  zcMenu($('#account-link'),$('#user-menu'))
  if(pendingAccountLink)location.assign($('#account-link').href)
  return
 }
 let ready=false
 function enableForms(){
  ready=true
  const access=new URLSearchParams(location.search).get('access')
  if(access==='login'||access==='register'){
   history.replaceState(null,'',location.pathname)
   show(access==='register')
  }
  if(pendingAccountLink)show(pendingAccountLink===$('#register-link'))
  pendingAccountLink=null
 }
 function show(register){
  if(!ready){
   if(demoAuth)pendingAccountLink=register?$('#register-link'):$('#account-link')
   else notice('Chưa kết nối được chức năng tài khoản.',true)
   return
  }
  $('#loginForm').hidden=register
  $('#registerForm').hidden=!register
  $('#access-title').textContent=register?'Đăng ký':'Đăng nhập'
  $('#access .switch').textContent=register?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Đăng ký'
  if(!dialog.open)dialog.showModal()
  $(register?'#registerName':'#loginEmail').focus()
 }
 $('#account-link').onclick=e=>{e.preventDefault();show(false)}
 $('#register-link').onclick=e=>{e.preventDefault();show(true)}
 document.querySelectorAll('[data-profile]').forEach(link=>link.onclick=$('#account-link').onclick)
 $('#access .switch').onclick=()=>show(!$('#loginForm').hidden)
 $('#access .close').onclick=()=>dialog.close()
 dialog.onclose=()=>{
  for(const field of dialog.querySelectorAll('input[type=password]'))field.value=''
 }
 if(demoAuth){
  $('#access-note').textContent='Tài khoản chỉ lưu trên trình duyệt này. Không dùng lại mật khẩu cá nhân.'
  const auth=document.createElement('script')
  auth.src='../login/auth.js'
  auth.onload=enableForms
  auth.onerror=()=>notice('Không tải được ../login/auth.js',true)
  document.head.append(auth)
  return
 }
 if(!sessionKnown)return
 enableForms()
 for(const action of ['login','register']){
  const form=$('#'+action+'Form')
  form.onsubmit=async e=>{
   e.preventDefault()
   const msg=$('#'+action+'Message')
   const button=form.querySelector('button')
   const payload={email:$('#'+action+'Email').value.trim(),password:$('#'+action+'Password').value}
   if(action==='register'){
    payload.name=$('#registerName').value.trim()
    if(payload.password!==$('#confirmPassword').value){msg.textContent='Mật khẩu xác nhận chưa khớp.';return}
   }
   button.disabled=true
   msg.textContent='Đang xử lý…'
   try{
    const result=await api('auth/'+action,'POST',payload)
    if(action==='login'){
     if(!cookieMode){
      if(typeof result?.access_token!=='string'||!result.access_token.trim())throw Error('access_token')
      sessionStorage.setItem(tokenKey,result.access_token)
     }
     location.reload()
     return
    }
    form.reset()
    msg.textContent=''
    show(false)
    $('#loginEmail').value=payload.email
    $('#loginMessage').textContent=!cookieMode&&!result?.access_token?
     'Kiểm tra email để xác nhận tài khoản trước khi đăng nhập.':'Đã đăng ký. Bạn có thể đăng nhập.'
   }catch(err){
    msg.textContent=err.status===409?'Email đã được dùng.':err.status===403?'Tài khoản không được phép truy cập.':err.status===401?'Sai email hoặc mật khẩu.':'Không thể xử lý. Kiểm tra lại dữ liệu và máy chủ.'
   }finally{button.disabled=false}
  }
 }
}
async function start(){
 $('#result-count').textContent='Đang tải kho truyện…'
 const params=new URLSearchParams(location.search)
 if(params.get('logout')==='local'){
  notice('Đã xóa phiên trên tab này. Máy chủ chưa xác nhận đăng xuất.')
  history.replaceState(null,'',location.pathname)
 }
 const catalogRequest=preview?null:Promise.allSettled([api('stories'),api('genres')])
 if(!preview){
  try{await loadAccount()}
  catch{
   sessionStorage.removeItem(sessionKey)
   notice('Không xác nhận được phiên đăng nhập. Vui lòng thử lại.',true)
  }
 }
 if(!sessionKnown)account=null
 if(demoAuth){
  try{
   const saved=JSON.parse(sessionStorage.getItem(sessionKey))
   if(saved?.source!=='api'&&saved?.userId&&saved?.name)account=saved
  }catch{/* Phiên thử không hợp lệ */}
 }
 bindAccount()
 const library=account&&!preview?Promise.allSettled([api('favorites'),cookieMode?[]:api('history')]):null
 const [catalog,genres]=await catalogRequest||[]
 if(preview){
  if(staticPages)notice("Kho truyện mẫu · Tài khoản trên bản này chỉ lưu trong trình duyệt.")
  books=sample
  favorites=guestFavorites()
  favoritesReady=true

 }else if(!Array.isArray(catalog.value)||!catalog.value.every(validBook)){
  $('#result-count').textContent=''
  notice('Không tải được kho truyện. Kiểm tra /api/stories và định dạng JSON.',true)
  return
 }else{
  books=catalog.value
  if(!sessionKnown)notice('Không xác nhận được phiên đăng nhập. Tạm khóa yêu thích.',true)
  else try{
   if(account){
    const [liked,recent]=await library
    if(Array.isArray(recent.value)){
     for(const entry of recent.value){
      if(isId(entry?.storyId)&&isId(entry.chapterId)&&isId(entry.pageNumber))
       progress.set(entry.storyId,entry)
     }
    }else notice('Chưa tải được lịch sử đọc.',true)
    const ids=liked.value
    if(!Array.isArray(ids)||!ids.every(isId))throw Error('favorites')
    favorites=new Set(ids)
   }else favorites=guestFavorites()
   favoritesReady=true
  }catch{notice('Không tải được yêu thích.',true)}
 }
 const names=new Set(books.flatMap(b=>b.genres))
 if(!preview&&Array.isArray(genres.value)){
  for(const g of genres.value)if(typeof g?.name==='string')names.add(g.name)
 }
 for(const name of names)genre.add(new Option(name,name))
 route()
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
for(const link of document.querySelectorAll('#account-link,#register-link,[data-profile]')){
 link.addEventListener('click',e=>{
  if(!link.onclick&&!account){
   e.preventDefault()
   pendingAccountLink=link
  }
 })
}
start().catch(()=>notice('Không thể khởi tạo trang chủ.',true))
