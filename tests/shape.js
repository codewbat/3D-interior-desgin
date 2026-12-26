// Run with: node tests/shape.js   (no packages needed)
// L-shaped rooms and inner walls: limits, where things may stand, the bill, typed commands.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'shape'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx), plain = v => JSON.parse(JSON.stringify(v));
run('refreshScene = () => {}; camera = { position: { x: 3, y: 4, z: 5 } }; controls = { target: { x: 0, y: 0, z: 0 } }; showGlobalToast = () => {};');

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.011, `${m || ''} expected ${b}, got ${a}`);
const TYPES = ['living', 'bedroom', 'office', 'cafe', 'custom'], CORNERS = ['ne', 'nw', 'se', 'sw'];
const clean = (type, over) => { const st = plain(run('freshState')(type)); over(st); return run('cleanState')(st); };
const open = type => { ctx.T = type; run('sceneState = freshState(T)'); return run('sceneState'); };
// Every floor item is inside the room, and every wall item is on a part of its wall that exists
const checkAll = label => {
  const s = run('sceneState'), walls = run('roomWalls')(), cut = run('notchBox')();
  [...s.items, ...s.innerWalls].forEach(it => {
    const name = `${label} ${it.t || 'inner wall'}`;
    if (it.wall) { const w = walls.find(o => o.id === it.wall); assert.ok(w && it.u >= w.from && it.u <= w.to, `${name} is off its wall`); return; }
    const f = run('footprint')(it);
    assert.ok(Math.abs(it.x) + f.w / 2 <= s.room.width / 2 + 0.01 && Math.abs(it.z) + f.d / 2 <= s.room.length / 2 + 0.01, `${name} is outside`);
    if (cut) assert.ok(!run('overlaps')({ x: it.x, z: it.z, ...f }, cut.box, 0.001), `${name} is in the cut corner`);
  });
};

// ---- state
test('old designs open unchanged', () => ['hall', ...TYPES].forEach(t => {
  const st = plain(run('freshState')(t)), items = plain(st.items);
  delete st.room.notch; delete st.innerWalls;
  const out = plain(run('cleanState')(st));
  assert.strictEqual(out.room.notch, null); assert.deepStrictEqual(out.innerWalls, []); assert.deepStrictEqual(out.items, items);
}));
test('the cut stays between 0.6 m and 70%', () => {
  let n = clean('living', s => { s.room.notch = { corner: 'se', w: 99, l: 0.01 }; }).room.notch;
  near(n.w, 5.6 * 0.7); near(n.l, 0.6); assert.strictEqual(n.corner, 'se');
  n = clean('living', s => { s.room.notch = { corner: 'nw', w: 'x', l: null }; }).room.notch;
  near(n.w, 5.6 * 0.4); near(n.l, 4.8 * 0.4);
});
test('broken shapes are dropped', () => [5, 'ne', [], {}, { corner: 'constructor', w: 1, l: 1 }, { corner: ['n', 'e'], w: 1, l: 1 }, null].forEach(bad => assert.strictEqual(clean('living', s => { s.room.notch = bad; }).room.notch, null)));
test('the hall has no cut and no inner walls', () => {
  const s = clean('hall', st => { st.room.notch = { corner: 'ne', w: 5, l: 5 }; st.innerWalls = [{ x: 0, z: 0, r: 0, len: 3 }]; });
  assert.strictEqual(s.room.notch, null); assert.strictEqual(s.innerWalls.length, 0);
});
test('inner walls: bad ones go, the rest is limited', () => {
  const w = { id: 'wall1', x: 0, z: 0, r: 0, len: 2, door: null };
  const out = plain(clean('living', s => { s.innerWalls = [null, 7, {}, { ...w, x: 'a' }, { ...w, len: Infinity }, { ...w, x: 1e9, z: -1e9, r: 45, len: 500, door: { at: 900, w: 900 }, evil: '<img>', id: '<b>' }, w, { ...w, len: -4 }, { ...w, door: 'yes', len: 0.6 }]; }).innerWalls);
  assert.strictEqual(out.length, 4);
  near(out[0].len, 5.6); near(out[0].x, 0); near(out[0].z, -2.34); assert.strictEqual(out[0].r, 0); assert.strictEqual(out[0].evil, undefined); assert.ok(/^[a-z0-9]+$/.test(out[0].id));
  near(out[0].door.w, 5.4); near(out[0].door.at, 0);
  assert.deepStrictEqual(out[1], w); near(out[2].len, 0.5); assert.strictEqual(out[3].door, null);
  assert.strictEqual(clean('office', s => { s.innerWalls = Array.from({ length: 40 }, () => w); }).innerWalls.length, 12);
  assert.strictEqual(clean('office', s => { s.innerWalls = 'x'; }).innerWalls.length, 0);
});
test('cleaning twice changes nothing', () => TYPES.forEach(t => CORNERS.forEach(corner => {
  const once = plain(clean(t, s => { s.room.notch = { corner, w: 2.123, l: 1.777 }; s.innerWalls = [{ x: 1, z: 1, r: 90, len: 9, door: { at: 1, w: 1 } }]; }));
  assert.deepStrictEqual(plain(run('cleanState')(plain(once))), once);
})));
test('a wall item on a wall that is not there goes to a real wall', () => assert.strictEqual(clean('custom', s => { s.items[0].wall = 'a'; }).items[0].wall, 'n'));

