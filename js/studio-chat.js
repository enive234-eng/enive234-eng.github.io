import {spanishGuide,inSpanish,consultationQuestion} from "./guide-spanish.js";
import { entries } from "./discovery.js";
import { advisory } from "./treatment-guide.js";
import { localIntent } from "./guide-intent.js";
import { createGuide } from "./guide-model.js";

export function guideReply(question, catalog, business = {}) {
  return createGuide(catalog, business)(question);
}

export function createStudioChat(getContext, bindContactForm) {
  const dialog = document.createElement("dialog");
  dialog.id = "studio-chat";
  dialog.setAttribute("aria-labelledby","chat-title");
  dialog.innerHTML = `
    <header>
      <h2 id="chat-title">ENIVÈ</h2>
      <small>Automated guide · Services &amp; visits</small>
      <button type="button" class="chat-language" lang="es">Español</button>
      <button type="button" class="chat-close" aria-label="Close chat" autofocus>×</button>
    </header>
    <div class="chat-guide">
      <div class="chat-log" role="log" aria-label="Conversation" aria-live="polite">
        <p>Welcome to ENIVÈ. What would you like to explore? Try “How is Botox different from filler?” or “What’s under $150?”</p>
      </div>
      <div class="chat-topics">
        <button type="button" data-team>Message team</button>
      </div>
      <form class="chat-compose">
        <input aria-label="Ask the website guide" placeholder="Ask a question…" autocomplete="off" maxlength="350" required>
        <button type="submit">Send</button>
      </form>
      <small>Please leave out personal medical details.</small>
    </div>
    <form class="chat-team" hidden>
      <button type="button" class="chat-back"><enive-arrow back aria-hidden=true></enive-arrow> Back to chat</button>
      <p>Send a message to the team. We’ll reply by email.</p>
      <label>Your name<input name="name" autocomplete="name" required maxlength="120"></label>
      <label>Email<input type="email" name="email" autocomplete="email" required maxlength="254"></label>
      <label>Message<textarea name="message" rows="3" required maxlength="4000" aria-describedby="chat-privacy"></textarea></label>
      <small id="chat-privacy">Please leave out personal medical details.</small>
      <input type="hidden" name="company">
      <button type="submit" class="ev-button">Send message <enive-arrow out aria-hidden=true></enive-arrow></button>
      <p role="status"></p>
    </form>`;
  document.body.append(dialog);
  const guide = dialog.querySelector(".chat-guide");
  const team = dialog.querySelector(".chat-team");
  const log = dialog.querySelector(".chat-log");
  const compose = dialog.querySelector(".chat-compose");
  const input = compose.querySelector("input");
  function teamView(open) {
    guide.hidden = open;
    team.hidden = !open;
    (open ? team.elements.name : input).focus();
  }
  const topics = guide.querySelector(".chat-topics");
  const teamButton = topics.querySelector("[data-team]");
  let spanish=false, spanishModel, questionSlug;
  const language=dialog.querySelector(".chat-language");
  function switchLanguage(es){
    spanish=es;
    dialog.lang=es?"es":"en";
    language.textContent=es?"English":"Español";
    language.lang=es?"en":"es";
    dialog.querySelector("header small").textContent=es?"Guía automática":"Automated guide · Services & visits";
    dialog.querySelector(".chat-close").setAttribute("aria-label",es?"Cerrar":"Close chat");
    input.placeholder=es?"Haz una pregunta…":"Ask a question…";
    input.setAttribute("aria-label",input.placeholder);
    send.textContent=es?"Enviar":"Send";
    teamButton.textContent=es?"Escribir al equipo":"Message team";
    guide.querySelector("small").textContent=es?"Evita compartir datos médicos.":"Please leave out personal medical details.";
    team.querySelector(".chat-back").innerHTML=es?"<enive-arrow back aria-hidden=true></enive-arrow> Volver":"<enive-arrow back aria-hidden=true></enive-arrow> Back to chat";
    team.querySelector("p").textContent=es?"Te responderemos por correo electrónico.":"Send a message to the team. We’ll reply by email.";
    team.querySelectorAll("label").forEach((el,i)=>el.firstChild.textContent=(es?["Nombre","Correo electrónico","Mensaje"]:["Your name","Email","Message"])[i]);
    team.querySelector("small").textContent=guide.querySelector("small").textContent;
    team.querySelector("[type=submit]").innerHTML=es?"Enviar mensaje <enive-arrow out aria-hidden=true></enive-arrow>":"Send message <enive-arrow out aria-hidden=true></enive-arrow>";
    if(log.children.length===1) log.firstElementChild.textContent=es?"¡Hola! Puedo ayudarte con precios, servicios y citas.":"Welcome to ENIVÈ. How can I help plan your visit?";
    showTopics();
  }
  language.onclick=()=>switchLanguage(!spanish);
  function showTopics(labels = ["Prices","Book","Directions"]) {
    if(spanish) labels=["Precios","Cita","Dirección"];
    const prompt=spanish?"Qué preguntar":"What to ask";
    labels=[...labels.filter(t=>t!==prompt).slice(0,3),prompt];
    const buttons = labels.map(topic=>{
      const {label,question} = typeof topic==="string" ? {label:topic,question:topic} : topic;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      if(label===prompt) button.title=spanish?"Sugerir una pregunta con IA a partir del tema y el idioma":"Suggest a question with AI using the topic and language only";
      button.onclick = () => ask(question);
      return button;
    });
    topics.replaceChildren(...buttons,teamButton);
  }
  teamButton.onclick = () => teamView(true);
  showTopics();
  let model, source, practice, knowledge;
  const send = compose.querySelector("button");
  async function ask(question) {
    if (!question.trim() || send.disabled) return;
    const {catalog,business,faqs} = getContext();
    if (!model || catalog !== source || business !== practice || faqs !== knowledge) {
      source = catalog;
      practice = business;
      knowledge = faqs;
      spanishModel = spanishGuide(catalog,business,pageSlug);
      model = createGuide(catalog, business, faqs, localIntent, pageSlug);
    }
    const user = document.createElement("p");
    user.className = "chat-user";
    user.textContent = question;
    const reply = document.createElement("p");
    log.append(user,reply);
    if (!spanish && inSpanish(question)) switchLanguage(true);
    const planning=/^(what (?:to|should i) ask|qué preguntar|qué debo preguntar)\??$/i.test(question.trim());
    if(!planning){
      const named=entries(catalog).filter(e=>question.toLowerCase().includes(e.item.name.toLowerCase())).sort((a,b)=>b.item.name.length-a.item.name.length)[0];
      if(named) questionSlug=named.item.slug;
    }
    let result=planning ? consultationQuestion(catalog,questionSlug || pageSlug,spanish) : (spanish?spanishModel:model)(question);
    if (result instanceof Promise) {
      language.disabled = send.disabled = true;
      topics.inert = true;
      reply.textContent = spanish?"Un momento…":"Checking your question…";
      log.scrollTop = log.scrollHeight;
      try {
        result = await result;
      } finally {
        topics.inert = false;
        language.disabled = send.disabled = false;
      }
    }
    const [answer,label,href,suggestions] = result;
    reply.textContent = answer;
    if (label) {
      const action = document.createElement(href ? "a" : "button");
      action.textContent = label;
      if (href) {
        action.href = href;
        if (href.startsWith("https://")) {
          action.target = "_blank";
          action.rel = "noopener noreferrer";
          if (/^https:\/\/www\.(fda\.gov|aad\.org)\//.test(href)) action.textContent = "Source: "+label;
        }
        action.insertAdjacentHTML("beforeend"," <enive-arrow out aria-hidden=true></enive-arrow>");
        if (href.startsWith("/")) action.onclick = () => dialog.close();
      } else {
        action.type = "button";
        action.onclick = () => teamView(true);
      }
      reply.append(action);
    }
    showTopics(suggestions);
    log.scrollTop = Math.min(log.scrollHeight, log.scrollTop + reply.getBoundingClientRect().top - log.getBoundingClientRect().top - 12);
  }
  compose.onsubmit = e => {
    e.preventDefault();
    if (send.disabled) return;
    ask(input.value);
    input.value = "";
  };
  let pageSlug;
  const openChat = () => {
    if (!pageSlug && log.children.length === 1) {
      pageSlug = document.querySelector("[data-treatment-slug]")?.dataset.treatmentSlug;
      const page = pageSlug && entries(getContext().catalog).find(p=>p.item.slug===pageSlug);
      if (page) {
        const warning = advisory(page);
        log.firstElementChild.textContent = warning?.summary || `Exploring ${page.item.name}? I can explain pricing or help you plan your visit.`;
        showTopics(warning ? ["Services","Directions"] : ["Price","Preparation","Directions"]);
      }
    }
    dialog.showModal();
  };
  dialog.querySelector(".chat-close").onclick = () => dialog.close();
  dialog.querySelector(".chat-back").onclick = () => teamView(false);
  bindContactForm(team);
  return openChat;
}
