'use strict';

/* Placeholders: replace before publishing. */
const REQUEST_EMAIL = 'gurutvac@iisc.ac.in';
/* every data request is copied to these co-authors (user, 2026-12-07) */
const REQUEST_CC = 'rajivs@iisc.ac.in,aayushb@4dee.ai,ab.nsit@gmail.com';
const PROJECT_TAG = '[Space between Views]';
/* released folder and zip name of a scene: its name in the paper, '_' for spaces (user, 2026-12-01), e.g. Staircase_Lounge */
const sceneFolder = s => s.name.replace(/ /g, '_');

const MAX_DRIFT = 0.05;

/* ---------- media groups: synced playback, speed, full screen ----------
   Any element with [data-media] is a group. Its videos play together (the first one is the clock unless data-sync="none"),
   start when scrolled into view, and get one control bar: play/pause and full screen (no speed buttons, user 2026-11-30).
   data-rate sets the playback speed (comparisons 0.75, walkthroughs and fly-throughs 1). */
const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5v2H6v3zm10-5h5v5h-2V6h-3zM4 15h2v3h3v2H4zm13 3v-3h2v5h-5v-2z"/></svg>',
  exit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h2v5H4V7h3zm8 0h2v3h3v2h-5zM4 15h5v5H7v-3H4zm11 0h5v2h-3v3h-2z"/></svg>',
};
function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
/* full screen for the 3D view: the browser's own where it allows it for a page element; otherwise (iPhone Safari allows it
   only for videos) the view covers the window, with a close button (✕) and Escape (2026-12-02) */
function toggleViewFull(el, btn) {
  const setLabel = on => { if (btn) btn.textContent = on ? 'Exit full screen' : 'Full screen'; };
  const setMax = on => {
    el.classList.toggle('v3d-max', on); document.documentElement.classList.toggle('v3d-max-open', on); setLabel(on);
    if (on) { el._esc = e => { if (e.key === 'Escape') setMax(false); }; document.addEventListener('keydown', el._esc); }
    else if (el._esc) { document.removeEventListener('keydown', el._esc); el._esc = null; }
  };
  if (!el.querySelector('.v3d-close')) {
    const x = document.createElement('button'); x.type = 'button'; x.className = 'v3d-close'; x.setAttribute('aria-label', 'Exit full screen'); x.textContent = '✕';
    x.addEventListener('click', e => { e.stopPropagation(); if (fsElement() === el) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else setMax(false); });
    el.appendChild(x);
    const onFs = () => setLabel(fsElement() === el || el.classList.contains('v3d-max'));
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
  }
  if (fsElement() === el) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  if (el.classList.contains('v3d-max')) { setMax(false); return; }
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (req && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
    try { const p = req.call(el); if (p && p.catch) p.catch(() => setMax(true)); return; } catch (e) { /* fall through */ }
  }
  setMax(true);
}


let mediaIO = null;
function initMedia() {
  const groups = [...document.querySelectorAll('[data-media]')];
  groups.forEach(g => mediaGroup(g, false));
  const onFs = () => document.querySelectorAll('[data-media]').forEach(g => {
    const b = g.querySelector('.mfull'); if (!b) return;
    const on = fsElement() === g;
    b.innerHTML = (on ? ICON.exit : ICON.full) + `<span>${on ? 'Exit full screen' : 'Full screen'}</span>`;
  });
  document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
  groups.forEach(g => { if (g.play) mediaObserver().observe(g); });
}
function mediaObserver() {
  if (!mediaIO) mediaIO = new IntersectionObserver(entries => entries.forEach(e => {
    const g = e.target;
    if (!g.isConnected) { mediaIO.unobserve(g); return; }
    if (e.isIntersecting && !g.userPaused) g.play();
    else if (!e.isIntersecting && fsElement() !== g) g.pause();
  }), { rootMargin: '150px 0px', threshold: 0.05 });
  return mediaIO;
}
/* one media group; groups added later (per-scene videos) pass observe = true */
function mediaGroup(g, observe = true) {
  {
    const videos = [...g.querySelectorAll('video')];
    if (!videos.length) return;
    const sync = g.dataset.sync !== 'none';
    g.rate = parseFloat(g.dataset.rate || '0.75');
    g.userPaused = false;
    videos.forEach(v => { v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); });
    if (sync && videos.length > 1) {
      const master = videos[0], followers = videos.slice(1);
      const keep = () => {
        followers.forEach(f => { if (!f.seeking && !master.seeking && Math.abs(f.currentTime - master.currentTime) > MAX_DRIFT) f.currentTime = master.currentTime; });
        if (master.requestVideoFrameCallback) master.requestVideoFrameCallback(keep);
      };
      if (master.requestVideoFrameCallback) master.requestVideoFrameCallback(keep); else master.addEventListener('timeupdate', keep);
      master.addEventListener('seeked', () => followers.forEach(f => { f.currentTime = master.currentTime; }));
    }
    g.applyRate = () => videos.forEach(v => { v.defaultPlaybackRate = g.rate; v.playbackRate = g.rate; });
    g.play = () => videos.forEach(v => {
      if (v.preload !== 'auto') { v.preload = 'auto'; v.load(); }
      v.defaultPlaybackRate = g.rate; v.playbackRate = g.rate;
      v.play().catch(() => {});
    });
    g.pause = () => videos.forEach(v => v.pause());

    // control bar
    const bar = document.createElement('div');
    bar.className = 'mbar';
    // data-controls: "none" = no bar (clicking the video still pauses it), "full" = full-screen button only (user, 2026-11-30)
    const controls = g.dataset.controls || 'all';
    bar.innerHTML = (controls === 'all' ? `<button type="button" class="mbtn mplay" aria-label="Pause">${ICON.pause}</button>` : '') +
      (controls !== 'none' ? `<button type="button" class="mbtn mfull" aria-label="Full screen">${ICON.full}<span>Full screen</span></button>` : '');
    if (controls !== 'none') (g.querySelector('.mbar-slot') || g).appendChild(bar);
    const playBtn = bar.querySelector('.mplay');
    const setPlayIcon = () => { if (!playBtn) return; const paused = g.userPaused; playBtn.innerHTML = paused ? ICON.play : ICON.pause; playBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause'); };
    g.toggle = () => { g.userPaused = !g.userPaused; if (g.userPaused) g.pause(); else g.play(); setPlayIcon(); };
    if (playBtn) playBtn.addEventListener('click', g.toggle);
    const fullBtn = bar.querySelector('.mfull');
    if (fullBtn) fullBtn.addEventListener('click', () => {
      if (fsElement() === g) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const req = g.requestFullscreen || g.webkitRequestFullscreen;
      if (req) req.call(g).catch?.(() => {});
      else if (videos.length === 1 && videos[0].webkitEnterFullscreen) videos[0].webkitEnterFullscreen();   // iPhone Safari
    });
    videos.forEach(v => v.addEventListener('click', g.toggle));
  }
  if (observe && g.play) mediaObserver().observe(g);
}

/* ---------- scene explorers: a scene picker over one or two videos ----------
   Walkthroughs (#explorer): our rendered fly-through, with a camera-path picker.
   Videos (#explorer-real): the real photographs of the dense test line.
   Each .explorer carries its scene list in <script type="application/json" class="ex-data">. */
function initExplorer() {
  document.querySelectorAll('.explorer').forEach(initOneExplorer);
}
function initOneExplorer(root) {
  const dataEl = root.querySelector('script.ex-data') || document.getElementById('explorer-data');
  if (!dataEl) return;
  const scenes = JSON.parse(dataEl.textContent);
  const real = root.querySelector('.ex-real video'), fly = root.querySelector('.ex-fly video');
  const vids = [real, fly].filter(Boolean);
  root.querySelectorAll('.ex-stage figure').forEach(fig => {   // each video can go full screen on its own
    const v = fig.querySelector('video'), btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'vfs'; btn.title = 'Full screen'; btn.setAttribute('aria-label', 'Show this video full screen'); btn.innerHTML = ICON.full;
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      const go = v.requestFullscreen || v.webkitRequestFullscreen || v.webkitEnterFullscreen;
      if (go) { const r = go.call(v); if (r && r.catch) r.catch(() => {}); }
      if (v.paused) v.play().catch(() => {});
    });
    fig.appendChild(btn);
  });
  const fsControls = () => vids.forEach(v => { v.controls = fsElement() === v; });
  document.addEventListener('fullscreenchange', fsControls); document.addEventListener('webkitfullscreenchange', fsControls);
  const chips = root.querySelector('.ex-scenes');
  let current = scenes.some(x => x.id === root.dataset.default) ? root.dataset.default : scenes[0].id;   // first scene: data-default (build_site.py)
  const paths = root.querySelector('.ex-paths');
  const PATH_LABEL = { glide: 'Glide', sweep: 'Sweep', arc: 'Arc', push: 'Push-in' };
  let path = null;
  const setFly = sc => {
    if (!fly || !paths) return '';
    const keys = Object.keys(sc.fly || {});
    if (!keys.includes(path)) path = keys[0];
    paths.innerHTML = '';
    keys.forEach(k => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = PATH_LABEL[k] || k;
      b.setAttribute('aria-pressed', String(k === path));
      b.addEventListener('click', () => { path = k; setFly(sc); fly.querySelector('source').src = flySrc(sc.fly[k]); fly.load(); if (root.play && !root.userPaused) root.play(); });
      paths.appendChild(b);
    });
    return keys.length ? sc.fly[path] : '';
  };
  const show = id => {
    const sc = scenes.find(x => x.id === id); current = id;
    [[real, sc.real], [fly, setFly(sc)]].forEach(([v, src]) => {
      if (!v) return;
      v.closest('figure').hidden = !src;
      if (!src) return;
      v.querySelector('source').src = v === fly ? flySrc(src) : src; v.preload = 'auto'; v.load();
    });
    chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    if (root.play && !root.userPaused) root.play();
  };
  setFly(scenes.find(x => x.id === current));
  scenes.forEach(sc => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.id = sc.id; b.textContent = sc.name;
    b.setAttribute('aria-pressed', String(sc.id === current));
    b.addEventListener('click', () => show(sc.id));
    chips.appendChild(b);
  });
}

/* ---------- small helpers ---------- */
// colours of the camera markers come from CSS (--test-color, --train-color), so each theme can set its own
const cssVar = (name, fallback) => { try { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback; } catch (e) { return fallback; } };
const TEST_COLOR = () => cssVar('--test-color', '#ff2bd6');
const TRAIN_COLOR = () => cssVar('--train-color', '#2a78d6');
// copy text: the Clipboard API where allowed, else the old textarea + execCommand route (file://, older browsers)
function copyText(text) {
  const fallback = () => new Promise((ok, fail) => {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let done = false; try { done = document.execCommand('copy'); } catch (e) { /* not allowed */ }
    ta.remove(); done ? ok() : fail();
  });
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(fallback);
  return fallback();
}
// run fn once, when el comes within `margin` of the viewport: heavy parts (3D model, three.js, explore images) load only when needed
function whenNear(el, fn, margin = '900px') {
  if (!el) return;
  if (!('IntersectionObserver' in window)) { fn(); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin });
  io.observe(el);
}
const pad = (n, w) => String(n).padStart(w, '0');
const svgNS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(svgNS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  if (parent) parent.appendChild(node);
  return node;
}
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t.timer); t.timer = setTimeout(() => t.classList.remove('show'), 1800);
}

/* ---------- configuration viewer ---------- */
const SPACINGS = [25, 50, 75, 100];
const CATEGORIES = [
  ['line', 'Line'], ['plane', 'Plane'], ['volume', '3D grid'],
  ['twoview', 'Two views'], ['viewcount', 'View count'], ['tests', 'Test sets'],
];
const TESTS = [
  ['dense_0', 'Dense test line at Z0'], ['dense_1', 'Dense test line at Z1'],
  ['poc_seq', 'Near-plane trajectories'], ['3d_seq', 'Trajectories through the volume'],
  ['random', 'Off-grid views'], ['perturb', 'Perturbed grid views'],
];

function gridXYZ(name) { // image_<idx>_<x>_<y>_<z>.png
  const p = name.slice(0, -4).split('_');
  return [+p[2], +p[3], +p[4]];
}
function suffix(s) { return s === 25 ? '' : `_${s}cms`; }

function familyNames(scene, prefix) {
  const out = [];
  Object.entries(scene.counts).filter(([k]) => k === prefix || k.startsWith(prefix + '_')).forEach(([k, n]) => {
    for (let i = 0; i < n; i++) out.push(`${k}_${pad(i, 3)}.png`);
  });
  return out;
}

function denseX(scene, i) { // approximate x (m) of dense_0_<i> from the plotted line end points
  const p = scene.plot.dense_0, n = scene.counts.dense_0;
  const a = p[0], b = p[p.length - 1];
  const t = i / (n - 1);
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
}

function selection(scene, st) {
  const k = st.spacing / 25;
  const pick = f => scene.grid.filter(n => f(...gridXYZ(n)));
  if (st.cat === 'line') return {
    id: `line_y_2_z_${st.z}${suffix(st.spacing)}`, names: pick((x, y, z) => y === 2 && z === st.z && x % k === 0),
    desc: `A horizontal line of cameras on the middle row (y = 02) of depth layer Z${st.z}, ${st.spacing} cm apart. In the paper, line configurations are evaluated on the dense test line dense_0 at Z0.`,
    paired: ['dense_0'],
  };
  if (st.cat === 'plane') return {
    id: `xy_plane_z_${st.z}${suffix(st.spacing)}`, names: pick((x, y, z) => z === st.z && x % k === 0 && y % k === 0),
    desc: `A vertical plane of cameras on depth layer Z${st.z}, ${st.spacing} cm apart horizontally and vertically.`,
    paired: ['dense_0'],
  };
  if (st.cat === 'volume') return {
    id: `3d_${st.spacing}cms`, names: pick((x, y, z) => x % k === 0 && y % k === 0 && z % k === 0),
    desc: `A 3D grid of cameras, ${st.spacing} cm apart along every axis. In the paper, 3D grids are evaluated on the off-grid views and on the trajectories through the volume.`,
    paired: ['random', '3d_seq'],
  };
  if (st.cat === 'twoview' || st.cat === 'viewcount') {
    const id = st.cat === 'twoview' ? `2views_${st.half}cm` : (st.nviews === 2 ? '2views_5cm' : `5cm_${st.nviews}views`);
    const idx = scene.dense_line_configs[id];
    if (!idx) return { id, names: [], desc: 'This configuration was not prepared for this scene.', paired: [] };
    const sorted = [...idx].sort((a, b) => a - b);
    const target = st.cat === 'twoview' ? (sorted[0] + sorted[sorted.length - 1]) / 2
      : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    const desc = st.cat === 'twoview'
      ? `Two training views from the dense line dense_0, ${2 * st.half} cm apart, placed symmetrically around the test view dense_0_${pad(target, 3)}.`
      : `${st.nviews} training views from dense_0. The nearest pair stays 10 cm apart around the test view dense_0_${pad(target, 3)}; further views are added outward at 1 cm steps.`;
    return { id, names: sorted.map(i => `dense_0_${pad(i, 3)}.png`), dense: sorted, target, desc, paired: [] };
  }
  const t = st.test;
  const descs = {
    dense_0: 'A 4 m horizontal line sampled every 1 cm on the middle row of depth layer Z0.',
    dense_1: 'A 4 m horizontal line sampled every 1 cm on the middle row of depth layer Z1.',
    poc_seq: 'Five 1 m trajectories sampled every 1 cm on the nearest depth plane.',
    '3d_seq': 'Trajectories sampled every 1 cm that move through the capture volume.',
    random: 'Handheld or tripod-mounted views at locations that avoid the grid positions.',
    perturb: 'Additional views a few centimetres (about 5 to 13 cm) away from grid positions.',
  };
  return { id: t, names: familyNames(scene, t), desc: descs[t], paired: [], testOnly: t };
}

