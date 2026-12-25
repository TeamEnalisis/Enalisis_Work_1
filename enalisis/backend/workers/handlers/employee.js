// ================================================================
// Enalisis — Employee Portal Handlers  (workers/handlers/employee.js)
// TDD §16: Employee Portal — login, chat history, documents
// TDD §18: JWT in HttpOnly cookie
// TDD §32: All actions audit-logged
// ================================================================

import { jsonResponse, errorResponse }      from '../lib/response.js';
import { verifyPassword, signJWT }           from '../lib/crypto.js';
import { requireEmployee }                   from '../middleware/auth.js';
import { buildCookie, clearCookie }          from '../middleware/auth.js';
import { rateLimit }                         from '../middleware/rateLimit.js';
import { validateLogin, sanitise }           from '../lib/validate.js';
import { auditLog }                          from '../lib/audit.js';
import { handleDocumentUpload }              from './forms.js';

// ── POST /api/employee/login ────────────────────────────────────
export async function employeeLogin(request, env) {
  const limited = await rateLimit(request, env, 'login');
  if (limited) return limited;

  const body   = await request.json().catch(() => ({}));
  const errors = validateLogin(body);
  if (errors.length) return errorResponse('Validation failed', 422, errors, request, env);

  const emp = await env.DB.prepare(
    `SELECT * FROM employees WHERE employee_id = ? AND is_active = 1`
  ).bind(body.employee_id.trim().toUpperCase()).first();

  // Always run verifyPassword to prevent timing attacks (TDD §41)
  const dummyHash = 'pbkdf2$100000$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000';
  const valid = emp
    ? await verifyPassword(body.password, emp.password_hash, env.ARGON2_PEPPER || '')
    : await verifyPassword(body.password, dummyHash, '');

  if (!valid || !emp) {
    await auditLog(env.DB, {
      actor_type: 'system',
      action:     'login_fail',
      resource:   'employees',
      detail:     { employee_id: body.employee_id },
      request,
    });
    return errorResponse('Invalid employee ID or password', 401, null, request, env);
  }

  const expirySeconds = parseInt(env.JWT_EXPIRY_SECS || '28800', 10);
  const token = await signJWT({
    type:        'employee',
    id:          emp.id,
    employee_id: emp.employee_id,
    full_name:   emp.full_name,
    initials:    emp.initials,
    department:  emp.department,
    role_title:  emp.role_title,
  }, env.JWT_SECRET, expirySeconds);

  await auditLog(env.DB, {
    actor_type:  'employee',
    actor_id:    emp.id,
    actor_name:  emp.full_name,
    action:      'login',
    resource:    'employees',
    resource_id: emp.id,
    request,
  });

  const response = jsonResponse({
    success:  true,
    employee: {
      id:          emp.id,
      employee_id: emp.employee_id,
      full_name:   emp.full_name,
      initials:    emp.initials,
      department:  emp.department,
      role_title:  emp.role_title,
    },
  }, 200, request, env);

  // Set HttpOnly cookie (TDD §18)
  const headers = new Headers(response.headers);
  headers.set('Set-Cookie', buildCookie(token, expirySeconds, env));
  return new Response(response.body, { status: 200, headers });
}

// ── POST /api/employee/logout ───────────────────────────────────
export async function employeeLogout(request, env) {
  const auth = await requireEmployee(request, env);
  if (!auth.error) {
    await auditLog(env.DB, {
      actor_type:  'employee',
      actor_id:    auth.user.id,
      actor_name:  auth.user.full_name,
      action:      'logout',
      resource:    'employees',
      resource_id: auth.user.id,
      request,
    });
  }
  const response = jsonResponse({ success: true }, 200, request, env);
  const headers  = new Headers(response.headers);
  headers.set('Set-Cookie', clearCookie(env));
  return new Response(response.body, { status: 200, headers });
}

// ── GET /api/leadership/profile ────────────────────────────────
export async function getLeadershipProfile(request, env) {
  const auth = await requireEmployee(request, env);
  if (auth.error) return auth.error;

  const profile = await env.DB.prepare(
    `SELECT employee_id, full_name, initials, department, role_title
     FROM employees
     WHERE id = ? AND is_active = 1 AND is_leadership = 1`
  ).bind(auth.user.id).first();

  if (!profile) return errorResponse('Leadership access required', 403, null, request, env);
  return jsonResponse({ profile }, 200, request, env);
}

// ── GET /api/employee/team ──────────────────────────────────────
export async function getTeam(request, env) {
  const auth = await requireEmployee(request, env);
  if (auth.error) return auth.error;

  const { results } = await env.DB.prepare(
    `SELECT id, employee_id, full_name, initials, department, role_title
     FROM employees WHERE is_active = 1 AND id != ? ORDER BY full_name ASC`
  ).bind(auth.user.id).all();

  return jsonResponse(results, 200, request, env);
}

