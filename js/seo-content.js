// Shared by server and browser so visitors and crawlers receive the same copy.
export const serviceCopy = {
  consultations: {
    heading: 'Wellness & aesthetics consultations in Sugar Land',
    intro: 'Start your ENIVÈ experience with a complimentary consultation in Sugar Land. Discuss your goals, ask questions and explore aesthetics and wellness options with a provider before deciding on a treatment plan.',
    planning: 'Bring the questions you want answered and information about your current routines and previous treatments. Your consultation is a place to understand the proposed care, pricing and next steps before booking treatment.',
    questions: [['Is the consultation complimentary?', 'The ENIVÈ treatment menu lists a complimentary consultation. Any proposed treatment and its price are discussed separately.'], ['Can I discuss more than one service?', 'Tell the team which aesthetics or wellness services interest you when booking so your questions can be addressed during the consultation.']]
  },
  injectables: {
    heading: 'Botox, Xeomin & dermal fillers in Sugar Land',
    intro: 'Explore injectable treatments at ENIVÈ in Sugar Land, including Botox, Xeomin, lip filler and facial balancing. A consultation gives you space to discuss expression lines, volume and your preferences with a provider.',
    planning: 'Discuss the areas you would like to address and any previous injectable treatments. Your provider can explain the proposed product, treatment plan, expected recovery and total price before you decide whether to proceed.',
    questions: [['How are injectable treatments priced?', 'The menu identifies treatments priced per unit, per syringe or by consultation. Your total depends on the product and individualized treatment plan; confirm the full estimate before treatment.'], ['Can I book a consultation for lip filler or facial balancing?', 'Yes. Share your goals when booking an injectables consultation so the provider can discuss the relevant options with you.']]
  },
  'medical-aesthetics': {
    heading: 'Facials & microneedling in Sugar Land',
    intro: 'Discover facials, microneedling and RF microneedling at ENIVÈ in Sugar Land. Use your consultation to discuss skin texture, tone, your current skincare routine and the treatment experience you are looking for.',
    planning: 'Your skin consultation is an opportunity to compare the available options and ask about preparation, aftercare, timing and pricing. Recommendations are individualized rather than chosen from a treatment name alone.',
    questions: [['Which skin treatments can I discuss?', 'The ENIVÈ skin menu includes a signature facial, microneedling and RF microneedling. Your provider will discuss which available options fit your consultation.'], ['Where can I find facial and microneedling prices?', 'Select an option in the treatment menu to see its listed price. Ask the team to confirm the cost of any proposed add-ons or treatment series.']]
  },
  'laser-hair-removal': {
    heading: 'Laser hair removal in Sugar Land',
    intro: 'Explore laser hair removal at ENIVÈ in Sugar Land, serving clients across Greater Houston. Discuss the areas you want to treat, your previous hair-removal experience and a personalized treatment schedule.',
    planning: 'Start by identifying your preferred treatment areas. Your provider will review suitability and explain preparation, aftercare and appointment planning before treatment. The number and timing of visits are discussed individually.',
    questions: [['How is laser hair removal priced?', 'The menu lists small, medium and large areas as well as selected combinations. Confirm how your chosen areas are classified and what the quoted visit includes.'], ['Can I discuss several treatment areas?', 'Yes. Tell the team which areas interest you when booking. The menu includes a full-body option described as up to five areas; the team can confirm the details.']]
  },
  'iv-hydration': {
    heading: 'IV hydration & IV therapy in Sugar Land',
    intro: 'Explore IV hydration at ENIVÈ in Sugar Land. Discuss the available infusion menu, your wellness goals and whether an appointment is appropriate for you with a provider.',
    planning: 'Your consultation covers the proposed infusion, relevant health information, appointment details and pricing. Ask about the ingredients and any proposed add-ons before deciding on care.',
    questions: [['Where are IV appointments offered?', 'ENIVÈ offers practice appointments in Sugar Land and selected concierge services. Contact the team to confirm availability for your preferred location.'], ['Are IV add-ons included in the price?', 'The menu lists infusion options and vitamin add-ons separately. Confirm the complete price of your proposed appointment before proceeding.']]
  },
  'medical-weight-loss': {
    heading: 'Medical weight loss in Sugar Land',
    intro: 'Explore medical weight management at ENIVÈ in Sugar Land. Provider evaluation and ongoing follow-up create a place to discuss your goals, health history and the support you are looking for.',
    planning: 'Begin with a consultation to discuss an individualized plan, follow-up arrangements and costs. A consultation does not guarantee a particular prescription or outcome; care decisions are made after provider assessment.',
    questions: [['What happens at a weight management consultation?', 'You can discuss your goals, relevant health history and previous approaches with a provider. Ask how the proposed plan will be reviewed and what follow-up involves.'], ['How much does a medical weight loss program cost?', 'The weight management menu requires a consultation. Ask for an individualized estimate and clarification of what is included in visits and any proposed treatment.']]
  },
  'peptide-therapy': {
    heading: 'Peptide therapy consultations in Sugar Land',
    intro: 'Schedule a peptide therapy consultation at ENIVÈ in Sugar Land to discuss your goals, relevant medical history and questions about available options with a provider.',
    planning: 'Use the consultation to ask about the evidence, regulatory status, potential risks, alternatives and cost of any proposed option. The listing of a service does not establish that a particular treatment is suitable for you.',
    questions: [['Can I request a specific option?', 'You can raise questions about an option at consultation. Availability and suitability must be confirmed by the provider; booking does not guarantee a specific treatment.'], ['What should I ask about pricing?', 'Ask what the quoted price covers, whether follow-up has a separate cost and how the plan will be reviewed before making a decision.']]
  },
  'concierge-wellness': {
    heading: 'Concierge wellness in Houston & Sugar Land',
    intro: 'Plan selected ENIVÈ wellness services at your location in Sugar Land or Greater Houston. Discuss mobile IV hydration, concierge injectables, private gatherings and corporate wellness enquiries with the team.',
    planning: 'Share your location, preferred date, group size and the services you are considering. The team will confirm availability, appointment requirements and an individualized quote before a visit is arranged.',
    questions: [['Which locations do concierge services cover?', 'ENIVÈ lists Greater Houston as its concierge service area. Contact the team with your address to confirm whether a visit can be arranged.'], ['How do I request a private or corporate wellness event?', 'Contact ENIVÈ with your preferred date, location, estimated group size and interests. Events are quoted individually and services remain subject to appropriate provider assessment.']]
  }
};
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
export function serviceGuide(service, available) {
  const copy = serviceCopy[service.slug];
  if (!copy) return '';
  return `<section class="section service-planning"><div><p class="eyebrow">Plan your visit</p><h2>Your ${escapeHtml(service.name.toLowerCase())} consultation</h2><p>${escapeHtml(copy.planning)}</p><p>Visit our Sugar Land practice or contact the team about concierge availability in Greater Houston. <a href="/pages/contact.html">View location and contact details</a>.</p><p><a href="/pages/about.html">Meet the provider and learn about ENIVÈ</a>.</p></div><nav aria-label="Related services"><h2>Explore related care</h2>${available.filter(s => s.slug !== service.slug).slice(0, 4).map(s => `<a href="/pages/services/${escapeHtml(s.slug)}.html">${escapeHtml(s.name)}</a>`).join('')}</nav></section>`;
}
