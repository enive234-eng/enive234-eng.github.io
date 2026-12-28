import { validGuestLink } from "../guest-links.js";

export function listingDraft(business) {
  return [
    business.name, business.phone, "https://helloenive.com/", business.booking_url,
    "",
    (business.name || "ENIVÈ") + " offers aesthetic and wellness consultations by appointment in Sugar Land, Texas. Services include injectables, facials, microneedling, laser hair removal, IV hydration and medical weight management. At a consultation, you can discuss your goals, compare options and ask about costs and follow-up. For concierge visits and private wellness events across Greater Houston, contact the team to confirm availability at your location."
  ].join("\n");
}

export const reviewText = "Thank you for visiting ENIVÈ. If you’d like to share your experience, we welcome an honest Google review. Reviews are public, so please leave out personal health details.";

// Generate the code locally. No review link or visitor data goes to a QR service.
export async function reviewCard(value) {
  if (!validGuestLink("google_review_request_url",value)) throw Error("Check your Google review link.");
  const {default:qr}=await import("qrcode-generator");
  const code=qr(0,"M");
  code.addData(new URL(value).href,"Byte");
  code.make();
  const size=code.getModuleCount();
  let path="";
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    if(code.isDark(y,x))path+="M"+(x+4)+" "+(y+4)+"h1v1h-1z";
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="4in" height="6in" viewBox="0 0 600 900">
    <title>ENIVÈ Google review invitation</title>
    <rect width="600" height="900" fill="#fcf7ef"/>
    <rect x="18" y="18" width="564" height="864" fill="none" stroke="#af7951" stroke-width="2"/>
    <g fill="#502c30" text-anchor="middle" font-family="Georgia,serif">
      <text x="300" y="109" font-size="60" letter-spacing="7">ENIVÈ</text>
      <text x="300" y="151" font-size="15" letter-spacing="4" font-family="Arial,sans-serif">WELLNESS &amp; AESTHETICS</text>
      <text x="300" y="245" font-size="42" font-style="italic">How was your visit?</text>
      <text x="300" y="292" font-size="22" font-family="Arial,sans-serif">We welcome your honest feedback.</text>
      <svg x="130" y="340" width="340" height="340" viewBox="0 0 ${size+8} ${size+8}">
        <rect width="100%" height="100%" fill="white"/>
        <path fill="#211819" shape-rendering="crispEdges" d="${path}"/>
      </svg>
      <text x="300" y="736" font-family="Arial,sans-serif" font-size="24">Scan to leave a Google review</text>
      <text x="300" y="798" font-family="Arial,sans-serif" font-size="18">Reviews are public. Please leave out</text>
      <text x="300" y="824" font-family="Arial,sans-serif" font-size="18">personal health details.</text>
    </g>
  </svg>`;
}

export function mountLocalPresence(form) {
  const panel=document.createElement("details");
  panel.className="wide local-presence";
  panel.innerHTML=`<summary>Local listings &amp; review cards</summary>
    <h3>1. Confirm your listing</h3>
    <p>Search Maps using the practice name and phone. Claim an existing listing before creating one. Confirm permanent signage and in-person service before displaying the suite address.</p>
    <div class="vis-links"><a data-map target="_blank" rel="noopener">Find on Maps</a>
    <a href="https://business.google.com/" target="_blank" rel="noopener">Manage Google profile</a></div>
    <label>Profile draft<textarea readonly rows="8" data-draft></textarea></label>
    <p>Check the services, booking link and service area before copying. Use actual practice photos with permission.</p>
    <h3>2. Invite honest reviews</h3>
    <p>In your Google profile, select Read Reviews, then Get more reviews, then Copy. Paste its link above, open it to check the business name, and save changes. Scan a test print before distributing. Invite all clients equally, without rewards.</p>
    <div class="vis-links"><a data-check target="_blank" rel="noopener noreferrer" hidden>Check destination</a>
    <button type="button" class="primary" data-download disabled>Download 4 × 6 review card</button></div>
    <p data-note aria-live="polite"></p>
    <label>Optional invitation<textarea rows="4" readonly data-invitation></textarea></label>
    <h3>3. Check directory entries</h3>
    <p>Match your verified phone and website across profiles. Check membership eligibility before requesting a chamber listing.</p>
    <div class="vis-links"><a href="https://businessconnect.apple.com/" target="_blank" rel="noopener">Apple Maps</a>
    <a href="https://www.bingplaces.com/" target="_blank" rel="noopener">Bing Places</a>
    <a href="https://business.fortbendchamber.com/list" target="_blank" rel="noopener">Fort Bend directory</a>
    <a href="https://business.cfbca.org/member-directory" target="_blank" rel="noopener">Central Fort Bend Chamber</a></div>
    <label>Directory correction draft<textarea readonly rows="4" data-outreach></textarea></label>`;
  form.querySelector(".editor-actions").before(panel);
  const get=name=>panel.querySelector("[data-"+name+"]");
  const input=form.elements.google_review_request_url;
  function update(){
    const business=Object.fromEntries(new FormData(form));
    get("draft").value=listingDraft(business);
    get("map").href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(business.name+" "+business.phone);
    get("outreach").value="Hello, could you check the listing for "+business.name+" in your directory? Our current phone number is "+business.phone+" and our website is https://helloenive.com/. Please let us know if you need confirmation from the practice. Thank you.";
    const url=input.value.trim();
    const valid=validGuestLink(input.name,url);
    get("check").hidden=!valid;
    if(valid)get("check").href=url;
    else get("check").removeAttribute("href");
    get("download").disabled=!valid;
    get("note").textContent=valid?"The card uses the link currently in the form.":"Enter the Google review invitation link to enable the card.";
    get("invitation").value=reviewText+(valid?"\n"+url:"");
  }
  form.addEventListener("input",update);
  update();
  get("download").onclick=async()=>{
    try{
      const svg=await reviewCard(input.value.trim());
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));
      a.download="ENIVE-review-card.svg";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch{get("note").textContent="Could not create the card. Check the short review link from Google and retry."}
  };
}
