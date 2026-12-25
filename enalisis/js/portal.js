/* ============================================================
   Enalisis — Employee Portal  (js/portal.js)
   Full API-driven: login, chat (polled), document upload/download
   TDD §16, §18 — JWT in HttpOnly cookie, no token in JS
   ============================================================ */

import { API } from './api.js';

let activeRecipientId = null;
let activeRecipientName = '';
let pollTimer = null;
let lastMsgCount = 0;

// ── Login ─────────────────────────────────────────────────────
async function doLogin() {
  const btn  = document.getElementById('login-btn');
  const errEl = document.getElementById('login-err');
  const empId = document.getElementById('emp-id').value.trim().toUpperCase();
  const pass  = document.getElementById('emp-code').value;

  errEl.classList.remove('show');
  if (!empId || !pass) { errEl.classList.add('show'); return; }

  if (btn) { btn.disabled = true; btn.textContent = 'Signing in...'; }
  try {
    await API.login(empId, pass);
    showDashboard();
  } catch (e) {
    errEl.classList.add('show');
    errEl.textContent = e.status === 401
      ? 'Invalid employee ID or password.'
      : (e.data?.error || 'Sign-in failed. Please try again.');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Sign In'; }
  }
}

async function doLogout() {
  stopPolling();
  await API.logout();
  document.getElementById('portal-login').style.display = 'flex';
  document.getElementById('portal-dashboard').classList.remove('visible');
  document.getElementById('emp-id').value   = '';
  document.getElementById('emp-code').value = '';
}

function showDashboard() {
  const emp = API.currentEmployee();
  if (!emp) return;
  document.getElementById('portal-login').style.display = 'none';
  document.getElementById('portal-dashboard').classList.add('visible');
  document.getElementById('sidebar-name').textContent   = emp.full_name;
  document.getElementById('sidebar-avatar').textContent = emp.initials;
  initChatSidebar();
  loadDocuments();
}

// ── Panel switching ────────────────────────────────────────────
function showPortalPanel(p) {
  document.querySelectorAll('.portal-panel').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.sidebar-nav a').forEach(el => el.classList.remove('active'));
  document.getElementById('panel-' + p).classList.add('active');
  document.getElementById('pnav-' + p)?.classList.add('active');
  if (p === 'docs') loadDocuments();
}

// ── Chat sidebar ───────────────────────────────────────────────
async function initChatSidebar() {
  const ul = document.getElementById('chat-user-list');
  if (!ul) return;
  ul.innerHTML = '<div style="padding:14px 16px;font-size:12px;color:var(--gray-400)">Loading team...</div>';
  try {
    const team = await API.getTeam();
    ul.innerHTML = '';
    if (!team.length) {
      ul.innerHTML = '<div style="padding:12px 16px;font-size:13px;color:var(--gray-400)">No other team members.</div>';
      return;
    }
    team.forEach((emp, i) => {
      const div = document.createElement('div');
      div.className = 'chat-user-item' + (i === 0 ? ' active' : '');
      div.dataset.empId = emp.id;
      div.onclick = () => selectChatUser(div, emp.id, emp.full_name);
      div.innerHTML = `
        <div class="cu-avatar">${emp.initials}<span class="cu-status"></span></div>
        <div><div class="cu-name">${emp.full_name}</div><div class="cu-dept">${emp.department}</div></div>`;
      ul.appendChild(div);
    });
    // Select first by default
    selectChatUser(ul.firstElementChild, team[0].id, team[0].full_name);
  } catch {
    ul.innerHTML = '<div style="padding:12px 16px;font-size:13px;color:#c00">Failed to load team.</div>';
  }
}

function selectChatUser(el, recipientId, recipientName) {
  document.querySelectorAll('.chat-user-item').forEach(x => x.classList.remove('active'));
  el?.classList.add('active');
  activeRecipientId   = recipientId;
  activeRecipientName = recipientName;
  lastMsgCount = 0;
  stopPolling();
  loadMessages();
  pollTimer = setInterval(loadMessages, 4000);
}

function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

