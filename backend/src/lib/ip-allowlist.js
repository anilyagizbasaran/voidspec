import { isIP } from 'node:net';
function address(raw) {
  if (typeof raw !== 'string' || raw.includes('%') || !isIP(raw)) throw new Error('Invalid IP address');
  if (isIP(raw) === 4) return { bits: 32, value: raw.split('.').reduce((n, part) => (n << 8n) | BigInt(part), 0n) };
  let text = raw.toLowerCase();
  if (text.includes('.')) {
    const end = text.lastIndexOf(':');
    const v4 = address(text.slice(end + 1)).value;
    text = text.slice(0, end + 1) + (v4 >> 16n).toString(16) + ':' + (v4 & 65535n).toString(16);
  }
  const [left, right] = text.split('::');
  const a = left ? left.split(':') : [];
  const b = right ? right.split(':') : [];
  const parts = right === undefined ? a : [...a, ...Array(8 - a.length - b.length).fill('0'), ...b];
  const value = parts.reduce((n, part) => (n << 16n) | BigInt('0x' + part), 0n);
  return { bits: 128, value };
}
export function compileAllowlist(raw = '') {
  if (!raw.trim()) return [];
  return raw.split(',').map(entry => {
    const [ip, prefix, extra] = entry.trim().split('/');
    const parsed = address(ip);
    const length = prefix === undefined ? parsed.bits : Number(prefix);
    if (extra !== undefined || (prefix !== undefined && !/^\d+$/.test(prefix)) || !Number.isInteger(length) || length < 0 || length > parsed.bits) throw new Error('Invalid PANEL_ALLOWED_IPS CIDR');
    return { ...parsed, shift: BigInt(parsed.bits - length) };
  });
}
export function isIpAllowed(ip, ranges) {
  if (!ranges.length) return true;
  try {
    const parsed = address(ip);
    const candidates = [parsed];
    if (parsed.bits === 128 && parsed.value >> 32n === 65535n) candidates.push({ bits: 32, value: parsed.value & 0xffffffffn });
    return candidates.some(a => ranges.some(r => a.bits === r.bits && a.value >> r.shift === r.value >> r.shift));
  } catch { return false; }
}
