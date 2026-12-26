// ============================================================================
// STUDIO: designs that survive a reload, undo, room types, and loose items.
//
// sceneState stays the one source of truth and is always plain JSON. Loaded 3D
// files live in IndexedDB and are referred to by id. Every change ends in
// changed(), which records an undo step and saves.
// ============================================================================
const isHall = () => sceneState.roomType === 'hall';
const roomType = () => ROOM_TYPES[sceneState.roomType];
const newId = () => Math.random().toString(36).slice(2, 10);
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const defaultColor = type => { const d = Furniture.ITEMS[type]; return d && d.colors ? d.colors[0] : undefined; };

// Small element builder; text always goes in as text, never as HTML.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'text') node.textContent = v;
    else if (k === 'on') Object.entries(v).forEach(([type, fn]) => node.addEventListener(type, fn));
    else if (k in node && k !== 'list') node[k] = v;
    else node.setAttribute(k, v);
  });
  node.append(...children.filter(c => c != null));
  return node;
}
const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'i'); const u = document.createElementNS(s.namespaceURI, 'use'); u.setAttribute('href', `#i-${name}`); s.append(u); return s; };

// ============================================================================
// STATE: defaults, checks, and building a new room
// ============================================================================
const DEFAULT_STATE = JSON.parse(JSON.stringify(sceneState));

// Limits for numbers that would break the scene or the bill if they were wild
const STATE_LIMITS = {
  'room.width': [0.8, 60], 'room.length': [0.8, 80], 'room.height': [2, 15],
  'stage.width': [3, 24], 'stage.depth': [2, 12], 'stage.height': [0.1, 2], 'stage.steps.count': [1, 6], 'stage.steps.width': [1, 20], 'stage.sofa.count': [1, 3], 'stage.curtains.length': [2, 12],
  'tables.count': [0, 60], 'tables.radius': [0.5, 3], 'tables.height': [0.4, 1.2], 'tables.wrapRoughness': [0, 1], 'tables.wrapMetalness': [0, 1], 'chairs.countPerTable': [0, 20], 'chairs.cushionRate': [-1, 5],
  'chandeliers.count': [0, 12], 'walkway.width': [1, 8], 'walkway.length': [2, 70], 'windows.count': [0, 40], 'windows.height': [1, 10]
};
// Finishes of a wall; Surfaces.wall in materials.js draws them
const WALL_FINISHES = [['paint', 'Paint'], ['texture', 'Texture'], ['panelling', 'Panelling'], ['brick', 'Brick'], ['stripes', 'Stripes'], ['damask', 'Damask'], ['leaves', 'Leaves'], ['geometric', 'Geometric']];
const WALL_IDS = ['n', 'e', 's', 'w', 'a', 'b'];
const isColor = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;

// Returns a complete, safe state from anything: a save, an import, a shared link
// or the scene-data editor. Unknown or broken values fall back to the default.
function cleanState(raw) {
  const merge = (def, val, path) => {
    if (Array.isArray(def)) return Array.isArray(val) ? val : [];
    if (def && typeof def === 'object') {
      const src = val && typeof val === 'object' && !Array.isArray(val) ? val : {}, out = {};
      Object.keys(def).forEach(k => { out[k] = merge(def[k], src[k], path ? `${path}.${k}` : k); });
      return out;
    }
    if (typeof def === 'number') {
      if (typeof val !== 'number' || !Number.isFinite(val)) return def;
      if (/color/i.test(path)) return isColor(val) ? val : def;
      const lim = STATE_LIMITS[path];
      return lim ? clamp(val, lim[0], lim[1]) : clamp(val, -100, 1e4);
    }
    if (typeof def === 'boolean') return typeof val === 'boolean' ? val : def;
    if (typeof def === 'string') return typeof val === 'string' && /^[\w -]{1,60}$/.test(val) ? val : def;
    return def;
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('This is not a design.');
  const isId = v => typeof v === 'string' && /^[a-z0-9]{4,20}$/.test(v), taken = new Set();
  const idFor = v => { const id = isId(v) && !taken.has(v) ? v : newId(); taken.add(id); return id; };
  if (raw.roomType !== undefined && !Object.prototype.hasOwnProperty.call(ROOM_TYPES, raw.roomType)) throw new Error('This design uses an unknown room type.');
  const out = merge(DEFAULT_STATE, raw, '');
  ['tables', 'chandeliers'].forEach(k => {
    out[k].count = Math.round(out[k].count);
    out[k].positions = out[k].positions.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.z)).slice(0, 60)
      .map((p, i) => ({ id: i + 1, x: clamp(p.x, -40, 40), y: Number.isFinite(p.y) ? clamp(p.y, 0, 15) : 0, z: clamp(p.z, -40, 40) }));
  });
  out.chairs.countPerTable = Math.round(out.chairs.countPerTable);
  out.stage.sofa.count = Math.round(out.stage.sofa.count);
  // Optional extras the old scene format carries
  if (raw.tables && ['round', 'square', 'rectangular'].includes(raw.tables.shape)) out.tables.shape = raw.tables.shape;
  const hall = out.roomType === 'hall';
  out.room.notch = hall ? null : cleanNotch(out.room, raw.room && raw.room.notch);
  out.innerWalls = hall ? [] : out.innerWalls.filter(w => w && [w.x, w.z, w.len].every(Number.isFinite)).slice(0, MAX_INNER_WALLS)
    .map(w => fitInside({ id: idFor(w.id), x: w.x, z: w.z, r: w.r === 90 ? 90 : 0, len: w.len, door: w.door, ...(w.locked ? { locked: true } : {}) }, out.room));
  const walls = cleanWalls(raw.room && raw.room.walls);
  if (walls) out.room.walls = walls;
  const hex = raw.stage && raw.stage.floralDecor && raw.stage.floralDecor.flowerColorHex;
  if (typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex)) out.stage.floralDecor.flowerColorHex = hex;
  const second = raw.stage && raw.stage.floralDecor && raw.stage.floralDecor.flowerSecondHex;
  if (typeof second === 'string' && /^#[0-9a-f]{6}$/i.test(second)) out.stage.floralDecor.flowerSecondHex = second;
  if (raw.buffetTable && raw.buffetTable.hasBuffet) out.buffetTable = { hasBuffet: true };
  out.items = out.items.filter(it => it && typeof it.t === 'string' && (Object.prototype.hasOwnProperty.call(Furniture.ITEMS, it.t) || (it.t === 'file' && isId(it.asset)))).slice(0, 300).map(it => {
    const def = Furniture.ITEMS[it.t] || {}, n = { id: idFor(it.id), t: it.t };
    const num = (v, d) => (Number.isFinite(v) ? clamp(v, -80, 80) : d);
    if (def.mount === 'wall') Object.assign(n, { wall: roomWalls(out.room).some(w => w.id === it.wall) ? it.wall : 'n', u: num(it.u, 0), y: num(it.y, def.y) });
    else Object.assign(n, { x: num(it.x, 0), z: num(it.z, 0), r: Number.isFinite(it.r) ? ((it.r % 360) + 360) % 360 : 0 });
    if (def.options && Furniture.optionOf(def, it.o)) n.o = it.o;
    const own = Furniture.takesSize(it.t) ? null : cleanDims(n, it.dims);
    if (own) n.dims = own;
    if (Furniture.takesSize(it.t) && Array.isArray(it.size) && it.size.length === 2 && it.size.every(Number.isFinite)) n.size = [clamp(it.size[0], 0.4, 6), clamp(it.size[1], 0.3, 4)];
    if (def.colors) n.c = isColor(it.c) ? it.c : def.colors[0];
    if (def.colors2 && isColor(it.c2)) n.c2 = it.c2;
    if (it.t !== 'file' && cleanBrand(it.b)) n.b = cleanBrand(it.b);
    if (gradeOf(it)) n.g = it.g;
    if (it.locked) n.locked = true;
    if (it.t === 'file') { n.asset = it.asset; n.name = String(it.name || '3D file').slice(0, 60); }
    return out.room.notch ? fitInside(n, out.room) : n;
  });
  Object.keys(out.customModels).forEach(k => { const v = raw.customModels && raw.customModels[k]; out.customModels[k] = isId(v) ? v : null; });
  return out;
}

// A brand is shown as text only. Signs that could be read as HTML, or turn the text around, go.
const cleanBrand = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30).trim() : '');

// The user's own width, depth and height, each half to twice the usual one. null: the usual size.
function cleanDims(it, dims) {
  const def = Furniture.ITEMS[it.t];
  if (!def || def.resize === false || !Array.isArray(dims) || dims.length !== 3 || !dims.every(Number.isFinite)) return null;
  const base = Furniture.baseSize(it), out = dims.map((v, i) => +clamp(v, base[i] / 2, base[i] * 2).toFixed(3));
  return out.some((v, i) => Math.abs(v - base[i]) > 0.004) ? out : null;
}

// Colour and finish of single walls, or null when all are plain: { n: { c, f }, ... }
function cleanWalls(raw) {
  const out = {};
  WALL_IDS.forEach(id => {
    const w = raw && typeof raw === 'object' && raw[id], n = {};
    if (!w || typeof w !== 'object') return;
    if (isColor(w.c)) n.c = w.c;
    if (w.f !== 'paint' && WALL_FINISHES.some(([f]) => f === w.f)) n.f = w.f;
    if (Object.keys(n).length) out[id] = n;
  });
  return Object.keys(out).length ? out : null;
}
const wallLook = (id, room = sceneState.room) => ({ c: room.wallColor, f: 'paint', ...((room.walls || {})[id]) });

// Changes one wall, or all of them. An own colour on one wall gives way to a colour for all.
function setWalls(state, side, { c, f }) {
  const { room } = state, walls = JSON.parse(JSON.stringify(room.walls || {}));
  if (side === 'all' && isColor(c)) { room.wallColor = c; WALL_IDS.forEach(id => { if (walls[id]) delete walls[id].c; }); }
  (side === 'all' ? WALL_IDS : [side]).forEach(id => { walls[id] = { ...walls[id], ...(side !== 'all' && isColor(c) ? { c } : {}), ...(f ? { f } : {}) }; if (walls[id].c === room.wallColor) delete walls[id].c; });
  const clean = cleanWalls(walls);
  if (clean) room.walls = clean; else delete room.walls;
}

const cleanHomeLink = raw => (raw && [raw.id, raw.room].every(v => typeof v === 'string' && /^[a-z0-9]{4,20}$/.test(v)) ? { id: raw.id, room: raw.room } : null);
const cleanRemembered = raw => store(() => ({ at: Number.isFinite(raw.at) ? clamp(raw.at, 0, 8e15) : 0, state: cleanState(raw.state) }), null);

