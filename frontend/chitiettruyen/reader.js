const STANDALONE_TEST_COMICS = [
  {
    id: "test-001",
    code: "TEST01",
    title: "Hành trình qua khu rừng rêu",
    author: "Nhóm 8 — ZeroChapter",
    genre: "Phiêu lưu",
    status: "Đang tiến hành",
    cover: "",
    description:
      "Bộ dữ liệu test độc lập dùng để kiểm tra giao diện đọc truyện, chuyển chương trước/sau, danh sách chương và trạng thái lỗi.",
    chapters: [
      {
        id: "ch-1",
        title: "Chương 1: Ngưỡng cửa khu rừng",
        pages: [
          "Ánh nắng buổi sớm xuyên qua tán rêu xanh, mở ra con đường mòn dẫn vào khu rừng cổ."
        ]
      },
      {
        id: "ch-2",
        title: "Chương 2: Dòng suối dưới vòm lá",
        pages: [
          "Tiếng suối chảy róc rách giúp dẫn đường khi sương mù phủ kín lối đi trong rừng.",
          "Bên bờ suối là tấm bia đá khắc ký hiệu dẫn lên đỉnh đồi phía bắc."
        ]
      },
      {
        id: "ch-3",
        title: "Chương 3: Ngọn tháp trên đồi cao",
        pages: [
          "Sau chặng leo dốc dài, ngọn tháp cổ hiện ra trọn vẹn giữa nền trời quang đãng."
        ]
      }
    ]
  },
  {
    id: "test-002",
    code: "TEST02",
    title: "Biên niên ký ánh sáng xanh",
    author: "Nhóm 8 — ZeroChapter",
    genre: "Giả tưởng",
    status: "Đang tiến hành",
    cover: "",
    description:
      "Truyện test thứ hai để kiểm tra chuyển đổi qua lại giữa các truyện trên thanh chọn truyện.",
    chapters: [
      {
        id: "ch-201",
        title: "Chương 1: Đêm ở hải đăng cũ",
        pages: [
          "Ngọn đèn hải đăng phát ra ánh sáng xanh lam dịu nhẹ dù toàn bộ lưới điện đã ngắt."
        ]
      },
      {
        id: "ch-202",
        title: "Chương 2: Dấu vết bên ghềnh đá",
        pages: [
          "Những mảnh tinh thể nhỏ lấp lánh dọc bờ đá tạo thành lối dẫn ra bãi cát."
        ]
      }
    ]
  }
];

function cloneSample() {
  return JSON.parse(JSON.stringify(STANDALONE_TEST_COMICS));
}

function normalizeComicsArray(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.comics)) return data.comics;
  if (data.comic && typeof data.comic === "object") return [data.comic];
  return [];
}

const params = new URLSearchParams(window.location.search);
let comics = cloneSample();
let currentComicId = params.get("comic") || comics[0].id;
let currentChapterIndex = 0;

const comicSelectEl = document.getElementById("comicSelect");
const backDetailBtnEl = document.getElementById("backDetailBtn");
const backReaderBtnEl = document.getElementById("backReaderBtn");
const toggleImportBtnEl = document.getElementById("toggleImportBtn");

const importDataCardEl = document.getElementById("importDataCard");
const jsonFileInputEl = document.getElementById("jsonFileInput");
const resetSampleBtnEl = document.getElementById("resetSampleBtn");
const jsonTextInputEl = document.getElementById("jsonTextInput");
const applyJsonBtnEl = document.getElementById("applyJsonBtn");
const closeImportBtnEl = document.getElementById("closeImportBtn");
const importErrorMsgEl = document.getElementById("importErrorMsg");

const errorCardEl = document.getElementById("errorCard");
const errorTitleEl = document.getElementById("errorTitle");
const errorDescEl = document.getElementById("errorDesc");
const recoverBtnEl = document.getElementById("recoverBtn");

const readerViewEl = document.getElementById("readerView");
const readerComicSubEl = document.getElementById("readerComicSub");
const readerChapterHeadingEl = document.getElementById("readerChapterHeading");
const chapterSelectEl = document.getElementById("chapterSelect");
const chapterPagesBoxEl = document.getElementById("chapterPagesBox");

const prevChapterTopEl = document.getElementById("prevChapterTop");
const nextChapterTopEl = document.getElementById("nextChapterTop");
const prevChapterBottomEl = document.getElementById("prevChapterBottom");
const nextChapterBottomEl = document.getElementById("nextChapterBottom");
const chapterIndicatorTopEl = document.getElementById("chapterIndicatorTop");
const chapterIndicatorBottomEl = document.getElementById("chapterIndicatorBottom");

