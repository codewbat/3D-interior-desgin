// Run with: node tests/facts.js   (no packages needed)
// The room summary that can be typed over: floor area and seats.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'shape', 'facts'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx), plain = v => JSON.parse(JSON.stringify(v));
run('refreshScene = () => {}; camera = { position: { x: 3, y: 4, z: 5 } }; controls = { target: { x: 0, y: 0, z: 0 } }; var said = []; showGlobalToast = (t, m) => said.push(`${t}: ${m}`); showUndoToast = t => said.push(t); selectItem = () => {}; lengthUnit = "m";');

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.011, `${m || ''} expected ${b}, got ${a}`);
const open = type => { ctx.T = type; run('sceneState = freshState(T); said.length = 0'); return run('sceneState'); };
const area = () => run('floorArea(sceneState)');

test('a new floor area keeps the shape of the room', () => {
  const r = open('living').room, was = r.width / r.length;
  run('setFloorArea')(40);
  assert.ok(Math.abs(area() - 40) < 0.2, `got ${area()}`); near(r.width / r.length, was, 'shape'); assert.strictEqual(run('said').length, 0);
});
test('an L-shaped room gets the area without the cut corner', () => {
  open('living'); run("runShape({ op: 'shape', kind: 'l' })"); run('said').length = 0;
  run('setFloorArea')(30); assert.ok(Math.abs(area() - 30) < 0.3, `got ${area()}`);
});
test('an area beyond the limits goes to the nearest and says so', () => Object.keys(run('ROOM_TYPES')).forEach(type => {
  [0.1, 1e9].forEach(a => { const s = open(type); run('setFloorArea')(a); const lim = run('ROOM_TYPES')[type].limits; ['width', 'length'].forEach(k => assert.ok(s.room[k] >= lim[k][0] && s.room[k] <= lim[k][1])); assert.ok(run('said').some(t => /nearest/.test(t)), type); });
}));
test('a smaller hall says how many tables still fit', () => { open('hall'); run('setFloorArea')(500); assert.ok(run('said').some(t => /fits \d+ tables/.test(t)), run('said').join()); });
test('more seats adds chairs that overlap nothing', () => {
  open('living'); run('setSeats')(8);
  assert.strictEqual(run('countSeats()'), 8); assert.ok(run('sceneState.items.filter(it => it.t === "dining_chair").every(it => !clashOf(it))'));
});
test('a full room stops, and says so', () => { open('bedroom'); run('setSeats')(300); assert.ok(run('countSeats()') < 300); assert.ok(run('said').some(t => /no free space/.test(t))); });
test('fewer seats never goes under the number and leaves locked things', () => {
  open('living'); run('sceneState.items.forEach(it => { if (it.t === "armchair") it.locked = true; })');
  run('setSeats')(2); assert.strictEqual(run('countSeats()'), 2); assert.strictEqual(run('sceneState.items.filter(it => it.t === "armchair").length'), 2);
});
test('no seats at all', () => { open('living'); run('setSeats')(0); assert.strictEqual(run('countSeats()'), 0); });

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
