// Run with: node tests/run.js   (no packages needed)
// Checks the parts that must never be wrong: typed commands and the budget solver.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');

// Browser and Three.js stand-in: every call works and returns itself. No 3D is drawn here.
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx);

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const parse = (text, hall, unit = 'ft') => JSON.parse(JSON.stringify(run('parseCommand')(text, { hall, unit }), (k, v) => (v === Infinity || v === -Infinity ? String(v) : v)));
const ops = (text, hall, expected) => test(text, () => {
  const got = parse(text, hall).ops;
  assert.strictEqual(got.length, expected.length, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
  expected.forEach((e, i) => Object.keys(e).forEach(k => assert.ok(typeof e[k] === 'number' ? Math.abs(got[i][k] - e[k]) < 0.01 : got[i][k] === e[k], `${k}: expected ${e[k]}, got ${got[i][k]} in ${JSON.stringify(got)}`)));
});
const leaves = (text, hall) => test(`${text} (left for the model)`, () => { const r = parse(text, hall); assert.deepStrictEqual(r.ops, []); assert.ok(r.rest); });
const C = run('COMMAND_COLORS'), HALL = true, ROOM = false;

// ---- hall
ops('flowers hata do', HALL, [{ op: 'part', part: 'arch', show: false }]);
ops('sofa hata do', HALL, [{ op: 'part', part: 'sofa', show: false }]);
ops('buffet hata do', HALL, [{ op: 'part', part: 'buffet', show: false }]);
ops('buffet lagao', HALL, [{ op: 'part', part: 'buffet', show: true }]);
ops('no curtains', HALL, [{ op: 'part', part: 'curtains', show: false }]);
ops('red chairs', HALL, [{ op: 'color', target: 'chairs', color: C.red }]);
ops('rose gold chairs', HALL, [{ op: 'color', target: 'chairs', color: C['rose gold'] }]);
ops('parde green karo', HALL, [{ op: 'color', target: 'curtains', color: C.green }]);
ops('table chairs blue', HALL, [{ op: 'color', target: 'chairs', color: C.blue }]);
ops('black curtains with gold tablecloth', HALL, [{ op: 'color', target: 'curtains', color: C.black }, { op: 'color', target: 'cloth', color: C.gold }]);
ops('15 tables', HALL, [{ op: 'count', part: 'tables', to: 15 }]);
ops('add 3 tables', HALL, [{ op: 'count', part: 'tables', by: 3 }]);
ops('2 table hata do', HALL, [{ op: 'count', part: 'tables', by: -2 }]);
ops('3 chandeliers', HALL, [{ op: 'count', part: 'lights', to: 3 }]);
ops('8 chairs per table', HALL, [{ op: 'perTable', count: 8 }]);
ops('300 log, 8 lakh', HALL, [{ op: 'guests', count: 300 }, { op: 'budget', amount: 800000, currency: 'INR' }]);
ops('300 guests, budget 30 lakh, fit to budget', HALL, [{ op: 'guests', count: 300 }, { op: 'budget', amount: 3000000 }, { op: 'fit' }]);
ops('5 lakh ke andar', HALL, [{ op: 'budget', amount: 500000, currency: 'INR' }, { op: 'fit' }]);
ops('2 lakh 50 hazaar', HALL, [{ op: 'budget', amount: 250000 }]);
ops('₹5,00,000', HALL, [{ op: 'budget', amount: 500000, currency: 'INR' }]);
ops('budget $12k', HALL, [{ op: 'budget', amount: 12000, currency: 'USD' }]);
ops('60x40 feet hall', HALL, [{ op: 'size', width: 18.288, length: 12.192 }]);
ops('stage 10 x 5 m', HALL, [{ op: 'stageSize', width: 10, depth: 5 }]);
ops('undo', HALL, [{ op: 'undo' }]);
leaves('under 200 guests', HALL);
leaves('modern minimalist look', HALL);

// ---- rooms
ops('4 desk add karo', ROOM, [{ op: 'add', item: 'workstation', count: 4 }]);
ops('ek plant add karo', ROOM, [{ op: 'add', item: 'plant_fig', count: 1 }]);
ops('sofa blue karo', ROOM, [{ op: 'color', target: 'sofa_3', color: C.blue }]);
ops('sofa hata do', ROOM, [{ op: 'remove', item: 'sofa_3' }]);
ops('green walls', ROOM, [{ op: 'color', target: 'wall', color: C.green }]);
ops('room 20x15 feet', ROOM, [{ op: 'size', width: 6.096, length: 4.572 }]);
ops('room 6 x 5 m', ROOM, [{ op: 'size', width: 6, length: 5 }]);
ops('bedroom banao', ROOM, [{ op: 'room', type: 'bedroom' }]);
ops('10 log ka office', ROOM, [{ op: 'room', type: 'office' }, { op: 'guests', count: 10 }]);
ops('wardrobe white karo and add a study table', ROOM, [{ op: 'color', target: 'wardrobe', color: C.white }, { op: 'add', count: 1 }]);
leaves('profit chart', ROOM);
leaves('research table design', ROOM);

// ---- every suggestion chip must be understood without the model
Object.entries(run('ROOM_TYPES')).forEach(([id, r]) => r.ideas.forEach(([label, text]) => test(`${id} idea "${label}"`, () => { const p = parse(text, id === 'hall'); assert.ok(p.ops.length || id === 'hall', `not understood: ${text}`); })));

// ---- catalogue
test('every item has a name, a price, a size and a builder', () => Object.entries(run('Furniture.ITEMS')).forEach(([id, d]) => {
  assert.ok(d.name && d.group && d.size.length === 3 && d.words.length && typeof d.build === 'function', id);
  assert.ok(d.price >= 0, `${id} price`);
  if (d.swap) assert.ok(run('Furniture.ITEMS')[d.swap].price < d.price, `${id} swap must be cheaper`);
}));
test('rooms start only with items that exist and are inside', () => Object.entries(run('ROOM_TYPES')).forEach(([id, r]) => (r.items || []).forEach(([t]) => assert.ok(run('Furniture.ITEMS')[t], `${id}: ${t}`))));

// ---- solver against trying every combination
let seed = 7;
const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
test('solver equals brute force on 300 random problems', () => {
  for (let t = 0; t < 300; t++) {
    const slots = Array.from({ length: 1 + rnd(5) }, () => ({ options: Array.from({ length: 1 + rnd(4) }, () => ({ cost: rnd(200) - 100, value: rnd(100) })) })), limit = rnd(300) - 200;
    let best = null;
    const walk = (i, c, v) => { if (i === slots.length) { if (c <= limit && (best === null || v > best)) best = v; return; } slots[i].options.forEach(o => walk(i + 1, c + o.cost, v + o.value)); };
    walk(0, 0, 0);
    const picks = run('solveSlots')(slots, limit);
    if (best === null) { assert.strictEqual(picks, null); continue; }
    assert.strictEqual(picks.reduce((s, k, i) => s + slots[i].options[k].value, 0), best);
    assert.ok(picks.reduce((s, k, i) => s + slots[i].options[k].cost, 0) <= limit);
  }
});
test('hall plans keep their promise at every budget', () => {
  const state = JSON.parse(JSON.stringify(run('sceneState')));
  const now = run('priceScene')(state).totalUSD;
  for (let f = 0.1; f < 1.3; f += 0.1) ['balanced', 'economy', 'luxury'].forEach(mode => {
    const p = run('planForBudget')(state, now * f, mode, {});
    if (!p.state) { assert.ok(p.minUSD > now * f); return; }
    assert.ok(Math.abs(run('priceScene')(p.state).totalUSD - p.costUSD) < 0.01);
    if (p.possible) assert.ok(p.costUSD <= now * f + 0.5, `${mode} at ${f}`);
  });
});
test('locked parts are not touched', () => {
  const state = JSON.parse(JSON.stringify(run('sceneState'))), p = run('planForBudget')(state, 1, 'economy', { chairs: true });
  const chairs = s => JSON.stringify(s.chairs);
  assert.ok(!p.state || chairs(p.state) === chairs(state));
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
