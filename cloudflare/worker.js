import {reviewEdition} from "../js/journal-review.js";
import {bookingReport, recordBookingEvent, validDay} from "./booking.js";
import {visitQuestion} from "./visit-question.js";
import {guestLinks,validGuestLink} from "../js/guest-links.js";
import { contactEmailSettings, saveContactEmailSettings, notifyContact } from "./contact-email.js";
import { getEmailKey, saveEmailKey, emailStatus, reserveEmail, resend, fingerprint, consumeLimit } from "./email.js";
import {visibility,performanceReport} from "./visibility.js";
import { publicRedirect, renderPublic, visibilityInventory } from "./seo.js";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { passwordIdentity, passwordAuth } from "./password-auth.js";
const COLUMNS = {"faqs":["id","page_slug","question","answer","status","sort_order","created_at","updated_at"],"service_categories": ["id", "name", "slug", "description", "hero_image_path", "status", "sort_order", "seo_title", "seo_description", "created_at", "updated_at"], "services": ["id", "category_id", "name", "slug", "short_description", "description", "benefits", "price_label", "duration_minutes", "image_path", "faq", "status", "sort_order", "created_at", "updated_at"], "testimonials": ["id", "client_name", "quote", "rating", "is_featured", "status", "sort_order", "created_at", "updated_at"], "gallery_items": ["id", "kind", "category", "title", "image_path", "after_image_path", "alt_text", "consent_confirmed", "is_featured", "status", "sort_order", "created_at", "updated_at"], "blog_categories": ["id", "name", "slug"], "blog_posts": ["id", "category_id", "author_provider_id", "title", "slug", "excerpt", "body", "featured_image_path", "seo_title", "seo_description", "status", "published_at", "created_at", "updated_at"], "providers": ["id", "name", "credentials", "title", "slug", "biography", "philosophy", "image_path", "is_featured", "status", "sort_order", "created_at", "updated_at"], "promotions": ["id", "title", "description", "image_path", "cta_label", "cta_url", "starts_at", "ends_at", "is_featured", "status", "created_at", "updated_at"], "announcements": ["id", "message", "link_label", "link_url", "starts_at", "ends_at", "status", "created_at", "updated_at"], "contact_submissions": ["id", "name", "email", "phone", "message", "is_read", "created_at"], "site_settings": ["key", "value", "updated_at"], "social_links": ["id", "platform", "url", "sort_order", "is_active"], "page_content": ["id", "slug", "title", "eyebrow", "intro", "body", "seo_title", "seo_description", "status", "sort_order", "created_at", "updated_at"], "marketing_subscribers": ["id", "name", "email", "phone", "status", "email_consent", "sms_consent", "consent_text", "consented_at", "unsubscribed_at", "unsubscribe_token", "source", "created_at", "updated_at"], "marketing_campaigns": ["id", "subject", "preview_text", "heading", "body", "button_label", "button_url", "status", "recipient_count", "sent_at", "created_by", "created_at"]};
COLUMNS.blog_posts.push("reviewer_name","reviewer_credentials","reviewed_on");
const TABLES = new Set(["faqs","service_categories","services","testimonials","gallery_items","blog_categories","blog_posts","providers","promotions","announcements","contact_submissions","site_settings","social_links","page_content","marketing_subscribers","marketing_campaigns"]);
const PUBLIC_READ = new Set(["faqs","service_categories","services","testimonials","gallery_items","blog_categories","blog_posts","providers","promotions","announcements","site_settings","social_links","page_content"]);
const JSON_FIELDS = { services:["benefits","faq"], site_settings:["value"] };
const cors = { "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff" };
const response = (data, status=200, extra={}) => Response.json(data,{status,headers:{...cors,...extra}});
const error = (message,status=400) => response({error:{message}},status);
const id = () => crypto.randomUUID();

