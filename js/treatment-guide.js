import {visitGuides} from "./visit-guides.js";
import { topics } from "./guide-references.js";
import { productKey, productPhotos, servicePhotos, treatmentSlug } from "./product-images.js";

const alerts = {
  "medical-weight-loss-retatrutide": {
    summary: "Retatrutide is investigational. The FDA says it is not part of any FDA-approved drug and cannot be compounded under federal law. Ask a licensed provider about approved alternatives.",
    source: ["FDA · Unapproved weight loss drugs", "https://www.fda.gov/drugs/drug-alerts-and-statements/fdas-concerns-unapproved-glp-1-drugs-used-weight-loss"],
  },
  "medical-aesthetics-exosome-add-on": {
    summary: "The FDA has not approved any exosome products. Ask a licensed provider about alternatives for your skin concerns.",
    source: ["FDA · Exosome products", "https://www.fda.gov/vaccines-blood-biologics/consumers-biologics/consumer-alert-regenerative-medicine-products-including-stem-cells-and-exosomes"],
  },
};

export function advisory({item, category}) {
  return alerts[item.slug] || alerts[treatmentSlug(category.slug, item.name)];
}

export const guideQuestions = [
  "How should I prepare?",
  "What should I discuss before deciding?",
  "What about recovery and follow-up?",
  "How is the price calculated?",
];

const planning = {
  consultations: [
    "Bring your top priority, budget and any dates you’re planning around. It’s fine to arrive without a treatment in mind.",
    "Compare likely outcomes, risks and the option of waiting. Ask which parts of the plan are optional.",
    "Ask for a timeline you can take home, including any time off and when you would review progress.",
  ],
  injectables: [
    "Bring the names and dates of previous treatments and a list of medicines and allergies. Mention upcoming events when scheduling.",
    "Ask which product would be used, where it would be placed and why. Discuss the risks for that area and what a more conservative plan would look like.",
    "Ask when to expect changes and when to assess the result. Before leaving, get written aftercare instructions and a contact for urgent concerns.",
  ],
  "medical-aesthetics": [
    "List your skincare products, recent procedures and previous skin reactions. Ask for preparation instructions before changing your routine.",
    "Review each step, including any devices or add-ons. Ask about irritation, changes in skin color and the provider’s experience with your skin type.",
    "Ask when you can resume makeup, exercise and your usual skincare. Plan around important dates and get instructions for unexpected reactions.",
  ],
  "laser-hair-removal": [
    "Identify the exact areas you’d like treated. Tell your provider about recent sun exposure and hair removal methods so they can explain how to prepare.",
    "Ask how your skin tone and hair color affect the plan, which device would be used and how the provider addresses the risk of burns or pigment changes.",
    "Discuss sun protection, care between sessions and when to check progress before scheduling more visits.",
  ],
  "iv-hydration": [
    "Bring a medication and supplement list. Ask for the specific ingredients and amounts in the proposed infusion.",
    "Review your health history privately with the clinician. Ask about evidence for your goal, possible reactions, monitoring and alternatives such as oral hydration.",
    "Confirm how much time to allow for observation, which symptoms need attention and who to call after leaving.",
  ],
  "medical-weight-loss": [
    "Bring a medication list and a brief history of what you’ve tried. Include your goals and any concerns about ongoing costs.",
    "Ask about the exact prescription, its source, approved uses, possible side effects and other approaches to care.",
    "Discuss how progress and side effects would be monitored, when to check in and what happens if your plan changes.",
  ],
  "peptide-therapy": [
    "Write down your goal and bring a list of medicines and supplements. Ask for the exact formulation and its source.",
    "Ask whether this specific formulation is FDA-approved for your intended use. Discuss the evidence, known risks, gaps in safety data and alternatives.",
    "Ask how your provider would evaluate progress, what concerns require immediate attention and when the plan would be reconsidered.",
  ],
  "concierge-wellness": [
    "Confirm your neighborhood, preferred date, number of guests and access to a private space. Check the setup requirements before reserving.",
    "Ask who will visit, how each person’s eligibility and privacy are handled and what support is available on site.",
    "Confirm how each guest will receive individual instructions and who can help after the provider leaves.",
  ],
};

