import {escapeHtml as esc} from "./seo-content.js";

const guides = {
  "expression-lines-and-botox": {
    art:"nerve", title:"How a nerve tells a muscle to move",
    take:["Muscle movement folds the skin. A line can also remain visible at rest.","Botox Cosmetic temporarily reduces the chemical signal that makes a treated muscle contract."],
    labels:["Nerve ending","Chemical messengers","Muscle fibers"],
    deeper:"A nerve stores acetylcholine in tiny packets. To release their contents, the packets need to join the nerve’s outer membrane. Botox Cosmetic acts on SNAP-25, one of the proteins that helps that join happen. Fewer packets release their contents, so the muscle receives a weaker signal. This helps explain why a crease can soften even though nothing has been added to fill it.",
    myth:"The same number of units means the same effect across brands.",
    fact:"Each manufacturer measures biological activity with a product-specific test. A unit count for Botox Cosmetic cannot be transferred directly to Xeomin.",
    pair:["Botox Cosmetic","Hyaluronic acid filler"],
    rows:[["How it works","Reduces signaling from nerve to muscle.","Adds volume where a gel is placed."],["What changes","Selected movement-related lines may soften.","The contour or fullness of an approved treatment area may change."],["Safety","Possible eyelid droop. Trouble swallowing, speaking or breathing needs emergency help.","Rare blood vessel blockage can injure tissue or affect vision. Unusual pain or vision changes need emergency care."]]
  },
  "facial-filler-consultation": {
    art:"gel",title:"Why a gel can hold water",
    take:["Hyaluronic acid binds water within a gel. Early swelling can also change lip shape.","Unusual pain, vision changes or white, gray or blue skin after injection require emergency care."],
    labels:["Surrounding tissue","Hyaluronic acid chains","Water in the gel"],
    deeper:"Hyaluronic acid is a long molecule made of repeating sugar units. Think of many flexible chains linked into a loose net. Water can occupy space within that network. Linking the chains together helps the gel resist breakdown. The swelling you may see around the injection is a separate response in nearby tissue. Both can affect the first photograph.",
    myth:"All fillers can be dissolved in the same way.",
    fact:"The material matters. Some fillers can be difficult or impossible to remove, and attempts at removal carry risks. Keep a record of the exact product and where it was used.",
    pair:["Hyaluronic acid","Poly-L-lactic acid"],
    rows:[["Material","A water-binding gel made from a substance also found in skin.","A synthetic material that gradually breaks down."],["Timing","Gel occupies space immediately. Swelling can obscure the eventual contour.","Effects develop gradually over weeks and may involve several treatments."],["Use","Certain formulations have approval for lips.","Approved uses vary by product. Do not assume a cheek filler is suitable for lips."]]
  },
  "microneedling-and-radiofrequency": {
    art:"repair",title:"How a tiny opening starts a repair response",
    take:["Skin repair can continue after the early redness fades.","Radiofrequency adds heat and carries additional risks, including burns and nerve injury."],
    labels:["Skin surface","Microchannels","Collagen fibers"],
    deeper:"Collagen helps support the tissue beneath the surface. A shallow depression from acne can cast a small shadow where that support has changed. After microneedling, the skin makes collagen as it repairs the openings. That process takes time. A change in the way a scar catches the light may appear weeks after the skin looks calm again.",
    myth:"More heat always means a better result.",
    fact:"Heat changes how the device interacts with tissue. The FDA has received reports of burns, fat loss, scarring and nerve damage with some RF uses. The value of adding heat depends on the device and the concern being treated.",
    pair:["Microneedling","RF microneedling"],
    rows:[["Mechanism","Fine needles make small openings in skin.","Needles also deliver radiofrequency energy, heating tissue."],["What to ask","Has this device been cleared for my type of scar?","What would heat add for my concern? What training do you have with this device?"],["Risks","Redness, infection and pigment changes can occur.","Additional reports include burns, fat loss and nerve damage."]]
  },
  "how-laser-hair-removal-works": {
    art:"hair",title:"Where the light becomes heat",
    take:["Melanin absorbs light and turns that energy into heat near the hair follicle.","Treated hair may take days or weeks to shed. Several sessions are commonly needed."],
    labels:["Laser light","Pigmented hair","Hair follicle"],
    deeper:"A hair shaft can still be visible above the skin while the follicle below has already absorbed heat. Those are two different observations. The shaft is the part you see today. The follicle influences what grows next. Because skin also contains melanin, clinicians need to consider both hair pigment and skin tone when deciding whether a laser is appropriate.",
    myth:"A hair that is still visible the next morning proves the treatment failed.",
    fact:"Treated shafts can shed gradually. A longer-term comparison looks at how much hair grows back and how quickly it returns.",
    pair:["Laser hair removal","Shaving"],
    rows:[["Where it acts","Pigment absorbs light near the follicle below the skin.","A blade cuts the shaft at the skin surface."],["Timing","Gradual shedding and reduced regrowth over a series of sessions.","Immediate surface change. Growing hair soon becomes visible again."],["Risks","Burns and changes in skin color are possible.","Cuts, irritation and ingrown hairs can occur."]]
  },
  "understanding-a-wellness-formula": {
    art:"liquid",title:"Same volume, different concentration",
    take:["Volume tells you how much liquid is present. Concentration tells you how much ingredient it contains per unit of volume.","A compounded preparation does not carry the FDA approval of another product that shares an ingredient."],
    labels:["Equal liquid levels","Less concentrated","More concentrated"],
    deeper:"Imagine a drop of food coloring in a glass of water. Add more water. The amount of coloring stays the same, but each spoonful now carries less of it. That distinction between total amount and concentration is why a familiar volume can be misleading when a medicine changes. The dots here illustrate an idea only. Ask a pharmacist to check any changed label or instructions.",
    myth:"A study of one ingredient proves that a blend containing it works.",
    fact:"A study of an ingredient taken by mouth may tell us little about an injected mixture. Look for evidence about the same formulation, route, population and outcome.",
    pair:["FDA-approved medicine","Compounded medicine"],
    rows:[["Review","FDA evaluates the specific product for safety, effectiveness and quality before approval.","The finished preparation does not undergo that FDA approval review."],["Purpose","Approved labeling describes the uses evaluated for the product.","May address an individual need such as avoiding a dye in an available tablet."],["What to ask","Does the proposed use match the approved labeling?","Why is this preparation needed, who makes it and how will the concentration be verified?"]]
  }
};
const archive = {
  "first-consultation-sugar-land":{
    take:["Write down when you notice a change and which features you want to keep.","Bring a budget, upcoming dates and questions about waiting."],
    myth:"I need to pick a procedure before a consultation.",
    fact:"A description of your concern gives the clinician a starting point. You can ask about alternatives and decide later."
  },
  "reading-a-treatment-estimate":{
    take:["Check the quantity and what the first visit includes.","Separate the optional costs and the cost of future appointments."],
    myth:"The smallest number on the menu means the lowest total cost.",
    fact:"Compare the same quantity, coverage and number of visits. A starting price can leave out items included in another quote."
  },
  "planning-a-concierge-visit":{
    take:["Choose a space where each guest can speak privately.","Confirm access, timing and travel arrangements with the team."],
    myth:"A group appointment means everyone shares a consultation.",
    fact:"Guests can discuss personal details individually. Plan for a private space and leave time between arrivals."
  },
  "reading-before-and-after-photos":{
    take:["Compare the light, camera angle and expression in both images.","Ask about the time between photographs and which treatments took place."],
    myth:"Two photos show exactly what one treatment achieved.",
    fact:"Changes in light or expression can affect what you see. The photographs alone cannot tell you how many appointments or treatments were involved."
  },
  "laser-hair-removal-area-guide":{
    take:["Check where each treatment area begins and ends.","Compare the number of visits, coverage and total price."],
    myth:"An area has the same boundaries on every treatment menu.",
    fact:"One menu may include the knees with lower legs while another counts them separately. Confirm the boundaries before comparing prices."
  }
};

