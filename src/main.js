import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { PROPS, CATEGORIES, buildProp } from './props.js';
import { SETS } from './sets.js';
import { ShotCamera, SENSORS, ASPECTS, LENSES, MOVES, buildMove } from './camera.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r3 = (v) => Math.round(v * 1000) / 1000;
const DEG = THREE.MathUtils.RAD2DEG, RAD = THREE.MathUtils.DEG2RAD;

// ====================== renderer / scene ======================
const canvas = $('#c'), vp = $('#viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const editorCam = new THREE.PerspectiveCamera(45, 1, 0.05, 2000);
editorCam.position.set(9, 7, 12);
const orbit = new OrbitControls(editorCam, canvas);
orbit.enableDamping = true; orbit.dampingFactor = 0.12; orbit.target.set(0, 1, 0);
orbit.maxPolarAngle = Math.PI * 0.495;

const tc = new TransformControls(editorCam, canvas);
const tcHelper = tc.getHelper();
scene.add(tcHelper);

const hemi = new THREE.HemisphereLight('#ffffff', '#444444', 1);
const sun = new THREE.DirectionalLight('#ffffff', 2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 140 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(hemi, sun, sun.target);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#2a2c31', roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; ground.receiveShadow = true;
scene.add(ground);
const grid = new THREE.GridHelper(60, 60, 0x6b6b6b, 0x3a3a3a);
grid.material.transparent = true; grid.material.opacity = 0.35; grid.position.y = 0.003;
scene.add(grid);

const itemsRoot = new THREE.Group(); itemsRoot.name = 'Set';
const helpersRoot = new THREE.Group(); helpersRoot.name = 'CameraHelpers';
scene.add(itemsRoot, helpersRoot);

const ENVS = {
  interior: { bg: '#1b1d22', hemi: ['#fff6e8', '#6a5f55', 1.7], sun: ['#fff1dd', 1.4, [6, 14, 9]], fog: null, ground: '#2a2c31', exp: 1.0 },
  studio: { bg: '#0b0c0f', hemi: ['#c9d4ff', '#1a1a1a', 0.35], sun: ['#aab8ff', 0.25, [6, 14, 9]], fog: null, ground: '#1a1b1e', exp: 1.0 },
  day: { bg: '#9cc7ee', hemi: ['#d6ebff', '#6b5a45', 1.3], sun: ['#fff4e0', 3.4, [-18, 30, 14]], fog: ['#bcd7ef', 50, 220], ground: '#5d5a52', exp: 1.0 },
  golden: { bg: '#eaa56f', hemi: ['#ffd9b0', '#4a3a30', 0.9], sun: ['#ffae5e', 3.0, [-34, 8, 12]], fog: ['#e2ac85', 35, 180], ground: '#4f463d', exp: 1.0 },
  night: { bg: '#060912', hemi: ['#30406a', '#07070b', 0.22], sun: ['#8fa8ff', 0.25, [10, 22, -10]], fog: ['#060912', 25, 110], ground: '#16171b', exp: 1.15 },
};
function applyEnv(name) {
  const e = ENVS[name] || ENVS.interior;
  scene.background = new THREE.Color(e.bg);
  hemi.color.set(e.hemi[0]); hemi.groundColor.set(e.hemi[1]); hemi.intensity = e.hemi[2];
  sun.color.set(e.sun[0]); sun.intensity = e.sun[1]; sun.position.fromArray(e.sun[2]);
  scene.fog = e.fog ? new THREE.Fog(e.fog[0], e.fog[1], e.fog[2]) : null;
  ground.material.color.set(e.ground);
  renderer.toneMappingExposure = e.exp;
  itemsRoot.traverse((o) => { if (o.isLight && o.userData.night) o.visible = name !== 'day'; });
}

// ====================== state ======================
const state = { name: 'Untitled set', env: 'interior', items: [] };
let shots = [], active = 0;
let time = 0, playing = false, view = 'editor', pilot = false, fps = 24, loop = true;
let selection = null;
const objs = new Map();
let spinners = [];
let uidc = 1;
const uid = () => 'i' + (uidc++);
const LOCK_DEFAULT = new Set(['floor', 'road', 'sidewalk', 'cyc', 'crosswalk']);
const DEFAULT_Y = {
  ceiling_fan: 3, pendant_lamp: 3.2, practical_bulb: 3, wall_clock: 2.1, picture_frame: 1.4, menu_board: 1.6, notice_board: 1.0,
  whiteboard: 0.9, shelf_bottles: 1.2, tv: 0.5, computer: 0.76, stove: 0.9, pooja_shelf: 1.2, dining_set_small: 0.76, table_lamp: 0.55, sign_board: 2.4,
};
const activeShot = () => shots[active];

function normItem(it) {
  const d = PROPS[it.type];
  return {
    id: uid(), type: it.type, name: it.name || d?.name || it.type,
    pos: [...(it.pos || [0, 0, 0])],
    rot: Array.isArray(it.rot) ? [...it.rot] : [0, it.rot || 0, 0],
    color: it.color || d?.color || '#999999',
    params: { ...(d?.params || {}), ...(it.params || {}) },
    locked: it.locked ?? LOCK_DEFAULT.has(it.type),
  };
}
function serialize() {
  return {
    format: 'soundstage-set', version: 1, name: state.name, env: state.env,
    items: state.items.map(({ id, ...r }) => ({ ...r, pos: r.pos.map(r3), rot: r.rot.map(r3) })),
    cameras: shots.map((s) => s.toJSON()),
  };
}

// ====================== items ======================
function addItemObject(item) {
  const g = buildProp(item);
  g.position.fromArray(item.pos);
  g.rotation.set(item.rot[0] * RAD, item.rot[1] * RAD, item.rot[2] * RAD);
  g.userData.itemId = item.id;
  itemsRoot.add(g);
  objs.set(item.id, g);
  return g;
}
function removeItemObject(id) {
  const o = objs.get(id);
  if (o) itemsRoot.remove(o);
  objs.delete(id);
}
function collectSpinners() { spinners = []; itemsRoot.traverse((o) => { if (o.userData.spin) spinners.push(o.userData.spin); }); }
function rebuildItems() {
  tc.detach();
  itemsRoot.clear(); objs.clear();
  state.items.forEach(addItemObject);
  collectSpinners();
  applyEnv(state.env);
}
function rebuildItem(item) {
  const wasSel = selection?.kind === 'item' && selection.id === item.id;
  if (wasSel) tc.detach();
  removeItemObject(item.id);
  addItemObject(item);
  collectSpinners(); applyEnv(state.env);
  if (wasSel) tc.attach(objs.get(item.id));
}
const getItem = (id) => state.items.find((i) => i.id === id);

// ====================== load / save ======================
function loadSet(data, opts = {}) {
  state.name = data.name || 'Untitled set';
  state.env = ENVS[data.env] ? data.env : 'interior';
  state.items = (data.items || []).filter((i) => i && i.type).map(normItem);
  shots.forEach((s) => helpersRoot.remove(s.helper, s.path));
  shots = (data.cameras || []).map((c, i) => new ShotCamera(c, i));
  if (!shots.length) shots.push(new ShotCamera({ name: 'A Cam' }, 0));
  shots.forEach((s) => helpersRoot.add(s.helper, s.path));
  active = Math.min(opts.active ?? 0, shots.length - 1);
  selection = null;
  rebuildItems();
  refreshPaths();
  $('#setName').value = state.name;
  $('#envSel').value = state.env;
  if (opts.resetView !== false) { time = 0; frameAll(); }
  time = Math.min(time, activeShot().duration);
  renderAllUI();
}
function frameAll() {
  const box = new THREE.Box3().setFromObject(itemsRoot);
  if (box.isEmpty()) box.set(new THREE.Vector3(-4, 0, -4), new THREE.Vector3(4, 2, 4));
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const r = Math.max(s.x, s.z, 4);
  orbit.target.set(c.x, Math.min(c.y, 1.2), c.z);
  editorCam.position.set(c.x + r * 0.55, r * 0.6 + 2, c.z + r * 0.95);
  orbit.update();
}

// undo / redo
const undoStack = [], redoStack = [];
const snapshot = () => JSON.stringify({ ...serialize(), _active: active });
function pushUndo() {
  undoStack.push(snapshot());
  if (undoStack.length > 80) undoStack.shift();
  redoStack.length = 0;
  scheduleAutosave();
}
function undo() {
  if (!undoStack.length) return toast('Nothing to undo');
  redoStack.push(snapshot());
  const s = JSON.parse(undoStack.pop());
  loadSet(s, { resetView: false, active: s._active });
  scheduleAutosave();
}
function redo() {
  if (!redoStack.length) return toast('Nothing to redo');
  undoStack.push(snapshot());
  const s = JSON.parse(redoStack.pop());
  loadSet(s, { resetView: false, active: s._active });
  scheduleAutosave();
}
let autosaveT = 0;
function scheduleAutosave() {
  clearTimeout(autosaveT);
  autosaveT = setTimeout(() => { try { localStorage.setItem('soundstage.autosave', JSON.stringify(serialize())); } catch { /* quota */ } }, 600);
}
const LIB_KEY = 'soundstage.library';
const getLib = () => { try { return JSON.parse(localStorage.getItem(LIB_KEY)) || []; } catch { return []; } };
function saveToLibrary() {
  const lib = getLib().filter((e) => e.name !== state.name);
  lib.unshift({ name: state.name, savedAt: new Date().toISOString(), data: serialize() });
  localStorage.setItem(LIB_KEY, JSON.stringify(lib));
  renderLibrary();
  toast(`Saved “${state.name}” to My Library`);
}

// ====================== selection & picking ======================
function select(sel) {
  selection = sel;
  tc.detach();
  if (sel?.kind === 'item') {
    const o = objs.get(sel.id), it = getItem(sel.id);
    if (o && it) tc.attach(o);
  } else if (sel?.kind === 'key') {
    const m = sel.shot.path.children.find((c) => c.userData.keyRef && c.userData.keyRef.idx === sel.idx && c.userData.keyRef.part === sel.part);
    if (m) { tc.setMode('translate'); syncTcMode(); tc.attach(m); }
  }
  renderInspector();
  renderOutlinerSel();
}
function syncTcMode() {
  const rot = tc.mode === 'rotate';
  tc.showX = !rot; tc.showZ = !rot; tc.showY = true;
}
const ray = new THREE.Raycaster();
ray.params.Line.threshold = 0.03;
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
  down = null;
  if (moved > 4 || tc.dragging || view !== 'editor') return;
  pick(e);
});
function pick(e) {
  const r = canvas.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  if (pipRect && px >= pipRect.x && px <= pipRect.x + pipRect.w && py >= pipRect.top && py <= pipRect.top + pipRect.h) { setView('camera'); return; }
  ray.setFromCamera(new THREE.Vector2((px / r.width) * 2 - 1, -(py / r.height) * 2 + 1), editorCam);
  const hits = ray.intersectObjects([helpersRoot, itemsRoot], true);
  for (const h of hits) {
    let o = h.object;
    if (o.isLine && !o.userData.keyRef) continue;
    while (o) {
      if (o.userData.keyRef) { const k = o.userData.keyRef; return select({ kind: 'key', shot: k.shot, idx: k.idx, part: k.part }); }
      if (o.userData.shot) { setActive(shots.indexOf(o.userData.shot)); return; }
      if (o.userData.itemId) {
        const it = getItem(o.userData.itemId);
        if (it && !it.locked) return select({ kind: 'item', id: it.id });
        break;
      }
      o = o.parent;
    }
  }
  select(null);
}

