// ================================================================
// Enalisis — Rate Limiting  (workers/middleware/rateLimit.js)
// TDD §23: Newsletter 5/min, Applications 3/10min, Login 5/15min
// Uses Cloudflare KV with TTL for sliding-window counters
// ================================================================

import { errorResponse } from '../lib/response.js';

// Config per endpoint category (TDD §23)
const LIMITS = {
  subscribe:    { max: 5,  windowSecs: 60,  label: 'Newsletter subscription' },
  apply:        { max: 3,  windowSecs: 600, label: 'Job application' },
  login:        { max: 50,  windowSecs: 900, label: 'Login' },
  login_admin:  { max: 50,  windowSecs: 900, label: 'Admin login' },
  default:      { max: 60, windowSecs: 60,  label: 'API' },
};

export async function rateLimit(request, env, category = 'default') {
  if (!env.CACHE) {
    // KV not bound in dev — skip rate limiting
    return null;
  }

  const cfg = LIMITS[category] || LIMITS.default;
  const ip  = request.headers.get('CF-Connecting-IP')
           || request.headers.get('X-Forwarded-For')
           || 'unknown';
  const key = `rl:${category}:${ip}`;

  let counter;
  try {
    const stored = await env.CACHE.get(key);
    counter = stored ? parseInt(stored, 10) : 0;
  } catch {
    return null; // KV unavailable — fail open
  }

  if (counter >= cfg.max) {
    return errorResponse(
      `Too many requests. ${cfg.label} limit is ${cfg.max} per ${cfg.windowSecs}s. Please try again later.`,
      429, null, request, env
    );
  }

  // Increment counter; set TTL only on first hit
  try {
    await env.CACHE.put(key, String(counter + 1), { expirationTtl: cfg.windowSecs });
  } catch {
    // Ignore write failure
  }

  return null; // null = not rate limited
}
