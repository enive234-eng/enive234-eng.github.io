import { test } from 'node:test';
import assert from 'node:assert/strict';
import { automaticSlug } from '../../js/admin/slugs.js';

function clientWith(slugs, error = null) {
  return { from() { return { select() { return { eq(key, value) {
    return { async limit() { return { data: slugs.includes(value) ? [{ slug: value }] : [], error }; } };
  } }; } }; } };
}

test('generates readable addresses from titles and accented names', async () => {
  assert.equal(await automaticSlug(clientWith([]), 'blog_posts', 'Benefits of IV Hydration!'), 'benefits-of-iv-hydration');
  assert.equal(await automaticSlug(clientWith([]), 'providers', 'ENIVÈ Wellness'), 'enive-wellness');
});

test('preserves existing addresses when a title changes without a lookup', async () => {
  assert.equal(await automaticSlug(null, 'page_content', 'New title', 'privacy-policy'), 'privacy-policy');
});

test('finds an available address for duplicate titles', async () => {
  assert.equal(await automaticSlug(clientWith(['skin-care', 'skin-care-2']), 'blog_posts', 'Skin Care'), 'skin-care-3');
});

test('fails clearly when address availability cannot be checked', async () => {
  await assert.rejects(automaticSlug(clientWith([], { message: 'offline' }), 'services', 'Facial'), /Please try saving again/);
});
