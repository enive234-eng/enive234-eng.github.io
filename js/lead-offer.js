import { getClient, isConfigured } from "./supabase.js";

const fallback = {
  enabled: true,
  eyebrow: "The ENIVÈ private list",
  title: "Unlock Up to 50% Off",
  description:
    "Join our VIP list to receive exclusive discounts, early access to special offers, and personalized deals.",
  button_label: "Unlock My Offers",
  dismiss_label: "No Thanks, I’ll Pay Full Price",
  delay_seconds: 4,
};

const safe = (value) => {
  const node = document.createElement("span");
  node.textContent = value ?? "";
  return node.innerHTML;
};

export async function initLeadOffer({ preview = false } = {}) {
  const client = await getClient();
  let settings = fallback;
  if (isConfigured) {
    const snapshot = JSON.parse(document.getElementById("enive-server-data")?.textContent || "{}");
    const { data, error } = snapshot.settings ? {data:{value:snapshot.settings.lead_offer}} : await client
      .from("site_settings")
      .select("value")
      .eq("key", "lead_offer")
      .maybeSingle();
    if (error) return;
    settings = { ...fallback, ...data?.value };
  }
  if (!settings.enabled) return;
  if (!preview) {
    let timer;
    const events = new AbortController();
    const stop = () => {
      clearTimeout(timer);
      events.abort();
    };
    const button = document.createElement("button");
    button.type = "button";
    button.className = "vip-reopen";
    button.textContent = "VIP offers";
    button.setAttribute("aria-haspopup", "dialog");
    const show = () => {
      stop();
      if (document.querySelector("dialog[open]")) return;
      openOffer(settings, false, button);
    };
    button.onclick = show;
    const slot = document.querySelector(".announcement:has(.notice-track)") ||
      document.querySelector(".footer-compact-head");
    slot?.append(button);

    // Keep the manual button available as visitors browse within the site.
    const navigation = performance.getEntriesByType("navigation")[0]?.type;
    const internal = document.referrer && new URL(document.referrer).origin === location.origin;
    if (navigation === "back_forward" || (internal && navigation !== "reload")) return;
    window.addEventListener("pagehide", stop, {signal: events.signal});

    // Only count uninterrupted time in a visible tab. Keep booking and forms clear.
    const schedule = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      timer = setTimeout(() => {
        if (document.hidden) return;
        if (document.body.matches(".menu-open") ||
            document.activeElement?.matches("input,textarea,select,[contenteditable]")) {
          stop();
          return;
        }
        show();
      }, Math.max(0, Number(settings.delay_seconds)) * 1000);
    };
    document.addEventListener("click", event => {
      if (event.target.closest("a[data-book],a[href*='aespro.biz/']")) stop();
    }, {signal: events.signal});
    document.addEventListener("visibilitychange", schedule, {signal: events.signal});
    schedule();
    return;
  }
  if (!document.querySelector("dialog[open]")) openOffer(settings, true);
}

function openOffer(settings, preview, buttonToReopen) {
  const dialog = document.createElement("dialog");
  dialog.className = "lead-offer";
  dialog.setAttribute("aria-labelledby", "lead-offer-title");
  dialog.innerHTML = `<div class="lead-offer-art" aria-hidden="true"><span>VIP</span><p>Private access<br>Personalized offers</p></div><div class="lead-offer-body"><button class="lead-offer-close" type="button" aria-label="Close offer">×</button><p class="eyebrow">${safe(settings.eyebrow)}</p><h2 id="lead-offer-title">${safe(settings.title)}</h2><p class="lead-offer-copy">${safe(settings.description)}</p><button type="button" class="lead-offer-submit lead-offer-open">${safe(settings.button_label)}</button>
    <form hidden><label>Full name<input name="name" autocomplete="name" maxlength="120" required placeholder="Your full name"></label><label>Email address<input name="email" type="email" autocomplete="email" maxlength="254" required placeholder="you@example.com"></label><label>Phone number<input name="phone" type="tel" autocomplete="tel" maxlength="30" required placeholder="(555) 555-5555"></label><label class="lead-consent"><input name="consent" type="checkbox" required><span>I agree to receive promotional emails and text messages from ENIVÈ. Consent is not required to purchase. Message and data rates may apply. Reply STOP or use the unsubscribe link at any time.</span></label><button class="lead-offer-submit" type="submit">${safe(settings.button_label)}</button><p class="lead-offer-status" role="status" aria-live="polite"></p></form>
    <button class="lead-offer-dismiss" type="button">${safe(settings.dismiss_label)}</button></div>`;
  document.body.append(dialog);

  const opener = dialog.querySelector(".lead-offer-open");
  opener.onclick = () => {
    opener.remove();
    dialog.classList.add("signup");
    const form = dialog.querySelector("form");
    form.hidden = false;
    if (preview || !isConfigured) {
      form.querySelector(".lead-offer-status").textContent = "Preview only. Signups are disabled here.";
      form.querySelector("button").disabled = true;
    }
    form.elements.name.focus();
  };
  const dismiss = () => dialog.close();
  dialog.querySelector(".lead-offer-close").onclick = dismiss;
  dialog.querySelector(".lead-offer-dismiss").onclick = dismiss;
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dismiss();
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
  });
  dialog.querySelector("form").onsubmit = async (event) => {
    event.preventDefault();
    if (preview || !isConfigured) return;
    const form = event.currentTarget;
    const button = form.querySelector(".lead-offer-submit");
    const status = form.querySelector(".lead-offer-status");
    button.disabled = true;
    button.textContent = "Unlocking…";
    status.textContent = "";
    const payload = Object.fromEntries(new FormData(form));
    const { data, error } = await client.functions.invoke("marketing-subscribe", {
      body: { name: payload.name, email: payload.email, phone: payload.phone, consent: payload.consent === "on", source: location.pathname },
    });
    if (error || data?.ok === false) {
      status.textContent = error?.message || data?.error || "We couldn’t save your details. Please try again.";
      button.disabled = false;
      button.textContent = settings.button_label;
      return;
    }
    buttonToReopen?.remove();
    dialog.querySelector(".lead-offer-body").innerHTML = `<div class="lead-offer-success"><span aria-hidden="true">✓</span><p class="eyebrow">Welcome to the private list</p><h2 id="lead-offer-title">Your offers are unlocked.</h2><p>Watch your inbox for ENIVÈ news, early access, and eligible savings.</p><button type="button">Continue exploring</button></div>`;
    dialog.querySelector(".lead-offer-success button").onclick = () => dialog.close();
  };
  dialog.showModal();
}