/* ---------- 3D view: our own Gaussian-splat renderer (three.js ShaderMaterial, no WebAssembly) + camera layout ---------- */
const WSP_EXT = window.WSP_EXT || 'wsp';   // the artifact preview sets 'txt' (base64 parts)

// sort splats back-to-front (16-bit counting sort on view depth), in a worker when the page may start one
function sortCore() {
  let centers = null, n = 0;
  return d => {
    if (d.centers) { centers = d.centers; n = d.n; return null; }
    const m = d.view;  // column-major view matrix; view-space z = m[2]x + m[6]y + m[10]z + m[14]
    const depth = new Float32Array(n); let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) {
      const z = m[2] * centers[3 * i] + m[6] * centers[3 * i + 1] + m[10] * centers[3 * i + 2] + m[14];
      depth[i] = z; if (z < lo) lo = z; if (z > hi) hi = z;
    }
    const B = 65536, k = (B - 1) / Math.max(hi - lo, 1e-6), counts = new Uint32Array(B), key = new Uint16Array(n);
    for (let i = 0; i < n; i++) { const b = ((depth[i] - lo) * k) | 0; key[i] = b; counts[b]++; }
    const starts = new Uint32Array(B); for (let b = 1; b < B; b++) starts[b] = starts[b - 1] + counts[b - 1];
    const order = new Float32Array(n);
    for (let i = 0; i < n; i++) order[starts[key[i]]++] = i;   // most negative z (farthest) first
    return { order, id: d.id };
  };
}
const SORT_WORKER = `const core = (${sortCore.toString()})();
onmessage = e => { const r = core(e.data); if (r) postMessage(r, [r.order.buffer]); };`;
// Some viewers (e.g. sandboxed previews) forbid workers made from blob: URLs; then sort on the main thread instead.
function makeSorter(onResult) {
  const local = sortCore(); let worker = null, init = null, last = null;
  const runLocal = d => { const r = local(d); if (r) setTimeout(() => onResult(r), 0); };
  try {
    worker = new Worker(URL.createObjectURL(new Blob([SORT_WORKER], { type: 'text/javascript' })));
    worker.onmessage = e => onResult(e.data);
    worker.onerror = () => { worker = null; if (last) runLocal(last); };
  } catch (e) { worker = null; }
  return {
    post(d) {
      if (d.centers) { init = d; local(d); } else last = d;
      if (worker) { try { worker.postMessage(d); return; } catch (e) { worker = null; } }
      if (!d.centers) runLocal(d);
    },
    terminate() { if (worker) worker.terminate(); },
  };
}

function toHalf(v) {   // float32 -> IEEE half bits
  const f = toHalf.f, u = toHalf.u; f[0] = v; const x = u[0];
  const s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 0xff) - 127 + 15; let m = (x >>> 13) & 0x3ff;
  if (e <= 0) return s; if (e >= 31) return s | 0x7c00; return s | (e << 10) | m;
}
toHalf.f = new Float32Array(1); toHalf.u = new Uint32Array(toHalf.f.buffer);

function parseWSP(buf) {
  const dv = new DataView(buf);
  if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'WSP1') throw new Error('not a WSP1 file');
  const n = dv.getUint32(4, true);
  const lo = [dv.getFloat32(8, true), dv.getFloat32(12, true), dv.getFloat32(16, true)];
  const hi = [dv.getFloat32(20, true), dv.getFloat32(24, true), dv.getFloat32(28, true)];
  let o = 32;
  const pos = new Uint16Array(buf.slice(o, o + n * 6)); o += n * 6;
  const ls = new Uint8Array(buf, o, n * 3); o += n * 3;
  const rot = new Uint8Array(buf, o, n * 4); o += n * 4;
  const rgba = new Uint8Array(buf, o, n * 4);
  const W = 4096, H = Math.ceil(n / W);
  const texA = new Float32Array(W * H * 4), texB = new Float32Array(W * H * 4), texC = new Float32Array(W * H * 2), texD = new Uint8Array(W * H * 4), centers = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = lo[0] + pos[3 * i] / 65535 * (hi[0] - lo[0]), y = lo[1] + pos[3 * i + 1] / 65535 * (hi[1] - lo[1]), z = lo[2] + pos[3 * i + 2] / 65535 * (hi[2] - lo[2]);
    centers[3 * i] = x; centers[3 * i + 1] = y; centers[3 * i + 2] = z;
    texA[4 * i] = x; texA[4 * i + 1] = y; texA[4 * i + 2] = z;
    const sx = Math.exp(ls[3 * i] / 255 * 14 - 12), sy = Math.exp(ls[3 * i + 1] / 255 * 14 - 12), sz = Math.exp(ls[3 * i + 2] / 255 * 14 - 12);
    let qw = (rot[4 * i] - 127.5) / 127.5, qx = (rot[4 * i + 1] - 127.5) / 127.5, qy = (rot[4 * i + 2] - 127.5) / 127.5, qz = (rot[4 * i + 3] - 127.5) / 127.5;
    const qn = Math.hypot(qw, qx, qy, qz) || 1; qw /= qn; qx /= qn; qy /= qn; qz /= qn;
    // M = R * S ; Sigma = M M^T
    const r00 = 1 - 2 * (qy * qy + qz * qz), r01 = 2 * (qx * qy - qw * qz), r02 = 2 * (qx * qz + qw * qy);
    const r10 = 2 * (qx * qy + qw * qz), r11 = 1 - 2 * (qx * qx + qz * qz), r12 = 2 * (qy * qz - qw * qx);
    const r20 = 2 * (qx * qz - qw * qy), r21 = 2 * (qy * qz + qw * qx), r22 = 1 - 2 * (qx * qx + qy * qy);
    const m00 = r00 * sx, m01 = r01 * sy, m02 = r02 * sz, m10 = r10 * sx, m11 = r11 * sy, m12 = r12 * sz, m20 = r20 * sx, m21 = r21 * sy, m22 = r22 * sz;
    const c00 = m00 * m00 + m01 * m01 + m02 * m02, c01 = m00 * m10 + m01 * m11 + m02 * m12, c02 = m00 * m20 + m01 * m21 + m02 * m22;
    const c11 = m10 * m10 + m11 * m11 + m12 * m12, c12 = m10 * m20 + m11 * m21 + m12 * m22, c22 = m20 * m20 + m21 * m21 + m22 * m22;
    texB[4 * i] = c00; texB[4 * i + 1] = c01; texB[4 * i + 2] = c02; texB[4 * i + 3] = c11;
    texC[2 * i] = c12; texC[2 * i + 1] = c22;
    texD[4 * i] = rgba[4 * i]; texD[4 * i + 1] = rgba[4 * i + 1]; texD[4 * i + 2] = rgba[4 * i + 2]; texD[4 * i + 3] = rgba[4 * i + 3];
  }
  return { n, W, H, texA, texB, texC, texD, centers };
}

