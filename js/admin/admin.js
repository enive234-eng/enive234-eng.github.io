import {mountLocalPresence} from "./local-presence.js";
import {showBookingReport} from "./booking-report.js";
import { guestLinks, validGuestLink } from "../guest-links.js";
import { guideQuestions } from "../treatment-guide.js";
import { appearanceSettings, themeAt } from "../appearance.js";
import { editHomeSlides } from "./home-slides.js";
import { automaticSlug } from "./slugs.js";
import { getAdminContext } from "./auth.js";
import { BOOKING_URL, services as websiteServices } from "../content.js";
import { resources, statuses, referenceSources } from "./resources.js";
import {
  validateImage,
  prepareImage,
  uploadImage,
  removeImage,
  publicUrl,
  slugify,
} from "./uploads.js";

const sections = [
  "Dashboard",
  "Website Pages",
  "Homepage photos",
  "Services",
  "FAQs",
  "Gallery",
  "Before & After",
  "Testimonials",
  "Blog",
  "Promotions",
  "Announcements",
  "Provider",
  "Business Information",
  "Site Settings",
  "Visibility & SEO",
  "Marketing",
  "Email setup",
  "Inbox",
];
const sectionMeta = {
  "Visibility & SEO": ["Search, AI & local discovery","◎"],
  "Homepage photos": ["Slideshow & timing", "▣"],
  FAQs: ["Questions & answers", "?"],
  "Email setup": ["Resend connection & limits", "✉"],
  Dashboard: ["Overview", "◌"],
  "Website Pages": ["Edit page by page", "Aa"],
  Services: ["Categories & treatments", "◇"],
  Gallery: ["Visual journal", "▧"],
  "Before & After": ["Consented results", "◫"],
  Testimonials: ["Client reviews", "“"],
  Blog: ["Education & articles", "¶"],
  Promotions: ["Featured offers", "％"],
  Announcements: ["Site-wide messages", "!"],
  Provider: ["About page profiles", "◎"],
  Marketing: ["VIP leads & email", "✦"],
  Inbox: ["Client inquiries", "@"],
  "Business Information": ["Contact & booking", "⌂"],
  "Site Settings": ["Appearance, headings & SEO", "⚙"],
};
const sectionGroups = {
  "Visibility & SEO": "Growth",
  "Homepage photos": "Website",
  FAQs: "Website",
  "Email setup": "Growth",
  Dashboard: "Overview",
  "Website Pages": "Website",
  Services: "Website",
  Gallery: "Website",
  "Before & After": "Website",
  Testimonials: "Website",
  Blog: "Website",
  Promotions: "Engagement",
  Announcements: "Engagement",
  Provider: "Business",
  Marketing: "Growth",
  Inbox: "Growth",
  "Business Information": "Business",
  "Site Settings": "Business",
};
const app = document.querySelector("#admin-app");
const demoMode = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).get("demo") === "1";
let client,
  admin,
  active = "Dashboard",
  records = [],
  references = {},
  pendingImages = {},
  galleryDesign = {};

async function init() {
  if (demoMode) {
    client = createDemoClient();
    admin = { display_name: "Demo Administrator" };
    await show("Dashboard");
    return;
  }
  app.innerHTML =
    '<main class="login-card"><p>Verifying secure access…</p></main>';
  const context = await getAdminContext();
  if (!context) return;
  ({ client, admin } = context);
  await show("Dashboard");
}

function shell(content) {
  const meta = sectionMeta[active] || ["Website content", "·"];
  let currentGroup = "";
  const navigation = sections.map((s) => {
    const group = sectionGroups[s];
    const groupLabel = group !== currentGroup ? `<span class="nav-group">${group}</span>` : "";
    currentGroup = group;
    return `${groupLabel}<button data-section="${s}" class="${s === active ? "active" : ""}"><i aria-hidden="true">${sectionMeta[s]?.[1] || "·"}</i><span>${s === "Provider" ? "About providers" : s}<small>${sectionMeta[s]?.[0] || ""}</small></span></button>`;
  }).join("");
  app.innerHTML = `<div class="admin-layout"><aside class="sidebar"><div class="sidebar-brand"><a class="admin-brand" href="/">ENIVÈ</a><span>Content studio</span></div><nav aria-label="Admin sections">${navigation}</nav><p class="sidebar-help">${demoMode ? "Demo preview only. Changes are not saved." : "Changes are saved to your secure content library. Only published items appear publicly."}</p></aside><main class="admin-main">${demoMode ? '<div class="demo-banner">Demo preview · Sample content only · Changes are not saved</div>' : ""}<div class="admin-top"><div><p class="kicker">${meta[0]} · ${esc(admin.display_name)}</p><h1>${active === "Provider" ? "About providers" : active}</h1></div><div class="admin-actions"><a href="/" target="_blank" rel="noopener">Preview website <span><svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span></a><button id="logout">${demoMode ? "Exit demo" : "Sign out"}</button></div></div><div id="notice" role="status" aria-live="polite"></div>${content}</main></div>`;
  app
    .querySelectorAll("[data-section]")
    .forEach((b) => (b.onclick = () => show(b.dataset.section)));
  app.querySelector("#logout").onclick = async () => {
    if (demoMode) {
      location.replace("/admin/login.html");
      return;
    }
    await client.auth.signOut();
    location.replace("/admin/login.html");
  };
}

function createDemoClient() {
  const updated = "2026-08-20T15:00:00Z";
  const categories = websiteServices.map((service, index) => ({
    id: `category-${index + 1}`,
    name: service.name,
    slug: service.slug,
    description: service.short,
    hero_image_path: `/assets/images/services/${service.slug === "concierge-wellness" ? "wellness" : service.slug}-hero.webp`,
    status: "published",
    sort_order: index + 1,
    updated_at: updated,
  }));
  const treatments = websiteServices.flatMap((category, categoryIndex) =>
    category.items.map(([name, price], treatmentIndex) => ({
      id: `service-${categoryIndex + 1}-${treatmentIndex + 1}`,
      category_id: `category-${categoryIndex + 1}`,
      name,
      slug: slugify(name),
      short_description: category.short,
      description: category.intro,
      benefits: category.benefits,
      price_label: price,
      duration_minutes: null,
      image_path: "",
      faq: [],
      status: "published",
      sort_order: treatmentIndex + 1,
      updated_at: updated,
    })),
  );
  const samples = {
    page_content: [
      { id: "page-about", slug: "about", title: "About ENIVÈ", eyebrow: "About ENIVÈ", intro: "A calmer, more personal standard of aesthetics and wellness care.", body: "ENIVÈ combines clinical expertise with boutique attention. Every recommendation begins with listening and is shaped around the individual.", seo_title: "About ENIVÈ Wellness & Aesthetics", seo_description: "Learn about ENIVÈ's thoughtful approach to aesthetics and wellness in Sugar Land, Texas.", status: "published", sort_order: 1, updated_at: updated },
      ...[
        ["privacy-policy", "Privacy Policy"],
        ["terms-and-conditions", "Terms & Conditions"],
        ["cancellation-no-show-policy", "Cancellation & No-Show Policy"],
        ["refund-policy", "Refund Policy"],
        ["hipaa-privacy-notice", "HIPAA Privacy Notice"],
        ["medical-disclaimer", "Medical Disclaimer"],
      ].map(([slug, title], index) => ({ id: `page-${slug}`, slug, title, eyebrow: "Legal", intro: "Client-approved legal language is pending.", body: `This page will contain ENIVÈ's complete, attorney-reviewed ${title.toLowerCase()} before launch.`, seo_title: `${title} | ENIVÈ`, seo_description: `${title} for ENIVÈ Wellness & Aesthetics.`, status: "draft", sort_order: index + 10, updated_at: updated })),
    ],
    service_categories: categories,
    services: treatments,
    testimonials: [
      { id: "testimonial-1", client_name: "ENIVÈ Client", quote: "The care felt unrushed, warm and completely tailored to me.", rating: 5, status: "published", is_featured: true, sort_order: 1, updated_at: updated },
      { id: "testimonial-2", client_name: "ENIVÈ Client", quote: "Aisha’s expertise and honesty truly set the experience apart.", rating: 5, status: "published", is_featured: true, sort_order: 2, updated_at: updated },
    ],
    gallery_items: [
      { id: "gallery-1", kind: "gallery", category: "Our Practice", title: "Studio architecture", alt_text: "Warm, modern ENIVÈ studio architecture", image_path: "/assets/images/gallery-studio-architecture.webp", is_featured: true, status: "published", sort_order: 1, updated_at: updated },
      { id: "gallery-2", kind: "gallery", category: "Wellness", title: "Considered wellness ritual", alt_text: "Wellness ritual still life in warm neutral tones", image_path: "/assets/images/gallery-ritual-still-life.webp", is_featured: false, status: "published", sort_order: 2, updated_at: updated },
      { id: "gallery-3", kind: "gallery", category: "Details", title: "Water and glass", alt_text: "Water and glass detail", image_path: "/assets/images/gallery-water-glass.webp", is_featured: false, status: "published", sort_order: 3, updated_at: updated },
    ],
    faqs: [{id:"demo-faq",page_slug:"home",question:"How do I book?",answer:"Use the website booking link to arrange a consultation.",status:"published",sort_order:1}],
    blog_posts: [],
    promotions: [{ id: "promotion-1", title: "Complimentary consultations", description: "Begin with a thoughtful, no-pressure conversation.", cta_label: "Book a consultation", cta_url: BOOKING_URL, is_featured: true, status: "draft", created_at: updated, updated_at: updated }],
    announcements: [{ id: "announcement-1", message: "Now accepting appointments in Sugar Land, Texas.", link_label: "Book now", link_url: BOOKING_URL, status: "draft", created_at: updated, updated_at: updated }],
    providers: [{ id: "provider-1", name: "Aisha Tadese-Taiwo", credentials: "DMSc, PA-C", title: "Founder & Medical Provider", slug: "aisha-tadese-taiwo", biography: "Approved full biography pending.", philosophy: "Personalized, evidence-based care grounded in listening, clarity and each client’s goals.", image_path: "", is_featured: true, status: "draft", sort_order: 1, updated_at: updated }],
    contact_submissions: [
      { id: "1", name: "Sample Visitor", email: "hello@example.com", phone: "(555) 010-2026", message: "I would like to learn more about a consultation.", is_read: false, created_at: "2026-08-21T15:00:00Z" },
    ],
    blog_categories: [{ id: "blog-category-1", name: "Wellness" }, { id: "blog-category-2", name: "Aesthetics" }, { id: "blog-category-3", name: "Education" }],
    site_settings: [
      { key: "business", value: { name: "ENIVÈ Wellness & Aesthetics", phone: "(832) 779-8731", email: "hello@enivewellness.com", address: "202 Industrial Boulevard, Suite 302, Sugar Land, TX 77478", hours: "By appointment only", booking_url: BOOKING_URL } },
      { key: "site", value: { seo_title: "ENIVÈ Wellness & Aesthetics", seo_description: "Thoughtful, personalized aesthetics and wellness care in Sugar Land, Texas.", announcement: "", home_eyebrow: "Aesthetics · Wellness · Concierge", home_heading: "Care, beautifully", home_heading_accent: "considered.", home_intro: "Personalized aesthetics and wellness guided by expertise and shaped around you.", services_eyebrow: "The ENIVÈ care menu", services_heading: "Care designed around", services_heading_accent: "your whole self.", services_intro: "Explore provider-led aesthetics and wellness services tailored to your goals.", footer_kicker: "Your care, beautifully considered", footer_heading: "Begin with confidence. Leave feeling like you." } },
    ],
  };
  const from = (table) => {
    let rows = [...(samples[table] || [])];
    let head = false;
    const query = {
      select(_columns, options = {}) { head = Boolean(options.head); return query; },
      eq(key, value) { rows = rows.filter((row) => row[key] === value); return query; },
      order() { return query; },
      insert() { return query; },
      update() { return query; },
      upsert() { return query; },
      delete() { return query; },
      maybeSingle() { return Promise.resolve({ data: rows[0] || null, error: null }); },
      then(resolve) { return Promise.resolve({ data: head ? null : rows, count: rows.length, error: null }).then(resolve); },
    };
    return query;
  };
  return {
    from,
    auth: { signOut: async () => ({ error: null }) },
    storage: { from: () => ({ getPublicUrl: (path) => ({ data: { publicUrl: path.startsWith("/") ? path : "" } }), upload: async () => ({ error: null }), remove: async () => ({ error: null }) }) },
  };
}

