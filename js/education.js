import {escapeHtml as esc} from "./seo-content.js";
import {reviewEdition} from "./journal-review.js";
import {topics} from "./guide-references.js";
import {advisory} from "./treatment-guide.js";
import {treatmentSlug} from "./product-images.js";

const botox = ["Botox Cosmetic · Prescribing information and medication guide","https://www.rxabbvie.com/content/dam/rxabbvie/pdf/botox-cosmetic_pi.pdf"];
const xeomin = ["DailyMed · Xeomin prescribing information","https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ccdc3aae-6e2d-4cd0-a51c-8375bfee9458"];
const fillers = ["FDA · Dermal filler risks and approved uses","https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/dermal-fillers-soft-tissue-fillers"];
const needle = ["FDA · Microneedling devices","https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/microneedling-devices"];
const laser = ["American Academy of Dermatology · Laser hair removal","https://www.aad.org/public/cosmetic/hair-removal/laser-hair-removal-faqs"];
const compound = ["FDA · Questions about compounded medications","https://www.fda.gov/drugs/human-drug-compounding/compounding-and-fda-questions-and-answers"];
const peptide = ["FDA · Safety concerns with certain compounded substances","https://www.fda.gov/drugs/human-drug-compounding/certain-bulk-drug-substances-use-compounding-may-present-significant-safety-risks"];
const articles={
  "expression-lines-and-botox":[botox,xeomin,fillers],
  "how-laser-hair-removal-works":[laser,["AAD · Shaving and hair removal options","https://www.aad.org/public/everyday-care/skin-care-basics/hair/remove-unwanted-hair"],["Mayo Clinic · Laser hair removal","https://www.mayoclinic.org/tests-procedures/laser-hair-removal/about/pac-20394555"]],
  "facial-filler-consultation":[fillers,["FDA · Filler materials and approved uses","https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/fda-approved-dermal-fillers"]],
  "microneedling-and-radiofrequency":[needle,topics.rf.source,topics.needle.source],
  "understanding-a-wellness-formula":[compound,peptide],
};
const toxinRisk="Headache or a drooping eyelid can occur. Tell your provider about any muscle or nerve condition, difficulty swallowing, previous toxin treatments and medicines. Do not receive treatment if you have an infection at the proposed injection site or an allergy to the product.";
const toxinAlert="Get emergency help immediately if you have difficulty breathing, speaking or swallowing. Symptoms can appear hours to weeks after treatment.";
const fillerRisk="Swelling and bruising can temporarily change the appearance of the area. Infection and lumps are possible. Rarely, filler can enter a blood vessel and cause tissue damage, blindness or stroke.";
const fillerAlert="Seek emergency care immediately for unusual pain, vision changes, white, gray or blue skin near the injection, or signs of stroke during or shortly after treatment.";
const prp=["American Academy of Dermatology · Platelet-rich plasma","https://www.aad.org/public/cosmetic/younger-looking/platelet-rich-plasma-secret-to-younger-skin"];
const hair=["American Academy of Dermatology · Hair loss evaluation","https://www.aad.org/public/diseases/hair-loss/treatment/diagnosis-treat"];
const fillerNotes={
  "lip-filler":["Lip filler can change fullness and the outline of the lips. The amount of early swelling varies.","Will my lips look the same after swelling settles?","The appearance immediately after treatment can change as swelling goes down. Ask when your provider will assess the result."],
  "restylane-kysse":["Restylane Kysse is a hyaluronic acid filler used to add lip volume.","Does Kysse contain a numbing medicine?","Yes. The formulation contains lidocaine. Tell your provider about previous reactions to local anesthetics.",["FDA · Restylane Kysse labeling","https://www.accessdata.fda.gov/cdrh_docs/pdf14/P140029S021C.pdf"]],
  "restylane-lyft":["Restylane Lyft with Lidocaine has uses including cheek augmentation and correction of age-related midface contour changes.","Does the exact formulation matter?","Yes. Confirm the product and intended area. Tell your clinician about any previous reaction to lidocaine.",["FDA · Restylane Lyft labeling","https://www.accessdata.fda.gov/cdrh_docs/pdf4/P040024S073c.pdf"]],
  "restylane-volyme":["For a volume consultation, identify the contour you would like to change. The exact formulation and treatment area determine what can reasonably be expected.","Is a brand name enough to confirm an approved use?","No. Ask to see the exact package and the US labeling for the proposed use before deciding."],
  versa:["The proposed area and the specific formulation matter when discussing changes in contour or fullness.","What should my Versa estimate identify?","Ask for the full product name, the proposed area and the cost for the entire plan, including any follow-up."],
  radiesse:["The change in contour and how long it lasts depend on the area and the material used.","Can all fillers be removed in the same way?","No. Some materials can be difficult or impossible to remove. Ask about the options for this specific formulation.",["FDA · Radiesse (+) labeling","https://www.accessdata.fda.gov/cdrh_docs/pdf5/P050052S129d.pdf"]],
  sculptra:["Sculptra may soften fine lines and wrinkles in the cheeks. A plan may involve several visits.","Is one appointment the full course?","In the FDA-reviewed cheek study, some participants received up to four treatments. That study does not determine your schedule.",["FDA · Sculptra cheek indication","https://www.fda.gov/medical-devices/recently-approved-devices/sculptra-p030050s039"]],
};

