import {galleryFallbackItems} from "../js/gallery-items.js";
import {visibility,searchCopy} from "./visibility.js";
import {validGuestLink} from "../js/guest-links.js";
import {reviewEdition} from "../js/journal-review.js";
import {learningSections} from "../js/journal-science.js";
import {education,journalStory,articleSources} from "../js/education.js";
import { advisory } from "../js/treatment-guide.js";
import { heroSettings } from "../js/hero-slides.js";
import { studioMap } from '../js/studio-map.js';
import { renderServiceHtml, normalizeCategory, serviceFaqs } from '../js/service-renderer.js';
import { escapeHtml as esc } from '../js/seo-content.js';
import { BOOKING_URL } from '../js/content.js';
import { entries, treatmentPage, treatmentAnswers, indexable } from '../js/discovery.js';
import {productImage} from "../js/product-images.js";
const studioArea = {'@type':'City',name:'Sugar Land',containedInPlace:{'@type':'State',name:'Texas'}};
const houstonArea = [{'@type':'City',name:'Houston',containedInPlace:{'@type':'State',name:'Texas'}},'Greater Houston, TX'];
const serviceArea = slug => slug==='concierge-wellness' ? houstonArea : studioArea;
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
async function publicContent(env){
 const [categories, products, faqs] = await Promise.all([rows(env,"SELECT * FROM service_categories WHERE status='published' ORDER BY sort_order"), rows(env,"SELECT * FROM services WHERE status='published' ORDER BY sort_order"),rows(env,"SELECT * FROM faqs WHERE status='published' ORDER BY sort_order")]);
 const cats = categories.filter(c=>slugs.includes(c.slug)).map(c=>({...c,services:products.filter(p=>p.category_id===c.id).map(decode),faqs:faqs.filter(f=>f.page_slug===c.slug),faq_managed:true}));
 const guideFaqs = faqs.filter(f=>['home','chat'].includes(f.page_slug))
   .map(({page_slug,question,answer})=>({page_slug,question,answer}));
 return {cats,guideFaqs};
}
export async function relatedReading(env,entry){
  const reading=education(entry)?.article;
  const article=reading ? await env.DB.prepare(`SELECT title,slug,featured_image_path FROM blog_posts
    WHERE slug=? AND status='published' AND (published_at IS NULL OR datetime(published_at)<=CURRENT_TIMESTAMP)`).bind(reading).first() : null;
  if(article) article.featured_image_path=media('blog-images',article.featured_image_path);
  return article;
}
export async function catalog(env){
 return (await publicContent(env)).cats;
}
export async function visibilityInventory(env){
 const record=await env.DB.prepare("SELECT value FROM site_settings WHERE key='visibility'").first();
 const settings=visibility(parse(record?.value,{}));
 const [categories, posts, legalPages, reviews] = await Promise.all([catalog(env),rows(env,"SELECT slug,updated_at,published_at,review_stamp FROM blog_posts WHERE status='published' AND (published_at IS NULL OR datetime(published_at)<=CURRENT_TIMESTAMP) ORDER BY slug"),rows(env,"SELECT slug FROM page_content WHERE status='published' AND TRIM(body) != ''"),rows(env,"SELECT id FROM testimonials WHERE status='published' LIMIT 1")]);
 const indexablePaths=staticPaths.filter(p=>!p.includes('/legal/') || legalPages.some(l=>p===`/pages/legal/${l.slug}.html`)).filter(p=>p!=='/pages/blog.html'||posts.length).filter(p=>p!=='/pages/testimonials.html'||reviews.length);
 const paths=[...indexablePaths,...entries(categories).filter(indexable).map(({item})=>`/treatments/${item.slug}`),...categories.map(c=>`/pages/services/${c.slug}.html`),...posts.filter(p=>/^[a-z0-9-]+$/.test(p.slug)).map(p=>`/blog/${p.slug}`)];
 const eligible=new Set(paths);
 const published=[...new Set([...paths,...entries(categories).map(({item})=>'/treatments/'+item.slug)])];
 const pages=published.map(path=>{
   const rule=settings.pages[path]||{};
   const canonical=rule.canonical && eligible.has(rule.canonical) && !settings.pages[rule.canonical]?.exclude && !settings.pages[rule.canonical]?.canonical ? rule.canonical : path;
   const post=posts.find(p=>path==='/blog/'+p.slug);
   return {path,canonical,eligible:eligible.has(path),listed:eligible.has(path)&&!rule.exclude&&canonical===path,
     ...(post?{reviewed:!!post.review_stamp?.startsWith(reviewEdition+'-'),updated:post.updated_at,published:post.published_at?.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/, "$1T$2Z")}:{})};
 });
 return {pages,settings};
}
async function journalFeed(env){
 const [inventory,posts]=await Promise.all([
   visibilityInventory(env),
   rows(env,`SELECT slug,title,excerpt,datetime(published_at) AS published FROM blog_posts
     WHERE status='published' AND (published_at IS NULL OR datetime(published_at)<=CURRENT_TIMESTAMP)
     ORDER BY datetime(published_at) DESC,slug`)
 ]);
 const listed=new Set(inventory.pages.filter(p=>p.listed).map(p=>p.path));
 const items=posts.filter(p=>listed.has('/blog/'+p.slug)).slice(0,30).map(post=>{
   const link=ORIGIN+'/blog/'+post.slug;
   const date=post.published?new Date(post.published.replace(' ','T')+'Z'):null;
   return `<item><title>${esc(post.title)}</title><link>${link}</link><guid>${link}</guid>
     <description>${esc(post.excerpt)}</description>${date?`<pubDate>${date.toUTCString()}</pubDate>`:''}</item>`;
 });
 const xml=`<?xml version="1.0" encoding="UTF-8"?>
 <rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
 <title>ENIVÈ Journal</title><link>${ORIGIN}/pages/blog.html</link>
 <atom:link href="${ORIGIN}/journal.xml" rel="self" type="application/rss+xml"/>
 <description>Aesthetics and wellness education from Sugar Land, Texas.</description>
 <language>en-US</language>${items.join('')}</channel></rss>`;
 return new Response(xml,{headers:{'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'no-cache'}});
}
export async function sitemap(env){
 const {pages}=await visibilityInventory(env);
 const paths=pages.filter(p=>p.listed);
 return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(({path,updated,published})=>{
   const date=[updated,published].filter(Boolean).map(t=>Date.parse(t.replace(' ','T')+(/^\d{4}-\d\d-\d\d /.test(t)?'Z':''))).filter(n=>Number.isFinite(n)&&n<=Date.now());
   return `<url><loc>${ORIGIN}${esc(path)}</loc>${date.length?`<lastmod>${new Date(Math.max(...date)).toISOString()}</lastmod>`:''}</url>`;
 }).join('')}</urlset>`,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-cache'}});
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
 if (/^\/(blog|treatments)\/[^/]+\/$/.test(path)) target.pathname=clean;
 return target.href!==url.href?target.href:null;
}
export async function notFound(request,env){
 const asset=await env.ASSETS.fetch(new Request(new URL('/404.html',request.url)));
 const headers=new Headers(asset.headers);headers.set('X-Robots-Tag','noindex');headers.set('Cache-Control','no-store');
 return new Response(request.method==='HEAD'?null:asset.body,{status:404,headers});
}
export async function renderPublic(request,env){
 const url=new URL(request.url), path=url.pathname;
 if(path==='/journal.xml')return journalFeed(env);
 if(path==='/sitemap.xml')return sitemap(env);
 const isService=/^\/pages\/services\/([^/]+)\.html$/.exec(path);
 const treatment=/^\/treatments\/([a-z0-9-]+)$/.exec(path);
 if(path==='/pages/treatment.html'||(path.startsWith('/treatments/')&&!treatment))return notFound(request,env);
 const blog=/^\/blog\/([a-z0-9-]+)$/.exec(path);
 if(path.startsWith('/blog/')&&!blog || path==='/pages/blog-post.html')return notFound(request,env);
 if(!staticPaths.includes(path)&&!isService&&!blog&&!treatment){const response=await env.ASSETS.fetch(request);return response.status===404?notFound(request,env):response;}
 if(isService&&!slugs.includes(isService[1]))return notFound(request,env);
 const [{cats,guideFaqs}, settingsRows] = await Promise.all([publicContent(env),rows(env,"SELECT key,value FROM site_settings WHERE key IN ('business','site','lead_offer','gallery_design','home_slides','visibility')")]);
 const settings=Object.fromEntries(settingsRows.map(r=>[r.key,parse(r.value,{})]));
 const config=visibility(settings.visibility);
 delete settings.visibility;
 const rule=config.pages[path]||{};
 const business=settings.business||{}, booking=safeLink(business.booking_url), available=cats.map(normalizeCategory);
 const service = isService && available.find(s=>s.slug===isService[1]);
 if(isService&&!service)return notFound(request,env);
 let title,description,main,structured=[], image, post, noindex=false;
 const canonical=ORIGIN+(rule.canonical ? (await visibilityInventory(env)).pages.find(p=>p.path===path)?.canonical||path : path);
 let answers=[],sources=[];
 const homeFaqs=guideFaqs.filter(f=>f.page_slug==='home');
 const snapshot={catalog:cats,settings,guideFaqs};
 if(path==='/'){title=settings.site?.seo_title||undefined;description=settings.site?.seo_description||undefined;}
 if(path==='/')snapshot.posts=await rows(env,"SELECT title,slug FROM blog_posts WHERE status='published' AND (published_at IS NULL OR datetime(published_at)<=CURRENT_TIMESTAMP) ORDER BY published_at DESC LIMIT 3");
 const breadcrumbs = (name,parent) => ({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'ENIVÈ',item:ORIGIN+'/'},...(parent?[{'@type':'ListItem',position:2,name:parent.name,item:ORIGIN+parent.path}]:[]),{'@type':'ListItem',position:parent?3:2,name,item:canonical}]});
 if(treatment){
  const entry=entries(cats).find(({item})=>item.slug===treatment[1]);
  if(!entry)return notFound(request,env);
  const {item,category}=entry;
  const article=await relatedReading(env,entry);
  const content=treatmentAnswers(entry);
  main=treatmentPage(entry,booking,article,content);
  answers=content.answers;
  sources=content.learn?.sources||[];
  const warning=advisory(entry);
  const place=category.slug==='concierge-wellness'?'Greater Houston':'Sugar Land';
  const copy=searchCopy(item,place);
  title=warning ? `${item.name} information | ENIVÈ` : copy.title;
  description=warning?.summary || copy.description;
  noindex=Boolean(warning) || !indexable(entry);
  image=media('service-images',productImage(category.slug,item.name,item.image_path)||category.hero_image_path);
  const trail=breadcrumbs(item.name,{name:category.name,path:'/pages/services/'+category.slug+'.html'});
  structured=warning ? [trail] : [trail,{'@context':'https://schema.org','@type':'Service',name:item.name,serviceType:category.name,areaServed:serviceArea(category.slug),url:canonical,description,provider:{'@id':ORIGIN+'/#business'}}];
 }
 if(service){
  const reviews=await rows(env,"SELECT client_name,quote,rating,is_featured FROM testimonials WHERE status='published' ORDER BY sort_order LIMIT 24");
  snapshot.reviews=reviews;
  main=renderServiceHtml(service,available,reviews,booking);
  title=service.seo_title||undefined; description=service.seo_description||undefined;
  image=service.image_path?media('service-images',service.image_path):undefined;
  structured=[breadcrumbs(service.name),{'@context':'https://schema.org','@type':'Service',name:service.name,url:canonical,description:service.intro,provider:{'@id':ORIGIN+'/#business'},serviceType:service.name,areaServed:serviceArea(service.slug)}];
 }
 if(blog){
  post=await env.DB.prepare("SELECT b.*, c.name AS category, p.name AS author_name FROM blog_posts b LEFT JOIN blog_categories c ON c.id=b.category_id LEFT JOIN providers p ON p.id=b.author_provider_id AND p.status='published' WHERE b.slug=? AND b.status='published' AND (b.published_at IS NULL OR datetime(b.published_at)<=CURRENT_TIMESTAMP)").bind(blog[1]).first();
  if(!post)return notFound(request,env);
  title=post.seo_title||`${post.title} | ENIVÈ Journal`;description=post.seo_description||post.excerpt||'';image=media('blog-images',post.featured_image_path);
  const linked=entries(cats).filter(indexable);
  const match=linked.find(e=>'/treatments/'+e.item.slug===rule.related) ||
    linked.find(e=>education(e)?.article===post.slug && !['first-consultation-sugar-land','reading-before-and-after-photos','understanding-a-wellness-formula'].includes(post.slug));
  if(match)post.related={slug:match.item.slug,name:match.item.name};
  else if(post.slug==='how-laser-hair-removal-works' && available.some(c=>c.slug==='laser-hair-removal'))post.related={service:'laser-hair-removal',name:'Laser hair removal'};
  snapshot.related=post.related;
  sources=articleSources(post.slug)||[];
  main=journalStory(post,image,booking,learningSections(post.slug));
  structured=[breadcrumbs(post.title,{name:'ENIVÈ Journal',path:'/pages/blog.html'}),{'@context':'https://schema.org','@type':'BlogPosting',headline:post.title,description,url:canonical,mainEntityOfPage:canonical,...(image?{image:ORIGIN+image}:{}),...(post.published_at?{datePublished:post.published_at.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/, "$1T$2Z")}:{}),...(post.updated_at?{dateModified:post.updated_at.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/, "$1T$2Z")}:{}),...(post.author_name?{author:{'@type':'Person',name:post.author_name,url:ORIGIN+'/pages/about.html'}}:{}),publisher:{'@id':ORIGIN+'/#business'}}];
 }
 const pageSlug=path.match(/^\/pages\/(?:legal\/)?([^/]+)\.html$/)?.[1];
 if(pageSlug && !isService){
  const managed=await env.DB.prepare("SELECT * FROM page_content WHERE slug=? AND status='published'").bind(pageSlug).first();
  if(legal.includes(pageSlug) && !managed?.body?.trim())noindex=true;
  if(managed){title=managed.seo_title||undefined;description=managed.seo_description||undefined;main=`<header class="page-hero"><p class="eyebrow">${esc(managed.eyebrow)}</p><h1>${esc(managed.title)}</h1>${paragraph(managed.intro)}</header><article class="section content-shell">${paragraph(managed.body)}</article>`;}
  if(pageSlug==='about'){
   const providers=await rows(env,"SELECT name,credentials,title,biography,philosophy,image_path FROM providers WHERE status='published' ORDER BY sort_order");
   for(const provider of providers)structured.push({'@context':'https://schema.org','@type':'Person',name:provider.name,jobTitle:provider.title||undefined,honorificSuffix:provider.credentials||undefined,worksFor:{'@id':ORIGIN+'/#business'},url:canonical+'#provider'});
   main=(main||'<header class="page-hero"><h1>About ENIVÈ in Sugar Land</h1></header>')+`<section class="section content-shell" id="provider">${providers.map(p=>`<h2>${esc(p.name)}${p.credentials?`, ${esc(p.credentials)}`:''}</h2><p>${esc(p.title)}</p>${paragraph(p.biography)}${paragraph(p.philosophy)}`).join('')}</section>`;
  }
  if(pageSlug==='contact')main=`<header class="page-hero"><p class="eyebrow">Plan your visit</p><h1>Contact ENIVÈ in Sugar Land</h1></header><section class="section content-shell"><h2>Visit the practice</h2><p>${esc(business.address||'202 Industrial Boulevard, Suite 302, Sugar Land, TX 77478')}</p><p>By appointment only. Contact the team to confirm availability.</p><p><a href="tel:${esc(String(business.phone||'8327798731').replace(/[^+\d]/g,''))}">${esc(business.phone||'(832) 779-8731')}</a></p><p><a href="mailto:${esc(business.email||'hello@enivewellness.com')}">${esc(business.email||'hello@enivewellness.com')}</a></p><a class="btn" href="${esc(booking)}">Book a consultation</a></section><section class="studio-map" id="location" aria-labelledby="studio-title">${studioMap(business.address)}</section>`;
  if(pageSlug==='blog'){
   const posts=await rows(env,`SELECT b.title,b.slug,b.excerpt,b.featured_image_path,b.published_at,c.name AS category
     FROM blog_posts b LEFT JOIN blog_categories c ON c.id=b.category_id
     WHERE b.status='published' AND (b.published_at IS NULL OR datetime(b.published_at)<=CURRENT_TIMESTAMP)
     ORDER BY b.published_at DESC LIMIT 500`);
   snapshot.posts=posts.map(({category,...post})=>({...post,blog_categories:{name:category}}));
   noindex=!posts.length;
   main=`<header class="page-hero"><h1>The ENIVÈ journal</h1><p>How skin treatments work, what to expect and how to understand the risks.</p></header><section class="section blog-grid">${posts.map(p=>`<article class="blog-card"><h2><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h2><p>${esc(p.excerpt)}</p></article>`).join('')||'<p>Articles will appear here as they are published.</p>'}</section>`;
  }
  if(pageSlug==='testimonials'){
   const reviews=await rows(env,"SELECT client_name,quote FROM testimonials WHERE status='published' ORDER BY sort_order");
   noindex=!reviews.length;
   main=`<header class="page-hero"><h1>ENIVÈ client experiences</h1></header><section class="section content-shell">${reviews.map(r=>`<blockquote><p>${esc(r.quote)}</p><cite>${esc(r.client_name)}</cite></blockquote>`).join('')||'<p>Client stories will appear here as they are published.</p>'}</section>`;
  }
  if(pageSlug==='gallery'){
   const published=await rows(env,"SELECT title,alt_text,image_path FROM gallery_items WHERE status='published' AND kind='gallery' ORDER BY is_featured DESC,sort_order");
   const images=published.length?published:galleryFallbackItems.map(item=>({
     ...item,image_path:settings.gallery_design?.[item.design_slot]||item.image_path
   }));
   structured.push({'@context':'https://schema.org','@type':'ImageGallery',url:canonical,name:'The ENIVÈ gallery',
     image:images.map(i=>({'@type':'ImageObject',contentUrl:ORIGIN+media('gallery-images',i.image_path),caption:i.title,description:i.alt_text}))});
   main=`<header class="page-hero"><h1>The ENIVÈ gallery</h1><p>Explore our aesthetics and wellness practice in Sugar Land.</p></header><section class="section gallery-grid">${images.map(i=>`<figure><img src="${esc(media('gallery-images',i.image_path))}" alt="${esc(i.alt_text||i.title)}" width="900" height="1100" loading="lazy"><figcaption>${esc(i.title)}</figcaption></figure>`).join('')}</section>`;
  }
  structured.push(breadcrumbs(pageSlug.replaceAll('-',' ')));
 }
 title=rule.title||title;
 description=rule.description||description;
 image=rule.image||image;
 noindex=noindex||!!rule.exclude;
 if(rule.title||rule.description||rule.image||rule.canonical) snapshot.metadata={title,description,image,canonical};
 const asset=await env.ASSETS.fetch(new Request(new URL(treatment?'/pages/treatment.html':blog?'/pages/blog-post.html':path==='/'?'/index.html':path,url),{method:'GET'}));
 if(asset.status!==200)return asset;
 const headers=new Headers(asset.headers);headers.delete('etag');headers.delete('content-length');headers.set('Cache-Control','no-cache');if(noindex)headers.set('X-Robots-Tag','noindex, follow');
 const address=String(business.address||'202 Industrial Boulevard, Suite 302\nSugar Land, TX 77478');
 const addressParts=address.match(/^([\s\S]+?)[,\n]\s*([^,\n]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
 const postalAddress=addressParts?{'@type':'PostalAddress',streetAddress:addressParts[1].trim(),addressLocality:addressParts[2].trim(),addressRegion:addressParts[3],postalCode:addressParts[4],addressCountry:'US'}:address;
 const businessSchema={'@context':'https://schema.org','@type':'MedicalBusiness','@id':ORIGIN+'/#business',name:business.name||'ENIVÈ Wellness & Aesthetics',url:ORIGIN+'/',telephone:business.phone||'(832) 779-8731',address:postalAddress,image:ORIGIN+'/assets/images/enive-hero.jpg',email:business.email||'hello@enivewellness.com',logo:ORIGIN+'/assets/images/brand/enive-logo.jpeg',hasMap:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address.replace(/\s+/g,' ')),areaServed:[studioArea,...houstonArea]};
 if(validGuestLink('google_profile_url',business.google_profile_url))businessSchema.sameAs=[business.google_profile_url];
 const faq=path==='/'?homeFaqs:service?serviceFaqs(service):[];
 const entity=structured.find(item=>['Service','BlogPosting'].includes(item['@type']));
 if(entity) {
   entity['@id']=canonical+(blog?'#article':'#service');
   if(blog||treatment)entity.description=description;
   if(blog && image)entity.image=new URL(image,ORIGIN).href;
 }
 if(faq.length)structured.push({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(f=>({'@type':'Question',name:f.question,acceptedAnswer:{'@type':'Answer',text:f.answer}}))});
 if(blog||treatment){
   const page={'@context':'https://schema.org','@type':treatment||post?.category==='Treatment science'?'MedicalWebPage':'WebPage',url:canonical,name:title,description};
   page['@id']=canonical;
   page.isPartOf={'@id':ORIGIN+'/#website'};
   page.inLanguage='en-US';
   page.publisher={'@id':ORIGIN+'/#business'};
   if(entity)page.mainEntity={'@id':entity['@id']};
   if(sources.length)page.citation=sources.map(([name,url])=>({'@type':'CreativeWork',name,url}));
   if(answers.length && !noindex && canonical===ORIGIN+path){
     page.hasPart=answers.map(({question,answer},i)=>({
       '@type':'Question',url:canonical+'#visit-answer-'+(i+1),name:question,
       acceptedAnswer:{'@type':'Answer',text:answer}
     }));
   }
   if(image)page.primaryImageOfPage={'@type':'ImageObject',contentUrl:new URL(image,ORIGIN).href,description:rule.alt||undefined};
   if(post?.review_stamp?.startsWith(reviewEdition+'-') && post.reviewed_on && post.reviewer_name && post.reviewer_credentials){
     page.lastReviewed=post.reviewed_on;
     page.reviewedBy={'@type':'Person',name:post.reviewer_name,honorificSuffix:post.reviewer_credentials};
   }
   structured.push(page);
 }
 const tags=[['google-site-verification',path==='/' && config.google],['msvalidate.01',path==='/' && config.bing],['robots',noindex?'noindex, follow':'max-image-preview:large']].filter(([,value])=>value).map(([name,value])=>`<meta name="${name}" content="${esc(value)}">`).join('');
 if(path==='/')structured.push({'@context':'https://schema.org','@type':'WebSite','@id':ORIGIN+'/#website',url:ORIGIN+'/',name:business.name||'ENIVÈ Wellness & Aesthetics',alternateName:'ENIVE Wellness & Aesthetics'});
 const navigation=`<nav class="seo-navigation" aria-label="Practice navigation"><a href="/">ENIVÈ</a><a href="/pages/about.html">About</a><a href="/pages/gallery.html">Gallery</a><a href="/pages/contact.html">Contact</a>${available.map(s=>`<a href="/pages/services/${esc(s.slug)}.html">${esc(s.name)}</a>`).join('')}</nav>`;
 const rewrite=new HTMLRewriter()
  .on('title',{element(e){if(title)e.setInnerContent(title);}})
  .on('meta[name="description"], meta[property="og:description"]',{element(e){if(description!==undefined)e.setAttribute('content',description);}})
  .on('meta[property="og:title"]',{element(e){if(title)e.setAttribute('content',title);}})
  .on('meta[property="og:image"]',{element(e){if(image)e.setAttribute('content',new URL(image,ORIGIN).href);}})
  .on('link[rel="canonical"], meta[property="og:url"]',{element(e){e.remove();}})
  .on('head',{element(e){e.append(`<link rel="alternate" type="application/rss+xml" title="ENIVÈ Journal" href="${ORIGIN}/journal.xml">${tags}${rule.alt?`<meta property="og:image:alt" content="${esc(rule.alt)}">`:""}<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">${blog||treatment?`<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${esc(image?new URL(image,ORIGIN).href:ORIGIN+'/assets/images/enive-hero.jpg')}">`:''}<script type="application/ld+json" data-seo-schema>${json([businessSchema,...structured])}</script><script id="enive-server-data" type="application/json">${json(snapshot)}</script>`,{html:true});}})
  .on('#faq.home-faq',{element(e){if(!homeFaqs.length)e.remove();}})
  .on('#faq.home-faq .faq',{element(e){
    e.setInnerContent(homeFaqs.map(f=>`<details><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join(''),{html:true});
  }})
  .on('#main',{element(e){if(main){e.setInnerContent(main,{html:true});e.setAttribute('data-server-rendered','true');}}})
  .on('.treatment-preview-card img',{element(e){
    const name=e.getAttribute('src')?.match(/\/(injectables|consultations|medical-weight-loss|iv-hydration)-hero[.-]/)?.[1];
    if(name)e.setAttribute('src','/assets/images/responsive/'+name+'-hero-320.webp');
  }})
  .on('.ev-slide',{element(e){
    const first=heroSettings(settings.home_slides).slides[0];
    e.setAttribute('src',first.src);
    if(first.src==='/assets/images/home-hero.webp'){
      e.setAttribute('srcset','/assets/images/responsive/home-hero-480.webp 480w, /assets/images/responsive/home-hero-800.webp 800w, /assets/images/home-hero.webp 1201w');
      e.setAttribute('sizes','(max-width: 820px) 100vw, 50vw');
    }
    e.setAttribute('alt',first.alt);
  }})
  .on('.studio-map',{element(e){e.setInnerContent(studioMap(business.address),{html:true});}})
  .on('#site-header',{element(e){e.setInnerContent(navigation,{html:true});}})
  .on('#site-footer',{element(e){e.setInnerContent(`<footer class="section">${navigation}<a href="/pages/blog.html">Blog</a><p>${esc(business.name||'ENIVÈ Wellness & Aesthetics')}</p><p>${esc(business.address||'Sugar Land, Texas')}</p><a href="${esc(booking)}">Book a consultation</a></footer>`,{html:true});}})
  .on('a[data-book]',{element(e){e.setAttribute('href',booking);}});
 if(path==='/')rewrite.on('script[type="application/ld+json"]',{element(e){if(!e.hasAttribute('data-seo-schema'))e.remove();}});
 if(settings.site?.home_intro)rewrite.on('.premium-home .ev-intro .lede',{element(e){e.setInnerContent(settings.site.home_intro);}});
 const result=rewrite.transform(new Response(asset.body,{headers}));
 return request.method==='HEAD'?new Response(null,{headers:result.headers}):result;
}
