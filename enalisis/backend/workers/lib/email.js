// ================================================================
// Enalisis — Email Service  (workers/lib/email.js)
// TDD §31: Resend delivers notifications to enalisisteam@gmail.com
// ================================================================

const FROM_NAME  = 'EnaLisis';
async function send(env, { to, subject, html }) {
  if (!env.RESEND_API_KEY) {
    console.warn('RESEND_API_KEY not set — skipping email:', subject);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method:  'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from:    `${FROM_NAME} <${env.FROM_EMAIL}>`,
      to:      Array.isArray(to) ? to : [to],
      subject,
      html,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    console.error('Resend error:', res.status, err);
  }
}

// ── Application notification to team ────────────────────────────
export async function emailNewApplication(env, app) {
  await send(env, {
    to:      env.TEAM_EMAIL,
    subject: `New Application: ${app.job_title} — ${app.full_name}`,
    html: `
<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;background:#f8f9fa;padding:24px">
  <div style="background:#0078d4;padding:20px 28px;border-radius:6px 6px 0 0">
    <span style="font-size:22px;font-weight:800;color:#fff;letter-spacing:-0.5px">Ena</span><span style="font-size:22px;font-weight:800;color:#e6f3fb">Lisis</span>
    <div style="color:rgba(255,255,255,.6);font-size:13px;margin-top:4px">New Job Application</div>
  </div>
  <div style="background:#fff;padding:28px;border:1px solid #e1e4e8;border-top:none;border-radius:0 0 6px 6px">
    <h2 style="color:#111827;font-size:20px;margin:0 0 4px">${app.full_name}</h2>
    <p style="color:#0078d4;font-weight:600;margin:0 0 24px;font-size:14px">Applied for: ${app.job_title}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;color:#374151">
      <tr><td style="padding:8px 0;color:#6b7280;width:140px;vertical-align:top">Email</td><td style="padding:8px 0">${app.email}</td></tr>
      <tr><td style="padding:8px 0;color:#6b7280;vertical-align:top">Phone</td><td style="padding:8px 0">${app.phone || 'Not provided'}</td></tr>
      <tr><td style="padding:8px 0;color:#6b7280;vertical-align:top">Role Type</td><td style="padding:8px 0">${app.role_type}</td></tr>
      <tr><td style="padding:8px 0;color:#6b7280;vertical-align:top">LinkedIn</td><td style="padding:8px 0">${app.linkedin_url ? `<a href="${app.linkedin_url}" style="color:#0078d4">${app.linkedin_url}</a>` : 'Not provided'}</td></tr>
      <tr><td style="padding:8px 0;color:#6b7280;vertical-align:top">Resume</td><td style="padding:8px 0">${app.resume_url ? `<a href="${app.resume_url}" style="color:#0078d4">View Resume</a>` : (app.resume_filename || 'Not provided')}</td></tr>
    </table>
    ${app.cover_note ? `<div style="margin-top:20px;padding:16px;background:#f0f7ff;border-left:3px solid #0078d4;border-radius:0 4px 4px 0"><p style="font-size:13px;color:#374151;margin:0;white-space:pre-wrap;line-height:1.6">${app.cover_note}</p></div>` : ''}
    <p style="font-size:12px;color:#a0a6b1;margin-top:24px;border-top:1px solid #f0f0f0;padding-top:16px">Submitted: ${new Date().toUTCString()}</p>
  </div>
</div>`,
  });
}

// ── Confirmation to applicant ────────────────────────────────────
export async function emailApplicationConfirmation(env, app) {
  await send(env, {
    to:      app.email,
    subject: `Application received — ${app.job_title} at EnaLisis`,
    html: `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f8f9fa;padding:24px">
  <div style="background:#0078d4;padding:20px 28px;border-radius:6px 6px 0 0">
    <span style="font-size:22px;font-weight:800;color:#fff">EnaLisis</span>
  </div>
  <div style="background:#fff;padding:28px;border:1px solid #e1e4e8;border-top:none;border-radius:0 0 6px 6px">
    <h2 style="color:#111827;font-size:20px">Thank you, ${app.full_name}</h2>
    <p style="color:#4b5563;line-height:1.8">We have received your application for <strong>${app.job_title}</strong>.</p>
    <p style="color:#4b5563;line-height:1.8">Thank you for your interest in EnaLisis.</p>
  </div>
</div>`,
  });
}

// ── Newsletter welcome ───────────────────────────────────────────
export async function emailNewsletterWelcome(env, email) {
  await send(env, {
    to:      email,
    subject: 'Welcome to the EnaLisis Intelligence Briefing',
    html: `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f8f9fa;padding:24px">
  <div style="background:#0078d4;padding:20px 28px;border-radius:6px 6px 0 0">
    <span style="font-size:22px;font-weight:800;color:#fff">EnaLisis</span>
    <div style="color:rgba(255,255,255,.6);font-size:13px;margin-top:4px">Intelligence Briefings</div>
  </div>
  <div style="background:#fff;padding:28px;border:1px solid #e1e4e8;border-top:none;border-radius:0 0 6px 6px">
    <h2 style="color:#111827">You are now subscribed</h2>
    <p style="color:#4b5563;line-height:1.8">This email confirms that your address was added to the EnaLisis mailing list.</p>
  </div>
</div>`,
  });
}

// ── New subscriber notification to team ──────────────────────────
export async function emailNewSubscriber(env, email) {
  await send(env, {
    to:      env.TEAM_EMAIL,
    subject: `New subscriber: ${email}`,
    html:    `<p style="font-family:Arial,sans-serif">New newsletter subscriber: <strong>${email}</strong><br><small>${new Date().toUTCString()}</small></p>`,
  });
}