function makeSplatMesh(THREE, data) {
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const order = new Float32Array(data.n); for (let i = 0; i < data.n; i++) order[i] = i;
  const idxAttr = new THREE.InstancedBufferAttribute(order, 1); idxAttr.setUsage(THREE.DynamicDrawUsage);
  quad.setAttribute('splatIndex', idxAttr);
  quad.instanceCount = data.n;
  const mk = (arr, fmt, type) => { const t = new THREE.DataTexture(arr, data.W, data.H, fmt, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  const tA = mk(data.texA, THREE.RGBAFormat, THREE.FloatType), tB = mk(data.texB, THREE.RGBAFormat, THREE.FloatType);
  const tC = mk(data.texC, THREE.RGFormat, THREE.FloatType), tD = mk(data.texD, THREE.RGBAFormat, THREE.UnsignedByteType);
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { tA: { value: tA }, tB: { value: tB }, tC: { value: tC }, tD: { value: tD }, focal: { value: new THREE.Vector2(1, 1) }, viewport: { value: new THREE.Vector2(1, 1) }, texWidth: { value: data.W } },
    vertexShader: `
      precision highp float; precision highp int; precision highp sampler2D;
      uniform sampler2D tA; uniform sampler2D tB; uniform sampler2D tC; uniform sampler2D tD; uniform vec2 focal; uniform vec2 viewport; uniform int texWidth;
      in float splatIndex; out vec4 vColor; out vec2 vPos;
      void main() {
        int i = int(splatIndex);
        ivec2 uv = ivec2(i % texWidth, i / texWidth);
        vec3 center = texelFetch(tA, uv, 0).xyz;
        vec4 cam = modelViewMatrix * vec4(center, 1.0);
        vec4 clipPos = projectionMatrix * cam;
        float bound = 1.2 * clipPos.w;
        if (cam.z > -0.02 || clipPos.x < -bound || clipPos.x > bound || clipPos.y < -bound || clipPos.y > bound) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
        vec4 b4 = texelFetch(tB, uv, 0); vec2 c2 = texelFetch(tC, uv, 0).xy;
        mat3 Vrk = mat3(b4.x, b4.y, b4.z, b4.y, b4.w, c2.x, b4.z, c2.x, c2.y);
        float z = cam.z;
        mat3 J = mat3(focal.x / -z, 0.0, 0.0, 0.0, focal.y / -z, 0.0, focal.x * cam.x / (z * z), focal.y * cam.y / (z * z), 0.0);
        mat3 T = J * mat3(modelViewMatrix);
        mat3 cov2d = T * Vrk * transpose(T);
        float a = cov2d[0][0] + 0.3, b = cov2d[0][1], d = cov2d[1][1] + 0.3;
        float mid = 0.5 * (a + d), radius = length(vec2(0.5 * (a - d), b));
        float l1 = mid + radius, l2 = max(mid - radius, 0.1);
        if (isnan(l1) || isinf(l1) || isnan(b) || isinf(b) || l1 > 1e7) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
        vec2 dir = normalize(abs(b) < 1e-9 ? vec2(1.0, 0.0) : vec2(b, l1 - a));
        vec2 major = min(sqrt(l1), 1024.0) * dir, minor = min(sqrt(l2), 1024.0) * vec2(-dir.y, dir.x);
        vPos = 3.0 * position.xy;
        vec2 offset = (vPos.x * major + vPos.y * minor) * 2.0 / viewport;
        gl_Position = vec4(clipPos.xy / clipPos.w + offset, 0.0, 1.0);
        vColor = texelFetch(tD, uv, 0);
      }`,
    fragmentShader: `
      precision highp float; in vec4 vColor; in vec2 vPos; out vec4 fragColor;
      void main() {
        float p = dot(vPos, vPos);
        if (p > 9.0) discard;
        float alpha = min(0.99, vColor.a * exp(-0.5 * p));
        if (alpha < 1.0 / 255.0) discard;
        fragColor = vec4(vColor.rgb * alpha, alpha);
      }`,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  // sorting
  let busy = false, pending = null, sortId = 0, lastKey = '';
  const worker = makeSorter(res => {
    idxAttr.array = res.order; idxAttr.needsUpdate = true;
    if (mesh.onSorted) mesh.onSorted();
    busy = false;
    if (pending) { const v = pending; pending = null; mesh.requestSort(v); }
  });
  worker.post({ centers: data.centers, n: data.n });
  mesh.requestSort = viewMatrix => {
    const e = viewMatrix.elements;
    const key = [e[2], e[6], e[10], e[14]].map(v => v.toFixed(3)).join(',');
    if (key === lastKey) return; lastKey = key;
    if (busy) { pending = viewMatrix.clone(); return; }
    busy = true; worker.post({ view: Array.from(e), id: ++sortId });
  };
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    mat.uniforms.viewport.value.copy(size);
    mat.uniforms.focal.value.set(camera.projectionMatrix.elements[0] * size.x / 2, camera.projectionMatrix.elements[5] * size.y / 2);
    mesh.requestSort(camera.matrixWorldInverse);
  };
  mesh.disposeAll = () => { worker.terminate(); quad.dispose(); mat.dispose(); [tA, tB, tC, tD].forEach(t => t.dispose()); };
  return mesh;
}

/* Pages opened straight from disk (file://) may not import ES modules or fetch() files. three.js is therefore loaded as a
   classic script (assets/vendor/*.classic.js, made by make_classic_three.py; the module import is the fallback, used by the
   preview copies), and the offline package ships each reconstruction as a script, assets/wsp/<id>.wsp.js (base64). */
const loadScript = src => new Promise((res, rej) => {
  const el = document.createElement('script'); el.src = src; el.async = true;
  el.onload = () => { el.remove(); res(); }; el.onerror = () => { el.remove(); rej(new Error(`could not load ${src}`)); };
  document.head.appendChild(el);
});
let THREE_P = null;
function getThree() {
  return THREE_P = THREE_P || (async () => {
    try {
      if (!window.THREE) await loadScript('assets/vendor/three.classic.js');
      if (!window.THREE_OrbitControls) await loadScript('assets/vendor/OrbitControls.classic.js');
      return [window.THREE, { OrbitControls: window.THREE_OrbitControls }];
    } catch (e) {
      return Promise.all([import('three'), import('three/addons/controls/OrbitControls.js')]);
    }
  })();
}
const b64ToBuffer = b64 => { const bin = atob(b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return bytes.buffer; };

async function fetchWSP(id) {
  if (WSP_EXT === 'txt') {   // preview copy: base64 parts <id>.0.txt, <id>.1.txt, ...
    const parts = [];
    for (let k = 0; k < (window.WSP_PARTS || 99); k++) {
      const r = await fetch(`assets/wsp/${id}.${k}.txt`);
      if (!r.ok) break;
      parts.push(await r.text());
    }
    if (!parts.length) throw new Error('missing');
    const bin = atob(parts.join('').replace(/\s+/g, '')), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  if (location.protocol !== 'file:') {
    try { const r = await fetch(`assets/wsp/${id}.wsp`); if (r.ok) return await r.arrayBuffer(); } catch (e) { /* fall through */ }
  }
  window.__WSP = window.__WSP || {};   // offline copy: assets/wsp/<id>.wsp.js sets window.__WSP[id] = '<base64>'
  if (!window.__WSP[id]) await loadScript(`assets/wsp/${id}.wsp.js`);
  const b64 = window.__WSP[id]; delete window.__WSP[id];
  if (!b64) throw new Error('missing');
  return b64ToBuffer(b64);
}

/* Progressive 3D (2026-12-01): the .wsp files store their Gaussians most visible first, column by column (positions,
   scales, rotations, colours). Each is published as two parts (scripts/make_wsp_parts.py): <id>.p0.wsp, a complete file with
   the first K Gaussians, drawn right away, and <id>.p1.wsp, the rest of every column, which completes the same arrays.
   Both are ordinary files (GitHub Pages compresses them), so nothing is downloaded twice. Pages opened from disk or as
   previews, or a missing part, load the whole <id>.wsp as before (fetchWSP). */
async function fetchWSPProgressive(id, onPreview) {
  if (location.protocol === 'file:' || WSP_EXT === 'txt') return fetchWSP(id);
  const per = [6, 3, 4, 4];
  // a part that fails (GitHub Pages answers 503 now and then under load) is asked for again, twice, before giving up
  // (2026-12-02: the whole .wsp it falls back to is not published, so one failed request used to stop the 3D view)
  const getPart = async (url, tries = 3) => {
    for (let i = 0; ; i++) {
      try { const r = await fetch(url); if (r.ok) return await r.arrayBuffer(); if (r.status === 404 || i >= tries - 1) throw new Error(`HTTP ${r.status}`); }
      catch (e) { if (i >= tries - 1 || /HTTP 404/.test(e.message)) throw e; }
      await new Promise(res => setTimeout(res, 800 * (i + 1)));
    }
  };
  try {
    const pre = new Uint8Array(await getPart(`assets/wsp/${id}.p0.wsp`));
    const p1 = getPart(`assets/wsp/${id}.p1.wsp`);
    try { onPreview(pre.buffer); } catch (e) { /* the preview is optional */ }
    const rest = new Uint8Array(await p1), dv = new DataView(rest.buffer);
    if (String.fromCharCode(...rest.subarray(0, 4)) !== 'WSPR') throw new Error('bad part');
    const n = dv.getUint32(4, true), K = dv.getUint32(8, true);
    const full = new Uint8Array(32 + n * 17); full.set(pre.subarray(0, 32)); new DataView(full.buffer).setUint32(4, n, true);
    let o = 32, oa = 32, ob = 32;
    per.forEach(p => { full.set(pre.subarray(oa, oa + K * p), o); full.set(rest.subarray(ob, ob + (n - K) * p), o + K * p); o += n * p; oa += K * p; ob += (n - K) * p; });
    return full.buffer;
  } catch (e) {
    return fetchWSP(id);
  }
}

async function init3D(card) {
  if (!card) return null;
  const host = card.querySelector('.view3d');
  const note = card.querySelector('.view3d-status');
  let THREE, OrbitControls;
  try {
    [THREE, { OrbitControls }] = await getThree();
  } catch (e) { card.hidden = true; return null; }

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false }); } catch (e) { renderer = null; }   // no WebGL in this browser
  if (!renderer || !renderer.capabilities.isWebGL2) { card.hidden = true; return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const scene3 = new THREE.Scene();
  scene3.background = new THREE.Color('#14161c');
  const camera = new THREE.PerspectiveCamera(50, 2, 0.02, 200);
  const HOME = { pos: [2.0, 0.9, 2.6], target: [2.0, 0.5, -3.0] };
  camera.position.set(...HOME.pos);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...HOME.target);
  controls.enableDamping = true; controls.dampingFactor = 0.12;
  // the captures are forward-facing: keep the orbit near the captured viewing directions, where the reconstruction is valid
  controls.minAzimuthAngle = -0.6; controls.maxAzimuthAngle = 0.6;
  controls.minPolarAngle = 1.05; controls.maxPolarAngle = 2.0;
  controls.minDistance = 1.0; controls.maxDistance = 9;

  const ov = cameraOverlay(THREE, scene3);

  let currentId = null, showRecon = true, splat = null, loadToken = 0;
  // which reconstruction: 'all' = 3DGS on all of the scene's photos (assets/wsp/<id>.wsp),
  // 'g25' = AD-GS + RoMa on the 510 grid photos only (assets/wsp/<id>__g25.wsp)
  let src = 'all';   // assets/wsp/<scene>.wsp
  const cache = {};
  async function setRecon(sceneId) {
    const id = sceneId && src === 'g25' ? `${sceneId}__g25` : sceneId;
    const token = ++loadToken;
    if (splat) { scene3.remove(splat); splat = null; }
    if (!showRecon) { note.textContent = ''; return; }
    note.textContent = 'Loading the reconstruction…';
    try {
      if (!cache[id]) {
        let preview = null;   // shown while the rest of the file arrives (fetchWSPProgressive)
        const buf = await fetchWSPProgressive(id, pbuf => {
          if (token !== loadToken) return;
          preview = makeSplatMesh(THREE, parseWSP(pbuf));
          if (splat) scene3.remove(splat);
          splat = preview; scene3.add(splat);
          note.textContent = 'Loading the full reconstruction…';
        });
        const data = parseWSP(buf);
        cache[id] = makeSplatMesh(THREE, data);
        cache[id].userData.n = data.n;
        if (preview) { if (splat === preview) { scene3.remove(preview); splat = null; } if (preview.disposeAll) preview.disposeAll(); }
      }
      if (token !== loadToken) return;
      splat = cache[id]; scene3.add(splat); window.__dbg = { splat, renderer, camera, THREE };
      note.textContent = '';
    } catch (e) {
      console.error('3D reconstruction:', e);
      if (token === loadToken) note.textContent = `The reconstruction could not be loaded in this browser (${(e && e.message) || e}); cameras are still shown.`;
    }
  }

  let visible = false;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(host);
  renderer.setAnimationLoop(() => { if (!visible) return; controls.update(); renderer.render(scene3, camera); });

  // property handlers (not addEventListener) so that a viewer re-created in the same card replaces them
  card.querySelector('.view3d-reset').onclick = () => { camera.position.set(...HOME.pos); controls.target.set(...HOME.target); controls.update(); };
  const toggle = card.querySelector('.view3d-points');
  toggle.checked = true;
  toggle.onchange = () => { showRecon = toggle.checked; setRecon(currentId); };
  const srcBtns = [...card.querySelectorAll('.view3d-src')];
  srcBtns.forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.src === src));
    b.onclick = () => {
      if (b.dataset.src === src) return;
      src = b.dataset.src; srcBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      if (!showRecon) { showRecon = true; toggle.checked = true; }
      setRecon(currentId);
    };
  });
  const fs = card.querySelector('.view3d-full');
  if (fs) fs.onclick = () => toggleViewFull(card.querySelector('.view3d'), fs);

  return {
    update(scene, sel) {
      if (scene.id !== currentId) { currentId = scene.id; setRecon(scene.id); }
      ov.update(scene, sel);
    },
    dispose() {
      loadToken++; renderer.setAnimationLoop(null); controls.dispose(); ro.disconnect(); io.disconnect();
      Object.values(cache).forEach(m => m.disposeAll && m.disposeAll());
      renderer.dispose(); renderer.domElement.remove(); note.textContent = '';
    },
  };
}

/* camera rig overlay (capture volume, grid positions, selected training cameras, test views), shared by both 3D viewers */
function cameraOverlay(THREE, scene3) {
  const overlay = o => { o.renderOrder = 1000; return o; };
  const box = overlay(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4, 1, 1.25)), new THREE.LineBasicMaterial({ color: 0x8c94a3, transparent: true, opacity: 0.7, depthTest: false, depthWrite: false })));
  box.position.set(2, 0.5, 0.625);
  scene3.add(box);
  const groups = {};
  const replace = (key, obj) => {
    if (groups[key]) { scene3.remove(groups[key]); groups[key].traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    groups[key] = obj; if (obj) scene3.add(obj);
  };
  const geom = arr => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr.flat(), 3)); return g; };
  const pts = (arr, color, size, opacity = 1) => overlay(new THREE.Points(geom(arr), new THREE.PointsMaterial({ color, size, sizeAttenuation: true, transparent: true, opacity, depthTest: false, depthWrite: false })));
  const line = (arr, color, opacity = 1) => overlay(new THREE.Line(geom(arr), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false })));
  // WebGL lines are 1 px wide: draw test paths as a dense trail of points (every 1 cm) so they stay visible on busy scenes
  const trail = (arr, color, size, opacity = 1) => {
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      out.push(arr[i]);
      if (i + 1 < arr.length) {
        const a = arr[i], b = arr[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = Math.min(200, Math.floor(d / 0.01));
        for (let j = 1; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k, a[2] + (b[2] - a[2]) * j / k]);
      }
    }
    return pts(out, color, size, opacity);
  };
  const frustums = (centres, color, opacity = 1) => {
    const w = 0.075, h = 0.05, d = 0.11, v = [];
    centres.forEach(([x, y, z]) => {
      const c = [[x - w, y - h, z - d], [x + w, y - h, z - d], [x + w, y + h, z - d], [x - w, y + h, z - d]];
      c.forEach((p, i) => { v.push([x, y, z], p, p, c[(i + 1) % 4]); });
    });
    return overlay(new THREE.LineSegments(geom(v), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false })));
  };
  return {
    replace, pts, frustums,
    update(scene, sel) {
      replace('grid', pts(scene.grid.map(n => gridXYZ(n).map(v => v * 0.25)), 0xc9ced8, 0.022, 0.8));
      const tests = new THREE.Group();
      const fam = (prefix, strong) => Object.entries(scene.plot).filter(([k]) => k === prefix || k.startsWith(prefix + '_')).forEach(([, p]) => {
        if (prefix === 'random' || prefix === 'perturb') tests.add(pts(p, TEST_COLOR(), strong ? 0.05 : 0.035, strong ? 1 : 0.75));
        else tests.add(trail(p, TEST_COLOR(), strong ? 0.035 : 0.025, strong ? 1 : 0.8));
      });
      (sel.paired || []).forEach(f => fam(f, false));
      if (sel.testOnly) fam(sel.testOnly, true);
      let centres = [];
      if (sel.dense) {
        centres = sel.dense.map(i => denseX(scene, i));
        tests.add(pts([denseX(scene, sel.target)], TEST_COLOR(), 0.07));
      } else if (!sel.testOnly) centres = sel.names.map(n => gridXYZ(n).map(v => v * 0.25));
      replace('tests', tests);
      replace('sel', centres.length ? frustums(centres, cssVar('--train-color-3d', '#5aa9ff')) : null);
    },
  };
}

/* ---------- 3D viewer, 'views' mode (index_views.html): pre-rendered backdrops + an exactly matching camera overlay ----------
   The backdrops are rendered offline from the full 3DGS model (render_orbit_views.py) on a 9 x 5 grid of orbit angles.
   Dragging snaps to the nearest one; the overlay camera takes exactly that pose, so cameras and scene line up.
   Zoom narrows the field of view and scales the image about its centre, which keeps them aligned. Click a camera: its photo. */
const PHOTO_PACKS = {}, VIEW_PACKS = {};
const VIEWS_GRID = (() => {
  const target = [2.0, 0.5, -3.0], home = [2.0, 0.9, 2.6];
  const off = home.map((v, i) => v - target[i]), radius = Math.hypot(...off), phi0 = Math.acos(off[1] / radius);
  return { target, radius, vfov: 50, home: [4, 2],
           thetas: [...Array(9)].map((_, i) => -0.4 + 0.1 * i), phis: [-2, -1, 0, 1, 2].map(k => phi0 + 0.09 * k) };
})();

