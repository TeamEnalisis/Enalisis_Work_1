// ================================================================
// Enalisis — Admin API Handlers  (workers/handlers/admin.js)
// TDD §17: Admin dashboard — content, careers, employees,
//          applications, subscribers, settings, audit logs
// TDD §19: RBAC enforced at middleware level
// TDD §30: Cache invalidation on every write
// ================================================================

import { jsonResponse, errorResponse, listResponse }   from '../lib/response.js';
import { verifyPassword, hashPassword, signJWT }        from '../lib/crypto.js';
import { requireAdmin, requireSuperAdmin,
         buildCookie, clearCookie }                     from '../middleware/auth.js';
import { rateLimit }                                    from '../middleware/rateLimit.js';
import { cacheInvalidatePrefix }                        from '../middleware/cache.js';
import { validateAdminLogin, sanitise, sanitiseRaw,
         validators }                                     from '../lib/validate.js';
import { auditLog }                                     from '../lib/audit.js';

const J  = (str, fb = []) => { try { return JSON.parse(str); } catch { return fb; } };
const pg = (url) => ({
  page:    Math.max(1, parseInt(url.searchParams.get('page') || '1', 10)),
  perPage: Math.min(50, parseInt(url.searchParams.get('per_page') || '20', 10)),
});

function isSafeActionUrl(value) {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value, 'https://enalisis.invalid');
    return ['http:', 'https:', 'mailto:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function isHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function validateApp(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return ['Request body must be an object'];
  const errors = [];
  if (typeof body.slug !== 'string' || validators.slug(body.slug)) errors.push('A valid slug is required');
  if (typeof body.name !== 'string' || !body.name.trim()) errors.push('App name is required');
  if (typeof body.description !== 'string' || !body.description.trim()) errors.push('Description is required');
  if (typeof body.version !== 'string' || !body.version.trim()) errors.push('Version is required');
  if (typeof body.file_size !== 'string' || !body.file_size.trim()) errors.push('File size is required');
  if (typeof body.release_date !== 'string' || !Number.isFinite(Date.parse(body.release_date))) errors.push('A valid release_date is required');
  if (typeof body.compatibility !== 'string' || !body.compatibility.trim()) errors.push('Compatibility is required');
  if (body.install_guidance !== undefined && body.install_guidance !== null && typeof body.install_guidance !== 'string') {
    errors.push('install_guidance must be text');
  }
  if (body.is_published !== undefined && ![true, false, 0, 1].includes(body.is_published)) {
    errors.push('is_published must be a boolean');
  }
  if (!isHttpsUrl(body.download_url)) errors.push('download_url must be an https URL');
  if (body.icon_url && !isHttpsUrl(body.icon_url)) errors.push('icon_url must be an https URL');
  if (body.screenshots !== undefined && (!Array.isArray(body.screenshots) || body.screenshots.some(url => !isHttpsUrl(url)))) {
    errors.push('screenshots must be an array of https URLs');
  }
  if (body.name && String(body.name).length > 200) errors.push('App name must not exceed 200 characters');
  if (body.description && String(body.description).length > 5000) errors.push('Description must not exceed 5000 characters');
  if (body.version && String(body.version).length > 50) errors.push('Version must not exceed 50 characters');
  if (body.file_size && String(body.file_size).length > 50) errors.push('File size must not exceed 50 characters');
  if (body.compatibility && String(body.compatibility).length > 500) errors.push('Compatibility must not exceed 500 characters');
  if (body.download_url && String(body.download_url).length > 1000) errors.push('download_url must not exceed 1000 characters');
  if (body.icon_url && String(body.icon_url).length > 1000) errors.push('icon_url must not exceed 1000 characters');
  if (body.install_guidance && String(body.install_guidance).length > 5000) errors.push('install_guidance must not exceed 5000 characters');
  if (body.screenshots && body.screenshots.length > 10) errors.push('No more than 10 screenshots are allowed');
  if (Array.isArray(body.screenshots) && body.screenshots.some(url => url.length > 1000)) {
    errors.push('Screenshot URLs must not exceed 1000 characters');
  }
  return errors;
}

