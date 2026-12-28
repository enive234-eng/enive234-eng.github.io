import {escapeHtml} from "../js/seo-content.js";
import assert from 'node:assert/strict';
const base=process.argv[2]||'http://localhost:8788';
const sitemap=await fetch(base+'/sitemap.xml');assert.equal(sitemap.status,200);
const xml=await sitemap.text();const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);assert.ok(urls.length>5);
const links=new Map();
const titles=new Set();let schemas=0,answers=0,citations=0;
for(const url of urls){
 const path=new URL(url).pathname;
 const response=await fetch(base+path,{redirect:'manual'});assert.equal(response.status,200,path);
 assert.ok(!response.headers.get('x-robots-tag')?.includes('noindex'),path);
 const html=await response.text();
 assert.equal([...html.matchAll(/<h1\b/g)].length,1,path+' must have one server-rendered H1');
 const canonical=[...html.matchAll(/<link\b[^>]*rel="canonical"[^>]*>/g)];assert.equal(canonical.length,1,path);assert.ok(canonical[0][0].includes(url),path);
 const title=html.match(/<title>(.*?)<\/title>/s)?.[1];assert.ok(title,path);assert.ok(!titles.has(title),'duplicate '+title);titles.add(title);
 assert.ok(/<meta\s+name="description"\s+content="[^" ]/.test(html),path+' description');
 const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]||'';assert.ok(main.replace(/<[^>]*>/g,'').trim().length>60,path+' empty content');
 for(const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)){JSON.parse(m[1]);schemas++;}
 const entities=JSON.parse(html.match(/<script[^>]*data-seo-schema[^>]*>(.*?)<\/script>/s)?.[1]||'[]');
 const practice=entities.find(e=>e['@type']==='MedicalBusiness');
 assert.equal(practice?.address.addressLocality,'Sugar Land',path);
 assert.equal(practice.address.addressRegion,'TX',path);
 assert.ok(practice.telephone && practice.hasMap.includes(encodeURIComponent(practice.address.streetAddress)),path);
 for(const city of ['Sugar Land','Houston']) assert.ok(practice.areaServed.some(place=>place.name===city),path);
 if(path.startsWith('/pages/services/') || path.startsWith('/treatments/')){
   const service=entities.find(e=>e['@type']==='Service');
   assert.equal(service?.provider?.['@id'],practice['@id'],path);
   assert.ok(service.serviceType && service.areaServed,path);
 }
 assert.ok(html.includes('type="application/rss+xml"'),path+' feed discovery');
 if(path==='/pages/gallery.html')assert.ok(/<figure[^>]*><img/.test(main),'empty server-rendered gallery');
 if(path.startsWith('/blog/')||path.startsWith('/treatments/')){
   const page=entities.find(e=>e['@id']===url);
   assert.ok(page && page.publisher['@id']===practice['@id'],path+' missing publisher');
   assert.ok(entities.some(e=>e['@id']===page.mainEntity['@id']),path+' missing main entity');
   if(path.startsWith('/treatments/'))assert.ok(page.hasPart?.length,path+' missing answers');
   for(const q of page.hasPart||[]){
     const id=new URL(q.url).hash.slice(1);
     assert.ok(main.includes(`id="${id}"><summary>${escapeHtml(q.name)}</summary><p>${escapeHtml(q.acceptedAnswer.text)}</p>`),path+' mismatched answer '+id);
     answers++;
   }
   for(const source of page.citation||[]){
     assert.ok(main.includes('href="'+escapeHtml(source.url)+'"'),path+' missing source '+source.url);
     citations++;
   }
   const trail=entities.find(e=>e['@type']==='BreadcrumbList')?.itemListElement;
   assert.equal(trail?.length,3,path+' missing parent breadcrumb');
   assert.equal(trail[2].item,url);
 }
 links.set(url,[...html.matchAll(/<a\b[^>]*\shref="([^"]+)"/gi)].map(m=>{
   const link=new URL(m[1],url);
   return link.origin+link.pathname;
 }));
 console.log('PASS',path);
}
const reachable=new Set(['https://helloenive.com/']);
for(const url of reachable)for(const link of links.get(url)||[])reachable.add(link);
assert.deepEqual(urls.filter(url=>!reachable.has(url)),[],'unreachable from homepage');
const feed=await fetch(base+'/journal.xml');
assert.equal(feed.status,200);
const rss=await feed.text();
const articles=[...rss.matchAll(/<guid>(.*?)<\/guid>/g)].map(m=>m[1]);
assert.equal(articles.length,Math.min(30,urls.filter(url=>url.includes('/blog/')).length));
assert.ok(articles.every(url=>urls.includes(url)));
for(const path of ['/this-page-does-not-exist','/blog/not-a-published-article','/pages/blog-post.html'])assert.equal((await fetch(base+path)).status,404,path);
for(const [path,destination] of [['/index.html','/'],['/pages/services/injectables','/pages/services/injectables.html'],['/services.html','/?services=open']]){
 const r=await fetch(base+path,{redirect:'manual'});assert.equal(r.status,301,path);assert.equal(new URL(r.headers.get('location')).pathname+new URL(r.headers.get('location')).search,destination);
}
console.log(`Verified ${urls.length} indexable URLs, ${schemas} JSON-LD blocks, canonical redirects and real 404 responses.`);

console.log(`Matched ${answers} treatment answers and ${citations} source links to public HTML.`);