async function show(section) {
  active = section;
  shell('<section class="panel loading">Loading content…</section>');
  if (section === "Dashboard") return dashboard();
  if (section === "Visibility & SEO") {
    const {visibilityDashboard}=await import("./visibility.js");
    if(active===section)return visibilityDashboard(shell,demoMode,show);
    return;
  }
  if (section === "Homepage photos") return editHomeSlides(client, shell, demoMode);
  if (section === "Website Pages") return websitePages();
  if (section === "Services") return serviceStudio();
  if (section === "Business Information" || section === "Site Settings")
    return settings(section);
  if (section === "Gallery") return galleryManager("gallery");
  if (section === "Before & After") return galleryManager("before_after");
  if (section === "Inbox") return inbox();
  if (section === "Email setup") return emailSetup();
  if (section === "Marketing") return marketing();
  return manager(section);
}

async function websitePages() {
  const { data, error } = await client
    .from("page_content")
    .select(resources.Pages.select)
    .order("sort_order");
  if (error) {
    shell(`<div class="notice">Could not load pages: ${esc(error.message)}</div>`);
    return;
  }
  records = data || [];
  const contentPage = (slug) => records.find((record) => record.slug === slug);
  const pageCards = [
    { name: "Home", path: "/", description: "Hero heading, introduction, calls to action and footer messaging.", details: "Headings · introduction · SEO", jump: "Site Settings", status: "published" },
    { name: "Services", path: "/services.html", description: "Service categories, treatment descriptions, benefits and pricing.", details: `${websiteServices.length} categories · ${websiteServices.reduce((total, item) => total + item.items.length, 0)} treatments`, jump: "Services", status: "published" },
    { name: "About ENIVÈ", path: "/pages/about.html", description: "Brand story, care philosophy and the ENIVÈ experience.", details: "Page copy · introduction · SEO", record: contentPage("about") },
    { name: "About providers", path: "/pages/about.html#provider", description: "Add and manage the provider profiles on your About page.", details: "Portraits · biographies · display order", jump: "Provider", status: "published" },
    { name: "Gallery", path: "/pages/gallery.html", description: "Practice imagery, categories, featured images and consented results.", details: "Gallery · before & after", jump: "Gallery", status: "published" },
    { name: "Testimonials", path: "/pages/testimonials.html", description: "Approved client stories, ratings and homepage features.", details: "Client stories · ratings", jump: "Testimonials", status: "published" },
    { name: "Journal", path: "/pages/blog.html", description: "Educational articles, categories, authors, images and SEO.", details: "Posts · categories · SEO", jump: "Blog", status: "draft" },
    { name: "Contact", path: "/pages/contact.html", description: "Business name, address, phone, email, hours and booking link.", details: "Contact details · booking", jump: "Business Information", status: "published" },
  ];
  const legal = records.filter((record) => record.slug !== "about");
  shell(`<section class="page-editor-hero"><div><p class="kicker">Your website, page by page</p><h2>Choose what you want to edit.</h2><p>Each area below corresponds to a page your visitors can see. Open an editor to update its words, images, services or business details.</p></div><a class="page-preview-all" href="/" target="_blank" rel="noopener">Open website <span><svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span></a></section>
    <section class="website-page-grid">${pageCards.map(pageCard).join("")}</section>
    <section class="panel legal-pages-panel"><div class="panel-head"><div><p class="kicker">Required before launch</p><h2>Legal pages</h2><p>Replace placeholder text with approved legal language before publishing.</p></div></div><div class="legal-page-list">${legal.map((record) => `<article><div><span class="status status-${record.status || "draft"}">${esc(record.status || "draft")}</span><h3>${esc(record.title)}</h3><small>Page copy · SEO · publication status</small></div><div class="page-card-actions"><a href="/pages/legal/${esc(record.slug)}.html" target="_blank" rel="noopener">Preview <svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a><button class="primary" data-page-edit="${record.id}">Edit page</button></div></article>`).join("")}</div></section><dialog id="editor"></dialog>`);
  app.querySelectorAll("[data-jump]").forEach((button) => {
    button.onclick = () => show(button.dataset.jump);
  });
  app.querySelectorAll("[data-page-edit]").forEach((button) => {
    button.onclick = () => openEditor("Pages", resources.Pages, records.find((record) => record.id === button.dataset.pageEdit));
  });
}

function pageCard(page) {
  const status = page.record?.status || page.status || "draft";
  const edit = page.record
    ? `<button class="primary" data-page-edit="${page.record.id}">Edit page</button>`
    : `<button class="primary" data-jump="${page.jump}">Edit page</button>`;
  return `<article class="website-page-card"><div class="page-card-top"><span class="page-card-icon">${esc(page.name.charAt(0))}</span><span class="status status-${status}">${esc(status)}</span></div><h3>${esc(page.name)}</h3><p>${esc(page.description)}</p><small>${esc(page.details)}</small><div class="page-card-actions"><a href="${page.path}" target="_blank" rel="noopener">Preview <svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a>${edit}</div></article>`;
}

async function dashboard() {
  const tables = ["services", "testimonials", "gallery_items", "blog_posts"];
  const counts = await Promise.all(
    tables.map((t) =>
      client.from(t).select("*", { count: "exact", head: true }),
    ),
  );
  const unread = await client
    .from("contact_submissions")
    .select("*", { count: "exact", head: true })
    .eq("is_read", false);
  const interest = demoMode ? null : await fetch("/api/admin/booking-interest")
    .then(r => r.ok ? r.json() : null).catch(() => null);
  const values = counts.map((x) => x.count ?? 0);
  shell(
    `<section class="dashboard-welcome"><div><p class="kicker">Your website, in your hands</p><h2>Welcome back, ${esc(admin.display_name)}.</h2><p>Add, edit and publish content here—no code required. Drafts stay private until you are ready.</p></div><button class="primary" data-jump="Gallery">Add gallery image</button></section><div class="stats">${[
      ["Services", values[0], "Services"],
      ["Testimonials", values[1], "Testimonials"],
      ["Gallery items", values[2], "Gallery"],
      ["Blog posts", values[3], "Blog"],
      ["New messages", unread.count ?? 0, "Inbox"],
    ]
      .map(
        ([n, v, jump], i) =>
          `<button class="stat" data-jump="${jump}"><span>${n}</span><strong>${v}</strong><i>${String(i + 1).padStart(2, "0")} · Manage <enive-arrow next aria-hidden="true"></enive-arrow></i></button>`,
      )
      .join(
        "",
       )}</div>${demoMode?"":`<section class="panel booking-report">${Number.isInteger(interest?.clicks)?`<p>${interest.clicks} total booking link clicks including repeats over 30 days.</p>`:""}</section>`}<div class="dashboard-grid"><section class="panel quick-panel"><div class="panel-head"><div><p class="kicker">Quick actions</p><h2>What would you like to update?</h2></div></div><div class="quick-actions"><button data-jump="Testimonials"><i>“</i><span><strong>Add a client story</strong><small>Publish a review or feature it on the homepage</small></span><b><enive-arrow next aria-hidden="true"></enive-arrow></b></button><button data-jump="Gallery"><i>▧</i><span><strong>Curate the gallery</strong><small>Upload, reorder and feature imagery</small></span><b><enive-arrow next aria-hidden="true"></enive-arrow></b></button><button data-jump="Business Information"><i>⌂</i><span><strong>Update business details</strong><small>Phone, address, email and booking link</small></span><b><enive-arrow next aria-hidden="true"></enive-arrow></b></button></div></section><aside class="panel publishing-guide"><p class="kicker">Publishing guide</p><h2>You always control what goes live.</h2><ol><li><span>01</span><div><strong>Save as draft</strong><small>Work privately and return anytime.</small></div></li><li><span>02</span><div><strong>Review your content</strong><small>Check wording, images and permissions.</small></div></li><li><span>03</span><div><strong>Choose Published</strong><small>Your update becomes visible on the website.</small></div></li></ol></aside></div>`,
  );
  showBookingReport(app.querySelector(".booking-report"));
  app
    .querySelectorAll("[data-jump]")
    .forEach((b) => (b.onclick = () => show(b.dataset.jump)));
}

async function loadReferences(config) {
  const needed = config.fields
    .filter((f) => f[2] === "reference")
    .map((f) => f[4].source);
  for (const key of [...new Set(needed)]) {
    if (references[key]) continue;
    const src = referenceSources[key];
    const { data } = await client
      .from(src.table)
      .select(src.select)
      .order(src.order);
    references[key] = data || [];
  }
}