export default {
  async scheduled(event,env){
    const {monitorSearch}=await import("./search-monitor.js");
    await monitorSearch(env,event.scheduledTime);
  },
  async fetch(request, env, ctx) {
  const url = new URL(request.url), path = url.pathname;
  if (request.method === "OPTIONS") return new Response(null,{headers:cors});
  try {
    if (!["GET","HEAD"].includes(request.method) && request.headers.get("origin") && request.headers.get("origin") !== url.origin) return error("Forbidden origin",403);
    if (env.AUTH_MODE === "password" && (path.startsWith("/api/auth/") || path === "/api/admin/recover-password")) return await passwordAuth(request, env, path);
    if (env.AUTH_MODE === "password" && ["/admin/login", "/admin/login.html", "/admin/reset-password", "/admin/reset-password.html", "/admin/password-recovery.html"].includes(path)) {
      const assetPath = path === "/admin/password-recovery.html" ? "/admin/reset-password.html" : path.endsWith(".html") ? path : `${path}.html`;
      const result = await env.ASSETS.fetch(new Request(new URL(assetPath, url), request));
      const headers = new Headers(result.headers); headers.set("Cache-Control", "no-store"); headers.set("Referrer-Policy", "no-referrer");
      return new Response(result.body, { status: result.status, headers });
    }
    if (path === "/admin" || path.startsWith("/admin/")) {
      if (env.AUTH_MODE === "password" && !await verifiedAdmin(request, env)) return new Response(null, {status:302,headers:{Location:"/admin/login.html","Cache-Control":"no-store"}});
      return await requireAdmin(request,env,() => env.ASSETS.fetch(path === "/admin" || path === "/admin/" ? new Request(new URL("/admin/index.html", url), request) : request));
    }
    if (path.startsWith("/api/admin/email/")) return await requireAdmin(request,env,async () => {
      if(request.method!=="GET" && request.headers.get("origin")!==url.origin)return error("Forbidden origin",403);
      if(path==="/api/admin/email/status" && request.method==="GET")return response({data:{...await emailStatus(env),contactNotifications:await contactEmailSettings(env)}});
      if(path==="/api/admin/email/contact-settings" && request.method==="POST")return response({data:await saveContactEmailSettings(env,await readJson(request))});
      if(path==="/api/admin/email/configure" && request.method==="POST"){
        const body=await readJson(request);
        if(env.RESEND_API_KEY)return error("This key is managed in Cloudflare. Update the existing Resend secret there.",409);
        if(!/^re_[A-Za-z0-9_-]{10,300}$/.test(body.api_key||""))return error("Enter a valid Resend API key.");
        await saveEmailKey(env,body.api_key);return response({data:{configured:true}});
      }
      if(path==="/api/admin/email/test" && request.method==="POST"){
        const key=await getEmailKey(env);if(!key)return error("Connect Resend first.",503);
        const operation='test:'+await fingerprint(env.ADMIN_EMAIL+':'+Math.floor(Date.now()/60000));
        if(!await reserveEmail(env,operation,'test',1))return response({data:{message:"A test was already requested this minute. Check the recent activity before retrying."}});
        try {await resend(env,'/emails',{from:env.AUTH_FROM_EMAIL,to:env.ADMIN_EMAIL,subject:'ENIVÈ email connection test',text:'This message confirms that Resend accepted an email from your ENIVÈ website. No password was changed.'},key,operation);return response({data:{message:"Resend accepted the test email. Check your inbox and spam folder to confirm delivery."}});}catch(e){return error(e.message,503);}
      }
      return error("Not found",404);
    });
    if(path==="/api/admin/visibility" || path==="/api/admin/search-performance"){
      return await requireAdmin(request,env,async()=>{
        if(request.method==="GET"){
          if(path.endsWith("performance"))return response(await performanceReport(env));
          const inventory=await visibilityInventory(env);
          const last=await env.DB.prepare("SELECT value FROM site_settings WHERE key='search_checks'").first();
          return response({...inventory,monitor:JSON.parse(last?.value||"{}")});
        }
        if(request.method!=="POST" || !path.endsWith("visibility"))return error("Unsupported method",405);
        if(request.headers.get("origin")!==url.origin)return error("Forbidden origin",403);
        const input=visibility(await readJson(request));
        const {pages}=await visibilityInventory(env);
        for(const [key,rule] of Object.entries(input.pages)){
          if(rule.canonical && (rule.canonical===key || !pages.some(p=>p.eligible&&p.path===rule.canonical)||input.pages[rule.canonical]?.exclude||input.pages[rule.canonical]?.canonical))
            return error("Select a published, indexable canonical page.");
        }
        await env.DB.prepare("INSERT INTO site_settings(key,value) VALUES('visibility',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP").bind(JSON.stringify(input)).run();
        return response(await visibilityInventory(env));
      });
    }
    if (path === "/api/public/booking-event") {
      if(request.method!=="POST") return error("POST required",405);
      if(request.headers.get("origin")!==url.origin) return error("Forbidden origin",403);
      if(request.headers.get("DNT")!=="1" && request.headers.get("Sec-GPC")!=="1")
        await recordBookingEvent(env.DB,await readJson(request));
      return new Response(null,{status:204});
    }
    if (path === "/api/admin/booking-report") {
      return requireAdmin(request,env,async()=>{
        if(request.method==="POST"){
          if(request.headers.get("origin")!==url.origin) return error("Forbidden origin",403);
          const {day,total}=await readJson(request);
          if(!validDay(day)||!Number.isInteger(total)||total<0||total>10000) return error("Check date and total",400);
          await env.DB.prepare("INSERT INTO booking_confirmations(day,total) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET total=excluded.total").bind(day,total).run();
        } else if(request.method!=="GET") return error("GET or POST required",405);
        return response(await bookingReport(env.DB));
      });
    }
    if (path === "/api/public/booking-click") {
      if (request.method !== "POST") return error("POST required",405);
      if (request.headers.get("origin") !== url.origin) return error("Forbidden origin",403);
      await env.DB.prepare("INSERT INTO booking_interest(day,clicks) VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET clicks=clicks+1").bind().run();
      return new Response(null,{status:204});
    }
    if (path === "/api/admin/booking-interest") {
      return requireAdmin(request,env,async () => {
        const totals = await env.DB.prepare("SELECT COALESCE(SUM(clicks),0) AS clicks FROM booking_interest WHERE day >= date('now','-29 days')").bind().first();
        return response(totals,200,{"Cache-Control":"no-store"});
      });
    }
    if (path.startsWith("/api/public/visit-question/")) {
      const route=path.match(/^\/api\/public\/visit-question\/(en|es)\/([a-z-]+)$/);
      if (!route || request.method!=="GET" || url.search) return error("Invalid topic",400);
      return await edgeRead(request,ctx,async()=>{
        try {
          const question=await visitQuestion(env,route[2],route[1]);
          if(question) return Response.json({question});
        } catch (cause) { console.warn("Visit question unavailable",cause.message); }
        return response({question:null});
      },86400);
    }
    if (path === "/api/admin/session") return await adminSession(request,env);
    if (path === "/api/public/marketing-subscribe") return await subscribe(request,env);
    if (path === "/api/admin/marketing-send") return await requireAdmin(request,env,() => sendCampaign(request,env));
    if (path === "/api/public/unsubscribe") return unsubscribe(url,env);
    if (path.startsWith("/api/admin/data/")) return await requireAdmin(request,env,() => dataApi(request,env,path.split("/").pop(),true));
    if (path.startsWith("/api/public/data/")) return await dataApi(request,env,path.split("/").pop(),false);
    if (path.startsWith("/api/admin/storage/")) return await requireAdmin(request,env,() => storageWrite(request,env,path));
    if (path.startsWith("/media/before-after-images/")) return await mediaRead(request,env,path);
    if (path.startsWith("/media/")) return await edgeRead(request,ctx,()=>mediaRead(request,env,path),86400);
    const redirect = publicRedirect(url);
    if (redirect && ["GET", "HEAD"].includes(request.method)) return Response.redirect(redirect, 301);
    // HTML references fingerprinted assets. Never serve a previous release's
    // HTML after its matching bundles have been replaced.
    if (!env.VERSION?.id || ["localhost","127.0.0.1","[::1]"].includes(url.hostname)) return await renderPublic(request,env);
    return await edgeRead(request,ctx,()=>renderPublic(request,env),60,env.VERSION.id);
  } catch (cause) { if (cause instanceof SyntaxError || cause instanceof TypeError) return error("Invalid request.",400); console.error(cause.message); return error("The server could not complete this request.",500); }
}};

