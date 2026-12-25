// ================================================================
// Enalisis — Auth Middleware  (workers/middleware/auth.js)
// TDD §18: JWT in HttpOnly cookie; production frontend/backend are cross-site.
// TDD §19: RBAC roles: employee | admin | super_admin
// ================================================================

import { verifyJWT } from '../lib/crypto.js';
import { errorResponse } from '../lib/response.js';

// Extract token from Authorization header OR HttpOnly cookie
function extractToken(request) {
  const cookie = request.headers.get('Cookie') || '';
  const match  = cookie.match(/(?:^|;\s*)ena_token=([^;]+)/);
  if (match) return match[1];
  const auth = request.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

// ── Employee auth ────────────────────────────────────────────────
export async function requireEmployee(request, env) {
  const token = extractToken(request);
  if (!token) return { error: errorResponse('Unauthorized', 401, null, request, env) };

  const claims = await verifyJWT(token, env.JWT_SECRET);
  if (!claims || claims.type !== 'employee') {
    return { error: errorResponse('Session expired or invalid', 401, null, request, env) };
  }
  return { user: claims };
}

// ── Admin auth ────────────────────────────────────────────────────
export async function requireAdmin(request, env) {
  const token = extractToken(request);
  if (!token) return { error: errorResponse('Unauthorized', 401, null, request, env) };

  const claims = await verifyJWT(token, env.JWT_SECRET);
  if (!claims || claims.type !== 'admin') {
    return { error: errorResponse('Admin access required', 403, null, request, env) };
  }
  return { user: claims };
}

// ── Super-admin auth ─────────────────────────────────────────────
export async function requireSuperAdmin(request, env) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth;
  if (auth.user.rbac_role !== 'super_admin') {
    return { error: errorResponse('Super-admin access required', 403, null, request, env) };
  }
  return auth;
}

// ── Build JWT cookie string (TDD §18) ───────────────────────────
// Localhost frontend/API share a site, so use Lax there; browsers reject
// SameSite=None cookies without Secure, and local HTTP cannot use Secure.
export function buildCookie(token, expirySeconds, env) {
  const isProd = (env.ENVIRONMENT || 'production') === 'production';
  const maxAge = expirySeconds || 28800;
  return [
    `ena_token=${token}`,
    `Max-Age=${maxAge}`,
    'Path=/',
    'HttpOnly',
    isProd ? 'SameSite=None' : 'SameSite=Lax',
    ...(isProd ? ['Secure'] : []),
  ].join('; ');
}

export function clearCookie(env) {
  const isProd = (env.ENVIRONMENT || 'production') === 'production';
  return [
    'ena_token=',
    'Max-Age=0',
    'Path=/',
    'HttpOnly',
    isProd ? 'SameSite=None' : 'SameSite=Lax',
    ...(isProd ? ['Secure'] : []),
  ].join('; ');
}
