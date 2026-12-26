// Run with: node tests/seats.js   (no packages needed)
// Sofas, chairs, stools and beds. First the entries, then the real shapes: those are built
// with three.js in a headless Edge or Chrome, if there is one (it needs the network for three.js).
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), assert = require('assert'), { spawn } = require('child_process'), { pathToFileURL } = require('url');
const root = path.join(__dirname, '..'), FILES = ['models', 'furniture', 'furniture-seating', 'furniture-beds'];
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, console });
const load = f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` });
load('models'); load('furniture');
const before = vm.runInContext('Object.fromEntries(Object.entries(Furniture.ITEMS).map(([id, d]) => [id, { name: d.name, price: d.price, size: d.size.join(), c: (d.colors || []).join(), words: d.words.join() }]))', ctx);
load('furniture-seating'); load('furniture-beds');
const F = vm.runInContext('Furniture', ctx), ITEMS = F.ITEMS, ours = Object.entries(ITEMS).filter(([, d]) => ['Seating', 'Beds'].includes(d.group));

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 30).join('\n     ')}`); } };

test('everything asked for is there', () => {
  ['armchair', 'sofa_2', 'sofa_3', 'sofa_l_left', 'sofa_l_right', 'sofa_u', 'sofa_chesterfield', 'chaise_longue', 'recliner_sofa', 'sofa_bed', 'sofa_modular', 'sofa_wooden', 'sofa_wedding_wing', 'sofa_wedding_shell', 'sofa_wedding_carved',
    'chair_parsons', 'chair_wing', 'chair_rocking', 'chair_lounge', 'chair_folding', 'chair_banquet', 'chiavari_chair', 'chair_ghost', 'chair_throne_pair', 'chair_bean_bag', 'chair_jhoola', 'bar_stool_wood',
    'bed_panel', 'bed_tufted', 'bed_poster', 'bed_platform', 'bed_storage', 'bed_bunk', 'bed_round', 'bed_low', 'bed_daybed'].forEach(id => assert.ok(ITEMS[id], id));
});
test('older designs open the same: names, prices, colours and floor sizes stay', () => Object.entries(before).forEach(([id, b]) => {
  const d = ITEMS[id];
  assert.strictEqual(d.name, b.name, id); assert.strictEqual(d.price, b.price, id); assert.strictEqual((d.colors || []).join(), b.c, id);
  assert.strictEqual(d.size.slice(0, 2).join(), b.size.split(',').slice(0, 2).join(), id);
  b.words.split(',').filter(Boolean).forEach(w => assert.ok(d.words.includes(w), `${id} lost the word ${w}`));
}));
test('every entry has a kind, a price, three sizes and a second colour that is a number', () => ours.forEach(([id, d]) => {
  assert.ok(['sofa', 'chair', 'bed'].includes(d.family) && d.variant && d.price > 0 && d.size.length === 3 && d.size.every(v => v > 0.2 && v < 5), id);
  assert.ok(d.words.length && d.words.every(w => w === w.toLowerCase()), `${id} words`);
  if (d.colors2) assert.ok(d.colors2.length > 1 && d.colors2.every(Number.isInteger) && new Set(d.colors2).size === d.colors2.length, `${id} colors2`);
  if (d.colors) assert.ok(new Set(d.colors).size === d.colors.length, `${id} colours twice`);
}));
test('no two kinds of a family have the same short name, and no word means two things', () => {
  const kinds = new Set(), words = new Map();
  ours.forEach(([id, d]) => { const k = `${d.family}|${d.variant}`; assert.ok(!kinds.has(k), k); kinds.add(k); });
  Object.entries(ITEMS).forEach(([id, d]) => d.words.forEach(w => { assert.ok(!words.has(w), `"${w}": ${words.get(w)} and ${id}`); words.set(w, id); }));
});
test('options: the first is the default size and price, ids differ', () => ours.filter(([, d]) => d.options).forEach(([id, d]) => {
  assert.strictEqual(d.options[0].size.join(), d.size.join(), id); assert.strictEqual(d.options[0].price, d.price, id);
  assert.strictEqual(new Set(d.options.map(o => o.id)).size, d.options.length, id);
  d.options.forEach(o => assert.ok(/^[a-z0-9_]+$/.test(o.id) && o.label && o.price > 0 && o.size.length === 3, `${id} ${o.id}`));
}));
test('beds that have sizes have single, double, queen and king, and a bigger one costs more', () => {
  const beds = ours.filter(([, d]) => d.family === 'bed' && (d.options || []).length === 4);
  assert.ok(beds.length >= 7);
  beds.forEach(([id, d]) => { assert.strictEqual(d.options.map(o => o.id).join(), 'king,queen,double,single', id); d.options.slice(1).forEach((o, i) => assert.ok(o.size[0] < d.options[i].size[0] && o.price < d.options[i].price, `${id} ${o.id}`)); });
});
test('a cheaper swap is really cheaper and exists', () => ours.forEach(([id, d]) => { if (d.swap) assert.ok(ITEMS[d.swap] && ITEMS[d.swap].price < d.price, `${id} to ${d.swap}`); }));
test('L shapes say that their whole box is taken', () => ['sofa_l_left', 'sofa_l_right', 'sofa_lounger_left', 'sofa_lounger_right', 'sofa_u', 'sofa_modular', 'sofa_curved', 'bed_round'].forEach(id => assert.ok(/taken/.test(ITEMS[id].note), id)));

