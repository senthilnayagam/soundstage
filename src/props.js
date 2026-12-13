// Prop & furniture library. All sizes are real-world metres.
// Convention: origin = floor-level centre of the prop, +Y up, the prop's "front" faces +Z.
import * as THREE from 'three';

export const CATEGORIES = [
  'Structure', 'Home', 'Kitchen', 'Restaurant', 'Office & Police', 'Court',
  'Hospital', 'Street', 'Vehicles', 'Film Lights', 'Blocking',
];

export const PROPS = {};

function def(id, name, cat, opts, build) {
  PROPS[id] = { id, name, cat, color: opts.color || '#999999', params: opts.params || {}, note: opts.note || '', build };
}

// ---------- helpers ----------
const matCache = new Map();
export function mat(color, o = {}) {
  const key = [color, o.r ?? 0.7, o.m ?? 0, o.e || '', o.ei ?? 1, o.op ?? 1, o.side || 0, o.flat ? 1 : 0].join('|');
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: o.r ?? 0.7, metalness: o.m ?? 0,
    emissive: o.e || '#000000', emissiveIntensity: o.ei ?? 1,
    transparent: (o.op ?? 1) < 1, opacity: o.op ?? 1,
    side: o.side ? THREE.DoubleSide : THREE.FrontSide, flatShading: !!o.flat,
  });
  if ((o.op ?? 1) < 1) m.depthWrite = false;
  matCache.set(key, m);
  return m;
}
const GLASS = { r: 0.05, m: 0.1, op: 0.28, e: '#0b1c26' };
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const cylCache = new Map();
function cylGeo(rt, rb, seg) {
  const k = `${rt}|${rb}|${seg}`;
  if (!cylCache.has(k)) cylCache.set(k, new THREE.CylinderGeometry(rt, rb, 1, seg));
  return cylCache.get(k);
}
function finish(m, o) {
  m.castShadow = o.shadow !== false && !(o.op < 1);
  m.receiveShadow = true;
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  return m;
}
// Box: (x, z) = centre, y = bottom (or centre when o.center)
function B(g, w, h, d, x, y, z, c, o = {}) {
  const m = new THREE.Mesh(unitBox, mat(c, o));
  m.scale.set(w, h, d);
  m.position.set(x, o.center ? y : y + h / 2, z);
  g.add(finish(m, o));
  return m;
}
// Cylinder: radius r (o.rt for top radius), y = bottom (or centre when o.center / rotated)
function C(g, r, h, x, y, z, c, o = {}) {
  const m = new THREE.Mesh(cylGeo(o.rt ?? r, r, o.seg || 20), mat(c, o));
  m.scale.set(1, h, 1);
  const centred = o.center || o.rx || o.rz;
  m.position.set(x, centred ? y : y + h / 2, z);
  g.add(finish(m, o));
  return m;
}
function S(g, r, x, y, z, c, o = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, o.seg || 16, Math.max(8, (o.seg || 16) / 2)), mat(c, o));
  m.position.set(x, y, z);
  if (o.sy) m.scale.y = o.sy;
  g.add(finish(m, o));
  return m;
}
function Cap(g, r, len, x, y, z, c, o = {}) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 12), mat(c, o));
  m.position.set(x, y, z);
  g.add(finish(m, o));
  return m;
}
// Plane with canvas-rendered text, centred at (x,y,z), facing +Z
function T(g, lines, w, h, x, y, z, o = {}) {
  const pxH = 128 * Math.max(1, lines.length * 0.8);
  const pxW = Math.min(2048, Math.round(pxH * (w / h)));
  const cv = document.createElement('canvas');
  cv.width = pxW; cv.height = Math.round(pxH);
  const ctx = cv.getContext('2d');
  ctx.fillStyle = o.bg || '#222'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = o.fg || '#fff';
  const lh = cv.height / lines.length;
  ctx.font = `${o.weight || 'bold'} ${Math.round(lh * (o.scale || 0.62))}px ${o.font || 'Helvetica, Arial, sans-serif'}`;
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
  const tx = o.align === 'left' ? cv.width * 0.06 : cv.width / 2;
  lines.forEach((ln, i) => ctx.fillText(ln, tx, lh * (i + 0.5), cv.width * 0.92));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.8, emissive: o.glow ? '#ffffff' : '#000000', emissiveMap: o.glow ? tex : null, emissiveIntensity: o.glow || 0,
  }));
  m.position.set(x, y, z);
  if (o.ry) m.rotation.y = o.ry;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function kelvinToHex(k) {
  const t = k / 100; let r, gr, b;
  if (t <= 66) { r = 255; gr = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); gr = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [r, gr, b].map((v) => cl(v).toString(16).padStart(2, '0')).join('');
}
function pointLight(g, color, intensity, dist, x, y, z) {
  const l = new THREE.PointLight(color, intensity, dist, 2);
  l.position.set(x, y, z);
  l.userData.practical = true;
  g.add(l);
  return l;
}
function spotLight(g, color, intensity, angleDeg, x, y, z, tx, ty, tz, shadow = false, dist = 30) {
  const l = new THREE.SpotLight(color, intensity, dist, THREE.MathUtils.degToRad(angleDeg), 0.5, 2);
  l.position.set(x, y, z);
  l.target.position.set(tx, ty, tz);
  l.castShadow = shadow;
  if (shadow) { l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; }
  g.add(l, l.target);
  return l;
}
const WOOD = '#7b4f2c', DARKWOOD = '#4a2c1a', STEEL = '#9aa1a8', BLACK = '#1d1d1f', WHITE = '#f2f2f0', CHROME = '#c8ccd0';
const legs4 = (g, w, d, h, inset, s, c) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, s, h, s, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), c);
};
function wallSkirting(g, x0, x1, t) { if (x1 - x0 > 0.01) B(g, x1 - x0, 0.1, t + 0.02, (x0 + x1) / 2, 0, 0, '#5d4b3c'); }

// ======================= STRUCTURE =======================
def('floor', 'Floor / Flat', 'Structure', { color: '#b89b72', params: { w: 6, d: 5 }, note: 'Set floor (tile, wood, concrete)' }, (g, p, c) => {
  B(g, p.w, 0.02, p.d, 0, -0.02, 0, c, { r: 0.85, shadow: false });
});
def('wall', 'Wall (flat)', 'Structure', { color: '#e8e0d0', params: { w: 4, h: 3 }, note: 'Wild wall, 12cm thick' }, (g, p, c) => {
  B(g, p.w, p.h, 0.12, 0, 0, 0, c, { r: 0.9 });
  wallSkirting(g, -p.w / 2, p.w / 2, 0.12);
});
def('wall_door', 'Wall with door', 'Structure', { color: '#e8e0d0', params: { w: 4, h: 3, dw: 0.9, dh: 2.1, off: 0 } }, (g, p, c) => {
  const t = 0.12, L = -p.w / 2, R = p.w / 2, dl = p.off - p.dw / 2, dr = p.off + p.dw / 2;
  B(g, dl - L, p.h, t, (L + dl) / 2, 0, 0, c, { r: 0.9 });
  B(g, R - dr, p.h, t, (dr + R) / 2, 0, 0, c, { r: 0.9 });
  B(g, p.dw, p.h - p.dh, t, p.off, p.dh, 0, c, { r: 0.9 });
  wallSkirting(g, L, dl, t); wallSkirting(g, dr, R, t);
  // frame + door leaf + handle
  B(g, 0.07, p.dh, t + 0.04, dl, 0, 0, '#6b4a2e'); B(g, 0.07, p.dh, t + 0.04, dr, 0, 0, '#6b4a2e');
  B(g, p.dw + 0.14, 0.07, t + 0.04, p.off, p.dh - 0.035, 0, '#6b4a2e');
  B(g, p.dw - 0.06, p.dh - 0.04, 0.045, p.off, 0, 0, '#8a5a34', { r: 0.6 });
  S(g, 0.03, p.off + p.dw / 2 - 0.12, 1.0, 0.05, '#d4af37', { m: 0.9, r: 0.3 });
  S(g, 0.03, p.off + p.dw / 2 - 0.12, 1.0, -0.05, '#d4af37', { m: 0.9, r: 0.3 });
});
def('wall_window', 'Wall with window', 'Structure', { color: '#e8e0d0', params: { w: 4, h: 3, ww: 1.4, wh: 1.2, sill: 0.9, off: 0 } }, (g, p, c) => {
  const t = 0.12, L = -p.w / 2, R = p.w / 2, wl = p.off - p.ww / 2, wr = p.off + p.ww / 2, top = p.sill + p.wh;
  B(g, wl - L, p.h, t, (L + wl) / 2, 0, 0, c, { r: 0.9 });
  B(g, R - wr, p.h, t, (wr + R) / 2, 0, 0, c, { r: 0.9 });
  B(g, p.ww, p.sill, t, p.off, 0, 0, c, { r: 0.9 });
  B(g, p.ww, p.h - top, t, p.off, top, 0, c, { r: 0.9 });
  wallSkirting(g, L, R, t);
  const fr = '#f5f5f0';
  B(g, p.ww, 0.05, t + 0.06, p.off, p.sill - 0.02, 0, fr); B(g, p.ww, 0.05, t + 0.02, p.off, top - 0.05, 0, fr);
  B(g, 0.05, p.wh, t + 0.02, wl + 0.025, p.sill, 0, fr); B(g, 0.05, p.wh, t + 0.02, wr - 0.025, p.sill, 0, fr);
  B(g, 0.04, p.wh, 0.04, p.off, p.sill, 0, fr);
  B(g, p.ww - 0.1, p.wh - 0.08, 0.01, p.off, p.sill + 0.03, 0, '#a8d4ef', GLASS);
  // grille (common in Indian homes)
  for (let x = wl + 0.15; x < wr - 0.1; x += 0.15) B(g, 0.012, p.wh - 0.08, 0.012, x, p.sill + 0.03, 0.03, '#333', { m: 0.6 });
});
def('platform', 'Platform / Riser', 'Structure', { color: '#55575c', params: { w: 2, d: 2, h: 0.3 } }, (g, p, c) => B(g, p.w, p.h, p.d, 0, 0, 0, c));
def('stairs', 'Staircase', 'Structure', { color: '#9b8f80', params: { w: 1.2, steps: 10, rise: 0.17, run: 0.28 } }, (g, p, c) => {
  for (let i = 0; i < p.steps; i++) B(g, p.w, p.rise * (i + 1), p.run, 0, 0, -i * p.run, c);
});
def('column', 'Column', 'Structure', { color: '#e6dfd2', params: { h: 3, r: 0.25 } }, (g, p, c) => {
  C(g, p.r, p.h, 0, 0, 0, c); C(g, p.r * 1.3, 0.15, 0, 0, 0, c); C(g, p.r * 1.3, 0.15, 0, p.h - 0.15, 0, c);
});
def('cyc', 'Cyclorama (green screen)', 'Structure', { color: '#2bb24c', params: { w: 8, h: 4, d: 6, r: 1.5 }, note: 'Infinity cove' }, (g, p, c) => {
  const prof = [[p.d / 2, 0]];
  const cz = -p.d / 2 + p.r;
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; prof.push([cz - p.r * Math.sin(a), p.r - p.r * Math.cos(a)]); }
  prof.push([-p.d / 2, p.h]);
  const pos = [], idx = [];
  prof.forEach(([z, y]) => { pos.push(-p.w / 2, y, z, p.w / 2, y, z); });
  for (let i = 0; i < prof.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(c, { r: 0.95, side: 1 }));
  m.position.y = 0.002; m.receiveShadow = true;
  g.add(m);
});
def('sign_board', 'Sign board (text)', 'Structure', { color: '#1e3a8a', params: { text: 'POLICE STATION', w: 3, h: 0.6 } }, (g, p, c) => {
  B(g, p.w + 0.06, p.h + 0.06, 0.05, 0, 0, 0, '#222');
  T(g, [String(p.text)], p.w, p.h, 0, (p.h + 0.06) / 2, 0.03, { bg: c, fg: '#fff' });
});

