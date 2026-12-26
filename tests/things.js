// Run with: node tests/things.js   (no packages needed)
// Tables, windows, doors, TVs and event items. First the catalogue rules, then the
// real models: a browser on this computer (Edge or Chrome, without a window) builds
// every kind, option and some own sizes and measures them. Without a browser or without
// internet for three.js that part is left out, and the last line says so.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), http = require('http'), os = require('os');
const { spawn } = require('child_process');
const root = path.join(__dirname, '..'), FILES = ['models', 'furniture', 'furniture-tables', 'furniture-openings', 'furniture-events'];

const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, console });
const load = f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` });
FILES.slice(0, 2).forEach(load);
const before = JSON.parse(vm.runInContext('JSON.stringify(Furniture.ITEMS)', ctx)), builders = vm.runInContext('Object.fromEntries(Object.entries(Furniture.ITEMS).map(([k, d]) => [k, d.build]))', ctx);
FILES.slice(2).forEach(load);
const ITEMS = vm.runInContext('Furniture.ITEMS', ctx), mine = Object.keys(ITEMS).filter(t => ITEMS[t].build !== builders[t]);

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b}`);

test('ids that existed are still there, with the same size, price, place on the wall and words', () => {
  Object.entries(before).forEach(([t, d]) => {
    assert.ok(ITEMS[t], `${t} is gone`);
    assert.deepStrictEqual([...ITEMS[t].size].map(v => Math.round(v * 100) / 100).map((v, i) => Math.abs(v - d.size[i]) < 0.045), [true, true, true], `${t}: ${ITEMS[t].size} was ${d.size}`);
    ['price', 'mount', 'y', 'group'].forEach(k => assert.strictEqual(ITEMS[t][k], d[k], `${t} ${k}`));
    assert.deepStrictEqual([...ITEMS[t].words], d.words, t);
    if (d.colors) assert.strictEqual(ITEMS[t].colors[0], d.colors[0], `${t}: first colour`);
  });
});
test('every kind has what the app needs', () => mine.forEach(t => {
  const d = ITEMS[t];
  ['name', 'group', 'family', 'variant'].forEach(k => assert.ok(typeof d[k] === 'string' && d[k], `${t}: ${k}`));
  assert.ok(d.price > 0 && d.size.length === 3 && d.size.every(v => v > 0) && d.words.length, t);
  ['colors', 'colors2'].forEach(k => d[k] && assert.ok(d[k].length > 1 && d[k].every(c => Number.isInteger(c) && c >= 0 && c <= 0xffffff) && new Set(d[k]).size === d[k].length, `${t}: ${k}`));
  if (d.mount === 'wall') assert.ok(d.y >= 0, t);
}));
test('options: the first one is the default, ids are safe in a price key, texts and sizes differ', () => mine.filter(t => ITEMS[t].options).forEach(t => {
  const d = ITEMS[t];
  assert.deepStrictEqual([...d.options[0].size], [...d.size], t);
  assert.strictEqual(d.options[0].price, d.price, t);
  d.options.forEach(o => { assert.match(o.id, /^[a-z0-9_]+$/, `${t} ${o.id}`); assert.ok(o.price > 0 && o.label && o.size.every(v => v > 0), `${t} ${o.id}`); });
  assert.strictEqual(new Set(d.options.map(o => o.id)).size, d.options.length, t);
  assert.strictEqual(new Set(d.options.map(o => o.label)).size, d.options.length, t);
}));
test('no word means two things', () => {
  const seen = new Map();
  Object.entries(ITEMS).forEach(([t, d]) => d.words.forEach(w => { assert.ok(!seen.has(w), `"${w}": ${seen.get(w)} and ${t}`); seen.set(w, t); }));
});
test('names differ, and texts carry no dash as decoration', () => {
  const names = Object.values(ITEMS).map(d => d.name);
  assert.strictEqual(new Set(names).size, names.length);
  mine.forEach(t => [ITEMS[t].name, ITEMS[t].variant, ...(ITEMS[t].options || []).map(o => o.label)].forEach(s => assert.ok(!/[–—]| - /.test(s), s)));
});
test('TVs have the true size of their screen', () => {
  const list = ITEMS.wall_tv.options;
  assert.deepStrictEqual([...list].map(o => +o.id).sort((a, b) => a - b), [32, 43, 50, 55, 65, 75, 85, 98]);
  assert.strictEqual(list[0].id, '65');
  list.forEach(o => near(Math.hypot(o.size[0] - 0.012, o.size[2] - 0.012) / 0.0254, +o.id, 0.1, `${o.id} inch`));
  ['wall_tv', 'tv_stand', 'tv_unit'].forEach(t => { assert.ok(ITEMS[t].brands.length >= 10); assert.ok(ITEMS[t].brands.every(b => b.length <= 30)); const p = [...ITEMS[t].options].sort((a, b) => a.id - b.id).map(o => o.price); assert.deepStrictEqual(p, [...p].sort((a, b) => a - b), t); });
});
test('windows can go without a curtain and have a frame colour, doors too', () => Object.entries(ITEMS).filter(([, d]) => ['window', 'door'].includes(d.family)).forEach(([t, d]) => {
  assert.ok(d.colors && d.colors2, t);
  assert.strictEqual(d.mount, 'wall', t);
  if (d.family === 'window') assert.ok(d.options.some(o => o.id === 'plain') && d.options.some(o => o.id === 'curtain'), t);
}));
test('things to stand on or under a table do not collide with it', () => ['dance_floor', 'red_carpet', 'centrepiece_tall', 'centrepiece_candles'].forEach(t => assert.strictEqual(ITEMS[t].flat, true, t)));

