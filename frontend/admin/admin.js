'use strict'

const $ = id => document.getElementById(id)
const { api, clearSession, sessionKey } = zcSession

const state = {
  user: null,
  stories: [],
  genres: [],
  authors: [],
  chapters: [],
  selectedStoryId: null,
  slugTouched: false,
}

const STATUS_LABEL = {
  ongoing: 'Đang ra',
  completed: 'Hoàn thành',
  paused: 'Tạm ngừng',
}
const VIS_LABEL = {
  published: 'Xuất bản',
  draft: 'Bản nháp',
  hidden: 'Ẩn',
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch])
}

function toSlug(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 280)
}

function formatDate(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN')
}

let alertTimer = null
function showAlert(message, isError = false) {
  const banner = $('alertBanner')
  $('alertText').textContent = message
  banner.classList.toggle('error', isError)
  banner.hidden = false
  clearTimeout(alertTimer)
  alertTimer = setTimeout(() => { banner.hidden = true }, isError ? 6000 : 3800)
}

function setView(mode) {
  $('loadingView').hidden = mode !== 'loading'
  $('loginView').hidden = mode !== 'login'
  $('deniedView').hidden = mode !== 'denied'
  $('adminApp').hidden = mode !== 'app'
  const logged = mode === 'app' || mode === 'denied'
  $('adminBadge').hidden = mode !== 'app'
  $('logoutBtn').hidden = !logged
}

function applyCleanRoutes() {
  if (location.pathname === '/admin') {
    $('homeLink').href = '/trang-chu'
    $('navHome').href = '/trang-chu'
    $('navProfile').href = '/trang-ca-nhan'
    $('loginBackHome').href = '/trang-chu'
    $('loginForgot').href = '/quen-mat-khau'
    $('deniedHomeLink').href = '/trang-chu'
  }
}

function syncThemeButton() {
  const dark = zcAppearance.current() === 'cosmic'
  $('themeBtn').textContent = dark ? '☀' : '☾'
  $('themeBtn').setAttribute('aria-pressed', String(dark))
}

async function logout() {
  try { await api('auth/logout', 'POST') } catch { /* clear locally anyway */ }
  clearSession()
  state.user = null
  setView('login')
}

async function verifyAdminAccess() {
  setView('loading')
  if (!zcSession.hasSession()) {
    setView('login')
    return
  }
  let user
  try {
    user = await zcSession.me()
  } catch (err) {
    showAlert(err.serverMessage || 'Không kết nối được máy chủ Flask.', true)
    setView('login')
    return
  }
  if (!user) {
    setView('login')
    return
  }
  state.user = user
  sessionStorage.setItem(sessionKey, JSON.stringify({
    userId: user.id, name: user.name, email: user.email, role: user.role, source: 'api'
  }))

  try {
    await api('auth/admin-check')
  } catch (err) {
    if (err.status === 401) {
      clearSession()
      setView('login')
      return
    }
    if (err.status === 403) {
      $('deniedTitle').textContent = 'Tài khoản chưa có quyền Admin'
      $('deniedMessage').textContent = err.serverMessage || 'Tài khoản này chưa được cấp quyền quản trị trên hệ thống.'
      $('deniedAccountBox').hidden = false
      $('deniedEmail').textContent = user.email
      $('deniedUserId').textContent = user.id
      $('deniedRole').textContent = user.role || 'reader'
      $('grantSqlSnippet').textContent =
        `update public.profiles\nset role = 'admin', account_status = 'active'\nwhere id = '${user.id}';`
      setView('denied')
      return
    }
    showAlert(err.serverMessage || 'Không kiểm tra được quyền quản trị.', true)
    setView('denied')
    $('deniedTitle').textContent = 'Không kết nối được máy chủ'
    $('deniedMessage').textContent = err.serverMessage || 'Vui lòng kiểm tra backend Flask rồi nhấn Kiểm tra lại quyền.'
    return
  }

  $('adminName').textContent = user.name
  setView('app')
  await Promise.allSettled([loadOverview(), loadCatalog(), loadStories(), loadMembers(), loadLogs()])
}