function makeItem(type, over = {}) {
  const def = Furniture.ITEMS[type], it = { id: newId(), t: type };
  if (def.mount === 'wall') Object.assign(it, { wall: 'n', u: 0, y: def.y }); else Object.assign(it, { x: 0, z: 0, r: 0 });
  if (def.colors) it.c = def.colors[0];
  return Object.assign(it, over);
}

function freshState(typeId) {
  const type = ROOM_TYPES[typeId], st = JSON.parse(JSON.stringify(DEFAULT_STATE));
  st.roomType = typeId;
  Object.assign(st.room, type.room);
  st.lighting.theme = type.theme;
  st.items = type.items.filter(([t]) => !isOff(t)).map(([t, a, b, c, d]) => {
    const wall = Furniture.ITEMS[t].mount === 'wall', color = wall ? c : d;
    return makeItem(t, { ...(wall ? { wall: a, u: b } : { x: a, z: b, r: (c + 360) % 360 }), ...(color !== undefined ? { c: color } : {}) });
  });
  return st;
}

// ============================================================================
// SAVING, UNDO, DESIGNS
// ============================================================================
const SAVE_VERSION = 1, SAVE_KEY = 'studio:design:', CURRENT_KEY = 'studio:current';
let designId = null, designName = '';
let designHome = null; // { id, room } when this design is one room of a home, see home.js
let rememberedVersion = null; // { at, state } kept with the design to compare against, see compare.js
let _past = [], _future = [], _present = null, _historyTimer = null, _saveTimer = null, _restoring = false;

function store(fn, fallback) { try { return fn(); } catch (e) { return fallback; } }

function setSaveStatus(text, bad = false) {
  const s = $('save-status');
  s.textContent = text;
  s.classList.toggle('over', bad);
}

function designDocument() {
  const view = (typeof Walk !== 'undefined' && Walk.savedCamera()) || { p: camera.position, t: controls.target, wide: camera.aspect >= 0.9 }; // never the walk camera
  return {
    version: SAVE_VERSION, id: designId, name: designName, updated: Date.now(), state: sceneState, remembered: rememberedVersion || undefined, home: designHome || undefined,
    budget: { target: userTargetBudget, currency: activeCurrency, locks: protectedCategories, wants: budgetWants, rates: ratesForDocument() },
    camera: { p: view.p.toArray().map(v => +v.toFixed(2)), t: view.t.toArray().map(v => +v.toFixed(2)), wide: view.wide }
  };
}

// Writes only when something differs from the last save. A second tab left open
// would otherwise put back a deleted design, or cover newer work with its old copy.
let _savedText = null;
function saveNow() {
  clearTimeout(_saveTimer);
  if (!designId) return;
  try {
    const doc = designDocument(), text = JSON.stringify({ ...doc, updated: 0 });
    if (text === _savedText) { setSaveStatus('Saved on this device'); return; }
    localStorage.setItem(SAVE_KEY + designId, JSON.stringify(doc));
    _savedText = text;
    localStorage.setItem(CURRENT_KEY, designId);
    setSaveStatus('Saved on this device');
    announce('saved', doc);
  } catch (e) {
    setSaveStatus('Not saved: storage is full or blocked', true);
  }
}

function changed() {
  if (_restoring || !designId) return;
  setSaveStatus('Saving');
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(saveNow, 500);
  clearTimeout(_historyTimer);
  _historyTimer = setTimeout(recordStep, 300); // one slider drag is one step
  announce('changed');
}

function recordStep() {
  clearTimeout(_historyTimer);
  const now = JSON.stringify(sceneState);
  if (now === _present) return;
  if (_present) { _past.push(_present); if (_past.length > 80) _past.shift(); _future.length = 0; }
  _present = now;
  syncHistoryButtons();
}

function syncHistoryButtons() {
  $('btn-undo').disabled = !_past.length;
  $('btn-redo').disabled = !_future.length;
}

function stepHistory(from, to) {
  recordStep();
  if (!from.length) return false;
  to.push(_present);
  _present = from.pop();
  const theme = sceneState.lighting.theme;
  sceneState = JSON.parse(_present);
  if (selectedId && !findItem(selectedId)) selectItem(null);
  refreshScene();
  if (sceneState.lighting.theme !== theme) applyLightingTheme(sceneState.lighting.theme);
  if (typeof vpClosePicker === 'function' && _vpPickerOpen) openDrawer(null);
  syncHistoryButtons();
  return true;
}
const undo = () => stepHistory(_past, _future);
const redo = () => stepHistory(_future, _past);

function listDesigns() {
  return store(() => Object.keys(localStorage).filter(k => k.startsWith(SAVE_KEY)).map(k => store(() => JSON.parse(localStorage.getItem(k)), null))
    .filter(d => d && d.state && d.id).sort((a, b) => b.updated - a.updated), []);
}

// Puts a design on screen. Nothing changes if the design turns out to be broken.
// follow: another tab saved it, so this one must not write it back.
function openDesign(doc, follow = false) {
  const state = cleanState(doc.state), before = designId && JSON.parse(JSON.stringify(designDocument()));
  if (typeof Walk !== 'undefined') Walk.exit();
  clearTimeout(_historyTimer);
  if (designId && designId !== doc.id) saveNow();
  _restoring = true;
  try { showDesign(doc, state); } catch (e) {
    // It could not be drawn: put the last one back, so it is never saved half open
    try { if (before) showDesign(before, before.state); } finally { _restoring = false; }
    throw e;
  }
  _past = []; _future = []; _present = JSON.stringify(sceneState);
  _restoring = false;
  syncHistoryButtons();
  if (follow) { clearTimeout(_saveTimer); _savedText = JSON.stringify({ ...designDocument(), updated: 0 }); setSaveStatus('Saved on this device'); } else saveNow();
  announce('opened', { id: designId });
  invalidate();
}

function showDesign(doc, state) {
  selectItem(null);
  designId = /^[a-z0-9]{4,20}$/.test(doc.id || '') ? doc.id : newId();
  designName = String(doc.name || ROOM_TYPES[state.roomType].name).slice(0, 60);
  rememberedVersion = cleanRemembered(doc.remembered);
  designHome = doc.id === designId ? cleanHomeLink(doc.home) : null; // a copy is a design of its own
  sceneState = state;
  const b = doc.budget || {};
  activeCurrency = b.currency === 'USD' ? 'USD' : 'INR';
  userTargetBudget = Number.isFinite(b.target) && b.target > 0 ? b.target : roomType().budgetINR / (activeCurrency === 'USD' ? USD_TO_INR : 1);
  protectedCategories = {};
  Object.keys(b.locks || {}).forEach(k => { if (b.locks[k] === true) protectedCategories[k] = true; });
  budgetWants = Advisor.cleanWants(b.wants);
  activeRates = ratesOfDesign(b.rates);
  buildRoomInterface();
  refreshScene();
  applyLightingTheme(sceneState.lighting.theme);
  const cam = doc.camera, ok = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  // A view saved on a wide screen cuts the room off on a phone, and the other way round
  if (cam && ok(cam.p) && ok(cam.t) && cam.wide === camera.aspect >= 0.9) { camera.position.fromArray(cam.p); controls.target.fromArray(cam.t); controls.update(); } else setCameraView(roomType().cameras ? 'walkthrough' : 'corner');
}

// The same design was changed in another tab: show that version here too
function followOtherTab(e) {
  if (!designId || e.key !== SAVE_KEY + designId || !e.newValue) return;
  const doc = store(() => JSON.parse(e.newValue), null), mine = designDocument();
  const same = d => JSON.stringify([d.name, d.state, d.budget, d.remembered]);
  if (!doc || !doc.state || same(doc) === same(mine)) return;
  try { openDesign(doc, true); } catch (err) { console.warn('Could not follow the other tab:', err.message); }
}

function newDesign(typeId) {
  const used = new Set(listDesigns().map(d => d.name)), base = ROOM_TYPES[typeId].name;
  let name = base, n = 2;
  while (used.has(name)) name = `${base} ${n++}`;
  openDesign({ name, state: freshState(typeId) });
}

function startDesigns() {
  const shared = /^#d=([\w-]+)$/.exec(location.hash);
  if (shared) {
    history.replaceState(null, '', location.pathname);
    unpackLink(shared[1]).then(d => { openDesign({ name: d.name, state: d.state, budget: d.budget }); showGlobalToast('Design opened', 'It came from a link and is now a copy of your own.'); })
      .catch(() => { restoreLast(); showGlobalToast('Link not opened', 'The design link is broken or incomplete.'); });
  } else restoreLast();
  window.addEventListener('pagehide', saveNow);
  window.addEventListener('storage', followOtherTab);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
}

function restoreLast() {
  const designs = listDesigns(), last = store(() => localStorage.getItem(CURRENT_KEY), null);
  for (const doc of [designs.find(d => d.id === last), ...designs].filter(Boolean)) {
    try { openDesign(doc); return; } catch (e) { console.warn('Skipped a damaged design:', e.message); }
  }
  newDesign('hall');
  openRoomChooser();
}

// ---------------------------------------------------------------- share links
// The whole design sits in the part after '#', which browsers never send to a server.
const _b64 = { to: bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), from: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) };
const _pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function packLink() {
  const d = designDocument();
  const bytes = new TextEncoder().encode(JSON.stringify({ name: d.name, state: d.state, budget: d.budget }));
  return `${location.origin}${location.pathname}#d=${_b64.to(await _pipe(bytes, new CompressionStream('deflate-raw')))}`;
}
async function unpackLink(code) {
  return JSON.parse(new TextDecoder().decode(await _pipe(_b64.from(code), new DecompressionStream('deflate-raw'))));
}

// ============================================================================
// THE USER'S OWN 3D FILES
// ============================================================================
const Assets = (() => {
  const meshes = new Map();
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open('studio-assets', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  const run = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('files', mode), r = fn(t.objectStore('files')); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); }); };
  const parse = bytes => new Promise((ok, no) => gltfLoader.parse(bytes, '', g => ok(g.scene), no));

  // Stands the model on the floor, centred, inside a box of the given size
  function fit(model, [w, h]) {
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const k = 1 / Math.max(size.x / w, size.y / h, size.z / w, 1e-6);
    model.scale.multiplyScalar(k);
    model.position.set(model.position.x * k - mid.x * k, model.position.y * k - box.min.y * k, model.position.z * k - mid.z * k);
    model.traverse(c => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; [].concat(c.material).forEach(m => _linearMaterials.add(m)); } });
    const g = new THREE.Group();
    g.add(model);
    return g;
  }

  async function add(bytes, size) {
    const id = newId();
    meshes.set(id, fit(await parse(bytes), size));
    await run('readwrite', s => s.put({ bytes, size }, id)).catch(() => showGlobalToast('File not saved', 'It works now, but will be gone after a reload.'));
    return id;
  }
  // The mesh if it is ready; otherwise loads it and redraws when it is
  const pending = new Set();
  function get(id) {
    if (!id) return null;
    if (meshes.has(id)) return meshes.get(id);
    if (!pending.has(id)) {
      pending.add(id);
      run('readonly', s => s.get(id)).then(async rec => { if (rec) { meshes.set(id, fit(await parse(rec.bytes), rec.size)); renderSceneFromState(); } }).catch(() => {});
    }
    return null;
  }
  return { add, get };
})();

