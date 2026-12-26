// Run with: node tests/home.js   (no packages needed)
// Homes made from a plan: what is stored, the design of each room, where furniture
// stands, the sums, and that a full storage never leaves half a home behind.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });

// Storage like in a browser, with a limit that a test can set
class FakeStorage {
  getItem(k) { return Object.prototype.hasOwnProperty.call(this, k) ? this[k] : null; }
  removeItem(k) { delete this[k]; }
  setItem(k, v) {
    const used = Object.keys(this).filter(o => o !== k).reduce((n, o) => n + this[o].length, 0);
    if (used + String(v).length > room.limit) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
    this[k] = String(v);
  }
}
const room = { limit: Infinity }, local = new FakeStorage(), heard = [], answers = [];
const ctx = vm.createContext({
  THREE: anything, document: new Proxy({}, { get: (t, k) => (k === 'dispatchEvent' ? e => heard.push(e) : anything) }), window: anything, navigator: anything, localStorage: local, sessionStorage: new FakeStorage(), indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance,
  addEventListener() {}, fetch: () => new Promise(() => {}), CustomEvent: class { constructor(type, more) { this.type = type; this.detail = more && more.detail; } }, confirm: t => { answers.push(t); return true; }
});
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'walk', 'shape', 'facts', 'rates', 'materials', 'home'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx), plain = v => JSON.parse(JSON.stringify(v)), Home = run('Home');
// Nothing is drawn here: opening a design or a home only notes what would be shown
ctx.nothing = anything;
run(`scene = renderer = nothing; dirLight = nothing; camera = { position: { x: 3, y: 4, z: 5 } }; controls = { target: { x: 0, y: 0, z: 0 } }; const toasts = []; showGlobalToast = t => toasts.push(t); setSaveStatus = () => {}; refreshScene = () => {};
  const Account = { deleteNote: () => '', deletesHome: () => false, decorate: () => {}, has: () => inAccount }; let inAccount = null; designDocument = () => ({ version: 1, id: designId, name: designName, updated: 1, state: sceneState, home: designHome || undefined });
  Hooks.setup[Hooks.setup.length - 1]();`);
const toasts = run('toasts');

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.011, `${m || ''} expected ${b}, got ${a}`);

// A real flat of 50 square metres, measured by hand from a government plan
const FLAT = { size: [9.255, 8.295], height: 2.9,
  walls: [[0.01, 0, 1.228, 0.213], [2.751, 0, 4.637, 0.213], [6.15, 0, 7.015, 0.213], [0, 3.334, 0.668, 3.449], [1.434, 3.334, 2.849, 3.441], [4.775, 3.343, 7.025, 3.449], [5.089, 5.512, 5.796, 5.619], [0, 5.859, 0.815, 6.072], [2.142, 5.868, 2.859, 5.965], [2.142, 5.965, 3.871, 6.072], [3.773, 8.081, 8.027, 8.188], [2.751, 8.188, 8.036, 8.295], [0, 0.009, 0.216, 6.063], [3.763, 0, 3.871, 3.441], [6.907, 0, 7.025, 3.449], [9.147, 1.823, 9.255, 8.295], [1.425, 3.343, 1.533, 6.072], [2.751, 4.196, 2.859, 6.072], [3.763, 5.512, 3.871, 6.081], [5.688, 5.512, 5.806, 8.295], [9.039, 8.081, 9.255, 8.286]],
  openings: [
    {type: 'window', rect: [1.228, 0, 2.751, 0.213], leaf: null},
    {type: 'window', rect: [4.637, 0, 6.16, 0.213], leaf: null},
    {type: 'window', rect: [0.825, 5.85, 1.425, 6.063], leaf: null},
    {type: 'window', rect: [1.533, 5.85, 2.142, 6.063], leaf: null},
    {type: 'window', rect: [3.763, 6.819, 3.871, 8.081], leaf: null},
    {type: 'door', rect: [7.025, 3.334, 9.147, 3.441], leaf: null},
    {type: 'window', rect: [7.025, 1.814, 9.147, 1.929], leaf: null},
    {type: 'window', rect: [2.751, 6.063, 2.859, 8.179], leaf: null},
    {type: 'door', rect: [2.859, 3.334, 3.763, 3.441], leaf: [3.743, 2.632]},
    {type: 'door', rect: [3.881, 3.334, 4.775, 3.441], leaf: [3.91, 2.632]},
    {type: 'door', rect: [0.668, 3.334, 1.425, 3.441], leaf: [1.405, 4.018]},
    {type: 'door', rect: [2.751, 3.441, 2.859, 4.187], leaf: [2.171, 3.485]},
    {type: 'door', rect: [3.763, 6.063, 3.871, 6.819], leaf: [3.183, 6.108]},
    {type: 'door', rect: [8.036, 8.081, 9.039, 8.286], leaf: [8.999, 7.352]},
    {type: 'open', rect: [3.871, 5.512, 5.089, 5.61], leaf: null}],
  rooms: [
    {id: 'bedone', name: 'Bedroom 1', type: 'bedroom', box: [0.226, 0.213, 3.753, 3.334], cut: null, at: [2.535, 3.023], area: 11.01},
    {id: 'bedtwo', name: 'Bedroom 2', type: 'bedroom', box: [3.881, 0.213, 6.907, 3.334], cut: null, at: [4.5, 2.578], area: 9.44},
    {id: 'bathone', name: 'Toilet 1', type: 'bath', box: [0.226, 3.44, 1.425, 5.85], cut: null, at: [0.815, 4.445], area: 2.89},
    {id: 'bathtwo', name: 'Toilet 2', type: 'bath', box: [1.533, 3.44, 2.741, 5.85], cut: null, at: [2.093, 4.445], area: 2.91},
    {id: 'living', name: 'Living hall', type: 'living', box: [2.859, 3.44, 9.147, 8.081], cut: {corner: 'sw', w: 2.938, l: 2.569}, at: [7.448, 5.156], area: 21.63},
    {id: 'kitchen', name: 'Kitchen', type: 'kitchen', box: [3.881, 5.61, 5.689, 8.081], cut: null, at: [4.5, 6.756], area: 4.47},
    {id: 'balcony', name: 'Balcony', type: 'custom', box: [7.025, 1.929, 9.147, 3.334], cut: null, at: [8.037, 2.578], area: 2.98},
    {id: 'wash', name: 'Wash', type: 'custom', box: [2.859, 6.063, 3.763, 8.081], cut: null, at: [3.223, 7.468], area: 1.82}] };

