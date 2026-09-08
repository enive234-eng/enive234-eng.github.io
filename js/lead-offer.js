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
  cooldown_days: 30,
};

const safe = (value) => {
  const node = document.createElement("span");
  node.textContent = value ?? "";
  return node.innerHTML;
};

export async function initLeadOffer() {
  if (!isConfigured || sessionStorage.getItem("enive-offer-complete")) return;
  const client = await getClient();
  let settings = fallback;
  try {
    const snapshot = JSON.parse(document.getElementById("enive-server-data")?.textContent || "{}");
    const { data } = snapshot.settings ? {data:{value:snapshot.settings.lead_offer}} : await client
      .from("site_settings")
      .select("value")
      .eq("key", "lead_offer")
      .maybeSingle();
    settings = { ...fallback, ...(data?.value || {}) };
  } catch (_) {}
  if (!settings.enabled) return;
  const dismissedAt = Number(localStorage.getItem("enive-offer-dismissed") || 0);
  if (Date.now() - dismissedAt < settings.cooldown_days * 86400000) return;

  const dialog = document.createElement("dialog");
  dialog.className = "lead-offer";
  dialog.setAttribute("aria-labelledby", "lead-offer-title");
  dialog.innerHTML = `<div class="lead-offer-art" aria-hidden="true"><span>VIP</span><p>Private access<br>Personalized offers</p></div><div class="lead-offer-body"><button class="lead-offer-close" type="button" aria-label="Close offer">×</button><p class="eyebrow">${safe(settings.eyebrow)}</p><h2 id="lead-offer-title">${safe(settings.title)}</h2><p class="lead-offer-copy">${safe(settings.description)}</p><form><label>Full name<input name="name" autocomplete="name" maxlength="120" required placeholder="Your full name"></label><label>Email address<input name="email" type="email" autocomplete="email" maxlength="254" required placeholder="you@example.com"></label><label>Phone number<input name="phone" type="tel" autocomplete="tel" maxlength="30" required placeholder="(555) 555-5555"></label><label class="lead-consent"><input name="consent" type="checkbox" required><span>I agree to receive promotional emails and text messages from ENIVÈ. Consent is not required to purchase. Message and data rates may apply. Reply STOP or use the unsubscribe link at any time.</span></label><button class="lead-offer-submit" type="submit">${safe(settings.button_label)}</button><button class="lead-offer-dismiss" type="button">${safe(settings.dismiss_label)}</button><p class="lead-offer-status" role="status" aria-live="polite"></p></form></div>`;
  document.body.append(dialog);

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "lead-offer-trigger";
  trigger.textContent = "View ENIVÈ offers";
  trigger.addEventListener("click", () => {
    trigger.remove();
    if (dialog.isConnected) dialog.showModal();
  });
  const dismiss = () => {
    localStorage.setItem("enive-offer-dismissed", String(Date.now()));
    dialog.close();
  };
  dialog.querySelector(".lead-offer-close").onclick = dismiss;
  dialog.querySelector(".lead-offer-dismiss").onclick = dismiss;
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dismiss();
  });
  dialog.addEventListener("close", () => setTimeout(() => dialog.remove(), 250));
  dialog.querySelector("form").onsubmit = async (event) => {
    event.preventDefault();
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
    sessionStorage.setItem("enive-offer-complete", "1");
    dialog.querySelector(".lead-offer-body").innerHTML = `<div class="lead-offer-success"><span aria-hidden="true">✓</span><p class="eyebrow">Welcome to the private list</p><h2>Your offers are unlocked.</h2><p>Watch your inbox for ENIVÈ news, early access, and eligible savings.</p><button type="button">Continue exploring</button></div>`;
    dialog.querySelector(".lead-offer-success button").onclick = () => dialog.close();
  };
  // Keep the offer available without interrupting the initial page experience.
  setTimeout(() => {
    if (dialog.isConnected) document.body.append(trigger);
  }, Math.max(0, Number(settings.delay_seconds)) * 1000);
}