export function education(entry){
  const {category,item}=entry;
  if(advisory(entry)) return null;
  const id=treatmentSlug(category.slug,item.name);
  const base={faq:[],sources:[],article:"first-consultation-sugar-land"};
  if(["injectables-botox","injectables-xeomin","concierge-wellness-botox-parties"].includes(id)){
    const isXeomin=id==="injectables-xeomin";
    return {...base,article:"expression-lines-and-botox",sources:[isXeomin?xeomin:botox],
      outcome:isXeomin?"Xeomin temporarily softens selected upper facial lines. The label describes an onset typically within 2–7 days. Timing and duration vary.":"Botox Cosmetic can temporarily soften expression lines. For frown lines between the brows, the effect builds during the first week and typically lasts about 3–4 months. Other areas can differ.",
      risk:toxinRisk,urgent:toxinAlert,
      faq:[
        [isXeomin?"What is in Xeomin?":"What is in Botox Cosmetic?",isXeomin?"IncobotulinumtoxinA temporarily reduces activity in the treated muscles.":"OnabotulinumtoxinA temporarily reduces muscle activity. It works differently from a filler, which adds volume."],
        ["Can I compare Botox and Xeomin by unit price alone?","Each product has its own potency test. The units cannot be converted directly. Compare the provider’s total estimate for each plan."],
        ["Will I still be able to move my eyebrows?","Movement in treated muscles may decrease. Show your provider which expressions you want to keep. A specific degree of movement cannot be guaranteed."],
      ]};
  }
  const product=id.slice("injectables-".length);
  const filler=category.slug==="injectables" && Object.hasOwn(fillerNotes,product) && fillerNotes[product];
  if(filler) {
    const [outcome,q,a,source]=filler;
    return {...base,article:"facial-filler-consultation",sources:source?[fillers,source]:[fillers],outcome,risk:fillerRisk,urgent:fillerAlert,
      faq:[[q,a],["How long will the change last?","Many fillers are absorbed over time. The material, treatment area and individual response affect duration. Ask for an estimate specific to the proposed product."]]};
  }
  if(["medical-aesthetics-prp-hair-restoration","injectables-prp-prf-treatments"].includes(id)){
    const scalp=id.includes("hair");
    return {...base,article:"reading-before-and-after-photos",sources:scalp?[hair,prp]:[prp],
      outcome:scalp?"PRP may help some people with hair loss. The cause of thinning matters, and the plan can include repeated visits. Ask how progress will be measured over time.":"Platelet-rich plasma (PRP) uses a portion of your blood. Evidence for facial rejuvenation is limited. Ask which preparation is proposed and what evidence applies to that particular use.",
      risk:"Bruising, swelling or discomfort can occur. Ask how blood is collected, identified and kept sterile to prevent infection.",
      faq:[scalp?["How can we track hair changes?","Ask to compare images with the same parting, lighting and camera angle. Agree on a review date before committing to a series."]:["Can I apply PRP research to PRF?","Ask for evidence specific to the proposed preparation and goal. PRP studies alone cannot establish what to expect from platelet-rich fibrin (PRF)."]]};
  }
  if(["injectables-profhilo","injectables-skin-boosters"].includes(id))return {...base,
    outcome:"Ask what change in texture or appearance is realistic for the exact product. A menu listing alone does not confirm an approved use or expected duration.",
    risk:"Before any injection, confirm the ingredients, US regulatory status and proposed treatment area. Review allergies, infection risk and how complications would be handled.",
    faq:[["Which product will be used for "+item.name+"?","Ask to see the original packaging, manufacturer and patient information for the proposed use before deciding."]]};
  if(id==="medical-aesthetics-signature-facial")return {...base,article:"reading-before-and-after-photos",
    outcome:"Describe whether your priority is comfort, texture or appearance. Ask which steps are included and how soon any visible change could be assessed.",
    risk:"Share any sensitivities, recent procedures and products that have irritated your skin. Confirm which steps can be adjusted or skipped.",
    faq:[["Can I bring my skincare products?","Bring a list or photos of the ingredient labels. Ask how each step of the facial fits into your home routine."]]};
  if(id==="medical-aesthetics-rf-add-on")return {...base,article:"microneedling-and-radiofrequency",sources:[topics.rf.source],
    outcome:"RF means radiofrequency. Ask which device is being added, whether it uses needles and what benefit is expected beyond the original service.",
    risk:"The FDA has reported serious injuries with certain RF microneedling uses. Confirm whether the proposed device uses this technique and discuss its specific risks.",
    faq:[["Is every RF treatment microneedling?","The RF label alone does not tell you whether needles are involved. Ask for the device name and how it delivers energy."]]};
  if(["medical-aesthetics-rf-microneedling","medical-aesthetics-microneedling","medical-aesthetics-vampire-facial"].includes(id)){
    const rf=id.includes("-rf-");
    return {...base,article:"microneedling-and-radiofrequency",sources:rf?[needle,topics.rf.source]:[needle,topics.needle.source,...(id.includes("vampire")?[prp]:[])],
      outcome:"Certain devices can improve the appearance of facial acne scars or wrinkles. Changes can take weeks to months, and more than one session may be needed. Confirm the specific device and purpose.",
      risk:"Redness, bleeding, peeling, pigment changes and infection are possible."+ (rf?" The FDA has received reports of burns, scarring, fat loss and nerve damage with some RF microneedling uses.":""),
      faq:[[rf?"Does RF add anything besides needles?":"What should I check about the device?",rf?"RF devices deliver energy through the needles to heat tissue. Ask why heat is being proposed for your particular concern.":"The steps vary. Ask whether a device will be used and whether the provider opens a new sterile cartridge for each session."],
        ["What about adding PRP or a serum?","The FDA has not cleared microneedling devices to deliver blood products, cosmetics or drugs into the skin. Ask about the evidence and risks of each proposed step."]]};
  }
  if(category.slug==="laser-hair-removal")return {...base,article:"laser-hair-removal-area-guide",sources:[laser],
    outcome:"Hair reduction usually takes multiple sessions. Hair can grow back finer or less densely, and maintenance visits may be needed.",
    risk:"Redness and swelling are common early effects. Burns, blisters, scars and changes in skin color are possible. Discuss recent tanning and the provider’s experience with your skin tone.",
    faq:[["Will all the hair disappear after one session?","No. Hair grows in cycles. The American Academy of Dermatology describes a typical course of two to six treatments. The number varies by area, hair and skin."],
      ["Does this price cover a series?","Confirm the area boundaries and whether the quote covers one visit or a package before comparing totals."]]};
  if(category.slug==="peptide-therapy" || category.slug==="iv-hydration" || id==="concierge-wellness-mobile-iv-hydration"){
    const iv=category.slug!=="peptide-therapy";
    return {...base,article:"understanding-a-wellness-formula",sources:iv?[compound]:[compound,peptide],
      outcome:"A menu name alone cannot establish the benefits you might see. Ask for the ingredients, formulation and evidence for your specific goal.",
      risk:"Review medicines, supplements and allergies privately with your clinician. If a product is compounded, FDA does not review it for safety, quality or effectiveness before marketing. Contamination or incorrect strength can cause harm.",
      faq:[["What should I check about "+item.name+"?",iv?"Ask for the full ingredient list and amounts, including optional additions. Ask how the team monitors you and responds to a reaction.":"Ask which exact preparation is proposed, who supplies it and whether its intended use has FDA approval. Research on one formulation may not apply to another."]]};
  }
  if(id==="medical-weight-loss-tirzepatide")return {...base,article:"understanding-a-wellness-formula",
    outcome:"Weight change varies. Ask when progress and tolerability will be reviewed alongside nutrition and physical activity.",
    risk:"Nausea, diarrhea and vomiting can occur. Zepbound should not be used with a personal or family history of medullary thyroid cancer or if you have multiple endocrine neoplasia type 2 (MEN 2).",
    faq:[["Is every tirzepatide preparation FDA-approved?","No. Approval applies to specific products and uses. Confirm the brand, source and prescribing information." ]],sources:[compound]};
  if(category.slug==="concierge-wellness")return {...base,article:"planning-a-concierge-visit",
    outcome:"Confirm the visit location, service, staffing and arrangements for private consultations. Each participant needs an individual plan.",
    risk:"Ask how the team will assess suitability, maintain privacy and respond to an emergency at your location. Some services may require a clinical setting.",
    faq:[["What should I confirm for "+item.name+"?","Ask about travel fees, minimums and what happens if a participant decides against a service after a private consultation."]]};
  if(category.slug==="consultations")return {...base,outcome:"Use the visit to clarify your goals, compare options and ask for a written estimate. You can take time to decide.",
    risk:"Bring a list of medicines, allergies and previous treatments to discuss privately. Ask which options might be unsuitable and why.",
    faq:[["How do I prepare if I am unsure what to book?","Start with the concern that brought you here. Bring one example of a change you would welcome and one thing you want to preserve."]]};
  if(id.includes("facial") || id.includes("hair-restoration"))return {...base,article:"reading-before-and-after-photos"};
  return base;
}

