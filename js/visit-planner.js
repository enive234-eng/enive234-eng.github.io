import {entries, visitNotes} from "./discovery.js";
import {escapeHtml as esc} from "./seo-content.js";
import {treatmentUrl} from "./product-images.js";
import {advisory, treatmentGuide} from "./treatment-guide.js";

export function planner(catalog, booking) {
  const list=entries(catalog).filter(entry=>!advisory(entry));
  const bySlug=new Map(list.map(e=>[e.item.slug,e]));
  const key="enive.saved.v1";
  let saved=new Set(), persistent=true;
  try {
    const parsed=JSON.parse(localStorage.getItem(key)||"[]");
    if (Array.isArray(parsed)) saved=new Set(parsed.filter(id=>bySlug.has(id)));
  } catch { persistent=false; }
  const page=document.querySelector("[data-treatment-slug]");
  const current=bySlug.get(page?.dataset.treatmentSlug);
  const menu=document.querySelector(".product-grid");
  const search=document.querySelector("#ev-query");
  if (!current && !menu && !search) return;
  const tools=document.createElement("div");
  tools.className="visit-tools";
  const saveButton=id=>`<button type="button" data-save-visit="${esc(id)}"></button>`;
  tools.innerHTML=(current ? saveButton(current.item.slug) : "")+
    '<button type="button" data-plan-open></button>';
  if (current) page.querySelector("dl").after(tools);
  else if (menu) menu.before(tools);
  else search.closest("label").after(tools);

  const cards=Array.from(menu?.querySelectorAll(".product-card")||[]);
  const cardIds=[];
  for(const card of cards) {
    const link=card.querySelector(".product-actions a");
    const id=list.find(({item})=>treatmentUrl(item.slug)===link?.getAttribute("href"))?.item.slug;
    cardIds.push(id);
    if(id) card.querySelector("h3").insertAdjacentHTML("afterend",saveButton(id));
  }
  if(cards.length>1) {
    tools.insertAdjacentHTML("afterbegin",'<select aria-label="Filter by treatment"><option value="">All treatments</option></select>');
    const select=tools.querySelector("select");
    cards.forEach((card,i)=>select.add(new Option(card.querySelector("h3").textContent,String(i))));
    select.onchange=()=>cards.forEach((card,i)=>card.hidden=!!select.value && select.value!==String(i));
  }

  const modal=document.createElement("dialog");
  modal.className="visit-dialog";
  modal.setAttribute("aria-labelledby","visit-title");
  modal.innerHTML=`<button class="visit-close" type="button" aria-label="Close comparison" autofocus>×</button>
    <p class="ev-label">Your shortlist</p><h2 id="visit-title">Compare treatments</h2>
    <p data-persistence></p><div class="visit-saved"></div>
    <div class="visit-selectors"></div><div class="visit-summary" aria-live="polite"></div>
    <a class="ev-link" data-book href="${esc(booking)}">Book a consultation <enive-arrow out aria-hidden=true></enive-arrow></a>`;
  document.body.append(modal);
  modal.querySelector(".visit-close").onclick=()=>modal.close();
  const selects=[0,1].map(index=>{
    const select=document.createElement("select");
    select.setAttribute("aria-label","Treatment "+(index+1));
    for(const c of catalog){
      const group=document.createElement("optgroup");
      group.label=c.name;
      for(const {item} of list.filter(e=>e.category===c)) group.append(new Option(item.name,item.slug));
      if(group.children.length) select.append(group);
    }
    select.onchange=compare;
    modal.querySelector(".visit-selectors").append(select);
    return select;
  });
  function compare(){
    const [a,b]=selects.map(s=>bySlug.get(s.value));
    const summary=modal.querySelector(".visit-summary");
    if(!a || !b || a===b) {
      summary.textContent="Choose two different treatments.";
      return;
    }
    const rows=[
      ["Treatment",e=>`<a href="${treatmentUrl(e.item.slug)}">${esc(e.item.name)} <enive-arrow out aria-hidden=true></enive-arrow></a>`],
      ["Listed price",e=>esc(e.item.price_label||"Ask the team")],
      ["Visit length",e=>e.item.duration_minutes ? Number(e.item.duration_minutes)+" min" : "Confirm with team"],
      ["What to consider",e=>esc(treatmentGuide(e,visitNotes(e).planning).intro||e.category.name)],
      ["Cost of your plan",e=>esc(treatmentGuide(e).rows[3].answer)]
    ];
    summary.innerHTML=rows.map(([label,value])=>`<div><strong>${label}</strong><div><span>${value(a)}</span><span>${value(b)}</span></div></div>`).join("");
  }
  function refresh(){
    for(const button of document.querySelectorAll("[data-save-visit]:not(.visit-dialog button)")){
      const id=button.dataset.saveVisit;
      const on=saved.has(id);
      button.textContent=on?"♥ Saved":"♡ Save";
      button.title="Save on this browser only";
      button.setAttribute("aria-pressed",String(on));
      button.setAttribute("aria-label",(on?"Unsave ":"Save ")+bySlug.get(id)?.item.name);
    }
    tools.querySelector("[data-plan-open]").innerHTML=`Saved (${saved.size}) · Compare <enive-arrow out aria-hidden=true></enive-arrow>`;
    modal.querySelector("[data-persistence]").textContent=persistent?
      "Saved on this browser only. Select a name to open its guide.":"Saving is available for this page visit only.";
    modal.querySelector(".visit-saved").innerHTML=[...saved].map(id=>`<div><a href="${treatmentUrl(id)}">${esc(bySlug.get(id).item.name)}</a><button data-save-visit="${esc(id)}" aria-label="Remove ${esc(bySlug.get(id).item.name)}">×</button></div>`).join("");
  }
  document.addEventListener("click",event=>{
    const button=event.target.closest("[data-save-visit]");
    if(!button) return;
    const id=button.dataset.saveVisit;
    if(!bySlug.has(id)) return;
    if(saved.has(id)) saved.delete(id); else saved.add(id);
    try {
      if(saved.size) localStorage.setItem(key,JSON.stringify([...saved]));
      else localStorage.removeItem(key);
    } catch { persistent=false; }
    refresh();
    if(modal.open) modal.querySelector(".visit-close").focus();
  });
  tools.querySelector("[data-plan-open]").onclick=()=>{
    const ids=[...new Set([current?.item.slug,...saved,...cardIds,...bySlug.keys()].filter(Boolean))];
    selects.forEach((select,i)=>select.value=ids[i]||"");
    compare();
    modal.showModal();
  };
  refresh();
}