// These are explanatory schematics. No injection sites, angles or clinical settings.
function diagram({art,title,labels}) {
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
  const dots=(n,x,y,dx,dy,color)=>repeat(n,i=>`<circle cx="${x+i*dx}" cy="${y+(i%2)*dy}" r="4" fill="${color}"/>`);
  const skin=`<path fill="url(#dermis)" d="M0 79Q60 65 118 79T230 79T360 79V220H0Z"/>
    <path d="M0 79Q60 65 118 79T230 79T360 79" fill="none" stroke="#a85240" stroke-width="6"/>
    <path d="M0 93Q60 79 118 93T230 93T360 93" fill="none" stroke="#d58f70" stroke-width="16"/>
    <g fill="none" stroke="#a55a51" opacity=".35" stroke-width="2">${repeat(7,i=>`<path d="M0 ${121+i*15}q35 -20 75 0t75 0t75 0t75 0t75 0"/>`)}</g>`;
  let paths, marks;
  if(art==="nerve"){
    paths=`<path d="M162 -8V45C162 61 106 55 104 95Q104 115 130 115H230Q260 114 256 91C251 54 198 60 198 45V-8" fill="#eab661" stroke="#92512e" stroke-width="3"/>
      ${repeat(3,i=>`<circle cx="${137+i*43}" cy="89" r="17" fill="#f9db96" stroke="#a46238"/>${dots(3,129+i*43,86,8,8,"#773038")}`)}
      ${dots(9,117,128,16,9,"#773038")}
      ${repeat(4,i=>`<rect x="-5" y="${152+i*20}" width="370" height="18" rx="8" fill="#b96358"/>`)}
      ${repeat(30,i=>`<path d="M${i*13} 153l-10 68" stroke="#f2a391" stroke-width="3" opacity=".7"/>`)}`;
    marks=[[80,41,131,70],[292,120,240,130],[60,133,92,175]];
  }else if(art==="gel"){
    paths=skin+`<ellipse cx="181" cy="150" rx="112" ry="49" fill="#e6f0e9" stroke="#3f7472" stroke-width="2"/>
      ${repeat(4,i=>`<path d="M91 ${130+i*13}q20 -26 45 0t45 0t45 0t45 0" fill="none" stroke="#367573" stroke-width="3"/>`)}
      ${dots(6,111,131,26,19,"#689cb7")}${dots(5,139,164,27,10,"#689cb7")}`;
    marks=[[48,40,65,95],[312,106,247,130],[55,173,139,164]];
  }else if(art==="repair"){
    paths=skin+repeat(4,i=>`<path d="M${91+i*60} 67v70" stroke="#fdf4e9" stroke-width="9" stroke-linecap="round"/>`)+
      repeat(5,i=>`<path d="M64 ${152+i*10}q28 -19 58 0t58 0t58 0t58 0" stroke="#8e483e" stroke-width="3" fill="none"/>`);
    marks=[[43,35,52,71],[221,33,211,114],[322,150,258,176]];
  }else if(art==="hair"){
    paths=skin+`<path d="M175 80Q172 121 194 179" stroke="#a55143" stroke-width="40" fill="none" stroke-linecap="round"/>
      <path d="M175 80Q172 121 194 179" stroke="#ffe1bd" stroke-width="32" fill="none" stroke-linecap="round"/>
      <circle cx="193" cy="162" r="60" fill="url(#heat)"/>
      <path d="M155 7Q172 28 180 111L200 176Q194 191 185 177Q171 132 170 88Q169 44 155 7" fill="#452932"/>
      <path d="M193 0H228L196 165H185Z" fill="#fbbc44" opacity=".7"/><path d="M210 0L190 160" stroke="#fff5bb" stroke-width="4"/>`;
    marks=[[275,35,211,42],[90,50,168,54],[286,153,213,174]];
  }else{
    paths=[70,213].map((x,i)=>`<rect x="${x}" y="45" width="78" height="134" rx="16" fill="#fdfaf3" stroke="#73493b" stroke-width="3"/>
      <path d="M${x+5} 83h68v77q0 14-14 14h-40q-14 0-14-14Z" fill="#c3ded9"/>
      ${repeat(i?4:2,n=>dots(4,x+17,98+n*(i?19:38),15,7,"#325f60"))}`).join("");
    marks=[[180,33,146,83],[109,202,109,160],[252,202,252,160]];
  }
  return `<figure class="science-plate"><figcaption>${esc(title)}</figcaption>
    <svg viewBox="0 0 360 220" aria-hidden="true" focusable="false">
    <defs><linearGradient id="dermis" x2="0" y2="1"><stop stop-color="#edac93"/><stop offset="1" stop-color="#ffdfb4"/></linearGradient>
    <radialGradient id="heat"><stop stop-color="#df531b"/><stop offset="1" stop-color="#ffac35" stop-opacity="0"/></radialGradient></defs>
    ${paths}${marks.map(([x,y,a,b],i)=>`<path d="M${x} ${y}L${a} ${b}" stroke="#502c30" stroke-width="1.4"/>
      <circle cx="${x}" cy="${y}" r="13" fill="#502c30"/><text x="${x}" y="${y+5}" text-anchor="middle" font-family="sans-serif" font-size="14" fill="white">${i+1}</text>`).join("")}</svg>
    <ol>${labels.map(l=>`<li>${esc(l)}</li>`).join("")}</ol>
    <small>Illustration simplified for clarity. Not to scale.</small></figure>`;
}