export function sourcesHTML(sources){
  if(!sources?.length) return "";
  return `<div class="reading-sources">${sources.map(([label,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} <enive-arrow out aria-hidden=true></enive-arrow></a>`).join("")}</div>`;
}

export function articleSources(slug){
  return Object.hasOwn(articles,slug) ? articles[slug] : null;
}
export function articleBody(post, lesson={}){
  const sources=articleSources(post.slug);
  const copy=String(post.body||"").split(/\r?\n\s*\r?\n/).map(block=>{
    const text=block.trim();
    if(text.startsWith("> ")) return `<blockquote>${esc(text.slice(2))}</blockquote>`;
    if(text.startsWith("## ")) return `<h2>${esc(text.slice(3))}</h2>`;
    return `<p>${esc(text).replaceAll("\n","<br>")}</p>`;
  }).join("");
  const split=copy.indexOf("<h2>");
  const illustrated=lesson.figure ? (split>0 ? copy.slice(0,split)+lesson.figure+copy.slice(split) : copy+lesson.figure) : copy;
  return (lesson.intro||"")+illustrated+(lesson.end||"")+(sources?`<aside class="article-sources"><h2>Sources and further reading</h2>${sourcesHTML(sources)}<p>General education only. Your clinician can discuss your individual circumstances.</p></aside>`:"");
}

export function journalStory(post, image, booking, lesson={}) {
  const minutes = Math.max(1, Math.ceil((String(post.body || "").trim().split(/\s+/).length + (lesson.words||0)) / 200));
  const author = post.author_name || post.providers?.name;
  const category = post.category || post.blog_categories?.name || "The journal";
  const date = post.published_at && new Date(post.published_at.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/, "$1T$2Z"));
  const published = date && Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("en-US", { dateStyle:"long", timeZone:"America/Chicago" }).format(date) : "";
  const reviewed = post.review_stamp?.startsWith(reviewEdition+"-") && post.reviewer_name && post.reviewer_credentials && post.reviewed_on;
  const reviewDate = reviewed && new Intl.DateTimeFormat("en-US",{dateStyle:"long",timeZone:"UTC"}).format(new Date(post.reviewed_on));
  return `<header class="story-cover">
    <div class="story-copy">
      <a class="story-back" href="/pages/blog.html"><enive-arrow back aria-hidden=true></enive-arrow> &nbsp; ENIVÈ Journal</a>
      <p class="eyebrow">${esc(category)}</p>
      <h1>${esc(post.title)}</h1>
      ${post.excerpt ? `<p class="story-deck">${esc(post.excerpt)}</p>` : ""}
      <p class="story-meta">${author ? "By "+esc(author)+" · " : ""}${published ? "Published "+published+" · " : post.preview ? "Preview · " : ""}${minutes} min read</p>
      ${reviewed ? `<p class="story-review">Medically reviewed by ${esc(post.reviewer_name)}, ${esc(post.reviewer_credentials)}<br>Reviewed ${reviewDate}</p>` : ""}
    </div>
    ${image ? `<img src="${esc(image)}" alt="" fetchpriority="high">` : ""}
  </header>
  <article class="story-text blog-post-body">${articleBody(post,lesson)}
    ${post.related?`<a class="ev-link" href="${post.related.service?'/pages/services/'+esc(post.related.service)+'.html':'/treatments/'+esc(post.related.slug)}">Explore ${esc(post.related.name)} <enive-arrow next aria-hidden=true></enive-arrow></a>`:""}
    <footer class="story-end"><a href="/pages/blog.html">More from the journal</a><a href="${esc(booking)}" data-book target="_blank" rel="noopener noreferrer">Book a consultation <enive-arrow out aria-hidden=true></enive-arrow></a></footer>
  </article>`;
}