// ── POST /api/admin/login ────────────────────────────────────────
export async function adminLogin(request, env) {
  const limited = await rateLimit(request, env, 'login_admin');
  if (limited) return limited;

  const body   = await request.json().catch(() => ({}));
  const errors = validateAdminLogin(body);
  if (errors.length) return errorResponse('Validation failed', 422, errors, request, env);

  const admin = await env.DB.prepare(
    `SELECT * FROM admins WHERE username = ? AND is_active = 1`
  ).bind(body.username.trim().toLowerCase()).first();

  const dummyHash = 'pbkdf2$100000$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000';
  const valid = admin
    ? await verifyPassword(body.password, admin.password_hash, env.ARGON2_PEPPER || '')
    : await verifyPassword(body.password, dummyHash, '');

  if (!valid || !admin) {
    await auditLog(env.DB, { actor_type: 'system', action: 'admin_login_fail', detail: { username: body.username }, request });
    return errorResponse('Invalid credentials', 401, null, request, env);
  }

  const expirySeconds = parseInt(env.JWT_EXPIRY_SECS || '28800', 10);
  const token = await signJWT({
    type:      'admin',
    id:        admin.id,
    username:  admin.username,
    full_name: admin.full_name,
    rbac_role: admin.rbac_role,
  }, env.JWT_SECRET, expirySeconds);

  await auditLog(env.DB, { actor_type: 'admin', actor_id: admin.id, actor_name: admin.full_name, action: 'login', resource: 'admins', resource_id: admin.id, request });

  const response = jsonResponse({ success: true, admin: { id: admin.id, username: admin.username, full_name: admin.full_name, rbac_role: admin.rbac_role } }, 200, request, env);
  const headers  = new Headers(response.headers);
  headers.set('Set-Cookie', buildCookie(token, expirySeconds, env));
  return new Response(response.body, { status: 200, headers });
}

// ── POST /api/admin/logout ───────────────────────────────────────
export async function adminLogout(request, env) {
  const response = jsonResponse({ success: true }, 200, request, env);
  const headers  = new Headers(response.headers);
  headers.set('Set-Cookie', clearCookie(env));
  return new Response(response.body, { status: 200, headers });
}

