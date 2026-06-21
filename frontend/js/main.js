// ===== CONFIG =====
const API = 'http://localhost:3000/api';

// ===== STATE =====
let currentUser = null;
let editingNewsId = null;
let editingMaterialId = null;

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  loadUser();
  initBurger();
  initNav();
  navigateTo(location.hash.replace('#', '') || 'home');
});

// ===== AUTH =====
function loadUser() {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');
  if (token && user) {
    currentUser = JSON.parse(user);
    updateHeaderAuth();
  }
}

function updateHeaderAuth() {
  const loginBtn = document.getElementById('loginBtn');
  const userInfo = document.getElementById('userInfo');
  const userName = document.getElementById('userName');
  const userRole = document.getElementById('userRole');
  const adminNav = document.getElementById('adminNav');
  const adminNavMobile = document.getElementById('adminNavMobile');

  if (currentUser) {
    loginBtn.style.display = 'none';
    userInfo.style.display = 'flex';
    userName.textContent = currentUser.full_name;
    userRole.textContent = currentUser.role === 'admin' ? 'Адмін' :
                           currentUser.role === 'teacher' ? 'Вчитель' : 'Учень';
    const showAdmin = currentUser.role === 'admin' ? 'block' : 'none';
    if (adminNav) adminNav.style.display = showAdmin;
    if (adminNavMobile) adminNavMobile.style.display = showAdmin;
  } else {
    loginBtn.style.display = '';
    userInfo.style.display = 'none';
    if (adminNav) adminNav.style.display = 'none';
    if (adminNavMobile) adminNavMobile.style.display = 'none';
  }
}

async function login() {
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errorEl = document.getElementById('loginError');
  errorEl.textContent = '';

  try {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) { errorEl.textContent = data.error; return; }

    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify({ full_name: data.full_name, role: data.role, id: data.id }));
    currentUser = { full_name: data.full_name, role: data.role, id: data.id };
    updateHeaderAuth();
    closeModal('loginModal');
    showToast('Вхід успішний!');
    navigateTo(location.hash.replace('#', '') || 'home');
  } catch {
    errorEl.textContent = 'Помилка підключення до сервера';
  }
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  currentUser = null;
  updateHeaderAuth();
  navigateTo('home');
  showToast('Ви вийшли з системи');
}

function getToken() { return localStorage.getItem('token'); }

