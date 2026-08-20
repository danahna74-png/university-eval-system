/* ============================================================
   admin.js — Admin analytics dashboard logic
   ============================================================ */

/* ── Module-level state ── */
let allCourseData      = [];
let sortState          = { col: null, dir: 'asc' };

document.addEventListener('DOMContentLoaded', async () => {

  /* ── Auth guard ── */
  const token = getToken();
  const user  = getUser();

  if (!token || !user) {
    window.location.href = '/index.html';
    return;
  }

  if (user.role !== 'admin') {
    window.location.href = '/student/dashboard.html';
    return;
  }

  /* ── Populate navbar ── */
  const navName = document.getElementById('nav-user-name');
  if (navName) navName.textContent = user.full_name || user.email;

  document.getElementById('logout-btn')?.addEventListener('click', logout);

  /* ── Sidebar navigation ── */
  const sidebarItems   = document.querySelectorAll('.sidebar-item');
  const contentSections = document.querySelectorAll('.dash-section');

  sidebarItems.forEach(item => {
    item.addEventListener('click', () => {
      const target = item.dataset.section;
      sidebarItems.forEach(i => i.classList.toggle('active', i.dataset.section === target));
      contentSections.forEach(s => s.classList.toggle('hidden-section', s.id !== `section-${target}`));
    });
  });

  /* ── Fetch all data in parallel ── */
  showGlobalLoading(true);

  try {
    const [overviewRes, byCourseRes, byDeptRes, byCriterionRes] = await Promise.all([
      Dashboard.overview(),
      Dashboard.byCourse(),
      Dashboard.byDepartment(),
      Dashboard.byCriterion(),
    ]);

    const overview    = overviewRes.data    || overviewRes    || {};
    const rawCourses     = byCourseRes.data    || byCourseRes   ;
    const rawDepartments = byDeptRes.data      || byDeptRes     ;
    const rawCriteria    = byCriterionRes.data || byCriterionRes ;


    const courses = Array.isArray(rawCourses) ? rawCourses : (rawCourses?.courses || []);
    const departments = Array.isArray(rawDepartments) ? rawDepartments : (rawDepartments?.departments || []);
    const criteria = Array.isArray(rawCriteria) ? rawCriteria : (rawCriteria?.criteria || []);

    allCourseData     = Array.isArray(courses)     ? courses     : [];
    window._deptData  = Array.isArray(departments) ? departments : [];

    renderOverview(overview);
    renderCourseTable(allCourseData);
    renderDeptChart(departments);
    renderCriterionBars(criteria);
    setupTableSort();
    populateOfferingDropdown();

  } catch (err) {
    showGlobalAlert(err.message || 'Failed to load dashboard data. Please refresh.');
  } finally {
    showGlobalLoading(false);
  }
});

/* ============================================================
   Overview stat cards
   ============================================================ */
function renderOverview(data) {
  setStatCard('stat-total-evals',    data.total_evaluations ?? data.totalEvaluations ?? '—');
  setStatCard('stat-total-courses',  data.total_courses     ?? data.totalCourses     ?? '—');
  setStatCard('stat-total-students', data.total_students    ?? data.totalStudents    ?? '—');
  // Backend returns avg_rating (not average_rating) from the overview query
  setStatCard('stat-avg-rating',     formatRating(data.avg_rating ?? data.average_rating ?? data.averageRating));
}

