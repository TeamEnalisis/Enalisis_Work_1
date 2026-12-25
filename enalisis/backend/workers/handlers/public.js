// ================================================================
// Enalisis — Public API Handlers  (workers/handlers/public.js)
// TDD §11, §12, §13, §14: Public read endpoints for all content
// All data served from D1 via parameterised queries (TDD §25)
// Public content cached in KV (TDD §30)
// ================================================================

import { jsonResponse, errorResponse } from '../lib/response.js';
import { cacheGet, cacheSet } from '../middleware/cache.js';

const J = (str, fb = []) => { try { return JSON.parse(str); } catch { return fb; } };

// ── GET /api/apps / /api/apps/:slug ────────────────────────────
export async function handleApps(request, env, slug) {
  if (slug) {
    const cacheKey = `app:${slug}`;
    const cached = await cacheGet(env, cacheKey);
    if (cached) return jsonResponse(cached, 200, request, env);

    const row = await env.DB.prepare(
      `SELECT slug, name, icon_url, description, screenshots, version, file_size,
              release_date, compatibility, download_url, install_guidance
       FROM apps WHERE slug = ? AND is_published = 1`
    ).bind(slug).first();
    if (!row) return errorResponse('App not found', 404, null, request, env);

    const data = { ...row, screenshots: J(row.screenshots) };
    await cacheSet(env, cacheKey, data);
    return jsonResponse(data, 200, request, env);
  }

  const cacheKey = 'apps:list';
  const cached = await cacheGet(env, cacheKey);
  if (cached) return jsonResponse(cached, 200, request, env);

  const { results } = await env.DB.prepare(
    `SELECT slug, name, icon_url, description, screenshots, version, file_size,
            release_date, compatibility
     FROM apps WHERE is_published = 1 ORDER BY release_date DESC, id DESC`
  ).all();
  const apps = results.map(row => ({ ...row, screenshots: J(row.screenshots) }));
  await cacheSet(env, cacheKey, apps);
  return jsonResponse(apps, 200, request, env);
}

// ── GET /api/services  /  /api/services/:slug ─────────────────
export async function handleServices(request, env, slug) {
  if (slug) {
    const cacheKey = `service:${slug}`;
    const cached   = await cacheGet(env, cacheKey);
    if (cached) return jsonResponse(cached, 200, request, env);

    const row = await env.DB.prepare(
      `SELECT * FROM services WHERE slug = ? AND is_published = 1`
    ).bind(slug).first();
    if (!row) return errorResponse('Service not found', 404, null, request, env);

    const data = { ...row, features: J(row.features), stats: J(row.stats, {}) };
    await cacheSet(env, cacheKey, data);
    return jsonResponse(data, 200, request, env);
  }

  const category = new URL(request.url).searchParams.get('category');
  if (category && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category)) {
    return errorResponse('Invalid service category', 400, null, request, env);
  }
  const cacheKey = category ? `services:list:${category}` : 'services:list';
  const cached   = await cacheGet(env, cacheKey);
  if (cached) return jsonResponse(cached, 200, request, env);

  const query = category
    ? `SELECT id, slug, title, subtitle, image_url, image_key, icon_svg, sort_order, category, cta_label, cta_url
       FROM services WHERE is_published = 1 AND category = ? AND cta_url IS NOT NULL AND cta_url != ''
       ORDER BY sort_order ASC`
    : `SELECT id, slug, title, subtitle, image_url, image_key, icon_svg, sort_order, category, cta_label, cta_url
       FROM services WHERE is_published = 1 ORDER BY sort_order ASC`;
  const { results } = category
    ? await env.DB.prepare(query).bind(category).all()
    : await env.DB.prepare(query).all();

  await cacheSet(env, cacheKey, results);
  return jsonResponse(results, 200, request, env);
}

// ── GET /api/products  /  /api/products/:slug ─────────────────
export async function handleProducts(request, env, slug) {
  if (slug) {
    const cacheKey = `product:${slug}`;
    const cached   = await cacheGet(env, cacheKey);
    if (cached) return jsonResponse(cached, 200, request, env);

    const row = await env.DB.prepare(
      `SELECT * FROM products WHERE slug = ? AND is_published = 1`
    ).bind(slug).first();
    if (!row) return errorResponse('Product not found', 404, null, request, env);

    const data = { ...row, features: J(row.features) };
    await cacheSet(env, cacheKey, data);
    return jsonResponse(data, 200, request, env);
  }

  const cacheKey = 'products:list';
  const cached   = await cacheGet(env, cacheKey);
  if (cached) return jsonResponse(cached, 200, request, env);

  const { results } = await env.DB.prepare(
    `SELECT id, slug, name, tagline, badge, description, features, image_url, image_key,
            header_color, sort_order, cta_label, cta_url
     FROM products WHERE is_published = 1 ORDER BY sort_order ASC`
  ).all();

  const products = results.map(row => ({ ...row, features: J(row.features) }));
  await cacheSet(env, cacheKey, products);
  return jsonResponse(products, 200, request, env);
}

