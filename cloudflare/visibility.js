import {visitGuides} from "../js/visit-guides.js";
// These settings are admin-only. The renderer emits only the selected page's public metadata.
export const origin="https://helloenive.com";
export function visibility(value={}) {
  const config={pages:{}};
  for(const key of ["google","bing"]) {
    if(value[key] && !/^[\w-]{5,150}$/.test(value[key])) throw new TypeError("Enter only the verification code");
    config[key]=value[key]||"";
  }
  const page=/^\/(?:pages\/(?:services\/|legal\/)?[a-z0-9-]+\.html|(?:blog|treatments)\/[a-z0-9-]+)?$/;
  for(const [path,row] of Object.entries(value.pages||{})){
    if(!page.test(path))throw new TypeError("Invalid page");
    const clean={};
    for(const [key,max] of Object.entries({title:120,description:320,topic:100,alt:200,image:350,canonical:240,related:180})){
      const input=String(row[key]||"").trim();
      if(input.length>max)throw new TypeError("Metadata too long");
      if(input)clean[key]=input;
    }
    if(clean.image && (!/^\/(assets\/images|media\/[^/]+)\/[\w/.-]+\.(webp|jpe?g|png|avif)$/i.test(clean.image)||clean.image.includes("..")))throw new TypeError("Use a website image path");
    if(clean.canonical && !page.test(clean.canonical))throw new TypeError("Invalid canonical");
    if(clean.related && !/^\/treatments\/[a-z0-9-]+$/.test(clean.related))throw new TypeError("Invalid treatment");
    if(row.exclude===true)clean.exclude=true;
    if(Object.keys(clean).length)config.pages[path]=clean;
  }
  return config;
}

const getJSON=async(url,options={})=>{
  const result=await fetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(9000)});
  if(!result.ok)throw new Error("Provider unavailable");
  return result.json();
};
const publicPath=url=>{
  try{const u=new URL(url);return u.origin===origin?u.pathname:null}catch{return null}
};
const iso=d=>new Date(Date.now()-86400000*d).toISOString().slice(0,10);
async function google(env){
  if(!env.GSC_CLIENT_ID||!env.GSC_CLIENT_SECRET||!env.GSC_REFRESH_TOKEN)return {status:"Not connected"};
  const token=await getJSON("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({
    client_id:env.GSC_CLIENT_ID,client_secret:env.GSC_CLIENT_SECRET,refresh_token:env.GSC_REFRESH_TOKEN,grant_type:"refresh_token"
  })});
  if(!token.access_token)throw new Error("Authorization required");
  const property=env.GSC_PROPERTY || origin+"/";
  const startDate=iso(30),endDate=iso(3);
  const payload=await getJSON("https://www.googleapis.com/webmasters/v3/sites/"+encodeURIComponent(property)+"/searchAnalytics/query",{
    method:"POST",headers:{Authorization:"Bearer "+token.access_token,"Content-Type":"application/json"},
    body:JSON.stringify({startDate,endDate,dimensions:["page"],rowLimit:100})
  });
  return {status:startDate+" – "+endDate,rows:(payload.rows||[]).map(r=>({
    path:publicPath(r.keys[0]),clicks:r.clicks,impressions:r.impressions,position:r.position
  })).filter(r=>r.path)};
}
async function bing(env){
  if(!env.BING_WEBMASTER_KEY)return {status:"Not connected"};
  const params=new URLSearchParams({siteUrl:origin+"/",apikey:env.BING_WEBMASTER_KEY});
  const data=await getJSON("https://ssl.bing.com/webmaster/api.svc/json/GetPageStats?"+params);
  if(!Array.isArray(data.d))throw new Error("Provider unavailable");
  return {status:"Weekly page report",rows:data.d.map(r=>({
    path:publicPath(r.Query),clicks:r.Clicks,impressions:r.Impressions,position:r.AvgImpressionPosition
  })).filter(r=>r.path).slice(0,100)};
}
export async function performanceReport(env){
  const [Google,Bing]=await Promise.all([google,bing].map(fn=>fn(env).catch(()=>({status:"Unavailable. Check connection and property access."}))));
  return {Google,Bing};
}

const topics={
  "injectables-botox":"See pricing per unit, when changes in frown lines may appear and questions to ask about preserving expression.",
  "injectables-xeomin":"Learn about the active ingredient, pricing per unit and how to compare Xeomin with Botox Cosmetic.",
  "injectables-lip-filler":"Explore lip contour and volume, early swelling, estimated pricing and important warning signs.",
  "injectables-restylane-kysse":"Read about lip volume, lidocaine, pricing and what to ask before a lip filler consultation.",
  "injectables-restylane-lyft":"Explore cheek and midface treatment questions, estimated costs and filler safety.",
  "injectables-sculptra":"Learn why timing matters, how to discuss a series of visits and which safety questions to ask.",
  "medical-aesthetics-signature-facial":"Explore facial pricing and ways to discuss sensitive skin, products and your current skincare routine.",
  "medical-aesthetics-microneedling":"Explore acne scar and skin texture questions, recovery, pricing and the difference between standard and RF devices.",
  "medical-aesthetics-rf-microneedling":"Compare RF and conventional devices, pricing, recovery and FDA safety information.",
  "medical-aesthetics-prp-hair-restoration":"Prepare for a hair loss assessment and learn how to discuss PRP, follow-up visits and progress photos.",
  "laser-hair-removal-bikini-underarms":"See coverage, pricing and questions to ask about skin tone and hair color.",
  "medical-weight-loss-tirzepatide":"Learn what to discuss about formulations, eligibility, side effects and medical weight management follow-up.",
  "concierge-wellness-mobile-iv-hydration":"Check service area, travel arrangements, ingredient questions and individual assessment before an at-home visit."
};
export function searchCopy(item,place){
  const guide=visitGuides[item.slug];
  if(guide){
    const name=guide.name || item.name;
    return {title:`${name} in ${place} | ENIVÈ`,description:`${name} in ${place}. ${guide.summary}`};
  }
  const name=item.slug==="laser-hair-removal-bikini-underarms"?"Bikini & underarm laser hair removal":item.name;
  return {title:`${name} in ${place} | ENIVÈ`,description:topics[item.slug]?
    `${name} in ${place}. ${topics[item.slug]}`:
    `Explore ${name} with ENIVÈ in ${place}, TX. ${item.price_label || 'Consultation'} · Read about planning a visit and questions to bring.`};
}
