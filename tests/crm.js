// Run with: node tests/crm.js   (no packages needed)
// The page of the company app: sums like the server's, the whole catalogue in the price master,
// and what the studio sends with "Ask for a quote". Nothing is drawn; tests/crm_test.py tests the server.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const context = more => vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, indexedDB: anything, location: { hash: '', search: '', pathname: '/' }, console, setTimeout, clearTimeout, performance, TextDecoder, TextEncoder, CustomEvent: class {}, addEventListener() {}, fetch: () => new Promise(() => {}), ...more });
let failed = 0, passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.stack).split('\n').slice(0, 8).join('\n     ')}`); } };

(async () => {
  const page = context();
  vm.runInContext(read('admin.js'), page, { filename: 'admin.js' });
  const Admin = vm.runInContext('Admin', page), plain = v => JSON.parse(JSON.stringify(v));

  await test('sums while typing are those of the server, to the paisa', () => {
    let seed = 7;
    const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
    const cases = Array.from({ length: 400 }, () => ({ lines: Array.from({ length: rnd(7) }, () => ({ qty: rnd(9000) / [1, 10, 1000][rnd(3)], rate: rnd(20000000) / 100, gst: [0, 5, 12, 18, 28, 2.5][rnd(6)] })), discount: rnd(3) ? rnd(100000) / 100 : 0, kind: rnd(2) ? 'percent' : 'amount' }));
    const code = 'import sys, json; sys.path.insert(0, sys.argv[1]); sys.dont_write_bytecode = True; import crm; print(json.dumps([crm.totals(c["lines"], c["discount"], c["kind"]) for c in json.load(sys.stdin)]))';
    const server = JSON.parse(execFileSync('python', ['-B', '-c', code, root], { input: JSON.stringify(cases) }).toString());
    cases.forEach((c, i) => assert.deepStrictEqual(plain(Admin.totals(c.lines, c.discount, c.kind)), server[i], JSON.stringify(c)));
  });
  await test('amounts as people type them', () => {
    [['1,25,000', 125000], ['₹ 450/-', 450], ['Rs. 99.5', 99.5], ['', null], ['0', 0]].forEach(([t, n]) => assert.strictEqual(Admin.amount(t), n, t));
    ['abc', '-5', '1.2.3', '5 lakh', '1e5'].forEach(t => assert.ok(Number.isNaN(Admin.amount(t)), t));
  });
  await test('a cell cannot be a formula in Excel', () => {
    assert.strictEqual(Admin.safeCell('=1+1'), "'=1+1");
    assert.strictEqual(Admin.safeCell('+91 98'), "'+91 98");
    assert.strictEqual(Admin.safeCell(-5), '-5');
    assert.strictEqual(Admin.safeCell('a,"b"'), '"a,""b"""');
  });

  // The studio's files, as admin.js picks them from index.html
  const wanted = vm.runInContext(`${/const PARTS = (.*);/.exec(read('admin.js'))[1]}`, page);
  const files = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(s => wanted.test(s) && !s.startsWith('http')).map(s => s.split('?')[0]);
  const studio = context();
  await test('the parts of the studio run without the studio', () => {
    ['models.js', 'furniture.js', 'budget.js', 'app.js', 'studio.js', 'rates.js'].forEach(f => assert.ok(files.includes(f), f));
    files.forEach(f => vm.runInContext(read(f), studio, { filename: f }));
    // A new catalogue file must have a name the price master loads
    [...read('index.html').matchAll(/<script src="(furniture[^"?]*)/g)].forEach(m => assert.ok(files.includes(m[1]), m[1]));
  });
  await test('every item and every size has a price key the server takes', () => {
    const keys = plain(vm.runInContext(`[...priceItems().map(p => p.key), ...Object.entries(Furniture.ITEMS).flatMap(([t, d]) => ['item.' + t, ...(d.options || []).map(o => 'item.' + t + '.' + o.id)])]`, studio));
    const pattern = /PRICE_KEY = re\.compile\(r"(.*)"\)/.exec(read('crm.py'))[1];
    assert.ok(keys.length > 100);
    keys.forEach(k => assert.ok(new RegExp(`^(?:${pattern})$`).test(k), k));
  });
  await test('the names of stages, sources and modes are those of the server', () => {
    const js = read('admin.js'), py = read('crm.py');
    [['STAGES', 'STAGES'], ['SOURCES', 'SOURCES'], ['TYPES', 'EVENT_TYPES'], ['MODES', 'MODES']].forEach(([a, b]) => {
      const here = Object.keys(vm.runInContext(`(${new RegExp(`const ${a} = (\\{.*?\\});`).exec(js)[1]})`, page)).filter(Boolean);
      assert.deepStrictEqual(here, JSON.parse(new RegExp(`^${b} = (\\[.*\\])`, 'm').exec(py)[1]), a);
    });
  });
  await test('vendor rates and the home stay on the device when a quote is asked for', async () => {
    const sent = [], ctx = context({ fetch: async (url, o) => { sent.push([url, JSON.parse(o.body)]); return { ok: true, json: async () => ({ rev: 4 }) }; } });
    files.forEach(f => vm.runInContext(read(f), ctx, { filename: f }));
    vm.runInContext(read('enquiry.js'), ctx, { filename: 'enquiry.js' });
    vm.runInContext(`designDocument = () => ({ version: 1, id: 'abcd', name: 'Hall', state: sceneState, remembered: { secret: 1 }, home: { id: 'secret' }, budget: { target: 5, rates: { vendor: 'secret' } } }); showGlobalToast = () => {}; photo = () => { throw new Error('no picture'); };`, ctx);
    assert.strictEqual(await vm.runInContext(`Enquiry.keep({ place: 'enquiry', of: 'x', rev: 3 })`, ctx), true);
    assert.strictEqual(sent[0][0], '/api/admin/design/save');
    assert.ok(!JSON.stringify(sent).includes('secret'));
    assert.strictEqual(sent[0][1].rev, 3);
    assert.strictEqual(sent[0][1].picture, null);
  });

  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