// Public responses only; authenticated routes return before this cache.
async function edgeRead(request,ctx,render,seconds,release){
 const cache=globalThis.caches?.default;
 if(!cache||request.method!=="GET")return render();
 const cacheURL=new URL(request.url);
 if(release) cacheURL.searchParams.set("__release",release);
 const key=new Request(cacheURL,{method:"GET"});
 const hit=await cache.match(key);
 if(hit){const headers=new Headers(hit.headers);headers.set("Cache-Control","no-cache");return new Response(hit.body,{status:hit.status,headers});}
 const result=await render();
 if(result.status===200&&!result.headers.has("set-cookie")&&!result.headers.get("Cache-Control")?.includes("no-store")){
  const headers=new Headers(result.headers);headers.set("Cache-Control",`public, max-age=${seconds}`);
  const write=cache.put(key,new Response(result.clone().body,{status:200,headers}));
  if(ctx?.waitUntil)ctx.waitUntil(write);else await write;
 }
 return result;
}

const keySets = new Map();
export async function verifiedAdmin(request, env) {
  if (env.AUTH_MODE === "password") return passwordIdentity(request, env);
  return accessIdentity(request, env);
}
export async function accessIdentity(request, env) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || !env.ADMIN_EMAIL) return null;
  const issuer = env.ACCESS_TEAM_DOMAIN.replace(/\/$/, "");
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)) return null;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return null;
  try {
    if (!keySets.has(issuer)) keySets.set(issuer, createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`)));
    const { payload } = await jwtVerify(token, keySets.get(issuer), { issuer, audience: env.ACCESS_AUD, algorithms: ["RS256"], requiredClaims: ["exp", "iat", "email"] });
    const email = String(payload.email).toLowerCase();
    return email === env.ADMIN_EMAIL.toLowerCase() ? email : null;
  } catch { return null; }
}
async function requireAdmin(request,env,next) { return await verifiedAdmin(request,env) ? next() : error("Administrator sign-in is required. Cloudflare Access must be configured.",401); }
async function adminSession(request,env) { const email=await verifiedAdmin(request,env); return email ? response({data:{user:{id:email,email},admin:{user_id:email,display_name:"ENIVÈ"}}}) : error("Unauthorized",401); }
async function readJson(request) {
  if (Number(request.headers.get("content-length")) > 131072) throw new TypeError("Too large");
  const text=await request.text(); if(text.length>131072) throw new TypeError("Too large");
  const value=JSON.parse(text); if(!value || Array.isArray(value) || typeof value!=="object") throw new TypeError("Expected object"); return value;
}
function validateSpec(table,spec) {
  for (const key of ["filters","orders"]) {
    if (typeof spec[key]==="string") spec[key]=JSON.parse(spec[key]);
    if (spec[key]!==undefined && (!Array.isArray(spec[key]) || spec[key].length>20)) throw new TypeError("Invalid filters");
    for(const item of spec[key]||[]) if(!item.referencedTable && (!COLUMNS[table].includes(item.column) || (key==="filters" && !["eq","neq"].includes(item.op)))) throw new TypeError("Invalid column");
  }
  if(spec.values!==undefined) {
    const rows=Array.isArray(spec.values)?spec.values:[spec.values];
    if(!rows.length || rows.length>100) throw new TypeError("Invalid rows");
    if(table==="faqs")for(const row of rows){
      if(row.sort_order===null)row.sort_order=0;
      if(row.question!==undefined && (typeof row.question!=="string"||!row.question.trim()||row.question.length>300))throw new TypeError("Invalid question");
      if(row.answer!==undefined && (typeof row.answer!=="string"||!row.answer.trim()||row.answer.length>4000))throw new TypeError("Invalid answer");
      if(row.page_slug!==undefined && !['home','chat','consultations','injectables','medical-aesthetics','laser-hair-removal','iv-hydration','medical-weight-loss','peptide-therapy','concierge-wellness'].includes(row.page_slug))throw new TypeError("Invalid FAQ page");
    }
    for(const row of rows) if(!row || typeof row!=="object" || Array.isArray(row) || Object.keys(row).some(k=>!COLUMNS[table].includes(k))) throw new TypeError("Invalid fields");
    for (const row of rows) {
      if(table==="site_settings" && row.key==="visibility")throw new TypeError("Use visibility settings");
      const links = [row.cta_url, row.link_url, row.button_url, table === "social_links" ? row.url : null];
      if (table === "site_settings" && row.key === "business") {
        const business = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
        links.push(business?.booking_url);
        for(const [key] of guestLinks) if(business?.[key] && !validGuestLink(key,business[key])) throw new TypeError("Invalid client resource link");
      }
      for (const link of links.filter(Boolean)) {
        if (typeof link !== "string" || !/^(https?:\/\/|\/(?!\/)|#)/i.test(link) || /[\s<>"']/.test(link)) throw new TypeError("Invalid website link");
      }
    }
  }
}

async function dataApi(request,env,table,admin) {
  if (!TABLES.has(table)) return error("Unknown resource",404);
  if (!admin && !PUBLIC_READ.has(table) && !(table === "contact_submissions" && request.method === "POST")) return error("Forbidden",403);
  if (!["GET","POST"].includes(request.method)) return error("Method not allowed",405);
  const spec = request.method === "GET" ? Object.fromEntries(new URL(request.url).searchParams) : await readJson(request);
  const action = spec.action || (request.method === "GET" ? "select" : "insert");
  if (!admin && (table === "contact_submissions" ? action !== "insert" : action !== "select")) return error("Forbidden",403);
  if (admin && env.AUTH_MODE === "password" && action !== "select" && request.headers.get("origin") !== new URL(request.url).origin) return error("Forbidden origin",403);
  // The checkbox is a fresh administrator attestation, never a persisted default.
  const edits = table==="blog_posts" && ["insert","update","upsert"].includes(action)
    ? (Array.isArray(spec.values) ? spec.values : [spec.values]) : [];
  const approvals=edits.map(row=>{
    const approved=row?.review_confirmed===true;
    if(row && typeof row==="object") delete row.review_confirmed;
    return approved;
  });
  validateSpec(table,spec);
  for(const [index,row] of edits.entries()){
    if(approvals[index]){
      if(action==="update" && !(spec.filters||[]).some(f=>f.column==="id" && f.op==="eq"))
        return error("Review one article at a time.");
      if(!validDay(row.reviewed_on) || ![row.reviewer_name,row.reviewer_credentials].every(
        v=>typeof v==="string" && v.trim() && v.length<=120) ||
        ![row.slug,row.title,row.body].every(v=>typeof v==="string" && v.trim()))
        return error("Include the article, reviewer name, credentials and a valid past or current review date.");
      row.review_stamp=reviewEdition+"-"+id();
    }else if(["reviewed_on","reviewer_name","reviewer_credentials"].some(key=>key in row)){
      row.review_stamp=row.reviewed_on=row.reviewer_name=row.reviewer_credentials=null;
    }
  }
  if (!admin && table === "contact_submissions" && action === "insert") {
    const x=spec.values||{}, name=String(x.name||"").trim(), email=String(x.email||"").trim(), message=String(x.message||"").trim();
    if(!name||name.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!message||message.length>4000)return error("Please provide a valid name, email, and message.");
    const phone=String(x.phone||"").slice(0,30),day=new Date().toISOString().slice(0,10);
    const dedupe=await fingerprint(JSON.stringify([day,name.toLowerCase(),email.toLowerCase(),phone,message.replace(/\s+/g,' ')]));
    const existing=await env.DB.prepare("SELECT id FROM contact_submissions WHERE dedupe_key=?").bind(dedupe).first();
    if(existing)return response({data:null,error:null});
    const ip=await fingerprint(request.headers.get('cf-connecting-ip')||'unknown');
    if(!await consumeLimit(env,'contact-ip:'+ip+':'+Math.floor(Date.now()/3600000),5)||!await consumeLimit(env,'contact-day:'+day,100))return error("Too many messages. Please try again later or call the practice.",429);
    const inserted=await env.DB.prepare("INSERT OR IGNORE INTO contact_submissions(id,name,email,phone,message,is_read,created_at,dedupe_key) VALUES(?,?,?,?,?,0,?,?) RETURNING id").bind(id(),name,email.toLowerCase(),phone,message,new Date().toISOString(),dedupe).first();
    if(inserted) {
      try { await notifyContact(env,{name,email:email.toLowerCase(),phone,message},'contact:'+inserted.id); }
      catch { console.error('Contact notification failed; the inquiry is saved in the admin inbox.'); }
    }
    return response({data:null,error:null});
  }
  if (action === "select") return selectRows(env,table,spec,admin);
  if (action === "insert" || action === "upsert") return writeRows(env,table,spec,action);
  if (action === "update") return updateRows(env,table,spec);
  if (action === "delete") return deleteRows(env,table,spec);
  return error("Unsupported action");
}

async function selectRows(env,table,spec,admin) {
  let sql=`SELECT * FROM ${table}`, values=[], clauses=[];
  const filters=Array.isArray(spec.filters)?spec.filters:JSON.parse(spec.filters||"[]");
  for (const f of filters) { const column=cleanColumn(f.column); if (!column || column.includes(".")) continue; clauses.push(`${column} ${f.op==="neq"?"!=":"="} ?`); values.push(normalize(f.value)); }
  if (!admin && ["service_categories","services","testimonials","gallery_items","blog_posts","providers","promotions","announcements","page_content","faqs"].includes(table)) { clauses.push("status = 'published'"); }
  if (!admin && table==="blog_posts") clauses.push("(published_at IS NULL OR datetime(published_at)<=CURRENT_TIMESTAMP)");
  if (!admin && table==="gallery_items") clauses.push("(kind != 'before_after' OR (consent_confirmed = 1 AND image_path != '' AND after_image_path != '' AND image_path != after_image_path))");
  if (!admin && table==="site_settings") clauses.push("key IN ('business','site','lead_offer','gallery_design','home_slides')");
  if (!admin && table==="social_links") clauses.push("is_active = 1");
  if (clauses.length) sql+=` WHERE ${clauses.join(" AND ")}`;
  const order=Array.isArray(spec.orders)?spec.orders:JSON.parse(spec.orders||"[]");
  const mainOrder=order.find(x=>!x.referencedTable); if(mainOrder?.column) sql+=` ORDER BY ${cleanColumn(mainOrder.column)} ${mainOrder.ascending===false?"DESC":"ASC"}`;
  sql+=` LIMIT ${Number.isFinite(Number(spec.limit)) && Number(spec.limit)>0 ? Math.min(Math.floor(Number(spec.limit)),500) : 500}`;
  const result=await env.DB.prepare(sql).bind(...values).all(); let rows=result.results.map(r=>decode(table,r));
  if(table==="service_categories") { const services=(await env.DB.prepare("SELECT * FROM services WHERE status='published' ORDER BY sort_order").all()).results.map(r=>decode("services",r)); const faqs=(await env.DB.prepare("SELECT * FROM faqs WHERE status='published' ORDER BY sort_order").all()).results; rows=rows.map(r=>({...r,services:services.filter(s=>s.category_id===r.id),faqs:faqs.filter(f=>f.page_slug===r.slug),faq_managed:true})); }
  if(table==="blog_posts" && !admin) for(const row of rows){
    if(!row.review_stamp?.startsWith(reviewEdition+"-"))
      row.review_stamp=row.reviewed_on=row.reviewer_name=row.reviewer_credentials=null;
  }
  if(table==="blog_posts") { const cats=(await env.DB.prepare("SELECT * FROM blog_categories").all()).results, providers=(await env.DB.prepare(admin?"SELECT id,name FROM providers":"SELECT id,name FROM providers WHERE status='published'").all()).results; rows=rows.map(r=>({...r,blog_categories:cats.find(c=>c.id===r.category_id)||null,providers:providers.find(p=>p.id===r.author_provider_id)||null})); }
  const count=rows.length; if(spec.head) rows=[];
  if(spec.single||spec.maybeSingle) return response({data:rows[0]||null,error:null,count});
  return response({data:rows,error:null,count});
}
async function writeRows(env,table,spec,action) {
  const input=Array.isArray(spec.values)?spec.values:[spec.values], output=[];
  for(const raw of input){ const row=encode(table,{...raw}); if(table!=="site_settings"&&!row.id) row.id=id(); const keys=Object.keys(row).filter(cleanColumn); if(!keys.length)continue; const primary=table==="site_settings"?"key":"id", changes=keys.filter(k=>k!==primary), conflict=action==="upsert"?` ON CONFLICT(${primary}) DO ${changes.length?`UPDATE SET ${changes.map(k=>`${k}=excluded.${k}`).join(",")}`:"NOTHING"}`:""; await env.DB.prepare(`INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(()=>"?").join(",")})${conflict}`).bind(...keys.map(k=>normalize(row[k]))).run(); output.push(decode(table,row)); }
  return response({data:output,error:null});
}
async function updateRows(env,table,spec){ const row=encode(table,spec.values||{}); if(COLUMNS[table].includes("updated_at")) row.updated_at=new Date().toISOString(); const keys=Object.keys(row).filter(cleanColumn), {sql,values}=where(spec.filters); if(!values.length)return error("A filter is required"); await env.DB.prepare(`UPDATE ${table} SET ${keys.map(k=>`${k}=?`).join(",")} WHERE ${sql}`).bind(...keys.map(k=>normalize(row[k])),...values).run(); return response({data:null,error:null}); }
async function deleteRows(env,table,spec){ const {sql,values}=where(spec.filters); if(!values.length)return error("A filter is required"); await env.DB.prepare(`DELETE FROM ${table} WHERE ${sql}`).bind(...values).run(); return response({data:null,error:null}); }
function where(filters=[]){const values=[];return{sql:filters.map(f=>{values.push(normalize(f.value));return `${cleanColumn(f.column)} ${f.op==="neq"?"!=":"="} ?`}).join(" AND "),values};}
function cleanColumn(x){return /^[a-z_][a-z0-9_.]*$/i.test(x||"")?x:"";} function normalize(v){return typeof v==="boolean"?(v?1:0):v;}
function encode(table,row){const copy={...row};for(const key of JSON_FIELDS[table]||[])if(key in copy && typeof copy[key]!=="string")copy[key]=JSON.stringify(copy[key]);return copy;}
function decode(table,row){const copy={...row};for(const key of JSON_FIELDS[table]||[])if(typeof copy[key]==="string")try{copy[key]=JSON.parse(copy[key]);}catch{};for(const [k,v] of Object.entries(copy))if(k.startsWith("is_")||k.endsWith("_confirmed")||k.endsWith("_consent"))copy[k]=Boolean(v);return copy;}

const BUCKETS=new Set(["service-images","provider-images","gallery-images","before-after-images","blog-images","promotion-images"]);
function mediaKey(path,prefix) { const key=decodeURIComponent(path.slice(prefix.length)); if(key.length>300 || !/^[a-zA-Z0-9_./-]+$/.test(key) || key.split("/").some(x=>!x || x==="." || x==="..") || !BUCKETS.has(key.split("/")[0])) throw new TypeError("Invalid image path"); return key; }
async function storageWrite(request,env,path) {
 if(env.AUTH_MODE === "password" && request.headers.get("origin") !== new URL(request.url).origin)return error("Forbidden origin",403);
 const key=mediaKey(path,"/api/admin/storage/"), bucket=key.split("/")[0];
 if(request.method==="DELETE") {
 const relative=key.slice(bucket.length+1);
 for(const [table,columns] of Object.entries(COLUMNS)){
  const images=columns.filter(c=>c.endsWith("image_path"));
  if(images.length&&await env.DB.prepare(`SELECT 1 FROM ${table} WHERE ${images.map(c=>`${c} IN (?,?)`).join(' OR ')} LIMIT 1`).bind(...images.flatMap(()=>[relative,'/media/'+key])).first())return error("This image is still used by website content.",409);
 }
 const settings=(await env.DB.prepare("SELECT value FROM site_settings").all()).results;
 if(settings.some(r=>String(r.value).includes(relative)))return error("This image is still used by website settings.",409);
 await env.MEDIA.delete(key); return response({data:null,error:null}); }
 if(request.method!=="PUT") return error("Method not allowed",405);
 const type=request.headers.get("content-type"), max=(bucket==="gallery-images"||bucket==="before-after-images"?8:5)*1024*1024;
 if(!["image/jpeg","image/png","image/webp"].includes(type)) return error("Choose a JPEG, PNG or WebP image.",415);
 if(Number(request.headers.get("content-length"))>max) return error("Image is too large.",413);
 const data=await request.arrayBuffer(), bytes=new Uint8Array(data);
 if(data.byteLength>max) return error("Image is too large.",413);
 const valid=type==="image/jpeg" ? bytes[0]===255 && bytes[1]===216 && bytes[2]===255 : type==="image/png" ? [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v) : new TextDecoder().decode(bytes.slice(0,4))==="RIFF" && new TextDecoder().decode(bytes.slice(8,12))==="WEBP";
 if(!valid) return error("The file does not match its image format.",415);
 await env.MEDIA.put(key,data,{httpMetadata:{contentType:type,cacheControl:"public, max-age=31536000, immutable"}});
 return response({data:{path:key.slice(bucket.length+1)},error:null});
}
async function mediaRead(request,env,path) {
 if(!["GET","HEAD"].includes(request.method)) return error("Method not allowed",405);
 const key=mediaKey(path,"/media/");
 const paired=key.startsWith("before-after-images/");
 if (paired) {
  const relative=key.slice("before-after-images/".length);
  const visible=await env.DB.prepare(`SELECT 1 FROM gallery_items WHERE kind='before_after'
    AND status='published' AND consent_confirmed=1 AND image_path!='' AND after_image_path!=''
    AND image_path!=after_image_path AND (image_path=? OR after_image_path=?) LIMIT 1`).bind(relative,relative).first();
  if(!visible && !await verifiedAdmin(request,env)) return new Response("Not found",{status:404,headers:{"Cache-Control":"private, no-store"}});
 }
 const object=await env.MEDIA.get(key);
 if(!object)return new Response("Not found",{status:404});
 const headers=new Headers();object.writeHttpMetadata(headers);headers.set("etag",object.httpEtag);headers.set("x-content-type-options","nosniff");
 if(paired) headers.set("Cache-Control","private, no-store");
 return new Response(request.method==="HEAD"?null:object.body,{headers});
}

async function subscribe(request,env){if(request.method!=="POST")return error("Method not allowed",405);const x=await readJson(request),name=String(x.name||"").trim(),email=String(x.email||"").trim().toLowerCase(),phone=String(x.phone||"").replace(/[^+\d(). -]/g,"").trim();if(x.consent!==true||!name||name.length>120||email.length>254||phone.length>30||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||phone.length<7)return error("Please provide a valid name, email, phone number, and consent.");const existing=await env.DB.prepare("SELECT id,unsubscribe_token,name,phone,status FROM marketing_subscribers WHERE email=? COLLATE NOCASE").bind(email).first();if(existing?.status==='subscribed'&&existing.name===name&&existing.phone===phone)return response({ok:true});const stamp=new Date().toISOString();const ip=await fingerprint(request.headers.get('CF-Connecting-IP')||'unknown');if(!await consumeLimit(env,'subscribe-ip:'+stamp.slice(0,13)+':'+ip,5)||!await consumeLimit(env,'subscribe-day:'+stamp.slice(0,10),100))return error('Too many requests. Please try again later.',429);const now=stamp,consent="I agree to receive promotional emails and text messages from ENIVÈ. Consent is not required to purchase. Message and data rates may apply. Use the unsubscribe link at any time.";await env.DB.prepare(`INSERT OR REPLACE INTO marketing_subscribers(id,name,email,phone,status,email_consent,sms_consent,consent_text,consented_at,unsubscribed_at,unsubscribe_token,source,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(existing?.id||id(),name,email,phone,"subscribed",1,1,consent,now,null,existing?.unsubscribe_token||id(),String(x.source||"website").slice(0,250),now,now).run();return response({ok:true});}
async function unsubscribe(url,env){const token=url.searchParams.get("token")||"";const result=await env.DB.prepare("UPDATE marketing_subscribers SET status='unsubscribed',email_consent=0,sms_consent=0,unsubscribed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE unsubscribe_token=?").bind(token).run();const message=result.meta.changes?"You have been unsubscribed from ENIVÈ marketing messages.":"This unsubscribe link is invalid.";return new Response(`<!doctype html><meta name="viewport" content="width=device-width"><title>ENIVÈ preferences</title><style>body{display:grid;place-items:center;min-height:100vh;background:#f8f3ee;font:16px Arial}.c{max-width:560px;padding:50px;background:white;text-align:center}h1{font:40px Georgia}</style><main class=c><p>ENIVÈ WELLNESS & AESTHETICS</p><h1>Email preferences updated</h1><p>${message}</p><a href="${env.SITE_URL}">Return to ENIVÈ</a></main>`,{status:result.meta.changes?200:404,headers:{"content-type":"text/html;charset=utf-8"}});}
async function sendCampaign(request,env){
 if(request.method!=="POST")return error("Method not allowed",405);
 if(env.AUTH_MODE === "password" && request.headers.get("origin") !== new URL(request.url).origin)return error("Forbidden origin",403);
 const x=await readJson(request);if(!x.subject?.trim()||!x.heading?.trim()||!x.body?.trim())return error("Subject, heading, and message are required.");
 if(x.subject.length>150||x.heading.length>300||x.body.length>10000)return error("The email is too long.");
 if(x.button_url && !/^https?:\/\//i.test(x.button_url))return error("Use an http or https button link.");
 const key=await getEmailKey(env);if(!key)return error("Connect Resend under Email setup before sending.",503);
 const people=(await env.DB.prepare("SELECT name,email,unsubscribe_token FROM marketing_subscribers WHERE status='subscribed' AND email_consent=1 ORDER BY email LIMIT 41").all()).results;
 if(people.length>40)return error("The no-cost sending limit is 40 recipients per campaign. No emails were sent.",409);
 if(!people.length)return error("There are no subscribed recipients.");
 const campaignId=await fingerprint(JSON.stringify([new Date().toISOString().slice(0,10),x.subject.trim(),x.heading.trim(),x.body.trim(),x.button_label||'',x.button_url||'',people.map(p=>p.email)]));
 try{
  if(!await reserveEmail(env,campaignId,'marketing',people.length))return error("This campaign was already submitted today. Check its status before creating another send.",409);
 }catch(e){return error(e.message,429);}
 await env.DB.prepare("INSERT INTO marketing_campaigns(id,subject,preview_text,heading,body,button_label,button_url,status,recipient_count,created_by) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(campaignId,x.subject,x.preview_text||"",x.heading,x.body,x.button_label||null,x.button_url||null,"sending",people.length,env.ADMIN_EMAIL).run();
 const messages=people.map(p=>{const unsub=`${env.SITE_URL}/api/public/unsubscribe?token=${p.unsubscribe_token}`;return {from:env.MARKETING_FROM_EMAIL,to:p.email,subject:x.subject,html:emailHtml(x,p.name,unsub),headers:{"List-Unsubscribe":`<${unsub}>`}};});
 try{
  await resend(env,'/emails/batch',messages,key,campaignId);
  await env.DB.prepare("UPDATE marketing_campaigns SET status='sent',sent_at=CURRENT_TIMESTAMP WHERE id=?").bind(campaignId).run();
  return response({sent:people.length});
 }catch(e){await env.DB.prepare("UPDATE marketing_campaigns SET status='failed' WHERE id=?").bind(campaignId).run();return error(e.message,503);}
}
function esc(x){return String(x||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}function emailHtml(x,name,unsub){return `<main style="max-width:600px;margin:auto;padding:40px;font:16px Arial"><p>ENIVÈ WELLNESS & AESTHETICS</p><p>Hello ${esc(name)},</p><h1 style="font:38px Georgia">${esc(x.heading)}</h1><p>${esc(x.body).replace(/\n/g,"<br>")}</p>${x.button_label&&x.button_url?`<p><a href="${esc(x.button_url)}">${esc(x.button_label)}</a></p>`:""}<p style="margin-top:40px;font-size:12px">You joined the ENIVÈ VIP list. <a href="${unsub}">Unsubscribe automatically</a>.</p></main>`;}
