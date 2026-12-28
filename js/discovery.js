import {visitGuides} from "./visit-guides.js";
import {education,sourcesHTML} from "./education.js";
import { advisory, treatmentGuide, guideQuestions } from "./treatment-guide.js";
import { productImage, servicePhotos, treatmentSlug, treatmentUrl } from "./product-images.js";
import { escapeHtml as esc } from "./seo-content.js";
import { BOOKING_URL } from "./content.js";

const goals = {
  "Expression lines": /^(botox|xeomin) injectables/i,
  "Facial volume": /filler|restylane|versa|sculptra|radiesse/i,
  "Skin texture": /facial|microneedling|skin boosters/i,
  "Hair removal": /laser-hair-removal/,
  "Weight management": /medical-weight-loss/,
  "Hydration": /iv-hydration|mobile iv/i,
  "At home": /concierge-wellness/,
};
const consultationPrompts = {
  "iv-hydration-myers-cocktail": "Which vitamins and minerals are in your version of the Myers’ Cocktail, and why those amounts?",
  "iv-hydration-ignite": "What distinguishes Ignite from Energy + Metabolism, and is there evidence for either option for my goal?",
  "iv-hydration-glow": "What does ‘glow’ mean in this context, and how would we know whether the infusion made a difference?",
  "iv-hydration-shield": "What evidence supports the proposed ingredients, and what limitations should I know about?",
  "iv-hydration-refuel": "What would an infusion add in my situation compared with drinking fluids?",
  "iv-hydration-detoxify": "What is this infusion intended to address, and how would you measure that?",
  "iv-hydration-energy-metabolism": "If I’m concerned about fatigue, what would you want to understand before considering an infusion?",
  "iv-hydration-vitamin-add-ons": "Does this overlap with any ingredients already in the infusion or in my supplements?",
  "concierge-wellness-corporate-wellness": "How can we schedule visits around shifts and keep employee consultations private?",
  "concierge-wellness-botox-parties": "How does each guest get a private assessment and time to decide without group pressure?",
  "concierge-wellness-private-wellness-events": "How do guest numbers affect the schedule, staffing and minimum fee?",
  "concierge-wellness-mobile-iv-hydration": "What setup is needed at home, and how is each person monitored during the visit?",
  "peptide-therapy-glow-peptide": "What exactly is in this formulation, and has that combination been studied for my goal?",
  "peptide-therapy-cjc-1295-ipamorelin": "What is known about these compounds together, and what safety questions remain open?",
  "medical-aesthetics-prp-hair-restoration": "How do you evaluate the cause of hair changes and decide whether PRP is worth considering?",
  "medical-aesthetics-vampire-facial": "What does the name mean here? Which steps, products and devices would be used?",
  "injectables-prp-prf-treatments": "How do PRP and PRF differ, and what evidence is available for the area I have in mind?",
};

