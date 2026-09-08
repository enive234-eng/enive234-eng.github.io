import { recoveryRoute, validReset } from "./recovery.js";
// Password recovery always requires a fresh, single-use emailed code.
const COOKIE = '__Host-enive_session';
const TTL = 60 * 60 * 12;
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
const now = () => Math.floor(Date.now() / 1000);
function reply(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
}
const fail = (message, status) => reply({ error: { message } }, status);
const cookie = (value, age = TTL) => `${COOKIE}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`;
function sessionToken(request) {
  const value = (request.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(value || '') ? value : null;
}
// Workers supports up to 100,000 PBKDF2 iterations. A separate secret pepper
// protects password verifiers against a database-only compromise.
async function verifier(password, salt, pepper) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 100000 }, key, 256);
  const hmac = await crypto.subtle.importKey('raw', encoder.encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', hmac, bits));
}
function equal(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
async function limited(env, key, max, seconds) {
  const time = now();
  const row = await env.DB.prepare(`INSERT INTO auth_limits (key, count, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END,
    expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING count`)
    .bind(key, time + seconds, time, time).first();
  return row.count > max;
}
export async function passwordIdentity(request, env) {
  const token = sessionToken(request);
  if (!token) return null;
  const row = await env.DB.prepare(`SELECT a.email FROM admin_sessions s JOIN admin_credentials a
    ON s.email=a.email AND s.version=a.version WHERE s.token_hash=? AND s.expires_at>?`)
    .bind(await digest(token), now()).first();
  return row?.email === env.ADMIN_EMAIL.toLowerCase() ? row.email : null;
}
export async function passwordAuth(request, env, path) {
  if (request.method !== 'POST') return fail('Method not allowed.', 405);
  const origin = new URL(request.url).origin;
  if (request.headers.get('origin') !== origin || !request.headers.get('content-type')?.startsWith('application/json')) return fail('Forbidden request.', 403);
  if (!env.AUTH_PASSWORD_PEPPER) return fail('Password sign-in is not configured yet.', 503);
  const text = await request.text();
  if (text.length > 4096) return fail('Request too large.', 413);
  let body;
  try { body = JSON.parse(text); } catch { return fail('Invalid request.', 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Invalid request.', 400);
  const email = env.ADMIN_EMAIL.toLowerCase();
  if (path === '/api/auth/recovery/request' || path === '/api/auth/recovery/verify') return recoveryRoute(request, env, path, body, limited);
  if (path === '/api/admin/recover-password') return fail('Please start a new password recovery request.', 410);
  if (path === '/api/auth/logout') {
    const token = sessionToken(request);
    if (token) await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(await digest(token)).run();
    return reply({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
  }
  if (path === '/api/auth/recovery/reset') {
    if (!await validReset(env, body.resetToken)) return fail('Verify a new email code before choosing your password.', 401);
    if (typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 128) return fail('Use a password with 12–128 characters.', 400);
    if (await limited(env, 'recovery', 5, 3600)) return fail('Too many password changes. Try again in an hour.', 429);
    const salt = random();
    const hash = await verifier(body.password, salt, env.AUTH_PASSWORD_PEPPER);
    if (!await validReset(env, body.resetToken, true)) return fail('This recovery request has already been used or expired.', 401);
    await env.DB.prepare(`INSERT INTO admin_credentials(email, salt, verifier, version) VALUES(?,?,?,1)
      ON CONFLICT(email) DO UPDATE SET salt=excluded.salt, verifier=excluded.verifier, version=version+1`)
      .bind(email, salt, hash).run();
    await env.DB.prepare('DELETE FROM admin_sessions WHERE email=?').bind(email).run();
    return reply({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
  }
  if (path !== '/api/auth/login') return fail('Not found.', 404);
  if (typeof body.email !== 'string' || typeof body.password !== 'string' || body.email.length > 254 || body.password.length > 128) return fail('Email or password is incorrect.', 401);
  // Only the edge-supplied address is trusted. Global limit also bounds distributed attempts.
  const ipKey = 'login:' + await digest(request.headers.get('cf-connecting-ip') || 'unknown');
  if (await limited(env, ipKey, 8, 900) || await limited(env, 'login:global', 40, 900)) return fail('Too many sign-in attempts. Try again in 15 minutes.', 429);
  await env.DB.prepare('DELETE FROM auth_limits WHERE expires_at<=?').bind(now()).run();
  const user = await env.DB.prepare('SELECT * FROM admin_credentials WHERE email=?').bind(email).first();
  const hash = await verifier(body.password, user?.salt || 'enive-dummy-password-verification', env.AUTH_PASSWORD_PEPPER);
  if (!user || body.email.trim().toLowerCase() !== email || !equal(hash, user.verifier)) return fail('Email or password is incorrect.', 401);
  const token = random();
  await env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at<=?').bind(now()).run();
  await env.DB.prepare('INSERT INTO admin_sessions(token_hash,email,version,expires_at) VALUES(?,?,?,?)')
    .bind(await digest(token), email, user.version, now() + TTL).run();
  return reply({ ok: true }, 200, { 'Set-Cookie': cookie(token) });
}