/* ================= TỔNG QUAN ================= */
async function loadOverview() {
  try {
    const res = await api('admin/overview')
    const d = res?.data || {}
    $('statStoriesTotal').textContent = d.stories?.total ?? 0
    $('statStoriesPublished').textContent = d.stories?.published ?? 0
    $('statStoriesHidden').textContent = (d.stories?.draft ?? 0) + (d.stories?.hidden ?? 0)
    $('statChaptersTotal').textContent = d.chapters?.total ?? 0
    $('statGenres').textContent = d.genres ?? 0
    $('statAuthors').textContent = d.authors ?? 0
    $('statMembersTotal').textContent = d.members?.total ?? 0
    $('statMembersAdmins').textContent = d.members?.admins ?? 0
    $('statMembersLocked').textContent = d.members?.locked ?? 0
  } catch (err) {
    showAlert(err.serverMessage || 'Không tải được số liệu tổng quan.', true)
  }
}

/* ================= DANH MỤC ================= */
async function loadCatalog() {
  try {
    const [genres, authors] = await Promise.all([api('admin/genres'), api('admin/authors')])
    state.genres = Array.isArray(genres) ? genres : []
    state.authors = Array.isArray(authors) ? authors : []
    renderCatalogChecks()
    renderGenreList()
    renderAuthorList()
  } catch (err) {
    showAlert(err.serverMessage || 'Không tải được danh mục thể loại / tác giả.', true)
  }
}

function renderCatalogChecks(selectedGenreIds = [], selectedAuthorIds = []) {
  const gSet = new Set(selectedGenreIds.map(Number))
  const aSet = new Set(selectedAuthorIds.map(Number))
  $('storyGenreChecks').innerHTML = state.genres.length
    ? state.genres.map(g =>
        `<label class="chip"><input type="checkbox" name="storyGenres" value="${g.id}" ${gSet.has(Number(g.id)) ? 'checked' : ''}><span>${escapeHTML(g.name)}</span></label>`
      ).join('')
    : '<span class="muted">Chưa có thể loại nào.</span>'
  $('storyAuthorChecks').innerHTML = state.authors.length
    ? state.authors.map(a =>
        `<label class="chip"><input type="checkbox" name="storyAuthors" value="${a.id}" ${aSet.has(Number(a.id)) ? 'checked' : ''}><span>${escapeHTML(a.pen_name)}</span></label>`
      ).join('')
    : '<span class="muted">Chưa có tác giả nào.</span>'
}

function renderGenreList() {
  $('genreList').innerHTML = state.genres.length
    ? state.genres.map(g => `
      <article class="item-card">
        <div class="item-main">
          <div class="item-title">${escapeHTML(g.name)}</div>
          ${g.description ? `<div class="item-meta">${escapeHTML(g.description)}</div>` : ''}
        </div>
        <div class="item-actions">
          <button type="button" class="btn btn-warn-soft btn-sm" data-genre-edit="${g.id}">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm" data-genre-del="${g.id}">Xóa</button>
        </div>
      </article>`).join('')
    : '<p class="empty-state">Chưa có thể loại nào.</p>'
}

function renderAuthorList() {
  $('authorList').innerHTML = state.authors.length
    ? state.authors.map(a => `
      <article class="item-card">
        <div class="item-main">
          <div class="item-title">${escapeHTML(a.pen_name)}</div>
          <div class="item-meta">${escapeHTML(a.full_name || a.bio || 'Chưa có thông tin thêm')}</div>
        </div>
        <div class="item-actions">
          <button type="button" class="btn btn-warn-soft btn-sm" data-author-edit="${a.id}">Sửa</button>
          <button type="button" class="btn btn-danger-soft btn-sm" data-author-del="${a.id}">Xóa</button>
        </div>
      </article>`).join('')
    : '<p class="empty-state">Chưa có tác giả nào.</p>'
}

function resetGenreForm() {
  $('genreForm').reset()
  $('genreId').value = ''
  $('cancelGenreEditBtn').hidden = true
}

function resetAuthorForm() {
  $('authorForm').reset()
  $('authorId').value = ''
  $('cancelAuthorEditBtn').hidden = true
}

/* ================= TRUYỆN ================= */
async function loadStories() {
  const params = new URLSearchParams()
  const q = $('storySearch').value.trim()
  const vis = $('storyFilterVisibility').value
  const st = $('storyFilterStatus').value
  if (q) params.set('q', q)
  if (vis !== 'all') params.set('visibility', vis)
  if (st !== 'all') params.set('status', st)
  try {
    const rows = await api('admin/stories' + (params.toString() ? `?${params}` : ''))
    state.stories = Array.isArray(rows) ? rows : []
    renderStoryList()
  } catch (err) {
    showAlert(err.serverMessage || 'Không tải được danh sách truyện.', true)
  }
}

