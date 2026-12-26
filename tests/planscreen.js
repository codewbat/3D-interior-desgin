// Run with: node tests/planscreen.js   (no packages needed)
// The check screen of a plan without its page: coordinates, edits on walls and openings, names, undo.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = vm.createContext({ console, setTimeout, clearTimeout });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'planscreen.js'), 'utf8'), ctx, { filename: 'planscreen.js' });
const E = vm.runInContext('PlanEdit', ctx), plain = v => JSON.parse(JSON.stringify(v));

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const same = (a, b, m) => assert.deepStrictEqual(plain(a), b, m);
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${m || ''} expected ${b}, got ${a}`);
// A box of four walls 10 thick, 400 x 300 outside, 100 px to the metre
const house = (over = {}) => E.clean({ size: [600, 500], walls: [[100, 100, 500, 110], [100, 390, 500, 400], [100, 110, 110, 390], [490, 110, 500, 390]], openings: [], labels: [], scale: { x: 100, y: 100, from: 'sizes' }, angle: 0, ...over });
const wallArea = d => d.walls.reduce((s, w) => s + (w[2] - w[0]) * (w[3] - w[1]), 0);

// ---- coordinates
test('screen and plan points convert back and forth', () => {
  const v = E.fit([0, 0, 1000, 500], 800, 600);
  same(E.toPlan(v, 400, 300), [500, 250]);
  const p = E.toPlan(v, 123, 456), s = E.toScreen(v, ...p);
  near(s[0], 123); near(s[1], 456);
});
test('zooming keeps the point under the pointer', () => {
  const v = E.fit([0, 0, 1000, 500], 800, 600), z = E.zoom(v, 200, 100, v.k * 3), a = E.toPlan(v, 200, 100), b = E.toPlan(z, 200, 100);
  near(a[0], b[0]); near(a[1], b[1]); near(z.k, v.k * 3);
});
test('text on an upright page', () => {
  const t = E.textBox([2, 0, 0, -2, 0, 1000], { str: 'HALL', transform: [10, 0, 0, 10, 100, 200], width: 30 });
  near(t.x, 230); near(t.y, 600 - 7.2); near(t.w, 60); near(t.h, 14.4);
});
test('text turned a quarter, on a page that is turned, and both', () => {
  const up = { str: "28'-0\"", transform: [0, 10, -10, 0, 50, 200], width: 40 }, page = [0, 1, 1, 0, 0, 0]; // a page with /Rotate 90
  let t = E.textBox([1, 0, 0, -1, 0, 800], up);
  near(t.x, 50 - 3.6); near(t.y, 600 - 20); near(t.w, 7.2); near(t.h, 40);
  t = E.textBox(page, { str: 'x', transform: [10, 0, 0, 10, 100, 200], width: 40 });
  near(t.x, 203.6); near(t.y, 120); near(t.w, 7.2); near(t.h, 40);
  t = E.textBox(page, up); // back to upright
  near(t.w, 40); near(t.h, 7.2);
});
test('picture size is read before unpacking', () => {
  const png = new Uint8Array(40); png.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 1, 0, 2, 0, 0, 3, 4]);
  same(E.pictureSize(png), [65538, 772]);
  const jpg = new Uint8Array(40); jpg.set([0xff, 0xd8, 0xff, 0xe0, 0, 6, 1, 2, 3, 4, 0xff, 0xc2, 0, 17, 8, 2, 0, 3, 0]);
  same(E.pictureSize(jpg), [768, 512]);
  [[], [1, 2, 3], [0xff, 0xd8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0xff, 0xd8, 0xff, 0xe0, 0, 0]].forEach(b => assert.strictEqual(E.pictureSize(Uint8Array.from(b)), null));
});
test('a drawing looks more like a plan than an empty or plain page', () => {
  const W = 200, H = 150, page = fn => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.fill(fn(x, y), (y * W + x) * 4, (y * W + x) * 4 + 4); return E.planLook(d, W, H); };
  const plan = page((x, y) => ([20, 100, 180].some(q => Math.abs(x - q) < 2) || [20, 130].some(q => Math.abs(y - q) < 2) ? 20 : 250));
  assert.ok(plan > 5, `plan ${plan}`);
  assert.strictEqual(page(() => 255), 0);
  assert.strictEqual(page((x, y) => (x + y) / 2), 0);
  assert.strictEqual(page((x, y) => (y % 20 < 2 ? 0 : 255)), 0); // ruled lines one way only
});
test('typed lengths', () => {
  const ok = (s, unit, m) => { const v = E.typedLength(s, unit); assert.ok(v !== null, `${s} was not understood`); near(v, m, s); };
  ok('12', 'ft', 3.6576); ok('3.5', 'm', 3.5); ok('3,5', 'm', 3.5); ok('12\'6"', 'ft', 3.81); ok('12\'6"', 'm', 3.81); ok("12' 6", 'ft', 3.81); ok('12’-6”', 'ft', 3.81); ok("12'", 'm', 3.6576);
  ok('12 ft 6 in', 'm', 3.81); ok('12 feet', 'm', 3.6576); ok('36"', 'ft', 0.9144); ok('3500 mm', 'ft', 3.5); ok('350cm', 'ft', 3.5); ok(' 3.5 m ', 'ft', 3.5);
  ['', 'abc', '0', '-4', '1e9', '12 x 10', '5000', 'NaN', "12'6'7", '<b>'].forEach(s => assert.strictEqual(E.typedLength(s, 'ft'), null, s));
});

// ---- what comes in is cleaned
test('broken drafts become empty ones', () => [null, 5, 'x', [], {}, { walls: 'x', openings: {}, labels: 3, scale: 'big', size: [NaN, -4] }].forEach(d => {
  const c = plain(E.clean(d));
  assert.deepStrictEqual([c.walls, c.openings, c.labels, c.named], [[], [], [], []]); assert.deepStrictEqual(c.size, [1000, 1000]); assert.strictEqual(c.scale.x, null);
}));
test('bad parts go, good ones stay', () => {
  const c = plain(E.clean({ size: [10, 20], walls: [[5, 6, 1, 2], [0, 0, 0, 9], [1, 2, 3], [1, 2, 'a', 4], null], openings: [{ type: 'door', rect: [0, 0, 4, 4], leaf: ['a', 1] }, { type: 'constructor', rect: [0, 0, 1, 1] }, null], labels: [{ name: ' A\u202e  B\n', x: 1, y: 2 }, { name: '', x: 1, y: 1 }, { name: 'C', x: Infinity, y: 0 }], scale: { x: 50, y: null } }));
  assert.deepStrictEqual(c.walls, [[1, 2, 5, 6]]); assert.deepStrictEqual(c.openings, [{ type: 'door', rect: [0, 0, 4, 4], leaf: null, sure: true }]);
  assert.deepStrictEqual(c.labels, [{ name: 'A B', x: 1, y: 2, size: null }]); assert.strictEqual(c.scale.y, 50);
});
test('a finished plan comes back for editing', () => {
  const d = plain(E.fromPlan({ size: [4, 3], walls: [[0, 0, 4, 0.1], ['x', 0, 1, 1]], openings: [{ type: 'door', rect: [1, 0, 2, 0.1], leaf: [1, 1] }], rooms: [{ id: 'abcd1', name: 'Hall', type: 'living', at: [2, 1.5] }, { id: '<b>', at: [1, 1], type: 'hall' }] }));
  assert.deepStrictEqual(d.walls, [[150, 150, 550, 160]]); assert.deepStrictEqual(d.openings[0].leaf, [250, 250]); assert.deepStrictEqual(d.size, [700, 600]);
  assert.deepStrictEqual(d.named[0], { at: [350, 300], name: 'Hall', type: 'living', id: 'abcd1' }); assert.deepStrictEqual(d.named[1], { at: [250, 250], name: null, type: null, id: null });
  same(E.fromPlan(null).walls, []);
});

// ---- openings
test('a door cuts the wall it is put on', () => {
  const d = house(), i = E.placeOpening(d, 0, [300, 105], 'door');
  same(d.openings[i], { type: 'door', rect: [255, 100, 345, 110], leaf: null, sure: true });
  same(d.walls.filter(w => w[1] === 100), [[100, 100, 255, 110], [345, 100, 500, 110]]);
});
test('near a corner no crumb of wall is left', () => {
  const d = house();
  E.placeOpening(d, 0, [146, 105], 'door');
  same(d.openings[0].rect, [100, 100, 190, 110]); same(d.walls.filter(w => w[1] === 100), [[190, 100, 500, 110]]);
  E.placeOpening(d, d.walls.findIndex(w => w[0] === 490), [495, 380], 'window');
  same(d.openings[1].rect, [490, 270, 500, 390]);
});
test('an opening longer than its wall takes all of it', () => {
  const d = E.clean({ walls: [[0, 0, 40, 10]], scale: { x: 100, y: 100 } });
  E.placeOpening(d, 0, [5, 5], 'window'); same(d.openings[0].rect, [0, 0, 40, 10]); same(d.walls, []);
});
test('without a scale a door is still a sensible size', () => { const d = house({ scale: null }); E.placeOpening(d, 0, [300, 105], 'door'); near(E.longOf(d.openings[0].rect), 60); });
test('double walls are cut together', () => { const d = house(); d.walls.push([200, 101, 400, 111]); E.placeOpening(d, 0, [300, 105], 'door'); assert.ok(!d.walls.some(w => w[0] < 300 && w[2] > 300 && w[1] < 112)); });
test('taking a door out closes the wall in one piece', () => {
  const d = house(), before = plain(d.walls).sort();
  E.placeOpening(d, 0, [300, 105], 'door'); E.remove(d, { kind: 'opening', i: 0 });
  assert.deepStrictEqual(plain(d.walls).sort(), before); same(d.openings, []);
});
test('taking an open passage out leaves the gap', () => { const d = house(); E.placeOpening(d, 0, [300, 105], 'open'); const n = d.walls.length; E.remove(d, { kind: 'opening', i: 0 }); assert.strictEqual(d.walls.length, n); });
test('moving and widening an opening keeps the wall whole', () => {
  const d = house();
  E.placeOpening(d, 0, [300, 105], 'door'); d.openings[0].leaf = [255, 195];
  const all = wallArea(d);
  E.moveOpening(d, 0, 40);
  same(d.openings[0].rect, [295, 100, 385, 110]); same(d.openings[0].leaf, [295, 195]); near(wallArea(d), all);
  E.moveOpening(d, 0, 0, 120);
  same(d.openings[0].rect, [280, 100, 400, 110]); same(d.openings[0].leaf, [280, 225]); near(wallArea(d), all - 300);
  E.moveOpening(d, 0, 9999); same(d.openings[0].rect, [380, 100, 500, 110]);
  assert.strictEqual(d.walls.length, 4);
});
test('a room line moves without leaving walls behind', () => {
  const d = house(), i = E.addLine(d, [110, 200, 490, 204]), n = d.walls.length;
  E.moveOpening(d, i, 10); same(d.openings[i].rect, [120, 200, 500, 204]); assert.strictEqual(d.walls.length, n);
});
test('a passage as wide as the room, made a narrower door, gets wall beside it', () => {
  const d = house(), i = E.addLine(d, [110, 200, 490, 204]), n = d.walls.length;
  E.setKind(d, i, 'door'); E.moveOpening(d, i, 0, 90);
  same(d.openings[i].rect, [255, 200, 345, 204]); assert.strictEqual(d.walls.length, n + 2);
  same(d.walls.slice(n), [[110, 200, 255, 204], [345, 200, 490, 204]]);
  E.moveOpening(d, i, 40); same(d.openings[i].rect, [295, 200, 385, 204]); assert.strictEqual(d.walls.length, n + 2);
});
test('turning one kind into another', () => {
  const d = house({ openings: [{ type: 'door', rect: [200, 100, 290, 110], leaf: [200, 190], sure: false }] });
  E.setKind(d, 0, 'door'); same(d.openings[0].leaf, [200, 190]); assert.strictEqual(d.openings[0].sure, true);
  E.setKind(d, 0, 'window'); assert.strictEqual(d.openings[0].leaf, null); assert.strictEqual(d.openings[0].type, 'window');
});
test('what is under the finger', () => {
  const d = house({ openings: [{ type: 'door', rect: [200, 100, 290, 110] }] });
  same(E.hit(d, [105, 250], 5), { kind: 'wall', i: 2 }); same(E.hit(d, [250, 96], 5), { kind: 'opening', i: 0 }); assert.strictEqual(E.hit(d, [300, 250], 5), null);
});

// ---- walls
test('a wall drawn by hand is straight and reaches the walls it meets', () => {
  const d = house(), r = E.straight(d, [303, 115], [310, 384], 12, 10, true);
  same(r, [298, 100, 308, 400]); same(E.straight(d, [310, 384], [303, 115], 12, 10, true), [305, 100, 315, 400]);
});
test('a room line stops at the walls', () => same(E.straight(house(), [118, 250], [484, 262], 12, 4, false), [110, 248, 490, 252]));
test('a wall in line with another one follows it', () => { const d = house(); d.walls.push([110, 200, 250, 210]); same(E.straight(d, [256, 209], [480, 220], 12, 10, true), [250, 200, 500, 210]); });
test('far from anything the line stays where it was drawn', () => same(E.straight(house({ walls: [] }), [50, 50], [150, 60], 12, 10, true), [50, 45, 150, 55]));
test('a click is not a wall', () => { const d = house(); assert.strictEqual(E.straight(d, [300, 250], [302, 250], 5, 10, true), null); });

// ---- scale
test('the first measurement sets both directions, the second only its own', () => {
  const d = house({ scale: null });
  E.setScale(d, 0, 380, 3.8); near(d.scale.x, 100); near(d.scale.y, 100); assert.strictEqual(d.scale.from, 'dimensions');
  E.setScale(d, 1, 280, 3.5); near(d.scale.y, 80); near(d.scale.x, 100);
  E.setScale(d, 0, 380, 1.9); near(d.scale.x, 200); near(d.scale.y, 80);
});
test('a stretched picture stays in proportion', () => { const d = house({ scale: { x: 100, y: 110, from: 'sizes' } }); E.setScale(d, 0, 400, 2); near(d.scale.x, 200); near(d.scale.y, 220); });

// ---- rooms
const region = (labels, at = [300, 250]) => ({ box: [110, 110, 490, 390], area: 380 * 280, at, labels, cut: null });
const typeOf = n => (/living|hall/i.test(n) ? 'living' : /bed/i.test(n) ? 'bedroom' : /kitchen/i.test(n) ? 'kitchen' : 'custom');
test('names, sizes and types of rooms', () => {
  const l = name => ({ name, x: 1, y: 2 }), d = house();
  const rooms = E.describe(d, [region([l('BEDROOM')]), region([l('BEDROOM')]), region([]), region([l('KITCHEN'), l('LIVING HALL')]), region([])], typeOf);
  same(rooms.map(r => r.name), ['Bedroom 1', 'Bedroom 2', 'Room 1', 'Living hall + Kitchen', 'Room 2']);
  same(rooms.map(r => r.type), ['bedroom', 'bedroom', 'custom', 'living', 'custom']); assert.strictEqual(rooms[3].joined, true);
  near(rooms[0].size[0], 3.8); near(rooms[0].area, 10.64); assert.strictEqual(E.describe(house({ scale: null }), [region([])], typeOf)[0].area, null);
});
test('a typed name stays with its room and brings its type', () => {
  const d = house(), read = () => E.describe(d, [region(E.withNames(d).labels)], typeOf)[0];
  E.nameRoom(d, read(), { name: '  My \n kitchen ' }); assert.strictEqual(read().name, 'My kitchen'); assert.strictEqual(read().type, 'kitchen');
  E.nameRoom(d, read(), { type: 'office' }); assert.strictEqual(read().type, 'office'); assert.strictEqual(d.named.length, 1);
  E.nameRoom(d, read(), { type: 'hall' }); assert.strictEqual(read().type, 'custom');
  E.nameRoom(d, read(), { name: '' }); assert.strictEqual(read().name, 'Room 1');
});
test('capitals become words', () => { ['LIVING / DINING', 'WC', 'BEDROOM 1', 'Study', 'AC ROOM'].forEach((s, i) => assert.strictEqual(E.tidy(s), ['Living / dining', 'WC', 'Bedroom 1', 'Study', 'AC room'][i])); });
test('a name that no closed area holds is reported, a title below the plan is not', () => {
  const d = house({ labels: [{ name: 'Hall', x: 300, y: 200 }, { name: 'Bath', x: 200, y: 200 }, { name: 'Ground floor', x: 300, y: 450 }] });
  same(E.openToOutside(d, [region([{ name: 'Hall', x: 300, y: 200 }])]).map(l => l.name), ['Bath']);
});

test('rooms keep their ids when a new one comes in before them', () => {
  const d = house({ named: [{ at: [400, 250], name: 'B', type: 'office', id: 'room1' }] }), plan = { rooms: [{ id: 'room1', box: [0.1, 0.1, 1.9, 2.9] }, { id: 'room2', box: [2, 0.1, 3.9, 2.9] }] };
  const rooms = [{ id: null, at: [150, 250] }, { id: null, at: [1, 1] }, { id: 'room1', at: [400, 250] }], ids = plain(E.keepIds(plan, rooms, d).rooms).map(r => r.id);
  assert.strictEqual(ids[1], 'room1'); assert.ok(/^r[a-z0-9]{3,12}$/.test(ids[0]) && ids[0] !== 'room1');
});

// ---- undo
test('undo and redo', () => {
  const h = E.history(house()), start = JSON.stringify(h.doc);
  assert.strictEqual(h.undo(), false);
  assert.strictEqual(h.change(d => E.placeOpening(d, 0, [300, 105], 'door')), 0);
  const one = JSON.stringify(h.doc);
  h.change(d => E.remove(d, { kind: 'wall', i: 0 })); h.change(() => {}); // nothing changed: no step
  h.undo(); assert.strictEqual(JSON.stringify(h.doc), one); h.undo(); assert.strictEqual(JSON.stringify(h.doc), start); assert.strictEqual(h.canUndo, false);
  h.redo(); assert.strictEqual(JSON.stringify(h.doc), one); assert.strictEqual(h.canRedo, true);
  h.change(d => E.setKind(d, 0, 'window')); assert.strictEqual(h.canRedo, false);
});
test('any mix of edits undoes to the start', () => {
  let seed = 7; const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
  const h = E.history(house()), start = JSON.stringify(h.doc);
  for (let i = 0; i < 150; i++) h.change(d => {
    const w = rnd(Math.max(1, d.walls.length)), o = rnd(Math.max(1, d.openings.length)), p = [100 + rnd(400), 100 + rnd(300)];
    if (rnd(3) === 0) { const r = E.straight(d, p, [100 + rnd(400), 100 + rnd(300)], 10, 10, true); if (r) E.addWall(d, r); }
    else if (rnd(2) && d.walls.length) E.placeOpening(d, w, p, ['door', 'window', 'open'][rnd(3)]);
    else if (d.openings.length) { if (rnd(3)) E.moveOpening(d, o, rnd(80) - 40, 30 + rnd(100)); else E.remove(d, { kind: 'opening', i: o }); }
    [...d.walls, ...d.openings.map(q => q.rect)].forEach(r => assert.ok(r.every(Number.isFinite) && r[2] > r[0] && r[3] > r[1], `broken box ${r}`));
  });
  while (h.undo());
  assert.strictEqual(JSON.stringify(h.doc), start);
});

// ---- found in review
const flat = (over = {}) => E.clean({ size: [1300, 900], walls: [[0, 0, 10, 10]], scale: { x: 100, y: 100 }, ...over }), area = (box, labels = []) => ({ box, area: (box[2] - box[0]) * (box[3] - box[1]), at: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], labels, cut: null });
const reader = list => ({ regions: () => list, roomType: typeOf });
test('rooms without a name get a guess, named and chosen ones do not', () => {
  const d = flat({ openings: [{ type: 'door', rect: [200, 300, 290, 310] }, { type: 'window', rect: [560, 400, 760, 410] }] }), list = [area([10, 10, 350, 300]), area([10, 310, 550, 800]), area([360, 10, 480, 250]), area([560, 410, 760, 550]), area([560, 10, 740, 260])], rooms = E.roomsOf(d, reader(list));
  same(rooms.map(r => r.type), ['bedroom', 'living', 'bath', 'custom', 'kitchen']); same(rooms.map(r => r.guess), [true, true, true, false, true]);
  E.nameRoom(d, rooms[2], { type: 'office' });
  same(E.roomsOf(d, reader(list.map((a, i) => (i === 2 ? { ...a, labels: E.withNames(d).labels } : a)))).map(r => [r.type, r.guess])[2], ['office', false]);
  same(E.roomsOf(flat({ scale: null }), reader(list)).map(r => r.type), ['custom', 'custom', 'custom', 'custom', 'custom']);
});
test('a small space with a passage is no bathroom', () => same(E.roomsOf(flat({ openings: [{ type: 'open', rect: [10, 100, 140, 104] }] }), reader([area([10, 10, 140, 100]), area([10, 104, 500, 600])])).map(r => r.type), ['custom', 'living']));
test('a room without a door is named, a window does not count', () => {
  const list = [area([10, 10, 350, 300], [{ name: 'BEDROOM' }]), area([10, 310, 550, 800], [{ name: 'LIVING' }]), area([360, 10, 480, 300], [{ name: 'BALCONY' }])], d = flat({ openings: [{ type: 'door', rect: [200, 300, 290, 310] }, { type: 'window', rect: [370, 300, 470, 310] }] });
  same(E.doorless(d, E.roomsOf(d, reader(list))).map(r => r.name), ['Balcony']);
});
test('areas under half a metre are left out and counted', () => { const r = E.roomsOf(flat(), reader([area([10, 10, 350, 300]), area([10, 310, 140, 349])])); assert.strictEqual(r.length, 1); assert.strictEqual(r.small, 1); });
test('what a home cannot hold is said with its true reason', () => {
  same(E.tooMuch(house(), []), []); assert.match(E.tooMuch(house({ scale: { x: 3, y: 3 } }), [])[0], /133 m long, and the most is 100 m/); assert.match(E.tooMuch(house({ scale: { x: 900, y: 900 } }), [])[0], /smaller than 1 m/);
  same(E.tooMuch(house(), Array(80).fill({})), ['This plan has 80 rooms, and a home can have 60. Delete the ones that are not needed.']);
});
test('rooms the plan leaves out are named', () => same(E.leftOut({ rooms: [{ box: [2, 0.1, 3.9, 2.9] }] }, [{ name: 'Duct', at: [150, 250] }, { name: 'Hall', at: [400, 250] }], house()), ['Duct']));
test('the limits are the same in the reader, here and in the home', () => {
  same(E.MOST, plain(require('../planread.js').MOST));
  const line = /MOST = (\{[^}]*\})/.exec(fs.readFileSync(path.join(__dirname, '..', 'home.js'), 'utf8'))[1], { room, ...rest } = plain(E.MOST);
  assert.deepStrictEqual(rest, vm.runInNewContext(`(${line})`) && plain(vm.runInNewContext(`(${line})`)));
});

// ---- home or venue
const rooms3 = () => [['', 'custom', 40, null], ['Kitchen', 'kitchen', 300, null], ['Hall', 'living', 200, null]].map(([label, type, side], i) => ({ label, type, own: null, typed: false, guess: false, box: [i * 400, 0, i * 400 + side, side], area: side * side / 100 }));
test('in a venue the largest hall is the event hall, and clear names stay', () => {
  const list = rooms3(); E.guess(house({ venue: { guests: null } }), list); assert.deepStrictEqual(list.map(r => r.type), ['custom', 'kitchen', 'event']); assert.strictEqual(list[2].guess, true);
  const own = rooms3(); own[0].type = 'event'; own[0].typed = true; E.guess(house({ venue: { guests: null } }), own); assert.deepStrictEqual(own.map(r => r.type), ['event', 'kitchen', 'custom']); // the user chose
});
test('guests and slanted walls survive cleaning, a finished plan and undo', () => {
  const d = house({ venue: { guests: 250.4 }, slanted: [[1, 2, 3, 4], [1, 2]] }); same(d.venue, { guests: 250 }); same(d.slanted, [[1, 2, 3, 4]]); same(house({ venue: { guests: 'many' } }).venue, { guests: null }); assert.ok(!('venue' in house()) && !('slanted' in house()));
  const back = E.fromPlan({ size: [10, 8], walls: [], openings: [], rooms: [], venue: { guests: 90 }, slanted: [[1, 1, 2, 2]] }); same(back.venue, { guests: 90 }); same(back.slanted, [[250, 250, 350, 350]]);
  const h = E.history(house()); h.change(x => { x.venue = { guests: 40 }; }); h.undo(); assert.ok(!h.doc.venue); h.redo(); same(h.doc.venue, { guests: 40 });
});
test('guests that fit are worked out from the halls', () => { assert.strictEqual(E.guestsFor([{ type: 'event', area: 345 }, { type: 'kitchen', area: 500 }]), 90); assert.strictEqual(E.guestsFor([]), 10); });

// ---- photos of a plan. The sheet is 1.4 times as wide as high, seen by a camera at an angle
const camera = (W, H, tilt, turn, far = 2.1) => (u, v) => {
  let x = (u - 0.5) * 1.4, y = v - 0.5, z = 0; [y, z] = [y * Math.cos(tilt), y * Math.sin(tilt)]; [x, z] = [x * Math.cos(turn) + z * Math.sin(turn), -x * Math.sin(turn) + z * Math.cos(turn)];
  return [W / 2 + W * 1.1 * x / (z + far), H / 2 + W * 1.1 * y / (z + far)];
};
const corners = at => [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
function photo(at, W = 640, H = 480) { // grey table, white sheet with a dark band at u 0.2 to 0.3, light falling off to the right
  const data = new Uint8ClampedArray(W * H * 4), q = corners(at), inside = (x, y, [a, b, c, d]) => [[a, b], [b, c], [c, d], [d, a]].every(([p, r]) => (r[0] - p[0]) * (y - p[1]) - (r[1] - p[1]) * (x - p[0]) >= 0), band = [at(0.2, 0.2), at(0.3, 0.2), at(0.3, 0.8), at(0.2, 0.8)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = (inside(x, y, q) ? (inside(x, y, band) ? 25 : 235) : 60) * (1 - 0.35 * x / W); data.set([v, v, v * 0.9, 255], (y * W + x) * 4); }
  return { data, width: W, height: H };
}
test('the four corners of the sheet land in the corners, and the middle in the middle', () => { const at = camera(640, 480, 0.4, -0.25), p = E.onPhoto(corners(at)); [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5], [0.2, 0.7]].forEach(([u, v]) => { const a = p.at(u, v), b = at(u, v); near(a[0], b[0]); near(a[1], b[1]); }); });
test('the shape of the sheet comes back from the perspective', () => [[0.4, -0.25], [0.5, 0.3], [-0.35, 0.35], [0, 0]].forEach(([a, b]) => { const s = E.paperShape(corners(camera(640, 480, a, b)), 640, 480); assert.ok(Math.abs(s - 1.4) < 0.02, `${a} ${b}: ${s}`); }));
test('the sheet is found in the photo, also with a corner cut off by its edge', () => {
  [camera(640, 480, 0.4, -0.25), camera(640, 480, 0.3, 0.2, 1.72)].forEach((at, k) => { const q = E.findPaper(photo(at)), want = corners(at); assert.ok(q, `photo ${k}: nothing found`); q.forEach((p, i) => assert.ok(Math.hypot(p[0] - want[i][0], p[1] - want[i][1]) < 8, `photo ${k}, corner ${i}: ${p} for ${want[i]}`)); if (k) assert.ok(want.some(([x, y]) => x < 0 || y < 0 || x > 640 || y > 480), 'no corner is cut off'); });
});
test('a scan or a drawing without a table around it is left alone', () => {
  const plain = photo(() => [0, 0]); plain.data.fill(250); assert.strictEqual(E.findPaper(plain), null);
  for (let y = 100; y < 380; y++) for (let x = 100; x < 540; x++) if (x < 115 || x > 525 || y < 115 || y > 365) plain.data.set([20, 20, 20, 255], (y * 640 + x) * 4);
  assert.strictEqual(E.findPaper(plain), null);
});
test('straightened: the band is upright, and the shadow is gone', () => {
  const at = camera(640, 480, 0.4, -0.25), s = E.flatten(E.straighten(photo(at), corners(at))), tone = (u, v) => s.data[(Math.floor(v * s.height) * s.width + Math.floor(u * s.width)) * 4 + 1];
  assert.ok(Math.abs(s.width / s.height - 1.4) < 0.03);
  [0.25, 0.5, 0.75].forEach(v => { assert.ok(tone(0.25, v) < 80, 'the band is not dark'); [0.17, 0.33, 0.6, 0.95].forEach(u => assert.ok(tone(u, v) > 215, `paper at ${u}, ${v}: ${tone(u, v)}`)); });
});
test('corners that cross or lie on one line are refused', () => { const q = [[10, 10], [90, 10], [90, 90], [10, 90]]; assert.ok(E.goodQuad(q, 100, 100)); assert.ok(!E.goodQuad([q[1], q[0], q[2], q[3]], 100, 100)); assert.ok(!E.goodQuad([[10, 10], [50, 50], [90, 90], [10, 90]], 100, 100)); });
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
