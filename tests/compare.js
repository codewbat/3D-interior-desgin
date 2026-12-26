// Run with: node tests/compare.js   (no packages needed)
// Checks the list of changes, and that a remembered version from a file is made safe.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');

const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'compare'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx), plain = v => JSON.parse(JSON.stringify(v));

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const fresh = type => plain(run('cleanState')(run('freshState')(type)));
const changes = (name, type, edit, expected) => test(name, () => {
  const before = fresh(type), after = plain(before);
  edit(after);
  const copies = [JSON.stringify(before), JSON.stringify(after)];
  assert.deepStrictEqual(plain(run('describeChanges')(before, after)), expected);
  assert.deepStrictEqual([JSON.stringify(before), JSON.stringify(after)], copies, 'must not change its inputs');
});
const first = (s, t) => s.items.find(it => it.t === t);

Object.keys(run('ROOM_TYPES')).forEach(t => changes(`${t}: the same`, t, () => {}, []));
changes('what is shown or hidden from view does not count', 'living', s => { s.view.walls = false; }, []);
changes('curtain colour', 'hall', s => { s.stage.curtainColor = 0x4f7a52; }, ['Curtains: crimson to green']);
changes('room size', 'custom', s => { s.room.width = 6.096; }, ['Room: 16 × 16 ft to 20 × 16 ft']);
changes('ceiling, floor, walls and light', 'living', s => { s.room.height = 3.3528; s.room.floorStyle = 'dark_marble'; s.room.wallColor = 0xb9c4ae; s.room.priceFloor = false; s.lighting.theme = 'royal'; },
  ['Ceiling height: 9.5 ft to 11 ft', 'Walls: ivory to sage', 'Floor: walnut wood to black marble', 'Floor price: no longer counted', 'Lighting: daylight to royal']);
changes('two sofas more', 'living', s => { s.items.push(run('makeItem')('sofa_3'), run('makeItem')('sofa_3')); }, ['Sofa, 3 seats: added 2']);
changes('removed', 'living', s => { s.items = s.items.filter(it => it.t !== 'armchair' && it.t !== 'rug'); }, [`${run('Furniture.ITEMS.rug.name')}: removed`, 'Armchair: removed 2']);
changes('new colour', 'living', s => { first(s, 'sofa_3').c = 0x721121; }, ['Sofa, 3 seats: teal to crimson']);
changes('a slightly different colour', 'living', s => { first(s, 'sofa_3').c = 0x2f4b5d; }, ['Sofa, 3 seats: another shade of teal']);
changes('chair frame in the plain wood a budget plan offers', 'hall', s => { s.chairs.frameColor = 0x9a6b43; }, ['Chair frame: gold to wood']);
changes('swapped in place', 'living', s => { first(s, 'sofa_3').t = 'sofa_2'; }, [`Sofa, 3 seats: changed to ${run('Furniture.ITEMS.sofa_2.name').toLowerCase()}`]);
changes('one moved', 'living', s => { first(s, 'sofa_3').x += 0.5; }, ['Moved: sofa, 3 seats']);
changes('many moved', 'office', s => { s.items.filter(it => it.t === 'workstation').forEach(it => { it.x += 1; }); }, ['6 items moved']);
changes('new ids alone are no change', 'cafe', s => { s.items.forEach((it, i) => { it.id = `other${i}`; }); }, []);
changes('tables, chairs, lights', 'hall', s => { s.tables.count = 30; s.tables.positions = []; s.chairs.countPerTable = 8; s.chairs.style = 'velvet_armchair'; s.chandeliers.count = 3; s.buffetTable = { hasBuffet: true }; },
  ['Tables: 40 to 30', 'Chairs at each table: 10 to 8', 'Chairs: chiavari to velvet armchair', 'Chandeliers: 5 to 3', 'Buffet counter: added']);
changes('a hidden stage takes its parts along', 'hall', s => { s.hidden.stage = true; s.stage.curtainColor = 0; }, ['Stage platform: removed', 'Stage sofa: removed', 'Stage curtains: removed', 'Flower arch: removed']);
changes('own chair model', 'hall', s => { s.customModels.chair = 'abcd1234'; }, ['Your own chair model: added']);
changes('a field nobody describes', 'living', s => { s.windows.count = 3; }, ['Small details']);
test('another room type', () => assert.ok(run('describeChanges')(fresh('living'), fresh('hall'))[0] === 'Room type: living room to banquet hall'));
test('every budget plan is described', () => {
  const s = fresh('hall'), now = run('priceScene')(s).totalUSD;
  s.tables.positions = Array.from({ length: 40 }, (_, i) => ({ id: i, x: i, y: 0, z: 0 }));
  ['balanced', 'economy', 'luxury'].forEach(m => { const p = run('planForBudget')(s, now * 0.7, m, {}); if (p.state) assert.ok(run('describeChanges')(s, p.state).length >= p.changes.length / 2, m); });
});

const remembered = raw => plain(run('cleanRemembered')(raw));
test('no or broken remembered version', () => [undefined, null, 5, 'x', {}, { at: 1 }, { at: 1, state: [] }, { state: { roomType: '__proto__' } }].forEach(v => assert.strictEqual(remembered(v), null)));
test('a hostile remembered version is made safe', () => {
  const r = remembered({ at: 1e99, state: { roomType: 'living', room: { width: 1e9, floorStyle: '<b>' }, items: [{ t: 'nothing' }, { t: 'sofa_3', c: 'red', x: 'a' }], evil: 1 } });
  assert.strictEqual(r.at, 8e15);
  assert.strictEqual(r.state.room.width, 60);
  assert.strictEqual(r.state.room.floorStyle, 'italian_white_marble');
  assert.strictEqual(r.state.items.length, 1);
  assert.strictEqual(r.state.items[0].x, 0);
  assert.ok(!('evil' in r.state));
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
