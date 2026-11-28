// public/js/app.js - Logic Frontend & Interaktivitas Sistem SI-OBE
let dashboardRadarChart = null;
let dashboardCohortChart = null;
let studentRadarChart = null;
let currentCurriculumId = Number(sessionStorage.getItem('cpl_obe_prodi')) || 1;
let currentGradingClassId = 1;
let currentSelectedStudentId = 1;
let currentActiveView = 'dashboard';

const PRODI_META = {
  1: { code: 'SENI-S1', name: 'S1 Pendidikan Seni', sub: 'S1 Pendidikan Seni • Kurikulum OBE 2024' },
  2: { code: 'PEP-S2', name: 'S2 Penelitian dan Evaluasi Pendidikan (PEP)', sub: 'S2 PEP • Kurikulum OBE 2024' },
  3: { code: 'PGSD-S1', name: 'S1 Pendidikan Guru Sekolah Dasar (PGSD)', sub: 'S1 PGSD • Kurikulum OBE 2024' }
};

function syncProdiSelectors() {
  const ids = ['select-prodi-sidebar', 'select-prodi-topbar', 'login-prodi-select'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = String(currentCurriculumId);
  });
}

function switchProdi(newCurriculumId, shouldReload = true) {
  currentCurriculumId = Number(newCurriculumId) || 1;
  sessionStorage.setItem('cpl_obe_prodi', String(currentCurriculumId));
  syncProdiSelectors();

  if (!shouldReload) return;

  const meta = PRODI_META[currentCurriculumId] || PRODI_META[1];
  const subtitleElem = document.getElementById('page-subheading');
  if (subtitleElem && currentActiveView === 'dashboard') {
    subtitleElem.textContent = meta.sub;
  }

  loadDashboardData();
  loadMasterCplData();
  loadCoursesData();
  loadMatrixData();
  setupClassGradingSelector();
  setupStudentSelector();
  loadReportsData();
  showToast(`Beralih ke Program Studi: ${meta.name}`);
}

// Konfigurasi Standar Chart.js dengan Nuansa Akademik Profesional SI-OBE
Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
Chart.defaults.font.size = 12;
Chart.defaults.color = '#334155';

document.addEventListener('DOMContentLoaded', () => {
  initUserSession();
});

// ==========================================
// AUTHENTICATION & FULL-SCREEN LOGIN (GAYA SI-OBE)
// ==========================================
let currentUser = null;
let dashboardInitialized = false;

function initUserSession() {
  const saved = sessionStorage.getItem('cpl_obe_user');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.name) {
        enterDashboard(parsed);
        return;
      }
    } catch (e) {
      console.warn('Gagal membaca sesi pengguna:', e);
    }
  }
  showLoginScreen();
}

function showLoginScreen() {
  const loginScreen = document.getElementById('login-screen');
  const appContainer = document.getElementById('app-container');
  if (loginScreen) loginScreen.style.display = 'flex';
  if (appContainer) appContainer.style.display = 'none';
}

function enterDashboard(user) {
  currentUser = user;
  updateUserDisplay(user);
  syncProdiSelectors();

  const loginScreen = document.getElementById('login-screen');
  const appContainer = document.getElementById('app-container');
  if (loginScreen) loginScreen.style.display = 'none';
  if (appContainer) appContainer.style.display = 'flex';

  const subtitleElem = document.getElementById('page-subheading');
  const prodiMeta = PRODI_META[currentCurriculumId] || PRODI_META[1];
  if (subtitleElem && currentActiveView === 'dashboard') {
    subtitleElem.textContent = prodiMeta.sub;
  }

  if (!dashboardInitialized) {
    dashboardInitialized = true;
    loadDashboardData();
    setupClassGradingSelector();
    setupStudentSelector();
    loadMasterCplData();
    loadCoursesData();
    loadMatrixData();
    loadReportsData();
  } else {
    loadDashboardData();
  }
}

function updateUserDisplay(user) {
  if (!user) return;
  const avatarElem = document.getElementById('sidebar-user-avatar');
  const nameElem = document.getElementById('sidebar-user-name');
  const roleElem = document.getElementById('sidebar-user-role');
  const topNameElem = document.getElementById('top-user-name');

  const initial = user.name ? user.name.charAt(0).toUpperCase() : 'U';
  if (avatarElem) avatarElem.textContent = initial;

  let roleLabel = 'Asesor OBE';
  if (user.role === 'kaprodi') roleLabel = 'Kaprodi / Asesor OBE';
  else if (user.role === 'dosen') roleLabel = 'Dosen Pengampu MK';
  else if (user.role === 'superadmin' || user.role === 'admin') roleLabel = 'Admin Mutu OBE';

  if (nameElem) nameElem.textContent = user.name || 'Pengguna';
  if (roleElem) roleElem.textContent = roleLabel;
  if (topNameElem) topNameElem.textContent = `${user.name || 'Pengguna'} (${(user.role || 'OBE').toUpperCase()})`;
}

function togglePasswordVisibility() {
  const passInput = document.getElementById('login-password');
  const btn = document.getElementById('toggle-pass-btn');
  if (!passInput) return;
  if (passInput.type === 'password') {
    passInput.type = 'text';
    if (btn) btn.textContent = '🙈';
  } else {
    passInput.type = 'password';
    if (btn) btn.textContent = '👁️';
  }
}

function showLoginError(msg) {
  const box = document.getElementById('login-error-box');
  if (!box) return;
  if (!msg) {
    box.style.display = 'none';
    box.textContent = '';
  } else {
    box.style.display = 'block';
    box.textContent = msg;
  }
}