const customModel = kind => Assets.get(sceneState.customModels[kind]);

// One wall seen from inside, standing on y = 0 with its colour and finish. In a hall it is also used.
function wallMesh(id, length, height, roughness = 0.9) {
  const { c, f } = wallLook(id), wall = Surfaces.wall(c, f, length, height, roughness);
  wall.position.y = height / 2;
  wall.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  wall.userData.wallId = id;
  return wall;
}

// ============================================================================
// DRAWING: a plain room, and items in any room
// ============================================================================
function renderPlainRoom() {
  const { width: W, length: L, height: H, floorStyle, wallColor, notch, walls } = sceneState.room;

  scenePart('floor', ['plain', W, L, floorStyle, !!itemCatalogDB, notch], g => {
    const floor = new THREE.Mesh(floorPlane(sceneState.room), floorMaterial(floorStyle, W, L, false));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    vpTagObject(floor, 'venue_flooring', 'flooring', {});
    g.add(floor);
  });

  scenePart('walls', ['plain', W, L, H, wallColor, notch, walls], g => {
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.65 });
    roomWalls().forEach(w => {
      const len = w.to - w.from, [x, z] = wallPoint(w, (w.from + w.to) / 2);
      const side = new THREE.Group(), wall = wallMesh(w.id, len, H), skirt = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.09), white);
      skirt.position.set(0, 0.045, 0.006);
      side.add(wall, skirt);
      side.position.set(x, 0, z);
      side.rotation.y = WALL_TURN[w.face] * Math.PI / 180;
      g.add(side);
    });
    // From outside, the near walls vanish and this rim shows where they stand
    const cut = notchBox();
    roomWalls().forEach(w => {
      // Longer than the wall so that the corners close, except where the two walls of the cut meet
      const inner = v => cut && 'ab'.includes(w.id) && v === (w.id === 'a' ? cut.x : cut.z), from = w.from - (inner(w.from) ? 0 : 0.1), to = w.to + (inner(w.to) ? 0 : 0.1);
      const [x, z] = wallPoint(w, (from + to) / 2, -0.05), along = 'ns'.includes(w.face);
      const base = new THREE.Mesh(new THREE.BoxGeometry(along ? to - from : 0.1, 0.12, along ? 0.1 : to - from), white);
      base.position.set(x, -0.055, z);
      g.add(base);
    });
  });

  scenePart('ceiling', ['plain', W, L, H, notch], g => {
    const ceiling = new THREE.Mesh(floorPlane(sceneState.room, true), new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.9 }));
    ceiling.position.y = H;
    ceiling.rotation.x = Math.PI / 2;
    g.add(ceiling);
  });

  scenePart('grid', ['plain', W, L], g => {
    const size = Math.ceil(Math.max(W, L)), grid = new THREE.GridHelper(size, size * 2, 0x0c5a63, 0x9fb0b3);
    grid.position.y = 0.004;
    g.add(grid);
  });

  renderInnerWalls();
}

let itemsGroup = null;
const findItem = id => sceneState.items.find(it => it.id === id) || sceneState.innerWalls.find(w => w.id === id);
// The catalogue entry of an item, with the size this one really has
function catalogueDef(it) {
  const def = Furniture.ITEMS[it.t];
  if (!def) return null;
  const size = Furniture.sizeOf(it);
  return size === def.size ? def : { ...def, size };
}
const itemDef = it => catalogueDef(it) || (it.len ? { name: 'Inner wall', group: 'Walls', mount: 'inner', price: listed('wall', 'inner') * it.len, size: [it.len, WALL_THICK, sceneState.room.height] } : null) || { name: it.name || '3D file', group: 'My files', price: 0, size: [1, 1, 1.2] };
const itemNode = id => [itemsGroup, partGroup('inner')].filter(Boolean).flatMap(g => g.children).find(o => o.userData.itemId === id);

const _blobMaterial = (() => {
  let mat;
  return () => {
    if (mat) return mat;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 10, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.6, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
    return mat;
  };
})();
const _blobGeometry = new THREE.PlaneGeometry(1, 1);

// Soft shadow where something touches the floor
function contactShadow(w, d) {
  const m = new THREE.Mesh(_blobGeometry, _blobMaterial());
  m.rotation.x = -Math.PI / 2;
  m.scale.set(w * 1.25, d * 1.25, 1);
  m.position.y = 0.018;
  m.raycast = () => {};
  return m;
}

// Things put on a stage or a dance floor stand on top of it
const inRect = (o, x, z) => Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2;
function groundUnder(it) {
  const { family } = itemDef(it), { stage } = sceneState;
  if (it.len || family === 'stage') return 0;
  let y = isHall() && partShown(sceneState, 'stage') && inRect({ x: 0, z: stage.position.z, w: stage.width, d: stage.depth }, it.x, it.z) ? stage.height : 0;
  sceneState.items.forEach(o => { const d = itemDef(o); if (o.id !== it.id && (d.family === 'stage' || (d.family === 'floor' && family !== 'floor')) && inRect({ x: o.x, z: o.z, ...footprint(o) }, it.x, it.z)) y = Math.max(y, d.size[2]); });
  return y;
}
// A stage, mandap, gate or truss that has this item wholly on or inside it
const HOLDERS = { stage: 3, gate: 2, lighting: 2, mandap: 1 }; // the higher one holds the lower
function holderOf(it, others = sceneState.items) {
  const f = footprint(it), mine = HOLDERS[itemDef(it).family] || 0, holds = (o, w, d) => Math.abs(it.x - o.x) + f.w / 2 <= w / 2 + 0.03 && Math.abs(it.z - o.z) + f.d / 2 <= d / 2 + 0.03;
  const item = others.find(o => { const { family, mount } = itemDef(o); if (o.id === it.id || mount || !((HOLDERS[family] || 0) > mine)) return false; const g = footprint(o); return holds(o, g.w, g.d); });
  if (item) return item;
  const { stage } = sceneState;
  return isHall() && mine < 3 && partShown(sceneState, 'stage') && holds({ x: 0, z: stage.position.z }, stage.width, stage.depth) ? { name: 'the stage' } : null;
}

function placeNode(node, it) {
  const H = sceneState.room.height, def = itemDef(it);
  if (def.mount === 'wall') {
    const wall = roomWalls().find(w => w.id === it.wall), [x, z] = wallPoint(wall, it.u, 0.004);
    node.position.set(x, it.y, z);
    node.rotation.y = WALL_TURN[wall.face] * Math.PI / 180;
  } else {
    node.position.set(it.x, def.mount === 'ceiling' ? H : groundUnder(it), it.z);
    node.rotation.y = it.r * Math.PI / 180;
  }
}

let _itemsKey = '';
function renderItems() {
  const key = JSON.stringify([sceneState.items, sceneState.room.width, sceneState.room.length, sceneState.room.height, sceneState.room.notch, sceneState.items.map(it => it.t === 'file' && !!Assets.get(it.asset))]);
  if (itemsGroup && key === _itemsKey) return;
  _itemsKey = key;
  if (itemsGroup) scene.remove(itemsGroup);
  itemsGroup = new THREE.Group();
  sceneState.items.forEach(it => {
    const def = itemDef(it), node = new THREE.Group();
    const file = it.t === 'file' ? Assets.get(it.asset) : null;
    if (it.t !== 'file') node.add(Furniture.model(it));
    else if (file) node.add(file.clone());
    else node.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8).translate(0, 0.4, 0), new THREE.MeshStandardMaterial({ color: 0xc7d2d4 })));
    if (!def.mount && !def.flat) node.add(contactShadow(def.size[0], def.size[1]));
    node.userData.itemId = it.id;
    placeNode(node, it);
    vpTagObject(node, it.id, 'item', { name: def.name });
    itemsGroup.add(node);
  });
  scene.add(itemsGroup);
  finalizeMaterials(itemsGroup);
  renderer.shadowMap.needsUpdate = true;
  updateSelectionBox();
}

// After any change to items: redraw them, the bill, the lists, and save
function itemsChanged() {
  renderItems();
  if (!isHall()) renderInnerWalls();
  syncControls();
  updateUIStats();
  changed();
  invalidate();
}

// Wall items on the near side and ceiling items under the camera would float in
// front of the view, so they hide the way the wall they hang on does.
function hideNearSide() {
  cutInnerWalls();
  const c = camera.position, H = sceneState.room.height, show = sceneState.view, facing = new Set(roomWalls().filter(w => inFrontOf(w, c)).map(w => w.id));
  if (wallsGroup) wallsGroup.traverse(o => { if (o.userData.wallId) o.visible = facing.has(o.userData.wallId); });
  if (!itemsGroup) return;
  sceneState.items.forEach((it, i) => {
    const node = itemsGroup.children[i], mount = itemDef(it).mount;
    if (!node) return;
    if (mount === 'wall') node.visible = show.walls && facing.has(it.wall);
    else if (mount === 'ceiling') node.visible = show.ceiling && c.y < H + 3;
  });
}

// ============================================================================
// THE SHAPE OF THE ROOM: a rectangle, or an L with one corner cut away (room.notch)
// ============================================================================
const WALL_TURN = { n: 0, w: 90, e: -90, s: 180 }, WALL_THICK = 0.12, MAX_INNER_WALLS = 12;

function cleanNotch(room, n) {
  if (!n || !['ne', 'nw', 'se', 'sw'].includes(n.corner)) return null;
  const side = (v, full) => +clamp(Number.isFinite(v) ? v : full * 0.4, Math.min(0.6, full * 0.7), full * 0.7).toFixed(2);
  return { corner: n.corner, w: side(n.w, room.width), l: side(n.l, room.length) };
}

// The rectangle that is cut away. Its two walls meet at x, z; sx and sz point to its corner.
function notchBox(room = sceneState.room) {
  const n = room.notch;
  if (!n) return null;
  const sx = n.corner[1] === 'e' ? 1 : -1, sz = n.corner[0] === 's' ? 1 : -1, W = room.width / 2, L = room.length / 2;
  return { sx, sz, x: sx * (W - n.w), z: sz * (L - n.l), box: { x: sx * (W - n.w / 2), z: sz * (L - n.l / 2), w: n.w, d: n.l } };
}

