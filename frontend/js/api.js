/* ============================================================
   api.js — Central API helper for University Eval System
   ============================================================ */

const API_BASE = 'http://localhost:5001/api/v1';

// Resolve the root path of the frontend regardless of whether the page is
// served over HTTP or opened directly as a file:// URL.
function _rootPath() {
  const loc = window.location;
  if (loc.protocol === 'file:') {
    // Walk up from the current file until we reach the directory that contains
    // index.html (i.e. the frontend root).
    const parts = loc.pathname.replace(/\\/g, '/').split('/');
    // Remove filename, then any sub-directories (admin/, student/) to get root.
    parts.pop(); // remove current filename
    // If we're inside a sub-directory, go one level further up.
    const knownSubDirs = ['admin', 'student'];
    if (knownSubDirs.includes(parts[parts.length - 1])) parts.pop();
    return 'file:///' + parts.join('/').replace(/^\/+/, '') + '/index.html';
  }
  return '/index.html';
}

/* ── Token / User storage ── */
function getToken() { return localStorage.getItem('token'); }
function setToken(t) { localStorage.setItem('token', t); }
function getUser()  { return JSON.parse(localStorage.getItem('user') || 'null'); }
function setUser(u) { localStorage.setItem('user', JSON.stringify(u)); }

function logout() {
  localStorage.clear();
  window.location.href = _rootPath();
}

/* ── Generic fetch wrapper ── */
async function apiCall(method, path, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const opts = { method, headers, mode: 'cors' };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(API_BASE + path, opts);
  const data = await res.json();

  if (!res.ok) {
    // Backend sends errors as { error: "..." }, { message: "..." },
    // or { errors: [{msg:"..."},...] } from express-validator.
    let message = data.error || data.message;
    if (!message && Array.isArray(data.errors) && data.errors.length > 0) {
      message = data.errors.map((e) => e.msg).join(' ');
    }
    throw new Error(message || 'Request failed');
  }

  return data;
}

/* ── Auth APIs ── */
const Auth = {
  login:    (email, password) => apiCall('POST', '/auth/login', { email, password }),
  register: (payload)         => apiCall('POST', '/auth/register', payload),
  me:       ()                => apiCall('GET',  '/auth/me'),
};

/* ── Course APIs ── */
const Courses = {
  myCourses:      ()        => apiCall('GET',  '/courses/my-courses'),
  list:           ()        => apiCall('GET',  '/courses'),
  semesters:      ()        => apiCall('GET',  '/courses/semesters'),
  offerings:      (id)      => apiCall('GET',  `/courses/${id}/offerings`),
  allOfferings:   ()        => apiCall('GET',  '/courses/all-offerings'),
  create:         (payload) => apiCall('POST', '/courses', payload),
  createOffering: (payload) => apiCall('POST', '/courses/offerings', payload),
  enrollStudent:  (payload) => apiCall('POST', '/courses/enroll', payload),
};

/* ── User APIs ── */
const Users = {
  getStudents: () => apiCall('GET', '/courses/students'),
};

/* ── Department APIs ── */
const Departments = {
  list:   ()        => apiCall('GET',  '/departments'),
  create: (payload) => apiCall('POST', '/departments', payload),
};

/* ── Evaluation APIs ── */
const Evaluations = {
  getCriteria:   ()        => apiCall('GET',  '/evaluations/criteria'),
  submit:        (payload) => apiCall('POST', '/evaluations', payload),
  myEvaluations: ()        => apiCall('GET',  '/evaluations/my'),
  addCriterion:  (payload) => apiCall('POST', '/evaluations/criteria', payload),
};

/* ── Dashboard APIs (admin) ── */
const Dashboard = {
  overview:            ()   => apiCall('GET', '/dashboard/stats/overview'),
  byCourse:            ()   => apiCall('GET', '/dashboard/stats/by-course'),
  byDepartment:        ()   => apiCall('GET', '/dashboard/stats/by-department'),
  byCriterion:         ()   => apiCall('GET', '/dashboard/stats/by-criterion'),
  offeringEvaluations: (id) => apiCall('GET', `/dashboard/evaluations/${id}`),
};
