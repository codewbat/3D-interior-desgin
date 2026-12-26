// Run with: node tests/palette.js   (no packages needed)
// Colours from a photo: finding them, giving them to parts, and never changing the price.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'palette'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx), P = run('Palette'), fresh = id => JSON.parse(JSON.stringify(run('freshState')(id))), clean = s => JSON.parse(JSON.stringify(run('cleanState')(s)));

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };

// Bands of colour with a little noise, like a photo: [[colour, share], ...]
function picture(bands, size = 25600, alpha = 255) {
  const px = new Uint8ClampedArray(size * 4);
  let seed = 5, i = 0;
  const noise = () => (seed = seed * 16807 % 2147483647) % 13 - 6;
  bands.forEach(([c, share], k) => { const end = k === bands.length - 1 ? size : i + Math.round(share * size); for (; i < end; i++) px.set([(c >> 16) + noise(), (c >> 8 & 255) + noise(), (c & 255) + noise(), alpha], i * 4); });
  return px;
}
const WEDDING = picture([[0xf6f1e6, 0.4], [0x8c1c2e, 0.2], [0xd9a58a, 0.15], [0x101012, 0.1], [0xd4af37, 0.08], [0x2f6b4a, 0.07]]);
const has = (found, c, near = 0.05) => found.some(s => P.distance(s.color, c) < near);
const labels = parts => parts.map(p => p.key);

test('finds the colours of a picture and their share', () => {
  const found = P.extract(WEDDING);
  assert.ok(found.length >= 5 && found.length <= 6);
  [0x8c1c2e, 0xd4af37, 0x2f6b4a].forEach(c => assert.ok(has(found, c), c.toString(16)));
  assert.ok(Math.abs(found.find(s => P.distance(s.color, 0x8c1c2e) < 0.05).share - 0.2) < 0.02);
  assert.ok(found.every((s, i) => !i || found[i - 1].share >= s.share));
});
test('the same picture always gives the same colours', () => assert.deepStrictEqual(P.extract(WEDDING), P.extract(WEDDING)));
test('light and shade of one cloth are one colour', () => {
  const found = P.extract(picture([[0x8c1c2e, 0.3], [0x7d1828, 0.3], [0x2f4b8c, 0.4]])).filter(s => s.share);
  assert.strictEqual(found.length, 2);
});
test('one flat colour still gives five', () => {
  [0x8c1c2e, 0xffffff, 0x000000, 0x808080].forEach(c => { const f = P.extract(picture([[c, 1]])); assert.ok(f.length >= 5, `${c.toString(16)}: ${f.length}`); assert.strictEqual(new Set(f.map(s => s.color)).size, f.length); });
});
test('an empty or see-through picture gives nothing', () => { assert.strictEqual(P.extract(picture([[0xff0000, 1]], 400, 0)).length, 0); assert.strictEqual(P.extract(new Uint8ClampedArray(0)).length, 0); });
test('see-through pixels are not counted', () => { const px = picture([[0xff0000, 0.5], [0x1e3a8a, 0.5]]); for (let i = 0; i < px.length / 2; i += 4) px[i + 3] = 0; assert.ok(!has(P.extract(px), 0xff0000)); });
test('a busy picture takes under 100 ms', () => {
  const px = new Uint8ClampedArray(160 * 160 * 4); let s = 3;
  for (let i = 0; i < px.length; i++) px[i] = i % 4 === 3 ? 255 : (s = s * 16807 % 2147483647) % 256;
  // The best of a few, because other work on the computer also takes time
  const ms = Math.min(...Array.from({ length: 6 }, () => { const t = performance.now(); P.extract(px); return performance.now() - t; }));
  console.log(`busy picture: ${ms.toFixed(1)} ms`);
  assert.ok(ms < 100, `${ms} ms`);
});
test('skin, black and white do not become the curtains', () => {
  const state = fresh('hall'), found = P.extract(picture([[0xffffff, 0.35], [0xd9a58a, 0.35], [0x0a0a0a, 0.15], [0x1e3a8a, 0.06], [0x2f6b4a, 0.05], [0xc026d3, 0.04]]));
  for (let mix = 0; mix < P.MIXES; mix++) { const c = P.assign(found, P.partsOf(state), mix).curtains; [0xffffff, 0xd9a58a, 0x0a0a0a].forEach(no => assert.ok(P.distance(c, no) > 0.12, `mix ${mix}: ${c.toString(16)}`)); }
});

