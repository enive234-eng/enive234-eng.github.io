import { mkdirSync, writeFileSync } from 'node:fs';

// The CMS and APIs run on Cloudflare. Keep the former GitHub Pages address
// useful without publishing a second, nonfunctional copy of the application.
mkdirSync('legacy-dist', { recursive: true });
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><link rel="canonical" href="https://helloenive.com/"><meta http-equiv="refresh" content="0;url=https://helloenive.com/"><title>ENIVÈ has moved</title><script src="/redirect.js" defer></script></head><body><p>Visit <a href="https://helloenive.com/">ENIVÈ Wellness &amp; Aesthetics</a>.</p></body></html>`;
for (const file of ['index.html', '404.html']) writeFileSync(`legacy-dist/${file}`, html);
writeFileSync('legacy-dist/redirect.js', 'location.replace("https://helloenive.com" + location.pathname + location.search + location.hash);\n');