tc.addEventListener('dragging-changed', (e) => {
  orbit.enabled = !e.value;
  if (e.value) pushUndo();
  else if (selection?.kind === 'key') { refreshPaths(); select(selection); renderCams(); }
  else renderOutliner();
});
tc.addEventListener('objectChange', () => {
  if (!selection) return;
  const o = tc.object;
  if (selection.kind === 'item') {
    const it = getItem(selection.id);
    it.pos = o.position.toArray().map(r3);
    it.rot = [o.rotation.x * DEG, o.rotation.y * DEG, o.rotation.z * DEG].map((v) => Math.round(v * 10) / 10);
    updateInspectorTransform();
  } else if (selection.kind === 'key') {
    const k = selection.shot.keys[selection.idx];
    k[selection.part] = o.position.toArray().map(r3);
    selection.shot.dirty = true;
  }
});

// ====================== item operations ======================
function placementPoint() {
  ray.setFromCamera(new THREE.Vector2(0, 0), editorCam);
  const p = new THREE.Vector3();
  const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
  if (!hit || p.distanceTo(editorCam.position) > 60) p.copy(orbit.target).setY(0);
  return p;
}
function addProp(type) {
  pushUndo();
  const p = placementPoint();
  const snap = (v) => Math.round(v / 0.05) * 0.05;
  const it = normItem({ type, pos: [snap(p.x), DEFAULT_Y[type] || 0, snap(p.z)], rot: 0 });
  it.locked = false;
  state.items.push(it);
  addItemObject(it); collectSpinners(); applyEnv(state.env);
  select({ kind: 'item', id: it.id });
  renderOutliner();
  toast(`Added ${it.name}`);
}
function deleteSelected() {
  if (selection?.kind === 'key') return deleteKey(selection.shot, selection.idx);
  if (selection?.kind !== 'item') return;
  pushUndo();
  const id = selection.id;
  select(null);
  state.items = state.items.filter((i) => i.id !== id);
  removeItemObject(id); collectSpinners();
  renderOutliner();
}
function duplicateSelected() {
  if (selection?.kind !== 'item') return;
  pushUndo();
  const src = getItem(selection.id);
  const it = normItem({ ...structuredClone(src), pos: [src.pos[0] + 0.6, src.pos[1], src.pos[2] + 0.6] });
  it.locked = false;
  state.items.push(it);
  addItemObject(it); collectSpinners(); applyEnv(state.env);
  select({ kind: 'item', id: it.id });
  renderOutliner();
}
function dropToFloor() {
  if (selection?.kind !== 'item') return;
  pushUndo();
  const o = objs.get(selection.id), it = getItem(selection.id);
  const b = new THREE.Box3().setFromObject(o);
  o.position.y -= b.min.y; it.pos[1] = r3(o.position.y);
  updateInspectorTransform();
}
function focusSelected() {
  let target, size = 2;
  if (selection?.kind === 'item') {
    const b = new THREE.Box3().setFromObject(objs.get(selection.id));
    target = b.getCenter(new THREE.Vector3()); size = Math.max(1.2, b.getSize(new THREE.Vector3()).length());
  } else if (selection?.kind === 'key') {
    target = new THREE.Vector3().fromArray(selection.shot.keys[selection.idx][selection.part]);
  } else return frameAll();
  const dir = editorCam.position.clone().sub(orbit.target).normalize();
  orbit.target.copy(target);
  editorCam.position.copy(target).addScaledVector(dir, size * 1.6);
}

