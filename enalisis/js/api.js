/* ============================================================
   Enalisis — Frontend API Client  (js/api.js)
   Connects to Cloudflare Worker backend.
   TDD §4, §16, §17, §18 compliant.

   ============================================================ */

const hostname = window.location.hostname;
const isLocalHost = ['localhost', '127.0.0.1'].includes(hostname);
const isStagingHost = hostname === 'enalisis-frontend-staging.pages.dev'
  || hostname.endsWith('.enalisis-frontend-staging.pages.dev');
const API_BASE = isLocalHost
  ? `http://${window.location.hostname}:8787/api`
  : isStagingHost
    ? 'https://enalisis-api-staging.dpsharma.workers.dev/api'
    : 'https://enalisis-api.enalisis.workers.dev/api';
function getEmployee()  { try { return JSON.parse(sessionStorage.getItem('ena_emp')); } catch { return null; } }
function setEmployee(e) { sessionStorage.setItem('ena_emp', JSON.stringify(e)); }
function clearSession() { sessionStorage.removeItem('ena_emp'); }

// ── Core fetch wrapper ────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };

  // Don't set Content-Type for FormData (browser sets it with boundary)
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',   // send HttpOnly cookie on every request
  });

  // Empty body (204, DELETE etc.)
  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({ error: 'Invalid server response' }));

  if (!response.ok) {
    const e = new Error(data.error || `Request failed: ${response.status}`);
    e.status = response.status;
    e.data   = data;
    throw e;
  }
  return data;
}

// ── Public API ────────────────────────────────────────────────
export const API = {

  // Site settings
  getSettings: (key)   => apiFetch(`/settings${key ? '?key='+encodeURIComponent(key) : ''}`),

  // Hero
  getHeroImage: (page) => apiFetch(`/hero?page=${page}`),

  // Services
  getServices: (category) => apiFetch(`/services${category ? '?category='+encodeURIComponent(category) : ''}`),
  getService:  (slug)  => apiFetch(`/services/${slug}`),

  // Products
  getProducts: ()      => apiFetch('/products'),
  getProduct:  (slug)  => apiFetch(`/products/${slug}`),

  // Android app store
  getApps: ()     => apiFetch('/apps'),
  getApp: (slug) => apiFetch(`/apps/${encodeURIComponent(slug)}`),

  // Newsletters
  getNewsletters: (tag, page) => apiFetch(
    `/newsletters?${tag && tag !== 'all' ? 'tag='+encodeURIComponent(tag)+'&' : ''}page=${page||1}`
  ),
  getNewsletter: (issue) => apiFetch(`/newsletters/${issue}`),

  // Research, press, and events
  getPublications: (type) => apiFetch(`/publications${type ? '?type='+encodeURIComponent(type) : ''}`),
  getPublication: (slug, type) => apiFetch(
    `/publications/${encodeURIComponent(slug)}${type ? '?type='+encodeURIComponent(type) : ''}`
  ),

  // Jobs
  getJobs: (type, dept) => {
    const p = [];
    if (type && type !== 'all') p.push('type=' + type);
    if (dept && dept !== 'all') p.push('department=' + dept);
    return apiFetch('/jobs' + (p.length ? '?' + p.join('&') : ''));
  },
  getJob: (id)          => apiFetch(`/jobs/${id}`),

  // Forms
  subscribe: (email, turnstileToken) => apiFetch('/subscribe', {
    method: 'POST',
    body: JSON.stringify({ email, cf_turnstile_response: turnstileToken || '' }),
  }),
  applyJob: (data) => apiFetch('/apply', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  // ── Employee portal ─────────────────────────────────────────
  login: async (employee_id, password) => {
    const data = await apiFetch('/employee/login', {
      method: 'POST',
      body: JSON.stringify({ employee_id, password }),
    });
    if (data?.employee) setEmployee(data.employee);
    return data;
  },
  logout: async () => {
    await apiFetch('/employee/logout', { method: 'POST' }).catch(() => {});
    clearSession();
  },
  getLeadershipProfile: () => apiFetch('/leadership/profile'),
  isLoggedIn:      () => !!getEmployee(),
  currentEmployee: () => getEmployee(),

  getTeam:       ()              => apiFetch('/employee/team'),
  getMessages:   (recipientId)   => apiFetch(`/employee/chat?recipient_id=${recipientId}`),
  sendMessage:   (recipient_id, message) => apiFetch('/employee/chat', {
    method: 'POST',
    body: JSON.stringify({ recipient_id, message }),
  }),

  getDocuments:    ()     => apiFetch('/employee/documents'),
  uploadDocument:  (file) => {
    const form = new FormData();
    form.append('file', file);
    return apiFetch('/employee/documents', { method: 'POST', body: form });
  },
  downloadDocument: (id) => `${API_BASE}/employee/documents/${id}/download`,
  deleteDocument:  (id)  => apiFetch(`/employee/documents/${id}`, { method: 'DELETE' }),
};

export { getEmployee, clearSession };
