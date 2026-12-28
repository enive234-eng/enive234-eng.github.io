// Use coarse buckets only. No page path, query string, identifiers or referrer leave the browser.
export function channelFor(medium,host,current,source=""){
  if (/^(cpc|ppc|paid|paid_social|display|paid_search)$/i.test(medium)) return "paid";
  if (/^(email|newsletter)$/i.test(medium)) return "email";
  if (/^(social|organic_social)$/i.test(medium)) return "social";
  if(/(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/i.test(host))return "ai";
  if(!host && /^(chatgpt(\.com)?|perplexity(\.ai)?|claude(\.ai)?|gemini(\.google\.com)?|copilot(\.microsoft\.com)?)$/i.test(source))return "ai";
  if(!host) return "direct";
  if(host===current) return "internal";
  if(/(^|\.)(facebook\.com|instagram\.com|tiktok\.com|t\.co|linkedin\.com)$/.test(host))return "social";
  if(/(^|\.)(google\.com|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/.test(host))return "search";
  return "referral";
}

export function monitorBooking(getUrl){
  if(navigator.globalPrivacyControl || navigator.doNotTrack==="1" || window.top!==window) return;
  const tags=new URLSearchParams(location.search);
  const channel=channelFor(tags.get("utm_medium"),
    document.referrer ? new URL(document.referrer).hostname : "",location.hostname,tags.get("utm_source"));
  const device=matchMedia("(max-width:820px)").matches?"mobile":"desktop";
  let viewed=false,started=false;
  function record(event,placement="none"){
    fetch("/api/public/booking-event",{method:"POST",credentials:"omit",referrerPolicy:"origin",keepalive:true,
      headers:{"Content-Type":"application/json"},body:JSON.stringify({event,device,channel,placement})}).catch(()=>{});
  }
  function view(){
    if(viewed || document.visibilityState!=="visible")return;
    viewed=true;
    record("view");
  }
  view();
  document.addEventListener("visibilitychange",view);
  document.addEventListener("click",event=>{
    const link=event.target.closest("a[href]");
    if(!link || !event.isTrusted || event.defaultPrevented ||
      (!link.hasAttribute("data-book") && link.href!==new URL(getUrl(),location.href).href))return;
    view();
    const area=link.closest("#mobile-contact")?"dock":link.closest(".ev-cover")?"hero":
      link.closest("#studio-chat")?"chat":link.closest(".visit-dialog")?"compare":
      link.closest("#site-footer")?"footer":link.closest("#site-header")?"menu":"page";
    record(started?"repeat":"start",area);
    started=true;
  });
}