function authHeaders() {
  return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` };
}

// ===== SELF REGISTRATION =====
async function registerSelf() {
  const username = document.getElementById('regUsername').value.trim();
  const password = document.getElementById('regPassword').value;
  const full_name = document.getElementById('regFullName').value.trim();
  const errorEl = document.getElementById('regError');
  errorEl.textContent = '';

  if (!username || !password || !full_name) { errorEl.textContent = 'Заповніть всі поля'; return; }

  try {
    const res = await fetch(`${API}/auth/register-self`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, full_name })
    });
    const data = await res.json();
    if (!res.ok) { errorEl.textContent = data.error; return; }
    closeModal('registerModal');
    showToast('Реєстрація успішна! Тепер увійдіть.');
    document.getElementById('regUsername').value = '';
    document.getElementById('regPassword').value = '';
    document.getElementById('regFullName').value = '';
    openModal('loginModal');
  } catch {
    errorEl.textContent = 'Помилка підключення до сервера';
  }
}

function switchToRegister() {
  closeModal('loginModal');
  openModal('registerModal');
}
function switchToLogin() {
  closeModal('registerModal');
  openModal('loginModal');
}

// ===== NAVIGATION =====
function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('nav a, .sidebar a').forEach(a => a.classList.remove('active'));

  const target = document.getElementById('page-' + page);
  if (target) {
    target.classList.add('active');
    document.querySelectorAll(`[data-page="${page}"]`).forEach(a => a.classList.add('active'));
    window.scrollTo(0, 0);
  }

  if (page === 'home') loadNews();
  if (page === 'schedule') loadSchedule();
  if (page === 'materials') loadMaterials();
  if (page === 'admin' && currentUser?.role === 'admin') loadAdminStats();
  if (page === 'admin' && currentUser?.role !== 'admin') navigateTo('home');

  closeSidebar();
  updateAdminUI();
}

function initNav() {
  document.querySelectorAll('[data-page]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(el.dataset.page);
    });
  });
}

// ===== BURGER / SIDEBAR =====
function initBurger() {
  const burger = document.getElementById('burger');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  burger?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('open');
  });
  overlay?.addEventListener('click', closeSidebar);
}

function closeSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarOverlay')?.classList.remove('open');
}

// ===== MODALS =====
function openModal(id) { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
  }
});

// ===== TOAST =====
function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast show' + (isError ? ' error' : '');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// ===== FILE UPLOAD HELPERS =====
async function uploadFileGeneric(file, endpoint, fieldName) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API}${endpoint}`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${getToken()}` },
    body: formData
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Помилка завантаження');
  return data[fieldName];
}

async function handleNewsImagePick(inputEl, targetFieldId) {
  const file = inputEl.files[0];
  if (!file) return;
  try {
    showToast('Завантаження файлу...');
    const url = await uploadFileGeneric(file, '/news/upload-image', 'image_url');
    document.getElementById(targetFieldId).value = url;
    showToast('Файл завантажено!');
  } catch (e) { showToast(e.message, true); }
}

async function handleMaterialFilePick(inputEl, targetFieldId) {
  const file = inputEl.files[0];
  if (!file) return;
  try {
    showToast('Завантаження файлу...');
    const url = await uploadFileGeneric(file, '/materials/upload-file', 'file_url');
    document.getElementById(targetFieldId).value = url;
    showToast('Файл завантажено!');
  } catch (e) { showToast(e.message, true); }
}

// ===== NEWS =====
async function loadNews() {
  const grid = document.getElementById('newsGrid');
  grid.innerHTML = '<div class="empty">Завантаження...</div>';
  try {
    const res = await fetch(`${API}/news`);
    const news = await res.json();
    if (!news.length) {
      grid.innerHTML = '<div class="empty">Новин поки немає</div>';
      return;
    }
    const canEdit = currentUser?.role === 'admin' || currentUser?.role === 'teacher';
    grid.innerHTML = news.map(n => `
      <div class="news-card">
        <div onclick="openNews(${n.id})" style="display:flex;flex:1;cursor:pointer">
          ${n.image_url
            ? `<img class="news-card-img" src="${n.image_url}" alt="${n.title}">`
            : `<div class="news-card-img-placeholder">Новина</div>`}
          <div class="news-card-body">
            <h3>${n.title}</h3>
            <p>${n.content.substring(0, 120)}...</p>
            <div class="news-card-date">${formatDate(n.created_at)} · ${n.author_name || 'Адміністрація'}</div>
          </div>
        </div>
        ${canEdit ? `<div style="display:flex;flex-direction:column;gap:6px;padding:10px">
          <button class="btn-sm btn-edit" onclick="openEditNews(${n.id})">Редагувати</button>
          ${currentUser.role === 'admin' ? `<button class="btn-sm btn-delete" onclick="deleteNews(${n.id})">Видалити</button>` : ''}
        </div>` : ''}
      </div>
    `).join('');
  } catch {
    grid.innerHTML = '<div class="empty">Помилка завантаження</div>';
  }
}

async function openNews(id) {
  try {
    const res = await fetch(`${API}/news/${id}`);
    const n = await res.json();
    document.getElementById('newsModalImg').style.display = n.image_url ? '' : 'none';
    if (n.image_url) document.getElementById('newsModalImg').src = n.image_url;
    document.getElementById('newsModalTitle').textContent = n.title;
    document.getElementById('newsModalDate').textContent = formatDate(n.created_at) + ' · ' + (n.author_name || 'Адміністрація');
    document.getElementById('newsModalContent').textContent = n.content;
    openModal('newsModal');
  } catch { showToast('Помилка завантаження новини', true); }
}

function openAddNews() {
  editingNewsId = null;
  document.getElementById('newsModalHeading').textContent = 'Додати новину';
  document.getElementById('newsTitleInput').value = '';
  document.getElementById('newsContentInput').value = '';
  document.getElementById('newsImageInput').value = '';
  openModal('addNewsModal');
}

async function openEditNews(id) {
  try {
    const res = await fetch(`${API}/news/${id}`);
    const n = await res.json();
    editingNewsId = id;
    document.getElementById('newsModalHeading').textContent = 'Редагувати новину';
    document.getElementById('newsTitleInput').value = n.title;
    document.getElementById('newsContentInput').value = n.content;
    document.getElementById('newsImageInput').value = n.image_url || '';
    openModal('addNewsModal');
  } catch { showToast('Помилка завантаження новини', true); }
}

async function saveNews() {
  const title = document.getElementById('newsTitleInput').value.trim();
  const content = document.getElementById('newsContentInput').value.trim();
  const image_url = document.getElementById('newsImageInput').value.trim();
  if (!title || !content) { showToast('Заповніть заголовок і текст', true); return; }
  try {
    const isEdit = editingNewsId !== null;
    const res = await fetch(`${API}/news${isEdit ? '/' + editingNewsId : ''}`, {
      method: isEdit ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ title, content, image_url })
    });
    if (!res.ok) throw new Error();
    closeModal('addNewsModal');
    showToast(isEdit ? 'Новину оновлено!' : 'Новину додано!');
    loadNews();
  } catch { showToast('Помилка збереження новини', true); }
}

async function deleteNews(id) {
  if (!confirm('Видалити цю новину?')) return;
  try {
    await fetch(`${API}/news/${id}`, { method: 'DELETE', headers: authHeaders() });
    showToast('Видалено');
    loadNews();
  } catch { showToast('Помилка видалення', true); }
}

// ===== SCHEDULE =====
let currentScheduleDay = 1;
let selectedVersionId = null;

async function loadSchedule() {
  const isAdmin = currentUser?.role === 'admin';
  const isTeacher = currentUser?.role === 'teacher';
  const canEdit = isAdmin || isTeacher;

  if (canEdit) {
    loadScheduleVersions();
    return;
  }

  const classSelect = document.getElementById('classSelect');
  try {
    const res = await fetch(`${API}/schedule/classes`);
    const classes = await res.json();
    const prev = classSelect.value;
    classSelect.innerHTML = '<option value="">Оберіть клас</option>' +
      classes.map(c => `<option value="${c}" ${c === prev ? 'selected' : ''}>${c}</option>`).join('');
    if (prev) fetchSchedule();
  } catch {}
}

async function fetchSchedule() {
  const className = document.getElementById('classSelect').value;
  let url = `${API}/schedule?day=${currentScheduleDay}`;
  if (className) url += `&class_name=${encodeURIComponent(className)}`;

  try {
    const res = await fetch(url);
    const rows = await res.json();
    renderScheduleTable(rows, false);
  } catch { showToast('Помилка завантаження розкладу', true); }
}

const DAYS = ['', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця"];

function renderScheduleTable(rows, editable, targetId = 'scheduleTableWrapStudent') {
  const wrap = document.getElementById(targetId);
  if (!wrap) return;
  if (!rows.length) {
    wrap.innerHTML = '<div class="empty">Розклад не знайдено</div>';
    return;
  }
  wrap.innerHTML = renderTableHTML(rows, editable);
}

function renderTableHTML(rows, editable) {
  return `<div class="schedule-table-wrap"><table class="schedule-table">
    <thead><tr>
      <th>Клас</th><th>№</th><th>Предмет</th><th>Вчитель</th><th>Кабінет</th><th>Початок</th><th>Кінець</th><th>Перерва</th>
    </tr></thead>
    <tbody>
      ${rows.map(r => `<tr>
        <td>${r.class_name}</td>
        <td>${r.lesson_number}</td>
        <td>${r.subject}</td>
        <td>${r.teacher || ''}</td>
        <td>${r.room || ''}</td>
        <td>${r.start_time || ''}</td>
        <td>${r.end_time || ''}</td>
        <td>${r.break_minutes ? r.break_minutes + ' хв' : ''}</td>
      </tr>`).join('')}
    </tbody>
  </table></div>`;
}

function setDay(day) {
  currentScheduleDay = day;
  document.querySelectorAll('.day-tab').forEach(t => t.classList.toggle('active', +t.dataset.day === day));
  fetchSchedule();
}

// ===== SCHEDULE VERSIONS (admin/teacher) =====

// Кешовані рядки поточної версії для фільтрації без повторних запитів
let _currentVersionRows = [];

async function loadScheduleVersions() {
  const tbody = document.getElementById('versionsTableBody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="5"><div class="empty">Завантаження...</div></td></tr>';
  try {
    const res = await fetch(`${API}/schedule/versions`, { headers: authHeaders() });
    const versions = await res.json();
    window._versionsCache = versions;

    if (!versions.length) {
      tbody.innerHTML = '<tr><td colspan="5"><div class="empty">Версій розкладу ще немає</div></td></tr>';
      document.getElementById('scheduleTableWrapAdmin').innerHTML = '<div class="empty">Завантажте CSV-файл розкладу</div>';
      return;
    }

    tbody.innerHTML = versions.map(v => `
      <tr data-id="${v.id}" class="${v.id === selectedVersionId ? 'selected' : ''}" onclick="selectVersionRow(event, ${v.id})">
        <td><input type="checkbox" class="version-checkbox" value="${v.id}" onclick="event.stopPropagation()"></td>
        <td>${v.name}</td>
        <td>${formatDate(v.created_at)}</td>
        <td>${v.uploader_name || ''}</td>
        <td>${v.is_active ? '<span class="badge-active">Активна</span>' : '<span class="badge-inactive">—</span>'}</td>
      </tr>
    `).join('');

    if (selectedVersionId === null) {
      const active = versions.find(v => v.is_active) || versions[0];
      if (active) selectVersion(active.id);
    }
  } catch {
    tbody.innerHTML = '<tr><td colspan="5"><div class="empty">Помилка завантаження версій</div></td></tr>';
  }
}

function selectVersionRow(e, id) {
  selectVersion(id);
}

async function selectVersion(id) {
  selectedVersionId = id;
  document.querySelectorAll('#versionsTableBody tr').forEach(r => r.classList.toggle('selected', +r.dataset.id === id));
  const wrap = document.getElementById('scheduleTableWrapAdmin');
  wrap.innerHTML = '<div class="empty">Завантаження...</div>';
  try {
    const res = await fetch(`${API}/schedule/versions/${id}/rows`, { headers: authHeaders() });
    const rows = await res.json();
    _currentVersionRows = rows;

    // Заповнюємо випадаючий список класів
    const classes = [...new Set(rows.map(r => r.class_name))].sort();
    const sel = document.getElementById('classSelectAdmin');
    if (sel) {
      sel.innerHTML = '<option value="">Всі класи</option>' +
        classes.map(c => `<option value="${c}">${c}</option>`).join('');
    }

    renderScheduleTable(rows, false, 'scheduleTableWrapAdmin');
  } catch {
    wrap.innerHTML = '<div class="empty">Помилка завантаження</div>';
  }
}

function filterAdminSchedule() {
  const className = document.getElementById('classSelectAdmin')?.value;
  const filtered = className
    ? _currentVersionRows.filter(r => r.class_name === className)
    : _currentVersionRows;
  renderScheduleTable(filtered, false, 'scheduleTableWrapAdmin');
}

function getSelectedVersionFromCheckbox() {
  const checked = [...document.querySelectorAll('.version-checkbox:checked')].map(c => +c.value);
  return checked;
}

async function activateSelectedVersion() {
  const checked = getSelectedVersionFromCheckbox();
  if (checked.length !== 1) { showToast('Оберіть рівно одну версію (чекбокс) для активації', true); return; }
  if (!confirm('Зробити цю версію активною? Учні бачитимуть саме її.')) return;
  try {
    await fetch(`${API}/schedule/versions/${checked[0]}/activate`, { method: 'PUT', headers: authHeaders() });
    showToast('Версію активовано!');
    loadScheduleVersions();
  } catch { showToast('Помилка активації', true); }
}

async function deleteSelectedVersions() {
  const checked = getSelectedVersionFromCheckbox();
  if (!checked.length) { showToast('Оберіть версії для видалення (чекбокси)', true); return; }
  if (!confirm(`Видалити ${checked.length} версію(ї) розкладу разом з уроками?`)) return;
  try {
    for (const id of checked) {
      await fetch(`${API}/schedule/versions/${id}`, { method: 'DELETE', headers: authHeaders() });
    }
    showToast('Видалено');
    selectedVersionId = null;
    loadScheduleVersions();
  } catch { showToast('Помилка видалення', true); }
}

async function uploadScheduleCSV() {
  const fileInput = document.getElementById('csvFileInput');
  const file = fileInput.files[0];
  if (!file) { showToast('Оберіть CSV файл', true); return; }

  const formData = new FormData();
  formData.append('file', file);

  try {
    showToast('Завантаження файлу...');
    const res = await fetch(`${API}/schedule/versions/upload`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${getToken()}` },
      body: formData
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    showToast(`Завантажено! Додано ${data.rows} рядків розкладу.`);
    fileInput.value = '';
    closeModal('uploadScheduleModal');
    loadScheduleVersions();
  } catch (e) { showToast(e.message || 'Помилка завантаження', true); }
}

