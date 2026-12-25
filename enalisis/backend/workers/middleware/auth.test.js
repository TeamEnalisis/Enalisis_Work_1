import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCookie, clearCookie } from './auth.js';

for (const [environment, sameSite, secure] of [
  ['development', 'SameSite=Lax', false],
  ['production', 'SameSite=None', true],
]) {
  test(`auth cookies use ${sameSite} in ${environment}`, () => {
    const env = { ENVIRONMENT: environment };
    const sessionCookie = buildCookie('token', 3600, env);
    const clearedCookie = clearCookie(env);

    for (const cookie of [sessionCookie, clearedCookie]) {
      assert.ok(cookie.includes(sameSite));
      assert.equal(/(?:^|; )Secure(?:;|$)/.test(cookie), secure);
      assert.ok(cookie.includes('HttpOnly'));
    }
  });
}