// ── SERVICES CRUD ────────────────────────────────────────────────
export async function adminServices(request, env, id) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;

  if (request.method === 'GET' && !id) {
    const { results } = await env.DB.prepare(`SELECT * FROM services ORDER BY sort_order ASC`).all();
    return jsonResponse(results.map(r => ({ ...r, features: J(r.features), stats: J(r.stats, {}) })), 200, request, env);
  }
  if (request.method === 'GET' && id) {
    const row = await env.DB.prepare(`SELECT * FROM services WHERE id = ?`).bind(Number(id)).first();
    if (!row) return errorResponse('Not found', 404, null, request, env);
    return jsonResponse({ ...row, features: J(row.features), stats: J(row.stats, {}) }, 200, request, env);
  }
  if (request.method === 'POST') {
    const b = await request.json().catch(() => ({}));
    if (!b.slug || !b.title) return errorResponse('slug and title are required', 422, null, request, env);
    const category = b.category === undefined ? 'general' : b.category;
    if (typeof category !== 'string' || validators.slug(category)) return errorResponse('category must be a valid slug', 422, null, request, env);
    if (!isSafeActionUrl(b.cta_url) || (b.cta_url && String(b.cta_url).length > 1000)) return errorResponse('cta_url must be a valid link of at most 1000 characters', 422, null, request, env);
    if (category === 'software-development' && !b.cta_url) return errorResponse('cta_url is required for software development cards', 422, null, request, env);
    const r = await env.DB.prepare(
      `INSERT INTO services (slug,title,subtitle,description,image_url,icon_svg,features,stats,sort_order,is_published,category,cta_label,cta_url)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(sanitise(b.slug,80),sanitise(b.title,200),sanitise(b.subtitle,300),sanitiseRaw(b.description,5000),
           sanitise(b.image_url,500),sanitiseRaw(b.icon_svg,2000),
           JSON.stringify(b.features||[]),JSON.stringify(b.stats||{}),
           b.sort_order||0, b.is_published===false?0:1, sanitise(category,80),
           sanitiseRaw(b.cta_label,100),sanitiseRaw(b.cta_url,1000)).run();
    await cacheInvalidatePrefix(env, 'service');
    await cacheInvalidatePrefix(env, 'services');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'create',resource:'services',resource_id:r.meta.last_row_id,request});
    return jsonResponse({ success:true, id:r.meta.last_row_id }, 201, request, env);
  }
  if (request.method === 'PUT' && id) {
    const b = await request.json().catch(() => ({}));
    if (Object.hasOwn(b, 'category') && (typeof b.category !== 'string' || validators.slug(b.category))) {
      return errorResponse('category must be a valid slug', 422, null, request, env);
    }
    if (Object.hasOwn(b, 'cta_url') && (!isSafeActionUrl(b.cta_url) || (b.cta_url && String(b.cta_url).length > 1000))) {
      return errorResponse('cta_url must be a valid link of at most 1000 characters', 422, null, request, env);
    }
    if (b.category === 'software-development' && !b.cta_url) {
      return errorResponse('cta_url is required for software development cards', 422, null, request, env);
    }
    const updates = [
      'slug=?','title=?','subtitle=?','description=?','image_url=?','icon_svg=?',
      'features=?','stats=?','sort_order=?','is_published=?',
    ];
    const params = [
      sanitise(b.slug,80),sanitise(b.title,200),sanitise(b.subtitle,300),sanitiseRaw(b.description,5000),
      sanitise(b.image_url,500),sanitiseRaw(b.icon_svg,2000),
      JSON.stringify(b.features||[]),JSON.stringify(b.stats||{}),
      b.sort_order||0,b.is_published===false?0:1,
    ];
    if (Object.hasOwn(b, 'category')) { updates.push('category=?'); params.push(sanitise(b.category,80)); }
    if (Object.hasOwn(b, 'cta_label')) { updates.push('cta_label=?'); params.push(sanitiseRaw(b.cta_label,100)); }
    if (Object.hasOwn(b, 'cta_url')) { updates.push('cta_url=?'); params.push(sanitiseRaw(b.cta_url,1000)); }
    params.push(Number(id));
    await env.DB.prepare(
      `UPDATE services SET ${updates.join(',')},updated_at=datetime('now') WHERE id=?`
    ).bind(...params).run();
    await cacheInvalidatePrefix(env, 'service');
    await cacheInvalidatePrefix(env, 'services');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'update',resource:'services',resource_id:id,request});
    return jsonResponse({ success:true }, 200, request, env);
  }
  if (request.method === 'DELETE' && id) {
    await env.DB.prepare(`DELETE FROM services WHERE id=?`).bind(Number(id)).run();
    await cacheInvalidatePrefix(env, 'service');
    await cacheInvalidatePrefix(env, 'services');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'delete',resource:'services',resource_id:id,request});
    return jsonResponse({ success:true }, 200, request, env);
  }
  return errorResponse('Method not allowed', 405, null, request, env);
}

// ── PRODUCTS CRUD ────────────────────────────────────────────────
export async function adminProducts(request, env, id) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;
  if (request.method === 'GET' && !id) {
    const { results } = await env.DB.prepare(`SELECT * FROM products ORDER BY sort_order ASC`).all();
    return jsonResponse(results.map(r=>({...r,features:J(r.features)})),200,request,env);
  }
  if (request.method === 'POST') {
    const b = await request.json().catch(() => ({}));
    if (!b.slug||!b.name) return errorResponse('slug and name are required',422,null,request,env);
    const r = await env.DB.prepare(
      `INSERT INTO products (slug,name,tagline,badge,description,image_url,header_color,features,cta_label,cta_url,sort_order,is_published) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(sanitise(b.slug,80),sanitise(b.name,200),sanitise(b.tagline,300),sanitise(b.badge,50),
           sanitiseRaw(b.description,5000),sanitise(b.image_url,500),sanitise(b.header_color,20)||'#111827',
           JSON.stringify(b.features||[]),sanitise(b.cta_label,50),sanitise(b.cta_url,500),
           b.sort_order||0,b.is_published===false?0:1).run();
    await cacheInvalidatePrefix(env,'product');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'create',resource:'products',resource_id:r.meta.last_row_id,request});
    return jsonResponse({success:true,id:r.meta.last_row_id},201,request,env);
  }
  if (request.method === 'PUT' && id) {
    const b = await request.json().catch(() => ({}));
    await env.DB.prepare(
      `UPDATE products SET slug=?,name=?,tagline=?,badge=?,description=?,image_url=?,header_color=?,features=?,cta_label=?,cta_url=?,sort_order=?,is_published=?,updated_at=datetime('now') WHERE id=?`
    ).bind(sanitise(b.slug,80),sanitise(b.name,200),sanitise(b.tagline,300),sanitise(b.badge,50),
           sanitiseRaw(b.description,5000),sanitise(b.image_url,500),sanitise(b.header_color,20)||'#111827',
           JSON.stringify(b.features||[]),sanitise(b.cta_label,50),sanitise(b.cta_url,500),
           b.sort_order||0,b.is_published===false?0:1,Number(id)).run();
    await cacheInvalidatePrefix(env,'product');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'update',resource:'products',resource_id:id,request});
    return jsonResponse({success:true},200,request,env);
  }
  if (request.method==='DELETE'&&id){
    await env.DB.prepare(`DELETE FROM products WHERE id=?`).bind(Number(id)).run();
    await cacheInvalidatePrefix(env,'product');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'delete',resource:'products',resource_id:id,request});
    return jsonResponse({success:true},200,request,env);
  }
  return errorResponse('Method not allowed',405,null,request,env);
}