// ===== MATERIALS =====
async function loadMaterialSections() {
  try {
    const res = await fetch(`${API}/materials/sections`);
    const sections = await res.json();
    const sel = document.getElementById('materialSectionFilter');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="">Всі розділи</option>' +
      sections.map(s => `<option value="${s}" ${s === prev ? 'selected' : ''}>${s}</option>`).join('');
  } catch {}
}

function filterMaterials() {
  const search = document.getElementById('materialSearch')?.value || '';
  const section = document.getElementById('materialSectionFilter')?.value || '';
  loadMaterials(search, section);
}

async function loadMaterials(search = '', section = '') {
  const list = document.getElementById('materialsList');
  list.innerHTML = '<div class="empty">Завантаження...</div>';
  loadMaterialSections();
  try {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (section) params.append('section', section);
    const qs = params.toString();
    const url = qs ? `${API}/materials?${qs}` : `${API}/materials`;
    const res = await fetch(url);
    const items = await res.json();

    if (!items.length) {
      list.innerHTML = '<div class="empty">Матеріалів не знайдено</div>';
      return;
    }

    const sections = {};
    items.forEach(m => {
      const s = m.section || 'Загальне';
      if (!sections[s]) sections[s] = [];
      sections[s].push(m);
    });

    const canEdit = currentUser?.role === 'admin' || currentUser?.role === 'teacher';
    window._materialsCache = items;
    list.innerHTML = Object.entries(sections).map(([sec, mats]) => `
      <div class="section-item">
        <div class="section-header" onclick="toggleSection(this)">
          <span>${sec}</span>
          <span>${mats.length} матеріал(ів)</span>
        </div>
        <div class="section-body">
          ${mats.map(m => `
            <div class="material-row">
              <span class="material-name">${m.title}${m.description ? ` — <small>${m.description}</small>` : ''}</span>
              <span class="material-type">${m.file_type?.toUpperCase() || 'FILE'}</span>
              <div class="material-actions">
                <button class="btn-sm btn-view" onclick="viewMaterial('${m.file_url}')">Переглянути</button>
                <a href="${m.file_url}" download class="btn-sm btn-download" style="text-decoration:none">Завантажити</a>
                ${canEdit ? `
                  <button class="btn-sm btn-edit" onclick="openEditMaterial(${m.id})">Редагувати</button>
                  <button class="btn-sm btn-delete" onclick="deleteMaterial(${m.id})">Видалити</button>
                ` : ''}
              </div>
            </div>
          `).join('')}
          ${canEdit ? `<button class="btn-sm btn-view" style="margin-top:10px" onclick="openAddMaterial('${sec}')">+ Додати до розділу</button>` : ''}
        </div>
      </div>
    `).join('');
  } catch {
    list.innerHTML = '<div class="empty">Помилка завантаження</div>';
  }
}

