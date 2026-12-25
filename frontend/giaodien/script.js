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
const {configured,base,cookieMode,sessionKey,clearSession,api}=zcSession
const progress=new Map()
const pageSize=24
let books=[], favorites=new Set(), mode=0, term='', limit=pageSize
// Bản Pages tĩnh chỉ dùng mẫu cho đến khi nhóm cấu hình URL Flask.
const staticPages=location.hostname==='hodaiduong.github.io'&&configured==='/api/'
const preview=location.protocol==='file:'||staticPages
let account=null, sessionKnown=false, favoritesReady=false, catalogLoaded=false
const pending=new Set()
const isId=id=>Number.isSafeInteger(id)&&id>0
const guestKey='zerochapter_tv1_guest_favorites'
const storageKey=()=>preview?'zerochapter_tv1_sample_favorites:'+(account?.userId??account?.id??'guest'):guestKey
function guestFavorites(){
 try{return new Set(JSON.parse(localStorage.getItem(storageKey())||'[]').filter(isId))}
 catch{return new Set()}
}
function notice(message,retry=false){
 const box=$('#api-status')
 box.textContent=message
 if(retry){
  const button=document.createElement('button')
  button.textContent='Thử lại'
  button.onclick=()=>{box.textContent='';start().catch(()=>notice('Không thể khởi tạo trang chủ.',true))}
  box.append(' ',button)
 }
}
function storyUrl(book){
 return '../chitiettruyen/reader.html?comic='+book.id+(preview?'&demo=1':'')
}
function matches(b,key){
 const clean=key.trim()
 if(!clean)return true
 const haystack=fold([b.title,...b.authors,...b.genres].join(' '))
 return clean.split(/\s+/).every(token=>haystack.includes(token))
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
    image.style.cssText='width:100%;height:100%;position:absolute;inset:0;object-fit:cover;border-radius:inherit;opacity:0;transition:opacity .2s'
    const reveal=()=>{
     cover.style.filter='none'
     cover.firstChild.hidden=true
     image.style.opacity='1'
    }
    image.onload=reveal
    image.onerror=()=>{
     cover.firstChild.hidden=false
     image.remove()
    }
    cover.style.position='relative'
    cover.style.overflow='hidden'
    cover.append(image)
    image.src=url.href
    if(image.complete&&image.naturalWidth>0)reveal()
   }
  }catch{/* Giữ bìa mặc định nếu URL sai. */}
 }
 li.querySelector('h3').textContent=book.title
 li.querySelector('p').textContent=[...book.authors,...book.genres].join(' · ')
 const last=progress.get(book.id)
 if(last){
  const resume=document.createElement('a')
  resume.href=resumeUrl(book,last)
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
function resumeUrl(book,last){
 return storyUrl(book)+'&chapter='+last.chapterId+'&page='+last.pageNumber
}
function renderShelf(){
 const list=$('#resumeList')
 list.replaceChildren()
 const byId=new Map(books.map(book=>[book.id,book]))
 for(const item of progress.values()){
  const book=byId.get(item.storyId)
  if(!book)continue
  const link=document.createElement('a')
  link.href=resumeUrl(book,item)
  const title=document.createElement('strong')
  title.textContent=book.title
  const detail=document.createElement('span')
  detail.textContent=(item.chapterNumber!=null?'Chương '+Number(item.chapterNumber)+' · ':'')+'Trang '+item.pageNumber+' →'
  link.append(title,detail)
  list.append(link)
  if(list.childElementCount===3)break
 }
 $('#resumeShelf').hidden=!list.childElementCount
}
let toastTimeout
function favoriteToast(liked){
 const toast=$('#favoriteToast')
 toast.textContent=liked?'Đã bỏ khỏi mục yêu thích':'Đã thêm vào mục yêu thích'
 clearTimeout(toastTimeout)
 toastTimeout=setTimeout(()=>{toast.textContent=''},2400)
}
function draw(){
 $('.heart').classList.toggle('active',mode===2)
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i===mode))
 if(!preview && !catalogLoaded){
  $('#books').replaceChildren()
  $('#more').hidden=true
  return
 }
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
 const liked=favorites.has(id)
 function paint(active){
  if(active)favorites.add(id)
  else favorites.delete(id)
  const current=$('#books button[data-id="'+id+'"]')
  if(!current)return
  current.textContent=active?'♥':'♡'
  current.setAttribute('aria-pressed',active)
  current.disabled=pending.has(id)||!favoritesReady
 }
 paint(!liked)
 try{
  if(account&&!preview)await (liked?api('favorites/'+id,'DELETE'):api('favorites','POST',{storyId:id}))
  else localStorage.setItem(storageKey(),JSON.stringify([...favorites]))
 }catch(err){
  pending.delete(id)
  paint(liked)
  if(mode===2)draw()
  notice(err.status===401?'Phiên đã hết hạn. Vui lòng đăng nhập lại.':'Không lưu được yêu thích. Hãy thử lại.')
  return
 }
 pending.delete(id)
 paint(!liked)
 if(mode===2)draw()
 favoriteToast(liked)
 const heart=$('.heart svg')
 heart?.classList.remove('pulse')
 requestAnimationFrame(()=>requestAnimationFrame(()=>heart?.classList.add('pulse')))
}
const filterTabs=['updated','new','fav','full']
function applyFilters(i,nextTerm=q.value.trim(),nextGenre=genre.value){
 const url=new URL(location.href)
 url.search=''
 url.hash='results'
 if(nextTerm)url.searchParams.set('q',nextTerm)
 if(i)url.searchParams.set('tab',filterTabs[i])
 if(nextGenre)url.searchParams.set('genre',nextGenre)
 if(url.href!==location.href)history.replaceState(null,'',url)
 mode=i
 term=nextTerm
 genre.value=nextGenre
 q.value=term
 limit=pageSize
 $('#clear').hidden=!term&&!genre.value&&mode===0
 $('#clear').textContent='Xóa bộ lọc'
 $('.section-title').textContent=term?'Kết quả cho “'+term+'”':'Kho truyện'
 suggest();draw()
}
tabs.forEach((t,i)=>t.onclick=()=>applyFilters(i))
genre.onchange=()=>applyFilters(mode)
const box=$('#searchBox'),trigger=$('#toggleSearch'),form=$('#searchForm')
form.onsubmit=e=>{
 e.preventDefault()
 applyFilters(mode,q.value.trim())
 openSearch(false)
}
$('#clear').onclick=e=>{
 e.preventDefault()
 q.value=''
 genre.value=''
 term=''
 mode=0
 try{sessionStorage.removeItem(viewKey)}catch{}
 applyFilters(0,'','')
}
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
// Keep navigation local to this tab. Never restore tokens or account data.
const viewKey='zc.library.v1:'+base.href
let viewReady=false
history.scrollRestoration='manual'
function rememberView(){
 if(!viewReady)return
 try{
  sessionStorage.setItem(viewKey,JSON.stringify({
   url:location.search+location.hash,limit,y:scrollY,mode,term,genre:genre.value
  }))
 }catch{/* Private browsing may block storage. */}
}
window.addEventListener('pagehide',rememberView)
function restoreView(){
 let view
 try{view=JSON.parse(sessionStorage.getItem(viewKey))}catch{}
 const library=location.hash==='#library'&&!location.search
 if(view && (library||view.url===location.search+location.hash)){
  const url=new URL(location.href)
  if(library){
   url.hash='results'
   if(view.term)url.searchParams.set('q',view.term)
   if(view.genre)url.searchParams.set('genre',view.genre)
   if(view.mode)url.searchParams.set('tab',filterTabs[view.mode])
   history.replaceState(null,'',url)
  }
  route(view)
 }else route()
 viewReady=true
}
const homeTitle=document.title
function route(view){
 document.title=homeTitle
 const id=new URLSearchParams(location.search).get('story')
 limit=Number.isSafeInteger(view?.limit)?Math.max(pageSize,view.limit):pageSize
 if(!location.hash&&books.some(b=>b.id===Number(id))){
  location.replace(storyUrl(books.find(b=>b.id===Number(id))))
  return
 }
 const params=new URLSearchParams(location.search)
 const results=!location.hash||location.hash==='#results'
 mode=location.hash==='#fav'?2:location.hash==='#full'?3:
  results?Math.max(0,filterTabs.indexOf(params.get('tab'))):0
 term=(params.get('q')||'').trim()
 const selected=params.get('genre')
 genre.value=[...genre.options].some(o=>o.value===selected)?selected:''
 q.value=term
 $('#clear').hidden=!term&&!genre.value&&mode===0
 $('#clear').textContent='Xóa bộ lọc'
 $('.section-title').textContent=term?'Kết quả cho “'+term+'”':'Kho truyện'
 suggest();draw()
 if(Number.isFinite(view?.y)){
  const target=location.href
  const restore=()=>window.scrollTo({top:view.y,behavior:'instant'})
  restore()
  const initial=scrollY
  document.fonts.ready.then(()=>{
   if(Math.abs(scrollY-initial)<60 && location.href===target)restore()
  })
  showHeader()
 }else if(location.hash)$('#filters').scrollIntoView()
}
window.onhashchange=route
window.addEventListener('popstate',route)
if(location.pathname==='/trang-chu'){
 // Giữ điều hướng trong trang khi có thẻ base.
 document.querySelectorAll('a[href^="#"]').forEach(a=>a.href='/trang-chu'+a.hash)
 $('#searchForm').action='/trang-chu#results'
 $('#clear').href='/trang-chu#library'
 const adminLink=$('#admin-link')
 if(adminLink)adminLink.href='/admin'
}
document.querySelectorAll('a[href^="#"],a[href^="/trang-chu#"]').forEach(a=>a.onclick=e=>{
 const hash=a.hash
 if(hash==='#fav'||hash==='#full'){
  e.preventDefault()
  applyFilters(hash==='#fav'?2:3,q.value.trim(),genre.value)
  $('#filters').scrollIntoView()
 }else if(hash==='#library'){
  e.preventDefault()
  q.value=''
  genre.value=''
  term=''
  mode=0
  applyFilters(0,'','')
  $('#library').scrollIntoView()
 }else if(location.hash===hash){
  e.preventDefault()
  route()
 }
})

