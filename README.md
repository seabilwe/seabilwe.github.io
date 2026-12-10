# Seabilwe P.L. Tilodi, Portfolio

GIS and Earth Observation · Capacity building · Geospatial data governance · Open source

Live site: [seabilwe.com](https://seabilwe.com)

Built with [Astro](https://docs.astro.build/) and hosted on Cloudflare Workers, which builds and deploys every push to `main`.
seabilwe.github.io now only forwards visitors to the same page on seabilwe.com (see `scripts/github-pages-forward.mjs`).

## Structure

```
src/
  site.ts                 Menu, footer, subject areas, project types, catalogue loader
  layouts/Base.astro      The frame every page shares: head, top bar, sidebar, footer
  components/ProjectCard.astro   One project card
  content/projects/       One .md record per project (the catalogue)
  bodies/                 Page HTML carried over from the old site (head/body/tail per page)
  pages/                  Routes: /, /about/, /work/, /lab/, /gallery/, /writing/, /contact/, /usage/
    projects/[slug].astro   Every Spatial Lab project page
    gallery/[slug].astro    Every Map Gallery page
    [old].html.ts           Forwarding pages for the old addresses (list in src/redirects.ts)
public/
  assets/                 Shared CSS, JS, brand images and map libraries (vendor/)
  projects/<slug>/        Everything one project needs: data, tiles, images, its own JS and CSS
  robots.txt
```

Code used by more than one project (for example `story-map.js`, `geoready.css`) stays in `public/assets/`.
Code used by one project lives in that project's folder.

## Site sections

| Menu | Address | What goes there |
|---|---|---|
| Spatial Lab | `/lab/` | Models, analyses, interactive apps, story maps, tools, databases |
| Map Gallery | `/gallery/` | Map series and cartography, plus the maps from Lab projects |
| Writing & talks | `/writing/` | Articles and talks |

Lab subjects: `energy`, `water`, `conservation`, `urban`, `data`.
Types: `model`, `analysis`, `app`, `story`, `tool`, `database`, `series`, `map`.

## Adding a project

1. Put its files in `public/projects/<slug>/` (data, images, `thumb.jpg`, any JS or CSS of its own).
2. Add `src/content/projects/<slug>.md` with its card details:

```yaml
---
title: "LITHO ZA"
subtitle: "a geological and environmental atlas"
section: "lab"            # lab or gallery
area: "conservation"      # lab only: energy, water, conservation, urban, data
type: "story"
status: "live"            # live, preview or development
topic: "Story map · Structural and environmental geology"
summary: "One or two sentences for the card."
thumb: "/projects/litho-za/thumb.jpg"
alt: "What the thumbnail shows"
href: "/projects/litho-za/"
cta: "Explore the project"
order: 160                # position in lists
featured: false           # true = shown on the home page (first three)
inGallery: false          # true = its maps also appear in the Map Gallery
repo: "https://github.com/seabilwe/litho-za"
---
```

The Lab, Gallery, home page and filters update from this record. The build stops with a clear message if a required field is missing or a subject or type is misspelt.

For the project's own page, add `src/bodies/projects/<slug>.head.html` (title, meta tags, CSS links),
`.body.html` (the page content, starting `<div class="wrap">`, with `<!--BREADCRUMB:topic-->` at the top of the page header and `<!--SITE-FOOTER-->` before the closing `</div>`) and `.tail.html` (scripts). Copy an existing project's three files as a starting point.

## Local preview

Needs Node.js 22.23 or newer.

```bash
npm install
npm run dev        # http://localhost:4321, reloads as you edit
npm run build      # writes the finished site to dist/
npm run preview    # serves dist/ to check the build
```

## Deploy

Every push to `main` is built and deployed by Cloudflare (Workers Builds) to seabilwe.com.
Pull requests also get a Cloudflare preview link to check before merging.

`.github/workflows/deploy.yml` builds every pull request too, and on `main` publishes seabilwe.github.io as a
forwarding site (old links there go to the same page on seabilwe.com).
GitHub Pages must stay set to **Settings ▸ Pages ▸ Source: GitHub Actions** so old links keep forwarding.

The site as it was before the December 2026 restructure is commit `9c2d169` on `main`.

## Cloudflare (Workers)

The site is served by Cloudflare Workers at seabilwe.com (Cloudflare project `seabilwe-portfolio`).

- `wrangler.jsonc` points Cloudflare at `dist/` (static files, served directly) and names the Worker `seabilwe-portfolio`.
- `src/pages/[cloudflare].ts` writes `dist/_redirects` from `src/redirects.ts`, so old `.html` links get permanent (301) redirects.
- `public/_headers` adds basic security headers and long caching for `assets/vendor/`.
- `worker/index.js` runs only for `.pmtiles` files. Cloudflare's static hosting does not answer byte-range requests, which PMTiles maps need, so the Worker returns the requested bytes itself. `scripts/pmtiles-sizes.mjs` records the file sizes it needs after each build.
- Single files must stay under 25 MiB (Cloudflare's limit) and the site under 20,000 files on the free plan.

Cloudflare dashboard settings (Workers & Pages ▸ Create ▸ Import a repository): build command `npm run build`, deploy command `npx wrangler deploy`.

Test locally with `npm run build && npx wrangler dev`.

## Large files

Keep single files under about 10 MB where possible. Larger rasters and PMTiles can move to external storage
(such as Cloudflare R2) later; GitHub release downloads do not support the range requests PMTiles needs.