function toggleSection(header) {
  const body = header.nextElementSibling;
  body.style.display = body.style.display === 'none' ? '' : 'none';
}

function viewMaterial(url) { window.open(url, '_blank'); }

async function deleteMaterial(id) {
  if (!confirm('Видалити матеріал?')) return;
  try {
    await fetch(`${API}/materials/${id}`, { method: 'DELETE', headers: authHeaders() });
    showToast('Видалено');
    loadMaterials();
  } catch { showToast('Помилка видалення', true); }
}

function openAddMaterial(section = '') {
  editingMaterialId = null;
  document.getElementById('materialModalHeading').textContent = 'Додати матеріал';
  document.getElementById('matTitle').value = '';
  document.getElementById('matDesc').value = '';
  document.getElementById('matSection').value = section;
  document.getElementById('matUrl').value = '';
  document.getElementById('matType').value = 'pdf';
  openModal('addMaterialModal');
}

function openEditMaterial(id) {
  const m = (window._materialsCache || []).find(x => x.id === id);
  if (!m) return;
  editingMaterialId = id;
  document.getElementById('materialModalHeading').textContent = 'Редагувати матеріал';
  document.getElementById('matTitle').value = m.title;
  document.getElementById('matDesc').value = m.description || '';
  document.getElementById('matSection').value = m.section || '';
  document.getElementById('matUrl').value = m.file_url;
  document.getElementById('matType').value = m.file_type || 'other';
  openModal('addMaterialModal');
}

