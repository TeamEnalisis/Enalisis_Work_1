import test from 'node:test';
import assert from 'node:assert/strict';
import { handleHero, handlePublicImage } from './public.js';

const request = path => new Request(`https://api.example.test/api${path}`);

test('hero metadata prefers an R2-backed stable Worker URL and preserves alt text', async () => {
  const env = {
    API_ORIGIN: 'https://api.example.test',
    DB: { prepare: () => ({ bind: () => ({ first: async () => ({
      image_key: 'public/home hero.png', image_url: 'https://old.example/image.png', alt_text: 'Trading workspace',
    }) }) }) },
  };
  const response = await handleHero(request('/hero?page=home'), env);
  const body = await response.json();
  assert.equal(body.image_url, 'https://api.example.test/api/image?key=public%2Fhome%20hero.png');
  assert.equal(body.image_key, 'public/home hero.png');
  assert.equal(body.alt_text, 'Trading workspace');
});

test('public image handler serves the matching R2 object metadata and body', async () => {
  let requestedKey;
  const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => ({ found: 1 }) }) }) }, R2: { get: async key => {
    requestedKey = key;
    return { body: new Response('image bytes').body, httpMetadata: { contentType: 'image/png' }, httpEtag: '"abc"' };
  } } };
  const response = await handlePublicImage(request('/image?key=home/hero.png'), env);
  assert.equal(requestedKey, 'home/hero.png');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.equal(response.headers.get('etag'), '"abc"');
  assert.equal(await response.text(), 'image bytes');
});

test('public image handler rejects traversal and missing objects', async () => {
  const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => ({ found: 1 }) }) }) }, R2: { get: async () => null } };
  assert.equal((await handlePublicImage(request('/image?key=../private'), env)).status, 400);
  assert.equal((await handlePublicImage(request('/image?key=missing.png'), env)).status, 404);
});

test('private R2 keys are not served unless publicly referenced in D1', async () => {
  let reads = 0;
  const env = {
    DB: { prepare: () => ({ bind: () => ({ first: async () => null }) }) },
    R2: { get: async () => { reads += 1; return null; } },
  };
  assert.equal((await handlePublicImage(request('/image?key=employee/private.pdf'), env)).status, 404);
  assert.equal(reads, 0);
});

test('public image handler refuses non-image R2 objects', async () => {
  const env = {
    DB: { prepare: () => ({ bind: () => ({ first: async () => ({ found: 1 }) }) }) },
    R2: { get: async () => ({ body: null, httpMetadata: { contentType: 'application/pdf' } }) },
  };
  assert.equal((await handlePublicImage(request('/image?key=public/file'), env)).status, 415);
});
