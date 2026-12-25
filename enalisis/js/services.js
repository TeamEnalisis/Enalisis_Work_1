/* ============================================================
   Enalisis — Services Page  (js/services.js)
   All data from API. TDD §11.
   ============================================================ */

import { API } from './api.js';

async function renderServices() {
  const grid = document.getElementById('services-api-grid');
  if (!grid) return;
  grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--gray-400)">Loading services...</div>';
  try {
    const services = await API.getServices();
    grid.innerHTML = '';
    services.forEach(s => {
      const div = document.createElement('div');
      div.className = 'service-card fade-in';
      div.onclick = () => openServiceDetail(s.slug);
      div.innerHTML = `
        ${s.image_url
          ? `<div style="height:140px;overflow:hidden;margin:-40px -32px 24px"><img src="${s.image_url}" alt="${s.title}" style="width:100%;height:100%;object-fit:cover;filter:saturate(.35) brightness(.7)"></div>`
          : `<div class="sc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>`}
        <div class="sc-title">${s.title}</div>
        <p class="sc-desc">${s.subtitle || ''}</p>
        <span class="sc-link" style="cursor:pointer">View details <svg viewBox="0 0 24 24" style="width:14px;height:14px;display:inline-block;vertical-align:middle"><path d="M5 12h14M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>`;
      grid.appendChild(div);
    });
    const obs = new IntersectionObserver(e => e.forEach(x => { if (x.isIntersecting) x.target.classList.add('visible'); }), { threshold: 0.1 });
    grid.querySelectorAll('.fade-in').forEach(el => obs.observe(el));
  } catch (error) {
    console.error('Failed to load services:', error);
    const message = document.createElement('p');
    message.style.cssText = 'grid-column:1/-1;text-align:center;padding:32px;color:#c00;font-size:14px';
    message.textContent = `Failed to load services: ${error.message}`;
    const retry = document.createElement('button');
    retry.className = 'btn btn-blue-outline';
    retry.type = 'button';
    retry.textContent = 'Try again';
    retry.addEventListener('click', renderServices);
    grid.replaceChildren(message, retry);
  }
}

async function openServiceDetail(slug) {
  const overlay = document.getElementById('service-detail-overlay');
  const titleEl = document.getElementById('service-detail-title');
  const bodyEl  = document.getElementById('service-detail-body');
  if (!overlay) return;
  overlay.classList.add('open');
  if (titleEl) titleEl.textContent = '';
  if (bodyEl)  bodyEl.innerHTML = '<div style="padding:48px;text-align:center;color:var(--gray-400)">Loading...</div>';
  try {
    const s = await API.getService(slug);
    if (titleEl) titleEl.textContent = s.title;
    const feats = (s.features || []).map(f => `<li style="padding:7px 0;border-bottom:1px solid var(--gray-100);font-size:14px;color:var(--gray-700)">${f}</li>`).join('');
    const stats = (s.stats || []).map(st =>
      `<div style="background:var(--blue-light);border-radius:var(--radius);padding:18px;text-align:center">
         <div style="font-family:var(--font-head);font-size:30px;font-weight:800;color:var(--blue);line-height:1">${st.value}</div>
         <div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--gray-500);margin-top:5px">${st.label}</div>
       </div>`).join('');
    if (bodyEl) bodyEl.innerHTML = `
      ${s.image_url ? `<img src="${s.image_url}" alt="${s.title}" style="width:100%;height:200px;object-fit:cover;border-radius:var(--radius);margin-bottom:24px;filter:saturate(.45)">` : ''}
      <p style="font-size:15px;color:var(--gray-600);line-height:1.8;margin-bottom:24px">${s.description || ''}</p>
      ${stats ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-bottom:28px">${stats}</div>` : ''}
      ${feats ? `<div><div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--gray-500);margin-bottom:10px">What is Included</div><ul style="list-style:none">${feats}</ul></div>` : ''}`;
  } catch {
    if (bodyEl) bodyEl.innerHTML = '<div style="color:#c00;padding:24px">Failed to load service details. Please try again.</div>';
  }
}

function closeServiceDetail() {
  document.getElementById('service-detail-overlay')?.classList.remove('open');
}

document.addEventListener('DOMContentLoaded', () => {
  renderServices();
  const overlay = document.getElementById('service-detail-overlay');
  if (overlay) overlay.addEventListener('click', e => { if (e.target === overlay) closeServiceDetail(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeServiceDetail(); });
});

window.closeServiceDetail = closeServiceDetail;
