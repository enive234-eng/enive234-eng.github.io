import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import worker from '../worker.js';
const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = { ...await exportJWK(publicKey), kid:'test', alg:'RS256', use:'sig' };
const realFetch=globalThis.fetch;
const sentRecovery=[];
globalThis.fetch=async (url,options)=>String(url)==='https://api.resend.com/emails' ? (sentRecovery.push(JSON.parse(options.body)),Response.json({id:'mock-email'})) : String(url).includes('/cdn-cgi/access/certs') ? Response.json({keys:[jwk]}) : realFetch(url,options);
const envBase={ADMIN_EMAIL:'enive234@gmail.com', ACCESS_TEAM_DOMAIN:'https://enive-test.cloudflareaccess.com',ACCESS_AUD:'test-audience',SITE_URL:'https://helloenive.com'};
async function token(overrides={},aud='test-audience') { return new SignJWT({email:envBase.ADMIN_EMAIL,...overrides}).setProtectedHeader({alg:'RS256',kid:'test'}).setIssuer(envBase.ACCESS_TEAM_DOMAIN).setAudience(aud).setIssuedAt().setExpirationTime('5m').sign(privateKey); }
function environment() {
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('../migrations/0002_website_content.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('../migrations/0003_password_auth.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('../migrations/0004_password_recovery.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('../migrations/0005_faqs_email_limits.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('../migrations/0013_medical_reviews.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){let values=[];return {bind(...v){values=v;return this;},async all(){return {results:db.prepare(sql).all(...values)};},async first(){return db.prepare(sql).get(...values)||null;},async run(){return {meta:db.prepare(sql).run(...values)};}};}};
 const media=new Map(); const MEDIA={async put(key,data,options){media.set(key,{body:data,httpEtag:'"test"',writeHttpMetadata(h){h.set('content-type',options.httpMetadata.contentType);}});},async get(key){return media.get(key);},async delete(key){media.delete(key);}};
 return {...envBase,DB,MEDIA,ASSETS:{fetch:async()=>new Response('assets')},db};
}
function call(env,path,body,headers={},method=body?'POST':'GET') { return worker.fetch(new Request('https://helloenive.com'+path,{method,headers:body?{'content-type':'application/json',...headers}:headers,...(body?{body:typeof body==='string'?body:JSON.stringify(body)}:{})}),env); }
test('admin requires signed identity, approved email, audience and configured Access',async()=>{
 const env=environment();
 assert.equal((await call(env,'/api/admin/session',null,{'Cf-Access-Authenticated-User-Email':env.ADMIN_EMAIL})).status,401);
 for(const jwt of ['invalid',await token({email:'someone@example.com'}),await token({},'wrong')]) assert.equal((await call(env,'/api/admin/session',null,{'Cf-Access-Jwt-Assertion':jwt})).status,401);
 assert.equal((await call(env,'/api/admin/session',null,{'Cf-Access-Jwt-Assertion':await token()})).status,200);
 assert.equal((await call({...env,ACCESS_AUD:''},'/api/admin/session',null,{'Cf-Access-Jwt-Assertion':await token()})).status,401);
 assert.equal((await call(env,'/admin/')).status,401);
});
test('public contacts permit insert only and reject cross-origin writes',async()=>{
 const env=environment();
 for(const action of ['select','update','delete','upsert']) assert.equal((await call(env,'/api/public/data/contact_submissions',{action,values:{},filters:[]})).status,403);
 assert.equal((await call(env,'/api/public/data/contact_submissions')).status,403);
 const body={action:'insert',values:{name:'QA',email:'qa@example.com',message:'Local test'}};
 assert.equal((await call(env,'/api/public/data/contact_submissions',body,{origin:'https://attacker.example'})).status,403);
 assert.equal((await call(env,'/api/public/data/contact_submissions',body)).status,200);
 assert.equal(env.db.prepare('select count(*) n from contact_submissions').get().n,1);
});
test('published content, settings privacy, invalid filters and malformed JSON',async()=>{
 const env=environment();env.db.exec("INSERT INTO providers(id,name,slug,status) VALUES('draft','Hidden','hidden','draft'); INSERT INTO site_settings(key,value) VALUES('private','{}')");
 const data=await (await call(env,'/api/public/data/providers',{action:'select'})).json();assert.equal(data.data.length,1);
 assert.equal((await call(env,'/api/public/data/providers',{action:'select',orders:[{column:'name; DROP TABLE providers'}]})).status,400);
 assert.equal((await call(env,'/api/public/data/providers','{broken')).status,400);
 const settings=await (await call(env,'/api/public/data/site_settings',{action:'select'})).json();assert.ok(!settings.data.some(x=>x.key==='private'));
});
test('admin CRUD, inbox mark read and upsert preserve existing content',async()=>{
 const env=environment(), headers={'Cf-Access-Jwt-Assertion':await token()};
 const path='/api/admin/data/providers';
 assert.equal((await call(env,path,{action:'insert',values:{id:'qa',name:'QA',slug:'qa',biography:'Keep this',status:'draft'}},headers)).status,200);
 assert.equal((await call(env,path,{action:'upsert',values:{id:'qa',name:'Updated',slug:'qa'}},headers)).status,200);
 assert.equal(env.db.prepare("SELECT biography FROM providers WHERE id='qa'").get().biography,'Keep this');
 assert.equal((await call(env,path,{action:'update',values:{status:'published'},filters:[{column:'id',op:'eq',value:'qa'}]},headers)).status,200);
 env.db.exec("INSERT INTO contact_submissions(id,name,email,message) VALUES('qa','QA','qa@example.com','Test')");
 assert.equal((await call(env,'/api/admin/data/contact_submissions',{action:'update',values:{is_read:true},filters:[{column:'id',op:'eq',value:'qa'}]},headers)).status,200);
 assert.equal(env.db.prepare("select is_read from contact_submissions where id='qa'").get().is_read,1);
 assert.equal((await call(env,path,{action:'delete',filters:[{column:'id',op:'eq',value:'qa'}]},headers)).status,200);
});
test('image uploads require auth, reject disguised files and round-trip media',async()=>{
 const env=environment(),path='/api/admin/storage/provider-images/qa.png';
 assert.equal((await call(env,path,'bad',{},'PUT')).status,401);
 const headers={'Cf-Access-Jwt-Assertion':await token(),'content-type':'image/png'};
 assert.equal((await call(env,path,'<script>bad</script>',headers,'PUT')).status,415);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+afo0AAAAASUVORK5CYII=','base64');
 assert.equal((await worker.fetch(new Request('https://helloenive.com'+path,{method:'PUT',headers,body:png}),env)).status,200);
 const image=await call(env,'/media/provider-images/qa.png');assert.equal(image.headers.get('content-type'),'image/png');assert.equal((await image.arrayBuffer()).byteLength,png.length);
 assert.equal((await call(env,path,null,headers,'DELETE')).status,200);
 assert.equal((await call(env,'/media/provider-images/qa.png')).status,404);
});
test('subscriber consent, unsubscribe and unconfigured marketing delivery',async()=>{
 const env=environment(); const body={name:'QA',email:'qa@example.com',phone:'5555551234',consent:true};
 assert.equal((await call(env,'/api/public/marketing-subscribe',{...body,consent:'false'})).status,400);
 assert.equal((await call(env,'/api/public/marketing-subscribe',body)).status,200);
 const {unsubscribe_token}=env.db.prepare('select unsubscribe_token from marketing_subscribers').get();
 assert.equal((await call(env,'/api/public/unsubscribe?token='+unsubscribe_token)).status,200);
 assert.equal(env.db.prepare('select email_consent from marketing_subscribers').get().email_consent,0);
 assert.equal((await call(env,'/api/admin/marketing-send',{subject:'QA',heading:'QA',body:'QA'},{'Cf-Access-Jwt-Assertion':await token()})).status,503);
});

const passwordEnv = () => ({...environment(), AUTH_MODE:'password', AUTH_PASSWORD_PEPPER:'test-only-pepper-never-used-in-production',RESEND_API_KEY:'mock-key',AUTH_FROM_EMAIL:'ENIVÈ <security@helloenive.com>'});
const sameOrigin = {origin:'https://helloenive.com'};
async function challengeFor(env) {
 const result=await call(env,'/api/auth/recovery/request',{email:env.ADMIN_EMAIL},sameOrigin);
 assert.equal(result.status,200);
 const {challenge}=await result.json();
 const code=sentRecovery.at(-1).text.match(/code is: (\d{8})/)[1];
 return {challenge,code};
}
async function resetFor(env) {
 const proof=await challengeFor(env);
 const response=await call(env,'/api/auth/recovery/verify',proof,sameOrigin);
 assert.equal(response.status,200);
 return (await response.json()).resetToken;
}
const recover = async (env,password) => call(env,'/api/auth/recovery/reset',{password,resetToken:await resetFor(env)},sameOrigin);
const login = (env,password,extra={}) => call(env,'/api/auth/login',{email:env.ADMIN_EMAIL,password},{...sameOrigin,...extra});
test('password reset requires a fresh email code, sessions revoke on logout and reset',async()=>{
 const env=passwordEnv(), jwt=await token(), password='AuditPassword123!';
 assert.equal((await call(env,'/api/auth/recovery/reset',{password},sameOrigin)).status,401);
 assert.equal((await call(env,'/api/admin/recover-password',{password},{...sameOrigin,'Cf-Access-Jwt-Assertion':jwt})).status,410);
 assert.equal((await recover(env,'short',jwt)).status,400);
 assert.equal((await recover(env,password,jwt)).status,200);
 assert.equal((await call(env,'/api/admin/session',null,{'Cf-Access-Jwt-Assertion':jwt})).status,401);
 assert.equal((await login(env,'wrong password')).status,401);
 const logged=await login(env,password);assert.equal(logged.status,200);
 const setCookie=logged.headers.get('set-cookie');assert.match(setCookie,/Secure; HttpOnly; SameSite=Strict/);
 const headers={cookie:setCookie.split(';')[0]};
 assert.equal((await call(env,'/api/admin/session',null,headers)).status,200);
 assert.equal((await call(env,'/api/admin/data/providers',{action:'select'},headers)).status,200);
 assert.equal((await call(env,'/api/auth/logout',{}, {...headers,...sameOrigin})).status,200);
 assert.equal((await call(env,'/api/admin/session',null,headers)).status,401);
 const second=await login(env,password),old={cookie:second.headers.get('set-cookie').split(';')[0]};
 assert.equal((await recover(env,'a different long password for testing',jwt)).status,200);
 assert.equal((await call(env,'/api/admin/session',null,old)).status,401);
 assert.equal((await login(env,password)).status,401);
 const third=await login(env,'a different long password for testing');assert.equal(third.status,200);
 env.db.exec('UPDATE admin_sessions SET expires_at=0');
 assert.equal((await call(env,'/api/admin/session',null,{cookie:third.headers.get('set-cookie').split(';')[0]})).status,401);
});
test('password auth rejects cross-site and missing origins, throttles guesses, and exposes only login pages',async()=>{
 const env=passwordEnv();
 assert.equal((await call(env,'/api/auth/login',{email:env.ADMIN_EMAIL,password:'guess'})).status,403);
 assert.equal((await login(env,'guess',{origin:'https://attacker.example'})).status,403);
 assert.equal((await call(env,'/api/auth/login')).status,405);
 for(let i=0;i<8;i++) assert.equal((await login(env,'guess')).status,401);
 assert.equal((await login(env,'guess')).status,429);
 assert.equal((await call(env,'/admin/login.html')).status,200);
 assert.equal((await call(env,'/admin/reset-password.html')).status,200);
 assert.equal((await call(env,'/admin/password-recovery.html')).status,200);
 const result=await call(env,'/admin/');assert.equal(result.status,302);assert.equal(result.headers.get('location'),'/admin/login.html');
 assert.equal((await call(env,'/api/admin/session',null,{cookie:'__Host-enive_session='+'a'.repeat(64)})).status,401);
});

test('recovery rejects replay, expired and guessed codes, unknown email, and concurrent use',async()=>{
 const env=passwordEnv();
 const count=sentRecovery.length;
 assert.equal((await call(env,'/api/auth/recovery/request',{email:'unknown@example.com'},sameOrigin)).status,200);
 assert.equal(sentRecovery.length,count);
 const proof=await challengeFor(env);
 const wrong=proof.code==='00000000'?'11111111':'00000000';
 for(let i=0;i<5;i++) assert.equal((await call(env,'/api/auth/recovery/verify',{...proof,code:wrong},sameOrigin)).status,401);
 assert.equal((await call(env,'/api/auth/recovery/verify',proof,sameOrigin)).status,401);
 const expired=await challengeFor(env);env.db.exec('UPDATE password_recovery SET expires_at=0');
 assert.equal((await call(env,'/api/auth/recovery/verify',expired,sameOrigin)).status,401);
 const fresh=await challengeFor(env);
 const results=await Promise.all([call(env,'/api/auth/recovery/verify',fresh,sameOrigin),call(env,'/api/auth/recovery/verify',fresh,sameOrigin)]);
 assert.deepEqual(results.map(x=>x.status).sort(),[200,401]);
 const {resetToken}=await results.find(x=>x.status===200).json();
 const body={resetToken,password:'AuditPassword123!'};
 const resets=await Promise.all([call(env,'/api/auth/recovery/reset',body,sameOrigin),call(env,'/api/auth/recovery/reset',body,sameOrigin)]);
 assert.deepEqual(resets.map(x=>x.status).sort(),[200,401]);
 assert.equal((await call(env,'/api/auth/recovery/reset',body,sameOrigin)).status,401);
 assert.equal((await call(env,'/api/auth/recovery/request',{email:env.ADMIN_EMAIL},{origin:'https://attacker.example'})).status,403);
});
test('recovery fails closed without delivery and never accepts an existing Access session',async()=>{
 const env=passwordEnv();delete env.RESEND_API_KEY;
 assert.equal((await call(env,'/api/auth/recovery/request',{email:env.ADMIN_EMAIL},sameOrigin)).status,503);
 assert.equal((await call(env,'/api/auth/recovery/reset',{password:'AuditPassword123!'},{...sameOrigin,'Cf-Access-Jwt-Assertion':await token()})).status,401);
 assert.equal(env.db.prepare('SELECT count(*) n FROM admin_credentials').get().n,0);
});

test('new recovery requests invalidate previous proofs and failed email delivery leaves no usable code',async()=>{
 const env=passwordEnv();const first=await challengeFor(env);const second=await challengeFor(env);
 assert.equal((await call(env,'/api/auth/recovery/verify',first,sameOrigin)).status,401);
 const verification=await call(env,'/api/auth/recovery/verify',second,sameOrigin);
 const {resetToken}=await verification.json();env.db.exec('UPDATE password_recovery SET expires_at=0');
 assert.equal((await call(env,'/api/auth/recovery/reset',{resetToken,password:'AuditPassword123!'},sameOrigin)).status,401);
 const savedFetch=globalThis.fetch;
 try {
  globalThis.fetch=async()=>Response.json({error:'mock delivery failure'},{status:403});
  assert.equal((await call(env,'/api/auth/recovery/request',{email:env.ADMIN_EMAIL},sameOrigin)).status,503);
  assert.equal(env.db.prepare('SELECT count(*) n FROM password_recovery').get().n,0);
 } finally {globalThis.fetch=savedFetch;}
});

test('SEO sitemap includes published content and excludes drafts, unknown categories and redirects',async()=>{
 const env=environment();
 env.db.exec("INSERT INTO blog_posts(id,title,slug,status) VALUES('pub','Article','published-article','published'),('draft','Hidden','hidden-article','draft'); UPDATE service_categories SET status='draft' WHERE slug='injectables'");
 const res=await call(env,'/sitemap.xml'); const xml=await res.text();
 assert.equal(res.status,200); assert.match(res.headers.get('content-type'),/application\/xml/);
 assert.match(xml,/https:\/\/helloenive.com\/blog\/published-article/);
 assert.doesNotMatch(xml,/hidden-article|\/services\.html|\/pages\/provider\.html|\/pages\/services\/injectables\.html/);
 assert.match(xml,/\/pages\/services\/iv-hydration\.html/);
});

test('SEO redirects consolidate public origins and legacy routes without changing API or admin origins',async()=>{
 const {publicRedirect}=await import('../seo.js');
 assert.equal(publicRedirect(new URL('https://www.helloenive.com/pages/services/injectables?ref=test')), 'https://helloenive.com/pages/services/injectables.html?ref=test');
 assert.equal(publicRedirect(new URL('https://helloenive.com/pages/services/injectables.html')),null);
 assert.equal(publicRedirect(new URL('https://helloenive.com/index.html')), 'https://helloenive.com/');
 assert.equal(publicRedirect(new URL('https://helloenive.com/pages/provider.html')), 'https://helloenive.com/pages/about.html#provider');
 assert.equal(publicRedirect(new URL('https://www.helloenive.com/api/auth/login')),null);
 assert.equal(publicRedirect(new URL('https://www.helloenive.com/admin/')),null);
});

test('missing or unpublished service and blog pages return 404',async()=>{
 const env=environment();
 env.db.exec("UPDATE service_categories SET status='draft' WHERE slug='injectables'; INSERT INTO blog_posts(id,title,slug,status) VALUES('draft','Hidden','hidden-article','draft')");
 for(const path of ['/blog/missing','/blog/hidden-article','/pages/blog-post.html','/pages/services/missing.html','/pages/services/injectables.html']){
  const res=await call(env,path);assert.equal(res.status,404,path);assert.equal(res.headers.get('X-Robots-Tag'),'noindex');
 }
});

test('service rendering escapes CMS content and does not republish removed treatments',async()=>{
 const {renderServiceHtml,normalizeCategory}=await import('../../js/service-renderer.js');
 const service=normalizeCategory({slug:'injectables',name:'<script>alert(1)</script>',services:[]});
 assert.deepEqual(service.items,[]);
 const html=renderServiceHtml(service,[service],[], 'https://example.com/?a=1&b=2');
 assert.doesNotMatch(html,/<script>alert|\$12/);assert.match(html,/&lt;script&gt;/);assert.match(html,/a=1&amp;b=2/);
 assert.match(html,/<h1>Botox, Xeomin &amp; dermal fillers in Sugar Land<\/h1>/);
 assert.match(html,/Plan your visit/);
});

test('placeholder sections stay out of the sitemap until published content is available',async()=>{
 const env=environment();
 let xml=await (await call(env,'/sitemap.xml')).text();
 assert.doesNotMatch(xml,/\/pages\/legal\/privacy-policy\.html|\/pages\/blog\.html|\/pages\/testimonials\.html/);
 env.db.exec("INSERT INTO page_content(id,slug,title,body,status) VALUES('privacy','privacy-policy','Privacy','Actual published policy','published'); INSERT INTO testimonials(id,client_name,quote,status) VALUES('review','Client','Published experience','published'); INSERT INTO blog_posts(id,title,slug,status) VALUES('article','Journal article','journal-article','published')");
 xml=await (await call(env,'/sitemap.xml')).text();
 for(const path of ['/pages/legal/privacy-policy.html','/pages/blog.html','/pages/testimonials.html','/blog/journal-article']) assert.ok(xml.includes(path),path);
});

test('FAQ editing preserves all published questions and hides drafts',async()=>{
 const env=environment(),headers={'Cf-Access-Jwt-Assertion':await token()};
 for(let i=0;i<8;i++) assert.equal((await call(env,'/api/admin/data/faqs',{action:'insert',values:{page_slug:'injectables',question:'Question '+i,answer:'Answer '+i,status:i===7?'draft':'published',sort_order:i===0?null:100+i}},headers)).status,200);
 const {catalog}=await import('../seo.js');
 const {normalizeCategory,renderServiceHtml}=await import('../../js/service-renderer.js');
 const c=(await catalog(env)).find(c=>c.slug==='injectables');
 const html=renderServiceHtml(normalizeCategory(c),[],[],'https://example.com');
 assert.match(html,/Question 6/);assert.doesNotMatch(html,/Question 7/);
 assert.equal((await call(env,'/api/public/data/faqs',{action:'insert',values:{question:'No'}})).status,403);
});

test('Resend keys stay encrypted and private and require owner plus same origin',async()=>{
 const env={...environment(),AUTH_PASSWORD_PEPPER:'local-test-pepper'};
 const headers={'Cf-Access-Jwt-Assertion':await token(),origin:'https://helloenive.com'};
 const key='re_local_test_key_not_real';
 assert.equal((await call(env,'/api/admin/email/configure',{api_key:key})).status,401);
 assert.equal((await call(env,'/api/admin/email/configure',{api_key:key},{'Cf-Access-Jwt-Assertion':headers['Cf-Access-Jwt-Assertion']})).status,403);
 assert.equal((await call(env,'/api/admin/email/configure',{api_key:key},headers)).status,200);
 assert.ok(!env.db.prepare('SELECT encrypted_value FROM private_integrations').get().encrypted_value.includes(key));
 const {getEmailKey}=await import('../email.js');assert.equal(await getEmailKey(env),key);
 const status=await (await call(env,'/api/admin/email/status',null,headers)).text();assert.ok(!status.includes(key));assert.match(status,/"configured":true/);
 assert.equal((await call(env,'/api/public/data/private_integrations',{action:'select'})).status,404);
});

test('duplicate contact submissions create only one inbox message and new spam is limited',async()=>{
 const env=environment();const body={action:'insert',values:{name:'Test',email:'test@example.com',message:'One message'}};
 const results=await Promise.all(Array.from({length:5},()=>call(env,'/api/public/data/contact_submissions',body)));
 assert.ok(results.every(r=>r.status===200));
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM contact_submissions').get().n,1);
 for(let i=0;i<6;i++)await call(env,'/api/public/data/contact_submissions',{...body,values:{...body.values,message:'Different '+i}});
 assert.ok(env.db.prepare('SELECT COUNT(*) n FROM contact_submissions').get().n<=5);
});

test('contact notification settings are private, validated, and admin-only',async()=>{
 const env=environment(),headers={'Cf-Access-Jwt-Assertion':await token(),origin:'https://helloenive.com'};
 const path='/api/admin/email/contact-settings',settings={enabled:true,recipient:'inquiries@example.com'};
 assert.equal((await call(env,path,settings)).status,401);
 assert.equal((await call(env,path,settings,{'Cf-Access-Jwt-Assertion':headers['Cf-Access-Jwt-Assertion']})).status,403);
 assert.equal((await call(env,path,{...settings,recipient:'a@example.com,b@example.com'},headers)).status,400);
 assert.equal((await call(env,path,settings,headers)).status,200);
 const status=await (await call(env,'/api/admin/email/status',null,headers)).json();
 assert.deepEqual(status.data.contactNotifications,settings);
 assert.ok(!(await (await call(env,'/api/public/data/site_settings')).text()).includes(settings.recipient));
});

test('draft authors stay private and unsafe CMS links are rejected',async()=>{
 const env=environment(),headers={'Cf-Access-Jwt-Assertion':await token()};
 env.db.exec("INSERT INTO providers(id,name,slug,status) VALUES('private-author','Private author','private-author','draft'); INSERT INTO blog_posts(id,title,slug,author_provider_id,status) VALUES('authored','Public article','public-article','private-author','published')");
 const publicPosts=await (await call(env,'/api/public/data/blog_posts')).json();
 assert.equal(publicPosts.data[0].providers,null);
 const adminPosts=await (await call(env,'/api/admin/data/blog_posts',null,headers)).json();
 assert.equal(adminPosts.data[0].providers.name,'Private author');
 for(const cta_url of ['javascript:alert(1)','data:text/html,test','//attacker.example'])assert.equal((await call(env,'/api/admin/data/promotions',{action:'insert',values:{title:'Bad link',cta_url}},headers)).status,400);
 assert.equal((await call(env,'/api/admin/data/promotions',{action:'insert',values:{title:'Valid link',cta_url:'/pages/contact.html'}},headers)).status,200);
});

test('password sessions require same-origin proof for CMS writes',async()=>{
 const env=passwordEnv();await recover(env,'LocalAuditPassword123!');
 const signed=await login(env,'LocalAuditPassword123!');const headers={cookie:signed.headers.get('set-cookie').split(';')[0]};
 const body={action:'insert',values:{name:'Local QA',slug:'local-qa',status:'draft'}};
 assert.equal((await call(env,'/api/admin/data/providers',body,headers)).status,403);
 assert.equal((await call(env,'/api/admin/data/providers',body,{...headers,...sameOrigin})).status,200);
});

test('contact submissions send one notification with reply-to and retain the inbox copy',async()=>{
 const env={...environment(),RESEND_API_KEY:'mock',AUTH_FROM_EMAIL:'security@helloenive.com'};
 const {saveContactEmailSettings}=await import('../contact-email.js');
 await saveContactEmailSettings(env,{enabled:true,recipient:'inquiries@example.com'});
 const before=sentRecovery.length;
 const body={action:'insert',values:{name:'Contact test',email:'visitor@example.com',phone:'555-0100',message:'Please tell me about consultations.'}};
 const results=await Promise.all(Array.from({length:3},()=>call(env,'/api/public/data/contact_submissions',body)));
 assert.ok(results.every(r=>r.status===200));
 assert.equal(sentRecovery.length,before+1);
 assert.equal(sentRecovery.at(-1).to,'inquiries@example.com');
 assert.equal(sentRecovery.at(-1).reply_to,'visitor@example.com');
 assert.ok(sentRecovery.at(-1).text.includes(body.values.message));
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM contact_submissions').get().n,1);
 assert.equal(env.db.prepare("SELECT state FROM email_operations WHERE kind='contact'").get().state,'accepted');
});

test('disabled or unconfigured contact email still saves inquiries',async()=>{
 for(const configured of [false,true]){
  const env={...environment(),...(configured?{RESEND_API_KEY:'mock'}:{})};
  if(configured){const {saveContactEmailSettings}=await import('../contact-email.js');await saveContactEmailSettings(env,{enabled:false,recipient:'inquiries@example.com'});}
  const before=sentRecovery.length;
  assert.equal((await call(env,'/api/public/data/contact_submissions',{action:'insert',values:{name:'Test',email:'visitor@example.com',message:'Please contact me'}})).status,200);
  assert.equal(sentRecovery.length,before);
  assert.equal(env.db.prepare('SELECT COUNT(*) n FROM contact_submissions').get().n,1);
 }
});

test('failed email delivery keeps the contact submission and logs its status',async()=>{
 const env={...environment(),RESEND_API_KEY:'mock',AUTH_FROM_EMAIL:'security@helloenive.com'};
 const original=globalThis.fetch;
 globalThis.fetch=async(url,options)=>String(url)==='https://api.resend.com/emails'?Response.json({message:'Unavailable'},{status:503}):original(url,options);
 try{
  assert.equal((await call(env,'/api/public/data/contact_submissions',{action:'insert',values:{name:'Test',email:'visitor@example.com',message:'Please contact me'}})).status,200);
  assert.equal(env.db.prepare('SELECT COUNT(*) n FROM contact_submissions').get().n,1);
  assert.equal(env.db.prepare("SELECT state FROM email_operations WHERE kind='contact'").get().state,'failed');
 }finally{globalThis.fetch=original;}
});

test('email budget cannot overshoot under concurrent sends and duplicate operations do not reserve twice',async()=>{
 const env=environment();const {reserveEmail}=await import('../email.js');
 const claims=await Promise.allSettled(Array.from({length:90},(_,i)=>reserveEmail(env,'operation-'+i,'test',1)));
 assert.equal(claims.filter(r=>r.status==='fulfilled'&&r.value).length,80);
 assert.equal(await reserveEmail(env,'operation-0','test',1),false);
 assert.equal(env.db.prepare("SELECT value FROM usage_counters WHERE key LIKE 'email-day:%'").get().value,80);
});

test('marketing uses one idempotent batch and refuses duplicate campaigns',async()=>{
 const env={...environment(),RESEND_API_KEY:'mock',MARKETING_FROM_EMAIL:'offers@helloenive.com'};
 env.db.exec("INSERT INTO marketing_subscribers(id,name,email,phone,consent_text,status,email_consent,unsubscribe_token) VALUES('one','One','one@example.com','1234567890','Test consent','subscribed',1,'token-one'),('two','Two','two@example.com','1234567890','Test consent','subscribed',1,'token-two')");
 const original=globalThis.fetch;let batches=0;
 globalThis.fetch=async(url,options)=>{if(String(url)==='https://api.resend.com/emails/batch'){batches++;assert.equal(JSON.parse(options.body).length,2);assert.ok(options.headers['Idempotency-Key']);return Response.json({data:[{id:'one'},{id:'two'}]});}return original(url,options);};
 try{const headers={'Cf-Access-Jwt-Assertion':await token(),origin:'https://helloenive.com'};const payload={subject:'Hello',heading:'A note',body:'Local mocked test'};
 assert.equal((await call(env,'/api/admin/marketing-send',payload,headers)).status,200);
 assert.equal((await call(env,'/api/admin/marketing-send',payload,headers)).status,409);assert.equal(batches,1);
 }finally{globalThis.fetch=original;}
});

test('scheduled journal articles stay out of the list, permalink and sitemap until publication', async()=>{
 const env=environment();
 env.db.exec(readFileSync(new URL('../migrations/0006_journal.sql',import.meta.url),'utf8'));
 env.db.exec("UPDATE blog_posts SET published_at=datetime('now','+1 day') WHERE slug='reading-a-treatment-estimate'");
 const {data}=await (await call(env,'/api/public/data/blog_posts',{action:'select'})).json();
 assert.equal(data.length,2);
 assert.equal((await call(env,'/blog/reading-a-treatment-estimate')).status,404);
 assert.doesNotMatch(await (await call(env,'/sitemap.xml')).text(),/reading-a-treatment-estimate/);
});

test('finder and sitemap respect treatment availability and distinct content',async()=>{
 const env=environment();
 const {catalog}=await import('../seo.js');
 const {entries,matches,treatmentPage}=await import('../../js/discovery.js');
 const all=entries(await catalog(env));
 assert.deepEqual(all.filter(x=>matches(x,'Expression lines','')).map(x=>x.item.name),['Botox','Xeomin']);
 assert.ok(all.some(x=>matches(x,'Skin texture','facials')));
 const botox=all.find(x=>x.item.slug==='injectables-botox');
 assert.match(treatmentPage(botox),/\$12 \/ unit/);
 const sitemap=async()=> (await call(env,'/sitemap.xml')).text();
 assert.match(await sitemap(),/treatments\/injectables-botox/);
 assert.doesNotMatch(await sitemap(),/treatments\/iv-hydration-ignite/);
 env.db.exec("UPDATE services SET status='draft' WHERE slug='injectables-botox'");
 assert.doesNotMatch(await sitemap(),/treatments\/injectables-botox/);
 assert.equal((await call(env,'/treatments/injectables-botox')).status,404);
});

test('booking counter accepts same-origin clicks and only admins can see totals',async()=>{
 const env=environment();
 env.db.exec(readFileSync(new URL('../migrations/0007_booking_interest.sql',import.meta.url),'utf8'));
 const path='/api/public/booking-click';
 assert.equal((await call(env,path,null,{},'POST')).status,403);
 for(let i=0;i<2;i++) assert.equal((await call(env,path,null,{origin:env.SITE_URL},'POST')).status,204);
 assert.equal((await call(env,'/api/admin/booking-interest')).status,401);
 const res=await call(env,'/api/admin/booking-interest',null,{'Cf-Access-Authenticated-User-Email':env.ADMIN_EMAIL,'Cf-Access-Jwt-Assertion':await token()});
 assert.deepEqual(await res.json(),{clicks:2});
});

test('homepage slideshow photos and playback settings survive an authenticated edit', async () => {
  const env = environment();
  const { heroSettings } = await import('../../js/hero-slides.js');
  const slides = [
    {src:'/media/gallery-images/slides/homepage-12345678.webp', alt:'Studio entrance'},
    {src:'/assets/images/home-hero.webp', alt:'Group portrait'},
  ];
  const value = {slides, seconds:9, autoplay:false};
  const spec = {action:'upsert',values:{key:'home_slides',value}};
  const api = '/api/admin/data/site_settings';
  assert.equal((await call(env,api,spec)).status,401);
  assert.equal((await call(env,api,spec,{'Cf-Access-Jwt-Assertion':await token()})).status,200);
  const result = await call(env,'/api/public/data/site_settings',{action:'select'});
  const settings = (await result.json()).data.find(row => row.key === 'home_slides');
  assert.deepEqual(heroSettings(settings.value),value);
  const fallback = heroSettings({seconds:0,slides:[{src:'https://example.org/photo.png'}]});
  assert.equal(fallback.seconds,6);
  assert.equal(fallback.slides[0].src,'/assets/images/home-hero.webp');
});

test('public site settings preserve an admin’s fixed and automatic appearance choices', async () => {
  const env = environment();
  const { themeAt } = await import('../../js/appearance.js');
  const headers = {'Cf-Access-Jwt-Assertion': await token()};
  for (const automatic of [false, true]) {
    const value = {
      auto_theme:automatic, fixed_theme:'dark', light_start:'08:30', dark_start:'20:30',
      home_heading:'Welcome',
    };
    const body = {action:'upsert',values:{key:'site',value}};
    const api = '/api/admin/data/site_settings';
    assert.equal((await call(env,api,body)).status,401);
    assert.equal((await call(env,api,body,headers)).status,200);
    const res = await call(env,'/api/public/data/site_settings',{action:'select'});
    const site = (await res.json()).data.find(s=>s.key==='site').value;
    assert.deepEqual(site,value);
    assert.equal(themeAt(site,new Date(2026,0,1,20,15)), automatic ? 'light' : 'dark');
  }
});

test('chat-only FAQs are editable by admins and drafts stay private', async () => {
  const env = environment();
  const headers={'Cf-Access-Jwt-Assertion':await token()};
  for (const status of ['published','draft']) {
    const values={page_slug:'chat',question:'Do you accept gift cards?',answer:status,status,sort_order:0};
    const result=await call(env,'/api/admin/data/faqs',{action:'insert',values},headers);
    assert.equal(result.status,200);
  }
  const res=await call(env,'/api/public/data/faqs',{action:'select',filters:[{column:'page_slug',op:'eq',value:'chat'}]});
  const {data}=await res.json();
  assert.deepEqual(data.map(f=>f.answer),['published']);
});

test('saved visit guidance reaches only the selected treatment and its chat',async()=>{
  const env=environment();
  const {catalog}=await import('../seo.js');
  const {entries,treatmentPage}=await import('../../js/discovery.js');
  const {createGuide}=await import('../../js/guide-model.js');
  const {guideQuestions}=await import('../../js/treatment-guide.js');
  const faq=[{question:guideQuestions[0],answer:'Bring your <questions> & dates.'},
    {question:'Can I bring a list?',answer:'Yes.'}];
  const result=await call(env,'/api/admin/data/services',{action:'update',values:{faq},
    filters:[{column:'id',op:'eq',value:'service-injectables-botox'}]},
    {'Cf-Access-Jwt-Assertion':await token()});
  assert.equal(result.status,200);
  const categories=await catalog(env);
  const page=slug=>treatmentPage(entries(categories).find(entry=>entry.item.slug===slug));
  assert.match(page('injectables-botox'),/Bring your &lt;questions&gt; &amp; dates/);
  assert.match(page('injectables-botox'),/Can I bring a list/);
  assert.doesNotMatch(page('injectables-xeomin'),/Bring your &lt;questions/);
  const ask=createGuide(categories,{},[],null,'injectables-botox');
  assert.match(ask('How much is it?')[0],/\$12 \/ unit/);
  assert.match(ask('Preparation')[0],/Bring your <questions>/);
  assert.match(ask('Is it safe for me?')[0],/licensed provider/);
});

test('patient photo pairs require consent, both files and publication on direct reads', async()=>{
 const env=environment();
 const key='before-after-images/left.webp';
 await env.MEDIA.put(key,'example',{httpMetadata:{contentType:'image/webp'}});
 const read=()=>call(env,'/media/'+key);
 assert.equal((await read()).status,404);
 const update=(state,ok,after)=>env.db.prepare("UPDATE gallery_items SET status=?,consent_confirmed=?,after_image_path=? WHERE id='pair'").run(state,ok,after);
 env.db.exec("INSERT INTO gallery_items(id,kind,category,image_path,alt_text) VALUES ('pair','before_after','Visit','left.webp','example')");
 for(const args of [['draft',1,'right.webp'],['published',0,'right.webp'],['published',1,null],['published',1,'left.webp']]){
   update(...args);
   assert.equal((await read()).status,404);
 }
 update('published',1,'right.webp');
 const visible=await read();
 assert.equal(visible.status,200);
 assert.match(visible.headers.get('cache-control'),/no-store/);
 update('published',0,'right.webp');
 assert.equal((await read()).status,404);
});

test('AI uses only approved topic and language, caps requests and drops unsupported answers',async()=>{
 const env=environment();
 const path='/api/public/visit-question/en/injectables';
 let calls=0;
 env.AI={run:async(model,input)=>{
   calls++;
   assert.match(input.messages[0].content,/price estimate/);
   assert.doesNotMatch(input.messages[0].content,/visitor message/);
   return {response:calls===1?'How do you calculate the overall cost of the visit?':'We guarantee results.'};
 }};
 assert.equal((await call(env,path+'?text=visitor%20message')).status,400);
 assert.equal((await call(env,path,null,{},'POST')).status,400);
 assert.equal((await (await call(env,path)).json()).question,'How do you calculate the overall cost of the visit?');
 for(let i=0;i<33;i++) assert.equal((await (await call(env,path)).json()).question,null);
 assert.equal(calls,32);
});

test('published treatment reading follows the journal, including edits, drafts and scheduled articles',async()=>{
  const env=environment();
  for(const migration of ['0006_journal','0008_education','0009_treatment_reading']){
    env.db.exec(readFileSync(new URL('../migrations/'+migration+'.sql',import.meta.url),'utf8'));
  }
  const {catalog,relatedReading}=await import('../seo.js');
  const {entries,treatmentPage}=await import('../../js/discovery.js');
  const {articleBody,education}=await import('../../js/education.js');
  const all=entries(await catalog(env));
  let count=0;
  for(const entry of all){
    const info=education(entry);
    const post=await relatedReading(env,entry);
    if(!info) {
      assert.match(entry.item.slug,/retatrutide|exosome/);
      assert.equal(post,null);
      continue;
    }
    count++;
    assert.ok(info.outcome && info.risk && info.faq.length,entry.item.slug);
    const html=treatmentPage(entry,undefined,post);
    assert.ok(html.includes('/blog/'+info.article),entry.item.slug);
    assert.ok(html.includes('Safety considerations'));
  }
  assert.equal(count,44);
  const botox=all.find(e=>e.item.name==='Botox');
  const entry=await relatedReading(env,botox);
  assert.equal(entry.slug,'expression-lines-and-botox');
  const full=env.db.prepare('SELECT * FROM blog_posts WHERE slug=?').get(entry.slug);
  assert.match(articleBody(full),/<h2>Watch the line move<\/h2>/);
  assert.match(articleBody({...full,body:'## <script>'}),/&lt;script&gt;/);
  env.db.prepare("UPDATE blog_posts SET title='Edited <title>' WHERE slug=?").run(entry.slug);
  assert.match(treatmentPage(botox,undefined,await relatedReading(env,botox)),/Edited &lt;title&gt;/);
  env.db.prepare("UPDATE blog_posts SET status='draft' WHERE slug=?").run(entry.slug);
  assert.equal(await relatedReading(env,botox),null);
  env.db.prepare("UPDATE blog_posts SET status='published',published_at=datetime('now','+7 days') WHERE slug=?").run(entry.slug);
  assert.equal(await relatedReading(env,botox),null);
});

test('booking report separates page starts, repeat clicks and daily confirmed counts',async()=>{
 const env=environment();
 for(const file of ['0007_booking_interest','0010_booking_metrics'])
   env.db.exec(readFileSync(new URL('../migrations/'+file+'.sql',import.meta.url),'utf8'));
 env.DB.batch=statements=>Promise.all(statements.map(s=>s.run()));
 const path='/api/public/booking-event',report='/api/admin/booking-report';
 const origin={origin:env.SITE_URL};
 const admin={...origin,'Cf-Access-Authenticated-User-Email':env.ADMIN_EMAIL,'Cf-Access-Jwt-Assertion':await token()};
 const view={device:'mobile',channel:'search',event:'view',placement:'none'};
 assert.equal((await call(env,path,view)).status,403);
 assert.equal((await call(env,path,{...view,channel:'anything'},origin)).status,400);
 for(const privacy of [{DNT:'1'},{'Sec-GPC':'1'}])
   assert.equal((await call(env,path,view,{...origin,...privacy})).status,204);
 for(const event of ['view','view','start','repeat'])
   assert.equal((await call(env,path,{...view,event,placement:event==='view'?'none':'dock'},origin)).status,204);
 assert.equal((await call(env,report)).status,401);
 const data=await (await call(env,report,null,admin)).json();
 assert.deepEqual(Object.fromEntries(data.rows.map(r=>[r.event,r.total])),{view:2,start:1,repeat:1});
 assert.deepEqual(data.confirmed,[]);
 const day=data.day;
 assert.equal((await call(env,report,{day,total:1},origin)).status,401);
 for(const payload of [{day,total:-1},{day,total:0.1},{day:'2025-02-30',total:2}])
   assert.equal((await call(env,report,payload,admin)).status,400);
 for(const total of [0,2]){
   const saved=await (await call(env,report,{day,total},admin)).json();
   assert.deepEqual(saved.confirmed,[{day,total}]);
 }
 const {reportHTML}=await import('../../js/admin/booking-report.js');
 assert.match(reportHTML(data),/50.0% booking start rate/);
});

test('booking sources use coarse categories with explicit campaign medium first',async()=>{
 const {channelFor}=await import('../../js/booking-events.js');
 assert.equal(channelFor('CPC','www.google.com'),'paid');
 assert.equal(channelFor('','www.google.com'),'search');
 assert.equal(channelFor('','m.instagram.com'),'social');
 assert.equal(channelFor('','helloenive.com','helloenive.com'),'internal');
 assert.equal(channelFor('','example.org'),'referral');
 assert.equal(channelFor('',''),'direct');
});

test('journal edition formats five guides and preserves changed copy',async()=>{
 const {journalStory}=await import('../../js/education.js');
 const env=environment();
 const migrate=name=>env.db.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
 migrate('0006_journal');
 migrate('0008_education');
 env.db.exec("SAVEPOINT originals");
 env.db.exec("UPDATE blog_posts SET body='Custom text' WHERE id='enive-hosting'");
 migrate('0011_journal_edition');
 assert.equal(env.db.prepare("SELECT body FROM blog_posts WHERE id='enive-hosting'").get().body,'Custom text');
 env.db.exec("ROLLBACK TO originals");
 migrate('0011_journal_edition');
 const posts=env.db.prepare("SELECT * FROM blog_posts WHERE id LIKE 'enive-%'").all();
 assert.equal(posts.length,5);
 for(const post of posts){
   const html=journalStory(post,post.featured_image_path,'https://aespro.biz/AFRY4FP');
   assert.equal(html.match(/<h2>/g)?.length,3,post.slug);
   assert.match(html,/<blockquote>/);
   assert.match(html,/min read/);
   assert.match(html,/data-book/);
 }
 assert.match(journalStory({title:'Test',body:'> <img>'},null,'/'),/&lt;img&gt;/);
});

test("journal supports ten explainers, with interactive diagrams and comparisons for medical topics",async()=>{
 const {learningSections}=await import('../../js/journal-science.js');
 const {journalStory}=await import('../../js/education.js');
 const posts=JSON.parse(readFileSync(new URL('../../pages/journal-preview.json',import.meta.url),'utf8'));
 assert.equal(posts.length,10);
 const diagrams=new Set();
 for(const post of posts){
   const extra=learningSections(post.slug);
   const html=journalStory(post,null,'/',extra);
   assert.match(html,/Key takeaways/);
   assert.match(html,/Myth &amp; fact/);
   assert.doesNotMatch(html,/Medically reviewed/);
   if(post.blog_categories.name==='Treatment science'){
     diagrams.add(extra.figure);
     assert.match(extra.figure,/<svg/);
     assert.equal(html.match(/class="science-pair"/g).length,3);
     assert.match(html,/Preview ·/);
     assert.match(html,/Sources and further reading/);
   }else assert.match(html,/Published December/);
 }
 assert.equal(diagrams.size,5);
 assert.deepEqual(learningSections('toString'),{});
});

test("review credit requires fresh attestation and expires after a change",async()=>{
 const {journalStory}=await import('../../js/education.js');
 const env=environment();

 const headers={'Cf-Access-Authenticated-User-Email':env.ADMIN_EMAIL,'Cf-Access-Jwt-Assertion':await token(),origin:env.SITE_URL};
 const path='/api/admin/data/blog_posts';
 const post={id:"example",slug:"example",title:"Test",body:"Text",status:"published",published_at:"2025-01-01"};
 const review={reviewer_name:"Example <Test>",reviewer_credentials:"Example credentials",reviewed_on:"2025-01-02"};
 const update=values=>call(env,path,{action:"update",values,filters:[{column:"id",op:"eq",value:post.id}]},headers);
 const render=()=>journalStory(env.db.prepare("SELECT * FROM blog_posts WHERE id='example'").get(),null,"/");
 assert.equal((await call(env,path,{action:'insert',values:{...post,...review}},headers)).status,200);
 assert.doesNotMatch(render(),/Medically reviewed/);
 const confirmed={...post,...review,review_confirmed:true};
 for(const invalid of [{reviewer_credentials:" "},{reviewed_on:"2099-01-01"},{reviewed_on:"2025-02-30"},{review_stamp:"fake"}])
   assert.equal((await update({...confirmed,...invalid})).status,400);
 assert.equal((await update(confirmed)).status,200);
 assert.match(render(),/Medically reviewed by Example &lt;Test&gt;/);
 assert.match(render(),/Reviewed January 2, 2025/);
 assert.equal((await update({body:"Changed copy"})).status,200);
 assert.doesNotMatch(render(),/Medically reviewed/);
});

test("visibility controls are private and consistent with the sitemap",async()=>{
 const env=environment(), path="/api/admin/visibility";
 const headers={origin:env.SITE_URL,'Cf-Access-Jwt-Assertion':await token(),'Cf-Access-Authenticated-User-Email':env.ADMIN_EMAIL};
 assert.equal((await call(env,path)).status,401);
 assert.equal((await call(env,"/api/admin/search-performance")).status,401);
 const report=await (await call(env,"/api/admin/search-performance",null,headers)).json();
 assert.equal(report.Google.status,"Not connected");
 assert.equal(report.Bing.status,"Not connected");
 const settings={google:"verification_test",bing:"bing_test",pages:{
  "/pages/about.html":{exclude:true},
  "/pages/contact.html":{topic:"internal topic",canonical:"/"},
  "/treatments/iv-hydration-ignite":{title:"Still excluded"}
 }};
 assert.equal((await call(env,path,settings,headers)).status,200);
 const xml=await (await call(env,"/sitemap.xml")).text();
 assert.doesNotMatch(xml,/about\.html|contact\.html|iv-hydration-ignite/);
 assert.match(xml,/injectables-restylane-kysse/);
 const publicData=await (await call(env,"/api/public/data/site_settings",{action:"select"})).text();
 assert.doesNotMatch(publicData,/internal topic|verification_test/);
 for(const value of [{google:'<script>'},{pages:{"/":{image:"https://external.example/image.jpg"}}},{pages:{"/":{canonical:"/blog/missing"}}},{pages:{"/":{canonical:"//external.example"}}}])
  assert.equal((await call(env,path,value,headers)).status,400);
});

test("AI search referrals remain distinct from training crawlers and direct traffic",async()=>{
 const {channelFor}=await import('../../js/booking-events.js');
 for(const host of ["chatgpt.com","www.perplexity.ai","gemini.google.com","claude.ai","copilot.microsoft.com"])assert.equal(channelFor("",host),"ai");
 assert.equal(channelFor("","fakechatgpt.com"),"referral");
 assert.equal(channelFor("paid","chatgpt.com"),"paid");
});

test("scheduled visibility checks rotate and retain prior findings",async()=>{
 const env=environment();
 await worker.scheduled({scheduledTime:1000},env);
 await worker.scheduled({scheduledTime:2000},env);
 const report=JSON.parse(env.db.prepare("SELECT value FROM site_settings WHERE key='search_checks'").get().value);
 assert.equal(report.offset,4);
 assert.equal(Object.keys(report.checks).length,4);
 assert.equal(report.time,2000);
 assert.ok(report.checks["/"].issues.length);
});

test('Journal RSS includes only listed current articles and escapes editorial text',async()=>{
 const env=environment();
 env.db.exec(`INSERT INTO blog_posts(id,slug,title,status,published_at) VALUES
 ('1','public','Care & <skin>','published','2020-01-01 00:00:00'),
 ('2','private','Secret','draft',NULL),
 ('3','coming','Soon','published','2999-01-01'),
 ('4','excluded','Excluded','published',NULL);
 INSERT OR REPLACE INTO site_settings(key,value) VALUES('visibility','{"pages":{"/blog/excluded":{"exclude":true}}}')`);
 const res=await call(env,'/journal.xml');
 assert.equal(res.status,200);
 assert.match(res.headers.get('content-type'),/application\/rss\+xml/);
 const xml=await res.text();
 assert.equal(xml.match(/<item>/g)?.length,1);
 assert.match(xml,/Care &amp; &lt;skin&gt;/);
 assert.match(xml,/<guid>https:\/\/helloenive.com\/blog\/public<\/guid>/);
 assert.match(xml,/Wed, 01 Jan 2020 00:00:00 GMT/);
});

test('signed-in dashboard changes reach public phone and homepage settings', async () => {
  const env = passwordEnv();
  const password = 'LocalSettingsTest42!';
  assert.equal((await recover(env, password)).status, 200);
  const session = await login(env, password);
  assert.equal(session.status, 200);
  const headers = {...sameOrigin, cookie: session.headers.get('set-cookie').split(';')[0]};
  const changes = {business: {phone: '(281) 555-0143'}, site: {home_heading: 'Saved homepage heading'}};
  for (const [key, value] of Object.entries(changes)) {
    const saved = await call(env, '/api/admin/data/site_settings', {action: 'upsert', values: {key, value}}, headers);
    assert.equal(saved.status, 200);
  }
  const result = await call(env, '/api/public/data/site_settings', {action: 'select'});
  assert.equal(result.status, 200);
  const {data} = await result.json();
  for (const [key, value] of Object.entries(changes)) {
    assert.deepEqual(data.find(row => row.key === key)?.value, value);
  }
});
