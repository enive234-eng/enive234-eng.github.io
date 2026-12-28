import test from 'node:test';
import assert from 'node:assert/strict';
import { createGuide } from '../../js/guide-model.js';
import { localIntent } from '../../js/guide-intent.js';
import { services } from '../../js/content.js';

test('the browser model is optional, bounded, and never triggers a download', async () => {
  for (const state of ['unavailable','downloadable','downloading']) {
    let created=false;
    assert.equal(await localIntent('Some question',{availability:async()=>state,create(){created=true;}}),null);
    assert.equal(created,false);
  }
  assert.equal(await localIntent('Some question',{availability:()=>new Promise(()=>{})},10),null);
  assert.equal(await localIntent('Some question',{availability:async()=>{throw Error('denied');}}),null);
});

test('validated intent only, no browser-generated copy or links', async () => {
  for (const [answer,expected] of [
    ['{"intent":"difference"}','difference'],
    ['{"intent":"constructor"}',null],
    ['{"intent":"unknown"}',null],
    ['{"intent":"booking","link":"https://example.com"}',null],
    ['not JSON',null],
  ]) {
    let destroyed=false;
    const api = {availability:async()=>'available', create:async()=>({
      async prompt(text,options) {
        assert.equal(text,'A question');
        assert.ok(options.responseConstraint.properties.intent.enum.includes('unknown'));
        return answer;
      },
      destroy(){destroyed=true;}
    })};
    assert.equal(await localIntent('A question',api),expected);
    assert.equal(destroyed,true);
  }
});

test('unknown phrasing can map to published responses while pricing and clinical requests bypass the model',async()=>{
  const seen=[];
  const ask=createGuide(services,{},[],async text=>{seen.push(text);return 'difference';});
  const question='What is the case for picking this establishment?';
  assert.match((await ask(question))[0],/preferences and budget/);
  assert.match((await ask('Is Botox safe for me?'))[0],/licensed provider/);
  assert.match((await ask('Botox price'))[0],/12/);
  assert.equal((await ask('Do you accept insurance?'))[1],'Message the team');
  assert.deepEqual(seen,[question]);
  const offline=createGuide(services,{},[],async()=>{throw Error('offline');});
  assert.equal((await offline(question))[1],'Message the team');
});

test('visitor questions work without a browser model',()=>{
  const ask=createGuide(services);
  for(const q of ['sell me on your studio','what makes your clinic worth visiting over other places','convince me to choose you']) {
    assert.match(ask(q)[0],/preferences and budget/);
  }
  assert.match(ask('I am nervous about my first visit')[0],/take time/);
  assert.match(ask("I'm not sure what I need")[0],/consultation/);
  assert.match(ask('Who will I see?')[0],/backgrounds/);
  assert.match(ask('Are you human?')[0],/automated/);
  assert.match(ask('Is my first visit free?')[0],/Treatments have their own prices/);
  assert.match(ask('Can I get an appointment at my place?')[2],/concierge/);
});

test('budget scope, lowest price and multi-part questions keep follow-up selections usable',()=>{
  const ask=createGuide(services);
  for (const q of ["I'm interested in a facial but only have $150","a facial on a $150 budget","cheapest facial"]) {
    const [message]=ask(q);
    assert.match(message,/Signature Facial/);
    assert.doesNotMatch(message,/Vampire|Laser|Medium Area|Small Area/);
  }
  assert.match(ask('How much is Botox and where are you located?')[0],/12[\s\S]+Sugar Land/);
  const [text,,url,buttons]=ask('How much are facials and how can I book?');
  assert.match(text,/Signature Facial[\s\S]+booking page/);
  assert.match(url,/^https:/);
  assert.match(ask(buttons[1])[0],/Vampire/);
  assert.match(ask('How much is Botox and is it safe for me?')[0],/licensed provider/);
});

test('natural follow-ups preserve a comparison only until the visitor changes subjects',()=>{
  const ask=createGuide(services);
  assert.match(ask('What separates this place from the crowd?')[0],/preferences/);
  ask('Compare Botox and Xeomin');
  assert.match(ask('How much is the second one?')[0],/Xeomin/);
  assert.match(ask('What about the other one?')[0],/Botox/);
  ask('Facials under $150');
  ask('Option 1');
  const [,,url,topics]=ask('How much is Botox and where are you located?');
  assert.match(url,/maps/);
  assert.ok(!topics.includes('Option 1'));
  assert.doesNotMatch(ask('Option 1')[0],/Signature Facial/);
});

test('misspellings work across service, location, education, safety and follow-up questions',()=>{
  const ask=createGuide(services);
  assert.match(ask('how mch is botx')[0],/Botox.*12/);
  assert.match(ask('how do i preapre?')[0],/For Botox/);
  assert.match(ask('wher r u locted')[0],/Sugar Land/);
  assert.match(ask('wht is microneedlng')[2],/aad\.org/);
  assert.match(ask('prcie of xeomni')[0],/Xeomin.*12/);
  assert.match(ask('how do i bok a consltation')[2],/^https:/);
  assert.match(ask('can u answr my qitions')[0],/first question/);
  assert.match(ask('is bottox saef when pregant')[0],/licensed provider/);
  assert.match(ask('can i get a facial for under $150')[0],/Signature Facial/);
});

test('ambiguous product names offer selectable questions, preserving price and booking intent',()=>{
  const ask=createGuide(services);
  const [prompt,,,choices]=ask('how mch is restylne?');
  assert.match(prompt,/Which one/);
  assert.ok(choices.length>1);
  for(const choice of choices){
    assert.ok(ask(choice.question)[0].includes(choice.label));
    assert.match(ask(choice.question)[0],/650/);
  }
  const booking=ask('can i bok restylne?')[3];
  assert.match(ask(booking[0].question)[2],/^https:/);
  assert.equal(ask('How much is a completely unknown product?')[1],'Message the team');
});