// ======================= HOME =======================
def('sofa', 'Sofa (3-seater)', 'Home', { color: '#5b6e8c', params: { w: 2.1 } }, (g, p, c) => {
  const w = p.w, d = 0.9;
  B(g, w, 0.12, d, 0, 0, 0, DARKWOOD);
  B(g, w - 0.36, 0.3, d - 0.2, 0, 0.12, 0.1, c);
  const n = Math.max(1, Math.round((w - 0.36) / 0.6));
  const cw = (w - 0.36) / n;
  for (let i = 0; i < n; i++) B(g, cw - 0.02, 0.12, d - 0.25, -w / 2 + 0.18 + cw * (i + 0.5), 0.42, 0.12, c, { r: 0.95 });
  B(g, w, 0.55, 0.2, 0, 0.3, -d / 2 + 0.1, c, { r: 0.95 });
  B(g, 0.18, 0.35, d, -w / 2 + 0.09, 0.12, 0, c); B(g, 0.18, 0.35, d, w / 2 - 0.09, 0.12, 0, c);
  B(g, 0.4, 0.4, 0.12, -w / 2 + 0.45, 0.5, -0.25, '#d8c9a8', { rx: -0.2, center: true });
});
def('armchair', 'Armchair', 'Home', { color: '#7a5c48' }, (g, p, c) => {
  B(g, 0.85, 0.12, 0.85, 0, 0, 0, DARKWOOD);
  B(g, 0.55, 0.32, 0.7, 0, 0.12, 0.06, c);
  B(g, 0.85, 0.55, 0.18, 0, 0.3, -0.33, c);
  B(g, 0.15, 0.38, 0.85, -0.35, 0.12, 0, c); B(g, 0.15, 0.38, 0.85, 0.35, 0.12, 0, c);
});
def('coffee_table', 'Coffee table', 'Home', { color: '#6b4423', params: { w: 1.2, d: 0.6 } }, (g, p, c) => {
  B(g, p.w, 0.04, p.d, 0, 0.41, 0, c, { r: 0.5 });
  B(g, p.w - 0.1, 0.02, p.d - 0.1, 0, 0.12, 0, c);
  legs4(g, p.w, p.d, 0.41, 0.05, 0.05, c);
});
def('dining_table', 'Dining table', 'Home', { color: WOOD, params: { w: 1.6, d: 0.9 } }, (g, p, c) => {
  B(g, p.w, 0.04, p.d, 0, 0.71, 0, c, { r: 0.5 });
  B(g, p.w - 0.1, 0.08, p.d - 0.1, 0, 0.63, 0, c);
  legs4(g, p.w, p.d, 0.71, 0.06, 0.06, c);
});
def('chair', 'Chair (dining)', 'Home', { color: WOOD }, (g, p, c) => {
  B(g, 0.44, 0.04, 0.44, 0, 0.43, 0, c);
  legs4(g, 0.44, 0.44, 0.43, 0.02, 0.035, c);
  B(g, 0.035, 0.5, 0.035, -0.2, 0.43, -0.2, c); B(g, 0.035, 0.5, 0.035, 0.2, 0.43, -0.2, c);
  B(g, 0.4, 0.22, 0.025, 0, 0.68, -0.2, c);
});
def('plastic_chair', 'Plastic chair', 'Home', { color: '#e8e8e8' }, (g, p, c) => {
  B(g, 0.46, 0.04, 0.44, 0, 0.42, 0, c, { r: 0.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, 0.04, 0.44, 0.04, sx * 0.2, 0, sz * 0.19, c, { rz: sx * 0.08, rx: -sz * 0.08 });
  B(g, 0.44, 0.42, 0.03, 0, 0.46, -0.21, c, { rx: -0.12 });
  B(g, 0.04, 0.2, 0.36, -0.23, 0.46, 0, c); B(g, 0.04, 0.2, 0.36, 0.23, 0.46, 0, c);
});
def('bed', 'Bed (double)', 'Home', { color: '#c9b79c', params: { w: 1.6, l: 2.0 } }, (g, p, c) => {
  const w = p.w, l = p.l;
  B(g, w + 0.08, 0.3, l + 0.08, 0, 0.05, 0, DARKWOOD);
  legs4(g, w + 0.08, l + 0.08, 0.05, 0.04, 0.08, DARKWOOD);
  B(g, w, 0.22, l, 0, 0.35, 0, '#f4f1ea', { r: 0.95 });
  B(g, w + 0.04, 0.05, l * 0.62, 0, 0.55, l * 0.19, c, { r: 0.95 });
  B(g, w + 0.08, 1.1, 0.06, 0, 0, -l / 2 - 0.07, DARKWOOD);
  for (const sx of [-1, 1]) B(g, w / 2 - 0.12, 0.12, 0.38, sx * w / 4, 0.57, -l / 2 + 0.28, WHITE, { r: 0.95 });
});
def('single_bed', 'Bed (single)', 'Home', { color: '#7a9cc6', params: { w: 0.9, l: 1.9 } }, (g, p, c) => PROPS.bed.build(g, p, c));
def('nightstand', 'Nightstand', 'Home', { color: DARKWOOD }, (g, p, c) => {
  B(g, 0.5, 0.55, 0.4, 0, 0, 0, c); B(g, 0.44, 0.005, 0.005, 0, 0.36, 0.2, '#222'); S(g, 0.015, 0, 0.45, 0.205, '#d4af37', { m: 1 });
});
def('wardrobe', 'Wardrobe', 'Home', { color: '#8a6a4a', params: { w: 1.2, h: 2.0 } }, (g, p, c) => {
  B(g, p.w, p.h, 0.6, 0, 0, 0, c);
  const n = Math.max(2, Math.round(p.w / 0.5));
  for (let i = 1; i < n; i++) B(g, 0.006, p.h - 0.1, 0.006, -p.w / 2 + (p.w / n) * i, 0.05, 0.3, '#2a1a10');
  for (let i = 0; i < n; i++) B(g, 0.02, 0.18, 0.025, -p.w / 2 + (p.w / n) * (i + 0.5) + (i % 2 ? -1 : 1) * (p.w / n / 2 - 0.06), p.h * 0.5, 0.31, CHROME, { m: 0.9, r: 0.3 });
});
def('bookshelf', 'Bookshelf', 'Home', { color: WOOD, params: { w: 0.9, h: 1.8 } }, (g, p, c) => {
  const r = rng(7), d = 0.3, sh = 5;
  B(g, 0.02, p.h, d, -p.w / 2 + 0.01, 0, 0, c); B(g, 0.02, p.h, d, p.w / 2 - 0.01, 0, 0, c);
  B(g, p.w, p.h, 0.01, 0, 0, -d / 2 + 0.005, c);
  const cols = ['#8b2e2e', '#2e4a8b', '#2e7d4f', '#c9a227', '#5d3a6b', '#ddd', '#333'];
  for (let i = 0; i <= sh; i++) {
    const y = (p.h - 0.02) * (i / sh);
    B(g, p.w, 0.02, d, 0, y, 0, c);
    if (i === sh) break;
    let x = -p.w / 2 + 0.03;
    while (x < p.w / 2 - 0.08) {
      const bw = 0.02 + r() * 0.04, bh = 0.18 + r() * 0.12;
      if (r() > 0.12) B(g, bw, bh, 0.2 + r() * 0.05, x + bw / 2, y + 0.02, 0, cols[Math.floor(r() * cols.length)], { r: 0.8 });
      x += bw + 0.003;
    }
  }
});
def('tv_unit', 'TV unit', 'Home', { color: '#3b3b3b', params: { w: 1.6 } }, (g, p, c) => {
  B(g, p.w, 0.45, 0.4, 0, 0.05, 0, c, { r: 0.5 });
  B(g, p.w - 0.1, 0.05, 0.36, 0, 0, 0, '#111');
  B(g, 0.006, 0.35, 0.006, 0, 0.1, 0.2, '#000');
});
def('tv', 'Television', 'Home', { color: BLACK, params: { inch: 55 }, note: 'Place on TV unit (y = 0.5)' }, (g, p, c) => {
  const w = p.inch * 0.0254 * 0.8716, h = p.inch * 0.0254 * 0.4903;
  B(g, 0.3, 0.02, 0.2, 0, 0, 0, c); B(g, 0.06, 0.08, 0.03, 0, 0.02, -0.02, c);
  B(g, w, h, 0.04, 0, 0.09, -0.02, c, { r: 0.3 });
  B(g, w - 0.02, h - 0.02, 0.002, 0, 0.1, 0.0, '#0a1a2e', { r: 0.15, e: '#14325a', ei: 0.6 });
});
def('rug', 'Rug', 'Home', { color: '#8c3b3b', params: { w: 2.4, d: 1.7 } }, (g, p, c) => {
  B(g, p.w, 0.012, p.d, 0, 0, 0, c, { r: 1, shadow: false });
  B(g, p.w - 0.25, 0.013, p.d - 0.25, 0, 0, 0, '#d9b97a', { r: 1, shadow: false });
  B(g, p.w - 0.35, 0.014, p.d - 0.35, 0, 0, 0, c, { r: 1, shadow: false });
});
def('floor_lamp', 'Floor lamp (practical)', 'Home', { color: '#f2e6c8', params: { intensity: 4 } }, (g, p, c) => {
  C(g, 0.15, 0.03, 0, 0, 0, '#222'); C(g, 0.012, 1.45, 0, 0.03, 0, '#222', { m: 0.8 });
  C(g, 0.22, 0.3, 0, 1.4, 0, c, { rt: 0.14, e: '#ffcf8a', ei: 0.5, side: 1 });
  pointLight(g, '#ffcf8a', p.intensity, 6, 0, 1.5, 0);
});
def('table_lamp', 'Table lamp (practical)', 'Home', { color: '#efe0c0', params: { intensity: 2 } }, (g, p, c) => {
  C(g, 0.08, 0.25, 0, 0, 0, '#8a6a4a', { rt: 0.04 });
  C(g, 0.15, 0.2, 0, 0.25, 0, c, { rt: 0.09, e: '#ffcf8a', ei: 0.5, side: 1 });
  pointLight(g, '#ffcf8a', p.intensity, 4, 0, 0.35, 0);
});
def('ceiling_fan', 'Ceiling fan', 'Home', { color: '#dcdcdc', note: 'Origin = ceiling mount; set y to ceiling height' }, (g, p, c) => {
  C(g, 0.08, 0.05, 0, -0.05, 0, c); C(g, 0.012, 0.35, 0, -0.4, 0, c);
  const rot = new THREE.Group(); rot.position.y = -0.45; g.add(rot);
  C(rot, 0.11, 0.1, 0, -0.05, 0, c, { center: true });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(unitBox, mat(c, { r: 0.5 }));
    b.scale.set(0.6, 0.01, 0.11); const a = (i / 3) * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.4, -0.04, Math.sin(a) * 0.4); b.rotation.y = -a; b.castShadow = true;
    rot.add(b);
  }
  g.userData.spin = rot;
});
def('plant', 'Potted plant', 'Home', { color: '#3f7a3a', params: { h: 1.2 } }, (g, p, c) => {
  C(g, 0.18, 0.35, 0, 0, 0, '#a0522d', { rt: 0.22 });
  C(g, 0.02, p.h * 0.5, 0, 0.3, 0, '#5a4020');
  const r = rng(3);
  for (let i = 0; i < 6; i++) S(g, 0.18 + r() * 0.1, (r() - 0.5) * 0.35, 0.35 + p.h * (0.35 + r() * 0.5), (r() - 0.5) * 0.35, c, { flat: true, seg: 6 });
});
def('wall_clock', 'Wall clock', 'Home', { color: '#ffffff', note: 'Set y ≈ 2.2, against a wall' }, (g, p, c) => {
  C(g, 0.17, 0.04, 0, 0.17, 0.02, '#222', { rx: Math.PI / 2 });
  C(g, 0.155, 0.045, 0, 0.17, 0.02, c, { rx: Math.PI / 2 });
  B(g, 0.01, 0.1, 0.005, 0, 0.17, 0.045, '#000', { center: true, rz: 0.6 }); B(g, 0.008, 0.13, 0.005, 0, 0.17, 0.046, '#000', { center: true, rz: -1.9 });
});
def('picture_frame', 'Picture frame', 'Home', { color: '#c9a227', params: { w: 0.8, h: 0.6 }, note: 'Set y ≈ 1.4, against a wall' }, (g, p, c) => {
  B(g, p.w, p.h, 0.03, 0, 0, 0.015, c, { m: 0.6, r: 0.4 });
  B(g, p.w - 0.08, p.h - 0.08, 0.005, 0, 0.04, 0.03, '#5d7a8c');
  B(g, (p.w - 0.08) * 0.6, (p.h - 0.08) * 0.4, 0.004, 0, 0.06, 0.034, '#c97b4a');
});
def('curtain', 'Window curtain', 'Home', { color: '#a33b3b', params: { w: 1.8, h: 2.4 } }, (g, p, c) => {
  C(g, 0.015, p.w + 0.3, 0, p.h, 0.05, '#666', { rz: Math.PI / 2, m: 0.7 });
  for (const s of [-1, 1]) {
    const pw = p.w * 0.35;
    for (let i = 0; i < 5; i++) B(g, pw / 5 + 0.01, p.h - 0.05, 0.03, s * (p.w / 2 - pw + pw / 5 * (i + 0.5)) * 1, 0.02, 0.05 + (i % 2) * 0.03, c, { r: 1 });
  }
});
def('shoe_rack', 'Shoe rack', 'Home', { color: '#6b4a2e' }, (g, p, c) => {
  B(g, 0.8, 0.9, 0.32, 0, 0, 0, c); B(g, 0.76, 0.005, 0.005, 0, 0.45, 0.16, '#222');
});
def('pooja_shelf', 'Pooja shelf', 'Home', { color: '#a0522d', note: 'Wall shrine shelf; set y ≈ 1.2' }, (g, p, c) => {
  B(g, 0.6, 0.6, 0.3, 0, 0, 0, c); B(g, 0.5, 0.45, 0.02, 0, 0.05, -0.13, '#c9a227', { m: 0.6 });
  B(g, 0.66, 0.08, 0.34, 0, 0.6, 0, c);
  for (const x of [-0.15, 0, 0.15]) B(g, 0.08, 0.14, 0.02, x, 0.04, -0.1, '#d4af37', { m: 0.8 });
  C(g, 0.03, 0.04, 0.2, 0.02, 0.05, '#d4af37', { m: 0.9, e: '#ff8a00', ei: 0.4 });
});