function renderStoryList() {
  if (!state.stories.length) {
    $('storyList').innerHTML = '<p class="empty-state">Không có truyện nào phù hợp.</p>'
    return
  }
  $('storyList').innerHTML = state.stories.map(story => `
    <article class="item-card ${story.id === state.selectedStoryId ? 'selected' : ''}">
      <div class="item-main">
        <div class="item-title">${escapeHTML(story.title)}</div>
        <div class="item-meta">
          ${escapeHTML((story.authors || []).join(', ') || 'Chưa gán tác giả')} ·
          ${Number(story.totalChapters || 0)} chương ·
          ${escapeHTML(STATUS_LABEL[story.story_status] || story.story_status)}
        </div>
        <div class="badges">
          <span class="badge ${escapeHTML(story.visibility)}">${escapeHTML(VIS_LABEL[story.visibility] || story.visibility)}</span>
          ${(story.genres || []).map(g => `<span class="badge">${escapeHTML(g)}</span>`).join('')}
        </div>
      </div>
      <div class="item-actions">
        <button type="button" class="btn btn-primary btn-sm" data-story-chapters="${story.id}">Chương</button>
        <button type="button" class="btn btn-warn-soft btn-sm" data-story-edit="${story.id}">Sửa</button>
        <button type="button" class="btn btn-danger-soft btn-sm" data-story-del="${story.id}">Xóa</button>
      </div>
    </article>`).join('')
}

function resetStoryForm() {
  $('storyForm').reset()
  $('storyId').value = ''
  $('storyFormHeading').textContent = 'Thêm truyện mới'
  $('cancelStoryEditBtn').hidden = true
  state.slugTouched = false
  renderCatalogChecks([], [])
}

function editStory(storyId) {
  const story = state.stories.find(s => s.id === storyId)
  if (!story) return
  $('storyId').value = story.id
  $('storyTitle').value = story.title
  $('storySlug').value = story.slug
  $('storyStatus').value = story.story_status || 'ongoing'
  $('storyVisibility').value = story.visibility || 'draft'
  $('storyCoverPath').value = story.cover_path || ''
  $('storyDescription').value = story.description || ''
  $('storyFormHeading').textContent = `Sửa truyện: ${story.title}`
  $('cancelStoryEditBtn').hidden = false
  state.slugTouched = true
  renderCatalogChecks(story.genreIds || [], story.authorIds || [])
  $('storyTitle').focus()
}

/* ================= CHƯƠNG ================= */
async function selectStory(storyId) {
  state.selectedStoryId = storyId
  const story = state.stories.find(s => s.id === storyId)
  $('selectedStoryTitle').textContent = story ? story.title : `Truyện #${storyId}`
  $('chapterPlaceholder').hidden = true
  $('chapterWorkspace').hidden = false
  resetChapterForm()
  renderStoryList()
  await loadChapters(storyId)
}

async function loadChapters(storyId) {
  try {
    const rows = await api(`admin/stories/${storyId}/chapters`)
    state.chapters = Array.isArray(rows) ? rows : []
    $('chapterCount').textContent = `${state.chapters.length} chương`
    $('chapterList').innerHTML = state.chapters.length
      ? state.chapters.map(ch => `
        <article class="item-card">
          <div class="item-main">
            <div class="item-title">Chương ${escapeHTML(ch.number)}${ch.title ? `: ${escapeHTML(ch.title)}` : ''}</div>
            <div class="badges">
              <span class="badge ${escapeHTML(ch.visibility)}">${escapeHTML(VIS_LABEL[ch.visibility] || ch.visibility)}</span>
            </div>
          </div>
          <div class="item-actions">
            <button type="button" class="btn btn-warn-soft btn-sm" data-ch-edit="${ch.id}">Sửa</button>
            <button type="button" class="btn btn-danger-soft btn-sm" data-ch-del="${ch.id}">Xóa</button>
          </div>
        </article>`).join('')
      : '<p class="empty-state">Truyện này chưa có chương nào.</p>'
  } catch (err) {
    showAlert(err.serverMessage || 'Không tải được danh sách chương.', true)
  }
}

function resetChapterForm() {
  $('chapterForm').reset()
  $('chapterId').value = ''
  $('cancelChapterEditBtn').hidden = true
}

