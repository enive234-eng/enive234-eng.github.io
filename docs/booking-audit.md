# ENIVÈ mobile booking audit

## Visitor journey

Chrome mobile emulation covered the home, injectables, journal and Botox pages at 320, 375, 390 and 430 CSS pixels. Each landing screen had one reachable booking action, Call and Chat. No horizontal overflow or failed image loads appeared in these checks. On the 390 × 844 Botox screen the original consultation link began about 927 pixels down. Visitors can now tap a 44-pixel Book action immediately. It hides when the main link comes into view. Chat opened in English and switched to Spanish and back.

The configured AestheticsPro link opened the scheduler. Both In Person and Virtual offered Consultation. The scheduler then lists provider, time, client information and summary steps. Testing stopped before reserving a slot or entering personal information. Some scheduler controls measured 36–38 pixels high. Ask AestheticsPro about larger touch targets and a supported website booking completion report. Verify on physical iOS and Android devices when possible.

## Initial page resources

| Page | Before, KiB | After, KiB |
| --- | ---: | ---: |
| Home | 960 | 599 |
| Injectables | 657 | 620 |
| Journal | 945 | 572 |
| Botox | 604 | 568 |

Single cold local Chrome runs at 390 × 844 measured same-origin resource decodedBodySize 1.3 seconds after DOMContentLoaded. These figures exclude the HTML document, external services and later interaction downloads. The journal now includes article summaries in the HTML. Check real loading times in production separately.

## Admin dashboard

Booking performance covers the last 30 calendar days in Central time. The start rate divides first booking clicks per page load by visible page loads. Repeat clicks are excluded. Each page uses its own traffic source. For example, use utm_medium=email, utm_medium=social or utm_medium=cpc on campaign links. A visitor who goes from a campaign landing page to another ENIVÈ page may appear under internal traffic on that next page. The counts cannot identify individual visitors or attribute a completed appointment to a specific campaign.

For each day, enter only confirmed website appointments by date booked. Saving again replaces that day's number. Enter zero for a verified zero and leave unknown days blank. Do not enter names, contact information or treatment details. The admin report requires the Cloudflare backend and migration 0010. Local test clicks are separate from production.

## Search checks

Run node scripts/seo-audit.mjs http://127.0.0.1:8791 against a built Cloudflare preview. It checks indexable URLs, titles, descriptions, canonical URLs, business address and map, service areas, provider references, redirects and missing pages. Sugar Land is the practice location. Houston is a concierge service area.