async function initViews3D(card) {
  if (!card) return null;
  const host = card.querySelector('.view3d'), note = card.querySelector('.view3d-status');
  let THREE, OrbitControls;
  try {
    [THREE, { OrbitControls }] = await getThree();
  } catch (e) { card.hidden = true; return null; }
  const G = VIEWS_GRID;
  host.classList.add('vmode');
  host.innerHTML = '<div class="v3d-stage"><div class="v3d-bgwrap"><img class="v3d-bg" alt=""><img class="v3d-bg" alt=""></div>' +
    '<div class="v3d-photo" hidden><button type="button" class="v3d-x" aria-label="Close the photo">×</button><img alt=""><div class="v3d-cap"></div></div>' +
    '<div class="v3d-zoom"><button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button></div></div>';
  const stage = host.querySelector('.v3d-stage'), bgs = [...host.querySelectorAll('.v3d-bg')], bgwrap = host.querySelector('.v3d-bgwrap');
  const photo = host.querySelector('.v3d-photo'), tip = document.getElementById('tooltip');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0x000000, 0);
  stage.insertBefore(renderer.domElement, photo);
  const scene3 = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(G.vfov, 16 / 9, 0.02, 200);   // rendered: always at a grid pose
  const proxy = new THREE.PerspectiveCamera(G.vfov, 16 / 9, 0.02, 200);    // moved by OrbitControls, never rendered
  const T = new THREE.Vector3(...G.target);
  const poseAt = (i, j) => { const th = G.thetas[i], ph = G.phis[j];
    return new THREE.Vector3(T.x + G.radius * Math.sin(ph) * Math.sin(th), T.y + G.radius * Math.cos(ph), T.z + G.radius * Math.sin(ph) * Math.cos(th)); };
  const controls = new OrbitControls(proxy, renderer.domElement);
  controls.target.copy(T); controls.enablePan = false; controls.enableZoom = false; controls.rotateSpeed = 0.3;
  controls.minAzimuthAngle = G.thetas[0] - 0.05; controls.maxAzimuthAngle = G.thetas[G.thetas.length - 1] + 0.05;
  controls.minPolarAngle = G.phis[0] - 0.045; controls.maxPolarAngle = G.phis[G.phis.length - 1] + 0.045;
  const home = () => { proxy.position.copy(poseAt(...G.home)); proxy.lookAt(T); controls.update(); };
  home();
  const ov = cameraOverlay(THREE, scene3);

  let dirty = true, visible = false, sceneId = null, scene = null, cur = [-1, -1], front = 0, pending = '', zoom = 1, showBg = true;
  const url = (i, j) => `assets/views/${sceneId}/v_${i}_${j}.webp`;
  const setCam = (i, j) => { camera.position.copy(poseAt(i, j)); camera.lookAt(T); camera.updateMatrixWorld(); dirty = true; };
  setCam(...G.home);
  const viewPack = id => (VIEW_PACKS[id] = VIEW_PACKS[id] || fetch(`assets/views/${id}.json`).then(r => r.json()).catch(() => ({})));
  function swapTo(i, j) {   // load the backdrop, then switch image and overlay pose together
    const key = `${sceneId}/${i}_${j}`; pending = key;
    const go = u => {
      if (pending !== key) return;
      const back = bgs[1 - front];
      back.src = u;
      (back.decode ? back.decode() : Promise.resolve()).catch(() => {}).then(() => {
        if (pending !== key) return;
        back.classList.add('on'); bgs[front].classList.remove('on'); front = 1 - front;
        setCam(i, j);
      });
    };
    if (window.VIEW_PACK) viewPack(sceneId).then(p => go(p[`v_${i}_${j}`] || '')); else go(url(i, j));   // preview copy: one JSON per scene
  }
  const nearest = (arr, v) => arr.reduce((b, x, k) => (Math.abs(x - v) < Math.abs(arr[b] - v) ? k : b), 0);
  function snap(force) {
    const i = nearest(G.thetas, controls.getAzimuthalAngle()), j = nearest(G.phis, controls.getPolarAngle());
    if (!force && i === cur[0] && j === cur[1]) return;
    cur = [i, j];
    if (sceneId && showBg) swapTo(i, j); else setCam(i, j);
  }
  controls.addEventListener('change', () => snap(false));
  function preload() {   // the scene's other backdrops, nearest first, so dragging is smooth
    if (window.VIEW_PACK) return;   // the pack is one file
    const id = sceneId, order = [];
    G.thetas.forEach((_, i) => G.phis.forEach((_, j) => order.push([Math.abs(i - cur[0]) + Math.abs(j - cur[1]), i, j])));
    order.sort((a, b) => a[0] - b[0]);
    let k = 0;
    const next = () => { if (id !== sceneId || k >= order.length) return; const im = new Image(); im.onload = im.onerror = next; im.src = url(order[k][1], order[k][2]); k++; };
    for (let p = 0; p < 4; p++) next();
  }
  function setZoom(z) {
    zoom = Math.min(2.2, Math.max(1, z));
    camera.fov = 2 * Math.atan(Math.tan(G.vfov * Math.PI / 360) / zoom) * 180 / Math.PI; camera.updateProjectionMatrix();
    bgs.forEach(b => { b.style.transform = `scale(${zoom})`; }); dirty = true;
  }
  host.querySelectorAll('.v3d-zoom button').forEach(b => { b.onclick = () => setZoom(zoom * (b.dataset.z > 0 ? 1.25 : 0.8)); });
  renderer.domElement.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  const touches = new Map(); let pinch0 = 0, zoom0 = 1;
  renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom0 = zoom; } });
  renderer.domElement.addEventListener('pointermove', e => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2 && pinch0) { const [a, b] = [...touches.values()]; setZoom(zoom0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0); } });
  const endTouch = e => { touches.delete(e.pointerId); if (touches.size < 2) pinch0 = 0; };
  renderer.domElement.addEventListener('pointerup', endTouch); renderer.domElement.addEventListener('pointercancel', endTouch);

  // pick a grid camera: nearest projected position within 14 px (closest to the viewer on ties)
  const v3 = new THREE.Vector3();
  function pick(e) {
    if (!scene) return null;
    const r = renderer.domElement.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = Infinity, bz = Infinity;
    scene.grid.forEach(n => {
      const p = gridXYZ(n).map(v => v * 0.25); v3.set(...p).project(camera);
      const sx = (v3.x + 1) / 2 * r.width, sy = (1 - v3.y) / 2 * r.height, d = (sx - mx) ** 2 + (sy - my) ** 2;
      if (d > 14 * 14) return;
      if (d < bd - 9 || (Math.abs(d - bd) <= 9 && v3.z < bz)) { best = n; bd = d; bz = v3.z; }
    });
    return best;
  }
  let hoverName = null;
  const mark = (key, n, color, opacity) => ov.replace(key, n ? ov.frustums([gridXYZ(n).map(v => v * 0.25)], color, opacity) : null);
  const down = { x: 0, y: 0, on: false };
  renderer.domElement.addEventListener('pointerdown', e => { down.on = true; down.x = e.clientX; down.y = e.clientY; });
  renderer.domElement.addEventListener('pointermove', e => {
    if (down.on) return;
    const n = pick(e);
    if (n !== hoverName) { hoverName = n; mark('hover', n, 0xffffff, 0.9); dirty = true; renderer.domElement.style.cursor = n ? 'pointer' : 'grab'; }
    if (n && tip) { tip.textContent = `${n} · click to see the photo`; tip.style.left = `${e.clientX + 12}px`; tip.style.top = `${e.clientY + 12}px`; tip.style.opacity = 1; }
    else if (tip) tip.style.opacity = 0;
  });
  renderer.domElement.addEventListener('pointerleave', () => { if (tip) tip.style.opacity = 0; if (hoverName) { hoverName = null; mark('hover', null); dirty = true; } });
  renderer.domElement.addEventListener('pointerup', e => {
    if (down.on && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) { const n = pick(e); if (n) showPhoto(n); }
    down.on = false;
  });
  function showPhoto(n) {
    const [x, y, z] = gridXYZ(n);
    const im = photo.querySelector('img'), id = sceneId;
    if (window.PHOTO_PACK) {   // preview copy: one JSON of data URLs per scene
      PHOTO_PACKS[id] = PHOTO_PACKS[id] || fetch(`assets/photos/${id}.json`).then(r => r.json()).catch(() => ({}));
      im.removeAttribute('src'); PHOTO_PACKS[id].then(p => { if (sceneId === id) { if (p[n]) im.src = p[n]; else im.onerror.call(im); } });
    } else im.src = `assets/photos/${id}/${n.replace(/\.png$/, '.webp')}`;
    photo.querySelector('.v3d-cap').innerHTML = `<b>${n.replace(/\.png$/, '')}</b><span>x ${(x * 0.25).toFixed(2)} m · ${(0.75 + y * 0.25).toFixed(2)} m high · Z${z}</span>`;
    photo.hidden = false; mark('picked', n, 0xffd166, 1); dirty = true;
  }
  photo.querySelector('.v3d-x').onclick = () => { photo.hidden = true; mark('picked', null); dirty = true; };
  window.__v3d = { cur: () => cur.slice(), project(n) {   // test hook: page coordinates of a grid camera
    const r = renderer.domElement.getBoundingClientRect(); v3.set(...gridXYZ(n).map(v => v * 0.25)).project(camera);
    return { x: r.left + (v3.x + 1) / 2 * r.width, y: r.top + (1 - v3.y) / 2 * r.height }; } };
  photo.querySelector('img').onerror = function () { this.removeAttribute('src'); photo.querySelector('.v3d-cap').insertAdjacentHTML('beforeend', '<br>(photo not available)'); };

  function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (w && h) { renderer.setSize(w, h, false); dirty = true; } }
  const ro = new ResizeObserver(resize); ro.observe(stage);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(stage);
  renderer.setAnimationLoop(() => { if (!visible) return; controls.update(); if (dirty) { renderer.render(scene3, camera); dirty = false; } });

  card.querySelector('.view3d-reset').onclick = () => { home(); setZoom(1); snap(true); };
  const toggle = card.querySelector('.view3d-points');
  toggle.checked = true;
  toggle.onchange = () => { showBg = toggle.checked; bgwrap.hidden = !showBg; if (showBg) snap(true); };
  const fs = card.querySelector('.view3d-full');
  if (fs) fs.onclick = () => toggleViewFull(host, fs);
  note.textContent = '';

  return {
    update(sc, sel) {
      scene = sc;
      if (sc.id !== sceneId) { sceneId = sc.id; photo.hidden = true; mark('picked', null); bgs.forEach(b => b.classList.remove('on')); snap(true); preload(); }
      ov.update(sc, sel); if (hoverName) mark('hover', hoverName, 0xffffff, 0.9); dirty = true;
    },
    dispose() {
      sceneId = null; renderer.setAnimationLoop(null); controls.dispose(); ro.disconnect(); io.disconnect();
      renderer.dispose(); host.innerHTML = ''; host.classList.remove('vmode'); if (tip) tip.style.opacity = 0;
    },
  };
}

/* 'views' page: rendered views by default, with a button to switch to the live reconstruction and back */
function initSceneView(card) {
  if (!card) return Promise.resolve(null);
  const btn = card.querySelector('.view3d-mode'), title = card.querySelector('.view3d-hint');
  let impl = null, last = null, mode = 'views', busy = false;
  async function start() {
    if (impl) impl.dispose();
    impl = await (mode === 'views' ? initViews3D(card) : init3D(card));
    if (btn) btn.textContent = mode === 'views' ? 'Interactive 3D' : 'Rendered views';
    card.querySelectorAll('.view3d-src').forEach(b => { b.hidden = mode === 'views'; });
    if (title) title.textContent = mode === 'views' ? '3D view · drag to look around, scroll or pinch to zoom, click a camera to see its photo'
                                                     : 'Interactive 3D · live reconstruction · drag to orbit, scroll to zoom, right-drag to pan';
    if (impl && last) impl.update(...last);
  }
  if (btn && window.NO_LIVE3D) btn.hidden = true;   // preview copy: no room for the live reconstructions
  if (btn) btn.onclick = () => { if (busy) return; busy = true; mode = mode === 'views' ? 'live' : 'views'; start().finally(() => { busy = false; }); };
  return start().then(() => ({ update(scene, sel) { last = [scene, sel]; if (impl) impl.update(scene, sel); } }));
}