async function quickLogin(role) {
  let username = 'kaprodi';
  const password = '123';

  if (role === 'dosen') {
    username = 'dosen';
  } else if (role === 'admin') {
    username = 'admin';
  }

  const uInput = document.getElementById('login-username');
  const pInput = document.getElementById('login-password');
  if (uInput) uInput.value = username;
  if (pInput) pInput.value = password;

  await performLogin(username, password);
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value.trim();
  await performLogin(username, password);
}

async function performLogin(username, password) {
  showLoginError('');
  const submitBtn = document.getElementById('btn-login-submit');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memproses...';
  }

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (data.success && data.user) {
      sessionStorage.setItem('cpl_obe_user', JSON.stringify(data.user));
      enterDashboard(data.user);
      showToast(`Selamat datang, ${data.user.name}!`);
    } else {
      showLoginError(data.message || 'Username atau kata sandi tidak sesuai.');
    }
  } catch (err) {
    console.error('Error saat login:', err);
    showLoginError('Gagal terhubung ke server. Silakan coba lagi.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '🔓 Masuk ke Dashboard';
    }
  }
}

function doLogout() {
  sessionStorage.removeItem('cpl_obe_user');
  currentUser = null;
  const pInput = document.getElementById('login-password');
  if (pInput) pInput.value = '';
  showLoginError('');
  showLoginScreen();
  showToast('Anda telah keluar dari sistem.');
}

// ==========================================
// TOAST NOTIFICATION (Model SI-OBE)
// ==========================================
function showToast(message) {
  const container = document.getElementById('toast-container');
  const msgElem = document.getElementById('toast-message');
  if (!container || !msgElem) return;

  msgElem.textContent = message;
  container.classList.add('toast-show');
  setTimeout(() => {
    container.classList.remove('toast-show');
  }, 3200);
}

// ==========================================
// VIEW SWITCHER (Sidebar Navigation Gaya SI-OBE)
// ==========================================
function switchView(viewName, btnElem) {
  currentActiveView = viewName;
  // Update sidebar active button
  const buttons = document.querySelectorAll('.sidebar-menu-btn');
  buttons.forEach(b => b.classList.remove('sidebar-active'));
  if (btnElem) {
    btnElem.classList.add('sidebar-active');
  }

  // Update views
  const views = document.querySelectorAll('.view-section');
  views.forEach(v => v.classList.remove('view-active'));

  const targetView = document.getElementById(`view-${viewName}`);
  if (targetView) {
    targetView.classList.add('view-active');
  }

  // Update page heading & subheading
  const titleElem = document.getElementById('page-heading');
  const subtitleElem = document.getElementById('page-subheading');

  const prodiMeta = PRODI_META[currentCurriculumId] || PRODI_META[1];
  const meta = {
    'dashboard': { title: 'Ringkasan Capaian CPL', sub: prodiMeta.sub },
    'cpl': { title: 'Profil & Rumusan CPL', sub: `${prodiMeta.name} • Pengelolaan Capaian Pembelajaran Lulusan` },
    'courses': { title: 'Mata Kuliah & CPMK', sub: `${prodiMeta.name} • Distribusi SKS & CPMK` },
    'matrix': { title: 'Pemetaan CPL – CPMK', sub: `${prodiMeta.name} • Matriks Kontribusi Bobot Kompetensi` },
    'grading': { title: 'Penilaian Mahasiswa', sub: `${prodiMeta.name} • Asesmen Terpetakan Sub-CPMK` },
    'students': { title: 'Capaian Mahasiswa', sub: `${prodiMeta.name} • Profil Kompetensi & SKPI` },
    'reports': { title: 'Laporan Akreditasi & CQI', sub: `${prodiMeta.name} • Dokumentasi Mutu LAM/BAN-PT` }
  };

  if (meta[viewName] && titleElem && subtitleElem) {
    titleElem.textContent = meta[viewName].title;
    subtitleElem.textContent = meta[viewName].sub;
  }

  // Auto resize / reload if chart container opened
  if (viewName === 'dashboard' && dashboardRadarChart) {
    dashboardRadarChart.resize();
    if (dashboardCohortChart) dashboardCohortChart.resize();
  }
  if (viewName === 'matrix') {
    loadMatrixData();
  }
  if (viewName === 'grading') {
    loadClassGrading(currentGradingClassId);
  }
  if (viewName === 'students') {
    loadStudentAnalysis(currentSelectedStudentId);
  }
  if (viewName === 'courses') {
    loadCoursesData();
  }
  if (viewName === 'reports') {
    loadReportsData();
  }
}

function toggleMobileSidebar() {
  const sidebar = document.getElementById('sidebar-container');
  if (sidebar) {
    sidebar.classList.toggle('sidebar-open');
  }
}

// ==========================================
// 1. DASHBOARD EKSEKUTIF
// ==========================================
async function loadDashboardData() {
  try {
    const res = await fetch(`/api/dashboard/stats?curriculum_id=${currentCurriculumId}`);
    const json = await res.json();
    if (!json.success) return;

    const { summary, cplScores, distribution, cohortScores, recentActions } = json.data;

    // Stat Cards
    document.getElementById('stat-avg-score').textContent = `${summary.overallAverage}%`;
    document.getElementById('stat-students').textContent = summary.totalStudents;
    document.getElementById('stat-cpls').textContent = summary.totalCpls;
    document.getElementById('stat-courses').textContent = summary.totalCourses;

    // Radar Chart CPL
    renderDashboardRadar(cplScores);

    // Bar Chart Cohort
    renderCohortBar(cohortScores);

    // Tabel Rincian CPL
    renderCplSummaryTable(cplScores);

    // Distribusi
    renderDistributionStats(distribution);

    // Tindak Lanjut Terkini
    renderRecentActions(recentActions);

  } catch (err) {
    console.error('Gagal memuat dashboard:', err);
  }
}

