// index.html and admin.html load every file they need, in an order that works. Run: node tests/page.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0, failed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log('FAIL', name + '\n     ' + e.message); } };
const page = read('index.html'), admin = read('admin.html');
const links = html => [...html.matchAll(/(?:src|href)="((?!https?:|data:|#)[^"]+?\.(?:js|css))(\?v=\d+)?"/g)].map(m => [m[1], m[2]]);
const own = links(page).map(l => l[0]), at = f => { const i = own.indexOf(f); assert.ok(i >= 0, `${f} is not in index.html`); return i; };

test('every linked file exists, once, with a version', () => [page, admin].forEach(html => {
  const all = links(html);
  all.forEach(([f, v]) => { assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is missing`); assert.ok(v, `${f} has no ?v=`); });
  assert.strictEqual(new Set(all.map(l => l[0])).size, all.length);
}));
test('no script or style is forgotten', () => {
  const linked = new Set([...own, ...links(admin).map(l => l[0])]);
  const there = [...fs.readdirSync(ROOT).filter(f => f.endsWith('.js')), ...fs.readdirSync(path.join(ROOT, 'css')).map(f => `css/${f}`)];
  assert.deepStrictEqual(there.filter(f => !linked.has(f)), []);
});
test('files come after the ones they add to', () => {
  const parts = fs.readdirSync(ROOT).filter(f => /^furniture-.*\.js$/.test(f));
  assert.ok(parts.length >= 5);
  parts.forEach(f => { assert.ok(at('models.js') < at('furniture.js') && at('furniture.js') < at(f), f); assert.ok(at(f) < at('rooms.js'), f); });
  ['commands.js', 'studio.js', 'master.js', 'itemtools.js', 'planscreen.js', 'home.js', 'enquiry.js'].forEach(f => assert.ok(at(f) > at('app.js'), f));
  assert.ok(at('planask.js') < at('planscreen.js'));
});
test('no id is used twice', () => {
  const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
