import {renderPublic,visibilityInventory} from "./seo.js";
import {origin} from "./visibility.js";

// Rotate through the current sitemap without sending visitor data to third parties.
export async function monitorSearch(env,time){
  const {pages}=await visibilityInventory(env);
  const paths=pages.filter(p=>p.listed).map(p=>p.path);
  if(!paths.length)throw new Error("Empty sitemap");
  const prior=await env.DB.prepare("SELECT value FROM site_settings WHERE key='search_checks'").first();
  const report=JSON.parse(prior?.value||"{}");
  const checks={};
  for(const path of paths)if(report.checks?.[path])checks[path]=report.checks[path];
  const count=Math.min(2,paths.length);
  for(let n=0;n<count;n++){
    const path=paths[((report.offset||0)+n)%paths.length];
    const issues=[];
    try{
      const res=await renderPublic(new Request(origin+path),env);
      const html=await res.text();
      if(res.status!==200)issues.push("HTTP "+res.status);
      if(res.headers.get("X-Robots-Tag")?.includes("noindex"))issues.push("Blocked from indexing");
      if(!/<title>[^<]+<\/title>/.test(html))issues.push("Title");
      if(!/<meta\s+name="description"\s+content="[^"]+"/.test(html))issues.push("Description");
      if((html.match(/<h1\b/g)||[]).length!==1)issues.push("Main heading");
      if(!html.includes(`rel="canonical" href="${origin+path}"`))issues.push("Canonical URL");
      const schema=html.match(/<script[^>]*data-seo-schema[^>]*>(.*?)<\/script>/s);
      if(!schema || !JSON.parse(schema[1]).some(s=>s["@type"]==="MedicalBusiness"))issues.push("Business markup");
      if(/<img\b(?![^>]*\balt=)[^>]*>/i.test(html))issues.push("Missing image alt attribute");
    }catch{issues.push("Could not inspect page")}
    checks[path]={time,issues};
  }
  await env.DB.prepare("INSERT INTO site_settings(key,value) VALUES('search_checks',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP")
    .bind(JSON.stringify({offset:((report.offset||0)+count)%paths.length,checks,time})).run();
}
