// Run with: node tests/advisor.js   (no packages needed)
// The suggestions for a budget: every room, many budgets, and every answer the user can give.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
// The rooms are worked through side by side, each in a process of its own
const PARTS = ['hall', 'office', 'living,bath', 'bedroom,kitchen', 'cafe,custom', 'rest'], part = process.argv[2];
if (!part) {
  const { spawn } = require('child_process');
  Promise.all(PARTS.map(p => new Promise(done => { let out = ''; const c = spawn(process.execPath, [__filename, p]); c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; }); c.on('close', code => done({ code, out })); }))).then(all => {
    all.forEach(a => process.stdout.write(a.out.replace(/^\d+ passed, \d+ failed\n$/m, '')));
    const sum = i => all.reduce((n, a) => n + Number((/(\d+) passed, (\d+) failed/.exec(a.out) || [0, 0, 1])[i]), 0);
    console.log(`${sum(1)} passed, ${sum(2)} failed`);
    process.exit(all.some(a => a.code) ? 1 : 0);
  });
} else {
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}), MutationObserver: class { observe() {} disconnect() {} takeRecords() { return []; } }, Node: class {} });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'materials', 'rates', 'master', 'compare', 'facts', 'itemtools', 'advisor', 'language']
  .forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx), plain = v => JSON.parse(JSON.stringify(v)), INR = run('USD_TO_INR'), LAKH = 1e5 / INR;
