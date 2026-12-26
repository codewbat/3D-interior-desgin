// Run with: node tests/planwords.js   (no packages needed)
// Reading words in a picture, without the reading program: finding lines, putting mistakes right, choosing.
const assert = require('assert'), PW = require('../planwords.js');

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const said = (s, sure) => { const t = PW.fix(s, sure); return t && t.s; };

// ---- mistakes
test('sizes with letters for digits', () => [
  ['3500 X 3100', '3500 X 3100'], ['35O0 x 31OO', '3500 X 3100'], ['1000X 2100', '1000 X 2100'], ['~ 1900 X 1100', '1900 X 1100'], ['3000 X 310g', '3000 X 3100'], ['1200 K 2400', '1200 X 2400'],
  ["12'-0\" x 10'-6\"", "12'-0\" X 10'-6\""], ["13-0\" x 12'-0", "13'-0\" X 12'-0\""], ["12' X 10'", "12'-0\" X 10'-0\""], ['3.5m x 3,10 m', '3.5 m X 3.10 m']
].forEach(([s, want]) => assert.strictEqual(said(s), want, s)));
test('sizes with a digit too many or too few are dropped', () => ['3000 X 310', '3000 X 31', '99999 X 3100', "12'-14\" x 10'", '99 x 98', "0' x 10'"].forEach(s => assert.strictEqual(said(s), null, s)));
test('marks in all their forms, lost or misread', () => [
  ["17' 6\" x 11'", "17'-6\" X 11'-0\""], ['17’6” x 11’', "17'-6\" X 11'-0\""], ["17'6 X 11", "17'-6\" X 11'-0\""], ['17-6 x 11-0', "17'-6\" X 11'-0\""], ['17″ 6" x 11°', "17'-6\" X 11'-0\""], ["11'' X10", "11'-0\" X 10'-0\""], ["25' X45", "25'-0\" X 45'-0\""], ['12° X 10°', "12'-0\" X 10'-0\""],
  ['76" X7', "7'-6\" X 7'-0\""], ['176" x 11°', "17'-6\" X 11'-0\""], ["12' by 10'", "12'-0\" X 10'-0\""], ["12' INTO 10'", "12'-0\" X 10'-0\""], ['7X4', '7 X 4'], ['17.6 x 11', '17.6 X 11'], ['17.6 INTO 11', '17.6 X 11'], ['3500 INTO 3100', '3500 X 3100']
].forEach(([s, want]) => assert.strictEqual(said(s), want, s)));
test('the program reads the digits, the picture shows the marks', () => {
  [['176" x 11°', `DD'D"DDD'`, `17'6"x11'`], ['76" X7', `D'D"DD'`, `7'6"X7'`], ['4X7', "D'DD'", "4'X7'"]].forEach(([raw, form, want]) => assert.strictEqual(PW.join(raw, form), want, raw));
  [['1776" x 11', `DD'D"DDD'`], ['4X7', 'DDD'], ['KITCHEN', "DDDDDDD'"], ['3.5 x 3.1', "D.D'"], ['', "D'"], [null, undefined]].forEach(([raw, form]) => assert.strictEqual(PW.join(raw, form), null, String(raw)));
});
test('7 X 4 is in feet when the rest of the plan is', () => {
  const at = (s, y, more) => ({ s, kind: 'size', sure: 90, x: 100, y, w: 60, h: 16, H: 16, up: false, ...more }), loose = at('7 X 4', 100, { loose: true });
  assert.deepStrictEqual(PW.proven([loose, at("12'-0\" X 10'-0\"", 300)]).map(o => o.s), ["7'-0\" X 4'-0\"", "12'-0\" X 10'-0\""]); assert.deepStrictEqual(PW.proven([loose]), []);
});
test('which bedroom is the main one', () => { assert.strictEqual(said('M. BED ROOM'), 'MASTER BEDROOM'); assert.strictEqual(said('C. BED ROOM'), 'BED ROOM'); });
test('room words with mistakes', () => [
  ['BEDR0OM', 'BEDROOM'], ['BEDROQM', 'BEDROOM'], ['KITCHEM', 'KITCHEN'], ['LIV1NG HALL', 'LIVING HALL'], ['T0ILET', 'TOILET'], ['W.C.', 'WC'], ['WC', 'WC'], ['P00JA', 'POOJA'], ['UTIL1TY', 'UTILITY'], ['WASH', 'WASH'], ['LIVING / DINING', 'LIVING DINING'], ['BEDROOM 2', 'BEDROOM 2'], ['BED OM', 'BEDROOM']
].forEach(([s, want]) => assert.strictEqual(said(s), want, s)));
test('rubbish goes', () => ['', null, undefined, 'Vids', 'HRAATA', '|| —', 'x1lct', 'yo', '<img src=x>', 'constructor'].forEach(s => assert.strictEqual(said(s, 40), null, String(s))));
test('a word that is clear stays, also when it is not in the list', () => { assert.strictEqual(said('MUMTY', 95), 'MUMTY'); assert.strictEqual(said('MUMTY', 60), null); });
test('lengths on dimension lines', () => { assert.strictEqual(said('3500', 90), '3500'); assert.strictEqual(said("13'-0", 90), "13'-0"); assert.strictEqual(said('100', 95), null); });

