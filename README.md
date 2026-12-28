# ENIVÈ Wellness & Aesthetics

Responsive website and admin CMS using Vite, vanilla JavaScript and Cloudflare Workers, D1 and R2. Supabase is no longer required. The `js/supabase.js` filename is retained as a compatibility adapter; it calls this site's Cloudflare API, not Supabase.

## Cloudflare deployment

- Worker: `enive-website`
- Preview: https://enive-website.enive.workers.dev
- D1 database: `enive` (schema and existing website content seeded)
- R2 bucket: `enive-media` (private; images served through `/media/`)
- Approved administrator: `enive234@gmail.com`

Run `npm ci`, `npm run build`, and `npm run cf:deploy` to update the site. Run `npm run cf:migrate` for new remote database migrations. Keep the existing database and bucket; do not recreate them. Secrets belong in Wrangler secrets, never in browser JavaScript or Git.

## Remaining account configuration

### Administrator login

The custom ENIVÈ login page at `/admin/login.html` uses email and password with `AUTH_MODE=password`. Credentials are stored as salted PBKDF2 verifiers with a separate `AUTH_PASSWORD_PEPPER` Wrangler secret. Never rotate or overwrite that secret routinely; changing it requires a password reset. New passwords require at least 12 characters; existing passwords continue to work. Sessions use random tokens in Secure, HttpOnly, SameSite cookies; only token hashes are stored in D1. Sessions expire after 12 hours, logout revokes the session, and password changes invalidate all sessions. Login attempts have database-backed per-IP and global rate limits.

Password recovery at `/admin/password-recovery.html` now requires a fresh eight-digit email code for every reset. The ENIVÈ form progresses from email to code to password; old Access sessions cannot reset a password. Codes expire after ten minutes, allow five guesses, and are stored only as keyed hashes. A successful verification yields a single-use reset token kept only in page memory; requesting another code invalidates prior proofs. Reset consumption is atomic, and password changes invalidate all login sessions. The legacy `/api/admin/recover-password` route returns 410 even with a valid Access JWT.

### Email and domain configuration

The production custom domains are attached to Cloudflare. The login page links to `/admin/password-recovery.html`, served by the Worker using the same fresh-code recovery flow. The old `/admin/reset-password` URL is still intercepted by a legacy zone-level Access rule; current deployment credentials cannot modify that rule. A Resend key is saved in the encrypted admin integration store; an environment secret, if set later, takes precedence. Manage the connection at Admin → Email setup. Use its test button to confirm actual inbox delivery; automated tests mock the email provider.

The former GitHub Pages address redirects to `helloenive.com`. GitHub Actions tests and builds the project, then publishes only those legacy redirects. The production application is deployed with Wrangler, so GitHub Pages never serves a copy with missing APIs.

### Marketing and booking

The subscriber form and unsubscribe links use D1. Promotional email delivery requires a verified sending domain and an external sending service: this implementation supports Resend. Add its credential with `npx wrangler secret put RESEND_API_KEY`; no campaigns are sent during setup. Delivery currently supports audiences of at most 40 subscribers. Larger audiences are rejected before sending and require queued delivery before use. It is not a full bulk-email platform and does not send SMS.

Booking continues through AestheticsPro (`https://aespro.biz/AFRY4FP`), editable under Business Information. Cloudflare hosts the website, API, database and images; it does not replace the appointment system or provide an email inbox here. Contact messages are stored in the admin inbox and also emailed through Resend. Admin → Email setup → Contact form notifications controls the recipient and on/off setting. The default recipient is the administrator email. Notifications set Reply-To to the visitor and preserve the inbox record if sending fails; check Email setup recent activity for delivery status. Email failures are not retried automatically.

## Local development and verification

- `npm run dev`: front-end preview with bundled content fallback when the backend is unavailable.
- `npm run cf:dev` builds the site, applies pending local D1 migrations and serves the local D1/R2 preview at http://localhost:8791.
- `npm test`: backend security and functional regression tests with an isolated SQLite database, test-signed JWTs and mock image storage. Does not send emails or mutate production data.

Admin API access requires a valid password session when password mode is enabled. The UI-only demo is available through Vite on localhost at `/admin/index.html?demo=1`; demo mode is disabled on deployed hosts.

## Editing content

The dashboard covers pages, services, galleries, testimonials, blog posts, promotions, announcements, About providers, marketing subscribers, inbox and settings. Slugs are generated automatically, with numeric suffixes for duplicate titles, and existing URLs stay fixed when titles change. Provider profiles appear on About when published, ordered by sort order. Drafts and archived profiles stay hidden. The former provider URL redirects to About.

Blog articles at `/blog/your-slug` are rendered from published D1 content. Published articles enter the sitemap automatically. Uploaded images support JPEG, PNG and WebP; image writes require verified admin access. Before-and-after results require recorded consent to appear publicly.

## Launch content review

Review the final provider photo and biography, approved testimonials, legal pages, gallery permissions and promotion wording before public launch. No legal or medical approval is implied by deployment. Confirm mobile layouts, booking links, administrator sign-in and domain email service after DNS changes.

## On-page and technical SEO

Public HTML runs through `cloudflare/seo.js`. The Worker renders published service content from D1 using the same `js/service-renderer.js` renderer as the browser, with local consultation copy in `js/seo-content.js`. CMS SEO titles/descriptions override authored defaults. The browser reuses the server's service catalog snapshot to keep treatment selection aligned with the rendered menu. Supporting public pages receive crawlable content and navigation; legal pages preserve the existing fallback text when no CMS document is published.

`/sitemap.xml` is generated from published CMS records. Unpublished services and articles return 404. Empty journal/testimonial pages and legal placeholders receive `noindex` and are excluded from the sitemap; publishing real content makes them eligible automatically. The static `public/sitemap.xml` is a fallback only; the deployed Worker serves the authoritative sitemap.

Canonical HTML URLs retain `.html`. Extensionless aliases, www, the public workers.dev hostname and legacy paths redirect to the preferred public URL. Admin/API paths preserve their origin and authentication. Explicit asset handling keeps the homepage and admin index reachable without extension stripping. Do not remove Worker-first routing: it enforces status codes, dynamic sitemap generation and rendering.

Fonts are self-hosted in `public/assets/fonts` with OFL licenses. Vite generates responsive service-image variants during builds. The promotional offer is an optional button, so it does not cover the initial page content.

Run `npm test`, `npm run build`, and `node scripts/seo-audit.mjs https://helloenive.com`. For a local crawl, start `npm run cf:dev` and run `node scripts/seo-audit.mjs http://localhost:8791`; using `--host localhost` prevents the production canonical-host redirect in Wrangler's local preview. SEO verification is documented in `docs/seo-verification.md`.

### Visitor tools

The standard local preview uses built-in consultation questions. For the Workers AI preview run `npm run cf:ai` on port 8792 with Wrangler signed in. It uses separate local D1 and media storage. Only the AI binding is remote. The “What to ask” button sends a category slug and language. Cloudflare receives a fixed topic prompt and returns a suggested question. There is a 32-generation daily cap per database, with caching by topic and language. If unavailable the guide uses a prepared question. Visitor text, treatment prices and appointments are excluded from the cloud model.

Business Information contains optional HTTPS links for Google reviews, gift cards, memberships and rewards. These are links to hosted services. Blank fields stay hidden. Use Before & After to publish two distinct images with confirmed consent. Removing consent hides both media URLs from public requests. Visitors can remove saved treatments through Saved and Compare. Favorites stay in that browser.