// ---- real shapes, inside the browser
function shapes() {
  const out = [], bad = (id, text) => out.push(`${id}: ${text}`), box = new THREE.Box3();
  const look = (id, size, opts, slack, most) => {
    let g;
    try { g = Furniture.build(id, (Furniture.ITEMS[id].colors || [])[0], { size, ...opts }); } catch (e) { bad(id, e.message); return; }
    let tri = 0;
    g.traverse(o => {
      if (!o.isMesh) return;
      tri += o.geometry.index.count / 3;
      if (!o.geometry.attributes.position.array.every(Number.isFinite) || !o.geometry.attributes.normal.array.every(Number.isFinite)) bad(id, `not a number in the shape at ${size}`);
    });
    g.updateMatrixWorld(true);
    box.setFromObject(g);
    const [w, d, h] = size, over = [-w / 2 - box.min.x, box.max.x - w / 2, -d / 2 - box.min.z, box.max.z - d / 2, -box.min.y, box.max.y - h].map(v => Math.round(v * 1000) / 10);
    if (over.some((v, i) => v > (i > 4 ? slack * 1.6 : slack))) bad(id, `at ${size} it sticks out by ${over} cm (left, right, back, front, floor, top)`);
    if (!/round|basket/.test(id) && over.slice(0, 4).some(v => v < -9))  bad(id, `at ${size} it does not fill its place: ${over} cm`);
    // round beds and baskets stay round in a long box
    if (tri > most) bad(id, `${Math.round(tri)} triangles`);
  };
  const list = Object.entries(Furniture.ITEMS).filter(([, d]) => (d.group === 'Seating' || d.group === 'Beds') && !d.scales);
  list.forEach(([id, d]) => {
    (d.options || [{ size: d.size }]).forEach(o => look(id, o.size, { option: o.id }, 3, 17000));
    look(id, [d.size[0] * 1.4, d.size[1] * 1.15, d.size[2]], {}, 4, 24000);
    look(id, [d.size[0] * 0.75, d.size[1] * 0.85, d.size[2] * 0.95], {}, 6, 20000);
    [[0.5, 0.5, 0.5], [2, 2, 2], [2, 0.5, 1], [0.5, 2, 1]].forEach(k => { // the limits: only sound shapes are asked for
      const g = Furniture.build(id, 0x888888, { size: d.size.map((v, i) => v * k[i]) });
      g.traverse(o => { if (o.isMesh && !o.geometry.attributes.position.array.every(Number.isFinite)) bad(id, `not a number at ${k} times its size`); });
    });
  });
  // Both colours reach the model
  const tones = (id, a, b) => { const s = new Set(); Furniture.build(id, a, { color2: b }).traverse(o => { if (o.isMesh) s.add(o.material.color.getHex()); }); return s; };
  Object.entries(Furniture.ITEMS).filter(([, d]) => d.group === 'Seating' || d.group === 'Beds').forEach(([id, d]) => {
    if (d.colors && !tones(id, 0x123456, undefined).has(0x123456)) bad(id, 'the colour does not show');
    if (d.colors2 && !tones(id, 0x123456, 0x654321).has(0x654321)) bad(id, 'the second colour does not show');
  });
  return { count: list.length, out };
}

function browser() {
  const base = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  return [process.env.BROWSER_EXE, ...base.flatMap(b => [`${b}\\Microsoft\\Edge\\Application\\msedge.exe`, `${b}\\Google\\Chrome\\Application\\chrome.exe`]), '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => f && fs.existsSync(f));
}
function inBrowser(exe) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-')), page = path.join(dir, 'page.html');
  const three = /<script src="[^"]*three\.min\.js"[^>]*><\/script>/.exec(fs.readFileSync(path.join(root, 'index.html'), 'utf8'))[0];
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><body>${three}${FILES.map(f => `<script src="${pathToFileURL(path.join(root, `${f}.js`))}"></script>`).join('')}<script>let r; try { r = (${shapes})(); } catch (e) { r = { error: String(e.stack) }; } const p = document.createElement('pre'); p.textContent = 'RES' + 'ULT' + encodeURIComponent(JSON.stringify(r)) + 'END'; document.body.append(p);</script>`);
  return new Promise(done => {
    const p = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${path.join(dir, 'profile')}`, '--dump-dom', pathToFileURL(page).href], { stdio: ['ignore', 'pipe', 'ignore'] });
    let text = '';
    const timer = setTimeout(() => p.kill(), 120000);
    p.stdout.on('data', t => { text += t; });
    p.on('close', () => { clearTimeout(timer); setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* the browser still holds a file */ } }, 500); const m = /RESULT([^<]*)END/.exec(text); done(m ? JSON.parse(decodeURIComponent(m[1])) : null); });
  });
}
(async () => {
  const exe = browser(), r = exe && await inBrowser(exe);
  if (!r) console.log('NOT CHECKED: the real shapes. No Edge or Chrome was found, or it gave no answer.');
  else test(`the shapes of ${r.count} models fit their sizes`, () => { assert.ok(!r.error, r.error); assert.strictEqual(r.out.length, 0, r.out.join('\n')); });
  console.log(`${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
})();
