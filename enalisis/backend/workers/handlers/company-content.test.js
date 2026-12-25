import test from 'node:test';
import assert from 'node:assert/strict';
import { adminApps, adminPublications, adminServices } from './admin.js';
import { getLeadershipProfile } from './employee.js';
import { handleApps, handlePublications, handleServices } from './public.js';
import { signJWT } from '../lib/crypto.js';
import worker from '../index.js';

const JWT_SECRET = 'test-secret';

function request(path, options = {}) {
  return new Request(`https://api.example.test/api${path}`, options);
}

function mockDb({ first = null, all = [] } = {}) {
  const statements = [];
  const db = {
    statements,
    prepare(sql) {
      const statement = {
        bind(...values) {
          statement.values = values;
          return statement;
        },
        async first() {
          statements.push({ sql, values: statement.values || [] });
          return first;
        },
        async all() {
          statements.push({ sql, values: statement.values || [] });
          return { results: all };
        },
        async run() {
          statements.push({ sql, values: statement.values || [] });
          return { meta: { last_row_id: 17 } };
        },
      };
      return statement;
    },
  };
  return db;
}

async function tokenFor(claims) {
  return signJWT(claims, JWT_SECRET, 60);
}

test('public research list queries only published research content', async () => {
  const db = mockDb({ all: [{ slug: 'paper-one', content_type: 'research', title: 'Paper' }] });
  const response = await handlePublications(
    request('/publications?type=research'),
    { DB: db },
    null
  );

  assert.equal(response.status, 200);
  assert.match(db.statements[0].sql, /WHERE content_type = \? AND is_published = 1/);
  assert.deepEqual(await response.json(), [{ slug: 'paper-one', content_type: 'research', title: 'Paper' }]);
});

test('public app catalogue returns published app metadata and parses screenshots', async () => {
  const db = mockDb({ all: [{
    slug: 'sample-app',
    name: 'Sample App',
    screenshots: '["https://assets.example.test/screen.png"]',
  }] });
  const response = await handleApps(request('/apps'), { DB: db }, null);

  assert.equal(response.status, 200);
  assert.match(db.statements[0].sql, /FROM apps WHERE is_published = 1/);
  assert.deepEqual(await response.json(), [{
    slug: 'sample-app',
    name: 'Sample App',
    screenshots: ['https://assets.example.test/screen.png'],
  }]);
});

test('public app details do not expose drafts', async () => {
  const response = await handleApps(request('/apps/unpublished-app'), { DB: mockDb() }, 'unpublished-app');

  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, 'App not found');
});

test('app admin endpoint requires admin authentication and keeps new apps unpublished by default', async () => {
  const denied = await adminApps(request('/admin/apps', { method: 'GET' }), { JWT_SECRET, DB: mockDb() }, null);
  assert.equal(denied.status, 401);

  const cookie = `ena_token=${await tokenFor({ type: 'admin', id: 3, full_name: 'Admin' })}`;
  const db = mockDb();
  const response = await adminApps(
    request('/admin/apps', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'sample-app',
        name: 'Sample App',
        description: 'Owner-provided description',
        version: '1.0.0',
        file_size: '12 MB',
        release_date: '2026-12-15',
        compatibility: 'Android 12 and later',
        download_url: 'https://downloads.example.test/sample.apk',
        screenshots: ['https://assets.example.test/screen.png'],
      }),
    }),
    { JWT_SECRET, DB: db },
    null
  );

  assert.equal(response.status, 201);
  const insert = db.statements.find(statement => statement.sql.includes('INSERT INTO apps'));
  assert.ok(insert);
  assert.equal(insert.values[11], 0);
});

test('app admin endpoint rejects non-HTTPS download and screenshot URLs', async () => {
  const cookie = `ena_token=${await tokenFor({ type: 'admin', id: 3, full_name: 'Admin' })}`;
  const response = await adminApps(
    request('/admin/apps', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'unsafe-app',
        name: 'Unsafe App',
        description: 'Description',
        version: '1.0',
        file_size: '1 MB',
        release_date: '2026-12-15',
        compatibility: 'Android',
        download_url: 'javascript:alert(1)',
        screenshots: ['http://assets.example.test/screen.png'],
      }),
    }),
    { JWT_SECRET, DB: mockDb() },
    null
  );

  assert.equal(response.status, 422);
});

test('app admin endpoint rejects a non-object request body', async () => {
  const cookie = `ena_token=${await tokenFor({ type: 'admin', id: 3, full_name: 'Admin' })}`;
  const response = await adminApps(
    request('/admin/apps', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: 'null',
    }),
    { JWT_SECRET, DB: mockDb() },
    null
  );

  assert.equal(response.status, 422);
  assert.deepEqual((await response.json()).detail, ['Request body must be an object']);
});

test('public publication detail cannot return unpublished content', async () => {
  const db = mockDb({ first: null });
  const response = await handlePublications(
    request('/publications/draft-paper?type=research'),
    { DB: db },
    'draft-paper'
  );

  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, 'Publication not found');
});

