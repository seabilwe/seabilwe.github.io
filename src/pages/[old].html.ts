// Builds /<old>.html forwarding pages from src/redirects.ts.
import type { APIRoute } from 'astro';
import { REDIRECTS } from '../redirects';
import { SITE_URL } from '../site';

export function getStaticPaths() {
  // index.html is the home page itself, so it needs no forwarding page.
  return Object.keys(REDIRECTS).filter((k) => k !== 'index').map((old) => ({ params: { old } }));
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