function renderDashboardRadar(cpls) {
  const ctx = document.getElementById('radarCplChart');
  if (!ctx) return;

  const labels = cpls.map(c => c.code);
  const dataValues = cpls.map(c => Number(Number(c.avg_score).toFixed(1)));
  const targetValues = cpls.map(() => 75.0); // Standar Minimal Target Prodi (75%)

  if (dashboardRadarChart) {
    dashboardRadarChart.destroy();
  }

  dashboardRadarChart = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Capaian Rata-Rata Mahasiswa',
          data: dataValues,
          backgroundColor: 'rgba(0, 123, 255, 0.18)', // Soft Brand Blue
          borderColor: '#0056b3',                     // Primary Blue
          borderWidth: 2.2,
          pointBackgroundColor: '#0056b3',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointRadius: 4.5
        },
        {
          label: 'Target Mutu Program Studi (75%)',
          data: targetValues,
          backgroundColor: 'transparent',
          borderColor: '#d97706', // Warm Amber
          borderWidth: 1.5,
          borderDash: [5, 4],
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 14, font: { weight: 600 } }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw}%`
          }
        }
      },
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: {
            stepSize: 20,
            backdropColor: 'transparent',
            font: { size: 10 }
          },
          grid: { color: '#e2e8f0' },
          angleLines: { color: '#cbd5e1' },
          pointLabels: {
            font: { size: 12, weight: 700 },
            color: '#1e293b'
          }
        }
      }
    }
  });
}

function renderCohortBar(cohorts) {
  const ctx = document.getElementById('cohortBarChart');
  if (!ctx) return;

  const labels = cohorts.map(c => `Angkatan ${c.entry_year} (${c.student_count} mhs)`);
  const values = cohorts.map(c => Number(c.avg_score));

  if (dashboardCohortChart) {
    dashboardCohortChart.destroy();
  }

  dashboardCohortChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Capaian CPL Rata-Rata (%)',
          data: values,
          backgroundColor: ['#0056b3', '#007bff'],
          borderColor: ['#0b1d4a', '#0056b3'],
          borderWidth: 1.2,
          borderRadius: 8,
          barPercentage: 0.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` Capaian CPL: ${ctx.raw}%`
          }
        }
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          grid: { color: '#f1f5f9' },
          ticks: { stepSize: 20 }
        },
        x: {
          grid: { display: false },
          ticks: { font: { weight: 600 } }
        }
      }
    }
  });
}

function renderCplSummaryTable(cpls) {
  const tbody = document.getElementById('cpl-summary-tbody');
  if (!tbody) return;

  tbody.innerHTML = cpls.map((c) => {
    const avg = Number(c.avg_score);
    let category = 'kurang';
    if (avg >= 80) category = 'sangat_baik';
    else if (avg >= 70) category = 'baik';
    else if (avg >= 55) category = 'cukup';

    const catLabels = {
      'sangat_baik': 'Sangat Baik',
      'baik': 'Baik (Tercapai)',
      'cukup': 'Cukup (Perlu Penguatan)',
      'kurang': 'Kurang (Perlu Perbaikan)'
    };

    return `
      <tr>
        <td style="font-weight:800; color:var(--brand-blue); font-size:14px;">${c.code}</td>
        <td>
          <div style="margin-bottom:4px;">
            <span class="ranah-badge ranah-${c.category.replace(/_/g, '-')}">
              ${formatCategory(c.category)}
            </span>
          </div>
          <div style="font-size:12.5px; color:#475569; line-height:1.45;">${c.description}</div>
        </td>
        <td style="font-weight:800; font-size:16px; text-align:center; color:#0f172a;">
          ${avg.toFixed(1)}%
        </td>
        <td style="text-align:center;">
          <span class="status-badge status-${category}">
            ${catLabels[category]}
          </span>
        </td>
      </tr>
    `;
  }).join('');
}

function renderDistributionStats(distribution) {
  const container = document.getElementById('distribution-container');
  if (!container) return;

  const total = distribution.reduce((acc, cur) => acc + cur.count, 0) || 1;
  const categories = [
    { key: 'sangat_baik', label: 'Sangat Baik (≥80%)', color: 'sangat-baik' },
    { key: 'baik', label: 'Baik (70–79%)', color: 'baik' },
    { key: 'cukup', label: 'Cukup (55–69%)', color: 'cukup' },
    { key: 'kurang', label: 'Kurang (<55%)', color: 'kurang' }
  ];

  container.innerHTML = categories.map(cat => {
    const found = distribution.find(d => d.achievement_category === cat.key);
    const count = found ? found.count : 0;
    const pct = ((count / total) * 100).toFixed(1);

    return `
      <div style="margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:600; margin-bottom:4px;">
          <span>${cat.label}</span>
          <span>${count} nilai (${pct}%)</span>
        </div>
        <div style="background:#e2e8f0; height:8px; border-radius:9999px; overflow:hidden;">
          <div style="width:${pct}%; height:100%; background:var(--status-${cat.color});"></div>
        </div>
      </div>
    `;
  }).join('');
}

function renderRecentActions(actions) {
  const container = document.getElementById('recent-actions-container');
  if (!container) return;

  if (!actions || actions.length === 0) {
    container.innerHTML = '<div style="color:#64748b; font-size:13px;">Belum ada tindakan perbaikan mutu aktif.</div>';
    return;
  }

  container.innerHTML = actions.map(a => `
    <div style="border-left:3px solid var(--brand-blue); padding-left:12px; margin-bottom:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span style="font-weight:700; color:var(--brand-blue); font-size:12.5px;">${a.cpl_code}</span>
        <span class="status-badge status-${a.status === 'selesai' ? 'sangat-baik' : (a.status === 'berjalan' ? 'baik' : 'cukup')}">
          ${a.status}
        </span>
      </div>
      <div style="font-size:13px; font-weight:600; color:#0f172a; margin-top:2px;">${a.issue_description}</div>
      <div style="font-size:12px; color:#475569; margin-top:2px;">Rencana: ${a.improvement_plan}</div>
      <div style="font-size:11.5px; color:#64748b; margin-top:2px;">Target: ${a.target_date || '-'} • PIC: ${a.pic_name || 'Kaprodi'}</div>
    </div>
  `).join('');
}

// ==========================================
// 2. PROFIL & RUMUSAN CPL
// ==========================================
async function loadMasterCplData() {
  try {
    const res = await fetch(`/api/cpls?curriculum_id=${currentCurriculumId}`);
    const json = await res.json();
    if (!json.success) return;

    const actionCplSelect = document.getElementById('input-action-cpl');
    if (actionCplSelect) {
      actionCplSelect.innerHTML = json.data.map(c => `
        <option value="${c.id}">${c.code} (${formatCategory(c.category)})</option>
      `).join('');
    }

    const tbody = document.getElementById('master-cpl-tbody');
    if (!tbody) return;

    tbody.innerHTML = json.data.map((c) => `
      <tr>
        <td style="font-weight:800; color:var(--brand-blue); font-size:14px;">${c.code}</td>
        <td>
          <span class="ranah-badge ranah-${c.category.replace(/_/g, '-')}">
            ${formatCategory(c.category)}
          </span>
        </td>
        <td style="color:#0f172a; line-height:1.45;">${c.description}</td>
        <td style="text-align:center;">
          <span class="badge-tag ${Number(c.total_cpmk_weight) === 100 ? 'badge-secure' : 'status-badge status-cukup'}">
            ${c.mapped_cpmks_count} CPMK (${Number(c.total_cpmk_weight).toFixed(0)}%)
          </span>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Gagal memuat master CPL:', err);
  }
}

