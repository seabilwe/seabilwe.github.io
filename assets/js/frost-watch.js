/* FROST-WATCH ZA story map.
   The rasters arrive packed three to a lossless PNG (see frost-watch-za/scripts/07_web_export.py);
   they are unpacked on a canvas so every pixel can be recoloured, animated and queried in the browser. */
(function () {
  const root = document.querySelector('[data-frost-watch]');
  if (!root || !window.L) return;
  const BASE = root.dataset.base || '';
  const $ = s => root.querySelector(s);
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  const RAMP = {
    frost: [[0, '#F2F4EA'], [.25, '#C6DAE5'], [.5, '#7BAACA'], [.75, '#2F6F9A'], [1, '#132F47']],
    lst: [[0, '#173f5e'], [.25, '#4f8bb3'], [.4286, '#e9ecdf'], [.62, '#d6b08a'], [1, '#7A4B26']],
    valid: [[0, '#F0E3D3'], [.5, '#B79A78'], [1, '#3d4a44']]
  };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function lut(stops) {
    const t = new Uint8ClampedArray(768);
    for (let i = 0; i < 256; i++) {
      const v = i / 255; let k = 0; while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
      const [a, ca] = stops[k], [b, cb] = stops[k + 1], f = Math.min(1, Math.max(0, (v - a) / (b - a))), A = hex(ca), B = hex(cb);
      for (let c = 0; c < 3; c++) t[i * 3 + c] = A[c] + (B[c] - A[c]) * f;
    }
    return t;
  }
  const LUT = { frost: lut(RAMP.frost), lst: lut(RAMP.lst), valid: lut(RAMP.valid) };
  const grad = s => 'linear-gradient(90deg,' + s.map(([v, c]) => c + ' ' + (v * 100) + '%').join(',') + ')';

  let M, ST, MOD, ND, W, H, map, ovA, ovB, cv, cx, pixMarker, seam = null, whatIf = null, playing = null, current = 'frost_jja', swipeX = .5;
  const LY = {};
  const state = { step: 'intro', month: 'jja', year: 2011, def: 'frost_lt2', dt: 0, stn: 'Ficksburg', pix: [-28.42, 28.62], rocShow: {} };

  const getJSON = f => fetch(BASE + f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
  const loadImg = f => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error(f)); im.src = BASE + f; });

  async function boot() {
    const msg = $('.fw-loading');
    [M, ST, MOD, ND] = await Promise.all(['manifest.json', 'stations.json', 'models.json', 'ndvi.json'].map(getJSON));
    W = M.grid.width; H = M.grid.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    let n = 0;
    for (const p of M.packs) {
      const im = await loadImg(p.src); g.clearRect(0, 0, W, H); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, W, H).data;
      p.layers.forEach((name, k) => { const a = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) a[i] = d[i * 4 + k]; LY[name] = a; });
      if (msg) msg.textContent = `Loading the map: image ${++n} of ${M.packs.length}`;
    }
    if (msg) msg.textContent = 'Scroll on: the map follows the story.';
    cv = document.createElement('canvas'); cv.width = W; cv.height = H; cx = cv.getContext('2d');
    initMap(); initControls(); setStep('intro', true); initFigs();
  }

  // ---------- layers ----------
  function paint(values, kind, scale) {
    const img = cx.createImageData(W, H), o = img.data, t = LUT[kind];
    for (let i = 0; i < W * H; i++) {
      const v = values[i]; if (v === 255) { o[i * 4 + 3] = 0; continue; }
      const k = Math.max(0, Math.min(255, Math.round(scale(v))));
      o[i * 4] = t[k * 3]; o[i * 4 + 1] = t[k * 3 + 1]; o[i * 4 + 2] = t[k * 3 + 2]; o[i * 4 + 3] = 235;
    }
    cx.putImageData(img, 0, 0); return cv.toDataURL('image/png');
  }
  const S = { pct: v => v * 2.55, lst: v => ((v / 5 - 20) + 6) / 14 * 255, valid: v => (v * 4 - 400) / 340 * 255 };
  function layerFor(name) {
    if (name === 'whatif') {
      const { b0, b1 } = MOD.coef.frost_lt0, src = LY.lst_jja; whatIf = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) { const v = src[i]; if (v === 255) { whatIf[i] = 255; continue; } whatIf[i] = Math.round(100 / (1 + Math.exp(-(b0 + b1 * (v / 5 - 20 + state.dt))))); }
      return { url: paint(whatIf, 'frost', S.pct), kind: 'frost' };
    }
    if (name === 'lst_jja') return { url: paint(LY.lst_jja, 'lst', S.lst), kind: 'lst' };
    if (name === 'valid_jja') return { url: paint(LY.valid_jja, 'valid', S.valid), kind: 'valid' };
    return { url: paint(LY[name], 'frost', S.pct), kind: 'frost' };
  }
  function value(name, i) {
    const a = name === 'whatif' ? whatIf : LY[name]; if (!a) return null; const v = a[i]; if (v === 255) return null;
    if (name === 'lst_jja') return (v / 5 - 20).toFixed(1) + ' °C';
    if (name === 'valid_jja') return (v * 4) + ' nights';
    return v + '%';
  }
  const dtText = () => state.dt === 0 ? 'as cold as an average winter night' : `${Math.abs(state.dt)} °C ${state.dt < 0 ? 'colder' : 'warmer'} than average`;
  function layerTitle(n) {
    if (n === 'whatif') return `chance of air frost on a clear night ${dtText()}`;
    if (n === 'lst_jja') return 'mean winter-night LST, 2009–2018';
    if (n === 'valid_jja') return 'usable nights, 2009–2018';
    const m = { jja: 'June–August 2009–2018', jun: 'June, 2009–2018', jul: 'July, 2009–2018', aug: 'August, 2009–2018' }[n.slice(6)] || ('winter ' + n.slice(6));
    return 'clear nights below 0 °C, ' + m;
  }
  const legend = (title, kind, ends) => `<h4>${esc(title)}</h4><div class="ramp" style="background:${grad(RAMP[kind])}"></div><div class="ends">${ends.map(e => `<span>${esc(e)}</span>`).join('')}</div>`;
  const ENDS = { frost: ['0%', '50%', '100%'], lst: ['−6 °C', '0', '+8 °C'], valid: ['≤400', '740'] };
  function show(name) {
    current = name; const r = layerFor(name); ovA.setUrl(r.url);
    const lg = $('.pp-legend'); lg.hidden = false;
    lg.innerHTML = legend(layerTitle(name).replace(/^./, c => c.toUpperCase()), r.kind, ENDS[r.kind]);
  }

  // ---------- map ----------
  function initMap() {
    const b = M.grid.bounds;
    map = L.map($('.pp-map-canvas'), { zoomControl: false, scrollWheelZoom: false, minZoom: 6, maxZoom: 11, zoomSnap: .25, maxBounds: L.latLngBounds(b).pad(.6) });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    map.attributionControl.setPrefix(false).addAttribution('MODIS: NASA LP DAAC · stations: SAWS');
    map.fitBounds(b, { padding: [24, 24] });
    map.on('focus', () => map.scrollWheelZoom.enable()); map.on('blur', () => map.scrollWheelZoom.disable());
    const gl = []; for (let lat = -31; lat <= -26; lat++) gl.push([[lat, 23.5], [lat, 30.5]]); for (let lon = 24; lon <= 30; lon++) gl.push([[-31.2, lon], [-26.2, lon]]);
    L.polyline(gl, { color: css('--rule'), weight: 1, dashArray: '2 4', interactive: false }).addTo(map);
    ovA = L.imageOverlay(cv.toDataURL(), b, { interactive: false }).addTo(map);
    ovB = L.imageOverlay(cv.toDataURL(), b, { interactive: false });
    getJSON('districts.geojson').then(g => L.geoJSON(g, { style: { color: '#fff', weight: 1.2, opacity: .9, fill: false }, interactive: false }).addTo(map));
    getJSON('free_state.geojson').then(g => L.geoJSON(g, { style: { color: css('--ink'), weight: 1.6, fill: false }, interactive: false }).addTo(map));
    getJSON('seam.geojson').then(g => { seam = L.geoJSON(g, { style: { color: '#E07B2E', weight: 2.5, dashArray: '7 5' }, interactive: false }); if (state.step === 'seam') seam.addTo(map); });
    ST.forEach(s => {
      const m = L.circleMarker([s.lat, s.lon], { radius: 5.5, color: '#fff', weight: 1.5, fillColor: '#1b1b1b', fillOpacity: 1 });
      m.bindTooltip(s.name, { permanent: true, direction: 'right', offset: [6, 0], className: 'fw-stn' });
      m.on('click', () => { state.stn = s.name; renderStation(); if (state.step !== 'station') root.querySelector('[data-s=station]').scrollIntoView({ behavior: 'smooth' }); });
      m.addTo(map);
    });
    pixMarker = L.circleMarker(state.pix, { radius: 8, color: css('--contour'), weight: 3, fill: false });
    map.on('mousemove', e => readout(e.latlng));
    map.on('click', e => { readout(e.latlng); if (state.step === 'pixel') { state.pix = [e.latlng.lat, e.latlng.lng]; renderPixel(); } });
    map.on('move zoom', placeSwipe);
    let tiles = null;
    $('#fw-bm').addEventListener('change', e => {
      if (e.target.checked) { tiles = tiles || L.tileLayer('https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png', { attribution: '© OpenStreetMap, © CARTO', subdomains: 'abcd' }); tiles.addTo(map); tiles.bringToBack(); }
      else if (tiles) map.removeLayer(tiles);
    });
  }
  function idxOf(ll) {
    const p = L.CRS.EPSG3857.project(ll), x0 = M.grid.merc[0], y1 = M.grid.merc[3];
    const c = Math.floor((p.x - x0) / 1000), r = Math.floor((y1 - p.y) / 1000);
    return (c < 0 || r < 0 || c >= W || r >= H) ? -1 : r * W + c;
  }
  function readout(ll) {
    const i = idxOf(ll), box = $('.fw-readout'); box.classList.add('live');
    const v = i < 0 ? null : value(current, i);
    if (v === null) { box.textContent = 'Outside the Free State'; return; }
    box.innerHTML = `<b>${esc(v)}</b><br>${esc(layerTitle(current))}<br><span class="pp-note">${ll.lat.toFixed(3)}°, ${ll.lng.toFixed(3)}°</span>`;
  }

  // ---------- swipe (the seam chapter) ----------
  function placeSwipe() {
    const on = state.step === 'seam', sw = $('.fw-swipe'); sw.hidden = !on;
    if (!on) { if (ovB._map) map.removeLayer(ovB); const im = ovA.getElement(); if (im) im.style.clipPath = ''; return; }
    const box = $('.pp-map-canvas').getBoundingClientRect(), x = box.width * swipeX, h = $('.fw-handle');
    h.style.left = x + 'px'; h.setAttribute('aria-valuenow', Math.round(swipeX * 100));
    const a = ovA.getElement(), b = ovB.getElement(); if (!a || !b) return;
    const ra = a.getBoundingClientRect(), cut = box.left + x - ra.left;
    a.style.clipPath = `inset(0 ${Math.max(0, ra.width - cut)}px 0 0)`; b.style.clipPath = `inset(0 0 0 ${Math.max(0, cut)}px)`;
  }
  function initSwipe() {
    const h = $('.fw-handle'); let drag = false;
    const set = v => { swipeX = Math.min(.97, Math.max(.03, v)); placeSwipe(); };
    h.addEventListener('pointerdown', e => { drag = true; h.setPointerCapture(e.pointerId); map.dragging.disable(); });
    h.addEventListener('pointermove', e => { if (drag) { const box = $('.pp-map-canvas').getBoundingClientRect(); set((e.clientX - box.left) / box.width); } });
    h.addEventListener('pointerup', () => { drag = false; map.dragging.enable(); });
    h.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { set(swipeX + (e.key === 'ArrowLeft' ? -.05 : .05)); e.preventDefault(); } });
  }

  // ---------- chapters ----------
  function setStep(s, first) {
    state.step = s; stopPlay();
    root.querySelectorAll('.pp-step').forEach(el => el.classList.toggle('is-active', el.dataset.s === s));
    ovA.setOpacity(s === 'stations' ? .45 : (s === 'model' || s === 'ndvi') ? .6 : 1);
    if (pixMarker._map) map.removeLayer(pixMarker);
    if (seam && seam._map && s !== 'seam') map.removeLayer(seam);
    show({ intro: 'frost_jja', stations: 'frost_jja', lst: 'lst_jja', where: 'frost_' + state.month, winters: 'frost_' + state.year, pixel: 'frost_jja',
      station: 'frost_jja', model: 'frost_jja', whatif: 'whatif', ndvi: 'frost_jja', seam: 'frost_jja', next: 'frost_jja' }[s]);
    if (s === 'seam') {
      ovB.setUrl(layerFor('valid_jja').url); ovB.setOpacity(1); ovB.addTo(map); if (seam) seam.addTo(map);
      $('.pp-legend').innerHTML = legend('Left: clear nights below 0 °C', 'frost', ['0%', '100%']) + legend('Right: usable nights of 920', 'valid', ENDS.valid);
    }
    if (s === 'pixel') { pixMarker.setLatLng(state.pix).addTo(map); renderPixel(); }
    const fs = L.latLngBounds(M.grid.bounds);
    if (s === 'station') { renderStation(); const st = ST.find(x => x.name === state.stn); map.flyTo([st.lat, st.lon], 8.5, { duration: first ? 0 : .8 }); }
    else if (s === 'seam') map.flyToBounds([[-30.75, 24.3], [-29.2, 27.6]], { duration: .8 });
    else if (!first) map.flyToBounds(fs, { padding: [24, 24], duration: .8 });
    placeSwipe();
  }
  const pressed = (g, b) => root.querySelectorAll(g + ' button').forEach(x => x.setAttribute('aria-pressed', x === b));
  function initControls() {
    const bar = document.querySelector('.topbar');
    const fitTop = () => root.style.setProperty('--pp-top', (bar && bar.offsetHeight ? bar.offsetHeight : 0) + 'px');
    fitTop(); addEventListener('resize', () => { fitTop(); placeSwipe(); });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setStep(e.target.dataset.s); }), { rootMargin: '-45% 0px -50% 0px' });
    root.querySelectorAll('.pp-step').forEach(el => io.observe(el));
    $('#fw-month').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.month = b.dataset.m; pressed('#fw-month', b); show('frost_' + state.month); monthRows(); });
    $('#fw-def').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.def = b.dataset.d; pressed('#fw-def', b); drawFig('roc'); });
    $('#fw-yr').addEventListener('input', e => setYear(+e.target.value));
    $('#fw-play').addEventListener('click', () => playing ? stopPlay() : startPlay());
    $('#fw-dt').addEventListener('input', e => { state.dt = -(+e.target.value); dtUpdate(); if (state.step === 'whatif') show('whatif'); });
    $('#fw-chips').innerHTML = ST.map(s => `<button type="button" data-n="${esc(s.name)}" aria-pressed="${s.name === state.stn}">${esc(s.name)}</button>`).join('');
    $('#fw-chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.stn = b.dataset.n; renderStation(); const st = ST.find(x => x.name === state.stn); map.flyTo([st.lat, st.lon], 8.5, { duration: .8 }); });
    initSwipe(); monthRows(); dtUpdate(); renderPixel(); renderStation();
  }
  function monthRows() {
    const p = M.province.months, rows = [['jun', 'June', p.jun], ['jul', 'July', p.jul], ['aug', 'August', p.aug], ['jja', 'Whole winter', M.province.jja]];
    $('#fw-months').innerHTML = rows.map(([k, n, v]) => `<div class="fw-row${state.month === k ? ' cur' : ''}"><span>${n}</span><i><b style="width:${v}%"></b></i><em>${v.toFixed(0)}%</em></div>`).join('');
  }
  function setYear(y) { state.year = y; $('#fw-yr').value = y; $('#fw-yr-out').textContent = y; if (state.step === 'winters') show('frost_' + y); drawFig('winters'); }
  function startPlay() { const b = $('#fw-play'); b.textContent = '❚❚'; b.setAttribute('aria-label', 'Pause'); playing = setInterval(() => setYear(state.year >= 2018 ? 2009 : state.year + 1), 1100); }
  function stopPlay() { if (playing) { clearInterval(playing); playing = null; } const b = $('#fw-play'); if (b) { b.textContent = '▶'; b.setAttribute('aria-label', 'Play the winters'); } }
  function dtUpdate() {
    $('#fw-dt-out').textContent = state.dt === 0 ? 'An average night' : `${Math.abs(state.dt)} °C ${state.dt < 0 ? 'colder' : 'warmer'}`;
    layerFor('whatif'); let n = 0, k = 0; for (const v of whatIf) { if (v === 255) continue; n++; if (v >= 50) k++; }
    $('#fw-dt-share').textContent = `air frost more likely than not on ${Math.round(k / n * 100)}% of the province`;
  }

  // ---------- panels ----------
  function renderPixel() {
    const i = idxOf(L.latLng(state.pix)), box = $('#fw-pix'); pixMarker.setLatLng(state.pix);
    if (i < 0 || LY.frost_jja[i] === 255) { box.innerHTML = '<p class="pp-note">That point is outside the Free State. Try another.</p>'; return; }
    const yrs = M.years.map(y => LY['frost_' + y][i]), mo = ['jun', 'jul', 'aug'].map(m => LY['frost_' + m][i]);
    box.innerHTML = `<h3>${Math.abs(state.pix[0]).toFixed(2)}° S, ${state.pix[1].toFixed(2)}° E</h3>
      <div class="fw-kv"><div><b>${LY.frost_jja[i]}%</b><span>clear winter nights below 0 °C</span></div><div><b>${(LY.lst_jja[i] / 5 - 20).toFixed(1)} °C</b><span>mean winter-night LST</span></div><div><b>${LY.valid_jja[i] * 4}</b><span>usable nights of 920</span></div></div>
      <div class="fw-fig" id="fw-f-pix" style="height:118px" role="img" aria-label="This square kilometre's frost share by winter"></div>
      <div class="fw-rows">${mo.map((v, k) => `<div class="fw-row"><span>${['June', 'July', 'August'][k]}</span><i><b style="width:${v === 255 ? 0 : v}%"></b></i><em>${v === 255 ? '–' : v + '%'}</em></div>`).join('')}</div>`;
    figs.pix = { el: $('#fw-f-pix'), draw: s => bars(s, M.years, yrs.map(v => v === 255 ? null : v), null, M.years.map(y => M.province.winters[y]), false) };
    watch('pix');
  }
  function renderStation() {
    const s = ST.find(x => x.name === state.stn);
    root.querySelectorAll('#fw-chips button').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === s.name));
    const bias = s.bias > 0 ? `${s.bias} °C warmer than the screen` : s.bias < 0 ? `${-s.bias} °C colder than the screen` : 'the same as the screen';
    const why = s.bias <= -1.5 ? 'A likely reason: the station stands higher than colder hollows inside its 1 km pixel.' : s.bias >= 3 ? 'The pixel stays warmer than the screen, so LST misses some of its frost.' : 'Pixel and screen agree reasonably well.';
    $('#fw-stn').innerHTML = `<h3>${esc(s.name)} <small>${s.elev} m</small></h3>
      <div class="fw-kv"><div><b>${s.frost0}</b><span>air-frost nights per winter (of 92)</span></div><div><b>${s.afdd}</b><span>frost degree days per winter</span></div><div><b>${s.bias > 0 ? '+' : ''}${s.bias} °C</b><span>pixel LST minus screen Tmin</span></div></div>
      <div class="fw-fig" id="fw-f-stn" style="height:124px" role="img" aria-label="Air-frost nights per winter at this station"></div>
      <p class="pp-note">Night LST here averages ${esc(bias)} (r = ${s.r}). ${esc(why)}</p>`;
    figs.stn = { el: $('#fw-f-stn'), draw: sv => bars(sv, M.years, M.years.map(y => s.winters[y] ?? null), 92, null, false) };
    watch('stn');
  }

  // ---------- charts: SVG drawn at real pixel size ----------
  const figs = {}, obs = {};
  const NS = 'http://www.w3.org/2000/svg';
  function svg(el) { let s = el.querySelector('svg'); if (!s) { s = document.createElementNS(NS, 'svg'); el.appendChild(s); } s.innerHTML = ''; s.W = el.clientWidth; s.H = el.clientHeight; return s; }
  function add(s, tag, a, txt) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; s.appendChild(e); return e; }
  function watch(k) { const f = figs[k]; if (!f || !f.el) return; if (obs[k]) obs[k].disconnect(); obs[k] = new ResizeObserver(() => f.draw(svg(f.el))); obs[k].observe(f.el); }
  function drawFig(k) { const f = figs[k]; if (f && f.el) f.draw(svg(f.el)); }
  function bars(s, xs, vs, ymax, ref, hiYear) {
    const W = s.W, H = s.H, ml = 26, mr = 6, mt = 16, mb = 18, n = xs.length, bw = (W - ml - mr) / n;
    const top = ymax || Math.max(...vs.filter(v => v != null), ...(ref || [0])) * 1.12 || 1, y = v => mt + (H - mt - mb) * (1 - v / top);
    [0, Math.round(top / 2)].forEach(t => { add(s, 'line', { x1: ml, x2: W - mr, y1: y(t), y2: y(t), stroke: css('--rule') }); add(s, 'text', { x: ml - 4, y: y(t) + 4, 'text-anchor': 'end' }, t); });
    vs.forEach((v, i) => {
      const x = ml + i * bw;
      if (v != null) {
        add(s, 'rect', { x: x + bw * .18, y: y(v), width: bw * .64, height: Math.max(0, y(0) - y(v)), rx: 3, fill: hiYear && xs[i] === state.year ? css('--contour') : css('--water') });
        if (W > 420 || i % 2 === 0) add(s, 'text', { x: x + bw / 2, y: y(v) - 4, 'text-anchor': 'middle' }, Math.round(v));
      }
      if (W > 300 || i % 3 === 0) add(s, 'text', { x: x + bw / 2, y: H - 4, 'text-anchor': 'middle' }, String(xs[i]).slice(W > 460 ? 0 : 2));
      if (ref && ref[i] != null) add(s, 'line', { x1: x + bw * .12, x2: x + bw * .88, y1: y(ref[i]), y2: y(ref[i]), stroke: css('--ink'), 'stroke-width': 2 });
    });
    if (ref) add(s, 'text', { x: W - mr, y: 11, 'text-anchor': 'end' }, '— province mean');
  }
  function initFigs() {
    figs.winters = { el: $('#fw-f-winters'), draw: s => bars(s, M.years, M.years.map(y => M.province.winters[y]), null, null, true) };
    figs.hist = { el: $('#fw-f-hist'), draw: s => {
      const h = MOD.hist2d, e = h.edges, n = e.length - 1, W = s.W, H = s.H, ox = 30, oy = 6, side = Math.min(W - ox - 8, H - 28);
      const sc = v => (v - e[0]) / (e[n] - e[0]) * side, mx = Math.max(...h.counts.flat()), t = LUT.frost;
      h.counts.forEach((col, i) => col.forEach((c, j) => { if (!c) return; const k = Math.round(Math.log1p(c) / Math.log1p(mx) * 230) + 25;
        add(s, 'rect', { x: ox + sc(e[i]), y: oy + side - sc(e[j + 1]), width: side / n + .5, height: side / n + .5, fill: `rgb(${t[k * 3]},${t[k * 3 + 1]},${t[k * 3 + 2]})` }); }));
      add(s, 'rect', { x: ox, y: oy, width: side, height: side, fill: 'none', stroke: css('--rule') });
      add(s, 'line', { x1: ox, y1: oy + side, x2: ox + side, y2: oy, stroke: css('--ink-soft'), 'stroke-dasharray': '3 3' });
      const a = MOD.agreement, f = x => a.intercept + a.slope * x;
      add(s, 'line', { x1: ox, y1: oy + side - sc(f(e[0])), x2: ox + side, y2: oy + side - sc(f(e[n])), stroke: css('--contour'), 'stroke-width': 2.5 });
      [-10, 0, 10].forEach(v => { add(s, 'text', { x: ox + sc(v), y: oy + side + 15, 'text-anchor': 'middle' }, v); add(s, 'text', { x: ox - 5, y: oy + side - sc(v) + 4, 'text-anchor': 'end' }, v); });
      const tx = ox + side + 10;
      if (W - tx > 100) { [`r = ${a.r}`, `RMSE ${a.rmse} °C`, `${a.n.toLocaleString()} nights`].forEach((l, i) => add(s, 'text', { x: tx, y: oy + 14 + i * 17 }, l));
        add(s, 'text', { x: tx, y: oy + side - 17 }, 'x: night LST °C'); add(s, 'text', { x: tx, y: oy + side }, 'y: screen Tmin °C'); }
    } };
    figs.roc = { el: $('#fw-f-roc'), draw: s => {
      const W = s.W, H = s.H, ox = 34, oy = 6, side = Math.min(W - ox - 10, H - 40), R = MOD.roc[state.def];
      const spec = [['M0_thesis_replica_LST_FDD_GDD', css('--contour'), '2020 set-up: LST + FDD + GDD', '6 4'], ['M1_LST_only', css('--water'), 'LST only', ''], ['M2_LST_elev_month', css('--veld'), 'LST + elevation + month', '']];
      add(s, 'rect', { x: ox, y: oy, width: side, height: side, fill: 'none', stroke: css('--rule') });
      add(s, 'line', { x1: ox, y1: oy + side, x2: ox + side, y2: oy, stroke: css('--rule') });
      [0, .5, 1].forEach(v => { add(s, 'text', { x: ox + v * side, y: oy + side + 14, 'text-anchor': 'middle' }, v); add(s, 'text', { x: ox - 5, y: oy + side - v * side + 4, 'text-anchor': 'end' }, v); });
      add(s, 'text', { x: ox + side / 2, y: oy + side + 30, 'text-anchor': 'middle' }, 'false-alarm rate');
      add(s, 'text', { x: ox + 6, y: oy + 14 }, 'hit rate');
      spec.forEach(([k, c, , d]) => { if (state.rocShow[k] === false) return;
        add(s, 'polyline', { points: R[k].map(([a, b]) => `${ox + a * side},${oy + side - b * side}`).join(' '), fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-dasharray': d }); });
      const P = MOD.performance.filter(p => p.response === state.def);
      $('#fw-roc-key').innerHTML = spec.map(([k, c, lab, d]) => { const p = P.find(q => q.model === k);
        return `<label><input type="checkbox" data-k="${k}" ${state.rocShow[k] === false ? '' : 'checked'}><i style="border-color:${c};border-top-style:${d ? 'dashed' : 'solid'}"></i>${esc(lab)} <b>${p ? (+p.station_cv_auc).toFixed(2) : ''}</b></label>`; }).join('');
    } };
    figs.ndvi = { el: $('#fw-f-ndvi'), draw: s => {
      const P = ND.points, W = s.W, H = s.H, ml = 38, mr = 8, mt = 8, mb = 32, xs = P.map(p => p[2]), ys = P.map(p => p[3]);
      const x1 = Math.ceil(Math.max(...xs) / 100) * 100, y0 = Math.floor(Math.min(...ys) * 20) / 20;
      const X = v => ml + v / x1 * (W - ml - mr), Y = v => mt + (0 - v) / (0 - y0) * (H - mt - mb);
      [y0, y0 / 2, 0].forEach(v => { add(s, 'line', { x1: ml, x2: W - mr, y1: Y(v), y2: Y(v), stroke: css('--rule') }); add(s, 'text', { x: ml - 5, y: Y(v) + 4, 'text-anchor': 'end' }, v.toFixed(2)); });
      [0, x1 / 2, x1].forEach(v => add(s, 'text', { x: X(v), y: H - 17, 'text-anchor': 'middle' }, v));
      add(s, 'text', { x: (ml + W) / 2, y: H - 2, 'text-anchor': 'middle' }, 'frost degree days in that winter');
      P.forEach(p => add(s, 'circle', { cx: X(p[2]), cy: Y(p[3]), r: 4.5, fill: css('--veld'), 'fill-opacity': .75, stroke: css('--sheet'), 'stroke-width': 1 }));
      const sm = ND.summary;
      $('#fw-ndvi-note').textContent = `Each dot is one station-winter (n = ${sm.n}). NDVI change from June to August against frost degree days: Spearman ρ = ${sm.spearman_between} (p = ${sm.p_between}). No relationship.`;
    } };
    ['winters', 'hist', 'roc', 'ndvi'].forEach(watch);
    $('#fw-roc-key').addEventListener('change', e => { const k = e.target.dataset.k; if (k) { state.rocShow[k] = e.target.checked; drawFig('roc'); } });
  }

  boot().catch(err => { const m = $('.fw-loading'); if (m) m.textContent = 'The map data could not be loaded (' + err.message + '). The story still reads without it.'; });
})();
