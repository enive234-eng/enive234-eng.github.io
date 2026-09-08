# ENIVÈ maintenance verification — September 7, 2026

Implemented:
- Admin → FAQs: create/edit questions and answers for the homepage and eight service pages, choose draft/published/archived, display order, and filter by page. All published questions render in the initial HTML, without the former six-question cutoff. Existing service FAQ fields were empty in production; existing generic/service-specific FAQ copy was preserved in the new table.
- Admin → Email setup: owner-authenticated, same-origin configuration of a sending-only Resend key, encrypted with AES-GCM using the existing server secret. The key is not returned to the browser or exposed through public data APIs. Cloudflare RESEND_API_KEY, if present, takes precedence. Password recovery and marketing share this connection.
- Email attempts stop at 80/day and 2,400/month; marketing stops at 70/day and 40 recipients/campaign. Failed and uncertain attempts count conservatively. Repeated same-day campaigns are rejected. Marketing uses one idempotent batch request. Recovery retains single-use proof and session revocation.
- Exact normalized same-day contact duplicates create one inbox record. New contacts and VIP subscriptions have hourly per-IP and daily application limits. Existing customer records were not deleted.
- Static assets bypass Worker execution. Public HTML has a 60-second edge cache; uploaded media has an edge cache. Browser requests reuse embedded settings and identical queries, and fetch only content needed by the page.
- Fixed blog cards linking to an obsolete route, admin previews incorrectly prefixing local asset paths, image removal before a successful content save, and uncaught browser API network failures. Media deletion refuses files still referenced by CMS records or settings. Previous replacement images are retained to protect content and cached pages.

Validation:
- 21 automated tests pass, including authentication/recovery, FAQ publishing, private encrypted keys, concurrent email limits, duplicate contacts, and idempotent mocked batch delivery.
- Production build succeeds.
- Local sitemap audit: 12 indexable URLs, unique titles, one H1 and canonical per page, valid JSON-LD, redirect consolidation, and real 404 responses.
- Local and live browser audits: 20 public pages at 390px and 1440px, including all service and legal pages. No JavaScript errors, broken images, or horizontal overflow detected.
- Admin photo fields use the native phone/tablet photo picker or camera, accept mobile photo selections, resize oversized photos before upload, and show a ready-to-save preview. Verified with iPhone 13 and iPad browser profiles using a 15MB source photo, including both Before and After fields.
- All admin sections opened in the local authenticated browser. FAQ save/publish, page filtering, encrypted key configuration, and Services/Provider/FAQs/Email setup at 390px and 1440px passed. Blank FAQ display order defaults to zero; table accessibility labels are contained to prevent mobile overflow. FAQ publication and key configuration are tested with local-only data. No real email is sent by the audit.
- Remote D1 backup taken before migration 0005; backup is outside the repository with restricted filesystem permissions.

Outstanding account checks:
- Owner confirmed helloenive.com is Verified in Resend. The production website had no RESEND_API_KEY secret. Owner must add a sending-only API key in Admin → Email setup, then use the test button and confirm receipt. Mocked acceptance is not evidence of actual inbox delivery.
- The domain's Cloudflare Website plan is Free. Account billing/subscription inspection returned HTTP 403, so Workers/R2 paid subscriptions could not be verified. No paid plan or upgrade was activated by this work.
- Application email limits cover this website only. Other applications using the same Resend account consume the same allowance. These controls cannot cancel existing subscriptions or guarantee a $0 account bill.
- Keep Resend and Workers on their Free plans; inspect R2 storage and operation usage. Replaced image files are retained, so storage should be reviewed as the content library grows.
- Search Console already confirmed homepage indexing and sitemap acceptance. Google controls rankings and sitelinks; neither can be forced through sitemap submission.

Provider references checked:
- https://resend.com/pricing
- https://resend.com/docs/api-reference/emails/send-batch-emails
- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/workers/static-assets/binding/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/r2/pricing/
