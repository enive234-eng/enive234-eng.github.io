import { slugify } from "./uploads.js";

// Keep saved addresses stable, even when their titles change.
export async function automaticSlug(client, table, title, existingSlug) {
  if (existingSlug) return existingSlug;
  const base = slugify(title);
  let candidate = base;
  for (let suffix = 2; ; suffix++) {
    const { data, error } = await client.from(table).select("slug").eq("slug", candidate).limit(1);
    if (error) throw new Error("Could not create the web address. Please try saving again.");
    if (!data?.length) return candidate;
    candidate = `${base}-${suffix}`;
  }
}
