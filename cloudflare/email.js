const bytes=new TextEncoder();
const hex=value=>Array.from(new Uint8Array(value),b=>b.toString(16).padStart(2,'0')).join('');
export const fingerprint=async value=>hex(await crypto.subtle.digest('SHA-256',bytes.encode(value)));
const encode=value=>btoa(String.fromCharCode(...new Uint8Array(value)));
const decode=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
async function encryptionKey(env){if(!env.AUTH_PASSWORD_PEPPER)throw new Error('Secure storage is unavailable.');return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',bytes.encode('enive/resend/v1:'+env.AUTH_PASSWORD_PEPPER)),{name:'AES-GCM'},false,['encrypt','decrypt']);}
export async function saveEmailKey(env,value){
 const iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await encryptionKey(env),bytes.encode(value));
 await env.DB.prepare("INSERT INTO private_integrations(name,encrypted_value) VALUES('resend',?) ON CONFLICT(name) DO UPDATE SET encrypted_value=excluded.encrypted_value,updated_at=CURRENT_TIMESTAMP").bind(JSON.stringify({iv:encode(iv),data:encode(encrypted)})).run();
}
export async function getEmailKey(env){
 if(env.RESEND_API_KEY)return env.RESEND_API_KEY;
 const row=await env.DB.prepare("SELECT encrypted_value FROM private_integrations WHERE name='resend'").first();if(!row)return null;
 const value=JSON.parse(row.encrypted_value);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(value.iv)},await encryptionKey(env),decode(value.data)));
}
export async function consumeLimit(env,key,limit,count=1){
 const time=Math.floor(Date.now()/1000);
 await env.DB.prepare('INSERT OR IGNORE INTO usage_counters(key,value,updated_at) VALUES(?,0,?)').bind(key,time).run();
 const row=await env.DB.prepare('UPDATE usage_counters SET value=value+?,updated_at=? WHERE key=? AND value+?<=? RETURNING value').bind(count,time,key,count,limit).first();
 return Boolean(row);
}
export async function reserveEmail(env,operation,kind,count){
 if(!Number.isInteger(count)||count<1||count>40)throw new Error('Invalid email audience.');
 const claim=await env.DB.prepare("INSERT OR IGNORE INTO email_operations(id,kind,count) VALUES(?,?,?) RETURNING id").bind(operation,kind,count).first();
 if(!claim)return false;
 const day=new Date().toISOString().slice(0,10),month=day.slice(0,7);
 const allowed=(kind!=='marketing'||await consumeLimit(env,'email-marketing:'+day,70,count))&&await consumeLimit(env,'email-day:'+day,80,count)&&await consumeLimit(env,'email-month:'+month,2400,count);
 if(!allowed){await emailState(env,operation,'limited');throw new Error('The website email allowance has been reached. No email was sent. Try again after the limit resets.');}
 return true;
}
export async function emailState(env,id,state,providerId=null){await env.DB.prepare('UPDATE email_operations SET state=?,provider_id=? WHERE id=?').bind(state,providerId,id).run();}
export async function resend(env,path,payload,key,operation){
 try {
  const response=await fetch('https://api.resend.com'+path,{method:'POST',signal:AbortSignal.timeout(10000),headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json','Idempotency-Key':operation},body:JSON.stringify(payload)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok){await emailState(env,operation,'failed');const reason=response.status===401?'The Resend API key is invalid.':response.status===403?'Resend rejected the sender. Check the verified domain and API key permissions.':response.status===429?'Resend has reached a sending or rate limit.':'Resend could not accept this email. Check the sender and account in Resend.';throw new Error(reason);}
  await emailState(env,operation,'accepted',result.id||result.data?.[0]?.id||null);return result;
 }catch(error){await env.DB.prepare("UPDATE email_operations SET state='uncertain' WHERE id=? AND state='reserved'").bind(operation).run();throw error;}
}
export async function emailStatus(env){
 const day=new Date().toISOString().slice(0,10);
 const usage=(await env.DB.prepare('SELECT key,value FROM usage_counters WHERE key IN (?,?)').bind('email-day:'+day,'email-month:'+day.slice(0,7)).all()).results;
 const recent=(await env.DB.prepare('SELECT kind,state,count,created_at FROM email_operations ORDER BY created_at DESC LIMIT 10').all()).results;
 return {configured:Boolean(await getEmailKey(env)),source:env.RESEND_API_KEY?'cloudflare':'admin',sender:env.AUTH_FROM_EMAIL,marketingSender:env.MARKETING_FROM_EMAIL,recipient:env.ADMIN_EMAIL,limits:{daily:80,monthly:2400,marketingDaily:70},usage:{daily:usage.find(r=>r.key.startsWith('email-day:'))?.value||0,monthly:usage.find(r=>r.key.startsWith('email-month:'))?.value||0},recent};
}
