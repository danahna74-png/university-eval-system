/* ============================================================
   auth.js — Login / Register page logic
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ── Redirect if already logged in ── */
  const existingToken = getToken();
  const existingUser  = getUser();
  if (existingToken && existingUser) {
    redirectByRole(existingUser.role);
  }

  /* ── Tab switching ── */
  const tabBtns  = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      tabBtns.forEach(b  => b.classList.toggle('active',  b.dataset.tab === target));
      tabPanes.forEach(p => p.classList.toggle('active', p.id === target));
      clearAlerts();
    });
  });

  /* ── Role-dependent student_id field ── */
  const roleSelect   = document.getElementById('reg-role');
  const studentIdRow = document.getElementById('student-id-row');

  if (roleSelect) {
    roleSelect.addEventListener('change', () => {
      studentIdRow.style.display =
        roleSelect.value === 'student' ? 'block' : 'none';
    });
  }

  /* ── Login form ── */
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlerts();

      const email    = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      const submitBtn = loginForm.querySelector('button[type="submit"]');

      if (!email || !password) {
        showAlert('login-alert', 'Please enter your email and password.', 'error');
        return;
      }

      setLoading(submitBtn, true);
      try {
        const res = await Auth.login(email, password);
        setToken(res.token);
        setUser(res.user);
        redirectByRole(res.user.role);
      } catch (err) {
        showAlert('login-alert', err.message || 'Login failed. Please check your credentials.', 'error');
      } finally {
        setLoading(submitBtn, false);
      }
    });
  }

  /* ── Register form ── */
  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlerts();

      const full_name  = document.getElementById('reg-name').value.trim();
      const email      = document.getElementById('reg-email').value.trim();
      const password   = document.getElementById('reg-password').value;
      const role       = document.getElementById('reg-role').value;
      const student_id = document.getElementById('reg-student-id').value.trim();
      const submitBtn  = registerForm.querySelector('button[type="submit"]');

      if (!full_name || !email || !password || !role) {
        showAlert('register-alert', 'Please fill in all required fields.', 'error');
        return;
      }

      if (password.length < 8) {
        showAlert('register-alert', 'Password must be at least 8 characters.', 'error');
        return;
      }

      if (role === 'student' && !student_id) {
        showAlert('register-alert', 'Student ID is required for students.', 'error');
        return;
      }

      const payload = { full_name, email, password, role };
      if (role === 'student') payload.student_id = student_id;

      setLoading(submitBtn, true);
      try {
        const res = await Auth.register(payload);
        setToken(res.token);
        setUser(res.user);
        redirectByRole(res.user.role);
      } catch (err) {
        showAlert('register-alert', err.message || 'Registration failed. Please try again.', 'error');
      } finally {
        setLoading(submitBtn, false);
      }
    });
  }
});

/* ── Helpers ── */

function redirectByRole(role) {
  if (role === 'admin') {
    window.location.href = 'admin/dashboard.html';
  } else {
    window.location.href = 'student/dashboard.html';
  }
}

function showAlert(id, message, type = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type === 'error' ? 'error' : 'success'}`;
  el.innerHTML = `<span class="alert-icon">${type === 'error' ? '⚠️' : '✅'}</span><span>${message}</span>`;
  el.classList.remove('hidden');
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function clearAlerts() {
  document.querySelectorAll('.alert').forEach(el => el.classList.add('hidden'));
}

function setLoading(btn, isLoading) {
  if (!btn) return;
  if (isLoading) {
    btn.disabled = true;
    btn.dataset.originalText = btn.innerHTML;
    btn.innerHTML = '<span class="spinner"></span> Please wait…';
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.originalText || btn.innerHTML;
  }
}
