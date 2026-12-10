// Builds dist/_redirects for Cloudflare Workers from src/redirects.ts, so the
// old addresses have one list. Cloudflare reads this file and answers old links
// with a permanent (301) redirect before looking for a page; it is not served.
// GitHub Pages ignores it and keeps using the forwarding pages from [old].html.ts.
import type { APIRoute } from 'astro';
import { REDIRECTS } from '../redirects';

export function getStaticPaths() {
  return [{ params: { cloudflare: '_redirects' } }];
}

export const GET: APIRoute = () => {
  const lines = ['# Generated from src/redirects.ts at build time. Edit that file, not this one.'];
  for (const [old, to] of Object.entries(REDIRECTS)) {
    if (old === 'index') {
      lines.push(`/index.html / 301`);
      continue;
    }
    lines.push(`/${old}.html ${to} 301`);
    // Cloudflare also serves foo.html at /foo, so forward that spelling too,
    // unless the new page lives at that very address (/about/ for about).
    if (to !== `/${old}/`) lines.push(`/${old} ${to} 301`);
  }
  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