// ── APP STORE CRUD ─────────────────────────────────────────────
export async function adminApps(request, env, id) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;

  if (request.method === 'GET' && !id) {
    const { results } = await env.DB.prepare(`SELECT * FROM apps ORDER BY release_date DESC, id DESC`).all();
    return jsonResponse(results.map(row => ({ ...row, screenshots: J(row.screenshots) })), 200, request, env);
  }
  if (request.method === 'GET' && id) {
    const row = await env.DB.prepare(`SELECT * FROM apps WHERE id = ?`).bind(Number(id)).first();
    if (!row) return errorResponse('Not found', 404, null, request, env);
    return jsonResponse({ ...row, screenshots: J(row.screenshots) }, 200, request, env);
  }
  if (request.method === 'POST' || (request.method === 'PUT' && id)) {
    const body = await request.json().catch(() => ({}));
    const errors = validateApp(body);
    if (errors.length) return errorResponse('Validation failed', 422, errors, request, env);

    const values = [
      sanitise(body.slug, 120),
      sanitise(body.name, 200),
      sanitiseRaw(body.icon_url, 1000),
      sanitiseRaw(body.description, 5000),
      JSON.stringify(body.screenshots || []),
      sanitise(body.version, 50),
      sanitise(body.file_size, 50),
      body.release_date,
      sanitise(body.compatibility, 500),
      sanitiseRaw(body.download_url, 1000),
      sanitiseRaw(body.install_guidance, 5000),
      body.is_published === true || body.is_published === 1 ? 1 : 0,
    ];

    if (request.method === 'POST') {
      const result = await env.DB.prepare(
        `INSERT INTO apps (slug, name, icon_url, description, screenshots, version, file_size,
                           release_date, compatibility, download_url, install_guidance, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(...values).run();
      await auditLog(env.DB, { actor_type: 'admin', actor_id: auth.user.id, actor_name: auth.user.full_name, action: 'create', resource: 'apps', resource_id: result.meta.last_row_id, request });
      await cacheInvalidatePrefix(env, 'app');
      return jsonResponse({ success: true, id: result.meta.last_row_id }, 201, request, env);
    }

    await env.DB.prepare(
      `UPDATE apps
       SET slug=?, name=?, icon_url=?, description=?, screenshots=?, version=?, file_size=?,
           release_date=?, compatibility=?, download_url=?, install_guidance=?, is_published=?,
           updated_at=datetime('now')
       WHERE id=?`
    ).bind(...values, Number(id)).run();
    await auditLog(env.DB, { actor_type: 'admin', actor_id: auth.user.id, actor_name: auth.user.full_name, action: 'update', resource: 'apps', resource_id: id, request });
    await cacheInvalidatePrefix(env, 'app');
    return jsonResponse({ success: true }, 200, request, env);
  }
  if (request.method === 'DELETE' && id) {
    await env.DB.prepare(`DELETE FROM apps WHERE id=?`).bind(Number(id)).run();
    await auditLog(env.DB, { actor_type: 'admin', actor_id: auth.user.id, actor_name: auth.user.full_name, action: 'delete', resource: 'apps', resource_id: id, request });
    await cacheInvalidatePrefix(env, 'app');
    return jsonResponse({ success: true }, 200, request, env);
  }
  return errorResponse('Method not allowed', 405, null, request, env);
}

// ── NEWSLETTERS CRUD ─────────────────────────────────────────────
export async function adminNewsletters(request, env, id) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;
  if (request.method==='GET'&&!id){
    const {results}=await env.DB.prepare(`SELECT id,issue_number,title,tag,published_at,is_published FROM newsletters ORDER BY issue_number DESC`).all();
    return jsonResponse(results,200,request,env);
  }
  if (request.method==='GET'&&id){
    const row=await env.DB.prepare(`SELECT * FROM newsletters WHERE id=?`).bind(Number(id)).first();
    if(!row) return errorResponse('Not found',404,null,request,env);
    return jsonResponse(row,200,request,env);
  }
  if (request.method==='POST'){
    const b=await request.json().catch(()=>({}));
    if(!b.issue_number||!b.title) return errorResponse('issue_number and title are required',422,null,request,env);
    const r=await env.DB.prepare(
      `INSERT INTO newsletters (issue_number,title,excerpt,content,tag,image_url,published_at,is_published) VALUES (?,?,?,?,?,?,?,?)`
    ).bind(Number(b.issue_number),sanitise(b.title,300),sanitise(b.excerpt,500),sanitiseRaw(b.content,50000),
           sanitise(b.tag,100),sanitise(b.image_url,500),b.published_at||null,b.is_published===false?0:1).run();
    await cacheInvalidatePrefix(env,'newsletter');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'create',resource:'newsletters',resource_id:r.meta.last_row_id,request});
    return jsonResponse({success:true,id:r.meta.last_row_id},201,request,env);
  }
  if (request.method==='PUT'&&id){
    const b=await request.json().catch(()=>({}));
    await env.DB.prepare(
      `UPDATE newsletters SET issue_number=?,title=?,excerpt=?,content=?,tag=?,image_url=?,published_at=?,is_published=?,updated_at=datetime('now') WHERE id=?`
    ).bind(Number(b.issue_number),sanitise(b.title,300),sanitise(b.excerpt,500),sanitiseRaw(b.content,50000),
           sanitise(b.tag,100),sanitise(b.image_url,500),b.published_at||null,b.is_published===false?0:1,Number(id)).run();
    await cacheInvalidatePrefix(env,'newsletter');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'update',resource:'newsletters',resource_id:id,request});
    return jsonResponse({success:true},200,request,env);
  }
  if (request.method==='DELETE'&&id){
    await env.DB.prepare(`DELETE FROM newsletters WHERE id=?`).bind(Number(id)).run();
    await cacheInvalidatePrefix(env,'newsletter');
    return jsonResponse({success:true},200,request,env);
  }
  return errorResponse('Method not allowed',405,null,request,env);
}

// ── PUBLICATIONS CRUD ────────────────────────────────────────────
const PUBLICATION_TYPES = ['research', 'press', 'event'];

function isHttpUrl(value) {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function validatePublication(body) {
  const errors = [];
  if (typeof body.slug !== 'string' || validators.slug(body.slug)) errors.push('A valid slug is required');
  if (typeof body.title !== 'string' || !body.title.trim()) errors.push('Title is required');
  if (typeof body.summary !== 'string' || !body.summary.trim()) errors.push('Summary is required');
  if (!PUBLICATION_TYPES.includes(body.content_type)) errors.push('content_type must be research, press, or event');
  if (typeof body.published_at !== 'string' || !Number.isFinite(Date.parse(body.published_at))) errors.push('A valid published_at date is required');
  if (!isHttpUrl(body.cover_url)) errors.push('cover_url must be an http or https URL');
  if (!isHttpUrl(body.media_url)) errors.push('media_url must be an http or https URL');
  if (body.content !== undefined && body.content !== null && typeof body.content !== 'string') errors.push('Content must be text');
  if (body.slug && String(body.slug).length > 120) errors.push('Slug must not exceed 120 characters');
  if (body.title && String(body.title).length > 300) errors.push('Title must not exceed 300 characters');
  if (body.summary && String(body.summary).length > 1000) errors.push('Summary must not exceed 1000 characters');
  if (body.content && String(body.content).length > 50000) errors.push('Content must not exceed 50000 characters');
  if (body.cover_url && String(body.cover_url).length > 1000) errors.push('cover_url must not exceed 1000 characters');
  if (body.media_url && String(body.media_url).length > 1000) errors.push('media_url must not exceed 1000 characters');
  return errors;
}

export async function adminPublications(request, env, id) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;

  if (request.method === 'GET' && !id) {
    const { results } = await env.DB.prepare(
      `SELECT id, slug, content_type, title, summary, published_at, cover_url, media_url, is_published
       FROM publications ORDER BY published_at DESC, id DESC`
    ).all();
    return jsonResponse(results, 200, request, env);
  }

  if (request.method === 'GET' && id) {
    const row = await env.DB.prepare(`SELECT * FROM publications WHERE id = ?`).bind(Number(id)).first();
    if (!row) return errorResponse('Publication not found', 404, null, request, env);
    return jsonResponse(row, 200, request, env);
  }

  if (request.method === 'POST' || (request.method === 'PUT' && id)) {
    const body = await request.json().catch(() => ({}));
    const errors = validatePublication(body);
    if (errors.length) return errorResponse('Validation failed', 422, errors, request, env);

    const values = [
      sanitise(body.slug, 120),
      body.content_type,
      sanitiseRaw(body.title, 300),
      sanitiseRaw(body.summary, 1000),
      sanitiseRaw(body.content, 50000),
      body.published_at,
      sanitiseRaw(body.cover_url, 1000),
      sanitiseRaw(body.media_url, 1000),
      body.is_published === true || body.is_published === 1 ? 1 : 0,
    ];

    if (request.method === 'POST') {
      const result = await env.DB.prepare(
        `INSERT INTO publications (slug, content_type, title, summary, content, published_at, cover_url, media_url, is_published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(...values).run();
      await auditLog(env.DB, { actor_type: 'admin', actor_id: auth.user.id, actor_name: auth.user.full_name, action: 'create', resource: 'publications', resource_id: result.meta.last_row_id, request });
      await cacheInvalidatePrefix(env, 'publication');
      return jsonResponse({ success: true, id: result.meta.last_row_id }, 201, request, env);
    }

    await env.DB.prepare(
      `UPDATE publications
       SET slug=?, content_type=?, title=?, summary=?, content=?, published_at=?, cover_url=?, media_url=?, is_published=?, updated_at=datetime('now')
       WHERE id=?`
    ).bind(...values, Number(id)).run();
    await auditLog(env.DB, { actor_type: 'admin', actor_id: auth.user.id, actor_name: auth.user.full_name, action: 'update', resource: 'publications', resource_id: id, request });
    await cacheInvalidatePrefix(env, 'publication');
    return jsonResponse({ success: true }, 200, request, env);
  }

  if (request.method === 'DELETE' && id) {
    await env.DB.prepare(`DELETE FROM publications WHERE id = ?`).bind(Number(id)).run();
    await auditLog(env.DB, { actor_type: 'admin', actor_id: auth.user.id, actor_name: auth.user.full_name, action: 'delete', resource: 'publications', resource_id: id, request });
    await cacheInvalidatePrefix(env, 'publication');
    return jsonResponse({ success: true }, 200, request, env);
  }

  return errorResponse('Method not allowed', 405, null, request, env);
}

// ── JOBS CRUD ────────────────────────────────────────────────────
export async function adminJobs(request, env, id) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;
  if (request.method==='GET'&&!id){
    const {results}=await env.DB.prepare(`SELECT * FROM jobs ORDER BY created_at DESC`).all();
    return jsonResponse(results.map(r=>({...r,requirements:J(r.requirements),nice_to_have:J(r.nice_to_have)})),200,request,env);
  }
  if (request.method==='POST'){
    const b=await request.json().catch(()=>({}));
    if(!b.title||!b.department||!b.type) return errorResponse('title, department, type are required',422,null,request,env);
    const r=await env.DB.prepare(
      `INSERT INTO jobs (title,department,type,location,experience,description,requirements,nice_to_have,image_url,is_active) VALUES (?,?,?,?,?,?,?,?,?,?)`
    ).bind(sanitise(b.title,200),b.department,b.type,sanitise(b.location,100),sanitise(b.experience,50),
           sanitiseRaw(b.description,3000),JSON.stringify(b.requirements||[]),JSON.stringify(b.nice_to_have||[]),
           sanitise(b.image_url,500),b.is_active===false?0:1).run();
    await cacheInvalidatePrefix(env,'job');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'create',resource:'jobs',resource_id:r.meta.last_row_id,request});
    return jsonResponse({success:true,id:r.meta.last_row_id},201,request,env);
  }
  if (request.method==='PUT'&&id){
    const b=await request.json().catch(()=>({}));
    await env.DB.prepare(
      `UPDATE jobs SET title=?,department=?,type=?,location=?,experience=?,description=?,requirements=?,nice_to_have=?,image_url=?,is_active=?,updated_at=datetime('now') WHERE id=?`
    ).bind(sanitise(b.title,200),b.department,b.type,sanitise(b.location,100),sanitise(b.experience,50),
           sanitiseRaw(b.description,3000),JSON.stringify(b.requirements||[]),JSON.stringify(b.nice_to_have||[]),
           sanitise(b.image_url,500),b.is_active===false?0:1,Number(id)).run();
    await cacheInvalidatePrefix(env,'job');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'update',resource:'jobs',resource_id:id,request});
    return jsonResponse({success:true},200,request,env);
  }
  if (request.method==='DELETE'&&id){
    await env.DB.prepare(`DELETE FROM jobs WHERE id=?`).bind(Number(id)).run();
    await cacheInvalidatePrefix(env,'job');
    return jsonResponse({success:true},200,request,env);
  }
  return errorResponse('Method not allowed',405,null,request,env);
}

