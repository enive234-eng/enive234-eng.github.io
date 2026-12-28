// Build Live Server's sample journal from the journal seed migrations only.
// Never export drafts, visitor data or private admin changes from a real database.
import {DatabaseSync} from "node:sqlite";
import {readFileSync, writeFileSync} from "node:fs";

const db = new DatabaseSync(":memory:");
for (const migration of ["0001_initial", "0006_journal", "0008_education", "0009_treatment_reading", "0011_journal_edition", "0012_treatment_science"]) {
  db.exec(readFileSync(new URL(`../cloudflare/migrations/${migration}.sql`, import.meta.url), "utf8"));
}
// Original public dates from each article’s BlogPosting metadata. New guides remain previews.
const publication = {
  "enive-first-visit":"2026-12-25T02:49:19Z",
  "enive-hosting":"2026-12-25T02:49:19Z",
  "enive-pricing":"2026-12-25T02:49:19Z",
  "enive-reading-photos":"2026-12-25T04:52:07Z",
  "enive-laser-areas":"2026-12-25T04:52:07Z"
};
const posts = db.prepare(`
  SELECT b.id, b.category_id, b.slug, b.title, b.excerpt, b.body, b.featured_image_path, c.name AS category
  FROM blog_posts b JOIN blog_categories c ON c.id=b.category_id
  WHERE b.status='published' AND (b.published_at IS NULL OR datetime(b.published_at)<=CURRENT_TIMESTAMP)
  ORDER BY c.slug = 'treatment-science' DESC, b.rowid ASC
`).all().map(({category, ...post}) => ({...post, published_at:publication[post.id] || null, preview:!publication[post.id], blog_categories:{name:category}}));
db.close();
writeFileSync(new URL("../pages/journal-preview.json", import.meta.url), JSON.stringify(posts, null, 2)+"\n");
