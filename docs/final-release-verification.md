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

Production deployment and subsequent read-only checks are recorded in the release commit follow-up.
