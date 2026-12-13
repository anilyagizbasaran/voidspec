import { createHmac, timingSafeEqual } from 'node:crypto';
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function encodeBase32(bytes) {
  let bits = '';
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i < bits.length; i += 5) out += alphabet[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return out;
}
export function decodeBase32(secret) {
  const text = secret.toUpperCase().replace(/=+$/, '');
  if (!/^[A-Z2-7]+$/.test(text)) throw new Error('Invalid base32 TOTP_SECRET');
  let bits = '';
  for (const char of text) bits += alphabet.indexOf(char).toString(2).padStart(5, '0');
  if (![0, 2, 4, 5, 7].includes(text.length % 8) || /1/.test(bits.slice(bits.length - bits.length % 8))) throw new Error('Invalid base32 TOTP_SECRET');
  return Buffer.from(bits.match(/.{8}/g)?.map(byte => parseInt(byte, 2)) || []);
}
export function totp(secret, step, digits = 6) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', decodeBase32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % (10 ** digits)).padStart(digits, '0');
}
export function createTotpVerifier(secret) {
  decodeBase32(secret); // Fail startup on malformed configuration.
  let lastStep = -1;
  return (code, now = Date.now()) => {
    const validFormat = typeof code === 'string' && /^\d{6}$/.test(code);
    const candidate = Buffer.from(validFormat ? code : '000000');
    const step = Math.floor(now / 30000);
    let accepted = -1;
    for (let delta = -1; delta <= 1; delta++) {
      const current = step + delta;
      if (current < 0) continue;
      const matches = timingSafeEqual(candidate, Buffer.from(totp(secret, current)));
      if (matches && validFormat && current > lastStep) accepted = Math.max(accepted, current);
    }
    if (accepted < 0) return false;
    lastStep = accepted; // Synchronous check/update prevents concurrent replay.
    return true;
  };
}
