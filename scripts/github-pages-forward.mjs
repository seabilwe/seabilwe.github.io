// Turns the built site in dist/ into a forwarding site for GitHub Pages.
// The real site lives on Cloudflare at https://seabilwe.com. Every page that
// used to be on seabilwe.github.io becomes a small page that sends the visitor
// to the same address on seabilwe.com (keeping any ?query and #section), and the
// 404 page forwards any other address the same way. Data files are dropped, so
// GitHub Pages no longer serves a second copy of the site.
//
// Used only by the GitHub Pages job in .github/workflows/deploy.yml, after
// `npm run build`. Cloudflare deploys the normal dist/.
import { readdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const NEW = 'https://seabilwe.com';
const root = 'dist';

const page = (path) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>Seabilwe Tilodi has moved to seabilwe.com</title>
<meta name="robots" content="noindex">
${path ? `<link rel="canonical" href="${NEW}${path}">\n<meta http-equiv="refresh" content="0; url=${NEW}${path}">` : ''}
<script>location.replace(${JSON.stringify(NEW)} + ${path ? JSON.stringify(path) : 'location.pathname'} + location.search + location.hash);</script>
</head><body><p>This site has moved to <a href="${NEW}${path || '/'}">seabilwe.com</a>.</p></body></html>
`;

let pages = 0;
let removed = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      walk(p);
      continue;
    }
    const rel = '/' + relative(root, p).split(sep).join('/');
    if (rel === '/404.html') {
      writeFileSync(p, page(null));
    } else if (name.endsWith('.html')) {
      const path = rel.endsWith('/index.html') ? rel.slice(0, -'index.html'.length) : rel;
      writeFileSync(p, page(path));
      pages++;
    } else if (rel !== '/robots.txt') {
      rmSync(p);
      removed++;
    }
  }
};
walk(root);
writeFileSync(join(root, 'robots.txt'), `# This site has moved to ${NEW}\nUser-agent: *\nAllow: /\n`);
console.log(`github-pages-forward: ${pages} forwarding pages, ${removed} other files removed`);
