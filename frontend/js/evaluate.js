/* ============================================================
   evaluate.js — Evaluation form logic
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

  /* ── Parse URL params ── */
  const params     = new URLSearchParams(window.location.search);
  const offeringId = params.get('offering_id');
  const courseName = decodeURIComponent(params.get('course_name') || 'Course Evaluation');

  if (!offeringId) {
    showAlert('eval-alert', 'No course offering specified. Please return to the dashboard.', 'error');
    return;
  }

  /* ── Populate header ── */
  document.getElementById('eval-course-name').textContent = courseName;
  document.title = `Evaluate — ${courseName}`;

  /* ── Navbar ── */
  const navName = document.getElementById('nav-user-name');
  if (navName) navName.textContent = user.full_name || user.email;

  document.getElementById('logout-btn')?.addEventListener('click', logout);

  /* ── Fetch criteria ── */
  try {
    const res      = await Evaluations.getCriteria();
    // Backend returns { criteria: [...] }; fall back to array for safety
    const criteria = res.criteria || res.data || (Array.isArray(res) ? res : []);

    if (criteria.length === 0) {
      showAlert('eval-alert', 'No evaluation criteria found. Please contact your administrator.', 'error');
      hideLoading();
      return;
    }

    renderCriteriaForm(criteria, offeringId);
    hideLoading();
  } catch (err) {
    hideLoading();
    showAlert('eval-alert', err.message || 'Failed to load evaluation form.', 'error');
  }
});

/* ── Render criteria grouped by category ── */
function renderCriteriaForm(criteria, offeringId) {
  const form = document.getElementById('eval-form');
  const container = document.getElementById('criteria-container');
  container.innerHTML = '';

  /* Group by category */
  const groups = {};
  criteria.forEach(c => {
    const cat = c.category || 'General';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(c);
  });

  let criterionIndex = 0;
  Object.entries(groups).forEach(([category, items]) => {
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'criteria-fieldset';

    const legend = document.createElement('legend');
    legend.textContent = category;
    fieldset.appendChild(legend);

    items.forEach(criterion => {
      const id = `criterion_${criterion.id}`;
      criterionIndex++;

      const itemDiv = document.createElement('div');
      itemDiv.className = 'criterion-item';
      itemDiv.innerHTML = `
        <p class="criterion-question">
          <span style="color:var(--muted);font-size:.82rem;font-weight:700;margin-right:.4rem">${criterionIndex}.</span>
          ${escHtml(criterion.question || criterion.name)}
        </p>
        <div class="star-rating-wrapper">
          <div class="star-rating" role="radiogroup" aria-label="${escHtml(criterion.question || criterion.name)}">
            <input type="radio" name="${id}" id="${id}_5" value="5" required />
            <label for="${id}_5" title="Excellent (5)">★</label>
            <input type="radio" name="${id}" id="${id}_4" value="4" />
            <label for="${id}_4" title="Good (4)">★</label>
            <input type="radio" name="${id}" id="${id}_3" value="3" />
            <label for="${id}_3" title="Average (3)">★</label>
            <input type="radio" name="${id}" id="${id}_2" value="2" />
            <label for="${id}_2" title="Below Average (2)">★</label>
            <input type="radio" name="${id}" id="${id}_1" value="1" />
            <label for="${id}_1" title="Poor (1)">★</label>
          </div>
          <span class="rating-label" id="${id}_display">Click to rate</span>
        </div>
      `;
      fieldset.appendChild(itemDiv);

      /* Live label update */
      const labels = ['', 'Poor', 'Below Average', 'Average', 'Good', 'Excellent'];
      itemDiv.querySelectorAll(`input[name="${id}"]`).forEach(radio => {
        radio.addEventListener('change', () => {
          const display = document.getElementById(`${id}_display`);
          if (display) display.textContent = `${radio.value} — ${labels[radio.value]}`;
        });
      });
    });

    container.appendChild(fieldset);
  });

  /* Store criteria IDs for form collection */
  form.dataset.criteriaIds = criteria.map(c => c.id).join(',');
  form.dataset.offeringId  = offeringId;

  /* Reveal form, hide skeleton */
  document.getElementById('form-wrapper').style.display = 'block';

  /* ── Submit handler ── */
  form.addEventListener('submit', handleSubmit);
}

/* ── Handle form submission ── */
async function handleSubmit(e) {
  e.preventDefault();

  const form       = e.target;
  const offeringId = form.dataset.offeringId;
  const criteriaIds = form.dataset.criteriaIds.split(',').filter(Boolean);
  const isAnonymous = document.getElementById('anonymous-toggle').checked;
  const comment     = document.getElementById('overall-comment').value.trim();

  /* Validate all criteria answered */
  const unanswered = [];
  const ratings    = [];

  criteriaIds.forEach(id => {
    const selected = form.querySelector(`input[name="criterion_${id}"]:checked`);
    if (!selected) {
      unanswered.push(id);
    } else {
      // criterion_id must be a UUID string, not an integer — keep as string
      ratings.push({ criterion_id: id, rating: parseInt(selected.value, 10) });
    }
  });

  if (unanswered.length > 0) {
    showAlert('eval-alert', `Please answer all questions. ${unanswered.length} question(s) left unanswered.`, 'error');
    /* Highlight the first unanswered question */
    const firstMissing = form.querySelector(`input[name="criterion_${unanswered[0]}"]`);
    if (firstMissing) firstMissing.closest('.criterion-item')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const payload = {
    offering_id: parseInt(offeringId, 10),
    is_anonymous: isAnonymous,
    ratings,
    comment: comment || undefined,
  };

  const submitBtn = document.getElementById('submit-btn');
  setLoading(submitBtn, true);

  try {
    await Evaluations.submit(payload);
    showSuccessScreen();
  } catch (err) {
    showAlert('eval-alert', err.message || 'Submission failed. Please try again.', 'error');
    setLoading(submitBtn, false);
  }
}

/* ── Success screen ── */
function showSuccessScreen() {
  document.getElementById('form-wrapper').style.display   = 'none';
  document.getElementById('success-screen').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Helpers ── */
function hideLoading() {
  const el = document.getElementById('form-loading');
  if (el) el.style.display = 'none';
}

function showAlert(id, message, type = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type === 'error' ? 'error' : 'success'}`;
  el.innerHTML = `<span class="alert-icon">${type === 'error' ? '⚠️' : '✅'}</span><span>${message}</span>`;
  el.classList.remove('hidden');
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function setLoading(btn, isLoading) {
  if (!btn) return;
  if (isLoading) {
    btn.disabled = true;
    btn.dataset.originalText = btn.innerHTML;
    btn.innerHTML = '<span class="spinner"></span> Submitting…';
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.originalText || 'Submit Evaluation';
  }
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