// ---- shape
test('four walls plus two for the cut, and they close', () => CORNERS.forEach(corner => {
  open('living').room.notch = { corner, w: 2, l: 1.5 };
  const walls = run('roomWalls')(), sum = f => walls.filter(w => w.face === f).reduce((n, w) => n + w.to - w.from, 0);
  assert.strictEqual(walls.length, 6);
  near(sum('n'), 5.6); near(sum('s'), 5.6); near(sum('w'), 4.8); near(sum('e'), 4.8);
}));
test('insideRoom and the walls agree with the cut', () => CORNERS.forEach(corner => {
  open('living').room.notch = { corner, w: 2, l: 1.5 };
  const inside = run('insideRoom'), cut = run('notchBox')();
  assert.ok(!inside(cut.box.x, cut.box.z)); assert.ok(inside(-cut.box.x, cut.box.z)); assert.ok(inside(cut.box.x, -cut.box.z)); assert.ok(inside(0, 0));
  assert.ok(inside(cut.x - cut.sx * 0.2, cut.z + cut.sz * 0.5, 0.1)); assert.ok(!inside(cut.x - cut.sx * 0.05, cut.z + cut.sz * 0.5, 0.1));
  assert.ok(!inside(2.75, 0, 0.1));
}));
test('the middle is always inside', () => CORNERS.forEach(corner => [[3.92, 0.6], [0.6, 3.36], [3.92, 3.36], [1, 1]].forEach(([w, l]) => {
  open('living').room.notch = { corner, w, l };
  const m = run('roomMiddle')();
  assert.ok(run('insideRoom')(m.x, m.z, 0.3), `${corner} ${w} ${l}`);
})));
test('cutting any corner of any room keeps everything inside', () => TYPES.forEach(t => CORNERS.forEach(corner => {
  open(t);
  run('setNotch')({ corner }); checkAll(`${t} ${corner}`);
  run('setNotch')({ corner: CORNERS[(CORNERS.indexOf(corner) + 1) % 4], w: 3, l: 1 }); checkAll(`${t} after ${corner}`);
  run('resizeRoom')({ width: 4.2, length: 4 }, true); checkAll(`${t} ${corner} smaller`);
  run('setNotch')(null); checkAll(`${t} filled`);
  assert.ok(run('sceneState').items.every(it => !it.wall || 'nsew'.includes(it.wall)));
})));
test('a window on the removed wall goes to the wall of the cut and back', () => {
  const s = open('custom'), win = s.items[1];
  win.u = 1.4;
  run('setNotch')({ corner: 'ne', w: 2.4, l: 1 });
  assert.strictEqual(win.wall, 'a');
  run('setNotch')(null);
  assert.strictEqual(win.wall, 'n'); near(win.u, 1.4);
});
test('the cut keeps its proportion when the room is resized', () => {
  open('living'); run('setNotch')({ corner: 'ne', w: 2.8, l: 1.2 });
  run('resizeRoom')({ width: 11.2, length: 4.8 }, true);
  near(run('sceneState').room.notch.w, 5.6); near(run('sceneState').room.notch.l, 1.2);
});
test('new furniture finds a place in the L', () => {
  open('custom').items = [];
  run('setNotch')({ corner: 'nw', w: 3, l: 3 });
  ['wardrobe', 'bed_double', 'plant_fig', 'dining_chair', 'window', 'door', 'split_ac'].forEach(t => { ctx.T = t; run('addItem(T)'); });
  checkAll('custom'); run('sceneState').items.forEach(it => assert.strictEqual(run('clashOf')(it), null, it.t));
});