// All walls seen from inside. face: which plain wall it looks like; at: the line it
// stands on; from, to: its ends along x or z. 'a' and 'b' are the walls of the cut.
function roomWalls(room = sceneState.room) {
  const X = room.width / 2, Z = room.length / 2, cut = notchBox(room);
  const walls = [{ id: 'n', face: 'n', at: -Z, from: -X, to: X }, { id: 'w', face: 'w', at: -X, from: -Z, to: Z }, { id: 'e', face: 'e', at: X, from: -Z, to: Z }, { id: 's', face: 's', at: Z, from: -X, to: X }];
  if (!cut) return walls;
  const [ns, ew] = room.notch.corner;
  walls.find(w => w.id === ns)[cut.sx > 0 ? 'to' : 'from'] = cut.x;
  walls.find(w => w.id === ew)[cut.sz > 0 ? 'to' : 'from'] = cut.z;
  walls.push({ id: 'a', face: ns, at: cut.z, from: Math.min(cut.x, cut.sx * X), to: Math.max(cut.x, cut.sx * X) }, { id: 'b', face: ew, at: cut.x, from: Math.min(cut.z, cut.sz * Z), to: Math.max(cut.z, cut.sz * Z) });
  return walls;
}
// The floor point at u along a wall, moved `out` metres into the room
const wallPoint = (w, u, out = 0) => ({ n: [u, w.at + out], s: [u, w.at - out], w: [w.at + out, u], e: [w.at - out, u] })[w.face];
const inFrontOf = (w, p) => ({ n: p.z > w.at, s: p.z < w.at, w: p.x > w.at, e: p.x < w.at })[w.face];

function insideRoom(x, z, margin = 0) {
  const { width: W, length: L } = sceneState.room, cut = notchBox();
  if (Math.abs(x) > W / 2 - margin || Math.abs(z) > L / 2 - margin) return false;
  return !cut || (x - cut.x) * cut.sx <= -margin || (z - cut.z) * cut.sz <= -margin;
}

// The middle of the bigger arm: always inside, also when most of the room is cut away
function roomMiddle(room = sceneState.room) {
  const cut = notchBox(room), n = room.notch;
  if (!cut) return { x: 0, z: 0 };
  return (room.width - n.w) * room.length > (room.length - n.l) * room.width ? { x: -cut.sx * n.w / 2, z: 0 } : { x: 0, z: -cut.sz * n.l / 2 };
}

// Floor rectangles of one inner wall: one, or one on each side of its doorway
function innerWallPieces(w) {
  const h = w.len / 2, ends = w.door ? [[-h, w.door.at - w.door.w / 2], [w.door.at + w.door.w / 2, h]] : [[-h, h]];
  // Turned by 90 degrees, the wall's own right-hand side points to -z
  return ends.filter(([a, b]) => b - a > 0.02).map(([a, b]) => (w.r ? { x: w.x, z: w.z - (a + b) / 2, w: WALL_THICK, d: b - a } : { x: w.x + (a + b) / 2, z: w.z, w: b - a, d: WALL_THICK }));
}

// What stands in the way besides furniture: inner walls and the cut-away corner
function wallObstacles() {
  const cut = notchBox();
  return [...sceneState.innerWalls.flatMap(innerWallPieces).map(p => ({ ...p, name: 'an inner wall' })), ...(cut ? [{ ...cut.box, name: 'the cut-away corner' }] : [])];
}

// Moves a floor item to the nearest wall face, if one is closer than 15 cm
function snapToWalls(it) {
  const f = footprint(it), near = wallGaps(it).filter(g => g.gap < 0.15);
  ['x', 'z'].forEach(axis => {
    const g = near.filter(n => n.axis === axis).sort((a, b) => a.gap - b.gap)[0];
    if (g) it[axis] = g.at + g.dir * (axis === 'x' ? f.w : f.d) / 2;
  });
}

// Free space between a floor item and each wall it stands in front of
function wallGaps(it) {
  const f = footprint(it), faces = roomWalls();
  if (!it.len) sceneState.innerWalls.flatMap(innerWallPieces).forEach(p => (p.w > p.d
    ? faces.push({ face: 'n', at: p.z + p.d / 2, from: p.x - p.w / 2, to: p.x + p.w / 2 }, { face: 's', at: p.z - p.d / 2, from: p.x - p.w / 2, to: p.x + p.w / 2 })
    : faces.push({ face: 'w', at: p.x + p.w / 2, from: p.z - p.d / 2, to: p.z + p.d / 2 }, { face: 'e', at: p.x - p.w / 2, from: p.z - p.d / 2, to: p.z + p.d / 2 })));
  return faces.map(w => {
    const axis = 'ns'.includes(w.face) ? 'z' : 'x', dir = 'nw'.includes(w.face) ? 1 : -1, [mid, half, deep] = axis === 'z' ? [it.x, f.w / 2, f.d / 2] : [it.z, f.d / 2, f.w / 2];
    return { axis, dir, at: w.at, gap: (it[axis] - w.at) * dir - deep, beside: mid + half > w.from + 0.01 && mid - half < w.to - 0.01 };
  }).filter(g => g.beside && g.gap > -0.05);
}