async function editChapter(chapterId) {
  try {
    const detail = await api(`admin/chapters/${chapterId}`)
    $('chapterId').value = detail.id
    $('chapterNumber').value = detail.number
    $('chapterTitle').value = detail.title || ''
    $('chapterVisibility').value = detail.visibility || 'draft'
    $('chapterContent').value = detail.text || ''
    $('chapterImages').value = (detail.pages || []).join(', ')
    $('cancelChapterEditBtn').hidden = false
    $('chapterTitle').focus()
  } catch (err) {
    showAlert(err.serverMessage || 'Không tải được chi tiết chương.', true)
  }
}

/* ================= THÀNH VIÊN ================= */
async function loadMembers() {
  const params = new URLSearchParams()
  const q = $('memberSearch').value.trim()
  const st = $('memberStatusFilter').value
  const role = $('memberRoleFilter').value
  if (q) params.set('q', q)
  if (st !== 'all') params.set('status', st)
  if (role !== 'all') params.set('role', role)
  try {
    const res = await api('admin/members' + (params.toString() ? `?${params}` : ''))
    const stats = res?.stats || {}
    $('memberTotal').textContent = stats.total ?? 0
    $('memberActive').textContent = stats.active ?? 0
    $('memberLocked').textContent = stats.locked ?? 0
    $('memberAdmins').textContent = stats.admins ?? 0
    const rows = Array.isArray(res?.data) ? res.data : []
    $('memberList').innerHTML = rows.length
      ? rows.map(m => {
        const isSelf = state.user && m.id === state.user.id
        const isLocked = m.account_status === 'locked'
        const isAdmin = m.role === 'admin'
        return `
          <article class="item-card">
            <div class="item-main">
              <div class="item-title">${escapeHTML(m.display_name || m.username || 'Chưa đặt tên')}${isSelf ? ' <span class="muted">(Bạn)</span>' : ''}</div>
              <div class="item-meta">ID: <code>${escapeHTML(m.id)}</code> · Tạo lúc: ${escapeHTML(formatDate(m.created_at))}</div>
              <div class="badges">
                <span class="badge ${isAdmin ? 'admin' : ''}">${isAdmin ? 'Admin' : 'Độc giả'}</span>
                <span class="badge ${isLocked ? 'locked' : 'active'}">${isLocked ? 'Đã khóa' : 'Hoạt động'}</span>
              </div>
            </div>
            <div class="item-actions">
              <button type="button" class="btn ${isAdmin ? 'btn-outline' : 'btn-primary'} btn-sm"
                data-member-role="${escapeHTML(m.id)}" data-next-role="${isAdmin ? 'reader' : 'admin'}" ${isSelf ? 'disabled' : ''}>
                ${isAdmin ? 'Hạ về reader' : 'Cấp quyền Admin'}
              </button>
              <button type="button" class="btn ${isLocked ? 'btn-outline' : 'btn-danger-soft'} btn-sm"
                data-member-status="${escapeHTML(m.id)}" data-next-status="${isLocked ? 'active' : 'locked'}" ${isSelf ? 'disabled' : ''}>
                ${isLocked ? 'Mở khóa' : 'Khóa'}
              </button>
            </div>
          </article>`
      }).join('')
      : '<p class="empty-state">Không tìm thấy thành viên phù hợp.</p>'
  } catch (err) {
    showAlert(err.serverMessage || 'Không tải được danh sách thành viên.', true)
  }
}