// Three such flats as the reader gives them
const P2 = {"size":[7.461,6.698],"height":2.9,"rooms":[{"id":"room1","name":"Wash","type":"custom","box":[3.428,0.074,5.236,1.154],"cut":null,"area":1.95,"at":[3.993,0.591]},{"id":"room2","name":"Bedroom","type":"bedroom","box":[0.218,0.264,3.318,3.367],"cut":null,"area":9.62,"at":[1.832,1.751]},{"id":"room3","name":"Kitchen","type":"kitchen","box":[3.428,1.264,5.236,3.367],"cut":null,"area":3.8,"at":[4.37,2.184]},{"id":"room4","name":"Balcony","type":"custom","box":[5.349,1.963,7.348,3.367],"cut":null,"area":2.81,"at":[6.142,2.665]},{"id":"room5","name":"Bath","type":"bath","box":[0.218,3.455,2.217,4.669],"cut":null,"area":2.43,"at":[0.843,4.087]},{"id":"room6","name":"Living hall","type":"living","box":[2.323,3.455,7.348,6.485],"cut":{"corner":"sw","w":1.105,"l":1.816},"area":13.22,"at":[4.94,4.907]},{"id":"room7","name":"WC","type":"bath","box":[2.323,4.794,3.318,5.882],"cut":null,"area":1.08,"at":[2.841,5.315]}],"walls":[[0,0.264,0.218,4.889],[0,0.043,1.02,0.264],[0.218,3.367,2.323,3.469],[2.217,3.469,2.323,3.933],[3.324,0.264,3.434,3.477],[2.517,0.043,3.434,0.264],[0.809,4.669,2.323,4.889],[2.112,4.889,2.331,5.985],[5.236,1.154,5.349,3.455],[4.176,3.367,5.236,3.455],[7.348,1.86,7.461,6.698],[2.921,5.882,3.318,5.992],[3.318,4.794,3.428,6.485],[3.067,4.676,3.428,4.794],[3.318,6.485,6.247,6.698],[4.176,1.154,4.386,1.264],[6.037,3.367,6.392,3.455]],"openings":[{"type":"window","rect":[2.331,5.882,2.921,5.992],"leaf":null},{"type":"window","rect":[0.218,4.669,0.809,4.889],"leaf":null},{"type":"door","rect":[3.434,3.367,4.176,3.455],"leaf":null},{"type":"door","rect":[3.434,1.154,4.176,1.264],"leaf":[3.434,0.551]},{"type":"door","rect":[2.323,4.676,3.067,4.794],"leaf":[2.36,5.339]},{"type":"door","rect":[2.217,3.933,2.323,4.669],"leaf":[1.604,4.669]},{"type":"window","rect":[4.386,1.154,5.236,1.264],"leaf":null},{"type":"door","rect":[6.247,6.485,7.348,6.698],"leaf":[7.392,5.709]},{"type":"window","rect":[1.02,0.043,2.517,0.264],"leaf":null},{"type":"door","rect":[2.323,3.367,3.324,3.469],"leaf":[3.324,2.642]},{"type":"window","rect":[5.349,1.889,7.348,1.963],"leaf":null},{"type":"door","rect":[5.349,3.367,6.037,3.455],"leaf":[5.349,2.791]},{"type":"window","rect":[6.392,3.367,7.348,3.455],"leaf":null},{"type":"window","rect":[3.431,0,5.349,0.074],"leaf":null},{"type":"window","rect":[5.236,0.074,5.349,1.154],"leaf":null}]};
const P4 = {"size":[9.158,8.214],"height":2.9,"rooms":[{"id":"room1","name":"Bedroom 1","type":"bedroom","box":[0.194,0.22,3.714,3.302],"cut":null,"area":10.84,"at":[1.734,1.697]},{"id":"room2","name":"Bedroom 2","type":"bedroom","box":[3.84,0.22,6.835,3.302],"cut":null,"area":9.23,"at":[5.328,1.836]},{"id":"room3","name":"Balcony","type":"custom","box":[6.951,1.866,9.051,3.302],"cut":null,"area":3.01,"at":[7.695,2.554]},{"id":"room4","name":"Toilet 1","type":"bath","box":[0.194,3.398,1.41,5.802],"cut":null,"area":2.92,"at":[0.777,4.049]},{"id":"room5","name":"Toilet 2","type":"bath","box":[1.536,3.398,2.713,5.802],"cut":null,"area":2.83,"at":[2.1,4.049]},{"id":"room6","name":"Living hall","type":"living","box":[2.829,3.398,9.051,8.003],"cut":{"corner":"sw","w":2.917,"l":2.104},"area":21.6,"at":[7.366,5.221]},{"id":"room7","name":"Kitchen","type":"kitchen","box":[3.84,5.555,5.619,8.003],"cut":null,"area":4.35,"at":[4.693,6.422]},{"id":"room8","name":"Wash","type":"custom","box":[2.829,6.004,3.714,8.126],"cut":null,"area":1.88,"at":[3.29,6.491]}],"walls":[[0.194,3.302,0.671,3.407],[0,0.22,0.194,5.802],[0,5.802,0.826,6.013],[0,0,1.225,0.22],[3.724,0.22,3.84,3.416],[2.713,0,4.589,0.22],[6.835,0.22,6.951,3.302],[4.725,3.302,6.951,3.416],[6.076,0,6.951,0.22],[1.41,3.302,2.829,3.398],[1.41,3.398,1.536,6.013],[2.119,5.802,2.839,6.013],[2.713,5.899,3.84,6.004],[2.713,4.147,2.839,5.802],[3.724,5.45,3.84,5.899],[9.051,1.805,9.158,8.214],[2.713,8.126,3.743,8.214],[3.714,8.003,7.963,8.214],[5.619,5.555,5.746,8.003],[5.036,5.45,5.746,5.555]],"openings":[{"type":"window","rect":[0.826,5.802,1.41,6.013],"leaf":null},{"type":"window","rect":[1.536,5.802,2.119,6.013],"leaf":null},{"type":"door","rect":[0.671,3.302,1.41,3.398],"leaf":[1.41,3.966]},{"type":"door","rect":[2.713,3.398,2.839,4.147],"leaf":[2.094,3.368]},{"type":"door","rect":[3.84,3.302,4.725,3.416],"leaf":[3.805,2.606]},{"type":"door","rect":[2.829,3.302,3.724,3.398],"leaf":[3.724,2.576]},{"type":"door","rect":[7.963,8.003,9.051,8.214],"leaf":[9.051,7.232]},{"type":"open","rect":[3.84,5.45,5.036,5.555],"leaf":null},{"type":"window","rect":[1.225,0,2.713,0.22],"leaf":null},{"type":"window","rect":[4.589,0,6.076,0.22],"leaf":null},{"type":"window","rect":[6.951,3.302,9.051,3.416],"leaf":null},{"type":"door","rect":[3.724,6.004,3.84,6.704],"leaf":[3.165,6.105]},{"type":"window","rect":[3.724,6.704,3.84,8.003],"leaf":null},{"type":"window","rect":[2.713,6.013,2.839,8.126],"leaf":null},{"type":"window","rect":[6.951,1.805,9.051,1.866],"leaf":null}]};
const P6 = {"size":[10.153,9.092],"height":2.9,"rooms":[{"id":"room2","name":"Bedroom 1","type":"bedroom","box":[6.938,0.206,9.938,3.811],"cut":null,"area":10.82,"at":[8.44,2.19]},{"id":"room3","name":"Study room","type":"office","box":[3.04,0.705,5.422,3.811],"cut":null,"area":7.4,"at":[4.225,2.19]},{"id":"room4","name":"Toilet 1","type":"bath","box":[5.519,0.705,6.83,2.802],"cut":null,"area":2.75,"at":[6.165,1.391]},{"id":"room5","name":"Balcony","type":"custom","box":[0.129,2.361,2.91,3.811],"cut":null,"area":4.03,"at":[0.882,3.056]},{"id":"room6","name":"Room 2","type":"custom","box":[5.519,2.91,6.83,3.811],"cut":null,"area":1.18,"at":[6.038,3.379]},{"id":"room7","name":"Living hall","type":"living","box":[0.129,3.909,6.866,9.034],"cut":{"corner":"se","w":3.697,"l":1.862},"area":24.36,"at":[1.954,5.511]},{"id":"room8","name":"Bedroom 2","type":"bedroom","box":[6.938,3.909,9.938,7.015],"cut":null,"area":9.32,"at":[8.5,5.398]},{"id":"room9","name":"Toilet 2","type":"bath","box":[5.551,5.007,6.866,7.143],"cut":null,"area":2.75,"at":[6.181,5.674]},{"id":"room10","name":"Kitchen","type":"kitchen","box":[3.255,7.221,5.422,9.034],"cut":null,"area":3.93,"at":[4.203,8.165]}],"walls":[[6.83,0.206,6.938,2.077],[6.83,0,7.696,0.206],[5.422,0,5.519,2.91],[4.969,0.5,5.551,0.725],[5.519,2.802,6.952,2.91],[5.519,0.598,6.241,0.705],[9.938,0.206,10.153,7.025],[6.834,3.831,9.938,3.909],[9.183,0,10.153,0.206],[9.183,7.025,10.153,7.231],[2.91,0.705,3.04,3.909],[3.04,3.811,5.54,3.909],[2.91,0.5,3.481,0.705],[0,2.302,0.129,9.034],[6.866,4.811,6.952,5.536],[6.834,5.536,6.952,7.015],[6.834,7.015,7.696,7.231],[5.422,4.909,6.09,5.007],[5.422,5.007,5.551,7.143],[5.422,7.143,6.241,7.221],[6.111,7.113,6.241,7.221],[3.169,7.113,3.255,9.034]],"openings":[{"type":"window","rect":[6.241,0.598,6.83,0.705],"leaf":null},{"type":"window","rect":[6.241,7.143,6.834,7.221],"leaf":null},{"type":"door","rect":[6.09,4.909,6.866,5.007],"leaf":[6.897,5.634]},{"type":"door","rect":[6.83,2.077,6.938,2.802],"leaf":[6.205,2.832]},{"type":"door","rect":[6.866,3.909,6.952,4.811],"leaf":[7.672,3.873]},{"type":"open","rect":[5.54,3.831,6.834,3.909],"leaf":null},{"type":"window","rect":[7.696,0,9.183,0.206],"leaf":null},{"type":"window","rect":[3.481,0.5,4.969,0.705],"leaf":null},{"type":"window","rect":[7.696,7.025,9.183,7.231],"leaf":null},{"type":"door","rect":[5.422,2.91,5.519,3.811],"leaf":[4.781,3.811]},{"type":"door","rect":[6.83,2.91,6.938,3.831],"leaf":[7.685,3.868]},{"type":"window","rect":[5.519,0,6.83,0.206],"leaf":null},{"type":"door","rect":[5.422,7.221,5.551,7.92],"leaf":[6.124,7.221]},{"type":"window","rect":[5.422,7.92,5.551,9.034],"leaf":null},{"type":"window","rect":[0.129,3.811,2.91,3.909],"leaf":null},{"type":"window","rect":[0.129,2.302,2.91,2.361],"leaf":null},{"type":"open","rect":[3.255,7.172,5.422,7.231],"leaf":null},{"type":"open","rect":[0,9.034,5.551,9.092],"leaf":null}]};