// ============================================================================
// WHERE THINGS FIT
// ============================================================================
function footprint(it) {
  const def = itemDef(it), a = (it.r || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { w: def.size[0] * c + def.size[1] * s, d: def.size[0] * s + def.size[1] * c };
}

const keepInside = it => fitInside(it, sceneState.room);
function fitInside(it, room) {
  const { width: W, length: L, height: H } = room;
  if (it.len) {
    it.len = clamp(it.len, 0.5, it.r ? L : W);
    const d = it.door, w = d && clamp(Number.isFinite(d.w) ? d.w : 0.9, 0.6, it.len - 0.2), far = d && (it.len - w) / 2 - 0.1;
    it.door = d && it.len >= 1 ? { at: clamp(Number.isFinite(d.at) ? d.at : 0, -far, far), w } : null;
  }
  const def = itemDef(it);
  if (def.mount === 'wall') {
    const walls = roomWalls(room), wall = walls.find(w => w.id === it.wall) || walls[0], half = Math.min(def.size[0], wall.to - wall.from) / 2;
    it.wall = wall.id;
    it.u = clamp(it.u, wall.from + half, wall.to - half);
    it.y = clamp(it.y, 0, Math.max(0, H - def.size[2]));
  } else {
    const f = footprint(it), hw = Math.max(0, W / 2 - f.w / 2), hd = Math.max(0, L / 2 - f.d / 2);
    it.x = clamp(it.x, -hw, hw);
    it.z = clamp(it.z, -hd, hd);
    const cut = notchBox(room);
    if (cut && overlaps({ x: it.x, z: it.z, ...f }, cut.box, 1e-6)) {
      // Out of the cut corner by the shorter way that has room for it
      const x = cut.x - cut.sx * f.w / 2, z = cut.z - cut.sz * f.d / 2, fitsX = Math.abs(x) <= hw + 1e-6, fitsZ = Math.abs(z) <= hd + 1e-6;
      if (fitsX && (!fitsZ || Math.abs(x - it.x) <= Math.abs(z - it.z))) it.x = x; else if (fitsZ) it.z = z;
    }
  }
  return it;
}

const layer = it => { const d = itemDef(it); return d.mount || (d.flat ? 'rug' : 'floor'); };

// Something one person sits on and pushes under a table
const isChair = t => { const { family } = Furniture.ITEMS[t] || {}; return family ? family === 'chair' && !/bench/.test(t) : /(?<!arm)chair|stool|pouf/.test(t); };

// Rectangles taken by the fixed parts of the hall
function hallObstacles() {
  if (!isHall()) return [];
  const { stage, tables, room, buffetTable, walkway } = sceneState, out = [];
  if (partShown(sceneState, 'stage')) out.push({ x: 0, z: stage.position.z, w: stage.width, d: stage.depth + 1.6, name: 'the stage' });
  if (partShown(sceneState, 'aisle')) out.push({ x: 0, z: walkway.position.z, w: walkway.width, d: walkway.length, name: 'the aisle' });
  const r = tableReach() * 2;
  tables.positions.forEach(p => out.push({ x: p.x, z: p.z, w: r, d: r, name: 'a dining table' }));
  if (buffetTable && buffetTable.hasBuffet) out.push({ x: -room.width / 2 + 0.9, z: -2, w: 1.3, d: 4.2, name: 'the buffet' });
  return out;
}

const overlaps = (a, b, gap = 0.03) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - gap && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - gap;

// A window or door on a wall shorter than itself
const tooWide = it => { const w = roomWalls().find(o => o.id === it.wall); return !!w && itemDef(it).size[0] > w.to - w.from + 0.01; };

// A name inside a sentence: 'side table', but 'TV unit with TV'
const inText = name => name.split(' ').map(w => (/^[A-Z]{2}|^[A-Z]$/.test(w) ? w : w.toLowerCase())).join(' ');

// The name of the first thing this item runs into, or null
function clashOf(it, others = sceneState.items) {
  const kind = layer(it), def = itemDef(it);
  if (kind === 'rug') return null;
  if (kind === 'inner') {
    const pieces = innerWallPieces(it), hit = others.find(o => !['rug', 'wall', 'inner'].includes(layer(o)) && pieces.some(p => overlaps(p, { x: o.x, z: o.z, ...footprint(o) })));
    if (hit) return inText(itemDef(hit).name);
    // Walls may cross, but not lie inside each other
    return sceneState.innerWalls.some(o => o.id !== it.id && o.r === it.r && innerWallPieces(o).some(p => pieces.some(q => overlaps(p, q, 0)))) ? 'an inner wall' : null;
  }
  if (kind === 'wall') {
    if (tooWide(it)) return 'the end of the wall';
    const hit = others.find(o => o.id !== it.id && layer(o) === 'wall' && o.wall === it.wall && Math.abs(o.u - it.u) < (itemDef(o).size[0] + def.size[0]) / 2 - 0.02 && o.y < it.y + def.size[2] && it.y < o.y + itemDef(o).size[2]);
    return hit ? inText(itemDef(hit).name) : null;
  }
  const mine = { x: it.x, z: it.z, ...footprint(it) };
  // Chairs, not armchairs, are allowed to tuck under tables and desks
  const tucks = (a, b) => (isChair(a.t) && (itemDef(b).group === 'Tables' || itemDef(b).family === 'table')) || (a.t === 'office_chair' && b.t === 'reception');
  const held = (a, b) => HOLDERS[itemDef(b).family] && holderOf(a, [b]) === b;
  const hit = others.find(o => o.id !== it.id && layer(o) === kind && !tucks(it, o) && !tucks(o, it) && overlaps(mine, { x: o.x, z: o.z, ...footprint(o) }) && !held(it, o) && !held(o, it));
  if (hit) return inText(itemDef(hit).name);
  const fixed = [...(kind === 'floor' ? hallObstacles() : []), ...wallObstacles()].find(o => overlaps(mine, o) && !(o.name === 'the stage' && (holderOf(it, []) || {}).name === o.name));
  return fixed ? fixed.name : null;
}

// A new thing is not put on a stage or into a mandap by itself; the user may drag it there
const isFree = it => !clashOf(it) && !(layer(it) === 'floor' && holderOf(it));

// Free floor in front of a thing to use it, in metres: cupboard doors open, a person stands there
const USE_ROOM = { kitchen: 0.75, fridge: 0.6, toilet: 0.4, basin: 0.4, shower: 0.35, bookshelf: 0.5, file_cabinet: 0.55, dresser: 0.5, sideboard: 0.5, mandir: 0.5 };
const DOOR_ROOM = 0.9;
// The floor an item needs free: where a door swings and people come in, or the front of a cupboard
function useBox(it) {
  if (it.t === 'file' || it.len) return null;
  const def = itemDef(it), [w, d] = def.size;
  if (/^door/.test(it.t)) {
    const wall = roomWalls().find(o => o.id === it.wall);
    if (!wall) return null;
    const [x, z] = wallPoint(wall, it.u, DOOR_ROOM / 2), flat = 'ns'.includes(wall.face);
    return { x, z, w: flat ? w : DOOR_ROOM, d: flat ? DOOR_ROOM : w };
  }
  const deep = def.family === 'wardrobe' ? 0.65 : USE_ROOM[it.t];
  if (!deep || layer(it) !== 'floor') return null;
  const a = (it.r || 0) * Math.PI / 180, far = d / 2 + deep / 2, s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
  return { x: it.x + Math.sin(a) * far, z: it.z + Math.cos(a) * far, w: w * c + deep * s, d: w * s + deep * c };
}
// Light things are pushed aside with one hand
const inWay = it => it.t !== 'file' && layer(it) === 'floor' && !/^pouf/.test(it.t);
// What cannot be used any more with this item here: the name of the door or cupboard, or null.
// A door is asked about before a cupboard, as nobody gets in without it.
function stopsUse(it, others = sceneState.items) {
  const list = others.filter(o => o.id !== it.id && o.t !== 'file'), box = o => ({ x: o.x, z: o.z, ...footprint(o) });
  const mine = useBox(it), hits = inWay(it) ? list.filter(o => { const use = useBox(o); return use && overlaps(use, box(it)); }) : [];
  const first = hits.find(o => /^door/.test(o.t)) || hits[0];
  if (first) return inText(itemDef(first).name);
  if (!mine) return null;
  const { width: W, length: L } = sceneState.room, out = Math.abs(mine.x) + mine.w / 2 > W / 2 + 0.03 || Math.abs(mine.z) + mine.d / 2 > L / 2 + 0.03;
  return out || wallObstacles().some(o => overlaps(mine, o)) || list.some(o => inWay(o) && overlaps(mine, box(o))) ? inText(itemDef(it).name) : null;
}

// Cupboards, beds and plants belong with their back to a wall, clear of doors and
// windows; plants and lamps look for a corner first.
function spotByWall(it, corner) {
  const def = itemDef(it), [w, d, h] = def.size, c = camera.position;
  const walls = roomWalls().sort((a, b) => nearSide(a.face, c) - nearSide(b.face, c));
  const steps = [];
  walls.forEach(wall => {
    const mid = (wall.from + wall.to) / 2, edge = (wall.to - wall.from) / 2 - w / 2 - 0.05;
    for (let k = 0; k <= edge; k += 0.2) steps.push([mid + (corner ? edge - k : k), wall], [mid + (corner ? k - edge : -k), wall]);
  });
  // First where every door and cupboard still opens; only in a very full room anywhere that is free
  for (const strict of [true, false]) for (const [u, wall] of steps) {
    const at = wallPoint(wall, u, d / 2 + 0.05);
    const spot = { x: +at[0].toFixed(2), z: +at[1].toFixed(2), r: (WALL_TURN[wall.face] + 360) % 360 };
    const blocks = sceneState.items.some(o => o.wall === wall.id && Math.abs(o.u - u) < (itemDef(o).size[0] + w) / 2 && (o.t === 'door' || h > o.y + 0.05));
    if (!blocks && isFree({ ...it, ...spot }) && !(strict && stopsUse({ ...it, ...spot }))) return spot;
  }
  return null;
}
const nearSide = (wall, c) => (({ n: c.z < 0, s: c.z > 0, w: c.x < 0, e: c.x > 0 })[wall] ? 1 : 0);

// Nearest free place to where the user is looking
function findSpot(it) {
  const { width: W, length: L } = sceneState.room, def = itemDef(it);
  if (def.mount === 'wall') {
    const c = camera.position, far = Math.abs(c.z / L) >= Math.abs(c.x / W) ? (c.z > 0 ? 'n' : 's') : (c.x > 0 ? 'w' : 'e');
    for (const { id: wall, from, to } of roomWalls().sort((a, b) => (b.id === far) - (a.id === far))) {
      const mid = (from + to) / 2, len = to - from;
      for (let d = 0; d <= len / 2; d += 0.1) for (const u of [mid + d, mid - d]) {
        const t = { ...it, wall, u };
        if (d + def.size[0] / 2 <= len / 2 && !clashOf(t)) return Object.assign(it, { wall, u: +u.toFixed(2) });
      }
    }
    return keepInside(it);
  }
  if (!isHall() && (['Storage', 'Beds'].includes(def.group) || ['tv', 'bed', 'wardrobe', 'backdrop'].includes(def.family) || /^(plant|mandir|tv_|dressing|floor_lamp)/.test(it.t))) {
    const spot = spotByWall(it, /^(plant|floor_lamp)/.test(it.t));
    if (spot) return Object.assign(it, spot);
  }
  const cx = clamp(controls.target.x, -W / 2, W / 2), cz = clamp(controls.target.z, -L / 2, L / 2);
  for (const strict of [true, false]) for (let r = 0; r < Math.max(W, L); r += 0.25) {
    const n = Math.max(1, Math.round(r * 10));
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, t = keepInside({ ...it, x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
      if (isFree(t) && !(strict && !isHall() && stopsUse(t))) return Object.assign(it, { x: +t.x.toFixed(2), z: +t.z.toFixed(2) });
    }
  }
  return keepInside(it);
}

// ============================================================================
// ITEMS: add, select, move, turn, copy, delete
// ============================================================================
let selectedId = null, selectionBox = null;

function addItem(type, over = {}) {
  if (sceneState.items.length >= 300) { showGlobalToast('Room is full', 'A design can hold 300 added items.'); return null; }
  if (isOff(type)) { showGlobalToast('Not on offer', `${Furniture.ITEMS[type].name} is switched off in the company’s list.`); return null; }
  const it = findSpot(makeItem(type, over));
  sceneState.items.push(it);
  return it;
}

function addAndSelect(type, over) {
  const it = addItem(type, over);
  if (!it) return;
  itemsChanged();
  selectItem(it.id);
  const clash = clashOf(it);
  if (clash) showGlobalToast('No free space', `${itemDef(it).name} was added but overlaps ${clash}.`);
  else { const stops = !isHall() && stopsUse(it); if (stops) showGlobalToast('Little space', `${itemDef(it).name} was added, but now there is not enough room to open or use the ${stops}.`); }
}

function updateSelectionBox(bad = false) {
  if (selectionBox) { scene.remove(selectionBox); selectionBox.geometry.dispose(); selectionBox.material.dispose(); selectionBox = null; }
  const node = selectedId && itemNode(selectedId);
  if (typeof ItemTools !== 'undefined') ItemTools.track();
  if (!node) return;
  // Measured as if it were not turned, then turned with it, so the frame fits a turned item too
  const turn = node.rotation.y, size = new THREE.Vector3(), middle = new THREE.Vector3();
  node.rotation.y = 0;
  node.updateWorldMatrix(true, true);
  const box = solidBox(node.children[0]);
  node.rotation.y = turn;
  node.updateWorldMatrix(true, true);
  box.getSize(size); box.getCenter(middle);
  const shape = new THREE.BoxGeometry(size.x, size.y, size.z);
  selectionBox = new THREE.LineSegments(new THREE.EdgesGeometry(shape), new THREE.LineBasicMaterial({ color: bad ? 0xff4b3a : 0x0fa3b1 }));
  shape.dispose();
  selectionBox.position.copy(middle).sub(node.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(node.position);
  selectionBox.rotation.y = turn;
  selectionBox.raycast = () => {};
  selectionBox.material.depthTest = false;
  _linearMaterials.add(selectionBox.material);
  scene.add(selectionBox);
  invalidate();
}

function selectItem(id) {
  selectedId = id;
  if (typeof WallTools !== 'undefined') WallTools.close();
  const it = id && findItem(id), bar = $('item-bar');
  bar.classList.toggle('hidden', !it);
  updateSelectionBox();
  invalidate();
  if (!it) { syncItemList(); return; }
  if (!$('add-drawer').classList.contains('hidden') || $('item-bar').contains(document.activeElement)) { /* keep the catalogue open */ } else openDrawer(null);
  const def = itemDef(it);
  $('item-bar-name').toggleAttribute('data-no-translate', it.t === 'file');
  $('item-bar-name').textContent = def.name;
  $('item-bar-price').textContent = it.len ? formatRate(def.price) : def.price ? formatRate(itemPrice(it)) : '';
  if (typeof ItemTools !== 'undefined') ItemTools.show(it);
  $('item-bar-lock').setAttribute('aria-pressed', String(!!it.locked));
  showItemNote(it);
  syncItemList();
}

function showItemNote(it) {
  const def = itemDef(it), clash = clashOf(it);
  const gaps = def.mount === 'wall' ? [] : wallGaps(it).map(g => g.gap), near = def.mount === 'wall' ? null : Math.max(0, Math.min(...gaps));
  $('item-bar-note').textContent = clash ? `Overlaps ${clash}` : it.locked ? 'Locked in place' : near == null ? 'Drag to slide along the walls' : !gaps.length ? 'Too big for this room' : near < 0.02 ? 'Against the wall' : `${showLength(near)} from the nearest wall`;
  $('item-bar-note').classList.toggle('over', !!clash);
}

function editItem(id, fn) {
  const it = findItem(id);
  if (!it) return;
  fn(it);
  keepInside(it);
  itemsChanged();
  selectItem(id);
}

function deleteItem(id) {
  const it = findItem(id);
  if (!it) return;
  sceneState.items = sceneState.items.filter(o => o !== it);
  sceneState.innerWalls = sceneState.innerWalls.filter(o => o !== it);
  if (selectedId === id) selectItem(null);
  itemsChanged();
  showUndoToast(`${itemDef(it).name} removed`);
}

function duplicateItem(id) {
  const it = findItem(id);
  if (!it) return;
  if (it.len && innerWallsFull()) return;
  const copy = findSpot({ ...JSON.parse(JSON.stringify(it)), id: newId(), locked: undefined });
  delete copy.locked;
  (it.len ? sceneState.innerWalls : sceneState.items).push(copy);
  itemsChanged();
  selectItem(copy.id);
}

const ITEM_ACTIONS = {
  // Right is with the clock, seen from above
  left: id => ItemTools.apply(id, { turn: 15 }),
  right: id => ItemTools.apply(id, { turn: -15 }),
  copy: duplicateItem,
  lock: id => editItem(id, it => { if (it.locked) delete it.locked; else it.locked = true; }),
  delete: deleteItem,
  close: () => selectItem(null)
};

function showUndoToast(text) {
  const toast = $('ai-action-toast');
  $('toast-message').textContent = text;
  $('toast-undo').classList.remove('hidden');
  toast.classList.remove('hidden');
  clearTimeout(showUndoToast.timer);
  showUndoToast.timer = setTimeout(() => { toast.classList.add('hidden'); $('toast-undo').classList.add('hidden'); }, 6000);
}

// ------------------------------------------------------------------ dragging
// With a mouse, any item (and any hall table) can be dragged straight away. On a
// touch screen it must be selected first, so a swipe still turns the camera.
function setupDragging() {
  const canvas = renderer.domElement, ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), point = new THREE.Vector3();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let drag = null, fingers = 0;

  const aim = e => {
    const r = canvas.getBoundingClientRect();
    mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(mouse, camera);
  };
  const plane = h => { floor.constant = -h; return ray.ray.intersectPlane(floor, point); };

  // capture: runs before the camera controls see the press
  canvas.parentElement.addEventListener('pointerdown', e => {
    fingers++;
    if (e.button !== 0 || fingers > 1 || handOn()) { cancel(); return; }
    stopGlide();
    aim(e);
    const hit = firstVisibleHit(ray);
    if (!hit) return;
    let node = hit.object;
    while (node && !node.userData.itemId && node.userData.tableIndex === undefined) node = node.parent;
    if (!node) return;
    const it = node.userData.itemId && findItem(node.userData.itemId);
    if (it ? (it.locked || (e.pointerType === 'touch' && selectedId !== it.id)) : e.pointerType === 'touch') return;
    const height = it && layer(it) === 'ceiling' ? sceneState.room.height : hit.point.y;
    const start = plane(height);
    drag = { node, it, height, sx: e.clientX, sy: e.clientY, moved: false, dx: start ? node.position.x - start.x : 0, dz: start ? node.position.z - start.z : 0, dy: it && it.y !== undefined ? it.y - hit.point.y : 0 };
    controls.enabled = false;
  }, true);

  window.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
    if (!drag.moved && drag.it && selectedId !== drag.it.id) selectItem(drag.it.id);
    drag.moved = true;
    aim(e);
    const { it, node } = drag, snap = v => Math.round(v * 20) / 20;
    if (it && layer(it) === 'wall') { moveOnWall(it, ray.ray, drag); placeNode(node, it); } else {
      const p = plane(drag.height);
      if (!p) return;
      const { width: W, length: L } = sceneState.room;
      if (it) {
        it.x = snap(p.x + drag.dx); it.z = snap(p.z + drag.dz);
        keepInside(it);
        snapToWalls(it);
        keepInside(it);
        placeNode(node, it);
      } else {
        const r = tableReach();
        node.position.x = clamp(snap(p.x + drag.dx), -W / 2 + r, W / 2 - r);
        node.position.z = clamp(snap(p.z + drag.dz), -L / 2 + r, L / 2 - r);
      }
    }
    if (it) { updateSelectionBox(!!clashOf(it)); showItemNote(it); }
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  });

  function cancel() {
    if (!drag) return;
    const done = drag;
    drag = null;
    setTimeout(() => { controls.enabled = true; }, 0);
    if (!done.moved) return;
    _suppressPick = Date.now();
    if (done.it) itemsChanged();
    else { Object.assign(sceneState.tables.positions[done.node.userData.tableIndex], { x: done.node.position.x, z: done.node.position.z }); refreshScene(); }
  }
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, () => { fingers = Math.max(0, fingers - 1); cancel(); }));
}
let _suppressPick = 0;

