// Run with: node tests/itemtools.js   (no packages needed)
// Turning, types, sizes, colours, brands, walls, things on a stage, and the company's prices.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const saved = {}, localStorage = { getItem: k => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); }, removeItem: k => { delete saved[k]; } };
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'materials', 'rates', 'master', 'facts', 'itemtools']
  .forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx), plain = v => JSON.parse(JSON.stringify(v));
let passed = 0, failed = 0;
const test = (name, fn) => {
  run("activeRates = null; rateLists = []; Master.use({ items: {} }); sceneState = freshState('living'); refreshScene = () => {}; renderItems = () => {}; renderInnerWalls = () => {}; roomChanged = () => {}; selectItem = () => {}");
  try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.stack).split('\n').slice(0, 6).join('\n     ')}`); }
};
const S = () => run('sceneState'), item = t => S().items.find(i => i.t === t), apply = (it, p) => run('ItemTools').apply(it.id, p), get = it => S().items.find(i => i.id === it.id);
const clean = raw => run('cleanState')(raw), master = items => run('Master').use({ items });
const bill = () => run('priceScene(sceneState)');

test('an old design comes back exactly as it was', () => Object.keys(run('ROOM_TYPES')).forEach(t => {
  const s = plain(run('freshState')(t));
  assert.deepStrictEqual(plain(clean(plain(s))).items, s.items, t);
  assert.ok(!('walls' in s.room) || !Object.keys(s.room.walls).length);
}));
test('option, brand, second colour and size survive a link; nonsense does not', () => {
  const s = plain(S()), it = s.items.find(i => i.t === 'sofa_3');
  Object.assign(it, { t: 'bed_double', o: 'queen', b: '<b>Go\u0000drej</b> ' + 'x'.repeat(90), c2: 0x222222, dims: [2, 2.1, 900] });
  const out = plain(clean(s)).items.find(i => i.id === it.id);
  assert.strictEqual(out.o, 'queen'); assert.strictEqual(out.c2, 0x222222);
  assert.ok(!/[<>\u0000]/.test(out.b) && out.b.length <= 30);
  assert.ok(out.dims[0] === 2 && out.dims[2] < 3);
  Object.assign(it, { o: 'nothing', b: { a: 1 }, c2: 'red', dims: 'big' });
  const bad = plain(clean(s)).items.find(i => i.id === it.id);
  ['o', 'b', 'c2', 'dims'].forEach(k => assert.ok(!(k in bad), k));
});
test('walls: only known sides, finishes and colours', () => {
  const s = plain(S()); s.room.walls = { n: { c: 0x112233, f: 'brick' }, e: { c: -4, f: 'gold' }, zz: { c: 1 }, w: 'x' };
  assert.deepStrictEqual(plain(clean(s)).room.walls, { n: { c: 0x112233, f: 'brick' } });
});
test('turning: any angle, comes round, and wall items do not turn', () => {
  const chair = item('coffee_table');
  apply(chair, { r: 45 }); assert.strictEqual(get(chair).r, 45);
  apply(chair, { r: 45 + 720 }); assert.strictEqual(get(chair).r, 45);
  apply(chair, { r: -15 }); assert.strictEqual(get(chair).r, 345);
  const w = item('window'), was = plain(w); apply(w, { r: 90 }); assert.deepStrictEqual(plain(get(w)), was);
});
test('a locked item stays as it is and says so', () => {
  const it = item('sofa_3'); it.locked = true; const was = plain(it);
  assert.ok(/locked/.test(apply(it, { r: 200, t: 'sofa_u' }))); assert.deepStrictEqual(plain(get(it)), was);
});
test('type changes inside the family only', () => {
  const it = item('sofa_3');
  assert.ok(apply(it, { t: 'sofa_l_left' })); assert.strictEqual(get(it).t, 'sofa_l_left');
  apply(it, { t: 'bed_double' }); assert.strictEqual(get(it).t, 'sofa_l_left');
});
test('every type of every family can be chosen, fits the room and is priced', () => {
  const I = run('Furniture.ITEMS');
  Object.keys(I).filter(t => I[t].family && !I[t].mount).forEach(t => {
    run("sceneState = freshState('hall')"); const it = run('makeItem')(t, { x: 0, z: 10, r: 0 }); S().items.push(it);
    run('Furniture.family')(I[t].family).map(f => (Array.isArray(f) ? f[0] : f.type || f.t || f)).forEach(o => { if (I[o] && !I[o].mount) { apply(it, { t: o }); assert.strictEqual(get(it).t, o); assert.ok(run('itemPrice')(get(it)) > 0, o); } });
  });
});
test('a TV goes from its unit to the wall and back to the floor', () => {
  const it = item('tv_unit'); apply(it, { t: 'wall_tv', o: '85', b: 'Samsung' });
  let now = plain(get(it)); assert.ok(now.wall && !('x' in now) && now.o === '85' && now.b === 'Samsung');
  apply(it, { t: 'tv_stand' }); now = plain(get(it)); assert.ok(!('wall' in now) && Number.isFinite(now.x) && Number.isFinite(now.z));
});
test('own size counts for walls, collisions and the bill text, not for the price', () => {
  const it = item('coffee_table'), before = run('itemPrice')(it), f = run('footprint')(it);
  apply(it, { dims: [2, null, null] });
  const g = run('footprint')(get(it)); assert.ok(Math.max(g.w, g.d) > Math.max(f.w, f.d) + 0.5);
  assert.strictEqual(run('itemPrice')(get(it)), before);
  assert.ok(bill().lineItems.some(l => /coffee/i.test(l.name) && /2 ×/.test(l.specs)));
  apply(it, { dims: null }); assert.ok(!get(it).dims);
});
test('an option has its own size and price', () => {
  run("sceneState = freshState('bedroom')"); const it = item('bed_double');
  apply(it, { o: 'king' }); const king = [run('itemPrice')(get(it)), run('Furniture').sizeOf(get(it))[0]];
  apply(it, { o: 'single' }); assert.ok(run('itemPrice')(get(it)) < king[0] && run('Furniture').sizeOf(get(it))[0] < king[1]);
});
test('walls: one side, then all sides', () => {
  run('WallTools').apply('n', { c: 0x884422, f: 'brick' });
  assert.deepStrictEqual(plain(run("wallLook('n', sceneState.room)")).f, 'brick'); assert.notStrictEqual(plain(run("wallLook('e', sceneState.room)")).f, 'brick');
  run('WallTools').apply('all', { c: 0x2f5b63 });
  ['n', 'e', 's', 'w'].forEach(s => assert.strictEqual(run('wallLook')(s, S().room).c, 0x2f5b63, s));
  assert.strictEqual(run("wallLook('n', sceneState.room)").f, 'brick'); // the finish was not asked to change
});
test('things on a stage or in a mandap stand there without a clash, others clash', () => {
  run("sceneState = freshState('custom'); sceneState.items = []; sceneState.room.width = 14; sceneState.room.length = 14");
  const put = (t, x, z, r = 0) => { const it = run('makeItem')(t, { x, z, r }); S().items.push(it); return it; };
  const stage = put('stage_platform', 0, 0), sofa = put('sofa_wedding_wing', 0, 0), beside = put('armchair', 6, 6);
  assert.strictEqual(run('clashOf')(sofa), null); assert.ok(run('groundUnder')(sofa) > 0.3); assert.strictEqual(run('groundUnder')(beside), 0);
  const second = put('armchair', 0, 0); assert.ok(run('clashOf')(second)); second.x = run('footprint')(stage).w / 2; assert.ok(run('clashOf')(second)); // half over the edge
});

// ---- the company's prices
test('price order: vendor, then company, then sample; the most exact company price wins', () => {
  run("sceneState = freshState('bedroom')"); const it = item('bed_double'); Object.assign(it, { o: 'queen', b: 'Godrej' });
  const inr = () => Math.round(run('itemPrice')(it) * run('USD_TO_INR')), src = () => run('itemPriceInfo')(it).source;
  assert.strictEqual(src(), 'sample');
  master({ 'item.bed_double': { price_inr: 50000 } }); assert.deepStrictEqual([inr(), src()], [42590, 'company']); // a queen bed: the king's price in the proportion of the samples
  it.o = 'king'; assert.strictEqual(inr(), 50000); it.o = 'single'; assert.ok(inr() < 42590); it.o = 'queen';
  master({ 'item.bed_double': { price_inr: 50000 }, 'item.bed_double.queen': { price_inr: 41000 } }); assert.strictEqual(inr(), 41000);
  master({ 'item.bed_double.queen': { price_inr: 41000 }, 'item.bed_double.queen.godrej': { price_inr: 47000 } }); assert.strictEqual(inr(), 47000);
  ctx.__l = run('cleanRates')({ rates: { 'item.bed_double': 39000 } }); run('activeRates = __l');
  assert.deepStrictEqual([inr(), src()], [39000, 'rate']);
  assert.ok(bill().lineItems.find(l => /Godrej/.test(l.name)).source === 'rate');
});
test('a company price of 0 is a price, and the bill still adds up', () => {
  master({ 'item.sofa_3': { price_inr: 0 } }); const b = bill();
  assert.strictEqual(b.lineItems.find(l => l.keys.includes('item.sofa_3')).subtotalUSD, 0);
  assert.ok(Math.abs(b.lineItems.reduce((s, l) => s + l.subtotalUSD, 0) - b.totalUSD) < 0.01);
});
test('own names show and go away again', () => {
  const was = run("Furniture.ITEMS.sofa_3.name");
  master({ 'item.sofa_3': { name: 'Our <i>best</i> sofa' } }); assert.ok(/^Our i ?best/.test(run("Furniture.ITEMS.sofa_3.name")) && !/[<>]/.test(run("Furniture.ITEMS.sofa_3.name")));
  master({}); assert.strictEqual(run("Furniture.ITEMS.sofa_3.name"), was);
});
test('switched-off items are not used in new rooms or by the budget', () => {
  master({ 'item.sofa_3': { off: true }, 'item.sofa_2': { off: true } });
  assert.ok(!run("freshState('living')").items.some(i => i.t === 'sofa_3')); assert.ok(item('sofa_3')); // an existing design keeps it
  run("sceneState = freshState('office')"); master({ 'item.sofa_2': { off: true }, 'item.study_table': { off: true }, 'item.dining_chair': { off: true } });
  const plan = run('planForBudget')(S(), 1500, 'economy'), was = S().items.map(i => i.t); assert.ok(plan);
  (plan.state ? plan.state.items : []).forEach(i => assert.ok(was.includes(i.t) || !run('isOff')(i.t), i.t));
});
test('a bad catalogue is refused or cut down', () => {
  const c = run('Master').clean;
  [null, 5, [], {}, { items: [] }, { items: 'x' }].forEach(v => assert.strictEqual(c(v), null));
  const out = plain(c(JSON.parse('{"items":{"__proto__":{"price_inr":1},"item.a":{"price_inr":-1},"item.b":{"price_inr":"9"},"item.c":{"price_inr":5,"x":1},"BAD KEY":{"price_inr":5}}}')));
  assert.deepStrictEqual(out.items, { 'item.c': { price_inr: 5 } });
});
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