// ── GET /api/newsletters  /  /api/newsletters/:issue ──────────
export async function handleNewsletters(request, env, issue) {
  const url = new URL(request.url);

  if (issue) {
    const cacheKey = `newsletter:${issue}`;
    const cached   = await cacheGet(env, cacheKey);
    if (cached) return jsonResponse(cached, 200, request, env);

    const row = await env.DB.prepare(
      `SELECT * FROM newsletters WHERE issue_number = ? AND is_published = 1`
    ).bind(Number(issue)).first();
    if (!row) return errorResponse('Issue not found', 404, null, request, env);

    await cacheSet(env, cacheKey, row);
    return jsonResponse(row, 200, request, env);
  }

  const tag      = url.searchParams.get('tag') || null;
  const page     = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
  const perPage  = Math.min(20, parseInt(url.searchParams.get('per_page') || '12', 10));
  const offset   = (page - 1) * perPage;

  const cacheKey = `newsletters:list:${tag || 'all'}:${page}`;
  const cached   = await cacheGet(env, cacheKey);
  if (cached) return jsonResponse(cached, 200, request, env);

  let countQ  = `SELECT COUNT(*) as n FROM newsletters WHERE is_published = 1`;
  let listQ   = `SELECT id, issue_number, title, excerpt, tag, image_url, image_key, published_at
                 FROM newsletters WHERE is_published = 1`;
  const params = [];
  if (tag) {
    countQ += ` AND tag = ?`;
    listQ  += ` AND tag = ?`;
    params.push(tag);
  }
  listQ += ` ORDER BY issue_number DESC LIMIT ? OFFSET ?`;

  const total   = (await env.DB.prepare(countQ).bind(...params).first()).n;
  const { results } = await env.DB.prepare(listQ).bind(...params, perPage, offset).all();

  const resp = { data: results, pagination: { total, page, per_page: perPage, pages: Math.ceil(total / perPage) } };
  await cacheSet(env, cacheKey, resp);
  return jsonResponse(resp, 200, request, env);
}

// ── GET /api/publications?type=... /api/publications/:slug ──────
const PUBLICATION_TYPES = ['research', 'press', 'event'];

export async function handlePublications(request, env, slug) {
  const url = new URL(request.url);
  const type = url.searchParams.get('type') || null;
  if (type && !PUBLICATION_TYPES.includes(type)) {
    return errorResponse('type must be research, press, or event', 400, null, request, env);
  }

  if (slug) {
    const cacheKey = `publication:${slug}:${type || 'all'}`;
    const cached = await cacheGet(env, cacheKey);
    if (cached) return jsonResponse(cached, 200, request, env);

    const query = type
      ? `SELECT slug, content_type, title, summary, content, published_at, cover_url, media_url
         FROM publications WHERE slug = ? AND content_type = ? AND is_published = 1`
      : `SELECT slug, content_type, title, summary, content, published_at, cover_url, media_url
         FROM publications WHERE slug = ? AND is_published = 1`;
    const row = type
      ? await env.DB.prepare(query).bind(slug, type).first()
      : await env.DB.prepare(query).bind(slug).first();
    if (!row) return errorResponse('Publication not found', 404, null, request, env);

    await cacheSet(env, cacheKey, row);
    return jsonResponse(row, 200, request, env);
  }

  const cacheKey = `publications:${type || 'all'}`;
  const cached = await cacheGet(env, cacheKey);
  if (cached) return jsonResponse(cached, 200, request, env);

  const query = type
    ? `SELECT slug, content_type, title, summary, published_at, cover_url, media_url
       FROM publications WHERE content_type = ? AND is_published = 1
       ORDER BY published_at DESC, id DESC LIMIT 100`
    : `SELECT slug, content_type, title, summary, published_at, cover_url, media_url
       FROM publications WHERE is_published = 1
       ORDER BY published_at DESC, id DESC LIMIT 100`;
  const result = type
    ? await env.DB.prepare(query).bind(type).all()
    : await env.DB.prepare(query).all();

  await cacheSet(env, cacheKey, result.results);
  return jsonResponse(result.results, 200, request, env);
}

