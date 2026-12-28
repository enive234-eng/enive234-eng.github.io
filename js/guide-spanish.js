import {BOOKING_URL} from "./content.js";
import {studioAddress} from "./studio-map.js";
import {entries,visitNotes} from "./discovery.js";
import {advisory} from "./treatment-guide.js";
import {treatmentUrl} from "./product-images.js";

const normalize=value=>value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
export const inSpanish=value=>/[¿¡]|\b(hola|cuanto|cuesta|precio[s]?|gracias|cita|horario[s]?|donde|direccion|ustedes|servicios|espanol|reservar|telefono|quiero|necesito|tienen)\b/.test(value.toLowerCase()) || /\b(cuanto|donde|espanol|telefono|direccion)\b/.test(normalize(value));
const groups=[
  [/depilacion|laser/,"laser-hair-removal","Depilación láser"],
  [/piel|facial|estetica/,"medical-aesthetics","Cuidado de la piel"],
  [/inyectables|rellenos|arrugas/,"injectables","Inyectables"],
  [/peso|adelgazar/,"medical-weight-loss","Control del peso"],
  [/hidratacion|sueros/,"iv-hydration","Hidratación intravenosa"],
  [/domicilio|movil/,"concierge-wellness","Visitas a domicilio"],
  [/peptidos/,"peptide-therapy","Péptidos"],
];
const priceLabel=value=>(value||"Consultar").replace(/consultation( required)?/i,"Consultar").replace(/complimentary/i,"Sin costo").replace(/from /i,"Desde ").replace(/syringe/i,"jeringa").replace(/\bunit\b/i,"unidad").replace(/custom quote/i,"Presupuesto personalizado");
export function spanishGuide(catalog,business={},pageSlug){
  const offerings=entries(catalog);
  let last=offerings.find(e=>e.item.slug===pageSlug);
  const book=/^https:\/\//.test(business.booking_url)?business.booking_url:BOOKING_URL;
  const team=["Para hablar con una persona, envíanos un mensaje sin incluir datos médicos.","Escribir al equipo"];
  return question=>{
    const q=normalize(question);
    const match=offerings.filter(e=>(" "+q+" ").includes(" "+normalize(e.item.name)+" ")).sort((a,b)=>b.item.name.length-a.item.name.length)[0];
    if(match) last=match;
    if(/\b(retatrutida|retatrutide|exosomas?|exosome)\b/.test(q)){
      const entry=offerings.find(e=>e.item.slug.includes(/retatrut/.test(q)?"retatrutide":"exosome"));
      const notice=entry && advisory(entry);
      if(notice) return ["Esta opción es solo informativa. Consulta con un profesional sobre alternativas.","Información de la FDA",notice.source[1]];
    }
    if(/\b(embaraz\w*|riesgo\w*|segur[oa]|medicina|medicamento\w*|efectos|alerg\w*|dolor|dosis|lactancia|recomiend\w*|cuantas unidades|sintomas|contraindicaciones|herida|hinchazon)\b/.test(q))
      return ["Un profesional de salud debe evaluar tu situación en privado. Evita compartir datos médicos aquí.","Solicitar una consulta",book];
    if(/\b(donde|direccion|ubicacion|llegar|mapa)\b/.test(q)){
      const address=business.address||studioAddress;
      return [address,"Cómo llegar","https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(address)];
    }
    if(/\b(telefono|llamar|llamo|numero)\b/.test(q)){
      const phone=business.phone||"(832) 779-8731";
      return ["Comunícate con el estudio.",phone,"tel:"+phone.replace(/[^+0-9]/g,"")];
    }
    if(/cancelar|cambiar mi cita|persona|equipo/.test(q)) return team;
    if(/^(hola|buenos dias|buenas tardes|espanol|gracias)$/.test(q)) return ["¡Hola! Puedo ayudarte a consultar precios, explorar servicios o planificar tu visita."];
    if(last && advisory(last) && !/servicios/.test(q)) return ["Esta opción es solo informativa. Consulta con un profesional sobre alternativas.","Información de la FDA",advisory(last).source[1]];
    if(/\b(cita|reservar|agendar|horarios?|disponibilidad)\b/.test(q) && !/precio|cuanto|cuesta/.test(q))
      return ["Atendemos con cita previa. Consulta el calendario para ver los horarios disponibles.","Ver horarios",book];
    if(!match && /relleno de labios|relleno labial/.test(q)){
      last=offerings.find(e=>e.item.slug==="injectables-lip-filler");
      if(last) return ["Relleno de labios · "+priceLabel(last.item.price_label),"Ver tratamiento",treatmentUrl(last.item.slug)];
    }
    const group=groups.find(([pattern])=>pattern.test(q));
    if(!match && (group || /servicios|tratamientos|opciones/.test(q))){
      last=null;
      const options=offerings.filter(e=>e.category.slug===group?.[1]&&!advisory(e));
      if(!options.length) return ["¿Qué te interesa? Puedes preguntar por inyectables, piel, depilación láser, hidratación o control del peso.","Explorar servicios","/#discover"];
      return [group[2]+"\n"+options.slice(0,5).map(e=>e.item.name+" · "+priceLabel(e.item.price_label)).join("\n"),"Ver opciones","/pages/services/"+group[1]+".html#treatment-menu"];
    }
    if(!match && /consulta|primera vez/.test(q)) {
      const item=offerings.find(e=>e.category.slug==="consultations")?.item;
      return ["En tu primera consulta puedes hablar sobre tus objetivos, el presupuesto y las opciones disponibles."+ (item?" Precio de la consulta · "+priceLabel(item.price_label):""),"Reservar consulta",book];
    }
    if(last && (match || /precio|cuanto|cuesta|costo|dura|prepar/.test(q))) {
      const {item}=last;
      let answer=item.name+" · "+priceLabel(item.price_label)+". Confirma el costo total de tu plan con el equipo.";
      if(/dura|tiempo/.test(q)) answer=item.duration_minutes ? item.name+" · "+item.duration_minutes+" minutos por visita." : "El equipo puede confirmar la duración de la visita.";
      if(/prepar/.test(q)) answer="Anota tus objetivos y preguntas. Confirma las instrucciones específicas con tu profesional antes de la visita.";
      return [answer,"Ver tratamiento",treatmentUrl(item.slug)];
    }
    if(/precio|cuanto|cuesta|costo/.test(q)) return ["¿De qué tratamiento quieres saber el precio? Escribe su nombre, por ejemplo, Botox.","Ver precios","/#discover"];
    return team;
  };
}

export async function consultationQuestion(catalog,slug,spanish){
  const entry=entries(catalog).find(e=>e.item.slug===slug);
  const category=entry && !advisory(entry) ? entry.category.slug : "consultations";
  const fallback=spanish?"¿Qué opciones puedo considerar y cuánto costaría el plan completo?":
    (entry && !advisory(entry) && visitNotes(entry).question) || "Which options fit my priorities and budget?";
  let text;
  try{
    const res=await fetch("/api/public/visit-question/"+(spanish?"es":"en")+"/"+encodeURIComponent(category),{signal:AbortSignal.timeout(6500)});
    if(res.ok) text=(await res.json()).question;
  }catch { /* Offline, timed out or static preview. */ }
  const prefix=text ? (spanish?"Pregunta sugerida por IA":"AI-suggested question") : (spanish?"Para tu consulta":"For your consultation");
  return [prefix+"\n"+(text||fallback)];
}
