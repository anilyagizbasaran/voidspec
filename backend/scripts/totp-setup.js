import { randomBytes } from 'node:crypto';
import { encodeBase32 } from '../src/auth/totp.js';
const secret = encodeBase32(randomBytes(20));
const account = process.argv[2] || 'admin';
console.log(`TOTP_SECRET=${secret}`);
console.log(`otpauth://totp/${encodeURIComponent(`ServerPanel:${account}`)}?secret=${secret}&issuer=ServerPanel&algorithm=SHA1&digits=6&period=30`);
