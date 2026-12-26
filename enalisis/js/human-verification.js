/* Enalisis first visit gate and reusable Turnstile token helper. */
(function () {
  'use strict';

  const SITE_KEY = '0x4AAAAAAHC6oznvmdIpfTtn';
  const isLocalHost = ['localhost', '127.0.0.1'].includes(location.hostname);
  const isStagingHost = location.hostname === 'enalisis-frontend-staging.pages.dev'
    || location.hostname.endsWith('.enalisis-frontend-staging.pages.dev');
  const API_BASE = isLocalHost
    ? `http://${location.hostname}:8787/api`
    : isStagingHost
      ? 'https://enalisis-api-staging.dpsharma.workers.dev/api'
      : 'https://enalisis-api.enalisis.workers.dev/api';
  const SESSION_KEY = 'enalisis_human_verified';
  let scriptPromise;
  let widgetId;
  let activeResolve;
  let activeReject;

  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (scriptPromise) return scriptPromise;
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error('Verification could not load. Check your connection and try again.'));
      };
      document.head.append(script);
    });
    return scriptPromise;
  }

  async function getToken() {
    const turnstile = await loadTurnstile();
    if (!turnstile) throw new Error('Verification service did not start.');
    if (widgetId === undefined) {
      const host = document.createElement('div');
      host.className = 'ena-turnstile-host';
      host.setAttribute('aria-hidden', 'true');
      document.body.append(host);
      widgetId = turnstile.render(host, {
        sitekey: SITE_KEY,
        size: 'invisible',
        callback: token => activeResolve?.(token),
        'error-callback': () => activeReject?.(new Error('Verification failed. Please try again.')),
        'expired-callback': () => activeReject?.(new Error('Verification expired. Please try again.')),
      });
    }

    return new Promise((resolve, reject) => {
      activeResolve = resolve;
      activeReject = reject;
      turnstile.reset(widgetId);
      turnstile.execute(widgetId);
    });
  }

  async function verifyWithServer(token) {
    const response = await fetch(`${API_BASE}/verify-human`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success !== true) {
      throw new Error(data.error || 'We could not verify this browser. Please try again.');
    }
    return true;
  }

  window.enalisisGetTurnstileToken = getToken;
  window.enalisisVerifyTurnstileToken = verifyWithServer;

  function mountGate() {
    if (sessionStorage.getItem(SESSION_KEY) === 'yes') return;

    const gate = document.createElement('section');
    gate.className = 'ena-verification-gate';
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.setAttribute('aria-labelledby', 'ena-verification-title');
    gate.innerHTML = `
      <div class="ena-verification-card">
        <div class="ena-verification-mark" aria-hidden="true">E</div>
        <p class="ena-verification-brand">ENALISIS</p>
        <h1 id="ena-verification-title">A quick security check</h1>
        <p class="ena-verification-copy">We’re checking your browser before you continue.</p>
        <div class="ena-verification-progress" aria-live="polite">
          <span class="ena-verification-spinner" aria-hidden="true"></span>
          <span data-verification-status>Verifying your browser…</span>
        </div>
        <button class="ena-verification-retry" type="button" hidden>Try again</button>
      </div>`;
    document.body.append(gate);
    document.body.classList.add('ena-verification-pending');

    const status = gate.querySelector('[data-verification-status]');
    const retry = gate.querySelector('.ena-verification-retry');
    const run = async () => {
      retry.hidden = true;
      status.textContent = 'Verifying your browser…';
      try {
        await verifyWithServer(await getToken());
        sessionStorage.setItem(SESSION_KEY, 'yes');
        document.body.classList.remove('ena-verification-pending');
        gate.remove();
      } catch (error) {
        status.textContent = error.message || 'Verification failed. Please try again.';
        retry.hidden = false;
      }
    };
    retry.addEventListener('click', run);
    run();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountGate, { once: true });
  else mountGate();
}());
