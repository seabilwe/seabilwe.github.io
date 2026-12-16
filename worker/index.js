// A small Worker that runs only for /api/ (the journal's likes, pins and
// comments, in api.js) and PMTiles files (see run_worker_first in wrangler.jsonc).
// Every other page and file is served by Cloudflare directly.
//
// Why it is needed: PMTiles maps read a tile archive in small byte ranges
// ("Range: bytes=…"). Cloudflare's static file hosting ignores that header and
// sends the whole file, which the PMTiles library refuses. This Worker takes the
// file from the site's own assets and returns just the bytes that were asked for.

import SIZES from './pmtiles-sizes.json';
import { handleApi } from './api.js';

const NOINDEX = 'noindex';

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname.startsWith('/api/')) return handleApi(request, env);
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 200 || (request.method !== 'GET' && request.method !== 'HEAD')) {
      return asset;
    }

    // Sizes are recorded at build time by scripts/pmtiles-sizes.mjs.
    const size = SIZES[new URL(request.url).pathname];
    const headers = new Headers(asset.headers);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('X-Robots-Tag', NOINDEX);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Access-Control-Allow-Origin', '*');
    headers.set('Access-Control-Expose-Headers', 'Content-Range, Content-Length, ETag');

    const rangeHeader = request.headers.get('Range');
    if (!rangeHeader || !size) {
      return new Response(request.method === 'HEAD' ? null : asset.body, { status: 200, headers });
    }

    const range = parseRange(rangeHeader, size);
    if (!range) {
      asset.body?.cancel();
      headers.set('Content-Range', `bytes */${size}`);
      headers.delete('Content-Length');
      return new Response(null, { status: 416, headers });
    }

    const { start, end } = range;
    const length = end - start + 1;
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(length));

    if (request.method === 'HEAD') {
      asset.body?.cancel();
      return new Response(null, { status: 206, headers });
    }

    const { readable, writable } = new FixedLengthStream(length);
    ctx.waitUntil(copySlice(asset.body, writable, start, end));
    return new Response(readable, { status: 206, headers });
  },
};

// "bytes=0-99", "bytes=100-", "bytes=-500" (last 500 bytes). One range only.
function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start;
  let end;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0) return null;
    start = Math.max(size - suffix, 0);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start > end || start >= size) return null;
  return { start, end };
}

// Copy bytes start..end (inclusive) from the full file into the response, then
// stop reading.
async function copySlice(body, writable, start, end) {
  const reader = body.getReader();
  const writer = writable.getWriter();
  let pos = 0;
  try {
    while (pos <= end) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunkStart = pos;
      pos += value.byteLength;
      if (pos <= start) continue;
      const from = Math.max(start - chunkStart, 0);
      const to = Math.min(end + 1 - chunkStart, value.byteLength);
      await writer.write(value.subarray(from, to));
    }
    await writer.close();
  } catch (err) {
    await writer.abort(err).catch(() => {});
  } finally {
    reader.cancel().catch(() => {});
  }
}
