# ENIVÈ search visibility

## Launch and measurement

1. In Admin → Growth → Visibility & SEO, paste only the public verification values supplied by Google Search Console and Bing Webmaster Tools. Verify ownership in each provider and submit https://helloenive.com/sitemap.xml. Inspect the homepage, one treatment and one Journal article for the selected canonical and indexing status.
2. For reporting, configure GSC_CLIENT_ID, GSC_CLIENT_SECRET, GSC_REFRESH_TOKEN and BING_WEBMASTER_KEY as Worker secrets. Use read-only Google search analytics access. Set GSC_PROPERTY if using a domain property instead of the default URL prefix. Never paste these credentials into verification fields.
3. In Business Information, add the practice’s official Google Business Profile and reviews links separately. Check the name, suite, phone, appointment requirements and booking URL against Google, Apple Business Connect and Bing Places. List Sugar Land as the studio and Greater Houston as a service area. Record each listing URL, owner and last checked date.
4. The hourly check samples two pages. Run the full admin audit after changes. On release run `node scripts/seo-audit.mjs https://helloenive.com`. Fix broken links first, then inspect pages with duplicate intent before changing canonicals. Keep thin pages out of the sitemap until they have distinct information.
5. Every four weeks compare impressions, clicks, queries, referral categories and booking starts with the preceding period. Validate completed bookings separately in the scheduling system. Missing referrers and unconnected providers leave gaps in attribution. Record dates of site changes alongside the results.

## Local mentions

Check existing provider directories and professional memberships before requesting new listings. Prioritize accurate practice listings and editorial resources used by local readers. Track the organization, public page, contact date and verified link. Sample request for an existing affiliation, for the owner to review before sending:

> Could you check our member listing against https://helloenive.com/ and update the Sugar Land address, phone and appointment link if needed? Thank you.

## Journal calendar

Each row is a proposed month. Select one question per article. Start with a short answer, show an example, explain uncertainty, and link to the corresponding service and appropriate primary sources. Verify current labeling, professional guidance and evidence with a clinician. Record a reviewer’s actual name, credentials and date only after review of that version. Use original diagrams or consented photographs. Update an existing article when search intent overlaps.

| Month | Reader question | Reader question | Internal destination |
| --- | --- | --- | --- |
| 1 | Why do some lines remain when my face is relaxed? | How do I compare two injectable estimates? | Injectables |
| 2 | What does a filler label tell me? | How should I describe lip shape at a consultation? | Kysse and Lyft |
| 3 | What is a hair growth cycle? | Why does a laser consultation include skin and hair color? | Laser hair removal |
| 4 | What does skin texture mean in a clinical exam? | What is the difference between a scar and a dark mark? | Skin and aesthetics |
| 5 | What questions should I ask about hair shedding? | How are scalp photographs standardized? | PRP hair consultation |
| 6 | How do I read a clinical trial result? | What is the difference between an average outcome and my own? | Medical weight loss |
| 7 | What does a hydration assessment involve? | What information belongs on a written infusion estimate? | IV hydration |
| 8 | What does a device clearance cover? | What should I ask about radiofrequency settings? | RF microneedling |
| 9 | How do I read an ingredient list? | What should I bring to a skin routine review? | Signature facial |
| 10 | How can I check a clinician’s credentials? | How should I document progress between visits? | Consultations |
