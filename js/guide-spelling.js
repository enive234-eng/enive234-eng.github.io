// Correct before intent detection so a typo also works in a follow-up, a
// clinical handoff or a reference request. Never edit the visitor's message.
const shorthand = new Map(Object.entries({
  u:"you", ur:"your", r:"are", pls:"please", plz:"please", thx:"thanks",
  wht:"what", wat:"what", wher:"where", hw:"how", mch:"much", muxh:"much",
  bok:"book", boking:"booking", appt:"appointment", hlp:"help", prce:"price",
  hrs:"hours", qitions:"questions", qstns:"questions", saef:"safe", saf:"safe", hwo:"how",
  botx:"botox", btox:"botox", botxo:"botox", botoks:"botox",
}));
const terms = `address directions location located telephone appointment booking schedule
consultation complimentary treatments services question questions answer answers benefits
choose different patronize business provider concierge mobile hours prices pricing
costs prepare duration availability openings reschedule contact compare explain
options budget cheaper cheapest under offer discounts fillers facials injectable
injectables hydration removal laser wellness skin texture hair weight loss
pregnant pregnancy breastfeeding allergies allergic medications medication dosage
effects risks swollen swelling symptoms pain safety nursing recommend`.split(/\s+/);

// Restricted Damerau-Levenshtein distance counts adjacent swaps as one edit.
function distance(a,b) {
  let previous = Array.from({length:b.length+1},(_,i)=>i);
  let older;
  for (let i=1;i<=a.length;i++) {
    const row=[i];
    for (let j=1;j<=b.length;j++) {
      row[j]=Math.min(row[j-1]+1,previous[j]+1,previous[j-1]+Number(a[i-1]!==b[j-1]));
      if (i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) {
        row[j]=Math.min(row[j],older[j-2]+1);
      }
    }
    older=previous;
    previous=row;
  }
  return previous[b.length];
}

export function createSpelling(rows,known) {
  const vocabulary = new Set(terms);
  const protectedWords = new Set([...known, ...terms, ..."their these those there when why which does where what many much prices price leave close after before loved today about worth would could should until first still deals place later never always wants offer sadly help gives child alone other lower best change length heard looking going number origin hours house visits available source sources licensed".split(" ")]);
  for (const row of rows) {
    for (const word of row.question.toLowerCase().match(/[a-z]+/g) || []) {
      protectedWords.add(word);
      if (row.kind==="item" || row.kind==="category") vocabulary.add(word);
    }
  }
  const candidates=[...vocabulary].filter(word=>word.length>=5 && word.length<=28);
  function correct(question) {
    let ambiguous;
    const corrected=question.replace(/\b[a-z]+\b/gi,original=>{
      const word=original.toLowerCase();
      if (shorthand.has(word)) return shorthand.get(word);
      if (word.length<4 || word.length>28 || protectedWords.has(word)) return original;
      let best=Infinity, matches=[];
      for (const candidate of candidates) {
        const limit = candidate.length>=9 && word.length>=7 ? 2 : 1;
        if (Math.abs(word.length-candidate.length)>limit) continue;
        if (word.length===4 && word[0]!==candidate[0]) continue;
        const edits=distance(word,candidate);
        if (edits>limit || edits>best) continue;
        if (edits<best) matches=[];
        best=edits;
        matches.push(candidate);
      }
      if (matches.length===1) return matches[0];
      if (matches.length>1 && !ambiguous) ambiguous={word,matches};
      return original;
    });
    return {corrected,ambiguous};
  }
  correct.isFragment = word => !protectedWords.has(word);
  return correct;
}