// One room with walls of 0.2 m around it. Openings: [wall, middle, width, type, swings in]
function oneRoom(type, w, l, openings = [['s', w / 2, 0.9, 'door', true]], more = {}) {
  const t = 0.2, box = [t, t, t + w, t + l];
  const rect = (side, at, wide) => ({ n: [t + at - wide / 2, 0, t + at + wide / 2, t], s: [t + at - wide / 2, t + l, t + at + wide / 2, l + 2 * t], w: [0, t + at - wide / 2, t, t + at + wide / 2], e: [t + w, t + at - wide / 2, w + 2 * t, t + at + wide / 2] })[side];
  const leaf = (r, side) => ({ n: [r[0], t + r[2] - r[0]], s: [r[0], t + l - (r[2] - r[0])], w: [t + r[3] - r[1], r[1]], e: [t + w - (r[3] - r[1]), r[1]] })[side];
  return {
    size: [w + 2 * t, l + 2 * t], height: 2.9, walls: [[0, 0, w + 2 * t, t], [0, l + t, w + 2 * t, l + 2 * t], [0, 0, t, l + 2 * t], [w + t, 0, w + 2 * t, l + 2 * t]],
    openings: openings.map(([side, at, wide, kind, swings]) => { const r = rect(side, at, wide); return { type: kind, rect: r, leaf: swings ? leaf(r, side) : null }; }),
    rooms: [{ id: 'room1', name: 'Room', type, box, cut: null, area: w * l, at: [t + w / 2, t + l / 2], ...more }]
  };
}
const design = (plan, i = 0) => { const p = Home.cleanPlan(plan); return { p, room: p.rooms[i], state: Home.roomState(p, p.rooms[i]) }; };

