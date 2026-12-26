// Run with: node tests/start.js   (no packages needed)
// The custom house of the start page: every choice gives one rectangle whose rooms do
// not overlap, keep their area, can all be reached, and which the plan reader accepts.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = vm.createContext({ console });
['planread', 'start'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const HousePlan = vm.runInContext('HousePlan', ctx), PlanReader = vm.runInContext('PlanReader', ctx), plain = v => JSON.parse(JSON.stringify(v));

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
// The plan reader treats lines up to 3 cm apart as one, so that much does not count
const common = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.04 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.04;
const w = b => b[2] - b[0], l = b => b[3] - b[1];

// Which rooms are on the two sides of an opening; undefined is outside
function sides(plan, { rect: r }) {
  const flat = plan.walls.some(b => Math.abs(b[1] - r[1]) < 0.02 && Math.abs(b[3] - r[3]) < 0.02 && w(b) > l(b)), x = (r[0] + r[2]) / 2, y = (r[1] + r[3]) / 2;
  return (flat ? [[x, r[1] - 0.1], [x, r[3] + 0.1]] : [[r[0] - 0.1, y], [r[2] + 0.1, y]]).map(([px, py]) => { const o = plan.rooms.find(({ box: b }) => px > b[0] && px < b[2] && py > b[1] && py < b[3]); return o && o.name; });
}

// read: also put it through the plan reader, which takes up to a second
function checkHouse(rooms, label, { strict = true, read = true } = {}) {
  const made = HousePlan.layout(rooms), lay = plain(made), sized = lay.rooms.map(r => ({ ...r, type: r.kind, area: w(r.box) * l(r.box), cut: null })), plan = read ? plain(HousePlan.toPlan(made)) : { ...lay, rooms: sized };
  if (read) assert.deepStrictEqual(plain(PlanReader.check(plan)), [], label);
  assert.strictEqual(plan.rooms.length, rooms.length + 1, `${label}: rooms ${plan.rooms.map(r => r.name)}`);
  plan.rooms.forEach((r, i) => {
    plan.rooms.slice(i + 1).forEach(q => assert.ok(!common(r.box, q.box), `${label}: ${r.name} overlaps ${q.name}`));
    plan.walls.forEach(b => assert.ok(!common(r.box, b), `${label}: a wall stands in ${r.name}`));
    assert.strictEqual(r.cut, null, `${label}: ${r.name} is not a rectangle`);
    const drawn = lay.rooms.find(o => o.name === r.name), asked = rooms.find(o => o.name === r.name);
    r.box.forEach((v, k) => assert.ok(Math.abs(v - drawn.box[k]) < 0.04, `${label}: ${r.name} is not where the sketch has it`));
    if (strict && asked) assert.ok(Math.abs(r.area - asked.size[0] * asked.size[1]) < Math.max(0.25, r.area * 0.04), `${label}: ${r.name} has ${r.area} m², asked ${(asked.size[0] * asked.size[1]).toFixed(2)}`);
    if (asked) assert.ok(Math.min(w(r.box), l(r.box)) > HousePlan.KINDS[asked.kind].min * 0.75, `${label}: ${r.name} is a strip of ${w(r.box).toFixed(2)} x ${l(r.box).toFixed(2)}`);
    if (strict && asked) assert.ok(Math.min(w(r.box), l(r.box)) > HousePlan.KINDS[asked.kind].min - 0.1, `${label}: ${r.name} is only ${w(r.box).toFixed(2)} x ${l(r.box).toFixed(2)}`);
  });
  // Openings lie in a wall and not on each other
  plan.openings.forEach((o, i) => {
    assert.ok(plan.walls.some(b => o.rect[0] >= b[0] - 0.02 && o.rect[2] <= b[2] + 0.02 && o.rect[1] >= b[1] - 0.02 && o.rect[3] <= b[3] + 0.02), `${label}: a ${o.type} is not in a wall ${o.rect}`);
    plan.openings.slice(i + 1).forEach(q => assert.ok(!common(o.rect, q.rect), `${label}: two openings on one spot`));
  });
  // From outside through doors and passages to every room
  const ways = plan.openings.filter(o => o.type !== 'window').map(o => sides(plan, o)), seen = new Set([undefined]);
  for (let n = -1; n !== seen.size;) { n = seen.size; ways.forEach(([a, b]) => { if (seen.has(a) || seen.has(b)) { seen.add(a); seen.add(b); } }); }
  plan.rooms.forEach(r => assert.ok(seen.has(r.name), `${label}: no way into ${r.name}`));
  assert.strictEqual(ways.filter(p => p.includes(undefined)).length, 1, `${label}: one door leads outside`);
  // Nobody has to walk through a bathroom, and bedrooms are only passed on the way to their own bathroom or balcony
  ways.forEach(p => assert.ok(!(p.every(n => /bath/i.test(n)) || p.every(n => /bedroom/i.test(n))), `${label}: door between ${p}`));
  plan.rooms.filter(r => !/bath|passage|balcony/i.test(r.name)).forEach(r => assert.ok(plan.openings.some(o => sides(plan, o).includes(r.name) && ((o.type === 'window' && sides(plan, o).includes(undefined)) || sides(plan, o).some(s => /balcony/i.test(s)))), `${label}: ${r.name} has no window and no door to a balcony`));
  return plan;
}

[1, 2, 3, 4].forEach(n => test(`${n} BHK`, () => {
  const rooms = HousePlan.roomsFor(HousePlan.PRESETS[n]), plan = checkHouse(rooms, `${n} BHK`);
  assert.strictEqual(plan.rooms.filter(r => r.type === 'bedroom').length, n);
  assert.ok(Math.max(...plan.size) / Math.min(...plan.size) < 2.2, `too long: ${plan.size}`);
  if (process.argv.includes('-v')) console.log(n, plan.size, plan.rooms.map(r => `${r.name} ${w(r.box).toFixed(2)}x${l(r.box).toFixed(2)}`).join(', '));
}));

test('every other number of rooms', () => {
  let n = 0;
  for (let bedroom = 1; bedroom <= 5; bedroom++) for (let bath = 1; bath <= 4; bath++) for (const kitchen of [0, 1]) for (const living of [0, 1]) for (const balcony of [0, 1, 2]) {
    checkHouse(HousePlan.roomsFor({ bedroom, bath, kitchen, living, balcony }), JSON.stringify({ bedroom, bath, kitchen, living, balcony }), { strict: false, read: n++ % 40 === 0 });
  }
});

test('any size that can be typed', () => {
  let seed = 7;
  const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 80; i++) {
    const rooms = plain(HousePlan.roomsFor(HousePlan.PRESETS[1 + i % 4]));
    rooms.forEach(r => { const [a, b] = HousePlan.SIDE[r.kind]; if (chance() < 0.5) r.size = r.size.map(() => (chance() < 0.3 ? (chance() < 0.5 ? a : b) : a + (b - a) * chance())); });
    checkHouse(rooms, `sizes ${JSON.stringify(rooms.map(r => [r.id, ...r.size.map(v => +v.toFixed(2))]))}`, { strict: false, read: i % 20 === 0 });
  }
});

test('strange counts are brought into range', () => {
  const kinds = c => plain(HousePlan.roomsFor(c)).map(r => r.kind), n = (list, k) => list.filter(x => x === k).length;
  const none = kinds({}), many = kinds({ bedroom: 99, bath: 99, kitchen: 9, living: 9, balcony: 9 });
  assert.deepStrictEqual(none, ['bedroom', 'bath']);
  assert.deepStrictEqual(['bedroom', 'bath', 'kitchen', 'living', 'balcony'].map(k => n(many, k)), [5, 4, 1, 1, 2]);
  assert.strictEqual(n(kinds({ bedroom: 1, balcony: 2 }), 'balcony'), 1);
});

test('fast enough to follow the fingers', () => {
  const rooms = HousePlan.roomsFor({ bedroom: 5, bath: 4, kitchen: 1, living: 1, balcony: 2 }), from = Date.now();
  HousePlan.layout(rooms);
  assert.ok(Date.now() - from < 1500, `${Date.now() - from} ms`);
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