// ── GET /api/employee/chat?recipient_id=N ───────────────────────
export async function getChat(request, env) {
  const auth = await requireEmployee(request, env);
  if (auth.error) return auth.error;

  const recipientId = parseInt(new URL(request.url).searchParams.get('recipient_id') || '0', 10);
  if (!recipientId) return errorResponse('recipient_id is required', 400, null, request, env);

  // Verify recipient is a real active employee
  const recipient = await env.DB.prepare(
    `SELECT id FROM employees WHERE id = ? AND is_active = 1`
  ).bind(recipientId).first();
  if (!recipient) return errorResponse('Recipient not found', 404, null, request, env);

  const { results } = await env.DB.prepare(`
    SELECT c.id, c.message, c.sent_at,
           e.full_name AS sender_name,
           e.initials  AS sender_initials,
           c.sender_id
    FROM chats c
    JOIN employees e ON c.sender_id = e.id
    WHERE (c.sender_id = ? AND c.recipient_id = ?)
       OR (c.sender_id = ? AND c.recipient_id = ?)
    ORDER BY c.sent_at ASC
    LIMIT 200
  `).bind(auth.user.id, recipientId, recipientId, auth.user.id).all();

  return jsonResponse(results.map(r => ({ ...r, sent: r.sender_id === auth.user.id })), 200, request, env);
}

// ── POST /api/employee/chat ─────────────────────────────────────
export async function sendChat(request, env) {
  const auth = await requireEmployee(request, env);
  if (auth.error) return auth.error;

  const { recipient_id, message } = await request.json().catch(() => ({}));
  if (!recipient_id || !message?.trim()) {
    return errorResponse('recipient_id and message are required', 400, null, request, env);
  }

  const recipient = await env.DB.prepare(
    `SELECT id FROM employees WHERE id = ? AND is_active = 1`
  ).bind(Number(recipient_id)).first();
  if (!recipient) return errorResponse('Recipient not found', 404, null, request, env);

  const text   = sanitise(message, 2000);
  const result = await env.DB.prepare(
    `INSERT INTO chats (sender_id, recipient_id, message) VALUES (?, ?, ?)`
  ).bind(auth.user.id, Number(recipient_id), text).run();

  return jsonResponse({
    id:         result.meta.last_row_id,
    sender_id:  auth.user.id,
    sent:       true,
    message:    text,
    sent_at:    new Date().toISOString(),
  }, 201, request, env);
}

// ── GET /api/employee/documents ────────────────────────────────
export async function getDocuments(request, env) {
  const auth = await requireEmployee(request, env);
  if (auth.error) return auth.error;

  const { results } = await env.DB.prepare(`
    SELECT d.id, d.name, d.r2_key, d.file_type, d.file_size, d.uploaded_at,
           e.full_name AS uploader_name
    FROM documents d
    JOIN employees e ON d.uploader_id = e.id
    ORDER BY d.uploaded_at DESC
    LIMIT 100
  `).all();

  return jsonResponse(results, 200, request, env);
}

// ── POST /api/employee/documents ───────────────────────────────
export async function uploadDocument(request, env) {
  const auth = await requireEmployee(request, env);
  if (auth.error) return auth.error;
  return handleDocumentUpload(request, env, auth.user);
}

// ── GET /api/employee/documents/:id/download ───────────────────
export async function downloadDocument(request, env, id) {
  const auth = await requireEmployee(request, env);
  if (auth.error) return auth.error;

  const doc = await env.DB.prepare(
    `SELECT * FROM documents WHERE id = ?`
  ).bind(Number(id)).first();
  if (!doc) return errorResponse('Document not found', 404, null, request, env);

  const obj = await env.R2.get(doc.r2_key);
  if (!obj) return errorResponse('File not found in storage', 404, null, request, env);

  await auditLog(env.DB, {
    actor_type:  'employee',
    actor_id:    auth.user.id,
    actor_name:  auth.user.full_name,
    action:      'download',
    resource:    'documents',
    resource_id: id,
    detail:      { filename: doc.name },
    request,
  });

  return new Response(obj.body, {
    headers: {
      'Content-Type':        doc.file_type || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${doc.name}"`,
    },
  });
}

// ── DELETE /api/employee/documents/:id ─────────────────────────
export async function deleteDocument(request, env, id) {
  const auth = await requireEmployee(request, env);
  if (auth.error) return auth.error;

  const doc = await env.DB.prepare(`SELECT * FROM documents WHERE id = ?`).bind(Number(id)).first();
  if (!doc) return errorResponse('Document not found', 404, null, request, env);
  if (doc.uploader_id !== auth.user.id) return errorResponse('Forbidden', 403, null, request, env);

  await env.R2.delete(doc.r2_key).catch(console.error);
  await env.DB.prepare(`DELETE FROM documents WHERE id = ?`).bind(Number(id)).run();

  await auditLog(env.DB, {
    actor_type:  'employee',
    actor_id:    auth.user.id,
    actor_name:  auth.user.full_name,
    action:      'delete',
    resource:    'documents',
    resource_id: id,
    detail:      { filename: doc.name },
    request,
  });

  return jsonResponse({ success: true }, 200, request, env);
}
