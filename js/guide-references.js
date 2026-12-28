// Reviewed educational summaries. Links are fixed, never supplied by a visitor.
// Keep practice-specific claims (prices, services, availability) in the catalog.
const injections = ["FDA · Fillers and wrinkle treatments",
  "https://www.fda.gov/consumers/consumer-updates/dermal-filler-dos-and-donts-wrinkles-lips-and-more"];
export const topics = {
  toxin: {
    summary: "Botox and Xeomin temporarily reduce muscle activity. That can soften lines that appear when you make an expression, like a frown.",
    source: injections,
    next: "How is filler different?",
  },
  filler: {
    summary: "Dermal fillers are materials placed under the skin to add fullness or smooth an area. For example, a lip filler can add volume. Most fillers have temporary effects.",
    source: injections,
    next: "How is Botox different?",
  },
  difference: {
    summary: "The key difference is movement versus volume. Botox and Xeomin reduce muscle contraction, which can soften expression lines. Dermal fillers add fullness under the skin. A provider can explain which approach fits your goals.",
    source: injections,
    next: "Injectables",
  },
  needle: {
    summary: "Microneedling uses tiny needles to make small openings in the skin. As the skin heals, it produces collagen. Dermatologists use it to address concerns such as uneven texture and acne scars.",
    source: ["AAD · Microneedling", "https://www.aad.org/public/cosmetic/scars-stretch-marks/microneedling-fade-scars"],
    next: "What is RF microneedling?",
  },
  rf: {
    summary: "RF stands for radiofrequency. Standard microneedling makes tiny openings in the skin. RF microneedling also delivers energy through the needles, creating heat. The FDA has reported serious complications with some uses. Ask a licensed provider about the device and its risks.",
    source: ["FDA · RF microneedling safety", "https://www.fda.gov/medical-devices/safety-communications/potential-risks-certain-uses-radiofrequency-rf-microneedling-fda-safety-communication"],
    next: "Microneedling price",
  },
  laser: {
    summary: "Laser hair removal uses light absorbed by pigment in the hair. That energy can damage the follicle and reduce future growth. Results vary, and it usually takes multiple visits.",
    source: ["AAD · Hair removal methods", "https://www.aad.org/public/everyday-care/skin-care-basics/hair/remove-unwanted-hair"],
    next: "Laser prices",
  },
};

// Train a small multinomial Naive Bayes intent classifier on words and word pairs.
// The treatment name is masked so examples generalize across supported topics.
const examples = {
  explain: [
    "what is treatment", "what exactly is treatment", "what are treatment", "what do treatment do", "how do treatment actually work", "what does treatment do",
    "how does treatment work", "how do treatment work", "explain treatment to me", "what is it",
    "can you explain treatment in simple words", "how is treatment different", "how are they different",
    "difference between treatment and treatment", "tell me more about treatment", "what is the science behind treatment",
    "what does that mean", "what does it do", "how does it work", "what is treatment used for",
    "what is the point of treatment", "what happens during treatment", "help me understand treatment",
    "where can i read about treatment", "any research on treatment", "is there anything i can read on treatment",
    "can you explain the difference", "what does treatment stand for", "what is the difference",
    "is treatment the same as treatment", "treatment vs treatment", "teach me about treatment",
  ],
  other: [
    "how much is treatment", "what is the price of treatment", "what does treatment cost",
    "book treatment", "do you have treatment", "do you do treatment", "do you offer treatment",
    "how long does treatment take", "how long does treatment last", "when can i get treatment",
    "what is your address", "can i get treatment", "what are your hours", "where is the studio",
    "what is the downtime", "do you accept insurance", "is treatment available", "do you have appointments",
    "how do i prepare for treatment", "what is your cancellation policy", "what about treatment",
    "treatment", "how much is it", "how do i book", "where can i get treatment", "treatment near me",
  ],
};
function features(text) {
  const words = text.match(/[a-z]+/g) || [];
  return [...new Set([...words, ...words.slice(1).map((word,i)=>words[i]+" "+word)])];
}
function train(sentences) {
  const counts = new Map();
  let total = 0;
  for (const sentence of sentences) {
    for (const key of features(sentence)) {
      counts.set(key,(counts.get(key)||0)+1);
      total++;
    }
  }
  return {counts,total};
}
const yes = train(examples.explain);
const no = train(examples.other);
const vocabulary = new Set([...yes.counts.keys(),...no.counts.keys()]);
function asksForExplanation(text) {
  let score = 0;
  for (const key of features(text)) {
    if (!vocabulary.has(key)) continue;
    const probability = model => ((model.counts.get(key)||0)+1)/(model.total+vocabulary.size);
    score += Math.log(probability(yes)/probability(no));
  }
  return score > 1;
}

const names = /\b(botox|xeomin|dermal fillers?|lip fillers?|fillers?|(?:radiofrequency |rf )?microneedling|rf|laser hair removal)\b/g;
export function referenceFor(text, previous) {
  const matches = text.match(names) || [];
  if (!matches.length && !previous) return null;
  if (/\b(prices?|costs?|charge|much|rates?|book|schedule|units?|syringes?|hours|address|offer|available|appointment|discount|insurance|prepare|lasts?|long|recovery|aftercare|downtime|results|how often|how many|can i (?:get|use|have|try)|should|for me|my skin|my face)\b/.test(text)) return null;
  if (/\bcompare\b/.test(text) && !/filler/.test(text)) return null;
  if (/\b(rf)\b/.test(text) && !/microneedling/.test(text) && previous!=="needle" && previous!=="rf") return null;
  const sourceRequest = /^(?:source[s]?|references?|where did (?:you|that) (?:get|come from).*|where can i read more|can you cite.*)[?.! ]*$/.test(text);
  const follow = /^(?:what (?:does (?:it|that) (?:mean|do)|is (?:it|that)|is the difference)|how does (?:it|that) work|tell me more|explain (?:it|that)|how are they different)[?.! ]*$/.test(text);
  if (!matches.length && !follow && !sourceRequest) return null;
  if (matches.length && !sourceRequest && !/\b(what|how|why|where|explain|difference|different|versus|vs|read|research|understand|teach|tell|compare|science)\b/.test(text)) return null;
  const normalized = text.replace(names,"treatment").replace(/what['’]s/g,"what is");
  if (!sourceRequest && !follow && !asksForExplanation(normalized) && !/\b(vs|versus|different|difference|explain|research|read)\b/.test(text)) return null;
  const toxin = matches.some(m=>/botox|xeomin/.test(m));
  const filler = matches.some(m=>m.includes("filler"));
  const compare = /different|difference|versus|\bvs\b/.test(text);
  let key = previous;
  if (toxin || filler) {
    if (matches.some(m=>/laser|needle|microneedling|rf/.test(m))) return null;
    if ((toxin && filler) || (compare && ((toxin && previous==="filler") || (filler && previous==="toxin")))) key="difference";
    else key = toxin ? "toxin" : "filler";
  } else if (matches.length) {
    key = matches.some(m=>/radiofrequency|rf/.test(m)) ? "rf" : matches.includes("laser hair removal") ? "laser" : "needle";
  }
  const entry = topics[key];
  if (!entry) return null;
  const [label,url] = entry.source;
  const answer = sourceRequest ? "The explanation comes from this public patient guide. ENIVÈ’s prices come from the studio’s own menu." : entry.summary;
  return {key, reply:[answer,label,url,[entry.next,"Book","Directions"]]};
}