// Slide along whichever inside wall the pointer is over
function moveOnWall(it, ray, drag) {
  let best = null;
  roomWalls().forEach(({ id: wall, face, at, from, to }) => {
    const axis = 'ns'.includes(face) ? 'z' : 'x', inward = 'nw'.includes(face) ? 1 : -1, dir = ray.direction[axis];
    if (dir * inward >= 0) return; // the wall faces away
    const t = (at - ray.origin[axis]) / dir;
    if (t <= 0) return;
    const p = ray.origin.clone().addScaledVector(ray.direction, t), u = axis === 'z' ? p.x : p.z;
    const off = Math.max(0, from - u, u - to);
    if (!best || off < best.off || (off === best.off && t < best.t)) best = { wall, u, y: p.y, off, t };
  });
  if (!best) return;
  const snap = v => Math.round(v * 20) / 20;
  Object.assign(it, { wall: best.wall, u: snap(best.u), y: itemDef(it).y === 0 ? 0 : snap(best.y + drag.dy) });
  keepInside(it);
}

function firstVisibleHit(ray) {
  const meshes = [];
  scene.traverseVisible(o => { if (o.isMesh && o !== _vpIndicatorMesh) meshes.push(o); });
  return ray.intersectObjects(meshes, false)[0];
}

// ============================================================================
// LENGTHS IN METRES OR FEET
// ============================================================================
let lengthUnit = store(() => localStorage.getItem('studio:unit'), null) === 'm' ? 'm' : 'ft';
const FT = 0.3048;
const showLength = m => (lengthUnit === 'ft' ? `${(m / FT).toFixed(m / FT < 10 ? 1 : 0)} ft` : `${m.toFixed(m < 10 ? 2 : 1)} m`);

function resizeRoom(size, quiet) {
  const limits = roomType().limits, hit = [], { width: oldW, length: oldL, notch } = sceneState.room;
  Object.entries(size).forEach(([k, v]) => {
    if (!Number.isFinite(v)) return;
    const to = clamp(v, limits[k][0], limits[k][1]);
    if (Math.abs(to - v) > 0.01) hit.push(`${k} is kept between ${showLength(limits[k][0])} and ${showLength(limits[k][1])}`);
    sceneState.room[k] = +to.toFixed(2);
  });
  if (isHall()) {
    const { room, stage, walkway } = sceneState;
    stage.width = Math.min(stage.width, room.width - 4);
    stage.position.z = +(-room.length / 2 + stage.depth / 2).toFixed(2);
    walkway.width = Math.min(walkway.width, Math.max(1.5, +(room.width * 0.13).toFixed(1)));
    walkway.length = +(room.length * 0.8).toFixed(1);
    walkway.position = { x: 0, y: 0.02, z: +(room.length * 0.05).toFixed(1) };
    stage.curtains.length = Math.min(stage.curtains.length, room.height - 1.3);
    const wanted = sceneState.tables.count;
    sceneState.tables.count = Math.min(wanted, hallCapacity());
    if (sceneState.tables.count < wanted) hit.push(`hall now fits ${sceneState.tables.count} tables, not ${wanted}`);
    ensureSpatialCoordinates(true);
  }
  if (notch) sceneState.room.notch = cleanNotch(sceneState.room, { ...notch, w: notch.w * sceneState.room.width / oldW, l: notch.l * sceneState.room.length / oldL });
  [...sceneState.items, ...sceneState.innerWalls].forEach(it => keepInside(it));
  sceneState.items.forEach(it => { if (it.wall && tooWide(it)) findSpot(it); });
  if (hit.length && !quiet) showGlobalToast('Size adjusted', `The ${hit.join('; the ')}.`);
  refreshScene();
  return hit.map(h => `the ${h}`).join('; ');
}

// ============================================================================
// INTERFACE, drawn from the room type
// ============================================================================
function buildRoomInterface() {
  const type = roomType(), hall = isHall();
  document.body.dataset.room = sceneState.roomType;
  document.querySelectorAll('[data-hall-only]').forEach(n => n.classList.toggle('hidden', !hall));
  $('ai-prompt-input').placeholder = type.hint;
  $('design-name').value = designName;

  const cams = $('camera-buttons');
  cams.innerHTML = '';
  (type.cameras || ROOM_CAMERAS).forEach(([id, label]) => cams.append(el('button', { className: 'preset-btn', text: label, 'data-cam': id, on: { click: () => setCameraView(id) } })));

  const ideas = $('room-ideas');
  ideas.innerHTML = '';
  type.ideas.forEach(([label, text]) => ideas.append(el('button', { className: 'chip', text: label, title: text, on: { click: () => processConversationalPrompt(text) } })));
  $('ai-suggestions-list').innerHTML = '';
  if (hall) renderAISuggestions(getDefaultAISuggestions());

  const locks = $('budget-locks');
  locks.innerHTML = '';
  const groups = type.locks || [...new Set(sceneState.items.map(it => itemDef(it).group))].map(g => [g, g]).concat([['flooring', 'Floor']]);
  groups.forEach(([cat, label]) => locks.append(el('button', { className: 'btn-protect-chip', 'data-cat': cat, on: { click: () => { protectedCategories[cat] = !protectedCategories[cat]; updateBudgetUI(); changed(); hideOldPlans(); } } }, icon('lock'), label)));

  document.querySelectorAll('.curr-btn').forEach(b => b.classList.toggle('active', b.dataset.currency === activeCurrency));
  $('curr-symbol-label').textContent = activeCurrency === 'INR' ? '₹' : '$';
  $('input-target-budget').value = Math.round(userTargetBudget);
  $('ai-tradeoff-box').classList.add('hidden');
  renderBudgetQuestions();
  renderQuickChips();
  if (!hall && !$('customizer-drawer').classList.contains('hidden')) openDrawer(null);
  if (document.querySelector('.b-tab-btn.active[data-hall-only]')) document.querySelector('.b-tab-btn').click();
}