const detailViewEl = document.getElementById("detailView");
const coverBoxEl = document.getElementById("coverBox");
const comicTitleEl = document.getElementById("comicTitle");
const comicAuthorEl = document.getElementById("comicAuthor");
const comicGenreEl = document.getElementById("comicGenre");
const comicStatusEl = document.getElementById("comicStatus");
const comicDescEl = document.getElementById("comicDesc");
const readFirstBtnEl = document.getElementById("readFirstBtn");
const readLatestBtnEl = document.getElementById("readLatestBtn");
const chapterCountLabelEl = document.getElementById("chapterCountLabel");
const chapterListEl = document.getElementById("chapterList");

function renderComicOptions() {
  comicSelectEl.innerHTML = "";
  comics.forEach((comic, idx) => {
    const id = comic.id || `test-${idx + 1}`;
    comic.id = id;
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = `${comic.code || id.toUpperCase()} — ${comic.title || "Truyện test"}`;
    if (id === currentComicId) opt.selected = true;
    comicSelectEl.appendChild(opt);
  });
}

function showError(title, desc) {
  readerViewEl.classList.add("hidden");
  detailViewEl.classList.add("hidden");
  backDetailBtnEl.classList.add("hidden");
  backReaderBtnEl.classList.add("hidden");
  errorTitleEl.textContent = title;
  errorDescEl.textContent = desc;
  errorCardEl.classList.remove("hidden");
}

let saves = Promise.resolve();
let stopTracking = () => {};
const saveStatus = document.getElementById("saveStatus");

function trackReading(comic, chapter, request, initialPage) {
  const panels = Array.from(chapterPagesBoxEl.children);
  const numbers = chapter.items?.map(item => item.page_number) || [1];
  const first = Math.max(0, numbers.indexOf(initialPage));
  if (first) panels[first].scrollIntoView();
  else window.scrollTo(0, 0);
  if (!zcSession.hasSession()) return;

  let last = null;
  let timer;
  function save(index) {
    const pageNumber = numbers[index];
    if (request !== readerRequest || pageNumber === last) return;
    last = pageNumber;
    const body = {storyId: Number(comic.id), chapterId: chapter.id, pageNumber};
    // Gửi tuần tự để phản hồi chậm không làm lùi tiến độ.
    saves = saves.then(() => zcSession.api("history", "PUT", body))
      .then(() => { if (readerRequest === request) saveStatus.textContent = ""; })
      .catch(error => {
        if (readerRequest !== request || error.status === 401) return;
        last = null;
        saveStatus.textContent = "Chưa lưu được tiến độ đọc.";
      });
  }
  save(first);
  if (numbers.length < 2) return;
  function onScroll() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const index = panels.findLastIndex(panel => panel.getBoundingClientRect().top <= innerHeight / 2);
      save(Math.max(0, index));
    }, 300);
  }
  window.addEventListener("scroll", onScroll);
  stopTracking = () => {
    clearTimeout(timer);
    window.removeEventListener("scroll", onScroll);
  };
}

