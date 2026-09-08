# ENIVÈ on-page and technical SEO verification

Published to https://helloenive.com on September 7, 2026 (September 8 UTC).

## Implemented

- Focused local titles, descriptions and social metadata for the homepage, all eight services and supporting public pages. Explicit CMS SEO overrides are preserved.
- Local service H1s, consultation planning, service-specific pricing questions, provider/contact links and related-service navigation. Existing treatment prices remain CMS-controlled.
- A shared server/browser service renderer that serves complete service content in the initial HTTP response. The client uses the same catalog snapshot for treatment selection.
- Crawlable navigation and initial content for About, Contact, Gallery, Testimonials and Journal. Published articles receive server-rendered text and metadata. Existing legal fallback text is preserved without inventing legal terms.
- MedicalBusiness and WebSite structured data, service descriptions and breadcrumbs; published articles receive BlogPosting data with an author only where a published provider is attached. No fabricated reviews, ratings or credentials were added to structured data.
- An automatically generated sitemap at the existing `/sitemap.xml` URL. It includes published service categories and article URLs. Placeholder legal pages and empty journal/testimonial pages are excluded and carry `noindex` until published content exists.
- Permanent canonical redirects for public www/Workers preview origins, extensionless page aliases and legacy URLs. Canonical HTML URLs retain their `.html` extension. Missing/unpublished services and articles return HTTP 404.
- Self-hosted, licensed fonts; responsive service-image variants; improved small-text contrast; preservation of image dimensions and cache behavior.
- An optional offer button replaces the automatic modal, keeping the initial page available to visitors. Existing Cloudflare analytics is allowed by the Content Security Policy instead of generating a blocked-script error.

## Verification

- Production build and deployment succeeded.
- All 16 backend/security/SEO regression tests passed. Added coverage checks draft exclusion, dynamically published sitemap entries, public redirects, real 404 responses, escaped CMS content and removed treatment fallback behavior.
- The live HTTP audit passed for all 12 currently indexable URLs: status 200, one canonical URL, one initial H1, unique title, description, meaningful initial content and valid JSON-LD. Missing-page and redirect checks passed.
- Chrome tests at 390px and 1440px checked the homepage, injectables, IV hydration, About and Contact. No horizontal overflow, broken loaded images or JavaScript page errors were found. Treatment selection changed the displayed option correctly. Services, About and Contact were readable with JavaScript disabled.
- The optional offer button was tested on mobile: no automatic modal, successful opening and dismissal, and no form submission.
- Live admin redirect and login-page access were checked. No production credentials were changed, no database migrations were needed for SEO, and no marketing or recovery emails were sent.

## Final live Lighthouse mobile results

| Page | Performance | SEO | Accessibility | Best practices |
| --- | ---: | ---: | ---: | ---: |
| Homepage | 92 | 100 | 96 | 100 |
| Injectables | 91 | 100 | 100 | 100 |

Both runs reported zero layout shift and zero total blocking time. Largest Contentful Paint was approximately 3.1 seconds in the simulated mobile runs. These are lab results, not a guarantee of field Core Web Vitals or rankings. Remaining opportunities include CSS reduction, additional image sizing and homepage contrast refinements. Real-user Core Web Vitals should be reviewed after sufficient traffic has accumulated.

## Google-side follow-up

Ownership verification, sitemap submission and homepage indexing were confirmed from the owner's Search Console screenshots. The sitemap URL is unchanged; its page count is now lower because empty/placeholder pages are excluded. Do not restore placeholders to the sitemap merely to increase the page count.

Use Search Console URL Inspection to request indexing of the updated homepage and priority service pages. Review the rendered HTML and selected canonical there. Individual service-page indexing and rankings cannot be confirmed by our website tests; Google determines them. Search Console performance data was still processing at the time of the owner's screenshot.

Google Business Profile completion, external local listings, review acquisition and new provider-reviewed articles remain separate work from this on-page/technical delivery.

## Maintenance

- Run `npm test` and `npm run build` after changes.
- Run `node scripts/seo-audit.mjs https://helloenive.com` after deployment.
- Keep CMS SEO fields, treatment information and business details accurate.
- Publish substantive legal documents and articles through the CMS when ready; sitemap inclusion and indexability update automatically.
- For local testing, use `npx wrangler dev --host localhost --port 8788` followed by `node scripts/seo-audit.mjs`.