function initViewer(scenes) {
  const root = document.getElementById('viewer');
  if (!root) return;
  const st = { scene: Math.max(0, scenes.findIndex(s => s.id === root.dataset.default)), cat: 'line', z: 1, spacing: 50, half: 10, nviews: 6, test: 'dense_0' };   // data-default (build_site.py)
  const tip = document.getElementById('tooltip');
  let view3d = null;
  const card3d = document.getElementById('vc-3d');
  // the 3D view (three.js + a 13-20 MB model per scene) loads only when the reader asks for it (user, 2026-12-01):
  // until then the scene's photo is shown under a "Load the 3D view" button; afterwards scene changes load as before
  let gate = null;
  if (card3d) {
    gate = document.createElement('div'); gate.className = 'view3d-gate';
    gate.innerHTML = '<button type="button" class="btn view3d-load">Load the 3D view</button><span>about 15–20 MB per scene</span>';
    card3d.querySelector('.view3d').appendChild(gate);
    const go = gate.querySelector('button');
    go.addEventListener('click', () => {
      go.disabled = true; go.textContent = 'Loading the 3D view…';
      (window.VIEWER_MODE === 'views' ? initSceneView : init3D)(card3d).then(v => { if (gate) { gate.remove(); gate = null; } view3d = v; if (v) render(); });
    });
  }

  const chipRow = (container, items, key, onPick) => {
    container.innerHTML = '';
    items.forEach(([val, label, disabled]) => {
      const b = document.createElement('button');
      b.className = 'chip'; b.type = 'button'; b.textContent = label;
      b.setAttribute('aria-pressed', String(st[key] === val));
      if (disabled) { b.disabled = true; b.style.opacity = 0.4; }
      b.addEventListener('click', () => { st[key] = val; onPick(); });
      container.appendChild(b);
    });
  };

  const $ = id => document.getElementById(id);
  function renderControls() {
    const scene = scenes[st.scene];
    chipRow($('vc-scene'), scenes.map((s, i) => [i, s.name]), 'scene', render);
    chipRow($('vc-cat'), CATEGORIES, 'cat', render);
    const params = $('vc-params');
    params.innerHTML = '';
    const group = (label, items, key) => {
      const d = document.createElement('div');
      d.innerHTML = `<div class="ctl-label">${label}</div><div class="chips"></div>`;
      params.appendChild(d);
      chipRow(d.querySelector('.chips'), items, key, render);
    };
    if (st.cat === 'line' || st.cat === 'plane') group('Depth layer', [0, 1, 2, 3, 4, 5].map(z => [z, `Z${z}`]), 'z');
    if (['line', 'plane', 'volume'].includes(st.cat)) group('Camera spacing', SPACINGS.map(s => [s, `${s} cm`]), 'spacing');
    if (st.cat === 'twoview') {
      const halves = Object.keys(scene.dense_line_configs).filter(k => k.startsWith('2views_')).map(k => +k.slice(7, -2)).sort((a, b) => a - b);
      if (!halves.includes(st.half)) st.half = halves[0];
      group('Separation between the two views', halves.map(h => [h, `${2 * h} cm`]), 'half');
    }
    if (st.cat === 'viewcount') {
      const ok = n => !!scene.dense_line_configs[n === 2 ? '2views_5cm' : `5cm_${n}views`];
      if (!ok(st.nviews)) st.nviews = [2, 4, 6, 8, 10].filter(ok).pop() || 2;
      group('Number of training views', [2, 4, 6, 8, 10].map(n => [n, `${n}`, !ok(n)]), 'nviews');
    }
    if (st.cat === 'tests') group('Test set', TESTS.map(([k, l]) => [k, l]), 'test');
  }

  function drawPlot(svg, scene, sel, view) {
    svg.innerHTML = '';
    const W = 640, H = view === 'front' ? 230 : 250, m = { l: 46, r: 12, t: 12, b: 34 };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const xr = [-0.25, 4.25];
    const vr = view === 'front' ? [-0.3, 1.3] : [1.45, -0.6]; // front: height up; top: depth with Z0 near the top
    const X = x => m.l + (x - xr[0]) / (xr[1] - xr[0]) * (W - m.l - m.r);
    const V = v => view === 'front'
      ? H - m.b - (v - vr[0]) / (vr[1] - vr[0]) * (H - m.t - m.b)
      : m.t + (v - vr[1]) / (vr[0] - vr[1]) * (H - m.t - m.b);
    const pv = p => view === 'front' ? p[1] : p[2];
    // axes and grid lines
    const g = el('g', {}, svg);
    [0, 1, 2, 3, 4].forEach(x => {
      el('line', { x1: X(x), x2: X(x), y1: m.t, y2: H - m.b, stroke: '#eef0f4' }, g);
      el('text', { x: X(x), y: H - m.b + 16, 'text-anchor': 'middle', 'font-size': 11, fill: '#7a8293' }, g).textContent = `${x} m`;
    });
    const ticks = view === 'front' ? [[0, '0.75 m'], [0.5, '1.25 m'], [1, '1.75 m']] : [0, 1, 2, 3, 4, 5].map(z => [z * 0.25, `Z${z}`]);
    ticks.forEach(([v, lab]) => {
      el('line', { x1: m.l, x2: W - m.r, y1: V(v), y2: V(v), stroke: '#eef0f4' }, g);
      el('text', { x: m.l - 6, y: V(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#7a8293' }, g).textContent = lab;
    });
    el('text', { x: W - m.r, y: H - 6, 'text-anchor': 'end', 'font-size': 11, fill: '#7a8293' }, g).textContent = 'horizontal position along the grid';
    if (view === 'top') el('text', { x: W - m.r - 2, y: m.t + 10, 'text-anchor': 'end', 'font-size': 11, fill: '#7a8293' }, g).textContent = 'scene side (cameras face up)';

    // all grid cameras
    const gg = el('g', {}, svg);
    scene.grid.forEach(n => {
      const [x, y, z] = gridXYZ(n);
      el('circle', { cx: X(x * 0.25), cy: V(view === 'front' ? y * 0.25 : z * 0.25), r: 2.2, fill: '#c9ced8' }, gg);
    });

    const testColor = TEST_COLOR(), trainColor = TRAIN_COLOR();
    const drawFamily = (prefix, strong) => {
      Object.entries(scene.plot).filter(([k]) => k === prefix || k.startsWith(prefix + '_')).forEach(([k, pts]) => {
        if (prefix === 'random' || prefix === 'perturb') {
          pts.forEach(p => el('circle', { cx: X(p[0]), cy: V(pv(p)), r: strong ? 3.2 : 2.4, fill: testColor, 'fill-opacity': strong ? 0.9 : 0.35 }, svg));
        } else {
          el('polyline', {
            points: pts.map(p => `${X(p[0]).toFixed(1)},${V(pv(p)).toFixed(1)}`).join(' '), fill: 'none', stroke: testColor,
            'stroke-width': strong ? 2.5 : 1.6, 'stroke-opacity': strong ? 0.95 : 0.4, 'stroke-dasharray': strong ? '' : '5 4', 'stroke-linecap': 'round',
          }, svg);
        }
      });
    };
    (sel.paired || []).forEach(f => drawFamily(f, false));
    if (sel.testOnly) drawFamily(sel.testOnly, true);

    // selected training cameras
    const hits = [];
    if (sel.dense) {
      sel.dense.forEach(i => hits.push([denseX(scene, i), `dense_0_${pad(i, 3)}.png`]));
      const tp = denseX(scene, sel.target);
      const s = 7, cx = X(tp[0]), cy = V(pv(tp));
      el('path', { d: `M${cx} ${cy - s}L${cx + s} ${cy}L${cx} ${cy + s}L${cx - s} ${cy}Z`, fill: testColor, stroke: '#fff', 'stroke-width': 2 }, svg);
    } else if (!sel.testOnly) {
      sel.names.forEach(n => { const [x, y, z] = gridXYZ(n); hits.push([[x * 0.25, y * 0.25, z * 0.25], n]); });
    }
    hits.forEach(([p, name]) => {
      const c = el('circle', { cx: X(p[0]), cy: V(pv(p)), r: sel.dense ? 4.5 : 5, fill: trainColor, stroke: '#fff', 'stroke-width': 2 }, svg);
      c.dataset.name = name;
      // larger invisible hit target
      const h = el('circle', { cx: X(p[0]), cy: V(pv(p)), r: 9, fill: 'transparent' }, svg);
      h.dataset.name = name;
    });
  }

  // "Request access" (2026-12-02): fills the request form (#request) with this scene and configuration; the link itself scrolls there

  function render() {
    tip.style.opacity = 0;
    renderControls();
    const scene = scenes[st.scene];
    const sel = selection(scene, st);
    drawPlot($('vc-front'), scene, sel, 'front');
    drawPlot($('vc-top'), scene, sel, 'top');
    if (view3d) view3d.update(scene, sel);
    if (gate) gate.style.backgroundImage = `linear-gradient(rgba(12,14,20,.5), rgba(12,14,20,.5)), url(${scene.thumb})`;
    $('vc-scene-name').textContent = `${scene.name}`;
    $('vc-scene-folder').textContent = `folder ${sceneFolder(scene)} · ${scene.total.toLocaleString()} images in total · download ${sceneFolder(scene)}.zip`;
    $('vc-id').textContent = sel.id;
    $('vc-count').textContent = sel.names.length.toLocaleString();
    $('vc-count-sub').textContent = sel.testOnly ? 'test images' : (sel.names.length === 1 ? 'training image' : 'training images');
    $('vc-desc').textContent = sel.desc;
    $('vc-names').textContent = sel.names.slice(0, 40).join('  ') + (sel.names.length > 40 ? `  … (+${sel.names.length - 40} more)` : '');
    $('vc-access').onclick = () => { if (window.prefillRequest) window.prefillRequest(scene.name, sel.id); };
    $('vc-copy').onclick = () => copyText(sel.names.join('\n')).then(() => toast(`Copied ${sel.names.length} image names`), () => toast('Copy failed: use Download image list instead'));
    $('vc-download').onclick = () => {
      const blob = new Blob([sel.names.join('\n') + '\n'], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `${sceneFolder(scene)}__${sel.id}.txt`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    const legendTest = sel.testOnly ? 'Selected test set' : (sel.dense ? 'Test view' : (sel.paired.length ? `Test set used in the paper (${sel.paired.join(', ')})` : ''));
    $('vc-legend').innerHTML = `<span><i style="background:#c9ced8"></i>All 510 grid positions</span>` +
      (sel.testOnly ? '' : `<span><i style="background:${TRAIN_COLOR()}"></i>Training cameras</span>`) +
      (legendTest ? `<span><i style="background:${TEST_COLOR()}"></i>${legendTest}</span>` : '');
  }

  root.addEventListener('mousemove', e => {
    const n = e.target.dataset && e.target.dataset.name;
    if (n) { tip.textContent = n; tip.style.left = `${e.clientX + 12}px`; tip.style.top = `${e.clientY + 12}px`; tip.style.opacity = 1; }
    else tip.style.opacity = 0;
  });
  root.addEventListener('mouseleave', () => { tip.style.opacity = 0; });
  // Dataset cards ("Camera configurations →") pick a scene here; a pick made before this viewer existed is applied now
  const pick = id => { const i = scenes.findIndex(s => s.id === id); if (i >= 0) st.scene = i; };
  if (window.CFG_SCENE) pick(window.CFG_SCENE);
  window.selectConfigScene = id => { pick(id); render(); };
  render();
}

/* ---------- misc ---------- */
function initLightbox() {
  const lb = document.getElementById('lightbox');
  const img = lb.querySelector('img');
  document.querySelectorAll('.finding img, .figure-wide img').forEach(i => i.addEventListener('click', () => { img.src = i.src; img.alt = i.alt; lb.classList.add('open'); }));
  lb.addEventListener('click', () => lb.classList.remove('open'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') lb.classList.remove('open'); });
}
function initBib() {
  const b = document.getElementById('copy-bib');
  if (b) b.addEventListener('click', () => copyText(document.getElementById('bibtex').textContent.trim()).then(() => toast('BibTeX copied'), () => toast('Copy failed: select the text and copy it')));
}
/* phones and tablets (CSS hides the menu links below 1,100 px, where they do not fit): a "Menu" button opens the same links as a dropdown (2026-12-01).
   The links are copies of the desktop ones, so the desktop menu is untouched. */
function initMobileMenu() {
  const nav = document.querySelector('.topnav'), inner = nav && nav.querySelector('.topnav-inner');
  if (!inner || nav.querySelector('.nav-menu')) return;
  const links = [...inner.querySelectorAll('a.navlink')];
  if (!links.length) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'nav-menu'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'nav-panel');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></svg><span>Menu</span>';
  const panel = document.createElement('div');
  panel.className = 'nav-panel'; panel.id = 'nav-panel'; panel.hidden = true;
  links.forEach(a => panel.appendChild(a.cloneNode(true)));
  const toggle = inner.querySelector('.theme-toggle');
  inner.insertBefore(btn, toggle || null);
  nav.appendChild(panel);
  const set = open => { panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', e => { e.stopPropagation(); set(panel.hidden); });
  panel.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('click', e => { if (!panel.hidden && !nav.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  window.addEventListener('resize', () => { if (window.innerWidth > 1100) set(false); });
}

/* ---------- data access request form (2026-12-02) ----------
   The page is static, so nothing is stored here: the answers become an e-mail to REQUEST_EMAIL that the requester sends
   (mail app, Gmail, Outlook.com, or copied text: a bare mailto does nothing on computers without a mail app). */
function initRequestForm() {
  const f = document.getElementById('req-form');
  if (!f) return;
  const all = f.querySelector('input[name="scene"][value="all"]');
  const picks = [...f.querySelectorAll('input[name="scene"]:not([value="all"])')];
  all.addEventListener('change', () => { if (all.checked) picks.forEach(c => { c.checked = false; }); else if (!picks.some(c => c.checked)) all.checked = true; });
  picks.forEach(c => c.addEventListener('change', () => { all.checked = !picks.some(p => p.checked); }));
  const note = document.getElementById('rf-commercial');
  f.querySelectorAll('input[name="use"]').forEach(r => r.addEventListener('change', () => { note.hidden = f.elements.use.value !== 'Commercial'; }));
  window.prefillRequest = (sceneName, cfg) => {
    picks.forEach(c => { c.checked = c.value === sceneName; });
    all.checked = !picks.some(c => c.checked);
    f.elements.config.value = cfg || '';
  };
  const compose = () => {
    const v = n => (f.elements[n].value || '').trim();
    const scenes = all.checked ? 'All nine scenes' : picks.filter(c => c.checked).map(c => c.value).join(', ');
    const licUrl = new URL('license.html', location.href.startsWith('http') ? location.href : 'https://gurutvapatle.github.io/space-between-views/').href;
    const subject = `${PROJECT_TAG} Data access request: ${v('name')} (${v('org')})`;
    const body = `Data access request for the Pixophilia-IISc dataset\n\n` +
      `Name: ${v('name')}\nE-mail: ${v('email')}\nInstitution or organisation: ${v('org')}\nPosition: ${v('role')}\n` +
      `Intended use: ${f.elements.use.value}\nHow I will use the dataset: ${v('purpose')}\n` +
      `Scenes: ${scenes}\n` + (v('config') ? `Configuration: ${v('config')}\n` : '') +
      `\nI have read and agree to the Pixophilia-IISc Dataset License Agreement (${licUrl}).\n`;
    return { subject, body };
  };
  f.querySelectorAll('[data-via]').forEach(b => b.addEventListener('click', () => {
    if (!f.reportValidity()) return;
    const { subject, body } = compose(), to = REQUEST_EMAIL, cc = REQUEST_CC, e = encodeURIComponent;
    const via = b.dataset.via;
    if (via === 'mailto') location.href = `mailto:${to}?cc=${e(cc)}&subject=${e(subject)}&body=${e(body)}`;
    else if (via === 'gmail') window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${e(to)}&cc=${e(cc)}&su=${e(subject)}&body=${e(body)}`, '_blank', 'noopener');
    else if (via === 'outlook') window.open(`https://outlook.office.com/mail/deeplink/compose?to=${e(to)}&cc=${e(cc)}&subject=${e(subject)}&body=${e(body)}`, '_blank', 'noopener');
    else copyText(`To: ${to}\nCc: ${cc.replace(/,/g, ', ')}\nSubject: ${subject}\n\n${body}`)
      .then(() => toast(`Request copied: paste it into an e-mail to ${to}`), () => toast(`Copy failed: please e-mail ${to}`));
  }));
  f.addEventListener('submit', ev => ev.preventDefault());   // Enter in a field must not reload the page
}

function initNav() {
  initMobileMenu();
  const links = [...document.querySelectorAll('.topnav a.navlink')];
  const targets = links.map(a => document.querySelector(a.getAttribute('href')));
  const onScroll = () => {
    let cur = -1;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < 120) cur = i; });
    links.forEach((a, i) => a.classList.toggle('current', i === cur));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  // in-page links: sections above the target load lazily while the page scrolls and can change height (Explore widgets,
  // 3D viewer), so the smooth scroll may stop short or overshoot; once it settles, correct the position
  // (only after the scroll has stopped; a newer click or the reader's own scrolling cancels the check)
  const pad = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  let gen = 0;
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => {
    const t = a.getAttribute('href').length > 1 && document.querySelector(a.getAttribute('href'));
    if (!t) return;
    const me = ++gen;
    let user = false, last = -1, still = 0, n = 0;
    const stop = () => { user = true; };
    ['wheel', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, stop, { once: true, passive: true }));
    // Back/Forward also ends it (the link's own navigation fires popstate too, with location.hash = the link's target)
    const onPop = () => { if (location.hash !== a.getAttribute('href')) stop(); };
    window.addEventListener('popstate', onPop);
    const tick = () => {
      if (user || me !== gen || ++n > 30) { window.removeEventListener('popstate', onPop); return; }   // gives up after about 4.5 s
      still = window.scrollY === last ? still + 1 : 0; last = window.scrollY;
      if (still >= 2) {                                      // stopped for 300 ms
        const d = t.getBoundingClientRect().top - pad();
        if (Math.abs(d) > 6 && window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 2 || d < -6) { window.scrollBy({ top: d, behavior: 'instant' }); still = 0; }
      }
      setTimeout(tick, 150);
    };
    setTimeout(tick, 150);
  }));
}

/* ---------- image compare slider (ground truth vs render) ---------- */
function initImageCompare(root) {
  const top = root.querySelector('.imgcmp-top');
  const bar = root.querySelector('.imgcmp-bar');
  const set = p => {
    p = Math.max(0, Math.min(100, p));
    top.style.clipPath = `inset(0 ${100 - p}% 0 0)`;
    bar.style.left = `${p}%`;
    root.dataset.pos = p;
  };
  const fromEvent = e => { const r = root.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
  root.addEventListener('pointerdown', e => { root.setPointerCapture(e.pointerId); fromEvent(e); });
  root.addEventListener('pointermove', e => { if (root.hasPointerCapture(e.pointerId)) fromEvent(e); });
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') set(Number(root.dataset.pos) - 5);
    if (e.key === 'ArrowRight') set(Number(root.dataset.pos) + 5);
  });
  set(50);
}

function methodChips(container, methods, current, onPick) {
  container.innerHTML = '';
  methods.forEach(([k, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = label;
    b.setAttribute('aria-pressed', String(k === current()));
    b.addEventListener('click', () => { onPick(k); methodChips(container, methods, current, onPick); });
    container.appendChild(b);
  });
}

function initTwoView() {
  const root = document.getElementById('twoview');
  if (!root) return;
  const scores = JSON.parse(document.getElementById('two-view-data').textContent);
  const steps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 30, 45];
  const methods = [['nerf', 'NeRF'], ['dsnerf', 'DS-NeRF'], ['3dgs_roma', '3DGS + RoMa'], ['adgs_roma', 'AD-GS + RoMa']];
  let method = 'nerf';
  const slider = root.querySelector('input[type=range]');
  const base = 'assets/interactive/two_view';
  const update = () => {
    const d = steps[Number(slider.value)];
    root.querySelector('.tv-left').src = `${base}/${d}/gt/000.webp`;
    root.querySelector('.tv-right').src = `${base}/${d}/gt/001.webp`;
    root.querySelector('.imgcmp-bottom').src = `${base}/${d}/${method}_test.webp`;
    const v = scores[method] && scores[method][String(d)];
    root.querySelector('.tv-caption').textContent = `Training views ${2 * d} cm apart` + (v === undefined ? '' : ` · ${methods.find(m => m[0] === method)[1]} SSIM ${v.toFixed(3)}`);
  };
  methodChips(root.querySelector('.tv-methods'), methods, () => method, k => { method = k; update(); });
  slider.addEventListener('input', update);
  // preload the neighbouring steps of the current method for smooth sliding
  slider.addEventListener('pointerdown', () => steps.forEach(d => { new Image().src = `${base}/${d}/${method}_test.webp`; }), { once: false });
  update();
  initImageCompare(root.querySelector('.imgcmp'));
}

function initViewCountWidget() {
  const root = document.getElementById('viewcount');
  if (!root) return;
  const scores = JSON.parse(document.getElementById('view-count-data').textContent);
  const counts = [2, 4, 6, 8, 10];
  const methods = [['nerf', 'NeRF'], ['dsnerf', 'DS-NeRF'], ['3dgs', '3DGS'], ['adgs', 'AD-GS']];
  let method = 'nerf';
  const slider = root.querySelector('input[type=range]');
  const update = () => {
    const n = counts[Number(slider.value)];
    root.querySelector('.imgcmp-bottom').src = `assets/interactive/view_count/${n}/${method}.webp`;
    const v = scores[method] && scores[method][String(n)];
    root.querySelector('.vcw-caption').textContent = `${n} training views` + (v === undefined ? '' : ` · ${methods.find(m => m[0] === method)[1]} SSIM ${v.toFixed(3)}`);
  };
  methodChips(root.querySelector('.vcw-methods'), methods, () => method, k => { method = k; update(); });
  slider.addEventListener('input', update);
  update();
  initImageCompare(root.querySelector('.imgcmp'));
}

/* ---------- SSIM chart that follows the teaser videos ---------- */
function initValleyChart() {
  const figure = document.querySelector('.valley-chart');
  if (!figure) return;
  const data = JSON.parse(figure.querySelector('.valley-data').textContent);
  const COLORS = ['#2a78d6', '#eb6834', '#1baf7a'];
  const n = data.series[0].values.length;
  const all = data.series.flatMap(s => s.values);
  const low = Math.floor(Math.min(...all) * 20) / 20, high = Math.min(1, Math.ceil(Math.max(...all) * 20) / 20);
  const plot = figure.querySelector('.valley-plot');
  const legend = figure.querySelector('.legend');
  data.series.forEach((s, k) => legend.insertAdjacentHTML('beforeend', `<span><i style="background:${COLORS[k]}"></i>${s.name}</span>`));
  const tip = figure.querySelector('.valley-tip');
  const videos = [...document.querySelectorAll('.teaser video')];
  let svg, W, M, X, marker, hover;   // rebuilt by draw()
  // desktop and tablets (plot box >= 600 px): the original 960 x 300 drawing, scaled to the box.
  // phones (2026-12-01): drawn at the box's real width with readable text, so the chart fits without scrolling.
  function draw() {
    const box = Math.round(plot.clientWidth || 960), small = box < 600;
    W = small ? Math.max(280, box) : 960;
    const H = small ? 190 : 300, fs = small ? 11 : 12;   // phones: lower chart (user, 2026-12-01)
    M = small ? { l: 46, r: 24, t: 10, b: 40 } : { l: 58, r: 150, t: 12, b: 44 };
    X = i => M.l + i / (n - 1) * (W - M.l - M.r);
    const Y = v => H - M.b - (v - low) / (high - low) * (H - M.t - M.b);
    svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'SSIM of each test view along the trajectory' });
    for (let v = low; v <= high + 1e-6; v += 0.05) {
      el('line', { x1: M.l, x2: W - M.r, y1: Y(v), y2: Y(v), stroke: '#eef0f4' }, svg);
      el('text', { x: M.l - (small ? 5 : 8), y: Y(v) + 4, 'text-anchor': 'end', 'font-size': fs, fill: '#7a8293' }, svg).textContent = v.toFixed(2);
    }
    const xEnd = Math.ceil((n - 1) / 25) * 25;   // label the end of the line too (200 cm), user 2026-12-01
    for (let cm = 0; cm <= xEnd; cm += small ? 50 : 25) {
      // the last label sits at the end of the line, centred like the others (phones keep a wider right margin for it)
      el('text', { x: X(Math.min(cm, n - 1)), y: H - M.b + (small ? 16 : 20), 'text-anchor': 'middle', 'font-size': fs, fill: '#7a8293' }, svg).textContent = `${cm} cm`;
    }
    el('text', { x: (M.l + W - M.r) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': fs, fill: '#4a5263' }, svg).textContent = small ? 'Position along the test line' : 'Position along the test line (1 cm per test photo)';
    el('text', { x: small ? 9 : 14, y: (M.t + H - M.b) / 2, 'text-anchor': 'middle', transform: `rotate(-90 ${small ? 9 : 14} ${(M.t + H - M.b) / 2})`, 'font-size': fs, fill: '#4a5263' }, svg).textContent = 'SSIM';
    data.series.forEach((s, k) => {
      el('path', { d: s.values.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), fill: 'none', stroke: COLORS[k], 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    });
    if (!small) {   // names at the line ends (on phones the legend above names the lines)
      const ends = data.series.map((s, k) => ({ k, name: s.name, y: Y(s.values[n - 1]) })).sort((a, b) => a.y - b.y);
      ends.forEach((e, i) => { if (i && e.y - ends[i - 1].y < 18) e.y = ends[i - 1].y + 18; });
      ends.forEach(e => {
        el('circle', { cx: W - M.r + 12, cy: e.y - 4, r: 4, fill: COLORS[e.k] }, svg);
        el('text', { x: W - M.r + 22, y: e.y, 'font-size': 13, fill: '#1d2330' }, svg).textContent = e.name;
      });
    }
    marker = el('line', { y1: M.t, y2: H - M.b, stroke: '#1d2330', 'stroke-width': 2, class: 'valley-marker' }, svg);   // colour from CSS (theme)
    hover = el('line', { y1: M.t, y2: H - M.b, stroke: '#7a8293', 'stroke-dasharray': '3 3', visibility: 'hidden' }, svg);
    const hit = el('rect', { x: M.l, y: M.t, width: W - M.l - M.r, height: H - M.t - M.b, fill: 'transparent', style: 'cursor:pointer' }, svg);
    plot.replaceChildren(svg);
    hit.addEventListener('pointermove', e => {
      const i = indexAt(e);
      hover.setAttribute('x1', X(i)); hover.setAttribute('x2', X(i)); hover.setAttribute('visibility', 'visible');
      tip.innerHTML = `<strong>${i} cm</strong>` + data.series.map((s, k) => `<div><i style="background:${COLORS[k]}"></i>${s.name}: ${s.values[i].toFixed(3)}</div>`).join('');
      const f = figure.getBoundingClientRect(), r = svg.getBoundingClientRect();
      tip.style.left = `${Math.max(0, Math.min(r.left - f.left + X(i) * r.width / W + 12, f.width - 220))}px`;
      tip.style.top = `${r.top - f.top + 10}px`;
      tip.hidden = false;
    });
    hit.addEventListener('pointerleave', () => { tip.hidden = true; hover.setAttribute('visibility', 'hidden'); });
    hit.addEventListener('click', e => { const t = (indexAt(e) + 0.5) / data.fps; videos.forEach(v => { v.currentTime = t; }); });
  }
  const indexAt = e => {
    const r = svg.getBoundingClientRect();
    return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) * W / r.width - M.l) / (W - M.l - M.r) * (n - 1))));
  };
  draw();
  let lastBox = plot.clientWidth, rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => {
    const b = plot.clientWidth; if (Math.abs(b - lastBox) > 30 && (b < 600 || lastBox < 600)) { lastBox = b; draw(); } }, 200); });
  const clock = videos[0];
  const tick = () => {
    if (clock) { const i = Math.max(0, Math.min(n - 1, Math.floor(clock.currentTime * data.fps))); marker.setAttribute('x1', X(i)); marker.setAttribute('x2', X(i)); }
    requestAnimationFrame(tick);
  };
  tick();
}