async function serviceStudio() {
  const categoryConfig = resources["Service Categories"];
  const serviceConfig = resources.Services;
  const [categoryResult, serviceResult] = await Promise.all([
    client
      .from(categoryConfig.table)
      .select(categoryConfig.select)
      .order(categoryConfig.order),
    client
      .from(serviceConfig.table)
      .select(serviceConfig.select)
      .order(serviceConfig.order),
  ]);
  const error = categoryResult.error || serviceResult.error;
  if (error) {
    shell(`<div class="notice">Could not load services: ${esc(error.message)}</div>`);
    return;
  }
  const categories = categoryResult.data || [];
  const services = serviceResult.data || [];
  records = [...categories, ...services];
  references.categories = categories.map(({ id, name }) => ({ id, name }));
  const published = services.filter((item) => item.status === "published").length;

  shell(`<section class="service-studio-intro"><div><p class="kicker">Visual page editor</p><h2>Edit the services page as visitors experience it.</h2><p>Each large block is a service category. Its treatments live directly underneath, so you can edit the page in one place without switching between sections.</p></div><div class="service-studio-actions"><a href="/services.html" target="_blank" rel="noopener">View live page <svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a><button class="primary" id="add-category">Add category</button></div></section>
    <div class="service-studio-toolbar"><div><span><strong>${categories.length}</strong> categories</span><span><strong>${services.length}</strong> treatments</span><span><strong>${published}</strong> published</span></div><p><i></i> Click any outlined area below to edit it</p></div>
    <section class="service-canvas" aria-label="Services page content">${categories.map((category, index) => serviceCategoryBlock(category, services.filter((item) => item.category_id === category.id), index)).join("") || '<div class="empty"><h3>No service categories yet</h3><p>Add the first category to begin building the services page.</p></div>'}</section>
    <dialog id="editor"></dialog>`);

  app.querySelector("#add-category").onclick = () =>
    openEditor("Service Categories", categoryConfig, {});
  app.querySelectorAll("[data-edit-category]").forEach((button) => {
    button.onclick = () =>
      openEditor(
        "Service Categories",
        categoryConfig,
        categories.find((item) => item.id === button.dataset.editCategory),
      );
  });
  app.querySelectorAll("[data-add-service]").forEach((button) => {
    button.onclick = () =>
      openEditor("Services", serviceConfig, {
        category_id: button.dataset.addService,
        status: "draft",
      });
  });
  app.querySelectorAll("[data-edit-service]").forEach((button) => {
    button.onclick = () =>
      openEditor(
        "Services",
        serviceConfig,
        services.find((item) => item.id === button.dataset.editService),
      );
  });
  app.querySelectorAll("[data-delete-category]").forEach((button) => {
    button.onclick = () =>
      removeRecord("Service Categories", categoryConfig, button.dataset.deleteCategory);
  });
  app.querySelectorAll("[data-delete-service]").forEach((button) => {
    button.onclick = () =>
      removeRecord("Services", serviceConfig, button.dataset.deleteService);
  });
}

function serviceCategoryBlock(category, categoryServices, index) {
  const image = category.hero_image_path
    ? publicUrl(client, "service-images", category.hero_image_path)
    : "";
  const previewStyle = image ? ` style="background-image:url('${esc(image)}')"` : "";
  return `<article class="service-page-block">
    <div class="service-block-label"><span>Category ${String(index + 1).padStart(2, "0")}</span><span class="service-block-controls"><span class="status status-${category.status || "draft"}">${esc(category.status || "draft")}</span><button class="danger-link" data-delete-category="${category.id}">Delete category</button></span></div>
    <button class="category-preview" data-edit-category="${category.id}"${previewStyle}>
      <span class="category-preview-shade"></span>
      <span class="category-preview-copy"><small>Edit category</small><strong>${esc(category.name || "Untitled category")}</strong><em>${esc(category.description || "Add a short introduction for this category.")}</em></span>
      <span class="edit-badge">Edit hero &amp; details</span>
    </button>
    <div class="treatment-editor"><div class="treatment-editor-head"><div><p class="kicker">Treatments in this category</p><h3>${categoryServices.length} service${categoryServices.length === 1 ? "" : "s"}</h3></div><button data-add-service="${category.id}">＋ Add treatment</button></div>
      <div class="treatment-list">${categoryServices.map((service) => `<div class="treatment-row"><button class="treatment-edit" data-edit-service="${service.id}"><span class="treatment-copy"><small>${esc(service.short_description || "Treatment")}</small><strong>${esc(service.name || "Untitled service")}</strong></span><span class="treatment-meta"><b>${esc(service.price_label || "Add price")}</b><span class="status status-${service.status || "draft"}">${esc(service.status || "draft")}</span><i>Edit <enive-arrow next aria-hidden="true"></enive-arrow></i></span></button><button class="danger-link treatment-delete" data-delete-service="${service.id}" aria-label="Delete ${esc(service.name || "service")}">Delete</button></div>`).join("") || `<div class="treatment-empty"><p>No treatments have been added to this category yet.</p><button data-add-service="${category.id}">Add the first treatment</button></div>`}</div>
    </div>
  </article>`;
}

async function manager(name) {
  if (name === "Testimonials") return testimonialManager();
  const config = resources[name];
  if (!config) {
    shell('<div class="notice">This content area is not configured.</div>');
    return;
  }
  const { data, error } = await client
    .from(config.table)
    .select(config.select)
    .order(config.order, { ascending: config.ascending ?? true });
  if (error) {
    shell(
      `<div class="notice">Could not load content: ${esc(error.message)}</div>`,
    );
    return;
  }
  records = data || [];
  const categoryBar = name === "Blog" ? await blogCategoryBar() : "";
  renderManager(name, config, categoryBar);
  if (name === "Blog") wireBlogCategoryBar();
}

async function testimonialManager() {
  const config = resources.Testimonials;
  await loadReferences(config);
  const { data, error } = await client
    .from(config.table)
    .select(config.select)
    .order(config.order);
  if (error) {
    shell(
      `<div class="notice">Could not load testimonials: ${esc(error.message)}</div>`,
    );
    return;
  }
  records = data || [];
  const published = records.filter((r) => r.status === "published").length,
    featured = records.filter(
      (r) => r.status === "published" && r.is_featured,
    ).length;
  shell(
    `<section class="manager-intro"><div><p class="kicker">Client-approved stories</p><h2>Build trust through real experiences.</h2><p>Published reviews appear on the Testimonials page and every service page. Turn on <strong>Feature on homepage</strong> for the select stories you also want on your home page.</p></div><div class="manager-summary"><span><strong>${published}</strong> Published</span><span><strong>${featured}</strong> On homepage</span></div></section><section class="panel"><div class="panel-head"><div><h2>All testimonials</h2><p>${records.length} client stor${records.length === 1 ? "y" : "ies"}</p></div><button class="primary" id="add-record">Add testimonial</button></div>${records.length ? `<div class="testimonial-manager-grid">${records.map((r, i) => `<article class="testimonial-manager-card"><div class="testimonial-card-top"><span>${String(i + 1).padStart(2, "0")}</span><div class="admin-stars" aria-label="${r.rating || 5} stars">${"★".repeat(r.rating || 5)}${"☆".repeat(Math.max(0, 5 - (r.rating || 5)))}</div></div><blockquote>“${esc(r.quote)}”</blockquote><div class="testimonial-card-meta"><div><strong>${esc(r.client_name || "ENIVÈ Client")}</strong><small>${date(r.updated_at)}</small></div><div class="testimonial-flags"><span class="status status-${r.status}">${esc(r.status || "draft")}</span>${r.is_featured ? '<span class="featured-flag">Homepage</span>' : ""}</div></div><div class="row-actions"><button data-edit="${r.id}">Edit story</button><button class="danger" data-delete="${r.id}">Delete</button></div></article>`).join("")}</div>` : '<div class="empty"><span class="empty-mark">“</span><h3>No client stories yet</h3><p>Add an approved testimonial, save it as a draft, then publish when ready.</p></div>'}</section><dialog id="editor"></dialog>`,
  );
  app.querySelector("#add-record").onclick = () =>
    openEditor("Testimonials", config, {});
  app.querySelectorAll("[data-edit]").forEach(
    (b) =>
      (b.onclick = () =>
        openEditor(
          "Testimonials",
          config,
          records.find((r) => r.id === b.dataset.edit),
        )),
  );
  app
    .querySelectorAll("[data-delete]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          removeRecord("Testimonials", config, b.dataset.delete)),
    );
}

function renderManager(name, config, extraHtml = "") {
  if(name==="FAQs") extraHtml = `<section class="panel"><label>Filter questions by page<select id="faq-page-filter"><option value="">All pages</option>${[{slug:"home",name:"Homepage"},{slug:"chat",name:"Website chat only"},...websiteServices].map(p=>`<option value="${p.slug}">${esc(p.name)}</option>`).join('')}</select></label><p>The automated guide uses published FAQs. Choose Website chat only to add an answer without displaying it on a page. Use public information only. Allow a minute for updates.</p></section>`;

  if (["Blog", "Promotions", "Announcements", "Provider"].includes(name)) {
    renderVisualContentManager(name, config, extraHtml);
    return;
  }
  shell(
    `${extraHtml}<section class="panel"><div class="panel-head"><div><h2>Manage ${name}</h2><p>${records.length} record${records.length === 1 ? "" : "s"}</p></div><button class="primary" id="add-record">Add new</button></div>${records.length ? `<div class="table-wrap"><table class="content-table"><thead><tr><th>Title</th><th>Status</th><th>Updated</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${records.map((r) => `<tr data-faq-page="${esc(r.page_slug || "")}"><td>${esc(String(r[config.titleField] || "Untitled")).slice(0, 90)}${name==="FAQs"?`<br><small>${esc(r.page_slug==="home"?"Homepage":websiteServices.find(p=>p.slug===r.page_slug)?.name||r.page_slug)}</small>`:""}</td><td><span class="status status-${r.status}">${esc(r.status || "draft")}</span></td><td>${date(r.updated_at || r.created_at)}</td><td class="row-actions"><button data-edit="${r.id}">Edit</button><button class="danger" data-delete="${r.id}">Delete</button></td></tr>`).join("")}</tbody></table></div>` : '<div class="empty"><h3>No content yet</h3><p>Add the first record when you are ready.</p></div>'}</section><dialog id="editor"></dialog>`,
  );
  app.querySelector('#faq-page-filter')?.addEventListener('change',event=>{app.querySelectorAll('[data-faq-page]').forEach(row=>row.hidden=Boolean(event.target.value&&row.dataset.faqPage!==event.target.value));});
  app.querySelector("#add-record").onclick = () => openEditor(name, config, name === "Provider" ? { status: "draft", sort_order: Math.max(0, ...records.map(record => Number(record.sort_order) || 0)) + 1 } : {});
  app.querySelectorAll("[data-edit]").forEach(
    (b) =>
      (b.onclick = () =>
        openEditor(
          name,
          config,
          records.find((r) => r.id === b.dataset.edit),
        )),
  );
  app
    .querySelectorAll("[data-delete]")
    .forEach(
      (b) => (b.onclick = () => removeRecord(name, config, b.dataset.delete)),
    );
}

