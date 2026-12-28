import test from 'node:test';
import assert from 'node:assert/strict';
import { guideReply } from '../../js/studio-chat.js';
import { services } from '../../js/content.js';

test('guide uses business settings and live catalogue prices', () => {
  const business = {address:'Suite 100, Sugar Land', booking_url:'https://example.org/book'};
  assert.equal(guideReply('Book', services, business)[2],business.booking_url);
  assert.equal(new URL(guideReply('Directions', services, business)[2]).searchParams.get('destination'),business.address);
  const catalog = [{name:'Injectables',slug:'injectables',services:[{name:'Botox',slug:'botox',price_label:'Price by consultation'}]}];
  assert.match(guideReply('How much is Botox?',catalog)[0],/Price by consultation/);
});

test('quick replies and unsupported questions have a destination', () => {
  assert.equal(guideReply('Prices',services)[2],'/#discover');
  assert.equal(guideReply('Something else',services)[1],'Message the team');
});

import { createGuide } from '../../js/guide-model.js';

test('local guide matches paraphrases, misspellings and the most specific service', () => {
  const ask=createGuide(services);
  assert.match(ask('What do you charge for lip fillers?')[0],/650/);
  assert.match(ask('How much is Bottox?')[0],/Botox/);
  assert.match(ask('RF microneedling cost')[0],/650/);
  assert.match(ask('Can I book Botox?')[2],/^https:/);
  assert.match(ask('Can you come to my house?')[2],/concierge-wellness/);
  assert.match(ask('How much is a consultation?')[0],/complimentary/i);
  assert.match(ask('How do I get to the clinic?')[0],/Sugar Land/);
});

test('published FAQ retrieval and duration follow-ups stay within the current treatment', () => {
  const category = {name:'Facials',slug:'medical-aesthetics',services:[
    {name:'Signature Facial',slug:'signature-facial',duration_minutes:45,price_label:'$150',
      faq:[{question:'Is parking included?',answer:'Parking is included for this service.'}]},
    {name:'Other Facial',slug:'other-facial',price_label:'$125',faq:[]},
    {name:'Unlisted Facial',slug:'unlisted-facial',price_label:'$999',status:'draft'},
  ]};
  const ask=createGuide([category],{},[
    {page_slug:'chat',question:'Do you accept gift cards?',answer:'Bring the gift card to your visit.',status:'published'},
    {page_slug:'chat',question:'What is your refund policy?',answer:'Hidden',status:'draft'},
  ]);
  assert.match(ask('Can I pay with a gift card?')[0],/gift card/);
  assert.match(ask('Signature facial')[0],/150/);
  assert.match(ask('How long does it take?')[0],/45 minutes/);
  assert.match(ask('Is parking included for the signature facial?')[0],/Parking is included/);
  assert.doesNotMatch(ask('Is parking included for the other facial?')[0],/Parking is included/);
  assert.doesNotMatch(ask('Unlisted Facial')[0],/999/);
  assert.doesNotMatch(ask('What is your refund policy?')[0],/Hidden/);
});

test('guide hands off uncertainty, ambiguous prices and personal medical questions', () => {
  const ask=createGuide(services);
  assert.equal(ask('Do you accept my insurance?')[1],'Message the team');
  assert.match(ask('How much are Botox and Xeomin?')[0],/one at a time/);
  assert.match(ask('Is Botox safe for me?')[0],/licensed provider/);
  assert.match(ask('How many units of Xeomin should I get?')[0],/licensed provider/);
});

test('conversational prices, relevant follow-ups and switching topics', () => {
  const ask = createGuide(services);
  assert.match(ask('Hi, how much would lip filler cost me?')[0], /starts at \$650 per syringe/);
  assert.match(ask('Is that per syringe?')[0], /Lip Filler/);
  assert.match(ask('What is your address?')[0], /Sugar Land/);
  assert.match(ask('First time here, where do I start?')[0], /consultation/);
  assert.match(ask('Tell me more about Botox')[0], /Botox/);
  assert.match(ask('How do I prepare?')[0], /For Botox/);
  assert.match(ask('How much is a consultation?')[0], /complimentary/i);
});

test('comparisons let visitors select a treatment and ask a follow-up', () => {
  const ask = createGuide(services);
  const comparison = ask('Compare Botox and Xeomin');
  assert.match(comparison[0], /Botox.*\$12.*\n.*Xeomin.*\$12/);
  assert.match(ask(comparison[3][1])[0], /Xeomin/);
  assert.match(ask('How do I prepare?')[0], /Xeomin/);
  assert.match(ask('the first one')[0], /Botox/);
  assert.match(ask('Is it safe for me?')[0], /licensed provider/);
  assert.doesNotMatch(ask('Option 2')[0], /Xeomin/);
});

