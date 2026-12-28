export const defaultSlides = [
  { src: "/assets/images/home-hero.webp", alt: "Three women smiling together, one wearing a spa headband" },
  { src: "/assets/images/ritual-editorial.webp", alt: "Sunlight on a treatment table, folded linens and skin care products" },
  { src: "/assets/images/home-concierge.webp", alt: "Four women smiling together" },
];

export function heroSettings(value) {
  const slides = Array.isArray(value?.slides) ? value.slides.filter(slide =>
    typeof slide?.src === "string" &&
    /^\/(?:assets\/images|media\/gallery-images)\/(?:[\w-]+\/)*[\w-]+\.(?:webp|jpe?g|png)$/i.test(slide.src)
  ).map(({src, alt}) => ({src, alt: typeof alt === "string" ? alt : ""})) : [];
  return {
    slides: slides.length ? slides : defaultSlides.map(slide => ({...slide})),
    seconds: Number.isInteger(value?.seconds) && value.seconds >= 3 && value.seconds <= 30 ? value.seconds : 6,
    autoplay: value?.autoplay !== false,
  };
}

export function initHero(value) {
  const root = document.querySelector(".ev-portrait");
  if (!root) return;
  const {slides, seconds, autoplay} = heroSettings(value);
  const first = root.querySelector(".ev-slide");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0, paused = !autoplay || motion.matches;
  let timer, inView = true, request = 0;
  const photos = slides.map(({src,alt}, i) => {
    const photo = i ? document.createElement("img") : first;
    photo.alt = alt;
    if (i) {
      photo.className = "ev-slide";
      photo.setAttribute("aria-hidden","true");
      photo.decoding = "async";
      root.insertBefore(photo, root.querySelector("figcaption"));
    } else {
      photo.onerror = () => {
        photo.onerror = null;
        photo.removeAttribute("srcset");
        photo.alt = defaultSlides[0].alt;
        photo.src = defaultSlides[0].src;
      };
      if (value?.slides?.length && photo.getAttribute("src") !== src) photo.src = src;
      if (photo.complete && photo.naturalWidth === 0) photo.onerror();
    }
    return photo;
  });
  if (slides.length < 2) return;

  const controls = document.createElement("div");
  controls.className = "ev-photo-controls";
  controls.innerHTML = slides.map((_, i) =>
    `<button type="button" aria-label="Show photo ${i+1} of ${slides.length}" aria-pressed="${i===0}"></button>`
  ).join("") + '<button type="button" class="ev-photo-toggle"></button>';
  root.append(controls);
  const toggle = controls.lastElementChild;
  const dots = [...controls.querySelectorAll("[aria-pressed]")];

  function schedule() {
    clearTimeout(timer);
    if (paused || document.hidden || !inView) return;
    const next = (current + 1) % slides.length;
    timer = setTimeout(() => show(next), seconds * 1000);
  }

  async function show(index) {
    const id = ++request;
    clearTimeout(timer);
    // Keep the visible image in place until its replacement is ready.
    for (let n = 0; n < slides.length; n++) {
      const i = (index + n) % slides.length;
      const photo = photos[i];
      if (i === current) break;
      if (!photo.hasAttribute("src")) photo.src = slides[i].src;
      try { await photo.decode(); }
      catch { if (id !== request) return; continue; }
      if (id !== request) return;
      photos[current].setAttribute("aria-hidden","true");
      dots[current].setAttribute("aria-pressed","false");
      photo.removeAttribute("aria-hidden");
      dots[i].setAttribute("aria-pressed","true");
      current = i;
      break;
    }
    schedule();
  }

  function setPaused(stop) {
    request++;
    paused = stop;
    toggle.setAttribute("aria-label", paused ? "Play slideshow" : "Pause slideshow");
    toggle.innerHTML = paused ? "&#9654;" : "&#10074;&#10074;";
    schedule();
  }
  dots.forEach((dot,i) => dot.onclick = () => { setPaused(true); show(i); });
  toggle.onclick = () => setPaused(!paused);
  motion.addEventListener?.("change", e => { if (e.matches) setPaused(true); });
  document.addEventListener("visibilitychange", schedule);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    }).observe(root);
  }
  setPaused(paused);
}