// The view glides on a little after a turn. Stop it exactly where it is seen now.
function stopGlide() {
  if (!controls.enabled) return;
  const p = camera.position.clone(), t = controls.target.clone();
  controls.enableDamping = false; controls.update(); // spends what was left
  camera.position.copy(p); controls.target.copy(t);
  controls.update(); controls.enableDamping = true;
  camera.updateMatrixWorld();
}

function setCameraView(id) {
  stopGlide();
  const { width: W, length: L, height: H } = sceneState.room, d = Math.max(W, L), s = sceneState;
  const narrow = camera.aspect < 0.9 ? 2.2 : 1; // step back on a phone held upright
  const views = {
    stage: () => [[0, 2.2, s.stage.position.z + 7.5 * narrow], [0, 1.8, s.stage.position.z]],
    walkthrough: () => [[0, 2.2, L * 0.46], [0, 2, -L * 0.35]],
    meeting: () => { const t = s.tables.positions[0] || { x: 0, z: 0 }; return [[t.x + 2.1, 1.9, t.z + 2.4], [t.x, 0.75, t.z]]; },
    corner: () => (isHall() ? [[W * 0.42, H * 0.72, L * 0.42], [-W * 0.12, 1.2, -L * 0.18]] : [[W * 0.42 * narrow, H + d * 0.42 * narrow, L * 0.5 + d * 0.62 * narrow], [0, H * 0.18, 0]]),
    // From the corner of the room that sees furthest before a wall or a cupboard is in the way
    inside: () => {
      const walls = wallObstacles(), tall = walls.length ? s.items.filter(it => layer(it) === 'floor' && itemDef(it).size[2] > 1.4) : [], view = ([a, b]) => [[W * 0.4 * a, 1.6, L * 0.44 * b], [-W * 0.22 * a, 1.05, -L * 0.3 * b]];
      const clear = ([p, t]) => { let k = 0; while (k < 1 && !walls.some(o => overlaps(o, { x: p[0] + (t[0] - p[0]) * k, z: p[2] + (t[2] - p[2]) * k, w: 0.5, d: 0.5 }))) k += 0.05; return k; };
      walls.push(...tall.map(it => ({ x: it.x, z: it.z, ...footprint(it) })));
      return [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(view).filter(([p]) => insideRoom(p[0], p[2], 0.05)).sort((a, b) => clear(b) - clear(a))[0];
    },
    overview: () => (isHall() ? [[0, H * 3, L * 0.9 * narrow], [0, 2, 0]] : [[0, H + d * 0.95 * narrow, L * 0.62 * narrow], [0, 0, 0]]),
    top: () => [[0, H + Math.max(L, W / Math.min(1, camera.aspect)) * 1.25, 0.01], [0, 0, 0]]
  };
  const view = (views[id] || views.corner)();
  camera.position.set(...view[0]);
  controls.target.set(...view[1]);
  controls.update();
  document.querySelectorAll('.preset-btn').forEach(b => b.classList.toggle('active', b.dataset.cam === id));
  invalidate();
  changed();
}

// Redraw everything from sceneState
function refreshScene() {
  renderSceneFromState();
  updateUIStats();
  syncDimensionSlidersFromState();
}

// Make every control show what the scene really is
function syncControls() {
  const { room, view, stage, tables, chairs, chandeliers, lighting } = sceneState;
  const type = roomType();
  $('scene-specs-badge').textContent = type.name;
  Facts.sync();

  $('toggle-ceiling').checked = view.ceiling; $('toggle-walls').checked = view.walls; $('toggle-grid').checked = view.grid;
  if (ceilingGroup) ceilingGroup.visible = view.ceiling;
  if (wallsGroup) wallsGroup.visible = view.walls;
  if (windowsGroup) windowsGroup.visible = view.walls;
  if (gridHelper) gridHelper.visible = view.grid;
  placeLamps();
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.toggle('active', b.dataset.theme === lighting.theme));
  const mark = (sel, key, value) => document.querySelectorAll(sel).forEach(n => { const on = n.dataset[key] === value; n.classList.toggle('active', on); n.setAttribute('aria-pressed', String(on)); });
  const hex = c => `#${c.toString(16).padStart(6, '0')}`;
  mark('[data-curtain]', 'curtain', hex(stage.curtainColor)); mark('[data-cloth]', 'cloth', hex(tables.clothColor)); mark('[data-cushion]', 'cushion', hex(chairs.cushionColor));
  mark('[data-ch-style]', 'chStyle', chandeliers.style); mark('[data-chair-style]', 'chairStyle', chairs.style);
  mark('[data-wall]', 'wall', hex(room.wallColor)); mark('[data-floor]', 'floor', room.floorStyle);
  document.querySelectorAll('[data-part]').forEach(n => { n.checked = n.dataset.part === 'buffet' ? !!(sceneState.buffetTable && sceneState.buffetTable.hasBuffet) : partShown(sceneState, n.dataset.part); });
  ['width', 'length', 'height'].forEach(k => { const f = $(`room-${k}`); if (document.activeElement !== f) f.value = lengthUnit === 'ft' ? +(room[k] / FT).toFixed(1) : room[k]; });
  document.querySelectorAll('.unit-btn').forEach(b => b.classList.toggle('active', b.dataset.unit === lengthUnit));
  $('room-price-floor').checked = room.priceFloor;
  $('json-editor-area').value = JSON.stringify(sceneState, null, 2);
  syncItemList();
}

function syncItemList() {
  const box = $('item-list');
  if (!box || $('add-drawer').classList.contains('hidden')) return;
  box.innerHTML = '';
  if (!sceneState.items.length) box.append(el('p', { className: 'note', text: isHall() ? 'Nothing added yet. The stage, tables and lights are part of the hall.' : 'Nothing here yet. Add something from the list.' }));
  sceneState.items.forEach(it => {
    const def = itemDef(it), clash = clashOf(it);
    box.append(el('div', { className: `item-row${it.id === selectedId ? ' active' : ''}` },
      el('button', { className: 'item-row-main', on: { click: () => selectItem(it.id) } }, el('span', { text: def.name, ...(it.t === 'file' && { 'data-no-translate': '' }) }), clash ? el('span', { className: 'note over', text: `Overlaps ${clash}` }) : el('span', { className: 'note', text: it.t === 'file' ? 'Your file' : formatRate(itemPrice(it)) })),
      el('button', { className: 'btn-close', 'aria-label': `Remove ${def.name}`, on: { click: () => deleteItem(it.id) } }, icon('trash'))));
  });
  $('item-list-count').textContent = String(sceneState.items.length);
}

// ------------------------------------------------------------- add drawer
const _thumbs = new Map();
let _thumbWatcher = null;
function itemThumb(node) {
  const { type } = node.dataset;
  if (!_thumbs.has(type)) {
    const p = vpCreatePreview('item', { item: type });
    // Pictures are kept, so wait for the photo textures this model needs
    if (Surfaces.busy()) { disposeTree(p.scene); Surfaces.whenReady(() => { if (node.isConnected) itemThumb(node); }); return; }
    p.mesh.rotation.y = 0.55;
    _vpPreviewRenderer.render(p.scene, p.camera);
    _thumbs.set(type, _vpPreviewRenderer.domElement.toDataURL());
    disposeTree(p.scene);
  }
  node.style.backgroundImage = `url(${_thumbs.get(type)})`;
}

function renderCatalogue() {
  const grid = $('add-grid'), query = plainHindi($('add-search').value.trim().toLowerCase()), group = grid.dataset.group || '';
  grid.innerHTML = '';
  if (_thumbWatcher) _thumbWatcher.disconnect();
  _thumbWatcher = new IntersectionObserver(entries => entries.filter(e => e.isIntersecting).forEach(e => {
    _thumbWatcher.unobserve(e.target);
    itemThumb(e.target);
  }), { root: $('add-drawer').querySelector('.drawer-body'), rootMargin: '150px' });
  const words = query.split(/\s+/).filter(Boolean);
  Object.entries(Furniture.ITEMS).filter(([t, d]) => !isOff(t) && (!group || d.group === group || query) && words.every(w => [w, toLatin(w)].some(t => `${d.name} ${d.group} ${d.variant || ''} ${d.words.join(' ')} ${d.hindi}`.toLowerCase().includes(t)))).forEach(([type, d]) => {
    const thumb = el('span', { className: 'card-thumb', 'data-type': type });
    grid.append(el('button', { className: 'style-card', title: `Add ${d.name.toLowerCase()}`, on: { click: () => addAndSelect(type) } }, thumb, el('strong', { text: d.name }), el('span', { className: 'note', text: formatRate(itemPrice(type)) })));
    _thumbWatcher.observe(thumb);
  });
  if (!grid.children.length) grid.append(el('p', { className: 'note', text: 'No item with that name. Try “chair”, “light” or “almirah”.' }));
}

function renderGroups() {
  const row = $('add-groups'), grid = $('add-grid');
  row.innerHTML = '';
  ['', ...new Set(Object.entries(Furniture.ITEMS).filter(([t]) => !isOff(t)).map(([, d]) => d.group))].forEach(g => row.append(el('button', { className: `b-chip${(grid.dataset.group || '') === g ? ' active' : ''}`, text: g || 'All', on: { click: () => { grid.dataset.group = g; $('add-search').value = ''; renderGroups(); renderCatalogue(); } } })));
}

function openAddDrawer(tab = 'catalogue') {
  openDrawer('add-drawer');
  document.querySelectorAll('[data-add-tab]').forEach(b => b.classList.toggle('active', b.dataset.addTab === tab));
  $('add-catalogue').classList.toggle('hidden', tab !== 'catalogue');
  $('add-list').classList.toggle('hidden', tab !== 'list');
  if (tab === 'catalogue') { renderGroups(); renderCatalogue(); }
  syncItemList();
}

