/* ============================================================
   EnaLisis — Shared HTML Partials
   Call injectNav() and injectFooter() from each page.
   ============================================================ */

function injectNav(activePage) {
  const pages = [
    { href: 'index.html',      label: 'Home'       },
    { href: 'about.html', label: 'About' },
    { href: 'services.html',   label: 'Services'   },
    { href: 'enalisis-store.html', label: 'Enalisis Store' },
    { href: 'products.html',   label: 'Products'   },
    { href: 'bot-performance.html', label: 'Bot Performance' },
    { href: 'newsletter.html', label: 'Newsletter' },
    { href: 'company-policy.html', label: 'Company Policy' },
    { href: 'careers.html',    label: 'Careers'    },
  ];
  const links = pages.map(p =>
    `<li><a href="${p.href}" class="${p.href === activePage ? 'nav-active' : ''}">${p.label}</a></li>`
  ).join('');

  document.getElementById('nav-placeholder').innerHTML = `
    <nav>
      <a href="index.html" class="nav-logo" aria-label="EnaLisis Home">
        <span class="logo-ena">Ena</span>
        <span class="logo-bar"></span>
        <span class="logo-lisis">Lisis</span>
      </a>
      <button class="hamburger" id="hamburger" aria-label="Open menu" aria-expanded="false">
        <span></span><span></span><span></span>
      </button>
      <ul id="nav-links">
        ${links}
        <li><a href="portal.html" class="nav-login ${activePage === 'portal.html' ? 'nav-active' : ''}">Employee Login</a></li>
        <li><a href="careers.html#open-roles" class="btn nav-cta">Apply Now</a></li>
      </ul>
    </nav>
  `;
}

function injectFooter() {
  document.getElementById('footer-placeholder').innerHTML = `
    <footer>
      <div class="footer-grid max-w">
        <div class="footer-brand">
          <a href="index.html" class="nav-logo" aria-label="EnaLisis Home">
            <span class="logo-ena">Ena</span>
            <span class="logo-bar"></span>
            <span class="logo-lisis" style="background:var(--gray-900);color:#fff">Lisis</span>
          </a>
          <p>Research Operations and Research-backed trading and investment software solutions. Protecting what matters, building what's next.</p>
        </div>
        <div class="footer-col">
          <h4>Company</h4>
          <ul>
            <li><a href="about.html">About</a></li>
            <li><a href="leadership.html">Leadership</a></li>
            <li><a href="research.html">Research</a></li>
            <li><a href="press.html">Press &amp; Events</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Services</h4>
          <ul>
            <li><a href="services.html">Research Ops</a></li>
            <li><a href="service-research.html">Research</a></li>
            <li><a href="software-development.html">Software Development</a></li>
            <li><a href="products.html">Products</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Resources</h4>
          <ul>
            <li><a href="newsletter.html">Newsletter</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Careers</h4>
          <ul><li><a href="careers.html">Open roles</a></li></ul>
        </div>
        <div class="footer-col">
          <h4>Internship</h4>
          <ul><li><a href="careers.html#internships">Internship programme</a></li></ul>
        </div>
        <div class="footer-col">
          <h4>Privacy Policy</h4>
          <ul><li><a href="privacy.html">Privacy information</a></li></ul>
        </div>
        <div class="footer-col">
          <h4>Security Disclosure</h4>
          <ul><li><a href="security-disclosure.html">Disclosure information</a></li></ul>
        </div>
        <div class="footer-col">
          <h4>Company Policy</h4>
          <ul><li><a href="company-policy.html">Policy document</a></li></ul>
        </div>
      </div>
      <div style="max-width:1280px;margin:0 auto;border-top:1px solid rgba(255,255,255,.08);padding-top:28px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <p style="font-size:13px">© 2025 EnaLisis. All rights reserved.</p>
        <span style="font-family:var(--font-mono);font-size:12px;color:var(--blue)">ENA-RES-OPS v2.6.1</span>
      </div>
    </footer>
  `;
}
