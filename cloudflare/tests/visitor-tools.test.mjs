import {test} from 'node:test';
import assert from 'node:assert/strict';
import {services} from '../../js/content.js';
import {entries,filterVisits} from '../../js/discovery.js';
import {inSpanish,spanishGuide} from '../../js/guide-spanish.js';
import {validGuestLink} from '../../js/guest-links.js';

test('finder separates full listed prices from unit rates, quotes and advisories',()=>{
 const list=entries(services);
 const low=filterVisits(list,'','150').map(e=>e.item.name);
 assert.ok(low.includes('Signature Facial'));
 assert.ok(!low.includes('Botox'));
 const variable=filterVisits(list,'injectables','variable').map(e=>e.item.name);
 assert.ok(variable.includes('Botox') && variable.includes('Lip Filler'));
 assert.ok(!filterVisits(list,'','variable').some(e=>e.item.name==='Retatrutide'));
});
test('Spanish guide uses catalog pricing, page context and private handoffs',()=>{
 const ask=spanishGuide(services,{},'injectables-botox');
 assert.ok(inSpanish('¿Cuánto cuesta?'));
 assert.match(ask('¿Cuánto cuesta?')[0],/\$12 \/ unidad/);
 assert.match(ask('¿Dónde están?')[0],/Sugar Land/);
 assert.match(ask('¿Es seguro durante el embarazo?')[0],/privado/);
 assert.match(ask('precio de retatrutida')[2],/fda.gov/);
 assert.match(ask('precio de microneedling')[0],/400/);
});
test('only configured secure client links appear and review link requires Google',()=>{
 assert.ok(validGuestLink('google_reviews_url','https://maps.app.goo.gl/abc'));
 for(const url of ['',null,'javascript:alert(1)','https://maps.google.com.example.org/test','http://g.page/example'])
   assert.equal(validGuestLink('google_reviews_url',url),false);
 assert.ok(validGuestLink('gift_card_url','https://example.org/buy'));
});

test('review invitation links and QR cards require supported Google destinations',async()=>{
 const {reviewCard,listingDraft}=await import('../../js/admin/local-presence.js');
 for(const link of ['', 'https://example.org/r/example/review','https://g.page.bad.test/r/demo/review','https://www.google.com/url?q=bad','https://g.page/r/example']){
   assert.equal(validGuestLink('google_review_request_url',link),false);
   await assert.rejects(reviewCard(link));
 }
 for(const link of ['https://g.page/r/example_test/review','https://search.google.com/local/writereview?placeid=example','https://maps.app.goo.gl/Example123']){
   const svg=await reviewCard(link);
   assert.match(svg,/shape-rendering="crispEdges"/);
   assert.doesNotMatch(svg,/<script|<image|href=/);
 }
 const draft=listingDraft({name:'Practice',phone:'123',address:'UNCONFIRMED'});
 assert.match(draft,/Practice/);
 assert.doesNotMatch(draft,/UNCONFIRMED/);
});
