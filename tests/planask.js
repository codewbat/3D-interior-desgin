// Run with: node tests/planask.js   (no packages needed)
// The size of a plan: from printed sizes with lost marks, from one room, from a guess, and from what the user types.
const assert = require('assert'), PR = require('../planread.js'), PA = require('../planask.js');

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const near = (a, b, part, m) => assert.ok(Math.abs(a / b - 1) <= part, `${m || ''} expected ${b}, got ${a}`), FT = 0.3048;

// ---- a plan as CAD offices draw them: black walls, 9 inch and 4 1/2 inch, doors with arcs, sizes in feet, a car park in front
const K = 24, W = 760, H = 1100, X = f => 90 + f * K, Y = f => 130 + f * K, PX = K / FT; // K pixels per foot
function draw(sizes = {}, ky = 1) {
  const data = new Uint8ClampedArray(W * H * 4).fill(255), texts = [], YY = f => 130 + f * K * ky;
  const rect = (x0, y0, x1, y1, c) => { for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = Math.round(x0); x < Math.round(x1); x++) { const i = (y * W + x) * 4; data[i] = data[i + 1] = data[i + 2] = c; } };
  const wall = (x0, y0, x1, y1) => rect(X(x0), YY(y0), X(x1), YY(y1), 5), line = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; rect(x, y, x + 2, y + 2, 40); } };
  const o = 0.75;
  [[-o, -o, 4, 0], [9, -o, 22.5 + o, 0], [-o, 29, 3, 29 + o], [8, 29, 15, 29 + o], [20, 29, 22.5 + o, 29 + o], [-o, -o, 0, 2], [-o, 5.5, 0, 29 + o], [22.5, -o, 22.5 + o, 6], [22.5, 10, 22.5 + o, 29 + o],
    [13, 0, 13.4, 0.75], [13, 3.25, 13.4, 6], [13, 9, 13.4, 14], [13, 17, 13.4, 29], [13.4, 4, 22.5, 4.4], [13.4, 12.6, 22.5, 13], [0, 18, 8, 18.4], [11, 18, 13, 18.4]].forEach(b => wall(...b));
  [[4, 9, -o], [3, 8, 29], [15, 20, 29]].forEach(([a, b, y]) => [0, o / 2, o].forEach(d => line(X(a), YY(y + d) - 1, X(b), YY(y + d) - 1))); [0, o / 2, o].forEach(d => line(X(22.5 + d) - 1, YY(6), X(22.5 + d) - 1, YY(10)));
  const door = (hx, hy, r, sx, sy, up) => { line(X(hx), YY(hy), X(hx) + (up ? sx * r * K : 0), YY(hy) + (up ? 0 : sy * r * K)); for (let d = 0; d <= 90; d += 0.3) { const a = d * Math.PI / 180, x = X(hx) + sx * Math.cos(a) * r * K, y = YY(hy) + sy * Math.sin(a) * r * K; rect(x, y, x + 2, y + 2, 40); } };
  door(0, 2, 3.5, 1, 1, true); door(13.4, 0.75, 2.5, 1, 1, true); door(13.4, 6, 3, 1, 1, true); door(13.4, 14, 3, 1, 1, true); door(8, 18.4, 3, 1, 1, false);
  const put = (s, x, y, h = 15) => { if (s) texts.push({ s, x: X(x), y: YY(y), w: s.length * h * 0.55, h }); };
  Object.entries({ LIVING: ["18' X 13'", 6.5, 9], TOILET: ["9' X 4'", 18.5, 1.6], KITCHEN: ["9' x 8' 2\"", 18.5, 8.5], 'C. BED ROOM': ["10' 7\" X 13'", 6.5, 23], 'M. BED ROOM': ["9' X 16'", 18.5, 22], PARKING: ["12' X 9'", 6, 34] }).forEach(([name, [size, x, y]]) => { put(name, x, y); put(name in sizes ? sizes[name] : sizes.all === undefined ? size : sizes.all, x, y + 1); });
  put('title' in sizes ? sizes.title : "26' X 42'", 11, -4, 26); put('GROUND FLOOR', 11, -2.6, 26);
  if (sizes.note) put(sizes.note, 17, 34);
  return PR.read({ width: W, height: H, data, texts });
}
const only = more => ({ all: null, ...more }), scaleOf = (d, part = 0.03) => { near(d.scale.x, PX, part, 'across'); near(d.scale.y, PX, part, 'down'); };

