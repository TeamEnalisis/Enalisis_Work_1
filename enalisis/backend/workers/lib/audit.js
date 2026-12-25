// ================================================================
// Enalisis — Audit Logging  (workers/lib/audit.js)
// TDD §32: All sensitive actions recorded
// ================================================================

export async function auditLog(db, {
  actor_type,   // 'employee' | 'admin' | 'system'
  actor_id = null,
  actor_name = null,
  action,       // 'login' | 'logout' | 'create' | 'update' | 'delete' | 'download' | 'view'
  resource = null,
  resource_id = null,
  detail = null,
  request = null,
}) {
  const ip         = request ? (request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || null) : null;
  const user_agent = request ? (request.headers.get('User-Agent') || null) : null;
  const detailStr  = detail ? JSON.stringify(detail) : null;

  // Fire-and-forget — audit log must never block the response
  db.prepare(`
    INSERT INTO audit_logs (actor_type, actor_id, actor_name, action, resource, resource_id, detail, ip, user_agent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    actor_type, actor_id ?? null, actor_name ?? null,
    action, resource ?? null,
    resource_id ? String(resource_id) : null,
    detailStr, ip, user_agent
  ).run().catch(err => console.error('Audit log error:', err));
}
