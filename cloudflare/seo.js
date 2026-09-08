import { renderServiceHtml, normalizeCategory } from '../js/service-renderer.js';
import { escapeHtml as esc } from '../js/seo-content.js';
import { BOOKING_URL } from '../js/content.js';
const ORIGIN = 'https://helloenive.com';
const slugs = ['consultations','injectables','medical-aesthetics','laser-hair-removal','iv-hydration','medical-weight-loss','peptide-therapy','concierge-wellness'];
const pages = ['about','gallery','testimonials','blog','contact'];
const legal = ['privacy-policy','terms-and-conditions','cancellation-no-show-policy','refund-policy','hipaa-privacy-notice','medical-disclaimer'];
const staticPaths = ['/', ...pages.map(x=>`/pages/${x}.html`), ...legal.map(x=>`/pages/legal/${x}.html`)];
const paragraph = text => String(text || '').split(/\n{2,}/).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('');
const json = value => JSON.stringify(value).replace(/</g,'\\u003c');
const media = (bucket,path) => !path ? '' : path.startsWith('/') ? path : `/media/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
const safeLink = (value, fallback=BOOKING_URL) => {try {const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:fallback;}catch{return fallback;}};
async function rows(env,sql,...args){return (await env.DB.prepare(sql).bind(...args).all()).results;}
const decode = row => ({...row, benefits:parse(row.benefits,[]), faq:parse(row.faq,[])});
function parse(value,fallback){try{return JSON.parse(value);}catch{return fallback;}}
export async function catalog(env){
 const [categories, products, faqs] = await Promise.all([rows(env,"SELECT * FROM service_categories WHERE status='published' ORDER BY sort_order"), rows(env,"SELECT * FROM services WHERE status='published' ORDER BY sort_order"),rows(env,"SELECT * FROM faqs WHERE status='published' ORDER BY sort_order")]);
 return categories.filter(c=>slugs.includes(c.slug)).map(c=>({...c,services:products.filter(p=>p.category_id===c.id).map(decode),faqs:faqs.filter(f=>f.page_slug===c.slug),faq_managed:true}));
}
export async function sitemap(env){
 const [categories, posts, legalPages, reviews] = await Promise.all([catalog(env),rows(env,"SELECT slug,updated_at FROM blog_posts WHERE status='published' ORDER BY slug"),rows(env,"SELECT slug FROM page_content WHERE status='published' AND TRIM(body) != ''"),rows(env,"SELECT id FROM testimonials WHERE status='published' LIMIT 1")]);
 const indexablePaths=staticPaths.filter(p=>!p.includes('/legal/') || legalPages.some(l=>p===`/pages/legal/${l.slug}.html`)).filter(p=>p!=='/pages/blog.html'||posts.length).filter(p=>p!=='/pages/testimonials.html'||reviews.length);
 const paths=[...indexablePaths,...categories.map(c=>`/pages/services/${c.slug}.html`),...posts.filter(p=>/^[a-z0-9-]+$/.test(p.slug)).map(p=>`/blog/${p.slug}`)];
 return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p=>`<url><loc>${ORIGIN}${esc(p)}</loc></url>`).join('')}</urlset>`,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-cache'}});
}
export function publicRedirect(url){
 const path=url.pathname;
 if (path.startsWith('/api/') || path.startsWith('/admin') || path.startsWith('/media/') || path.startsWith('/assets/')) return null;
 const target=new URL(url);
 if (['www.helloenive.com','enive-website.enive.workers.dev'].includes(url.hostname)) target.host='helloenive.com';
 if (target.hostname==='helloenive.com') target.protocol='https:';
 if (['/index.html','/index'].includes(path)) target.pathname='/';
 if (['/services','/services.html'].includes(path)) {target.pathname='/';target.searchParams.set('services','open');}
 if (/^\/pages\/provider(?:\.html)?\/?$/.test(path)) {target.pathname='/pages/about.html';target.hash='provider';}
 const clean=path.replace(/\/$/,'');
 if ([...staticPaths,...slugs.map(s=>`/pages/services/${s}.html`)].some(p=>p!== '/' && p.replace(/\.html$/,'')===clean)) target.pathname=clean+'.html';
 if (/^\/blog\/[^/]+\/$/.test(path)) target.pathname=clean;
 return target.href!==url.href?target.href:null;
}
export async function notFound(request,env){
 const asset=await env.ASSETS.fetch(new Request(new URL('/404.html',request.url)));
 const headers=new Headers(asset.headers);headers.set('X-Robots-Tag','noindex');headers.set('Cache-Control','no-store');
 return new Response(request.method==='HEAD'?null:asset.body,{status:404,headers});
}
export async function renderPublic(request,env){
 const url=new URL(request.url), path=url.pathname;
 if(path==='/sitemap.xml')return sitemap(env);
 const isService=/^\/pages\/services\/([^/]+)\.html$/.exec(path);
 const blog=/^\/blog\/([a-z0-9-]+)$/.exec(path);
 if(path.startsWith('/blog/')&&!blog || path==='/pages/blog-post.html')return notFound(request,env);
 if(!staticPaths.includes(path)&&!isService&&!blog){const response=await env.ASSETS.fetch(request);return response.status===404?notFound(request,env):response;}
 if(isService&&!slugs.includes(isService[1]))return notFound(request,env);
 const [cats, settingsRows] = await Promise.all([catalog(env),rows(env,"SELECT key,value FROM site_settings WHERE key IN ('business','site','lead_offer','gallery_design')")]);
 const settings=Object.fromEntries(settingsRows.map(r=>[r.key,parse(r.value,{})]));
 const business=settings.business||{}, booking=safeLink(business.booking_url), available=cats.map(normalizeCategory);
 const service = isService && available.find(s=>s.slug===isService[1]);
 if(isService&&!service)return notFound(request,env);
 let title,description,main,structured=[], image, post, noindex=false;
 const canonical=ORIGIN+path;
 const homeFaqs=path==='/'?await rows(env,"SELECT question,answer FROM faqs WHERE page_slug='home' AND status='published' ORDER BY sort_order"):[];
 const snapshot={catalog:cats,settings};
 const breadcrumbs = name => ({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'ENIVÈ',item:ORIGIN+'/'},{'@type':'ListItem',position:2,name,item:canonical}]});
 if(service){
  const reviews=await rows(env,"SELECT client_name,quote,rating,is_featured FROM testimonials WHERE status='published' ORDER BY sort_order LIMIT 24");
  snapshot.reviews=reviews;
  main=renderServiceHtml(service,available,reviews,booking);
  title=service.seo_title||undefined; description=service.seo_description||undefined;
  image=service.image_path?media('service-images',service.image_path):undefined;
  structured=[breadcrumbs(service.name),{'@context':'https://schema.org','@type':'Service',name:service.name,url:canonical,description:service.intro,provider:{'@id':ORIGIN+'/#business'},areaServed:['Sugar Land, TX','Greater Houston, TX']}];
 }
 if(blog){
  post=await env.DB.prepare("SELECT b.*, p.name AS author_name FROM blog_posts b LEFT JOIN providers p ON p.id=b.author_provider_id AND p.status='published' WHERE b.slug=? AND b.status='published'").bind(blog[1]).first();
  if(!post)return notFound(request,env);
  title=post.seo_title||`${post.title} | ENIVÈ Journal`;description=post.seo_description||post.excerpt||'';image=media('blog-images',post.featured_image_path);
  main=`<header class="page-hero blog-post-hero"><p class="eyebrow">The ENIVÈ journal</p><h1>${esc(post.title)}</h1>${post.author_name?`<p>By ${esc(post.author_name)}</p>`:''}</header>${image?`<div class="blog-post-image"><img src="${esc(image)}" alt="" width="1200" height="640"></div>`:''}<article class="section content-shell blog-post-body">${paragraph(post.body)}</article><p class="section"><a href="/pages/blog.html">More from the journal</a></p>`;
  structured=[breadcrumbs(post.title),{'@context':'https://schema.org','@type':'BlogPosting',headline:post.title,description,url:canonical,mainEntityOfPage:canonical,...(image?{image:ORIGIN+image}:{}),...(post.published_at?{datePublished:post.published_at}:{}),...(post.updated_at?{dateModified:post.updated_at}:{}),...(post.author_name?{author:{'@type':'Person',name:post.author_name,url:ORIGIN+'/pages/about.html'}}:{}),publisher:{'@id':ORIGIN+'/#business'}}];
 }
 const pageSlug=path.match(/^\/pages\/(?:legal\/)?([^/]+)\.html$/)?.[1];
 if(pageSlug && !isService){
  const managed=await env.DB.prepare("SELECT * FROM page_content WHERE slug=? AND status='published'").bind(pageSlug).first();
  if(legal.includes(pageSlug) && !managed?.body?.trim())noindex=true;
  if(managed){title=managed.seo_title||undefined;description=managed.seo_description||undefined;main=`<header class="page-hero"><p class="eyebrow">${esc(managed.eyebrow)}</p><h1>${esc(managed.title)}</h1>${paragraph(managed.intro)}</header><article class="section content-shell">${paragraph(managed.body)}</article>`;}
  if(pageSlug==='about'){
   const providers=await rows(env,"SELECT name,credentials,title,biography,philosophy,image_path FROM providers WHERE status='published' ORDER BY sort_order");
   main=(main||'<header class="page-hero"><h1>About ENIVÈ in Sugar Land</h1></header>')+`<section class="section content-shell" id="provider">${providers.map(p=>`<h2>${esc(p.name)}${p.credentials?`, ${esc(p.credentials)}`:''}</h2><p>${esc(p.title)}</p>${paragraph(p.biography)}${paragraph(p.philosophy)}`).join('')}</section>`;
  }
  if(pageSlug==='contact')main=`<header class="page-hero"><p class="eyebrow">Plan your visit</p><h1>Contact ENIVÈ in Sugar Land</h1></header><section class="section content-shell"><h2>Visit the practice</h2><p>${esc(business.address||'202 Industrial Boulevard, Suite 302, Sugar Land, TX 77478')}</p><p>By appointment only. Contact the team to confirm availability.</p><p><a href="tel:${esc(String(business.phone||'8327798731').replace(/[^+\d]/g,''))}">${esc(business.phone||'(832) 779-8731')}</a></p><p><a href="mailto:${esc(business.email||'hello@enivewellness.com')}">${esc(business.email||'hello@enivewellness.com')}</a></p><a class="btn" href="${esc(booking)}">Book a consultation</a></section>`;
  if(pageSlug==='blog'){
   const posts=await rows(env,"SELECT title,slug,excerpt FROM blog_posts WHERE status='published' ORDER BY published_at DESC");
   noindex=!posts.length;
   main=`<header class="page-hero"><h1>The ENIVÈ journal</h1><p>Perspectives on aesthetics and wellness from our Sugar Land practice.</p></header><section class="section blog-grid">${posts.map(p=>`<article class="blog-card"><h2><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h2><p>${esc(p.excerpt)}</p></article>`).join('')||'<p>Articles will appear here as they are published.</p>'}</section>`;
  }
  if(pageSlug==='testimonials'){
   const reviews=await rows(env,"SELECT client_name,quote FROM testimonials WHERE status='published' ORDER BY sort_order");
   noindex=!reviews.length;
   main=`<header class="page-hero"><h1>ENIVÈ client experiences</h1></header><section class="section content-shell">${reviews.map(r=>`<blockquote><p>${esc(r.quote)}</p><cite>${esc(r.client_name)}</cite></blockquote>`).join('')||'<p>Client stories will appear here as they are published.</p>'}</section>`;
  }
  if(pageSlug==='gallery'){
   const images=await rows(env,"SELECT title,alt_text,image_path FROM gallery_items WHERE status='published' AND (kind != 'before_after' OR consent_confirmed=1) ORDER BY sort_order");
   main=`<header class="page-hero"><h1>The ENIVÈ gallery</h1><p>Explore our aesthetics and wellness practice in Sugar Land.</p></header><section class="section gallery-grid">${images.map(i=>`<figure><img src="${esc(media('gallery-images',i.image_path))}" alt="${esc(i.alt_text||i.title)}" width="900" height="1100" loading="lazy"><figcaption>${esc(i.title)}</figcaption></figure>`).join('')}</section>`;
  }
  structured.push(breadcrumbs(pageSlug.replaceAll('-',' ')));
 }
 const asset=await env.ASSETS.fetch(new Request(new URL(blog?'/pages/blog-post.html':path==='/'?'/index.html':path,url),{method:'GET'}));
 if(asset.status!==200)return asset;
 const headers=new Headers(asset.headers);headers.delete('etag');headers.delete('content-length');headers.set('Cache-Control','no-cache');if(noindex)headers.set('X-Robots-Tag','noindex, follow');
 const address=String(business.address||'202 Industrial Boulevard, Suite 302\nSugar Land, TX 77478');
 const addressParts=address.match(/^([\s\S]+?)[,\n]\s*([^,\n]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
 const postalAddress=addressParts?{'@type':'PostalAddress',streetAddress:addressParts[1].trim(),addressLocality:addressParts[2].trim(),addressRegion:addressParts[3],postalCode:addressParts[4],addressCountry:'US'}:address;
 const businessSchema={'@context':'https://schema.org','@type':'MedicalBusiness','@id':ORIGIN+'/#business',name:business.name||'ENIVÈ Wellness & Aesthetics',url:ORIGIN+'/',telephone:business.phone||'(832) 779-8731',address:postalAddress,image:ORIGIN+'/assets/images/enive-hero.jpg',email:business.email||'hello@enivewellness.com',areaServed:['Sugar Land, TX','Greater Houston, TX']};
 if(path==='/')structured.push({'@context':'https://schema.org','@type':'WebSite','@id':ORIGIN+'/#website',url:ORIGIN+'/',name:business.name||'ENIVÈ Wellness & Aesthetics',alternateName:'ENIVE Wellness & Aesthetics'});
 const navigation=`<nav class="seo-navigation" aria-label="Practice navigation"><a href="/">ENIVÈ</a><a href="/pages/about.html">About</a><a href="/pages/contact.html">Contact</a>${available.map(s=>`<a href="/pages/services/${esc(s.slug)}.html">${esc(s.name)}</a>`).join('')}</nav>`;
 const rewrite=new HTMLRewriter()
  .on('title',{element(e){if(title)e.setInnerContent(title);}})
  .on('meta[name="description"], meta[property="og:description"]',{element(e){if(description!==undefined)e.setAttribute('content',description);}})
  .on('meta[property="og:title"]',{element(e){if(title)e.setAttribute('content',title);}})
  .on('meta[property="og:image"]',{element(e){if(image)e.setAttribute('content',new URL(image,ORIGIN).href);}})
  .on('link[rel="canonical"], meta[property="og:url"]',{element(e){e.remove();}})
  .on('head',{element(e){e.append(`<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">${blog?`<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${esc(image?new URL(image,ORIGIN).href:ORIGIN+'/assets/images/enive-hero.jpg')}">`:''}<script type="application/ld+json" data-seo-schema>${json([businessSchema,...structured])}</script><script id="enive-server-data" type="application/json">${json(snapshot)}</script>`,{html:true});}})
  .on('#main',{element(e){if(path==='/' && homeFaqs.length)e.append(`<section class="section home-faq"><p class="eyebrow">Plan your visit</p><h2>Frequently asked questions</h2><div class="faq">${homeFaqs.map(f=>`<details><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('')}</div></section>`,{html:true});if(main){e.setInnerContent(main,{html:true});e.setAttribute('data-server-rendered','true');}}})
  .on('#site-header',{element(e){e.setInnerContent(navigation,{html:true});}})
  .on('#site-footer',{element(e){e.setInnerContent(`<footer class="section">${navigation}<a href="/pages/blog.html">Blog</a><p>${esc(business.name||'ENIVÈ Wellness & Aesthetics')}</p><p>${esc(business.address||'Sugar Land, Texas')}</p><a href="${esc(booking)}">Book a consultation</a></footer>`,{html:true});}})
  .on('a[data-book]',{element(e){e.setAttribute('href',booking);}});
 if(path==='/')rewrite.on('script[type="application/ld+json"]',{element(e){if(!e.hasAttribute('data-seo-schema'))e.remove();}});
 if(settings.site?.home_intro)rewrite.on('.premium-home .hero-copy .lede',{element(e){e.setInnerContent(settings.site.home_intro);}});
 const result=rewrite.transform(new Response(asset.body,{headers}));
 return request.method==='HEAD'?new Response(null,{headers:result.headers}):result;
}