test('all rooms, doors and sizes of the drawn plan', () => {
  const d = draw(); scaleOf(d); assert.strictEqual(d.scale.from, 'sizes'); assert.strictEqual(d.scale.rooms.length, 5); assert.strictEqual(PR.regions(d).length, 5);
  assert.strictEqual(d.openings.filter(o => o.type === 'door' && o.leaf).length, 5); assert.deepStrictEqual(d.labels.map(l => l.name).sort(), ['C. BED ROOM', 'KITCHEN', 'LIVING', 'M. BED ROOM', 'TOILET']);
  assert.deepStrictEqual(d.outside.map(l => l.name), ['PARKING']); near(d.plot[0], 26 * FT, 0.001); near(d.plot[1], 42 * FT, 0.001);
});
test('a line of advertising beside the plan is not a room that was left out', () => ['One Common Toilet', 'Individual Balcony for Each unit', 'One Bedroom with attached Toilet'].forEach(note => assert.deepStrictEqual(draw({ note }).outside.map(l => l.name), ['PARKING'], note)));
test('one room that agrees is enough, and it is named', () => { const d = draw(only({ TOILET: "9' X 4'" })); scaleOf(d); assert.deepStrictEqual(d.scale.rooms, ['TOILET']); });
test('a wrong size among right ones is left out and not shown', () => { const d = draw({ LIVING: "78' X 13'" }); scaleOf(d); assert.ok(!d.scale.rooms.includes('LIVING')); assert.strictEqual(d.labels.find(l => l.name === 'LIVING').size, null); });
test('one size alone that cannot be true gives no scale', () => { const d = draw(only({ TOILET: "36' X 16'" })); assert.strictEqual(d.scale.x, null); });
test('marks that are lost, and a point for inches', () => {
  scaleOf(draw({ LIVING: '18 X 13', TOILET: '9 X 4', KITCHEN: "9' x 8.2", 'C. BED ROOM': '10.7 X 13', 'M. BED ROOM': '9 INTO 16' }));
  scaleOf(draw(only({ 'C. BED ROOM': '10.7 X 13', TOILET: "9' X 4'" })));
  const d = draw({ 'C. BED ROOM': '10.7 X 13' }); near(d.labels.find(l => l.name === 'C. BED ROOM').size[1], (10 + 7 / 12) * FT, 0.001);
});
test('only the plot is printed: no scale, but the guess knows it', () => { const d = draw(only()); assert.strictEqual(d.scale.x, null); assert.ok(d.plot); });

// ---- the guess
test('the guess from doors, walls and room kinds is close', () => {
  const d = draw(only({ title: null })), g = PA.guess(d, PR);
  near(g.x, PX, g.error); assert.ok(g.error >= 0.15 && g.error <= 0.5); assert.ok(g.from.includes('doors') && g.from.includes('walls') && g.from.includes('rooms'));
  near(PA.guess({ ...d, labels: [] }, PR).x, PX, 0.15); PA.fill(d, PR); assert.strictEqual(d.scale.from, 'guess'); assert.strictEqual(d.scale.x, g.x);
});
test('a scale that was read stays', () => { const d = draw(), was = { ...d.scale }; PA.fill(d, PR); assert.deepStrictEqual(d.scale, was); });
test('nothing to guess from', () => { [null, {}, { walls: [] }].forEach(d => assert.strictEqual(PA.guess(d, PR), null)); assert.strictEqual(PA.fill(null, PR), null); assert.strictEqual(PA.fill({ walls: [] }, PR).scale, undefined); });

// ---- what the user types
test('lengths as people type them', () => {
  [["17'6", 17.5], ["17' 6\"", 17.5], ['17’6”', 17.5], ["17'", 17], ['17 ft', 17], ['17 ft 6 in', 17.5], ['17-6', 17.5], ['17 6', 17.5], ['17.6', 17.5], ['17.10', 17 + 10 / 12], ['11', 11], ['12.75', 12.75]].forEach(([s, ft]) => { const v = PA.parse(s); assert.ok(v, s); near(v.m, ft * FT, 0.001, s); });
  [['5.3 m', 5.3], ['5,3m', 5.3], ['530 cm', 5.3], ['5300', 5.3], ['5300 mm', 5.3], ['530', 5.3]].forEach(([s, m]) => near(PA.parse(s).m, m, 0.001, s));
  near(PA.parse('5.3', 5.1).m, 5.3, 0.001); near(PA.parse('17.6', 5.1).m, 17.5 * FT, 0.01);
  ['', 'x', "17'14", '-5', '0', null, '<b>5</b>', '9'.repeat(40)].forEach(s => assert.strictEqual(PA.parse(s), null, String(s)));
});
test('one room sets everything, in feet or metres and in any order', () => {
  const d = draw(only({ title: null })), g = PA.guess(d, PR), r = PR.regions(d).find(o => o.labels[0].name === 'LIVING');
  [['18', '13'], ['13', '18'], ["13'", "18'"], ['5.5', '3.95'], ['5.49 m', '3.96 m'], ['3960', '5490']].forEach(([a, b]) => { const s = PA.fromRoom(r, a, b, g.x); assert.ok(!s.problem, `${a} x ${b}: ${s.problem}`); near(s.x, PX, 0.03, a); near(s.y, PX, 0.03, a); });
  assert.match(PA.fromRoom(r, '18', '6', g.x).problem, /do not fit/); assert.match(PA.fromRoom(r, '18', 'wide', g.x).problem, /both sides/);
  const list = PA.sizesAt([{ name: 'Living', box: r.box }], { x: PX, y: PX }); assert.match(list[0].text, /^1[23]' ?.* x 1[78]'/);
});
test('the total size: the house itself, or the plot around it', () => {
  const d = draw(only({ title: null })), g = PA.guess(d, PR), house = PA.fromTotal(d, '24', '30.6', g), plot = PA.fromTotal(d, '26', '42', g);
  near(house.x, PX, 0.03); assert.ok(!house.plot); assert.ok(plot.plot); near(plot.x, PX, 0.12); assert.match(PA.fromTotal(d, '100 m', '20 m', g).problem, /does not fit/);
});
test('a corner taken out of a room', () => { const s = PA.fromRoom({ box: [0, 0, 500, 540], cut: { corner: 'ne', w: 170, l: 200 } }, "11'", "17'6", 100); assert.ok(!s.problem); near(s.x, 330 / 11 / FT, 0.02); });
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
