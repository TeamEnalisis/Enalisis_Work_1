// ================================================================
// Enalisis — Input Validation  (workers/lib/validate.js)
// TDD §24: Server-side validation for all inputs
// TDD §25: All D1 access uses parameterised queries (enforced here
//          by ensuring validated data is only passed as bind params)
// ================================================================

const EMAIL_RE   = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PHONE_RE   = /^\+?[0-9\s\-().]{7,20}$/;
const EMP_ID_RE  = /^[A-Z]{2,8}-[0-9]{3,6}$/;
const SLUG_RE    = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const URL_RE     = /^https?:\/\/.{3,}/;

// ── Generic field validators ─────────────────────────────────────
export const validators = {
  required: (v, field) => (!v || !String(v).trim())
    ? `${field} is required` : null,

  email: (v) => (!EMAIL_RE.test(String(v || '').trim()))
    ? 'Valid email address is required' : null,

  phone: (v) => v && !PHONE_RE.test(String(v).trim())
    ? 'Invalid phone number format' : null,

  url: (v, field = 'URL') => v && !URL_RE.test(String(v).trim())
    ? `${field} must be a valid URL starting with https://` : null,

  slug: (v) => !SLUG_RE.test(String(v || '').trim())
    ? 'Slug must be lowercase letters, numbers, and hyphens only' : null,

  maxLen: (v, max, field) => v && String(v).length > max
    ? `${field} must not exceed ${max} characters` : null,

  minLen: (v, min, field) => v && String(v).length < min
    ? `${field} must be at least ${min} characters` : null,

  employeeId: (v) => !EMP_ID_RE.test(String(v || '').trim().toUpperCase())
    ? 'Employee ID must follow the format ENA-XXXX' : null,

  oneOf: (v, options, field) => !options.includes(v)
    ? `${field} must be one of: ${options.join(', ')}` : null,

  integer: (v, field) => !Number.isInteger(Number(v))
    ? `${field} must be an integer` : null,
};

// ── Sanitise strings (TDD §24, §26) ──────────────────────────────
export function sanitise(str, maxLen = 2000) {
  if (str === null || str === undefined) return null;
  return String(str)
    .trim()
    .slice(0, maxLen)
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

// Raw (no HTML encode) — only use for fields that go through further processing
export function sanitiseRaw(str, maxLen = 2000) {
  if (str === null || str === undefined) return null;
  return String(str).trim().slice(0, maxLen);
}

// ── Application form validation ───────────────────────────────────
export function validateApplication(body) {
  const errors = [];
  const err    = (e) => { if (e) errors.push(e); };

  err(validators.required(body.job_title, 'Job title'));
  err(validators.required(body.full_name, 'Full name'));
  err(validators.maxLen(body.full_name, 120, 'Full name'));
  err(validators.required(body.email, 'Email'));
  err(validators.email(body.email));
  err(validators.phone(body.phone));
  err(validators.url(body.linkedin_url, 'LinkedIn URL'));
  err(validators.url(body.resume_url, 'Resume URL'));
  err(validators.maxLen(body.cover_note, 3000, 'Cover note'));
  err(validators.oneOf(body.role_type, ['Full-Time','Internship','Contract'], 'Role type'));

  return errors;
}

// ── App store validation ───────────────────────────────────────────
export function validateApp(body) {
  const errors = [];
  const err    = (e) => { if (e) errors.push(e); };

  err(validators.required(body.slug, 'Slug'));
  err(validators.slug(body.slug));
  err(validators.required(body.name, 'Name'));
  err(validators.maxLen(body.name, 200, 'Name'));
  err(validators.required(body.version, 'Version'));
  err(validators.maxLen(body.version, 50, 'Version'));
  err(validators.required(body.file_size, 'File size'));
  err(validators.maxLen(body.file_size, 50, 'File size'));
  err(validators.required(body.release_date, 'Release date'));
  err(validators.required(body.compatibility, 'Compatibility'));
  err(validators.maxLen(body.compatibility, 500, 'Compatibility'));
  err(validators.required(body.download_url, 'Download URL'));
  err(validators.url(body.download_url, 'Download URL'));
  err(validators.maxLen(body.install_guidance, 5000, 'Install guidance'));

  return errors;
}

// ── Newsletter subscribe validation ───────────────────────────────
export function validateSubscribe(body) {
  const errors = [];
  const err    = (e) => { if (e) errors.push(e); };
  err(validators.required(body.email, 'Email'));
  err(validators.email(body.email));
  return errors;
}

// ── Employee login validation ────────────────────────────────────
export function validateLogin(body) {
  const errors = [];
  const err    = (e) => { if (e) errors.push(e); };
  err(validators.required(body.employee_id, 'Employee ID'));
  err(validators.required(body.password, 'Password'));
  return errors;
}

// ── Admin login validation ────────────────────────────────────────
export function validateAdminLogin(body) {
  const errors = [];
  const err    = (e) => { if (e) errors.push(e); };
  err(validators.required(body.username, 'Username'));
  err(validators.required(body.password, 'Password'));
  return errors;
}

// ── File upload validation (TDD §28) ─────────────────────────────
const ALLOWED_MIME_RESUME = ['application/pdf','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
const ALLOWED_MIME_DOCS   = [...ALLOWED_MIME_RESUME, 'image/jpeg','image/png','image/webp',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain'];
const ALLOWED_EXT_RESUME  = ['.pdf','.doc','.docx'];
const ALLOWED_EXT_DOCS    = [...ALLOWED_EXT_RESUME,'.jpg','.jpeg','.png','.webp','.xlsx','.xls','.txt'];
const MAX_FILE_SIZE       = 5 * 1024 * 1024; // 5 MB

export function validateFileUpload(filename, contentType, size, type = 'document') {
  const errors = [];
  const ext    = ('.' + filename.split('.').pop()).toLowerCase();

  const allowedMime = type === 'resume' ? ALLOWED_MIME_RESUME : ALLOWED_MIME_DOCS;
  const allowedExt  = type === 'resume' ? ALLOWED_EXT_RESUME  : ALLOWED_EXT_DOCS;

  if (!allowedMime.includes(contentType)) {
    errors.push(`File type '${contentType}' is not permitted`);
  }
  if (!allowedExt.includes(ext)) {
    errors.push(`File extension '${ext}' is not permitted`);
  }
  if (size > MAX_FILE_SIZE) {
    errors.push(`File must not exceed ${MAX_FILE_SIZE / 1024 / 1024} MB`);
  }
  return errors;
}

// ── Randomise filename (TDD §28) ─────────────────────────────────
export function safeFilename(original) {
  const ext = ('.' + original.split('.').pop()).toLowerCase();
  return `${crypto.randomUUID()}${ext}`;
}