// ======================= KITCHEN =======================
def('kitchen_counter', 'Kitchen counter', 'Kitchen', { color: '#e6e1d6', params: { w: 2.4, sink: 1, upper: 1 } }, (g, p, c) => {
  B(g, p.w, 0.1, 0.55, 0, 0, -0.02, '#222');
  B(g, p.w, 0.76, 0.58, 0, 0.1, 0, c);
  const n = Math.max(1, Math.round(p.w / 0.6));
  for (let i = 1; i < n; i++) B(g, 0.006, 0.7, 0.006, -p.w / 2 + (p.w / n) * i, 0.13, 0.29, '#888');
  B(g, p.w + 0.02, 0.04, 0.62, 0, 0.86, 0.01, '#2e2e30', { r: 0.25 });
  if (p.sink) { B(g, 0.6, 0.012, 0.42, p.w / 4, 0.9, 0.02, STEEL, { m: 0.9, r: 0.3 }); C(g, 0.015, 0.3, p.w / 4, 0.9, -0.22, CHROME, { m: 1, r: 0.2 }); }
  if (p.upper) {
    B(g, p.w, 0.7, 0.35, 0, 1.5, -0.12, c);
    for (let i = 1; i < n; i++) B(g, 0.006, 0.66, 0.006, -p.w / 2 + (p.w / n) * i, 1.52, 0.055, '#888');
  }
});
def('fridge', 'Refrigerator', 'Kitchen', { color: '#c8ccd0' }, (g, p, c) => {
  B(g, 0.7, 1.8, 0.7, 0, 0, 0, c, { m: 0.5, r: 0.35 });
  B(g, 0.7, 0.006, 0.01, 0, 1.25, 0.35, '#444');
  B(g, 0.025, 0.35, 0.03, -0.3, 1.35, 0.37, '#555'); B(g, 0.025, 0.55, 0.03, -0.3, 0.6, 0.37, '#555');
});
def('stove', 'Gas stove (2 burner)', 'Kitchen', { color: '#111111', note: 'Counter-top; y = 0.9' }, (g, p, c) => {
  B(g, 0.7, 0.08, 0.42, 0, 0, 0, c, { r: 0.15 });
  for (const x of [-0.17, 0.17]) { C(g, 0.09, 0.02, x, 0.08, 0, '#333', { m: 0.8 }); C(g, 0.05, 0.02, x, 0.09, 0, '#555', { m: 0.8 }); }
  C(g, 0.15, 0.12, 0.17, 0.1, 0, CHROME, { m: 0.9, r: 0.3 });
});
def('dining_set_small', 'Steel tumbler & plate set', 'Kitchen', { color: CHROME, note: 'Table-top; y = 0.75' }, (g, p, c) => {
  C(g, 0.15, 0.015, 0, 0, 0, c, { m: 0.95, r: 0.2 }); C(g, 0.035, 0.11, 0.22, 0, 0, c, { m: 0.95, r: 0.2, rt: 0.04 });
});

