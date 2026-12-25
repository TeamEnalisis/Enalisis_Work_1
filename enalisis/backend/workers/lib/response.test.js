import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCorsHeaders } from './response.js';

const productionOrigins = [
  'https://website.enalisis.online',
  'https://enalisis-frontend-5iz.pages.dev',
  'https://enalisis-frontend.pages.dev',
];

test('CORS allows configured Enalisis production frontend origins', () => {
  const env = { ALLOWED_ORIGINS: productionOrigins.join(', ') };

  for (const origin of productionOrigins) {
    const request = new Request('https://api.example.test/api/test', {
      headers: { Origin: origin },
    });

    assert.equal(getCorsHeaders(request, env)['Access-Control-Allow-Origin'], origin);
  }
});

test('CORS does not reflect an unconfigured origin', () => {
  const request = new Request('https://api.example.test/api/test', {
    headers: { Origin: 'https://untrusted.example.test' },
  });

  assert.equal(
    getCorsHeaders(request, { ALLOWED_ORIGINS: productionOrigins.join(',') })['Access-Control-Allow-Origin'],
    undefined
  );
});
