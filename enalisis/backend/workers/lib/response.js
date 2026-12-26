// ================================================================
// Enalisis — Response Helpers with CORS Fix
// ================================================================

// Security headers applied to every response
function getSecurityHeaders(env) {
  const apiOrigin = env?.API_ORIGIN || '';
  return {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options':    'nosniff',
  'X-Frame-Options':           'DENY',
  'X-XSS-Protection':          '1; mode=block',
  'Referrer-Policy':            'strict-origin-when-cross-origin',
  'Content-Security-Policy':   `default-src 'none'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https://images.unsplash.com ${apiOrigin} data:; connect-src 'self' ${apiOrigin} https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self';`,
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

export function getCorsHeaders(request, env) {
  const origin  = request.headers.get('Origin') || '';
  const isLocalDevelopmentOrigin = env?.ENVIRONMENT === 'development'
    && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const configuredOrigins = env?.ALLOWED_ORIGINS ?? env?.ALLOWED_ORIGIN ?? '';
  const allowedOrigins = configuredOrigins.split(',').map(value => value.trim()).filter(Boolean);
  const allowedOrigin = isLocalDevelopmentOrigin || allowedOrigins.includes(origin);
  const headers = {
    'Access-Control-Allow-Methods':     'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':     'Content-Type, Authorization, X-CSRF-Token',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age':           '86400',
  };
  if (allowedOrigin) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

export function corsResponse(request, env) {
  return new Response(null, {
    status:  204,
    headers: { ...getCorsHeaders(request, env), ...getSecurityHeaders(env) },
  });
}

export function jsonResponse(data, status = 200, request = null, env = null) {
  const headers = {
    'Content-Type':  'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...getSecurityHeaders(env),
  };
  
  // Add CORS headers if request is provided
  if (request) {
    Object.assign(headers, getCorsHeaders(request, env));
  } else {
    // Default CORS header if no request
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  
  return new Response(JSON.stringify(data), {
    status,
    headers,
  });
}

// Standardised error format
export function errorResponse(message, status = 400, detail = null, request = null, env = null) {
  const body = { error: message };
  if (detail) body.detail = detail;
  return jsonResponse(body, status, request, env);
}

// Paginated list response
export function listResponse(items, total, page, perPage, request = null, env = null) {
  return jsonResponse({
    data:       items,
    pagination: { total, page, per_page: perPage, pages: Math.ceil(total / perPage) },
  }, 200, request, env);
}

// Wrap handler — always add CORS + security headers
export function withHeaders(handler) {
  return async (request, env, ctx) => {
    const res     = await handler(request, env, ctx);
    const headers = new Headers(res.headers);
    const cors    = getCorsHeaders(request, env);
    Object.entries({ ...cors, ...getSecurityHeaders(env) }).forEach(([k, v]) => headers.set(k, v));
    return new Response(res.body, { status: res.status, headers });
  };
}