// ---- inner walls
test('a doorway splits the obstacle, on the right side when turned', () => {
  const s = open('living');
  s.innerWalls = [{ id: 'w1', x: 1, z: 0, r: 0, len: 4, door: { at: 1, w: 1 } }];
  let o = plain(run('wallObstacles')());
  assert.deepStrictEqual(o.map(p => [p.x, p.z, p.w, p.d]), [[0.25, 0, 2.5, 0.12], [2.75, 0, 0.5, 0.12]]);
  s.innerWalls[0].r = 90;
  o = plain(run('wallObstacles')());
  assert.deepStrictEqual(o.map(p => [p.x, p.z, p.w, p.d]), [[1, 0.75, 0.12, 2.5], [1, -1.75, 0.12, 0.5]]);
  s.room.notch = { corner: 'ne', w: 2, l: 1 };
  assert.strictEqual(run('wallObstacles')().length, 3);
});
test('furniture and inner walls see each other, but not in the doorway', () => {
  const s = open('custom'); s.items = [{ id: 'chair', t: 'dining_chair', x: 0, z: 0, r: 0 }]; s.innerWalls = [{ id: 'w1', x: 0, z: 0, r: 0, len: 4, door: null }];
  assert.strictEqual(run('clashOf')(s.items[0]), 'an inner wall'); assert.ok(run('clashOf')(s.innerWalls[0]));
  s.innerWalls[0].door = { at: 0, w: 1.2 };
  assert.strictEqual(run('clashOf')(s.items[0]), null); assert.strictEqual(run('clashOf')(s.innerWalls[0]), null);
});
test('a new wall is inside every room; at most 12', () => TYPES.forEach(t => {
  open(t); if (t !== 'office') run('setNotch')({ corner: 'sw' });
  for (let i = 0; i < 15; i++) run('addInnerWall()');
  assert.strictEqual(run('sceneState').innerWalls.length, 12); checkAll(t);
}));
test('a dragged item stops at the wall face', () => {
  const s = open('custom'); s.innerWalls = [{ id: 'w1', x: 0, z: 0, r: 0, len: 3, door: null }];
  const it = { id: 'box1', t: 'dining_chair', x: 0, z: 0, r: 0 }, d = run('footprint')(it).d;
  it.z = 0.06 + d / 2 + 0.1; run('snapToWalls')(it); near(it.z, 0.06 + d / 2); near(it.x, 0);
});

// ---- the bill
test('floor area and wall price', () => {
  const s = open('living'), price = () => run('priceScene')(s).lineItems;
  near(run('floorArea')(s), 26.88); assert.ok(!price().some(l => l.category === 'walls'));
  s.room.notch = { corner: 'ne', w: 2, l: 1.5 }; s.innerWalls = [{ len: 2 }, { len: 1.5 }];
  near(run('floorArea')(s), 23.88); near(price().find(l => l.category === 'flooring').count, 23.9); near(price().find(l => l.category === 'walls').count, 3.5);
});

