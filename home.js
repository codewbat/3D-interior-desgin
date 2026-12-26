// ============================================================================
// HOME: a whole flat or house made from a plan.
//
// studio:home:<id> holds the plan (walls, openings, rooms, in metres) and which design
// belongs to which room. Each room is an ordinary design with home: { id, room }, so
// the editor, the bill, sharing and the account work on it like on any other.
// The plan says where a room is and how big its place is; its design says what is in it.
// Items made from the plan have fixed ids, open<number> and wall<number>: that is how
// a door between two rooms, which is in both designs, is known to be one door.
// ============================================================================
const Home = (() => {
  const KEY = 'studio:home:', OPEN_KEY = 'studio:home-open', ID = /^[a-z0-9]{4,20}$/, FROM_PLAN = /^(open|wall)\d+$/;
  const TYPES = ['living', 'bedroom', 'kitchen', 'bath', 'office', 'event', 'custom'], OUTDOOR = /balcon|terrace|wash|utility|veranda|sit ?-?out|deck|porch/i;
  const MOST = { size: 100, walls: 800, openings: 300, rooms: 60, guests: 5000, slanted: 40 };
  const HEAD = 2.1, SILL = 0.9, CUT = 1.2; // top of doors and windows, bottom of windows, height of cut walls
  const plain = v => JSON.parse(JSON.stringify(v)), cm = v => +v.toFixed(2), mm = v => +v.toFixed(3);
  const swapIn = (state, fn) => { const was = sceneState; sceneState = state; try { return fn(); } finally { sceneState = was; } };

  // ==========================================================================
  // WHAT IS STORED, checked on every read
  // ==========================================================================
  const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max) : '');
  const isPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

  // Why a plan cannot be a home, in words for the check screen
  function whyNot(raw) {
    const long = raw && isPoint(raw.size) ? Math.max(...raw.size) : 0;
    if (long > MOST.size) return `The home would be ${Math.round(long)} m long, and the most is ${MOST.size} m. Check the length you measured.`;
    return raw && isPoint(raw.size) && raw.size.some(v => v < 1) ? 'The home would be smaller than 1 m. Check the length you measured.' : 'The plan has no rooms.';
  }
  const refuse = reason => { throw Object.assign(new Error(reason), { plain: true }); };

  // The same plan with everything odd left out, or null when nothing useful remains
  function cleanPlan(raw) {
    if (!raw || typeof raw !== 'object' || !isPoint(raw.size) || raw.size.some(v => v < 1 || v > MOST.size)) return null;
    const [W, L] = raw.size.map(mm), list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []).filter(Boolean);
    const point = p => [mm(clamp(p[0], 0, W)), mm(clamp(p[1], 0, L))];
    const box = (b, min) => {
      if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite)) return null;
      const [x0, z0] = point([Math.min(b[0], b[2]), Math.min(b[1], b[3])]), [x1, z1] = point([Math.max(b[0], b[2]), Math.max(b[1], b[3])]);
      return x1 - x0 >= min && z1 - z0 >= min ? [x0, z0, x1, z1] : null;
    };
    const taken = new Set(), idFor = v => { const id = typeof v === 'string' && ID.test(v) && !taken.has(v) ? v : newId(); taken.add(id); return id; };
    const rooms = list(raw.rooms, MOST.rooms).map((r, i) => {
      const b = box(r.box, 0.5);
      if (!b) return null;
      const w = b[2] - b[0], l = b[3] - b[1], c = r.cut;
      const cut = c && ['ne', 'nw', 'se', 'sw'].includes(c.corner) && c.w > 0.05 && c.l > 0.05 && c.w < w - 0.1 && c.l < l - 0.1 ? { corner: c.corner, w: mm(c.w), l: mm(c.l) } : null;
      const full = w * l - (cut ? cut.w * cut.l : 0);
      return {
        id: idFor(r.id), name: text(r.name, 40) || `Room ${i + 1}`, type: TYPES.includes(r.type) ? r.type : 'custom', box: b, cut,
        area: cm(Number.isFinite(r.area) && r.area > 0 ? Math.min(r.area, full) : full), at: isPoint(r.at) ? point(r.at) : [mm((b[0] + b[2]) / 2), mm((b[1] + b[3]) / 2)]
      };
    }).filter(Boolean);
    if (!rooms.length) return null;
    const slanted = list(raw.slanted, MOST.slanted).filter(l => Array.isArray(l) && l.length === 4 && l.every(Number.isFinite)).map(l => [...point(l.slice(0, 2)), ...point(l.slice(2))]);
    return {
      ...(raw.venue && Number.isFinite(raw.venue.guests) ? { venue: { guests: Math.round(clamp(raw.venue.guests, 1, MOST.guests)) } } : {}), // a place for events, not a home
      ...(slanted.length ? { slanted } : {}), // walls the reader saw but cannot build, as lines
      size: [W, L], height: cm(clamp(Number.isFinite(raw.height) ? raw.height : 2.9, 2.2, 6)), rooms,
      walls: list(raw.walls, MOST.walls).map(b => box(b, 0.01)).filter(Boolean),
      openings: list(raw.openings, MOST.openings).map(o => ({ type: o.type, rect: box(o.rect, 0.01), leaf: isPoint(o.leaf) ? point(o.leaf) : null })).filter(o => o.rect && ['door', 'window', 'open'].includes(o.type))
    };
  }

  function cleanHome(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !ID.test(raw.id)) return null;
    const plan = cleanPlan(raw.plan), rooms = {}, used = new Set(), given = raw.rooms && typeof raw.rooms === 'object' ? raw.rooms : {};
    if (!plan) return null;
    plan.rooms.forEach(({ id }) => {
      const d = Object.prototype.hasOwnProperty.call(given, id) ? given[id] : null;
      if (typeof d === 'string' && ID.test(d) && !used.has(d)) { rooms[id] = d; used.add(d); }
    });
    return { version: 1, id: raw.id, name: text(raw.name, 40) || 'My home', updated: Number.isFinite(raw.updated) ? clamp(raw.updated, 0, 8e15) : 0, plan, rooms, ...(raw.bare === true ? { bare: true } : {}) };
  }

  const read = id => (typeof id === 'string' && ID.test(id) ? store(() => { const h = cleanHome(JSON.parse(localStorage.getItem(KEY + id))); return h && h.id === id ? h : null; }, null) : null);
  const list = () => store(() => Object.keys(localStorage), []).filter(k => k.startsWith(KEY)).map(k => read(k.slice(KEY.length))).filter(Boolean).sort((a, b) => b.updated - a.updated);

  // The design on screen may be newer than its saved copy
  function readDoc(id) {
    const d = id === designId ? plain(designDocument()) : store(() => JSON.parse(localStorage.getItem(SAVE_KEY + id)), null);
    return d && d.id === id && store(() => cleanState(d.state), null) ? d : null;
  }

  // All or nothing: when the storage is full, everything is put back as it was
  function writeAll(entries) {
    const put = ([k, v]) => (v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v));
    let before = null;
    try {
      before = entries.map(([k]) => [k, localStorage.getItem(k)]);
      entries.forEach(put);
      return true;
    } catch (e) {
      if (before) store(() => { entries.forEach(([k]) => localStorage.removeItem(k)); before.forEach(put); });
      return false;
    }
  }
  const saveHome = (home, docs) => {
    const ok = writeAll([...docs.map(d => [SAVE_KEY + d.id, JSON.stringify(d)]), [KEY + home.id, JSON.stringify(home)]]);
    if (ok) { docs.forEach(d => announce('saved', d)); announce('home-saved', { id: home.id }); } // the account copies them from here
    else showGlobalToast('Not saved: storage is full or blocked', 'Nothing was changed. Delete a design or a home you do not need, then try again.', 8000);
    return ok;
  };

  // ==========================================================================
  // FROM THE PLAN TO THE DESIGN OF ONE ROOM
  // ==========================================================================
  // Walls without the pieces where an opening lies on them
  function solidWalls(plan) {
    const out = [];
    plan.walls.forEach(([x0, z0, x1, z1]) => {
      const flat = x1 - x0 >= z1 - z0, [a0, a1, c0, c1] = flat ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
      const gaps = plan.openings.map(({ rect: r }) => (flat ? [r[0], r[2], r[1], r[3]] : [r[1], r[3], r[0], r[2]]))
        .filter(g => Math.min(g[3], c1) - Math.max(g[2], c0) > (c1 - c0) * 0.5 && Math.min(g[1], a1) - Math.max(g[0], a0) > 0.02).sort((p, q) => p[0] - q[0]);
      let at = a0;
      [...gaps, [a1, a1]].forEach(([from, to]) => {
        if (from - at > 0.01) out.push(flat ? [at, c0, from, c1] : [c0, at, c1, from]);
        at = Math.max(at, to);
      });
    });
    return out;
  }

  const middle = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  // A floor rectangle that starts at a wall and reaches `deep` into the room
  function strip(wall, u, wide, deep) {
    const [x, z] = wallPoint(wall, u, deep / 2);
    return 'ns'.includes(wall.face) ? { x, z, w: wide, d: deep } : { x, z, w: deep, d: wide };
  }

  // Which wall of the room an opening [x0, z0, x1, z1] is in, and from where to where
  function sideOf(walls, r) {
    let best = null;
    walls.forEach(wall => {
      const [a0, a1, c0, c1] = 'ns'.includes(wall.face) ? [r[0], r[2], r[1], r[3]] : [r[1], r[3], r[0], r[2]], inward = 'nw'.includes(wall.face) ? 1 : -1;
      const from = Math.max(a0, wall.from), to = Math.min(a1, wall.to), away = Math.max(0, c0 - wall.at, wall.at - c1);
      if (to - from < Math.min(0.35, (a1 - a0) * 0.6) || away > 0.3 || (a1 - a0) < (c1 - c0) * 0.8 || ((c0 + c1) / 2 - wall.at) * inward > 0.12) return;
      if (!best || away - (to - from) * 0.1 < best.away - (best.to - best.from) * 0.1) best = { wall, from, to, away };
    });
    return best;
  }

  // In an L the inner corner is another room, and so are its doors and windows
  function isOurs(plan, room, { wall, from, to }) {
    const [cx, cz] = middle(room.box), [x, z] = wallPoint(wall, (from + to) / 2, 0.1).map((v, i) => v + [cx, cz][i]);
    return !plan.rooms.some(r => r !== room && r.area < room.area && inRoom(r, x, z));
  }

  // Doors, windows and walls the plan puts in this room, and the floor to keep free, all
  // in the room's own metres: its middle is 0, 0
  function partsOf(plan, room, box) {
    const [cx, cz] = middle(room.box), local = b => [b[0] - cx, b[1] - cz, b[2] - cx, b[3] - cz], walls = roomWalls(box), W = box.width / 2, L = box.length / 2;
    const items = [], inner = [], keep = [], doors = [];
    const asRect = (b, more = 0) => ({ x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, w: b[2] - b[0] + more, d: b[3] - b[1] + more });
    const inBox = (b, by) => { const c = [Math.max(b[0], -W + by), Math.max(b[1], -L + by), Math.min(b[2], W - by), Math.min(b[3], L - by)]; return c[2] - c[0] > 0.02 && c[3] - c[1] > 0.02 ? c : null; };

    plan.openings.forEach((o, i) => {
      const r = local(o.rect), side = sideOf(walls, r);
      if (side && !isOurs(plan, room, side)) return;
      if (!side) { if (o.type !== 'window' && inBox(r, 0.1)) keep.push(asRect(r, 1)); return; }
      const wide = side.to - side.from, u = (side.from + side.to) / 2;
      // A side of the plan that is open to nowhere, such as its cut edge, is no way in
      if (o.type === 'open' && wide > 1.5) { const [x, z] = wallPoint(side.wall, u, -0.3); if (x + cx < 0 || z + cz < 0 || x + cx > plan.size[0] || z + cz > plan.size[1]) return; }
      if (o.type !== 'window') {
        // A leaf that swings into this room needs its whole arc
        const tip = o.leaf && [o.leaf[0] - cx, o.leaf[1] - cz], swings = tip && Math.abs(tip[0]) < W && Math.abs(tip[1]) < L;
        // A wide passage may lose a little at its sides
        keep.push({ door: true, ...strip(side.wall, u, o.type === 'open' ? Math.max(Math.min(wide, 0.9), wide * 0.8) : wide + 0.1, Math.max(0.8, swings ? Math.min(wide + 0.05, 1.3) : 0)) });
        doors.push({ wall: side.wall, u, wide });
      }
      if (o.type === 'open') return;
      const small = wide < 1, [y, h] = o.type === 'door' ? [0, HEAD] : small ? [1.4, 0.6] : [SILL, HEAD - SILL];
      items.push(makeItem(o.type, { id: `open${i}`, wall: side.wall.id, u: mm(u), y, size: [cm(wide), h], c: o.type === 'door' ? 0x9a6b43 : 0xeae4d8 }));
    });

    // The missing corner as the plan has it: the design may only cut away up to 70%
    const cut = notchBox({ width: W * 2, length: L * 2, notch: room.cut });
    if (cut) keep.push(cut.box);
    solidWalls(plan).forEach((w, i) => {
      const b = inBox(local(w), 0.08);
      if (!b) return;
      const at = asRect(b), long = Math.max(at.w, at.d);
      if (cut && overlaps(at, { ...cut.box, w: cut.box.w + 0.4, d: cut.box.d + 0.4 }, 0) && Math.abs(at.x - cut.box.x) < cut.box.w / 2 + 0.2 && Math.abs(at.z - cut.box.z) < cut.box.d / 2 + 0.2) return;
      keep.push(at);
      if (long >= 0.4) inner.push({ id: `wall${i}`, x: mm(at.x), z: mm(at.z), r: at.d > at.w ? 90 : 0, len: mm(long), door: null });
    });
    // Another room inside this box, for example an open kitchen in a corner of the living room
    plan.rooms.forEach(r => {
      const b = r !== room && inBox(local(r.box), 0);
      if (b && r.area < room.area && (b[2] - b[0]) * (b[3] - b[1]) > 0.3) keep.push(asRect(b));
    });
    return { items, walls: inner.sort((a, b) => b.len - a.len).slice(0, MAX_INNER_WALLS), keep, doors };
  }

  // An event hall is edited as a room of the user's own size
  const kindOf = type => (type === 'event' ? 'custom' : type);
  // The guests of a venue, shared among its halls by their size
  const guestsOf = (plan, room) => (plan.venue && room.type === 'event' ? Math.round(plan.venue.guests * room.area / plan.rooms.filter(r => r.type === 'event').reduce((n, r) => n + r.area, 0)) : 0);

  // The complete state of a new room
  function roomState(plan, room, furnished = true) {
    const raw = freshState(kindOf(room.type)), seed = [...room.name].reduce((n, c) => n + c.codePointAt(0), 0); // colours differ from room to room, and stay when the plan is corrected
    Object.assign(raw.room, { width: cm(room.box[2] - room.box[0]), length: cm(room.box[3] - room.box[1]), height: plan.height, notch: room.cut });
    if (OUTDOOR.test(room.name) || room.type === 'event') raw.room.floorStyle = 'italian_white_marble';
    raw.items = [];
    const st = cleanState(raw), parts = partsOf(plan, room, st.room);
    const out = cleanState({ ...plain(st), items: parts.items, innerWalls: parts.walls });
    if (furnished) swapIn(out, () => furnish(room, seed, { ...parts, guests: guestsOf(plan, room) }));
    return plain(out);
  }

  // ==========================================================================
  // FURNITURE: what a room of this kind and size needs, placed like people do.
  // Works on sceneState and does not look at the camera, so the same room always
  // gets the same furniture.
  // ==========================================================================
  // Free floor needed in front of a thing to use it
  const USE = { buffet: 1, wardrobe: 0.55, bookshelf: 0.5, sideboard: 0.6, kitchen: 0.75, fridge: 0.6, toilet: 0.4, basin: 0.4, shower: 0.35, tv_unit: 0.4 };

  function furnish(room, seed, { keep, doors, guests }) {
    const { width: W, length: L, height: H } = sceneState.room, area = floorArea(sceneState), used = []; // used: floor other furniture must leave free
    const pick = type => { const c = Furniture.ITEMS[type].colors; return c && c[(seed + 1) % c.length]; };
    const rect = it => ({ x: it.x, z: it.z, ...footprint(it) });
    const inside = r => Math.abs(r.x) + r.w / 2 <= W / 2 + 0.005 && Math.abs(r.z) + r.d / 2 <= L / 2 + 0.005;
    const solid = () => [...wallObstacles(), ...sceneState.items.filter(o => layer(o) === 'floor').map(rect)];

    // [type, metres along the wall, metres out from it, turn] seen from a spot { x, z, r }
    function member(spot, [type, dx, dz, turn = 0, c = pick(type), size]) {
      const a = spot.r * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
      return makeItem(type, { x: cm(spot.x + dx * cos + dz * sin), z: cm(spot.z - dx * sin + dz * cos), r: (spot.r + turn + 360) % 360, ...(c !== undefined ? { c } : {}), ...(size ? { size } : {}) });
    }
    const area4 = (spot, dx, dz, w, d) => { const m = member(spot, ['rug', dx, dz, 0, 0]), side = spot.r % 180 !== 0; return { x: m.x, z: m.z, w: side ? d : w, d: side ? w : d }; };
    // The floor in front of an item, `deep` metres
    const front = it => { const [w, d] = itemDef(it).size, deep = USE[it.t]; return deep ? area4({ x: it.x, z: it.z, r: it.r }, 0, d / 2 + deep / 2, w * 0.8, deep) : null; };

    function hidesWindow(it) {
      const r = rect(it), high = itemDef(it).size[2];
      return sceneState.items.some(o => {
        if (o.t !== 'window' || high <= o.y + 0.05) return false;
        const wall = roomWalls().find(w => w.id === o.wall), flat = 'ns'.includes(wall.face), [near, wide] = flat ? [Math.abs(r.z - wall.at) - r.d / 2, r.w] : [Math.abs(r.x - wall.at) - r.w / 2, r.d];
        return near < 0.25 && Math.abs((flat ? r.x : r.z) - o.u) < (itemDef(o).size[0] + wide) / 2 - 0.02;
      });
    }
    const fits = (it, under) => { const r = rect(it); return inside(r) && !clashOf(it) && !keep.some(k => overlaps(r, k, 0.01)) && !used.some(k => overlaps(r, k, 0.02)) && (under || !hidesWindow(it)); };
    const open = r => inside(r) && !solid().some(o => overlaps(r, o, 0.03));

    // Every place with the back to a wall for something w metres wide
    function wallSpots(w, gap = 0.03) {
      const out = [];
      roomWalls().forEach(wall => {
        const lo = wall.from + w / 2 + gap, hi = wall.to - w / 2 - gap, n = Math.min(60, Math.max(1, Math.ceil((hi - lo) / 0.1)));
        if (hi < lo) return;
        for (let i = 0; i <= n; i++) {
          const u = lo + (hi - lo) * i / n, [x, z] = wallPoint(wall, u, 0.03);
          out.push({ wall, u, x, z, r: (WALL_TURN[wall.face] + 360) % 360, off: Math.abs(u - (wall.from + wall.to) / 2), end: Math.min(u - lo, hi - u) });
        }
      });
      return out;
    }
    const toDoor = p => doors.reduce((near, d) => { const [x, z] = wallPoint(d.wall, d.u); return Math.min(near, Math.hypot(p.x - x, p.z - z)); }, 4);
    const deep = type => Furniture.ITEMS[type].size[1] / 2;

    // One way to place a group: null when something is in the way
    function option(spot, members, cost, { free = [], under = false } = {}) {
      const items = members.map(m => member(spot, m));
      if (!items.every(it => layer(it) === 'rug' || fits(it, under))) return null;
      const fronts = [...items.map(front).filter(Boolean), ...free];
      return fronts.every(open) ? { items, fronts, cost } : null;
    }
    const best = list => list.filter(Boolean).sort((a, b) => a.cost - b.cost);
    const single = (type, cost, more) => () => best(wallSpots(Furniture.ITEMS[type].size[0]).map(s => option(s, [[type, 0, deep(type)]], cost(s), more)));

    // Can a person still walk from every door to every other, and to everything in use?
    function walkable(asked) {
      const step = Math.max(0.1, Math.max(W, L) / 90), nx = Math.ceil(W / step), nz = Math.ceil(L / step), body = 0.2, blocks = solid(), grid = new Uint8Array(nx * nz);
      const cell = (x, z) => [clamp(Math.floor((x + W / 2) / step), 0, nx - 1), clamp(Math.floor((z + L / 2) / step), 0, nz - 1)];
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = (i + 0.5) * step - W / 2, z = (j + 0.5) * step - L / 2;
        if (Math.abs(x) > W / 2 - body || Math.abs(z) > L / 2 - body || blocks.some(o => Math.abs(x - o.x) < o.w / 2 + body && Math.abs(z - o.z) < o.d / 2 + body)) grid[j * nx + i] = 1;
      }
      const cells = r => { const [i0, j0] = cell(r.x - r.w / 2, r.z - r.d / 2), [i1, j1] = cell(r.x + r.w / 2 - 1e-6, r.z + r.d / 2 - 1e-6), out = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push(j * nx + i); return out; };
      const ways = doors.map(d => cells(strip(d.wall, d.u, 0.5, 0.6))).filter(c => c.some(k => !grid[k]));
      const start = (ways[0] || grid.map((v, k) => k)).find(k => !grid[k]);
      if (start === undefined) return { ways: 0, all: false };
      const todo = [start];
      grid[start] = 2;
      while (todo.length) {
        const k = todo.pop(), i = k % nx;
        [i > 0 && k - 1, i < nx - 1 && k + 1, k - nx, k + nx].forEach(n => { if (n !== false && n >= 0 && n < grid.length && !grid[n]) { grid[n] = 2; todo.push(n); } });
      }
      return { ways: ways.filter(c => c.some(k => grid[k] === 2)).length, all: asked.every(r => cells(r).some(k => grid[k] === 2)) };
    }
    const waysBefore = walkable([]).ways;

    // Places a list of steps so that all of them fit together, or nothing at all
    function arrange(steps, tries = { left: 160 }) {
      if (!steps.length) return true;
      const seen = [];
      for (const o of steps[0]()) {
        const at = o.items[0];
        if (seen.length >= 24 || tries.left <= 0) return false;
        if (seen.some(s => s.r === at.r && s.t === at.t && Math.hypot(s.x - at.x, s.z - at.z) < 0.25)) continue; // almost the same place
        seen.push(at);
        tries.left--;
        const items = sceneState.items.length, fronts = used.length;
        sceneState.items.push(...o.items);
        used.push(...o.fronts);
        const can = walkable(used);
        if (can.ways >= waysBefore && can.all && arrange(steps.slice(1), tries)) return true;
        sceneState.items.length = items;
        used.length = fronts;
      }
      return false;
    }
    const first = plans => plans.some(steps => arrange(steps));
    const fan = () => {
      const it = makeItem('ceiling_fan', { ...roomMiddle(), r: 0 });
      if (Math.min(W, L) >= 2.2 && H >= 2.5 && inside(rect(it)) && !clashOf(it)) sceneState.items.push(it);
    };
    const plant = type => arrange([single(type, s => s.end + (4 - toDoor(s)) * 0.3, { under: true })]);

    // ---- bedroom
    function bedroom() {
      const bed = type => () => {
        const [w, d] = Furniture.ITEMS[type].size, side = w / 2 + 0.24, out = [];
        const add = (spots, cost, make) => spots.forEach(s => [false, true].forEach(under => { const [members, free] = make(s); out.push(option(s, members, cost + s.off * 0.4 - toDoor(s) * 0.35 + (under ? 2.5 : 0), { free, under })); }));
        // A table on both sides, on one, or none; there is a way in on every side with a table
        [[[side, -side], 0], [[side], 1.5], [[-side], 1.5]].forEach(([sides, cost]) => {
          const shift = sides.length === 1 ? -Math.sign(sides[0]) * 0.23 : 0;
          add(wallSpots(w + 0.47 * sides.length), cost, s => [[[type, shift, d / 2], ...sides.map(v => ['nightstand', shift + v, deep('nightstand')])], sides.map(v => area4(s, shift + v, d / 2 + 0.25, 0.45, d - 0.5))]);
        });
        [[0.45, 3], [0.3, 4]].forEach(([way, cost]) => [1, -1].forEach(v => add(wallSpots(w), cost, s => [[[type, 0, d / 2]], [area4(s, v * (w / 2 + way / 2 + 0.02), d / 2 + 0.25, way, d - 0.5)]])));
        // A narrow bed may also lie along the wall
        if (type === 'bed_single') [90, 270].forEach(turn => add(wallSpots(d), 3.5, s => [[[type, 0, w / 2, turn]], [area4(s, 0, w + 0.25, d - 0.5, 0.45)]]));
        return best(out);
      };
      const wardrobe = single('wardrobe', s => s.end * 0.6 + Math.max(0, 1.5 - toDoor(s)) * 0.3);
      first([...(area >= 7.5 ? [[bed('bed_double'), wardrobe]] : []), [bed('bed_single'), wardrobe], [bed('bed_double')], [bed('bed_single')]]);
      fan();
    }

    // ---- living room
    function sofaSet(type, withTV) {
      return () => {
        const [w, d] = Furniture.ITEMS[type].size, sofa = [type, 0, d / 2], out = [], half = Furniture.ITEMS.tv_unit.size[0] / 2, opposite = { n: 's', s: 'n', e: 'w', w: 'e' };
        wallSpots(w).forEach(s => {
          const door = Math.max(0, 1.6 - toDoor(s)) * 0.6;
          if (!withTV) { out.push(option(s, [sofa], s.off * 0.3 + door, { free: [area4(s, 0, d + 0.25, w * 0.8, 0.45)] })); return; }
          const faces = roomWalls().filter(o => o.face === opposite[s.wall.face] && o.to - o.from > half * 2 + 0.1 && inFrontOf(o, s)).map(o => ({ far: Math.abs(o.at - s.wall.at), aside: clamp(s.u, o.from + half + 0.04, o.to - half - 0.04) - s.u })).filter(o => Math.abs(o.aside) < 0.9).sort((a, b) => a.far - b.far)[0];
          if (!faces || faces.far < 2.4 || faces.far > 7) return;
          const { far, aside } = faces, tv = ['tv_unit', s.r === 0 || s.r === 270 ? aside : -aside, far - 0.06 - deep('tv_unit'), 180], roomy = far > 2.95, mid = d + 0.42 + deep('coffee_table');
          const set = [sofa, tv, ...(roomy ? [['coffee_table', 0, mid]] : [])], rug = area4(s, 0, mid, 2.4, 1.7);
          if (roomy && mid + 0.9 < far && inside(rug) && !wallObstacles().some(o => overlaps(rug, o))) set.push(['rug', 0, mid]);
          const view = area4(s, 0, (d + far - 0.5) / 2 + 0.05, 1, far - d - 0.7); // nothing between the sofa and the screen
          const o = option(s, set, Math.abs(far - 3.6) * 0.8 + Math.abs(aside) * 1.5 + s.off * 0.3 + door);
          if (o) { o.fronts = [...o.fronts, view]; out.push(o); }
        });
        return best(out);
      };
    }
    // A table in the open floor with chairs around it
    const DINING = [[['dining_table', 0, 0], ['dining_chair', -0.45, -0.7], ['dining_chair', 0.45, -0.7], ['dining_chair', -0.45, 0.7, 180], ['dining_chair', 0.45, 0.7, 180], ['dining_chair', -1.15, 0, 90], ['dining_chair', 1.15, 0, 270]]];
    DINING.push(DINING[0].slice(0, 5), [['cafe_table', 0, 0], ['dining_chair', 0, -0.68], ['dining_chair', 0, 0.68, 180]]);
    const dining = () => DINING.some(set => arrange([() => {
      const step = Math.max(0.2, Math.max(W, L) / 40), sofa = sceneState.items.find(it => /^sofa/.test(it.t)), way = keep[0], out = [], ends = set.length === 7 ? 1.5 : set.length === 5 ? 0.95 : 0.5;
      for (let x = -W / 2 + 0.6; x < W / 2 - 0.5; x += step) for (let z = -L / 2 + 0.6; z < L / 2 - 0.5; z += step) [0, 90].forEach(r => {
        const spot = { x: cm(x), z: cm(z), r }, around = area4(spot, 0, 0, ends * 2, 2.1); // room to pull a chair back
        if (!inside(around) || wallObstacles().some(o => overlaps(around, o))) return;
        const cost = (sofa ? -Math.hypot(sofa.x - x, sofa.z - z) : Math.hypot(x, z)) + (way ? Math.hypot(way.x - x, way.z - z) * 0.2 : 0);
        out.push(option(spot, set, cost));
      });
      return best(out);
    }]));
    function living() {
      const onlyDining = /dining|dinning/i.test(room.name) && !/living|hall|drawing|lounge/i.test(room.name);
      if (!onlyDining) first([[sofaSet('sofa_3', true)], [sofaSet('sofa_2', true)], [sofaSet('sofa_3', false)], [sofaSet('sofa_2', false)], [single('armchair', s => s.off)]]);
      if (onlyDining || area >= 13) dining();
      if (area >= 9) plant('plant_fig');
      fan();
    }

    // ---- kitchen, bathroom, office
    function kitchen() {
      // The counter fills the wall that is there, from 2.4 m down to 1.2 m
      const longs = [...new Set([2.4, 2.1, 1.8, 1.5, 1.2, ...roomWalls().map(w => Math.floor((w.to - w.from - 0.02) * 100 + 1e-6) / 100)])].filter(w => w >= 1.2 && w <= 2.4).sort((a, b) => b - a);
      const counter = w => () => best([false, true].flatMap(under => wallSpots(w, 0.01).map(s => option(s, [['kitchen', 0, deep('kitchen'), 0, undefined, [w, Furniture.ITEMS.kitchen.size[2]]]], s.off * 0.3 - toDoor(s) * 0.2 + (under ? 2 : 0), { under }))));
      const fridge = single('fridge', s => { const c = sceneState.items.find(it => it.t === 'kitchen' || it.t === 'sideboard'); return (c ? Math.hypot(c.x - s.x, c.z - s.z) : 0) + s.end * 0.3; });
      const board = single('sideboard', s => s.off * 0.3);
      first([...longs.map(w => [counter(w), fridge]), ...longs.map(w => [counter(w)]), [board, fridge], [board], [fridge]]);
    }
    function bath() {
      const shower = single('shower', s => s.end * 2 - toDoor(s)), toilet = single('toilet', s => s.off * 0.2 - toDoor(s) * 0.4), basin = single('basin', s => toDoor(s) * 0.5 + s.end * 0.2, { under: false });
      if (first([[shower, toilet, basin], [toilet, basin], [toilet]])) return;
      // A WC of 1 m2 has no free floor to ask for: the toilet goes as far from its door as it can
      if (area < 2.2 && doors.length < 2) {
        const firm = [...keep.filter(k => !k.door), ...doors.map(d => strip(d.wall, d.u, d.wide, 0.25))];
        const [spot] = wallSpots(Furniture.ITEMS.toilet.size[0]).map(s => ({ it: member(s, ['toilet', 0, deep('toilet')]), cost: s.off * 0.2 - toDoor(s) })).filter(({ it }) => inside(rect(it)) && !clashOf(it) && !firm.some(k => overlaps(rect(it), k, 0.01))).sort((a, b) => a.cost - b.cost);
        if (spot) { sceneState.items.push(spot.it); return; }
      }
      first([[basin]]);
    }
    function office() {
      const desk = (type, chair, out) => () => best(wallSpots(Furniture.ITEMS[type].size[0]).map(s => option(s, [[type, 0, deep(type), 180], [chair, 0, out, 180]], s.end * 0.3 - toDoor(s) * 0.2, { under: true })));
      const many = clamp(Math.floor(area / 7), 1, 8);
      for (let i = 0; i < many; i++) if (!arrange([desk('workstation', 'office_chair', 1.15)])) { if (!i) arrange([desk('study_table', 'dining_chair', 0.9)]); break; }
      arrange([single('bookshelf', s => s.end - toDoor(s) * 0.1)]);
      fan();
    }

    // ---- event hall: the stage at one end, a free aisle to it, round tables on both sides
    function event() {
      const has = t => !!Furniture.ITEMS[t] && !isOff(t), sizes = t => { const d = Furniture.ITEMS[t]; return (d.options && d.options.length ? d.options : [{ size: d.size }]).map(o => ({ id: o.id, w: o.size[0], d: o.size[1], h: o.size[2] })); };
      const put = (s, t, dx, dz, more) => Object.assign(member(s, [t, dx, dz]), more), sized = o => (o.id ? { o: o.id } : {}), main = [...doors].sort((a, b) => b.wide - a.wide)[0];
      const across = w => w.to - w.from, inTo = w => ('ns'.includes(w.face) ? L : W), facing = { n: 's', s: 'n', e: 'w', w: 'e' };
      const cost = w => (inTo(w) < across(w) * 0.95 ? 3 : 0) + doors.filter(d => d.wall.id === w.id).length * 2 + (main && main.wall.id === w.id ? 5 : 0) - (main && main.wall.face === facing[w.face] ? 2 : 0);
      const ends = roomWalls().filter(w => across(w) >= 3).sort((a, b) => cost(a) - cost(b));

      // The widest stage that leaves the hall to the guests, as near the middle of its wall as it fits
      function stageOn(wall) {
        const from = (wall.from + wall.to) / 2, turn = (WALL_TURN[wall.face] + 360) % 360, deepest = inTo(wall) * 0.28;
        for (const o of sizes('stage_platform').filter(q => q.w <= across(wall) * 0.62 && q.d + 0.6 <= deepest && q.h + 2 < H).sort((a, b) => b.w - a.w)) {
          for (let off = 0; off <= across(wall) / 2; off += 0.25) for (const u of off ? [from - off, from + off] : [from]) {
            const [x, z] = wallPoint(wall, u, 0.03), s = { x, z, r: turn, u }, back = has('backdrop_drape') && sizes('backdrop_drape').filter(b => b.w <= o.w + 0.1 && b.h < H - 0.1).sort((a, b) => b.w - a.w)[0], gap = back ? back.d + 0.02 : 0;
            const items = [...(back ? [put(s, 'backdrop_drape', 0, back.d / 2, sized(back))] : []), put(s, 'stage_platform', 0, gap + o.d / 2, sized(o))];
            if (items.every(it => fits(it, true))) return { wall, s, items, front: gap + o.d, deck: gap + o.d * 0.4 };
          }
        }
        return null;
      }
      let at = null;
      if (has('stage_platform')) for (const w of ends) if ((at = stageOn(w))) break;
      if (at) {
        sceneState.items.push(...at.items);
        if (has('royal_sofa')) { const sofa = put(at.s, 'royal_sofa', 0, at.deck); if (!clashOf(sofa)) sceneState.items.push(sofa); }
      } else if (ends.length) { const w = ends[0], u = (w.from + w.to) / 2, [x, z] = wallPoint(w, u, 0.03); at = { wall: w, s: { x, z, r: (WALL_TURN[w.face] + 360) % 360, u }, items: [], front: 0 }; } else return;

      const [SW, SD] = Furniture.ITEMS.banquet_set.size, SEATS_EACH = 8, GAP = 0.08, long = inTo(at.wall), wide = across(at.wall), need = Math.ceil(guests / SEATS_EACH);
      // Seen from the stage: how far the walls are to both sides of the aisle
      const flip = Math.sign(member(at.s, ['banquet_set', 1, 0])['ns'.includes(at.wall.face) ? 'x' : 'z'] - at.s['ns'.includes(at.wall.face) ? 'x' : 'z']), lo = flip > 0 ? at.wall.from - at.s.u : at.s.u - at.wall.to, hi = lo + wide;
      const rows = (from, to, size, gap) => { const n = Math.floor((to - from + gap) / (size + gap)); if (n < 1) return []; const step = n > 1 ? Math.min((to - from - size) / (n - 1), size + 1.2) : 0; return Array.from({ length: n }, (_, i) => from + size / 2 + i * step); };
      function tables(aisle) {
        const start = sceneState.items.length, firm = used.length, half = aisle / 2, depth = rows(at.front + 1, long - 0.7, SD, GAP);
        if (aisle) used.push(area4(at.s, 0, (at.front + long) / 2, aisle, long - at.front - 0.1));
        // From the aisle outwards on both sides, or over the whole width
        const cols = aisle ? [...rows(half + 0.1, hi - 0.25, SW, GAP), ...rows(half + 0.1, -lo - 0.25, SW, GAP).map(x => -x)] : rows(lo + 0.25, hi - 0.25, SW, GAP);
        const spots = depth.flatMap(z => [...cols].sort((a, b) => Math.abs(a) - Math.abs(b)).map(x => [x, z])), tint = (Furniture.ITEMS.banquet_set.colors || [])[0];
        let left = Math.min(need, 280 - sceneState.items.length);
        for (const [x, z] of spots) {
          if (left < 1) break;
          const it = member(at.s, ['banquet_set', x, z, 0, tint]);
          if (fits(it, true)) { sceneState.items.push(it); left--; }
        }
        // Tables that would shut a door in go again
        while (sceneState.items.length > start && walkable([]).ways < waysBefore) { const near = sceneState.items.slice(start).sort((a, b) => toDoor(a) - toDoor(b))[0]; sceneState.items = sceneState.items.filter(it => it !== near); }
        return { n: sceneState.items.length - start, back: () => { sceneState.items.length = start; used.length = firm; } };
      }
      const food = () => { const start = sceneState.items.length, firm = used.length; for (let i = 0; has('buffet') && i < clamp(Math.round(guests / 150), 1, 4); i++) if (!arrange([single('buffet', s => (at.wall.id === s.wall.id ? 20 : 0) + Math.max(0, long / 2 - Math.hypot(s.x - at.s.x, s.z - at.s.z)) + s.end * 0.2 - toDoor(s) * 0.3, { under: true })])) break; return () => { sceneState.items.length = start; used.length = firm; }; };
      // With food counters and an aisle when everybody still has a seat, else what seats most
      const aisle = clamp(wide * 0.12, 1.5, 2.4), ways = has('banquet_set') ? [[true, aisle], [false, aisle], [false, 0]] : [];
      let best = null;
      ways.forEach(([eat, w], i) => {
        if (best && (best.n >= need || (w === 0 && best.n > 0 && best.n >= need * 0.6))) return; // the aisle stays unless many would stand
        const undo = eat ? food() : () => {}, got = tables(w);
        if (!best || got.n > best.n) best = { i, n: got.n };
        got.back(); undo();
      });
      const plan = best ? ways[best.i] : [true, aisle];
      if (plan[0]) food();
      if (best) tables(plan[1]);
      if (plan[1] && has('red_carpet')) {
        const from = at.front + 0.05, length = long - from - 0.5, o = sizes('red_carpet').filter(q => length >= q.d / 2 && length <= q.d * 2 && aisle * 0.7 >= q.w / 2).sort((a, b) => Math.abs(a.d - length) - Math.abs(b.d - length))[0];
        if (o) { const it = put(at.s, 'red_carpet', 0, from + length / 2, sized(o)), dims = cleanDims(it, [clamp(aisle * 0.7, o.w / 2, o.w * 2), length, o.h]); if (dims) it.dims = dims; const r = rect(it); if (inside(r) && !keep.some(k => !k.door && overlaps(r, k, 0.01))) sceneState.items.push(it); }
      }
    }

    ({ bedroom, living, kitchen, bath, office, event, custom: () => { if (!/wash|utility|store/i.test(room.name)) plant('plant_snake'); } })[room.type]();
  }

  // ==========================================================================
  // MAKING, CHANGING AND DELETING A HOME
  // ==========================================================================
  const docName = (homeName, room) => `${homeName}: ${room.name}`.slice(0, 60);
  const makeDoc = (home, room) => ({ version: SAVE_VERSION, id: newId(), name: docName(home.name, room), updated: Date.now(), state: roomState(home.plan, room, !home.bare), home: { id: home.id, room: room.id } });

  function create({ name, plan, furnish: furnished = true } = {}) {
    const home = cleanHome({ id: newId(), name, updated: Date.now(), plan, rooms: {}, bare: furnished === false });
    if (!home) refuse(whyNot(plan));
    const docs = home.plan.rooms.map(r => makeDoc(home, r));
    home.plan.rooms.forEach((r, i) => { home.rooms[r.id] = docs[i].id; });
    if (!saveHome(home, docs)) return null;
    open(home.id);
    return home.id;
  }

  // The designs that are here. A missing one may be in the account or on its way, so the home
  // keeps its id, and only the user can have the room made again.
  function withRooms(home) {
    const docs = {}, fresh = [];
    home.plan.rooms.forEach(room => {
      let doc = home.rooms[room.id] && readDoc(home.rooms[room.id]);
      if (!doc) return;
      if (!doc.home || doc.home.id !== home.id || doc.home.room !== room.id) fresh.push(doc = { ...doc, home: { id: home.id, room: room.id } });
      docs[room.id] = doc;
    });
    if (fresh.length && saveHome(home, fresh)) fresh.forEach(d => { if (d.id === designId) designHome = d.home; });
    return docs;
  }

  function whyGone(id) {
    if (id && store(() => localStorage.getItem(SAVE_KEY + id), null) !== null) return 'Design is damaged';
    return id && Account.has(id) === false ? 'Design deleted' : 'Design not on this device';
  }

  // A new design under a new id: the old one, wherever it is, is not touched
  function remake(id, roomId) {
    const home = read(id), room = home && home.plan.rooms.find(r => r.id === roomId);
    if (!room || (home.rooms[roomId] && readDoc(home.rooms[roomId]))) return false; // it came back meanwhile
    const doc = makeDoc(home, room);
    return saveHome({ ...home, rooms: { ...home.rooms, [roomId]: doc.id }, updated: Date.now() }, [doc]);
  }

  let news = { id: null, notes: new Map() }; // what the last correction of a plan did, by room

  // Everything that says what a room looks like, without the ids that differ every time
  const bareState = state => { const s = plain(cleanState(state)); [...s.items, ...s.innerWalls].forEach(it => { if (!FROM_PLAN.test(it.id)) delete it.id; }); return JSON.stringify(s); };

  // The same but for a centimetre or two, which a trip through the check screen may cost
  const alike = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 0.021 : a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => alike(a[k], b[k])) : a === b);
  // Pairs each thing of a with the same one of b, in any order; null when the two lists differ
  function pairAll(a, b) {
    const rest = [...b], bare = ({ id, ...o }) => o, out = a.map(x => { const i = rest.findIndex(y => alike(bare(x), bare(y))); return i < 0 ? null : [x, rest.splice(i, 1)[0]]; });
    return rest.length || out.includes(null) ? null : out;
  }
  // Pairs what was moved a little: the nearest first, each once. Returns new id -> old thing
  function pairNear(a, b, far) {
    const out = new Map(), used = new Set();
    a.flatMap(o => b.map(n => ({ o, n, d: far(o, n) }))).filter(p => p.d < 0.8).sort((p, q) => p.d - q.d).forEach(({ o, n }) => { if (!used.has(o) && !out.has(n.id)) { used.add(o); out.set(n.id, o); } });
    return out;
  }

  // The design of a room after the plan changed: { state, notes }. What the plan did not
  // change is left alone, and where the user changed something, the user's version stays.
  function refit(doc, was, plan, now, furnished) {
    const before = roomState(was.plan, was.room, false), next = roomState(plan, now, false), old = plain(cleanState(doc.state));
    const oldKeep = partsOf(was.plan, was.room, before.room).keep, sides = ['width', 'length', 'height', 'notch'], sizes = s => sides.map(k => s.room[k]);
    const same = [pairAll(before.items, next.items), pairAll(before.innerWalls, next.innerWalls), pairAll(oldKeep, partsOf(plan, now, next.room).keep)];
    const ours = it => !FROM_PLAN.test(it.id) || ![...before.items, ...before.innerWalls].some(o => o.id === it.id), own = it => (FROM_PLAN.test(it.id) ? { ...it, id: newId() } : it);
    const other = guestsOf(was.plan, was.room) !== guestsOf(plan, now), still = was.room.type === now.type && alike(sizes(before), sizes(next)) && !same.includes(null);
    if (still && !other) {
      const ids = new Map([...same[0], ...same[1]].map(([o, n]) => [o.id, n.id])), number = it => (ids.has(it.id) ? { ...it, id: ids.get(it.id) } : own(it));
      if ([...ids].every(([o, n]) => o === n)) return { state: doc.state, notes: [] };
      return { state: { ...old, items: old.items.map(number), innerWalls: old.innerWalls.map(number) }, notes: [] };
    }
    const fitted = 'Changed to fit the new plan.';
    if (bareState(old) === bareState(roomState(was.plan, was.room, furnished))) return { state: roomState(plan, now, furnished), notes: [still ? 'Set again for the new number of guests.' : fitted] }; // nobody touched it yet
    const count = other && now.type === 'event' ? ['The number of guests changed. Your own arrangement was kept.'] : [];
    if (still) return { state: doc.state, notes: count };

    let removed = false;
    // Things of the plan: each group of fields follows the plan unless the user changed it
    const merge = (list, pairs, mine, groups) => list.flatMap(n => {
      const o = pairs.get(n.id), m = o && mine.find(it => it.id === o.id), like = mine.find(it => it.t && it.t === n.t);
      if (!o) return [like && like.c !== undefined ? { ...n, c: like.c } : n]; // new in the plan: the colour of the other doors here
      if (!m) { removed = true; return []; }
      const out = { ...m, id: n.id };
      groups.filter(g => g.every(k => alike(m[k], o[k]))).forEach(g => g.forEach(k => { out[k] = n[k]; }));
      return [out];
    });
    const grown = sides.slice(0, 2).map(k => (next.room[k] - before.room[k]) / 2), drift = (d, more) => Math.min(...[0, more, -more].map(m => Math.abs(d - m))); // measured from the middle or from either end
    const doors = pairNear(before.items, next.items, (o, n) => (o.t === n.t && o.wall === n.wall ? drift(o.u - n.u, grown['nsa'.includes(o.wall) ? 0 : 1]) : 9));
    const walls = pairNear(before.innerWalls, next.innerWalls, (o, n) => (o.r === n.r ? Math.hypot(drift(o.x - n.x, grown[0]), drift(o.z - n.z, grown[1])) : 9));
    const room = { ...old.room }, lines = [...old.innerWalls.filter(ours).map(own), ...merge(next.innerWalls, walls, old.innerWalls, [['x', 'z', 'r'], ['len']])]; // the user's own first: there is a limit
    sides.forEach(k => { if (alike(old.room[k], before.room[k])) room[k] = next.room[k]; });
    const out = cleanState({ ...old, roomType: was.room.type !== now.type ? kindOf(now.type) : old.roomType, room, items: [...merge(next.items, doors, old.items, [['wall', 'u'], ['y'], ['size']]), ...old.items.filter(ours).map(own)], innerWalls: lines });
    const { keep } = partsOf(plan, now, out.room), notes = [...count], mine = new Map(old.items.map(it => [it.id, it]));
    let moved = false;
    swapIn(out, () => out.items.filter(it => !FROM_PLAN.test(it.id)).forEach(it => {
      const at = JSON.stringify([it.x, it.z, it.u]), had = mine.get(it.id), on = (list, o) => list.some(k => overlaps({ x: o.x, z: o.z, ...footprint(o) }, k, 0.05));
      fitInside(it, out.room);
      const pushed = at !== JSON.stringify([it.x, it.z, it.u]), blocks = layer(it) === 'floor' && on(keep, it) && !(had && on(oldKeep, had)); // where the user put it before a door, it stays
      if (!it.locked && (pushed || blocks) && (clashOf(it) || blocks)) findSpot(it);
      if (had && !alike([had.x, had.z, had.u, had.wall], [it.x, it.z, it.u, it.wall])) moved = true;
    }));
    if (bareState(old) !== bareState(out)) notes.push(fitted);
    if (moved) notes.push('Some things were moved.');
    if (removed) notes.push('Doors, windows or walls you had removed were not put back.');
    if (lines.length > MAX_INNER_WALLS) notes.push(`Some walls of the plan were left out: a room can hold ${MAX_INNER_WALLS} inner walls.`);
    return { state: plain(out), notes };
  }

  function replan(id, raw) {
    const home = read(id), plan = cleanPlan(raw);
    if (!home) refuse('This home was deleted.');
    if (!plan) refuse(whyNot(raw));
    if (Object.values(home.rooms).includes(designId)) saveNow();
    const free = new Map(home.plan.rooms.map(r => [r.id, r])), pairs = new Map(), share = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const size = b => (b[2] - b[0]) * (b[3] - b[1]);
    plan.rooms.forEach(r => { if (free.has(r.id)) { pairs.set(r, free.get(r.id)); free.delete(r.id); } });
    plan.rooms.filter(r => !pairs.has(r)).forEach(r => { // the same place, under a new id
      const twin = [...free.values()].map(o => ({ o, part: share(o.box, r.box) / Math.max(size(o.box), size(r.box)) })).sort((a, b) => b.part - a.part)[0];
      if (twin && twin.part > 0.5) { pairs.set(r, twin.o); free.delete(twin.o.id); }
    });
    const next = { ...home, plan, rooms: {}, updated: Date.now() }, docs = [], notes = new Map();
    plan.rooms.forEach(r => {
      const was = pairs.get(r), old = was && home.rooms[was.id], doc = old && readDoc(old);
      if (!was) { const made = makeDoc(next, r); next.rooms[r.id] = made.id; docs.push(made); notes.set(r.id, ['New in the plan.']); return; }
      if (old) next.rooms[r.id] = old; // also when its design is not here now
      if (!doc) return;
      const { state, notes: said } = refit(doc, { plan: home.plan, room: was }, plan, r, !home.bare), name = doc.name === docName(home.name, was) ? docName(home.name, r) : doc.name, link = { id, room: r.id };
      if (said.length) notes.set(r.id, said);
      if (state !== doc.state || name !== doc.name || !alike(doc.home, link)) docs.push({ ...doc, name, updated: Date.now(), state, home: link });
    });
    // Rooms that are gone from the plan keep their work as designs of their own
    const left = [...free.values()].map(r => home.rooms[r.id] && readDoc(home.rooms[r.id])).filter(Boolean).map(({ home: link, ...d }) => ({ ...d, updated: Date.now() }));
    if (!saveHome(next, [...docs, ...left])) return false;
    const here = [...docs, ...left].find(d => d.id === designId);
    if (here) { try { openDesign(here, true); } catch (e) { console.warn('The room could not be shown again:', e.message); } }
    news = { id, notes };
    open(id);
    showGlobalToast('Home updated', !notes.size ? 'No room had to change.' : notes.size === 1 ? '1 room changed. The list of rooms says what.' : `${notes.size} rooms changed. The list of rooms says what.`, 7000);
    if (left.length) showGlobalToast('Rooms no longer in the plan', `Their designs are kept under “Your designs”: ${left.length}.`, 7000);
    return true;
  }

  function rename(id, typed) {
    const home = read(id), name = text(typed, 40);
    if (!home || !name || name === home.name) return home ? home.name : '';
    const docs = [];
    home.plan.rooms.forEach(r => {
      const doc = home.rooms[r.id] && readDoc(home.rooms[r.id]);
      if (doc && doc.name === docName(home.name, r)) docs.push({ ...doc, name: docName(name, r), updated: Date.now() }); // a name the user chose stays
    });
    if (!saveHome({ ...home, name, updated: Date.now() }, docs)) return home.name;
    const here = docs.find(d => d.id === designId);
    if (here) { designName = here.name; $('design-name').value = designName; saveNow(); }
    return name;
  }

  // Asks first. The room designs go the same way as with the delete button of a design,
  // so other tabs and the account hear about each one.
  function remove(id) {
    const home = read(id);
    if (!home) return false;
    const ids = Object.values(home.rooms).filter(d => store(() => localStorage.getItem(SAVE_KEY + d), null) !== null), account = Account.deletesHome(id) || ids.some(d => Account.deleteNote(d));
    if (!confirm(`Delete “${home.name}” and the designs of its rooms? ${account ? 'All of it is also deleted from your account. ' : ''}This cannot be undone.`)) return false;
    const onScreen = ids.includes(designId);
    if (shown && shown.home.id === id) leave();
    if (onScreen) { designId = null; clearTimeout(_saveTimer); clearTimeout(_historyTimer); } // or it would be saved back
    store(() => localStorage.removeItem(KEY + id)); // the home first: another tab must not make its rooms again
    announce('home-deleted', { id });
    ids.forEach(d => { store(() => localStorage.removeItem(SAVE_KEY + d)); announce('deleted', { id: d }); });
    if (onScreen) restoreLast();
    syncLink();
    return true;
  }

  // Signing out of a shared computer: account.js takes the homes away with the designs
  function forget() {
    leave();
    store(() => sessionStorage.removeItem(OPEN_KEY));
    store(() => localStorage.removeItem(OPEN_KEY));
    syncLink();
  }

  // Two homes from one file must not look the same in the list
  function freeName(name) {
    const used = new Set(list().map(h => h.name.toLowerCase())), base = text(name, 40) || 'My home';
    let free = base;
    for (let n = 2; used.has(free.toLowerCase()); n++) free = `${base.slice(0, 39 - String(n).length)} ${n}`;
    return free;
  }

  // ==========================================================================
  // NUMBERS: one look at all rooms, each with its own rate list and currency
  // ==========================================================================
  const itemName = it => itemDef(it).name;
  function facts(home, docs) {
    const doors = new Set(), ratesNow = activeRates, total = { area: 0, seats: 0, items: 0, names: Object.create(null), usd: 0, currency: 'INR' }; // names is without a prototype: a file may be called “constructor”
    let rooms;
    try {
      rooms = home.plan.rooms.map(room => {
        const doc = docs[room.id];
        if (!doc) { // an empty floor, with the walls of the plan
          const state = { ...roomState(home.plan, room, false), items: [] }, planned = [cm(room.box[2] - room.box[0]), cm(room.box[3] - room.box[1])];
          total.area += room.area;
          return { room, doc: null, gone: whyGone(home.rooms[room.id]), state, width: planned[0], length: planned[1], area: room.area, seats: 0, names: {}, items: 0, usd: 0, currency: null, planned };
        }
        const state = cleanState(doc.state), budget = doc.budget || {}, { width, length, notch } = state.room;
        activeRates = ratesOfDesign(budget.rates);
        return swapIn(state, () => {
          const planned = [cm(room.box[2] - room.box[0]), cm(room.box[3] - room.box[1])], off = (v, k, i) => Math.abs(v - clamp(planned[i], ...STATE_LIMITS[`room.${k}`])) > 0.02, resized = off(width, 'width', 0) || off(length, 'length', 1); // a design cannot be as narrow as some shafts are
          const reshaped = !resized && JSON.stringify(notch) !== JSON.stringify(cleanNotch(state.room, room.cut));
          // The plan knows rooms with more than one missing corner better than the design does
          const mine = floorArea(state), area = !resized && !reshaped && room.area < mine * 0.97 ? room.area : mine;
          const names = Object.create(null), usd = priceScene(state).totalUSD, seats = countSeats();
          let again = 0, againUSD = 0;
          state.items.forEach(it => {
            const name = itemName(it), shared = /^open\d+$/.test(it.id);
            names[name] = (names[name] || 0) + 1;
            if (shared && doors.has(it.id)) { again++; againUSD += itemPrice(it); return; } // the other side of the same door
            if (shared) doors.add(it.id);
            total.names[name] = (total.names[name] || 0) + 1;
          });
          total.area += area; total.seats += seats; total.items += state.items.length - again; total.usd += usd - againUSD;
          return { room, doc, state, width, length, area, seats, names, items: state.items.length, usd, currency: budget.currency === 'USD' ? 'USD' : 'INR', planned, resized, reshaped };
        });
      });
    } finally { activeRates = ratesNow; }
    const priced = rooms.filter(r => r.doc);
    if (priced.length && priced.every(r => r.currency === 'USD')) total.currency = 'USD';
    return { rooms, total };
  }

  const squareFeet = m2 => Math.round(m2 / FT / FT);
  const dataOf = (home, { rooms, total }) => ({
    home: { name: home.name, width_m: cm(home.plan.size[0]), length_m: cm(home.plan.size[1]), area_sqft: squareFeet(total.area), seats: total.seats, cost_inr: Math.round(total.usd * USD_TO_INR), items: total.names },
    rooms: rooms.map(r => ({ name: r.room.name, width_m: cm(r.width), length_m: cm(r.length), area_sqft: squareFeet(r.area), seats: r.seats, items: r.names }))
  });

  // ==========================================================================
  // THE HOME IN 3D. Built in the metres of the plan, then moved so its middle is 0, 0.
  // ==========================================================================
  let shown = null; // { home, docs, facts, mark, rooms: [{ id, group, tint, at }] } while a home is on screen
  let stage = null, eye = null, orbit = null, sun = null, world = null, own = [], cutLow = true, viewId = 'corner', turned = false, hot = null, missing = [];
  const OUTSIDE = 0xe6e2d8, CAP = 0x5d7278, WHITE = 0xf6f4ee, GROUND = 0xd6d0c4, ACCENT = 0x0fa3b1;

  // Is this point of the plan in that room?
  function inRoom(room, x, z) {
    const [x0, z0, x1, z1] = room.box, c = room.cut;
    if (x < x0 || x > x1 || z < z0 || z > z1) return false;
    return !c || !((c.corner[1] === 'e' ? x > x1 - c.w : x < x0 + c.w) && (c.corner[0] === 's' ? z > z1 - c.l : z < z0 + c.l));
  }

  // Collects flat faces into one mesh, so a whole home of walls is drawn in one go
  function bricks() {
    const at = [], normal = [], color = [], index = [], shades = new Map();
    const shade = hex => { if (!shades.has(hex)) shades.set(hex, new THREE.Color(hex).convertSRGBToLinear()); return shades.get(hex); };
    // Four corners against the clock, seen from the side that shows
    function face(points, hex) {
      const n = at.length / 3, [a, b, c] = points, u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]);
      const up = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...up) || 1, s = shade(hex);
      points.forEach(p => { at.push(...p); normal.push(up[0] / len, up[1] / len, up[2] / len); color.push(s.r, s.g, s.b); });
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    // paint: a colour, or a function (x, z) that gives the colour of the side facing that point
    function block([x0, z0, x1, z1], y0, y1, paint, top = paint, breaks = [[], []]) {
      if (y1 - y0 < 0.002) return;
      const parts = (a, b, cuts, probe) => {
        if (typeof paint !== 'function') return [[a, b, paint]];
        const ends = [a, ...cuts.filter(v => v > a + 0.01 && v < b - 0.01).sort((p, q) => p - q), b], out = [];
        for (let i = 1; i < ends.length; i++) { const c = probe((ends[i - 1] + ends[i]) / 2), last = out[out.length - 1]; if (last && last[2] === c) last[1] = ends[i]; else out.push([ends[i - 1], ends[i], c]); }
        return out;
      };
      parts(x0, x1, breaks[0], x => paint(x, z1 + 0.06)).forEach(([a, b, c]) => face([[a, y0, z1], [b, y0, z1], [b, y1, z1], [a, y1, z1]], c));
      parts(x0, x1, breaks[0], x => paint(x, z0 - 0.06)).forEach(([a, b, c]) => face([[b, y0, z0], [a, y0, z0], [a, y1, z0], [b, y1, z0]], c));
      parts(z0, z1, breaks[1], z => paint(x1 + 0.06, z)).forEach(([a, b, c]) => face([[x1, y0, b], [x1, y0, a], [x1, y1, a], [x1, y1, b]], c));
      parts(z0, z1, breaks[1], z => paint(x0 - 0.06, z)).forEach(([a, b, c]) => face([[x0, y0, a], [x0, y0, b], [x0, y1, b], [x0, y1, a]], c));
      const cap = typeof top === 'function' ? OUTSIDE : top;
      face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], cap);
      if (y0 > 0.01) face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], typeof paint === 'function' ? OUTSIDE : paint);
    }
    // An upright board from one point to another, such as an open door
    function board([ax, az], [bx, bz], thick, y0, y1, hex) {
      const len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len * thick / 2, nz = (bx - ax) / len * thick / 2;
      const c = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
      for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], hex); }
      face(c.map(([x, z]) => [x, y1, z]), hex);
    }
    function mesh(material) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normal), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(color), 3));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
      const m = new THREE.Mesh(g, material);
      m.castShadow = m.receiveShadow = !material.transparent;
      own.push(g, material);
      return m;
    }
    return { block, board, mesh, get empty() { return !index.length; } };
  }

  // The ground under the home: everything the walls enclose, as a few rectangles
  function groundOf(plan, barriers) {
    const [W, L] = plan.size, s = Math.max(0.05, Math.max(W, L) / 300), nx = Math.ceil(W / s) + 2, nz = Math.ceil(L / s) + 2, grid = new Uint8Array(nx * nz);
    const each = ([x0, z0, x1, z1], grow, fn) => {
      for (let j = Math.max(1, Math.floor((z0 - grow) / s) + 1); j <= Math.min(nz - 2, Math.ceil((z1 + grow) / s)); j++) for (let i = Math.max(1, Math.floor((x0 - grow) / s) + 1); i <= Math.min(nx - 2, Math.ceil((x1 + grow) / s)); i++) fn(j * nx + i, (i - 0.5) * s, (j - 0.5) * s);
    };
    barriers.forEach(b => each(b, 0.02, k => { grid[k] = 1; }));
    const todo = [0];
    grid[0] = 2;
    while (todo.length) { const k = todo.pop(), i = k % nx; [i > 0 && k - 1, i < nx - 1 && k + 1, k - nx, k + nx].forEach(n => { if (n !== false && n >= 0 && n < grid.length && !grid[n]) { grid[n] = 2; todo.push(n); } }); }
    plan.rooms.forEach(r => each(r.box, 0, (k, x, z) => { if (grid[k] === 2 && inRoom(r, x, z)) grid[k] = 0; })); // also where a wall is missing
    const done = [];
    let running = new Map();
    for (let j = 1; j < nz; j++) {
      const row = new Map();
      for (let i = 1, from = 0; i < nx; i++) {
        const inside = j < nz - 1 && i < nx - 1 && grid[j * nx + i] !== 2;
        if (inside && !from) from = i;
        if (!inside && from) { const key = `${from}:${i}`; row.set(key, running.get(key) || [(from - 1) * s, (j - 1) * s, (i - 1) * s, 0]); from = 0; }
      }
      running.forEach((r, key) => { if (!row.has(key)) done.push([r[0], r[1], r[2], (j - 1) * s]); });
      running = row;
    }
    return done;
  }

  function buildHouse() {
    const { plan } = shown.home, H = plan.height, top = cutLow ? CUT : H, walls = solidWalls(plan), stone = bricks(), panes = bricks(), paints = new Map(shown.facts.rooms.map(r => [r.room.id, r.state.room.wallColor]));
    const bySize = [...plan.rooms].sort((a, b) => a.area - b.area), breaks = [0, 1].map(i => plan.rooms.flatMap(r => [r.box[i], r.box[i + 2], ...(r.cut ? [(i ? r.cut.corner[0] === 's' : r.cut.corner[1] === 'e') ? r.box[i + 2] - (i ? r.cut.l : r.cut.w) : r.box[i] + (i ? r.cut.l : r.cut.w)] : [])]));
    const paint = (x, z) => { const r = bySize.find(o => inRoom(o, x, z)); return r ? paints.get(r.id) : OUTSIDE; };
    const wall = (rect, y0, y1) => stone.block(rect, y0, Math.min(y1, top), paint, y1 >= top ? CAP : OUTSIDE, breaks);
    groundOf(plan, [...walls, ...plan.openings.map(o => o.rect)]).forEach(r => stone.block(r, -0.14, -0.004, GROUND));
    walls.forEach(w => wall(w, 0, H));

    plan.openings.forEach((o, i) => {
      const r = o.rect, flat = r[2] - r[0] >= r[3] - r[1], [a0, a1, c0, c1] = flat ? [r[0], r[2], r[1], r[3]] : [r[1], r[3], r[0], r[2]], wide = a1 - a0, mid = (c0 + c1) / 2;
      const piece = (from, to, thick, y0, y1, hex, into = stone) => into.block(flat ? [from, mid - thick / 2, to, mid + thick / 2] : [mid - thick / 2, from, mid + thick / 2, to], y0, Math.min(y1, top), hex);
      const pane = (y0, y1, n) => { // glass with n parts in a white frame
        piece(a0, a1, 0.016, y0, y1, 0xbfe0ea, panes);
        for (let k = 0; k <= n; k++) { const x = clamp(a0 + wide * k / n, a0 + 0.025, a1 - 0.025); piece(x - 0.025, x + 0.025, 0.07, y0, y1, WHITE); }
        [y0, y1 - 0.05].forEach(y => { if (y < top) piece(a0, a1, 0.07, y, y + 0.05, WHITE); });
      };
      if (o.type === 'open') { if (wide < 1.6) wall(r, HEAD, H); return; }
      wall(r, HEAD, H);
      if (o.type === 'window') { const sill = wide < 1 ? 1.4 : SILL; wall(r, 0, sill); pane(sill, HEAD, Math.max(1, Math.round(wide / 0.7))); return; }
      if (wide > 1.5 && walk) { [[a0, a0 + 0.06], [a1 - 0.06, a1]].forEach(([p, q]) => piece(p, q, c1 - c0 + 0.03, 0, HEAD, WHITE)); return; } // pushed open
      if (wide > 1.5) { pane(0.01, HEAD, Math.max(2, Math.round(wide / 0.9))); return; } // too wide for a leaf: sliding glass
      [[a0, a0 + 0.045], [a1 - 0.045, a1]].forEach(([p, q]) => piece(p, q, c1 - c0 + 0.03, 0, HEAD, WHITE));
      const made = shown.facts.rooms.flatMap(f => f.state.items).find(it => it.id === `open${i}`), hex = made && made.c !== undefined ? made.c : 0x9a6b43;
      if (!o.leaf && !walk) { piece(a0 + 0.045, a1 - 0.045, 0.045, 0.01, HEAD, hex); return; }
      // While somebody walks here every door stands open, also one the plan shows without its leaf
      const swung = () => { const p = side => (flat ? [(a0 + a1) / 2, mid + side * 0.5] : [mid + side * 0.5, (a0 + a1) / 2]), into = [1, -1].find(side => bySize.some(q => inRoom(q, ...p(side)))) || 1; return flat ? [a0, mid + into * wide] : [mid + into * wide, a0]; };
      const [tx, tz] = o.leaf || swung(), along = flat ? tx : tz, out = (flat ? tz : tx) - mid, hinge = Math.abs(along - a0) < Math.abs(along - a1) ? a0 + 0.06 : a1 - 0.06, at = (p, c) => (flat ? [p, c] : [c, p]);
      const far = Math.hypot(along - hinge, out) || 1, k = (wide - 0.1) / far; // as long as the opening, whatever the drawing says
      stone.board(at(hinge, mid), at(hinge + (along - hinge) * k, mid + out * k), 0.045, 0.01, Math.min(HEAD, top), hex);
    });

    // Walls the user put up in a room
    shown.facts.rooms.forEach(({ room, state }) => {
      const [cx, cz] = middle(room.box);
      state.innerWalls.filter(w => !FROM_PLAN.test(w.id)).forEach(w => {
        swapIn(state, () => innerWallPieces(w)).forEach(p => wall([cx + p.x - p.w / 2, cz + p.z - p.d / 2, cx + p.x + p.w / 2, cz + p.z + p.d / 2], 0, H));
      });
    });
    world.add(stone.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
    if (walk) { // a ceiling that lets the sun through, so the rooms stay bright
      const over = bricks();
      groundOf(plan, [...walls, ...plan.openings.map(o => o.rect)]).forEach(r => over.block(r, H, H + 0.1, WHITE));
      if (!over.empty) world.add(Object.assign(over.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, emissive: 0xffffff, emissiveIntensity: 0.12 })), { castShadow: false }));
    }
    if (!panes.empty) world.add(panes.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, transparent: true, opacity: 0.4, depthWrite: false })));
  }

  // The room as the plan has it: a design made bigger must not reach through the walls
  function placeOf(room, state) {
    const place = { ...state.room, width: cm(room.box[2] - room.box[0]), length: cm(room.box[3] - room.box[1]) };
    place.notch = cleanNotch(place, room.cut);
    return place;
  }

  function buildRoom({ room, state }, rank) {
    const [cx, cz] = middle(room.box), group = new THREE.Group(), shape = { width: room.box[2] - room.box[0], length: room.box[3] - room.box[1], notch: room.cut }, y = 0.002 + rank * 0.0025;
    const plane = floorPlane(shape), floor = new THREE.Mesh(plane, floorMaterial(state.room.floorStyle, shape.width, shape.length, false));
    const tint = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.38, depthWrite: false }));
    [floor, tint].forEach(m => { m.rotation.x = -Math.PI / 2; });
    floor.position.y = y;
    floor.receiveShadow = true;
    tint.position.y = 0.03;
    tint.visible = false;
    tint.raycast = () => {};
    group.position.set(cx, 0, cz);
    group.userData.room = room.id;
    group.add(floor, tint);
    own.push(plane, floor.material, tint.material);

    const place = placeOf(room, state);
    swapIn({ ...state, room: place }, () => state.items.forEach(it => {
      if (FROM_PLAN.test(it.id)) return; // those are in the walls of the home
      const def = itemDef(it), high = def.mount === 'ceiling' || (def.mount === 'wall' && it.y > CUT - 0.25), node = new THREE.Group(), here = fitInside({ ...it }, place);
      if (cutLow && high) return;
      const file = it.t === 'file' ? Assets.get(it.asset) : null;
      if (it.t !== 'file') node.add(Furniture.model(it));
      else if (file) node.add(file.clone());
      else {
        const g = new THREE.BoxGeometry(0.8, 0.8, 0.8).translate(0, 0.4, 0), m = new THREE.MeshStandardMaterial({ color: 0xc7d2d4 });
        missing.push(it.asset);
        own.push(g, m);
        node.add(new THREE.Mesh(g, m));
      }
      if (!def.mount && !def.flat) { const [w, d] = it.t === 'file' ? def.size : Furniture.sizeOf(it); node.add(contactShadow(w, d)); }
      placeNode(node, here);
      if (!def.mount) node.position.y += y; // a thing on a stage stands on it
      group.add(node);
    }));
    world.add(group);
    return { id: room.id, group, tint };
  }

  // Shared things (furniture, the user's 3D files, floor photos) are only taken out of the
  // scene, never disposed: the room editor uses the same ones.
  function build() {
    const oldWorld = world, old = own, [W, L] = shown.home.plan.size, reach = Math.hypot(W, L) / 2 + 1.5;
    own = []; missing = [];
    world = new THREE.Group();
    world.position.set(-W / 2, 0, -L / 2);
    buildHouse();
    const ranks = [...shown.facts.rooms].sort((a, b) => b.room.area - a.room.area); // a room inside another lies on top
    shown.rooms = shown.facts.rooms.map(r => buildRoom(r, ranks.indexOf(r)));
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(reach * 6, reach * 6), new THREE.ShadowMaterial({ opacity: 0.16 }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(W / 2, -0.142, L / 2);
    lawn.receiveShadow = true;
    own.push(lawn.geometry, lawn.material);
    world.add(lawn);
    stage.add(world);
    finalizeMaterials(world, THEME_ENV_INTENSITY.daylight);
    if (oldWorld) stage.remove(oldWorld);
    old.forEach(o => o.dispose()); // after the new ones exist, so shaders in use are kept

    sun.position.set(-0.45, 1, 0.55).multiplyScalar(reach * 1.6);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: reach * 5 });
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    if (walk) walk.blocks = walkSolids();
    point(hot);
    invalidate();
  }

  function openStage() {
    stage = new THREE.Scene();
    stage.background = new THREE.Color(LIGHTING.daylight[5]).convertSRGBToLinear();
    stage.environment = scene.environment;
    const [ambient, power, light, strength] = LIGHTING.daylight;
    sun = new THREE.DirectionalLight(light, strength * 1.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    stage.add(new THREE.AmbientLight(ambient, power * 1.35), sun, sun.target);
    eye = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.2, 500);
    orbit = new THREE.OrbitControls(eye, ui.layer);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.07;
    orbit.maxPolarAngle = Math.PI / 2 - 0.03;
    orbit.minDistance = 1.5;
    orbit.addEventListener('start', () => { turned = true; markView(null); });
    orbit.addEventListener('change', invalidate); // the wheel moves the eye at once, so frame() sees no movement
  }

  function closeStage() {
    orbit.dispose();
    own.forEach(o => o.dispose());
    if (sun.shadow.map) sun.shadow.map.dispose();
    stage = eye = orbit = sun = world = null;
    own = []; missing = [];
  }

  // ---------------------------------------------------------------- the view
  const VIEWS = { corner: [[0.55, 1.05, 0.95], 36], above: [[0, 1.5, 0.62], 36], plan: [[0, 1, 0.0005], 16] };

  // What the panels leave free of the window, as [left, top, width, height]
  function freeArea() {
    const p = ui.panel.getBoundingClientRect(), b = ui.bar.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, sheet = p.width > W * 0.8, top = b.bottom || 0;
    return sheet ? [0, top, W, Math.max(80, p.top - top)] : [0, top, Math.max(200, p.left), H - top];
  }

  // The picture is shifted so that the home is in the middle of the free part
  function aimLens() {
    const W = window.innerWidth, H = window.innerHeight, [x, y, w, h] = freeArea();
    eye.aspect = W / H;
    eye.setViewOffset(W, H, W / 2 - (x + w / 2), H / 2 - (y + h / 2), W, H); // also updates the lens
  }

  // Far enough back that the whole home is in the free part
  function look(id) {
    viewId = id;
    turned = false;
    const [dir, fov] = VIEWS[id], [W, L] = shown.home.plan.size, top = cutLow ? CUT : shown.home.plan.height, [, , w, h] = freeArea(), way = new THREE.Vector3(...dir).normalize();
    const corners = [-1, 1].flatMap(x => [-1, 1].flatMap(z => [0, top].map(y => new THREE.Vector3(x * W / 2, y, z * L / 2)))), slope = Math.tan(fov * Math.PI / 360), p = new THREE.Vector3();
    const wide = slope * w / window.innerHeight * 0.92, tall = slope * h / window.innerHeight * 0.92;
    eye.fov = fov;
    let lo = 1, hi = 3000;
    for (let i = 0; i < 40; i++) {
      const d = (lo + hi) / 2;
      eye.position.copy(way).multiplyScalar(d);
      eye.lookAt(0, 0, 0);
      eye.updateMatrixWorld();
      const sees = corners.every(c => { p.copy(c).applyMatrix4(eye.matrixWorldInverse); return p.z < -0.5 && Math.abs(p.x) < -p.z * wide && Math.abs(p.y) < -p.z * tall; });
      if (sees) hi = d; else lo = d;
    }
    eye.near = Math.max(0.1, hi / 400);
    eye.far = hi * 6 + 100;
    orbit.enableDamping = false; orbit.update(); // spend what is left of the last turn
    orbit.target.set(0, 0, 0);
    eye.position.copy(way).multiplyScalar(hi);
    orbit.maxDistance = hi * 2.5;
    orbit.update();
    orbit.enableDamping = true;
    aimLens();
    markView(id);
    invalidate();
  }
  const markView = id => ui.views.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === id; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });

  function setCut(low) {
    cutLow = low;
    ui.bar.querySelectorAll('[data-cut]').forEach(b => { const on = (b.dataset.cut === 'low') === low; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    if (shown) build();
  }

  // --------------------------------------------------- pointing at a room
  const ray = new THREE.Raycaster();
  function roomUnder(x, y) {
    eye.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(x / window.innerWidth * 2 - 1, 1 - y / window.innerHeight * 2), eye);
    const hit = ray.intersectObjects(shown.rooms.map(r => r.group), true)[0];
    let node = hit && hit.object;
    while (node && !node.userData.room) node = node.parent;
    return node ? node.userData.room : null;
  }

  // Tints one room, or none, and shows its name
  function point(id) {
    if (!shown) return;
    hot = id;
    let name = '';
    shown.rooms.forEach((r, i) => { r.tint.visible = r.id === id; if (r.id === id) ({ name } = shown.facts.rooms[i].room); });
    ui.tag.textContent = name;
    ui.tag.classList.toggle('hidden', !name);
    ui.list.querySelectorAll('[data-room]').forEach(n => n.classList.toggle('active', n.dataset.room === id));
    ui.layer.style.cursor = name ? 'pointer' : '';
    invalidate();
  }

  function placeTag() {
    const f = hot && shown.facts.rooms.find(r => r.room.id === hot);
    if (!f) return;
    const [W, L] = shown.home.plan.size, [x, z] = f.room.at, p = new THREE.Vector3(x - W / 2, 0.9, z - L / 2).project(eye), half = ui.tag.offsetWidth / 2 + 6, [left, top, w, h] = freeArea();
    ui.tag.style.left = `${clamp((p.x + 1) / 2 * window.innerWidth, left + half, Math.max(left + half, left + w - half))}px`;
    ui.tag.style.top = `${clamp((1 - p.y) / 2 * window.innerHeight, top + 24, top + h - 24)}px`;
  }

  // One finger or button that goes down and up without moving is a press on a room.
  // Anything else has turned, moved or zoomed the view.
  let press = null, over = null, checked = 0;
  const fingers = new Set();
  function onDown(e) {
    fingers.add(e.pointerId);
    press = fingers.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    over = null;
  }
  function onMove(e) {
    if (!shown) return;
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press = null;
    if (e.pointerType === 'mouse' && !e.buttons && e.target === ui.layer) over = [e.clientX, e.clientY];
  }
  function onUp(e) {
    const here = press;
    fingers.delete(e.pointerId);
    press = null;
    if (!shown || !here || e.type !== 'pointerup' || e.target !== ui.layer) return;
    const id = roomUnder(here.x, here.y);
    if (id) enter(id);
  }

  function frame(sec) {
    if (!shown) return false;
    if (walk) { if (performance.now() - checked > 2000) { checked = performance.now(); if (isStale()) refresh(); } return walk ? walkOn(sec) : true; }
    if (over) { const id = roomUnder(...over); over = null; if (id !== hot) point(id); }
    const moved = orbit.update();
    placeTag();
    if (performance.now() - checked > 2000) { checked = performance.now(); if (isStale()) refresh(); }
    return moved;
  }

  // ==========================================================================
  // WALKING THROUGH THE HOME at eye level, by the rules of walk.js: walkMove stops at
  // walls, windows and furniture and slides along them. Doorways are gaps in the walls.
  // ==========================================================================
  const STEPS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }, TURNS = { KeyQ: 1, KeyE: -1 };
  const WALL_GAP = 0.2, AROUND = 3; // how near the eye comes to a wall; metres of ground around the home, half on each side
  let walk = null; // { at, yaw, pitch, vx, vz, blocks, held, stick, fast, fingers, padFinger, before } while walking

  // walk.js asks sceneState how big the place is: here that is the whole plan
  const onGrounds = (home, fn) => swapIn({ ...sceneState, roomType: 'custom', room: { ...sceneState.room, width: home.plan.size[0] + AROUND, length: home.plan.size[1] + AROUND, height: home.plan.height, notch: null }, innerWalls: [], items: [] }, fn);

  // What cannot be walked through, measured from the middle of the home
  function walkSolids({ home, facts } = shown) {
    const [W, L] = home.plan.size, wall = ([x0, z0, x1, z1]) => ({ x: (x0 + x1 - W) / 2, z: (z0 + z1 - L) / 2, w: x1 - x0, d: z1 - z0, gap: WALL_GAP });
    const out = [...solidWalls(home.plan), ...home.plan.openings.filter(o => o.type === 'window').map(o => o.rect)].map(wall);
    facts.rooms.forEach(({ room, state }) => {
      const [cx, cz] = middle(room.box), place = placeOf(room, state);
      swapIn({ ...state, room: place }, () => {
        state.innerWalls.filter(w => !FROM_PLAN.test(w.id)).flatMap(innerWallPieces).forEach(p => out.push({ x: cx + p.x - W / 2, z: cz + p.z - L / 2, w: p.w, d: p.d, gap: WALL_GAP }));
        state.items.filter(it => layer(it) === 'floor').forEach(it => { const at = fitInside({ ...it }, place), [w, d] = itemDef(it).size; out.push({ x: cx + at.x - W / 2, z: cz + at.z - L / 2, w, d, r: it.r, gap: WALK.body }); });
      });
    });
    return out;
  }
  const roomAt = (home, { x, z }) => [...home.plan.rooms].sort((a, b) => a.area - b.area).find(r => inRoom(r, x + home.plan.size[0] / 2, z + home.plan.size[1] / 2)) || null;

  // Just inside the front door, looking in; without one, in the middle of the largest room
  function walkFrom(home, blocks) {
    const { plan } = home, [W, L] = plan.size, free = (x, z) => !!roomAt(home, { x, z }) && !blocks.some(o => walkPush(x, z, o));
    const ways = plan.openings.filter(o => o.type !== 'window').flatMap(({ rect: r }) => {
      const flat = r[2] - r[0] >= r[3] - r[1], [x, z] = middle(r), far = (flat ? r[3] - r[1] : r[2] - r[0]) / 2, at = (side, d) => ({ x: x - W / 2 + (flat ? 0 : side * (far + d)), z: z - L / 2 + (flat ? side * (far + d) : 0) });
      const side = [1, -1].find(v => roomAt(home, at(v, 0.3)) && !roomAt(home, at(-v, 0.3)));
      if (!side) return [];
      const room = roomAt(home, at(side, 0.3)), wide = flat ? r[2] - r[0] : r[3] - r[1];
      return [{ ...at(side, 0.7), yaw: flat ? (side > 0 ? Math.PI : 0) : -side * Math.PI / 2, cost: (['living', 'event'].includes(room.type) ? 0 : room.type === 'bath' || OUTDOOR.test(room.name) ? 9 : 4) - Math.min(wide, 3) }];
    }).sort((a, b) => a.cost - b.cost);
    const big = [...plan.rooms].sort((a, b) => b.area - a.area)[0], from = ways[0] && ways[0].cost < 6 ? ways[0] : { x: big.at[0] - W / 2, z: big.at[1] - L / 2, yaw: 0 };
    let spot = null;
    for (let r = 0; r < Math.hypot(W, L) && !spot; r += 0.2) for (let i = 0, n = Math.max(1, Math.round(r * 20)); i < n && !spot; i++) {
      const x = from.x + Math.cos(i / n * 2 * Math.PI) * r, z = from.z + Math.sin(i / n * 2 * Math.PI) * r;
      if (free(x, z)) spot = { x, z };
    }
    spot = spot || { x: from.x, z: from.z };
    // With a wall right in front, look where there is the most to see
    const walls = blocks.filter(o => o.gap === WALL_GAP), clear = a => { let d = 0; while (d < 8 && !walls.some(o => walkPush(spot.x - Math.sin(a) * d, spot.z - Math.cos(a) * d, o))) d += 0.2; return d; };
    const yaw = clear(from.yaw) >= 2 ? from.yaw : Array.from({ length: 16 }, (_, i) => i * Math.PI / 8).reduce((best, a) => (clear(a) > clear(best) + 0.1 ? a : best), from.yaw);
    return { ...spot, yaw };
  }

  function walkAim() {
    eye.position.set(walk.at.x, Math.min(WALK.eye, shown.home.plan.height - 0.3), walk.at.z);
    eye.quaternion.setFromEuler(new THREE.Euler(walk.pitch, walk.yaw, 0, 'YXZ'));
    const room = roomAt(shown.home, walk.at), name = room ? room.name : 'Outside';
    if (ui.walkRoom.textContent !== name) ui.walkRoom.textContent = name;
    invalidate();
  }
  function walkLens() {
    eye.aspect = window.innerWidth / window.innerHeight;
    eye.fov = eye.aspect < 0.9 ? 78 : 65; // as in walk.js
    eye.near = 0.05;
    eye.far = 300;
    eye.clearViewOffset(); // also updates the lens
    invalidate();
  }
  function walkRest() { if (!walk) return; walk.held.clear(); walk.fingers.clear(); Object.assign(walk, { fast: false, stick: [0, 0], padFinger: null }); ui.knob.style.transform = ''; }

  function startWalk() {
    if (!shown || walk) return;
    point(null);
    walk = { ...{ at: null, yaw: 0, pitch: -0.06, vx: 0, vz: 0, blocks: [], held: new Set(), fingers: new Map(), stick: [0, 0], fast: false, padFinger: null }, before: { low: cutLow, turned, p: eye.position.clone(), t: orbit.target.clone() } };
    const { x, z, yaw } = walkFrom(shown.home, walkSolids());
    Object.assign(walk, { at: { x, z }, yaw });
    orbit.enabled = false;
    cutLow = false; // whole walls
    build();
    ui.box.classList.add('walking');
    ui.walk.classList.remove('hidden');
    ui.walkBar.focus({ preventScroll: true });
    walkLens();
    walkAim();
  }
  function stopWalk() {
    if (!walk) return;
    const { before } = walk;
    walkRest();
    walk = null;
    orbit.enabled = true;
    cutLow = before.low;
    ui.box.classList.remove('walking');
    ui.walk.classList.add('hidden');
    build();
    look(viewId);
    if (before.turned) { eye.position.copy(before.p); orbit.target.copy(before.t); orbit.update(); turned = true; markView(null); }
    ui.walkButton.focus({ preventScroll: true });
  }

  // The same easing and speeds as in a single room
  function walkOn(sec) {
    let [right, ahead] = walk.stick, turn = 0;
    walk.held.forEach(k => { if (STEPS[k]) { right += STEPS[k][0]; ahead += STEPS[k][1]; } else turn += TURNS[k]; });
    const size = Math.hypot(right, ahead), speed = (walk.fast ? WALK.fast : WALK.speed) / Math.max(1, size), s = Math.sin(walk.yaw), c = Math.cos(walk.yaw), ease = 1 - Math.exp(-sec * 10);
    walk.vx += ((right * c - ahead * s) * speed - walk.vx) * ease;
    walk.vz += ((-right * s - ahead * c) * speed - walk.vz) * ease;
    if (!size && Math.hypot(walk.vx, walk.vz) < 0.02) walk.vx = walk.vz = 0;
    if (!walk.vx && !walk.vz && !turn) return false;
    walk.yaw += turn * WALK.turn * sec;
    const to = onGrounds(shown.home, () => walkMove(walk.at, walk.vx * sec, walk.vz * sec, walk.blocks)), moved = Math.hypot(to.x - walk.at.x, to.z - walk.at.z) > 1e-5;
    walk.at = to;
    if (!moved && !turn) return false;
    walkAim();
    return true;
  }

  function walkKey(e) {
    const down = e.type === 'keydown';
    walk.fast = e.shiftKey;
    if (down && e.key === 'Escape') { e.preventDefault(); stopWalk(); return; }
    if (!STEPS[e.code] && !TURNS[e.code]) return; // Tab, Enter and Space keep their usual meaning
    if (!down) { walk.held.delete(e.code); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    walk.held.add(e.code);
  }
  function walkStick(e) {
    const r = ui.pad.getBoundingClientRect(), reach = r.width / 2 - 24, x = (e.clientX - r.left - r.width / 2) / reach, y = (e.clientY - r.top - r.height / 2) / reach, far = Math.max(1, Math.hypot(x, y));
    ui.knob.style.transform = `translate(${x / far * reach}px, ${y / far * reach}px)`;
    walk.stick = Math.hypot(x, y) < 0.15 ? [0, 0] : [x / far, -y / far];
  }
  function walkDown(e) {
    if (!walk || e.target.closest('.walk-bar')) return;
    e.preventDefault();
    store(() => ui.walk.setPointerCapture(e.pointerId));
    ui.walk.classList.toggle('touch', e.pointerType === 'touch');
    if (walk.padFinger === null && ui.pad.contains(e.target)) { walk.padFinger = e.pointerId; walkStick(e); } else walk.fingers.set(e.pointerId, [e.clientX, e.clientY]);
  }
  function walkDrag(e) {
    if (!walk) return;
    if (e.pointerId === walk.padFinger) { walkStick(e); return; }
    const last = walk.fingers.get(e.pointerId), k = e.pointerType === 'touch' ? 0.005 : 0.003;
    if (!last) return;
    walk.yaw += (e.clientX - last[0]) * k;
    walk.pitch = clamp(walk.pitch + (e.clientY - last[1]) * k, -WALK.maxPitch, WALK.maxPitch);
    walk.fingers.set(e.pointerId, [e.clientX, e.clientY]);
    walkAim();
  }
  function walkUp(e) {
    if (!walk) return;
    walk.fingers.delete(e.pointerId);
    if (e.pointerId === walk.padFinger) { walk.padFinger = null; walk.stick = [0, 0]; ui.knob.style.transform = ''; }
  }

  // ==========================================================================
  // ON SCREEN
  // ==========================================================================
  let ui = null, back = null;

  // The saved texts this picture was made from. Another tab or the account may change them
  // at any time, and a 3D file may finish loading.
  const markOf = home => store(() => JSON.stringify([home.id, ...Object.values(home.rooms).map(d => SAVE_KEY + d)].map((k, i) => { const v = localStorage.getItem(i ? k : KEY + k); return v === null && i ? whyGone(k.slice(SAVE_KEY.length)) : v; })), '');
  const isStale = () => markOf(shown.home) !== shown.mark || missing.some(a => Assets.get(a));

  function load(home) {
    const docs = withRooms(home);
    return { home, docs, facts: facts(home, docs), mark: markOf(home), rooms: [] };
  }

  function refresh() {
    if (!shown) return;
    const home = read(shown.home.id);
    if (!home) { leave(); syncLink(); showGlobalToast('Home closed', 'It was deleted in another tab or on another device.'); return; }
    shown = load(home);
    build();
    fillPanel();
  }

  const remember = id => { store(() => sessionStorage.setItem(OPEN_KEY, id)); store(() => localStorage.setItem(OPEN_KEY, id)); };
  // This tab's own answer counts; a new tab goes by the last one
  const remembered = () => { const mine = store(() => sessionStorage.getItem(OPEN_KEY), null); return mine === null ? store(() => localStorage.getItem(OPEN_KEY), null) : mine; };

  function open(id) {
    const home = read(id);
    if (!home) { showGlobalToast('Could not open the home', 'It was deleted, or its data is damaged.'); return false; }
    Walk.exit();
    selectItem(null);
    openDrawer(null);
    if (designId) saveNow(); // the half second of work that is not saved yet
    if ($('designs-modal').open) $('designs-modal').close();
    const again = !!shown && shown.home.id === id;
    const next = load(home); // first, so nothing on screen changes if this fails
    if (!shown) openStage();
    shown = next;
    shown.under = designId;
    hot = null;
    document.body.classList.add('at-home');
    ui.box.classList.remove('hidden');
    stopWalk();
    fillPanel();
    build();
    look(again ? viewId : 'corner');
    remember(id);
    if (!again) ui.panel.focus({ preventScroll: true });
    return true;
  }

  // Back to the ordinary editor, which still has its design
  function leave() {
    if (!shown) return;
    if (walk) { cutLow = walk.before.low; walkRest(); walk = null; ui.box.classList.remove('walking'); ui.walk.classList.add('hidden'); }
    closeStage();
    document.querySelectorAll('.home-json').forEach(d => d.close());
    shown = null;
    press = over = hot = null;
    fingers.clear();
    document.body.classList.remove('at-home');
    ui.box.classList.add('hidden');
    remember('-');
    _suppressPick = Date.now(); // the press that opened a room must not also pick something in it
    finalizeMaterials(); // furniture is shared, and the room may have other light
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }

  function enter(roomId) {
    const r = shown.facts.rooms.find(f => f.room.id === roomId);
    if (r.gone) { showGlobalToast(r.gone, 'You can make this room again from the list of rooms.'); return; }
    if (news.id === shown.home.id) news.notes.delete(roomId);
    const doc = readDoc(r.doc.id) || r.doc;
    leave();
    if (doc.id !== designId) tryOpen(doc);
    syncLink();
    if (!back.classList.contains('hidden')) back.focus({ preventScroll: true });
  }

  const link = () => { const home = designHome && read(designHome.id); return home && home.rooms[designHome.room] === designId ? { id: home.id, name: home.name } : null; };
  const goBack = () => { const l = link(); return l ? open(l.id) : false; };
  function syncLink() {
    const l = link();
    back.classList.toggle('hidden', !l);
    if (!l) return;
    back.title = `Back to ${l.name}`;
    back.setAttribute('aria-label', back.title);
    back.lastChild.textContent = l.name;
  }

  // ------------------------------------------------------------------ panel
  const sizeText = (w, l) => `${lengthIn(w)} × ${lengthIn(l)} ${lengthUnit}`;
  const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
  function fillPanel() {
    const { home, facts: { rooms, total } } = shown, had = ui.list.contains(document.activeElement) && document.activeElement.closest('[data-room]').dataset.room;
    if (document.activeElement !== ui.name) ui.name.value = home.name;
    ui.facts.replaceChildren(...[['Size', sizeText(...home.plan.size)], ['Total area', showArea(total.area)], ['Rooms', rooms.length], ...(home.plan.venue ? [['Guests', home.plan.venue.guests]] : []), ['Seats', total.seats], ['Items', total.items], ['Total cost', formatPrice(total.usd, total.currency)]]
      .flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: String(v) })]));
    const { venue, slanted } = home.plan, few = venue && total.seats < venue.guests;
    ui.notes.replaceChildren(...[few && `There are seats for ${total.seats} of ${venue.guests} guests.`, slanted && (slanted.length === 1 ? '1 slanted wall of the plan is not built here.' : `${slanted.length} slanted walls of the plan are not built here.`)].filter(Boolean).map(text => el('p', { className: 'note over', text })));
    ui.list.replaceChildren(...rooms.map(r => {
      const { id, name } = r.room;
      let says = (news.id === home.id && news.notes.get(id)) || [];
      if (r.gone) says = [...says, ...(home.rooms[id] && Account.has(home.rooms[id]) ? ['It is in your account and comes with the next update.'] : [])];
      const note = r.resized ? `Its size was changed. In the plan it is ${sizeText(...r.planned)}.` : r.reshaped ? 'Its shape was changed. This picture shows the plan.' : '';
      return el('div', { className: 'home-room', 'data-room': id, on: { pointerenter: () => point(id), pointerleave: () => point(null), focusin: () => point(id), focusout: () => point(null) } },
        el('div', { className: 'home-room-main' }, el('strong', { text: name, 'data-no-translate': '' }),
          el('span', { className: 'note', text: `${sizeText(r.width, r.length)}, ${showArea(r.area)}` }),
          r.gone ? el('span', { className: 'note over', text: r.gone }) : el('span', { className: 'note', text: `${many(r.items, 'item', 'items')}, ${many(r.seats, 'seat', 'seats')}, ${formatPrice(r.usd, r.currency)}` }),
          note ? el('span', { className: 'note over', text: note }) : null, ...says.map(t => el('span', { className: 'note', text: t }))),
        r.gone ? el('button', { className: 'btn btn-outline', type: 'button', text: 'Make again', 'aria-label': `Make ${name} again`, on: { click: () => { remake(home.id, id); refresh(); } } }) : el('button', { className: 'btn btn-outline', type: 'button', text: 'Open', 'aria-label': `Open ${name}`, on: { click: () => enter(id) } }));
    }));
    const row = had && [...ui.list.children].find(n => n.dataset.room === had);
    if (row) row.querySelector('button').focus({ preventScroll: true });
  }

  const fileFor = ext => `${shown.home.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'home'}.${ext}`;
  function savePhoto() {
    const size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(), was = hot, name = fileFor('png'), width = Math.min(2560, renderer.capabilities.maxTextureSize || 2560);
    point(null);
    eye.clearViewOffset(); // the home in the middle of the picture, not beside a panel
    renderer.setPixelRatio(1);
    renderer.setSize(width, Math.round(width * size.y / size.x), false);
    renderer.render(stage, eye);
    const c = el('canvas', { width: renderer.domElement.width, height: renderer.domElement.height });
    c.getContext('2d').drawImage(renderer.domElement, 0, 0);
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.x, size.y);
    aimLens();
    point(was);
    c.toBlob(b => download(b, name));
  }
  function seeData() {
    const text = JSON.stringify(dataOf(shown.home, shown.facts), null, 2), name = fileFor('json'), code = el('pre', { className: 'home-data', tabIndex: 0, 'aria-labelledby': 'home-json-title', 'data-no-translate': '', text }), said = el('span', { className: 'note', role: 'status' });
    const copy = async () => {
      try { await navigator.clipboard.writeText(text); said.textContent = 'Copied'; } catch (e) { getSelection().selectAllChildren(code); said.textContent = 'Press Ctrl+C to copy'; }
    };
    const dialog = el('dialog', { className: 'designs-modal home-json', 'aria-labelledby': 'home-json-title', on: { close: () => dialog.remove(), click: e => { if (e.target === dialog) dialog.close(); }, keydown: e => e.stopPropagation() } },
      el('div', { className: 'drawer-header' }, el('h3', { id: 'home-json-title', text: 'Home data (JSON)' }), el('button', { className: 'btn-close', type: 'button', 'aria-label': 'Close', on: { click: () => dialog.close() } }, icon('close'))),
      el('p', { className: 'note', text: 'The whole home and every room: size, area, items and seats.' }), code,
      el('div', { className: 'home-json-foot' }, said, el('button', { className: 'btn btn-outline', type: 'button', on: { click: copy } }, icon('copy'), 'Copy'),
        el('button', { className: 'btn btn-primary', type: 'button', on: { click: () => download(new Blob([text], { type: 'application/json' }), name) } }, icon('download'), 'Download')));
    document.body.append(dialog);
    dialog.showModal();
  }

  // Homes stand above the designs in the list of designs, and their rooms are not listed twice
  function decorateChooser() {
    const homes = list(), before = $('design-list').closest('section'), linked = new Set(homes.flatMap(h => Object.values(h.rooms))), old = $('home-list');
    if (old) old.remove();
    // The design under a home counts as open there, so its row would only close the list
    const here = shown && document.querySelector('#design-list .item-row.active .item-row-main');
    if (here) here.addEventListener('click', leave);
    document.querySelectorAll('#design-list [data-design]').forEach(row => row.classList.toggle('hidden', linked.has(row.dataset.design)));
    if (!homes.length) return;
    before.before(el('section', { className: 'custom-section', id: 'home-list' }, el('h4', { className: 'section-title', text: 'Your homes and venues' }), el('div', { className: 'item-list' }, ...homes.map(h => {
      const mine = !!shown && shown.home.id === h.id, go = () => { $('designs-modal').close(); if (!mine) open(h.id); };
      return el('div', { className: `item-row${mine ? ' active' : ''}`, 'data-home': h.id },
        el('button', { className: 'item-row-main', type: 'button', on: { click: go } }, el('span', { text: h.name, 'data-no-translate': '' }), el('span', { className: 'note', text: `${many(h.plan.rooms.length, 'room', 'rooms')}, ${mine ? 'open now' : sizeText(...h.plan.size)}` })),
        el('button', { className: 'btn-close', type: 'button', title: 'Delete', 'aria-label': `Delete ${h.name}`, on: { click: () => { if (remove(h.id)) openRoomChooser(); } } }, icon('trash')));
    }))));
    Account.decorate(); // says of each home whether it is in the account
  }

  Hooks.setup.push(() => {
    const chip = (label, data, value, click) => el('button', { className: 'home-chip', type: 'button', text: label, [data]: value, on: { click } });
    const action = (name, label, click, kind = 'btn-outline') => el('button', { className: `btn ${kind}`, type: 'button', on: { click } }, icon(name), label);
    const views = el('div', { className: 'home-views', role: 'group', 'aria-label': 'Camera' }, ...[['corner', 'Corner'], ['above', 'From above'], ['plan', 'Floor plan']].map(([id, label]) => chip(label, 'data-view', id, () => look(id))));
    const cuts = el('div', { className: 'home-views', role: 'group', 'aria-label': 'Walls' }, chip('Cut walls', 'data-cut', 'low', () => setCut(true)), chip('Whole walls', 'data-cut', 'full', () => setCut(false)));
    const name = el('input', { className: 'design-name', maxLength: 40, spellcheck: false, 'aria-label': 'Home name', on: { change: () => { name.value = rename(shown.home.id, name.value) || shown.home.name; refresh(); }, keydown: e => { if (e.key === 'Enter') name.blur(); } } });
    const facts = el('dl', { className: 'scene-facts' }), notes = el('div', { className: 'home-notes' }), rows = el('div', { className: 'home-rooms' });
    const fold = el('button', { className: 'btn-close home-fold', type: 'button', 'aria-expanded': 'true', 'aria-label': 'Show or hide the list', on: { click: () => { const shut = panel.classList.toggle('shut'); fold.setAttribute('aria-expanded', String(!shut)); if (turned) aimLens(); else look(viewId); invalidate(); } } }, icon('chevron'));
    const panel = el('section', { className: 'home-panel panel', 'aria-label': 'Home', tabIndex: -1 },
      el('div', { className: 'home-head' }, el('button', { className: 'btn btn-quiet btn-icon', type: 'button', title: 'Your designs and new rooms', 'aria-label': 'Your designs and new rooms', on: { click: openRoomChooser } }, icon('room')), name, fold),
      el('div', { className: 'home-body' }, facts, notes, el('h4', { className: 'section-title', text: 'Rooms' }), rows,
        el('div', { className: 'home-actions' }, action('sliders', 'Correct the plan', () => PlanScreen.edit(plain(shown.home))), action('image', 'Photo', savePhoto), action('code', 'See the data (JSON)', seeData), action('trash', 'Delete home', () => remove(shown.home.id), 'btn-quiet danger'))));
    const layer = el('div', { className: 'home-layer', role: 'img', 'aria-label': 'The home in 3D. Open a room from the list, or press on it here.', on: { pointerdown: onDown, pointerleave: () => { over = null; if (hot && !panel.contains(document.activeElement)) point(null); }, contextmenu: e => e.preventDefault() } });
    const tag = el('div', { className: 'home-tag hidden', 'data-no-translate': '', 'aria-hidden': 'true' }), walkButton = action('walk', 'Walk inside', startWalk), bar = el('div', { className: 'home-bar panel' }, views, cuts, walkButton);
    const knob = el('span', { className: 'walk-knob' }), pad = el('div', { className: 'walk-pad', 'aria-hidden': 'true' }, knob), walkRoom = el('strong', { className: 'home-walk-room', role: 'status', 'data-no-translate': '' });
    const walkBar = el('div', { className: 'walk-bar panel', role: 'region', 'aria-label': 'Walking inside', tabIndex: -1 }, walkRoom,
      el('span', { className: 'walk-hint-keys', text: 'W A S D or arrows to walk, Shift to go faster. Drag, or Q and E, to look around.' }), el('span', { className: 'walk-hint-touch', text: 'Use the pad to walk. Drag to look around.' }),
      el('button', { className: 'btn btn-primary', type: 'button', title: 'Exit (Esc)', text: 'Exit', on: { click: stopWalk } }));
    const walkLayer = el('div', { className: 'walk-ui home-walk hidden', on: { pointerdown: walkDown, pointermove: walkDrag, pointerup: walkUp, pointercancel: walkUp, lostpointercapture: walkUp, contextmenu: e => e.preventDefault() } }, pad, walkBar);
    // What is typed here must not reach the shortcuts of the room editor
    const box = el('div', { className: 'home-ui hidden', on: { keydown: e => e.stopPropagation() } }, layer, tag, bar, panel, walkLayer);
    ui = { box, layer, tag, bar, views, panel, name, facts, notes, list: rows, walk: walkLayer, walkBar, walkRoom, walkButton, pad, knob };
    document.body.append(box);
    back = el('button', { className: 'btn btn-outline home-back hidden', type: 'button', on: { click: goBack } }, icon('home'), el('span', { 'data-no-translate': '' }));
    ($('mount-home') || $('btn-designs')).after(back);
    setCut(true);

    ['pointermove', 'pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, type === 'pointermove' ? onMove : onUp));
    window.addEventListener('blur', () => { press = null; fingers.clear(); walkRest(); });
    document.addEventListener('visibilitychange', walkRest);
    ['keydown', 'keyup'].forEach(type => window.addEventListener(type, e => { if (walk) { walkKey(e); e.stopImmediatePropagation(); } else if (shown && !(e.target.closest && e.target.closest('.home-ui, dialog'))) e.stopImmediatePropagation(); }, true));
    window.addEventListener('resize', () => { if (walk) walkLens(); else if (shown) { if (turned) aimLens(); else look(viewId); } });
    window.addEventListener('storage', e => {
      if (shown) { if (isStale()) refresh(); } else if (!e.key || e.key.startsWith(KEY)) syncLink();
    });
    document.addEventListener('studio:opened', () => {
      if (shown && shown.under !== designId) leave(); // the user opened something else; a newer copy of the same design is no reason
      syncLink();
    });
    document.addEventListener('studio:chooser', decorateChooser);

    // A reload while a home was open comes back to it, unless the page was opened with a shared design
    const wanted = /^#d=/.test(location.hash) ? null : remembered();
    if (wanted && read(wanted)) document.addEventListener('studio:opened', () => setTimeout(() => open(wanted), 0), { once: true });
  });
  Hooks.frame.push(frame);

  return {
    create, replan, open, list, remove, freeName, exit: leave, view: () => (shown ? { scene: stage, camera: eye } : null), back: goBack, link, forget,
    read, rename, remake, cleanHome, roomState, partsOf, facts, dataOf, cleanPlan, walkSolids, walkFrom, onGrounds, roomAt, walk: startWalk // for the tests
  };
})();
