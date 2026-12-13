// Film cameras: real lens/sensor maths, keyframed moves, move presets, baking.
import * as THREE from 'three';

export const SENSORS = {
  s35: { name: 'Super 35 (24.89 mm)', w: 24.89 },
  ff: { name: 'Full Frame (36 mm)', w: 36 },
  lf: { name: 'ARRI Alexa LF (36.7 mm)', w: 36.7 },
  m43: { name: 'Micro 4/3 (17.3 mm)', w: 17.3 },
  s16: { name: 'Super 16 (12.52 mm)', w: 12.52 },
};
export const ASPECTS = [
  [2.39, '2.39:1 Scope'], [2.0, '2:1 Univisium'], [1.85, '1.85:1 Flat'],
  [1.78, '16:9 HD/OTT'], [1.33, '4:3'], [0.5625, '9:16 Vertical'],
];
export const LENSES = [14, 18, 24, 28, 35, 40, 50, 65, 85, 100, 135];
const CAM_COLORS = ['#f5b301', '#38bdf8', '#f472b6', '#4ade80', '#a78bfa', '#fb923c'];

const V = (a) => new THREE.Vector3().fromArray(a);
const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * u);
const noise = (t, s) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 3.3 + s * 2.1) * 0.3 + Math.sin(t * 7.9 + s * 3.7) * 0.2;

export class ShotCamera {
  constructor(data = {}, index = 0) {
    this.name = data.name || `Cam ${index + 1}`;
    this.focal = data.focal ?? 35;
    this.sensor = SENSORS[data.sensor] ? data.sensor : 's35';
    this.aspect = data.aspect ?? 2.39;
    this.duration = data.duration ?? 6;
    this.ease = data.ease ?? true;
    this.shake = data.shake ?? 0;
    this.keys = (data.keys || []).map((k) => ({ t: k.t ?? 0, pos: [...k.pos], target: [...k.target], focal: k.focal ?? undefined }));
    if (!this.keys.length) this.keys.push({ t: 0, pos: [0, 1.6, 6], target: [0, 1.2, 0] });
    this.color = CAM_COLORS[index % CAM_COLORS.length];
    this.cam = new THREE.PerspectiveCamera(40, this.aspect, 0.05, 600);
    this.helper = new THREE.Group();
    this.path = new THREE.Group();
    this.dirty = true;
    this._buildBody();
  }

  toJSON() {
    return {
      name: this.name, focal: this.focal, sensor: this.sensor, aspect: this.aspect, duration: this.duration,
      ease: this.ease, shake: this.shake,
      keys: this.keys.map((k) => ({ t: +k.t.toFixed(3), pos: k.pos.map((v) => +v.toFixed(3)), target: k.target.map((v) => +v.toFixed(3)), ...(k.focal ? { focal: k.focal } : {}) })),
    };
  }

  sort() { this.keys.sort((a, b) => a.t - b.t); this.dirty = true; }
  keyFocal(k) { return k.focal ?? this.focal; }

  _curves() {
    if (!this.dirty && this._pc) return;
    const n = this.keys.length;
    if (n >= 2) {
      this._pc = new THREE.CatmullRomCurve3(this.keys.map((k) => V(k.pos)), false, 'centripetal');
      this._tc = new THREE.CatmullRomCurve3(this.keys.map((k) => V(k.target)), false, 'centripetal');
    } else { this._pc = this._tc = null; }
    this.dirty = false;
  }

  evaluate(t) {
    const k = this.keys, n = k.length;
    let pos, target, focal;
    if (n === 1) { pos = V(k[0].pos); target = V(k[0].target); focal = this.keyFocal(k[0]); }
    else {
      this._curves();
      const T0 = k[0].t, T1 = k[n - 1].t;
      let te = THREE.MathUtils.clamp(t, T0, T1);
      if (this.ease && T1 > T0) te = T0 + ease((te - T0) / (T1 - T0)) * (T1 - T0);
      let i = 0;
      while (i < n - 2 && te > k[i + 1].t) i++;
      const span = k[i + 1].t - k[i].t;
      const u = span > 0 ? THREE.MathUtils.clamp((te - k[i].t) / span, 0, 1) : 0;
      const p = (i + u) / (n - 1);
      pos = this._pc.getPoint(p); target = this._tc.getPoint(p);
      focal = THREE.MathUtils.lerp(this.keyFocal(k[i]), this.keyFocal(k[i + 1]), u);
    }
    if (this.shake > 0) {
      const a = this.shake;
      pos.add(new THREE.Vector3(noise(t, 1), noise(t, 2), noise(t, 3)).multiplyScalar(0.025 * a));
      target.add(new THREE.Vector3(noise(t, 4), noise(t, 5), noise(t, 6)).multiplyScalar(0.06 * a));
    }
    return { pos, target, focal };
  }