// ====================== cameras ======================
function refreshPaths() {
  shots.forEach((s, i) => { s.dirty = true; s.rebuildPath(i === active); });
}
function setActive(i) {
  if (i < 0 || i >= shots.length) return;
  active = i;
  if (selection?.kind === 'key') selection = null;
  tc.detach();
  refreshPaths();
  time = Math.min(time, activeShot().duration);
  renderCams(); renderInspector(); updateTimeUI();
}
function viewPose() { return { pos: editorCam.position.toArray().map(r3), target: orbit.target.toArray().map(r3) }; }
function addCameraFromView() {
  pushUndo();
  const i = shots.length;
  const s = new ShotCamera({ name: `${'ABCDEFGHIJKL'[i] || i + 1} Cam`, focal: 35, aspect: activeShot()?.aspect ?? 2.39, keys: [{ t: 0, ...viewPose() }] }, i);
  shots.push(s); helpersRoot.add(s.helper, s.path);
  setActive(i);
  toast(`${s.name} added from current view`);
}
function deleteCamera(i) {
  if (shots.length <= 1) return toast('A set needs at least one camera');
  pushUndo();
  const [s] = shots.splice(i, 1);
  helpersRoot.remove(s.helper, s.path);
  setActive(Math.max(0, Math.min(active, shots.length - 1)));
}
function duplicateCamera(i) {
  pushUndo();
  const s = new ShotCamera({ ...shots[i].toJSON(), name: shots[i].name + ' copy' }, shots.length);
  shots.push(s); helpersRoot.add(s.helper, s.path);
  setActive(shots.length - 1);
}
function keyFromView() {
  const s = activeShot();
  pushUndo();
  const pose = viewPose();
  const near = s.keys.findIndex((k) => Math.abs(k.t - time) < 0.5 / fps);
  if (near >= 0) Object.assign(s.keys[near], pose);
  else s.keys.push({ t: r3(time), ...pose });
  if (time > s.duration) s.duration = r3(time);
  s.sort(); refreshPaths(); renderCams(); updateTimeUI();
  toast(near >= 0 ? `Updated key at ${time.toFixed(2)}s` : `Key added at ${time.toFixed(2)}s`);
}
function deleteKey(s, idx) {
  if (s.keys.length <= 1) return toast('A camera needs at least one key');
  pushUndo();
  s.keys.splice(idx, 1); s.dirty = true;
  select(null); refreshPaths(); renderCams(); updateTimeUI();
}
function applyMove(move, amount, fromView) {
  const s = activeShot();
  pushUndo();
  const k0 = s.keys[0];
  const start = fromView ? { ...viewPose(), focal: s.focal } : { pos: k0.pos, target: k0.target, focal: s.keyFocal(k0) };
  const { keys, shake } = buildMove(move, start, amount, s.duration);
  s.keys = keys;
  if (shake !== null) s.shake = shake;
  s.sort(); refreshPaths();
  time = 0; renderCams(); updateTimeUI();
  if (keys.length > 1 || shake) setPlaying(true);
  toast(`${MOVES[move].name} applied to ${s.name}`);
}