async function loadMessages() {
  if (!activeRecipientId) return;
  const box = document.getElementById('chat-msgs');
  const atBottom = box.scrollHeight - box.clientHeight <= box.scrollTop + 80;
  try {
    const messages = await API.getMessages(activeRecipientId);
    if (messages.length === lastMsgCount) return;  // no new messages
    lastMsgCount = messages.length;
    box.innerHTML = '';
    messages.forEach(m => {
      const d = document.createElement('div');
      d.className = 'msg-bubble ' + (m.sent ? 'sent' : 'received');
      d.innerHTML = `${esc(m.message)}<div class="msg-meta">${m.sent ? 'You' : esc(m.sender_name)} &middot; ${fmtTime(m.sent_at)}</div>`;
      box.appendChild(d);
    });
    if (atBottom || messages.length < 6) box.scrollTop = box.scrollHeight;
  } catch { /* silent — keep polling */ }
}

async function sendChatMsg() {
  const inp = document.getElementById('chat-input');
  const txt = inp?.value.trim();
  if (!txt || !activeRecipientId) return;
  inp.value = '';
  try {
    await API.sendMessage(activeRecipientId, txt);
    await loadMessages();
  } catch (e) {
    inp.value = txt;
    alert(e.data?.error || 'Failed to send message. Please try again.');
  }
}

// ── Documents ──────────────────────────────────────────────────
async function loadDocuments() {
  const grid = document.getElementById('docs-grid');
  if (!grid) return;
  grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--gray-400);font-size:14px">Loading documents...</div>';
  try {
    const docs = await API.getDocuments();
    grid.innerHTML = '';
    if (!docs.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:32px;color:var(--gray-400);font-size:14px">No documents yet. Upload the first one.</div>';
      return;
    }
    docs.forEach(d => {
      const ext  = (d.name.split('.').pop() || '').toLowerCase();
      const icon = ['png','jpg','jpeg','gif','webp'].includes(ext) ? '&#128444;'
                 : ext === 'pdf'                                   ? '&#128196;'
                 : ['docx','doc'].includes(ext)                    ? '&#128195;'
                 : ['xlsx','xls','csv'].includes(ext)              ? '&#128202;' : '&#128196;';
      const div = document.createElement('div');
      div.className = 'doc-item';
      div.innerHTML = `<div class="doc-icon">${icon}</div><div class="doc-name" title="${esc(d.name)}">${esc(d.name)}</div><div class="doc-meta">${esc(d.uploader_name)} &middot; ${fmtDate(d.uploaded_at)}</div>`;
      div.onclick = () => window.open(API.downloadDocument(d.id), '_blank');
      grid.appendChild(div);
    });
  } catch {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:24px;color:#c00;font-size:14px">Failed to load documents. Please try again.</div>';
  }
}

async function handleFileUpload(inp) {
  const files = Array.from(inp.files);
  if (!files.length) return;
  const grid = document.getElementById('docs-grid');

  for (const file of files) {
    const ALLOWED_TYPES = ['application/pdf','application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg','image/png','image/webp',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain'];
    if (!ALLOWED_TYPES.includes(file.type)) {
      alert(`${file.name}: file type not permitted.`);
      continue;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert(`${file.name}: exceeds 5 MB limit.`);
      continue;
    }
    try {
      await API.uploadDocument(file);
    } catch (e) {
      alert(`Upload failed for ${file.name}: ${e.data?.error || e.message}`);
    }
  }
  inp.value = '';
  await loadDocuments();
}

// ── Helpers ────────────────────────────────────────────────────
function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// ── Init ───────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('portal-login').style.display = 'flex';

  // Restore session if profile exists in sessionStorage (cookie still valid)
  if (API.isLoggedIn()) showDashboard();

  document.getElementById('emp-code')
    ?.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
  document.getElementById('chat-input')
    ?.addEventListener('keydown', e => { if (e.key === 'Enter') sendChatMsg(); });
});

// Expose to HTML onclick attributes
window.doLogin         = doLogin;
window.doLogout        = doLogout;
window.showPortalPanel = showPortalPanel;
window.sendChatMsg     = sendChatMsg;
window.handleFileUpload = handleFileUpload;