/* ---------- per-scene analysis: scene x experiment -> cameras, photos and SSIM plot (data: assets/data/per_scene.js) ---------- */
const PS_VAR = { 'NeRF': '--m-nerf', 'DS-NeRF': '--m-dsnerf', 'AD-GS + RoMa': '--m-adgs', 'AD-GS': '--m-adgs', '3DGS + RoMa': '--m-3dgs', '3DGS': '--m-3dgs', 'DropGaussian': '--m-dropgs' };
const psColor = m => `var(${PS_VAR[m] || '--ink-2'})`;
function initPerScene() {
  const root = document.getElementById('ps');
  const D = window.PER_SCENE;
  if (!root || !D) return;
  const TWO_K = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 30, 45], MORE_N = [2, 4, 6, 8, 10], SPS = [25, 50, 75, 100];
  const EXPS = [['line', 'Line of cameras'], ['two', 'Two views'], ['more', 'More views']];
  const st = { s: 0, exp: 'line', sp: 100, k: 45, n: 4, hover: null, vids: null, cmpPos: 50 };
  const $ = q => root.querySelector(q);
  const tip = root.querySelector('.valley-tip');
  const thumb = (sc, name) => `assets/per_scene/${sc.id}/${name.replace(/\.png$/, '')}.webp`;
  const largeSrc = async (sc, name) => `assets/per_scene/${sc.id}/large/${name.replace(/\.png$/, '')}.webp`;
  const dname = i => `dense_0_${pad(i, 3)}.png`;
  const cm = (sc, i) => i * 400 / (sc.n - 1);            // dense_0 frame -> position along the 4 m line
  const f3 = v => (v / 1000).toFixed(3);

  // cameras of the current configuration: training [{x (cm), name, role}], test views
  function cams(sc) {
    if (st.exp === 'line') {
      const k = st.sp / 25;
      const train = sc.line_cams.map((name, j) => ({ x: j * 25, name, j })).filter(c => c.j % k === 0);
      return { train, test: [], testLine: true, zoom: null };
    }
    const v = sc.v;
    let idx;
    if (st.exp === 'two') idx = [v - st.k, v + st.k];
    else { idx = []; for (let j = 0; j < st.n / 2; j++) idx.push(v - 5 - j, v + 5 + j); idx.sort((a, b) => a - b); }
    const half = st.exp === 'two' ? 50 : 14;
    return { train: idx.map(i => ({ x: cm(sc, i), name: dname(i), i })), test: [{ x: cm(sc, v), name: dname(v), i: v }], testLine: false,
             zoom: [cm(sc, v) - half, cm(sc, v) + half] };
  }

  function glyph(svg, x, y, cls, title, scale = 1) {   // camera seen from above: apex at the camera, opening towards the scene
    const g = el('g', { class: cls, transform: `translate(${x.toFixed(1)} ${y}) scale(${scale})`, 'data-name': title.split(': ')[1] }, svg);
    el('path', { d: 'M0 0 L-7 -13 L7 -13 Z' }, g);
    el('title', {}, g).textContent = title;
    return g;
  }

  // line photos: N = 400 / spacing + 1 equal photos with equal 0.8 % gaps; the first and last touch the box edges,
  // so the strip above uses side margins m = w / 2 and every photo is centred under its camera
  function lineLayout() {
    const N = 400 / st.sp + 1, gap = 0.8;
    const w = Math.min(10.5, (100 - (N - 1) * gap) / N);
    return { w, m: w / 2 };
  }

  function drawStrip(sc, C) {
    const lm = st.exp === 'line' ? lineLayout().m / 100 * 960 : 30;   // line: margins match the photo row below
    const W = 960, H = C.zoom ? 172 : 80, L = lm, R = lm, y0 = 44;
    const X = x => L + x / 400 * (W - L - R);
    st.stripX = X;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Camera layout along the capture line' });
    for (let x = 0; x <= 400; x += 50) {
      el('line', { x1: X(x), x2: X(x), y1: y0 + 4, y2: y0 + 9, class: 'ps-tick' }, svg);
      el('text', { x: X(x), y: y0 + 23, 'text-anchor': 'middle', class: 'ps-ax' }, svg).textContent = x === 400 ? '4 m' : `${x}`;
    }
    st.playCursor = null;
    if (C.testLine) {
      el('line', { x1: X(0), x2: X(400), y1: y0 + 2, y2: y0 + 2, class: 'ps-testline' }, svg);
      st.cursor = el('line', { x1: 0, x2: 0, y1: y0 - 18, y2: y0 + 8, class: 'ps-cursor', visibility: 'hidden' }, svg);
      st.playCursor = el('line', { x1: 0, x2: 0, y1: y0 - 18, y2: y0 + 8, class: 'ps-playcursor', visibility: 'hidden' }, svg);   // follows the videos
    } else {
      el('line', { x1: X(0), x2: X(400), y1: y0 + 2, y2: y0 + 2, class: 'ps-baseline' }, svg);
    }
    const gs = C.zoom ? 1 : 1.35;
    C.train.forEach(c => glyph(svg, X(c.x), y0, 'ps-cam train', `Training: ${c.name}`, gs));
    C.test.forEach(c => glyph(svg, X(c.x), y0, 'ps-cam test', `Test: ${c.name}`, gs));
    if (C.zoom) {   // enlarged view of the cameras around the test view
      const [a, b] = C.zoom, yz = 138, ZL = 120, ZR = 120;
      const Z = x => ZL + (x - a) / (b - a) * (W - ZL - ZR);
      el('rect', { x: X(a), y: y0 - 18, width: X(b) - X(a), height: 30, class: 'ps-zoombox' }, svg);
      el('path', { d: `M${X(a)} ${y0 + 12} L${ZL} ${yz - 26} M${X(b)} ${y0 + 12} L${W - ZR} ${yz - 26}`, class: 'ps-zoomlink' }, svg);
      el('line', { x1: ZL, x2: W - ZR, y1: yz + 2, y2: yz + 2, class: 'ps-baseline' }, svg);
      const v = C.test[0].x, step = st.exp === 'two' ? 10 : 2;
      for (let d = -Math.floor((v - a) / step) * step; v + d <= b; d += step) {
        el('line', { x1: Z(v + d), x2: Z(v + d), y1: yz + 4, y2: yz + 9, class: 'ps-tick' }, svg);
        el('text', { x: Z(v + d), y: yz + 22, 'text-anchor': 'middle', class: 'ps-ax' }, svg).textContent = d === 0 ? '0' : `${d > 0 ? '+' : '−'}${Math.abs(d)} cm`;
      }
      C.train.forEach(c => { const g = glyph(svg, Z(c.x), yz, 'ps-cam train', `Training: ${c.name}`, 1.4); g.dataset.name = c.name; });
      C.test.forEach(c => { const g = glyph(svg, Z(c.x), yz, 'ps-cam test', `Test: ${c.name}`, 1.4); g.dataset.name = c.name; });
    }
    $('.ps-strip').replaceChildren(svg);
    $('.ps-cam-legend').innerHTML = `<span><i style="background:var(--accent)"></i>Training cameras (${C.train.length})</span>`
      + (C.testLine ? `<span><i style="background:var(--test-color)"></i>Test photos every 1 cm (${sc.n})</span>`
                    : `<span><i style="background:var(--test-color)"></i>Test view ${C.test[0].name}</span>`);
  }

  function drawPhotos(sc, C) {
    const box = $('.ps-thumbs');
    const fig = (c, k) => `<figure class="${c.role}" data-k="${k}"${c.left ? ` style="left:${c.left}%;width:${c.w}%"` : ''}><img src="${thumb(sc, c.name)}" alt="${c.role === 'test' ? 'Test view' : 'Training photo'} ${c.name}" title="${c.name} · click to enlarge" loading="lazy"><figcaption>${c.label}</figcaption></figure>`;
    let items;
    if (st.exp === 'line') {   // each photo sits under its camera in the strip above (same x scale)
      // evenly spaced photos, each centred under its camera: the strip's side margins are half a photo wide (lineLayout)
      const { w, m } = lineLayout();
      items = C.train.map(c => ({ ...c, role: 'train', label: `${c.x} cm`, left: (m + c.x / 400 * (100 - 2 * m)).toFixed(3), w: w.toFixed(3) }));
      box.className = 'ps-thumbs line';
      box.style.paddingBottom = `calc(${(1.5 * w).toFixed(2)}% + 22px)`;   // 2:3 photos + caption
      $('.ps-photos .ps-head').innerHTML = `Training photos <span class="small">· each under its camera · click a photo to enlarge</span>`;
    } else {
      items = [...C.train.map(c => ({ ...c, role: 'train' })), ...C.test.map(c => ({ ...c, role: 'test' }))]
        .sort((a, b) => a.i - b.i).map(c => ({ ...c, label: c.role === 'test' ? 'Test view' : `${c.i - sc.v > 0 ? '+' : '−'}${Math.abs(c.i - sc.v)} cm` }));
      box.className = `ps-thumbs ${st.exp}`;
      box.style.paddingBottom = '';
      $('.ps-photos .ps-head').innerHTML = `Training and test photos <span class="small">· in order along the line · click a photo to enlarge</span>`;
    }
    box.innerHTML = items.map(fig).join('');
    box.querySelectorAll('figure').forEach(f => {
      const c = items[Number(f.dataset.k)];
      const cams = () => root.querySelectorAll(`.ps-strip g[data-name="${c.name}"]`);
      f.addEventListener('mouseenter', () => cams().forEach(g => g.classList.add('hl')));
      f.addEventListener('mouseleave', () => cams().forEach(g => g.classList.remove('hl')));
      f.addEventListener('click', () => viewer.open(sc, items, Number(f.dataset.k)));
    });
  }

  // large photo viewer: arrows (or keys) step through the photos of the current configuration
  const viewer = (() => {
    const lb = document.createElement('div');
    lb.className = 'ps-lb'; lb.hidden = true;
    lb.innerHTML = '<div class="ps-lb-box" role="dialog" aria-label="Photo viewer"><button type="button" class="ps-lb-x" aria-label="Close">×</button>'
      + '<button type="button" class="ps-lb-nav prev" aria-label="Previous photo">‹</button><figure><img alt=""><figcaption></figcaption></figure>'
      + '<button type="button" class="ps-lb-nav next" aria-label="Next photo">›</button></div>';
    document.body.appendChild(lb);
    const img = lb.querySelector('img'), cap = lb.querySelector('figcaption');
    let cur = null;
    const show = async k => {
      const { sc, items } = cur, c = items[k]; cur.k = k;
      img.src = thumb(sc, c.name);   // instant, then the sharp version
      const big = await largeSrc(sc, c.name);
      if (cur && cur.k === k) img.src = big;
      img.alt = c.name;
      const kind = c.role === 'test' ? '<b class="t">Test view</b>' : '<b>Training photo</b>';
      cap.innerHTML = `${kind} · ${c.role === 'test' ? '' : c.label + ' · '}<code>${c.name}</code> <span>${k + 1} / ${items.length}</span>`;
      lb.querySelector('.prev').disabled = k === 0; lb.querySelector('.next').disabled = k === items.length - 1;
    };
    const close = () => { lb.hidden = true; cur = null; };
    lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('ps-lb-x')) close(); });
    lb.querySelector('.prev').addEventListener('click', () => cur && cur.k > 0 && show(cur.k - 1));
    lb.querySelector('.next').addEventListener('click', () => cur && cur.k < cur.items.length - 1 && show(cur.k + 1));
    document.addEventListener('keydown', e => {
      if (!cur) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft' && cur.k > 0) show(cur.k - 1);
      if (e.key === 'ArrowRight' && cur.k < cur.items.length - 1) show(cur.k + 1);
    });
    return { open: (sc, items, k) => { cur = { sc, items, k }; lb.hidden = false; show(k); } };
  })();

  // one SSIM chart: xs (x values), series [{name, ys}], optional current x, guide positions and pick callback
  function chart({ xs, series, xLabel, ticks, tickFmt, current, guides, markers, onPick, hoverHead, playhead }) {
    const W = Math.round(Math.min(960, Math.max(340, $('.ps-plot').clientWidth || 960))), H = W < 600 ? 260 : 330, M = { l: W < 600 ? 44 : 58, r: 20, t: 14, b: 48 };   // drawn at the real width so text stays readable on phones
    if (W < 600) ticks = ticks.filter((_, i) => i % 2 === 0);
    const vals = series.flatMap(s => s.ys).filter(v => v != null);
    const low = Math.max(0, Math.floor(Math.min(...vals) / 50) * 0.05), high = Math.min(1, Math.ceil(Math.max(...vals) / 50) * 0.05);
    const x0 = xs[0], x1 = xs[xs.length - 1];
    const X = x => M.l + (x - x0) / (x1 - x0) * (W - M.l - M.r);
    const Y = v => H - M.b - (v / 1000 - low) / (high - low) * (H - M.t - M.b);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': xLabel });
    const gstep = high - low > 0.31 ? 0.1 : 0.05;
    for (let v = Math.ceil(low / gstep - 1e-6) * gstep; v <= high + 1e-6; v += gstep) {
      el('line', { x1: M.l, x2: W - M.r, y1: Y(v * 1000), y2: Y(v * 1000), class: 'ps-gridline' }, svg);
      el('text', { x: M.l - 8, y: Y(v * 1000) + 4, 'text-anchor': 'end', class: 'ps-ax' }, svg).textContent = v.toFixed(2);
    }
    ticks.forEach(t => el('text', { x: X(t), y: H - M.b + 20, 'text-anchor': 'middle', class: 'ps-ax' }, svg).textContent = tickFmt(t));
    el('text', { x: (M.l + W - M.r) / 2, y: H - 8, 'text-anchor': 'middle', class: 'ps-ax-title' }, svg).textContent = xLabel;
    el('text', { x: 14, y: (M.t + H - M.b) / 2, 'text-anchor': 'middle', transform: `rotate(-90 14 ${(M.t + H - M.b) / 2})`, class: 'ps-ax-title' }, svg).textContent = 'SSIM';
    (guides || []).forEach(g => {
      el('line', { x1: X(g), x2: X(g), y1: M.t, y2: H - M.b, class: 'ps-guide' }, svg);
      const t = el('path', { d: `M${X(g)} ${H - M.b - 1} l-5 -9 h10 Z`, class: 'ps-guide-cam' }, svg);
    });
    if (current != null) el('line', { x1: X(current), x2: X(current), y1: M.t, y2: H - M.b, class: 'ps-current' }, svg);
    // line experiment with videos: a marker that follows the videos (st.vids), see playheadTick
    st.playX = null; st.playMarker = null;
    if (playhead) { st.playX = i => X(xs[Math.max(0, Math.min(xs.length - 1, i))]); st.playMarker = el('line', { y1: M.t, y2: H - M.b, class: 'ps-playhead', visibility: 'hidden' }, svg); }
    series.forEach(s => {
      let d = '', pen = false;
      s.ys.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(xs[i]).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; });
      el('path', { d, fill: 'none', style: `stroke:${psColor(s.name)}`, 'stroke-width': markers ? 2.5 : 2, 'stroke-linejoin': 'round' }, svg);
      if (markers) s.ys.forEach((v, i) => { if (v != null) el('circle', { cx: X(xs[i]), cy: Y(v), r: xs[i] === current ? 6 : 4.5, class: 'ps-dot', style: `fill:${psColor(s.name)}` }, svg); });
    });
    const hover = el('line', { y1: M.t, y2: H - M.b, class: 'ps-hover', visibility: 'hidden' }, svg);
    const hit = el('rect', { x: M.l - 10, y: M.t, width: W - M.l - M.r + 20, height: H - M.t - M.b, fill: 'transparent', style: onPick ? 'cursor:pointer' : '' }, svg);
    $('.ps-plot').replaceChildren(svg);
    const near = e => {
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width;
      let best = 0; xs.forEach((v, i) => { if (Math.abs(X(v) - x) < Math.abs(X(xs[best]) - x)) best = i; });
      return best;
    };
    hit.addEventListener('pointermove', e => {
      const i = near(e), fig = $('.ps-chart');
      hover.setAttribute('x1', X(xs[i])); hover.setAttribute('x2', X(xs[i])); hover.setAttribute('visibility', 'visible');
      tip.innerHTML = `<strong>${hoverHead(i)}</strong>` + series.map(s => `<div><i style="background:${psColor(s.name)}"></i>${s.name}: ${s.ys[i] == null ? '–' : f3(s.ys[i])}</div>`).join('');
      const f = fig.getBoundingClientRect(), r = svg.getBoundingClientRect();
      const px = r.left - f.left + X(xs[i]) * r.width / W;
      tip.style.left = `${px > f.width - 240 ? px - 232 : px + 12}px`;
      tip.style.top = `${r.top - f.top + 10}px`;
      tip.hidden = false;
      if (st.cursor && st.exp === 'line') { const sx = st.stripX(cm(D[st.s], i)); st.cursor.setAttribute('x1', sx); st.cursor.setAttribute('x2', sx); st.cursor.setAttribute('visibility', 'visible'); }
    });
    hit.addEventListener('pointerleave', () => { tip.hidden = true; hover.setAttribute('visibility', 'hidden'); if (st.cursor) st.cursor.setAttribute('visibility', 'hidden'); });
    if (onPick) hit.addEventListener('click', e => onPick(near(e)));
  }

  function drawChart(sc, C) {
    const legend = $('.ps-chart .legend');
    if (st.exp === 'line') {
      const data = sc.line[String(st.sp)];
      const series = Object.entries(data).map(([name, ys]) => ({ name, ys }));
      const xs = series[0].ys.map((_, i) => i);
      const vids = !!st.vids;
      chart({ xs, series, xLabel: 'Test photo along the line (1 cm apart)', ticks: [0, 50, 100, 150, 200, 250, 300, 350, 400].map(c => c * (sc.n - 1) / 400),
              tickFmt: t => `${Math.round(t * 400 / (sc.n - 1))} cm`, guides: C.train.map(c => c.x * (sc.n - 1) / 400),
              hoverHead: i => `${dname(i)} · ${Math.round(cm(sc, i))} cm`, playhead: vids,
              onPick: vids ? i => { st.vids[0].currentTime = (i + 0.5) / PS_FPS; } : null });
      legend.innerHTML = series.map(s => { const v = s.ys.filter(x => x != null); return `<span><i style="background:${psColor(s.name)}"></i>${s.name} <span class="small">mean ${f3(v.reduce((a, b) => a + b, 0) / v.length)}</span></span>`; }).join('');
      $('.ps-chart-title').textContent = `${sc.name} · SSIM of every test photo, training cameras ${st.sp} cm apart`;
      $('.ps-chart figcaption').textContent = 'Each point of a curve is one test photo. Triangles on the axis mark the training cameras: SSIM peaks there and drops between them. Hover to read the values.'
        + (vids ? ' The dark vertical line follows the videos above; click the plot to jump there.' : '');
    } else {
      const two = st.exp === 'two';
      const keys = two ? TWO_K : MORE_N, data = two ? sc.two : sc.more;
      const xs = keys.map(k => (two ? 2 * k : k));
      const series = Object.entries(data).map(([name, d]) => ({ name, ys: keys.map(k => d[String(k)] ?? null) }));
      const cur = two ? 2 * st.k : st.n;
      chart({ xs, series, markers: true, current: cur,
              xLabel: two ? 'Distance between the two training views (cm)' : 'Number of training views',
              ticks: two ? [2, 10, 20, 30, 40, 50, 60, 70, 80, 90] : MORE_N, tickFmt: t => String(t),
              hoverHead: i => (two ? `${xs[i]} cm apart` : `${xs[i]} training views`),
              onPick: i => { if (two) st.k = TWO_K[i]; else st.n = MORE_N[i]; render(); } });
      const ci = xs.indexOf(cur);
      legend.innerHTML = series.map(s => `<span><i style="background:${psColor(s.name)}"></i>${s.name} <span class="small">${s.ys[ci] == null ? '' : f3(s.ys[ci])}</span></span>`).join('');
      $('.ps-chart-title').textContent = two ? `${sc.name} · SSIM of test view ${dname(sc.v)} as the two training views move apart`
                                             : `${sc.name} · SSIM of test view ${dname(sc.v)} as views are added`;
      $('.ps-chart figcaption').textContent = (two ? '3DGS and AD-GS start from points triangulated with RoMa on the two training views. ' : '')
        + 'The vertical line marks the configuration shown above; click another point to show its cameras. The numbers in the legend are the SSIM there.';
    }
  }

  // line experiment: mean SSIM along the line for every method and spacing (click a column to show it)
  function drawTable(sc) {
    const box = $('.ps-table');
    if (st.exp !== 'line') { box.innerHTML = ''; return; }
    const methods = Object.keys(sc.line['25']);
    const mean = a => { const v = a.filter(x => x != null); return v.reduce((x, y) => x + y, 0) / v.length; };
    const best = {}; SPS.forEach(sp => { best[sp] = Math.max(...methods.map(m => mean(sc.line[sp][m]))); });
    box.innerHTML = `<table class="data ps-mean"><caption>Mean SSIM along the line in ${sc.name} (highest per spacing in bold)</caption><tr><th>Method</th>`
      + SPS.map(sp => `<th class="num${sp === st.sp ? ' on' : ''}"><button type="button" data-sp="${sp}">${sp} cm</button></th>`).join('') + '</tr>'
      + methods.map(m => `<tr><td><i style="background:${psColor(m)}"></i>${m}</td>` + SPS.map(sp => { const v = mean(sc.line[sp][m]);
          return `<td class="num${sp === st.sp ? ' on' : ''}">${v === best[sp] ? `<b>${f3(v)}</b>` : f3(v)}</td>`; }).join('') + '</tr>').join('') + '</table>';
    box.querySelectorAll('button[data-sp]').forEach(b => b.addEventListener('click', () => { st.sp = Number(b.dataset.sp); render(); }));
  }

  // renders, cropped (user, 2026-12-01): two / more views = the four methods side by side, each a render vs real photo slider,
  // and the four sliders move together; line (100 cm only) = synced videos of the ground truth and the three methods.
  // A small whole photo on the left shows where the crop is (sc.media = crop boxes as fractions, scripts/build_per_scene_media.py).
  const media = (sc, f) => `assets/per_scene/${sc.id}/media/${f}`;
  const locFig = (sc, f, b) => `<figure class="ps-loc"><div><img src="${media(sc, f)}" alt="Whole photo with the cropped region marked">`
    + `<i style="left:${b[0] * 100}%;top:${b[1] * 100}%;width:${b[2] * 100}%;height:${b[3] * 100}%"></i></div><figcaption>Cropped region</figcaption></figure>`;
  function syncCompare(roots) {   // like initImageCompare, but one position for all sliders
    const set = p => {
      st.cmpPos = p = Math.max(0, Math.min(100, p));
      roots.forEach(r => { r.querySelector('.imgcmp-top').style.clipPath = `inset(0 ${100 - p}% 0 0)`; r.querySelector('.imgcmp-bar').style.left = `${p}%`; });
    };
    roots.forEach(root => {
      const from = e => { const r = root.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
      root.addEventListener('pointerdown', e => { root.setPointerCapture(e.pointerId); from(e); });
      root.addEventListener('pointermove', e => { if (root.hasPointerCapture(e.pointerId)) from(e); });
      root.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') set(st.cmpPos - 5); if (e.key === 'ArrowRight') set(st.cmpPos + 5); });
    });
    set(st.cmpPos ?? 50);
  }
  function drawMedia(sc) {
    const box = $('.ps-media');
    const key = !sc.media ? 'none' : st.exp === 'line' ? `line|${sc.id}|${st.sp}` : `cmp|${sc.id}|${st.exp}|${st.k}|${st.n}`;
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    st.lineT = st.vids ? { id: st.vidsScene, t: st.vids[0].currentTime } : null;
    st.vids = null; st.vidsScene = sc.id;
    if (!sc.media) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    if (st.exp === 'line') {
      const sp = st.sp, d = sc.line[String(sp)], mean = a => { const v = a.filter(x => x != null); return v.reduce((x, y) => x + y, 0) / v.length; };
      const cell = (f, name) => `<div class="ps-mcell"><div class="vcell${name ? '' : ' gt'}"><video muted loop playsinline preload="none"><source src="${media(sc, f)}" type="video/mp4"></video></div>`
        + `<div class="ps-mcap">${name ? `<i style="background:${psColor(name)}"></i>${name}<span>mean SSIM ${f3(mean(d[name]))}</span>` : '<i class="gt"></i>Ground truth'}</div></div>`;
      box.innerHTML = `<div class="ps-head">Renders along the line, training cameras ${sp} cm apart <span class="small">· cropped region · all ${sc.n} test photos in order, 1 cm per frame · click a video to pause</span></div>`
        + `<div class="ps-vids" data-media data-rate="0.75"><div class="ps-mcells">`
        + `${cell('line_gt.mp4')}${cell(`line${sp}_3dgs.mp4`, '3DGS')}${cell(`line${sp}_adgs.mp4`, 'AD-GS')}${cell(`line${sp}_dropgs.mp4`, 'DropGaussian')}</div><div class="mbar-slot"></div></div>`;
      const g = box.querySelector('[data-media]');
      mediaGroup(g);
      st.vids = [...g.querySelectorAll('video')];
      // switching spacing (same scene) continues at the same test photo, so the spacings can be compared at one place
      const t = st.lineT && st.lineT.id === sc.id ? st.lineT.t : 0;
      if (t) st.vids[0].addEventListener('loadedmetadata', () => { st.vids[0].currentTime = t; }, { once: true });
      return;
    }
    const two = st.exp === 'two', k = String(two ? st.k : st.n);
    const ms = [['nerf', 'NeRF'], ['dsnerf', 'DS-NeRF'], ['adgs', two ? 'AD-GS + RoMa' : 'AD-GS'], ['3dgs', two ? '3DGS + RoMa' : '3DGS']];
    const scores = two ? sc.two : sc.more, ssim = name => (scores[name] || {})[k];
    const best = Math.max(...ms.map(m => ssim(m[1]) ?? -1));
    const cell = ([mk, name]) => { const s = ssim(name);
      return `<div class="ps-mcell"><div class="imgcmp" tabindex="0" aria-label="Drag to compare the ${name} render with the real photo">`
        + (s == null ? '<p class="ps-cmp-none">No render</p>' : `<img class="imgcmp-bottom" src="${media(sc, `${st.exp}_${k}_${mk}.webp`)}" alt="${name} render">`)
        + `<img class="imgcmp-top" src="${media(sc, 'gt.webp')}" alt="Real photo"><div class="imgcmp-bar"></div><span class="tag l">Real</span><span class="tag r">Render</span></div>`
        + `<div class="ps-mcap"><i style="background:${psColor(name)}"></i>${name}<span>SSIM ${s == null ? '–' : s === best ? `<b>${f3(s)}</b>` : f3(s)}</span></div></div>`; };
    box.innerHTML = `<div class="ps-head">Render vs real photo <span class="small">· cropped region of test view ${dname(sc.v)} · drag across any image, all four move together</span></div>`
      + `<div class="ps-mrow">${locFig(sc, 'loc_small.webp', sc.media.small)}<div class="ps-mcells">${ms.map(cell).join('')}</div></div>`
      + '<p class="small ps-mnote">SSIM of the whole test view; the highest is in bold.</p>';
    syncCompare([...box.querySelectorAll('.imgcmp')]);
  }

  // one loop for the whole section: moves the plot marker and the strip cursor with the videos
  const PS_FPS = 24;
  (function playheadTick() {
    const v = st.vids && st.vids[0];
    if (v && st.playMarker && v.readyState > 0) {
      const sc = D[st.s], i = Math.max(0, Math.min(sc.n - 1, Math.floor(v.currentTime * PS_FPS)));
      const x = st.playX(i);
      st.playMarker.setAttribute('x1', x); st.playMarker.setAttribute('x2', x); st.playMarker.setAttribute('visibility', 'visible');
      if (st.playCursor) { const sx = st.stripX(cm(sc, i)); st.playCursor.setAttribute('x1', sx); st.playCursor.setAttribute('x2', sx); st.playCursor.setAttribute('visibility', 'visible'); }
    }
    requestAnimationFrame(playheadTick);
  })();

  function params() {
    const box = $('.ps-param');
    if (st.exp === 'line') {
      box.innerHTML = '<span class="ps-label"><b>3</b>Spacing</span><div class="chips"></div>';
      methodChips(box.querySelector('.chips'), SPS.map(s => [s, `${s} cm`]), () => st.sp, s => { st.sp = s; render(false); });
      return;
    }
    const two = st.exp === 'two', keys = two ? TWO_K : MORE_N, cur = two ? st.k : st.n;
    box.innerHTML = `<span class="ps-label"><b>3</b>${two ? 'Distance' : 'Views'}</span><input type="range" min="0" max="${keys.length - 1}" value="${keys.indexOf(cur)}" aria-label="${two ? 'Distance between the training views' : 'Number of training views'}"><b class="ps-val"></b>`;
    const r = box.querySelector('input'), lab = box.querySelector('.ps-val');
    const set = () => { const k = keys[Number(r.value)]; if (two) st.k = k; else st.n = k; lab.textContent = two ? `${2 * k} cm` : `${k} views`; };
    set();
    r.addEventListener('input', () => { set(); render(false); });
  }

  function render(rebuildParams = true) {
    const sc = D[st.s], C = cams(sc);
    if (rebuildParams) params();
    else { const r = $('.ps-param input'); if (r) { const keys = st.exp === 'two' ? TWO_K : MORE_N; r.value = keys.indexOf(st.exp === 'two' ? st.k : st.n); r.dispatchEvent(new Event('change')); $('.ps-val').textContent = st.exp === 'two' ? `${2 * st.k} cm` : `${st.n} views`; } }
    const Q = {
      line: ['Does quality hold up between the cameras?', 'Training cameras stand on a horizontal line; every photo taken along that line, 1 cm apart, is tested.'],
      two: ['Does the distance between two views matter?', 'There are always exactly two training views; only their distance from the test view changes.'],
      more: ['Do extra views help when the nearest pair stays fixed?', 'The two nearest views stay 10 cm apart; more views are added just outside them.'],
    }[st.exp];
    $('.ps-q').innerHTML = `<b>${Q[0]}</b> ${Q[1]}`;
    $('.ps-what').textContent = st.exp === 'line'
      ? `Shown: ${sc.name}, ${C.train.length} training cameras ${st.sp} cm apart on the middle row of the nearest depth layer (Z0), tested on all ${sc.n} photos of the line.`
      : st.exp === 'two'
        ? `Shown: ${sc.name}, two training views ${2 * st.k} cm apart, ${st.k} cm on either side of the test view ${dname(sc.v)}.`
        : `Shown: ${sc.name}, ${st.n} training views around the test view ${dname(sc.v)}: the pair at ±5 cm${st.n > 2 ? ` plus ${st.n - 2} more at 1 cm steps outward` : ''}.`;
    drawTable(sc);
    drawStrip(sc, C); drawPhotos(sc, C); drawMedia(sc); drawChart(sc, C);
  }

  methodChips($('.ps-scenes'), D.map((s, i) => [i, s.name]), () => st.s, i => { st.s = i; render(false); });
  let rw = window.innerWidth, rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(window.innerWidth - rw) > 40) { rw = window.innerWidth; render(false); } }, 250); });
  methodChips($('.ps-exps'), EXPS, () => st.exp, e => { st.exp = e; render(); });
  render();
}