export function learningSections(slug) {
  const g=Object.hasOwn(guides,slug) ? guides[slug] : Object.hasOwn(archive,slug) ? archive[slug] : null;
  if(!g) return {};
  const list=items=>items.map(t=>`<li>${esc(t)}</li>`).join("");
  return {
    words:JSON.stringify(g).split(/\s+/).length,
    intro:`<section class="science-key"><h2>Key takeaways</h2><ul>${list(g.take)}</ul></section>`,
    figure:g.art ? diagram(g)+`<p>${esc(g.deeper)}</p>` : "",
    end:`<section class="science-check"><h2>Myth &amp; fact</h2><strong>Myth</strong><p>${esc(g.myth)}</p><strong>Fact</strong><p>${esc(g.fact)}</p></section>` + (g.rows ? `
      <section class="science-compare"><h2>Compare the options</h2>
        <fieldset><legend>Choose a topic</legend>
        ${g.rows.map(([topic,left,right],i)=>`<input id="compare-${i}" type="radio" name="compare-topic" ${i===0?"checked":""}>
          <label for="compare-${i}">${esc(topic)}</label>
          <div class="science-pair">${[left,right].map((text,j)=>`<div><strong>${esc(g.pair[j])}</strong><p>${esc(text)}</p></div>`).join("")}</div>`).join("")}
        </fieldset>
      </section>` : "")
  };
}
