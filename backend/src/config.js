import 'dotenv/config';

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

function parseIntEnv(name, fallback) {
  const v = parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(v) ? v : fallback;
}

const BCRYPT_RE = /^\$2[aby]\$\d{2}\$.{53}$/;

// JWT_EXPIRES_IN ("24h", "7d", "90m", "3600") → saniye. Cookie'nin maxAge'i
// eskiden sabit 86400 idi: JWT_EXPIRES_IN=7d verildiğinde token 7 gün geçerli
// olmasına rağmen tarayıcı çerezi 24 saatte siliyor ve kullanıcı sebepsiz
// çıkış yapmış oluyordu. İkisi artık aynı kaynaktan türüyor.
const DURATION_UNITS = { s: 1, m: 60, h: 3600, d: 86400 };
export function durationToSeconds(value, fallback = 86400) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value);
  const m = String(value ?? '').trim().match(/^(\d+)\s*([smhd])?$/i);
  if (!m) return fallback;
  return parseInt(m[1], 10) * (DURATION_UNITS[(m[2] || 's').toLowerCase()] ?? 1);
}

// docker compose, env_file içindeki `$$` dizisini `$` olarak okur; aynı dosya
// `node src/index.js` ile doğrudan çalıştırıldığında ise dotenv kaçırmayı
// çözmez ve hash sessizce geçersiz olur (her giriş "Invalid credentials").
// Kaçırılmış hash'i burada normalize ediyoruz.
function normalizeHash(raw) {
  if (!raw || BCRYPT_RE.test(raw)) return raw || '';
  const unescaped = raw.replace(/\$\$/g, '$');
  return BCRYPT_RE.test(unescaped) ? unescaped : raw;
}

export const config = {
  isProd,
  totpSecret: process.env.TOTP_SECRET || '',
  allowedIps: process.env.PANEL_ALLOWED_IPS || '',
  fetchMaxBytes: Number(process.env.FETCH_MAX_BYTES || 2147483648),
  port: parseIntEnv('PORT', 3001),
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  jwtExpiresInSeconds: durationToSeconds(process.env.JWT_EXPIRES_IN || '24h'),
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPasswordHash: normalizeHash(process.env.ADMIN_PASSWORD_HASH),
  // Birden fazla origin virgülle ayrılabilir (ör. IP + alan adı).
  allowedOrigins: (process.env.ALLOWED_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),
  // TLS arkasında çalışırken cookie'yi Secure işaretle. NODE_ENV=production
  // ile otomatik açılır, COOKIE_SECURE ile elle geçersiz kılınabilir.
  cookieSecure: process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : isProd,
  sshHost: process.env.SSH_HOST || '',
  sshUser: process.env.SSH_USER || 'root',
  maxTerminalSessions: parseIntEnv('MAX_TERMINAL_SESSIONS', 10),
  // Socket koptuktan sonra PTY'nin yeniden bağlanma için hayatta kalacağı süre.
  terminalReconnectMs: parseIntEnv('TERMINAL_RECONNECT_MS', 20 * 60 * 1000),
};

// Sırlar config'e alındıktan sonra ortamdan siliniyor. Alt süreçler (terminal,
// nsenter ile apt/systemctl/crontab, du/tar) ortamı miras alıyor; aksi halde
// JWT_SECRET her birinin /proc/<pid>/environ'unda ve panel terminalindeki
// `env` çıktısında görünüyordu.
config.cookieName = config.cookieSecure ? '__Host-sp_token' : 'sp_token';
if (!Number.isSafeInteger(config.fetchMaxBytes) || config.fetchMaxBytes <= 0) throw new Error('Invalid FETCH_MAX_BYTES');
delete process.env.TOTP_SECRET;
delete process.env.JWT_SECRET;
delete process.env.ADMIN_PASSWORD_HASH;

// ── Fail fast ────────────────────────────────────────────────────────────────
// Eksik/zayıf secret ile sessizce çalışmak, panelin root yetkisi düşünülünce
// kabul edilebilir değil: açılışta net hata verip duruyoruz.
const problems = [];

if (!config.jwtSecret) {
  problems.push('JWT_SECRET tanımlı değil.');
} else if (config.jwtSecret.length < 32) {
  problems.push(`JWT_SECRET çok kısa (${config.jwtSecret.length} karakter, en az 32 gerekli).`);
} else if (config.jwtSecret === 'change_this_secret' ||
           config.jwtSecret.includes('super_secret_random_string_change_this')) {
  problems.push('JWT_SECRET örnek değerde bırakılmış — `openssl rand -hex 32` ile yenisini üretin.');
}

if (!config.adminPasswordHash) {
  problems.push('ADMIN_PASSWORD_HASH tanımlı değil — düz metin parola desteklenmiyor.');
} else if (!BCRYPT_RE.test(config.adminPasswordHash)) {
  problems.push('ADMIN_PASSWORD_HASH geçerli bir bcrypt hash değil (bkz. .env.example).');
}

// Testlerde yalnızca saf yardımcı fonksiyonlar çalıştırılıyor; gerçek bir
// .env gerektirmesin.
if (problems.length && !isTest) {
  console.error('\n[config] ServerPanel başlatılamadı:\n' + problems.map(p => `  • ${p}`).join('\n') + '\n');
  process.exit(1);
}