/* Light/Dark toggle: the two designs are two pages; keep the reader's place (section + position inside it) when switching */
/* title video: the scene name as an HTML label (light page: always; dark page: only in full screen, see CSS) */
/* title video: phones (screen up to 700 px wide) get the 640x360 copy, set before anything is downloaded (preload="none") */
/* fly-throughs (title video + explorer): every assets/flythrough3/*.mp4 the page uses has a smaller AV1 copy <name>.av1.mp4
   (scripts/av1_report.json: same or higher SSIM than the H.264 file, about 58% fewer bytes); browsers that cannot play AV1 keep the H.264 file */
const AV1_OK = (() => { try { return document.createElement('video').canPlayType('video/mp4; codecs="av01.0.05M.08"') === 'probably'; } catch (e) { return false; } })();
const flySrc = u => (AV1_OK && /assets\/flythrough3\/[^/]+\.mp4$/.test(u) && !/\.av1\.mp4$/.test(u)) ? u.replace(/\.mp4$/, '.av1.mp4') : u;
function initHeroSource() {
  const box = document.querySelector('.hero-video[data-src-small]');
  const src = box && box.querySelector('video source');
  if (src && Math.min(window.innerWidth, screen.width || Infinity) <= 700) src.setAttribute('src', box.dataset.srcSmall);
  document.querySelectorAll('video source[src*="assets/flythrough3/"]').forEach(s => s.setAttribute('src', flySrc(s.getAttribute('src'))));
}
function initHeroLabel() {
  const box = document.querySelector('.hero-video[data-segments]');
  if (!box) return;
  const segs = JSON.parse(box.dataset.segments), v = box.querySelector('video'), lab = box.querySelector('.hero-label');
  if (!v || !lab || !segs.length) return;
  const show = () => { const t = v.currentTime; let s = segs[0]; for (const x of segs) if (t >= x.start) s = x; const txt = `${s.name} · rendered fly-through`; if (lab.textContent !== txt) lab.textContent = txt; };   // the video is rendered, not filmed (user, 2026-12-01)
  v.addEventListener('timeupdate', show); v.addEventListener('seeked', show); show();
}

