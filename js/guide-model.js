import { advisory, guideQuestions, treatmentGuide } from "./treatment-guide.js";
// Local nearest-neighbor retrieval. Each approved question is a labeled example.
// The index is rebuilt from public content only, never from visitor messages.
import { createSpelling } from "./guide-spelling.js";
import { referenceFor } from "./guide-references.js";
import { entries, visitNotes } from "./discovery.js";
import { serviceCopy } from "./seo-content.js";
import { studioAddress } from "./studio-map.js";
import { BOOKING_URL } from "./content.js";

const examples = {
  capabilities: ["can you answer my questions","can i ask you a question","what questions can you answer","i have a question","i have some questions"],
  identity: ["are you human","are you a real person","are you ai","are you a chatbot","are you a bot","who are you"],
  hesitant: ["i am nervous", "i feel nervous about my first visit","can we just talk first","is it ok to just talk before deciding","i am not ready to commit","do i have to decide today","i want to explore without pressure"],
  subtle: ["i want to look refreshed but still like me","i want to look natural","i want subtle changes","i do not want to look overdone","natural looking results","still look like myself"],
  directions: ["where are you based","how do i find you","where is your studio","where is your practice","directions", "what is your address", "where are you located", "address", "get to the studio", "find your office", "get to the clinic", "where are you", "map"],
  phone: ["phone number", "call you", "telephone"],
  hours: ["hours", "when are you open", "closing time", "open weekends", "open on saturday"],
  team: ["message team", "contact", "support", "talk to someone", "speak to a human", "email", "reschedule", "cancel appointment"],
  booking: ["i would love to book a visit","how can i make a reservation","can i get on your calendar","book", "make appointment", "schedule visit", "book consultation", "reserve a slot", "book online", "get an appointment", "set up a visit", "schedule a consultation"],
  concierge: ["is it possible to get an appointment at my place","appointment at my place","can you travel to my location","can someone come to me","come to my house","come to my home","home visit","mobile services","travel to me","house calls","concierge"],
  consultation: ["consultation price","free consultation","consultation cost"],
  menu: ["prices", "treatments", "what services do you offer", "browse treatment menu", "facials", "fillers", "skin care"],
  journal: ["blog", "journal", "read articles"],
  about: ["meet the provider","who will i see","who will i be meeting","who does the treatments","who is the provider", "aisha", "about enive", "founder", "who owns this practice"],
  overview: ["what does your business do", "what does enive do", "tell me about your practice", "what kind of place is enive"],
  value: ["how do you think your services can help", "how can your service help me", "how can ENIVÈ help me",
    "how can you help", "what are the benefits of your services",
    "how can i benefit from your treatments", "what do i get out of it", "how would this help me"],
  difference: ["what separates this place from the crowd","what separates you from other clinics",
    "what makes you stand out","what is your selling point","why go here instead of somewhere else",
    "what makes your team special","what makes your approach different","convince me to choose you","sell me on your studio","what makes your clinic worth visiting",
    "how are you different from everyone else","what is unique about your practice","why trust your team",
    "why choose ENIVÈ", "why choose you", "why come to ENIVÈ", "why book with you",
    "what makes you different", "what makes ENIVÈ special", "what sets you apart", "why ENIVÈ",
    "why should i choose you", "why should i choose ENIVÈ", "what sets ENIVÈ apart"],
  planning: ["what happens at a consultation", "what do i get from a consultation", "what is a consultation like",
    "how does the consultation work", "why book a consultation", "what can i expect at my consultation"],
  first: ["not sure what i need","no idea where to begin","i need some guidance","first visit", "first time here", "where do I start", "new here", "never been before", "not sure where to start"],
  hello: ["hi", "hello", "hey"],
};
const aliases = new Map();
for (const group of [
  "clinic studio practice office", "separates separate distinguishes differentiates", "choose pick patronize patronise", "unique special distinctive",
  "nervous anxious worried apprehensive", "subtle understated minimal",
  "price prices rate rates cost costs pricing priced charge charges fees fee much expensive",
  "book booking schedule reserve appointments appointment",
  "location located directions address map",
  "service services treatments treatment",
  "phone telephone call", "facial facials", "filler fillers", "lip lips", "syringe syringes", "unit units", "injectables injectable",
  "downtime recovery", "duration length", "parking park", "offer provide available",
  "free complimentary", "consultation consultations consult", "hours open opening",
  "payment payments paying pay accept take", "card cards", "prepare preparation prep preparing", "home house",
  "concierge mobile", "website site", "provider providers", "article articles",
]) {
  const words = group.split(" ");
  for (const word of words) aliases.set(word,words[0]);
}
const stop = new Set("a an are at be can could do does for from how i in is it me my of on or please the to what would you your about and there any with".split(" "));
function words(text) {
  const raw = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/['’]s\b/g,"").replace(/\bhow long (does (it )?take|is (the )?(visit|session))\b/g,"duration")
    .match(/[a-z0-9]+/g) || [];
  return [...new Set(raw.filter(w=>!stop.has(w)).map(w=>aliases.get(w) || w))];
}

// Accept a unique one-letter typo in longer words, including transpositions.
function near(a,b) {
  if (Math.abs(a.length-b.length)>1) return false;
  let i=0;
  while (i<a.length && a[i]===b[i]) i++;
  if (a.length!==b.length) return a.length>b.length
    ? a.slice(i+1)===b.slice(i) : b.slice(i+1)===a.slice(i);
  return a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
}

function train(rows) {
  const counts = new Map();
  const docs = rows.map(row => {
    const tokens = words(row.question);
    for (const t of tokens) counts.set(t,(counts.get(t)||0)+1);
    return {...row,tokens};
  }).filter(d=>d.tokens.length);
  // Binary term frequency with inverse document frequency and cosine similarity.
  const weight = t => (1+Math.log((docs.length+1)/(1+(counts.get(t)||0))))**2;
  const mass = tokens => tokens.reduce((sum,t)=>sum+weight(t),0);
  for (const doc of docs) doc.mass = mass(doc.tokens);
  const vocab = [...counts.keys()];
  function tokenize(text) {
    return words(text).map(t=>{
      if (counts.has(t) || t.length<5) return t;
      const close = vocab.filter(v=>near(t,v));
      return close.length===1 ? close[0] : t;
    });
  }
  function search(tokens,scope,slug) {
    if (!tokens.length) return null;
    const length = mass(tokens);
    const ranked = [];
    for (const doc of docs) {
      if (doc.scope && scope && doc.scope!==scope) continue;
      if (doc.slug && doc.slug!==slug) continue;
      const common = doc.tokens.filter(t=>tokens.includes(t));
      if (!common.length) continue;
      const score = mass(common)/Math.sqrt(doc.mass*length);
      if (score>=.7) {
        const priority = doc.slug ? .15 : doc.chatOnly ? .1 : 0;
        ranked.push({doc,score:score+priority});
      }
    }
    ranked.sort((a,b)=> b.score-a.score);
    const [best] = ranked;
    if (!best) return null;
    if (ranked.some(other => best.score-other.score<.04 &&
        (best.doc.answer || best.doc.kind)!==(other.doc.answer || other.doc.kind))) return null;
    return best.doc;
  }
  return {tokenize,search};
}

const publicRow = row => row && (!row.status || row.status==="published");
const handoff = ["I don’t have a confirmed answer for that. You can send your question to the team for an email reply.", "Message the team"];
const medical = /\b(safe|safety|can i get .* while|am i able to|suitable|best for me|how much do i need|how many syringes|reaction|complications?|hurt|healing|pregnan\w*|nursing|breastfeed\w*|allerg\w*|diagnos\w*|symptoms?|side effects?|medications?|dose|dosage|how many units|risks?|pain\w*|swollen|swelling|bruise\w*|infection|should i|recommend\w*|right for me|candidate|eligible|contraindications?)\b/i;

// Only normalize questions about the practice itself. Keep treatment choices
// and personal health questions on their existing clinical handoff path.
function asksWhyChooseUs(text) {
  const question = text.replace(/[?.!]+$/, "").replace(/\s+/g, " ").trim()
    .replace(/^why (?:should|would|do) (?:i|we|someone|people|clients|patients) /, "why ")
    .replace(/^why (?:patroni[sz]e|pick|visit|use|go with|come to|book with|trust) /, "why choose ");
  return /^why choose (?:you|eniv[eè]|your (?:services?|practice|clinic|studio|business|team))(?: (?:over|instead of) (?:others|another clinic|other clinics|your competitors))?$/.test(question);
}

export function createGuide(catalog, business = {}, general = [], resolveIntent = null, pageSlug = null) {
  const categories = catalog.filter(publicRow);
  const catalogEntries = entries(categories).filter(({item})=>publicRow(item));
  const products = catalogEntries.filter(entry=>!advisory(entry));
  const rows = Object.entries(examples).flatMap(([kind,list])=>list.map(question=>({kind,question})));
  function addFaqs(list,scope,slug) {
    if (!Array.isArray(list)) return;
    for (const faq of list.filter(publicRow)) {
      if (faq.question && faq.answer) rows.push({kind:"faq",question:faq.question,answer:faq.answer,scope,slug,chatOnly:faq.page_slug==="chat"});
    }
  }
  addFaqs(general);
  for (const category of categories) {
    rows.push({kind:"category",question:category.name,scope:category.slug});
    const fallback = category.items && serviceCopy[category.slug]?.questions.map(([question,answer])=>({question,answer}));
    addFaqs(category.faqs ?? fallback, category.slug);
  }
  for (const {item,category} of catalogEntries) {
    rows.push({kind:"item",question:item.name,scope:category.slug});
    addFaqs(Array.isArray(item.faq) ? item.faq.filter(f=>!guideQuestions.includes(f?.question)) : [],category.slug,item.slug);
  }
  const {tokenize,search} = train(rows);
  const spell = createSpelling(rows,[...stop,...aliases.keys()]);
  const named = catalogEntries.map(p=>({...p,tokens:words(p.item.name)})).sort((a,b)=>b.tokens.length-a.tokens.length);
  const address = business.address || studioAddress;
  const phone = business.phone || "(832) 779-8731";
  const book = /^https?:\/\//i.test(business.booking_url) ? business.booking_url : BOOKING_URL;
  const consultation = products.find(p=>p.category.slug==="consultations");
  const concierge = categories.find(c=>c.slug==="concierge-wellness");
  const replies = {
    capabilities:["Of course. Ask me about a treatment, compare prices, or tell me what you’re hoping to find. What’s your first question?",null,null,["Services","Prices","First visit"]],
    identity:["I’m ENIVÈ’s automated guide. I can look up services and prices, explain how visits work, or help you reach a person.","Message the team",null,["Services","Prices","First visit"]],
    hesitant:["It’s okay to start with a conversation. Bring one question or something you’re unsure about. You can ask your provider to explain the options and costs, then take time to decide.","Explore consultations","/pages/services/consultations.html",["Consultation cost","Meet the provider","Directions"]],
    subtle:["What would you like to keep exactly as it is? That’s a useful starting point for a consultation. For example, you might say, “I want to look refreshed and still see my usual expressions.”","Meet your provider","/pages/about.html#provider",["First visit","Consultation cost"]],
    directions:[address,"Get directions","https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(address)],
    phone:["You can reach the studio by phone.",phone,"tel:"+phone.replace(/[^+\d]/g,"")],
    hours:[business.hours || "Visits are by appointment. Please check the booking calendar for available times.","Check availability",book],
    team:["Leave a message for our team and we’ll reply by email.","Message the team"],
    consultation:consultation ? ["Consultation · "+(consultation.item.price_label || "Confirm pricing with the team"),"Book a consultation",book] : handoff,
    concierge:concierge ? [concierge.description || concierge.intro || concierge.name,"Explore concierge care","/pages/services/concierge-wellness.html"] : handoff,
    booking:["Visits are by appointment. Choose a time on our booking page.","Book a consultation",book],
    overview:["ENIVÈ is a medical aesthetics and wellness practice in Sugar Land, Texas. You can explore services by goal or talk through your options with a provider.","Explore treatments","/#discover",["Why ENIVÈ?","Services","First visit"]],
    value:["We can help you decide where to start. Say you’d like smoother-looking skin. At a consultation, you can compare options, ask what each visit involves and see what fits your budget. What would you like to explore?","Find a treatment","/#discover",["Skin texture","Injectables","First visit"]],
    difference:["At ENIVÈ, the conversation starts with what you’d like to change and what you want to keep. You can talk through your preferences and budget with a provider before deciding."+ (concierge ? " We also offer concierge visits in Greater Houston." : ""),"Meet your provider","/pages/about.html#provider",["First visit","Prices","Directions"]],
    planning:consultation ? ["Bring a goal and any questions you have. Your provider can explain the options, what a visit would involve and the costs before you decide.\n\n"+consultation.item.name+" · "+(consultation.item.price_label || "Ask the team for pricing"),"Book a consultation",book,["Prices","Directions"]] : handoff,
    first:["Welcome to ENIVÈ. A consultation is a good place to start if you’re still exploring. Bring one goal and a budget you feel comfortable with. You can ask what the visit involves and what the full plan would cost.","Book a consultation",book],
    menu:["Which service caught your eye? You can ask for a price by name, compare two options, or give me a budget like “under $150”.","Find a treatment","/#discover"],
    about:["You can review the team’s backgrounds and approach to care here. For a specific appointment, the studio can confirm who you’ll see.","About the practice","/pages/about.html"],
    journal:["Browse the latest notes from our practice.","Read the journal","/pages/blog.html"],
    hello:["Hello! Ask me about a service, its price or how to plan a visit.","Explore treatments","/#discover"],
  };
  const serviceLink = c=>["Explore "+c.name,"/pages/services/"+c.slug+".html#treatment-menu"];
  const priceLine = ({item}) => item.name + " · " + (item.price_label || "Ask for pricing");
  function explainPrice(product) {
    const {name, price_label: price} = product.item;
    if (!price || /^consultation/i.test(price)) return "There’s no fixed price listed for "+name+". The team can confirm the cost at a consultation.";
    if (/custom quote/i.test(price)) return name+" is quoted individually. Send the team your preferred date, general area and group size for a quote.";
    if (!price.includes("$")) return priceLine(product);
    const rate = price.replace(/^from /i,"").replace(/\s*\/\s*/," per ");
    const note = /per unit|per syringe/i.test(rate) ? " Your provider can confirm the total before you decide." : "";
    return name+(/^from /i.test(price) ? " starts at " : " is listed at ")+rate+"."+note;
  }
  const topics = [
    [/\b(facials?|skin texture|skin care|skincare)\b/, "medical-aesthetics"],
    [/\b(injectables?|fillers?|wrinkles?|expression lines|facial volume)\b/, "injectables"],
    [/\b(laser|hair removal)\b/, "laser-hair-removal"],
    [/\b(iv|drips?|hydration)\b/, "iv-hydration"],
    [/\b(weight loss|weight management)\b/, "medical-weight-loss"],
    [/\bpeptides?\b/, "peptide-therapy"],
    [/\b(mobile|concierge|at home)\b/, "concierge-wellness"],
  ];
  function matchesTopic(p,text) {
    return (!/\bfacials?\b/.test(text) || /facial/i.test(p.item.name)) &&
      (!/\bfillers?\b/.test(text) || /filler|restylane|versa/i.test(p.item.name));
  }
  const page = named.find(p=>p.item.slug === pageSlug);
  let last = page, lastCategory = page?.category, reference, choices = [];
  let chatting = false;
  function list(options, intro, category) {
    choices = options.slice(0,4);
    last = null;
    lastCategory = category;
    const link = category ? serviceLink(category) : ["Browse all prices","/#discover"];
    return [intro+"\n"+choices.map((p,i)=>(i+1)+". "+priceLine(p)).join("\n")+"\nAsk me about one by name or number.",...link,choices.map((_,i)=>"Option "+(i+1))];
  }
  function answerOne(question) {
    const text = question.trim().toLowerCase()
      .replace(/^(?:hi|hello|hey)(?: there)?[!, .]+(?=\w)/,"")
      .replace(/\b(?:i was wondering|could you tell me|i want to know|please|you guys)\b/g," ")
      .replace(/\bmicro[ -]needling\b/g,"microneedling")
      .replace(/\bi['’]m\b/g,"i am").replace(/\bdon['’]t\b/g,"do not")
      .replace(/\s+/g," ").trim();
    const continuingChat = chatting;
    chatting = false;
    const choosingPractice = asksWhyChooseUs(text);
    if (!choosingPractice && medical.test(text) && !/^how should i prepare[?.!]?$/.test(text)) {
      last = lastCategory = reference = null;
      choices = [];
      return ["A licensed provider can discuss personal medical questions with you. Please keep medical details out of this chat.","Book a consultation",book];
    }
    const context = last || page;
    if (context) {
      const warning = advisory(context);
      const simple = text.replace(/[?.!]+$/, "");
      const row = /^(how (should|do) i prepare|preparation|prep)$/.test(simple) ? 0 :
        /^(what about recovery and follow-up|recovery|aftercare)$/.test(simple) ? 2 :
        /^(how much( is it| does it cost)?|price|cost|how is the price calculated)$/.test(simple) ? 3 : -1;
      if (row >= 0 && (page || warning || context.item.faq?.some?.(f=>f.question===guideQuestions[row]))) {
        if (warning) return [warning.summary,...warning.source];
        const guide = treatmentGuide(context, visitNotes(context).planning);
        const title = row === 3 ? priceLine(context) : context.item.name;
        return [title+"\n"+guide.rows[row].answer, ...serviceLink(context.category), ["Price","Preparation","Directions"]];
      }
    }
    // Match complete greetings so "How are you doing Botox today?" stays a service question.
    const smallTalk = text.replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim()
      .replace(/^(?:hi|hey|hello|good morning|good afternoon|good evening) /,"")
      .replace(/ (?:today|tonight|right now|this morning|this afternoon|this evening)$/,"");
    const checkIn = /^(?:how (?:are|r) (?:you|u)(?: doing| feeling)?|how is it going|hows it going|how(?:s| is) your day(?: going)?|how have you been)$/.test(smallTalk);
    const activity = /^(?:what (?:are|r) (?:you|u) (?:doing|up to)|what(?:s| is) (?:going on|up)(?: with you)?|what do you do)$/.test(smallTalk);
    if (continuingChat && /^(?:(?:im|i am|doing) )?(?:good|fine|great|okay|ok|well|pretty good|not bad|just saying hi|just looking|just browsing)(?: thanks| thank you)?$/.test(smallTalk)) {
      return ["Thanks for stopping by! Take your time. I’m here if you want to ask anything.",null,null,["First visit","Services","Prices"]];
    }
    if (checkIn || activity || /^(?:hello|hi|hey|hey there|hi there|hello there|good morning|good afternoon|good evening)$/.test(smallTalk)) {
      last = lastCategory = reference = null;
      choices = [];
      chatting = true;
      const greeting = continuingChat && activity ? "Just chatting with you! How’s your day going?"
        : checkIn ? "Thanks for asking! I’m here and ready to help. How’s your day going?"
        : activity ? "I’m here helping visitors get to know ENIVÈ. Are you just saying hi, or is there something you’re curious about?"
        : "Hi there! What’s on your mind today?";
      return [greeting,null,null,["First visit","Services","Prices"]];
    }
    if (/^(thank you|thanks|thank you so much)[!. ]*$/.test(text)) {
      return ["You’re welcome! Let me know if you need help finding anything else.","Browse services","/#discover"];
    }
    // All words in this common question would otherwise be discarded as stop words.
    const purpose = /^what can you do (?:for me|to help me)[?.! ]*$/.test(text);
    const tokens = tokenize(choosingPractice ? "why choose enive" : purpose ? "how can you help" : text);
    const hits = named.filter(p=>p.tokens.length && p.tokens.every(t=>tokens.includes(t)));
    // A specific name such as RF Microneedling also contains a shorter name.
    const distinct = hits.filter(p=>!hits.some(other=>other.tokens.length>p.tokens.length &&
      p.tokens.every(t=>other.tokens.includes(t))));
    const selection = text.match(/^(?:(?:how much (?:is|for)|tell me about|what about|price (?:of|for)|i want) )?(?:the )?(?:number |option |#)?(first|second|third|fourth|[1-4])(?: one)?[?.!]*$/);
    const index = selection && (Number(selection[1]) || ["","first","second","third","fourth"].indexOf(selection[1]));
    const other = choices.length===2 && choices.includes(last) && /^(?:what about )?(?:the )?other one[?.!]*$/.test(text);
    const selected = other ? choices.find(p=>p!==last) : choices[index-1];
    if (selection && choices.length && !selected) {
      return ["There are "+choices.length+" listed here. Which one did you mean?",null,null,choices.map((_,i)=>"Option "+(i+1))];
    }
    const hit = distinct[0] || selected;
    const restricted = distinct.find(advisory) || (selected && advisory(selected) && selected);
    if (restricted) {
      last = restricted;
      choices = [];
      const notice = advisory(restricted);
      return [notice.summary,...notice.source];
    }
    if (hit && !choices.includes(hit)) choices = [];
    if (!hit && /\b(first visit|first appointment|consultation)\b/.test(text) && /\b(free|complimentary)\b/.test(text)) {
      if (!consultation) return handoff;
      const fee = consultation.item.price_label;
      const info = /^(complimentary|free|\$0(?:\.00)?)$/i.test(fee) ? "The consultation is complimentary." : "Consultation fee · "+(fee || "Please check with the team.");
      return [info+" Treatments have their own prices.","Book a consultation",book,["First visit","Prices"]];
    }
    if (!hit && !/\b(insurance|discount|refund|coupon|results|aftercare|downtime)\b/.test(text)) {
      // A product family or unfinished name can refer to several catalog entries.
      const fragment = tokens.find(t=> (t.length>=5 || (t==="bot" && tokens.includes("price"))) &&
        !aliases.has(t) && named.some(p=>p.tokens.includes(t) || (spell.isFragment(t) && p.tokens.some(name=>name.startsWith(t))) ||
          (t==="bot" && p.tokens.includes("botox"))));
      if (fragment && !categories.some(c=>words(c.name).includes(fragment))) {
        const options = named.filter(p=>p.tokens.some(name=>name.startsWith(fragment)));
        if (options.length && options.length<=4) {
          const labels = options.map(p=>p.item.name);
          const suggestions = labels.map(label=>({
            label, question:text.replace(new RegExp("\\b"+fragment+"\\b","i"),label),
          }));
          return [labels.length===1 ? "Did you mean "+labels[0]+"?" : "Which one did you mean?",null,null,suggestions];
        }
      }
    }
    const education = referenceFor(text, reference);
    if (education) {
      if (education.key !== reference || hit) {
        last = distinct.length === 1 && education.key !== "difference" ? hit : null;
        lastCategory = last?.category;
        choices = [];
      }
      reference = education.key;
      return education.reply;
    }
    reference = null;
    if (/\b(cancel|reschedule)\b/.test(text)) return replies.team;
    if (/\b(walk[ -]?ins?|hours|open|close|closing time)\b/.test(text)) return replies.hours;
    if (/\b(?:book|schedule|available|openings?|availability|slots?|appointments?|come in|fit me in|see me)\b/.test(text) && /\b(?:today|tomorrow|tonight|this week|next week)\b/.test(text)) {
      return ["I can’t see live openings or reserve a slot in chat. The booking calendar shows available times and lets you confirm a visit.","Check availability",book];
    }
    const topic = topics.find(([pattern])=>pattern.test(text))?.[1];
    const scopeCategory = categories.find(c=>c.slug===topic);
    const budget = text.match(/\b(under|less than|up to|budget(?: of| is)?|no more than|only have|can spend|can afford|at most)\s*\$?([\d,]+(?:\.\d+)?)\b/)
      || text.match(/(\$)([\d,]+(?:\.\d+)?)\s*(?:budget|maximum|max|or less)\b/);
    const lowest = /\b(cheapest|least expensive|most affordable|lowest price)\b/.test(text);
    if ((budget || lowest) && !hit) {
      const cap = budget ? Number(budget[2].replaceAll(",","")) : Infinity;
      const group = scopeCategory || (/\b(these|those|them)\b/.test(text) && lastCategory);
      const options = [];
      for (const p of products) {
        if (group && group!==p.category) continue;
        if (group && !matchesTopic(p,text)) continue;
        const amount = p.item.price_label?.match(/^(?:from )?\$([\d,]+(?:\.\d+)?)$/i);
        if (!amount || /add[ -]?on/i.test(p.item.name)) continue;
        const value = Number(amount[1].replaceAll(",",""));
        if (/under|less than/.test(budget?.[1]) ? value<cap : value<=cap) options.push({p,value});
      }
      options.sort((a,b)=>a.value-b.value);
      if (!options.length) return ["I couldn’t find a matching listed visit price"+(group?" in "+group.name:"")+". I’ve excluded add-ons and per-unit rates. The team can help check your budget.","Message the team"];
      const shortlist = lowest ? options.filter(o=>o.value===options[0].value) : options;
      return list(shortlist.map(o=>o.p),lowest ? "Lowest listed visit price, excluding add-ons and per-unit rates:" : "Here are listed prices within that budget. “From” means the final price can vary.",group);
    }
    if (distinct.length>1) {
      const sameRate = distinct.every(p=>p.item.price_label && p.item.price_label===distinct[0].item.price_label);
      const intro = sameRate ? "These have the same listed rate. The total can still vary by plan." : "Here are the listed rates.";
      return list(distinct,intro+" We can go through the details one at a time.",null);
    }
    const detail = /\b(tell me more|more details|what is|what’s|what's|explain|involve|learn more|interested in|whats)\b/.test(text);
    const prep = tokens.includes("prepare") || /before (my|the) (visit|appointment)|get ready/.test(text);
    const timing = tokens.includes("duration") || /how long (?:does .+ take|is (?:the |my )?appointment)|how many minutes/.test(text);
    const follow = !hit && last && !topic && tokens.length && tokens.every(t=>
      ["that","this","it","price","per","unit","syringe","before","visit","prepare","duration",
       "long","minutes","take","last","book","get","more","tell","details","downtime","aftercare",
       "involve","results","recovery","after","again","now","total","many","its","one"].includes(t));
    const product = hit || (follow ? last : null);
    const category = product?.category;
    const remaining = selected ? [] : tokens.filter(t=>!product?.tokens.includes(t));
    const related = search(remaining,category?.slug,product?.item.slug);
    if (!product && !/\b(what else|other options|more options)\b/.test(text)) {
      last = lastCategory = reference = null;
      choices = [];
    }
    if (product) {
      last = product;
      lastCategory = category;
      const {item} = product;
      const warning = advisory(product);
      if (warning) return [warning.summary,...warning.source];
      const notes = visitNotes(product);
      if (/^(botox|xeomin|lip filler|microneedling|rf microneedling)$/i.test(item.name)) {
        reference = referenceFor("what is "+item.name.toLowerCase())?.key;
      }
      const plan = notes.planning || serviceCopy[category.slug]?.planning;
      const link = [...serviceLink(category), ["Tell me more", "How do I prepare?", "Book"]];
      if (item.duration_minutes) link[2][0] = "How long does it take?";
      if (!plan) link[2][1] = "Directions";
      if (timing && !/last|results/.test(text)) {
        return item.duration_minutes ? ["Allow "+item.duration_minutes+" minutes for "+item.name+".",...link]
          : ["I don’t have a published visit length for "+item.name+". The team can confirm how much time to set aside.","Message the team"];
      }
      if (related?.kind==="faq") return [related.answer,...link];
      if (prep && plan) return ["For "+item.name+", "+plan[0].toLowerCase()+plan.slice(1),...serviceLink(category),["Price","Book","Directions"]];
      if (related?.kind==="booking" || tokens.includes("book") && !tokens.includes("price")) {
        return ["For "+item.name+", choose a time on the booking page. If you’re unsure which option to select, start with a consultation.","Check availability",book];
      }
      if (/\b(last|results|downtime|recovery|aftercare|insurance|discount|coupon|refund|financing)\b/.test(text)) return handoff;
      if (tokens.includes("price") || tokens.includes("syringe") || tokens.includes("unit") || remaining.includes("total")) {
        if (/\b(total|altogether|overall)\b/.test(text) && /unit|syringe/i.test(item.price_label)) {
          return [priceLine(product)+". That’s a rate, not a full visit estimate. Ask for a total based on your plan before deciding.","Book a consultation",book];
        }
        return [explainPrice(product),...link];
      }
      if (selected || !remaining.length || detail || /^(more|it|that)$/.test(text) || remaining.every(t=>["offer","tell","get"].includes(t))) {
        const description = item.short_description || (item.description!==category.description && item.description)
          || (notes.question ? "A useful question for your provider: “"+notes.question+"”" : plan);
        return [explainPrice(product)+(description ? "\n\n"+description : ""),...link];
      }
    }
    if (!product && /\b(nervous|anxious|apprehensive|not ready to commit)\b/.test(text)) return replies.hesitant;
    if (!product && /\b(first time|first visit|where (do|should) i start|new here|never been|not sure where to start)\b/.test(text)) return replies.first;
    if (!product && /\b(reschedule|cancel|speak to someone|real person|talk to someone)\b/.test(text)) return replies.team;
    if (!product && /\b(availability|openings|time slots)\b/.test(text)) return replies.hours;
    if (!product && /\b(what else|other options|more options)\b/.test(text) && lastCategory) {
      const options = named.filter(p=>!advisory(p) && p.category===lastCategory && p!==last && !choices.includes(p));
      if (options.length) return list(options,"More from "+lastCategory.name+":",lastCategory);
    }
    const full = search(tokens,category?.slug,product?.item.slug);
    const match = related?.kind==="faq" ? related : full?.kind==="faq" ? full : related || full;
    if (!product && scopeCategory && !["faq","concierge","booking"].includes(match?.kind) &&
        !/insurance|discount|refund|financing|aftercare|downtime|results/.test(text)) {
      const options = products.filter(p=>p.category===scopeCategory && matchesTopic(p,text));
      if (options.length) return list(options,"Here’s a look at "+scopeCategory.name+":",scopeCategory);
    }
    if (!match && /\b(insurance|financing|payment plan|gift card)\b/.test(text)) {
      return ["I don’t have a confirmed policy for that payment question. The team can check before you book. Please leave out account and insurance numbers.","Message the team"];
    }
    if (!match && !product && /\b(deals?|promotions?|special offers?|discounts?|coupons?)\b/.test(text)) {
      return ["I can’t confirm a promotion for that. The team can check current offers and any restrictions before you book.","Message the team",null,["Prices","First visit"]];
    }
    if (!match) return handoff;
    if (match.kind==="menu" && category) return [category.name,...serviceLink(category)];
    if (["overview","value","difference","planning"].includes(match.kind)) {
      if (product || /\b(guarantee\w*|results?|discounts?|promotions?|insurance|marketing|advertising|competitors?)\b/.test(text)) return handoff;
      return replies[match.kind];
    }
    if (Object.hasOwn(replies,match.kind)) return replies[match.kind];
    const scope = categories.find(c=>c.slug===match.scope);
    if (match.kind==="faq") return [match.answer,...(scope ? serviceLink(scope) : ["Message the team"])];
    if (match.kind==="category" && scope) {
      const options = products.filter(p=>p.category===scope);
      if (options.length) return list(options,"Here’s what’s listed for "+scope.name+":",scope);
    }
    return handoff;
  }

  // Keep the synchronous catalog API for callers without a language model.
  // Split only independent questions, never treatment names or medical requests.
  return question => {
    const {corrected, ambiguous} = spell(question);
    if (medical.test(question) && !asksWhyChooseUs(question.toLowerCase().trim())) return answerOne(question);
    question = corrected;
    if (ambiguous && !medical.test(question)) {
      const {word,matches}=ambiguous;
      return ["Did you mean one of these? Pick the word to try your question again.",null,null,
        matches.slice(0,3).map(label=>({label,question:question.replace(new RegExp("\\b"+word+"\\b","i"),label)}))];
    }
    const parts = question.trim().split(/(?:[?;]\s*|\s+(?:and|also)\s+)(?=(?:how|where|when|what|can|do|are)\b)/i);
    if (parts.length===2 && !medical.test(question)) {
      const first = answerOne(parts[0]);
      const priorChoices = first[3]?.[0]==="Option 1" ? choices : [];
      const priorCategory = lastCategory;
      const second = answerOne(parts[1]);
      if (priorChoices.length && !choices.length && !last) {
        choices = priorChoices;
        lastCategory = priorCategory;
      }
      if (first[0]===second[0]) return first;
      const action = first===handoff || second===handoff ? handoff : second;
      const topics = choices.length ? choices.map((_,i)=>"Option "+(i+1)) : ["Prices","Book","Directions"];
      return [first[0]+"\n\n"+second[0],action[1],action[2],topics];
    }
    const reply = answerOne(question);
    if (!resolveIntent || reply!==handoff || last || medical.test(question) ||
        /\b(insurance|costs?|prices?|pay|discounts?|promotions?|fees?|policy|refunds?|guarantee\w*|outcomes?|results?|risks?|treatments?|medic\w*|dose|instructions?)\b|[$@0-9]/i.test(question)) return reply;
    return Promise.resolve().then(()=>resolveIntent(question))
      .then(kind=>Object.hasOwn(replies,kind) ? replies[kind] : handoff)
      .catch(()=>handoff);
  };
}