function setStatCard(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

/* ============================================================
   Course summary table with sort
   ============================================================ */
function renderCourseTable(courses) {
  const tbody = document.getElementById('course-tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  if (!courses || courses.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:2rem">No course data available.</td></tr>`;
    return;
  }

  courses.forEach(c => {
    const tr = document.createElement('tr');
    // Backend returns avg_rating and total_evaluations (not average_rating / evaluation_count)
    const avgRating = formatRating(c.avg_rating ?? c.average_rating ?? c.avgRating);
    const evalCount = c.total_evaluations ?? c.evaluation_count ?? c.evaluationCount ?? 0;
    const ratingVal = parseFloat(c.avg_rating ?? c.average_rating ?? c.avgRating) || 0;

    tr.innerHTML = `
      <td><code style="font-size:.82rem;background:#f1f5f9;padding:.15rem .4rem;border-radius:4px">${escHtml(c.course_code || c.code || '—')}</code></td>
      <td><strong>${escHtml(c.course_name || c.name || '—')}</strong></td>
      <td>${escHtml(c.department_name || c.department || '—')}</td>
      <td>${escHtml(c.instructor_name || c.instructor || '—')}</td>
      <td>
        <div style="display:flex;align-items:center;gap:.6rem;min-width:120px">
          <div class="progress-bar-container" style="min-width:60px">
            <div class="progress-bar-fill ${ratingColor(ratingVal)}" style="width:${(ratingVal / 5 * 100).toFixed(0)}%"></div>
          </div>
          <span style="font-weight:700;font-size:.9rem">${avgRating}</span>
        </div>
      </td>
      <td>${evalCount}</td>
    `;
    tbody.appendChild(tr);
  });
}

/* ── Table sort ── */
function setupTableSort() {
  document.querySelectorAll('#course-table th.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.col;
      if (sortState.col === col) {
        sortState.dir = sortState.dir === 'asc' ? 'desc' : 'asc';
      } else {
        sortState.col = col;
        sortState.dir = 'asc';
      }

      /* Update sort icons */
      document.querySelectorAll('#course-table th.sortable').forEach(h => {
        h.classList.remove('sort-asc', 'sort-desc');
        h.querySelector('.sort-icon').textContent = '';
      });
      th.classList.add(`sort-${sortState.dir}`);

      const sorted = [...allCourseData].sort((a, b) => {
        let va = getCourseColValue(a, col);
        let vb = getCourseColValue(b, col);
        if (typeof va === 'string') va = va.toLowerCase();
        if (typeof vb === 'string') vb = vb.toLowerCase();
        if (va < vb) return sortState.dir === 'asc' ? -1 : 1;
        if (va > vb) return sortState.dir === 'asc' ?  1 : -1;
        return 0;
      });
      renderCourseTable(sorted);
    });
  });
}

function getCourseColValue(c, col) {
  switch (col) {
    case 'code':       return c.course_code  || c.code        || '';
    case 'name':       return c.course_name  || c.name        || '';
    case 'dept':       return c.department_name || c.department || '';
    case 'instructor': return c.instructor_name || c.instructor || '';
    case 'rating':     return parseFloat(c.avg_rating ?? c.average_rating ?? c.avgRating ?? 0);
    case 'count':      return parseInt(c.total_evaluations ?? c.evaluation_count ?? c.evaluationCount ?? 0, 10);
    default:           return '';
  }
}

/* ============================================================
   SVG Bar chart — Avg Rating by Department
   ============================================================ */
