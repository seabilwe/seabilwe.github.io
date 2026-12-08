// Builds /<old>.html forwarding pages from src/redirects.ts.
import type { APIRoute } from 'astro';
import { REDIRECTS } from '../redirects';
import { SITE_URL } from '../site';

export function getStaticPaths() {
  // No file for index.html (it is the home page), nor for an old name that is now
  // a folder (about.html vs /about/): GitHub Pages can serve the .html file for
  // /about/, which would loop. Those old links are forwarded by the 404 page.
  return Object.keys(REDIRECTS)
    .filter((k) => k !== 'index' && REDIRECTS[k] !== `/${k}/`)
    .map((old) => ({ params: { old } }));
}

export const GET: APIRoute = ({ params }) => {
  const to = REDIRECTS[params.old as string];
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>Moved</title><meta name="robots" content="noindex">
<link rel="canonical" href="${SITE_URL}${to}">
<meta http-equiv="refresh" content="0; url=${to}">
<script>location.replace(${JSON.stringify(to)} + (${JSON.stringify(to)}.indexOf("#") < 0 ? location.hash : ""));</script>
</head><body><p>This page has moved to <a href="${to}">${SITE_URL}${to}</a>.</p></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
};