// ======================= RESTAURANT =======================
function tableSetting(g, w, d, y) {
  for (const [x, z] of [[0, d / 2 - 0.18], [0, -d / 2 + 0.18]]) {
    C(g, 0.12, 0.012, x, y, z, WHITE, { r: 0.3 });
    C(g, 0.035, 0.12, x + 0.18, y, z * 0.7, '#cfe8f5', { r: 0.05, op: 0.4, rt: 0.04 });
  }
}
def('rest_table', 'Restaurant table (square)', 'Restaurant', { color: '#f4f1ea', params: { w: 0.75, d: 0.75, setting: 1 } }, (g, p, c) => {
  C(g, 0.25, 0.03, 0, 0, 0, '#222'); C(g, 0.04, 0.72, 0, 0, 0, '#222', { m: 0.6 });
  B(g, p.w + 0.08, 0.24, p.d + 0.08, 0, 0.52, 0, c, { r: 1 });
  if (p.setting) tableSetting(g, p.w, p.d, 0.76);
});
def('round_table', 'Restaurant table (round)', 'Restaurant', { color: '#f4f1ea', params: { r: 0.5, setting: 1 } }, (g, p, c) => {
  C(g, 0.25, 0.03, 0, 0, 0, '#222'); C(g, 0.04, 0.72, 0, 0, 0, '#222', { m: 0.6 });
  C(g, p.r + 0.05, 0.25, 0, 0.51, 0, c, { r: 1, seg: 32 });
  if (p.setting) tableSetting(g, p.r * 2, p.r * 2, 0.76);
});
def('booth', 'Booth seat', 'Restaurant', { color: '#8b1e2b', params: { w: 1.4 } }, (g, p, c) => {
  B(g, p.w, 0.3, 0.55, 0, 0, 0, DARKWOOD);
  B(g, p.w, 0.14, 0.55, 0, 0.3, 0, c, { r: 0.6 });
  B(g, p.w, 0.75, 0.15, 0, 0.42, -0.2, c, { r: 0.6 });
  B(g, p.w, 0.05, 0.25, 0, 1.15, -0.2, DARKWOOD);
});
def('bar_counter', 'Bar / service counter', 'Restaurant', { color: DARKWOOD, params: { w: 3.5 } }, (g, p, c) => {
  B(g, p.w, 1.05, 0.55, 0, 0, 0, c);
  B(g, p.w + 0.1, 0.05, 0.75, 0, 1.05, 0.08, '#2a2a2a', { r: 0.2 });
  C(g, 0.025, p.w, 0, 0.2, 0.38, '#c9a227', { rz: Math.PI / 2, m: 0.9, r: 0.3 });
  B(g, p.w - 0.1, 0.04, 0.45, 0, 0.8, -0.05, '#333');
});
def('bar_stool', 'Bar stool', 'Restaurant', { color: '#222222' }, (g, p, c) => {
  C(g, 0.22, 0.03, 0, 0, 0, c, { m: 0.7 }); C(g, 0.03, 0.72, 0, 0, 0, c, { m: 0.8 });
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 24), mat(CHROME, { m: 1, r: 0.2 }));
  t.rotation.x = Math.PI / 2; t.position.y = 0.3; g.add(t);
  C(g, 0.2, 0.07, 0, 0.72, 0, '#7a2a2a', { r: 0.5 });
});
def('cash_counter', 'Cash counter', 'Restaurant', { color: DARKWOOD }, (g, p, c) => {
  B(g, 1.4, 1.0, 0.6, 0, 0, 0, c); B(g, 1.45, 0.04, 0.65, 0, 1.0, 0, '#222');
  B(g, 0.35, 0.1, 0.3, -0.3, 1.04, 0, '#333'); B(g, 0.3, 0.22, 0.02, -0.3, 1.14, -0.1, '#111', { e: '#1b3b5a', ei: 0.6 });
});
def('menu_board', 'Menu board', 'Restaurant', { color: '#1f2a1f', params: { w: 1.4, h: 0.9 }, note: 'Wall-mounted; set y ≈ 1.6' }, (g, p, c) => {
  B(g, p.w + 0.06, p.h + 0.06, 0.03, 0, 0, 0, DARKWOOD);
  T(g, ['MENU', 'Idli ........ 40', 'Dosa ........ 60', 'Vada ........ 30', 'Filter Coffee 20'], p.w, p.h, 0, (p.h + 0.06) / 2, 0.02, { bg: c, fg: '#f4efe0', align: 'left', weight: 'normal', font: 'Courier New, monospace' });
});
def('pendant_lamp', 'Pendant lamp (practical)', 'Restaurant', { color: '#2b2b2b', params: { drop: 1.0, intensity: 3 }, note: 'Origin = ceiling; set y to ceiling height' }, (g, p, c) => {
  C(g, 0.004, p.drop, 0, -p.drop, 0, '#111');
  C(g, 0.2, 0.2, 0, -p.drop - 0.2, 0, c, { rt: 0.05, side: 1, m: 0.5 });
  S(g, 0.05, 0, -p.drop - 0.17, 0, '#fff', { e: '#ffd9a0', ei: 2 });
  pointLight(g, '#ffd2a0', p.intensity, 5, 0, -p.drop - 0.25, 0);
});
def('kitchen_pass', 'Kitchen pass', 'Restaurant', { color: STEEL, params: { w: 2.4 } }, (g, p, c) => {
  B(g, p.w, 0.9, 0.7, 0, 0, 0, c, { m: 0.8, r: 0.35 });
  B(g, p.w, 0.03, 0.4, 0, 1.4, 0, c, { m: 0.8, r: 0.35 });
  for (const s of [-1, 1]) B(g, 0.03, 0.5, 0.03, s * (p.w / 2 - 0.05), 0.9, 0, c, { m: 0.8 });
  B(g, p.w - 0.2, 0.04, 0.15, 0, 1.36, 0, '#331', { e: '#ff5a1f', ei: 0.6 });
});
def('shelf_bottles', 'Back-bar shelf', 'Restaurant', { color: DARKWOOD, params: { w: 2 }, note: 'Wall-mounted; y ≈ 1.2' }, (g, p, c) => {
  const r = rng(11); const cols = ['#2e7d4f', '#7a3e1d', '#c9a227', '#ddeeff', '#5a1e1e'];
  for (let i = 0; i < 3; i++) {
    B(g, p.w, 0.03, 0.25, 0, i * 0.4, 0, c);
    for (let x = -p.w / 2 + 0.1; x < p.w / 2 - 0.05; x += 0.11 + r() * 0.04) C(g, 0.035, 0.25 + r() * 0.08, x, i * 0.4 + 0.03, 0, cols[Math.floor(r() * cols.length)], { r: 0.1, op: 0.8, rt: 0.015 });
  }
});