function pricing(price = "") {
  if (/unit/i.test(price)) return "The rate is per unit. Ask for a breakdown by area and a total based on the proposed number of units.";
  if (/syringe/i.test(price)) return "The listed rate is per syringe. Confirm the product, number of syringes and total for your plan.";
  if (/complimentary/i.test(price)) return "The consultation is complimentary. Ask for a separate estimate before choosing any treatment.";
  if (/quote/i.test(price)) return "Request an itemized quote covering travel, minimums and the cost per guest.";
  if (!price || /consultation/i.test(price)) return "The treatment price depends on your plan. Ask for a written estimate that includes follow-up costs.";
  return (/^from/i.test(price) ? "This is a starting price. " : "") + "Confirm what the fee covers and whether additional visits, products or add-ons are billed separately.";
}

export function treatmentGuide(entry, note) {
  const {item, category} = entry;
  const warning = advisory(entry);
  if (warning) return {warning, intro: warning.summary, source: warning.source, rows: []};
  const key = treatmentSlug(category.slug, item.name);
  const topic = key === "medical-weight-loss-tirzepatide" ? {
    summary: "Tirzepatide is the active ingredient in Zepbound, a prescription injection approved for chronic weight management in eligible adults. Ask which product is being discussed and how it fits into a longer-term care plan.",
    source: ["FDA · Zepbound and weight management", "https://www.fda.gov/news-events/press-announcements/fda-approves-new-medication-chronic-weight-management"],
  } : category.slug === "laser-hair-removal" ? topics.laser :
    /^(injectables-botox|injectables-xeomin)$/.test(key) ? topics.toxin :
    /^injectables-(lip-filler|restylane-|versa)/.test(key) ? topics.filler :
    key === "medical-aesthetics-microneedling" ? topics.needle :
    key === "medical-aesthetics-rf-microneedling" ? topics.rf : null;
  const hint = servicePhotos.get(key) || productPhotos.get(productKey(item.name));
  const custom = item.description && item.description !== category.description;
  const guide = visitGuides[item.slug];
  const intro = custom ? item.description : guide?.intro || topic?.summary || hint || item.short_description || category.intro;
  const answers = [...(planning[category.slug] || planning.consultations), pricing(item.price_label)];
  const prep = note || hint;
  if (prep && prep !== intro) answers[0] = note || [prep, answers[0]].join(" ");
  const faq = Array.isArray(item.faq) ? item.faq.filter(f=>f?.question && f.answer) : [];
  const rows = guideQuestions.map((question,i)=>faq.find(f=>f.question===question) || {question, answer:answers[i]});
  if (guide && !faq.some(f=>f.question===guide.faq[0])) rows.push({question:guide.faq[0],answer:guide.faq[1]});
  const education = {
    injectables: "Ask to see the exact product name on the estimate. Compare the intended area, the amount proposed, the expected change and what the provider would do if the outcome differs from your goal.",
    "medical-aesthetics": "Separate the main procedure from optional steps. Ask for the name of each device or product, its purpose and how it changes the cost and recovery plan.",
    "laser-hair-removal": "Compare the exact boundaries of each area. Ask whether the quote includes both sides, how visits are counted and whether later touch-ups have a separate fee.",
    "iv-hydration": "Start with the ingredient list. Compare the amount of each ingredient, the reason for including it and the evidence for that purpose. Check for overlap with any supplements you already take.",
    "medical-weight-loss": "Compare the medication, appointment and monitoring costs separately. Ask how long the estimate covers and what support is available if your circumstances change.",
    "peptide-therapy": "Ask for the ingredient names, formulation, route and source. Ask whether the evidence is from research in people using the same formulation for the same goal.",
    "concierge-wellness": "Compare the price for your group with a studio visit. Include travel, setup, minimum guest counts, privacy arrangements and any cancellation terms.",
    consultations: "Bring two options you are curious about. Compare the likely benefit, uncertainty, time commitment and total cost with the option of waiting.",
  };
  if(education[category.slug]) rows.push({question:"How can I compare my options?",answer:education[category.slug]});
  return {intro, source:topic?.source, rows:rows.concat(faq.filter(f=>!guideQuestions.includes(f.question)))};
}