function renderDeptChart(departments) {
  const container = document.getElementById('dept-chart');
  if (!container) return;

  if (!departments || departments.length === 0) {
    container.innerHTML = '<p style="color:var(--muted);text-align:center;padding:2rem">No department data available.</p>';
    return;
  }

  /* Chart dimensions */
  const BAR_HEIGHT  = 44;
  const BAR_GAP     = 16;
  const LABEL_W     = 160;
  const VALUE_W     = 42;
  const CHART_W     = 480;
  const MAX_RATING  = 5;
  const PADDING     = 20;
  const totalH      = departments.length * (BAR_HEIGHT + BAR_GAP) + PADDING * 2;
  const svgW        = LABEL_W + CHART_W + VALUE_W + 20;

  let bars = '';
  let yLabels = '';
  let xAxisTicks = '';

  /* X axis grid lines at 1,2,3,4,5 */
  [1, 2, 3, 4, 5].forEach(tick => {
    const x = LABEL_W + (tick / MAX_RATING) * CHART_W;
    xAxisTicks += `
      <line x1="${x}" y1="${PADDING}" x2="${x}" y2="${totalH - PADDING}"
            stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4,3"/>
      <text x="${x}" y="${totalH - 4}" text-anchor="middle"
            font-size="11" fill="#94a3b8">${tick}</text>
    `;
  });

  /* Bars */
  departments.forEach((dept, i) => {
    // Backend returns department_name, avg_rating, total_evaluations
    const name    = dept.department_name || dept.department || dept.name || `Dept ${i + 1}`;
    const avg     = parseFloat(dept.avg_rating ?? dept.average_rating ?? dept.avgRating ?? 0);
    const count   = dept.total_evaluations ?? dept.evaluation_count ?? dept.count ?? 0;
    const barW    = Math.max(4, (avg / MAX_RATING) * CHART_W);
    const y       = PADDING + i * (BAR_HEIGHT + BAR_GAP);
    const barY    = y + (BAR_HEIGHT - 28) / 2;
    const color   = ratingColorHex(avg);

    /* Truncate long department names */
    const displayName = name.length > 20 ? name.substring(0, 18) + '…' : name;

    yLabels += `
      <text x="${LABEL_W - 10}" y="${barY + 18}"
            text-anchor="end" font-size="12" fill="#475569"
            dominant-baseline="middle">
        <title>${escHtml(name)}</title>
        ${escHtml(displayName)}
      </text>
    `;

    bars += `
      <rect x="${LABEL_W}" y="${barY}" width="${barW}" height="28"
            rx="5" fill="${color}" opacity="0.88">
        <title>${escHtml(name)}: ${avg.toFixed(1)} / 5 (${count} evaluations)</title>
      </rect>
      <text x="${LABEL_W + barW + 6}" y="${barY + 14}"
            font-size="12" fill="#334155" font-weight="700"
            dominant-baseline="middle">${avg.toFixed(1)}</text>
    `;
  });

  const svg = `
    <svg viewBox="0 0 ${svgW} ${totalH}" xmlns="http://www.w3.org/2000/svg"
         style="width:100%;max-width:${svgW}px;height:${totalH}px">
      <!-- Grid lines -->
      ${xAxisTicks}
      <!-- Bar labels -->
      ${yLabels}
      <!-- Bars -->
      ${bars}
    </svg>
  `;

  container.innerHTML = svg;
}

/* ============================================================
   Criterion analysis — progress bars
   ============================================================ */
function renderCriterionBars(criteria) {
  const container = document.getElementById('criterion-bars');
  if (!container) return;

  if (!criteria || criteria.length === 0) {
    container.innerHTML = '<p style="color:var(--muted)">No criterion data available.</p>';
    return;
  }

  container.innerHTML = '';

  /* Sort by avg descending */
  const sorted = [...criteria].sort((a, b) => {
    // Backend returns avg_rating (not average_rating)
    return (parseFloat(b.avg_rating ?? b.average_rating ?? b.avgRating ?? 0)) -
           (parseFloat(a.avg_rating ?? a.average_rating ?? a.avgRating ?? 0));
  });

  sorted.forEach(crit => {
    // Backend returns question (not criterion_name/name) and avg_rating
    const name    = crit.question || crit.criterion_name || crit.name || 'Criterion';
    const category = crit.category || '';
    const avg     = parseFloat(crit.avg_rating ?? crit.average_rating ?? crit.avgRating ?? 0);
    const pct     = ((avg / 5) * 100).toFixed(0);
    const colorClass = ratingColor(avg);

    const row = document.createElement('div');
    row.className = 'progress-row';
    row.innerHTML = `
      <div class="progress-row-label" title="${escHtml(name)}${category ? ' (' + escHtml(category) + ')' : ''}">
        ${escHtml(name)}
        ${category ? `<span style="font-size:.72rem;color:var(--muted);display:block">${escHtml(category)}</span>` : ''}
      </div>
      <div class="progress-bar-container">
        <div class="progress-bar-fill ${colorClass}" style="width:${pct}%"></div>
      </div>
      <div class="progress-row-value">${avg.toFixed(1)}</div>
    `;
    container.appendChild(row);
  });
}

/* ============================================================
   Helpers
   ============================================================ */
function formatRating(val) {
  const n = parseFloat(val);
  if (isNaN(n)) return '—';
  return n.toFixed(1);
}