// ---- choosing
const t = (s, sure, kind = 'size') => ({ s, sure, kind });
test('the reading that came twice wins', () => assert.strictEqual(PW.choose([t('1300 X 1100', 89), t('1900 X 1100', 93), t('1900 X 1100', 90)]).s, '1900 X 1100'));
test('a size that lost its first digit gives way', () => assert.strictEqual(PW.choose([t('900 X 3000', 95), t('900 X 3000', 95), t('3900 X 3000', 60)]).s, '3900 X 3000'));
test('two letters count only beside a size', () => {
  const wc = { ...t('WC', 90, 'name'), x: 100, y: 100, w: 30, h: 20, H: 20, up: false }, size = { ...t('1000 X 1100', 90), x: 105, y: 130, w: 110, h: 20, H: 20, up: false };
  assert.deepStrictEqual(PW.proven([wc]), []); assert.deepStrictEqual(PW.proven([wc, size]).map(o => o.s), ['WC', '1000 X 1100']); assert.deepStrictEqual(PW.proven([wc, { ...size, y: 300 }]).map(o => o.s), ['1000 X 1100']);
});

// ---- lines: bars stand for letters
const W = 400, H = 300, page = () => new Uint8Array(W * H).fill(220), bar = (g, x0, y0, x1, y1, v = 20) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g[y * W + x] = v; };
const letter = (g, x, y, up) => { if (up) { bar(g, x, y, x + 16, y + 3); bar(g, x, y, x + 3, y + 9); } else { bar(g, x, y, x + 3, y + 16); bar(g, x, y, x + 9, y + 3); } };
test('letters across and up the page become lines, walls and furniture do not', () => {
  const g = page();
  bar(g, 0, 0, W, 12); bar(g, 0, 0, 12, H); bar(g, 250, 40, 330, 120);
  for (let i = 0; i < 5; i++) { letter(g, 60 + i * 13, 100); letter(g, 200, 150 + i * 13, true); }
  const p = PW.places(PW.look(g, W, H, 90));
  assert.deepStrictEqual(p.map(o => [o.up, o.box]).sort(), [[false, [60, 100, 121, 116]], [true, [200, 150, 216, 211]]]);
});
test('pieces of one line at two levels are one place, the room beside it is another', () => {
  const g = page();
  for (let i = 0; i < 4; i++) { letter(g, 40 + i * 13, 100); letter(g, 140 + i * 13, 100); }
  bar(g, 53, 100, 56, 116, 100); bar(g, 53, 100, 62, 103, 100); // one letter is lighter
  const p = PW.places([...PW.look(g, W, H, 60), ...PW.look(g, W, H, 130)]);
  assert.deepStrictEqual(p.map(o => o.box).sort((a, b) => a[0] - b[0]), [[40, 100, 88, 116], [140, 100, 188, 116]]);
});
test('small marks belong to the line, also the last one', () => {
  const g = page(), tick = x => bar(g, x, 100, x + 2, 106);
  [60, 73, 95, 108].forEach(x => letter(g, x, 100)); tick(86); tick(121); tick(125); // DD'DD"
  const [l] = PW.look(g, W, H, 90); assert.strictEqual(l.form, `DD'DD"`); assert.strictEqual(l.box[2], 127);
});
test('an empty page has no lines', () => assert.deepStrictEqual(PW.look(page(), W, H, 100), []));
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