const prompts = {
  "injectables-restylane-kysse":"How would you assess my lip border, fullness and smile before discussing Kysse?",
  "injectables-restylane-lyft":"For the area I have in mind, which uses of Lyft are supported by the product labeling?",
  "injectables-sculptra":"What change would you look for before planning another Sculptra visit?",
  "medical-aesthetics-prp-hair-restoration":"How would you identify the reason for my hair loss and track a response over time?",
  "medical-weight-loss-tirzepatide":"Which formulation are we discussing, and how would you monitor tolerance and progress?",
  "laser-hair-removal-bikini-underarms":"How do you assess hair pigment, skin tone and recent tanning for each area?",
  "concierge-wellness-mobile-iv-hydration":"What needs to be checked before a home IV visit can be confirmed?",
  "injectables-botox": "Which movements would you assess before suggesting a unit count? How much expression could I keep?",
  "injectables-xeomin": "How would you plan treatment around the way my face moves, and what would a follow-up involve?",
  "injectables-lip-filler": "How would you approach lip shape, definition and volume separately? What changes could I see as swelling settles?",
  "medical-aesthetics-signature-facial": "Which steps would you adjust for my current routine and the products my skin tolerates?",
  "medical-aesthetics-microneedling": "How would you assess my skin texture and history of pigment changes before we decide?",
  "medical-aesthetics-rf-microneedling": "What additional risks come with radiofrequency, and what alternatives would you consider for my goals?",
};
const planning = {
  "injectables-restylane-kysse":"Bring the name and date of any previous lip filler. Ask how the clinician distinguishes early swelling from the shape you will assess later.",
  "injectables-restylane-lyft":"Point out the precise contour you want to discuss. Ask whether this product is appropriate for that site and how alternatives would differ.",
  "injectables-sculptra":"Ask for the proposed number of visits, the price of each and the point when you would reassess the plan together.",
  "medical-aesthetics-prp-hair-restoration":"Make a timeline of when you noticed thinning. Bring previous evaluations and photographs taken with a similar part and lighting.",
  "medical-weight-loss-tirzepatide":"Bring your medication list and previous weight-management history. Ask about alternatives, follow-up costs and who to contact with side effects.",
  "laser-hair-removal-bikini-underarms":"Confirm exactly where coverage ends and whether both underarms are included. Ask about privacy and preparation before the appointment.",
  "concierge-wellness-mobile-iv-hydration":"Confirm your Greater Houston neighborhood, access and private space. Ask who will assess you, what the proposed formula contains and whether travel fees apply.",
  "injectables-botox": "Choose one expression you want to keep and one line you want to discuss. Bring those examples to your appointment so you can talk through the tradeoffs. Ask for a written estimate showing the proposed units per area and the total cost.",
  "injectables-xeomin": "If you have tried another injectable, bring its name, the date and what you liked or disliked. Ask your provider to explain the plan for Xeomin specifically, including what each line on the estimate covers.",
  "injectables-lip-filler": "Think about the difference between the outline of your lips, their fullness and how they look when you smile. A photo of yourself that you like can help you explain your priorities. Ask how the syringe price translates to your full visit.",
  "medical-aesthetics-signature-facial": "Make a quick list of the products you use in the morning and at night. Share any steps you prefer to skip and what has felt uncomfortable at past facials. Ask which steps are included in the starting price.",
  "medical-aesthetics-microneedling": "Bring an example of the texture you want to discuss and any dates when you need to be camera-ready. Ask about the difference between a single appointment and a series, including the time and cost involved.",
  "medical-aesthetics-rf-microneedling": "If you are comparing standard and RF microneedling, ask to see both plans side by side. Include the device, who performs the procedure, recovery, potential complications and the total price for each option.",
};
const questions = {
  injectables: "Why would you consider this product for the area I have in mind? What would a conservative first visit cost?",
  "medical-aesthetics": "How does this fit with my skincare routine, and how much recovery time should I plan for?",
  "laser-hair-removal": "Which areas are included in this price? How do you evaluate my hair and skin before planning a series?",
  "medical-weight-loss": "What is the approval status of this option, what alternatives exist and how would follow-up be handled?",
  "peptide-therapy": "What evidence and regulatory information are available for my intended use? What remains unknown?",
  "iv-hydration": "Which ingredients are included, what would you check first and what alternatives should I consider?",
  "concierge-wellness": "Is my address in your service area? How much privacy and space will each person need?",
  consultations: "Which options fit my priorities, and what would it look like to wait?",
};

export function entries(categories) {
  return categories.flatMap(category => {
    const items = category.services ?? category.items.map(([name, price_label]) => ({
      name, price_label, slug: treatmentSlug(category.slug,name),
    }));
    return items.filter(p => /^[a-z0-9-]+$/.test(p.slug)).map(item => ({item, category}));
  });
}

export function matches({item, category}, goal, query) {
  const text = [item.name, category.slug, category.name].join(" ");
  const words = query.toLowerCase().trim().split(/\s+/);
  return (!goal || goals[goal].test(text)) && words.every(word =>
    text.toLowerCase().includes(word) || (word.endsWith("s") && word.length > 3 && text.toLowerCase().includes(word.slice(0,-1)))
  );
}