// ── APPLICATIONS (read + status update) ─────────────────────────
export async function adminApplications(request, env, id) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;
  if (request.method==='GET'&&!id){
    const url=new URL(request.url);
    const {page,perPage}=pg(url);
    const status=url.searchParams.get('status')||null;
    const offset=(page-1)*perPage;
    let q=`SELECT * FROM applications`, params=[];
    if(status){q+=` WHERE status=?`;params.push(status);}
    q+=` ORDER BY submitted_at DESC LIMIT ? OFFSET ?`;
    const countQ=status?`SELECT COUNT(*) n FROM applications WHERE status=?`:`SELECT COUNT(*) n FROM applications`;
    const total=(await env.DB.prepare(countQ).bind(...(status?[status]:[])).first()).n;
    const {results}=await env.DB.prepare(q).bind(...params,perPage,offset).all();
    return listResponse(results,total,page,perPage,request,env);
  }
  if (request.method==='GET'&&id){
    const row=await env.DB.prepare(`SELECT * FROM applications WHERE id=?`).bind(Number(id)).first();
    if(!row) return errorResponse('Not found',404,null,request,env);
    return jsonResponse(row,200,request,env);
  }
  if (request.method==='PATCH'&&id){
    const {status}=await request.json().catch(()=>({}));
    const allowed=['new','reviewing','shortlisted','rejected'];
    if(!allowed.includes(status)) return errorResponse('Invalid status',422,null,request,env);
    await env.DB.prepare(`UPDATE applications SET status=?,updated_at=datetime('now') WHERE id=?`).bind(status,Number(id)).run();
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'update',resource:'applications',resource_id:id,detail:{status},request});
    return jsonResponse({success:true},200,request,env);
  }
  return errorResponse('Method not allowed',405,null,request,env);
}