// --------------------------------------------- choosing rooms and designs
function openRoomChooser() {
  const grid = $('room-cards');
  grid.innerHTML = '';
  Object.entries(ROOM_TYPES).forEach(([id, t]) => grid.append(el('button', { className: 'room-card', on: { click: () => { $('designs-modal').close(); newDesign(id); } } }, icon(`room-${id}`), el('strong', { text: t.name }), el('span', { className: 'note', text: t.note }))));
  grid.append(el('button', { className: 'room-card', on: { click: () => { $('designs-modal').close(); PlanScreen.start(); } } }, icon('home'), el('strong', { text: 'Home from a plan' }), el('span', { className: 'note', text: 'Upload a PDF or photo of the plan' })));
  const list = $('design-list'), designs = listDesigns();
  list.innerHTML = '';
  designs.forEach(d => {
    const type = ROOM_TYPES[d.state.roomType], here = d.id === designId;
    const when = new Date(d.updated).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    list.append(el('div', { className: `item-row${here ? ' active' : ''}`, 'data-design': d.id },
      el('button', { className: 'item-row-main', on: { click: () => { $('designs-modal').close(); if (!here) tryOpen(d); } } }, el('span', { text: d.name }), el('span', { className: 'note', text: `${type ? type.name : 'Room'}, ${here ? 'open now' : when}` })),
      el('button', { className: 'btn-close', title: 'Make a copy', 'aria-label': `Copy ${d.name}`, on: { click: () => { $('designs-modal').close(); tryOpen({ ...d, id: null, name: `${d.name} copy` }); } } }, icon('copy')),
      here ? null : el('button', { className: 'btn-close', title: 'Delete', 'aria-label': `Delete ${d.name}`, on: { click: () => { if (confirm(`Delete “${d.name}”? ${Account.deleteNote(d.id)}This cannot be undone.`)) { store(() => localStorage.removeItem(SAVE_KEY + d.id)); announce('deleted', { id: d.id }); openRoomChooser(); } } } }, icon('trash'))));
  });
  if (!$('designs-modal').open) $('designs-modal').showModal();
  announce('chooser');
}

function tryOpen(doc) {
  try { openDesign(doc); } catch (e) { showGlobalToast('Could not open it', e.message); }
}

// ------------------------------------------------------------- taking it out
function download(blob, name) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const fileName = ext => `${designName.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'design'}.${ext}`;

// Draws the current view once at the given width and returns the canvas
function photo(width) {
  const size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(), helpers = [selectionBox, _vpIndicatorMesh, gridHelper, ...ItemTools.helpers(), ...WallTools.helpers()].filter(o => o && o.visible);
  helpers.forEach(o => { o.visible = false; });
  renderer.setPixelRatio(1);
  renderer.setSize(width, Math.round(width * size.y / size.x), false);
  renderer.render(scene, camera);
  const c = el('canvas', { width: renderer.domElement.width, height: renderer.domElement.height });
  c.getContext('2d').drawImage(renderer.domElement, 0, 0);
  renderer.setPixelRatio(ratio);
  renderer.setSize(size.x, size.y);
  helpers.forEach(o => { o.visible = true; });
  invalidate();
  return c;
}

function printProposal() {
  const sheet = $('print-sheet'), cost = priceScene(sceneState), { width, length, height } = sceneState.room;
  sheet.innerHTML = '';
  const table = el('table', { className: 'receipt-table' }), body = el('tbody');
  table.append(el('thead', {}, el('tr', {}, ...['Item', 'Details', 'Rate', 'Qty', 'Amount'].map((t, i) => el('th', { text: t, className: i > 1 ? 'receipt-num' : '' })))), body);
  cost.lineItems.forEach(l => body.append(el('tr', {}, el('td', { text: l.name + sampleTag(l, cost) }), el('td', { text: l.specs }), el('td', { className: 'receipt-num', text: lineRate(l) }), el('td', { className: 'receipt-num', text: String(l.count) }), el('td', { className: 'receipt-num', text: formatPrice(l.subtotalUSD) }))));
  table.append(el('tfoot', {}, el('tr', {}, el('td', { colSpan: 4, text: totalLabel(cost) }), el('td', { className: 'receipt-num', text: formatPrice(cost.totalUSD) }))));
  const img = el('img', { alt: 'View of the design', src: photo(1600).toDataURL('image/jpeg', 0.9) });
  sheet.append(el('h1', { text: designName }), el('p', { text: `${roomType().name}, ${showLength(width)} × ${showLength(length)} × ${showLength(height)}. ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}` }), img, table, el('p', { className: 'note', text: rateNote(cost) }));
  img.decode().catch(() => {}).then(() => window.print());
}

function listen(button) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition, rec = new Speech();
  rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
  button.classList.add('on');
  rec.onresult = e => { const text = e.results[0][0].transcript; $('ai-prompt-input').value = text; processConversationalPrompt(text); };
  rec.onerror = e => showGlobalToast('Voice did not work', e.error === 'not-allowed' ? 'Allow the microphone for this page, then try again.' : 'Nothing was heard. Try again.');
  rec.onend = () => button.classList.remove('on');
  rec.start();
}

// ---------------------------------------------------------------- wiring
function setupStudio() {
  setupDragging();
  $('btn-undo').addEventListener('click', undo);
  $('btn-redo').addEventListener('click', redo);
  $('toast-undo').addEventListener('click', () => { undo(); $('ai-action-toast').classList.add('hidden'); $('toast-undo').classList.add('hidden'); });
  document.querySelectorAll('[data-item-act]').forEach(b => b.addEventListener('click', () => selectedId && ITEM_ACTIONS[b.dataset.itemAct](selectedId)));

  const toggle = (button, drawer, open) => $(button).addEventListener('click', () => ($(drawer).classList.contains('hidden') ? open() : openDrawer(null)));
  toggle('btn-toggle-add', 'add-drawer', () => openAddDrawer());
  toggle('btn-toggle-room', 'room-drawer', () => { openDrawer('room-drawer'); syncControls(); });
  toggle('btn-toggle-share', 'share-drawer', () => openDrawer('share-drawer'));
  document.querySelectorAll('[data-close-drawer]').forEach(b => b.addEventListener('click', () => openDrawer(null)));
  document.querySelectorAll('[data-add-tab]').forEach(b => b.addEventListener('click', () => openAddDrawer(b.dataset.addTab)));
  $('add-search').addEventListener('input', renderCatalogue);
  document.querySelectorAll('[data-part]').forEach(box => box.addEventListener('change', () => {
    if (box.dataset.part === 'buffet') { if (box.checked) sceneState.buffetTable = { hasBuffet: true }; else delete sceneState.buffetTable; ensureSpatialCoordinates(true); } else sceneState.hidden[box.dataset.part] = !box.checked;
    refreshScene();
  }));

  // Room panel
  $('wall-palette').append(...WALL_COLORS.map(([name, c]) => el('button', { className: 'color-dot', style: `background:#${c.toString(16).padStart(6, '0')}`, title: name, 'aria-label': name, 'data-wall': `#${c.toString(16).padStart(6, '0')}`, on: { click: () => { setWalls(sceneState, 'all', { c }); refreshScene(); } } })),
    el('input', { type: 'color', className: 'color-any', title: 'Any colour', 'aria-label': 'Any wall colour', value: '#ece5d8', on: { change: e => { setWalls(sceneState, 'all', { c: parseInt(e.target.value.slice(1), 16) }); refreshScene(); } } }));
  $('floor-choices').append(...FLOOR_CHOICES.map(([id, name]) => el('button', { className: 'strat-btn', text: name, 'data-floor': id, on: { click: () => { sceneState.room.floorStyle = id; refreshScene(); } } })));
  ['width', 'length', 'height'].forEach(k => $(`room-${k}`).addEventListener('change', e => { const v = parseFloat(e.target.value); e.target.blur(); if (v > 0) resizeRoom({ [k]: lengthUnit === 'ft' ? v * FT : v }); else syncControls(); }));
  document.querySelectorAll('.unit-btn').forEach(b => b.addEventListener('click', () => { lengthUnit = b.dataset.unit; store(() => localStorage.setItem('studio:unit', lengthUnit)); syncControls(); }));
  $('room-price-floor').addEventListener('change', e => { sceneState.room.priceFloor = e.target.checked; refreshScene(); });
  $('btn-start-over').addEventListener('click', () => { sceneState = freshState(sceneState.roomType); selectItem(null); refreshScene(); applyLightingTheme(sceneState.lighting.theme); showUndoToast('Back to the starting design'); });
  [['toggle-ceiling', 'ceiling'], ['toggle-walls', 'walls'], ['toggle-grid', 'grid']].forEach(([id, key]) => $(id).addEventListener('change', e => { sceneState.view[key] = e.target.checked; syncControls(); changed(); invalidate(); }));

  // Designs
  const modal = $('designs-modal');
  $('btn-designs').addEventListener('click', StartPage.open);
  $('btn-new-room').addEventListener('click', openRoomChooser);
  $('designs-close').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
  $('design-name').addEventListener('change', e => { designName = e.target.value.trim().slice(0, 60) || roomType().name; e.target.value = designName; saveNow(); });
  $('design-name').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });

  // Save and share
  $('btn-photo').addEventListener('click', () => photo(2560).toBlob(b => download(b, fileName('png'))));
  $('btn-print').addEventListener('click', printProposal);
  $('btn-copy-link').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(await packLink());
      const files = sceneState.items.some(it => it.t === 'file') || Object.values(sceneState.customModels).some(Boolean);
      showGlobalToast('Link copied', files ? 'Your own 3D files are not part of the link.' : 'Anyone who can open this app can open the design from it.');
    } catch (e) { showGlobalToast('Link not copied', 'This browser blocked it. Use “Save as file” instead.'); }
  });
  $('btn-save-file').addEventListener('click', () => download(new Blob([JSON.stringify(designDocument(), null, 2)], { type: 'application/json' }), fileName('json')));
  $('btn-open-file').addEventListener('click', () => $('file-input-design').click());
  $('file-input-design').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 2e6) throw new Error('The file is too big to be a design.');
      const d = JSON.parse(await file.text());
      openDesign({ ...(d.state ? d : { state: d }), id: null, name: d.name || file.name.replace(/\.json$/i, '') });
      openDrawer(null);
    } catch (err) { showGlobalToast('Could not open the file', err instanceof SyntaxError ? 'It is not a design file.' : err.message); }
  });

  if (window.SpeechRecognition || window.webkitSpeechRecognition) { $('btn-voice').classList.remove('hidden'); $('btn-voice').addEventListener('click', e => listen(e.currentTarget)); }

  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, dialog')) return;
    const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    const run = fn => { e.preventDefault(); fn(); };
    if (mod && key === 'z') return run(e.shiftKey ? redo : undo);
    if (mod && key === 'y') return run(redo);
    if (!selectedId) return undefined;
    if (mod && key === 'd') return run(() => duplicateItem(selectedId));
    if (mod) return undefined;
    if (key === 'delete' || key === 'backspace') return run(() => deleteItem(selectedId));
    if (key === 'r') return run(() => ITEM_ACTIONS[e.shiftKey ? 'left' : 'right'](selectedId));
    if (key === 'escape') return selectItem(null);
    const step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (step && !e.target.closest('button')) return run(() => editItem(selectedId, it => {
      if (it.locked) return;
      if (it.wall) { it.u += step[0] * 0.05; if (itemDef(it).y !== 0) it.y -= step[1] * 0.05; } else { it.x += step[0] * 0.05; it.z += step[1] * 0.05; }
    }));
    return undefined;
  });
}
