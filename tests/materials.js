// Run with: node tests/materials.js   (no packages needed)
// Checks the sums behind the photo textures: fair colours and texture places in metres.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');

const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
class Vector3 { constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); } toArray() { return [this.x, this.y, this.z]; } }
class BufferAttribute { constructor(array, size) { this.array = array; this.count = array.length / size; } }
class BufferGeometry {
  constructor() { this.attributes = {}; this.index = null; }
  setAttribute(k, v) { this.attributes[k] = v; }
  setIndex(i) { this.index = i; }
  computeBoundingBox() {
    const p = this.attributes.position.array, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
    p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
    this.boundingBox = { getSize: () => new Vector3(...hi.map((h, i) => h - lo[i])) };
  }
}
const THREE = new Proxy({ Vector3, BufferAttribute, BufferGeometry }, { get: (t, k) => t[k] || anything });
const ctx = vm.createContext({ THREE, window: { innerWidth: 1440 }, document: anything, Models: anything, Hooks: { setup: [], frame: [] }, console });
vm.runInContext(fs.readFileSync(path.join(root, 'materials.js'), 'utf8'), ctx, { filename: 'materials.js' });
const S = vm.runInContext('Surfaces', ctx);

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };
const linear = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const lightOf = (counts, curve) => counts.reduce((s, n, i) => s + n * linear(curve[i] / 255), 0) / counts.reduce((s, n) => s + n, 0);

test('a toned picture always has the asked average light', () => {
  const narrow = Array.from({ length: 256 }, (_, i) => Math.exp(-((i - 40) ** 2) / 50)), wide = Array.from({ length: 256 }, (_, i) => 1 + i % 7);
  [narrow, wide].forEach(counts => Object.values(S.KINDS).forEach(k => {
    const got = lightOf(counts, S.toneCurve(counts, k.contrast, k.mean));
    assert.ok(Math.abs(got - k.mean) < 0.01, `wanted ${k.mean}, got ${got}`);
  }));
});
test('toning keeps light parts lighter than dark parts', () => {
  const c = S.toneCurve(new Array(256).fill(1), 1.3, 0.75);
  for (let i = 1; i < 256; i++) assert.ok(c[i] >= c[i - 1]);
});
test('a one-colour or empty picture does not break it', () => {
  const one = new Array(256).fill(0); one[90] = 5;
  assert.ok(Math.abs(linear(S.toneCurve(one, 2, 0.8)[90] / 255) - 0.8) < 0.01);
  assert.strictEqual(S.toneCurve(new Array(256).fill(0), 1, 0.8).length, 256);
});
test('every floor choice has a kind, and every photo is on disk', () => {
  const kinds = { italian_white_marble: 'marble', white_marble: 'marble', dark_marble: 'darkMarble', hardwood_walnut: 'parquet', polished_wood: 'parquet', heritage_floral_carpet: 'floral', red_velvet_carpet: 'carpet', standard_carpet: 'carpet', 'not a floor': 'marble' };
  Object.entries(kinds).forEach(([style, kind]) => assert.strictEqual(S.floorKind(style), kind, style));
  const files = Object.values(S.KINDS).flatMap(k => [k.photo, k.color, k.files && `${k.files}_color`, ...[k.files || k.bumps].filter(Boolean).flatMap(b => [`${b}_normal`, `${b}_rough`])]).filter(Boolean);
  files.forEach(f => assert.ok(fs.existsSync(path.join(root, 'assets/textures', `${f}.jpg`)), f));
});

// A 2 x 1 square facing +y joined along its long side to a 2 x 1 square facing +z
const step = () => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 1, 0, 2, 1, 0, 0, 1, 1, 2, 1, 1, 0, 0, 1, 2, 0, 1]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(18), 3));
  g.setIndex(new BufferAttribute(new Uint32Array([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]), 1));
  return g;
};
const edges = (g, k) => { // [metres, metres on the texture] for each triangle side
  const p = g.attributes.position.array, uv = g.attributes.uv.array, out = [];
  for (let t = 0; t < g.index.array.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = g.index.array[t + e], b = g.index.array[t + (e + 1) % 3];
    out.push([Math.hypot(...[0, 1, 2].map(i => (p[a * 3 + i] - p[b * 3 + i]) * k)), Math.hypot(uv[a * 2] - uv[b * 2], uv[a * 2 + 1] - uv[b * 2 + 1])]);
  }
  return out;
};
test('texture places are in metres, also when a part is scaled', () => [1, 0.5].forEach(k => {
  const g = S.unwrap(step(), new Vector3(k, k, k), 'linen', 3);
  edges(g, k).forEach(([metres, onTexture]) => assert.ok(Math.abs(metres - onTexture) < 1e-5, `${metres} became ${onTexture}`));
}));
test('points on a bend are doubled, others are not', () => assert.strictEqual(S.unwrap(step(), new Vector3(1, 1, 1), 'linen', 0).attributes.position.count, 8));
test('wood grain runs along the longest side', () => {
  const g = S.unwrap(step(), new Vector3(1, 1, 1), 'oak', 0), p = g.attributes.position.array, uv = g.attributes.uv.array;
  for (let i = 0; i < g.attributes.position.count; i++) assert.ok(Math.abs(p[i * 3] - uv[i * 2 + 1]) < 1e-6);
});
test('geometry without an index works', () => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3));
  assert.deepStrictEqual(Array.from(S.unwrap(g, new Vector3(1, 1, 1), 'velvet', 0).index.array), [0, 1, 2]);
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
