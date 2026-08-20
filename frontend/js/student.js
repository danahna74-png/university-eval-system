/* ============================================================
   student.js — Student dashboard logic
   ============================================================ */

document.addEventListener('DOMContentLoaded', async () => {

  /* ── Auth guard ── */
  const token = getToken();
  const user  = getUser();

  if (!token || !user) {
    window.location.href = '/index.html';
    return;
  }

  if (user.role !== 'student') {
    window.location.href = '/admin/dashboard.html';
    return;
  }

  /* ── Populate navbar ── */
  const navName = document.getElementById('nav-user-name');
  if (navName) navName.textContent = user.full_name || user.email;

  /* ── Welcome message ── */
  const welcomeEl = document.getElementById('welcome-msg');
  if (welcomeEl) {
    const firstName = (user.full_name || '').split(' ')[0] || 'Student';
    welcomeEl.textContent = `Welcome back, ${firstName}! 👋`;
  }

  /* ── Logout ── */
  document.getElementById('logout-btn')?.addEventListener('click', logout);

  /* ── Fetch data ── */
  try {
    const [coursesRes, evaluationsRes] = await Promise.all([
      Courses.myCourses(),
      Evaluations.myEvaluations(),
    ]);

    // GET /courses/my-courses returns { offerings: [...] }
    // GET /evaluations/my returns { evaluations: [...] }
    const rawCourses     = coursesRes.offerings   || coursesRes.data    || coursesRes;
    const rawEvaluations = evaluationsRes.evaluations || evaluationsRes.data || evaluationsRes;

    const courses     = Array.isArray(rawCourses)     ? rawCourses     : [];
    const evaluations = Array.isArray(rawEvaluations) ? rawEvaluations : [];
    


    renderDashboard(courses, evaluations);
  } catch (err) {
    showMainAlert(err.message || 'Failed to load data. Please try again.', 'error');
    hideLoading();
  }
});

/* ── Render the full dashboard ── */
function renderDashboard(courses, evaluations) {
  hideLoading();

  /* Build a Set of offering_ids that have been evaluated */
  const evaluatedOfferingIds = new Set(
    evaluations.map(ev => String(ev.offering_id ?? ev.offeringId ?? ev.id))
  );

  /* Stats */
  const enrolled  = courses.length;
  const submitted = evaluations.length;
  const pending   = Math.max(0, enrolled - submitted);

  setStatValue('stat-enrolled',  enrolled);
  setStatValue('stat-submitted', submitted);
  setStatValue('stat-pending',   pending);

  if (courses.length === 0) {
    document.getElementById('courses-empty').style.display = 'block';
    return;
  }

  /* Render table */
  const tbody = document.getElementById('courses-tbody');
  tbody.innerHTML = '';

  courses.forEach(course => {
    const offeringId = String(
      course.offering_id ?? course.offeringId ?? course.id
    );
    const isSubmitted = evaluatedOfferingIds.has(offeringId);

    const courseCode   = course.course_code   || course.code        || '—';
    const courseName   = course.course_name   || course.name        || '—';
    const instructor   = course.instructor_name || course.instructor || '—';
    const section      = course.section       || course.section_no  || '—';
    const semester     = course.semester       || '—';

    const statusBadge = isSubmitted
      ? '<span class="badge badge-success">✓ Submitted</span>'
      : '<span class="badge badge-warning">⏳ Pending</span>';

    const actionCell = isSubmitted
      ? '<span class="btn btn-ghost btn-sm" style="cursor:default;opacity:.5">Submitted</span>'
      : `<button
           class="btn btn-primary btn-sm"
           onclick="goToEvaluate('${offeringId}', '${encodeURIComponent(courseName)}')"
         >Evaluate</button>`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><code style="font-size:.82rem;background:#f1f5f9;padding:.15rem .4rem;border-radius:4px">${escHtml(courseCode)}</code></td>
      <td><strong>${escHtml(courseName)}</strong></td>
      <td>${escHtml(instructor)}</td>
      <td>${escHtml(section)}</td>
      <td>${escHtml(semester)}</td>
      <td>${statusBadge}</td>
      <td>${actionCell}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById('courses-table-wrapper').style.display = 'block';
}

/* ── Navigate to evaluate page ── */
function goToEvaluate(offeringId, encodedCourseName) {
  window.location.href = `evaluate.html?offering_id=${offeringId}&course_name=${encodedCourseName}`;
}

/* ── Helpers ── */

function hideLoading() {
  const el = document.getElementById('courses-loading');
  if (el) el.style.display = 'none';
}

function setStatValue(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function showMainAlert(message, type = 'error') {
  hideLoading();
  const el = document.getElementById('main-alert');
  if (!el) return;
  el.className = `alert alert-${type === 'error' ? 'error' : 'success'}`;
  el.innerHTML = `<span class="alert-icon">${type === 'error' ? '⚠️' : '✅'}</span><span>${message}</span>`;
  el.classList.remove('hidden');
}

function escHtml(str) {
  if (str === null || str === undefined) return '—';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
