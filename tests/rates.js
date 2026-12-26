// Run with: node tests/rates.js   (no packages needed)
// Vendor rates: one price everywhere, a solver that keeps its word, Excel sheets, bad data.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const saved = {}, localStorage = { getItem: k => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); }, removeItem: k => { delete saved[k]; } };
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, TextDecoder, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'rates'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx);
const plain = v => JSON.parse(JSON.stringify(v));

let failed = 0, passed = 0;
const test = (name, fn) => { run('activeRates = null; rateLists = []'); try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.stack).split('\n').slice(0, 8).join('\n     ')}`); } };
const priceScene = run('priceScene'), items = run('priceItems')(), clean = run('cleanRates');
const use = raw => { ctx.__l = clean(raw); run('activeRates = __l'); return ctx.__l; };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, `${m || ''} ${a} is not ${b}`);
const TYPES = Object.keys(run('ROOM_TYPES')), fresh = t => run('freshState')(t);
const hall = () => { const s = fresh('hall'); s.buffetTable = { hasBuffet: true }; s.room.priceFloor = true; s.items = ['royal_sofa', 'pouf', 'office_chair'].map(t => run('makeItem')(t)); return s; };
let seed = 11;
const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
const randomRates = share => Object.fromEntries(items.filter(() => rnd(100) < share).map(p => [p.key, rnd(5) ? rnd(200000) / 100 * (1 + rnd(40)) : 0]));

test('sample totals are what they were before rate lists', () => near(priceScene(fresh('hall')).totalUSD, 40 * 45 + 40 * 48 + 400 * 52 + 400 * 6 + (450 + 72 * 42 + 180) + priceScene(fresh('hall')).lineItems.filter(l => /sofa|curtains|arch|Aisle|Chandeliers|flowers/.test(`${l.name} ${l.specs}`)).reduce((s, l) => s + l.subtotalUSD, 0)));
test('keys and names in the price list are unique', () => {
  assert.strictEqual(new Set(items.map(p => p.key)).size, items.length);
  assert.strictEqual(new Set(items.map(p => p.name.toLowerCase())).size, items.length);
  items.forEach(p => assert.ok(p.usd > 0 && p.name && p.unit && p.group && p.key === p.key.toLowerCase(), p.key));
});
test('the price list shows the prices the bill uses, and every bill line is in it', () => {
  const known = new Map(items.map(p => [p.key, p.usd]));
  TYPES.map(fresh).concat(hall()).forEach(s => priceScene(s).lineItems.forEach(l => {
    assert.ok(l.keys.length && l.keys.every(k => known.has(k)), l.name);
    if (l.keys.length === 1 && !l.keys[0].startsWith('aisle')) near(l.unitRateUSD, known.get(l.keys[0]), l.name);
  }));
});
test('an INR rate comes back as the number typed', () => [1, 7, 149, 149.5, 1250.55, 99999, 125000, 12345678].forEach(n => {
  use({ rates: { 'item.sofa_3': n } });
  assert.strictEqual(run("formatRate(itemPrice('sofa_3'))"), `₹${n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0 })}`);
}));
test('every price in the list can be changed, and only its own lines move', () => items.forEach(p => {
  use({ currency: 'USD', rates: { [p.key]: 7777 } });
  near(run('rate')(p.key, p.usd), 7777, p.key);
  assert.strictEqual(items.filter(q => run('rate')(q.key, q.usd) !== q.usd).length, 1);
}));
test('full list: total is the sum of lines, all lines real, with hand-worked chairs', () => {
  use({ currency: 'USD', rates: Object.fromEntries(items.map(p => [p.key, 10])) });
  const s = fresh('hall'), cost = priceScene(s), line = n => cost.lineItems.find(l => l.name === n);
  near(cost.totalUSD, cost.lineItems.reduce((t, l) => t + l.unitRateUSD * l.count, 0));
  assert.ok(run('allReal')(cost));
  near(line('Chairs').unitRateUSD, 30, 'chair + gold + velvet');
  near(line('Stage platform').unitRateUSD, 10 + 72 * 10 + 10);
  near(line('Stage curtains').unitRateUSD, 10 + s.stage.curtains.length * 10);
});
test('a vendor chair price has no sample gold frame added to it', () => {
  use({ rates: { 'chair.chiavari': 150 } });
  assert.strictEqual(run("formatRate(calculateChairUnitPrice('chiavari', 0xd4af37, 0x721121))"), '₹150');
  use({ rates: { 'chair.chiavari': 150, 'extra.gold': 40 } });
  assert.strictEqual(run("formatRate(calculateChairUnitPrice('chiavari', 0xd4af37, 0x721121))"), '₹190');
  use({ rates: { 'extra.gold': 83 } });
  near(run("calculateChairUnitPrice('chiavari', 0xd4af37, 0)"), 36);
  assert.strictEqual(priceScene(fresh('hall')).lineItems.find(l => l.name === 'Chairs').real, false);
});
test('percent moves samples only, and they stay samples', () => {
  use({ percent: 10, rates: { 'sofa.1': 8300 } });
  near(run("tablePrice(0.9)"), 49.5); near(run('sofaPrice(1)'), 100);
  const cost = priceScene(fresh('hall'));
  assert.ok(cost.lineItems.filter(l => l.real).every(l => l.name === 'Stage sofa'));
});
test('a rate of 0 keeps the line in the bill', () => {
  use({ rates: { 'item.sofa_3': 0 } });
  const l = priceScene(fresh('living')).lineItems.find(x => x.name === 'Sofa, 3 seats');
  assert.ok(l && l.subtotalUSD === 0 && l.real);
  use({ rates: Object.fromEntries(items.map(p => [p.key, 0])) });
  priceScene(fresh('living')).lineItems.forEach(x => assert.strictEqual(x.percentOfTotal, 0));
});
test('the solver keeps its promise with random rates in every room', () => TYPES.forEach(t => [30, 70, 100].forEach(share => {
  use({ percent: rnd(200) - 90, rates: randomRates(share) });
  const state = t === 'hall' ? hall() : fresh(t), now = priceScene(state).totalUSD;
  [0.3, 0.6, 0.85, 1.2].forEach(f => ['balanced', 'economy', 'luxury'].forEach(mode => {
    const p = run('planForBudget')(state, now * f, mode, {});
    if (!p.state) { assert.ok(p.minUSD > now * f); return; }
    near(priceScene(p.state).totalUSD, p.costUSD);
    if (p.possible) assert.ok(p.costUSD <= now * f + 0.5, `${t} ${mode} ${f}`);
    if (mode !== 'luxury') assert.ok(p.costUSD <= now + 0.01, 'never dearer than now');
    p.changes.forEach(c => assert.ok(!/saves (₹|\$)?-/.test(c), c));
  }));
})));

const full = (over = {}) => clean({ name: 'Mine', rates: { 'item.sofa_3': 125000, 'table.standard': 450.5, 'floor.standard_carpet': 0 }, ...over });
const read = run('readRatesCsv'), csv = run('ratesToCsv');
test('CSV round trip, with BOM, for an empty and a full list', () => [full(), full({ rates: {} }), full({ rates: randomRates(100) })].forEach(l => {
  const text = csv(l), to = full({ rates: {} }), r = read(text, to);
  assert.strictEqual(text.charCodeAt(0), 0xfeff);
  assert.deepStrictEqual(plain(to.rates), plain(l.rates));
  assert.deepStrictEqual(plain(r), { read: Object.keys(l.rates).length, skipped: [] });
}));
test('amounts as people write them', () => Object.entries({ '1,25,000': 125000, '₹1,25,000.50': 125000.5, 'Rs. 450/-': 450, 'rs450': 450, ' 1 250 ': 1250, '45,50': 45.5, '1.250,50': 1250.5, '1,250': 1250, '$12.5': 12.5, '?300': 300, '450 INR': 450, 0: 0, '': null, '  ': null, '-5': NaN, abc: NaN, '1e9': NaN, '999999999999': NaN, '=1+1': NaN, '1.2.3': NaN }).forEach(([t, n]) => assert.ok(Object.is(run('parseAmount')(t), n), `${t} gave ${run('parseAmount')(t)}`)));
test('sheets from other programs: semicolons, tabs, quotes, names only, key lost', () => {
  const l = full({ rates: {} });
  assert.strictEqual(read('sep=;\r\nItem;My rate\r\nArmchair;"1,25,000"\r\n"DINING chair";₹45,50\r\n', l).read, 2);
  assert.strictEqual(l.rates['item.armchair'], 125000); assert.strictEqual(l.rates['item.dining_chair'], 45.5);
  read('\ufeffkey\titem\tunit\trate\r\nitem.pouf\tx\t\t99\r\n', l); assert.strictEqual(l.rates['item.pouf'], 99);
  read('Fridge,30000', l); assert.strictEqual(l.rates['item.fridge'], 30000);
  read('item,rate (USD)\nMandir,10', l); assert.strictEqual(l.rates['item.mandir'], 830);
});
test('bad lines are reported, empty rates change nothing', () => {
  const l = full(), r = plain(read('key,item,unit,rate\nitem.sofa_3,Sofa,,\n,Spaceship,,100\nitem.rug,Rug,,cheap\nitem.rug,Rug,,-5\n\n,,,\nitem.pouf,Pouf,,20', l));
  assert.strictEqual(r.read, 1); assert.strictEqual(l.rates['item.sofa_3'], 125000);
  assert.deepStrictEqual(r.skipped, ['Line 3: no item called “spaceship”', 'Line 4: “cheap” is not a price', 'Line 5: “-5” is not a price']);
  ['', '\ufeff', '"', '"""', ',,,\n;;;', 'a"b,"c\nd'].forEach(t => read(t, l));
  assert.strictEqual(l.rates['__proto__'].constructor, l.rates.constructor);
});
test('formulas are neutralised on the way out', () => {
  const cell = run('csvCell');
  ['=1+1', '+1', '-1', '@x', '\tx'].forEach(v => assert.ok(cell(v).replace(/^"/, '').startsWith("'")));
  assert.strictEqual(cell('a "b", c'), '"a ""b"", c"');
});
test('sheet bytes: UTF-8, UTF-16 and old Windows letters', () => {
  const d = run('decodeSheet');
  assert.strictEqual(d(Buffer.from('m²', 'utf8')), 'm²'); assert.strictEqual(d(Buffer.from('m²', 'latin1')), 'm²');
  assert.strictEqual(d(Buffer.concat([Buffer.from([255, 254]), Buffer.from('m²', 'utf16le')])).trim(), 'm²');
  assert.throws(() => d(Buffer.from('PK\x03\x04')), /workbook/);
});
test('bad lists are cleaned', () => {
  [null, 5, 'x', [], undefined].forEach(v => assert.strictEqual(clean(v), null));
  const l = clean({ id: '<b>', name: { a: 1 }, city: 'x'.repeat(500), phone: '98<script>', currency: 'EUR', percent: 1e9, updated: 'now', rates: { 'item.rug': '5', 'item.pouf': -1, 'item.sofa_3': Infinity, 'item.bench': 1e99, 'item.fridge': 12.345, constructor: 5, 'item.nope': 5 } });
  assert.ok(/^[a-z0-9]{4,20}$/.test(l.id)); assert.strictEqual(l.name, 'My rates'); assert.strictEqual(l.city.length, 40);
  assert.strictEqual(l.phone, '98'); assert.strictEqual(l.currency, 'INR'); assert.strictEqual(l.percent, 300);
  assert.deepStrictEqual(plain(l.rates), { 'item.fridge': 12.35 });
  assert.strictEqual(clean({ percent: -500 }).percent, -90);
});
test('odd style names from a bad design still have a price', () => {
  const s = fresh('hall'); s.chandeliers.style = s.walkway.style = s.chairs.style = s.stage.floralDecor.archType = 'constructor';
  assert.ok(Number.isFinite(priceScene(s).totalUSD));
});
test('storage: at most 30 lists, no doubles, junk ignored', () => {
  saved['studio:rates'] = JSON.stringify([null, 3, { id: 'aaaa', name: 'A' }, { id: 'aaaa', name: 'B' }, ...Array.from({ length: 50 }, (_, i) => ({ id: `list${i}`, name: `L${i}` }))]);
  run('loadRateLists()'); assert.ok(run('rateLists.length') <= 30); assert.strictEqual(run("rateLists.filter(l => l.id === 'aaaa').length"), 1);
  ['{', '5', '{"a":1}'].forEach(t => { saved['studio:rates'] = t; run('loadRateLists()'); assert.strictEqual(run('rateLists.length'), 0); });
});
test('a design carries its rates to a device without the list, and no phone number', () => {
  ctx.__s = fresh('hall'); run('sceneState = __s');
  const mine = use({ id: 'mylist', name: 'Sharma', city: 'Jaipur', phone: '98', percent: 5, rates: randomRates(100) }), total = priceScene(ctx.__s).totalUSD;
  const doc = plain(run('ratesForDocument()'));
  assert.ok(!('phone' in doc)); assert.ok(Object.keys(doc.rates).length < Object.keys(mine.rates).length);
  ctx.__d = doc; run('activeRates = ratesOfDesign(__d)');
  assert.ok(run('activeRates.copy')); near(priceScene(ctx.__s).totalUSD, total);
  assert.deepStrictEqual(plain(run('ratesForDocument()')), doc);
  run('activeRates = null'); assert.strictEqual(run('ratesForDocument()'), undefined); assert.strictEqual(run('ratesOfDesign(undefined)'), null);
  ctx.__m = mine; run('rateLists = [__m]; activeRates = ratesOfDesign(__d)'); assert.strictEqual(run('activeRates'), mine);
});
test('notes say how many prices are real', () => {
  const s = fresh('living'), n = priceScene(s).lineItems.length, note = () => run('rateNote')(priceScene(s));
  assert.strictEqual(note(), 'All prices are sample prices, not a vendor quotation.');
  use({ name: 'Sharma Decorators', city: 'Jaipur', rates: { 'item.sofa_3': 5 } });
  assert.strictEqual(note(), `1 of ${n} prices is from Sharma Decorators, Jaipur; the rest are samples, not a vendor quotation.`);
  use({ name: 'S', rates: Object.fromEntries(items.map(p => [p.key, 5])) });
  assert.strictEqual(note(), 'All prices are rates from S.');
  assert.strictEqual(run('totalLabel')(priceScene(s)), 'Total');
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