/* ================= NHẬT KÝ ================= */
async function loadLogs() {
  try {
    const rows = await api('admin/logs?limit=50')
    const logs = Array.isArray(rows) ? rows : []
    $('logList').innerHTML = logs.length
      ? logs.map(log => `
        <article class="item-card">
          <div class="item-main">
            <div class="item-title">${escapeHTML(log.action)} · <span class="muted">${escapeHTML(log.entity_type)}${log.entity_id ? ` #${escapeHTML(log.entity_id)}` : ''}</span></div>
            <div class="item-meta">${escapeHTML(formatDate(log.created_at))} · Admin: <code>${escapeHTML(log.admin_id || '—')}</code></div>
            ${log.details && Object.keys(log.details).length ? `<div class="item-meta"><code>${escapeHTML(JSON.stringify(log.details))}</code></div>` : ''}
          </div>
        </article>`).join('')
      : '<p class="empty-state">Chưa có nhật ký hoạt động nào.</p>'
  } catch (err) {
    showAlert(err.serverMessage || 'Không tải được nhật ký hoạt động.', true)
  }
}

/* ================= SỰ KIỆN ================= */
function bindEvents() {
  $('alertClose').onclick = () => { $('alertBanner').hidden = true }
  $('themeBtn').onclick = () => {
    zcAppearance.apply(zcAppearance.current() === 'cosmic' ? 'forest' : 'cosmic')
    syncThemeButton()
  }
  $('logoutBtn').onclick = logout
  $('deniedLogoutBtn').onclick = logout
  $('recheckBtn').onclick = verifyAdminAccess

  $('adminLoginForm').onsubmit = async e => {
    e.preventDefault()
    const btn = $('loginSubmitBtn')
    const errBox = $('loginError')
    errBox.hidden = true
    btn.disabled = true
    try {
      await api('auth/login', 'POST', {
        email: $('loginEmail').value.trim(),
        password: $('loginPassword').value,
      })
      $('adminLoginForm').reset()
      await verifyAdminAccess()
    } catch (err) {
      errBox.textContent = err.serverMessage || 'Đăng nhập thất bại. Vui lòng kiểm tra email và mật khẩu.'
      errBox.hidden = false
    } finally {
      btn.disabled = false
    }
  }

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'))
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'))
      btn.classList.add('active')
      $(`tab-${btn.dataset.tab}`).classList.add('active')
    }
  })

  $('refreshOverviewBtn').onclick = loadOverview
  $('refreshStoriesBtn').onclick = () => { loadStories(); loadOverview() }
  $('refreshMembersBtn').onclick = loadMembers
  $('refreshLogsBtn').onclick = loadLogs

  let storyTimer
  $('storySearch').oninput = () => { clearTimeout(storyTimer); storyTimer = setTimeout(loadStories, 250) }
  $('storyFilterVisibility').onchange = loadStories
  $('storyFilterStatus').onchange = loadStories

  let memberTimer
  $('memberSearch').oninput = () => { clearTimeout(memberTimer); memberTimer = setTimeout(loadMembers, 250) }
  $('memberStatusFilter').onchange = loadMembers
  $('memberRoleFilter').onchange = loadMembers

  $('storyTitle').oninput = () => {
    if (!state.slugTouched && !$('storyId').value) {
      $('storySlug').value = toSlug($('storyTitle').value)
    }
  }
  $('storySlug').oninput = () => { state.slugTouched = true }
  $('cancelStoryEditBtn').onclick = resetStoryForm

  $('storyForm').onsubmit = async e => {
    e.preventDefault()
    const id = $('storyId').value
    const payload = {
      title: $('storyTitle').value.trim(),
      slug: $('storySlug').value.trim() || toSlug($('storyTitle').value),
      description: $('storyDescription').value.trim() || null,
      cover_path: $('storyCoverPath').value.trim() || null,
      story_status: $('storyStatus').value,
      visibility: $('storyVisibility').value,
      genre_ids: [...document.querySelectorAll('input[name="storyGenres"]:checked')].map(el => Number(el.value)),
      author_ids: [...document.querySelectorAll('input[name="storyAuthors"]:checked')].map(el => Number(el.value)),
    }
    try {
      const res = id
        ? await api(`admin/stories/${id}`, 'PUT', payload)
        : await api('admin/stories', 'POST', payload)
      showAlert(res?.message || 'Đã lưu truyện.')
      resetStoryForm()
      await Promise.all([loadStories(), loadOverview(), loadLogs()])
    } catch (err) {
      showAlert(err.serverMessage || 'Không lưu được truyện.', true)
    }
  }

  $('storyList').onclick = async e => {
    const chBtn = e.target.closest('[data-story-chapters]')
    if (chBtn) return selectStory(Number(chBtn.dataset.storyChapters))
    const editBtn = e.target.closest('[data-story-edit]')
    if (editBtn) return editStory(Number(editBtn.dataset.storyEdit))
    const delBtn = e.target.closest('[data-story-del]')
    if (delBtn) {
      const id = Number(delBtn.dataset.storyDel)
      const story = state.stories.find(s => s.id === id)
      if (!confirm(`Xóa truyện "${story?.title || id}" cùng toàn bộ chương liên quan?`)) return
      try {
        const res = await api(`admin/stories/${id}`, 'DELETE')
        showAlert(res?.message || 'Đã xóa truyện.')
        if (state.selectedStoryId === id) {
          state.selectedStoryId = null
          $('chapterWorkspace').hidden = true
          $('chapterPlaceholder').hidden = false
          $('selectedStoryTitle').textContent = 'Chọn một truyện để quản lý chương'
        }
        await Promise.all([loadStories(), loadOverview(), loadLogs()])
      } catch (err) {
        showAlert(err.serverMessage || 'Không xóa được truyện.', true)
      }
    }
  }

  $('cancelChapterEditBtn').onclick = resetChapterForm
  $('chapterForm').onsubmit = async e => {
    e.preventDefault()
    if (!state.selectedStoryId) return
    const id = $('chapterId').value
    const payload = {
      chapter_number: Number($('chapterNumber').value),
      title: $('chapterTitle').value.trim() || null,
      visibility: $('chapterVisibility').value,
      content: $('chapterContent').value,
      images: $('chapterImages').value.split(',').map(s => s.trim()).filter(Boolean),
    }
    try {
      const res = id
        ? await api(`admin/chapters/${id}`, 'PUT', payload)
        : await api(`admin/stories/${state.selectedStoryId}/chapters`, 'POST', payload)
      showAlert(res?.message || 'Đã lưu chương.')
      resetChapterForm()
      await Promise.all([loadChapters(state.selectedStoryId), loadStories(), loadOverview(), loadLogs()])
    } catch (err) {
      showAlert(err.serverMessage || 'Không lưu được chương.', true)
    }
  }

  $('chapterList').onclick = async e => {
    const editBtn = e.target.closest('[data-ch-edit]')
    if (editBtn) return editChapter(Number(editBtn.dataset.chEdit))
    const delBtn = e.target.closest('[data-ch-del]')
    if (delBtn) {
      const id = Number(delBtn.dataset.chDel)
      if (!confirm(`Xóa chương #${id}?`)) return
      try {
        const res = await api(`admin/chapters/${id}`, 'DELETE')
        showAlert(res?.message || 'Đã xóa chương.')
        await Promise.all([loadChapters(state.selectedStoryId), loadStories(), loadOverview(), loadLogs()])
      } catch (err) {
        showAlert(err.serverMessage || 'Không xóa được chương.', true)
      }
    }
  }

  $('bulkChapterBtn').onclick = () => {
    if (!state.selectedStoryId) return
    $('bulkTextarea').value = ''
    $('bulkDialog').showModal()
  }
  $('bulkCancelBtn').onclick = () => $('bulkDialog').close()
  $('bulkSubmitBtn').onclick = async () => {
    const raw = $('bulkTextarea').value.trim()
    if (!raw || !state.selectedStoryId) return
    const items = raw.split('\n').map(line => {
      const [num, title, ...rest] = line.split('|')
      return {
        chapter_number: Number(num?.trim()),
        title: title?.trim() || null,
        content: rest.join('|').trim(),
        visibility: 'draft',
      }
    }).filter(item => item.chapter_number > 0 && item.content)
    if (!items.length) return showAlert('Không có dòng chương hợp lệ.', true)
    try {
      const res = await api(`admin/stories/${state.selectedStoryId}/chapters/bulk`, 'POST', { items })
      $('bulkDialog').close()
      showAlert(res?.message || 'Đã nhập chương hàng loạt.')
      await Promise.all([loadChapters(state.selectedStoryId), loadStories(), loadOverview(), loadLogs()])
    } catch (err) {
      showAlert(err.serverMessage || 'Không nhập được chương hàng loạt.', true)
    }
  }

  $('cancelGenreEditBtn').onclick = resetGenreForm
  $('genreForm').onsubmit = async e => {
    e.preventDefault()
    const id = $('genreId').value
    const payload = {
      name: $('genreName').value.trim(),
      description: $('genreDesc').value.trim() || null,
    }
    try {
      const res = id
        ? await api(`admin/genres/${id}`, 'PUT', payload)
        : await api('admin/genres', 'POST', payload)
      showAlert(res?.message || 'Đã lưu thể loại.')
      resetGenreForm()
      await Promise.all([loadCatalog(), loadOverview(), loadLogs()])
    } catch (err) {
      showAlert(err.serverMessage || 'Không lưu được thể loại.', true)
    }
  }
  $('genreList').onclick = async e => {
    const editBtn = e.target.closest('[data-genre-edit]')
    if (editBtn) {
      const g = state.genres.find(x => x.id === Number(editBtn.dataset.genreEdit))
      if (!g) return
      $('genreId').value = g.id
      $('genreName').value = g.name
      $('genreDesc').value = g.description || ''
      $('cancelGenreEditBtn').hidden = false
      return
    }
    const delBtn = e.target.closest('[data-genre-del]')
    if (delBtn) {
      const id = Number(delBtn.dataset.genreDel)
      if (!confirm('Xóa thể loại này?')) return
      try {
        const res = await api(`admin/genres/${id}`, 'DELETE')
        showAlert(res?.message || 'Đã xóa thể loại.')
        await Promise.all([loadCatalog(), loadOverview(), loadLogs()])
      } catch (err) {
        showAlert(err.serverMessage || 'Không xóa được thể loại.', true)
      }
    }
  }

  $('cancelAuthorEditBtn').onclick = resetAuthorForm
  $('authorForm').onsubmit = async e => {
    e.preventDefault()
    const id = $('authorId').value
    const payload = {
      pen_name: $('authorPenName').value.trim(),
      full_name: $('authorFullName').value.trim() || null,
      bio: $('authorBio').value.trim() || null,
    }
    try {
      const res = id
        ? await api(`admin/authors/${id}`, 'PUT', payload)
        : await api('admin/authors', 'POST', payload)
      showAlert(res?.message || 'Đã lưu tác giả.')
      resetAuthorForm()
      await Promise.all([loadCatalog(), loadOverview(), loadLogs()])
    } catch (err) {
      showAlert(err.serverMessage || 'Không lưu được tác giả.', true)
    }
  }
  $('authorList').onclick = async e => {
    const editBtn = e.target.closest('[data-author-edit]')
    if (editBtn) {
      const a = state.authors.find(x => x.id === Number(editBtn.dataset.authorEdit))
      if (!a) return
      $('authorId').value = a.id
      $('authorPenName').value = a.pen_name
      $('authorFullName').value = a.full_name || ''
      $('authorBio').value = a.bio || ''
      $('cancelAuthorEditBtn').hidden = false
      return
    }
    const delBtn = e.target.closest('[data-author-del]')
    if (delBtn) {
      const id = Number(delBtn.dataset.authorDel)
      if (!confirm('Xóa tác giả này?')) return
      try {
        const res = await api(`admin/authors/${id}`, 'DELETE')
        showAlert(res?.message || 'Đã xóa tác giả.')
        await Promise.all([loadCatalog(), loadOverview(), loadLogs()])
      } catch (err) {
        showAlert(err.serverMessage || 'Không xóa được tác giả.', true)
      }
    }
  }

  $('memberList').onclick = async e => {
    const roleBtn = e.target.closest('[data-member-role]')
    if (roleBtn) {
      const uid = roleBtn.dataset.memberRole
      const nextRole = roleBtn.dataset.nextRole
      if (!confirm(`Đổi vai trò tài khoản ${uid} thành "${nextRole}"?`)) return
      try {
        const res = await api(`admin/members/${encodeURIComponent(uid)}/role`, 'PATCH', { role: nextRole })
        showAlert(res?.message || 'Đã cập nhật vai trò.')
        await Promise.all([loadMembers(), loadOverview(), loadLogs()])
      } catch (err) {
        showAlert(err.serverMessage || 'Không cập nhật được vai trò.', true)
      }
      return
    }
    const statusBtn = e.target.closest('[data-member-status]')
    if (statusBtn) {
      const uid = statusBtn.dataset.memberStatus
      const nextStatus = statusBtn.dataset.nextStatus
      const label = nextStatus === 'locked' ? 'khóa' : 'mở khóa'
      if (!confirm(`Bạn có chắc chắn muốn ${label} tài khoản ${uid}?`)) return
      try {
        const res = await api(`admin/members/${encodeURIComponent(uid)}/status`, 'PATCH', { account_status: nextStatus })
        showAlert(res?.message || 'Đã cập nhật trạng thái tài khoản.')
        await Promise.all([loadMembers(), loadOverview(), loadLogs()])
      } catch (err) {
        showAlert(err.serverMessage || 'Không cập nhật được trạng thái.', true)
      }
    }
  }
}

applyCleanRoutes()
syncThemeButton()
bindEvents()
verifyAdminAccess()