// pilot: operate the shot camera with orbit controls
let savedEditorPose = null;
function enterPilot() {
  const s = activeShot(), e = s.evaluate(time);
  savedEditorPose = { pos: editorCam.position.clone(), target: orbit.target.clone() };
  editorCam.position.copy(e.pos); orbit.target.copy(e.target); orbit.update();
}
function exitPilot() {
  if (!savedEditorPose) return;
  editorCam.position.copy(savedEditorPose.pos); orbit.target.copy(savedEditorPose.target); orbit.update();
  savedEditorPose = null;
}
function setPilot(on) {
  if (on === pilot) return;
  pilot = on;
  if (view === 'camera') { if (pilot) enterPilot(); else exitPilot(); }
  renderCams();
  toast(pilot ? 'Pilot ON – orbit/pan/scroll operates the camera. Press K to set a key.' : 'Pilot off');
}
function setView(v) {
  if (v === view) return;
  if (view === 'camera' && pilot) exitPilot();
  view = v;
  if (view === 'camera') { tc.detach(); if (pilot) enterPilot(); }
  else if (selection) select(selection);
  $$('#viewSeg button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
  $('#hint').style.display = view === 'editor' ? '' : 'none';
  renderCams();
}

// ====================== playback ======================
function setPlaying(p) {
  playing = p;
  if (playing && time >= activeShot().duration - 1e-3) time = 0;
  $('#btnPlay').textContent = playing ? '❚❚' : '▶';
}
function timecode(t) {
  const f = Math.floor(t * fps + 1e-6), ff = f % fps, s = Math.floor(f / fps);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(ff)}`;
}
function updateTimeUI() {
  const s = activeShot(); if (!s) return;
  const sc = $('#scrub');
  sc.max = s.duration; sc.step = 1 / fps; sc.value = time;
  $('#timecode').textContent = timecode(time);
  const kt = $('#keyTrack');
  const sig = s.keys.map((k) => k.t).join(',') + '|' + s.duration + '|' + active;
  if (kt.dataset.sig !== sig) {
    kt.dataset.sig = sig;
    kt.innerHTML = s.keys.map((k, i) => `<div class="k" data-i="${i}" title="Key ${i + 1} @ ${k.t.toFixed(2)}s" style="left:${(k.t / s.duration) * 100}%;background:${s.color}"></div>`).join('');
  }
}

// ====================== rendering ======================
let pipRect = null;
const pipOn = true;
function renderShot(s, x, y, w, h) {
  const hv = [helpersRoot.visible, tcHelper.visible, grid.visible];
  helpersRoot.visible = false; tcHelper.visible = false; grid.visible = false;
  renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
  renderer.render(scene, s.cam);
  renderer.setScissorTest(false);
  [helpersRoot.visible, tcHelper.visible, grid.visible] = hv;
}
function letterbox(w, h, aspect, pad = 22) {
  let cw = w - pad * 2, ch = h - pad * 2;
  if (cw / ch > aspect) cw = ch * aspect; else ch = cw / aspect;
  return { x: Math.round((w - cw) / 2), y: Math.round((h - ch) / 2), w: Math.round(cw), h: Math.round(ch) };
}
function render() {
  const w = vp.clientWidth, h = vp.clientHeight;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
  const s = activeShot();
  const pip = $('#pipFrame'), ov = $('#camOverlay');
  if (view === 'editor') {
    editorCam.aspect = w / h; editorCam.updateProjectionMatrix();
    renderer.setViewport(0, 0, w, h);
    renderer.render(scene, editorCam);
    if (pipOn && s) {
      const pw = Math.round(Math.min(w * 0.3, 400)), ph = Math.round(pw / s.aspect);
      const x = w - pw - 12, top = 30, y = h - top - ph;
      renderShot(s, x, y, pw, ph);
      pipRect = { x, top, w: pw, h: ph };
      Object.assign(pip.style, { display: 'block', left: x + 'px', top: top + 'px', width: pw + 'px', height: ph + 'px', borderColor: s.color });
      $('#pipLabel').textContent = `${s.name} · ${Math.round(s.current?.focal ?? s.focal)}mm · click to look through`;
    }
    ov.style.display = 'none';
  } else {
    pip.style.display = 'none'; pipRect = null;
    renderer.setScissorTest(true); renderer.setScissor(0, 0, w, h); renderer.setViewport(0, 0, w, h);
    renderer.setClearColor('#000000', 1); renderer.clear(); renderer.setScissorTest(false);
    const lb = letterbox(w, h, s.aspect);
    renderShot(s, lb.x, lb.y, lb.w, lb.h);
    Object.assign(ov.style, { display: 'block', left: lb.x + 'px', top: (h - lb.y - lb.h) + 'px', width: lb.w + 'px', height: lb.h + 'px' });
    const f = s.current?.focal ?? s.focal;
    $('#hudTL').textContent = `${s.name}\n${f.toFixed(0)}mm · ${SENSORS[s.sensor].name.split(' (')[0]} · ${ASPECTS.find((a) => a[0] === s.aspect)?.[1].split(' ')[0] || s.aspect}`;
    $('#hudTR').innerHTML = `${playing ? '<span class="rec">● REC</span>  ' : ''}${timecode(time)}`;
    $('#hudBL').textContent = `${state.name}${pilot ? '   ◉ PILOT — orbit/pan/scroll to frame, K = set key' : ''}`;
  }
}
const clock = new THREE.Clock();
function tick() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (playing) {
    time += dt;
    const D = activeShot().duration;
    if (time > D) { if (loop) time = 0; else { time = D; setPlaying(false); } }
    updateTimeUI();
  }
  if ($('#chkFans').checked) spinners.forEach((s) => { s.rotation.y += dt * 9; });
  orbit.update();
  shots.forEach((s) => s.apply(time));
  if (view === 'camera' && pilot && !playing) {
    const s = activeShot();
    s.cam.position.copy(editorCam.position); s.cam.quaternion.copy(editorCam.quaternion);
    s.helper.position.copy(editorCam.position); s.helper.quaternion.copy(editorCam.quaternion);
  }
  render();
  requestAnimationFrame(tick);
}

// ====================== exports ======================
function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const fileBase = () => (state.name || 'set').replace(/[^\w\-]+/g, '_').replace(/_+/g, '_');
const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCSV = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\n');

function exportJSON() {
  download(new Blob([JSON.stringify(serialize(), null, 2)], { type: 'application/json' }), `${fileBase()}.soundstage.json`);
}
function exportPropCSV() {
  const rows = [['#', 'Name', 'Type', 'Category', 'Colour', 'Width (m)', 'Depth (m)', 'Height (m)', 'X', 'Y', 'Z', 'Rotation Y (°)', 'Parameters']];
  const sorted = [...state.items].sort((a, b) => (PROPS[a.type]?.cat || '').localeCompare(PROPS[b.type]?.cat || '') || a.type.localeCompare(b.type));
  sorted.forEach((it, i) => {
    const o = objs.get(it.id);
    const q = o.quaternion.clone(); o.quaternion.identity(); o.updateMatrixWorld(true);
    const sz = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    o.quaternion.copy(q); o.updateMatrixWorld(true);
    rows.push([i + 1, it.name, PROPS[it.type]?.name || it.type, PROPS[it.type]?.cat || '', it.color, sz.x.toFixed(2), sz.z.toFixed(2), sz.y.toFixed(2),
      it.pos[0], it.pos[1], it.pos[2], it.rot[1], Object.entries(it.params).map(([k, v]) => `${k}=${v}`).join('; ')]);
  });
  const counts = {};
  state.items.forEach((it) => { const n = PROPS[it.type]?.name || it.type; counts[n] = (counts[n] || 0) + 1; });
  rows.push([], ['', 'SUMMARY – quantity per prop type']);
  Object.entries(counts).sort().forEach(([n, c]) => rows.push(['', n, c]));
  download(new Blob([toCSV(rows)], { type: 'text/csv' }), `${fileBase()}_prop_list.csv`);
}
function exportCamCSV() {
  const s = activeShot();
  const rows = [['Frame', 'Time (s)', 'Timecode', 'Pos X', 'Pos Y', 'Pos Z', 'Rot X (°)', 'Rot Y (°)', 'Rot Z (°)', 'Target X', 'Target Y', 'Target Z', 'Focal (mm)', 'Sensor', 'Aspect']];
  s.bake(fps).forEach((b) => rows.push([b.f, b.t.toFixed(4), timecode(b.t), ...b.pos.toArray().map((v) => v.toFixed(4)),
    ...[b.euler.x, b.euler.y, b.euler.z].map((v) => (v * DEG).toFixed(3)), ...b.target.toArray().map((v) => v.toFixed(4)), b.focal.toFixed(2), SENSORS[s.sensor].name, s.aspect]));
  download(new Blob([toCSV(rows)], { type: 'text/csv' }), `${fileBase()}_${s.name.replace(/[^\w]+/g, '_')}_${fps}fps.csv`);
}
function exportGLB() {
  toast('Exporting GLB…');
  const root = new THREE.Scene(); root.name = state.name;
  const set = itemsRoot.clone(true); root.add(set);
  const animations = [];
  shots.forEach((s, i) => {
    const name = `CAM_${i + 1}_${s.name.replace(/[^A-Za-z0-9]+/g, '_')}`;
    const c = new THREE.PerspectiveCamera(); c.name = name;
    c.aspect = s.aspect; c.filmGauge = SENSORS[s.sensor].w; c.near = 0.05; c.far = 600;
    c.setFocalLength(s.keyFocal(s.keys[0]));
    const e = s.evaluate(0); c.position.copy(e.pos); c.lookAt(e.target);
    root.add(c);
    if (s.keys.length > 1 || s.shake > 0) animations.push(s.bakeClip(fps, name));
  });
  new GLTFExporter().parse(root, (res) => {
    download(new Blob([res], { type: 'model/gltf-binary' }), `${fileBase()}.glb`);
    toast(`GLB exported: set + ${shots.length} camera(s), ${animations.length} animated`);
  }, (err) => { console.error(err); toast('GLB export failed – see console'); }, { binary: true, animations, onlyVisible: true });
}
function snapshotPNG() {
  const s = activeShot();
  const w = vp.clientWidth, h = vp.clientHeight, pr = renderer.getPixelRatio();
  const lb = letterbox(w, h, s.aspect, 0);
  renderShot(s, lb.x, lb.y, lb.w, lb.h);
  const out = document.createElement('canvas');
  const bar = Math.round(28 * pr);
  out.width = Math.round(lb.w * pr); out.height = Math.round(lb.h * pr) + bar;
  const ctx = out.getContext('2d');
  ctx.drawImage(canvas, lb.x * pr, (h - lb.y - lb.h) * pr, lb.w * pr, lb.h * pr, 0, 0, out.width, out.height - bar);
  ctx.fillStyle = '#111'; ctx.fillRect(0, out.height - bar, out.width, bar);
  ctx.fillStyle = '#f5b301'; ctx.font = `${Math.round(13 * pr)}px ui-monospace, Menlo, monospace`; ctx.textBaseline = 'middle';
  const f = s.evaluate(time).focal;
  ctx.fillText(`${state.name}  |  ${s.name}  |  ${f.toFixed(0)}mm ${SENSORS[s.sensor].name.split(' (')[0]}  |  ${timecode(time)} @ ${fps}fps`, 10 * pr, out.height - bar / 2);
  out.toBlob((b) => download(b, `${fileBase()}_${s.name.replace(/[^\w]+/g, '_')}_${timecode(time).replace(/:/g, '-')}.png`));
}

// ====================== UI: left panel ======================
function renderSetList() {
  const cats = [...new Set(SETS.map((s) => s.category))];
  $('#setList').innerHTML = cats.map((c) => `<div class="cat-h">${c}</div>` + SETS.filter((s) => s.category === c).map((s) =>
    `<button class="set-card" data-set="${s.id}"><b>${esc(s.name)}</b><span>${esc(s.description)}</span></button>`).join('')).join('');
}
function renderLibrary() {
  const lib = getLib();
  $('#libList').innerHTML = lib.length ? lib.map((e, i) => `<div class="row"><button data-lib="${i}" title="Saved ${new Date(e.savedAt).toLocaleString()}">${esc(e.name)}</button><button class="sm danger" data-libdel="${i}" title="Remove">✕</button></div>`).join('')
    : '<div class="muted">Nothing saved yet. Build or modify a set, then press <b>Save</b>.</div>';
}
function renderPropList() {
  const q = $('#propSearch').value.trim().toLowerCase();
  $('#propList').innerHTML = CATEGORIES.map((c) => {
    const list = Object.values(PROPS).filter((p) => p.cat === c && (!q || (p.name + ' ' + p.id + ' ' + c).toLowerCase().includes(q)));
    if (!list.length) return '';
    return `<div class="cat-h">${c}</div><div class="prop-grid">${list.map((p) => `<button class="prop-btn" data-prop="${p.id}" title="${esc(p.name)}${p.note ? ' — ' + esc(p.note) : ''}"><i style="background:${p.color}"></i>${esc(p.name)}</button>`).join('')}</div>`;
  }).join('') || '<div class="muted">No props match.</div>';
}
function renderOutliner() {
  $('#outliner').innerHTML = state.items.map((it) =>
    `<div class="ol-row" data-id="${it.id}"><span>${it.locked ? '🔒 ' : ''}${esc(it.name)}</span><small>${it.type}</small></div>`).join('') || '<div class="muted">Empty set.</div>';
  renderOutlinerSel();
}
function renderOutlinerSel() {
  $$('#outliner .ol-row').forEach((r) => r.classList.toggle('on', selection?.kind === 'item' && r.dataset.id === selection.id));
}

// ====================== UI: inspector ======================
function renderInspector() {
  const body = $('#inspBody');
  if (selection?.kind === 'key') {
    const s = selection.shot, k = s.keys[selection.idx];
    body.innerHTML = `<div class="type-tag">${esc(s.name)} — key ${selection.idx + 1} · ${selection.part === 'pos' ? 'camera position' : 'look-at target'}</div>
      <p class="note">Drag the gizmo to move this ${selection.part === 'pos' ? 'camera position' : 'aim point'}. Time ${k.t.toFixed(2)}s.</p>
      <div class="btnrow"><button id="kGo">Go to time</button><button class="danger" id="kDel">Delete key</button><button id="kDone">Done</button></div>`;
    $('#kGo').onclick = () => { time = k.t; updateTimeUI(); };
    $('#kDel').onclick = () => deleteKey(s, selection.idx);
    $('#kDone').onclick = () => select(null);
    return;
  }
  if (selection?.kind !== 'item') { body.innerHTML = '<span class="muted">Select a prop in the viewport or outliner. Locked items (floors, roads) can be selected from the Outliner.</span>'; return; }
  const it = getItem(selection.id), d = PROPS[it.type] || { name: it.type, params: {} };
  const num = (k, v, step = 0.05) => `<input type="number" step="${step}" data-k="${k}" value="${v}">`;
  const params = Object.entries(it.params).map(([k, v]) => `<div class="f"><label>${k}</label>${typeof v === 'number' ? num('p.' + k, v, Number.isInteger(v) && v > 1 ? 1 : 0.05) : `<input data-k="p.${k}" value="${esc(v)}">`}</div>`).join('');
  body.innerHTML = `
    <div class="f"><label>Name</label><input data-k="name" value="${esc(it.name)}"></div>
    <div class="note"><span class="type-tag">${esc(d.name)}</span>${d.note ? ' — ' + esc(d.note) : ''}</div>
    <div class="f"><label>Position m</label><div class="xyz">${num('px', it.pos[0])}${num('py', it.pos[1])}${num('pz', it.pos[2])}</div></div>
    <div class="f"><label>Rotation °</label><div class="xyz">${num('rx', it.rot[0], 5)}${num('ry', it.rot[1], 15)}${num('rz', it.rot[2], 5)}</div></div>
    <div class="f"><label>Colour</label><input type="color" data-k="color" value="${it.color}"></div>
    ${params}
    <div class="f"><label>Locked</label><label class="chk"><input type="checkbox" data-k="locked" ${it.locked ? 'checked' : ''}> not clickable in viewport</label></div>
    <div class="btnrow">
      <button id="iMove" title="W">Move</button><button id="iRot" title="E">Rotate</button>
      <button id="iDup">Duplicate</button><button id="iDrop">Drop to floor</button><button id="iFocus">Focus</button>
      <button id="iDel" class="danger">Delete</button>
    </div>`;
  $$('[data-k]', body).forEach((el) => {
    const k = el.dataset.k;
    const commit = (live) => {
      if (!live) pushUndo();
      const v = el.type === 'number' ? parseFloat(el.value) : el.type === 'checkbox' ? el.checked : el.value;
      if (el.type === 'number' && !isFinite(v)) return;
      const o = objs.get(it.id);
      if (k === 'name') { it.name = v; renderOutliner(); }
      else if (k === 'locked') { it.locked = v; renderOutliner(); }
      else if (k === 'color') { it.color = v; rebuildItem(it); }
      else if (/^p[xyz]$/.test(k)) { it.pos['xyz'.indexOf(k[1])] = v; o.position.fromArray(it.pos); }
      else if (/^r[xyz]$/.test(k)) { it.rot['xyz'.indexOf(k[1])] = v; o.rotation.set(it.rot[0] * RAD, it.rot[1] * RAD, it.rot[2] * RAD); }
      else if (k.startsWith('p.')) { it.params[k.slice(2)] = v; rebuildItem(it); }
    };
    if (el.type === 'color') { el.addEventListener('input', () => { it.color = el.value; rebuildItem(it); }); el.addEventListener('change', () => scheduleAutosave()); el.addEventListener('focus', () => pushUndo(), { once: true }); }
    else el.addEventListener('change', () => commit(false));
  });
  $('#iMove').onclick = () => { tc.setMode('translate'); syncTcMode(); };
  $('#iRot').onclick = () => { tc.setMode('rotate'); syncTcMode(); };
  $('#iDup').onclick = duplicateSelected;
  $('#iDrop').onclick = dropToFloor;
  $('#iFocus').onclick = focusSelected;
  $('#iDel').onclick = deleteSelected;
}
function updateInspectorTransform() {
  if (selection?.kind !== 'item') return;
  const it = getItem(selection.id), b = $('#inspBody');
  ['px', 'py', 'pz'].forEach((k, i) => { const el = $(`[data-k="${k}"]`, b); if (el) el.value = it.pos[i]; });
  ['rx', 'ry', 'rz'].forEach((k, i) => { const el = $(`[data-k="${k}"]`, b); if (el) el.value = it.rot[i]; });
}

// ====================== UI: cameras ======================
function renderCams() {
  $('#camList').innerHTML = shots.map((s, i) => `<div class="cam-row ${i === active ? 'on' : ''}" data-cam="${i}" title="Double-click to look through">
    <span class="dot" style="background:${s.color}"></span><span>${esc(s.name)}</span><span class="meta">${s.focal}mm · ${s.keys.length > 1 || s.shake ? 'move' : 'static'}</span></div>`).join('');
  const s = activeShot();
  if (!s) { $('#camBody').innerHTML = ''; return; }
  const moveOpts = Object.entries(MOVES).map(([k, m]) => `<option value="${k}">${m.name}</option>`).join('');
  const sw = SENSORS[s.sensor].w;
  const vfov = 2 * Math.atan((sw / s.aspect) / (2 * s.focal)) * DEG;
  $('#camBody').innerHTML = `
    <div class="section-sep"></div>
    <div class="f"><label>Name</label><input data-c="name" value="${esc(s.name)}"></div>
    <div class="f"><label>Sensor</label><select data-c="sensor">${Object.entries(SENSORS).map(([k, v]) => `<option value="${k}" ${k === s.sensor ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
    <div class="f"><label>Aspect</label><select data-c="aspect">${ASPECTS.map(([a, n]) => `<option value="${a}" ${a === s.aspect ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="f"><label>Lens mm</label><input type="number" min="8" max="600" step="1" data-c="focal" value="${s.focal}"></div>
    <div class="lens-row">${LENSES.map((l) => `<button data-lens="${l}" class="${l === s.focal ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="fovinfo">HFOV ${s.hfov().toFixed(1)}° · VFOV ${vfov.toFixed(1)}°</div>
    <div class="f"><label>Duration s</label><input type="number" min="0.5" step="0.5" data-c="duration" value="${s.duration}"></div>
    <div class="f"><label>Ease</label><label class="chk"><input type="checkbox" data-c="ease" ${s.ease ? 'checked' : ''}> ease in / out</label></div>
    <div class="f"><label>Handheld</label><input type="range" min="0" max="1" step="0.05" data-c="shake" value="${s.shake}"></div>
    <div class="section-sep"></div>
    <h3>Camera move</h3>
    <div class="f"><label>Preset</label><select id="mvSel">${moveOpts}</select></div>
    <div class="f"><label>Amount <span id="mvUnit"></span></label><input type="number" id="mvAmt" step="0.5"></div>
    <div class="f"><label>Start</label><select id="mvFrom"><option value="key">from key 1 (current framing)</option><option value="view">from editor view</option></select></div>
    <div class="btnrow"><button class="accent" id="mvApply">Apply move</button></div>
    <div class="section-sep"></div>
    <h3>Keyframes <span class="spacer"></span><button class="sm" id="kAdd" title="K">◆ from view @ playhead</button></h3>
    ${s.keys.map((k, i) => `<div class="key-row"><span style="color:${s.color}">◆</span>
      <input type="number" step="${(1 / fps).toFixed(4)}" min="0" data-kt="${i}" value="${k.t}" title="time (s)">
      <span class="btns"><button data-kgo="${i}" title="Jump playhead">Go</button><button data-kset="${i}" title="Replace with current editor view">⟳ view</button><button data-kdel="${i}" class="danger" title="Delete">✕</button></span></div>`).join('')}
    <p class="note" style="margin-top:6px">Tip: in <b>Camera</b> view turn on <b>Pilot</b>, frame the shot with the mouse, then press <b>K</b>. Drag the coloured spheres (position) and white diamonds (aim) in the editor.</p>
    <div class="btnrow">
      <button id="cLook">${view === 'camera' ? 'Back to editor' : 'Look through (C)'}</button>
      <button id="cPilot" class="${pilot ? 'accent' : ''}">Pilot ${pilot ? 'ON' : 'off'} (P)</button>
      <button id="cDup">Duplicate</button>
      <button id="cDel" class="danger">Delete</button>
    </div>`;
  const body = $('#camBody');
  $$('[data-c]', body).forEach((el) => {
    const k = el.dataset.c;
    const ev = el.type === 'range' ? 'input' : 'change';
    if (el.type === 'range') el.addEventListener('pointerdown', () => pushUndo());
    el.addEventListener(ev, () => {
      if (el.type !== 'range') pushUndo();
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if (['focal', 'duration', 'aspect', 'shake'].includes(k)) v = parseFloat(v);
      if (typeof v === 'number' && !isFinite(v)) return;
      s[k] = v; s.dirty = true;
      if (k === 'duration') time = Math.min(time, v);
      if (k !== 'shake') { refreshPaths(); renderCams(); updateTimeUI(); }
      if (k === 'shake' || k === 'ease') refreshPaths();
    });
  });
  $$('[data-lens]', body).forEach((b) => b.onclick = () => { pushUndo(); s.focal = +b.dataset.lens; renderCams(); });
  const mvSel = $('#mvSel'), mvAmt = $('#mvAmt');
  const syncMove = () => { const m = MOVES[mvSel.value]; mvAmt.value = m.amount; $('#mvUnit').textContent = m.unit ? `(${m.unit})` : ''; mvAmt.disabled = !m.unit && mvSel.value !== 'handheld'; };
  mvSel.value = renderCams.lastMove || 'dolly_in';
  mvSel.onchange = () => { renderCams.lastMove = mvSel.value; syncMove(); };
  syncMove();
  $('#mvApply').onclick = () => applyMove(mvSel.value, parseFloat(mvAmt.value) || 0, $('#mvFrom').value === 'view');
  $('#kAdd').onclick = keyFromView;
  $$('[data-kt]', body).forEach((el) => el.addEventListener('change', () => {
    const v = parseFloat(el.value); if (!isFinite(v)) return;
    pushUndo(); s.keys[+el.dataset.kt].t = Math.max(0, v);
    if (v > s.duration) s.duration = v;
    s.sort(); refreshPaths(); renderCams(); updateTimeUI();
  }));
  $$('[data-kgo]', body).forEach((b) => b.onclick = () => { time = s.keys[+b.dataset.kgo].t; setPlaying(false); updateTimeUI(); });
  $$('[data-kset]', body).forEach((b) => b.onclick = () => { pushUndo(); Object.assign(s.keys[+b.dataset.kset], viewPose()); s.dirty = true; refreshPaths(); toast('Key updated from view'); });
  $$('[data-kdel]', body).forEach((b) => b.onclick = () => deleteKey(s, +b.dataset.kdel));
  $('#cLook').onclick = () => setView(view === 'camera' ? 'editor' : 'camera');
  $('#cPilot').onclick = () => setPilot(!pilot);
  $('#cDup').onclick = () => duplicateCamera(active);
  $('#cDel').onclick = () => deleteCamera(active);
}

function renderAllUI() {
  renderOutliner(); renderInspector(); renderCams(); updateTimeUI();
}

let toastT = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
}

// ====================== wiring ======================
$('#leftTabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]'); if (!b) return;
  $$('#leftTabs button').forEach((x) => x.classList.toggle('on', x === b));
  $$('#left .pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === b.dataset.tab));
});
$('#setList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-set]'); if (!b) return;
  const set = SETS.find((s) => s.id === b.dataset.set);
  pushUndo();
  loadSet(structuredClone(set));
  toast(`Loaded ready-made set: ${set.name}`);
});
$('#libList').addEventListener('click', (e) => {
  const lb = e.target.closest('[data-lib]'), ld = e.target.closest('[data-libdel]');
  const lib = getLib();
  if (lb) { pushUndo(); loadSet(lib[+lb.dataset.lib].data); toast(`Opened “${lib[+lb.dataset.lib].name}”`); }
  if (ld) { const [r] = lib.splice(+ld.dataset.libdel, 1); localStorage.setItem(LIB_KEY, JSON.stringify(lib)); renderLibrary(); toast(`Removed “${r.name}” from library`); }
});
$('#propSearch').addEventListener('input', renderPropList);
$('#propList').addEventListener('click', (e) => { const b = e.target.closest('[data-prop]'); if (b) addProp(b.dataset.prop); });
$('#outliner').addEventListener('click', (e) => {
  const r = e.target.closest('[data-id]'); if (!r) return;
  if (view !== 'editor') setView('editor');
  select({ kind: 'item', id: r.dataset.id });
});
$('#outliner').addEventListener('dblclick', (e) => { if (e.target.closest('[data-id]')) focusSelected(); });
$('#camList').addEventListener('click', (e) => { const r = e.target.closest('[data-cam]'); if (r) setActive(+r.dataset.cam); });
$('#camList').addEventListener('dblclick', (e) => { const r = e.target.closest('[data-cam]'); if (r) { setActive(+r.dataset.cam); setView('camera'); } });
$('#btnCamAdd').onclick = addCameraFromView;
$('#setName').addEventListener('change', (e) => { pushUndo(); state.name = e.target.value || 'Untitled set'; });
$('#envSel').addEventListener('change', (e) => { pushUndo(); state.env = e.target.value; applyEnv(state.env); });
$('#chkGrid').addEventListener('change', (e) => { grid.visible = e.target.checked; });
$('#chkSnap').addEventListener('change', (e) => applySnap(e.target.checked));
function applySnap(on) { tc.setTranslationSnap(on ? 0.05 : null); tc.setRotationSnap(on ? 15 * RAD : null); }
$('#viewSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); });
$('#btnNew').onclick = () => { pushUndo(); loadSet(structuredClone(SETS.find((s) => s.id === 'empty'))); toast('New empty stage'); };
$('#btnSaveLib').onclick = saveToLibrary;
$('#btnOpen').onclick = () => $('#fileInput').click();
$('#fileInput').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!Array.isArray(data.items)) throw new Error('not a soundstage set');
    pushUndo(); loadSet(data); toast(`Opened ${f.name}`);
  } catch (err) { toast(`Could not open file: ${err.message}`); }
  e.target.value = '';
});
$('#btnExportJSON').onclick = exportJSON;
$('#btnExportGLB').onclick = exportGLB;
$('#btnExportCSV').onclick = exportPropCSV;
$('#btnExportCamCSV').onclick = exportCamCSV;
$('#btnSnapshot').onclick = snapshotPNG;
$('#btnUndo').onclick = undo;
$('#btnRedo').onclick = redo;
$('#btnPlay').onclick = () => setPlaying(!playing);
$('#btnStart').onclick = () => { time = 0; updateTimeUI(); };
$('#btnKey').onclick = keyFromView;
$('#chkLoop').addEventListener('change', (e) => { loop = e.target.checked; });
$('#fpsSel').addEventListener('change', (e) => { fps = +e.target.value; updateTimeUI(); renderCams(); });
$('#scrub').addEventListener('input', (e) => { time = parseFloat(e.target.value); setPlaying(false); updateTimeUI(); });
$('#keyTrack').addEventListener('click', (e) => { const k = e.target.closest('.k'); if (k) { time = activeShot().keys[+k.dataset.i].t; setPlaying(false); updateTimeUI(); } });