// ======================= OFFICE & POLICE =======================
def('office_desk', 'Office desk', 'Office & Police', { color: '#8a6a4a', params: { w: 1.5, d: 0.75 } }, (g, p, c) => {
  B(g, p.w, 0.04, p.d, 0, 0.71, 0, c, { r: 0.5 });
  B(g, 0.45, 0.68, p.d - 0.05, p.w / 2 - 0.25, 0.03, 0, c);
  for (let i = 0; i < 3; i++) B(g, 0.12, 0.015, 0.02, p.w / 2 - 0.25, 0.2 + i * 0.22, p.d / 2 - 0.02, CHROME, { m: 1 });
  B(g, 0.04, 0.71, p.d - 0.05, -p.w / 2 + 0.03, 0, 0, c);
  B(g, p.w - 0.5, 0.4, 0.02, -0.2, 0.3, -p.d / 2 + 0.04, c);
});
def('office_chair', 'Office chair (swivel)', 'Office & Police', { color: '#222222' }, (g, p, c) => {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; B(g, 0.3, 0.03, 0.04, Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15, '#333', { ry: -a }); S(g, 0.03, Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29, '#111'); }
  C(g, 0.03, 0.35, 0, 0.08, 0, CHROME, { m: 0.9 });
  B(g, 0.5, 0.08, 0.48, 0, 0.42, 0, c, { r: 0.6 });
  B(g, 0.46, 0.55, 0.06, 0, 0.58, -0.25, c, { r: 0.6, rx: -0.08 });
  for (const s of [-1, 1]) B(g, 0.05, 0.03, 0.28, s * 0.26, 0.64, -0.02, '#333');
});
def('computer', 'Computer (monitor + keyboard)', 'Office & Police', { color: '#111111', note: 'Desk-top; y = 0.75' }, (g, p, c) => {
  B(g, 0.2, 0.015, 0.16, 0, 0, -0.12, c); B(g, 0.04, 0.3, 0.03, 0, 0, -0.14, c);
  B(g, 0.56, 0.34, 0.03, 0, 0.12, -0.11, c, { r: 0.3 });
  B(g, 0.53, 0.31, 0.003, 0, 0.135, -0.094, '#0c2338', { e: '#1f5a8a', ei: 0.5 });
  B(g, 0.44, 0.02, 0.14, 0, 0, 0.12, '#2a2a2a'); B(g, 0.06, 0.02, 0.1, 0.3, 0, 0.13, '#2a2a2a');
});
def('filing_cabinet', 'Filing cabinet', 'Office & Police', { color: '#7d8a96' }, (g, p, c) => {
  B(g, 0.46, 1.32, 0.62, 0, 0, 0, c, { m: 0.6, r: 0.45 });
  for (let i = 0; i < 4; i++) { B(g, 0.42, 0.005, 0.005, 0, 0.33 * i + 0.01, 0.31, '#333'); B(g, 0.14, 0.025, 0.025, 0, 0.33 * i + 0.22, 0.32, CHROME, { m: 1 }); }
});
def('front_desk', 'Front desk / reception', 'Office & Police', { color: '#5d4a3a', params: { w: 2.6 } }, (g, p, c) => {
  B(g, p.w, 1.1, 0.12, 0, 0, 0.3, c);
  B(g, p.w + 0.05, 0.04, 0.35, 0, 1.1, 0.25, '#2a2a2a');
  B(g, p.w, 0.04, 0.7, 0, 0.72, -0.1, c);
  B(g, 0.05, 0.72, 0.6, -p.w / 2 + 0.03, 0, -0.1, c); B(g, 0.05, 0.72, 0.6, p.w / 2 - 0.03, 0, -0.1, c);
});
def('cell_bars', 'Jail cell bars', 'Office & Police', { color: '#3c3f44', params: { w: 3, h: 2.7, door: 1 } }, (g, p, c) => {
  const o = { m: 0.8, r: 0.4 };
  for (let x = -p.w / 2 + 0.06; x <= p.w / 2 - 0.05; x += 0.13) C(g, 0.014, p.h, x, 0, 0, c, { ...o, seg: 8 });
  for (const y of [0.05, 1.05, p.h - 0.08]) B(g, p.w, 0.06, 0.05, 0, y, 0, c, o);
  B(g, 0.08, p.h, 0.08, -p.w / 2, 0, 0, c, o); B(g, 0.08, p.h, 0.08, p.w / 2, 0, 0, c, o);
  if (p.door) { B(g, 0.06, 2.1, 0.06, p.w / 2 - 1.0, 0, 0.02, c, o); B(g, 0.06, 2.1, 0.06, p.w / 2 - 0.1, 0, 0.02, c, o); B(g, 0.12, 0.18, 0.08, p.w / 2 - 0.95, 1.0, 0.05, '#222', o); }
});
def('notice_board', 'Notice board', 'Office & Police', { color: '#b5895a', params: { w: 1.5, h: 1.0 }, note: 'Wall-mounted; y ≈ 1.0' }, (g, p, c) => {
  B(g, p.w + 0.06, p.h + 0.06, 0.03, 0, 0, 0, DARKWOOD); B(g, p.w, p.h, 0.01, 0, 0.03, 0.02, c, { r: 1 });
  const r = rng(5);
  for (let i = 0; i < 9; i++) B(g, 0.15 + r() * 0.1, 0.2 + r() * 0.1, 0.004, (r() - 0.5) * (p.w - 0.3), 0.1 + r() * (p.h - 0.4), 0.028, r() > 0.6 ? '#fff3a0' : WHITE, { rz: (r() - 0.5) * 0.2, shadow: false });
});
def('whiteboard', 'Whiteboard', 'Office & Police', { color: '#fbfbfb', params: { w: 1.8, h: 1.1 }, note: 'Wall-mounted; y ≈ 0.9' }, (g, p, c) => {
  B(g, p.w + 0.04, p.h + 0.04, 0.03, 0, 0, 0, '#b0b4b8', { m: 0.8 }); B(g, p.w, p.h, 0.01, 0, 0.02, 0.012, c, { r: 0.15 });
  B(g, p.w * 0.5, 0.03, 0.06, 0, 0, 0.04, '#b0b4b8', { m: 0.8 });
});
def('bench', 'Bench (metal)', 'Office & Police', { color: '#4f5a66', params: { w: 1.8 } }, (g, p, c) => {
  for (const s of [-1, 1]) { B(g, 0.05, 0.45, 0.45, s * (p.w / 2 - 0.1), 0, 0, '#333', { m: 0.7 }); B(g, 0.05, 0.45, 0.05, s * (p.w / 2 - 0.1), 0.45, -0.2, '#333', { m: 0.7 }); }
  B(g, p.w, 0.04, 0.45, 0, 0.43, 0, c, { m: 0.6, r: 0.4 });
  B(g, p.w, 0.3, 0.03, 0, 0.55, -0.22, c, { m: 0.6, r: 0.4 });
});
def('locker', 'Lockers', 'Office & Police', { color: '#5a6f7f', params: { n: 4 } }, (g, p, c) => {
  for (let i = 0; i < p.n; i++) {
    const x = (i - (p.n - 1) / 2) * 0.4;
    B(g, 0.39, 1.8, 0.5, x, 0, 0, c, { m: 0.6, r: 0.4 });
    for (let k = 0; k < 4; k++) B(g, 0.2, 0.008, 0.005, x, 1.55 + k * 0.04, 0.252, '#333');
    B(g, 0.02, 0.1, 0.02, x + 0.14, 1.0, 0.26, CHROME, { m: 1 });
  }
});
def('water_cooler', 'Water dispenser', 'Office & Police', { color: '#f0f0f0' }, (g, p, c) => {
  B(g, 0.32, 1.0, 0.32, 0, 0, 0, c); C(g, 0.13, 0.45, 0, 1.0, 0, '#7fb8e6', { r: 0.05, op: 0.6 });
  B(g, 0.05, 0.05, 0.04, -0.07, 0.75, 0.17, '#2266cc'); B(g, 0.05, 0.05, 0.04, 0.07, 0.75, 0.17, '#cc2222');
});
def('metal_table', 'Interrogation table', 'Office & Police', { color: '#9aa1a8', params: { w: 1.2, d: 0.75 } }, (g, p, c) => {
  B(g, p.w, 0.03, p.d, 0, 0.72, 0, c, { m: 0.8, r: 0.35 });
  legs4(g, p.w, p.d, 0.72, 0.04, 0.04, '#555');
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 16), mat(CHROME, { m: 1 }));
  t.position.set(0, 0.76, 0); t.rotation.x = Math.PI / 2; g.add(t);
});
def('flag', 'Flag on pole', 'Office & Police', { color: '#ff9933' }, (g, p, c) => {
  C(g, 0.15, 0.08, 0, 0, 0, '#333'); C(g, 0.015, 2.2, 0, 0, 0, '#c9a227', { m: 0.8 }); S(g, 0.035, 0, 2.22, 0, '#c9a227', { m: 0.9 });
  [c, '#ffffff', '#138808'].forEach((col, i) => B(g, 0.9, 0.2, 0.01, 0.47, 2.0 - i * 0.2, 0, col, { r: 1, side: 1 }));
  C(g, 0.07, 0.012, 0.47, 1.9, 0, '#000080', { rx: Math.PI / 2 });
});

// ======================= COURT =======================
const COURTWOOD = '#5a3520';
def('judge_bench', "Judge's bench (dais)", 'Court', { color: COURTWOOD, params: { w: 3.2 }, note: 'Judge sits on the 0.45m dais behind (−z)' }, (g, p, c) => {
  B(g, p.w + 1.0, 0.45, 2.2, 0, 0, -0.85, '#3a2416');
  B(g, p.w, 1.3, 0.1, 0, 0, 0.2, c);
  B(g, p.w + 0.1, 0.05, 0.85, 0, 1.3, -0.15, c, { r: 0.4 });
  B(g, 0.1, 1.3, 0.75, -p.w / 2, 0, -0.2, c); B(g, 0.1, 1.3, 0.75, p.w / 2, 0, -0.2, c);
  for (let i = 0; i < 4; i++) B(g, p.w / 4 - 0.15, 0.9, 0.02, -p.w / 2 + (p.w / 4) * (i + 0.5), 0.2, 0.26, '#6b4026');
  C(g, 0.22, 0.03, 0, 0.75, 0.28, '#c9a227', { rx: Math.PI / 2, m: 0.8, r: 0.3 });
  B(g, 0.3, 0.06, 0.22, 0.6, 1.35, -0.2, '#2e3d6b');
  B(g, 0.06, 0.03, 0.18, -0.6, 1.35, -0.2, '#3a2416');
});
def('high_back_chair', 'High-back chair (judge)', 'Court', { color: '#3a1a12' }, (g, p, c) => {
  B(g, 0.6, 0.45, 0.55, 0, 0, 0, DARKWOOD); B(g, 0.56, 0.08, 0.52, 0, 0.42, 0.01, c, { r: 0.5 });
  B(g, 0.62, 0.9, 0.1, 0, 0.45, -0.24, c, { r: 0.5 }); B(g, 0.66, 0.08, 0.12, 0, 1.35, -0.24, DARKWOOD);
  for (const s of [-1, 1]) B(g, 0.07, 0.25, 0.5, s * 0.3, 0.47, 0, DARKWOOD);
});
function boxedStand(g, w, d, rise, panelH, c, rails) {
  B(g, w, rise, d, 0, 0, 0, '#3a2416');
  B(g, w, panelH, 0.06, 0, rise, d / 2 - 0.03, c);
  B(g, 0.06, panelH, d, -w / 2 + 0.03, rise, 0, c); B(g, 0.06, panelH, d, w / 2 - 0.03, rise, 0, c);
  B(g, w + 0.06, 0.05, 0.12, 0, rise + panelH, d / 2 - 0.03, c);
  if (rails) {
    const top = rise + panelH;
    for (let x = -w / 2 + 0.1; x < w / 2; x += 0.14) C(g, 0.012, rails, x, top, d / 2 - 0.03, '#c9a227', { m: 0.8, seg: 8 });
    B(g, w, 0.04, 0.05, 0, top + rails, d / 2 - 0.03, '#c9a227', { m: 0.8 });
  }
}
def('witness_box', 'Witness box', 'Court', { color: COURTWOOD }, (g, p, c) => boxedStand(g, 1.1, 1.0, 0.3, 1.0, c, 0));
def('dock', 'Accused dock', 'Court', { color: COURTWOOD, params: { w: 1.8 } }, (g, p, c) => boxedStand(g, p.w, 1.2, 0.2, 0.9, c, 0.45));
def('jury_box', 'Jury box (2 rows)', 'Court', { color: COURTWOOD, params: { seats: 6 } }, (g, p, c) => {
  const w = p.seats * 0.6 + 0.4;
  B(g, w, 0.3, 0.9, 0, 0, -0.9, '#3a2416');
  B(g, w, 0.95, 0.08, 0, 0, 0.45, c);
  for (let r = 0; r < 2; r++) for (let i = 0; i < p.seats; i++) {
    const cg = new THREE.Group(); cg.position.set(-w / 2 + 0.5 + i * 0.6, r * 0.3, r === 0 ? 0 : -0.9);
    PROPS.chair.build(cg, {}, COURTWOOD); g.add(cg);
  }
});
def('counsel_table', "Lawyers' table", 'Court', { color: '#6b4226', params: { w: 2.2, d: 0.9 } }, (g, p, c) => {
  B(g, p.w, 0.05, p.d, 0, 0.72, 0, c, { r: 0.45 });
  B(g, p.w - 0.1, 0.55, 0.03, 0, 0.17, p.d / 2 - 0.05, c);
  legs4(g, p.w, p.d, 0.72, 0.05, 0.07, c);
  const r = rng(9);
  for (let i = 0; i < 4; i++) B(g, 0.24, 0.02 + r() * 0.06, 0.32, -p.w / 2 + 0.3 + i * 0.5, 0.77, (r() - 0.5) * 0.3, r() > 0.5 ? '#f3efe2' : '#c9b48a', { ry: (r() - 0.5) * 0.5 });
});
def('gallery_bench', 'Gallery bench / pew', 'Court', { color: '#6b4226', params: { w: 3 } }, (g, p, c) => {
  B(g, p.w, 0.05, 0.42, 0, 0.42, 0, c); B(g, p.w, 0.5, 0.04, 0, 0.47, -0.2, c, { rx: -0.08 });
  for (const s of [-1, 0, 1]) B(g, 0.05, s === 0 ? 0.42 : 0.92, 0.45, s * (p.w / 2 - 0.03), 0, 0, c);
});
def('court_railing', 'Bar railing (with gate)', 'Court', { color: COURTWOOD, params: { w: 8, gate: 1 } }, (g, p, c) => {
  const gap = p.gate ? 1.0 : 0;
  for (const s of [-1, 1]) {
    const len = (p.w - gap) / 2, cx = s * (gap / 2 + len / 2);
    B(g, len, 0.06, 0.1, cx, 0.88, 0, c); B(g, len, 0.06, 0.08, cx, 0.05, 0, c);
    for (let x = -len / 2 + 0.06; x <= len / 2; x += 0.14) C(g, 0.02, 0.78, cx + x, 0.1, 0, c, { seg: 8 });
    B(g, 0.1, 1.0, 0.1, s * gap / 2, 0, 0, c); B(g, 0.1, 1.0, 0.1, s * p.w / 2, 0, 0, c);
  }
});
def('clerk_desk', "Court clerk's desk", 'Court', { color: COURTWOOD, params: { w: 2.4 } }, (g, p, c) => {
  B(g, p.w, 0.95, 0.08, 0, 0, 0.3, c); B(g, p.w + 0.05, 0.04, 0.75, 0, 0.95, 0, c, { r: 0.4 });
  B(g, 0.08, 0.95, 0.7, -p.w / 2, 0, 0, c); B(g, 0.08, 0.95, 0.7, p.w / 2, 0, 0, c);
});