test('hall: every part gets a fitting colour', () => {
  const state = fresh('hall'), parts = P.partsOf(state), found = P.extract(WEDDING), plans = [];
  assert.deepStrictEqual([...labels(parts)], ['wall', 'curtains', 'stageSofa', 'cloth', 'cushion', 'sash', 'frame', 'flower', 'flower2']);
  for (let mix = 0; mix < P.MIXES; mix++) {
    const a = P.assign(found, parts, mix);
    plans.push(JSON.stringify(a));
    parts.forEach(p => assert.ok(a[p.key] === null || (Number.isInteger(a[p.key]) && a[p.key] >= 0 && a[p.key] <= 0xffffff), p.key));
    assert.ok(P.distance(a.wall, 0xffffff) < 0.12, 'walls are light');
    assert.ok(P.distance(a.wall, a.curtains) >= 0.195 && P.distance(a.cloth, a.cushion) >= 0.195 && P.distance(a.curtains, a.stageSofa) >= 0.195);
    assert.strictEqual(a.frame, 0xd4af37); // there is gold in the picture
  }
  assert.strictEqual(new Set(plans).size, P.MIXES, 'every mix is different');
  assert.ok(P.distance(P.assign(found, parts, 0).curtains, 0x8c1c2e) < 0.06);
});
test('hall: the frame stays when the picture has no metal or wood', () => { const s = fresh('hall'); assert.strictEqual(P.assign(P.extract(picture([[0x1e3a8a, 0.5], [0x2f6b4a, 0.5]])), P.partsOf(s)).frame, null); });
test('hall: colours are written everywhere they are read, and survive a check', () => {
  const s = fresh('hall'), parts = P.partsOf(s), a = P.assign(P.extract(WEDDING), parts), after = clean(P.apply(s, parts, a));
  assert.strictEqual(after.room.wallColor, a.wall);
  assert.strictEqual(after.stage.curtainColor, a.curtains); assert.strictEqual(after.stage.curtains.color, a.curtains);
  assert.strictEqual(after.stage.sofa.fabricColor, a.stageSofa); assert.strictEqual(after.tables.clothColor, a.cloth);
  assert.strictEqual(after.tables.wrapType, fresh('hall').tables.wrapType); assert.strictEqual(after.tables.wrapRoughness, fresh('hall').tables.wrapRoughness);
  parts.forEach(p => assert.strictEqual(P.current(after, p)[0], a[p.key], p.key));
});
test('hall: colour alone never changes the price, whatever the colour was', () => {
  [0x721121, 0x143622, 0xfdfbf7].forEach(cushion => {
    const s = fresh('hall'); s.chairs.cushionColor = cushion;
    const price = run('priceScene')(s).totalUSD, parts = P.partsOf(s);
    for (let mix = 0; mix < P.MIXES; mix++) { P.apply(s, parts, { ...P.assign(P.extract(WEDDING), parts, mix), frame: null }); assert.strictEqual(run('priceScene')(s).totalUSD, price); }
    P.apply(s, parts, { cushion: 0x721121 }); assert.strictEqual(run('priceScene')(clean(s)).totalUSD, price);
  });
});
test('hall: hidden and “do not change” parts are left out', () => {
  const s = fresh('hall'); s.hidden.curtains = true;
  assert.ok(!labels(P.partsOf(s)).includes('curtains'));
  assert.deepStrictEqual([...labels(P.partsOf(s, { chairs: true, stage: true, decor: true }))], ['wall', 'cloth']);
  s.tables.count = 0; s.hidden.stage = true;
  assert.deepStrictEqual([...labels(P.partsOf(s))], ['wall']);
});

test('living room: pairs stay pairs, wood stays wood, big things stand out', () => {
  const s = fresh('living'), chairs = s.items.filter(it => it.t === 'armchair'), parts = P.partsOf(s);
  assert.strictEqual(parts.filter(p => p.ids && p.ids.includes(chairs[0].id)).length, 1);
  for (let mix = 0; mix < P.MIXES; mix++) {
    const a = P.assign(P.extract(WEDDING), parts, mix), after = P.apply(JSON.parse(JSON.stringify(s)), parts, a), of = t => after.items.filter(it => it.t === t).map(it => it.c);
    assert.strictEqual(new Set(of('armchair')).size, 1);
    assert.ok(P.distance(of('sofa_3')[0], after.room.wallColor) >= 0.195 && P.distance(of('armchair')[0], after.room.wallColor) >= 0.195);
    assert.ok(P.distance(of('rug')[0], of('sofa_3')[0]) >= 0.115);
    after.items.forEach((it, i) => { if (run('Furniture.ITEMS')[it.t].colors === run('Furniture.WOODS')) assert.ok(run('Furniture.WOODS').includes(it.c)); if (it.t === 'ceiling_fan') assert.strictEqual(it.c, s.items[i].c); });
    assert.strictEqual(run('priceScene')(after).totalUSD, run('priceScene')(s).totalUSD);
  }
});
test('living room: wood in the picture picks the nearest wood', () => {
  const s = fresh('living'), a = P.assign(P.extract(picture([[0x5b3a26, 0.4], [0x365565, 0.3], [0xf4f1ea, 0.3]])), P.partsOf(s)), key = P.partsOf(s).find(p => p.role === 'wood').key;
  assert.strictEqual(a[key], 0x5b3a26);
});
test('locked items keep their colour', () => {
  const s = fresh('living'), sofa = s.items.find(it => it.t === 'sofa_3'); sofa.locked = true;
  const parts = P.partsOf(s);
  P.apply(s, parts, P.assign(P.extract(WEDDING), parts));
  assert.strictEqual(sofa.c, 0x2f4b5c);
});
test('all six room types work with every kind of picture', () => Object.keys(run('ROOM_TYPES')).forEach(id => [[[0x000000, 1]], [[0xffffff, 1]], [[0x808080, 1]], [[0xd9a58a, 1]], [[0xff0000, 0.5], [0x00ff00, 0.5]], [[0x0000ff, 1]]].forEach(b => {
  const s = fresh(id), parts = P.partsOf(s);
  for (let mix = 0; mix < P.MIXES; mix++) { const a = P.assign(P.extract(picture(b)), parts, mix); P.apply(s, parts, a); assert.deepStrictEqual(clean(s), s); }
})));

test('bad data in the new fields is thrown away; old designs open', () => {
  const s = fresh('hall');
  s.chairs.cushionRate = 1e9; s.stage.floralDecor.flowerSecondHex = '"><b>';
  let c = clean(s); assert.strictEqual(c.chairs.cushionRate, 5); assert.strictEqual(c.stage.floralDecor.flowerSecondHex, undefined);
  delete s.chairs.cushionRate; c = clean(s); assert.strictEqual(c.chairs.cushionRate, -1);
  s.chairs.cushionRate = 'x'; assert.strictEqual(clean(s).chairs.cushionRate, -1);
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