// ---- typed commands
const parse = (text, hall) => plain(JSON.parse(JSON.stringify(run('parseCommand')(text, { hall, unit: 'ft' }), (k, v) => (v === -Infinity ? 'all' : v))));
const says = (text, expected, hall = false) => test(`"${text}"`, () => assert.deepStrictEqual(parse(text, hall).ops.map(o => (o.op === 'innerWall' ? `wall ${o.by}` : o.op === 'shape' ? o.kind : o.op === 'room' ? `room ${o.type}` : o.op)), expected));
['L shape room', 'l-shaped room', 'room ko L shape karo', 'make it L shaped', 'L aakar ka kamra'].forEach(t => says(t, ['l']));
says('L shape bedroom banao', ['room bedroom', 'l']); says('20x15 feet L shape room', ['size', 'l']); says('L shape room, 2 plant add karo', ['l', 'add']);
['rectangle room', 'L shape hatao', 'chaukor kamra'].forEach(t => says(t, ['rect']));
['beech me deewar lagao', 'add a wall', 'ek deewar add karo', 'deewar banao', 'wall in the middle', 'i need a wall'].forEach(t => says(t, ['wall 1']));
says('2 deewar lagao', ['wall 2']); says('add 3 walls', ['wall 3']);
['deewar hatao', 'remove the walls', 'inner wall hata do', 'no walls'].forEach(t => says(t, ['wall all']));
says('ek deewar hatao', ['wall -1']); says('add a wall', ['wall 1'], true); says('L shape room', ['l'], true);
// Not about inner walls
['green walls', 'walls white', 'deewar neeli karo'].forEach(t => says(t, ['color']));
['wall art add karo', 'wall shelf lagao', 'glass wall add karo'].forEach(t => says(t, ['add']));
['deewar par ghadi lagao', 'wall design change karo', 'walls'].forEach(t => says(t, []));
test('commands do what they say', () => {
  open('living');
  assert.ok(/Added 1/.test(run('runShape')({ op: 'innerWall', by: 1 }))); assert.ok(/L-shaped/.test(run('runShape')({ op: 'shape', kind: 'l' }))); assert.ok(run('sceneState').room.notch);
  assert.ok(/Removed 1/.test(run('runShape')({ op: 'innerWall', by: -Infinity }))); assert.ok(/no inner wall/.test(run('runShape')({ op: 'innerWall', by: -1 })));
  open('hall'); run('runShape')({ op: 'shape', kind: 'l' }); assert.strictEqual(run('sceneState').room.notch, null);
});

test('several new walls never lie inside each other', () => TYPES.forEach(type => {
  open(type); run("runShape({ op: 'innerWall', by: 5 })");
  const w = run('sceneState.innerWalls'); assert.strictEqual(new Set(w.map(i => `${i.x},${i.z},${i.r}`)).size, w.length);
}));
test('no window is left on a wall shorter than itself when another wall has room', () => { open('bedroom'); run("runShape({ op: 'shape', kind: 'l' })"); assert.ok(run('sceneState.items.filter(it => it.wall).every(it => !tooWide(it))')); });
test('words beside "L shape" are kept', () => {
  const p = (t, hall = false) => plain(run('parseCommand')(t, { hall, unit: 'ft' }).ops).map(o => o.op);
  assert.deepStrictEqual(p('l shape room 7 lakh budget').sort(), ['budget', 'shape']); assert.deepStrictEqual(p('l shape office 10 log'), ['room', 'shape', 'guests']);
});
test('"do deewar" is two walls', () => { const n = t => plain(run('parseCommand')(t, { hall: false, unit: 'ft' }).ops)[0]; assert.strictEqual(n('do deewar lagao').by, 2); assert.strictEqual(n('deewar laga do').by, 1); assert.strictEqual(n('do sofa lagao').count, 2); });

test('a swapped item is not swapped again', () => {
  const st = run("freshState('living')"), item = t => ({ id: 'aaaa' + t.length, t, x: 0, z: 0, r: 0, c: 0 });
  st.items = [item('royal_sofa'), item('sofa_3')];
  const slots = run('budgetSlots')(st, {}), swap = slots.flatMap(s => s.options).filter(o => /royal/i.test(o.note || '') && !o.removes);
  assert.ok(swap.length);
  const next = JSON.parse(JSON.stringify(st)); slots.forEach(s => { const o = s.options.find(x => x.apply && !x.removes); if (o) o.apply(next); });
  const twin = run('Furniture.ITEMS').royal_sofa.swap; assert.strictEqual(next.items[0].t, twin);
});
test('damaged items are cleaned: no shared ids, no made-up types', () => {
  const st = JSON.parse(JSON.stringify(run("freshState('living')")));
  st.items = [{ t: 'sofa_3', x: 0, z: 0 }, { t: 'armchair', x: 1, z: 1 }, { t: 'constructor' }, { t: 'sofa_3', id: 'same1' }, { t: 'sofa_3', id: 'same1' }];
  st.stage.floralDecor.flowerColorHex = ['#112233'];
  const out = run('cleanState')(st);
  assert.strictEqual(out.items.length, 4); assert.strictEqual(new Set(out.items.map(i => i.id)).size, 4); assert.ok(out.items.every(i => typeof i.id === 'string'));
  assert.ok(!Array.isArray(out.stage.floralDecor.flowerColorHex));
});
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