export function listedAmount(price) {
  const match = price?.match(/^(?:from\s+)?\$([\d,]+(?:\.\d+)?)$/i);
  return match ? Number(match[1].replaceAll(",","")) : null;
}

export function filterVisits(options, category, rate) {
  return options.filter(({item,category:c})=>{
    if (category && c.slug!==category) return false;
    if (!rate) return true;
    if (advisory({item,category:c})) return false;
    const price=item.price_label || "";
    if (rate==="variable") return listedAmount(price)===null && !/complimentary/i.test(price);
    const amount=listedAmount(price);
    return amount!==null && amount<=Number(rate);
  });
}

export function finder(catalog) {
  const input = document.querySelector("#ev-query");
  if (!input) return;
  const options = entries(catalog);
  const controls = document.querySelector("#ev-goals");
  let goal = "", limit = 5;
  controls.innerHTML = ["", ...Object.keys(goals)].map(g => `<button type="button" data-goal="${g}" aria-pressed="${!g}">${g || "All"}</button>`).join("");
  const results = document.querySelector("#ev-results");
  const more = document.createElement("button");
  more.type = "button";
  more.className = "ev-link";
  results.after(more);
  controls.insertAdjacentHTML("afterend",`<details class="visit-filter"><summary>Plan my consultation</summary>
    <label>What would you like help with?<select><option value="">I’m exploring</option>
      <option value="first">Preparing for a first visit</option>
      <option value="compare">Comparing treatments</option>
      <option value="cost">Understanding the total cost</option>
      <option value="schedule">Planning around an event</option>
    </select></label>
    <label>Choose a service<select><option value="">All services</option>${catalog.map(c=>`<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join("")}</select></label>
    <label>Listed price<select><option value="">Any price</option><option value="150">Up to $150</option><option value="350">Up to $350</option><option value="650">Up to $650</option><option value="variable">By unit, syringe or quote</option></select></label>
    <p>Use the goals above to narrow your list. Price limits include starting rates and exclude per-unit and per-syringe prices. Ask for the full cost at your consultation.</p>
    <div aria-live="polite"></div>
    <a class="ev-link" href="/pages/services/consultations.html">Plan a first visit <enive-arrow out aria-hidden=true></enive-arrow></a>
  </details>`);
  const panel=controls.nextElementSibling;
  const [priority,service,rate]=panel.querySelectorAll("select");
  priority.onchange=service.onchange=rate.onchange=()=>{limit=5;show()};
  let expanded = false;
  function show() {
    const list = filterVisits(options.filter(entry => matches(entry, goal, input.value)),service.value,rate.value);
    const first=list.find(e=>!advisory(e));
    const guidance={
      first:"Bring one goal and a question about what you’d like to keep unchanged. A first consultation is a good place to start.",
      compare:"Save two options, then use Compare to see their prices and the questions to ask about each plan.",
      cost:"Ask for an itemized estimate covering quantities, optional steps and follow-up visits before deciding.",
      schedule:"Bring the date of your event. Ask what recovery could involve and whether it makes sense to wait.",
    };
    const candidates=list.filter(e=>!advisory(e));
    const prompt=candidates.length && (goal || service.value || input.value)
      ? "Consider asking “"+(candidates.length===1 ? visitNotes(first).question || questions.consultations : questions[first.category.slug] || questions.consultations)+"”" : "";
    panel.querySelector("div").textContent=[guidance[priority.value],prompt].filter(Boolean).join(" ");
    document.querySelector("#ev-count").textContent = list.length ? `${list.length} option${list.length === 1 ? "" : "s"}` : "No matches. Try another word or clear your filters.";
    results.innerHTML = list.slice(0,limit).map(({item,category}) => `<a href="${treatmentUrl(item.slug)}"><span><small>${esc(category.name)}</small>${esc(item.name)}</span><span>${esc(advisory({item,category}) ? "Information only" : item.price_label || "Consultation")} <enive-arrow out aria-hidden=true></enive-arrow></span></a>`).join("");
    more.hidden = list.length <= limit && !goal && !input.value && !priority.value && !service.value && !rate.value && limit === 5;
    expanded = list.length <= limit;
    more.innerHTML = !expanded ? "Show all matches <enive-arrow down aria-hidden=true></enive-arrow>" : "Reset finder <enive-arrow up aria-hidden=true></enive-arrow>";
  }
  controls.onclick = e => {
    if (!e.target.matches("button")) return;
    goal = e.target.dataset.goal;
    for (const b of controls.children) b.setAttribute("aria-pressed", String(b === e.target));
    limit = 5;
    show();
  };
  input.oninput = () => { limit = 5; show(); };
  more.onclick = () => {
    if (expanded) {
      input.value = priority.value = service.value = rate.value = "";
      controls.firstElementChild.click();
      input.focus();
    } else {
      limit = options.length;
      show();
      results.children[5]?.focus();
    }
  };
  show();
}

export function visitNotes({item, category}) {
  return {
    question: visitGuides[item.slug]?.question || prompts[item.slug] || consultationPrompts[item.slug] || questions[category.slug],
    planning: visitGuides[item.slug]?.prep || planning[item.slug],
  };
}

export function treatmentAnswers({item,category}) {
  const {question,planning}=visitNotes({item,category});
  const guide=treatmentGuide({item,category},planning);
  if(guide.warning) return {guide,question,answers:[]};
  const learn=education({item,category});
  const extra=(learn?.faq||[]).filter(([q])=>!guide.rows.some(r=>r.question===q))
    .map(([question,answer])=>({question,answer}));
  const answers=[...extra,...guide.rows];
  // Keep a custom pricing answer exactly as entered by the practice.
  const priceQuestion=guideQuestions[3];
  if(indexable({item,category}) && !item.faq?.some?.(f=>f.question===priceQuestion && f.answer)){
    const fee=answers.find(f=>f.question===priceQuestion);
    const name=visitGuides[item.slug]?.name || (item.slug==="laser-hair-removal-bikini-underarms" ? "Bikini and underarm laser hair removal" : item.name);
    const mobile=category.slug==="concierge-wellness";
    const location=mobile?"Greater Houston":"Sugar Land";
    const price=item.price_label?.trim();
    const rate=price?.replace(/\s*\/\s*(unit|syringe)$/i," per $1").replace(/^From /,"from ");
    const cost=!price || /^consultation( required)?$/i.test(price)
      ? "ENIVÈ confirms pricing during a consultation."
      : /^custom quote$/i.test(price) ? "ENIVÈ prepares a custom quote based on your location and visit details."
      : "ENIVÈ lists "+name+(rate.startsWith("from ")?" ":" at ")+rate+".";
    const explanation=fee.answer.replace(/^(The rate is per unit|The listed rate is per syringe|This is a starting price|The treatment price depends on your plan)\. /,"");
    const other=answers.filter(f=>f!==fee);
    return {guide,question,learn,answers:[{question:"How much is "+name+" in "+location+"?",answer:cost+" "+explanation},...other]};
  }
  return {guide,question,learn,answers};
}

export function treatmentPage({item, category}, booking = BOOKING_URL, article = null, content=treatmentAnswers({item,category})) {
  const {learn,question,answers,guide:{intro,source,warning}}=content;
  const photo = productImage(category.slug,item.name,item.image_path);
  const illustrative = !item.image_path && (servicePhotos.has(treatmentSlug(category.slug,item.name)) || category.slug==="consultations");
  const path = photo || category.hero_image_path;
  const image = !path ? "/assets/images/ritual-editorial.webp" : path.startsWith("/") ? path : "/media/service-images/" + path.split("/").map(encodeURIComponent).join("/");
  const options = entries([category]).filter(entry => !advisory(entry));
  const benefits = !warning && Array.isArray(item.benefits) && item.description !== category.description ? item.benefits : [];
  return `<section class="ev-detail ev-space" data-treatment-slug="${esc(item.slug)}"><div>
    <a class="ev-link" href="/pages/services/${esc(category.slug)}.html"><enive-arrow back aria-hidden=true></enive-arrow> ${esc(category.name)}</a>
    <h1>${esc(item.name)}</h1>${warning ? '<p class="ev-label">Information only</p>' : ""}
    <p>${esc(intro || "")}</p>
    ${source ? `<a class="ev-link guide-source" href="${esc(source[1])}" target="_blank" rel="noopener">${esc(source[0])} <enive-arrow out aria-hidden=true></enive-arrow></a>` : ""}
    ${benefits.length ? `<ul>${benefits.map(b=>`<li>${esc(b)}</li>`).join("")}</ul>` : ""}
    ${warning ? '<div class="ev-actions"><a class="ev-link" href="/pages/contact.html">Ask about alternatives <enive-arrow next aria-hidden=true></enive-arrow></a></div>' : `<dl><dt>Price</dt><dd>${esc(item.price_label || "Consultation")}</dd>
    ${item.duration_minutes ? `<dt>Visit length</dt><dd>${Number(item.duration_minutes)} min</dd>` : ""}
    <dt>Location</dt><dd>${category.slug === "concierge-wellness" ? '<a href="/pages/services/concierge-wellness.html">Greater Houston</a>' : '<a href="/pages/contact.html">Sugar Land, TX</a>'}</dd></dl>
    <a class="ev-button" data-book href="${esc(booking)}">Book a consultation <enive-arrow out aria-hidden=true></enive-arrow></a>
    ${booking===BOOKING_URL ? '<p class="booking-hint">Choose In Person or Virtual, then Consultation. Continue to the summary to finish booking.</p>' : ''}`}</div>
    <img width="640" height="760" src="${esc(image)}" alt="${photo && !illustrative ? esc(item.name) : ""}"${photo ? ` class="product-photo${illustrative ? " service-photo" : ""}"` : ""}></section>
    ${learn?.outcome ? `<section class="care-education ev-space" aria-label="Outcomes and safety">
      <div><h2>What to expect</h2><p>${esc(learn.outcome)}</p></div>
      <div><h2>Safety considerations</h2><p>${esc(learn.risk)}</p>
      ${learn.urgent ? `<p class="care-urgent"><strong>When to get help</strong> ${esc(learn.urgent)}</p>` : ""}</div>
      ${sourcesHTML(learn.sources)}
    </section>` : ""}
    ${warning ? "" : `<section class="ev-notes ev-space guide-notes">
      <div><p class="ev-label">Your visit</p><h2>Planning ahead</h2>
      <p class="guide-prompt">“${esc(question || questions.consultations)}”</p>
      <small>A question to bring to your consultation</small></div>
      <div>${answers.map((f,i)=>`<details id="visit-answer-${i+1}"><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join("")}
      ${options.length > 1 ? `<details><summary>Compare ${esc(category.name.toLowerCase())} prices</summary>
        <ul>${options.map(({item:p})=>`<li>${p.slug===item.slug ? `<strong>${esc(p.name)}</strong>` : `<a href="${treatmentUrl(p.slug)}">${esc(p.name)} <enive-arrow out aria-hidden=true></enive-arrow></a>`}
        <span>${esc(p.price_label || "Consultation")}${p.duration_minutes ? ` · ${Number(p.duration_minutes)} min` : ""}</span></li>`).join("")}</ul>
      </details>` : ""}
      <div class="ev-actions"><a class="ev-link" href="/#discover">All treatments <enive-arrow next aria-hidden=true></enive-arrow></a></div></div>
    </section>`}
    ${article && article.slug===learn?.article ? `<aside class="ev-space care-reading">
      <a href="/blog/${encodeURIComponent(article.slug)}">
      ${article.featured_image_path?.startsWith("/") ? `<img src="${esc(article.featured_image_path)}" width="480" height="320" loading="lazy" alt="">` : ""}
      <div><span class="ev-label">Related reading</span><h2>${esc(article.title)}</h2>
      <span class="ev-link">Read the article <enive-arrow out aria-hidden=true></enive-arrow></span></div></a>
    </aside>` : ""}`;

}

export function indexable({item,category}) {
  return !advisory({item,category}) && Boolean(visitGuides[item.slug]?.intro || prompts[item.slug] || (item.description?.length > 140 && item.description !== category.description));
}
