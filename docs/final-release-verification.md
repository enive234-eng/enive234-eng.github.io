# Final release verification — September 8, 2026

## Changes included

- Removed the homepage Why ENIVÈ editorial section.
- Blog remains in the footer and is removed from desktop and mobile primary navigation. The server-rendered footer also includes it.
- Slugs are hidden throughout the admin, generated from names/titles, disambiguated with numeric suffixes, and preserved on edits.
- Replaced diagonal emoji-prone link arrows with SVG arrows across static and dynamic pages and admin previews.
- Contact submissions retain the admin inbox record and send an email through the existing encrypted Resend connection. Email setup controls the recipient and enabled setting; replies address the visitor. Duplicate submissions send one notification. Failures remain visible in email activity and do not discard the inquiry. No automatic delivery retries.
- Draft provider identities are excluded from public blog author data.
- Password-authenticated CMS, storage and marketing writes require same-origin requests. CMS links reject executable URL schemes. New passwords require 12–128 characters; existing credentials are preserved.
- GitHub Actions validates the project and publishes legacy-host redirects, rather than an API-less duplicate application. Cloudflare remains the production host.

## Verification

- 31 automated functional/security tests pass, using isolated SQLite and mocked email delivery.
- Production build passes; dependency audit reports zero known vulnerabilities in production and development dependencies.
- Local browser: 20 public pages at 390px and 1440px (40 checks), with no JavaScript exceptions, broken images, horizontal overflow or navigation regressions.
- Local authenticated admin: all 16 sections at both widths (32 checks), with no JavaScript exceptions or horizontal overflow.
- Browser workflows: login/logout; blog create/edit/duplicate title/publish; provider and treatment creation; category and existing-page saves; FAQ creation; gallery image upload and retrieval; before-and-after editor; contact form submission; notification settings; mobile menu open/close.
- Local SEO audit passes for the 12 initially indexable URLs, JSON-LD, canonicals, redirects and 404s.
- Reviewed mobile website and email-settings screenshots.
- Production database migrations were already applied. A restricted local backup was taken outside the repository before deployment. No production content or credentials were replaced by test fixtures.
- Production has an encrypted Resend integration and records one previously accepted test email. This review did not send real messages, reset the production password or claim confirmed mailbox delivery.

## Production verification

- Deployed to helloenive.com and www.helloenive.com; final Worker version `537f8cb1-ac83-4871-8f68-3360170a5d9b`.
- Live browser: all 40 public page/viewport checks pass after the prior edge cache expired.
- Live SEO audit: 12 indexable URLs, valid structured data, canonical redirects and real 404s pass.
- Live anonymous checks: admin redirects to login; admin APIs return 401; public inbox access returns 403; private integrations are not exposed; public settings include only the approved website keys.
- The legacy zone-level Access rule intercepts the old reset-password address. The login now links to `/admin/password-recovery.html`, mapped to the same recovery form with fresh emailed-code verification. The new route and 12-character password fields return correctly on production. Deployment credentials cannot edit the old zone-level rule, which remains on the old address.
- GitHub Actions tests/build and legacy redirect deployment succeeded for the main release. The old GitHub Pages site now points to the Cloudflare website.
- Production password login and mailbox receipt were not exercised with the owner's credentials. The corresponding authenticated flows were verified against the isolated local backend; no real messages were sent during this audit.