// ── SUBSCRIBERS ──────────────────────────────────────────────────
export async function adminSubscribers(request, env) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;
  const url=new URL(request.url);
  const {page,perPage}=pg(url);
  const offset=(page-1)*perPage;
  const total=(await env.DB.prepare(`SELECT COUNT(*) n FROM subscribers`).first()).n;
  const {results}=await env.DB.prepare(`SELECT * FROM subscribers ORDER BY subscribed_at DESC LIMIT ? OFFSET ?`).bind(perPage,offset).all();
  return listResponse(results,total,page,perPage,request,env);
}

// ── EMPLOYEES CRUD ───────────────────────────────────────────────
export async function adminEmployees(request, env, id) {
  const auth = await requireSuperAdmin(request, env);
  if (auth.error) return auth.error;
  if (request.method==='GET'&&!id){
    const {results}=await env.DB.prepare(`SELECT id,employee_id,full_name,initials,department,role_title,is_leadership,is_active,created_at FROM employees ORDER BY full_name ASC`).all();
    return jsonResponse(results,200,request,env);
  }
  if (request.method==='POST'){
    const b=await request.json().catch(()=>({}));
    if(!b.employee_id||!b.password||!b.full_name) return errorResponse('employee_id, password, full_name required',422,null,request,env);
    const hash=await hashPassword(b.password,env.ARGON2_PEPPER||'');
    const r=await env.DB.prepare(
      `INSERT INTO employees (employee_id,password_hash,full_name,initials,department,role_title,is_leadership) VALUES (?,?,?,?,?,?,?)`
    ).bind(b.employee_id.toUpperCase(),hash,sanitise(b.full_name,120),sanitise(b.initials,4),sanitise(b.department,100),sanitise(b.role_title,100),b.is_leadership===true?1:0).run();
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'create',resource:'employees',resource_id:r.meta.last_row_id,request});
    return jsonResponse({success:true,id:r.meta.last_row_id},201,request,env);
  }
  if (request.method==='PUT'&&id){
    const b=await request.json().catch(()=>({}));
    const updates=['full_name=?','initials=?','department=?','role_title=?','is_active=?'];
    const params=[sanitise(b.full_name,120),sanitise(b.initials,4),sanitise(b.department,100),sanitise(b.role_title,100),b.is_active===false?0:1];
    if (Object.hasOwn(b, 'is_leadership')) {
      updates.push('is_leadership=?');
      params.push(b.is_leadership===true?1:0);
    }
    if(b.password){updates.push('password_hash=?');params.push(await hashPassword(b.password,env.ARGON2_PEPPER||''));}
    params.push(Number(id));
    await env.DB.prepare(`UPDATE employees SET ${updates.join(',')},updated_at=datetime('now') WHERE id=?`).bind(...params).run();
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'update',resource:'employees',resource_id:id,request});
    return jsonResponse({success:true},200,request,env);
  }
  return errorResponse('Method not allowed',405,null,request,env);
}