function renderVisualContentManager(name, config, extraHtml = "") {
  const labels = {
    Blog: ["Journal page editor", "Shape the stories clients discover.", "Posts are shown as article previews, including the exact image, headline, excerpt and publication status visitors will use to choose what to read.", "Add article"],
    Promotions: ["Offer editor", "See every promotion as a client-facing card.", "Review the image, message, button and schedule together before publishing an offer.", "Add promotion"],
    Announcements: ["Website banner editor", "Manage the messages shown across the website.", "Each preview below mirrors the slim announcement bar visitors see at the top of the site.", "Add announcement"],
    Provider: ["About page · Providers", "Introduce the people behind the care.", "Every published provider appears on About, in display order (lowest number first). Add a portrait, credentials and biography, then choose Published. Draft and archived profiles stay hidden. Featuring a provider also makes them eligible for the homepage.", "Add provider"],
  };
  const [kicker, heading, description, addLabel] = labels[name];
  shell(`${extraHtml}<section class="manager-intro visual-manager-intro"><div><p class="kicker">${kicker}</p><h2>${heading}</h2><p>${description}</p></div><div class="visual-manager-actions"><a href="${visualManagerPath(name)}" target="_blank" rel="noopener">View page <svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a><button class="primary" id="add-record">${addLabel}</button></div></section>
    <section class="visual-content-canvas visual-${name.toLowerCase()}">${records.length ? records.map((record) => visualContentCard(name, config, record)).join("") : `<div class="empty"><h3>No ${name.toLowerCase()} content yet</h3><p>Use “${addLabel}” to create the first item.</p></div>`}</section><dialog id="editor"></dialog>`);
  app.querySelector("#add-record").onclick = () => openEditor(name, config, name === "Provider" ? { status: "draft", sort_order: Math.max(0, ...records.map(record => Number(record.sort_order) || 0)) + 1 } : {});
  app.querySelectorAll("[data-edit]").forEach((button) => {
    button.onclick = () => openEditor(name, config, records.find((record) => record.id === button.dataset.edit));
  });
  app.querySelectorAll("[data-delete]").forEach((button) => {
    button.onclick = () => removeRecord(name, config, button.dataset.delete);
  });
}

function visualManagerPath(name) {
  return {
    Blog: "/pages/blog.html",
    Promotions: "/",
    Announcements: "/",
    Provider: "/pages/about.html#provider",
  }[name];
}

function visualContentCard(name, config, record) {
  const controls = `<div class="visual-card-controls"><span class="status status-${record.status || "draft"}">${esc(record.status || "draft")}</span><button data-edit="${record.id}">Edit</button><button class="danger-link" data-delete="${record.id}">Delete</button></div>`;
  if (name === "Announcements")
    return `<article class="announcement-preview">${controls}<div><span>${esc(record.message || "Add an announcement message")}</span>${record.link_label ? `<b>${esc(record.link_label)} <enive-arrow next aria-hidden="true"></enive-arrow></b>` : ""}</div><small>${record.starts_at ? `Starts ${date(record.starts_at)}` : "Available immediately"}${record.ends_at ? ` · Ends ${date(record.ends_at)}` : ""}</small></article>`;
  if (name === "Provider") {
    const image = record.image_path ? publicUrl(client, "provider-images", record.image_path) : "";
    return `<article class="provider-preview-card"><div class="provider-preview-photo">${image ? `<img src="${esc(image)}" alt="" loading="lazy">` : '<span>Portrait preview</span>'}</div><div class="provider-preview-copy"><p class="kicker">${esc(record.title || "Provider")}</p><h3>${esc(record.name || "Provider name")}${record.credentials ? `, <small>${esc(record.credentials)}</small>` : ""}</h3><p>${esc(record.philosophy || record.biography || "Add a biography and philosophy of care.")}</p><p class="provider-placement">About order: ${Number(record.sort_order) || 0}${record.is_featured ? " · Homepage featured" : ""}</p>${controls}</div></article>`;
  }
  const bucket = name === "Blog" ? "blog-images" : "promotion-images";
  const imagePath = name === "Blog" ? record.featured_image_path : record.image_path;
  const image = imagePath ? publicUrl(client, bucket, imagePath) : "";
  const copy = name === "Blog" ? record.excerpt : record.description;
  return `<article class="editorial-preview-card"><div class="editorial-preview-image">${image ? `<img src="${esc(image)}" alt="" loading="lazy">` : `<span>${name === "Blog" ? "Article image" : "Promotion image"}</span>`}</div><div class="editorial-preview-copy"><p class="kicker">${name === "Blog" ? "Journal article" : record.is_featured ? "Featured offer" : "Promotion"}</p><h3>${esc(record.title || "Untitled")}</h3><p>${esc(copy || "Add a short description so clients know what this is about.")}</p>${name === "Promotions" && record.cta_label ? `<span class="button-preview">${esc(record.cta_label)} <enive-arrow next aria-hidden="true"></enive-arrow></span>` : ""}${controls}</div></article>`;
}

async function blogCategoryBar() {
  const { data } = await client
    .from("blog_categories")
    .select("id,name")
    .order("name");
  const categories = data || [];
  return `<section class="panel category-bar"><h2>Blog categories</h2><div class="chip-row">${categories.map((c) => `<span class="chip">${esc(c.name)}<button type="button" data-remove-category="${c.id}" aria-label="Delete category ${esc(c.name)}">×</button></span>`).join("") || '<span class="muted">No categories yet.</span>'}</div><form id="add-category" class="inline-form"><label class="sr-only" for="new-category">New category name</label><input id="new-category" name="name" placeholder="New category name" required><button class="primary" type="submit">Add category</button></form></section>`;
}

function wireBlogCategoryBar() {
  const form = app.querySelector("#add-category");
  if (form)
    form.onsubmit = async (e) => {
      e.preventDefault();
      const name = form.elements.name.value.trim();
      if (!name) return;
      let slug;
      try {
        slug = await automaticSlug(client, "blog_categories", name);
      } catch (error) {
        notice(error.message, true);
        return;
      }
      const { error } = await client
        .from("blog_categories")
        .insert({ name, slug });
      if (error) {
        notice(error.message, true);
        return;
      }
      delete references.blogCategories;
      await manager("Blog");
      notice("Category added.");
    };
  app.querySelectorAll("[data-remove-category]").forEach(
    (b) =>
      (b.onclick = async () => {
        if (
          !confirm(
            "Delete this category? Posts using it will need a new category.",
          )
        )
          return;
        const { error } = await client
          .from("blog_categories")
          .delete()
          .eq("id", b.dataset.removeCategory);
        if (error) {
          notice(error.message, true);
          return;
        }
        delete references.blogCategories;
        await manager("Blog");
        notice("Category deleted.");
      }),
  );
}

function openEditor(name, config, record) {
  const dialog = app.querySelector("#editor"),
    editing = Boolean(record.id);
  pendingImages = {};
  const guidance =
    name === "Testimonials"
      ? '<div class="editor-guidance"><strong>Publishing tip</strong><span>Published reviews appear on the Testimonials page and service pages. “Feature on homepage” also adds a review to the homepage.</span></div>'
      : name === "Provider"
        ? '<div class="editor-guidance"><strong>About page profile</strong><span>Published profiles appear on About. Lower display-order numbers appear first. Draft and archived profiles stay hidden. The homepage feature is optional.</span></div>'
        : "";
  dialog.innerHTML = `<form class="editor-form" id="record-form"><div class="editor-head"><div><p class="kicker">${editing ? "Edit" : "New"} ${name}</p><h2>${editing ? esc(String(record[config.titleField] || "Record")) : `Add ${name}`}</h2></div><button class="icon-button" type="button" data-close aria-label="Close">×</button></div>${guidance}<div class="form-grid">${config.fields.map((f) => field(f, record)).join("")}</div><div class="editor-actions"><button type="button" data-close>Cancel</button><button class="primary" type="submit">Save changes</button></div><p role="status" aria-live="polite"></p></form>`;
  dialog.showModal();
  dialog
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => dialog.close()));
  wireImageFields(dialog);
  dialog.querySelector("#record-form").onsubmit = (e) =>
    saveRecord(e, name, config, record.id);
  dialog.querySelector('input:not([type="hidden"]),select,textarea')?.focus();
}

