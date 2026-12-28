import {escapeHtml as esc} from "../seo-content.js";
import {showBookingReport} from "./booking-report.js";

const endpoint="/api/admin/visibility";
const link=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} <enive-arrow out aria-hidden="true"></enive-arrow></a>`;
const input=(key,label,value="",max=150)=>`<label>${label}<input name="${key}" maxlength="${max}" value="${esc(value)}" autocomplete="off"></label>`;
const label=path=>path==="/"?"Homepage":path.replace(/^\/pages\//,"").replace(".html","").replaceAll("-"," ");
const option=(value,current)=>`<option value="${esc(value)}" ${value===current?"selected":""}>${esc(label(value))}</option>`;
async function api(path,values){
  const result=await fetch(path,values?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)}:{});
  const payload=await result.json();
  if(!result.ok)throw new Error(payload.error?.message||"Unable to load. Check your sign-in.");
  return payload;
}
function reports(data){
  return Object.entries(data).map(([provider,{status,rows}])=>`<h3>${esc(provider)}</h3><p>${esc(status)}</p>
    ${rows?.length?`<table><thead><tr><th>Page</th><th>Clicks</th><th>Impressions</th><th>Avg. position</th></tr></thead>
    <tbody>${rows.slice(0,15).map(row=>`<tr><td>${esc(label(row.path))}</td><td>${Number(row.clicks)}</td><td>${Number(row.impressions)}</td><td>${Number(row.position).toFixed(1)}</td></tr>`).join("")}</tbody></table>`:rows?"No results in this report.":""}`).join("");
}
async function inspect(path){
  const res=await fetch(path,{credentials:"omit",cache:"no-store"});
  if(!res.ok)throw new Error("HTTP "+res.status);
  const doc=new DOMParser().parseFromString(await res.text(),"text/html");
  const meta=selector=>doc.querySelector(selector)?.content||"";
  const issues=[];
  const title=doc.title,description=meta('meta[name="description"]');
  if(!title)issues.push("Missing page title");
  if(!description)issues.push("Missing description");
  if(doc.querySelectorAll("h1").length!==1)issues.push("Check main heading");
  if(doc.querySelectorAll('link[rel="canonical"]').length!==1)issues.push("Check canonical");
  if(!doc.querySelector("script[data-seo-schema]"))issues.push("Missing structured data");
  if(doc.querySelector("main img:not([alt])"))issues.push("Image missing alt attribute");
  const links=[...doc.querySelectorAll("main a[href]")].map(a=>a.getAttribute("href"));
  return {title,description,issues,links,image:meta('meta[property="og:image"]')};
}

export async function visibilityDashboard(shell,demo,show){
  shell('<div class="visibility"><section class="panel">Loading visibility report…</section></div>');
  const root=document.querySelector(".visibility");
  const preview={settings:{pages:{}},pages:["/","/pages/blog.html","/pages/contact.html"].map(path=>({path,listed:true,eligible:true}))};
  let model;
  try{model=demo?preview:await api(endpoint)}
  catch{root.textContent="Could not load visibility settings. Check your admin session and database migrations.";return}
  function draw(current="/"){
    const {pages,settings}=model;
    const listed=pages.filter(p=>p.listed);
    const articles=pages.filter(p=>p.path.startsWith("/blog/"));
    const waiting=articles.filter(p=>!p.reviewed);
    const treatments=listed.filter(p=>p.path.startsWith("/treatments/"));
    const checked=Object.entries(model.monitor?.checks||{});
    const alerts=checked.filter(([,c])=>c.issues.length);
    root.innerHTML=`
    <section class="panel">
      <p class="kicker">${demo?"Demo · changes stay in this tab":"Website inventory · "+esc(location.hostname)}</p>
      <h2>Search visibility</h2>
      <div class="vis-counts">${[[listed.length,"Sitemap URLs"],[treatments.length,"Treatment pages"],[articles.length,"Articles"],[pages.length-listed.length,"Outside sitemap"]].map(([n,k])=>`<div><b>${n}</b>${k}</div>`).join("")}</div>
      <p>These counts show what the website offers to search engines. Verify indexing and rankings with the search providers.</p>
      <div class="vis-links">${link("/sitemap.xml","Sitemap")} ${link("/robots.txt","Crawler rules")} ${link("https://search.google.com/search-console","Search Console")} ${link("https://www.bing.com/webmasters","Bing & AI citations")}</div>
      <h3>Hourly page checks</h3>
      <p>${checked.length?`Checked ${checked.length} pages in rotation. Last run ${esc(new Date(model.monitor.time).toLocaleString())}. ${alerts.length} pages need attention.`:"Waiting for the first scheduled check."}</p>
      ${alerts.map(([path,c])=>`<p>${link(path,label(path))} · ${esc(c.issues.join(", "))}</p>`).join("")}
      <button class="primary" id="vis-run">Check listed pages</button>
      <div id="vis-audit" role="status"></div>
    </section>
    <section class="panel"><h2>Page settings</h2>
      <label>Page<select id="vis-page">${pages.map(p=>option(p.path,current)).join("")}</select></label>
      <div id="vis-preview"></div>
      <form id="vis-edit"></form>
    </section>
    <section class="panel"><h2>Search connections</h2>
      <p>Use the content value from each provider’s HTML verification tag. Return to that provider to finish verification and submit the sitemap. Reporting requires a separate connection.</p>
      <form id="vis-verify"><div class="vis-fields">${input("google","Google site verification",settings.google)}${input("bing","Bing verification",settings.bing)}</div>
      <button class="primary">Save verification codes</button></form>
      <div id="vis-reports">${demo?"Reports unavailable in demo.":"Checking reporting connections…"}</div>
    </section>
    <section class="panel"><h2>Local presence</h2><p>Confirm signage and in-person service before displaying the studio address. List only confirmed service areas for Greater Houston concierge visits.</p>
      <div class="vis-links">${link("https://business.google.com/","Google Business Profile")} ${link("https://businessconnect.apple.com/","Apple Business Connect")} ${link("https://www.bingplaces.com/","Bing Places")}</div>
      <button class="primary" id="vis-business">Manage listings & review cards</button>
    </section>
    <section class="panel"><h2>Journal review</h2><p>${waiting.length} of ${articles.length} articles have no current clinical sign-off. Check medical content before recording a review.</p>
      <details><summary>View articles without a sign-off</summary><ul>${waiting.map(p=>`<li>${link(p.path,label(p.path))}</li>`).join("")}</ul></details>
      <button class="primary" id="vis-posts">Manage journal</button>
    </section>
    ${demo?"":'<section class="panel booking-report"></section>'}`;
    const at=id=>root.querySelector("#vis-"+id);
    at("business").onclick=()=>show("Business Information");
    at("posts").onclick=()=>show("Blog");
    if(!demo){
      const reportsBox=at("reports");
      api("/api/admin/search-performance").then(data=>reportsBox.innerHTML=reports(data)).catch(()=>reportsBox.textContent="Search reports unavailable.");
      showBookingReport(root.querySelector(".booking-report"));
    }
    async function save(next,form){
      const button=form.querySelector("button");
      button.disabled=true;
      try{
        const path=at("page").value;
        model=demo?{...preview,settings:next}:{...await api(endpoint,next),monitor:model.monitor};
        draw(path);
        const saved=at(form.id.slice(4));
        saved.insertAdjacentHTML("beforeend",'<p role="status">Settings saved.</p>');
        saved.scrollIntoView({block:"center"});
      }catch(e){button.disabled=false;alert(e.message)}
    }
    at("verify").onsubmit=e=>{
      e.preventDefault();
      save({...settings,...Object.fromEntries(new FormData(e.target))},e.target);
    };
    async function select(){
      const path=at("page").value;
      const row=pages.find(p=>p.path===path);
      const v=settings.pages[path]||{};
      const form=at("edit");
      form.innerHTML=`<p>${row.listed?"Included in sitemap":row.eligible?"Excluded or consolidated":"Information only or limited content. Indexing stays off."} · ${link(path,"View page")}</p>
      <div class="vis-fields">${input("title","Search title",v.title,120)}${input("topic","Target topic · internal note",v.topic,100)}
      <label class="wide">Search description<textarea name="description" maxlength="320">${esc(v.description)}</textarea></label>
      ${input("image","Social image path · /assets/images/… or /media/…",v.image,350)}
      ${input("alt","Social image description",v.alt,200)}
      <label>Canonical page<select name="canonical"><option value="">This page</option>${listed.filter(p=>p.path!==path).map(p=>option(p.path,v.canonical)).join("")}</select></label>
      ${path.startsWith("/blog/")?`<label>Related treatment<select name="related"><option value="">Automatic</option>${treatments.map(p=>option(p.path,v.related)).join("")}</select></label>`:""}
      </div>
      <label class="check"><input name="exclude" type="checkbox" ${v.exclude?"checked":""}> Keep out of search results and sitemap</label>
      <p>Blank fields use page defaults. Change the canonical only for duplicate content.</p><button class="primary">Save page</button>`;
      form.onsubmit=async e=>{
        e.preventDefault();
        const values=Object.fromEntries(new FormData(form));
        values.exclude=form.elements.exclude.checked;
        if(values.image){
          const img=new Image();
          if(!/^\/(assets\/images|media)\//.test(values.image))return alert("Use an image hosted on this website.");
          img.src=values.image;
          try{await img.decode()}catch{return alert("That image could not be loaded.")}
        }
        save({...settings,pages:{...settings.pages,[path]:values}},form);
      };
      const box=at("preview");
      box.textContent="Reading page…";
      try{
        const page=await inspect(path);
        if(at("page").value!==path)return;
        const update=()=>box.innerHTML=`<div class="vis-snippet"><small>helloenive.com${esc(path)}</small><h3>${esc(form.elements.title.value||page.title)}</h3>${esc(form.elements.description.value||page.description)}</div>`;
        form.oninput=update;
        update();
      }catch{box.textContent="Preview unavailable."}
    }
    at("page").onchange=select;select();
    at("run").onclick=async e=>{
      const button=e.currentTarget,box=at("audit"),issues=[],seen=new Map();
      button.disabled=true;
      const paths=new Set(pages.map(p=>p.path));
      for(const [i,{path}] of listed.entries()){
        if(!box.isConnected)return;
        box.textContent=`Checking page ${i+1} of ${listed.length}…`;
        try{
          const doc=await inspect(path);
          for(const issue of doc.issues)issues.push(path+" · "+issue);
          if(seen.has(doc.title))issues.push(path+" · Same title as "+seen.get(doc.title));
          seen.set(doc.title,path);
          for(const href of doc.links)if(/^\/(blog|treatments|pages\/services)\//.test(href)&&!paths.has(href.split(/[?#]/)[0]))issues.push(path+" · Check link to "+href);
        }catch(err){issues.push(path+" · "+err.message)}
      }
      box.innerHTML=`<p>${listed.length} pages checked · ${issues.length} findings</p><ul>${issues.map(s=>`<li>${esc(s)}</li>`).join("")}</ul>`;
      button.disabled=false;
    };
  }
  draw();
}
