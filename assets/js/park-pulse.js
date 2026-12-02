/* PARK-PULSE ZA story map: a sticky MapLibre map beside a scrolling story.
   Each .pp-step carries its map state as JSON in data-step:
   { "view": [w,s,e,n] | "pilot": slug, "base": "gray"|"imagery", "mode": "all"|"warming"|"drying"|"people"|"types",
     "overlay": "slug_layer" | null, "legend": "id-of-template" } */
(function () {
  'use strict';
  const root = document.querySelector('.pp-story');
  if (!root || typeof maplibregl === 'undefined') return;
  const BASE = root.dataset.base || 'assets/models/park-pulse/';
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SA = [16.3, -35.0, 33.0, -22.0];
  const fmt = new Intl.NumberFormat('en-ZA');
  const n0 = v => (v == null ? '–' : fmt.format(Math.round(v)));
  const n1 = v => (v == null ? '–' : (Math.round(v * 10) / 10).toFixed(1));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TYPE = ['Lower pressure', 'Mainly climate', 'Mainly people', 'People and climate'];
  const TYPE_COL = ['#B9BFAE', '#2F6F9A', '#C26A2E', '#8E3B5A'];

  // On small screens the site's top bar is sticky too: park the map just below it.
  const bar = document.querySelector('.topbar');
  const fitTop = () => root.style.setProperty('--pp-top', (bar && bar.offsetHeight ? bar.offsetHeight : 0) + 'px');
  fitTop();
  window.addEventListener('resize', fitTop);

  const PAINT = {
    all: '#6E8B3D',
    warming: ['interpolate', ['linear'], ['coalesce', ['get', 'tt'], 0],
      0, '#F1E4C8', 0.2, '#E7B36F', 0.35, '#CF7340', 0.5, '#A8402A', 0.7, '#6E1E1E'],
    drying: ['interpolate', ['linear'], ['coalesce', ['get', 'pc'], 0],
      -6, '#8A5526', -3, '#D2A66E', 0, '#E6E2D6', 3, '#93BCD8', 6, '#2F6F9A'],
    people: ['interpolate', ['linear'], ['coalesce', ['get', 'bg'], 0],
      0, '#EFE5D3', 40, '#E2B47F', 80, '#C97B3E', 150, '#93481C', 300, '#5E2C10'],
    types: ['match', ['get', 'ty'], 3, TYPE_COL[3], 2, TYPE_COL[2], 1, TYPE_COL[1], TYPE_COL[0]],
  };

  const mapEl = root.querySelector('.pp-map-canvas');
  const legendEl = root.querySelector('.pp-legend');
  let story = null;

  const map = new maplibregl.Map({
    container: mapEl,
    style: {
      version: 8,
      sources: {
        gray: { type: 'raster', tileSize: 256, maxzoom: 16,
          tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'] },
        img: { type: 'raster', tileSize: 256, maxzoom: 18,
          tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] },
      },
      layers: [
        { id: 'gray', type: 'raster', source: 'gray', paint: { 'raster-opacity': 1 } },
        { id: 'img', type: 'raster', source: 'img', layout: { visibility: 'none' }, paint: { 'raster-saturation': -0.25 } },
      ],
    },
    bounds: SA,
    fitBoundsOptions: { padding: 20 },
    attributionControl: false,
    cooperativeGestures: true,
    dragRotate: false,
    pitchWithRotate: false,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

  // Credits: same folded "Credits" control as every other map on the site
  class Credit {
    onAdd() {
      const d = document.createElement('div');
      d.className = 'maplibregl-ctrl maplibregl-ctrl-attrib';
      d.innerHTML = '<details class="sm-credit"' + (window.innerWidth >= 900 ? ' open' : '') + '><summary>Credits</summary><span>' +
        'Map and analysis: Seabilwe Tilodi · Data: DFFE SAPAD &amp; SACAD 2026 Q2, EC JRC GHSL, TerraClimate, WorldClim CMIP6, ' +
        'Digital Earth Africa (Landsat) · Basemap: Esri</span></details>';
      return d;
    }
    onRemove() {}
  }
  map.addControl(new Credit(), 'bottom-right');

  const ready = Promise.all([
    new Promise(r => map.on('load', r)),
    fetch(BASE + 'units.geojson').then(r => r.json()),
    fetch(BASE + 'story.json').then(r => r.json()),
  ]).then(([, units, s]) => {
    story = s;
    map.addSource('units', { type: 'geojson', data: units, promoteId: 'id' });
    map.addLayer({ id: 'pa-fill', type: 'fill', source: 'units', filter: ['==', ['get', 'k'], 'pa'],
      paint: { 'fill-color': PAINT.all, 'fill-opacity': 0.82 } });
    map.addLayer({ id: 'pa-line', type: 'line', source: 'units', filter: ['==', ['get', 'k'], 'pa'],
      paint: { 'line-color': PAINT.all, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.6, 9, 1.2] } });
    map.addLayer({ id: 'br-line', type: 'line', source: 'units', filter: ['==', ['get', 'k'], 'br'],
      paint: { 'line-color': '#23312F', 'line-width': 1.3, 'line-dasharray': [3, 2] } });
    map.addLayer({ id: 'pilot-line', type: 'line', source: 'units', filter: ['==', ['get', 'id'], ''],
      paint: { 'line-color': '#FFFFFF', 'line-width': 3.2 } });
    map.addLayer({ id: 'pilot-line-ink', type: 'line', source: 'units', filter: ['==', ['get', 'id'], ''],
      paint: { 'line-color': '#23312F', 'line-width': 1.6 } });
    Object.entries(story.pilots).forEach(([slug, p]) => {
      Object.entries(p.layers || {}).forEach(([lyr, corners]) => {
        const id = slug + '_' + lyr;
        map.addSource(id, { type: 'image', url: BASE + 'pilots/' + id + '.png', coordinates: corners });
        map.addLayer({ id, type: 'raster', source: id, layout: { visibility: 'none' },
          paint: { 'raster-opacity': 0.92, 'raster-resampling': lyr === 'built' ? 'nearest' : 'linear' } }, 'br-line');
      });
    });
  });

  let current = null;
  function apply(step) {
    if (!story) return;
    const key = JSON.stringify(step);
    if (key === current) return;
    current = key;
    const pilot = step.pilot ? story.pilots[step.pilot] : null;
    // basemap
    map.setLayoutProperty('img', 'visibility', step.base === 'imagery' ? 'visible' : 'none');
    // reserves
    const mode = step.mode || 'all';
    map.setPaintProperty('pa-fill', 'fill-color', PAINT[mode]);
    map.setPaintProperty('pa-line', 'line-color', PAINT[mode]);
    const showPA = mode !== 'none';
    map.setLayoutProperty('pa-fill', 'visibility', showPA ? 'visible' : 'none');
    map.setLayoutProperty('pa-line', 'visibility', showPA ? 'visible' : 'none');
    map.setPaintProperty('pa-fill', 'fill-opacity', step.base === 'imagery' ? 0.0 : 0.82);
    // pilot outline and overlays
    const pid = pilot ? pilot.uid : '';
    map.setFilter('pilot-line', ['==', ['get', 'id'], pid]);
    map.setFilter('pilot-line-ink', ['==', ['get', 'id'], pid]);
    Object.entries(story.pilots).forEach(([slug, p]) => Object.keys(p.layers || {}).forEach(l => {
      map.setLayoutProperty(slug + '_' + l, 'visibility', step.overlay === slug + '_' + l ? 'visible' : 'none');
    }));
    // view
    const b = step.view || (pilot ? pilot.bounds : SA);
    const pad = window.innerWidth < 860 ? 18 : 48;
    map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad, duration: still ? 0 : 1600, essential: true });
    // legend
    const tpl = step.legend && document.getElementById(step.legend);
    legendEl.innerHTML = tpl ? tpl.innerHTML : '';
    legendEl.hidden = !tpl;
  }

  const steps = [...root.querySelectorAll('.pp-step')];
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      steps.forEach(s => s.classList.toggle('is-active', s === e.target));
      const cfg = JSON.parse(e.target.dataset.step || '{}');
      ready.then(() => apply(cfg));
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(s => io.observe(s));
  ready.then(() => { if (!current) apply(JSON.parse(steps[0].dataset.step || '{}')); });

  // Click a reserve for its numbers
  ready.then(() => {
    const popup = new maplibregl.Popup({ closeButton: true, maxWidth: '300px', className: 'pp-pop' });
    const show = e => {
      const f = e.features && e.features[0];
      if (!f) return;
      const p = f.properties;
      const bar = (lab, v) => `<div class="pp-bar"><span>${lab}</span><i><b style="width:${Math.round((v || 0) * 100)}%"></b></i><em>${v == null ? '–' : Math.round(v * 100)}</em></div>`;
      popup.setLngLat(e.lngLat).setHTML(
        `<h4>${esc(p.n)}</h4><p class="pp-pop-sub">${esc(p.t)}${p.p ? ', ' + esc(p.p) : ''} · ${n0(p.a)} km²</p>` +
        `<p class="pp-pop-type"><i style="background:${TYPE_COL[p.ty] || '#ccc'}"></i>${esc(TYPE[p.ty] || 'Not scored')}</p>` +
        bar('People nearby', p.sd) + bar('Human pressure', p.sh) + bar('Climate pressure', p.sc) +
        `<p class="pp-pop-note">Scores are ranks out of 100 among South Africa's protected areas.</p>` +
        `<dl><dt>People within 10 km</dt><dd>${n0(p.pr)}</dd><dt>Built-up growth nearby, 2000–2025</dt><dd>${n0(p.bg)}%</dd>` +
        `<dt>Warming since 1991</dt><dd>${n1(p.tt)} °C per decade</dd><dt>Warming by 2041–2060</dt><dd>+${n1(p.w5)} °C (middle path)</dd>` +
        `<dt>Rainfall by 2041–2060</dt><dd>${p.pc > 0 ? '+' : ''}${n1(p.pc)}% (${p.dm} of 10 models drier)</dd></dl>`
      ).addTo(map);
    };
    map.on('click', 'pa-fill', show);
    map.on('mouseenter', 'pa-fill', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'pa-fill', () => { map.getCanvas().style.cursor = ''; });
  });

  // Small line charts: <figure class="pp-chart" data-series='[...]' data-keys='["inside","ring"]'>
  document.querySelectorAll('.pp-chart[data-series]').forEach(fig => {
    const rows = JSON.parse(fig.dataset.series);
    const keys = JSON.parse(fig.dataset.keys || '["inside","ring"]');
    const cols = JSON.parse(fig.dataset.colors || '["#23312F","#A0673A"]');
    const W = 320, H = 130, L = 30, R = 16, T = 10, B = 22;
    const xs = rows.map(r => r.year), x0 = Math.min(...xs), x1 = Math.max(...xs);
    const vals = rows.flatMap(r => keys.map(k => r[k])).filter(v => v != null);
    let y0 = Math.min(...vals), y1 = Math.max(...vals);
    const padY = (y1 - y0) * 0.1 || 1; y0 = Math.max(0, y0 - padY); y1 += padY;
    const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(fig.dataset.label || '')}">`;
    [y0, (y0 + y1) / 2, y1].forEach(v => { svg += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">${Math.round(v)}</text>`; });
    [x0, Math.round((x0 + x1) / 2), x1].forEach(v => { svg += `<text x="${X(v)}" y="${H - 6}" text-anchor="middle">${v}</text>`; });
    keys.forEach((k, i) => {
      let d = '', pen = false;
      rows.forEach(r => { if (r[k] == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(r.year).toFixed(1) + ' ' + Y(r[k]).toFixed(1); pen = true; });
      svg += `<path d="${d}" fill="none" stroke="${cols[i]}" stroke-width="2" stroke-linejoin="round"/>`;
    });
    fig.insertAdjacentHTML('afterbegin', svg + '</svg>');
  });
})();
