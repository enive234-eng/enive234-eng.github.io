import {test} from 'node:test';
import assert from 'node:assert/strict';
import {services} from '../../js/content.js';
import {entries,treatmentPage,indexable} from '../../js/discovery.js';
import {createGuide} from '../../js/guide-model.js';
import {guideQuestions,treatmentGuide} from '../../js/treatment-guide.js';

test('each visit guide has planning details or a sourced advisory',()=>{
  const all=entries(services);
  assert.equal(all.length,46);
  for(const entry of all){
    const html=treatmentPage(entry);
    assert.ok(html.includes('data-treatment-slug="'+entry.item.slug+'"'));
    if (/retatrutide|exosome/.test(entry.item.slug)) {
      assert.match(html,/www.fda.gov/);
      assert.doesNotMatch(html,/data-book|Compare /);
      assert.equal(indexable(entry),false);
    } else {
      for(const q of guideQuestions.slice(0,3)) assert.ok(html.includes(q),entry.item.slug);
      if(indexable(entry)) assert.match(html,/How much is .+? in (Sugar Land|Greater Houston)\?/);
      else assert.ok(html.includes(guideQuestions[3]));
      assert.doesNotMatch(html,/Retatrutide|Exosome Add-On/);
    }
  }
});

test('informational entries are excluded from chat offers',()=>{
  const ask=createGuide(services);
  assert.doesNotMatch(ask('weight loss options')[0],/Retatrutide/);
  assert.match(ask('book retatrutide')[0],/investigational/);
  assert.match(ask('exosome add-on')[0],/FDA/);
});

test('expanded guides include distinct copy, images, FAQs and local search descriptions',async()=>{
  const {visitGuides}=await import('../../js/visit-guides.js');
  const {searchCopy}=await import('../visibility.js');
  const all=entries(services);
  const summaries=new Set();
  for(const [slug,guide] of Object.entries(visitGuides)){
    const entry=all.find(e=>e.item.slug===slug);
    assert.ok(entry && indexable(entry),slug);
    assert.deepEqual(treatmentGuide(entry).rows.slice(0,guideQuestions.length).map(row=>row.question),guideQuestions);
    const html=treatmentPage(entry);
    for(const text of [guide.intro,guide.prep,guide.question,...guide.faq])assert.ok(html.includes(text),slug+' '+text);
    assert.match(html,/class="product-photo/);
    const place=slug.startsWith('concierge-')?'Greater Houston':'Sugar Land';
    const copy=searchCopy(entry.item,place);
    assert.ok(copy.title.includes(place));
    summaries.add(copy.description);
  }
  assert.equal(summaries.size,8);
  assert.equal(indexable(all.find(e=>e.item.slug==='iv-hydration-ignite')),false);
});

test('public cost answers reflect current rates and honor edited FAQs',()=>{
  const entry=entries(services).find(e=>e.item.slug==='injectables-botox');
  const item={...entry.item,price_label:'$17 / unit'};
  const html=treatmentPage({...entry,item});
  assert.match(html,/Botox at \$17 per unit/);
  assert.doesNotMatch(html,/Botox at \$12 per unit/);
  item.faq=[{question:guideQuestions[3],answer:'Contact the studio for a quote.'}];
  assert.match(treatmentPage({...entry,item}),/Contact the studio for a quote/);
  assert.doesNotMatch(treatmentPage({...entry,item}),/Botox at \$17 per unit/);
});
test('tagged AI arrivals are recognized without overriding paid or unrelated referrals',async()=>{
  const {channelFor}=await import('../../js/booking-events.js');
  assert.equal(channelFor('','','helloenive.com','chatgpt.com'),'ai');
  assert.equal(channelFor('paid','','helloenive.com','chatgpt.com'),'paid');
  assert.equal(channelFor('','','helloenive.com','fakechatgpt.com'),'direct');
  assert.equal(channelFor('','google.com','helloenive.com','chatgpt.com'),'search');
});
