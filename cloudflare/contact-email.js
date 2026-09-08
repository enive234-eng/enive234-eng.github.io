import { getEmailKey, reserveEmail, resend } from './email.js';

export async function contactEmailSettings(env) {
  const row = await env.DB.prepare("SELECT value FROM site_settings WHERE key='contact_notifications'").first();
  const saved = row ? JSON.parse(row.value) : {};
  return { enabled: saved.enabled !== false, recipient: saved.recipient || env.ADMIN_EMAIL };
}

export async function saveContactEmailSettings(env, body) {
  const recipient = String(body.recipient || '').trim().toLowerCase();
  if (typeof body.enabled !== 'boolean' || recipient.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipient)) {
    throw new TypeError('Enter one valid email address for contact notifications.');
  }
  const settings = { enabled: body.enabled, recipient };
  await env.DB.prepare("INSERT INTO site_settings(key,value) VALUES('contact_notifications',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP").bind(JSON.stringify(settings)).run();
  return settings;
}

export async function notifyContact(env, contact, operation) {
  const settings = await contactEmailSettings(env);
  if (!settings.enabled) return;
  const key = await getEmailKey(env);
  if (!key) return;
  if (!await reserveEmail(env, operation, 'contact', 1)) return;
  await resend(env, '/emails', {
    from: env.CONTACT_FROM_EMAIL || env.AUTH_FROM_EMAIL,
    to: settings.recipient,
    reply_to: contact.email,
    subject: 'New ENIVÈ website inquiry',
    text: `A new contact form message has arrived.\n\nName: ${contact.name}\nEmail: ${contact.email}\nPhone: ${contact.phone || 'Not provided'}\n\n${contact.message}\n\nReply to this email to contact the sender. A copy is also saved in your admin inbox.\n${env.SITE_URL}/admin/`,
  }, key, operation);
}