// ── GET /api/jobs  /  /api/jobs/:id ───────────────────────────
export async function handleJobs(request, env, id) {
  const url = new URL(request.url);

  if (id) {
    const cacheKey = `job:${id}`;
    const cached   = await cacheGet(env, cacheKey);
    if (cached) return jsonResponse(cached, 200, request, env);

    const row = await env.DB.prepare(
      `SELECT * FROM jobs WHERE id = ? AND is_active = 1`
    ).bind(Number(id)).first();
    if (!row) return errorResponse('Job not found', 404, null, request, env);

    const data = { ...row, requirements: J(row.requirements), nice_to_have: J(row.nice_to_have) };
    await cacheSet(env, cacheKey, data, 120);
    return jsonResponse(data, 200, request, env);
  }

  const type = url.searchParams.get('type') || null;
  const dept = url.searchParams.get('department') || null;
  const cacheKey = `jobs:list:${type||'all'}:${dept||'all'}`;
  const cached   = await cacheGet(env, cacheKey);
  if (cached) return jsonResponse(cached, 200, request, env);

  let q = `SELECT id, title, department, type, location, experience, image_url, image_key
           FROM jobs WHERE is_active = 1`;
  const params = [];
  if (type) { q += ` AND type = ?`; params.push(type); }
  if (dept) { q += ` AND department = ?`; params.push(dept); }
  q += ` ORDER BY type ASC, created_at DESC`;

  const { results } = await env.DB.prepare(q).bind(...params).all();
  await cacheSet(env, cacheKey, results, 120);
  return jsonResponse(results, 200, request, env);
}

// ── GET /api/hero?page=home ───────────────────────────────────
export async function handleHero(request, env) {
  const page = new URL(request.url).searchParams.get('page') || 'home';
  if (!/^[a-z0-9-]{1,40}$/.test(page)) {
    return errorResponse('Invalid page', 400, null, request, env);
  }
  const cacheKey = `hero:v2:${page}`;
  const cached   = await cacheGet(env, cacheKey);
  if (cached) return jsonResponse(cached, 200, request, env);

  const row = await env.DB.prepare(
    `SELECT image_url, image_key, alt_text FROM hero_images WHERE page = ? LIMIT 1`
  ).bind(page).first();

  let imageUrl = row?.image_url || null;
  if (row?.image_key) {
    const apiOrigin = new URL(request.url).origin;
    imageUrl = `${apiOrigin}/api/image?key=${encodeURIComponent(row.image_key)}`;
  }
  const result = { image_url: imageUrl, image_key: row?.image_key || null, alt_text: row?.alt_text || '' };
  await cacheSet(env, cacheKey, result, 600);
  return jsonResponse(result, 200, request, env);
}

// ── GET /api/image?key=... (public R2 objects referenced by content) ──
export async function handlePublicImage(request, env) {
  const key = new URL(request.url).searchParams.get('key') || '';
  if (!key || key.length > 1024 || key.startsWith('/') || key.split('/').includes('..')) {
    return errorResponse('Invalid image key', 400, null, request, env);
  }
  if (!env.R2 || !env.DB) return errorResponse('Image storage unavailable', 503, null, request, env);
  const reference = await env.DB.prepare(
    `SELECT 1 AS found FROM hero_images WHERE image_key = ?
     UNION ALL SELECT 1 FROM services WHERE image_key = ? AND is_published = 1
     UNION ALL SELECT 1 FROM products WHERE image_key = ? AND is_published = 1
     UNION ALL SELECT 1 FROM newsletters WHERE image_key = ? AND is_published = 1
     UNION ALL SELECT 1 FROM jobs WHERE image_key = ? AND is_active = 1 LIMIT 1`
  ).bind(key, key, key, key, key).first();
  if (!reference) return errorResponse('Image not found', 404, null, request, env);
  const object = await env.R2.get(key);
  if (!object) return errorResponse('Image not found', 404, null, request, env);
  const contentType = object.httpMetadata?.contentType || '';
  if (!contentType.startsWith('image/')) return errorResponse('Unsupported image type', 415, null, request, env);
  const headers = new Headers({
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    'X-Content-Type-Options': 'nosniff',
  });
  if (object.httpEtag) headers.set('ETag', object.httpEtag);
  return new Response(object.body, { status: 200, headers });
}

// ── GET /api/settings?key=... ────────────────────────────────
export async function handleSettings(request, env) {
  const key      = new URL(request.url).searchParams.get('key');
  const cacheKey = `settings:${key || 'all'}`;
  const cached   = await cacheGet(env, cacheKey);
  if (cached) return jsonResponse(cached, 200, request, env);

  if (key) {
    const row = await env.DB.prepare(
      `SELECT value FROM site_settings WHERE key = ?`
    ).bind(key).first();
    const result = row ? { key, value: row.value } : null;
    if (!result) return errorResponse('Setting not found', 404, null, request, env);
    await cacheSet(env, cacheKey, result, 600);
    return jsonResponse(result, 200, request, env);
  }

  const { results } = await env.DB.prepare(
    `SELECT key, value FROM site_settings ORDER BY key ASC`
  ).all();
  const map = Object.fromEntries(results.map(r => [r.key, r.value]));
  await cacheSet(env, cacheKey, map, 600);
  return jsonResponse(map, 200, request, env);
}