test('software development service listing requires a published card and configured product link', async () => {
  const db = mockDb({ all: [{ slug: 'custom-software', category: 'software-development', cta_url: 'https://store.example.test' }] });
  const response = await handleServices(
    request('/services?category=software-development'),
    { DB: db },
    null
  );

  assert.equal(response.status, 200);
  assert.match(db.statements[0].sql, /category = \? AND cta_url IS NOT NULL AND cta_url != ''/);
  assert.deepEqual(db.statements[0].values, ['software-development']);
});

test('leadership profile requires an employee session and explicit leadership access', async () => {
  const unauthenticated = await getLeadershipProfile(request('/leadership/profile'), { JWT_SECRET });
  assert.equal(unauthenticated.status, 401);

  const cookie = `ena_token=${await tokenFor({ type: 'employee', id: 8 })}`;
  const denied = await getLeadershipProfile(
    request('/leadership/profile', { headers: { Cookie: cookie } }),
    { JWT_SECRET, DB: mockDb({ first: null }) }
  );
  assert.equal(denied.status, 403);

  const db = mockDb({
    first: { employee_id: 'ENA-0008', full_name: 'Authorized User', initials: 'AU', department: 'Leadership', role_title: 'Director' },
  });
  const allowed = await getLeadershipProfile(
    request('/leadership/profile', { headers: { Cookie: cookie } }),
    { JWT_SECRET, DB: db }
  );
  assert.equal(allowed.status, 200);
  assert.deepEqual((await allowed.json()).profile, {
    employee_id: 'ENA-0008',
    full_name: 'Authorized User',
    initials: 'AU',
    department: 'Leadership',
    role_title: 'Director',
  });
});

test('Worker routes expose the protected leadership endpoint and publication validation', async () => {
  const profileResponse = await worker.fetch(request('/leadership/profile'), { JWT_SECRET });
  assert.equal(profileResponse.status, 401);

  const appsResponse = await worker.fetch(request('/apps'), {
    DB: mockDb({ all: [{ slug: 'published-app', screenshots: '[]' }] }),
  });
  assert.equal(appsResponse.status, 200);
  assert.deepEqual(await appsResponse.json(), [{ slug: 'published-app', screenshots: [] }]);

  const adminAppsResponse = await worker.fetch(request('/admin/apps'), { JWT_SECRET, DB: mockDb() });
  assert.equal(adminAppsResponse.status, 401);

  const publicationResponse = await worker.fetch(request('/publications?type=invalid'), {});
  assert.equal(publicationResponse.status, 400);
});

test('publication admin endpoint requires admin authentication and creates drafts by default', async () => {
  const denied = await adminPublications(
    request('/admin/publications', { method: 'POST' }),
    { JWT_SECRET, DB: mockDb() },
    null
  );
  assert.equal(denied.status, 401);

  const cookie = `ena_token=${await tokenFor({ type: 'admin', id: 3, full_name: 'Admin' })}`;
  const db = mockDb();
  const created = await adminPublications(
    request('/admin/publications', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'research-paper',
        content_type: 'research',
        title: 'Research paper',
        summary: 'A reviewed summary',
        published_at: '2026-12-15',
        cover_url: 'https://example.test/cover.png',
      }),
    }),
    { JWT_SECRET, DB: db },
    null
  );

  assert.equal(created.status, 201);
  const insert = db.statements.find(statement => statement.sql.includes('INSERT INTO publications'));
  assert.ok(insert);
  assert.equal(insert.values[8], 0);
});

test('publication admin endpoint rejects unsafe media URLs', async () => {
  const cookie = `ena_token=${await tokenFor({ type: 'admin', id: 3, full_name: 'Admin' })}`;
  const response = await adminPublications(
    request('/admin/publications', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'unsafe-link',
        content_type: 'press',
        title: 'Unsafe link',
        summary: 'Summary',
        published_at: '2026-12-15',
        media_url: 'javascript:alert(1)',
      }),
    }),
    { JWT_SECRET, DB: mockDb() },
    null
  );

  assert.equal(response.status, 422);
});

test('publication admin endpoint accepts the published flag returned by D1', async () => {
  const cookie = `ena_token=${await tokenFor({ type: 'admin', id: 3, full_name: 'Admin' })}`;
  const db = mockDb();
  const response = await adminPublications(
    request('/admin/publications', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'published-paper',
        content_type: 'research',
        title: 'Published paper',
        summary: 'Approved summary',
        published_at: '2026-12-15',
        is_published: 1,
      }),
    }),
    { JWT_SECRET, DB: db },
    null
  );

  assert.equal(response.status, 201);
  const insert = db.statements.find(statement => statement.sql.includes('INSERT INTO publications'));
  assert.equal(insert.values[8], 1);
});

test('service admin content validates and saves configured software product links', async () => {
  const cookie = `ena_token=${await tokenFor({ type: 'admin', id: 3, full_name: 'Admin' })}`;
  const db = mockDb();
  const response = await adminServices(
    request('/admin/services', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'custom-software',
        title: 'Custom Software',
        subtitle: 'Approved description',
        category: 'software-development',
        cta_label: 'View product',
        cta_url: 'https://store.example.test',
      }),
    }),
    { JWT_SECRET, DB: db },
    null
  );

  assert.equal(response.status, 201);
  const insert = db.statements.find(statement => statement.sql.includes('INSERT INTO services'));
  assert.ok(insert);
  assert.equal(insert.values[10], 'software-development');
  assert.equal(insert.values[12], 'https://store.example.test');
});
