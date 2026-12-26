const site = 'https://iamduonq.id.vn'
const home = site + '/trang-chu'
const storyUrl = id => site + '/doc-truyen?comic=' + id
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c])
const names = items => Array.isArray(items) ? items.filter(x=>typeof x==='string').join(', ') : ''
const summary = text => String(text || '').replace(/\s+/g,' ').trim().slice(0,180)

export function robots() {
  return new Response('User-agent: *\nAllow: /\nSitemap: ' + site + '/sitemap.xml\n', {
    headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=3600'}
  })
}

// Never send cookies, query strings or credentials to the catalog loader.
export async function catalog(load,ctx,timeout=2500) {
  const pending = (async()=>{
    const res = await load()
    if (!res.ok) return null
    const data = await res.json()
    if (!Array.isArray(data)) return null
    return data.filter(b=>Number.isSafeInteger(b?.id) && b.id>0 && typeof b.title==='string' && b.title.trim())
  })().catch(()=>null)
  let timer
  const result = await Promise.race([pending,new Promise(resolve=>{
    timer = setTimeout(()=>resolve(null),timeout)
  })])
  clearTimeout(timer)
  if (!result) ctx.waitUntil(pending)
  return result
}

export function sitemap(books) {
  if (!books) return new Response('Catalog unavailable',{status:503,headers:{'Retry-After':'60'}})
  const links = [home,...books.map(b=>storyUrl(b.id))]
  const entries = links.map(url=>'<url><loc>'+escapeHTML(url)+'</loc></url>').join('\n')
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries+'\n</urlset>',{
    headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=120'}
  })
}

export function decorate(rewriter,url,books) {
  const params = url.searchParams
  const isHome = url.pathname==='/trang-chu'
  const id = params.get('comic') || params.get('id')
  const book = !isHome && books?.find(b=>String(b.id)===id)
  const noindex = !isHome && url.pathname!=='/doc-truyen' ||
    isHome && ['access','q','tab','genre','logout','story'].some(k=>params.has(k)) ||
    !isHome && (!id || params.has('demo') || (books && !book))
  if (noindex) return true
  if (!isHome && !book) return false // temporary outage, keep existing index
  const canonical = isHome ? home : storyUrl(book.id)
  const title = isHome ? 'ZeroChapter – Đọc truyện chữ online theo thể loại' : book.title+' — ZeroChapter'
  const description = isHome ? 'Khám phá kho truyện chữ ZeroChapter theo thể loại, tác giả và tình trạng hoàn thành. Đọc truyện mới và lưu tiến độ đọc.' :
    summary(book.description) || 'Đọc '+book.title+' trên ZeroChapter.'
  const image = (!isHome && typeof book?.cover === 'string' && /^https?:\/\//.test(book.cover)) ? book.cover : site+'/frontend/giaodien/logo.png'
  const schema = isHome ? {
    '@type':'CollectionPage',name:title,url:canonical,inLanguage:'vi',
    isPartOf:{'@type':'WebSite',name:'ZeroChapter',url:site+'/'},
    ...(books && {mainEntity:{'@type':'ItemList',itemListElement:books.map((b,i)=>({
      '@type':'ListItem',position:i+1,url:storyUrl(b.id),name:b.title
    }))}})
  } : {
    '@type':'Book',name:book.title,url:canonical,description,inLanguage:'vi',
    ...(names(book.authors) && {author:book.authors.map(name=>({'@type':'Person',name}))}),
    ...(names(book.genres) && {genre:book.genres})
  }
  const json = JSON.stringify({'@context':'https://schema.org',...schema}).replace(/</g,'\\u003c')
  const tags = {title,description,url:canonical,image,type:isHome?'website':'book',site_name:'ZeroChapter',locale:'vi_VN'}
  const meta = Object.entries(tags).map(([key,val])=>'<meta property="og:'+key+'" content="'+escapeHTML(val)+'">').join('')
  rewriter.on('head',{element(el){
    el.append('<link rel="canonical" href="'+canonical+'">'+meta+
      '<meta name="twitter:card" content="summary"><script type="application/ld+json">'+json+'</script>',{html:true})
  }}).on('meta[property^="og:"]',{element(el){el.remove()}})
    .on('title',{element(el){el.setInnerContent(title)}})
    .on('meta[name="description"]',{element(el){el.setAttribute('content',escapeHTML(description))}})
  if (isHome && books) {
    const links = books.map(b=>'<li><a href="/doc-truyen?comic='+b.id+'">'+escapeHTML(b.title)+'</a></li>').join('')
    rewriter.on('#books',{element(el){el.setInnerContent(links,{html:true})}})
  }
  if (book) {
    const text = {'#comicTitle':book.title,'#comicAuthor':names(book.authors)||'—',
      '#comicGenre':names(book.genres)||'—','#comicDesc':description}
    for (const [selector,value] of Object.entries(text)) {
      rewriter.on(selector,{element(el){el.setInnerContent(value)}})
    }
  }
  return false
}
