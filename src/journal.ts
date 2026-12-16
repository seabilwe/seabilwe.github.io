// Journal entries for Where? with Abi, from src/content/journal/*.md.
// See src/content/journal/README.md for the front matter each entry needs.

export type Series = 'been' | 'learning' | 'gis' | 'going' | 'map' | 'wonder';
export type Capability = 'training' | 'data' | 'maps';

export interface Entry {
  slug: string;
  title: string;
  series: Series;
  place?: string;
  lat?: number;
  lon?: number;
  date: Date;
  capability: Capability;
  work_label?: string;
  work_href?: string;
  summary?: string;
  image?: string;
  Content: any;
}

export const SERIES_NAMES: Record<Series, string> = {
  been: 'Where I’ve been',
  learning: 'Where I’m learning',
  gis: 'Where GIS meets…',
  going: 'Where I’m going',
  map: 'Where I map',
  wonder: 'Where I wonder',
};

export const CAPABILITIES: Record<Capability, { label: string; href: string }> = {
  training: { label: 'Training and learning design', href: '/work/' },
  data: { label: 'Data platforms and governance', href: '/work/' },
  maps: { label: 'Maps and analysis', href: '/lab/' },
};

const files = import.meta.glob('./content/journal/*.md', { eager: true }) as Record<string, any>;

export const ENTRIES: Entry[] = Object.entries(files)
  .filter(([path]) => !/\/(_[^/]*|README)\.md$/.test(path))
  .map(([path, mod]) => {
    const fm = mod.frontmatter || {};
    const slug = path.split('/').pop()!.replace(/\.md$/, '');
    return { ...fm, slug, date: new Date(fm.date), Content: mod.Content } as Entry;
  })
  .sort((a, b) => b.date.getTime() - a.date.getTime());

// Equal Earth, centred on 20° E, fitted to the 1000 × 487 world map
// (public/assets/img/where/world.svg). Returns percentages for placing pins.
export function mapPosition(lat: number, lon: number) {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  let lam = ((lon - 20 + 540) % 360) - 180;
  lam = (lam * Math.PI) / 180;
  const phi = (lat * Math.PI) / 180;
  const l = Math.asin(M * Math.sin(phi)), l2 = l * l, l6 = l2 * l2 * l2;
  const x = (lam * Math.cos(l)) / (M * (A1 + 3 * A2 * l2 + l6 * (7 * A3 + 9 * A4 * l2)));
  const y = l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2));
  const k = 184.73156767339816;
  return { left: ((500 + k * x) / 1000) * 100, top: ((243.5 - k * y) / 487) * 100 };
}
