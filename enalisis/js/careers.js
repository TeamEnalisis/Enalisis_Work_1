/* ============================================================
   Enalisis — Careers Page  (js/careers.js)
   All data from API. TDD §14.
   ============================================================ */

import { API } from './api.js';

let currentFilter = 'all';

async function renderJobs() {
  const list = document.getElementById('jobs-list');
  if (!list) return;
  list.innerHTML = '<div style="padding:40px;text-align:center;color:var(--gray-400)">Loading positions...</div>';
  try {
    const typeMap = { full:true, intern:true, contract:true };
    const deptMap = { security:true, engineering:true, operations:true, hr:true };
    const type = typeMap[currentFilter] ? currentFilter : null;
    const dept = deptMap[currentFilter] ? currentFilter : null;
    const jobs = await API.getJobs(type, dept);

    list.innerHTML = '';
    if (!jobs.length) {
      list.innerHTML = '<div style="padding:40px;text-align:center;color:var(--gray-400);font-size:15px">No openings match this filter right now.</div>';
      return;
    }
    jobs.forEach(j => {
      const badgeMap = { full:['Full-Time','badge-full'], intern:['Internship','badge-intern'], contract:['Contract','badge-contract'] };
      const [badge, badgeClass] = badgeMap[j.type] || ['Open','badge-full'];
      const card = document.createElement('article');
      card.className = 'job-item';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `Review and apply for ${j.title}`);
      card.addEventListener('click', () => openJobModal(j.id));
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openJobModal(j.id);
        }
      });

      const info = document.createElement('div');
      info.className = 'ji-info';
      const title = document.createElement('h3');
      title.className = 'ji-title';
      title.textContent = j.title || '';
      const meta = document.createElement('div');
      meta.className = 'ji-meta';
      [j.location, j.experience, j.department].filter(Boolean).forEach(value => {
        const item = document.createElement('span');
        item.textContent = value;
        meta.append(item);
      });
      info.append(title, meta);

      const badgeElement = document.createElement('span');
      badgeElement.className = `ji-badge ${badgeClass}`;
      badgeElement.textContent = badge;
      card.append(info, badgeElement);
      list.append(card);
    });
  } catch (e) {
    list.innerHTML = '<div style="padding:40px;text-align:center;color:#c00;font-size:14px">Failed to load positions. Please try again.</div>';
  }
}

async function openJobModal(id) {
  const modal  = document.getElementById('apply-modal');
  const roleEl = document.getElementById('apply-role');
  const detail = document.getElementById('job-detail');
  if (modal)  modal.classList.add('open');
  if (roleEl) roleEl.textContent = 'Loading...';
  if (detail) detail.replaceChildren();
  document.getElementById('apply-name')?.focus();

  try {
    const job = await API.getJob(id);
    if (roleEl) roleEl.textContent = job.title;
    document.getElementById('apply-job-id').value    = job.id;
    document.getElementById('apply-job-title').value = job.title;
    document.getElementById('apply-role-type').value =
      ({ full: 'Full-Time', intern: 'Internship', contract: 'Contract' })[job.type] || 'Full-Time';

    if (detail) {
      const imageUrl = safeImageUrl(job.image_url);
      if (imageUrl) {
        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = '';
        image.loading = 'lazy';
        image.style.cssText = 'width:100%;height:140px;object-fit:cover;border-radius:var(--radius);margin-bottom:16px;filter:saturate(.4)';
        detail.append(image);
      }
      if (job.description) {
        const description = document.createElement('p');
        description.textContent = job.description;
        description.style.cssText = 'font-size:14px;color:var(--gray-600);line-height:1.75;margin-bottom:16px';
        detail.append(description);
      }
      appendJobList(detail, 'Requirements', job.requirements, 'var(--gray-700)');
      appendJobList(detail, 'Nice to Have', job.nice_to_have, 'var(--gray-500)');
    }
  } catch {
    if (roleEl) roleEl.textContent = 'Error loading role details';
  }
}

function appendJobList(container, title, values, color) {
  if (!Array.isArray(values) || !values.length) return;
  const section = document.createElement('section');
  section.style.marginBottom = '14px';
  const heading = document.createElement('h4');
  heading.textContent = title;
  heading.style.cssText = `font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:${color};margin-bottom:8px`;
  const list = document.createElement('ul');
  list.style.listStyle = 'none';
  values.forEach(value => {
    const item = document.createElement('li');
    item.textContent = value;
    item.style.cssText = `padding:5px 0;border-bottom:1px solid var(--gray-100);font-size:14px;color:${color}`;
    list.append(item);
  });
  section.append(heading, list);
  container.append(section);
}

function safeImageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, window.location.href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function filterJobs(filter, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentFilter = filter;
  renderJobs();
}

function closeApplyModal() {
  document.getElementById('apply-modal')?.classList.remove('open');
}

async function submitApplication() {
  const btn = document.getElementById('apply-submit-btn');
  const data = {
    job_id:       document.getElementById('apply-job-id')?.value    || null,
    job_title:    document.getElementById('apply-job-title')?.value  || '',
    full_name:    document.getElementById('apply-name')?.value       || '',
    email:        document.getElementById('apply-email')?.value      || '',
    phone:        document.getElementById('apply-phone')?.value      || '',
    linkedin_url: document.getElementById('apply-linkedin')?.value   || '',
    resume_url:   document.getElementById('apply-resume')?.value     || '',
    role_type:    document.getElementById('apply-role-type')?.value  || 'Full-Time',
    cover_note:   document.getElementById('apply-cover')?.value      || '',
    cf_turnstile_response: '',
  };
  if (!data.full_name.trim()) { alert('Please enter your full name.'); return; }
  if (!data.email.trim() || !data.email.includes('@')) { alert('Please enter a valid email address.'); return; }
  if (!data.job_title) { alert('No role selected. Please choose a position first.'); return; }

  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }
  try {
    data.cf_turnstile_response = await window.enalisisGetTurnstileToken();
    await API.applyJob(data);
    closeApplyModal();
    setTimeout(() => alert('Your application was submitted.'), 100);
  } catch (e) {
    const detail = e.data?.detail;
    alert(detail ? detail.join('\n') : (e.data?.error || 'Submission failed. Please try again.'));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Submit Application'; }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderJobs();
  const overlay = document.getElementById('apply-modal');
  if (overlay) overlay.addEventListener('click', e => { if (e.target === overlay) closeApplyModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeApplyModal(); });
});

window.filterJobs        = filterJobs;
window.closeApplyModal   = closeApplyModal;
window.submitApplication = submitApplication;
