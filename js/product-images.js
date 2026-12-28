// A per-treatment upload always wins over the preview product photography.
export const productPhotos = new Map([
  ["botox", "Discuss expression lines and the movements you’d like to keep."],
  ["xeomin", "If you’ve tried an injectable before, bring its name and share what you liked about the result."],
  ["restylane-kysse", "Talk through lip shape, definition and volume with your provider."],
  ["restylane-lyft", "Bring a photo that shows the facial contours you’d like to discuss."],
  ["restylane-volyme", "Discuss the areas where you’ve noticed changes in facial volume."],
  ["versa", "Ask how your provider would plan the amount and estimate your total cost."],
  ["radiesse", "Ask which areas your provider would assess before planning your visit."],
  ["sculptra", "Discuss the number of visits, timing and cost of the full plan."],
  ["profhilo", "Ask what to expect at the first visit and how follow-up care works."],
]);

export const servicePhotos = new Map([
  ["injectables-lip-filler","Talk through lip shape, balance and how much definition you’d like."],
  ["injectables-skin-boosters","Bring your current skincare routine and a few questions about your goals."],
  ["injectables-prp-prf-treatments","Ask how PRP and PRF differ and what each visit would involve."],
  ["medical-aesthetics-signature-facial","Start with a conversation about your skin and the products you use at home."],
  ["medical-aesthetics-microneedling","Discuss skin texture, preparation and how to plan around upcoming events."],
  ["medical-aesthetics-rf-microneedling","Compare standard and radiofrequency microneedling with your provider."],
  ["medical-aesthetics-vampire-facial","Ask what the facial includes and how much time to set aside."],
  ["medical-aesthetics-prp-hair-restoration","Bring your hair history and questions about evaluation and follow-up."],
  ["medical-aesthetics-exosome-add-on","Ask about the product, evidence and cost before adding it to a visit."],
  ["medical-aesthetics-rf-add-on","Check which visits can include radiofrequency and what the added step involves."],
  ["laser-hair-removal-small-area","Have one small spot in mind? Confirm its size and treatment price."],
  ["laser-hair-removal-medium-area","Name the area you’d like to treat so the team can confirm the size category."],
  ["laser-hair-removal-large-area","Discuss coverage and the time needed for a larger area."],
  ["laser-hair-removal-bikini-underarms","Plan both areas together and ask about preparation for your visit."],
  ["laser-hair-removal-full-body-up-to-5-areas","Choose up to five areas and confirm coverage before booking."],
  ["medical-weight-loss-tirzepatide","Talk through your goals, medical history and follow-up needs with a provider."],
  ["medical-weight-loss-retatrutide","Ask your provider about current availability and alternatives."],
  ["concierge-wellness-mobile-iv-hydration","Share your neighborhood and preferred time to check mobile visit availability."],
  ["iv-hydration-myers-cocktail","Review the ingredients and visit length with your provider."],
  ["iv-hydration-ignite","Ask what’s included in Ignite and how it compares with the other options."],
  ["iv-hydration-glow","Talk through your goals and review the Glow formulation before booking."],
  ["iv-hydration-shield","Ask your provider about the ingredients and any precautions to consider."],
  ["iv-hydration-refuel","Discuss your routine and find out what a Refuel visit involves."],
  ["iv-hydration-detoxify","Review the formulation with your provider and ask what to expect during a visit."],
  ["iv-hydration-energy-metabolism","Bring your questions about the formulation and your daily routine."],
  ["iv-hydration-vitamin-add-ons","Check which additions are available and confirm the total cost of your visit."],
  ["concierge-wellness-concierge-injectables","Check which services are available at your location and how to prepare the space."],
  ["peptide-therapy-cjc-1295-ipamorelin","Ask about the two compounds, the evidence and the monitoring involved."],
  ["peptide-therapy-ghk-cu","Review the proposed formulation and your questions with a provider."],
  ["peptide-therapy-glow-peptide","Ask which ingredients are included and how the plan would be reviewed."],
  ["peptide-therapy-nad","Discuss available options, timing and the full cost of a visit."],
  ["peptide-therapy-pt-141","Discuss your goals and questions privately with a provider."],
  ["peptide-therapy-sermorelin","Ask what evaluation and follow-up a provider would consider."],
  ["concierge-wellness-private-wellness-events","Share your guest count, location and date for a tailored event quote."],
  ["concierge-wellness-botox-parties","Ask about group scheduling and individual provider consultations."],
  ["concierge-wellness-corporate-wellness","Plan a workplace visit around your team size, schedule and space."],
]);

export const productKey = name => name.toLowerCase().trim().replace(/\s+/g,"-");

export function productImage(category, name, upload) {
  if (upload) return upload.startsWith("/") ? upload : "/media/service-images/"+upload.split("/").map(encodeURIComponent).join("/");
  const slug = treatmentSlug(category,name);
  if (servicePhotos.has(slug)) return "/assets/images/products/"+slug+".webp";
  if (category === "consultations") return "/assets/images/services/consultations-hero.webp";
  if (category !== "injectables") return "";
  const key = productKey(name);
  return productPhotos.has(key) ? "/assets/images/products/"+key+".webp" : "";
}

export function treatmentUrl(slug) {
  // Live Server has no clean URL rewrite for individual treatment pages.
  return typeof location !== "undefined" && location.port === "5500"
    ? "/pages/treatment.html?item="+encodeURIComponent(slug)
    : "/treatments/"+encodeURIComponent(slug);
}

export function treatmentSlug(category, name) {
  return category + "-" + name.toLowerCase().replace(/’/g,"").replace(/[^a-z0-9]+/g,"-").replace(/-$/,"");
}