async function showReader(comicId, chapterIdx, initialPage = 1) {
  stopTracking();
  saveStatus.textContent = "";
  const request = ++readerRequest;
  const comic = comics.find((item) => item.id === comicId);
  if (!comic) {
    showError("Không tìm thấy truyện", `Truyện với mã "${comicId}" không tồn tại.`);
    return;
  }

  const chapters = Array.isArray(comic.chapters) ? comic.chapters : [];
  const chapter = chapters[chapterIdx];
  if (!chapter) {
    showError(
      "Không tìm thấy chương",
      `Chương ở chỉ mục ${chapterIdx} của "${comic.title}" không tồn tại.`
    );
    return;
  }

  if (comic.remote && !chapter.pages) {
    try {
      const content=await zcSession.api('chapters/'+chapter.id)
      if(request!==readerRequest)return
      chapter.items = content.items
      chapter.pages = content.items ? content.items.map(item => item.content) : [...(content.text?[content.text]:[]),...(content.pages||[]).map(url=>new URL(url,location.href).href)]
    } catch {
      if(request===readerRequest)showError("Không tải được chương", "Hãy thử lại sau.")
      return
    }
  }
  if (comic.remote || comic.demo) {
    const url=new URL(location.href)
    url.searchParams.set('comic',comic.id)
    url.searchParams.set('chapter',chapter.id)
    url.searchParams.delete('page')
    history.replaceState(null,'',url)
  }
  document.title=chapter.title+' · '+comic.title+' | ZeroChapter'
  currentComicId = comic.id;
  currentChapterIndex = chapterIdx;
  renderComicOptions();

  errorCardEl.classList.add("hidden");
  detailViewEl.classList.add("hidden");
  backReaderBtnEl.classList.add("hidden");
  backDetailBtnEl.classList.remove("hidden");
  readerViewEl.classList.remove("hidden");

  readerComicSubEl.textContent = comic.title || "";
  readerChapterHeadingEl.textContent = chapter.title || `Chương ${chapterIdx + 1}`;

  chapterSelectEl.innerHTML = "";
  chapters.forEach((ch, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = ch.title || `Chương ${idx + 1}`;
    if (idx === chapterIdx) opt.selected = true;
    chapterSelectEl.appendChild(opt);
  });

  const isFirst = chapterIdx === 0;
  const isLast = chapterIdx === chapters.length - 1;

  prevChapterTopEl.disabled = isFirst;
  prevChapterBottomEl.disabled = isFirst;
  nextChapterTopEl.disabled = isLast;
  nextChapterBottomEl.disabled = isLast;

  const indicatorText = `Chương ${chapterIdx + 1} / ${chapters.length}`;
  chapterIndicatorTopEl.textContent = indicatorText;
  chapterIndicatorBottomEl.textContent = indicatorText;

  chapterPagesBoxEl.innerHTML = "";
  const pages = Array.isArray(chapter.pages) ? chapter.pages : [];
  if (pages.length === 0) {
    chapterPagesBoxEl.innerHTML = `<p class="muted-text">Chương này chưa có nội dung trang.</p>`;
  } else {
    pages.forEach((pageItem, pIdx) => {
      const panel = document.createElement("div");
      panel.className = "page-panel";

      const label = document.createElement("div");
      label.className = "page-panel-label";
      label.textContent = `Trang ${chapter.items?.[pIdx]?.page_number ?? pIdx + 1}`;
      panel.appendChild(label);

      if (
        (chapter.items ? chapter.items[pIdx].page_type === "image" : typeof pageItem === "string") &&
        (pageItem.startsWith("data:image") || pageItem.startsWith("http"))
      ) {
        const img = document.createElement("img");
        img.className = "page-panel-img";
        img.src = pageItem;
        img.alt = `${chapter.title || "Chương"} - Trang ${pIdx + 1}`;
        panel.appendChild(img);
      } else {
        const p = document.createElement("p");
        p.className = "page-panel-text";
        p.textContent = String(pageItem);
        panel.appendChild(p);
      }

      chapterPagesBoxEl.appendChild(panel);
    });
  }

  if (comic.remote && pages.length) trackReading(comic, chapter, request, initialPage);
  else window.scrollTo({ top: 0, behavior: "smooth" });
}

function showDetail(comicId) {
  stopTracking();
  ++readerRequest;
  const comic = comics.find((item) => item.id === comicId) || comics[0];
  currentComicId = comic.id;
  renderComicOptions();

  errorCardEl.classList.add("hidden");
  readerViewEl.classList.add("hidden");
  backDetailBtnEl.classList.add("hidden");
  backReaderBtnEl.classList.remove("hidden");
  detailViewEl.classList.remove("hidden");

  document.title=comic.title+' | ZeroChapter'
  if(comic.remote||comic.demo){
    const url=new URL(location.href)
    url.searchParams.set('comic',comic.id)
    url.searchParams.delete('chapter')
    history.replaceState(null,'',url)
    backReaderBtnEl.classList.toggle("hidden", !comic.chapters.length)
  }
  coverBoxEl.textContent=comic.title
  if(comic.cover){
    const img=new Image()
    img.alt=comic.title
    img.onload=()=>coverBoxEl.replaceChildren(img)
    img.src=comic.cover
  }
  comicTitleEl.textContent = comic.title || "Chưa có tiêu đề";
  comicAuthorEl.textContent = comic.author || "—";
  comicGenreEl.textContent = comic.genre || "—";
  comicStatusEl.textContent = comic.status || "—";
  comicDescEl.textContent = comic.description || "Chưa có phần giới thiệu.";

  const chapters = Array.isArray(comic.chapters) ? comic.chapters : [];
  chapterCountLabelEl.textContent = `${chapters.length} chương`;
  readFirstBtnEl.disabled = chapters.length === 0;
  readLatestBtnEl.disabled = chapters.length === 0;

  chapterListEl.innerHTML = "";
  if (chapters.length === 0) {
    chapterListEl.innerHTML = `<li class="muted-text">Truyện hiện chưa có chương nào.</li>`;
    return;
  }

  chapters.forEach((chapter, idx) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chapter-item-btn";
    const title=document.createElement('span')
    title.className='chapter-item-title'
    title.textContent=chapter.title||'Chương '+(idx+1)
    const arrow=document.createElement('span')
    arrow.textContent='Đọc →'
    btn.append(title,arrow)
    btn.addEventListener("click", () => showReader(comic.id, idx));
    li.appendChild(btn);
    chapterListEl.appendChild(li);
  });
}

function goStep(delta) {
  showReader(currentComicId, currentChapterIndex + delta);
}