function field([key, label, type, required, extra], record) {
  const value = record[key] ?? "";
  if (type === "hidden") return `<input type="hidden" name="${key}" value="${esc(value)}">`;
  if (type === "page") return `<label>${label}<select name="${key}" required>${[{slug:"home",name:"Homepage"},{slug:"chat",name:"Website chat only"},...websiteServices].map(p=>`<option value="${p.slug}" ${value===p.slug?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>`;
  if (type === "reference") {
    const list = references[extra.source] || [];
    return `<label>${label}<select name="${key}" ${required ? "required" : ""}><option value="">${required ? "Choose an option" : "None"}</option>${list.map((c) => `<option value="${c.id}" ${value === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>`;
  }
  if (type === "image") return imageField(key, label, value, extra);
  if (type === "list")
    return `<label class="wide">${label}<textarea name="${key}" ${required ? "required" : ""}>${esc(Array.isArray(value) ? value.join("\n") : value)}</textarea><small>Enter one item per line.</small></label>`;
  if (type === "faq") {
    const rows = Array.isArray(value) ? value : [];
    const extra = rows.filter(f=>!guideQuestions.includes(f.question));
    return `<details class="wide"><summary>Visit guide</summary>
      <p>Leave a field blank to use the standard guidance. Have a provider review clinical instructions before publishing.</p>
      ${guideQuestions.map((q,i)=>`<label>${esc(q)}<textarea name="guide_${i}">${esc(rows.find(f=>f.question===q)?.answer || "")}</textarea></label>`).join("")}
      </details><label class="wide">${label}<textarea name="${key}">${esc(extra.map(f=>f.question+" | "+f.answer).join("\n"))}</textarea><small>Enter one additional question and answer per line, separated by |.</small></label>`;
  }
  if (type === "textarea")
    return `<label class="wide">${label}<textarea name="${key}" ${required ? "required" : ""}>${esc(value)}</textarea></label>`;
  if (type === "select")
    return `<label>${label}<select name="${key}" ${required ? "required" : ""}>${statuses.map((s) => `<option value="${s}" ${value === s ? "selected" : ""}>${title(s)}</option>`).join("")}</select></label>`;
  if (type === "checkbox")
    return `<label class="check"><input type="checkbox" name="${key}" ${value ? "checked" : ""}> ${label}</label>`;
  const formatted =
    type === "datetime-local" && value
      ? new Date(Date.parse(value) - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
      : value;
  const limits =
    key === "rating"
      ? 'min="1" max="5"'
      : key === "sort_order"
        ? 'min="0"'
        : "";
  return `<label>${label}<input type="${type}" name="${key}" value="${esc(formatted)}" ${limits} ${required ? "required" : ""}></label>`;
}

function imageField(key, label, path, { bucket, maxMB }) {
  const url = path ? publicUrl(client, bucket, path) : "";
  return `<div class="wide image-field" data-image-field data-key="${key}" data-bucket="${bucket}" data-max="${maxMB}" data-current="${path || ""}"><span class="image-label">${label}</span><div class="image-upload"><div class="image-preview" data-image-preview>${url ? `<img src="${url}" alt="" width="160" height="160" loading="lazy">` : '<span class="image-placeholder">No image yet</span>'}</div><div class="image-controls"><label class="file-btn">Choose or take photo<input type="file" accept="image/*,.heic,.heif" data-image-input></label>${path ? '<button type="button" class="danger" data-image-remove>Remove image</button>' : ""}<p class="image-hint" data-image-hint>On iPhone, iPad or Android, choose Photo Library, Gallery, or Camera. Large photos are resized automatically. Saved upload: JPEG, PNG or WebP, up to ${maxMB}MB.</p></div></div></div>`;
}

function wireImageFields(root) {
  root.querySelectorAll("[data-image-field]").forEach((wrap) => {
    const key = wrap.dataset.key,
      bucket = wrap.dataset.bucket,
      maxMB = Number(wrap.dataset.max) || 5;
    const input = wrap.querySelector("[data-image-input]");
    const preview = wrap.querySelector("[data-image-preview]");
    const hint = wrap.querySelector("[data-image-hint]");
    let previewUrl;
    input.addEventListener("change", async () => {
      const selected = input.files[0];
      if (!selected) return;
      input.disabled = true;
      hint.textContent = "Preparing photo…";
      const prepared = await prepareImage(selected, maxMB);
      const file = prepared.file;
      const err = prepared.error || validateImage(file, maxMB);
      if (err) {
        notice(err, true);
        hint.textContent = err;
        input.value = "";
        input.disabled = false;
        return;
      }
      pendingImages[key] = { file, bucket, remove: false };
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(file);
      preview.innerHTML = `<img src="${previewUrl}" alt="Selected photo preview" width="160" height="160">`;
      hint.textContent = prepared.optimized
        ? "Photo is ready and was resized for faster loading. Save changes to publish it."
        : "Photo is ready. Save changes to publish it.";
      input.disabled = false;
    });
    wrap.querySelector("[data-image-remove]")?.addEventListener("click", () => {
      pendingImages[key] = { file: null, bucket, remove: true };
      preview.innerHTML = '<span class="image-placeholder">No image yet</span>';
    });
  });
}

async function resolveImages(values, config, existingRecord) {
  for (const [key, pending] of Object.entries(pendingImages)) {
    const oldPath = existingRecord?.[key] || null;
    if (pending.remove) {
      // Preserve the previous file if saving this record fails.
      values[key] = null;
      continue;
    }
    if (pending.file) {
      const baseName =
        values[config.titleField] ||
        values.name ||
        values.title ||
        values.category ||
        "image";
      const { path, error } = await uploadImage(
        client,
        pending.bucket,
        pending.file,
        { baseName, oldPath },
      );
      if (error) return { error };
      values[key] = path;
    }
  }
  return {};
}

async function saveRecord(event, name, config, id) {
  event.preventDefault();
  const form = event.currentTarget,
    status = form.querySelector("[role=status]"),
    button = form.querySelector("[type=submit]");
  const values = Object.fromEntries(new FormData(form));
  config.fields
    .filter((f) => f[2] === "checkbox")
    .forEach((f) => (values[f[0]] = form.elements[f[0]].checked));
  config.fields
    .filter((f) => f[2] === "number")
    .forEach(
      (f) => (values[f[0]] = values[f[0]] === "" ? (f[0] === "sort_order" ? 0 : null) : Number(values[f[0]])),
    );
  config.fields
    .filter((f) => f[2] === "datetime-local")
    .forEach(
      (f) =>
        (values[f[0]] = values[f[0]]
          ? new Date(values[f[0]]).toISOString()
          : null),
    );
  config.fields
    .filter((f) => f[2] === "reference")
    .forEach((f) => {
      if (values[f[0]] === "") values[f[0]] = null;
    });
  config.fields
    .filter((f) => f[2] === "list")
    .forEach(
      (f) =>
        (values[f[0]] = String(values[f[0]] || "")
          .split(/\r?\n/)
          .map((v) => v.trim())
          .filter(Boolean)),
    );
  config.fields
    .filter((f) => f[2] === "faq")
    .forEach(
      (f) =>
        (values[f[0]] = String(values[f[0]] || "")
          .split(/\r?\n/)
          .map((line) => {
            const split = line.indexOf("|");
            return split < 0
              ? null
              : {
                  question: line.slice(0, split).trim(),
                  answer: line.slice(split + 1).trim(),
                };
          })
          .filter((item) => item?.question && item?.answer)),
    );
  if (Array.isArray(values.faq)) guideQuestions.forEach((question,i)=>{
    const key = "guide_" + i;
    const answer = values[key]?.trim();
    if (answer) values.faq.push({question,answer});
    delete values[key];
  });
  button.disabled = true;
  status.textContent = Object.keys(pendingImages).length
    ? "Uploading image…"
    : "Saving…";
  const existingRecord = id ? records.find((r) => r.id === id) : null;
  if (config.fields.some(([key]) => key === "slug")) {
    try {
      values.slug = await automaticSlug(client, config.table, values[config.titleField], existingRecord?.slug || values.slug);
    } catch (error) {
      button.disabled = false;
      status.textContent = error.message;
      return;
    }
  }
  const { error: imageError } = await resolveImages(
    values,
    config,
    existingRecord,
  );
  if (imageError) {
    button.disabled = false;
    status.textContent = `Image upload failed: ${imageError.message}`;
    return;
  }
  status.textContent = "Saving…";
  const query = id
    ? client.from(config.table).update(values).eq("id", id)
    : client.from(config.table).insert(values);
  const { error } = await query;
  if (error) {
    button.disabled = false;
    status.textContent = error.message;
    return;
  }
  if (name === "Service Categories") delete references.categories;
  form.closest("dialog").close();
  if (name === "Service Categories" || name === "Services")
    await serviceStudio();
  else await manager(name);
  notice("Saved successfully.");
}

async function removeRecord(name, config, id) {
  const record = records.find((r) => r.id === id);
  if (
    !confirm(
      `Delete "${record?.[config.titleField] || "this record"}"? This cannot be undone.`,
    )
  )
    return;
  const { error } = await client.from(config.table).delete().eq("id", id);
  if (error) {
    notice(error.message, true);
    return;
  }
  const imageFields = config.fields.filter((f) => f[2] === "image");
  for (const [key, , , , extra] of imageFields) {
    if (record?.[key]) await removeImage(client, extra.bucket, record[key]);
  }
  if (name === "Service Categories") delete references.categories;
  if (name === "Service Categories" || name === "Services")
    await serviceStudio();
  else await manager(name);
  notice("Record deleted.");
}

const galleryConfig = {
  gallery: {
    table: "gallery_items",
    bucket: "gallery-images",
    label: "Gallery",
    needsConsent: false,
  },
  before_after: {
    table: "gallery_items",
    bucket: "before-after-images",
    label: "Before & After",
    needsConsent: true,
  },
};

async function galleryManager(kind) {
  const cfg = galleryConfig[kind];
  const { data, error } = await client
    .from("gallery_items")
    .select("*")
    .eq("kind", kind)
    .order("sort_order");
  if (error) {
    shell(
      `<div class="notice">Could not load content: ${esc(error.message)}</div>`,
    );
    return;
  }
  if (kind === "gallery") {
    const { data: setting } = await client
      .from("site_settings")
      .select("value")
      .eq("key", "gallery_design")
      .maybeSingle();
    galleryDesign = setting?.value || {};
  }
  records = data || [];
  renderGalleryManager(kind, cfg);
}

function renderGalleryManager(kind, cfg) {
  shell(
    `<section class="manager-intro"><div><p class="kicker">Visual content library</p><h2>${kind === "gallery" ? "Curate a beautiful visual story." : "Show results with care and consent."}</h2><p>${kind === "gallery" ? "Featured images receive the largest placement on the public gallery page. Categories automatically become visitor filters." : "Before-and-after items can only be published after written consent is confirmed."}</p></div><div class="manager-summary"><span><strong>${records.filter((r) => r.status === "published").length}</strong> Published</span><span><strong>${records.filter((r) => r.is_featured).length}</strong> Featured</span></div></section><section class="panel"><div class="panel-head"><div><h2>Manage ${cfg.label}</h2><p>${records.length} item${records.length === 1 ? "" : "s"}</p></div><button class="primary" id="add-record">Add ${kind === "gallery" ? "image" : "result"}</button></div>${records.length ? `<div class="gallery-manager-grid">${records.map((r) => `<div class="gallery-manager-card"><div class="gallery-manager-thumb">${r.image_path ? `<img src="${publicUrl(client, cfg.bucket, r.image_path)}" alt="" width="320" height="320" loading="lazy">` : '<span class="image-placeholder">No image</span>'}${r.is_featured ? '<span class="image-featured">Featured</span>' : ""}</div><div class="gallery-manager-body"><small>${esc(r.category || "Uncategorized")}</small><strong>${esc(r.title || r.category || "Untitled")}</strong><div class="gallery-manager-flags"><span class="status status-${r.status}">${esc(r.status || "draft")}</span>${cfg.needsConsent ? `<span class="consent-flag ${r.consent_confirmed ? "ok" : "warn"}">${r.consent_confirmed ? "Consent confirmed" : "Consent required"}</span>` : ""}</div><div class="row-actions"><button data-edit="${r.id}">Edit details</button><button class="danger" data-delete="${r.id}">Delete</button></div></div></div>`).join("")}</div>` : `<div class="empty"><span class="empty-mark">▧</span><h3>No ${cfg.label.toLowerCase()} items yet</h3><p>Add the first item when you are ready.</p></div>`}</section><dialog id="editor"></dialog>`,
  );
  app.querySelector("#add-record").onclick = () =>
    openGalleryEditor(kind, cfg, {});
  app.querySelectorAll("[data-edit]").forEach(
    (b) =>
      (b.onclick = () =>
        openGalleryEditor(
          kind,
          cfg,
          records.find((r) => r.id === b.dataset.edit),
        )),
  );
  app
    .querySelectorAll("[data-delete]")
    .forEach(
      (b) =>
        (b.onclick = () => removeGalleryRecord(kind, cfg, b.dataset.delete)),
    );
  if (kind === "gallery") renderGalleryDesignControls(cfg);
}

function renderGalleryDesignControls(cfg) {
  const defaults = {
      studio: "/assets/images/gallery-studio-architecture.webp",
      ritual: "/assets/images/gallery-ritual-still-life.webp",
      water: "/assets/images/gallery-water-glass.webp",
    },
    labels = {
      studio: "Studio architecture",
      ritual: "Wellness ritual",
      water: "Water & glass detail",
    };
  const panel = document.createElement("section");
  panel.className = "panel gallery-design-panel";
  panel.innerHTML = `<div class="panel-head"><div><p class="kicker">Built-in gallery artwork</p><h2>Default image design</h2><p>These images show when no published gallery records exist. Replace any or all of them here.</p></div><button class="primary" id="edit-gallery-design">Replace images</button></div><div class="gallery-design-preview">${Object.entries(
    defaults,
  )
    .map(
      ([slot, fallback]) =>
        `<figure><img src="${galleryDesign[slot] ? publicUrl(client, cfg.bucket, galleryDesign[slot]) : fallback}" alt=""><figcaption>${labels[slot]}${galleryDesign[slot] ? "<span>Custom</span>" : "<span>ENIVÈ default</span>"}</figcaption></figure>`,
    )
    .join("")}</div>`;
  app.querySelector(".manager-intro")?.after(panel);
  panel.querySelector("#edit-gallery-design").onclick = () =>
    openGalleryDesignEditor(cfg, defaults, labels);
}

function openGalleryDesignEditor(cfg, defaults, labels) {
  const dialog = app.querySelector("#editor");
  pendingImages = {};
  dialog.innerHTML = `<form class="editor-form" id="gallery-design-form"><div class="editor-head"><div><p class="kicker">Gallery appearance</p><h2>Replace default images</h2></div><button class="icon-button" type="button" data-close aria-label="Close">×</button></div><div class="editor-guidance"><strong>How this works</strong><span>Choose a new image for any slot. Leave a slot unchanged to keep its current image, or remove a custom image to restore the ENIVÈ default.</span></div><div class="form-grid">${Object.keys(
    defaults,
  )
    .map((slot) =>
      imageField(slot, labels[slot], galleryDesign[slot] || "", {
        bucket: cfg.bucket,
        maxMB: 8,
      }),
    )
    .join(
      "",
    )}</div><div class="editor-actions"><button type="button" data-close>Cancel</button><button class="primary" type="submit">Save image design</button></div><p role="status" aria-live="polite"></p></form>`;
  dialog.showModal();
  dialog
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => dialog.close()));
  wireImageFields(dialog);
  dialog.querySelector("form").onsubmit = (e) => saveGalleryDesign(e, cfg);
  dialog.querySelector("input")?.focus();
}

async function saveGalleryDesign(event, cfg) {
  event.preventDefault();
  const form = event.currentTarget,
    status = form.querySelector("[role=status]"),
    button = form.querySelector("[type=submit]"),
    values = { ...galleryDesign };
  button.disabled = true;
  status.textContent = "Uploading and saving…";
  const pseudoConfig = {
    fields: Object.keys(values).map((key) => [
      key,
      "",
      "image",
      false,
      { bucket: cfg.bucket },
    ]),
    titleField: "name",
  };
  Object.keys(pendingImages).forEach((key) => {
    if (!pseudoConfig.fields.some((field) => field[0] === key))
      pseudoConfig.fields.push([
        key,
        "",
        "image",
        false,
        { bucket: cfg.bucket },
      ]);
  });
  values.name = "gallery-design";
  const { error: imageError } = await resolveImages(
    values,
    pseudoConfig,
    galleryDesign,
  );
  delete values.name;
  if (imageError) {
    button.disabled = false;
    status.textContent = `Image upload failed: ${imageError.message}`;
    return;
  }
  const { error } = await client.from("site_settings").upsert({
    key: "gallery_design",
    value: values,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    button.disabled = false;
    status.textContent = error.message;
    return;
  }
  dialogClose(form);
  await galleryManager("gallery");
  notice("Default gallery images updated.");
}
function dialogClose(form) {
  form.closest("dialog")?.close();
}

function openGalleryEditor(kind, cfg, record) {
  const dialog = app.querySelector("#editor"),
    editing = Boolean(record.id);
  pendingImages = {};
  const imageFields =
    imageField(
      "image_path",
      kind === "before_after" ? "Before image" : "Image",
      record.image_path || "",
      { bucket: cfg.bucket, maxMB: 8 },
    ) +
    (kind === "before_after"
      ? imageField(
          "after_image_path",
          "After image",
          record.after_image_path || "",
          { bucket: cfg.bucket, maxMB: 8 },
        )
      : "");
  dialog.innerHTML = `<form class="editor-form" id="record-form"><div class="editor-head"><div><p class="kicker">${editing ? "Edit" : "New"} ${cfg.label}</p><h2>${editing ? esc(record.title || record.category || "Item") : `Add ${cfg.label}`}</h2></div><button class="icon-button" type="button" data-close aria-label="Close">×</button></div><div class="form-grid">
    <label>Category<input name="category" value="${esc(record.category || "")}" required placeholder="e.g. Injectables, Skin, Wellness"></label>
    <label>Title<input name="title" value="${esc(record.title || "")}"></label>
    <label class="wide">Alt text (describes the image for screen readers and SEO)<input name="alt_text" value="${esc(record.alt_text || "")}" required maxlength="200"></label>
    ${imageFields}
    ${cfg.needsConsent ? `<label class="check wide"><input type="checkbox" name="consent_confirmed" ${record.consent_confirmed ? "checked" : ""}> I confirm the client has provided written consent for these before-and-after images to appear on the ENIVÈ website and marketing materials.</label>` : ""}
    <label class="check"><input type="checkbox" name="is_featured" ${record.is_featured ? "checked" : ""}> Feature in gallery highlights</label>
    <label>Display order<input type="number" name="sort_order" value="${record.sort_order ?? 0}"></label>
    <label>Status<select name="status">${statuses.map((s) => `<option value="${s}" ${record.status === s ? "selected" : ""}>${title(s)}</option>`).join("")}</select></label>
  </div><div class="editor-actions"><button type="button" data-close>Cancel</button><button class="primary" type="submit">Save changes</button></div><p role="status" aria-live="polite"></p></form>`;
  dialog.showModal();
  dialog
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => dialog.close()));
  wireImageFields(dialog);
  dialog.querySelector("#record-form").onsubmit = (e) =>
    saveGalleryRecord(e, kind, cfg, record.id, record);
  dialog.querySelector("input")?.focus();
}

