// ================================================================
// Enalisis — First-Run Setup Script
// Uses ARGON2_PEPPER from environment (must match Worker secret)
// Output is 100% valid SQL — safe for wrangler d1 execute --file
// ================================================================

const crypto = require('crypto');

const ITERATIONS = 100000;
const ALGO       = 'sha256';
const KEYLEN     = 32;
const PEPPER     = process.env.ARGON2_PEPPER || ''; // must match Worker secret

function hashPassword(password) {
  const salt    = crypto.randomBytes(16);
  const saltHex = salt.toString('hex');
  const derived = crypto.pbkdf2Sync(password + PEPPER, salt, ITERATIONS, KEYLEN, ALGO);
  return `pbkdf2$${ITERATIONS}$${saltHex}$${derived.toString('hex')}`;
}

const ACCOUNTS = [
  { type: 'employee', id: 'ENA-1042', password: 'PLACEHOLDER_HASH_REPLACE_VIA_SETUP_SCRIPT', name: 'Arjun Sharma' },
  { type: 'employee', id: 'ENA-2031', password: 'PLACEHOLDER_HASH_REPLACE_VIA_SETUP_SCRIPT', name: 'Priya Mehta' },
  { type: 'employee', id: 'ENA-3009', password: 'PLACEHOLDER_HASH_REPLACE_VIA_SETUP_SCRIPT', name: 'Rahul Verma' },
  { type: 'employee', id: 'ENA-4015', password: 'PLACEHOLDER_HASH_REPLACE_VIA_SETUP_SCRIPT', name: 'Neha Singh' },
  { type: 'employee', id: 'ENA-5007', password: 'PLACEHOLDER_HASH_REPLACE_VIA_SETUP_SCRIPT', name: 'Vikram Rao' },
  { type: 'admin',    id: 'admin',    password: 'PLACEHOLDER_HASH_REPLACE_VIA_SETUP_SCRIPT', name: 'Platform Admin', role: 'super_admin' },
];

console.log('-- Enalisis password hash setup');
console.log('-- Generated: ' + new Date().toISOString());
console.log('-- PBKDF2 iterations: ' + ITERATIONS);
console.log('-- Pepper: ' + (PEPPER ? 'YES (' + PEPPER.length + ' chars)' : 'NONE'));
console.log('');

for (const acc of ACCOUNTS) {
  const hash = hashPassword(acc.password);
  if (acc.type === 'employee') {
    console.log(`UPDATE employees SET password_hash='${hash}', updated_at=datetime('now') WHERE employee_id='${acc.id}';`);
  } else {
    console.log(`INSERT OR REPLACE INTO admins (username, password_hash, full_name, rbac_role) VALUES ('${acc.id}', '${hash}', '${acc.name}', '${acc.role}');`);
  }
}