async function saveMaterial() {
  const title = document.getElementById('matTitle').value.trim();
  const description = document.getElementById('matDesc').value.trim();
  const section = document.getElementById('matSection').value.trim();
  const file_url = document.getElementById('matUrl').value.trim();
  const file_type = document.getElementById('matType').value;
  if (!title || !file_url) { showToast('Заповніть назву і шлях/посилання', true); return; }
  try {
    const isEdit = editingMaterialId !== null;
    const res = await fetch(`${API}/materials${isEdit ? '/' + editingMaterialId : ''}`, {
      method: isEdit ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ title, description, section, file_url, file_type })
    });
    if (!res.ok) throw new Error();
    closeModal('addMaterialModal');
    showToast(isEdit ? 'Матеріал оновлено!' : 'Матеріал додано!');
    loadMaterials();
  } catch { showToast('Помилка збереження', true); }
}

// ===== ADMIN =====
async function loadAdminStats() {
  try {
    const res = await fetch(`${API}/admin/stats`, { headers: authHeaders() });
    const data = await res.json();

    document.getElementById('statVisits').textContent = data.total_visits;
    const roles = { admin: 0, teacher: 0, student: 0 };
    data.users.forEach(u => roles[u.role] = u.count);
    document.getElementById('statAdmins').textContent = roles.admin;
    document.getElementById('statTeachers').textContent = roles.teacher;
    document.getElementById('statStudents').textContent = roles.student;
  } catch {}
  loadUsersForPromotion();
}