// Inside, apart, clear of doors and passages, and every door still reached
function check({ p, room: r, state }, label) {
  ctx.S = state; ctx.P = p; ctx.R = r;
  run('sceneState = S');
  const { keep, doors } = run('Home.partsOf(P, R, S.room)'), overlaps = run('overlaps'), foot = run('footprint'), layer = run('layer'), cut = run('notchBox')();
  const floor = state.items.filter(it => layer(it) === 'floor');
  assert.deepStrictEqual(plain(run('cleanState(S)')), plain(state), `${label}: cleaning changes it`);
  floor.forEach(it => {
    const f = { x: it.x, z: it.z, ...foot(it) }, name = `${label}: ${it.t}`;
    assert.ok(Math.abs(it.x) + f.w / 2 <= state.room.width / 2 + 0.01 && Math.abs(it.z) + f.d / 2 <= state.room.length / 2 + 0.01, `${name} is outside`);
    assert.strictEqual(run('clashOf')(it), null, `${name} overlaps`);
    keep.forEach(k => assert.ok(!overlaps(f, k, 0.02), `${name} stands in front of a door or passage`));
    if (cut) assert.ok(!overlaps(f, cut.box, 0.001), `${name} is in the missing corner`);
  });
  state.items.filter(it => it.wall).forEach(it => assert.ok(run('roomWalls')().some(w => w.id === it.wall && it.u >= w.from && it.u <= w.to), `${label}: ${it.t} is off its wall`));
  // A person of 40 cm walks from the first door to all others
  const W = state.room.width, L = state.room.length, s = 0.1, seen = new Set(), solid = [...run('wallObstacles')(), ...floor.map(it => ({ x: it.x, z: it.z, ...foot(it) }))];
  const free = (x, z) => Math.abs(x) <= W / 2 - 0.15 && Math.abs(z) <= L / 2 - 0.15 && !solid.some(o => Math.abs(x - o.x) < o.w / 2 + 0.15 && Math.abs(z - o.z) < o.d / 2 + 0.15);
  const at = doors.map(d => run('wallPoint')(d.wall, d.u, 0.35)).filter(q => free(...q));
  if (at.length > 1) {
    const todo = [at[0].map(v => Math.round(v / s))];
    while (todo.length) { const [i, j] = todo.pop(), k = `${i},${j}`; if (seen.has(k) || !free(i * s, j * s)) continue; seen.add(k); todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    at.forEach(q => assert.ok([...seen].some(k => { const [i, j] = k.split(',').map(Number); return Math.hypot(i * s - q[0], j * s - q[1]) < 0.3; }), `${label}: a door is cut off`));
  }
}
// The threshold of each door
run(`const strip2 = s => s.items.filter(it => it.t === 'door').map(it => { const [x, z] = wallPoint(roomWalls(s.room).find(w => w.id === it.wall), it.u, 0.12), flat = 'nsa'.includes(it.wall); return { x, z, w: flat ? it.size[0] : 0.24, d: flat ? 0.24 : it.size[0] }; })`);
const has = (state, ...types) => types.forEach(t => assert.ok(state.items.some(it => it.t === t), `no ${t}, only ${state.items.map(it => it.t).join(', ')}`));
const count = (state, t) => state.items.filter(it => it.t === t).length;

// ---- what is stored
test('a good plan stays as it is', () => { const p = plain(Home.cleanPlan(FLAT)); assert.deepStrictEqual(plain(Home.cleanPlan(p)), p); assert.strictEqual(p.rooms.length, 8); assert.strictEqual(p.walls.length, FLAT.walls.length); });
test('useless plans are refused', () => [null, 5, 'x', [], {}, { size: [5, 5] }, { size: [5, NaN], rooms: FLAT.rooms }, { size: [500, 5], rooms: FLAT.rooms }, { size: [5, 5], rooms: 'x' }, { size: [5, 5], rooms: [{}] }, { size: ['5', 5], rooms: FLAT.rooms }].forEach(bad => assert.strictEqual(Home.cleanPlan(bad), null)));
test('odd numbers, types and names are cleaned', () => {
  const p = plain(Home.cleanPlan({ size: [10, 8], height: 900, evil: 1, walls: [[0, 0, 5, 0.2], [5, 0.2, 0, 0], [0, 0, NaN, 1], 'x', null, [-50, 1, 500, 1.2], [1, 1, 1, 1]],
    openings: [{ type: 'door', rect: [1, 0, 2, 0.2], leaf: [1, 'x'] }, { type: 'hatch', rect: [1, 0, 2, 0.2] }, null, { type: 'window', rect: [1, 0] }],
    rooms: [{ id: '<b>', name: '<img src=x onerror=alert(1)>\u0000\u202e', type: 'hall', box: [0.2, 0.2, 5, 5], cut: { corner: 'constructor', w: 1, l: 1 }, area: 1e9, at: 'x' }, { id: 'same1', box: [5, 5, 8, 7], cut: { corner: 'ne', w: 99, l: 1 } }, { id: 'same1', box: [5, 1, 8, 3], cut: { corner: 'ne', w: 1, l: 1 } }, { box: [1, 1, 1.1, 5] }] }));
  assert.strictEqual(p.height, 6); assert.strictEqual(p.evil, undefined);
  assert.deepStrictEqual(p.walls, [[0, 0, 5, 0.2], [0, 0.2 - 0.2, 5, 0.2], [0, 1, 10, 1.2]]);
  assert.deepStrictEqual(p.openings, [{ type: 'door', rect: [1, 0, 2, 0.2], leaf: null }]);
  assert.strictEqual(p.rooms.length, 3); assert.strictEqual(p.rooms[0].type, 'custom'); assert.strictEqual(p.rooms[0].cut, null); near(p.rooms[0].area, 23.04); assert.ok(!/[\u0000-\u001f\u202e]/.test(p.rooms[0].name));
  assert.strictEqual(new Set(p.rooms.map(r => r.id)).size, 3); assert.ok(p.rooms.every(r => /^[a-z0-9]{4,20}$/.test(r.id)));
  assert.strictEqual(p.rooms[1].cut, null); assert.deepStrictEqual(p.rooms[2].cut, { corner: 'ne', w: 1, l: 1 });
});
test('there is a limit to everything', () => {
  const p = Home.cleanPlan({ size: [100, 100], walls: Array.from({ length: 999 }, () => [0, 0, 1, 1]), openings: Array.from({ length: 999 }, () => ({ type: 'open', rect: [0, 0, 1, 1] })), rooms: Array.from({ length: 999 }, () => ({ box: [0, 0, 5, 5] })) });
  assert.deepStrictEqual([p.walls.length, p.openings.length, p.rooms.length], [800, 300, 60]);
});
test('a home keeps only links to rooms it has, each design once', () => {
  const h = plain(Home.cleanHome({ id: 'home1', name: 7, plan: FLAT, updated: 'x', rooms: { bedone: 'design1', bedtwo: 'design1', living: '<x>', nowhere: 'design2', __proto__: 'design3' } }));
  assert.deepStrictEqual(h.rooms, { bedone: 'design1' }); assert.strictEqual(h.name, 'My home'); assert.strictEqual(h.updated, 0);
  [null, {}, { id: '../x', plan: FLAT }, { id: 'home1', plan: {} }].forEach(bad => assert.strictEqual(Home.cleanHome(bad), null));
});

// ---- the design of a room
test('the real flat: every room is sound', () => FLAT.rooms.forEach((r, i) => check(design(FLAT, i), r.name)));
test('the real flat: what is in the rooms', () => {
  const s = FLAT.rooms.map((r, i) => design(FLAT, i).state);
  has(s[0], 'bed_double', 'wardrobe', 'ceiling_fan', 'window'); assert.strictEqual(count(s[0], 'door'), 2);
  has(s[1], 'bed_double', 'wardrobe', 'door', 'window');
  [s[2], s[3]].forEach(b => has(b, 'toilet', 'basin', 'door', 'window'));
  has(s[4], 'coffee_table', 'tv_unit', 'rug', 'dining_chair'); assert.ok(s[4].items.some(it => /^sofa/.test(it.t)));
  has(s[5], 'kitchen'); assert.strictEqual(count(s[5], 'door'), 1); // the wash; the passage to the hall is no item
  has(s[6], 'plant_snake');
  assert.deepStrictEqual([s[4].room.width, s[4].room.length, s[4].room.notch.corner], [6.29, 4.64, 'sw']); near(s[4].room.notch.w, 2.94); near(s[4].room.notch.l, 2.57);
});
test('kitchens as they were read get a counter that fills a wall, at the catalogue price', () => [P2, P4, P6].forEach((plan, i) => {
  const at = plan.rooms.findIndex(r => r.type === 'kitchen'), d = design(plan, at), counter = d.state.items.find(it => it.t === 'kitchen');
  assert.ok(counter, `flat ${i + 1} has no counter`); assert.ok(counter.size[0] >= 1.2 && counter.size[0] <= 2.4 && counter.size[1] === 1.2, counter.size.join());
  ctx.C = counter; assert.strictEqual(run('itemPrice(C.t)'), 890); has(d.state, 'fridge'); check(d, `kitchen ${i + 1}`);
}));
test('a WC of one square metre gets a toilet, apart from its door', () => {
  const { state } = design(P2, P2.rooms.findIndex(r => r.name === 'WC')), it = state.items.find(o => o.t === 'toilet');
  assert.ok(it); ctx.S = state; run('sceneState = S'); const f = run('footprint')(it), k = run('strip2')(state);
  assert.strictEqual(run('clashOf')(it), null); assert.ok(Math.abs(it.x) + f.w / 2 <= state.room.width / 2 + 0.01 && Math.abs(it.z) + f.d / 2 <= state.room.length / 2 + 0.01); assert.ok(!k.some(o => run('overlaps')({ x: it.x, z: it.z, ...f }, o, 0.01)));
});
test('a window of the room in the missing corner is not a window of the L', () => {
  const places = P6.rooms.filter((r, i) => design(P6, i).state.items.some(it => it.id === 'open1')).map(r => r.name); assert.deepStrictEqual(places, ['Toilet 2']);
});
test('doors and windows are where the plan has them', () => {
  const { state } = design(FLAT, 0), one = id => state.items.find(it => it.id === id);
  const win = one('open0'), door = one('open8'), bath = one('open10');
  assert.strictEqual(win.wall, 'n'); near(win.u, (1.228 + 2.751) / 2 - (0.226 + 3.753) / 2); near(win.size[0], 1.52); near(win.y, 0.9); near(win.size[1], 1.2);
  assert.strictEqual(door.wall, 's'); near(door.u, (2.859 + 3.763) / 2 - (0.226 + 3.753) / 2); assert.deepStrictEqual(plain(door.size), [0.9, 2.1]); assert.strictEqual(door.y, 0);
  assert.strictEqual(bath.wall, 's');
  const small = design(FLAT, 2).state.items.find(it => it.t === 'window');
  assert.strictEqual(small.wall, 's'); near(small.y, 1.4); near(small.size[1], 0.6);
});
test('openings go to the right wall on every side, also in an L', () => {
  const s = design(oneRoom('custom', 4, 3, [['n', 1, 0.9, 'door'], ['s', 3, 0.8, 'door'], ['w', 2, 1.2, 'window'], ['e', 1, 0.6, 'window'], ['e', 2.2, 1, 'open']])).state;
  assert.deepStrictEqual(plain(s.items).filter(it => it.wall).map(it => [it.t, it.wall, it.u]), [['door', 'n', -1], ['door', 's', 1], ['window', 'w', 0.5], ['window', 'e', -0.5]]);
  const plan = oneRoom('custom', 5, 5, [], { cut: { corner: 'ne', w: 2, l: 2 }, area: 21 });
  plan.openings = [{ type: 'door', rect: [3.8, 2, 4.7, 2.2], leaf: null }, { type: 'window', rect: [3.2, 0.6, 3.4, 1.9], leaf: null }];
  assert.deepStrictEqual(plain(design(plan).state.items).filter(it => it.wall).map(it => [it.t, it.wall]), [['door', 'a'], ['window', 'b']]);
});
test('a wall inside the box becomes an inner wall', () => {
  const plan = oneRoom('living', 6, 5);
  plan.walls.push([3, 0.2, 3.15, 2.2]);
  const d = design(plan), [w] = d.state.innerWalls;
  assert.strictEqual(d.state.innerWalls.length, 1); assert.strictEqual(w.r, 90); near(w.len, 1.92); near(w.x, 3.075 - 3.2); check(d, 'inner wall');
});
test('every kind of room, every size, with doors all around, is sound', () => {
  const sizes = [[0.9, 2.1], [1.2, 2.4], [1.8, 2.5], [2.4, 2.4], [2.8, 3.2], [3, 3.1], [3.5, 3.1], [4.2, 3.6], [3.3, 4.6], [5.5, 4], [7, 5], [9, 12]];
  ['bedroom', 'living', 'kitchen', 'bath', 'office', 'custom'].forEach(type => sizes.forEach(([w, l]) => {
    check(design(oneRoom(type, w, l)), `${type} ${w} x ${l}`);
    check(design(oneRoom(type, w, l, [['w', Math.min(1, l / 2), 0.8, 'door', true], ['e', l - Math.min(1, l / 2), 0.8, 'door', false], ['n', w / 2, Math.min(1.5, w * 0.6), 'window']])), `${type} ${w} x ${l}, two doors`);
    if (w > 2.5) check(design(oneRoom(type, w, l, [['n', w / 2, 1.6, 'open']], { cut: { corner: 'se', w: w * 0.45, l: l * 0.4 } })), `${type} ${w} x ${l}, L`);
  }));
});
test('ordinary rooms get what they need', () => {
  has(design(oneRoom('bedroom', 3.6, 3.6)).state, 'bed_double', 'nightstand', 'wardrobe', 'ceiling_fan');
  has(design(oneRoom('bedroom', 2.4, 2.6)).state, 'bed_single');
  has(design(oneRoom('living', 4.5, 6)).state, 'sofa_3', 'tv_unit', 'coffee_table', 'rug', 'dining_table', 'ceiling_fan');
  has(design(oneRoom('kitchen', 2.4, 3.2)).state, 'kitchen', 'fridge');
  has(design(oneRoom('bath', 1.8, 2.5)).state, 'toilet', 'basin', 'shower');
  has(design(oneRoom('office', 3, 3)).state, 'workstation', 'office_chair', 'bookshelf');
  const dining = design(oneRoom('living', 3.6, 3.6, undefined, { name: 'Dining' })).state;
  has(dining, 'dining_table'); assert.strictEqual(count(dining, 'dining_chair'), 6); assert.ok(!dining.items.some(it => /^sofa/.test(it.t)));
  const tiny = design(oneRoom('bedroom', 1.5, 1.5)).state; assert.ok(!tiny.items.some(it => /^bed/.test(it.t)));
});
test('the TV stands opposite the sofa and faces it', () => {
  const { items } = design(oneRoom('living', 4.5, 4)).state, sofa = items.find(it => /^sofa/.test(it.t)), tv = items.find(it => it.t === 'tv_unit');
  assert.strictEqual((sofa.r + 180) % 360, tv.r); assert.ok(Math.abs(sofa.x - tv.x) < 0.02 || Math.abs(sofa.z - tv.z) < 0.02);
});
test('bedside tables touch the bed, chairs face their table', () => {
  const s = design(oneRoom('bedroom', 4, 4)).state, bed = s.items.find(it => it.t === 'bed_double');
  s.items.filter(it => it.t === 'nightstand').forEach(n => assert.ok(Math.hypot(n.x - bed.x, n.z - bed.z) < 1.6));
  const d = design(oneRoom('living', 5, 7)).state, table = d.items.find(it => it.t === 'dining_table');
  d.items.filter(it => it.t === 'dining_chair').forEach(c => { const a = c.r * Math.PI / 180; assert.ok((table.x - c.x) * Math.sin(a) + (table.z - c.z) * Math.cos(a) > 0.5); });
});
test('the same room always gets the same furniture, wherever the camera is', () => {
  const look = () => FLAT.rooms.map((r, i) => design(FLAT, i).state.items.map(({ id, ...it }) => it)), before = plain(look());
  run('camera.position.x = -9; camera.position.z = -9'); assert.deepStrictEqual(plain(look()), before);
});
test('without furniture only the plan is there', () => { const p = Home.cleanPlan(FLAT); assert.ok(Home.roomState(p, p.rooms[4], false).items.every(it => /^open\d+$/.test(it.id))); });
test('furnishing leaves the open design alone', () => { run('sceneState = freshState("office")'); const was = JSON.stringify(run('sceneState')); design(FLAT, 4); assert.strictEqual(JSON.stringify(run('sceneState')), was); });

// ---- making, reading, changing, deleting. The page and Three.js are stand-ins, so this also runs the drawing code.
const keys = () => Object.keys(local).sort(), docsOf = home => home.plan.rooms.map(r => JSON.parse(local.getItem(`studio:design:${home.rooms[r.id]}`)));
const wipe = () => { Object.keys(local).forEach(k => delete local[k]); room.limit = Infinity; heard.length = toasts.length = answers.length = 0; run('designId = null; designHome = null'); };
const make = (over = {}) => { wipe(); const id = Home.create({ name: 'Suraj flat', plan: FLAT, furnish: true, ...over }); heard.length = 0; return Home.read(id); };
test('a new home has one linked design for each room', () => {
  wipe();
  const id = Home.create({ name: 'Suraj flat', plan: FLAT, furnish: true }), home = Home.read(id), docs = docsOf(home);
  assert.strictEqual(keys().filter(k => k.startsWith('studio:design:')).length, 8); assert.strictEqual(heard.filter(e => e.type === 'studio:saved').length, 8);
  docs.forEach((d, i) => { assert.deepStrictEqual(d.home, { id, room: FLAT.rooms[i].id }); assert.strictEqual(d.name, `Suraj flat: ${FLAT.rooms[i].name}`); assert.strictEqual(d.state.roomType, FLAT.rooms[i].type); });
  assert.deepStrictEqual(plain(Home.list()).map(h => h.id), [id]);
});
test('a full storage leaves nothing behind, and says so', () => {
  wipe();
  local.setItem('studio:design:other1', 'x'.repeat(100));
  const before = plain(local);
  [200, 3000, 12000].forEach(limit => {
    room.limit = limit; toasts.length = heard.length = 0;
    assert.strictEqual(Home.create({ name: 'Flat', plan: FLAT }), null);
    assert.deepStrictEqual(plain(local), before); assert.match(toasts[0], /storage is full/i); assert.strictEqual(heard.length, 0);
  });
});
test('a plan that cannot be a home says why', () => {
  wipe();
  const why = plan => { try { Home.create({ name: 'x', plan }); } catch (e) { assert.strictEqual(e.plain, true); return e.message; } return ''; };
  assert.strictEqual(why({}), 'The plan has no rooms.'); assert.match(why({ ...FLAT, size: [120, 20] }), /120 m long.*most is 100 m/); assert.match(why({ ...FLAT, size: [0.4, 3] }), /smaller than 1 m/);
  assert.deepStrictEqual(keys(), []); assert.throws(() => Home.replan('nohome1', FLAT), /deleted/);
  const home = make(), before = plain(local); assert.throws(() => Home.replan(home.id, { ...FLAT, size: [300, 8] }), /300 m long/); assert.deepStrictEqual(plain(local), before);
});
test('damaged homes are skipped, the newest comes first', () => {
  const a = make(), raw = JSON.parse(local.getItem(`studio:home:${a.id}`));
  local.setItem('studio:home:broken', '{'); local.setItem('studio:home:wrongid', JSON.stringify({ ...raw, id: 'other1' })); local.setItem('studio:home:newer1', JSON.stringify({ ...raw, id: 'newer1', updated: raw.updated + 5 }));
  assert.deepStrictEqual(plain(Home.list()).map(h => h.id), ['newer1', a.id]);
});
test('a new name goes to the rooms, except where the user chose one', () => {
  const home = make(), own = docsOf(home)[1];
  local.setItem(`studio:design:${own.id}`, JSON.stringify({ ...own, name: 'Kids' }));
  assert.strictEqual(Home.rename(home.id, '  Green Park  '), 'Green Park');
  const names = docsOf(Home.read(home.id)).map(d => d.name);
  assert.strictEqual(names[0], 'Green Park: Bedroom 1'); assert.strictEqual(names[1], 'Kids');
  assert.strictEqual(Home.rename(home.id, '   '), 'Green Park');
});
test('deleting asks, removes the home and its rooms, and announces each', () => {
  const home = make();
  local.setItem('studio:design:other1', '{}');
  assert.strictEqual(Home.remove(home.id), true);
  assert.deepStrictEqual(keys().filter(k => k !== 'studio:home-open'), ['studio:design:other1']); assert.strictEqual(heard.filter(e => e.type === 'studio:deleted').length, 8); assert.deepStrictEqual(plain(heard.filter(e => e.type === 'studio:home-deleted').map(e => e.detail)), [{ id: home.id }]); assert.match(answers[0], /Suraj flat.*cannot be undone/);
  assert.strictEqual(Home.remove(home.id), false);
});

test('the same plan again changes nothing', () => {
  const home = make(), before = docsOf(home).map(d => d.state.items.map(({ id, ...it }) => it));
  assert.strictEqual(Home.replan(home.id, FLAT), true);
  const after = Home.read(home.id);
  assert.deepStrictEqual(plain(after.rooms), plain(home.rooms)); assert.deepStrictEqual(docsOf(after).map(d => d.state.items.map(({ id, ...it }) => it)), before);
});
test('a corrected plan keeps the furniture of a room the user worked on', () => {
  const home = make(), doc = docsOf(home)[0], plan = plain(FLAT);
  doc.state.items.push({ id: 'mandir01', t: 'mandir', x: 1.2, z: -0.9, r: 0, c: 0x9a6b43 }); doc.state.room.wallColor = 0xb9c4ae;
  doc.state.items.filter(it => it.t === 'door').forEach(it => { it.c = 0xf1efea; });
  local.setItem(`studio:design:${doc.id}`, JSON.stringify(doc));
  plan.rooms[0].box[2] -= 0.4; plan.rooms[0].id = 'freshid'; plan.rooms[0].name = 'Parents'; // another id, the same place
  plan.openings.unshift({ type: 'open', rect: [8, 0, 9, 0.2], leaf: null }); // moves all numbers by one
  assert.strictEqual(Home.replan(home.id, plan), true);
  const next = Home.read(home.id), d = docsOf(next)[0];
  assert.strictEqual(d.id, doc.id); assert.strictEqual(d.name, 'Suraj flat: Parents'); assert.deepStrictEqual(d.home, { id: home.id, room: 'freshid' });
  assert.strictEqual(d.state.room.wallColor, 0xb9c4ae); near(d.state.room.width, 3.13); has(d.state, 'mandir', 'bed_double');
  assert.deepStrictEqual(d.state.items.filter(it => /^open/.test(it.id)).map(it => it.id).sort(), ['open1', 'open11', 'open9']); assert.ok(d.state.items.filter(it => it.t === 'door').every(it => it.c === 0xf1efea));
  ctx.S = d.state; run('sceneState = S');
  d.state.items.filter(it => it.x !== undefined).forEach(it => { const f = run('footprint')(it); assert.ok(Math.abs(it.x) + f.w / 2 <= d.state.room.width / 2 + 0.01, `${it.t} is outside`); });
});
test('an untouched room is furnished anew for its new size or type', () => {
  const home = make(), plan = plain(FLAT);
  plan.rooms[1].type = 'office'; plan.rooms[1].name = 'Study';
  Home.replan(home.id, plan);
  const d = docsOf(Home.read(home.id))[1];
  assert.strictEqual(d.state.roomType, 'office'); has(d.state, 'workstation'); assert.strictEqual(count(d.state, 'bed_double'), 0); assert.strictEqual(d.name, 'Suraj flat: Study');
});
test('a room that left the plan keeps its design, without the link', () => {
  const home = make(), plan = plain(FLAT), gone = home.rooms.wash;
  plan.rooms = plan.rooms.filter(r => r.id !== 'wash');
  Home.replan(home.id, plan);
  assert.strictEqual(JSON.parse(local.getItem(`studio:design:${gone}`)).home, undefined); assert.strictEqual(Home.read(home.id).rooms.wash, undefined);
});
const put = doc => local.setItem(`studio:design:${doc.id}`, JSON.stringify(doc)), textOf = home => plain(home.plan.rooms.map(r => local.getItem(`studio:design:${home.rooms[r.id]}`)));
test('rooms the correction did not touch are left exactly as they are', () => {
  const home = make(), doc = docsOf(home)[0], plan = plain(FLAT);
  doc.state.room.width = 5; doc.state.room.height = 3.5; doc.state.items = doc.state.items.filter(it => it.id !== 'open0'); doc.state.items.find(it => it.id === 'open8').size = [1.2, 2.1]; put(doc);
  const before = textOf(home); heard.length = 0;
  plan.rooms[6].name = 'Terrace'; plan.rooms.forEach(r => { r.box = r.box.map(v => v + 0.006); }); // a trip through the check screen rounds
  Home.replan(home.id, plan);
  const after = textOf(Home.read(home.id)); assert.deepStrictEqual(after.filter((t, i) => i !== 6), before.filter((t, i) => i !== 6)); assert.strictEqual(JSON.parse(after[6]).name, 'Suraj flat: Terrace');
  assert.strictEqual(heard.filter(e => e.type === 'studio:saved').length, 1);
});
test('new numbers in the plan only change the ids', () => {
  const home = make(), doc = docsOf(home)[0], plan = plain(FLAT);
  doc.state.items = doc.state.items.filter(it => it.id !== 'open0'); doc.state.items.push({ id: 'chair001', t: 'armchair', x: 0, z: 0, r: 0 }); put(doc);
  plan.openings.unshift({ type: 'open', rect: [8, 0, 8.6, 0.2], leaf: null });
  Home.replan(home.id, plan);
  const d = docsOf(Home.read(home.id))[0], bare = s => s.items.map(({ id, ...it }) => it); ctx.S = doc.state;
  assert.deepStrictEqual(plain(d.state.items.map(it => it.id)).filter(i => /^open/.test(i)).sort(), ['open11', 'open9']); assert.deepStrictEqual(bare(d.state), plain(bare(run('cleanState(S)'))));
});
test('in a room that changed, what the user did stays', () => {
  const home = make(), doc = docsOf(home)[0], plan = plain(FLAT);
  doc.state.room.height = 3.5; doc.state.items = doc.state.items.filter(it => it.id !== 'open0'); doc.state.items.find(it => it.id === 'open8').size = [1.2, 2.1]; put(doc);
  plan.rooms[0].box[2] -= 0.4; Home.replan(home.id, plan);
  const { state } = docsOf(Home.read(home.id))[0];
  near(state.room.width, 3.13); assert.strictEqual(state.room.height, 3.5); assert.ok(!state.items.some(it => it.id === 'open0'), 'the window is back'); assert.deepStrictEqual(state.items.find(it => it.id === 'open8').size, [1.2, 2.1]);
  doc.state.room.width = 5; put({ ...doc, home: { id: home.id, room: 'bedone' } }); plan.rooms[0].box[2] -= 0.2; Home.replan(home.id, plan); assert.strictEqual(docsOf(Home.read(home.id))[0].state.room.width, 5);
});
test("the user's own inner walls come before those of the plan", () => {
  const home = make(), doc = docsOf(home)[4], plan = plain(FLAT);
  doc.state.innerWalls = Array.from({ length: 12 }, (v, i) => ({ id: `mine${i}`, x: 1.2, z: -2 + i * 0.3, r: 0, len: 0.6, door: null })); put(doc);
  plan.walls.push([6, 3.5, 6.1, 4.6]); Home.replan(home.id, plan);
  assert.deepStrictEqual(plain(docsOf(Home.read(home.id))[4].state.innerWalls.map(w => w.id)), doc.state.innerWalls.map(w => w.id));
});
test('a missing room design is never replaced unasked', () => {
  const home = make(), id = home.rooms.living, raw = local.getItem(`studio:home:${home.id}`), n = keys().length;
  local.removeItem(`studio:design:${id}`); Home.open(home.id);
  assert.strictEqual(local.getItem(`studio:home:${home.id}`), raw); assert.strictEqual(keys().length, n - 1); assert.ok(!heard.some(e => e.type === 'studio:saved'));
  const docs = Object.fromEntries(home.plan.rooms.filter(r => r.id !== 'living').map(r => [r.id, JSON.parse(local.getItem(`studio:design:${home.rooms[r.id]}`))])), row = () => Home.facts(home, docs).rooms[4];
  assert.strictEqual(row().gone, 'Design not on this device'); assert.strictEqual(row().items, 0); run('inAccount = false'); assert.strictEqual(row().gone, 'Design deleted'); run('inAccount = null');
  assert.deepStrictEqual(plain(Home.dataOf(home, Home.facts(home, docs)).rooms[4].items), {});
  const plan = plain(FLAT); plan.rooms[4].box[3] -= 0.3; Home.replan(home.id, plan); assert.strictEqual(Home.read(home.id).rooms.living, id); assert.strictEqual(local.getItem(`studio:design:${id}`), null);
  assert.strictEqual(Home.remake(home.id, 'living'), true); const now = Home.read(home.id); assert.notStrictEqual(now.rooms.living, id); assert.deepStrictEqual(docsOf(now)[4].home, { id: home.id, room: 'living' });
  assert.strictEqual(Home.remake(home.id, 'living'), false);
});
test('signing out closes the home and forgets that it was open; account.js takes the data away', () => {
  const home = make(); Home.open(home.id); Home.forget();
  assert.strictEqual(Home.view(), null); assert.strictEqual(ctx.sessionStorage.getItem('studio:home-open'), null); assert.strictEqual(local.getItem('studio:home-open'), null); assert.ok(Home.read(home.id));
});
test('a second home from the same file gets a name of its own', () => {
  make(); assert.strictEqual(Home.freeName('Pmay'), 'Pmay');
  Home.create({ name: 'Pmay', plan: FLAT, furnish: false }); assert.strictEqual(Home.freeName('Pmay'), 'Pmay 2'); assert.strictEqual(Home.freeName(' PMAY '), 'PMAY 2');
  Home.create({ name: 'Pmay 2', plan: FLAT, furnish: false }); assert.strictEqual(Home.freeName('Pmay'), 'Pmay 3');
  const long = 'x'.repeat(40); Home.create({ name: long, plan: FLAT, furnish: false }); const next = Home.freeName(long); assert.ok(next.length <= 40 && next !== long && next.endsWith(' 2'), next);
});

// ---- walking through the whole home
// Tries to reach a room on foot, step by step, from where the walk starts
function reach(home, blocks, from) {
  const s = 0.15, seen = new Set(), names = new Set(), todo = [[from.x, from.z]];
  while (todo.length) {
    const [x, z] = todo.pop(), k = `${Math.round(x / s)},${Math.round(z / s)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const r = Home.roomAt(home, { x, z }); if (r) names.add(r.name);
    [[s, 0], [-s, 0], [0, s], [0, -s]].forEach(([dx, dz]) => { const to = Home.onGrounds(home, () => run('walkMove')({ x, z }, dx, dz, blocks)); if (Math.hypot(to.x - x, to.z - z) > s * 0.6) todo.push([to.x, to.z]); });
  }
  return names;
}
test('on foot: doors are open and every room can be entered', () => [['flat', FLAT], ['page 4', P4]].forEach(([label, plan]) => { // the glass door to the balcony of page 4 was read as a window
  wipe(); Home.create({ name: 'Walk', plan }); const home = Home.list()[0], docs = {}; docsOf(home).forEach((d, i) => { docs[home.plan.rooms[i].id] = d; });
  const blocks = Home.walkSolids({ home, facts: Home.facts(home, docs) }), start = Home.walkFrom(home, blocks);
  const first = Home.roomAt(home, start); assert.ok(first && first.type === 'living', `${label}: starts in ${first && first.name}`); assert.ok(!blocks.some(o => run('walkPush')(start.x, start.z, o)), 'starts in something');
  const seen = reach(home, blocks, start); home.plan.rooms.filter(r => label === 'flat' || r.name !== 'Balcony').forEach(r => assert.ok(seen.has(r.name), `${label}: ${r.name} cannot be reached, only ${[...seen].join(', ')}`));
}));
test('on foot: walls, windows and furniture stop, doors do not', () => {
  const plan = oneRoom('custom', 4, 4, [['s', 2, 0.9, 'door', false], ['n', 2, 1.2, 'window', false]]);
  wipe(); Home.create({ name: 'Box', plan, furnish: false }); const home = Home.list()[0], doc = docsOf(home)[0]; doc.state.items.push({ id: 'cupboard', t: 'wardrobe', x: -1, z: 0, r: 0, c: 0x9a6b43 });
  const blocks = Home.walkSolids({ home, facts: Home.facts(home, { [home.plan.rooms[0].id]: doc }) }), go = (x, z, dx, dz) => Home.onGrounds(home, () => run('walkMove')({ x, z }, dx, dz, blocks));
  assert.ok(go(1, 0, 5, 0).x < 1.81, 'through a wall'); assert.ok(go(0, -0.9, 0, -5).z > -1.81, 'through a window'); assert.ok(go(0, 1, 0, 1.6).z > 2.4, 'the door is shut');
  assert.ok(go(-1, 1.5, 0, -1.5).z > 0.3, 'through a wardrobe'); assert.ok(go(1, 1.2, 0, 5).z < 1.81, 'through the wall beside the door');
  assert.strictEqual(run('sceneState.room.width') === home.plan.size[0] + 3, false, 'the design in the editor was left changed');
});
test('a full storage during a correction changes nothing', () => {
  const home = make(), before = plain(local), plan = plain(FLAT);
  plan.rooms.push({ id: 'another1', name: 'Store', type: 'custom', box: [6, 5.8, 7, 7.5] });
  room.limit = Object.values(before).reduce((n, v) => n + v.length, 0) + 50;
  assert.strictEqual(Home.replan(home.id, plan), false); assert.deepStrictEqual(plain(local), before);
});

// ---- sums
const summed = home => { const docs = {}; docsOf(home).forEach((d, i) => { docs[home.plan.rooms[i].id] = d; }); return Home.facts(home, docs); };
test('the sums of the flat', () => {
  const home = make(), f = summed(home), all = home.plan.rooms.flatMap((r, i) => docsOf(home)[i].state.items);
  const twice = all.map(it => it.id).filter(id => /^open/.test(id)).filter((id, i, a) => a.indexOf(id) !== i); // bedroom and living, bedroom and toilet, and so on
  assert.strictEqual(twice.length, 7, twice.join()); assert.strictEqual(f.total.items, all.length - 7);
  near(f.total.usd, f.rooms.reduce((n, r) => n + r.usd, 0) - 180 * twice.filter(id => all.find(it => it.id === id).t === 'door').length - 210 * twice.filter(id => all.find(it => it.id === id).t === 'window').length);
  assert.ok(Math.abs(f.total.area - FLAT.rooms.reduce((n, r) => n + r.area, 0)) < 0.1);
});
test('each room is priced with its own rates and currency', () => {
  const home = make(), docs = docsOf(home), before = summed(home);
  docs[0].budget = { currency: 'USD', rates: { id: 'list1', name: 'Mine', currency: 'INR', percent: 0, rates: { 'item.bed_double': 83000 } } };
  local.setItem(`studio:design:${docs[0].id}`, JSON.stringify(docs[0]));
  const f = summed(home);
  near(f.rooms[0].usd, before.rooms[0].usd - 540 + 1000); near(f.rooms[1].usd, before.rooms[1].usd); assert.strictEqual(f.rooms[0].currency, 'USD'); assert.strictEqual(f.total.currency, 'INR'); assert.strictEqual(run('activeRates'), null);
});
test('a room resized by the user is noticed', () => {
  const home = make(), doc = docsOf(home)[1];
  assert.ok(summed(home).rooms.every(r => !r.resized && !r.reshaped));
  doc.state.room.width = 4; local.setItem(`studio:design:${doc.id}`, JSON.stringify(doc));
  assert.deepStrictEqual(plain(summed(home).rooms.map(r => r.resized)), [false, true, false, false, false, false, false, false]);
});
test('a room narrower than a design can be is not called resized', () => { const home = make({ plan: oneRoom('custom', 0.6, 2) }); assert.strictEqual(summed(home).rooms[0].resized, false); });
test('the data file has exactly the agreed shape', () => {
  const home = make(), d = plain(Home.dataOf(home, summed(home)));
  assert.deepStrictEqual(Object.keys(d), ['home', 'rooms']); assert.deepStrictEqual(Object.keys(d.home), ['name', 'width_m', 'length_m', 'area_sqft', 'seats', 'cost_inr', 'items']);
  d.rooms.forEach(r => assert.deepStrictEqual(Object.keys(r), ['name', 'width_m', 'length_m', 'area_sqft', 'seats', 'items']));
  assert.strictEqual(d.home.name, 'Suraj flat'); assert.deepStrictEqual([d.home.width_m, d.home.length_m], [9.26, 8.29].map((v, i) => +FLAT.size[i].toFixed(2)));
  assert.strictEqual(d.rooms[0].items['Double bed'], 1); assert.strictEqual(d.home.seats, d.rooms.reduce((n, r) => n + r.seats, 0)); assert.ok(d.home.cost_inr > 100000);
  assert.strictEqual(d.home.items['Double bed'], 2); assert.strictEqual(Object.values(d.home.items).reduce((a, b) => a + b, 0), summed(home).total.items);
});
test('a 3D file with an odd name is counted like any other', () => {
  const home = make(), doc = docsOf(home)[0];
  doc.state.items.push({ id: 'file0001', t: 'file', asset: 'abcdef12', name: 'constructor', x: 0, z: 0, r: 0 }); local.setItem(`studio:design:${doc.id}`, JSON.stringify(doc));
  const d = plain(Home.dataOf(home, summed(home))); assert.strictEqual(d.rooms[0].items.constructor, 1); assert.strictEqual(d.home.items.constructor, 1);
});
test('a sofa counts by its seats', () => { const home = make(), f = summed(home), n = t => docsOf(home).flatMap(d => d.state.items).filter(it => it.t === t).length; assert.ok(n('sofa_3') + n('sofa_2') > 0); assert.strictEqual(f.total.seats, n('sofa_3') * 3 + n('sofa_2') * 2 + n('dining_chair')); });
test('the wheel draws the home again', () => {
  const on = {}, was = ctx.THREE, home = make(); Home.exit(); // the view is built anew, with this stand-in
  ctx.THREE = new Proxy(was, { get: (t, k) => (k === 'OrbitControls' ? function () { return new Proxy(anything, { get: (o, p) => (p === 'addEventListener' ? (type, fn) => { on[type] = fn; } : o[p]) }); } : was[k]) });
  try { Home.open(home.id); run('_dirtyFrames = 0'); on.change(); assert.ok(run('_dirtyFrames') > 0); } finally { ctx.THREE = was; }
});


// ---- a venue: an event hall inside the walls of the plan
const HALL = { size: [28, 18], height: 4.5, venue: { guests: 160 },
  walls: [[0, 0, 28, 0.25], [0, 17.75, 28, 18], [0, 0, 0.25, 18], [27.75, 0, 28, 18], [20, 0, 20.25, 18], [20, 9, 28, 9.25]],
  openings: [{ type: 'door', rect: [20, 14.5, 20.25, 16.3], leaf: [18.2, 14.5] }, { type: 'door', rect: [20, 2, 20.25, 3], leaf: [21.25, 2] }, { type: 'door', rect: [27.75, 14.5, 28, 16.3], leaf: null }, { type: 'window', rect: [3, 0, 5, 0.25], leaf: null }],
  rooms: [{ id: 'mainhall', name: 'Banquet hall', type: 'event', box: [0.25, 0.25, 20, 17.75] }, { id: 'kitchen1', name: 'Kitchen', type: 'kitchen', box: [20.25, 0.25, 27.75, 9] }, { id: 'lobby001', name: 'Lobby', type: 'custom', box: [20.25, 9.25, 27.75, 17.75] }] };
const venue = (guests, over = {}) => { wipe(); const id = Home.create({ name: 'Palace', plan: { ...plain(HALL), venue: { guests }, ...over } }); return Home.read(id); }, seatsIn = st => run('swap')(st, () => run('countSeats()'));
run('var swap = (st, fn) => { const was = sceneState; sceneState = st; try { return fn(); } finally { sceneState = was; } }; var clashes = () => sceneState.items.map(it => clashOf(it)).filter(Boolean); var feet = it => ({ x: it.x, z: it.z, ...footprint(it) });');
test('an event hall has a stage away from the entrance, an aisle, and tables for the guests', () => [16, 80, 112].forEach(guests => {
  const home = venue(guests), st = docsOf(home)[0].state, of = t => st.items.filter(it => it.t === t), [stage] = of('stage_platform'), feet = run('feet');
  assert.ok(stage, 'no stage'); assert.ok(stage.x < -6, `the stage is not at the far end: ${stage.x}`); assert.strictEqual(st.roomType, 'custom'); assert.strictEqual(st.room.height, 4.5);
  assert.strictEqual(of('banquet_set').length, guests / 8); assert.ok(seatsIn(st) >= guests); assert.deepStrictEqual(plain(run('swap')(st, () => run('clashes()'))), []);
  const [carpet] = of('red_carpet'), way = run('swap')(st, () => feet(carpet)); assert.ok(way.w > 8, 'the aisle is short');
  run('swap')(st, () => { const r = st.room, inWay = { ...way, x: way.x + 0.1 }; of('banquet_set').forEach(t => { const f = feet(t); assert.ok(!run('overlaps')(f, inWay, 0), 'a table on the aisle'); assert.ok(Math.abs(f.x) + f.w / 2 <= r.width / 2 && Math.abs(f.z) + f.d / 2 <= r.length / 2); }); });
  // The entrance, 1.8 m wide and swinging in, stays free
  run('swap')(st, () => st.items.filter(it => it.wall === undefined && !/carpet/.test(it.t)).forEach(it => assert.ok(!run('overlaps')(feet(it), { x: 9.875 - 0.65, z: 6.4, w: 1.3, d: 1.8 }, 0.02), `${it.t} in the entrance`)));
}));
test('a hall that is too small says so by its seats, and keeps everything apart', () => {
  const home = venue(900), st = docsOf(home)[0].state, seats = seatsIn(st);
  assert.ok(seats >= 112 && seats < 900, String(seats)); assert.deepStrictEqual(plain(run('swap')(st, () => run('clashes()'))), []);
  const small = venue(30, { size: [6.4, 8.4], walls: [[0, 0, 6.4, 0.2], [0, 8.2, 6.4, 8.4], [0, 0, 0.2, 8.4], [6.2, 0, 6.4, 8.4]], openings: [{ type: 'door', rect: [2.7, 8.2, 3.7, 8.4], leaf: null }], rooms: [{ id: 'smallone', name: 'Hall', type: 'event', box: [0.2, 0.2, 6.2, 8.2] }] }), s = docsOf(small)[0].state;
  assert.ok(seatsIn(s) >= 8, 'no table at all'); assert.deepStrictEqual(plain(run('swap')(s, () => run('clashes()'))), []);
});
test('an own wall in the hall is respected, and guests are shared among two halls', () => {
  const walls = [...plain(HALL.walls), [8, 0.25, 8.2, 6]], st = docsOf(venue(112, { walls }))[0].state;
  assert.ok(st.innerWalls.length, 'the wall is gone'); assert.deepStrictEqual(plain(run('swap')(st, () => run('clashes()'))), []);
  const rooms = plain(HALL.rooms); rooms[2].type = 'event'; const two = docsOf(venue(120, { rooms })); const a = seatsIn(two[0].state), b = seatsIn(two[2].state);
  assert.ok(a > b && b >= 8 && a + b >= 120, `${a} and ${b}`);
});
test('new number of guests: an untouched hall is set again, an own arrangement stays', () => {
  const home = venue(80), more = { ...plain(HALL), venue: { guests: 112 } }, count = d => d.state.items.filter(it => it.t === 'banquet_set').length;
  assert.strictEqual(count(docsOf(home)[0]), 10); assert.strictEqual(Home.replan(home.id, more), true); assert.strictEqual(count(docsOf(Home.read(home.id))[0]), 14);
  const doc = docsOf(Home.read(home.id))[0]; doc.state.items.push({ id: 'mandir01', t: 'mandir', x: 0, z: 0, r: 0 }); local.setItem(`studio:design:${doc.id}`, JSON.stringify(doc)); const before = local.getItem(`studio:design:${doc.id}`);
  Home.replan(home.id, { ...more, venue: { guests: 40 } }); assert.strictEqual(local.getItem(`studio:design:${doc.id}`), before); assert.strictEqual(Home.read(home.id).plan.venue.guests, 40);
});
test('the plan keeps guests and slanted walls only when they make sense', () => {
  const c = over => plain(Home.cleanPlan({ ...plain(HALL), ...over }));
  assert.deepStrictEqual(c({ venue: { guests: 1e9 } }).venue, { guests: 5000 }); ['x', { guests: '5' }, { guests: NaN }, null].forEach(v => assert.ok(!('venue' in c({ venue: v }))));
  assert.deepStrictEqual(c({ slanted: [[1, 2, 3, 4], [-5, 0, 99, 1], 'x', [1, 2, 3], null] }).slanted, [[1, 2, 3, 4], [0, 0, 28, 1]]); assert.ok(!('slanted' in c({ slanted: [] })));
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