// ── SITE SETTINGS ────────────────────────────────────────────────
export async function adminSettings(request, env) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;
  if (request.method==='GET'){
    const {results}=await env.DB.prepare(`SELECT key,value,updated_at FROM site_settings ORDER BY key ASC`).all();
    return jsonResponse(results,200,request,env);
  }
  if (request.method==='PUT'){
    const b=await request.json().catch(()=>({}));
    const entries=Object.entries(b);
    if(!entries.length) return errorResponse('No settings provided',400,null,request,env);
    for(const [key,value] of entries){
      await env.DB.prepare(
        `INSERT INTO site_settings (key,value,updated_at) VALUES (?,?,datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`
      ).bind(sanitise(key,100),sanitise(String(value),2000)).run();
    }
    await cacheInvalidatePrefix(env,'settings');
    await auditLog(env.DB,{actor_type:'admin',actor_id:auth.user.id,actor_name:auth.user.full_name,action:'update',resource:'site_settings',detail:{keys:Object.keys(b)},request});
    return jsonResponse({success:true},200,request,env);
  }
  return errorResponse('Method not allowed',405,null,request,env);
}

// ── AUDIT LOGS ───────────────────────────────────────────────────
export async function adminAuditLogs(request, env) {
  const auth = await requireAdmin(request, env);
  if (auth.error) return auth.error;
  const url=new URL(request.url);
  const {page,perPage}=pg(url);
  const offset=(page-1)*perPage;
  const resource=url.searchParams.get('resource')||null;
  let q=`SELECT * FROM audit_logs`,params=[];
  if(resource){q+=` WHERE resource=?`;params.push(resource);}
  q+=` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
  const countQ=resource?`SELECT COUNT(*) n FROM audit_logs WHERE resource=?`:`SELECT COUNT(*) n FROM audit_logs`;
  const total=(await env.DB.prepare(countQ).bind(...(resource?[resource]:[])).first()).n;
  const {results}=await env.DB.prepare(q).bind(...params,perPage,offset).all();
  return listResponse(results,total,page,perPage,request,env);
}