// ======================= HOSPITAL =======================
def('hospital_bed', 'Hospital bed', 'Hospital', { color: '#e8eef2', note: 'Head end towards −z' }, (g, p, c) => {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { C(g, 0.025, 0.45, sx * 0.42, 0.08, sz * 0.95, CHROME, { m: 0.9 }); S(g, 0.06, sx * 0.42, 0.06, sz * 0.95, '#222'); }
  B(g, 0.95, 0.08, 2.05, 0, 0.5, 0, '#cfd6dc', { m: 0.5 });
  B(g, 0.88, 0.14, 1.35, 0, 0.58, 0.32, c, { r: 0.95 });
  const head = B(g, 0.88, 0.14, 0.7, 0, 0.82, -0.62, c, { r: 0.95, center: true, rx: 0.5 });
  B(g, 0.5, 0.1, 0.3, 0, 1.0, -0.78, WHITE, { center: true, rx: 0.5, r: 1 });
  B(g, 0.92, 0.04, 1.3, 0, 0.72, 0.35, '#8fb3c9', { r: 1 });
  B(g, 0.95, 0.55, 0.05, 0, 0.5, -1.03, '#8fb3c9'); B(g, 0.95, 0.35, 0.05, 0, 0.5, 1.03, '#8fb3c9');
  for (const s of [-1, 1]) B(g, 0.03, 0.2, 0.9, s * 0.48, 0.72, -0.25, CHROME, { m: 0.9 });
  void head;
});
def('iv_stand', 'IV drip stand', 'Hospital', { color: CHROME }, (g, p, c) => {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; B(g, 0.28, 0.02, 0.03, Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14, c, { ry: -a, m: 0.9 }); }
  C(g, 0.012, 2.0, 0, 0.05, 0, c, { m: 0.9 }); B(g, 0.3, 0.01, 0.01, 0, 2.0, 0, c, { m: 0.9 });
  B(g, 0.1, 0.18, 0.03, 0.12, 1.78, 0, '#e8f4ff', { op: 0.7, r: 0.1 });
});
def('vitals_monitor', 'Patient monitor', 'Hospital', { color: '#d8dde2' }, (g, p, c) => {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; B(g, 0.28, 0.02, 0.03, Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14, '#555', { ry: -a }); }
  C(g, 0.02, 1.2, 0, 0.05, 0, '#777', { m: 0.8 });
  B(g, 0.36, 0.3, 0.12, 0, 1.25, 0, c);
  T(g, ['HR 72   SpO2 98', 'BP 120/80'], 0.3, 0.22, 0, 1.4, 0.061, { bg: '#031a0a', fg: '#3dff7a', glow: 0.8, weight: 'normal' });
});
def('curtain_divider', 'Curtain divider (ward)', 'Hospital', { color: '#9fc7c0', params: { w: 2.2 } }, (g, p, c) => {
  B(g, p.w, 0.03, 0.04, 0, 2.3, 0, '#ccc', { m: 0.7 });
  for (const s of [-1, 1]) C(g, 0.015, 2.3, s * p.w / 2, 0, 0, '#ccc', { m: 0.7 });
  const n = Math.round(p.w / 0.12);
  for (let i = 0; i < n; i++) B(g, p.w / n + 0.01, 1.95, 0.02, -p.w / 2 + (p.w / n) * (i + 0.5), 0.3, (i % 2) * 0.04, c, { r: 1 });
});