function applyRawJson(rawText) {
  try {
    const parsed = JSON.parse(rawText);
    const list = normalizeComicsArray(parsed);
    if (list.length === 0) {
      importErrorMsgEl.textContent = "JSON không chứa danh sách truyện hợp lệ.";
      return;
    }
    comics = list.map(item => ({...item, remote: false}));
    currentComicId = comics[0].id || "test-1";
    importErrorMsgEl.textContent = "";
    importDataCardEl.classList.add("hidden");
    showReader(currentComicId, 0);
  } catch {
    importErrorMsgEl.textContent = "Định dạng JSON không hợp lệ, hãy kiểm tra lại.";
  }
}

backDetailBtnEl.addEventListener("click", () => showDetail(currentComicId));
backReaderBtnEl.addEventListener("click", () =>
  showReader(currentComicId, currentChapterIndex ?? 0)
);

toggleImportBtnEl.addEventListener("click", () => {
  importDataCardEl.classList.toggle("hidden");
});

closeImportBtnEl.addEventListener("click", () => {
  importDataCardEl.classList.add("hidden");
});

resetSampleBtnEl.addEventListener("click", () => {
  comics = cloneSample();
  currentComicId = comics[0].id;
  jsonTextInputEl.value = "";
  importErrorMsgEl.textContent = "";
  importDataCardEl.classList.add("hidden");
  showReader(currentComicId, 0);
});

applyJsonBtnEl.addEventListener("click", () => applyRawJson(jsonTextInputEl.value.trim()));

jsonFileInputEl.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const content = String(reader.result || "");
    jsonTextInputEl.value = content;
    applyRawJson(content);
  };
  reader.readAsText(file, "utf-8");
});

comicSelectEl.addEventListener("change", () => showReader(comicSelectEl.value, 0));
chapterSelectEl.addEventListener("change", () =>
  showReader(currentComicId, Number(chapterSelectEl.value))
);

recoverBtnEl.addEventListener("click", () => {
  currentComicId = comics[0].id;
  showReader(currentComicId, 0);
});

readFirstBtnEl.addEventListener("click", () => showReader(currentComicId, 0));
readLatestBtnEl.addEventListener("click", () => {
  const comic = comics.find((item) => item.id === currentComicId);
  if (comic && Array.isArray(comic.chapters) && comic.chapters.length > 0) {
    showReader(currentComicId, comic.chapters.length - 1);
  }
});

prevChapterTopEl.addEventListener("click", () => goStep(-1));
prevChapterBottomEl.addEventListener("click", () => goStep(-1));
nextChapterTopEl.addEventListener("click", () => goStep(1));
nextChapterBottomEl.addEventListener("click", () => goStep(1));

let readerRequest=0
const themeBtn=document.getElementById('readerTheme')
function updateMode(){
 const dark=zcAppearance.current()==='cosmic'
 zcAppearance.apply(dark?'cosmic':'forest',false)
 themeBtn.textContent=dark?'☀':'☾'
 themeBtn.setAttribute('aria-pressed',String(dark))
}
themeBtn.onclick=()=>{
 zcAppearance.apply(zcAppearance.current()==='cosmic'?'forest':'cosmic')
 updateMode()
}
updateMode()
window.addEventListener('storage',updateMode)
window.addEventListener('pageshow',updateMode)
async function openStory(){
 const id=params.get('comic')
 const requested=params.get('chapter')
 if(!id||id.startsWith('test-')){
  showReader(currentComicId,Number(requested||0))
  return
 }
 if(!/^[1-9][0-9]*$/.test(id))throw Error()
 const labels={HOAN_THANH:'Hoàn thành',DANG_TIEN_HANH:'Đang tiến hành',TAM_NGUNG:'Tạm ngưng'}
 const demo=params.get('demo')==='1'
 toggleImportBtnEl.hidden=true
 backReaderBtnEl.textContent='Đọc truyện'
 let source
 if(demo)source=zcSamples
 else{
  const [story,chapters]=await Promise.all([zcSession.api('stories/'+id),zcSession.api('stories/'+id+'/chapters')])
  source=[{...story,chapters}]
 }
 comics=source.map(b=>({
  id:String(b.id),demo,remote:!demo,title:b.title,author:b.authors.join(', '),
  genre:b.genres.join(', '),description:b.description,cover:b.cover,status:labels[b.status],
  chapters:b.chapters.map((ch,i)=>demo?
    {id:i+1,title:'Chương '+(i+1),pages:[ch]}:
    {id:ch.id,title:ch.title||'Chương '+ch.number})
 }))
 const comic=comics.find(c=>c.id===id)
 if(!comic)throw Error()
 if(!requested)showDetail(id)
 else showReader(id,comic.chapters.findIndex(c=>String(c.id)===requested),Number(params.get('page')))
}
openStory().catch(()=>showError('Không tải được truyện','Kiểm tra mã truyện hoặc kết nối máy chủ.'))