window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea')) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 'd') { e.preventDefault(); duplicateSelected(); return; }
  if (mod && k === 's') { e.preventDefault(); saveToLibrary(); return; }
  if (mod) return;
  switch (k) {
    case 'w': tc.setMode('translate'); syncTcMode(); break;
    case 'e': tc.setMode('rotate'); syncTcMode(); break;
    case 'delete': case 'backspace': e.preventDefault(); deleteSelected(); break;
    case 'escape': select(null); break;
    case 'f': focusSelected(); break;
    case 'c': setView(view === 'camera' ? 'editor' : 'camera'); break;
    case 'p': setPilot(!pilot); break;
    case 'k': keyFromView(); break;
    case ' ': e.preventDefault(); setPlaying(!playing); break;
    case '[': setActive((active - 1 + shots.length) % shots.length); break;
    case ']': setActive((active + 1) % shots.length); break;
    default: break;
  }
});

// ====================== boot ======================
renderSetList(); renderLibrary(); renderPropList();
applySnap(true);
let booted = false;
try {
  const saved = JSON.parse(localStorage.getItem('soundstage.autosave'));
  if (saved && Array.isArray(saved.items)) { loadSet(saved); booted = true; toast('Restored your last session'); }
} catch { /* ignore */ }
if (!booted) loadSet(structuredClone(SETS[0]));
requestAnimationFrame(tick);
window.__soundstage = { state, get shots() { return shots; }, serialize, loadSet, SETS, scene };