  applyLens(focal) {
    this.cam.aspect = this.aspect;
    this.cam.filmGauge = SENSORS[this.sensor].w;
    this.cam.setFocalLength(focal);
    this.cam.updateProjectionMatrix();
  }

  apply(t) {
    const e = this.evaluate(t);
    this.cam.position.copy(e.pos);
    this.cam.lookAt(e.target);
    this.applyLens(e.focal);
    this.current = e;
    this.helper.position.copy(this.cam.position);
    this.helper.quaternion.copy(this.cam.quaternion);
    this._updateFrustum(e.focal);
    return e;
  }

  /** Horizontal field of view in degrees for a focal length */
  hfov(focal = this.focal) { return THREE.MathUtils.radToDeg(2 * Math.atan(SENSORS[this.sensor].w / (2 * focal))); }

  // ---------- editor visuals ----------
  _buildBody() {
    const c = this.color, g = this.helper;
    const m = new THREE.MeshStandardMaterial({ color: '#2a2b30', roughness: 0.5, metalness: 0.4 });
    const accent = new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, emissive: c, emissiveIntensity: 0.25 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.34), m);
    body.position.z = 0.12;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 16), accent);
    lens.rotation.x = Math.PI / 2; lens.position.z = -0.12;
    const mag1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20), m);
    mag1.rotation.z = Math.PI / 2; mag1.position.set(0, 0.17, 0.05);
    const mag2 = mag1.clone(); mag2.position.z = 0.22;
    g.add(body, lens, mag1, mag2);
    g.traverse((o) => { if (o.isMesh) o.userData.shot = this; });
    this.frustum = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.8 }));
    g.add(this.frustum);
    this._lastF = null;
  }

  _updateFrustum(focal) {
    const key = focal.toFixed(2) + this.aspect + this.sensor;
    if (this._lastF === key) return;
    this._lastF = key;
    const d = 1.4, sw = SENSORS[this.sensor].w, sh = sw / this.aspect;
    const hw = d * sw / (2 * focal), hh = d * sh / (2 * focal);
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => new THREE.Vector3(x, y, -d));
    const arr = [];
    pts.forEach((p, i) => { arr.push(0, 0, -0.2, p.x, p.y, p.z); const q = pts[(i + 1) % 4]; arr.push(p.x, p.y, p.z, q.x, q.y, q.z); });
    arr.push(-hw * 0.3, hh * 1.1, -d, 0, hh * 1.35, -d, 0, hh * 1.35, -d, hw * 0.3, hh * 1.1, -d); // "up" tick
    this.frustum.geometry.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    this.frustum.geometry.computeBoundingSphere();
  }

  rebuildPath(showMarkers = true) {
    const p = this.path;
    p.children.slice().forEach((c) => { p.remove(c); c.geometry?.dispose(); });
    if (this.keys.length >= 2) {
      const pts = [];
      const T0 = this.keys[0].t, T1 = this.keys[this.keys.length - 1].t;
      const sh = this.shake; this.shake = 0;
      for (let i = 0; i <= 120; i++) pts.push(this.evaluate(T0 + (T1 - T0) * (i / 120)).pos);
      this.shake = sh;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: this.color }));
      p.add(line);
    }
    if (!showMarkers) return;
    this.keys.forEach((k, idx) => {
      const pm = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: this.color }));
      pm.position.fromArray(k.pos); pm.userData.keyRef = { shot: this, idx, part: 'pos' };
      const tm = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true }));
      tm.position.fromArray(k.target); tm.userData.keyRef = { shot: this, idx, part: 'target' };
      const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(k.pos), V(k.target)]), new THREE.LineDashedMaterial({ color: this.color, dashSize: 0.1, gapSize: 0.08, transparent: true, opacity: 0.5 }));
      ln.computeLineDistances();
      p.add(pm, tm, ln);
    });
  }

  /** Bake to per-frame samples (for CSV / glTF animation) */
  bake(fps = 24) {
    const out = [];
    const frames = Math.max(1, Math.round(this.duration * fps));
    const obj = new THREE.PerspectiveCamera();
    for (let f = 0; f <= frames; f++) {
      const t = f / fps, e = this.evaluate(t);
      obj.position.copy(e.pos); obj.lookAt(e.target);
      out.push({ f, t, pos: e.pos.clone(), quat: obj.quaternion.clone(), euler: obj.rotation.clone(), target: e.target, focal: e.focal });
    }
    return out;
  }

  bakeClip(fps, nodeName) {
    const s = this.bake(fps);
    const times = s.map((x) => x.t);
    return new THREE.AnimationClip(nodeName + '_move', this.duration, [
      new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, s.flatMap((x) => x.pos.toArray())),
      new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, s.flatMap((x) => x.quat.toArray())),
    ]);
  }
}

