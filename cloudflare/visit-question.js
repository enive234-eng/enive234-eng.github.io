import {consumeLimit} from "./email.js";

// Deliberately limited to public topics. Do not pass a visitor's chat text or
// request metadata to the model.
const topics={
  consultations:"priorities for a first consultation",
  injectables:"how the provider explains a price estimate for injectables",
  "medical-aesthetics":"planning a skincare appointment around an event",
  "laser-hair-removal":"which areas a laser hair removal estimate includes",
  "medical-weight-loss":"how the team schedules weight management follow-ups",
  "iv-hydration":"what an IV hydration quote covers",
  "peptide-therapy":"what evidence to ask about during a peptide consultation",
  "concierge-wellness":"privacy and space for a mobile appointment",
};

export async function visitQuestion(env,category,lang){
  if (!env.AI || !Object.hasOwn(topics,category) || !["en","es"].includes(lang)) return null;
  const day=new Date().toISOString().slice(0,10);
  if(!await consumeLimit(env,"guide-ai:"+day,32)) return null;
  const result=await env.AI.run("@cf/google/gemma-4-26b-a4b-it",{
    messages:[{role:"user",content:`Write one short, open-ended question a visitor can ask a clinic about ${topics[category]}. Respond only in ${lang==="es"?"Spanish, starting with ¿":"English"}, under 24 words, ending in a question mark. No claims, advice, numbers, links, names or explanation.`}],
    max_tokens:150,
    temperature:0.6,
    chat_template_kwargs:{enable_thinking:false},
  });
  const line=(result?.response ?? result?.choices?.[0]?.message?.content ?? "").trim();
  if(!/^[¿\p{L}][\p{L} ,’'áéíóúüñ-]{12,165}\?$/u.test(line) || (lang==="es")!==line.startsWith("¿")) return null;
  return line;
}