async function saveGalleryRecord(event, kind, cfg, id, existingRecord) {
  event.preventDefault();
  const form = event.currentTarget,
    status = form.querySelector("[role=status]"),
    button = form.querySelector("[type=submit]");
  const values = Object.fromEntries(new FormData(form));
  values.is_featured = form.elements.is_featured.checked;
  if (cfg.needsConsent)
    values.consent_confirmed = form.elements.consent_confirmed.checked;
  values.sort_order = values.sort_order === "" ? 0 : Number(values.sort_order);
  values.kind = kind;
  if (
    values.status === "published" &&
    cfg.needsConsent &&
    !values.consent_confirmed
  ) {
    status.textContent =
      "Please confirm client consent before publishing before-and-after images.";
    return;
  }
  button.disabled = true;
  status.textContent = Object.keys(pendingImages).length
    ? "Uploading image…"
    : "Saving…";
  const pseudoConfig = {
    fields: [
      ["image_path", "", "image", false, { bucket: cfg.bucket }],
      ["after_image_path", "", "image", false, { bucket: cfg.bucket }],
    ],
    titleField: "title",
  };
  const { error: imageError } = await resolveImages(
    values,
    pseudoConfig,
    existingRecord,
  );
  if (imageError) {
    button.disabled = false;
    status.textContent = `Image upload failed: ${imageError.message}`;
    return;
  }
  const pair = {...existingRecord,...values};
  if (cfg.needsConsent && values.status==="published" &&
      (!pair.image_path || !pair.after_image_path || pair.image_path===pair.after_image_path)) {
    button.disabled=false;
    status.textContent="Choose separate before and after images to publish a result.";
    return;
  }
  if (!id && !values.image_path) {
    button.disabled = false;
    status.textContent = "Please choose an image before saving.";
    return;
  }
  status.textContent = "Saving…";
  const query = id
    ? client.from("gallery_items").update(values).eq("id", id)
    : client.from("gallery_items").insert(values);
  const { error } = await query;
  if (error) {
    button.disabled = false;
    status.textContent = error.message;
    return;
  }
  form.closest("dialog").close();
  await galleryManager(kind);
  notice("Saved successfully.");
}

async function removeGalleryRecord(kind, cfg, id) {
  const record = records.find((r) => r.id === id);
  if (
    !confirm(
      `Delete "${record?.title || record?.category || "this item"}"? This cannot be undone.`,
    )
  )
    return;
  const { error } = await client.from("gallery_items").delete().eq("id", id);
  if (error) {
    notice(error.message, true);
    return;
  }
  if (record?.image_path)
    await removeImage(client, cfg.bucket, record.image_path);
  if (record?.after_image_path)
    await removeImage(client, cfg.bucket, record.after_image_path);
  await galleryManager(kind);
  notice("Item deleted.");
}

