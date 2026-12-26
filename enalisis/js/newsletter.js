/* ============================================================
   Enalisis — Newsletter Page  (js/newsletter.js)
   All data from API. No content in frontend. TDD §13.
   ============================================================ */

import { API } from './api.js';

let currentTag  = 'all';
let currentPage = 1;

async function renderNewsletters(tag, page) {
  const list = document.getElementById('newsletters-list');
  if (!list) return;
  list.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--gray-400)">Loading briefings...</div>';
  try {
    const resp  = await API.getNewsletters(tag, page);
    const items = resp.data || resp;
    const pagination = resp.pagination || null;

    list.innerHTML = '';
    if (!items.length) {
      list.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--gray-400)">No issues found for this filter.</div>';
      return;
    }
    items.forEach(n => list.appendChild(createNewsletterCard(n)));

    // Pagination
    if (pagination && pagination.pages > 1) {
      const pag = document.createElement('div');
      pag.style.cssText = 'grid-column:1/-1;display:flex;justify-content:center;gap:8px;margin-top:16px';
      for (let p = 1; p <= pagination.pages; p++) {
        const btn = document.createElement('button');
        btn.textContent = p;
        btn.style.cssText = `padding:8px 14px;border-radius:var(--radius);border:1px solid ${p===page?'var(--blue)':'var(--gray-300)'};background:${p===page?'var(--blue)':'#fff'};color:${p===page?'#fff':'var(--gray-700)'};cursor:pointer;font-size:13px;font-family:var(--font-body)`;
        btn.onclick = () => { currentPage = p; renderNewsletters(currentTag, p); };
        pag.appendChild(btn);
      }
      list.appendChild(pag);
    }

    // Re-trigger fade-in
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
    }, { threshold: 0.08 });
    list.querySelectorAll('.fade-in').forEach(el => obs.observe(el));
  } catch {
    list.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:#c00;font-size:14px">Failed to load briefings. Please try again.</div>';
  }
}

function createNewsletterCard(issue) {
  const card = document.createElement('article');
  card.className = 'nl-card fade-in';
  const imageUrl = safeImageUrl(issue.image_url);
  if (imageUrl) {
    const image = document.createElement('img');
    image.src = imageUrl;
    image.alt = '';
    image.loading = 'lazy';
    image.style.cssText = 'width:100%;height:160px;object-fit:cover;border-radius:var(--radius);margin-bottom:16px;filter:saturate(.5)';
    card.append(image);
  }
  const date = document.createElement('p');
  date.className = 'nl-date';
  date.textContent = `Issue ${issue.issue_number} — ${fmtDate(issue.published_at)}`;
  const title = document.createElement('h3');
  title.className = 'nl-title';
  title.textContent = issue.title || '';
  const excerpt = document.createElement('p');
  excerpt.className = 'nl-excerpt';
  excerpt.textContent = issue.excerpt || '';
  card.append(date, title, excerpt);
  if (issue.tag) {
    const tag = document.createElement('span');
    tag.className = 'nl-tag';
    tag.textContent = issue.tag;
    card.append(tag);
  }
  const read = document.createElement('button');
  read.className = 'nl-read-button';
  read.type = 'button';
  read.textContent = 'Read issue';
  read.addEventListener('click', () => openNlDetail(issue.issue_number));
  card.append(read);
  return card;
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

async function openNlDetail(issue) {
  const overlay = document.getElementById('nl-detail-overlay');
  const titleEl = document.getElementById('nl-detail-title');
  const bodyEl  = document.getElementById('nl-detail-body');
  if (!overlay) return;
  overlay.classList.add('open');
  if (titleEl) titleEl.textContent = '';
  if (bodyEl)  bodyEl.innerHTML = '<div style="padding:48px;text-align:center;color:var(--gray-400)">Loading...</div>';
  try {
    const n = await API.getNewsletter(issue);
    if (titleEl) titleEl.textContent = n.title || '';
    if (bodyEl) {
      const meta = document.createElement('div');
      meta.className = 'nl-detail-meta';
      const issueDate = document.createElement('span');
      issueDate.textContent = `Issue ${n.issue_number} — ${fmtDate(n.published_at)}`;
      meta.append(issueDate);
      if (n.tag) {
        const tag = document.createElement('span');
        tag.className = 'nl-tag';
        tag.textContent = n.tag;
        meta.append(tag);
      }

      const content = document.createElement('div');
      content.className = 'nl-detail-content';
      appendSafeNewsletterContent(content, n.content || n.excerpt || '');
      bodyEl.replaceChildren(meta);
      const imageUrl = safeImageUrl(n.image_url);
      if (imageUrl) {
        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = '';
        image.loading = 'lazy';
        image.className = 'nl-detail-cover';
        bodyEl.append(image);
      }
      bodyEl.append(content);
    }
  } catch {
    if (bodyEl) bodyEl.innerHTML = '<div style="color:#c00;padding:20px">Failed to load this issue. Please try again.</div>';
  }
}

function appendSafeNewsletterContent(container, value) {
  const parsed = new DOMParser().parseFromString(value, 'text/html');
  const allowedTags = new Set(['A', 'B', 'BLOCKQUOTE', 'BR', 'CODE', 'EM', 'H1', 'H2', 'H3', 'H4', 'I', 'LI', 'OL', 'P', 'PRE', 'STRONG', 'UL']);
  const blockedTags = new Set(['IFRAME', 'OBJECT', 'SCRIPT', 'STYLE', 'SVG', 'TEMPLATE']);

  function copyNode(source, target) {
    source.childNodes.forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        target.append(document.createTextNode(child.textContent || ''));
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      if (blockedTags.has(child.tagName)) return;
      if (!allowedTags.has(child.tagName)) {
        copyNode(child, target);
        return;
      }

      const element = document.createElement(child.tagName.toLowerCase());
      if (child.tagName === 'A') {
        const href = safeLinkUrl(child.getAttribute('href'));
        if (href) {
          element.href = href;
          const linkUrl = new URL(href);
          if (['http:', 'https:'].includes(linkUrl.protocol) && linkUrl.origin !== window.location.origin) {
            element.target = '_blank';
            element.rel = 'noopener noreferrer';
          }
        }
      }
      copyNode(child, element);
      target.append(element);
    });
  }

  copyNode(parsed.body, container);
}

function safeLinkUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.href);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function closeNlDetail() {
  document.getElementById('nl-detail-overlay')?.classList.remove('open');
}

function filterNewsletters(tag, btn) {
  document.querySelectorAll('.nl-filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.nl-filter-btn').forEach(button => button.setAttribute('aria-pressed', String(button === btn)));
  currentTag  = tag;
  currentPage = 1;
  renderNewsletters(tag, 1);
}

async function subscribeNewsletter() {
  const input = document.getElementById('nl-email');
  const btn   = document.getElementById('nl-subscribe-btn');
  const status = document.getElementById('nl-subscribe-status');
  const email = input?.value.trim().toLowerCase();
  if (!email || !input?.checkValidity()) {
    if (status) status.textContent = 'Enter a valid email address.';
    input?.focus();
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Subscribing...'; }
  if (status) status.textContent = '';
  try {
    const token = await window.enalisisGetTurnstileToken();
    await API.subscribe(email, token);
    if (status) status.textContent = 'Subscription submitted.';
    if (input) input.value = '';
  } catch (e) {
    if (status) status.textContent = e.data?.error || 'Subscription failed. Please try again.';
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Subscribe'; }
  }
}

function fmtDate(str) {
  if (!str) return '';
  const date = new Date(str);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

document.addEventListener('DOMContentLoaded', () => {
  renderNewsletters('all', 1);
  const form = document.getElementById('nl-subscribe-form');
  form?.addEventListener('submit', event => {
    event.preventDefault();
    subscribeNewsletter();
  });
  const overlay = document.getElementById('nl-detail-overlay');
  if (overlay) overlay.addEventListener('click', e => { if (e.target === overlay) closeNlDetail(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeNlDetail(); });
  document.getElementById('nl-email')?.addEventListener('keydown', e => { if (e.key === 'Enter') subscribeNewsletter(); });
});

window.filterNewsletters   = filterNewsletters;
window.subscribeNewsletter = subscribeNewsletter;
window.closeNlDetail       = closeNlDetail;
