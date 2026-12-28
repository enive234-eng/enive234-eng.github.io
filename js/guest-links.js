export const guestLinks = [
  ["google_profile_url","Google Business Profile"],
  ["google_reviews_url","Read Google reviews"],
  ["google_review_request_url","Write a Google review"],
  ["gift_card_url","Buy a digital gift card"],
  ["membership_url","Explore memberships"],
  ["rewards_url","Loyalty rewards"],
];

export function validGuestLink(key, value) {
  try {
    const url=new URL(value);
    if(url.protocol!=="https:" || url.username || url.password || /[\s<>"']/.test(value)) return false;
    if(key==="google_review_request_url"){
      if(url.port || url.href.length>1024) return false;
      if(url.hostname==="g.page")return /^\/r\/[\w-]+\/review\/?$/.test(url.pathname);
      if(url.hostname==="search.google.com")return url.pathname==="/local/writereview" && !!url.searchParams.get("placeid");
      return url.hostname==="maps.app.goo.gl" && /^\/[a-zA-Z0-9]+\/?$/.test(url.pathname);
    }
    if(!["google_reviews_url","google_profile_url"].includes(key)) return true;
    return ["maps.app.goo.gl","g.page","search.google.com","maps.google.com","share.google","www.google.com","google.com"].includes(url.hostname) && url.pathname!=="/";
  } catch { return false; }
}

export function showGuestLinks(business) {
  const footer=document.querySelector(".site-footer .footer-bottom");
  if(!footer) return;
  document.querySelector(".guest-links")?.remove();
  const nav=document.createElement("nav");
  nav.className="guest-links";
  nav.setAttribute("aria-label","Client resources");
  for(const [key,label] of guestLinks) {
    if(!validGuestLink(key,business?.[key])) continue;
    const link=document.createElement("a");
    link.href=business[key];
    link.target="_blank";
    link.rel="noopener noreferrer";
    link.textContent=label+" ";
    link.insertAdjacentHTML("beforeend","<enive-arrow out aria-hidden=true></enive-arrow>");
    nav.append(link);
  }
  if(nav.children.length) footer.before(nav);
}