let sqlHistory = [];
let sqlHistoryIdx = -1;

async function runSQL() {
  const sql = document.getElementById('sqlInput').value.trim();
  if (!sql) return;
  sqlHistory.push(sql);
  sqlHistoryIdx = sqlHistory.length;
  try {
    const res = await fetch(`${API}/admin/query`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ sql })
    });
    const data = await res.json();
    if (!res.ok) { document.getElementById('sqlResult').innerHTML = `<div class="empty" style="color:#e74c3c">${data.error}</div>`; return; }
    renderSQLResult(data.rows);
  } catch { showToast('Помилка виконання запиту', true); }
}

function renderSQLResult(rows) {
  const wrap = document.getElementById('sqlResult');
  if (!rows || !rows.length) { wrap.innerHTML = '<div class="empty">Запит виконано, результатів немає</div>'; return; }
  const cols = Object.keys(rows[0]);
  wrap.innerHTML = `<div class="result-table-wrap"><table class="result-table">
    <thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${r[c] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

function showAllUsers() {
  document.getElementById('sqlInput').value = 'SELECT id, username, full_name, role, created_at FROM users';
  runSQL();
}

function undoSQL() {
  if (sqlHistoryIdx > 0) {
    sqlHistoryIdx--;
    document.getElementById('sqlInput').value = sqlHistory[sqlHistoryIdx];
  }
}

function redoSQL() {
  if (sqlHistoryIdx < sqlHistory.length - 1) {
    sqlHistoryIdx++;
    document.getElementById('sqlInput').value = sqlHistory[sqlHistoryIdx];
  }
}

// Toggle visibility of user-id list for promotion
function toggleUsersList() {
  const box = document.getElementById('usersPromoteList');
  box.style.display = box.style.display === 'none' ? '' : 'none';
}

async function loadUsersForPromotion() {
  try {
    const res = await fetch(`${API}/auth/users-list`, { headers: authHeaders() });
    const users = await res.json();
    const wrap = document.getElementById('usersPromoteList');
    wrap.innerHTML = `<div class="result-table-wrap"><table class="result-table">
      <thead><tr><th>ID</th><th>Логін</th><th>Імʼя</th><th>Роль</th><th>Дії</th></tr></thead>
      <tbody>${users.map(u => `<tr>
        <td>${u.id}</td><td>${u.username}</td><td>${u.full_name}</td><td>${roleLabel(u.role)}</td>
        <td>
          ${u.role !== 'teacher' ? `<button class="btn-sm btn-edit" onclick="promoteUser(${u.id},'teacher')">Зробити вчителем</button>` : ''}
          ${u.role !== 'student' ? `<button class="btn-sm btn-view" onclick="promoteUser(${u.id},'student')">Зробити учнем</button>` : ''}
          ${u.role !== 'admin' ? `<button class="btn-sm btn-download" onclick="promoteUser(${u.id},'admin')">Зробити адміном</button>` : ''}
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;
  } catch {}
}

function roleLabel(r) { return r === 'admin' ? 'Адмін' : r === 'teacher' ? 'Вчитель' : 'Учень'; }

async function promoteUser(id, role) {
  if (!confirm(`Змінити роль користувача #${id} на "${roleLabel(role)}"?`)) return;
  try {
    await fetch(`${API}/auth/promote/${id}`, {
      method: 'PUT', headers: authHeaders(), body: JSON.stringify({ role })
    });
    showToast('Роль змінено!');
    loadUsersForPromotion();
    loadAdminStats();
  } catch { showToast('Помилка зміни ролі', true); }
}

// ===== UTILS =====
function formatDate(str) {
  if (!str) return '';
  return new Date(str).toLocaleDateString('uk-UA', { day: '2-digit', month: 'long', year: 'numeric' });
}