async function marketing() {
  const [{ data: leads, error }, { data: setting }, { data: campaigns }] = await Promise.all([
    client.from("marketing_subscribers").select("id,name,email,phone,status,consented_at,unsubscribed_at,source").order("created_at", { ascending: false }),
    client.from("site_settings").select("value").eq("key", "lead_offer").maybeSingle(),
    client.from("marketing_campaigns").select("id,subject,status,recipient_count,sent_at,created_at").order("created_at", { ascending: false }),
  ]);
  if (error) {
    shell(`<div class="notice">Marketing has not been installed yet. Apply the Cloudflare D1 migrations, then reload this page.</div>`);
    return;
  }
  const subscribers = leads || [], activeLeads = subscribers.filter((lead) => lead.status === "subscribed");
  const offer = setting?.value || {};
  const sentCampaigns = (campaigns || []).filter((campaign) => campaign.status === "sent");
  const totalRecipients = sentCampaigns.reduce((total, campaign) => total + Number(campaign.recipient_count || 0), 0);
  shell(`<section class="marketing-hero"><div><p class="kicker">Growth center</p><h2>Turn interest into lasting client relationships.</h2><p>Manage your website offer, understand your audience, and send polished campaigns from one place.</p></div><a href="/" target="_blank" rel="noopener">View website <svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a></section>
    <section class="marketing-stat-grid">${[[activeLeads.length,"Active audience","People you can email today"],[subscribers.length,"Leads captured","All contacts collected"],[(campaigns || []).length,"Campaigns","Created or sent"],[totalRecipients,"Emails accepted","By the sending provider"]].map(([n,l,d]) => `<article><small>${l}</small><strong>${n}</strong><p>${d}</p></article>`).join("")}</section>
    <section class="marketing-section-heading"><div><p class="kicker">Website conversion</p><h2>Your VIP capture offer</h2></div><span class="status ${offer.enabled !== false ? "status-published" : "status-archived"}">${offer.enabled !== false ? "Live" : "Hidden"}</span></section>
    <div class="marketing-offer-workspace"><aside class="offer-live-preview"><span class="offer-preview-close">×</span><p>ENIVÈ PRIVATE ACCESS</p><h3 data-offer-preview="title">${esc(offer.title || "Unlock Up to 50% Off")}</h3><div></div><span data-offer-preview="description">${esc(offer.description || "Join the ENIVÈ list for private offers and thoughtful care updates.")}</span><b data-offer-preview="button_label">${esc(offer.button_label || "Unlock My Offers")}</b><small data-offer-preview="dismiss_label">${esc(offer.dismiss_label || "No Thanks")}</small></aside>
      <section class="panel"><div class="panel-head"><div><h2>Edit website offer</h2><p>The preview updates while you type.</p></div></div><form id="offer-settings" class="form-grid"><label class="wide">Headline<input name="title" value="${esc(offer.title || "Unlock Up to 50% Off")}" required></label><label class="wide">Description<textarea name="description" required>${esc(offer.description || "")}</textarea></label><label>Button label<input name="button_label" value="${esc(offer.button_label || "Unlock My Offers")}" required></label><label>Dismiss label<input name="dismiss_label" value="${esc(offer.dismiss_label || "No Thanks, I’ll Pay Full Price")}" required></label><label>Show after (seconds)<input name="delay_seconds" type="number" min="0" max="60" value="${Number(offer.delay_seconds ?? 4)}"></label><p>Opens on arrival or refresh. Following links within the website keeps it closed.</p><label class="check wide"><input name="enabled" type="checkbox" ${offer.enabled !== false ? "checked" : ""}> Show this offer on the website</label><div class="wide editor-actions"><button class="primary" type="submit">Save website offer</button></div></form></section></div>
    <section class="marketing-section-heading"><div><p class="kicker">Email studio</p><h2>Create a campaign</h2><p>Only active, consented subscribers receive email. Every message includes automatic unsubscribe.</p></div><span>${activeLeads.length} recipient${activeLeads.length === 1 ? "" : "s"}</span></section>
    <div class="campaign-workspace"><section class="panel"><form id="campaign-form" class="form-grid"><label class="wide">Email subject<input name="subject" maxlength="150" required placeholder="A private ENIVÈ offer for you"></label><label>Headline<input name="heading" required placeholder="Your next ritual, thoughtfully rewarded"></label><label>Inbox preview text<input name="preview_text" placeholder="A short inbox preview"></label><label class="wide">Message<textarea name="body" required placeholder="Write your offer details here…"></textarea></label><label>Button label<input name="button_label" placeholder="Book your consultation"></label><label>Button URL<input name="button_url" type="url" placeholder="https://helloenive.com/"></label><div class="wide campaign-send-row"><span>Ready to send to <strong>${activeLeads.length}</strong> active subscriber${activeLeads.length === 1 ? "" : "s"}</span><button class="primary" type="submit" ${activeLeads.length ? "" : "disabled"}>Review & send</button></div><p class="wide" role="status" aria-live="polite"></p></form></section><aside class="email-live-preview"><small>EMAIL PREVIEW</small><p data-email-preview="preview_text">Your inbox preview appears here</p><div class="email-preview-brand">ENIVÈ</div><h3 data-email-preview="heading">Your campaign headline</h3><span data-email-preview="body">Your message will appear here as you write it.</span><b data-email-preview="button_label">BOOK YOUR CONSULTATION</b></aside></div>
    <section class="panel leads-panel"><div class="panel-head"><div><p class="kicker">Audience</p><h2>VIP leads</h2><p>${subscribers.length} captured contact${subscribers.length === 1 ? "" : "s"}</p></div>${subscribers.length ? '<label class="lead-search">Search leads<input id="lead-search" type="search" placeholder="Name, email or phone"></label>' : ""}</div>${subscribers.length ? `<div class="table-wrap"><table class="content-table" id="lead-table"><thead><tr><th>Name</th><th>Contact</th><th>Status</th><th>Joined</th></tr></thead><tbody>${subscribers.map((lead) => `<tr data-lead-row data-search="${esc(`${lead.name} ${lead.email} ${lead.phone}`.toLowerCase())}"><td><strong>${esc(lead.name)}</strong></td><td><a href="mailto:${esc(lead.email)}">${esc(lead.email)}</a><br><a href="tel:${esc(lead.phone)}">${esc(lead.phone)}</a></td><td><span class="status status-${lead.status === "subscribed" ? "published" : "archived"}">${esc(lead.status)}</span></td><td>${date(lead.consented_at)}</td></tr>`).join("")}</tbody></table></div>` : '<div class="empty"><h3>No VIP leads yet</h3><p>New popup submissions will appear here.</p></div>'}</section>
    <section class="panel campaign-history"><div class="panel-head"><div><p class="kicker">Performance record</p><h2>Campaign history</h2></div></div>${(campaigns || []).length ? `<div class="campaign-history-grid">${campaigns.map((c) => `<article><div><span class="status status-${c.status === "sent" ? "published" : "draft"}">${esc(c.status)}</span><small>${c.sent_at ? date(c.sent_at) : date(c.created_at)}</small></div><h3>${esc(c.subject)}</h3><p><strong>${Number(c.recipient_count || 0)}</strong> recipients</p></article>`).join("")}</div>` : '<div class="empty"><h3>No campaigns yet</h3><p>Your sent and draft campaigns will appear here.</p></div>'}</section>`);
  const offerForm = app.querySelector("#offer-settings");
  offerForm.addEventListener("input", () => updateMarketingPreview(offerForm, "offer"));
  const campaignForm = app.querySelector("#campaign-form");
  campaignForm.addEventListener("input", () => updateMarketingPreview(campaignForm, "email"));
  app.querySelector("#lead-search")?.addEventListener("input", (event) => {
    const query = event.currentTarget.value.trim().toLowerCase();
    app.querySelectorAll("[data-lead-row]").forEach((row) => {
      row.hidden = !row.dataset.search.includes(query);
    });
  });
  app.querySelector("#offer-settings").onsubmit = async (event) => {
    event.preventDefault(); const form = event.currentTarget, values = Object.fromEntries(new FormData(form));
    const value = { ...offer, title: values.title, description: values.description, button_label: values.button_label, dismiss_label: values.dismiss_label, delay_seconds: Number(values.delay_seconds), enabled: form.elements.enabled.checked };
    const { error: saveError } = await client.from("site_settings").upsert({ key: "lead_offer", value, updated_at: new Date().toISOString() });
    notice(saveError ? saveError.message : "VIP offer saved.", Boolean(saveError));
  };
  app.querySelector("#campaign-form").onsubmit = async (event) => {
    event.preventDefault(); const form = event.currentTarget, button = form.querySelector("button[type=submit]"), status = form.querySelector('[role="status"]');
    if (!confirm(`Send this email now to ${activeLeads.length} active subscriber${activeLeads.length === 1 ? "" : "s"}?`)) return;
    button.disabled = true; button.textContent = "Sending…"; status.textContent = "Sending the campaign. Keep this page open.";
    const { data, error: sendError } = await client.functions.invoke("marketing-send", { body: Object.fromEntries(new FormData(form)) });
    if (sendError || data?.error) { status.textContent = data?.error || sendError.message; button.disabled = false; button.textContent = `Send to ${activeLeads.length} subscribers`; return; }
    await marketing(); notice(`Resend accepted the campaign for ${data.sent} subscriber${data.sent === 1 ? "" : "s"}.`);
  };
}

function updateMarketingPreview(form, type) {
  form.querySelectorAll("input,textarea").forEach((input) => {
    const target = app.querySelector(`[data-${type}-preview="${input.name}"]`);
    if (target) target.textContent = input.value || target.dataset.placeholder || "";
  });
}

async function inbox() {
  const { data, error } = await client
    .from("contact_submissions")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    shell(
      `<div class="notice">Could not load messages: ${esc(error.message)}</div>`,
    );
    return;
  }
  records = data || [];
  renderInbox();
}

function renderInbox() {
  shell(
    `<section class="panel"><div class="panel-head"><div><h2>Contact submissions</h2><p>${records.length} message${records.length === 1 ? "" : "s"}</p></div><button id="inbox-email-settings">Email notification settings</button></div>${records.length ? `<div class="inbox-list">${records.map((r) => `<article class="inbox-item ${r.is_read ? "" : "unread"}"><header><strong>${esc(r.name)}</strong><span>${date(r.created_at)}</span></header><p><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>${r.phone ? ` · <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a>` : ""}</p><p class="inbox-message">${esc(r.message)}</p><div class="row-actions"><button data-toggle-read="${r.id}">${r.is_read ? "Mark unread" : "Mark read"}</button><button class="danger" data-delete-message="${r.id}">Delete</button></div></article>`).join("")}</div>` : '<div class="empty"><h3>No messages yet</h3><p>Inquiries submitted through the contact form will appear here.</p></div>'}</section>`,
  );
  app.querySelector("#inbox-email-settings").onclick = () => show("Email setup");
  app.querySelectorAll("[data-toggle-read]").forEach(
    (b) =>
      (b.onclick = async () => {
        const record = records.find((r) => r.id === b.dataset.toggleRead);
        const { error } = await client
          .from("contact_submissions")
          .update({ is_read: !record.is_read })
          .eq("id", record.id);
        if (error) {
          notice(error.message, true);
          return;
        }
        await inbox();
      }),
  );
  app.querySelectorAll("[data-delete-message]").forEach(
    (b) =>
      (b.onclick = async () => {
        if (!confirm("Delete this message? This cannot be undone.")) return;
        const { error } = await client
          .from("contact_submissions")
          .delete()
          .eq("id", b.dataset.deleteMessage);
        if (error) {
          notice(error.message, true);
          return;
        }
        await inbox();
        notice("Message deleted.");
      }),
  );
}

async function settings(section) {
  const key = section === "Business Information" ? "business" : "site";
  const { data, error } = await client
    .from("site_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  if (error) {
    shell(`<div class="notice">${esc(error.message)}</div>`);
    return;
  }
  const value = data?.value || {};
  shell(
    `<section class="settings-editor-intro"><div><p class="kicker">Visual website editor</p><h2>${section === "Business Information" ? "Keep every client touchpoint accurate." : "Manage website appearance and copy."}</h2><p>The preview updates as you type. Save when everything reads the way you want it to appear.</p></div><a href="/" target="_blank" rel="noopener">View website <svg aria-hidden="true" focusable="false" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a></section><div class="settings-workspace"><aside class="settings-live-preview">${settingsPreview(section, value)}</aside><section class="panel settings-panel"><div class="settings-panel-heading"><p class="kicker">Editing</p><h2>${section}</h2><p>These values are reused wherever they appear on the public website.</p></div><form id="settings-form" class="form-grid">${settingFields(section, value)}<div class="wide editor-actions"><button class="primary" type="submit">Save changes</button></div><p class="wide" role="status" aria-live="polite"></p></form></section></div>`,
  );
  const settingsForm = app.querySelector("#settings-form");
  if(key==="business")mountLocalPresence(settingsForm);
  if (key === "site") {
    const {auto_theme, fixed_theme, light_start, dark_start} = settingsForm.elements;
    function syncThemeControls() {
      const automatic = auto_theme.checked;
      fixed_theme.disabled = automatic;
      light_start.disabled = dark_start.disabled = !automatic;
      dark_start.setCustomValidity(automatic && light_start.value === dark_start.value
        ? "Choose different start times for light and dark mode." : "");
      app.querySelector(".site-copy-preview").classList.toggle("night-sample",
        automatic ? themeAtForm() === "dark" : fixed_theme.value === "dark");
    }
    function themeAtForm() {
      return themeAt({light_start:light_start.value, dark_start:dark_start.value});
    }
    settingsForm.addEventListener("input", syncThemeControls);
    syncThemeControls();
  }
  settingsForm.addEventListener("input", () => updateSettingsPreview(section, settingsForm));
  settingsForm.onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      out = { ...value, ...Object.fromEntries(new FormData(form)) },
      status = form.querySelector("[role=status]");
    if (key === "business") {
      for (const [field,title] of guestLinks) {
        out[field] = out[field].trim();
        if (out[field] && !validGuestLink(field,out[field])) {
          status.textContent = "Check the official HTTPS link for " + title + ".";
          form.elements[field].focus();
          return;
        }
      }
    }
    if (key === "site") {
      out.auto_theme = form.elements.auto_theme.checked;
      out.fixed_theme = form.elements.fixed_theme.value;
      out.light_start = form.elements.light_start.value;
      out.dark_start = form.elements.dark_start.value;
    }
    if (demoMode) {
      status.textContent = "Preview only. Sign in to save these settings.";
      return;
    }
    status.textContent = "Saving…";
    const { error } = await client
      .from("site_settings")
      .upsert({ key, value: out, updated_at: new Date().toISOString() });
    status.textContent = error ? error.message : "Settings saved.";
  };
}

