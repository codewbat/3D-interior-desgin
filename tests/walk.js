// Run with: node tests/walk.js   (no packages needed)
// Checks walking: walls and furniture stop you, you slide along them, and you can always get out.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'walk'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx);

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };
const near = (a, b, what, by = 0.01) => assert.ok(Math.abs(a - b) <= by, `${what}: expected ${b}, got ${a}`);
const open = (type, items) => { run(`sceneState = freshState('${type}'); if (isHall()) ensureSpatialCoordinates(true);`); if (items) { ctx.testItems = items; run('sceneState.items = testItems'); } };
const go = (from, dx, dz) => { ctx.from = from; return run('walkMove')(ctx.from, dx, dz); };
const crate = { id: 'crate', t: 'file', asset: 'abcd', x: 0, z: 0, r: 0 }; // 1 x 1 m

test('open floor: the whole move', () => { open('custom', []); const p = go({ x: 0, z: 0 }, 0.7, -1.1); near(p.x, 0.7, 'x'); near(p.z, -1.1, 'z'); });
test('a wall stops at 0.25 m and you slide along it', () => { open('custom', []); const p = go({ x: 2, z: 0 }, 9, 1); near(p.x, 2.25, 'x'); near(p.z, 1, 'z'); });
test('a block stops you', () => { open('custom', [crate]); near(go({ x: -2, z: 0 }, 4, 0).x, -0.68, 'x'); });
test('a slanted hit slides along the block', () => { open('custom', [crate]); const p = go({ x: -1, z: -0.3 }, 0.8, 0.8); near(p.x, -0.68, 'x'); near(p.z, 0.5, 'z', 0.02); });
test('a turned block is hit at its real side, not its bounding box', () => {
  open('custom', [{ ...crate, t: 'sofa_3', r: 45 }]);
  const [w, d] = run('Furniture.ITEMS').sofa_3.size, f = run('footprint')({ t: 'sofa_3', r: 45 });
  const corner = f.w / 2 - 0.05; // in the bounding box, off the sofa
  assert.ok(!run('walkBlocked')(corner, corner) && !run('walkBlocked')(-corner, -corner));
  const along = w / 2 * Math.SQRT1_2 * 0.8; // on the sofa, near its end: x and -z grow together when turned by +45
  assert.ok(run('walkBlocked')(along, -along) && run('walkBlocked')(-along, along));
  const p = go({ x: -1.6, z: -1.6 }, 1.6, 1.6);
  near(Math.hypot(p.x, p.z), d / 2 + 0.18, 'distance from the centre');
});
test('starting inside something, every direction leads out', () => {
  open('custom', [crate]);
  for (let a = 0; a < 6.3; a += 0.3) { const p = go({ x: 0.1, z: 0 }, Math.cos(a) * 1.4, Math.sin(a) * 1.4); assert.ok(!run('walkBlocked')(p.x, p.z), `stuck at angle ${a}`); }
});
test('rugs, lamps on the ceiling and doors do not block', () => { open('custom', [{ id: 'aaaa', t: 'rug', x: 0, z: 0, r: 0 }, { id: 'bbbb', t: 'ceiling_fan', x: 0, z: 0, r: 0 }, { id: 'cccc', t: 'door', wall: 's', u: 0, y: 0 }]); near(go({ x: -2, z: 0 }, 4, 0).x, 2, 'x'); });
test('a thin inner wall from wallObstacles() is never jumped', () => {
  open('custom', []);
  run('var wallObstacles = () => [{ x: 0, z: 0, w: 0.02, d: 9, name: "wall" }]');
  near(go({ x: -1, z: 0 }, 4, 0).x, -0.26, 'x');
  run('wallObstacles = undefined');
});
test('insideRoom() keeps you out of a cut corner, sliding along it', () => {
  open('custom', []);
  run('var insideRoom = (x, z, m) => !(x > -m && z > -m)');
  const p = go({ x: -1, z: 1 }, 2, 0.5);
  assert.ok(p.x <= -0.25 + 1e-6 && p.x > -0.36, `x ${p.x}`); near(p.z, 1.5, 'z');
  run('insideRoom = undefined');
});
test('hall: the aisle is open up to the stage, tables and stage are not', () => {
  open('hall');
  const s = run('walkStart()'), st = run('sceneState.stage'), t = run('sceneState.tables.positions[0]');
  near(s.x, 0, 'x'); near(s.yaw, 0, 'yaw');
  near(go(s, 0, -60).z, st.position.z + st.depth / 2 + 0.8 + 0.18, 'stops before the stage');
  assert.ok(run('walkBlocked')(t.x, t.z));
});
test('a door on either wall of the cut corner', () => ['ne', 'nw', 'se', 'sw'].forEach(corner => ['a', 'b'].forEach(wall => {
  open('living'); run(`sceneState.room.notch = cleanNotch(sceneState.room, { corner: '${corner}' }); { const w = roomWalls().find(o => o.id === '${wall}'); Object.assign(sceneState.items.find(it => it.t === 'door'), { wall: w.id, u: (w.from + w.to) / 2 }); }`);
  const s = run('walkStart()'); assert.ok(Number.isFinite(s.x + s.z + s.yaw) && !run('walkBlocked')(s.x, s.z));
})));
test('most of the free floor can be reached from the start, in every room', () => Object.keys(run('ROOM_TYPES')).forEach(type => {
  open(type);
  const s = run('walkStart()'), blocks = run('walkBlocks()'), { width: W, length: L } = run('sceneState.room'), g = 0.1;
  assert.ok(!run('walkBlocked')(s.x, s.z), `${type} starts inside something`);
  const n = Math.ceil(W / g), m = Math.ceil(L / g), free = new Set(), key = (i, j) => i * 10000 + j;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (!run('walkBlocked')(-W / 2 + i * g, -L / 2 + j * g, blocks)) free.add(key(i, j));
  const total = free.size, queue = [[Math.round((s.x + W / 2) / g), Math.round((s.z + L / 2) / g)]];
  let seen = 0;
  while (queue.length) { const [i, j] = queue.pop(); if (!free.delete(key(i, j))) continue; seen++; queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  assert.ok(seen / total > 0.8, `${type}: only ${Math.round(seen / total * 100)}%`);
}));
test('random walks never end inside anything', () => {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  Object.keys(run('ROOM_TYPES')).forEach(type => {
    open(type);
    let p = run('walkStart()'); const blocks = run('walkBlocks()');
    for (let i = 0; i < 1500; i++) { const a = rnd() * 6.283, r = rnd() * 0.6; p = run('walkMove')(p, Math.cos(a) * r, Math.sin(a) * r, blocks); assert.ok(!run('walkBlocked')(p.x, p.z, blocks), `${type} step ${i} at ${p.x}, ${p.z}`); }
  });
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
