/* Chrissiesmeer revisited: a sticky MapLibre map beside a scrolling story.
   Each .pp-step carries its map state as JSON in data-step:
   { "view": "district"|"pans"|"twins"|"mines"|"highveld"|[w,s,e,n], "base": "gray"|"imagery",
     "show": ["pe","pans","hon","mines","power","field"], "pans": "plain"|"regime",
     "overlay": "layer id" | null, "legend": "template id" }
   A card can hold a .cm-player (frames shown on the map, with play and a slider). */
(function () {
  'use strict';
  const root = document.querySelector('.cm-story');
  if (!root || typeof maplibregl === 'undefined') return;
  const BASE = root.dataset.base;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = new Intl.NumberFormat('en-ZA');
  const n0 = v => (v == null ? '–' : fmt.format(Math.round(v)));
  const n2 = v => (v == null ? '–' : (Math.round(v * 100) / 100).toFixed(2));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const REG = { p: ['Permanent', '#1E4E72'], s: ['Seasonal', '#6FA3C4'], t: ['Temporary', '#C8B07A'] };

  const bar = document.querySelector('.topbar');
  const fitTop = () => root.style.setProperty('--pp-top', (bar && bar.offsetHeight ? bar.offsetHeight : 0) + 'px');
  fitTop();
  window.addEventListener('resize', fitTop);

  const mapEl = root.querySelector('.pp-map-canvas');
  const legendEl = root.querySelector('.pp-legend');
  const chipEl = root.querySelector('.cm-chip');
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
        { id: 'gray', type: 'raster', source: 'gray' },
        { id: 'img', type: 'raster', source: 'img', layout: { visibility: 'none' }, paint: { 'raster-saturation': -0.2 } },
      ],
    },
    bounds: [30.05, -26.55, 30.5, -26.05],
    attributionControl: false,
    cooperativeGestures: true,
    dragRotate: false,
    pitchWithRotate: false,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

  class Credit {
    onAdd() {
      const d = document.createElement('div');
      d.className = 'maplibregl-ctrl maplibregl-ctrl-attrib';
      d.innerHTML = '<details class="sm-credit"' + (window.innerWidth >= 900 ? ' open' : '') + '><summary>Credits</summary><span>' +
        'Map, photos and analysis: Seabilwe Tilodi · Data: Digital Earth Africa (Landsat, Sentinel-2), DFFE SAPAD 2026 Q2, ' +
        'Maus et al. 2022 mining polygons, WRI power plants, TerraClimate · Basemap: Esri</span></details>';
      return d;
    }
    onRemove() {}
  }
  map.addControl(new Credit(), 'bottom-right');

  const get = f => fetch(BASE + f).then(r => r.json());
  const GROUPS = {
    pe: ['pe-fill', 'pe-line'],
    pans: ['pans-fill', 'pans-line'],
    hon: ['hon-line'],
    mines: ['mines-fill'],
    power: ['power-dot'],
    field: ['field-dot'],
  };
  const LABELS = {};
  const ready = Promise.all([
    new Promise(r => map.on('load', r)),
    get('story.json'), get('protected_environment.geojson'), get('pans.geojson'), get('pans_2016.geojson'),
    get('mines.geojson'), get('power_stations.geojson'), get('field_2018.geojson'),
  ]).then(([, s, pe, pans, hon, mines, power, field]) => {
    story = s;
    map.addSource('pe', { type: 'geojson', data: pe });
    map.addSource('pans', { type: 'geojson', data: pans, promoteId: 'id' });
    map.addSource('hon', { type: 'geojson', data: hon });
    map.addSource('mines', { type: 'geojson', data: mines });
    map.addSource('power', { type: 'geojson', data: power });
    map.addSource('field', { type: 'geojson', data: field });
    map.addLayer({ id: 'pe-fill', type: 'fill', source: 'pe', paint: { 'fill-color': '#7D9A4E', 'fill-opacity': 0.08 } });
    map.addLayer({ id: 'pe-line', type: 'line', source: 'pe', paint: { 'line-color': '#4E6B2E', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.9, 11, 1.6],
      'line-dasharray': ['step', ['zoom'], ['literal', [1, 0]], 10, ['literal', [3, 2]]] } });
    map.addLayer({ id: 'mines-fill', type: 'fill', source: 'mines', paint: { 'fill-color': '#3B3A36', 'fill-opacity': 0.82, 'fill-outline-color': '#1E1D1B' } });
    map.addLayer({ id: 'pans-fill', type: 'fill', source: 'pans', paint: { 'fill-color': '#5E95BA', 'fill-opacity': 0.85 } });
    map.addLayer({ id: 'pans-line', type: 'line', source: 'pans', paint: { 'line-color': '#FFFFFF', 'line-width': 0.8, 'line-opacity': 0.8 } });
    map.addLayer({ id: 'hon-line', type: 'line', source: 'hon', paint: { 'line-color': '#C2566A', 'line-width': 1.4 } });
    map.addLayer({ id: 'power-dot', type: 'circle', source: 'power', paint: {
      'circle-radius': ['interpolate', ['linear'], ['get', 'mw'], 800, 6, 4200, 12],
      'circle-color': '#A0452E', 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 } });
    map.addLayer({ id: 'field-dot', type: 'circle', source: 'field', paint: {
      'circle-radius': 9, 'circle-color': '#C2566A', 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2.2 } });
    // labels as small HTML markers (no font server needed)
    const label = (fc, group, cls, text, anchor, offset) => fc.features.forEach(f => {
      const el = document.createElement('div');
      el.className = 'cm-label ' + cls;
      el.textContent = text(f.properties);
      el.hidden = true;
      new maplibregl.Marker({ element: el, anchor, offset }).setLngLat(f.geometry.coordinates).addTo(map);
      (LABELS[group] = LABELS[group] || []).push(el);
    });
    label(power, 'power', 'is-power', p => p.n, 'top', [0, 12]);
    label(field, 'field', 'is-field', p => p.pan.replace('Pan_', ''), 'center', [0, 0]);
    Object.values(GROUPS).flat().forEach(id => map.setLayoutProperty(id, 'visibility', 'none'));
  });

  // image overlays are added the first time they are needed
  const added = new Set();
  let shown = null;
  function showOverlay(id) {
    if (shown && shown !== id && added.has(shown)) map.setLayoutProperty('ov-' + shown, 'visibility', 'none');
    shown = id || null;
    if (!id || !story.layers[id]) return;
    if (!added.has(id)) {
      map.addSource('ov-' + id, { type: 'image', url: BASE + 'overlays/' + id + '.png', coordinates: story.layers[id] });
      map.addLayer({ id: 'ov-' + id, type: 'raster', source: 'ov-' + id, paint: { 'raster-opacity': 0.95, 'raster-fade-duration': 0 } }, 'pans-fill');
      added.add(id);
    }
    map.setLayoutProperty('ov-' + id, 'visibility', 'visible');
  }
  function preload(ids) { ids.forEach(id => { if (story.layers[id]) { const i = new Image(); i.src = BASE + 'overlays/' + id + '.png'; } }); }

  let current = null;
  let player = null;
  function apply(step, card) {
    if (!story) return;
    const key = JSON.stringify(step);
    if (key === current) return;
    current = key;
    if (player) { player.stop(); player = null; }
    map.setLayoutProperty('img', 'visibility', step.base === 'imagery' ? 'visible' : 'none');
    const show = new Set(step.show || []);
    Object.entries(GROUPS).forEach(([g, ids]) => ids.forEach(id => map.setLayoutProperty(id, 'visibility', show.has(g) ? 'visible' : 'none')));
    Object.entries(LABELS).forEach(([g, els]) => els.forEach(el => { el.hidden = !show.has(g); }));
    const regime = step.pans === 'regime';
    map.setPaintProperty('pans-fill', 'fill-color', regime
      ? ['match', ['get', 'r'], 'p', REG.p[1], 's', REG.s[1], REG.t[1]] : '#5E95BA');
    map.setPaintProperty('pans-fill', 'fill-opacity', step.base === 'imagery' && !regime ? 0.55 : 0.88);
    const pl = card && card.querySelector('.cm-player');
    if (pl) player = makePlayer(pl);
    else showOverlay(step.overlay);
    chipEl.hidden = !pl;
    let b = typeof step.view === 'string' ? story.bounds[step.view] : step.view;
    b = b || story.bounds.district;
    const pad = window.innerWidth < 860 ? 16 : 44;
    map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad, duration: still ? 0 : 1600, essential: true });
    const tpl = step.legend && document.getElementById(step.legend);
    legendEl.innerHTML = tpl ? tpl.innerHTML : '';
    legendEl.hidden = !tpl;
  }

  // Flipbook: frames on the map, play/pause and a slider in the card
  function makePlayer(el) {
    const frames = JSON.parse(el.dataset.frames);
    const labels = JSON.parse(el.dataset.labels);
    const btn = el.querySelector('button');
    const range = el.querySelector('input');
    const out = el.querySelector('output');
    let i = Number(range.value) || 0;
    let timer = null;
    preload(frames);
    const draw = () => {
      showOverlay(frames[i]);
      range.value = i;
      out.textContent = labels[i];
      chipEl.textContent = labels[i];
    };
    const play = () => {
      if (timer) return;
      btn.textContent = 'Pause';
      btn.setAttribute('aria-pressed', 'true');
      timer = setInterval(() => { i = (i + 1) % frames.length; draw(); }, Number(el.dataset.ms || 900));
    };
    const pause = () => {
      clearInterval(timer);
      timer = null;
      btn.textContent = 'Play';
      btn.setAttribute('aria-pressed', 'false');
    };
    btn.onclick = () => (timer ? pause() : play());
    range.oninput = () => { pause(); i = Number(range.value); draw(); };
    draw();
    if (!still && el.dataset.autoplay !== 'false') setTimeout(play, 1700);
    return { stop: () => { pause(); } };
  }

  const steps = [...root.querySelectorAll('.pp-step')];
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      steps.forEach(s => s.classList.toggle('is-active', s === e.target));
      const cfg = JSON.parse(e.target.dataset.step || '{}');
      ready.then(() => apply(cfg, e.target));
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(s => io.observe(s));
  ready.then(() => { if (!current) apply(JSON.parse(steps[0].dataset.step || '{}'), steps[0]); });

  // Popups
  ready.then(() => {
    const popup = new maplibregl.Popup({ closeButton: true, maxWidth: '290px', className: 'pp-pop' });
    const spark = w => {
      const v = JSON.parse(w || '[]');
      if (!v.length) return '';
      const W = 240, H = 46, mx = Math.max(...v, 0.001);
      const d = v.map((y, k) => (k ? 'L' : 'M') + (k / (v.length - 1) * W).toFixed(1) + ' ' + (H - 2 - y / mx * (H - 6)).toFixed(1)).join('');
      return `<svg class="cm-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Water area each year, 1990 to 2024"><path d="${d}"/></svg>` +
        '<p class="pp-pop-note">Water area each year, 1990–2024</p>';
    };
    const on = (layer, html) => {
      map.on('click', layer, e => { const f = e.features && e.features[0]; if (f) popup.setLngLat(e.lngLat).setHTML(html(f.properties)).addTo(map); });
      map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
    };
    on('pans-fill', p => {
      const r = REG[p.r] || ['', '#ccc'];
      return `<h4>${esc(p.n || 'Pan')}</h4><p class="pp-pop-sub">${n2(p.a)} km² when full</p>` +
        `<p class="pp-pop-type"><i style="background:${r[1]}"></i>${r[0]}</p>` + spark(p.w) +
        `<dl><dt>Years with water for part of the year</dt><dd>${Math.round(p.yw * 100)}%</dd>` +
        `<dt>Years with water all year</dt><dd>${Math.round(p.yf * 100)}%</dd>` +
        `<dt>Nearest mine</dt><dd>${n0(p.mk)} km</dd></dl>`;
    });
    on('field-dot', p => `<h4>${esc(p.n)}</h4><p class="pp-pop-sub">Field reading, 15–16 April 2018</p>` +
      `<dl><dt>Conductivity</dt><dd>${n0(p.ec)} µS/cm</dd><dt>pH</dt><dd>${p.ph}</dd><dt>Water temperature</dt><dd>${p.t} °C</dd>` +
      `<dt>Total dissolved solids</dt><dd>${n0(p.tds)} mg/L</dd></dl>`);
    on('power-dot', p => `<h4>${esc(p.n)}</h4><p class="pp-pop-sub">Coal-fired power station</p>` +
      `<dl><dt>Capacity</dt><dd>${n0(p.mw)} MW</dd><dt>First unit</dt><dd>${p.y ? Math.round(p.y) : '–'}</dd></dl>`);
    on('mines-fill', p => `<h4>Mine</h4><p class="pp-pop-sub">Land used by mining, mapped from 2019 imagery</p><dl><dt>Area</dt><dd>${n2(p.a)} km²</dd></dl>`);
  });

  // Charts drawn from data attributes, plain SVG
  const W = 320;
  function axes(x0, x1, y0, y1, H, L, R, T, B, ticksX) {
    const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    let s = '';
    [y0, (y0 + y1) / 2, y1].forEach(v => { s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">${Math.round(v)}</text>`; });
    (ticksX || [x0, Math.round((x0 + x1) / 2), x1]).forEach(v => { s += `<text x="${X(v)}" y="${H - 6}" text-anchor="middle">${v}</text>`; });
    return { X, Y, s };
  }
  document.querySelectorAll('.cm-chart').forEach(fig => {
    const rows = JSON.parse(fig.dataset.series);
    const keys = JSON.parse(fig.dataset.keys);
    const cols = JSON.parse(fig.dataset.colors);
    const kind = fig.dataset.kind || 'line';
    const H = Number(fig.dataset.h || 130), L = 32, R = 14, T = 10, B = 22;
    const xk = fig.dataset.x || 'year';
    const xs = rows.map((r, k) => (xk === 'index' ? k : r[xk]));
    const x0 = Math.min(...xs) - (kind === 'bar' ? 0.6 : 0), x1 = Math.max(...xs) + (kind === 'bar' ? 0.6 : 0);
    const vals = rows.flatMap(r => keys.map(k => r[k])).filter(v => v != null);
    const y0 = 0, y1 = Number(fig.dataset.ymax) || Math.max(...vals) * 1.08;
    const tx = fig.dataset.ticks ? JSON.parse(fig.dataset.ticks) : null;
    const a = axes(x0, x1, y0, y1, H, L, R, T, B, xk === 'index' ? [] : tx);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(fig.dataset.label || '')}">`;
    if (fig.dataset.band) {
      const [b0, b1] = JSON.parse(fig.dataset.band);
      svg += `<rect x="${a.X(b0 - 0.5)}" y="${T}" width="${a.X(b1 + 0.5) - a.X(b0 - 0.5)}" height="${H - T - B}" class="band"/>`;
    }
    svg += a.s;
    if (xk === 'index' && fig.dataset.xlabels) {
      JSON.parse(fig.dataset.xlabels).forEach((t, k) => { if (t) svg += `<text x="${a.X(k)}" y="${H - 6}" text-anchor="middle">${esc(t)}</text>`; });
    }
    keys.forEach((k, i) => {
      if (kind === 'bar') {
        const bw = Math.max(2, (W - L - R) / rows.length - 2);
        rows.forEach((r, j) => { if (r[k] != null) svg += `<rect x="${(a.X(xs[j]) - bw / 2).toFixed(1)}" y="${a.Y(r[k]).toFixed(1)}" width="${bw.toFixed(1)}" height="${(a.Y(0) - a.Y(r[k])).toFixed(1)}" rx="1.5" fill="${cols[i]}"><title>${xs[j]}: ${Math.round(r[k])}</title></rect>`; });
        return;
      }
      let d = '', pen = false;
      rows.forEach((r, j) => { if (r[k] == null) { pen = false; return; } d += (pen ? 'L' : 'M') + a.X(xs[j]).toFixed(1) + ' ' + a.Y(r[k]).toFixed(1); pen = true; });
      svg += `<path d="${d}" fill="none" stroke="${cols[i]}" stroke-width="2" stroke-linejoin="round"/>`;
      rows.forEach((r, j) => { if (r[k] != null) svg += `<circle cx="${a.X(xs[j]).toFixed(1)}" cy="${a.Y(r[k]).toFixed(1)}" r="5" fill="transparent"><title>${xk === 'index' ? (r.label || '') : xs[j]}: ${Math.round(r[k] * 10) / 10}</title></circle>`; });
    });
    fig.insertAdjacentHTML('afterbegin', svg + '</svg>');
  });
})();
