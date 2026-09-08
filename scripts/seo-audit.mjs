import assert from 'node:assert/strict';
const base=process.argv[2]||'http://localhost:8788';
const sitemap=await fetch(base+'/sitemap.xml');assert.equal(sitemap.status,200);
const xml=await sitemap.text();const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);assert.ok(urls.length>5);
const titles=new Set();let schemas=0;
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
 console.log('PASS',path);
}
for(const path of ['/this-page-does-not-exist','/blog/not-a-published-article','/pages/blog-post.html'])assert.equal((await fetch(base+path)).status,404,path);
for(const [path,destination] of [['/index.html','/'],['/pages/services/injectables','/pages/services/injectables.html'],['/services.html','/?services=open']]){
 const r=await fetch(base+path,{redirect:'manual'});assert.equal(r.status,301,path);assert.equal(new URL(r.headers.get('location')).pathname+new URL(r.headers.get('location')).search,destination);
}
console.log(`Verified ${urls.length} indexable URLs, ${schemas} JSON-LD blocks, canonical redirects and real 404 responses.`);
