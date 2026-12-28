const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function appearanceSettings(site = {}) {
  const light = clockTime.test(site.light_start) ? site.light_start : "07:00";
  const dark = clockTime.test(site.dark_start) ? site.dark_start : "19:00";
  return {
    automatic: site.auto_theme !== false,
    fixed: site.fixed_theme === "dark" ? "dark" : "light",
    light: light === dark ? "07:00" : light,
    dark: light === dark ? "19:00" : dark,
  };
}

export function themeAt(site, now = new Date()) {
  const {automatic, fixed, light, dark} = appearanceSettings(site);
  if (!automatic) return fixed;
  const local = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2,"0")).join(":");
  const daytime = light < dark
    ? local >= light && local < dark
    : local >= light || local < dark;
  return daytime ? "light" : "dark";
}

export function startAppearance(initialSite) {
  let site = initialSite;
  let timer;
  const root = document.documentElement;
  const bar = document.querySelector('meta[name="theme-color"]');
  const lightColor = bar?.content;
  function refresh() {
    clearTimeout(timer);
    if (root.hasAttribute("data-theme-preview")) return;
    const now = new Date();
    const dark = themeAt(site, now) === "dark";
    root.classList.toggle("evening", dark);
    if (bar) bar.content = dark ? "#2a1f1d" : lightColor;
    // Recheck at the next local minute, including after a time-zone or DST change.
    if (!document.hidden && site?.auto_theme !== false) {
      timer = setTimeout(refresh, 60000 - (now.getTime() % 60000));
    }
  }
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  refresh();
  return settings => { site = settings; refresh(); };
}