// ======================= STREET =======================
def('road', 'Road (asphalt)', 'Street', { color: '#2f3033', params: { l: 30, w: 7 }, note: 'Runs along X' }, (g, p, c) => {
  B(g, p.l, 0.05, p.w, 0, -0.05, 0, c, { r: 0.95, shadow: false });
  for (let x = -p.l / 2 + 1.5; x < p.l / 2 - 1; x += 6) B(g, 3, 0.004, 0.12, x, 0, 0, '#f2f2f2', { shadow: false });
  for (const s of [-1, 1]) B(g, p.l, 0.004, 0.12, 0, 0, s * (p.w / 2 - 0.25), '#e8c547', { shadow: false });
});
def('sidewalk', 'Sidewalk / footpath', 'Street', { color: '#a9a39a', params: { l: 30, w: 3 }, note: 'Kerb on the +Z edge' }, (g, p, c) => {
  B(g, p.l, 0.15, p.w - 0.2, 0, 0, -0.1, c, { r: 0.9 });
  const k = p.l / 1;
  for (let i = 0; i < k; i++) B(g, 0.98, 0.16, 0.2, -p.l / 2 + i + 0.5, 0, p.w / 2 - 0.1, i % 2 ? '#e8e8e8' : '#222', { r: 0.9 });
});
def('crosswalk', 'Zebra crossing', 'Street', { color: '#f2f2f2', params: { w: 7 } }, (g, p, c) => {
  for (let z = -p.w / 2 + 0.6; z < p.w / 2 - 0.3; z += 1.0) B(g, 3, 0.005, 0.5, 0, 0, z, c, { shadow: false });
});
def('building', 'Building facade', 'Street', { color: '#c9b8a0', params: { w: 10, h: 12, floors: 4, sign: 'SRI MURUGAN STORES' }, note: 'Front face at z = 0' }, (g, p, c) => {
  B(g, p.w, p.h, 3, 0, 0, -1.5, c, { r: 0.95 });
  B(g, p.w + 0.1, 0.25, 0.4, 0, p.h, -0.1, '#8d8070');
  const gh = 3.6, fh = (p.h - gh) / Math.max(1, p.floors - 1);
  // ground-floor shop
  B(g, p.w - 1, 2.6, 0.05, 0, 0.05, 0.02, '#777', { m: 0.6 });
  for (let y = 0.15; y < 2.6; y += 0.12) B(g, p.w - 1, 0.015, 0.02, 0, y, 0.05, '#5d5d5d', { shadow: false });
  if (p.sign) T(g, [String(p.sign)], p.w - 1, 0.7, 0, 3.05, 0.08, { bg: '#b3261e', fg: '#fff4c2' });
  B(g, p.w, 0.12, 1.0, 0, gh - 0.1, 0.5, '#8d8070');
  const nw = Math.max(1, Math.floor(p.w / 2.4));
  for (let f = 1; f < p.floors; f++) {
    const y = gh + (f - 1) * fh + 0.6;
    for (let i = 0; i < nw; i++) {
      const x = -p.w / 2 + (p.w / nw) * (i + 0.5);
      B(g, 1.2, 1.4, 0.08, x, y, 0.02, '#1a2633', { r: 0.1, m: 0.5 });
      B(g, 1.4, 0.08, 0.25, x, y - 0.05, 0.1, '#eee');
      B(g, 1.4, 0.08, 0.35, x, y + 1.45, 0.15, '#eee');
    }
    if (f < p.floors - 0) B(g, p.w, 0.15, 0.2, 0, gh + (f - 1) * fh, 0.05, '#b3a690');
  }
});
def('streetlight', 'Streetlight (practical)', 'Street', { color: '#5a6066', params: { h: 7, intensity: 300 }, note: 'Arm overhangs +Z (towards road)' }, (g, p, c) => {
  C(g, 0.12, 0.4, 0, 0, 0, c, { m: 0.6 }); C(g, 0.07, p.h, 0, 0, 0, c, { m: 0.6, rt: 0.05 });
  B(g, 0.06, 0.06, 1.6, 0, p.h - 0.1, 0.8, c, { m: 0.6 });
  B(g, 0.3, 0.1, 0.6, 0, p.h - 0.2, 1.5, '#333', { m: 0.6 });
  B(g, 0.24, 0.02, 0.5, 0, p.h - 0.22, 1.5, '#fff', { e: '#ffd28a', ei: 3 });
  const l = spotLight(g, '#ffc98a', p.intensity, 55, 0, p.h - 0.3, 1.5, 0, 0, 2.2, false, 25);
  l.penumbra = 0.7; l.userData.practical = true; l.userData.night = true;
});
def('traffic_light', 'Traffic signal', 'Street', { color: '#2a2a2a' }, (g, p, c) => {
  C(g, 0.06, 3.0, 0, 0, 0, '#555', { m: 0.6 });
  B(g, 0.32, 0.9, 0.25, 0, 3.0, 0, c);
  [['#ff2a2a', 0.04], ['#ffb000', 0.04], ['#25ff6a', 2]].forEach(([col, ei], i) => C(g, 0.09, 0.04, 0, 3.7 - i * 0.27, 0.13, col, { rx: Math.PI / 2, e: col, ei }));
});
def('tree', 'Tree', 'Street', { color: '#3f7a3a', params: { h: 5 } }, (g, p, c) => {
  C(g, 0.15, p.h * 0.5, 0, 0, 0, '#5a4020', { rt: 0.1 });
  const r = rng(Math.round(p.h * 13));
  for (let i = 0; i < 6; i++) S(g, p.h * (0.17 + r() * 0.08), (r() - 0.5) * p.h * 0.35, p.h * (0.55 + r() * 0.3), (r() - 0.5) * p.h * 0.35, c, { flat: true, seg: 7 });
});
def('bus_shelter', 'Bus shelter', 'Street', { color: '#2d5f8a', params: { w: 4, name: 'BUS STOP' } }, (g, p, c) => {
  const d = 1.6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(g, 0.04, 2.5, sx * (p.w / 2 - 0.1), 0, sz * (d / 2 - 0.1), '#8a9299', { m: 0.7 });
  B(g, p.w + 0.3, 0.1, d + 0.4, 0, 2.5, 0.1, c, { m: 0.4 });
  T(g, [String(p.name)], p.w * 0.6, 0.3, 0, 2.55, d / 2 + 0.31, { bg: c, fg: '#fff' });
  B(g, p.w - 0.2, 1.8, 0.02, 0, 0.4, -d / 2 + 0.1, '#bfe3ff', GLASS);
  B(g, 0.02, 1.8, d - 0.3, -p.w / 2 + 0.1, 0.4, 0, '#bfe3ff', GLASS);
  B(g, p.w - 0.6, 0.05, 0.4, 0, 0.45, -d / 2 + 0.35, '#8a9299', { m: 0.6 });
  for (const s of [-1, 1]) B(g, 0.05, 0.45, 0.3, s * (p.w / 2 - 0.6), 0, -d / 2 + 0.35, '#666');
  B(g, 1.0, 1.4, 0.04, p.w / 2 - 0.7, 0.6, -d / 2 + 0.13, '#fff', { e: '#fff6d8', ei: 0.4 });
});
def('signpost', 'Bus stop sign', 'Street', { color: '#2d5f8a', params: { text: 'BUS 21G' } }, (g, p, c) => {
  C(g, 0.035, 2.8, 0, 0, 0, '#888', { m: 0.6 });
  T(g, [String(p.text)], 0.5, 0.5, 0, 2.5, 0.04, { bg: c, fg: '#fff' });
});
def('trash_bin', 'Trash bin', 'Street', { color: '#2e7d4f' }, (g, p, c) => { C(g, 0.25, 0.9, 0, 0, 0, c, { rt: 0.28, m: 0.3 }); C(g, 0.29, 0.05, 0, 0.9, 0, '#222'); });
def('utility_pole', 'Utility / electric pole', 'Street', { color: '#9a9a96', params: { h: 9 } }, (g, p, c) => {
  B(g, 0.22, p.h, 0.18, 0, 0, 0, c, { r: 0.95 });
  B(g, 1.6, 0.1, 0.1, 0, p.h - 0.6, 0, '#666', { m: 0.5 });
  for (const x of [-0.7, 0, 0.7]) C(g, 0.04, 0.12, x, p.h - 0.5, 0, '#ddd');
  B(g, 0.5, 0.7, 0.4, 0.3, p.h - 2.2, 0, '#6b6f72', { m: 0.5 });
});
def('tea_stall', 'Tea stall (kadai)', 'Street', { color: '#d9a441', params: { sign: 'TEA · COFFEE' } }, (g, p, c) => {
  B(g, 2.0, 0.95, 0.8, 0, 0, 0, c);
  B(g, 2.1, 0.05, 0.9, 0, 0.95, 0.02, '#5d3a1a');
  for (const sx of [-1, 1]) C(g, 0.03, 2.4, sx * 0.95, 0, -0.35, '#5d3a1a');
  B(g, 2.4, 0.04, 1.6, 0, 2.3, 0.3, '#1f6f4a', { rx: 0.18, center: true });
  T(g, [String(p.sign)], 1.8, 0.35, 0, 2.05, -0.33, { bg: '#b3261e', fg: '#fff' });
  C(g, 0.13, 0.28, -0.6, 1.0, 0.1, CHROME, { m: 0.95, r: 0.2 });
  for (let i = 0; i < 4; i++) C(g, 0.09, 0.25, 0.1 + i * 0.22, 1.0, 0.15, '#e8f4ff', { op: 0.5, r: 0.05 });
  B(g, 1.9, 0.03, 0.25, 0, 1.6, -0.3, '#5d3a1a');
  const r = rng(4);
  for (let i = 0; i < 10; i++) B(g, 0.12, 0.2, 0.06, -0.85 + i * 0.18, 1.63, -0.3, ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a'][Math.floor(r() * 4)]);
});
def('barricade', 'Police barricade', 'Street', { color: '#f2c200', params: { w: 2 } }, (g, p, c) => {
  for (const s of [-1, 1]) { B(g, 0.06, 1.0, 0.5, s * (p.w / 2 - 0.1), 0, 0, '#333'); }
  for (let i = 0; i < Math.round(p.w / 0.25); i++) B(g, 0.25, 0.25, 0.04, -p.w / 2 + 0.125 + i * 0.25, 0.7, 0, i % 2 ? '#111' : c);
  B(g, p.w, 0.05, 0.04, 0, 0.35, 0, c);
});
def('bollard', 'Bollard', 'Street', { color: '#e0e0e0' }, (g, p, c) => { C(g, 0.1, 0.9, 0, 0, 0, c); B(g, 0.21, 0.08, 0.21, 0, 0.7, 0, '#d22', { shadow: false }); });
def('compound_wall', 'Compound wall', 'Street', { color: '#d8cfc0', params: { w: 5, h: 1.8 } }, (g, p, c) => {
  B(g, p.w, p.h, 0.23, 0, 0, 0, c, { r: 0.95 }); B(g, p.w + 0.05, 0.08, 0.3, 0, p.h, 0, '#a89f90');
  for (let x = -p.w / 2; x <= p.w / 2 + 0.01; x += 2.5) B(g, 0.35, p.h + 0.15, 0.35, x, 0, 0, '#c9bfae');
});

// ======================= VEHICLES =======================
function wheel(g, r, w, x, y, z) {
  C(g, r, w, x, y, z, '#151515', { rz: Math.PI / 2, seg: 18, r: 0.9 });
  C(g, r * 0.55, w + 0.01, x, y, z, '#9aa1a8', { rz: Math.PI / 2, seg: 12, m: 0.8 });
}
def('car', 'Car (sedan)', 'Vehicles', { color: '#b0b8c0', note: 'Faces +Z; 4.4 × 1.75 m' }, (g, p, c) => {
  const o = { m: 0.6, r: 0.3 };
  B(g, 1.76, 0.6, 4.4, 0, 0.3, 0, c, o);
  B(g, 1.6, 0.52, 2.3, 0, 0.9, -0.25, '#1b2430', { m: 0.3, r: 0.1 });
  B(g, 1.56, 0.06, 1.9, 0, 1.4, -0.3, c, o);
  B(g, 1.7, 0.06, 1.2, 0, 0.88, 1.5, c, o);
  for (const x of [-0.62, 0.62]) { B(g, 0.3, 0.1, 0.05, x, 0.68, 2.2, '#fff', { e: '#fff4d0', ei: 1.5 }); B(g, 0.3, 0.1, 0.05, x, 0.72, -2.2, '#f00', { e: '#c00', ei: 1 }); }
  B(g, 1.78, 0.14, 0.12, 0, 0.3, 2.2, '#222'); B(g, 1.78, 0.14, 0.12, 0, 0.3, -2.2, '#222');
  for (const x of [-0.8, 0.8]) for (const z of [-1.35, 1.35]) wheel(g, 0.32, 0.22, x, 0.32, z);
});
def('suv', 'SUV / police jeep', 'Vehicles', { color: '#f0f0f0', params: { police: 1 } }, (g, p, c) => {
  const o = { m: 0.5, r: 0.35 };
  B(g, 1.85, 0.8, 4.6, 0, 0.4, 0, c, o);
  B(g, 1.75, 0.6, 3.0, 0, 1.2, -0.5, '#1b2430', { m: 0.3, r: 0.1 });
  B(g, 1.8, 0.07, 3.1, 0, 1.8, -0.5, c, o);
  if (p.police) {
    B(g, 0.5, 0.1, 0.25, -0.28, 1.87, 0, '#f00', { e: '#ff1a1a', ei: 2 }); B(g, 0.5, 0.1, 0.25, 0.28, 1.87, 0, '#00f', { e: '#1a3cff', ei: 2 });
    T(g, ['POLICE'], 1.6, 0.3, 0.935, 0.85, 0, { bg: c, fg: '#1e3a8a', ry: Math.PI / 2 });
    T(g, ['POLICE'], 1.6, 0.3, -0.935, 0.85, 0, { bg: c, fg: '#1e3a8a', ry: -Math.PI / 2 });
  }
  for (const x of [-0.65, 0.65]) B(g, 0.3, 0.14, 0.05, x, 0.9, 2.3, '#fff', { e: '#fff4d0', ei: 1.5 });
  for (const x of [-0.85, 0.85]) for (const z of [-1.45, 1.45]) wheel(g, 0.38, 0.26, x, 0.38, z);
});
def('auto_rickshaw', 'Auto-rickshaw', 'Vehicles', { color: '#f2c200', note: '3-wheeler, faces +Z' }, (g, p, c) => {
  B(g, 1.3, 0.3, 2.3, 0, 0.25, -0.15, c);
  B(g, 0.7, 0.9, 0.35, 0, 0.25, 0.95, c, { r: 0.4 });
  B(g, 1.1, 0.55, 0.04, 0, 1.15, 0.75, '#cfe8f5', GLASS);
  B(g, 1.3, 0.55, 1.2, 0, 0.55, -0.7, c, { r: 0.5 });
  B(g, 1.1, 0.12, 0.5, 0, 0.55, -0.7, '#222');
  B(g, 1.1, 0.5, 0.12, 0, 0.67, -1.0, '#222');
  B(g, 1.38, 0.08, 2.0, 0, 1.68, -0.25, '#151515', { r: 0.9 });
  for (const sx of [-1, 1]) { C(g, 0.02, 1.0, sx * 0.62, 0.68, 0.7, '#111'); C(g, 0.02, 0.6, sx * 0.62, 1.1, -1.2, '#111'); B(g, 0.02, 0.6, 0.9, sx * 0.67, 1.1, -0.8, '#151515'); }
  C(g, 0.015, 0.7, 0, 1.25, 0.55, '#222', { rz: Math.PI / 2 });
  B(g, 0.15, 0.08, 0.04, 0, 0.95, 1.13, '#fff', { e: '#fff4d0', ei: 1.5 });
  wheel(g, 0.2, 0.12, 0, 0.2, 0.95); wheel(g, 0.2, 0.12, -0.58, 0.2, -0.85); wheel(g, 0.2, 0.12, 0.58, 0.2, -0.85);
});
def('bus', 'City bus', 'Vehicles', { color: '#2a6fb0', params: { route: '21G  BROADWAY' }, note: '11 m, faces +Z' }, (g, p, c) => {
  const L = 11, o = { m: 0.4, r: 0.4 };
  B(g, 2.5, 2.7, L, 0, 0.4, 0, c, o);
  B(g, 2.52, 0.9, L - 1.5, 0, 1.55, -0.4, '#1b2430', { m: 0.3, r: 0.1 });
  B(g, 2.3, 1.3, 0.04, 0, 1.2, L / 2 + 0.01, '#1b2430', { m: 0.3, r: 0.1 });
  B(g, 2.54, 0.15, L, 0, 1.2, 0, '#f2f2f2');
  T(g, [String(p.route)], 1.9, 0.28, 0, 2.75, L / 2 + 0.03, { bg: '#111', fg: '#ff9d00', glow: 1.2 });
  B(g, 0.04, 2.1, 1.1, 1.26, 0.45, 3.6, '#222'); B(g, 0.04, 2.1, 1.1, 1.26, 0.45, -1.0, '#222');
  for (const x of [-0.8, 0.8]) B(g, 0.35, 0.15, 0.05, x, 0.75, L / 2 + 0.01, '#fff', { e: '#fff4d0', ei: 1.5 });
  for (const x of [-1.1, 1.1]) for (const z of [3.3, -3.0]) wheel(g, 0.5, 0.3, x, 0.5, z);
});
def('scooter', 'Scooter / two-wheeler', 'Vehicles', { color: '#c33333' }, (g, p, c) => {
  wheel(g, 0.25, 0.1, 0, 0.25, 0.62); wheel(g, 0.25, 0.1, 0, 0.25, -0.6);
  B(g, 0.4, 0.15, 1.0, 0, 0.3, -0.05, '#333');
  B(g, 0.42, 0.45, 0.75, 0, 0.35, -0.35, c, { r: 0.35, m: 0.4 });
  B(g, 0.32, 0.1, 0.6, 0, 0.8, -0.3, '#1a1a1a');
  B(g, 0.38, 0.8, 0.2, 0, 0.3, 0.5, c, { r: 0.35, m: 0.4, rx: -0.25 });
  C(g, 0.015, 0.65, 0, 1.1, 0.55, '#222', { rz: Math.PI / 2 });
  S(g, 0.07, 0, 1.0, 0.66, '#fff', { e: '#fff4d0', ei: 1.2 });
});

// ======================= FILM LIGHTS =======================
function stand(g, h) {
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; B(g, 0.025, 0.7, 0.025, Math.cos(a) * 0.25, 0.3, Math.sin(a) * 0.25, '#222', { center: true, rx: Math.sin(a) * 0.6, rz: -Math.cos(a) * 0.6 }); }
  C(g, 0.02, h, 0, 0.3, 0, '#333', { m: 0.7 });
}
def('softbox', 'Softbox (LED)', 'Film Lights', { color: '#ffffff', params: { h: 2.0, intensity: 60, kelvin: 5600 }, note: 'Faces +Z' }, (g, p, c) => {
  stand(g, p.h - 0.3);
  B(g, 0.9, 0.6, 0.35, 0, p.h, -0.05, '#111', { center: true, rx: 0.2 });
  B(g, 0.86, 0.56, 0.01, 0, p.h + 0.035, 0.13, c, { center: true, rx: 0.2, e: kelvinToHex(p.kelvin), ei: 2 });
  const l = spotLight(g, kelvinToHex(p.kelvin), p.intensity, 75, 0, p.h, 0.15, 0, p.h - 1.2, 4, false, 25);
  l.penumbra = 1; l.userData.filmLight = true;
});
def('fresnel', 'Fresnel spot (tungsten)', 'Film Lights', { color: '#222222', params: { h: 2.2, intensity: 150, kelvin: 3200, shadow: 1 }, note: 'Hard key light, casts shadows' }, (g, p, c) => {
  stand(g, p.h - 0.3);
  C(g, 0.17, 0.4, 0, p.h, 0, c, { rx: Math.PI / 2 - 0.2, m: 0.5 });
  C(g, 0.13, 0.02, 0, p.h + 0.04, 0.2, '#fff', { rx: Math.PI / 2 - 0.2, e: kelvinToHex(p.kelvin), ei: 3 });
  for (const s of [-1, 1]) B(g, 0.01, 0.3, 0.18, s * 0.18, p.h + 0.04, 0.3, '#111', { center: true, ry: s * 0.4 });
  const l = spotLight(g, kelvinToHex(p.kelvin), p.intensity, 28, 0, p.h, 0.2, 0, p.h - 0.8, 4, !!p.shadow, 30);
  l.penumbra = 0.35; l.userData.filmLight = true;
});
def('practical_bulb', 'Bare bulb (practical)', 'Film Lights', { color: '#fff2c8', params: { intensity: 3, kelvin: 2700 }, note: 'Origin = ceiling; set y to ceiling height' }, (g, p, c) => {
  C(g, 0.004, 0.6, 0, -0.6, 0, '#111'); S(g, 0.05, 0, -0.66, 0, c, { e: kelvinToHex(p.kelvin), ei: 3 });
  pointLight(g, kelvinToHex(p.kelvin), p.intensity, 6, 0, -0.7, 0);
});
def('reflector', 'Bounce board / reflector', 'Film Lights', { color: '#f5f5f5', params: { w: 1.2, h: 1.2 } }, (g, p, c) => {
  stand(g, 1.0); B(g, p.w, p.h, 0.03, 0, 1.2, 0, c, { rx: -0.15, r: 0.95 });
});

