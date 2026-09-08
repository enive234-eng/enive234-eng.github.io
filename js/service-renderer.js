import { services, BOOKING_URL } from "./content.js";
import { escapeHtml, serviceCopy, serviceGuide } from "./seo-content.js";
const serviceLabel = (s) =>
  ({
    consultations: "Planning & guidance",
    injectables: "Aesthetic refinement",
    "medical-aesthetics": "Skin health",
    "laser-hair-removal": "Smooth skin",
    "iv-hydration": "Hydration & recovery",
    "medical-weight-loss": "Metabolic wellness",
    "peptide-therapy": "Personalized wellness",
    "concierge-wellness": "Care at your location",
  })[s.slug] || "Personalized care";
export function normalizeCategory(c) {
  const fallback = services.find((s) => s.slug === c.slug),
    products = c.services || [],
    benefits = [
      ...new Set(
        products.flatMap((p) => (Array.isArray(p.benefits) ? p.benefits : [])),
      ),
    ].slice(0, 4),
    faqs = products
      .flatMap((p) => (Array.isArray(p.faq) ? p.faq : []))
      .filter((x) => x?.question && x?.answer)
;
  return {
    id: c.id,
    slug: c.slug,
    name: c.name || fallback?.name || "",
    short: c.description || fallback?.short || "",
    intro: c.description || fallback?.intro || "",
    benefits: benefits.length ? benefits : fallback?.benefits || [],
    items: products.length
      ? products.map((p) => [
          p.name,
          p.price_label || "Consultation",
          p.image_path || "",
          p.short_description || p.description || "",
        ])
      : [],
    image_path:
      c.hero_image_path || products.find((p) => p.image_path)?.image_path || "",
    faqs: c.faq_managed ? c.faqs || [] : faqs,
    faq_managed: Boolean(c.faq_managed),
    seo_title: c.seo_title,
    seo_description: c.seo_description,
  };
}
const serviceImage = s => s.image_path ? (s.image_path.startsWith("/") ? s.image_path : `/media/service-images/${s.image_path.split("/").map(encodeURIComponent).join("/")}`) : "";
export function renderServiceHtml(service, available, serviceReviews = [], bookingUrl = BOOKING_URL) {
  const serviceIndex = Math.max(
    available.findIndex((item) => item.slug === service.slug) + 1,
    1,
  );
  const fallbackImages = {
    "laser-hair-removal":
      "/assets/images/services/laser-hair-removal-hero.webp",
    injectables: "/assets/images/services/injectables-hero.webp",
    "medical-aesthetics": "/assets/images/services/injectables-hero.webp",
    "iv-hydration": "/assets/images/services/iv-hydration-hero.webp",
    "medical-weight-loss":
      "/assets/images/services/medical-weight-loss-hero.webp",
    "peptide-therapy": "/assets/images/services/peptide-therapy-hero.webp",
    "concierge-wellness": "/assets/images/services/wellness-hero.webp",
    consultations: "/assets/images/services/consultations-hero.webp",
  };
  const heroImage =
    serviceImage(service) ||
    fallbackImages[service.slug] ||
    "/assets/images/enive-hero.webp";
  const responsive = Object.values(fallbackImages).includes(heroImage)
    ? ` srcset="${[480, 800, 1200].map(width => `/assets/images/responsive/${heroImage.split('/').pop().replace('.webp', `-${width}.webp`)} ${width}w`).join(', ')}" sizes="(max-width: 760px) calc(100vw - 42px), (max-width: 1100px) 50vw, 640px"`
    : '';
  const factsByService = {
    "laser-hair-removal": [
      ["Treatment time", "15–45 minutes"],
      ["Comfort", "Cooling-supported"],
      ["Plan", "Personalized treatment series"],
      ["Results", "Progressive reduction"],
    ],
    injectables: [
      ["Treatment time", "Typically under an hour"],
      ["Comfort", "Planned around you"],
      ["Plan", "Personalized dosing"],
      ["Results", "Treatment-dependent"],
    ],
    "medical-aesthetics": [
      ["Treatment time", "Treatment-dependent"],
      ["Preparation", "Personalized for your skin"],
      ["Plan", "Skin-specific"],
      ["Results", "Goals reviewed together"],
    ],
    "iv-hydration": [
      ["Treatment time", "Varies by infusion"],
      ["Experience", "Relaxed and monitored"],
      ["Plan", "Needs-based selection"],
      ["Results", "Individual response varies"],
    ],
    "medical-weight-loss": [
      ["Visit length", "Plan-dependent"],
      ["Support", "Ongoing guidance"],
      ["Plan", "Clinically individualized"],
      ["Progress", "Reviewed over time"],
    ],
    "peptide-therapy": [
      ["Visit length", "Consultation-based"],
      ["Support", "Provider-guided"],
      ["Plan", "Clinically individualized"],
      ["Progress", "Reviewed over time"],
    ],
    "concierge-wellness": [
      ["Location", "Your space"],
      ["Availability", "By appointment"],
      ["Plan", "Customized to the occasion"],
      ["Service area", "Greater Houston"],
    ],
    consultations: [
      ["Visit type", "One-to-one"],
      ["Approach", "No-pressure guidance"],
      ["Plan", "Personalized options"],
      ["Next step", "Clear recommendations"],
    ],
  };
  const facts = factsByService[service.slug] || [
    ["Treatment time", "Varies by service"],
    ["Comfort", "Planned around you"],
    ["Plan", "Personalized"],
    ["Results", "Reviewed at consultation"],
  ];
  const defaultFaqs = [
    {
      question: "How do I know which option is right for me?",
      answer:
        "Your provider will review your goals, relevant health information and preferences before recommending an individualized plan.",
    },
    {
      question: "What should I expect before treatment?",
      answer:
        "Preparation varies by service. You will receive service-specific instructions after booking.",
    },
    {
      question: "Is there downtime?",
      answer:
        "Downtime varies by treatment and individual response. Your provider will explain the expected experience during your consultation.",
    },
  ];
  const faqs = service.faq_managed ? service.faqs : [...(service.faqs?.length ? service.faqs : defaultFaqs), ...(serviceCopy[service.slug]?.questions || []).map(([question, answer]) => ({ question, answer }))];
  const treatments = service.items?.length
    ? service.items
    : [[service.name, "Consultation", "", service.short]];


  return `
    <header class="detail-hero service-experience-hero">
      <a class="service-experience-back" href="/services.html"><span aria-hidden="true">←</span> All services</a>
      <div class="service-experience-copy">
        <p class="eyebrow">${escapeHtml(serviceLabel(service))} · ${String(serviceIndex).padStart(2, "0")}</p>
        <h1>${escapeHtml(serviceCopy[service.slug]?.heading || service.name)}</h1>
        <h2>Care shaped around <em>you.</em></h2>
        <p>${escapeHtml(service.intro || service.short)}</p><p class="service-local-intro">${escapeHtml(serviceCopy[service.slug]?.intro || "")}</p>
      </div>
      <figure class="service-experience-image">
        <img src="${escapeHtml(heroImage)}"${responsive} alt="${escapeHtml(service.name)} at ENIVÈ" width="900" height="1100" fetchpriority="high" decoding="async">
        <figcaption>ENIVÈ · Wellness &amp; Aesthetics</figcaption>
      </figure>
      <section class="service-summary-panel" aria-label="${escapeHtml(service.name)} summary">
        <div class="service-summary-details">
          <p class="service-panel-label">Summary</p>
          <div class="service-summary-list">
            ${facts
              .map(
                ([label, value], index) => `
                  <div><span>${String(index + 1).padStart(2, "0")}</span><p><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></p></div>
                `,
              )
              .join("")}
          </div>
        </div>
        <div class="service-summary-booking">
          <p class="service-panel-label">Booking</p>
          <span class="brand-stamp brand-stamp-service" aria-hidden="true"><img src="/assets/images/brand/enive-logo.jpeg" alt="" width="80" height="80" loading="lazy"></span>
          <a class="btn service-summary-button" href="${escapeHtml(bookingUrl)}" target="_blank" rel="noopener">Get started</a>
          <span>Provider-led · Personalized care</span>
        </div>
      </section>
    </header>

    <section class="service-experiences" id="treatment-menu">
      <div class="service-experience-list">
        <p class="eyebrow">Options for you</p>
        <h2>${escapeHtml(service.name)}<br><em>experiences.</em></h2>
        <div class="treatment-options">
          ${treatments
            .map(
              ([name], index) => `
                <button type="button" data-treatment-index="${index}" aria-pressed="${index === 0}" aria-expanded="${index === 0}" aria-controls="mobile-treatment-${index}">
                  <span>${escapeHtml(name)}</span><i aria-hidden="true">→</i>
                </button>
                <div class="mobile-treatment-disclosure" id="mobile-treatment-${index}"${index === 0 ? "" : " hidden"}>
                  <span>Investment</span><strong>${escapeHtml(treatments[index][1])}</strong>
                </div>
              `,
            )
            .join("")}
        </div>
        <a class="btn mobile-treatment-book" href="${escapeHtml(bookingUrl)}" target="_blank" rel="noopener">Book a consultation</a>
      </div>
      <article class="service-experience-detail" aria-live="polite">
        <p class="eyebrow">Treatment 01</p>
        <h3 data-treatment-name>${escapeHtml(treatments[0][0])}</h3>
        <p data-treatment-description>${escapeHtml(treatments[0][3] || service.short)}</p>
        <div><span>Investment</span><strong data-treatment-price>${escapeHtml(treatments[0][1])}</strong></div>
        <a class="btn" href="${escapeHtml(bookingUrl)}" target="_blank" rel="noopener">Book a consultation</a>
      </article>
    </section>

    ${
      serviceReviews.length
        ? `<section class="service-reviews-editorial">
      <div class="service-reviews-heading">
        <p class="eyebrow">Client experiences</p>
        <h2>Real words.<br><em>Thoughtful care.</em></h2>
        <a class="text-link" href="/pages/testimonials.html">View all stories <span aria-hidden="true"><svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span></a>
      </div>
      <div class="service-review-grid">
        ${serviceReviews
          .slice(0, 3)
          .map(
            (review, index) => `<blockquote>
              <span class="service-review-number">${String(index + 1).padStart(2, "0")}</span>
              <div class="stars" aria-label="${review.rating || 5} out of 5 stars">${"★".repeat(review.rating || 5)}</div>
              <p>“${escapeHtml(review.quote)}”</p>
              <cite>— ${escapeHtml(review.client_name || "ENIVÈ Client")}</cite>
            </blockquote>`,
          )
          .join("")}
      </div>
    </section>`
        : ""
    }

    ${serviceGuide(service, available)}
    <section class="service-faq-editorial">
      <div><p class="eyebrow">Good to know</p><h2>Frequently<br><em>asked.</em></h2></div>
      <div class="faq">
        ${faqs
          .map(
            (item) =>
              `<details><summary>${escapeHtml(item.question)}</summary><p>${escapeHtml(item.answer)}</p></details>`,
          )
          .join("")}
      </div>
    </section>
  `;

}