// ---------- move presets ----------
export const MOVES = {
  static: { name: 'Static / locked-off', amount: 0, unit: '' },
  dolly_in: { name: 'Dolly in', amount: 2, unit: 'm' },
  dolly_out: { name: 'Dolly out', amount: 2, unit: 'm' },
  push_in: { name: 'Slow push-in', amount: 0.8, unit: 'm' },
  truck_left: { name: 'Truck left', amount: 2, unit: 'm' },
  truck_right: { name: 'Truck right', amount: 2, unit: 'm' },
  tracking: { name: 'Tracking shot (lateral)', amount: 6, unit: 'm' },
  pan_left: { name: 'Pan left', amount: 45, unit: '°' },
  pan_right: { name: 'Pan right', amount: 45, unit: '°' },
  tilt_up: { name: 'Tilt up', amount: 20, unit: '°' },
  tilt_down: { name: 'Tilt down', amount: 20, unit: '°' },
  pedestal_up: { name: 'Pedestal up', amount: 1, unit: 'm' },
  pedestal_down: { name: 'Pedestal down', amount: 1, unit: 'm' },
  crane_up: { name: 'Crane up (hold subject)', amount: 3, unit: 'm' },
  crane_down: { name: 'Crane down (hold subject)', amount: 2, unit: 'm' },
  arc_left: { name: 'Arc / orbit left', amount: 90, unit: '°' },
  arc_right: { name: 'Arc / orbit right', amount: 90, unit: '°' },
  zoom_in: { name: 'Zoom in (lens)', amount: 2, unit: '×' },
  zoom_out: { name: 'Zoom out (lens)', amount: 2, unit: '×' },
  dolly_zoom: { name: 'Dolly zoom (Vertigo)', amount: 2, unit: 'm' },
  handheld: { name: 'Handheld (static + shake)', amount: 0.5, unit: '' },
};

export function buildMove(move, start, amount, duration) {
  const pos = V(start.pos), target = V(start.target), focal = start.focal;
  const up = new THREE.Vector3(0, 1, 0);
  const fwd = target.clone().sub(pos); const dist = fwd.length(); fwd.normalize();
  const right = fwd.clone().cross(up).normalize();
  const key = (t, p, tg, f) => ({ t, pos: p.toArray(), target: tg.toArray(), ...(f !== undefined ? { focal: f } : {}) });
  const two = (p2, t2, f2) => [key(0, pos, target, f2 !== undefined ? focal : undefined), key(duration, p2, t2, f2)];
  const rotAbout = (v, centre, axis, deg) => v.clone().sub(centre).applyAxisAngle(axis, THREE.MathUtils.degToRad(deg)).add(centre);
  let shake = null;
  let keys;
  switch (move) {
    case 'static': keys = [key(0, pos, target)]; break;
    case 'handheld': keys = [key(0, pos, target)]; shake = amount; break;
    case 'dolly_in': case 'push_in': keys = two(pos.clone().addScaledVector(fwd, Math.min(amount, dist - 0.3)), target); break;
    case 'dolly_out': keys = two(pos.clone().addScaledVector(fwd, -amount), target); break;
    case 'truck_left': case 'truck_right': case 'tracking': {
      const s = move === 'truck_left' ? -1 : 1, off = right.clone().multiplyScalar(s * amount);
      keys = two(pos.clone().add(off), target.clone().add(off)); break;
    }
    case 'pan_left': case 'pan_right': keys = two(pos, rotAbout(target, pos, up, move === 'pan_left' ? amount : -amount)); break;
    case 'tilt_up': case 'tilt_down': keys = two(pos, rotAbout(target, pos, right, move === 'tilt_up' ? -amount : amount)); break;
    case 'pedestal_up': case 'pedestal_down': {
      const off = up.clone().multiplyScalar(move === 'pedestal_up' ? amount : -amount);
      keys = two(pos.clone().add(off), target.clone().add(off)); break;
    }
    case 'crane_up': keys = two(pos.clone().addScaledVector(up, amount), target); break;
    case 'crane_down': keys = two(pos.clone().addScaledVector(up, -Math.min(amount, pos.y - 0.3)), target); break;
    case 'arc_left': case 'arc_right': {
      const steps = Math.max(2, Math.ceil(Math.abs(amount) / 22.5));
      keys = [];
      for (let i = 0; i <= steps; i++) {
        const a = (move === 'arc_left' ? -1 : 1) * amount * (i / steps);
        keys.push(key(duration * (i / steps), rotAbout(pos, target, up, a), target));
      }
      break;
    }
    case 'zoom_in': keys = two(pos, target, focal * amount); break;
    case 'zoom_out': keys = two(pos, target, focal / amount); break;
    case 'dolly_zoom': {
      const d2 = Math.max(0.5, dist - amount);
      keys = two(pos.clone().addScaledVector(fwd, dist - d2), target, focal * (d2 / dist)); break;
    }
    default: keys = [key(0, pos, target)];
  }
  return { keys, shake };
}