// ======================= BLOCKING =======================
function mannequin(g, h, c, seated) {
  const s = h / 1.75, r = new THREE.Group(); r.scale.setScalar(s); g.add(r);
  const skin = '#c8a07a';
  if (!seated) {
    for (const x of [-0.1, 0.1]) Cap(r, 0.075, 0.72, x, 0.44, 0, '#2d3a4f');
    Cap(r, 0.17, 0.32, 0, 1.15, 0, c);
    for (const x of [-0.24, 0.24]) Cap(r, 0.05, 0.52, x, 1.08, 0, c);
  } else {
    for (const x of [-0.1, 0.1]) { const th = Cap(r, 0.075, 0.38, x, 0.5, 0.18, '#2d3a4f'); th.rotation.x = Math.PI / 2; Cap(r, 0.065, 0.36, x, 0.24, 0.4, '#2d3a4f'); }
    Cap(r, 0.17, 0.32, 0, 0.88, -0.02, c);
    for (const x of [-0.24, 0.24]) { const a = Cap(r, 0.05, 0.45, x, 0.85, 0.1, c); a.rotation.x = 0.7; }
  }
  const hy = seated ? 1.32 : 1.6;
  S(r, 0.11, 0, hy, 0, skin, { sy: 1.15 });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 8), mat('#e05a3a'));
  nose.rotation.x = Math.PI / 2; nose.position.set(0, hy, 0.12); r.add(nose);
}
def('actor', 'Actor stand-in (standing)', 'Blocking', { color: '#e07a3f', params: { h: 1.75, label: '' }, note: 'Nose shows facing direction' }, (g, p, c) => mannequin(g, p.h, c, false));
def('actor_seated', 'Actor stand-in (seated)', 'Blocking', { color: '#3f8ae0', params: { h: 1.75 }, note: 'Seat height 0.45 m' }, (g, p, c) => mannequin(g, p.h, c, true));
def('mark', 'Actor mark (tape T)', 'Blocking', { color: '#ffcc00' }, (g, p, c) => {
  B(g, 0.4, 0.003, 0.05, 0, 0, 0, c, { shadow: false }); B(g, 0.05, 0.003, 0.3, 0, 0, -0.17, c, { shadow: false });
});
def('apple_box', 'Apple box (full)', 'Blocking', { color: '#c49a6c' }, (g, p, c) => B(g, 0.51, 0.2, 0.3, 0, 0, 0, c));

// ---------- build an item instance ----------
export function buildProp(item) {
  const def = PROPS[item.type];
  const g = new THREE.Group();
  if (!def) { B(g, 0.5, 0.5, 0.5, 0, 0, 0, '#ff00ff'); return g; }
  const params = { ...def.params, ...(item.params || {}) };
  def.build(g, params, item.color || def.color);
  g.name = item.name || def.name;
  return g;
}
