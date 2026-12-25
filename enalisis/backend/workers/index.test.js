import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';

test('unexpected database errors do not expose internal details', async t => {
  t.mock.method(console, 'error', () => {});
  const internalError = new Error('D1_ERROR: no such table: apps: SQLITE_ERROR');
  const request = new Request('https://api.example/api/apps', {
    headers: { Origin: 'https://frontend.example' },
  });
  const env = {
    ALLOWED_ORIGINS: 'https://frontend.example',
    API_ORIGIN: 'https://api.example',
    ENVIRONMENT: 'production',
    DB: {
      prepare() {
        return {
          all: async () => {
            throw internalError;
          },
        };
      },
    },
  };

  const response = await worker.fetch(request, env, {});
  const body = await response.json();

  assert.equal(response.status, 500);
  assert.deepEqual(body, { error: 'Internal server error' });
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://frontend.example');
});
