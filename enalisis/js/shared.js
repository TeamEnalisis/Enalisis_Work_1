/* ============================================================
   EnaLisis — Shared JavaScript
   Handles: navigation hamburger, fade-in observer, active nav link
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {

  // Keep broken legacy/admin-managed image URLs from leaving broken UI.
  document.addEventListener('error', event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || image.dataset.fallbackApplied || image.dataset.failed) return;
    image.dataset.fallbackApplied = 'true';
    image.src = image.closest('.hero-img-wrap')
      ? 'assets/hero-fallback.svg'
      : 'assets/security-fallback.svg';
  }, true);

  // ── Hamburger menu ──
  const hamburger = document.getElementById('hamburger');
  const navLinks  = document.getElementById('nav-links');
  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      hamburger.setAttribute('aria-expanded', String(isOpen));
      hamburger.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
    });
  }

  // ── Close mobile nav on link click ──
  if (navLinks) {
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('open');
        hamburger?.setAttribute('aria-expanded', 'false');
        hamburger?.setAttribute('aria-label', 'Open menu');
      });
    });
  }

  // ── Highlight current page in nav ──
  const page = window.location.pathname.split('/').pop();
  document.querySelectorAll('nav ul li a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === page) a.classList.add('nav-active');
  });

  // ── Fade-in on scroll ──
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
  }, { threshold: 0.12 });
  document.querySelectorAll('.fade-in').forEach(el => obs.observe(el));

});