function ratingColor(val) {
  if (val >= 4)  return 'green';
  if (val >= 2.5) return 'yellow';
  return 'red';
}

function ratingColorHex(val) {
  if (val >= 4)   return '#22c55e';
  if (val >= 2.5) return '#f59e0b';
  return '#ef4444';
}

function showGlobalLoading(show) {
  const el = document.getElementById('global-loading');
  if (el) el.style.display = show ? 'flex' : 'none';
}

function showGlobalAlert(message) {
  const el = document.getElementById('global-alert');
  if (!el) return;
  el.innerHTML = `<span class="alert-icon">⚠️</span><span>${message}</span>`;
  el.classList.remove('hidden');
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ============================================================
   Manage section — Add Department / Course / Criterion
   ============================================================ */

/** Load all departments and populate the course-form's department <select>. */
async function loadDepartmentsIntoForm() {
  const sel = document.getElementById('course-dept');
  if (!sel) return;

  // Clear existing options beyond the placeholder
  while (sel.options.length > 1) sel.remove(1);

  try {
    const res = await Departments.list();
    const depts = res.departments || res.data || (Array.isArray(res) ? res : []);
    depts.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.id;
      opt.textContent = `${d.name} (${d.code})`;
      sel.appendChild(opt);
    });
  } catch (err) {
    showManageAlert('Could not load departments for the course form: ' + err.message, 'error');
  }
}

/** Wire the Add-Department form. */
function setupAddDepartmentForm() {
  const form = document.getElementById('form-add-department');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearManageAlert();

    const name = document.getElementById('dept-name').value.trim();
    const code = document.getElementById('dept-code').value.trim();
    const btn  = document.getElementById('btn-add-dept');

    if (!name || !code) {
      showManageAlert('Department name and code are required.', 'error');
      return;
    }

    setLoading(btn, true, 'Adding…');
    try {
      const res = await Departments.create({ name, code });
      const dept = res.department || {};
      showManageAlert(`✅ Department "${dept.name}" (${dept.code}) created successfully.`, 'success');
      form.reset();
      // Refresh the department dropdown in the course form
      await loadDepartmentsIntoForm();
    } catch (err) {
      showManageAlert(err.message || 'Failed to create department.', 'error');
    } finally {
      setLoading(btn, false, 'Add Department');
    }
  });
}

/** Wire the Add-Course form. */
function setupAddCourseForm() {
  const form = document.getElementById('form-add-course');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearManageAlert();

    const name          = document.getElementById('course-name').value.trim();
    const code          = document.getElementById('course-code').value.trim();
    const department_id = document.getElementById('course-dept').value;
    const credit_hours  = parseInt(document.getElementById('course-credits').value, 10) || 3;
    const description   = document.getElementById('course-desc').value.trim();
    const btn           = document.getElementById('btn-add-course');

    if (!name || !code || !department_id) {
      showManageAlert('Course name, code, and department are all required.', 'error');
      return;
    }

    // Capture the selected department name before the form resets.
    const deptSel = document.getElementById('course-dept');
    const deptName = deptSel?.options[deptSel.selectedIndex]?.text || '—';

    setLoading(btn, true, 'Adding…');
    try {
      const res = await Courses.create({ name, code, department_id, credit_hours, description: description || undefined });
      const course = res.course || {};
      showManageAlert(`✅ Course "${course.name}" (${course.code}) created successfully.`, 'success');
      form.reset();

      // If the new course has no offering yet it won't appear in the byCourse API
      // results (which only join course_offerings). Append a zero-stat placeholder
      // row so it shows up in the By Course table immediately.
      const alreadyListed = allCourseData.some(
        c => (c.course_code || c.code || '').toUpperCase() === (course.code || '').toUpperCase()
      );
      if (!alreadyListed && course.name) {
        allCourseData = [
          ...allCourseData,
          {
            course_code:       course.code,
            course_name:       course.name,
            department_name:   deptName,
            instructor_name:   '—',
            avg_rating:        null,
            total_evaluations: 0,
          },
        ];
        renderCourseTable(allCourseData);
      }

      // Refresh the offering form's course dropdown so the new course is selectable.
      loadOfferingDropdowns();

    } catch (err) {
      showManageAlert(err.message || 'Failed to create course.', 'error');
    } finally {
      setLoading(btn, false, 'Add Course');
    }
  });
}