function settingsPreview(section, value) {
  if (section === "Business Information")
    return `<div class="business-preview"><p class="kicker">Contact page preview</p><h3 data-preview="name">${esc(value.name || "Business name")}</h3><a data-preview="phone">${esc(value.phone || "Phone number")}</a><a data-preview="email">${esc(value.email || "Email address")}</a><p data-preview="address">${esc(value.address || "Business address")}</p><small data-preview="hours">${esc(value.hours || "Business hours")}</small><span data-preview="booking_url">Book an appointment <enive-arrow next aria-hidden="true"></enive-arrow></span></div>`;
  return `<div class="site-copy-preview"><p class="kicker" data-preview="home_eyebrow">${esc(value.home_eyebrow || "Homepage eyebrow")}</p><h3><span data-preview="home_heading">${esc(value.home_heading || "Homepage heading")}</span> <em data-preview="home_heading_accent">${esc(value.home_heading_accent || "Accent heading")}</em></h3><p data-preview="home_intro">${esc(value.home_intro || "Homepage introduction")}</p><hr><small data-preview="footer_kicker">${esc(value.footer_kicker || "Footer eyebrow")}</small><strong><span data-preview="footer_heading">${esc(value.footer_heading || "Footer heading")}</span> <em data-preview="footer_heading_accent">${esc(value.footer_heading_accent || "")}</em></strong></div>`;
}

function updateSettingsPreview(section, form) {
  form.querySelectorAll("input,textarea").forEach((input) => {
    const target = app.querySelector(`[data-preview="${input.name}"]`);
    if (!target) return;
    if (section === "Business Information" && input.name === "booking_url") return;
    target.textContent = input.value || input.previousElementSibling?.textContent || "";
  });
}

function settingFields(section, v) {
  const fields =
    section === "Business Information"
      ? [
          ["name", "Business name"],
          ["phone", "Phone"],
          ["email", "Email"],
          ["address", "Address"],
          ["hours", "Hours"],
          ["booking_url", "Booking URL"],
        ]
      : [
          ["seo_title", "Default SEO title"],
          ["seo_description", "Default SEO description"],
          ["announcement", "Announcement banner"],
          ["home_eyebrow", "Homepage eyebrow"],
          ["home_heading", "Homepage main heading"],
          ["home_heading_accent", "Homepage accent heading"],
          ["home_intro", "Homepage introduction"],
          ["services_eyebrow", "Services-page eyebrow"],
          ["services_heading", "Services-page main heading"],
          ["services_heading_accent", "Services-page accent heading"],
          ["services_intro", "Services-page introduction"],
          ["footer_kicker", "Footer eyebrow"],
          ["footer_heading", "Footer main heading"],
          ["footer_heading_accent", "Footer accent heading"],
        ];
  const prefs = appearanceSettings(v);
  const appearance = section === "Site Settings" ? `<fieldset class="wide appearance-settings">
    <legend>Website appearance</legend>
    <label class="check"><input type="checkbox" role="switch" name="auto_theme" ${prefs.automatic ? "checked" : ""}> Automatic light and dark mode</label>
    <p>Use each visitor’s local time. Turn this off to use one appearance all day.</p>
    <div>
      <label>Light mode starts<input type="time" name="light_start" required value="${prefs.light}"></label>
      <label>Dark mode starts<input type="time" name="dark_start" required value="${prefs.dark}"></label>
    </div>
    <label>When automatic mode is off<select name="fixed_theme">
      <option value="light">Always light</option>
      <option value="dark" ${prefs.fixed === "dark" ? "selected" : ""}>Always dark</option>
    </select></label>
  </fieldset>` : "";
  const resources = section === "Business Information" ? `<fieldset class="wide appearance-settings">
    <legend>Client resources</legend><p>Paste the official Google listing or hosted checkout and program links. Leave a field blank to hide it from the footer.</p>
    ${guestLinks.map(([key,name])=>`<label>${name}<input type="url" name="${key}" placeholder="https://" value="${esc(v[key]||"")}"></label>`).join("")}
  </fieldset>` : "";
  return appearance + resources + fields
    .map(
      ([k, l]) =>
        `<label class="${k.includes("description") || k.includes("intro") ? "wide" : ""}">${l}${k.includes("description") || k.includes("intro") ? `<textarea name="${k}">${esc(v[k] || "")}</textarea>` : `<input name="${k}" value="${esc(v[k] || "")}">`}</label>`,
    )
    .join("");
}

function notice(message, error = false) {
  const box = app.querySelector("#notice");
  if (!box) return;
  box.className = error ? "notice error" : "notice success";
  box.textContent = message;
  setTimeout(() => {
    box.textContent = "";
    box.className = "";
  }, 4000);
}
function esc(v) {
  return String(v ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
}
function date(v) {
  return v
    ? new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(v))
    : "—";
}
function title(v) {
  return v.charAt(0).toUpperCase() + v.slice(1);
}

init();

async function emailSetup() {
  const api=async(path,body)=>{
    const r=await fetch('/api/admin/email/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});
    const data=await r.json();if(!r.ok)throw new Error(data.error?.message||'Unable to update email setup.');return data.data;
  };
  let data;
  try {data=demoMode?{configured:false,sender:'ENIVÈ <security@helloenive.com>',marketingSender:'ENIVÈ <offers@helloenive.com>',recipient:'Your admin email',limits:{daily:80,monthly:2400},usage:{daily:0,monthly:0},recent:[]}:await api('status');}
  catch(e){shell(`<section class="panel"><p>${esc(e.message)}</p></section>`);return;}
  shell(`<section class="panel"><div class="panel-head"><div><h2>Connect Resend</h2><p>${data.configured?'A key is saved. Send a test to confirm delivery.':'Your domain is verified in Resend. Add a sending API key to connect this website.'}</p></div><span class="status status-${data.configured?'published':'draft'}">${data.configured?'Key connected':'Key needed'}</span></div><p>Create a sending-only key for helloenive.com in <a href="https://resend.com/api-keys" target="_blank" rel="noopener">Resend API Keys <enive-arrow out aria-hidden="true"></enive-arrow></a>. Paste it below. The key is encrypted on the server and never shown again.</p><form id="email-config-form" class="form-grid"><label class="wide">Resend API key<input name="api_key" type="password" autocomplete="off" spellcheck="false" required placeholder="re_…" maxlength="303" ${data.source==='cloudflare'?'disabled':''}></label><button class="primary" type="submit" ${demoMode||data.source==='cloudflare'?'disabled':''}>${data.configured?'Replace key':'Save connection'}</button><p role="status" class="wide"></p></form></section><section class="panel"><div class="panel-head"><div><h2>Check email delivery</h2><p>Account emails: ${esc(data.sender)}<br>Marketing: ${esc(data.marketingSender)}</p></div></div><p>A test goes only to ${esc(data.recipient)}. Check both your inbox and spam folder. Provider acceptance does not guarantee inbox delivery.</p><button class="primary" id="email-test" ${!data.configured||demoMode?'disabled':''}>Send test email to my admin address</button><p id="email-test-status" role="status"></p></section><section class="panel"><div class="panel-head"><div><h2>Sending limits</h2><p>The website stops sending at these limits instead of automatically upgrading.</p></div></div><p>${data.usage.daily} of ${data.limits.daily} email attempts today · ${data.usage.monthly} of ${data.limits.monthly} this month.</p><p>Marketing is limited to 40 recipients per campaign and 70 per day. Limits include failed or uncertain attempts, and reserve room for account recovery. These limits cover this website only; keep Resend on its Free plan and account for any other apps using the same account.</p><h3>Recent activity</h3>${data.recent.length?`<div class="table-wrap"><table class="content-table"><thead><tr><th>Type</th><th>Status</th><th>Recipients</th><th>Date</th></tr></thead><tbody>${data.recent.map(r=>`<tr><td>${esc(r.kind)}</td><td>${esc(r.state)}</td><td>${r.count}</td><td>${date(r.created_at)}</td></tr>`).join('')}</tbody></table></div>`:'<p>No email attempts yet.</p>'}</section>`);
  const contactSettings = data.contactNotifications || { enabled: true, recipient: demoMode ? "" : data.recipient };
  app.querySelector('.admin-main').insertAdjacentHTML('beforeend', `<section class="panel"><div class="panel-head"><div><h2>Contact form notifications</h2><p>Receive new website inquiries by email and keep a copy in the admin inbox. Reply directly to the email to reach the sender.</p></div></div>${!data.configured?'<p>Connect Resend above to enable email delivery. Contact messages will still be saved in the admin inbox.</p>':''}<form id="contact-email-form" class="form-grid"><label class="check wide"><input type="checkbox" name="enabled" ${contactSettings.enabled?'checked':''}> Email me new contact submissions</label><label class="wide">Send inquiries to<input type="email" name="recipient" value="${esc(contactSettings.recipient)}" autocomplete="email" maxlength="254" required></label><button class="primary" type="submit" ${demoMode?'disabled':''}>Save notification settings</button><p class="wide" role="status"></p></form></section>`);
  app.querySelector('#contact-email-form').onsubmit=async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector('button'),status=form.querySelector('[role=status]');button.disabled=true;
    try {await api('contact-settings',{enabled:form.elements.enabled.checked,recipient:form.elements.recipient.value});status.textContent='Contact notification settings saved.';}
    catch(error){status.textContent=error.message;}
    finally{button.disabled=false;}
  };
  app.querySelector('#email-config-form').onsubmit=async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector('button'),status=form.querySelector('[role=status]');button.disabled=true;
    try {await api('configure',Object.fromEntries(new FormData(form)));form.reset();await emailSetup();notice('Resend key saved securely. Send a test to confirm delivery.');}
    catch(e){status.textContent=e.message;button.disabled=false;}
  };
  app.querySelector('#email-test').onclick=async event=>{
    event.currentTarget.disabled=true;const status=app.querySelector('#email-test-status');status.textContent='Requesting test email…';
    try {const result=await api('test',{});status.textContent=result.message;}catch(e){status.textContent=e.message;}
  };
}
