import { escapeHtml } from "./seo-content.js";

export const studioAddress = "202 Industrial Boulevard, Suite 302\nSugar Land, TX 77478";

export function studioMap(value) {
  const address = value?.trim() || studioAddress;
  const destination = encodeURIComponent(address.replace(/,?\s*\n\s*/g, ", "));
  return `<div class="studio-map-panel">
    <div class="studio-map-copy">
      <svg class="studio-map-lines" aria-hidden="true" viewBox="0 0 420 420" fill="none" stroke="currentColor">
        ${Array.from({length: 10}, (_, i) => `<ellipse cx="210" cy="210" rx="${95+i*10}" ry="${54+i*10}" transform="rotate(${-35+i*4} 210 210)"/>`).join("")}
      </svg>
      <p class="studio-map-kicker">
        <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor">
          <circle cx="24" cy="24" r="18"/>
          <path d="M24 1 27 21 47 24 27 27 24 47 21 27 1 24 21 21Z" fill="currentColor"/>
          <path d="m12 12 24 24m0-24L12 36"/>
        </svg>
        The studio
      </p>
      <h2 id="studio-title">Visit <em>ENIVÈ.</em></h2>
      <address>${escapeHtml(address)}</address>
      <p class="studio-map-hours">By appointment only</p>
      <a class="ev-button" href="https://www.google.com/maps/dir/?api=1&amp;destination=${destination}" target="_blank" rel="noopener noreferrer">
        Get directions
        <enive-arrow out aria-hidden=true></enive-arrow>
      </a>
    </div>
    <div class="studio-map-frame">
      <iframe title="Google Maps location of ENIVÈ at ${escapeHtml(address)}"
        src="https://www.google.com/maps?q=${destination}&amp;z=16&amp;output=embed"
        loading="lazy" referrerpolicy="no-referrer" allowfullscreen></iframe>
    </div>
  </div>`;
}
