// Run with: node tests/planread.js   (no packages needed)
// Reading a floor plan: printed sizes, walls, windows, doors, scale, and the plan in metres.
const assert = require('assert'), PR = require('../planread.js');

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''} expected ${b}, got ${a}`);

// ---- a small drawing board
const board = (w, h, paper = 255) => {
  const data = new Uint8ClampedArray(w * h * 4).fill(255), texts = [];
  const dot = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4, rgb = Array.isArray(c) ? c : [c, c, c]; data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; };
  const g = {
    w, h, data, texts,
    rect(x0, y0, x1, y1, c) { for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = Math.round(x0); x < Math.round(x1); x++) dot(x, y, c); },
    line(x0, y0, x1, y1, c = 40, wide = 2) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1; for (let i = 0; i <= n; i++) for (let a = 0; a < wide; a++) for (let b = 0; b < wide; b++) dot(x0 + (x1 - x0) * i / n + a, y0 + (y1 - y0) * i / n + b, c); },
    frame(x0, y0, x1, y1, c, wide) { g.line(x0, y0, x1, y0, c, wide); g.line(x1, y0, x1, y1, c, wide); g.line(x0, y1, x1, y1, c, wide); g.line(x0, y0, x0, y1, c, wide); },
    arc(cx, cy, r, from, to, c = 40) { for (let d = from; d <= to; d += 0.2) { const a = d * Math.PI / 180; g.line(cx + r * Math.cos(a), cy + r * Math.sin(a), cx + r * Math.cos(a), cy + r * Math.sin(a), c); } },
    text(s, x, y, size = 14) { texts.push({ s, x, y, w: s.length * size * 0.55, h: size }); }
  };
  g.rect(0, 0, w, h, paper);
  return g;
};

// One home, 10 x 8 m inside its outer walls' middle lines: living on the left, two rooms on the right.
// Walls are lists of solid stretches; style says how they are drawn.
const K = 80, OX = 120, OY = 140, T = 0.23, t = 0.12;
const X = m => OX + m * K, Y = m => OY + m * K;
const OUT = [[-T / 2, -T / 2, 2, T / 2], [4, -T / 2, 10 + T / 2, T / 2], [-T / 2, 8 - T / 2, 1, 8 + T / 2], [2, 8 - T / 2, 10 + T / 2, 8 + T / 2], [-T / 2, -T / 2, T / 2, 8 + T / 2], [10 - T / 2, -T / 2, 10 + T / 2, 5], [10 - T / 2, 6.5, 10 + T / 2, 8 + T / 2]];
const INNER = [[6 - t / 2, 0, 6 + t / 2, 1], [6 - t / 2, 1.9, 6 + t / 2, 5], [6 - t / 2, 5.9, 6 + t / 2, 8], [6, 4 - t / 2, 10, 4 + t / 2]];
function drawHome({ style = 'solid', colour = 30, ky = 1, names = true, paper = 255, w = 1040, h = 900 } = {}) {
  const g = board(w, h, paper), Yk = m => OY + m * K * ky, walls = [...OUT, ...INNER].map(b => [X(b[0]), Yk(b[1]), X(b[2]), Yk(b[3])]);
  if (style === 'solid') walls.forEach(b => g.rect(...b, colour));
  else {
    walls.forEach(b => g.rect(b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1, 30));
    walls.forEach(b => g.rect(b[0] + 1, b[1] + 1, b[2] - 1, b[3] - 1, paper));
    if (style === 'hatched') walls.forEach(b => { for (let y = Math.round(b[1]) + 1; y < b[3] - 1; y++) for (let x = Math.round(b[0]) + 1; x < b[2] - 1; x++) if ((x + y) % 7 === 0) g.rect(x, y, x + 1, y + 1, 60); });
  }
  // Windows: three lines along the gap
  [-T / 2, 0, T / 2].forEach(v => { g.line(X(2), Yk(v), X(4), Yk(v), 90, 1); g.line(X(10 + v), Yk(5), X(10 + v), Yk(6.5), 90, 1); });
  // Doors: leaf and arc. Main door swings in, room doors swing into the rooms
  const door = (hx, hy, r, lx, ly, a0, a1) => { g.line(hx, hy, hx + lx * r, hy + ly * r); g.arc(hx, hy, r, a0, a1); };
  door(X(1), Yk(8 - T / 2), K, 0, -1, 270, 360);
  door(X(6 + t / 2), Yk(1), 0.9 * K, 1, 0, 0, 90);
  door(X(6 + t / 2), Yk(5.9), 0.9 * K, 1, 0, 270, 360);
  if (names) [['LIVING ROOM', '5830 x 7770', 3, 3.6], ['BEDROOM', "12'-8\" x 12'-5\"", 8.2, 2.4], ['KITCHEN', '3.83m x 3.83 m', 8.2, 6.6]].forEach(([n, s, x, y]) => { g.text(n, X(x), Yk(y)); g.text(s, X(x), Yk(y) + 18, 12); });
  return g;
}
const read = g => PR.read({ width: g.w, height: g.h, data: g.data, texts: g.texts });
const over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), area = b => (b[2] - b[0]) * (b[3] - b[1]);
const grow = (b, e) => [b[0] - e, b[1] - e, b[2] + e, b[3] + e];
// Every true wall is covered, and nothing else is called a wall
function checkWalls(d, ky = 1) {
  const truth = [...OUT, ...INNER].map(b => [X(b[0]), OY + b[1] * K * ky, X(b[2]), OY + b[3] * K * ky]);
  truth.forEach(b => assert.ok(d.walls.reduce((n, q) => n + over(q, b), 0) > area(b) * 0.85, `wall ${b.map(Math.round)} was not found`));
  d.walls.forEach(q => assert.ok(truth.reduce((n, b) => n + over(q, grow(b, 4)), 0) > area(q) * 0.9, `${q.map(Math.round)} is not a wall`));
}
function checkOpenings(d) {
  const kind = k => d.openings.filter(o => o.type === k);
  assert.strictEqual(kind('door').length, 3, JSON.stringify(d.openings)); assert.strictEqual(kind('window').length, 2); assert.strictEqual(kind('open').length, 0);
  assert.ok(d.openings.every(o => o.sure)); assert.ok(kind('door').every(o => o.leaf));
}
const plan = d => PR.toPlan(d, d.labels.map(l => ({ name: l.name, type: PR.roomType(l.name), at: [l.x, l.y] })), { height: 3 });

// ---- printed lengths, sizes and names
test('lengths as printed on plans', () => [
  ["12'-0\"", 3.6576], ["12'", 3.6576], ["12' 6\"", 3.81], ["12’–6”", 3.81], ['12 ft 6 in', 3.81], ["10'-6 1/2\"", 3.2131], ['3500', 3.5], ['3,500', 3.5], ['3500 mm', 3.5], ['3.5m', 3.5], ['3.50', 3.5], ['350 cm', 3.5], ['3.5 mtr', 3.5]
].forEach(([s, m]) => { const v = PR.parseLength(s); assert.ok(v !== null, s); near(v, m, 0.001, s); }));
test('other texts are not lengths', () => ['', 'BEDROOM', '12', "12'-14\"", '1:100', 'x', null, undefined, {}, '3500 x 3100', '0', '99999999'].forEach(s => assert.strictEqual(PR.parseLength(s), null, String(s))));
test('sizes as printed on plans', () => [
  ["12'-0\" x 10'-6\"", 3.6576, 3.2004], ["12' X 10'", 3.6576, 3.048], ['3500 X 3100', 3.5, 3.1], ['3500 X 3100 (mm)', 3.5, 3.1], ['1000X 2100', 1, 2.1], ['3.5m x 3.1 m', 3.5, 3.1], ['3.50 x 3.10', 3.5, 3.1], ['350 x 310', 3.5, 3.1], ['12 x 10', 3.6576, 3.048], ['12 x 10 ft', 3.6576, 3.048], ['3.5 × 3.1m', 3.5, 3.1], ["BEDROOM 12'0\"x11'0\"", 3.6576, 3.3528], ['3,500 x 3,100', 3.5, 3.1]
].forEach(([s, a, b]) => { const v = PR.parseSize(s); assert.ok(v, s); near(v[0], a, 0.001, s); near(v[1], b, 0.001, s); }));
test('other texts are not sizes', () => ['', 'BEDROOM', '3500', 'x', '0 x 0', 'FLAT 2 x', null, 7].forEach(s => assert.strictEqual(PR.parseSize(s), null, String(s))));
test('room types from names', () => [
  ['MASTER BEDROOM', 'bedroom'], ['Bed Room 2', 'bedroom'], ['M.BED', 'bedroom'], ['TOILET', 'bath'], ['W.C.', 'bath'], ['WC', 'bath'], ['ATT. BATH', 'bath'], ['KITCHEN', 'kitchen'], ['LIVING / DINING', 'living'], ['Living hall', 'living'], ['STUDY ROOM', 'office'], ['BALCONY', 'custom'], ['WASH', 'custom'], ['Pooja', 'custom'], ['constructor', 'custom'], [null, 'custom']
].forEach(([s, type]) => assert.strictEqual(PR.roomType(s), type, String(s))));

// ---- pictures
test('solid walls, windows, doors, names, scale', () => {
  const d = read(drawHome());
  assert.strictEqual(d.angle, 0); assert.deepStrictEqual(d.size, [1040, 900]);
  checkWalls(d); checkOpenings(d);
  assert.deepStrictEqual(d.labels.map(l => l.name).sort(), ['BEDROOM', 'KITCHEN', 'LIVING ROOM']);
  assert.strictEqual(d.scale.from, 'sizes'); near(d.scale.x, K, 1.6); near(d.scale.y, K, 1.6);
});
test('grey walls on a grey page', () => { const d = read(drawHome({ colour: 120, paper: 214 })); checkWalls(d); checkOpenings(d); });
test('walls drawn as two lines', () => { const d = read(drawHome({ style: 'lines' })); checkWalls(d); checkOpenings(d); });
test('hatched walls', () => { const d = read(drawHome({ style: 'hatched' })); checkWalls(d); checkOpenings(d); });
test('a picture stretched in one direction', () => {
  const d = read(drawHome({ ky: 1.1, h: 960 }));
  checkWalls(d, 1.1); near(d.scale.x, K, 1.6); near(d.scale.y, K * 1.1, 1.8);
});
test('without texts there is no scale, but everything else', () => {
  const d = read(drawHome({ names: false }));
  checkWalls(d); checkOpenings(d); assert.deepStrictEqual(d.scale, { x: null, y: null, from: null }); assert.strictEqual(PR.regions(d).length, 3);
});
test('border, title block, dimension lines and furniture are not walls', () => {
  const g = drawHome();
  g.frame(10, 10, 1028, 888, 20, 4); g.frame(700, 820, 1028, 888, 20, 3); g.text('GROUND FLOOR PLAN', 860, 850, 16); g.text('KITCHEN 4 No.', 860, 872, 12);
  g.line(X(0), 90, X(10), 90, 60, 1); [0, 6, 10].forEach(m => g.line(X(m), 82, X(m), 98, 60, 1));
  g.rect(X(9.2), Y(0.6), X(9.85), Y(1.1), 60); g.rect(X(9.2), Y(2.7), X(9.85), Y(3.2), 60); // bedside tables
  g.rect(X(7.6), Y(1.1), X(7.75), Y(2.7), 48); // headboard
  g.rect(X(0.12), Y(3), X(0.5), Y(5), 62); // dark cupboard against the wall
  g.rect(X(2.2), Y(5.2), X(3.6), Y(6), 25); // dark table, the colour of the walls
  g.rect(X(9.3), Y(4.1), X(9.88), Y(4.9), 140); g.frame(X(1.5), Y(1), X(3.8), Y(1.9), 150, 1);
  const d = read(g);
  checkWalls(d); checkOpenings(d); assert.strictEqual(d.labels.length, 3); near(d.scale.x, K, 1.6);
});
test('dimension lines give the scale', () => {
  const g = drawHome({ names: false });
  g.line(X(0), 90, X(10), 90, 60, 1); [0, 6, 10].forEach(m => g.line(X(m), 82, X(m), 98, 60, 1));
  g.text('6000', X(3), 80, 12); g.text('4000', X(8), 80, 12);
  g.line(60, Y(0), 60, Y(8), 60, 1); [0, 8].forEach(m => g.line(52, Y(m), 68, Y(m), 60, 1));
  g.texts.push({ s: '8000', x: 48, y: Y(4), w: 12, h: 27 });
  const d = read(g);
  assert.strictEqual(d.scale.from, 'dimensions'); near(d.scale.x, K, 0.8); near(d.scale.y, K, 0.8);
});
test('text in pieces is put together', () => {
  const g = drawHome({ names: false }), put = (s, x, y, w) => g.texts.push({ s, x, y, w, h: 12 });
  put('LIV', X(3) - 21, Y(3), 20); put('ING', X(3), Y(3), 20); put('ROOM', X(3) + 28, Y(3), 28);
  put('5830', X(3) - 24, Y(3) + 16, 26); put('X', X(3) - 2, Y(3) + 16, 7); put('7770', X(3) + 20, Y(3) + 16, 26);
  g.texts.push({ s: 'KITCHEN', x: X(8), y: Y(6), w: 12, h: 50 }, { s: '3830 X 3830', x: X(8) + 16, y: Y(6), w: 12, h: 70 }); // written up the page
  const d = read(g), by = n => d.labels.find(l => l.name === n);
  assert.deepStrictEqual(by('LIVING ROOM').size, [5.83, 7.77]); assert.deepStrictEqual(by('KITCHEN').size, [3.83, 3.83]);
});
test('sizes in the other order and one wrong size do not spoil the scale', () => {
  const g = drawHome({ names: false });
  g.text('LIVING', X(3), Y(3.6)); g.text('7770 x 5830', X(3), Y(3.6) + 18, 12); g.text('BEDROOM', X(8.2), Y(2.4)); g.text('3830 x 3820', X(8.2), Y(2.4) + 18, 12); g.text('KITCHEN', X(8.2), Y(6.6)); g.text('2000 x 2200', X(8.2), Y(6.6) + 18, 12);
  const d = read(g);
  near(d.scale.x, K, 1.6); near(d.scale.y, K, 1.6); assert.deepStrictEqual(d.labels.find(l => l.name === 'LIVING').size, [5.83, 7.77]);
});
// The same page turned on the scanner, soft and with grain
function crooked(g, deg) {
  const s = Math.sin(deg * Math.PI / 180), c = Math.cos(deg * Math.PI / 180), out = board(g.w, g.h);
  let seed = 7;
  const grain = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 40; };
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const dx = x - g.w / 2, dy = y - g.h / 2, u = Math.round(dx * c + dy * s + g.w / 2), v = Math.round(dy * c - dx * s + g.h / 2), k = u < 0 || v < 0 || u >= g.w || v >= g.h ? 255 : g.data[(v * g.w + u) * 4], n = k * 0.8 + 35 + grain();
    out.rect(x, y, x + 1, y + 1, n);
  }
  return out;
}
test('a crooked, grainy scan is straightened', () => [1.6, -2.4].forEach(deg => {
  const d = read(crooked(drawHome({ names: false }), deg));
  near(d.angle, -deg, 0.15); checkOpenings(d); assert.strictEqual(PR.regions(d).length, 3);
  assert.ok(d.size[0] > 1040 && d.size[1] > 900);
}));
test('a big picture gives coordinates in its own pixels, in time', () => {
  const g = drawHome(), big = board(3120, 2700);
  for (let y = 0; y < 2700; y++) for (let x = 0; x < 3120; x++) { const i = (((y / 3) | 0) * 1040 + ((x / 3) | 0)) * 4, j = (y * 3120 + x) * 4; big.data[j] = g.data[i]; big.data[j + 1] = g.data[i + 1]; big.data[j + 2] = g.data[i + 2]; }
  g.texts.forEach(t2 => big.texts.push({ s: t2.s, x: t2.x * 3, y: t2.y * 3, w: t2.w * 3, h: t2.h * 3 }));
  const from = process.cpuUsage(), d = read(big), used = process.cpuUsage(from), ms = (used.user + used.system) / 1000; // time worked, not time waited
  near(d.scale.x, K * 3, 5); assert.strictEqual(d.openings.length, 5); assert.ok(ms < 4000, `${ms} ms`);
});
test('an open kitchen is divided from the hall', () => {
  const g = board(1000, 700), wall = (...b) => g.rect(...b, 30);
  wall(100, 100, 900, 118); wall(100, 582, 900, 600); wall(100, 100, 118, 600); wall(882, 100, 900, 600); wall(600, 400, 610, 600); // a short wall between the two, open above it
  g.text('LIVING', 300, 300); g.text('KITCHEN', 760, 500);
  const d = read(g), r = PR.regions(d);
  assert.ok(d.openings.some(o => o.type === 'open' && !o.sure)); assert.strictEqual(r.filter(o => o.labels.length === 1).length, 2);
});
test('empty, tiny and broken pictures', () => {
  const d = read(board(300, 200)); assert.deepStrictEqual(d.walls, []); assert.deepStrictEqual(d.openings, []); assert.deepStrictEqual(PR.regions(d), []);
  [null, {}, { width: 5, height: 5, data: new Uint8ClampedArray(100) }, { width: 100, height: 100, data: new Uint8ClampedArray(8) }, { width: 1e6, height: 100, data: [] }].forEach(bad => assert.throws(() => PR.read(bad), /cannot be read/));
  const g = drawHome(); g.texts = [null, 5, { s: 'KITCHEN' }, { s: {}, x: 1, y: 1, w: 1, h: 1 }, { s: '<img src=x>', x: X(3), y: Y(3), w: 50, h: 12 }]; assert.strictEqual(read(g).labels.length, 0);
});

// ---- regions and the plan in metres
const box = [[0, 0, 600, 20], [0, 480, 600, 500], [0, 0, 20, 500], [580, 0, 600, 500]], draft = over2 => ({ size: [700, 600], walls: box, openings: [], labels: [], scale: { x: 100, y: 100, from: 'sizes' }, angle: 0, ...over2 });
test('an L-shaped room says which corner is missing', () => [['nw', [20, 20, 200, 180]], ['ne', [400, 20, 580, 180]], ['sw', [20, 320, 200, 480]], ['se', [400, 320, 580, 480]]].forEach(([corner, b]) => {
  const r = PR.regions(draft({ walls: [...box, b] }));
  assert.strictEqual(r.length, 1); assert.deepStrictEqual(r[0].cut, { corner, w: 180, l: 160 }); assert.strictEqual(r[0].area, 560 * 460 - 180 * 160); assert.deepStrictEqual(r[0].box, [20, 20, 580, 480]);
  assert.ok(!(r[0].at[0] > b[0] && r[0].at[0] < b[2] && r[0].at[1] > b[1] && r[0].at[1] < b[3]));
}));
test('an open side is not a room', () => assert.strictEqual(PR.regions(draft({ walls: box.slice(0, 3) })).length, 0));
test('the plan is in metres from the outer corner', () => {
  const d = read(drawHome()), p = plan(d);
  near(p.size[0], 10.23, 0.2); near(p.size[1], 8.23, 0.2); assert.strictEqual(p.height, 3); assert.strictEqual(p.rooms.length, 3); assert.deepStrictEqual(PR.check(p), []);
  const by = n => p.rooms.find(r => r.name === n);
  near(by('BEDROOM').box[2] - by('BEDROOM').box[0], 3.83, 0.12); assert.strictEqual(by('KITCHEN').type, 'kitchen'); near(by('LIVING ROOM').area, 45.3, 2);
  assert.strictEqual(p.openings.filter(o => o.type === 'door' && o.leaf).length, 3); assert.strictEqual(JSON.stringify(JSON.parse(JSON.stringify(p))), JSON.stringify(p));
});
test('small leaks are closed, big ones still give a room', () => {
  const leaky = [[0, 0, 590, 20], [0, 480, 600, 500], [0, 0, 20, 470], [580, 30, 600, 500]], rooms = [{ name: 'Study', type: 'office', at: [300, 250] }];
  let p = PR.toPlan(draft({ walls: leaky }), rooms); assert.strictEqual(p.rooms.length, 1); near(p.rooms[0].area, 5.6 * 4.6, 0.6); assert.strictEqual(p.height, 2.9);
  p = PR.toPlan(draft({ walls: box.slice(0, 3) }), rooms); assert.strictEqual(p.rooms.length, 1); assert.ok(p.rooms[0].area > 4);
});
test('two rooms on one floor area are divided', () => {
  const p = PR.toPlan(draft(), [{ name: 'Dining', type: 'living', at: [150, 250] }, { name: 'Living', type: 'living', at: [450, 250] }]);
  assert.strictEqual(p.rooms.length, 2); near(p.rooms[0].area + p.rooms[1].area, 5.6 * 4.6, 1.5); assert.ok(p.openings.some(o => o.type === 'open'));
});
test('rooms and drafts from outside are cleaned', () => {
  const p = PR.toPlan(draft({ openings: [null, { type: 'evil', rect: [1, 1, 5, 5] }, { type: 'door', rect: [100, 0, 190, 20], leaf: ['a', 2], sure: 'x' }, { type: 'door', rect: [1, NaN, 3, 4] }], walls: [...box, null, 'x', [1, 2, 3], [5, 5, 5, 5], [Infinity, 0, 1, 1]] }), [null, { name: '<b>x</b>', type: 'hall', at: [300, 250], evil: 1 }, { name: 'y', at: ['a', 1] }, { name: 'z', at: [9999, 9999] }], { height: 'x' });
  assert.strictEqual(p.rooms.length, 1); assert.strictEqual(p.rooms[0].type, 'custom'); assert.strictEqual(p.rooms[0].evil, undefined); assert.match(p.rooms[0].id, /^[a-z0-9]{4,20}$/);
  assert.deepStrictEqual(p.openings, [{ type: 'door', rect: [1, 0, 1.9, 0.2], leaf: null }]); assert.strictEqual(p.height, 2.9);
  [null, {}, { walls: [] }, { walls: 'x' }].forEach(bad => assert.throws(() => PR.toPlan(bad, []), /no walls/));
  assert.throws(() => PR.toPlan(draft({ scale: { x: 0.01, y: 0.01 } }), []), /scale/);
});
test('making a plan again from a plan changes nothing', () => {
  const p = plan(read(drawHome())), again = PR.toPlan({ walls: p.walls.map(b => b.map(v => v * 100)), openings: p.openings.map(o => ({ type: o.type, rect: o.rect.map(v => v * 100), leaf: o.leaf && o.leaf.map(v => v * 100) })), scale: { x: 100, y: 100 } }, p.rooms.map(r => ({ name: r.name, type: r.type, at: r.at.map(v => v * 100) })), { height: p.height });
  assert.deepStrictEqual(again.size, p.size); assert.strictEqual(again.walls.length, p.walls.length); again.rooms.forEach((r, i) => { near(r.area, p.rooms[i].area, 0.05); assert.strictEqual(r.name, p.rooms[i].name); });
});
// ---- found in review
test('a balcony behind a sliding window gets a door that is not sure', () => {
  const g = board(900, 800), wall = (...b) => g.rect(...b, 30), glass = (x0, x1, y) => [0, 5, 10].forEach(d => g.line(x0, y + d, x1, y + d, 90, 1));
  wall(100, 100, 700, 112); wall(100, 100, 112, 700); wall(688, 100, 700, 700); wall(100, 688, 300, 700); wall(380, 688, 700, 700); wall(100, 250, 250, 262); wall(480, 250, 700, 262);
  glass(250, 480, 250); g.line(300, 688, 300, 608); g.arc(300, 688, 80, 270, 360);
  g.text('LIVING', 400, 480); g.text('BALCONY', 400, 180);
  const d = read(g), r = PR.regions(d), o = d.openings.find(q => q.rect[1] < 300);
  assert.strictEqual(r.length, 2); assert.ok(o, JSON.stringify(d.openings)); assert.strictEqual(o.type, 'door'); assert.strictEqual(o.sure, false); assert.strictEqual(o.leaf, null);
});
test('a brick pattern is given up quickly', () => {
  const g = board(1600, 1600), b = 30, from = Date.now();
  for (let y = 0; y < 1600; y++) for (let x = 0; x < 1600; x++) if (y % b < 3 || (x + (Math.floor(y / b) % 2 ? b : 0)) % (2 * b) < 3) g.data.fill(30, (y * 1600 + x) * 4, (y * 1600 + x) * 4 + 3);
  const d = read(g); assert.strictEqual(d.tooMany, true); assert.deepStrictEqual(d.walls, []); assert.ok(Date.now() - from < 8000);
});
test('a home of more than 100 m, and a shaft', () => {
  assert.throws(() => PR.toPlan(draft({ scale: { x: 5, y: 5 } }), []), /more than 100 m/);
  const p = PR.toPlan(draft({ walls: [...box, [20, 60, 580, 70]] }), [{ name: 'Duct', at: [300, 40] }, { name: 'Hall', at: [300, 300] }]);
  assert.deepStrictEqual(p.rooms.map(r => r.name), ['Hall']);
});
test('misread sizes do not spoil the scale', () => {
  const g = drawHome({ names: false });
  [['LIVING ROOM', '5830 X 7770', 3, 3.6], ['BEDROOM', '3830 X 3830', 8.2, 2.4], ['KITCHEN', '9830 X 3830', 8.2, 6.6]].forEach(([n, z, x, y]) => { g.text(n, X(x), Y(y)); g.text(z, X(x), Y(y) + 18, 12); });
  const d = read(g); near(d.scale.x, K, 1.6); near(d.scale.y, K, 1.6);
});

// ---- slanted walls: seen, not read, said
const cornerOff = () => { const g = board(1000, 800), wall = (x0, y0, x1, y1) => g.rect(x0, y0, x1, y1, 20); wall(100, 100, 900, 120); wall(100, 100, 120, 700); wall(100, 680, 600, 700); wall(880, 100, 900, 400); wall(400, 100, 420, 700); g.line(880, 392, 592, 680, 20, 20); return g; };
test('a slanted wall is reported with its place', () => {
  const d = read(cornerOff()); assert.ok(d.slanted && d.slanted.length === 1, JSON.stringify(d.slanted));
  const [x0, y0, x1, y1] = d.slanted[0], [a, b] = x0 > x1 ? [[x0, y0], [x1, y1]] : [[x1, y1], [x0, y0]]; near(a[0], 885, 25); near(a[1], 405, 45); near(b[0], 605, 45); near(b[1], 685, 25);
});
test('straight homes have none, also with doors, thick walls and a crooked scan', () => { ['solid', 'lines', 'hatched'].forEach(style => assert.ok(!('slanted' in read(drawHome({ style }))), style)); assert.ok(!('slanted' in read(crooked(drawHome(), 1.5)))); });
test('slanted lines go into the plan in metres', () => {
  const p = PR.toPlan(draft({ slanted: [[100, 100, 300, 400], ['x', 1, 2, 3]] }), [{ name: 'Hall', type: 'event', at: [300, 250] }]);
  assert.deepStrictEqual(p.slanted, [[1, 1, 3, 4]]); assert.strictEqual(p.rooms[0].type, 'event'); assert.ok(!('slanted' in PR.toPlan(draft({}), [{ name: 'Hall', type: 'event', at: [300, 250] }])));
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
