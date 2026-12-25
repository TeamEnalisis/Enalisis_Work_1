// ================================================================
// Enalisis — KV Cache  (workers/middleware/cache.js)
// TDD §30: KV caches public content only. Sensitive data excluded.
//          Admin updates trigger cache invalidation.
// ================================================================

const DEFAULT_TTL = 300; // 5 minutes

export async function cacheGet(env, key) {
  if (!env.CACHE) return null;
  try {
    const val = await env.CACHE.get(`cache:${key}`);
    return val ? JSON.parse(val) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(env, key, data, ttl = DEFAULT_TTL) {
  if (!env.CACHE) return;
  try {
    await env.CACHE.put(`cache:${key}`, JSON.stringify(data), { expirationTtl: ttl });
  } catch (e) {
    console.error('Cache write error:', e);
  }
}

export async function cacheDelete(env, key) {
  if (!env.CACHE) return;
  try {
    await env.CACHE.delete(`cache:${key}`);
  } catch {
    // Cache invalidation is best-effort; the underlying write already succeeded.
  }
}

// Invalidate all keys matching a prefix (used by admin on content update)
export async function cacheInvalidatePrefix(env, prefix) {
  if (!env.CACHE) return;
  try {
    const list = await env.CACHE.list({ prefix: `cache:${prefix}` });
    await Promise.all(list.keys.map(k => env.CACHE.delete(k.name)));
  } catch (e) {
    console.error('Cache invalidation error:', e);
  }
}