// ------------------------------------------------------ the real models
const PAGE = `<!doctype html><meta charset="utf-8"><body><script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js" integrity="sha384-CI3ELBVUz9XQO+97x6nwMDPosPR5XvsxW2ua7N1Xeygeh1IxtgqtCkGfQY9WWdHu" crossorigin="anonymous"></script>
${FILES.map(f => `<script src="/${f}.js"></script>`).join('')}<script>(async () => {
  const out = [], mine = ${JSON.stringify(mine)};
  const measure = (t, size, option, c, c2) => {
    const row = { t, option, size };
    try {
      const node = Furniture.build(t, c, { size, option, color2: c2 }), box = new THREE.Box3(), was = new THREE.Box3(), colours = new Set();
      node.updateMatrixWorld(true);
      let tris = 0, meshes = 0, bad = 0;
      node.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position.array, n = o.geometry.attributes.normal.array; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i]) || !Number.isFinite(n[i])) bad++; if (o.material.blending === THREE.AdditiveBlending) bad++; if (o.material.blending !== THREE.CustomBlending) box.union(was.setFromObject(o)); tris += o.geometry.index.count / 3; meshes++; if (o.material.color) colours.add(o.material.color.getHex()); });
      Object.assign(row, { min: box.min.toArray(), max: box.max.toArray(), tris, meshes, bad, colours: [...colours] });
    } catch (e) { row.error = String(e.stack || e); }
    out.push(row);
    return row;
  };
  if (window.THREE) for (const t of mine) {
    const d = Furniture.ITEMS[t], c = d.colors && d.colors[0];
    (d.options || [{ size: d.size }]).forEach(o => measure(t, o.size, o.id, c));
    if (d.resize !== false) { measure(t, d.size.map(v => v * 0.5), undefined, c).own = true; measure(t, d.size.map(v => v * 2), undefined, c).own = true; }
    if (d.colors) measure(t, d.size, undefined, 0x123456, d.colors2 && 0x654321).tint = true;
  }
  fetch('/done', { method: 'POST', body: JSON.stringify(window.THREE ? out : null) });
})();</script>`;