/** Populate the course and semester dropdowns inside the Add-Offering form. */
async function loadOfferingDropdowns() {
  const courseSel   = document.getElementById('offering-course');
  const semesterSel = document.getElementById('offering-semester');
  if (!courseSel || !semesterSel) return;

  try {
    const [coursesRes, semestersRes] = await Promise.all([
      Courses.list(),
      Courses.semesters(),
    ]);

    const courses   = coursesRes.courses   || [];
    const semesters = semestersRes.semesters || [];

    // Courses
    while (courseSel.options.length > 1) courseSel.remove(1);
    courses.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.code} — ${c.name}`;
      courseSel.appendChild(opt);
    });

    // Semesters
    while (semesterSel.options.length > 1) semesterSel.remove(1);
    semesters.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = `${s.name}${s.is_active ? ' (active)' : ''}`;
      // Pre-select the active semester for convenience
      if (s.is_active) opt.selected = true;
      semesterSel.appendChild(opt);
    });
  } catch (err) {
    showManageAlert('Could not load courses/semesters for offering form: ' + err.message, 'error');
  }
}

/** Wire the Add-Course-Offering form. */
function setupAddOfferingForm() {
  const form = document.getElementById('form-add-offering');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearManageAlert();

    const course_id       = document.getElementById('offering-course').value;
    const semester_id     = document.getElementById('offering-semester').value;
    const instructor_name = document.getElementById('offering-instructor').value.trim();
    const section         = document.getElementById('offering-section').value.trim();
    const max_students    = parseInt(document.getElementById('offering-max').value, 10) || 40;
    const btn             = document.getElementById('btn-add-offering');

    if (!course_id || !semester_id || !instructor_name) {
      showManageAlert('Course, semester, and instructor name are all required.', 'error');
      return;
    }

    setLoading(btn, true, 'Adding…');
    try {
      const res = await Courses.createOffering({
        course_id,
        semester_id,
        instructor_name,
        section: section || undefined,
        max_students,
      });
      const offering = res.offering || {};
      // Capture the course name before form.reset() wipes the select
      const courseSel  = document.getElementById('offering-course');
      const courseName = courseSel.options[courseSel.selectedIndex]?.text || '';
      showManageAlert(`✅ Offering for "${courseName}" added successfully.`, 'success');
      form.reset();
      document.getElementById('offering-max').value = '40';
      // Reload offering dropdowns (re-selects the active semester) and refresh
      // the by-course dashboard table and the Evaluations offering dropdown.
      loadOfferingDropdowns();
      const byCourseRes = await Dashboard.byCourse();
      const raw = byCourseRes.courses || byCourseRes.data?.courses || [];
      if (raw.length > 0) {
        allCourseData = raw;
        renderCourseTable(allCourseData);
        populateOfferingDropdown();
      }
    } catch (err) {
      showManageAlert(err.message || 'Failed to create offering.', 'error');
    } finally {
      setLoading(btn, false, 'Add Offering');
    }
  });
}

/** Wire the Add-Criterion form. */
function setupAddCriterionForm() {
  const form = document.getElementById('form-add-criterion');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearManageAlert();

    const category = document.getElementById('crit-category').value.trim();
    const question = document.getElementById('crit-question').value.trim();
    const weight   = parseFloat(document.getElementById('crit-weight').value) || 1.0;
    const btn      = document.getElementById('btn-add-criterion');

    if (!category || !question) {
      showManageAlert('Category and question are required.', 'error');
      return;
    }

    setLoading(btn, true, 'Adding…');
    try {
      const res = await Evaluations.addCriterion({ category, question, weight });
      const crit = res.criterion || {};
      showManageAlert(`✅ Criterion "${crit.question}" added under "${crit.category}".`, 'success');
      form.reset();
      document.getElementById('crit-weight').value = '1.0';
    } catch (err) {
      showManageAlert(err.message || 'Failed to create criterion.', 'error');
    } finally {
      setLoading(btn, false, 'Add Criterion');
    }
  });
}

/** Alert helpers scoped to the Manage section. */
function showManageAlert(message, type = 'error') {
  const el = document.getElementById('manage-alert');
  if (!el) return;
  el.className = `alert alert-${type === 'error' ? 'error' : 'success'}`;
  el.innerHTML = `<span class="alert-icon">${type === 'error' ? '⚠️' : '✅'}</span><span>${message}</span>`;
  el.classList.remove('hidden');
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function clearManageAlert() {
  const el = document.getElementById('manage-alert');
  if (el) el.classList.add('hidden');
}

/** Button loading helper (reusable across forms). */
function setLoading(btn, isLoading, label) {
  if (!btn) return;
  if (isLoading) {
    btn.disabled = true;
    btn.dataset.originalText = btn.textContent;
    btn.innerHTML = `<span class="spinner"></span> ${label}`;
  } else {
    btn.disabled = false;
    btn.textContent = btn.dataset.originalText || label;
  }
}

/* Bootstrap manage section when sidebar item is clicked.
   Called once per page load — guard with a flag.           */
let _manageInitialised = false;

function initManageSection() {
  if (_manageInitialised) return;
  _manageInitialised = true;
  loadDepartmentsIntoForm();
  loadOfferingDropdowns();
  setupAddDepartmentForm();
  setupAddCourseForm();
  setupAddOfferingForm();
  setupAddCriterionForm();
  setupEnrollModal();
}

/* ── Populate the Evaluations tab offering dropdown ── */
function populateOfferingDropdown() {
  const sel = document.getElementById('eval-offering-select');
  if (!sel) return;

  /* Clear existing options beyond the first placeholder */
  while (sel.options.length > 1) sel.remove(1);

  allCourseData.forEach(c => {
    const id = c.offering_id ?? c.offeringId;
    if (!id) return;
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = `${c.course_code || c.code || '?'} — ${c.course_name || c.name || 'Course'}`;
    sel.appendChild(opt);
  });
}

/* ── Populate the Enroll Modal offering dropdown — fetched fresh from the API ── */
async function populateEnrollOfferingDropdown() {
  const sel = document.getElementById('enroll-offering-select');
  if (!sel) return;

  // Reset to placeholder only while loading
  while (sel.options.length > 1) sel.remove(1);
  sel.disabled = true;

  const loadingOpt = document.createElement('option');
  loadingOpt.value = '';
  loadingOpt.textContent = 'Loading offerings…';
  loadingOpt.id = 'enroll-offering-loading-opt';
  sel.appendChild(loadingOpt);

  try {
    const res = await Courses.allOfferings();
    const offerings = res.offerings || (Array.isArray(res) ? res : []);

    // Remove loading placeholder
    const lo = document.getElementById('enroll-offering-loading-opt');
    if (lo) lo.remove();

    if (offerings.length === 0) {
      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.disabled = true;
      emptyOpt.textContent = 'No course offerings found.';
      sel.appendChild(emptyOpt);
    } else {
      offerings.forEach(o => {
        const opt = document.createElement('option');
        opt.value = o.offering_id;          // always a UUID from co.id
        const semester = o.semester_name
          ? ` (${o.semester_name}${o.year ? ' ' + o.year : ''})`
          : '';
        const active = o.is_active ? '' : ' [inactive]';
        opt.textContent =
          `${o.course_code} — ${o.course_name}${semester}${active}`;
        sel.appendChild(opt);
      });
    }
  } catch (err) {
    const lo = document.getElementById('enroll-offering-loading-opt');
    if (lo) lo.remove();
    showEnrollAlert('Could not load course offerings: ' + err.message, 'error');
  } finally {
    sel.disabled = false;
  }
}

/* ============================================================
   Enroll Student Modal
   ============================================================ */

/** All students fetched once per modal session. */
let _allStudents = [];

function setupEnrollModal() {
  const modal        = document.getElementById('enroll-modal');
  const openBtn      = document.getElementById('btn-open-enroll-modal');
  const closeBtn     = document.getElementById('enroll-modal-close');
  const cancelBtn    = document.getElementById('enroll-cancel-btn');
  const confirmBtn   = document.getElementById('enroll-confirm-btn');
  const searchInput  = document.getElementById('enroll-student-search');
  const studentList  = document.getElementById('enroll-student-list');

  if (!modal || !openBtn) return;

  async function openModal() {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    // Fetch offerings and students in parallel; both are async
    populateEnrollOfferingDropdown();
    fetchStudentsForModal();
  }

  function closeModal() {
    modal.classList.add('hidden');
    document.body.style.overflow = '';
    clearEnrollAlert();
  }

  openBtn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  cancelBtn.addEventListener('click', closeModal);

  // Close on backdrop click (outside the modal box)
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
  });

  // Real-time student filter
  searchInput.addEventListener('input', () => {
    renderStudentList(_allStudents, searchInput.value.trim());
  });

  // Confirm enrollment
  confirmBtn.addEventListener('click', async () => {
    const offering_id = document.getElementById('enroll-offering-select').value;
    const student_id  = studentList.value;

    if (!offering_id) {
      showEnrollAlert('Please select a course offering.', 'error');
      return;
    }
    if (!student_id) {
      showEnrollAlert('Please select a student from the list.', 'error');
      return;
    }

    setLoading(confirmBtn, true, 'Enrolling…');
    clearEnrollAlert();
    try {
      await Courses.enrollStudent({ offering_id, student_id });
      showEnrollAlert('✅ Student enrolled successfully.', 'success');
      // Auto-close after a short delay
      setTimeout(closeModal, 1600);
    } catch (err) {
      showEnrollAlert(err.message || 'Enrollment failed. Please try again.', 'error');
    } finally {
      setLoading(confirmBtn, false, 'Confirm Enrollment');
    }
  });
}

async function fetchStudentsForModal() {
  const loadingEl  = document.getElementById('enroll-student-loading');
  const studentList = document.getElementById('enroll-student-list');
  if (!studentList) return;

  loadingEl.style.display = 'flex';
  studentList.style.display = 'none';

  try {
    const res = await Users.getStudents();
    _allStudents = res.students || res.data || (Array.isArray(res) ? res : []);
    renderStudentList(_allStudents, '');
  } catch (err) {
    showEnrollAlert('Could not load students: ' + err.message, 'error');
    _allStudents = [];
    renderStudentList([], '');
  } finally {
    loadingEl.style.display = 'none';
    studentList.style.display = '';
  }
}

function renderStudentList(students, query) {
  const list = document.getElementById('enroll-student-list');
  if (!list) return;

  const q = query.toLowerCase();
  const filtered = q
    ? students.filter(s =>
        (s.full_name   || '').toLowerCase().includes(q) ||
        (s.student_id  || '').toLowerCase().includes(q) ||
        (s.email       || '').toLowerCase().includes(q)
      )
    : students;

  list.innerHTML = '';

  if (filtered.length === 0) {
    const opt = document.createElement('option');
    opt.disabled = true;
    opt.textContent = q ? 'No students match your search.' : 'No students available.';
    list.appendChild(opt);
    return;
  }

  filtered.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s.id;
    const label = s.student_id ? `[${s.student_id}] ${s.full_name}` : s.full_name;
    opt.textContent = label + (s.email ? ` — ${s.email}` : '');
    list.appendChild(opt);
  });
}

function showEnrollAlert(message, type = 'error') {
  const el = document.getElementById('enroll-alert');
  if (!el) return;
  el.className = `alert alert-${type === 'error' ? 'error' : 'success'}`;
  el.innerHTML = `<span class="alert-icon">${type === 'error' ? '⚠️' : '✅'}</span><span>${message}</span>`;
  el.classList.remove('hidden');
}

function clearEnrollAlert() {
  const el = document.getElementById('enroll-alert');
  if (el) el.classList.add('hidden');
}