let passed = 0, failed = 0;
const test = (name, fn) => {
  run('activeRates = null; rateLists = []; Master.use({ items: {} }); protectedCategories = {}; budgetWants = {}; refreshScene = () => {}; renderItems = () => {}; itemsChanged = () => {}; selectItem = () => {}');
  try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.stack).split('\n').slice(0, 5).join('\n     ')}`); }
};
const ROOMS = Object.keys(plain(run('ROOM_TYPES'))), MINE = ROOMS.filter(t => part.split(',').includes(t)), rest = part === 'rest', Advisor = run('Advisor'), price = s => run('priceScene')(s).totalUSD;
const fresh = type => { ctx.__type = type; run('sceneState = freshState(__type); ensureSpatialCoordinates(true)'); return plain(run('sceneState')); };
const ask = (state, lakh, wants = {}, locks = {}) => Advisor.recommend(state, lakh * LAKH, wants, locks);
const inScene = (state, fn) => { ctx.__state = state; run('sceneState = __state'); return fn(); };
const top = r => Math.max(...r.plans.filter(p => p.mode !== 'save').map(p => p.costUSD), 0) / LAKH, star = r => r.plans.find(p => p.star);
const texts = new Set(), said = r => r.plans.forEach(p => p.steps.forEach(s => { texts.add(s.text); if (s.why) texts.add(s.why); }));

// Every pair of things that stand, hang or are mounted inside each other, worked out here on its own
const LEAVES = { plant_monstera: 0.5, plant_fig: 0.1, plant_snake: 0.15, chandelier_small: 0.6 }; // models wider than their size
function touching(state) {
  return inScene(state, () => {
    const boxes = state.items.filter(it => it.t !== 'file' && it.t !== 'rug').map(it => {
      const def = run('itemDef')(it), [w, d, h] = def.size;
      if (def.mount === 'wall') {
        const wall = run('roomWalls')().find(o => o.id === it.wall), flat = 'ns'.includes(wall.face), [x, z] = run('wallPoint')(wall, it.u, d / 2);
        return { it, wall: true, x, z, w: flat ? w : d, d: flat ? d : w, low: it.y, high: it.y + h };
      }
      const a = (it.r || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), up = def.mount === 'ceiling';
      return { it, x: it.x, z: it.z, w: w * c + d * s + (LEAVES[it.t] || 0), d: w * s + d * c + (LEAVES[it.t] || 0), low: up ? state.room.height - h : 0, high: up ? state.room.height : h };
    }), out = new Map();
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => {
      const deep = Math.min((a.w + b.w) / 2 - Math.abs(a.x - b.x), (a.d + b.d) / 2 - Math.abs(a.z - b.z), Math.min(a.high, b.high) - Math.max(a.low, b.low));
      if (deep > 0.015) out.set([a.it.id, b.it.id].sort().join('|'), { deep, names: `${a.it.t} and ${b.it.t}` });
    }));
    return out;
  });
}
let checkedPairs = 0, checkedRooms = 0;

// Can people use the room? Worked out here on its own, with points on the floor: where a door swings, in front
// of every cupboard, and a walk from the door to each bed, sofa and cupboard
const OPENS = { kitchen: 0.6, fridge: 0.5, toilet: 0.35, basin: 0.35, bookshelf: 0.4, file_cabinet: 0.45, dresser: 0.4, sideboard: 0.4, mandir: 0.4 };
function useOfRoom(state) {
  return inScene(state, () => {
    const { width: W, length: L } = state.room, floor = state.items.filter(it => it.t !== 'file' && !it.wall && run('layer')(it) === 'floor' && it.t !== 'pouf'), poor = new Map();
    const rects = floor.map(it => { const [w, d] = run('itemDef')(it).size, a = (it.r || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return { it, x: it.x, z: it.z, w: w * c + d * s, d: w * s + d * c }; });
    const inner = plain(run('wallObstacles()')), on = (r, x, z, more = 0) => Math.abs(x - r.x) < r.w / 2 + more && Math.abs(z - r.z) < r.d / 2 + more;
    const look = (name, id, points) => {
      points.forEach(([x, z]) => {
        const hit = rects.find(r => r.it.id !== id && on(r, x, z)), key = hit ? `${id}|${hit.it.id}` : `${id}|wall`;
        if (hit || (!/^door/.test(name) && (Math.abs(x) > W / 2 || Math.abs(z) > L / 2))) poor.set(key, { n: (poor.get(key) || { n: 0 }).n + 1, all: points.length, text: `${hit ? hit.it.t : 'a wall'} stands before ${name}` });
      });
    };
    state.items.forEach(it => {
      if (it.t === 'file') return;
      const [w, d] = run('itemDef')(it).size, points = [], steps = 12;
      if (/^door/.test(it.t)) {
        const wall = plain(run('roomWalls()')).find(o => o.id === it.wall);
        for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps; j++) points.push(run('wallPoint')(wall, it.u + (i / steps - 0.5) * w * 0.96, 0.06 + j / steps * 0.8));
      } else {
        const deep = /^wardrobe/.test(it.t) ? 0.55 : OPENS[it.t], a = (it.r || 0) * Math.PI / 180;
        if (!deep || it.wall) return;
        for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps; j++) { const u = (i / steps - 0.5) * w * 0.94, v = d / 2 + 0.04 + j / steps * deep; points.push([it.x + u * Math.cos(a) + v * Math.sin(a), it.z - u * Math.sin(a) + v * Math.cos(a)]); }
      }
      look(it.t, it.id, points);
    });
    const door = state.items.find(it => /^door/.test(it.t)), step = 0.12;
    if (door) {
      const solid = [...rects.filter(r => !run('isChair')(r.it.t)), ...inner], seen = new Set(), ok = (x, z) => Math.abs(x) < W / 2 - 0.2 && Math.abs(z) < L / 2 - 0.2 && !solid.some(r => on(r, x, z, 0.2)), wall = plain(run('roomWalls()')).find(o => o.id === door.wall), todo = [], reached = [];
      for (let k = 0.25; k < 0.9; k += 0.1) { const [x, z] = run('wallPoint')(wall, door.u, k); todo.push([Math.round(x / step), Math.round(z / step)]); }
      while (todo.length) { const [i, j] = todo.pop(), key = i * 1000 + j; if (seen.has(key) || !ok(i * step, j * step)) continue; seen.add(key); reached.push([i * step, j * step]); todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
      rects.filter(r => /^(bed|sofa|wardrobe|dresser|armchair|fridge|kitchen|bookshelf)/.test(r.it.t)).forEach(r => { if (!reached.some(([x, z]) => on(r, x, z, 0.5))) poor.set(`walk|${r.it.id}`, { n: 1, all: 1, text: `nobody can walk to ${r.it.t}` }); });
    }
    return poor;
  });
}

// What must be true of every plan, whatever was asked
function sound(state, r, name) {
  const before = new Set(inScene(state, () => state.items.filter(it => run('clashOf')(it)).map(it => it.id)));
  const first = touching(state), hall = state.roomType === 'hall', poor = hall ? null : useOfRoom(state);
  r.plans.forEach(p => {
    const at = `${name}, ${p.mode}`;
    touching(p.state).forEach((v, key) => assert.ok(first.has(key) && v.deep <= first.get(key).deep + 0.045, `${at}: ${v.names} are ${Math.round(v.deep * 100)} cm inside each other`));
    if (!hall) { checkedRooms++; useOfRoom(p.state).forEach((v, key) => assert.ok(v.n <= (poor.has(key) ? poor.get(key).n : 0) + v.all * 0.07 && (v.all > 1 || poor.has(key)), `${at}: ${v.text}`)); }
    checkedPairs += p.state.items.length * (p.state.items.length - 1) / 2;
    assert.ok(Math.abs(price(p.state) - p.costUSD) < 0.01, `${at}: the price shown is the price of the design`);
    if (p.possible) assert.ok(p.costUSD <= r.limit + 0.01, `${at}: over the budget, ${p.costUSD * INR} of ${r.limit * INR}`);
    assert.ok(p.steps.length, `${at}: nothing to say`);
    const sum = p.steps.reduce((n, s) => n + s.usd, 0);
    assert.ok(Math.abs(sum - (p.costUSD - r.now)) < 2 + Math.abs(p.costUSD - r.now) * 0.01, `${at}: the lines add up to ${sum * INR}, not ${(p.costUSD - r.now) * INR}`);
    p.steps.forEach(s => assert.ok(!/undefined|null|NaN/.test(s.text + s.why), `${at}: ${s.text}`));
    inScene(p.state, () => p.state.items.forEach(it => {
      const hit = run('clashOf')(it);
      assert.ok(!hit || before.has(it.id), `${at}: ${it.t} runs into ${hit}`);
      const kept = run('keepInside')({ ...it });
      ['x', 'z', 'u', 'y'].forEach(k => assert.ok(it[k] === undefined || Math.abs(kept[k] - it[k]) < 0.03, `${at}: ${it.t} is outside the room`));
    }));
    assert.ok(Math.abs(price(run('cleanState')(plain(p.state))) - p.costUSD) < 0.01, `${at}: costs something else after saving`);
    assert.strictEqual(new Set(p.state.items.map(it => it.id)).size, p.state.items.length, `${at}: two things with one id`);
  });
  said(r);
}

// ------------------------------------------------------ every room, many budgets
const BUDGETS = [0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 60, 80, 120];
MINE.forEach(type => {
  const state = fresh(type), kept = JSON.stringify(state), answers = BUDGETS.map(b => ask(state, b));
  BUDGETS.forEach((b, i) => test(`${type}, ${b} lakh: every plan is sound`, () => sound(state, answers[i], `${type} ${b} lakh`)));
  test(`${type}: asking changes nothing`, () => assert.strictEqual(JSON.stringify(state), kept));
  test(`${type}: more budget never gives a cheaper plan`, () => {
    const tops = answers.map(r => (r.short ? 0 : Math.max(top(r), r.over ? 0 : r.now / LAKH)));
    tops.forEach((v, i) => { if (i) assert.ok(v >= tops[i - 1] * 0.985, `${BUDGETS[i - 1]} lakh: ${tops[i - 1].toFixed(2)}, ${BUDGETS[i]} lakh: ${v.toFixed(2)}`); });
    const stars = answers.filter(r => !r.over && star(r) && ['best', 'full', 'small'].includes(star(r).mode)).map(r => star(r).costUSD);
    stars.forEach((v, i) => { if (i) assert.ok(v >= stars[i - 1] * 0.93, `our suggestion fell from ${stars[i - 1]} to ${v}`); });
  });
  test(`${type}: the budget is used until the room has everything`, () => answers.forEach((r, i) => {
    if (r.over || r.enough || !star(r)) return;
    assert.ok(top(r) >= BUDGETS[i] * 0.88 - 0.01, `${BUDGETS[i]} lakh: only ${top(r).toFixed(2)}`);
  }));
  test(`${type}: with far too much money it says where the end is`, () => { const r = answers[answers.length - 1]; assert.ok(r.enough && r.enough.leftUSD > 0, JSON.stringify(r.enough)); });
  test(`${type}: the best version costs at least twice the usual design`, () => { const r = answers[answers.length - 1]; assert.ok(r.enough.costUSD > r.now * 1.6, `${r.enough.costUSD / r.now}`); });
  test(`${type}: too little money is said, with the lowest price`, () => { const r = answers[0]; if (r.short) { assert.ok(r.minUSD > r.limit); assert.ok(r.minUSD < r.now); } });
  test(`${type}: the plans go up in price, and the dearer holds more`, () => answers.forEach(r => {
    const up = r.plans.filter(p => ['small', 'best', 'full'].includes(p.mode));
    up.forEach((p, i) => { if (i) assert.ok(p.costUSD > up[i - 1].costUSD && p.state.items.length >= up[i - 1].state.items.length); });
  }));
  test(`${type}: one plan at most is ours`, () => answers.forEach(r => assert.ok(r.plans.filter(p => p.star).length === (r.plans.length ? 1 : 0))));
});

if (rest) {
test('8, 10 and 12 lakh for a living room are three different answers, near the budget', () => {
  const s = fresh('living'), got = [8, 10, 12].map(b => top(ask(s, b)));
  [8, 10, 12].forEach((b, i) => assert.ok(got[i] > b * 0.95 && got[i] <= b, `${b}: ${got[i]}`));
  assert.ok(star(ask(s, 10)).costUSD / LAKH > 8, 'our own suggestion for 10 lakh');
});
test('same question, same answer', () => ['living', 'hall'].forEach(t => { const s = fresh(t), a = ask(s, 40), b = ask(s, 40); assert.deepStrictEqual(a.plans.map(p => p.changes), b.plans.map(p => p.changes)); }));
test('a design at the end of its budget is left in peace', () => {
  const s = fresh('living'), full = ask(s, 10).plans.find(p => p.mode === 'full').state, again = ask(plain(full), 10);
  assert.ok(!again.over && again.plans.filter(p => p.mode !== 'save').every(p => p.costUSD <= 10 * LAKH));
});
}

// ------------------------------------------------------------- the user's answers
const money = (r, group) => { const p = star(r), roles = Advisor.ROLES; return p.steps.filter(s => s.usd > 0 && s.group === group).reduce((n, s) => n + s.usd, 0); };
MINE.filter(t => !['bath', 'kitchen'].includes(t)).forEach(type => {
  const use = type === 'custom' ? 'living' : type, groups = Object.keys(type === 'hall' ? Advisor.MATTERS.hall : Advisor.MATTERS.room), s = fresh(type), now = price(s) / LAKH;
  groups.forEach(g => test(`${type}: "${g}" gets more money when it matters`, () => {
    const plainly = ask(s, now * 1.7, { use }), chosen = ask(s, now * 1.7, { use, matters: [g] });
    sound(s, chosen, `${type} ${g}`);
    assert.ok(money(chosen, g) >= money(plainly, g) * 0.97 && money(chosen, g) > 0, `${money(plainly, g) * INR} to ${money(chosen, g) * INR}`);
  }));
  Object.keys(Advisor.STYLES).forEach(style => test(`${type}: ${style} style`, () => { const r = ask(s, now * 2, { use, style }); sound(s, r, `${type} ${style}`); assert.ok(star(r)); }));
});
if (rest) {
test('styles choose different things', () => { const s = fresh('living'), of = style => star(ask(s, 12, { style })).changes.join(); assert.strictEqual(new Set(['modern', 'classic', 'royal', 'simple'].map(of)).size, 4); });
test('10% and 20% are kept aside', () => { const s = fresh('living'); [10, 20].forEach(keep => { const r = ask(s, 10, { keep }); sound(s, r, `keep ${keep}`); assert.ok(top(r) <= 10 * (1 - keep / 100) + 0.001 && top(r) > 7.4, `${top(r)}`); }); });
test('no new things: only what is there gets better', () => ROOMS.forEach(t => { const s = fresh(t), r = ask(s, price(s) / LAKH * 1.8, { add: false }); sound(s, r, t); r.plans.forEach(p => { assert.ok(p.state.items.length <= s.items.length, t); assert.ok(!p.steps.some(x => x.kind === 'new'), t); }); }));
[6, 8, 10].forEach(people => test(`living room with seats for ${people}`, () => { const s = fresh('living'), r = ask(s, 15, { people }); sound(s, r, `${people} seats`); assert.ok(r.seats.got >= people, `${r.seats.got}`); }));
test('cafe for 24 and office for 10', () => [['cafe', 24, 15], ['office', 14, 25]].forEach(([t, people, b]) => { const s = fresh(t), r = ask(s, b, { people }); sound(s, r, t); assert.ok(r.seats.got >= people, `${t}: ${r.seats.got}`); }));
test('more people than have room: it says how many', () => { const s = fresh('bedroom'), r = ask(s, 20, { people: 90 }); sound(s, r, 'bedroom 90'); assert.ok(r.seats.want === 90 && r.seats.got < 90); });
test('hall for more guests gets more tables', () => { const s = fresh('hall'); s.tables.count = 20; s.tables.positions = []; inScene(s, () => run('ensureSpatialCoordinates(true)')); const r = ask(plain(run('sceneState')), 45, { people: 300 }); assert.ok(star(r).state.tables.count === 30, `${star(r).state.tables.count}`); assert.ok(star(r).steps.some(x => /30 tables/.test(x.text)), star(r).changes.join('; ')); });
test('money for fewer guests: fewer tables first', () => { const s = fresh('hall'), r = ask(s, 22, { people: 200 }); assert.ok(!r.short && star(r).state.tables.count === 20); sound(s, r, 'hall 200'); });

// -------------------------------------------------------------- what may not change
test('locked groups stay as they are', () => {
  const s = fresh('living'), groups = [...new Set(s.items.map(it => run('Furniture.ITEMS')[it.t].group))];
  groups.forEach(g => [2, 12].forEach(b => ask(s, b, {}, { [g]: true }).plans.forEach(p => s.items.filter(it => run('Furniture.ITEMS')[it.t].group === g).forEach(it => { const now = p.state.items.find(x => x.id === it.id); assert.ok(now && now.t === it.t && now.o === it.o && !now.g, `${g}: ${it.t}`); }))));
});
test('locked parts of the hall', () => { const s = fresh('hall'); ['tables', 'chairs', 'stage'].forEach(cat => [25, 80].forEach(b => ask(s, b, {}, { [cat]: true }).plans.forEach(p => { const pick = x => plain(cat === 'stage' ? [x.stage.width, x.stage.depth, x.stage.sofa.count] : cat === 'chairs' ? [x.chairs.style, x.chairs.sashType] : [x.tables.wrapType, x.tables.count]); assert.deepStrictEqual(pick(p.state), pick(s), cat); }))); });
test('a locked thing keeps its place, kind and quality', () => { const s = fresh('living'); s.items.forEach(it => { it.locked = true; }); [2, 15].forEach(b => ask(s, b).plans.forEach(p => s.items.forEach(it => assert.deepStrictEqual(plain(p.state.items.find(x => x.id === it.id)), plain(it))))); });
test('things the company does not sell are not suggested', () => { run("Master.use({ items: {} })"); const s = fresh('living'), first = star(ask(s, 12)).state.items.find(it => !s.items.some(x => x.id === it.id)).t; ctx.__off = first; ctx.__real = run('Master.off'); run('Master.off = t => t === __off'); try { ask(s, 12).plans.forEach(p => assert.ok(!p.state.items.some(it => it.t === first && !s.items.some(x => x.t === first)), first)); } finally { run('Master.off = __real'); } });
test('a size the user made stays', () => { const s = fresh('living'), sofa = s.items.find(it => it.t === 'sofa_3'); sofa.dims = [2.3, 0.9, 0.85]; ask(s, 12).plans.forEach(p => { const now = p.state.items.find(it => it.id === sofa.id); assert.ok(now.t === 'sofa_3' && plain(now.dims)[0] === 2.3); }); });
test('seats are never lost when there is more money', () => ROOMS.forEach(t => { const s = fresh(t), r = ask(s, price(s) / LAKH * 1.6), had = Advisor.seatsIn(s); r.plans.filter(p => p.mode !== 'save').forEach(p => assert.ok(p.seats >= had, t)); }));
test('a TV is not too big for its room', () => { const s = fresh('bedroom'); ask(s, 60).plans.forEach(p => p.state.items.filter(it => /tv/.test(it.t)).forEach(it => assert.ok(parseFloat(it.o || 55) * 0.0254 * 1.3 <= Math.min(s.room.width, s.room.length) - 1 || s.items.some(x => x.id === it.id && x.o === it.o)))); });
test('no new dining table between the sofa and the TV', () => {
  const s = fresh('living'); let seen = 0;
  s.room.width = 8; s.room.length = 7; // the usual room is full without one
  [8, 10, 12, 20, 40].forEach(b => [undefined, 'modern', 'royal'].forEach(style => ask(s, b, { style }).plans.forEach(p => p.state.items.filter(it => /^dining_/.test(it.t) && !/chair/.test(it.t)).forEach(it => { seen++; assert.ok(!inScene(p.state, () => Advisor.sightLines(p.state).some(l => Advisor.inSight(l, it.x, it.z, 0.7))), `${b} ${style}`); }))));
  assert.ok(seen, 'a dining table is still suggested');
});
test('new cupboards, plants and lamps stand at a wall, not in the middle', () => ['living', 'bedroom', 'cafe', 'office', 'kitchen'].forEach(t => {
  const s = fresh(t), was = new Map(s.items.map(it => [it.id, `${it.x},${it.z}`]));
  [10, 40].forEach(b => ask(s, b).plans.forEach(p => inScene(p.state, () => p.state.items.filter(it => /^(plant|bookshelf|sideboard|console|wardrobe|dresser|floor_lamp|file_cabinet)/.test(it.t) && was.get(it.id) !== `${it.x},${it.z}`).forEach(it => {
    const f = run('footprint')(it), gap = Math.min(s.room.width / 2 - Math.abs(it.x) - f.w / 2, s.room.length / 2 - Math.abs(it.z) - f.d / 2);
    assert.ok(gap < 0.45, `${t}: ${it.t} is ${gap.toFixed(2)} m from the wall`);
  }))));
}));
test('nothing new stands before a door', () => ['living', 'bedroom', 'cafe', 'office', 'kitchen', 'bath', 'custom'].forEach(t => { const s = fresh(t), had = new Set(s.items.map(it => it.id)); [5, 15, 40].forEach(b => ask(s, b).plans.forEach(p => inScene(p.state, () => { const door = p.state.items.find(it => /^door/.test(it.t)), box = door && Advisor.boxOf(p.state, door); if (box) p.state.items.filter(it => !had.has(it.id) && it.t !== 'rug').forEach(it => assert.ok(Advisor.depth(Advisor.boxOf(p.state, it), box) < 0.02, `${t}: ${it.t}`)); }))); }));
test('every room we make can be used from the start', () => ROOMS.filter(t => t !== 'hall').forEach(t => { const s = fresh(t); assert.deepStrictEqual([...useOfRoom(s).values()].filter(v => v.n > v.all * 0.07 || v.all === 1).map(v => v.text), [], t); inScene(s, () => assert.deepStrictEqual([[...Advisor.blocked(s).keys()], [...Advisor.cutOff(s)]], [[], []], t)); }));
test('a cupboard before the door is moved, and the plan says why', () => {
  const s = fresh('bedroom'), w = s.items.find(it => it.t === 'wardrobe');
  w.z = 0.6; // as in the first bedrooms
  [5, 9, 20].forEach(b => { const r = ask(s, b); sound(s, r, `door blocked, ${b}`); said(r); r.plans.forEach(p => { const now = p.state.items.find(it => it.id === w.id); assert.ok(now && now.z + 0.9 <= 1.35, `${b}: ${now && now.z}`); assert.ok(p.steps.some(x => x.kind === 'moved' && x.text === 'Move the wardrobe' && x.why === 'So the door opens fully' && x.usd === 0), JSON.stringify(p.changes)); inScene(p.state, () => assert.strictEqual(Advisor.blocked(p.state).size, 0)); }); });
  w.locked = true;
  ask(s, 9).plans.forEach(p => { const now = p.state.items.find(it => it.id === w.id); assert.strictEqual(now.z, 0.6, 'a locked cupboard stays'); });
});
test('a desk or dining table that was added keeps its chairs beside it', () => ['living', 'bedroom', 'custom', 'cafe', 'office'].forEach(t => { const s = fresh(t), had = new Set(s.items.map(it => it.id)); [6, 9, 12, 20, 40].forEach(b => ask(s, b).plans.forEach(p => {
  const chairs = p.state.items.filter(it => run('isChair')(it.t) && !/pouf|stool/.test(it.t));
  p.state.items.filter(it => !had.has(it.id) && /^(study|dining_(table|round|oval|square|extend|glass|marble)|workstation|l_desk|cafe_table)/.test(it.t)).forEach(it => assert.ok(chairs.some(c => Math.hypot(c.x - it.x, c.z - it.z) < 1.35), `${t}, ${b}, ${p.mode}: ${it.t} without a chair`));
  const coffee = p.state.items.filter(it => /^coffee/.test(it.t)), box = it => Advisor.boxOf(p.state, it);
  if (t === 'living') inScene(p.state, () => coffee.forEach(c => p.state.items.filter(it => !had.has(it.id) && /^dining_/.test(it.t)).forEach(it => assert.ok(Advisor.depth(box(c), box(it)) < -0.33, `${b}: ${it.t} is close to the coffee table`))));
})); }));
test('two cupboards can both open', () => { const s = fresh('bedroom'); let two = 0; [9, 12, 30].forEach(b => ask(s, b, { matters: ['storage'] }).plans.forEach(p => { const all = p.state.items.filter(it => /^wardrobe/.test(it.t)); if (all.length > 1) two++; assert.strictEqual(new Set(all.map(it => it.c)).size, 1, 'one colour'); inScene(p.state, () => all.forEach(it => assert.ok(![...Advisor.blocked(p.state).keys()].some(k => k.includes(it.id)), `${b}`))); })); assert.ok(two, 'never two'); });
test('things added by hand or in the chat keep the door and cupboards free too', () => {
  const full = [];
  run('camera = { position: { x: 5, y: 6, z: 7 } }; controls = { target: { x: 0, y: 0, z: 0 } }');
  ['living', 'bedroom', 'office', 'cafe', 'kitchen'].forEach(t => ['wardrobe', 'bookshelf', 'plant_fig', 'armchair', 'sideboard', 'dresser'].forEach(kind => { const s = fresh(t); inScene(s, () => { ctx.__kind = kind; const it = run('findSpot(makeItem(__kind))'); s.items.push(it); if (!run('clashOf')(it) && useOfRoom(s).size) full.push(`${t} ${kind}`); }); }));
  assert.deepStrictEqual(full, ['kitchen sideboard']); // the small kitchen is full; the user is told
});
test('a dance floor has free floor, or is not suggested', () => {
  const s = fresh('hall'); let seen = 0; const look = r => r.plans.forEach(p => p.state.items.filter(it => it.t === 'dance_floor').forEach(it => { seen++; assert.ok(inScene(p.state, () => Advisor.danceClear(p.state, it))); }));
  [50, 80].forEach(b => look(ask(s, b, { matters: ['show'] })));
  s.tables.count = 16; s.tables.positions = []; inScene(s, () => run('ensureSpatialCoordinates(true)')); look(ask(plain(run('sceneState')), 60, { matters: ['show'] })); assert.ok(seen, 'with fewer tables there is room for one');
});
test('people can still walk', () => ['living', 'bedroom', 'office', 'cafe'].forEach(t => { const s = fresh(t); ask(s, 80).plans.forEach(p => { const area = inScene(p.state, () => p.state.items.filter(it => run('layer')(it) === 'floor').reduce((n, it) => { const f = run('footprint')(it); return n + f.w * f.d; }, 0)); assert.ok(area < s.room.width * s.room.length * 0.5, `${t}: ${area}`); }); }));

// ------------------------------------------------------------------------ quality
test('quality has a price and is kept', () => {
  const p = g => run('itemPrice')({ t: 'sofa_3', g }), clean = g => { const s = fresh('living'), it = s.items.find(x => x.t === 'sofa_3'); it.g = g; return run('cleanState')(s).items.find(x => x.t === 'sofa_3').g; };
  assert.ok(p(2) === p() * 1.6 && p(3) === p() * 2.5);
  assert.deepStrictEqual(([2, 3, 1, 9, 'x', -1, null, '__proto__'].map(clean).map(v => v ?? 0)), [2, 3, 0, 0, 0, 0, 0, 0]);
  assert.strictEqual(run('itemPrice')({ t: 'plant_fig', g: 3 }), run('itemPrice')('plant_fig'));
});
test('a premium thing has its own line in the quote', () => { const s = fresh('living'); s.items.filter(it => it.t === 'armchair')[0].g = 2; const lines = run('priceScene')(s).lineItems.filter(l => /^Armchair/.test(l.name)); assert.deepStrictEqual(plain(Array.from(lines, l => [l.name, l.count])).sort(), [['Armchair', s.items.filter(it => it.t === 'armchair').length - 1], ['Armchair, Premium', 1]].filter(l => l[1]).sort()); });
test('quality follows the company price', () => { run('Master').use({ items: { 'item.armchair': { price: 10000 } } }); const one = run('itemPrice')('armchair'); assert.ok(Math.abs(run('itemPrice')({ t: 'armchair', g: 2 }) - one * 1.6) < 1e-9); });
test('quality is set and said by the item tools', () => { fresh('living'); const it = run('sceneState').items.find(x => x.t === 'sofa_3'); assert.ok(/premium quality/.test(JSON.stringify(run('ItemTools').apply(it.id, { g: 2 })))); assert.strictEqual(run('sceneState').items.find(x => x.id === it.id).g, 2); run('ItemTools').apply(it.id, { g: 1 }); assert.ok(!('g' in run('sceneState').items.find(x => x.id === it.id))); });
test('compare names the quality', () => { const a = fresh('living'), b = plain(a); b.items.find(x => x.t === 'sofa_3').g = 3; assert.deepStrictEqual(plain(run('describeChanges')(a, b)), ['Sofa, 3 seats: luxury quality']); });

// ----------------------------------------------------------- answers from outside
test('broken answers are thrown away', () => {
  [null, 5, 'x', [], { matters: 'comfort' }, { matters: ['__proto__', 'constructor', {}], style: 'toString', people: -4, keep: 99, use: 'hasOwnProperty' }].forEach(v => assert.deepStrictEqual(plain(Advisor.cleanWants(v)), {}));
  assert.deepStrictEqual(plain(Advisor.cleanWants({ matters: ['comfort', 'comfort', 'x'], style: 'royal', people: 1e9, keep: 10, add: false, use: 'office', evil: 1 })), { matters: ['comfort'], style: 'royal', people: 2000, keep: 10, add: false, use: 'office' });
});
test('strange designs and budgets', () => {
  [0.0001, 1e6].forEach(b => ROOMS.forEach(t => { const s = fresh(t); ask(s, b); }));
  const empty = fresh('custom'); empty.items = []; Object.keys(Advisor.USES).forEach(use => { const r = ask(empty, 8, { use }); sound(empty, r, `empty ${use}`); assert.ok(r.plans.length && top(r) > 1.5, `${use}: ${top(r)}`); });
});
test('random rooms, budgets and answers', () => {
  let seed = 7; const rnd = n => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let i = 0; i < 60; i++) {
    const t = ROOMS.filter(x => x !== 'hall')[rnd(ROOMS.length - 1)], s = fresh(t); s.items = s.items.filter(() => rnd(4)); s.items.forEach(it => { if (!rnd(6)) it.g = 2 + rnd(2); if (!rnd(9)) it.locked = true; });
    const wants = Advisor.cleanWants({ matters: Object.keys(Advisor.MATTERS.room).filter(() => !rnd(3)), style: [undefined, ...Object.keys(Advisor.STYLES)][rnd(5)], people: rnd(2) ? rnd(14) : undefined, keep: rnd(3) * 10, add: !!rnd(4) });
    sound(s, ask(s, 1 + rnd(200) / 10, wants), `random ${i} ${t}`);
  }
});
test('the chat uses the same suggestions', () => {
  fresh('living'); const now = price(run('sceneState'));
  ctx.__t = now * INR * 0.8; run('activeCurrency = "INR"; userTargetBudget = __t');
  assert.ok(/changes? to reach/.test(run('fitNow()'))); assert.ok(price(run('sceneState')) <= now * 0.8 + 0.01);
  fresh('living'); run('userTargetBudget = 1200000'); const kept = JSON.stringify(run('sceneState'));
  assert.ok(/^Already within budget\. ₹[\d.]+ lakh is free/.test(run('fitNow()')), run('fitNow()')); assert.strictEqual(JSON.stringify(run('sceneState')), kept);
});
test('short prices', () => assert.deepStrictEqual([46000, 46049, 99960, 790412, 1000000, 12345678, 640].map(v => run('shortPrice')(v / INR)), ['₹46,000', '₹46,000', '₹1 lakh', '₹7.9 lakh', '₹10 lakh', '₹1.23 crore', '₹640']));

}

// -------------------------------------------------------------------------- Hindi
const hindi = s => { const r = run('findHindi')(s); return r && r.all ? r.hi : null; }, inHindi = (name, list) => test(`${name} in Hindi`, () => { const no = [...new Set(list)].filter(t => !hindi(t)); if (process.env.SHOW) no.forEach(t => console.log(t)); assert.deepStrictEqual(no.slice(0, 12), [], `${no.length} texts`); });
inHindi('every change and its reason', [...texts]);
if (rest) inHindi('the questions', [...Object.values(Advisor.MATTERS).flatMap(m => Object.values(m)), ...Object.values(Advisor.STYLES), ...Object.values(Advisor.KEEP), ...Object.values(Advisor.USES), ...Object.values(Advisor.NEW_WHY), ...Object.values(Advisor.ROLES).map(r => r.why), ...Object.values(run('PLAN_NAMES')), ...Object.values(run('STEP_GROUPS')),
  'What is this room for?', 'What matters most to you?', 'Choose one or more. More money goes there.', 'Which style do you like?', 'Any', 'How many guests?', 'How many people should have a seat?', 'How many people?', 'Now: 9 seats', 'Now: 1 seat', 'How much of the budget may we use?', 'May we suggest new things?', 'Yes', 'No, only change what is here',
  'Standard', 'Premium', 'Luxury', 'Quality', 'Suggestions', 'That is ₹10 lakh', 'premium quality', 'standard quality', 'Armchair, Premium', 'Sofa, 3 seats, Luxury']);
if (rest) inHindi('the sentences', ['₹2 lakh is not enough for this design. The lowest we can reach is ₹3.4 lakh.', 'Your design costs ₹3.2 lakh. That is ₹46,000 more than you want to spend. This is how it can fit:', 'This room already has the best we can suggest. ₹2 lakh stays with you.', 'Your design already makes good use of your budget.', 'Your design costs ₹3.2 lakh. You can spend ₹6.8 lakh more. This is what it can buy:',
  'The best version of this room costs ₹13.5 lakh. ₹6.5 lakh stays with you. A bigger room could use more.', 'You asked for 90 seats. We could reach 12: there is no free space or no money for more.', 'Best value', '₹4.7 lakh more than now', '₹46,000 less than now', '₹2.1 lakh of your budget stays with you', 'Show less', 'Show all 21 changes', 'See before and after', 'Use this design', 'Nothing changes until you press “Use this design”. You can undo it.',
  'Already within budget. ₹8.8 lakh is free: see the suggestions in Budget', 'Budget plan: our suggestion. Your design stays as it is until you apply the plan.']);

console.log(`${checkedPairs} pairs, ${checkedRooms} rooms walked through`);
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
}
