import test from 'node:test';
import assert from 'node:assert/strict';
import { totp, encodeBase32, createTotpVerifier, decodeBase32 } from '../src/auth/totp.js';
const secret = encodeBase32(Buffer.from('12345678901234567890'));
test('RFC 6238 SHA-1 vectors (8 digits and 6-digit truncation)', () => {
  for (const [time, expected] of [[59,'94287082'],[1111111109,'07081804'],[1111111111,'14050471'],[1234567890,'89005924'],[2000000000,'69279037'],[20000000000,'65353130']]) {
    assert.equal(totp(secret, Math.floor(time / 30), 8), expected);
    assert.equal(totp(secret, Math.floor(time / 30)), expected.slice(-6));
  }
});
test('TOTP window, replay, malformed codes and monotonic steps', () => {
  for (const offset of [-1, 0, 1]) assert.equal(createTotpVerifier(secret)(totp(secret, 100 + offset), 3000000), true);
  const verify = createTotpVerifier(secret);
  for (const bad of [undefined, null, 123456, {}, '12345', 'abcdef', totp(secret, 98)]) assert.equal(verify(bad, 3000000), false);
  assert.equal(verify(totp(secret, 100), 3000000), true);
  assert.equal(verify(totp(secret, 100), 3000000), false);
  assert.equal(verify(totp(secret, 99), 3000000), false);
  assert.equal(verify(totp(secret, 101), 3000000), true);
  assert.throws(() => decodeBase32('invalid!'));
  assert.equal(decodeBase32(secret).toString(), '12345678901234567890');
});
