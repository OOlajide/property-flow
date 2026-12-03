import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, signSessionToken, verifySessionToken } from '../src/lib/auth-crypto.ts';
import { formatNaira, isValidNigerianPhone, NIGERIAN_STATES } from '../src/lib/nigerianData.ts';
import { validatePublicUrl } from '../src/server/services/ssrfGuard.ts';

test('scrypt password hashing and verification', () => {
  const hash = hashPassword('PropertyFlow#2026');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('PropertyFlow#2026', hash), true);
  assert.equal(verifyPassword('WrongPassword', hash), false);
});

test('HMAC session token signing and verification', () => {
  const token = signSessionToken({
    userId: 42,
    uid: 'demo-admin-001',
    email: 'admin@propertyflow.ng',
    role: 'Administrator',
  });
  assert.ok(token.startsWith('pf.'));
  const decoded = verifySessionToken(token);
  assert.equal(decoded?.userId, 42);
  assert.equal(decoded?.role, 'Administrator');
  assert.equal(verifySessionToken(`${token}tampered`), null);
});

test('Nigerian localisation: 36 states + FCT, NGN formatting, and +234 phone validation', () => {
  assert.equal(NIGERIAN_STATES.length, 37);
  assert.equal(formatNaira(18500000), '₦18,500,000');
  assert.equal(isValidNigerianPhone('+234 803 410 2201'), true);
  assert.equal(isValidNigerianPhone('08034102201'), true);
  assert.equal(isValidNigerianPhone('+1 415 555 0100'), false);
});

test('SSRF guard blocks private and loopback URLs', async () => {
  await assert.rejects(() => validatePublicUrl('http://127.0.0.1:8080/admin'));
  await assert.rejects(() => validatePublicUrl('http://localhost:3000/api/health'));
  await assert.rejects(() => validatePublicUrl('http://169.254.169.254/latest/meta-data/'));
});