test('budget results exclude per-unit prices and add-ons and respect category', () => {
  const ask = createGuide(services);
  const reply = ask('What do you have under $150?')[0];
  assert.match(reply, /Signature Facial/);
  assert.doesNotMatch(reply, /Botox|Xeomin|Add-On/);
  assert.match(ask('Which facials are under $150?')[0], /Signature Facial/);
  assert.doesNotMatch(ask('Which facials are under $128?')[0], /Signature Facial/);
});

test('education uses reviewed sources, follows context and keeps the menu separate', () => {
  const ask=createGuide(services);
  const info=ask('How does Botox work?');
  assert.match(info[0], /muscle/);
  assert.equal(new URL(info[2]).hostname,'www.fda.gov');
  assert.equal(ask('Where did you get this info?')[2],info[2]);
  assert.match(ask('How much is it?')[0],/\$12 per unit/);
  assert.match(ask('How is filler different?')[0],/movement versus volume/);
  assert.equal(ask('What is your address?')[1],'Get directions');
  assert.equal(ask('Source?')[1],'Message the team');
});

test('skin treatment questions retrieve the correct patient reference', () => {
  for(const [question,path] of [
    ['Can you explain micro needling?',/aad\.org.*microneedling/],
    ['What does RF microneedling do?',/fda\.gov.*radiofrequency/],
    ['Where can I read about laser hair removal?',/aad\.org.*remove-unwanted-hair/],
    ['What do fillers do?',/fda\.gov.*dermal-filler/],
  ]) assert.match(createGuide(services)(question)[2] || '',path,question);
});

test('education does not override clinical handoffs or promise time slots', () => {
  const ask=createGuide(services);
  ask('Explain microneedling');
  assert.match(ask('Is RF microneedling safe for me?')[0],/licensed provider/);
  assert.match(ask('Can I book Botox tomorrow?')[0],/can’t see live openings/);
  assert.match(ask('Do you take walk-ins?')[0],/appointment/);
  assert.match(ask('What is the price of Botox?')[0],/\$12/);
  assert.doesNotMatch(ask('What is RF add-on pricing?')[2] || '',/fda\.gov/);
});

test('small talk clears treatment suggestions and dates alone never imply booking', () => {
  const ask=createGuide(services);
  for (const question of ['what are you doing today','what is going on with you today','Hi, how are you doing today?', 'What’s up with you tonight?']) {
    ask('What is lip filler?');
    const [answer,label,href,topics]=ask(question);
    assert.doesNotMatch(answer,/appointment|calendar|book|Botox/i);
    assert.equal(label,null);
    assert.equal(href,null);
    assert.deepEqual(topics,['First visit','Services','Prices']);
    assert.equal(ask('Source?')[1],'Message the team');
  }
  assert.doesNotMatch(ask('I saw your site today')[0],/calendar/);
  assert.match(ask('Are you open today?')[0],/appointment/);
  assert.match(ask('Could you fit me in today?')[0],/live openings/);
  assert.match(ask('How much is Botox today?')[0],/12/);
  assert.equal(ask('Can I reschedule my appointment today?')[1],'Message the team');
});

test('practice questions explain the value of a visit and give relevant next steps', () => {
  const ask = createGuide(services);
  for (const question of ['how do you think you service can help', 'How can your services benefit me?', 'What can you do for me?']) {
    const [answer,,url,topics] = ask(question);
    assert.match(answer,/compare options/);
    assert.equal(url,'/#discover');
    assert.match(ask(topics[0])[0],/Signature Facial/);
  }
  assert.match(ask('Why should I choose ENIVÈ?')[0],/preferences and budget/);
  assert.match(ask('What makes you different?')[0],/concierge/);
  assert.match(ask('What does your business do?')[0],/Sugar Land/);
  assert.match(ask('What happens at a consultation?')[0],/Complimentary/);
});

test('practice questions do not override medical handoffs or invent promotional claims', () => {
  const ask = createGuide(services);
  assert.match(ask('Why should I choose Botox?')[0], /licensed provider/);
  for (const question of ['Can you guarantee results?', 'Can you help with marketing?', 'Do you offer discounts?']) {
    assert.equal(ask(question)[1], 'Message the team');
  }
  assert.doesNotMatch(createGuide([])('Why choose ENIVÈ?')[0], /concierge/);
});

test('why visitors should patronize the studio stays separate from treatment advice', () => {
  const ask = createGuide(services);
  ask('hi');
  for (const question of [
    'why should we patronize you',
    'Why should I patronise ENIVÈ?',
    'Why would we choose your clinic over others?',
    'Why should we use your services?',
    'Why should I go with you?',
  ]) {
    const [answer,,url] = ask(question);
    assert.match(answer, /preferences and budget/, question);
    assert.equal(url, '/pages/about.html#provider');
  }
  assert.match(ask('Why should I choose lip filler?')[0], /licensed provider/);
  assert.match(ask('Why should we patronize you if I am pregnant?')[0], /licensed provider/);
});