// Thanh đầu trang: bỏ qua rung nhẹ và độ nảy ở hai đầu trang.
const header=$('.site-header')
const backTop=$('#backTop')
backTop.onclick=()=>{
 window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 showHeader()
}
backTop.hidden=scrollY<400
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
 backTop.hidden=y<400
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

function normalizeBook(b){
 if(!isId(b?.id)||typeof b.title!=='string'||!b.title.trim())return null
 const status=['DANG_TIEN_HANH','HOAN_THANH','TAM_NGUNG'].includes(b.status)?b.status:'DANG_TIEN_HANH'
 const authors=Array.isArray(b.authors)?b.authors.filter(v=>typeof v==='string'&&v.trim()):[]
 const genres=Array.isArray(b.genres)?b.genres.filter(v=>typeof v==='string'&&v.trim()):[]
 const totalRaw=Number(b.totalChapters)
 const totalChapters=Number.isFinite(totalRaw)&&totalRaw>=0?Math.floor(totalRaw):0
 const createdAt=Number.isFinite(Date.parse(b.createdAt))?b.createdAt:'1970-01-01T00:00:00Z'
 const updatedAt=Number.isFinite(Date.parse(b.updatedAt))?b.updatedAt:createdAt
 const cover=typeof b.cover==='string'&&b.cover.trim()?b.cover.trim():null
 return {...b,title:b.title.trim(),authors,genres,totalChapters,status,createdAt,updatedAt,cover}
}
async function fetchWithWakeRetry(path){
 const delays=[3000,5000,8000]
 for(let attempt=0;;attempt++){
  try{
   return await api(path)
  }catch(err){
   const waking=!err?.status||[502,503,504].includes(err.status)||err?.name==='TimeoutError'
   if(!waking||attempt>=delays.length)throw err
   if(path==='stories'){
    $('#result-count').textContent=`Máy chủ đang khởi động, đang tự thử lại (${attempt+1}/${delays.length})…`
   }
   await new Promise(resolve=>setTimeout(resolve,delays[attempt]))
  }
 }
}
async function loadPersonalLibrary(){
 progress.clear()
 favoritesReady=false
 if(!sessionKnown){
  notice('Không xác nhận được phiên đăng nhập. Tạm khóa yêu thích.',true)
  return
 }
 try{
  if(account&&!preview){
   const owner=account
   const [liked,recent]=await Promise.allSettled([api('favorites'),api('history')])
   if(account!==owner)return
   if(Array.isArray(recent.value)){
    for(const entry of recent.value){
     if(isId(entry?.storyId)&&isId(entry.chapterId)&&isId(entry.pageNumber))
      progress.set(entry.storyId,entry)
    }
   }else notice('Chưa tải được lịch sử đọc.')
   const ids=liked.value
   if(!Array.isArray(ids)||!ids.every(isId))throw Error('favorites')
   favorites=new Set(ids)
  }else favorites=guestFavorites()
  favoritesReady=true
 }catch{notice('Không tải được yêu thích.')}
}
async function loadAccount(){
 account=await zcSession.me()
 sessionKnown=true
}
let pendingAccountLink=null
function bindAccount(){
 const dialog=$('#access')
 const logged=!!account
 renderHomeAccount(logged?{displayName:account.name}:null)
 $('#register-link').hidden=logged
 $('#logout').hidden=!logged
 const adminLink=$('#admin-link')
 if(adminLink)adminLink.hidden=!(logged&&account?.role==='admin')
 if(sessionKnown){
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
   await api('auth/logout','POST')
  }catch(err){failed=err.status!==401}
  finally{
   $('#logout').disabled=false
   clearSession()
   account=null
   sessionKnown=true
   progress.clear()
   favorites=guestFavorites()
   favoritesReady=true
   $('#user-menu').hidden=true
   $('#account-link').removeAttribute('aria-expanded')
   $('#account-link').removeAttribute('aria-controls')
   bindAccount()
   renderShelf()
   draw()
   notice(failed?'Đã xóa phiên trên tab này. Máy chủ chưa xác nhận đăng xuất.':'')
  }
 }
 if(logged){
  document.querySelectorAll('[data-profile]').forEach(link=>{link.onclick=null})
  $('#register-link').onclick=null
  zcMenu($('#account-link'),$('#user-menu'))
  if(pendingAccountLink){
   const next=pendingAccountLink.href
   pendingAccountLink=null
   location.assign(next)
  }
  return
 }
 let ready=false
 function enableForms(){
  ready=true
  const params=new URLSearchParams(location.search)
  const access=params.get('access')
  if(access==='login'||access==='register'){
   history.replaceState(null,'',location.pathname)
   show(access==='register')
   if(access==='login'){
    const confirmation=params.get('confirmation')
    if(confirmation==='invalid'){
     $('#loginMessage').textContent='Liên kết xác nhận không hợp lệ hoặc đã hết hạn. Hãy mở thư mới nhất.'
    }else if(confirmation==='return'){
     $('#loginMessage').textContent='Bạn đã mở liên kết xác nhận. Hãy đăng nhập bằng email và mật khẩu đã đăng ký.'
    }
   }
  }
  if(pendingAccountLink)show(pendingAccountLink===$('#register-link'))
  pendingAccountLink=null
 }
 function show(register){
  if(!ready){
   notice('Chưa kết nối được chức năng tài khoản.',true)
   return
  }
  $('#loginMessage').textContent=''
  $('#registerMessage').textContent=''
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
  for(const field of dialog.querySelectorAll('input[autocomplete$=password]'))field.value=''
 }
 if(preview)return
 enableForms()
 for(const action of ['login','register']){
  const form=$('#'+action+'Form')
  form.onsubmit=async e=>{
   e.preventDefault()
   const msg=$('#'+action+'Message')
   const button=form.querySelector('button[type=submit]')
   if(button.disabled)return
   const payload={email:$('#'+action+'Email').value.trim(),password:$('#'+action+'Password').value}
   if(action==='register'){
    payload.name=$('#registerName').value.trim()
    if(payload.password!==$('#confirmPassword').value){msg.textContent='Mật khẩu xác nhận chưa khớp.';return}
   }
   button.disabled=true
   $('#access .switch').disabled=true
   msg.textContent='Đang xử lý…'
   try{
    await api('auth/'+action,'POST',payload)
    if(action==='login'){
     // Chỉ đóng hộp đăng nhập khi Flask đã xác nhận phiên và hồ sơ.
     try{
      await loadAccount()
     }catch(error){
      clearSession()
      msg.textContent=error.serverMessage||'Chưa xác nhận được phiên đăng nhập. Vui lòng thử lại.'
      return
     }
     if(!account){
      clearSession()
      msg.textContent='Phiên không hợp lệ hoặc tài khoản không còn quyền truy cập. Vui lòng đăng nhập lại.'
      return
     }
     form.reset()
     msg.textContent=''
     dialog.close()
     notice('')
     bindAccount()
     await loadPersonalLibrary()
     renderShelf()
     draw()
     return
    }
    form.reset()
    msg.textContent=''
    show(false)
    $('#loginEmail').value=payload.email
    $('#loginPassword').value=''
    $('#loginMessage').textContent=!cookieMode?
     'Hãy mở thư xác nhận đăng ký, nhấn liên kết rồi quay lại đăng nhập. Kiểm tra cả thư rác.':'Đã đăng ký. Bạn có thể đăng nhập.'
   }catch(err){
    msg.textContent=err.serverMessage||(err.status===409?'Email đã được dùng.':err.status===403?'Tài khoản không được phép truy cập.':err.status===401?'Kiểm tra email và mật khẩu. Nếu mới đăng ký, hãy xác nhận email trước.':err.status===429?'Quá nhiều yêu cầu. Hãy thử lại sau.':err.status===503?'Máy chủ đang khởi động lại. Vui lòng thử lại sau vài giây.':'Không thể xử lý. Kiểm tra lại dữ liệu và máy chủ.')
   }finally{
    button.disabled=false
    $('#access .switch').disabled=false
   }
  }
 }
}
async function start(){
 $('#result-count').textContent='Đang tải kho truyện…'
 $('#api-status').textContent=''
 catalogLoaded=false
 const params=new URLSearchParams(location.search)
 if(params.get('logout')==='local'){
  notice('Đã xóa phiên trên tab này. Máy chủ chưa xác nhận đăng xuất.')
  history.replaceState(null,'',location.pathname)
 }
 const catalogRequest=preview?null:Promise.allSettled([fetchWithWakeRetry('stories'),fetchWithWakeRetry('genres')])
 if(!preview){
  try{await loadAccount()}
  catch(err){
   sessionKnown=false
   sessionStorage.removeItem(sessionKey)
   notice(err?.serverMessage||'Không xác nhận được phiên đăng nhập. Vui lòng thử lại.',true)
  }
 }
 if(!sessionKnown)account=null
 if(preview)sessionStorage.removeItem(sessionKey)
 bindAccount()
 const [catalog,genres]=await catalogRequest||[]
 if(preview){
  if(staticPages)notice("Kho truyện mẫu · Cần kết nối máy chủ để đăng nhập.")
  books=sample.map(normalizeBook).filter(Boolean)
  catalogLoaded=true
  favorites=guestFavorites()
  favoritesReady=true
 }else if(!Array.isArray(catalog?.value)){
  const err=catalog?.reason
  const detail=err?.serverMessage||(err?.status===503?'Máy chủ Flask trên Render đang khởi động lại (503). Đang hiển thị truyện mẫu tạm thời.':'Không tải được kho truyện từ máy chủ. Đang hiển thị truyện mẫu tạm thời.')
  books=Array.isArray(sample)?sample.map(normalizeBook).filter(Boolean):[]
  catalogLoaded=true
  favorites=guestFavorites()
  favoritesReady=true
  notice(detail,true)
 }else{
  books=catalog.value.map(normalizeBook).filter(Boolean)
  catalogLoaded=true
  const skipped=catalog.value.length-books.length
  if(skipped && !books.length){
   $('#result-count').textContent=''
   notice('Chưa có dữ liệu truyện hợp lệ. Vui lòng thử lại.',true)
   return
  }
  if(skipped)notice('Đã bỏ qua '+skipped+' truyện có dữ liệu chưa hợp lệ.')
  await loadPersonalLibrary()
 }
 const names=new Set(books.flatMap(b=>b.genres))
 if(!preview&&Array.isArray(genres?.value)){
  for(const g of genres.value)if(typeof g?.name==='string')names.add(g.name)
 }
 genre.options.length=1
 for(const name of names)genre.add(new Option(name,name))
 renderShelf()
 restoreView()
}
window.addEventListener('zc:auth-change',async()=>{
 if(preview)return
 try{
  await loadAccount()
 }catch{
  account=null
  sessionKnown=false
 }
 $('#user-menu').hidden=true
 $('#account-link').removeAttribute('aria-expanded')
 $('#account-link').removeAttribute('aria-controls')
 bindAccount()
 if(catalogLoaded){
  await loadPersonalLibrary()
  renderShelf()
  draw()
 }
})
window.addEventListener('pageshow',e=>{
 if(!e.persisted)return
 viewReady=false
 progress.clear()
 favoritesReady=false
 genre.options.length=1
 start().catch(()=>notice('Không cập nhật được thư viện.',true))
})
for(const link of document.querySelectorAll('#account-link,#register-link,[data-profile]')){
 link.addEventListener('click',e=>{
  if(!link.onclick&&!account){
   e.preventDefault()
   pendingAccountLink=link
  }
 })
}
const shelf=$('#books')
shelf.setAttribute('aria-busy','true')
for(let i=0, count=shelf.childElementCount?0:4;i<count;i++){
 const placeholder=document.createElement('li')
 placeholder.className='book-loading'
 placeholder.setAttribute('aria-hidden','true')
 shelf.append(placeholder)
}
// Đợi fields.js hoàn tất bọc các ô nhập trước khi đặt con trỏ.
document.addEventListener('DOMContentLoaded',()=>start().finally(()=>{
 shelf.removeAttribute('aria-busy')
 shelf.querySelectorAll('.book-loading').forEach(item=>item.remove())
}).catch(()=>notice('Không thể khởi tạo trang chủ.',true)),{once:true})