function formatCategory(cat) {
  const map = {
    'pengetahuan': 'Pengetahuan (Knowledge)',
    'keterampilan_umum': 'Keterampilan Umum',
    'keterampilan_khusus': 'Keterampilan Khusus',
    'sikap': 'Sikap & Tata Nilai',
    'kemandirian': 'Kemandirian & Tanggung Jawab'
  };
  return map[cat] || cat;
}

// Form Submit Tambah CPL
const addCplForm = document.getElementById('form-add-cpl');
if (addCplForm) {
  addCplForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('input-cpl-code').value.trim();
    const category = document.getElementById('input-cpl-category').value;
    const description = document.getElementById('input-cpl-desc').value.trim();

    try {
      const res = await fetch('/api/cpls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ curricula_id: currentCurriculumId, code, category, description })
      });
      const json = await res.json();
      if (json.success) {
        showToast('CPL baru berhasil ditambahkan!');
        addCplForm.reset();
        loadMasterCplData();
        loadDashboardData();
        loadMatrixData();
      } else {
        alert(json.message);
      }
    } catch (err) {
      alert('Terjadi kesalahan koneksi.');
    }
  });
}

// ==========================================
// 3. MATA KULIAH & CPMK
// ==========================================
async function loadCoursesData() {
  const tbody = document.getElementById('courses-tbody');
  if (!tbody) return;

  try {
    const res = await fetch(`/api/courses?curriculum_id=${currentCurriculumId}`);
    const json = await res.json();
    if (!json.success) return;

    tbody.innerHTML = json.data.map(cr => `
      <tr>
        <td style="font-weight:700; color:var(--brand-blue);">${cr.code}</td>
        <td style="font-weight:600; color:#0f172a;">${cr.name}</td>
        <td style="text-align:center; font-weight:700;">${cr.sks} SKS</td>
        <td style="text-align:center;">Semester ${cr.semester}</td>
        <td>
          <span class="badge-tag" style="background:#f1f5f9; color:#334155;">
            ${cr.course_type.toUpperCase()}
          </span>
        </td>
        <td style="text-align:center; font-weight:700; color:var(--brand-light);">
          ${cr.cpmk_count} CPMK
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Gagal memuat courses:', err);
  }
}

// ==========================================
// 4. PEMETAAN CPL - CPMK
// ==========================================
async function loadMatrixData() {
  try {
    const resCourse = await fetch(`/api/matrix/cpl-course?curriculum_id=${currentCurriculumId}`);
    const jsonCourse = await resCourse.json();
    if (jsonCourse.success) {
      renderCplCourseMatrix(jsonCourse.data);
    }

    const resCpmk = await fetch(`/api/matrix/cpl-cpmk?curriculum_id=${currentCurriculumId}`);
    const jsonCpmk = await resCpmk.json();
    if (jsonCpmk.success) {
      renderCplCpmkMatrix(jsonCpmk.data);
    }
  } catch (err) {
    console.error('Gagal memuat matriks:', err);
  }
}

function renderCplCourseMatrix(data) {
  const container = document.getElementById('matrix-cpl-course-container');
  if (!container) return;

  const { cpls, courses, mappings } = data;

  let html = `
    <table class="cpl-table" style="font-size:12.5px;">
      <thead>
        <tr>
          <th style="min-width:200px;">Mata Kuliah / SKS</th>
          ${cpls.map(c => `<th style="text-align:center; min-width:80px;" title="${c.description}">${c.code}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
  `;

  courses.forEach(cr => {
    html += `<tr>`;
    html += `<td>
      <div style="font-weight:700; color:#0f172a;">${cr.code} - ${cr.name}</div>
      <div style="font-size:11.5px; color:#64748b;">${cr.sks} SKS • Semester ${cr.semester}</div>
    </td>`;

    cpls.forEach(cpl => {
      const map = mappings.find(m => m.cpl_id === cpl.id && m.course_id === cr.id);
      if (map && Number(map.contribution_weight) > 0) {
        html += `<td style="text-align:center;">
          <span style="background:#eff6ff; color:#1d4ed8; padding:4px 9px; border-radius:6px; font-weight:700; border:1px solid #bfdbfe; font-size:12px;">
            ✓ ${Number(map.contribution_weight).toFixed(0)}%
          </span>
        </td>`;
      } else {
        html += `<td style="text-align:center; color:#cbd5e1;">-</td>`;
      }
    });

    html += `</tr>`;
  });

  html += `</tbody></table>`;
  container.innerHTML = html;
}

function renderCplCpmkMatrix(data) {
  const container = document.getElementById('matrix-cpl-cpmk-container');
  if (!container) return;

  const { cpls, cpmks, mappings, audit } = data;

  let html = `
    <div style="margin-bottom:18px;">
      <div style="font-size:13px; font-weight:700; color:#334155; margin-bottom:8px;">Status Audit Integritas Bobot CPL (Total Kontribusi Wajib 100%):</div>
      <div style="display:flex; flex-wrap:wrap; gap:8px;">
  `;

  cpls.forEach(c => {
    const val = audit[c.id];
    const isValid = val && val.isValid;
    html += `
      <span class="badge-tag" style="background:${isValid ? '#ecfdf5' : '#fef2f2'}; color:${isValid ? '#065f46' : '#b91c1c'}; border:1px solid ${isValid ? '#a7f3d0' : '#fecaca'}; padding:6px 12px;">
        ${isValid ? '✓' : '⚠️'} ${c.code}: ${val ? val.totalWeight.toFixed(1) : 0}% 
        <span style="font-size:11px; font-weight:normal;">(${isValid ? 'Valid' : 'Belum 100%'})</span>
      </span>
    `;
  });

  html += `
      </div>
    </div>
    <div class="table-responsive">
    <table class="cpl-table" style="font-size:12.5px;">
      <thead>
        <tr>
          <th style="min-width:280px;">Mata Kuliah & CPMK</th>
          ${cpls.map(c => `<th style="text-align:center; min-width:85px;">${c.code}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
  `;

  cpmks.forEach(cp => {
    html += `<tr>`;
    html += `<td>
      <div style="font-weight:700; color:#0f172a;">${cp.course_code}: ${cp.code}</div>
      <div style="font-size:12px; color:#475569; margin-top:2px;">${cp.description}</div>
    </td>`;

    cpls.forEach(cpl => {
      const map = mappings.find(m => m.cpl_id === cpl.id && m.cpmk_id === cp.id);
      const weight = map ? Number(map.contribution_weight) : 0;

      html += `<td style="text-align:center;">
        <button class="btn btn-sm ${weight > 0 ? 'btn-secondary' : ''}" 
          style="font-size:11.5px; padding:4px 8px; ${weight > 0 ? 'border-color:var(--brand-blue); color:var(--brand-blue); font-weight:700;' : 'color:#94a3b8; border-color:#e2e8f0;'}"
          onclick="editCplCpmkWeight(${cpl.id}, '${cpl.code}', ${cp.id}, '${cp.course_code} ${cp.code}', ${weight})">
          ${weight > 0 ? `${weight.toFixed(0)}%` : '+ 0%'}
        </button>
      </td>`;
    });

    html += `</tr>`;
  });

  html += `</tbody></table></div>`;
  container.innerHTML = html;
}

async function editCplCpmkWeight(cplId, cplCode, cpmkId, cpmkCode, currentWeight) {
  const input = prompt(`Masukkan bobot kontribusi (%) untuk:\n${cplCode} ➔ ${cpmkCode}\n(Rentang 0 - 100, ketik 0 untuk menghapus):`, currentWeight);
  if (input === null) return;

  const weight = parseFloat(input);
  if (isNaN(weight) || weight < 0 || weight > 100) {
    alert('Nilai bobot tidak valid. Harus angka antara 0 s/d 100.');
    return;
  }

  try {
    const res = await fetch('/api/matrix/cpl-cpmk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cpl_id: cplId, cpmk_id: cpmkId, contribution_weight: weight })
    });
    const json = await res.json();
    if (json.success) {
      showToast(`Pemetaan diperbarui. ${json.validation.message}`);
      loadMatrixData();
      loadDashboardData();
    } else {
      alert(json.message);
    }
  } catch (err) {
    alert('Terjadi kesalahan jaringan.');
  }
}

// ==========================================
// 5. PENILAIAN MAHASISWA
// ==========================================
async function setupClassGradingSelector() {
  const select = document.getElementById('select-grading-class');
  if (!select) return;

  try {
    const res = await fetch(`/api/classes?curriculum_id=${currentCurriculumId}`);
    const json = await res.json();
    if (!json.success) return;

    if (!json.data.some(c => c.id === currentGradingClassId)) {
      currentGradingClassId = json.data.length > 0 ? json.data[0].id : 0;
    }

    select.innerHTML = json.data.map(cls => `
      <option value="${cls.id}" ${cls.id === currentGradingClassId ? 'selected' : ''}>
        ${cls.course_code} - ${cls.course_name} (${cls.class_name}) • ${cls.academic_year} ${cls.semester}
      </option>
    `).join('');

    select.onchange = (e) => {
      currentGradingClassId = Number(e.target.value);
      loadClassGrading(currentGradingClassId);
    };

    if (currentGradingClassId) {
      loadClassGrading(currentGradingClassId);
    }
  } catch (err) {
    console.error('Gagal memuat kelas:', err);
  }
}

async function loadClassGrading(classId) {
  const container = document.getElementById('grading-table-container');
  if (!container) return;

  container.innerHTML = '<div style="padding:20px; color:#64748b;">Memuat data komponen dan nilai mahasiswa...</div>';

  try {
    const res = await fetch(`/api/classes/${classId}/grading`);
    const json = await res.json();
    if (!json.success) {
      container.innerHTML = `<div style="color:#b91c1c;">${json.message}</div>`;
      return;
    }

    const { class: cls, components, students, scores } = json.data;

    let html = `
      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:16px; margin-bottom:18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div>
          <div style="font-weight:800; color:#0f172a; font-size:16px;">${cls.course_code} - ${cls.course_name} (${cls.class_name})</div>
          <div style="font-size:12.5px; color:#64748b;">Total ${students.length} Mahasiswa Terdaftar • ${components.length} Komponen Asesmen Sub-CPMK</div>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="exportGradingToExcel(${classId})">
          📊 Ekspor Nilai Kelas (.xlsx)
        </button>
      </div>
      <div class="table-responsive">
        <table class="cpl-table" style="font-size:13px;">
          <thead>
            <tr>
              <th style="min-width:110px;">NIM</th>
              <th style="min-width:180px;">Nama Mahasiswa</th>
              ${components.map(comp => `
                <th style="text-align:center; min-width:120px;" title="${comp.name}">
                  <div style="font-weight:700; color:var(--brand-blue);">${comp.name}</div>
                  <div style="font-size:11px; color:#64748b; font-weight:normal;">${comp.sub_cpmk_code} • Bobot ${Number(comp.weight).toFixed(0)}%</div>
                </th>
              `).join('')}
              <th style="text-align:center; min-width:100px; background:#eff6ff; color:#1e40af;">Rata-Rata</th>
            </tr>
          </thead>
          <tbody>
    `;

    students.forEach(st => {
      let studentSum = 0;
      let compCount = 0;

      html += `<tr>`;
      html += `<td style="font-weight:700; color:var(--brand-blue);">${st.nim}</td>`;
      html += `<td style="font-weight:600; color:#0f172a;">${st.name}</td>`;

      components.forEach(comp => {
        const foundScore = scores.find(s => s.assessment_component_id === comp.id && s.student_id === st.id);
        const scoreVal = foundScore ? Number(foundScore.score) : 0;
        studentSum += scoreVal;
        compCount++;

        html += `
          <td style="text-align:center;">
            <input type="number" step="0.5" min="0" max="${comp.max_score}" 
              style="width:76px; padding:6px 8px; text-align:center; font-weight:700; border:1px solid #cbd5e1; border-radius:6px; outline:none;"
              value="${scoreVal}"
              data-comp-id="${comp.id}"
              data-student-id="${st.id}"
              data-class-id="${classId}"
              onchange="saveStudentScore(this)" />
          </td>
        `;
      });

      const avgScore = compCount > 0 ? (studentSum / compCount).toFixed(1) : 0;
      html += `
        <td style="text-align:center; font-weight:800; background:#f0fdf4; color:#065f46;">
          ${avgScore}
        </td>
      `;

      html += `</tr>`;
    });

    html += `</tbody></table></div>`;
    container.innerHTML = html;

  } catch (err) {
    container.innerHTML = '<div style="color:#b91c1c;">Gagal memuat lembar penilaian.</div>';
  }
}

async function saveStudentScore(inputElem) {
  const componentId = Number(inputElem.getAttribute('data-comp-id'));
  const studentId = Number(inputElem.getAttribute('data-student-id'));
  const classId = Number(inputElem.getAttribute('data-class-id'));
  const score = parseFloat(inputElem.value);

  if (isNaN(score) || score < 0 || score > 100) {
    alert('Nilai harus berupa angka 0 s/d 100.');
    return;
  }

  inputElem.style.borderColor = '#007bff';

  try {
    const res = await fetch(`/api/classes/${classId}/grading`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assessment_component_id: componentId, student_id: studentId, score: score })
    });
    const json = await res.json();
    if (json.success) {
      inputElem.style.borderColor = '#10b981';
      inputElem.style.backgroundColor = '#ecfdf5';
      setTimeout(() => {
        inputElem.style.borderColor = '#cbd5e1';
        inputElem.style.backgroundColor = '#ffffff';
      }, 1000);

      showToast('Nilai tersimpan & capaian CPL diperbarui!');
      loadDashboardData();
    } else {
      alert(json.message);
    }
  } catch (err) {
    alert('Gagal menyimpan nilai.');
  }
}

// ==========================================
// 6. CAPAIAN MAHASISWA
// ==========================================
async function setupStudentSelector() {
  const select = document.getElementById('select-student-analysis');
  if (!select) return;

  try {
    const res = await fetch(`/api/students?curriculum_id=${currentCurriculumId}`);
    const json = await res.json();
    if (!json.success) return;

    if (!json.data.some(s => s.id === currentSelectedStudentId)) {
      currentSelectedStudentId = json.data.length > 0 ? json.data[0].id : 0;
    }

    select.innerHTML = json.data.map(st => `
      <option value="${st.id}" ${st.id === currentSelectedStudentId ? 'selected' : ''}>
        ${st.nim} - ${st.name} (Angkatan ${st.entry_year}) • CPL: ${st.average_cpl_score || 0}%
      </option>
    `).join('');

    select.onchange = (e) => {
      currentSelectedStudentId = Number(e.target.value);
      loadStudentAnalysis(currentSelectedStudentId);
    };

    if (currentSelectedStudentId) {
      loadStudentAnalysis(currentSelectedStudentId);
    }
  } catch (err) {
    console.error('Gagal memuat selector mahasiswa:', err);
  }
}

async function loadStudentAnalysis(studentId) {
  try {
    const res = await fetch(`/api/students/${studentId}/analysis`);
    const json = await res.json();
    if (!json.success) return;

    const { student, cplAttainments, cpmkAttainments } = json.data;

    document.getElementById('analysis-student-name').textContent = student.name;
    document.getElementById('analysis-student-nim').textContent = `NIM: ${student.nim} • Angkatan: ${student.entry_year} • Program Studi: ${student.study_program_name}`;
    const avatarElem = document.getElementById('analysis-student-avatar');
    if (avatarElem) {
      avatarElem.textContent = student.name ? student.name.trim().charAt(0).toUpperCase() : 'M';
    }

    renderStudentRadar(cplAttainments);

    const cplTbody = document.getElementById('student-cpl-tbody');
    if (cplTbody) {
      cplTbody.innerHTML = cplAttainments.map(c => `
        <tr>
          <td style="font-weight:800; color:var(--brand-blue);">${c.code}</td>
          <td>
            <div style="font-weight:600; color:#0f172a;">${formatCategory(c.category)}</div>
            <div style="font-size:11.5px; color:#64748b;">${c.description}</div>
          </td>
          <td style="font-weight:800; font-size:15px; text-align:center;">
            ${Number(c.attainment_score).toFixed(1)}%
          </td>
          <td style="text-align:center;">
            <span class="status-badge status-${c.achievement_category}">
              ${c.achievement_category.replace('_', ' ')}
            </span>
          </td>
        </tr>
      `).join('');
    }

    const cpmkTbody = document.getElementById('student-cpmk-tbody');
    if (cpmkTbody) {
      cpmkTbody.innerHTML = cpmkAttainments.map(cp => `
        <tr>
          <td style="font-weight:700; color:#0f172a;">${cp.course_code} - ${cp.class_name}</td>
          <td style="font-weight:700; color:var(--brand-blue);">${cp.code}</td>
          <td style="font-size:12.5px; color:#475569;">${cp.description}</td>
          <td style="font-weight:800; text-align:center; color:#059669;">
            ${Number(cp.attainment_score).toFixed(1)}%
          </td>
        </tr>
      `).join('');
    }

  } catch (err) {
    console.error('Gagal memuat analisis mahasiswa:', err);
  }
}

function renderStudentRadar(cpls) {
  const ctx = document.getElementById('studentRadarChart');
  if (!ctx) return;

  const labels = cpls.map(c => c.code);
  const dataScores = cpls.map(c => Number(Number(c.attainment_score).toFixed(1)));
  const passBenchmarks = cpls.map(() => 70.0); // Passing Grade Standar Kelulusan 70%

  if (studentRadarChart) {
    studentRadarChart.destroy();
  }

  studentRadarChart = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Capaian Mahasiswa',
          data: dataScores,
          backgroundColor: 'rgba(0, 123, 255, 0.20)',
          borderColor: '#0056b3',
          borderWidth: 2.2,
          pointBackgroundColor: '#0056b3',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointRadius: 4.5
        },
        {
          label: 'Standar Kelulusan CPL (70%)',
          data: passBenchmarks,
          backgroundColor: 'transparent',
          borderColor: '#d97706',
          borderWidth: 1.5,
          borderDash: [5, 4],
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 14, font: { weight: 600 } }
        }
      },
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: { stepSize: 20, backdropColor: 'transparent' },
          grid: { color: '#e2e8f0' },
          pointLabels: { font: { size: 12, weight: 700 }, color: '#1e293b' }
        }
      }
    }
  });
}

// ==========================================
// 7. LAPORAN AKREDITASI & CQI
// ==========================================
async function loadReportsData() {
  try {
    const res = await fetch(`/api/reports?curriculum_id=${currentCurriculumId}`);
    const json = await res.json();
    if (!json.success) return;

    const { reports, actions } = json.data;

    const repTbody = document.getElementById('reports-history-tbody');
    if (repTbody) {
      repTbody.innerHTML = reports.map(r => `
        <tr>
          <td style="font-weight:800; color:var(--brand-blue);">LAP-OBE-${r.id.toString().padStart(3, '0')}</td>
          <td>${r.prodi_name}</td>
          <td>${r.academic_year} ${r.semester || '-'}</td>
          <td>
            <span class="badge-tag" style="background:#eff6ff; color:#1d4ed8;">
              ${r.report_type.replace(/_/g, ' ')}
            </span>
          </td>
          <td>${r.author_name || 'Admin OBE'}</td>
          <td>${r.generated_at}</td>
          <td>
            <button class="btn btn-secondary btn-sm" onclick="exportAccreditationReportExcel()">
              📥 Ekspor XLSX
            </button>
          </td>
        </tr>
      `).join('');
    }

    const actTbody = document.getElementById('improvement-actions-tbody');
    if (actTbody) {
      actTbody.innerHTML = actions.map(a => `
        <tr>
          <td style="font-weight:800; color:var(--brand-blue);">${a.cpl_code}</td>
          <td style="color:#0f172a; font-weight:600;">${a.issue_description}</td>
          <td style="color:#334155;">${a.improvement_plan}</td>
          <td style="font-weight:600;">${a.pic_name || 'Kaprodi'}</td>
          <td>${a.target_date || '-'}</td>
          <td>
            <span class="status-badge status-${a.status === 'selesai' ? 'sangat-baik' : (a.status === 'berjalan' ? 'baik' : 'cukup')}">
              ${a.status}
            </span>
          </td>
        </tr>
      `).join('');
    }

  } catch (err) {
    console.error('Gagal memuat laporan:', err);
  }
}

const formAddAction = document.getElementById('form-add-improvement');
if (formAddAction) {
  formAddAction.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cpl_id = Number(document.getElementById('input-action-cpl').value);
    const issue_description = document.getElementById('input-action-issue').value.trim();
    const improvement_plan = document.getElementById('input-action-plan').value.trim();
    const target_date = document.getElementById('input-action-date').value;
    const status = document.getElementById('input-action-status').value;

    try {
      const res = await fetch('/api/reports/improvement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpl_id, issue_description, improvement_plan, target_date, status })
      });
      const json = await res.json();
      if (json.success) {
        showToast('Tindak lanjut perbaikan mutu berhasil ditambahkan!');
        formAddAction.reset();
        loadReportsData();
        loadDashboardData();
      } else {
        alert(json.message);
      }
    } catch (err) {
      alert('Gagal menyimpan tindak lanjut.');
    }
  });
}

// ==========================================
// 8. EKSPOR EXCEL (.XLSX)
// ==========================================
function exportAccreditationReportExcel() {
  if (typeof XLSX === 'undefined') {
    alert('Library Excel belum siap.');
    return;
  }

  const prodiMeta = PRODI_META[currentCurriculumId] || PRODI_META[1];
  fetch(`/api/dashboard/stats?curriculum_id=${currentCurriculumId}`)
    .then(r => r.json())
    .then(json => {
      if (!json.success) return;

      const cpls = json.data.cplScores;
      const wsData = [
        ['LAPORAN KETERCAPAIAN CAPAIAN PEMBELAJARAN LULUSAN (CPL-OBE)'],
        [`Program Studi ${prodiMeta.name} - Kurikulum 2024`],
        ['Tanggal Unduh:', new Date().toLocaleString('id-ID')],
        [],
        ['Kode CPL', 'Kategori Ranah', 'Deskripsi CPL', 'Rata-Rata Capaian (%)', 'Target Standar (%)', 'Status Mutu']
      ];

      cpls.forEach(c => {
        const score = Number(c.avg_score);
        let status = 'Kurang';
        if (score >= 80) status = 'Sangat Baik';
        else if (score >= 70) status = 'Baik (Tercapai)';
        else if (score >= 55) status = 'Cukup';

        wsData.push([
          c.code,
          formatCategory(c.category),
          c.description,
          score.toFixed(2),
          75.0,
          status
        ]);
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(wsData);
      ws['!cols'] = [{ wch: 12 }, { wch: 25 }, { wch: 45 }, { wch: 20 }, { wch: 18 }, { wch: 20 }];

      XLSX.utils.book_append_sheet(wb, ws, 'Rekap_CPL_Akreditasi');
      XLSX.writeFile(wb, `Laporan_CPL_Akreditasi_${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast('File Excel Akreditasi berhasil diunduh!');
    });
}

function exportGradingToExcel(classId) {
  if (typeof XLSX === 'undefined') {
    alert('Library Excel belum siap.');
    return;
  }

  fetch(`/api/classes/${classId}/grading`)
    .then(r => r.json())
    .then(json => {
      if (!json.success) return;
      const { class: cls, components, students, scores } = json.data;

      const headers = ['NIM', 'Nama Mahasiswa', 'Angkatan'];
      components.forEach(c => headers.push(`${c.name} (${Number(c.weight)}%)`));
      headers.push('Rata-Rata');

      const rows = [headers];

      students.forEach(st => {
        const row = [st.nim, st.name, st.entry_year];
        let total = 0;
        components.forEach(comp => {
          const sc = scores.find(s => s.assessment_component_id === comp.id && s.student_id === st.id);
          const val = sc ? Number(sc.score) : 0;
          row.push(val);
          total += val;
        });
        row.push(components.length > 0 ? (total / components.length).toFixed(1) : 0);
        rows.push(row);
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Nilai_Kelas');
      XLSX.writeFile(wb, `Rekap_Nilai_${cls.course_code}_${cls.class_name}.xlsx`);
      showToast('File Excel Nilai berhasil diunduh!');
    });
}