function browser() {
  const places = process.platform === 'win32'
    ? [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean).flatMap(p => [`${p}\\Microsoft\\Edge\\Application\\msedge.exe`, `${p}\\Google\\Chrome\\Application\\chrome.exe`])
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  return places.find(p => fs.existsSync(p));
}

function measured() {
  const exe = browser();
  if (!exe) return Promise.resolve(null);
  return new Promise(done => {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'things-')), server = http.createServer((q, a) => {
      if (q.method === 'POST') { let body = ''; q.on('data', d => { body += d; }).on('end', () => { a.end(); finish(JSON.parse(body)); }); return; }
      const f = FILES.find(n => q.url === `/${n}.js`);
      if (f) a.setHeader('Content-Type', 'text/javascript');
      a.end(f ? fs.readFileSync(path.join(root, `${f}.js`)) : q.url === '/' ? PAGE : '');
    });
    let child, timer;
    const finish = rows => { clearTimeout(timer); child.once('exit', () => { server.close(); server.closeAllConnections(); setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* the browser still holds a file */ } done(rows); }, 500); }); child.kill(); };
    server.listen(0, '127.0.0.1', () => {
      child = spawn(exe, ['--headless=new', '--no-first-run', '--disable-gpu', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
      timer = setTimeout(() => finish(null), 120000);
    });
  });
}

(async () => {
  const rows = await measured();
  if (rows) {
    const name = r => `${r.t}${r.option ? ` ${r.option}` : ''} ${r.size.map(v => +v.toFixed(2)).join(' x ')}`, each = fn => { const wrong = rows.map(fn).filter(Boolean); assert.ok(!wrong.length, wrong.slice(0, 12).join('\n')); };
    test('every kind, option and own size can be built', () => each(r => r.error && `${name(r)}: ${r.error}`));
    test('no broken points or normals', () => each(r => r.bad && `${name(r)}: ${r.bad}`));
    test('a model is as large as the catalogue says', () => each(r => {
      const wall = ITEMS[r.t].mount === 'wall', got = [r.max[0] - r.min[0], r.max[2] - (wall ? 0 : r.min[2]), r.max[1]];
      return got.some((v, i) => Math.abs(v - r.size[i]) > 0.011) && `${name(r)}: ${got.map(v => v.toFixed(3))}`;
    }));
    test('it stands on the floor, in the middle, and not inside the wall', () => each(r => {
      const wall = ITEMS[r.t].mount === 'wall', low = /^centrepiece/.test(r.t) && r.option !== 'floor' ? 0.4 : 0;
      return (r.min[1] < -0.05 * Math.max(1, r.size[2] / ITEMS[r.t].size[2]) || (!low && r.min[1] > 0.07) || Math.abs(r.min[0] + r.max[0]) > 0.01 || (wall && r.min[2] < -0.03)) && `${name(r)}: from ${r.min.map(v => v.toFixed(3))} to ${r.max.map(v => v.toFixed(3))}`;
    }));
    test('light enough for a room full of them', () => each(r => (r.tris > (r.own || r.option ? 26000 : 18500) || r.meshes > 40) && `${name(r)}: ${r.tris} triangles, ${r.meshes} meshes`));
    test('both chosen colours are on the model', () => each(r => r.tint && ['0x123456', ...(ITEMS[r.t].colors2 ? ['0x654321'] : [])].some(c => !r.colours.includes(+c)) && !/marble|welcome/.test(r.t) && !(ITEMS[r.t].family === 'window' && ITEMS[r.t].options[0].id === 'plain') && `${name(r)}: ${r.colours.map(c => c.toString(16))}`));
  }
  console.log(`${passed} passed, ${failed} failed${rows ? ` (${rows.length} models measured)` : ', MODELS NOT MEASURED: no browser, or no internet for three.js'}`);
  process.exit(failed ? 1 : 0);
})();