function initThemeToggle() {
  const KEY = 'tsbv-place';
  const top = () => (document.querySelector('.topnav') || { offsetHeight: 0 }).offsetHeight;
  const a = document.querySelector('.theme-toggle');
  if (a) a.addEventListener('click', () => {
    const y = window.scrollY + top();
    const sec = [...document.querySelectorAll('section[id]')].find(s => s.offsetTop + s.offsetHeight > y);
    const place = sec ? { id: sec.id, f: (y - sec.offsetTop) / Math.max(1, sec.offsetHeight) } : null;
    try { sessionStorage.setItem(KEY, JSON.stringify({ place, t: Date.now() })); } catch (e) { /* storage blocked */ }
  });
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY);
    if (s && s.place && Date.now() - s.t < 15000 && !location.hash) {
      const go = () => { const sec = document.getElementById(s.place.id); if (sec) window.scrollTo({ top: sec.offsetTop + s.place.f * sec.offsetHeight - top(), behavior: 'instant' }); };
      go(); setTimeout(go, 300); setTimeout(go, 1200);
    }
  } catch (e) { /* storage blocked */ }
}

document.addEventListener('DOMContentLoaded', () => {
  initHeroSource();   // before initMedia starts the title video
  initThemeToggle();
  initHeroLabel();
  initExplorer();
  initMedia();
  initLightbox();
  initBib();
  initRequestForm();
  initNav();
  whenNear(document.getElementById('twoview'), initTwoView);
  whenNear(document.getElementById('viewcount'), initViewCountWidget);
  whenNear(document.getElementById('ps'), () => loadScript('assets/data/per_scene.js').then(initPerScene).catch(() => {}));
  initValleyChart();
  // configuration data (scenes.js, 220 KB): not on the first screen, so it loads once the page is idle or the viewer is near
  let viewerStarted = false;
  const startViewer = () => {
    if (viewerStarted) return; viewerStarted = true;
    (window.SCENES ? Promise.resolve() : loadScript('assets/data/scenes.js')).then(() => { if (window.SCENES) initViewer(window.SCENES); }).catch(() => {});
  };
  whenNear(document.getElementById('viewer'), startViewer, '1500px');
  // Dataset cards: "Camera configurations →" selects that scene in the viewer (the link itself scrolls to #configurations)
  document.querySelectorAll('.scene-cfg[data-scene]').forEach(a => a.addEventListener('click', () => {
    window.CFG_SCENE = a.dataset.scene;
    if (window.selectConfigScene) window.selectConfigScene(a.dataset.scene); else startViewer();
  }));
  const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 3000 }) : f => setTimeout(f, 1500);
  if (document.readyState === 'complete') idle(startViewer); else window.addEventListener('load', () => idle(startViewer));
});
