// ================================================================
// Enalisis — Form Handlers  (workers/handlers/forms.js)
// TDD §13: Newsletter subscription with email notification
// TDD §14, §15: Job application with resume storage in R2
// TDD §22: Turnstile verification on all public forms
// TDD §23: Rate limiting applied before processing
// ================================================================

import { jsonResponse, errorResponse }               from '../lib/response.js';
import { validateApplication, validateSubscribe,
         validateFileUpload, safeFilename, sanitise } from '../lib/validate.js';
import { rateLimit }                                  from '../middleware/rateLimit.js';
import { auditLog }                                   from '../lib/audit.js';
import { emailNewApplication, emailApplicationConfirmation,
         emailNewsletterWelcome, emailNewSubscriber }  from '../lib/email.js';

// ── Turnstile verification (TDD §22) ────────────────────────────
async function verifyTurnstile(token, env) {
  if (env.ENVIRONMENT === 'development' && !env.TURNSTILE_SECRET) return true;
  if (!env.TURNSTILE_SECRET || typeof token !== 'string' || !token) return false;
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `secret=${env.TURNSTILE_SECRET}&response=${token}`,
  });
  const data = await res.json();
  return data.success === true;
}

// ── POST /api/subscribe ──────────────────────────────────────────
export async function handleSubscribe(request, env) {
  const limited = await rateLimit(request, env, 'subscribe');
  if (limited) return limited;

  const body = await request.json().catch(() => ({}));

  // Turnstile check
  if (!await verifyTurnstile(body.cf_turnstile_response, env)) {
    return errorResponse('Bot protection check failed. Please try again.', 400, null, request, env);
  }

  const errors = validateSubscribe(body);
  if (errors.length) return errorResponse('Validation failed', 422, errors, request, env);

  const email = body.email.trim().toLowerCase();

  // Check existing
  const existing = await env.DB.prepare(
    `SELECT status FROM subscribers WHERE email = ?`
  ).bind(email).first();

  if (existing?.status === 'active') {
    return jsonResponse({ success: true, message: 'You are already subscribed.' }, 200, request, env);
  }

  await env.DB.prepare(`
    INSERT INTO subscribers (email, status)
    VALUES (?, 'active')
    ON CONFLICT(email) DO UPDATE SET status = 'active', unsubscribed_at = NULL
  `).bind(email).run();

  // Emails are fire-and-forget — do not await (TDD §31)
  Promise.allSettled([
    emailNewsletterWelcome(env, email),
    emailNewSubscriber(env, email),
  ]).catch(console.error);

  await auditLog(env.DB, { actor_type: 'system', action: 'create', resource: 'subscribers', detail: { email }, request });

  return jsonResponse({ success: true, message: 'Subscribed successfully. Check your inbox for a welcome email.' }, 201, request, env);
}

// ── POST /api/apply ──────────────────────────────────────────────
export async function handleApply(request, env) {
  const limited = await rateLimit(request, env, 'apply');
  if (limited) return limited;

  const body = await request.json().catch(() => ({}));

  // Turnstile check
  if (!await verifyTurnstile(body.cf_turnstile_response, env)) {
    return errorResponse('Bot protection check failed. Please try again.', 400, null, request, env);
  }

  const errors = validateApplication(body);
  if (errors.length) return errorResponse('Validation failed', 422, errors, request, env);

  // Sanitise all text inputs (TDD §24)
  const appData = {
    job_id:          body.job_id ? Number(body.job_id) : null,
    job_title:       sanitise(body.job_title, 200),
    full_name:       sanitise(body.full_name, 120),
    email:           body.email.trim().toLowerCase(),
    phone:           sanitise(body.phone, 30),
    linkedin_url:    sanitise(body.linkedin_url, 500),
    resume_url:      sanitise(body.resume_url, 500),
    role_type:       body.role_type,
    cover_note:      sanitise(body.cover_note, 3000),
  };

  const result = await env.DB.prepare(`
    INSERT INTO applications
      (job_id, job_title, full_name, email, phone, linkedin_url, resume_url, role_type, cover_note)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    appData.job_id, appData.job_title, appData.full_name, appData.email,
    appData.phone, appData.linkedin_url, appData.resume_url,
    appData.role_type, appData.cover_note
  ).run();

  const appId = result.meta.last_row_id;

  // Emails fire-and-forget
  Promise.allSettled([
    emailNewApplication(env, appData),
    emailApplicationConfirmation(env, appData),
  ]).catch(console.error);

  await auditLog(env.DB, {
    actor_type:  'system',
    action:      'create',
    resource:    'applications',
    resource_id: appId,
    detail:      { job_title: appData.job_title, email: appData.email },
    request,
  });

  return jsonResponse({
    success: true,
    id:      appId,
    message: 'Application submitted. You will receive a confirmation email shortly.',
  }, 201, request, env);
}

// ── POST /api/resume-upload ──────────────────────────────────────
// Returns a presigned R2 URL so browser uploads directly (TDD §15, §29)
export async function handleResumeUploadUrl(request, env) {
  const limited = await rateLimit(request, env, 'apply');
  if (limited) return limited;

  const body        = await request.json().catch(() => ({}));
  const { filename, content_type, size } = body;

  const errors = validateFileUpload(filename || '', content_type || '', size || 0, 'resume');
  if (errors.length) return errorResponse('File validation failed', 422, errors, request, env);

  const safe  = safeFilename(filename);
  const key   = `resumes/${safe}`;

  // Generate presigned R2 URL (valid 5 minutes)
  // R2 presigned PUT via S3-compatible API is not available on free tier without paid R2.
  // Return the key so the admin portal can finalise after upload via multipart.
  // For free tier: client sends file to /api/resume-upload POST as multipart/form-data.
  return jsonResponse({ key, safe_filename: safe, content_type, expires_in: 300 }, 200, request, env);
}

// ── POST /api/document-upload  ──────────────────────────────────
// Handles direct multipart upload from portal (TDD §28, §29)
export async function handleDocumentUpload(request, env, user) {
  const formData    = await request.formData();
  const file        = formData.get('file');
  if (!file) return errorResponse('file is required', 400, null, request, env);

  const errors = validateFileUpload(file.name, file.type, file.size, 'document');
  if (errors.length) return errorResponse('File validation failed', 422, errors, request, env);

  const safe  = safeFilename(file.name);
  const key   = `documents/${safe}`;

  // Upload to R2 (TDD §29)
  await env.R2.put(key, file.stream(), {
    httpMetadata: { contentType: file.type },
    customMetadata: {
      originalName:  file.name,
      uploaderName:  user.full_name,
      uploaderId:    String(user.id),
    },
  });

  const result = await env.DB.prepare(`
    INSERT INTO documents (uploader_id, name, r2_key, file_type, file_size)
    VALUES (?, ?, ?, ?, ?)
  `).bind(user.id, sanitise(file.name, 255), key, file.type, file.size).run();

  await auditLog(env.DB, {
    actor_type:  'employee',
    actor_id:    user.id,
    actor_name:  user.full_name,
    action:      'create',
    resource:    'documents',
    resource_id: result.meta.last_row_id,
    detail:      { filename: file.name, size: file.size },
    request,
  });

  return jsonResponse({ success: true, id: result.meta.last_row_id, key }, 201, request, env);
}
