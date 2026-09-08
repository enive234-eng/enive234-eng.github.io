import { getEmailKey, reserveEmail, resend } from "./email.js";
const encoder = new TextEncoder();
const hex = value => Array.from(new Uint8Array(value), b => b.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const now = () => Math.floor(Date.now() / 1000);
const digest = async value => hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
async function codeHash(env, id, code) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.AUTH_PASSWORD_PEPPER), {name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(id + ':' + code)));
}
const json = (value,status=200) => Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail = (message,status) => json({error:{message}},status);
function randomCode() {
  let value;
  do { value=crypto.getRandomValues(new Uint32Array(1))[0]; } while(value>=4200000000);
  return String(value % 100000000).padStart(8,'0');
}
export function recoveryEmail(code) {
  return {
    subject:'Your ENIVÈ password reset code',
    text:`ENIVÈ\n\nYour password reset code is: ${code}\n\nThis code expires in 10 minutes and can only be used once. Enter it on the ENIVÈ password recovery page. Never share this code. If you did not request a password reset, you can ignore this email; your password has not changed.`,
    html:`<!doctype html><html><body style="margin:0;background:#f5f1e8;color:#27251f;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:40px 20px"><table role="presentation" width="100%" style="max-width:520px;background:#fff;padding:36px"><tr><td><p style="font:36px Georgia,serif;letter-spacing:6px;margin:0 0 28px">ENIVÈ</p><p style="color:#5b6145;font-size:12px;letter-spacing:2px">SECURE ACCOUNT RECOVERY</p><h1 style="font:30px Georgia,serif">Your password reset code</h1><p>Enter this code on the ENIVÈ password recovery page:</p><p style="padding:22px;background:#f5f1e8;font-size:32px;letter-spacing:5px;text-align:center">${code}</p><p style="line-height:1.6">This code expires in <strong>10 minutes</strong> and can only be used once. Never share it with anyone.</p><p style="color:#6d675e;font-size:13px;line-height:1.6">If you did not request this, you can ignore this email. Your password has not changed.</p></td></tr></table></td></tr></table></body></html>`
  };
}
export async function recoveryRoute(request,env,path,body,limited) {
  if(path==='/api/auth/recovery/request') {
    const key=await getEmailKey(env);
    if(!key || !env.AUTH_FROM_EMAIL) return fail('Password recovery is temporarily unavailable. Please contact the website owner.',503);
    if(typeof body.email!=='string' || body.email.length>254) return fail('Enter a valid email address.',400);
    const ip='recovery-ip:'+await digest(request.headers.get('cf-connecting-ip')||'unknown');
    if(await limited(env,ip,5,3600) || await limited(env,'recovery-send',8,3600)) return fail('Too many requests. Please try again in an hour.',429);
    const id=random();
    if(body.email.trim().toLowerCase()!==env.ADMIN_EMAIL.toLowerCase()) return json({challenge:id});
    const code=randomCode(),email=env.ADMIN_EMAIL.toLowerCase();
    await env.DB.prepare('DELETE FROM password_recovery WHERE expires_at<=?').bind(now()).run();
    await env.DB.prepare('DELETE FROM password_recovery WHERE email=?').bind(email).run();
    await env.DB.prepare('INSERT INTO password_recovery(id,email,code_hash,expires_at) VALUES(?,?,?,?)').bind(id,email,await codeHash(env,id,code),now()+600).run();
    try {
      if(!await reserveEmail(env,id,'recovery',1))throw new Error('Duplicate recovery operation');
      await resend(env,'/emails',{from:env.AUTH_FROM_EMAIL,to:email,...recoveryEmail(code)},key,id);
    } catch {
      await env.DB.prepare('DELETE FROM password_recovery WHERE id=?').bind(id).run();
      return fail('We could not send a code. Please try again later.',503);
    }
    return json({challenge:id});
  }
  if(path==='/api/auth/recovery/verify') {
    if(!/^[a-f0-9]{64}$/.test(body.challenge||'') || !/^\d{8}$/.test(body.code||'')) return fail('Enter the eight-digit code from your email.',400);
    const row=await env.DB.prepare('UPDATE password_recovery SET attempts=attempts+1 WHERE id=? AND expires_at>? AND verified=0 AND attempts<5 AND consumed=0 RETURNING *').bind(body.challenge,now()).first();
    if(!row || row.code_hash!==await codeHash(env,body.challenge,body.code)) return fail('The code is invalid or expired. Request a new code if needed.',401);
    const token=random();
    const won=await env.DB.prepare('UPDATE password_recovery SET verified=1,reset_hash=? WHERE id=? AND verified=0 AND consumed=0 AND expires_at>? RETURNING id').bind(await digest(token),body.challenge,now()).first();
    return won ? json({resetToken:token}) : fail('This code has already been used. Request a new code.',401);
  }
  return fail('Not found.',404);
}
export async function validReset(env,token,consume=false) {
  if(!/^[a-f0-9]{64}$/.test(token||'')) return null;
  const query=consume
    ? 'UPDATE password_recovery SET consumed=1 WHERE reset_hash=? AND verified=1 AND consumed=0 AND expires_at>? RETURNING email'
    : 'SELECT email FROM password_recovery WHERE reset_hash=? AND verified=1 AND consumed=0 AND expires_at>?';
  const row=await env.DB.prepare(query).bind(await digest(token),now()).first();
  return row?.email === env.ADMIN_EMAIL.toLowerCase() ? row.email : null;
}
