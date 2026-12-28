import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { services } from '../../js/content.js';
import { normalizeCategory, renderServiceHtml } from '../../js/service-renderer.js';
import { entries, treatmentPage } from '../../js/discovery.js';
import { productPhotos } from '../../js/product-images.js';

test('injectable cards link to matching detail photos', () => {
  const category=services.find(c=>c.slug==='injectables');
  const menu=renderServiceHtml(category,services);
  assert.equal(menu.match(/class="product-card"/g).length,category.items.length);
  for (const entry of entries([category])) {
    assert.ok(menu.includes('/treatments/'+entry.item.slug+'"'));
    const key=entry.item.slug.slice('injectables-'.length);
    if (!productPhotos.has(key)) continue;
    const path='/assets/images/products/'+key+'.webp';
    assert.ok(existsSync(new URL('../..'+path,import.meta.url)));
    assert.ok(menu.includes(path));
    assert.ok(treatmentPage(entry).includes(path));
  }
});

test('admin upload replaces the preview image in both views without becoming the category hero', () => {
  const category={slug:'injectables',name:'Injectables',services:[
    {name:'Botox',slug:'injectables-botox',image_path:'uploads/new shot.jpg',short_description:'A custom description.'},
  ]};
  const service=normalizeCategory(category);
  assert.equal(service.image_path,'');
  const menu=renderServiceHtml(service,[service]);
  assert.match(menu,/A custom description/);
  for(const html of [menu,treatmentPage(entries([category])[0])]){
    assert.ok(html.includes('/media/service-images/uploads/new%20shot.jpg'));
    assert.ok(!html.includes('/products/botox.webp'));
  }
});

test('all service menus and treatment pages share unique, locally available photos', () => {
  const photos=new Set();
  for(const category of services) {
    const menu=renderServiceHtml(category,services);
    assert.equal(menu.match(/class="product-card"/g)?.length,category.items.length,category.slug);
    for(const entry of entries([category])){
      const page=treatmentPage(entry);
      const photo=page.match(/<img [^>]*src="([^"]+)"[^>]*class="product-photo/)[1];
      assert.ok(existsSync(new URL('../..'+photo,import.meta.url)),photo);
      assert.ok(menu.includes('src="'+photo+'"'));
      assert.ok(menu.includes('/treatments/'+entry.item.slug+'"'));
      assert.ok(!photos.has(photo),entry.item.slug);
      photos.add(photo);
    }
  }
});
