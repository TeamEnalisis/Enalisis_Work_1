const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? `http://${window.location.hostname}:8787/api`
  : 'https://enalisis-api.enalisis.workers.dev/api';

for (const image of document.querySelectorAll('img[data-hero-page]')) {
  image.addEventListener('error', () => {
    image.dataset.failed = 'true';
    image.removeAttribute('srcset');
    image.src = image.dataset.fallback || image.src;
  }, { once: true });

  const fallback = image.getAttribute('src');
  image.dataset.fallback = fallback;
  image.addEventListener('load', () => {
    image.classList.add('is-loaded');
    image.removeAttribute('aria-busy');
  }, { once: true });
  image.setAttribute('aria-busy', 'true');

  fetch(`${API_BASE}/hero?page=${encodeURIComponent(image.dataset.heroPage)}`, {
    headers: { Accept: 'application/json' },
    credentials: 'omit',
  }).then(async response => {
    if (!response.ok) throw new Error(`Hero image request failed (${response.status})`);
    return response.json();
  }).then(result => {
    if (typeof result.image_url !== 'string' || !/^https:\/\//i.test(result.image_url)) return;
    image.alt = result.alt_text?.trim() || image.alt;
    image.addEventListener('load', () => image.removeAttribute('aria-busy'), { once: true });
    image.src = result.image_url;
  }).catch(() => {
    image.removeAttribute('aria-busy');
  });
}
