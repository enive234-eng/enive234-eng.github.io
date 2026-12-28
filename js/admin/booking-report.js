import {escapeHtml as esc} from "../seo-content.js";

function count(rows,event){
  return rows.reduce((total,row)=>total+(row.event===event?Number(row.total):0),0);
}
function rate(starts,views){
  return views ? (starts*100/views).toFixed(1)+"%" : "—";
}
const labels={ai:"AI assistant referral",mobile:"Mobile",desktop:"Desktop",direct:"Direct or unknown",internal:"Another ENIVÈ page",
  paid:"Paid campaign",search:"Search",social:"Social",email:"Email",referral:"Other referral",
  dock:"Mobile bar",hero:"Homepage introduction",menu:"Navigation",chat:"Chat",footer:"Footer",compare:"Comparison",page:"Page content"};

export function reportHTML({rows,confirmed,day}){
  const views=count(rows,"view"), starts=count(rows,"start");
  const total=confirmed.reduce((sum,d)=>sum+d.total,0);
  function breakdown(key,title){
    const groups=[...new Set(rows.map(r=>r[key]))].sort();
    return groups.length?`<h3>${title}</h3><table><thead><tr><th>Group</th><th>Views</th><th>Starts</th><th>Rate</th></tr></thead>
      <tbody>${groups.map(g=>{
        const subset=rows.filter(r=>r[key]===g);
        const v=count(subset,"view"),s=count(subset,"start");
        return `<tr><th>${esc(labels[g]||g)}</th><td>${v}</td><td>${s}</td><td>${rate(s,v)}</td></tr>`;
      }).join("")}</tbody></table>`:"";
  }
  const locations=[...new Set(rows.filter(r=>r.event==="start").map(r=>r.placement))];
  return `<p class="kicker">Booking performance · Last 30 days · Central time</p>
    <h2>${rate(starts,views)} booking start rate</h2>
    <p>${starts} starts from ${views} measured page views. A start is the first booking link click on a page. Repeat clicks are excluded. This measures handoffs, not completed appointments.</p>
    <details><summary>Devices, traffic sources and buttons</summary>
      ${breakdown("device","Screen size")}${breakdown("channel","Traffic source for this page")}
      ${locations.length?`<h3>Starts by button</h3><ul>${locations.map(g=>`<li>${esc(labels[g]||g)} · ${count(rows.filter(r=>r.placement===g),"start")}</li>`).join("")}</ul>`:""}
      <p>Traffic sources apply to the current page only. Privacy preferences and blocked requests can affect totals.</p>
    </details>
    <h3>${confirmed.length?total+" confirmed website bookings recorded":"No confirmed counts entered yet"}</h3>
    <p>${confirmed.length} of 30 days reported. Enter only bookings confirmed as coming from this website, by date booked. Leave unknown days blank.</p>
    <form><label>Booking date<input type="date" required max="${day}" value="${day}" name="day"></label>
    <label>Confirmed bookings<input name="total" type="number" required min="0" max="10000" step="1"></label>
    <button type="submit" class="primary">Save daily total</button></form>
    <p role="status"></p>
    ${confirmed.length?`<details><summary>Daily totals</summary><ul>${confirmed.map(d=>`<li>${d.day} · ${d.total}</li>`).join("")}</ul></details>`:""}`;
}
export async function showBookingReport(panel){
  if (!panel) return;
  const historical=panel.querySelector("p");
  const endpoint="/api/admin/booking-report";
  async function load(values){
    const res=await fetch(endpoint,values?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)}:{});
    if(!res.ok)throw Error();
    const data=await res.json();
    panel.innerHTML=reportHTML(data);
    if(historical)panel.querySelector("details").append(historical);
    const form=panel.querySelector("form"),date=form.elements.day,total=form.elements.total;
    const min=new Date(data.day);min.setUTCDate(min.getUTCDate()-29);
    date.min=min.toISOString().slice(0,10);
    if(values)date.value=values.day;
    date.onchange=()=>{total.value=data.confirmed.find(row=>row.day===date.value)?.total??""};
    date.onchange();
    const status=panel.querySelector('[role=status]');
    if(values)status.textContent="Saved the total for "+values.day+".";
    form.onsubmit=async e=>{
      e.preventDefault();
      const button=form.querySelector("button");
      button.disabled=true;
      try {await load({day:date.value,total:total.valueAsNumber})}
      catch {status.textContent="Could not save this count. Check your sign-in and try again.";button.disabled=false}
    };
  }
  try{await load()}catch{panel.insertAdjacentHTML("beforeend","<p>Booking breakdown unavailable.</p>")}
}
