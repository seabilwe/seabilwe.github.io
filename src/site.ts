// Everything shared across pages lives here: the menu, the footer,
// the project catalogue and the ported page bodies.

export const SITE_URL = 'https://seabilwe.com';
export const CSS_VERSION = '20261216d';

export type NavKey = 'home' | 'about' | 'work' | 'lab' | 'gallery' | 'writing' | 'contact' | '';

export const NAV: { key: NavKey; label: string; href: string }[] = [
  { key: 'home', label: 'Home', href: '/' },
  { key: 'about', label: 'About', href: '/about/' },
  { key: 'work', label: 'Work', href: '/work/' },
  { key: 'lab', label: 'Spatial Lab', href: '/lab/' },
  { key: 'gallery', label: 'Map Gallery', href: '/gallery/' },
  { key: 'writing', label: 'Writing & talks', href: '/writing/' },
  { key: 'contact', label: 'Contact', href: '/contact/' },
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export function footerHtml(): string {
  const links = NAV.map((n) => `<a href="${n.href}">${esc(n.label)}</a>`).join('') + '<a href="/where/">Where? journal</a><a href="/usage/">Usage</a>';
  return `<footer>
        <div class="foot">
          <p>&copy; <span data-year>2026</span> Seabilwe P.L. Tilodi<br><a href="/contact/" data-mail="text">Email me</a></p>
          <nav aria-label="Footer">${links}</nav>
        </div>
      </footer>`;
}

// ---------------------------------------------------------------- catalogue

export const AREAS = [
  { key: 'energy', label: 'Energy and infrastructure', cover: '/assets/img/lab/energy.jpg' },
  { key: 'water', label: 'Water and climate', cover: '/assets/img/lab/water.jpg' },
  { key: 'conservation', label: 'Conservation and land', cover: '/assets/img/lab/conservation.jpg' },
  { key: 'urban', label: 'Urban and population', cover: '/assets/img/lab/urban.jpg' },
  { key: 'data', label: 'Data engineering and automation', cover: '/assets/img/lab/data.jpg' },
] as const;

export const TYPES: Record<string, string> = {
  model: 'Model',
  analysis: 'Analysis',
  app: 'Interactive app',
  story: 'Story map',
  tool: 'Tool',
  database: 'Database',
  series: 'Map series',
  map: 'Map',
};

export const COLLECTIONS: Record<string, { title: string; href: string }> = {
  'open-energy-geohub': { title: 'Open Energy GeoHub', href: '/lab/open-energy-geohub/' },
};

export interface Project {
  slug: string;
  title: string;
  subtitle?: string;
  section: 'lab' | 'gallery';
  area?: string;
  type: string;
  status: 'live' | 'preview' | 'development';
  topic: string;
  summary: string;
  thumb?: string;
  alt?: string;
  href: string;
  cta?: string;
  order: number;
  featured?: boolean;
  inGallery?: boolean;
  collection?: string;
  repo?: string;
}

const REQUIRED = ['title', 'section', 'type', 'status', 'topic', 'summary', 'href', 'order'] as const;

const files = import.meta.glob('./content/projects/*.md', { eager: true }) as Record<string, { frontmatter: Omit<Project, 'slug'> }>;

export const PROJECTS: Project[] = Object.entries(files)
  .map(([path, mod]) => {
    const slug = path.split('/').pop()!.replace(/\.md$/, '');
    const p = { slug, ...mod.frontmatter } as Project;
    for (const k of REQUIRED) if (p[k] === undefined || p[k] === '') throw new Error(`${slug}.md is missing "${k}"`);
    if (p.section === 'lab' && !AREAS.some((a) => a.key === p.area)) throw new Error(`${slug}.md has an unknown area "${p.area}"`);
    if (!TYPES[p.type]) throw new Error(`${slug}.md has an unknown type "${p.type}"`);
    if (p.collection && !COLLECTIONS[p.collection]) throw new Error(`${slug}.md has an unknown collection "${p.collection}"`);
    return p;
  })
  .sort((a, b) => a.order - b.order);

export const areaLabel = (key?: string) => AREAS.find((a) => a.key === key)?.label ?? '';

export function breadcrumbHtml(p: Project): string {
  if (p.section === 'gallery') return '<a href="/gallery/">Map Gallery</a>';
  let html = `<a href="/lab/">Spatial Lab</a> / <a href="/lab/?area=${p.area}">${esc(areaLabel(p.area))}</a>`;
  if (p.collection) html += ` / <a href="${COLLECTIONS[p.collection].href}">${esc(COLLECTIONS[p.collection].title)}</a>`;
  return html;
}

// The "Back to ..." button at the foot of a Lab project page: its collection if it has one, else its Lab subject.
// site.js turns it into "Back to the Map Gallery" when the visitor arrived from the gallery.
export function backLinkHtml(p: Project): string {
  if (p.section === 'gallery') return '<a class="btn btn-line" href="/gallery/" data-back>Back to the Map Gallery</a>';
  const to = p.collection
    ? { href: COLLECTIONS[p.collection].href, label: COLLECTIONS[p.collection].title }
    : { href: `/lab/?area=${p.area}`, label: areaLabel(p.area) };
  return `<a class="btn btn-line" href="${to.href}" data-back>Back to ${esc(to.label)}</a>`;
}

export function fillBackLink(body: string, p: Project): string {
  return body.replace('<!--BACKLINK-->', backLinkHtml(p));
}

export function fillBreadcrumb(body: string, crumb: string): string {
  return body.replace(/<!--BREADCRUMB:([\w-]+)-->/, (_m, cls) => `<p class="${cls}">${crumb}</p>`);
}

// ---------------------------------------------------------------- page bodies
// Pages ported from the old flat site keep their HTML in src/bodies/<route>.{head,body,tail}.html

const raw = import.meta.glob('./bodies/**/*.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export interface Body { head: string; body: string; tail: string }

export function body(route: string): Body {
  const get = (part: string) => {
    const v = raw[`./bodies/${route}.${part}.html`];
    if (v === undefined) throw new Error(`No ${part} for ${route}`);
    return v;
  };
  return { head: get('head'), body: get('body'), tail: get('tail') };
}

export function hasBody(route: string): boolean {
  return `./bodies/${route}.body.html` in raw;
}

// A like button for a project or map page. Likes are anonymous (see worker/api.js).
export function withLikeBar(html: string, key: string, label: string): string {
  const heart = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20Z"/></svg>';
  const bar = `<div class="like-bar"><button type="button" class="like" data-like="${esc(key)}" aria-pressed="false" aria-label="Like ${esc(label)}">${heart}<span>Like</span><span class="like-n">0</span></button><span>Enjoyed this? A like tells me which work to keep building on.</span></div>\n      `;
  return html.includes('<!--SITE-FOOTER-->') ? html.replace('<!--SITE-FOOTER-->', bar + '<!--SITE-FOOTER-->') : html + bar;
}
export const LIKES_SCRIPT = `<script src="/assets/js/journal.js?v=${CSS_VERSION}"></script>`;
