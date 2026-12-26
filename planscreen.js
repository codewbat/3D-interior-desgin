// ============================================================================
// HOME FROM A PLAN: the file in, and the check screen
// A PDF or picture becomes pixels, PlanReader finds walls in them, and here the
// person corrects what it got wrong. Nothing leaves the device.
//
// PlanEdit is the part without a page: coordinates, edits and undo. All of it works
// on one plain "doc": { size, walls, openings, labels, scale, angle, named, measured }.
//   walls    : [x0, y0, x1, y1] boxes; an opening sits in a gap between two of them
//   named    : what the person typed about a room, kept at a point inside it, so
//              it survives when walls around the room change
//   measured : which directions the person measured; the scale of those stays
// ============================================================================
const PlanEdit = (() => {
  const KINDS = ['door', 'window', 'open'], TYPES = ['living', 'bedroom', 'kitchen', 'bath', 'office', 'event', 'custom'];
  const MOST = { size: 100, walls: 800, openings: 300, rooms: 60, guests: 5000, slanted: 40, room: 0.5 }; // the same as in home.js and planread.js
  const EDIT_SCALE = 100, EDIT_MARGIN = 150; // a finished home: pixels per metre, and room to draw around it
  const num = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6;
  const list = v => (Array.isArray(v) ? v : []);
  const point = p => Array.isArray(p) && p.length === 2 && p.every(num) ? [p[0], p[1]] : null;
  const box = r => (Array.isArray(r) && r.length === 4 && r.every(num) ? [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])] : null);
  const text = (s, max = 40) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '');
  const typeKey = t => (TYPES.includes(t) ? t : 'custom');

  // Anything that is not a proper number, box or word is left out
  function clean(d) {
    d = d && typeof d === 'object' ? d : {};
    const s = d.scale && typeof d.scale === 'object' ? d.scale : {}, ok = v => (num(v) && v > 0 ? v : null), size = list(d.size);
    const x = ok(s.x), y = ok(s.y), slanted = list(d.slanted).filter(l => Array.isArray(l) && l.length === 4 && l.every(num)).map(l => [...l]).slice(0, MOST.slanted);
    return {
      ...(d.venue && typeof d.venue === 'object' ? { venue: { guests: num(d.venue.guests) ? Math.round(Math.min(MOST.guests, Math.max(1, d.venue.guests))) : null } } : {}), // null: as many as fit well
      ...(slanted.length ? { slanted } : {}),
      size: [ok(size[0]) || 1000, ok(size[1]) || 1000],
      walls: list(d.walls).map(box).filter(r => r && r[2] > r[0] && r[3] > r[1]).slice(0, 2 * MOST.walls),
      openings: list(d.openings).map(o => { const rect = o && box(o.rect); return rect && KINDS.includes(o.type) ? { type: o.type, rect, leaf: point(o.leaf), sure: o.sure !== false } : null; }).filter(Boolean).slice(0, 2 * MOST.openings),
      labels: list(d.labels).filter(l => l && num(l.x) && num(l.y) && text(l.name)).map(l => ({ name: text(l.name), x: l.x, y: l.y, size: point(l.size) })).slice(0, 120),
      scale: { x: x || y, y: y || x, from: x || y ? (['sizes', 'dimensions', 'guess', 'said'].includes(s.from) ? s.from : 'sizes') : null, ...(x || y ? { ...(num(s.error) ? { error: Math.min(0.5, Math.max(0, s.error)) } : {}), rooms: list(s.rooms).map(n => text(n)).filter(Boolean).slice(0, 60) } : {}) },
      ...(point(d.plot) ? { plot: point(d.plot) } : {}),
      ...(list(d.outside).length ? { outside: list(d.outside).filter(l => l && num(l.x) && num(l.y) && text(l.name)).map(l => ({ name: text(l.name), x: l.x, y: l.y })).slice(0, 20) } : {}),
      angle: num(d.angle) ? d.angle : 0,
      named: list(d.named).filter(n => n && point(n.at)).map(n => ({ at: point(n.at), name: text(n.name) || null, type: TYPES.includes(n.type) ? n.type : null, id: /^[a-z0-9]{4,20}$/.test(n.id) ? n.id : null })).slice(0, 120),
      measured: { x: !!(d.measured && d.measured.x), y: !!(d.measured && d.measured.y) }
    };
  }

  // A finished plan in metres, back as something to edit
  function fromPlan(plan) {
    plan = plan && typeof plan === 'object' ? plan : {};
    const px = v => (num(v) ? v * EDIT_SCALE + EDIT_MARGIN : NaN), all = r => list(r).map(px), size = list(plan.size);
    return clean({
      venue: plan.venue, slanted: list(plan.slanted).map(all),
      size: [0, 1].map(i => (num(size[i]) ? size[i] * EDIT_SCALE + 2 * EDIT_MARGIN : null)),
      walls: list(plan.walls).map(all), scale: { x: EDIT_SCALE, y: EDIT_SCALE, from: 'sizes' },
      openings: list(plan.openings).map(o => o && { type: o.type, rect: all(o.rect), leaf: o.leaf ? all(o.leaf) : null, sure: true }),
      named: list(plan.rooms).map(r => r && { at: all(r.at), name: r.name, type: r.type, id: r.id })
    });
  }

  // --------------------------------------------------------- picture and screen
  // view = { x, y, k }: the plan point in the top left corner, and screen pixels per plan pixel
  const toPlan = (v, sx, sy) => [v.x + sx / v.k, v.y + sy / v.k];
  const toScreen = (v, x, y) => [(x - v.x) * v.k, (y - v.y) * v.k];
  const fit = (r, W, H, pad = 24) => { const k = Math.min(Math.max(W - 2 * pad, 40) / (r[2] - r[0]), Math.max(H - 2 * pad, 40) / (r[3] - r[1])); return { k, x: (r[0] + r[2]) / 2 - W / 2 / k, y: (r[1] + r[3]) / 2 - H / 2 / k }; };
  const zoom = (v, sx, sy, k) => { const [x, y] = toPlan(v, sx, sy); return { k, x: x - sx / k, y: y - sy / k }; };

  // Where a piece of PDF text stands on the drawn page: the middle and the box around it.
  // m is the matrix of the page, item.transform the one of the text; both may be turned.
  function textBox(m, item) {
    const t = item.transform, a = m[0] * t[0] + m[2] * t[1], b = m[1] * t[0] + m[3] * t[1], c = m[0] * t[2] + m[2] * t[3], d = m[1] * t[2] + m[3] * t[3];
    const x = m[0] * t[4] + m[2] * t[5] + m[4], y = m[1] * t[4] + m[3] * t[5] + m[5];
    const wide = Math.hypot(a, b) || 1, high = Math.hypot(c, d) || 1, long = item.width * Math.hypot(m[0], m[1]), tall = high * 0.72; // capitals, without the space around them
    const u = [a / wide * long, b / wide * long], v = [c / high * tall, d / high * tall];
    return { s: item.str.slice(0, 200), x: x + (u[0] + v[0]) / 2, y: y + (u[1] + v[1]) / 2, w: Math.abs(u[0]) + Math.abs(v[0]), h: Math.abs(u[1]) + Math.abs(v[1]) };
  }

  // Width and height from the first bytes of a PNG or JPG, before anything is unpacked
  function pictureSize(b) {
    const at = i => b[i] * 256 + b[i + 1];
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return b.length > 24 ? [at(16) * 65536 + at(18), at(20) * 65536 + at(22)] : null;
    if (b[0] !== 0xff || b[1] !== 0xd8) return null;
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) return null;
      const kind = b[i + 1];
      if (kind === 0xff) { i++; continue; }
      if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return [at(i + 7), at(i + 5)];
      i += 2 + at(i + 2);
    }
    return null;
  }

  // How much a small picture of a page looks like a plan: thin straight lines, longer
  // than letters, that run both ways
  function planLook(data, w, h) {
    const v = new Uint8Array(w * h), d = 5, least = Math.max(w, h) * 0.06;
    for (let i = 0; i < v.length; i++) v[i] = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;
    const sum = (n, m, step, jump) => {
      let total = 0;
      for (let q = d; q < m - d; q++) for (let p = 0, run = 0; p <= n; p++) {
        const i = q * jump + p * step;
        if (p < n && v[i] < Math.min(v[i - d * jump], v[i + d * jump]) - 28) run++; else { if (run > least) total += run; run = 0; }
      }
      return total;
    };
    return Math.min(sum(w, h, 1, w), sum(h, w, w, 1)) / Math.max(w, h);
  }

  // A length as people type it. A plain number is in the chosen unit.
  function typedLength(typed, unit) {
    const s = String(typed).trim().toLowerCase().replace(',', '.').replace(/[’′]/g, "'").replace(/[”″]|''/g, '"'), n = '(\\d+(?:\\.\\d+)?|\\.\\d+)';
    let m = s.match(new RegExp(`^${n}$`)), v = null;
    if (m) v = m[1] * (unit === 'ft' ? 0.3048 : 1);
    else if ((m = s.match(new RegExp(`^${n} ?(?:'|ft\\.?|feet|foot)(?: ?-? ?${n} ?(?:"|in\\.?|inch|inches)?)?$`)))) v = (+m[1] + (m[2] || 0) / 12) * 0.3048;
    else if ((m = s.match(new RegExp(`^${n} ?("|in|inch|inches|mm|cm|m)$`)))) v = m[1] * ({ mm: 0.001, cm: 0.01, m: 1 }[m[2]] || 0.0254);
    return v >= 0.05 && v <= 300 ? v : null;
  }

  // ------------------------------------------------------------- walls and openings
  const axis = r => (r[2] - r[0] >= r[3] - r[1] ? 0 : 1); // 0: runs left to right, 1: up and down
  const longOf = r => r[axis(r) + 2] - r[axis(r)], thickOf = r => r[3 - axis(r)] - r[1 - axis(r)];
  const make = (a, lo, hi, from, to) => (a ? [from, lo, to, hi] : [lo, from, hi, to]);
  const middle = r => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  const metres = (doc, a, px) => { const s = a ? doc.scale.y : doc.scale.x; return s ? px / s : null; };
  const pixels = (doc, a, m) => { const s = a ? doc.scale.y : doc.scale.x; return s ? m * s : null; };
  function wallThickness(doc) {
    const all = doc.walls.map(thickOf).sort((a, b) => a - b);
    return all.length ? all[all.length >> 1] : pixels(doc, 0, 0.15) || Math.max(...doc.size) * 0.01;
  }
  // Two boxes that are parts of one and the same wall
  const inLine = (r, w) => { const a = axis(r), c = 1 - a, t = Math.max(2, 0.35 * thickOf(r)); return axis(w) === a && Math.abs(w[c] - r[c]) <= t && Math.abs(w[c + 2] - r[c + 2]) <= t; };
  const touches = (r, w) => { const a = axis(r); return w[a] <= r[a + 2] + 2 && w[a + 2] >= r[a] - 2; };
  const inWall = (doc, r) => doc.walls.some(w => inLine(r, w) && touches(r, w));

  // Takes the space of an opening out of every wall that runs along it
  function cut(doc, r) {
    const a = axis(r), c = 1 - a;
    doc.walls = doc.walls.flatMap(w => {
      const across = Math.min(w[c + 2], r[c + 2]) - Math.max(w[c], r[c]);
      if (axis(w) !== a || across < thickOf(w) / 2 || w[a] >= r[a + 2] || w[a + 2] <= r[a]) return [w];
      return [[w[a], r[a]], [r[a + 2], w[a + 2]]].filter(([lo, hi]) => hi - lo > 0.5).map(([lo, hi]) => make(a, lo, hi, w[c], w[c + 2]));
    });
  }
  // Closes the gap again and joins the pieces. Returns the whole wall.
  function refill(doc, r) {
    const a = axis(r);
    let whole = [...r];
    for (;;) {
      const i = doc.walls.findIndex(w => inLine(whole, w) && touches(whole, w));
      if (i < 0) break;
      const [w] = doc.walls.splice(i, 1);
      whole = make(a, Math.min(w[a], whole[a]), Math.max(w[a + 2], whole[a + 2]), w[1 - a], w[3 - a]);
    }
    doc.walls.push(whole);
    return whole;
  }
  // The part of a wall for an opening of this length around a point. No crumbs of wall are left over.
  function spot(wall, at, long) {
    const a = axis(wall), lo = wall[a], hi = wall[a + 2], crumb = thickOf(wall) * 0.4, size = Math.min(long, hi - lo);
    let from = Math.min(hi - size, Math.max(lo, at[a] - size / 2)), to = from + size;
    if (from - lo < crumb) { from = lo; to = lo + size; }
    if (hi - to < crumb) { to = hi; if (from > lo) from = hi - size; }
    return make(a, from, to, wall[1 - a], wall[3 - a]);
  }

  const USUAL = { door: 0.9, window: 1.2, open: 1.2 };
  function openingLength(doc, wall, type) { const t = thickOf(wall); return Math.max(pixels(doc, axis(wall), USUAL[type]) || t * 6, t * 1.2); }
  function placeOpening(doc, i, at, type) {
    const wall = doc.walls[i], rect = spot(wall, at, openingLength(doc, wall, type));
    cut(doc, rect);
    return doc.openings.push({ type, rect, leaf: null, sure: true }) - 1;
  }
  function setKind(doc, i, type) { const o = doc.openings[i]; if (o.type !== type) o.leaf = null; o.type = type; o.sure = true; }

  // Along its wall, and wider or narrower. A room line stands in no wall and moves freely.
  function moveOpening(doc, i, by, long = longOf(doc.openings[i].rect)) {
    const o = doc.openings[i], r = o.rect, a = axis(r), at = middle(r), old = longOf(r);
    long = Math.max(long, thickOf(r) * 1.05);
    at[a] += by;
    // A door made narrower than the gap it was read in leaves wall beside it, not a hole that joins two rooms
    if (inWall(doc, r) || (o.type !== 'open' && long < old)) { o.rect = spot(refill(doc, r), at, long); cut(doc, o.rect); } else o.rect = make(a, at[a] - long / 2, at[a] + long / 2, r[1 - a], r[3 - a]);
    if (!o.leaf) return;
    // The leaf keeps its hinge side and is as long as the door is wide
    const first = Math.abs(o.leaf[a] - r[a]) < Math.abs(o.leaf[a] - r[a + 2]), mid = middle(r)[1 - a], leaf = [0, 0];
    leaf[a] = first ? o.rect[a] : o.rect[a + 2];
    leaf[1 - a] = mid + (o.leaf[1 - a] - mid) * longOf(o.rect) / old;
    o.leaf = leaf;
  }
  // A door or window leaves a wall behind; an open passage goes, and the rooms become one
  function remove(doc, sel) {
    if (sel.kind === 'wall') { doc.walls.splice(sel.i, 1); return; }
    const [o] = doc.openings.splice(sel.i, 1);
    if (o && o.type !== 'open') refill(doc, o.rect);
  }

  // What is under a finger: openings before walls, the nearest within reach
  function hit(doc, p, reach) {
    const far = r => Math.hypot(Math.max(r[0] - p[0], 0, p[0] - r[2]), Math.max(r[1] - p[1], 0, p[1] - r[3]));
    const best = (rects, kind) => rects.reduce((b, r, i) => { const d = far(r); return d <= reach && (!b || d < b.d) ? { kind, i, d } : b; }, null);
    const o = best(doc.openings.map(x => x.rect), 'opening'), w = best(doc.walls, 'wall');
    const found = o && (!w || o.d <= w.d + reach / 3) ? o : w || o;
    return found && { kind: found.kind, i: found.i };
  }

  // A dragged line made straight, in line with other walls and closed onto them.
  // through: a wall goes to the far side of the wall it meets, so corners are whole; a room line stops before it.
  function straight(doc, from, to, reach, thick, through) {
    const a = Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]) ? 0 : 1, c = 1 - a, dir = to[a] >= from[a] ? 1 : -1;
    const snap = (v, options) => options.reduce((b, o) => { const d = Math.abs((o.near === undefined ? o.v : o.near) - v); return d <= reach && d < b.d ? { v: o.v, d } : b; }, { v, d: Infinity }).v;
    const same = doc.walls.filter(w => axis(w) === a), other = doc.walls.filter(w => axis(w) === c);
    const cross = snap(from[c], [...same.map(w => ({ v: middle(w)[c] })), ...other.flatMap(w => [{ v: w[c] + thick / 2, near: w[c] }, { v: w[c + 2] - thick / 2, near: w[c + 2] }])]);
    const end = (v, first) => snap(v, [
      ...other.filter(w => cross >= w[c] - reach && cross <= w[c + 2] + reach).map(w => ({ v: (dir > 0) === (first === through) ? w[a] : w[a + 2], near: Math.min(w[a + 2], Math.max(w[a], v)) })),
      ...same.filter(w => Math.abs(middle(w)[c] - cross) < thick).flatMap(w => [{ v: w[a] }, { v: w[a + 2] }])
    ]);
    const p = end(from[a], true), q = end(to[a], false);
    if (Math.abs(q - p) < Math.max(thick * 0.9, 4)) return null; // a click, not a line
    return make(a, Math.min(p, q), Math.max(p, q), cross - thick / 2, cross + thick / 2);
  }
  const lineThickness = doc => Math.max(3, wallThickness(doc) * 0.4);
  const addWall = (doc, r) => doc.walls.push(r) - 1;
  const addLine = (doc, r) => doc.openings.push({ type: 'open', rect: r, leaf: null, sure: true }) - 1;

  // One known length. The other direction keeps its proportion until it is measured too:
  // pictures of plans are often a little stretched.
  function setScale(doc, a, px, m) {
    const k = a ? 'y' : 'x', o = a ? 'x' : 'y', s = doc.scale, was = s[k], now = px / m;
    s[k] = now;
    if (!doc.measured[o]) s[o] = s[o] && was ? s[o] * now / was : now;
    doc.measured[k] = true;
    s.from = 'dimensions';
  }

  // ------------------------------------------------------------------------ rooms
  // Plans shout; the list does not. WC and AC stay as they are.
  const tidy = s => { const t = text(s); return t === t.toUpperCase() ? t.split(' ').map((w, i) => (/^[A-Z]{1,2}$/.test(w) ? w : i ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase())).join(' ') : t; };
  // What the person named goes in as labels, so the reader tells in which area each one lies
  const withNames = doc => ({ ...doc, labels: [...doc.labels, ...doc.named.map((n, i) => ({ name: n.name || 'Room', x: n.at[0], y: n.at[1], size: null, named: i }))] });
  // Areas too narrow for a room of a home stay out; rooms.small counts them
  function roomsOf(doc, reader) {
    const all = reader.regions(withNames(doc)), wide = all.filter(r => { const [w, l] = [0, 1].map(a => metres(doc, a, r.box[a + 2] - r.box[a])); return !w || Math.min(w, l) >= MOST.room + 0.001; });
    return Object.assign(guess(doc, describe(doc, wide, reader.roomType)), { small: all.length - wide.length });
  }

  function describe(doc, regions, roomType) {
    const mine = l => (Number.isInteger(l.named) ? l.named : doc.named.findIndex(n => n.at[0] === l.x && n.at[1] === l.y));
    const rooms = regions.map(r => {
      const labels = list(r.labels).filter(l => mine(l) < 0), own = list(r.labels).map(mine).filter(i => i >= 0), said = own.length ? doc.named[own[0]] : {};
      const names = [...new Set([...labels].sort((p, q) => (typeKey(roomType(q.name)) === 'living') - (typeKey(roomType(p.name)) === 'living')).map(l => tidy(l.name)).filter(Boolean))], types = labels.map(l => typeKey(roomType(l.name)));
      const w = metres(doc, 0, r.box[2] - r.box[0]), l = metres(doc, 1, r.box[3] - r.box[1]);
      return {
        at: r.at, box: r.box, cut: r.cut || null, labels: list(r.labels), id: said.id || null, named: own.length ? own[0] : -1, own: said.name || null, typed: !!said.type, guess: false, label: text(names.join(' + '), 60), joined: !said.name && names.length > 1,
        type: said.type || (said.name ? typeKey(roomType(said.name)) : types.includes('living') ? 'living' : types.find(t => t !== 'custom') || 'custom'),
        size: w ? [w, l] : null, area: w ? r.area / doc.scale.x / doc.scale.y : null
      };
    });
    const count = {};
    rooms.forEach(r => { if (!r.own && r.label) count[r.label] = (count[r.label] || 0) + 1; });
    const next = {};
    let blank = 0;
    rooms.forEach(r => { r.name = r.own || (!r.label ? `Room ${++blank}` : count[r.label] > 1 ? `${r.label} ${next[r.label] = (next[r.label] || 0) + 1}` : r.label); });
    return rooms;
  }
  function cutBox({ box: [x0, y0, x1, y1], cut }) { return cut && [cut.corner.includes('w') ? x0 : x1 - cut.w, cut.corner.includes('n') ? y0 : y1 - cut.l, cut.corner.includes('w') ? x0 + cut.w : x1, cut.corner.includes('n') ? y0 + cut.l : y1]; }
  function holds(r, [x, y]) { const inBox = b => x > b[0] && y > b[1] && x < b[2] && y < b[3], c = cutBox(r); return inBox(r.box) && !(c && inBox(c)); }
  // The rooms on both sides of an opening. An L can reach round a small room, so the smaller one counts.
  function beside(rooms, rect) {
    const a = axis(rect), c = 1 - a, far = Math.max(3, thickOf(rect) * 0.6);
    return [rect[c] - far, rect[c + 2] + far].map(v => { const p = middle(rect); p[c] = v; return rooms.filter(r => holds(r, p)).sort((q, s) => (q.box[2] - q.box[0]) * (q.box[3] - q.box[1]) - (s.box[2] - s.box[0]) * (s.box[3] - s.box[1]))[0]; }).filter(Boolean);
  }
  const doorless = (doc, rooms) => { const open = new Set(doc.openings.filter(o => o.type !== 'window').flatMap(o => beside(rooms, o.rect))); return rooms.filter(r => !open.has(r) && (r.type !== 'custom' || r.own || r.label || r.area > 1.2)); };

  // What a room without a name may be, from its size, doors and windows. Marked as a guess.
  function guess(doc, rooms) {
    const blank = r => !r.own && !r.label && !r.typed, first = [...rooms].sort((p, q) => q.area - p.area)[0], has = t => rooms.some(r => r.type === t);
    if (doc.venue) return eventRooms(rooms);
    if (!doc.scale.x) return rooms;
    const glass = new Map(), doors = new Map(), hall = new Set();
    doc.openings.forEach(o => beside(rooms, o.rect).forEach(r => { if (o.type === 'window') glass.set(r, (glass.get(r) || 0) + metres(doc, axis(o.rect), longOf(o.rect))); else { doors.set(r, (doors.get(r) || 0) + 1); if (o.type === 'open' || doors.get(r) > 2) hall.add(r); } })); // a small space with a passage or many doors is a corridor
    [...rooms].sort((p, q) => p.area - q.area).forEach(r => {
      if (!blank(r)) return;
      const short = Math.min(...r.size), long = Math.max(...r.size), out = (glass.get(r) || 0) > long * 0.95; // railings all along: a balcony
      const type = out || short < 0.8 ? null : r === first && r.area > 9 && rooms.length > 1 && !has('living') ? 'living' : r.area < 3.6 && short < 1.9 ? (hall.has(r) ? null : 'bath') : r.area < 7 && short >= 1.5 && !has('kitchen') ? 'kitchen' : r.area >= 7 && r.area < 30 && short >= 2.3 && doors.has(r) ? 'bedroom' : null;
      if (type) { r.type = type; r.guess = true; }
    });
    return rooms;
  }

  // In a venue the largest area is the event hall, and so is any other hall more than half
  // as large. What the user chose, and rooms with a clear name such as Kitchen, stay.
  function eventRooms(rooms) {
    const size = r => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]), free = rooms.filter(r => !r.typed && ['living', 'custom'].includes(r.type)).sort((p, q) => size(q) - size(p)), chosen = rooms.some(r => r.typed && r.type === 'event');
    free.forEach((r, i) => { const hall = !chosen && (!i || (r.type === 'living' && size(r) > size(free[0]) / 2)); r.type = hall ? 'event' : 'custom'; r.guess = hall; });
    return rooms;
  }
  // Guests at round tables, with a stage and an aisle: about 3.7 m2 for each
  const guestsFor = rooms => Math.min(MOST.guests, Math.max(10, Math.round(rooms.filter(r => r.type === 'event').reduce((n, r) => n + (r.area || 0), 0) / 37) * 10));

  // ------------------------------------------------- a photo of a plan, taken at an angle
  // quad: the corners of the paper in the photo, [x, y] each: top left, top right, bottom right, bottom left
  const OUTER = 0.12; // a corner may be this far outside the photo, as a part of its size
  function goodQuad(q, W, H) {
    const turn = i => { const [a, b, c] = [0, 1, 2].map(k => q[(i + k) % 4]); return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); };
    return q.length === 4 && [0, 1, 2, 3].every(i => turn(i) > W * H * 0.002);
  }
  // Where a point u, v (0 to 1) of the paper is in the photo
  function onPhoto([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
    const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, n = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / n, h = (dx1 * sy - sx * dy1) / n;
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
    return { g, h, a, b, d, e, x0, y0, at: (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w]; } };
  }
  // Width of the paper against its height, from how its sides run together. The middle of
  // the photo is taken as the middle of the lens; without a clear answer the sides decide.
  function paperShape(q, W, H) {
    const far = (p, r) => Math.hypot(p[0] - r[0], p[1] - r[1]), sides = (far(q[0], q[1]) + far(q[3], q[2])) / (far(q[0], q[3]) + far(q[1], q[2]));
    const m = onPhoto(q.map(([x, y]) => [x - W / 2, y - H / 2])), p = [m.a, m.d, m.g], r = [m.b, m.e, m.h], f2 = -(p[0] * r[0] + p[1] * r[1]) / (p[2] * r[2]), side = Math.max(W, H);
    if (!Number.isFinite(f2) || f2 < (side * 0.4) ** 2 || f2 > (side * 4) ** 2) return sides;
    const shape = Math.sqrt(((p[0] ** 2 + p[1] ** 2) / f2 + p[2] ** 2) / ((r[0] ** 2 + r[1] ** 2) / f2 + r[2] ** 2));
    return shape > sides / 1.6 && shape < sides * 1.6 ? shape : sides;
  }
  // The paper alone, seen from straight above: { data, width, height }
  function straighten({ data, width: W, height: H }, q, side = 2000) {
    const far = (i, j) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]), shape = paperShape(q, W, H), long = Math.min(side, Math.max(1600, far(0, 1), far(1, 2), far(2, 3), far(3, 0)));
    const width = Math.max(20, Math.round(shape >= 1 ? long : long * shape)), height = Math.max(20, Math.round(shape >= 1 ? long / shape : long)), out = new Uint8ClampedArray(width * height * 4), { at } = onPhoto(q);
    for (let j = 0, o = 0; j < height; j++) for (let i = 0; i < width; i++, o += 4) {
      const [px, py] = at((i + 0.5) / width, (j + 0.5) / height);
      if (px < 0 || py < 0 || px > W || py > H) { out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 255; continue; } // the photo does not show it: empty paper
      const x = Math.min(W - 1.001, Math.max(0, px - 0.5)), y = Math.min(H - 1.001, Math.max(0, py - 0.5)), x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, k = (y0 * W + x0) * 4;
      for (let c = 0; c < 3; c++) out[o + c] = (data[k + c] * (1 - fx) + data[k + 4 + c] * fx) * (1 - fy) + (data[k + W * 4 + c] * (1 - fx) + data[k + W * 4 + 4 + c] * fx) * fy;
      out[o + 3] = 255;
    }
    return { data: out, width, height };
  }
  // Takes shadows and lamp light off the paper: each place is measured against the paper around it
  function flatten({ data, width: W, height: H }) {
    const cell = Math.max(8, Math.round(Math.max(W, H) / 40)), nx = Math.ceil(W / cell), ny = Math.ceil(H / cell), light = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const hist = new Uint32Array(256); let n = 0;
      for (let y = j * cell; y < Math.min(H, (j + 1) * cell); y += 2) for (let x = i * cell; x < Math.min(W, (i + 1) * cell); x += 2) { const k = (y * W + x) * 4; hist[(data[k] * 77 + data[k + 1] * 150 + data[k + 2] * 29) >> 8]++; n++; }
      let v = 255; for (let left = n * 0.2; v > 0 && (left -= hist[v]) > 0;) v--;
      light[j * nx + i] = v;
    }
    const around = (src, f) => src.map((_, k) => { const i = k % nx, j = (k / nx) | 0, all = []; for (let y = Math.max(0, j - 1); y <= Math.min(ny - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(nx - 1, i + 1); x++) all.push(src[y * nx + x]); return f(all); });
    let paper = around(light, a => Math.max(...a)); // a cell full of wall takes the light of its neighbours
    for (let i = 0; i < 2; i++) paper = around(paper, a => a.reduce((n, v) => n + v, 0) / a.length);
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
      const gx = Math.min(nx - 1.001, Math.max(0, (x + 0.5) / cell - 0.5)), gy = Math.min(ny - 1.001, Math.max(0, (y + 0.5) / cell - 0.5)), i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, at = (a, b) => paper[Math.min(ny - 1, b) * nx + Math.min(nx - 1, a)];
      const l = Math.max(30, (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy);
      for (let c = 0; c < 3; c++) data[o + c] = data[o + c] / l * 250;
    }
    return { data, width: W, height: H };
  }
  // The corners of a bright sheet on something darker, or null when the picture is all paper
  function findPaper({ data, width: W, height: H }) {
    const step = Math.max(1, Math.max(W, H) / 320), w = Math.floor(W / step), h = Math.floor(H / step), L = new Uint8Array(w * h), hist = new Float64Array(256);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (Math.floor((y + 0.5) * step) * W + Math.floor((x + 0.5) * step)) * 4, v = (data[k] * 77 + data[k + 1] * 150 + data[k + 2] * 29) >> 8; L[y * w + x] = v; hist[v]++; }
    let best = 0, level = 128, n0 = 0, s0 = 0; // the level that parts bright and dark best
    const all = w * h, total = hist.reduce((n, c, v) => n + c * v, 0);
    for (let v = 0; v < 255; v++) { n0 += hist[v]; s0 += hist[v] * v; const n1 = all - n0; if (!n0 || !n1) continue; const d = (s0 / n0 - (total - s0) / n1) ** 2 * n0 * n1; if (d > best) { best = d; level = v; } }
    // The largest bright area; the drawing on the paper only makes holes in it
    const seen = new Uint8Array(all); let sheet = [];
    for (let s = 0; s < all; s++) {
      if (seen[s] || L[s] <= level) continue;
      const area = [s]; seen[s] = 1;
      for (let i = 0; i < area.length; i++) { const k = area[i], x = k % w; [x ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w].forEach(n => { if (n >= 0 && n < all && !seen[n] && L[n] > level) { seen[n] = 1; area.push(n); } }); }
      if (area.length > sheet.length) sheet = area;
    }
    const most = f => sheet.reduce((a, k) => { const v = f(k % w, (k / w) | 0); return v > a[0] ? [v, k] : a; }, [-Infinity, 0])[1], pick = f => { const k = most(f); return [k % w + 0.5, ((k / w) | 0) + 0.5]; };
    if (!sheet.length) return null;
    const q = [pick((x, y) => -x - y), pick((x, y) => x - y), pick((x, y) => x + y), pick((x, y) => y - x)];
    if (!goodQuad(q, w, h)) return null;
    const size = Math.abs(q.reduce((n, p, i) => { const r = q[(i + 1) % 4]; return n + p[0] * r[1] - r[0] * p[1]; }, 0)) / 2, inQuad = (x, y) => q.every((p, i) => { const r = q[(i + 1) % 4]; return (r[0] - p[0]) * (y - p[1]) - (r[1] - p[1]) * (x - p[0]) > -2 * Math.hypot(r[0] - p[0], r[1] - p[1]); });
    let inBright = 0, inAll = 0, outBright = 0, outAll = 0;
    for (let k = 0; k < all; k++) { const on = L[k] > level; if (inQuad(k % w + 0.5, ((k / w) | 0) + 0.5)) { inAll++; if (on) inBright++; } else { outAll++; if (on) outBright++; } }
    if (size < all * 0.12 || outAll < all * 0.04 || inBright < inAll * 0.6 || outBright > outAll * 0.25) return null;
    // The light may have hidden a corner, or the photo cut it off: a straight line along each side finds it again
    const tone = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : L[(y | 0) * w + (x | 0)]), reach = Math.max(w, h) * 0.05;
    const edges = q.map((p, i) => {
      const r = q[(i + 1) % 4], len = Math.hypot(r[0] - p[0], r[1] - p[1]), ux = (r[0] - p[0]) / len, uy = (r[1] - p[1]) / len, points = []; // inside is on the side (-uy, ux)
      for (let t = 0.08; t < 0.93; t += 0.02) {
        const x = p[0] + ux * len * t, y = p[1] + uy * len * t;
        let top = 24, at = null;
        for (let s = -reach; s <= reach; s += 0.5) { const side = v => { const a = [1, 2, 3].map(n => tone(x - uy * (s + v * n), y + ux * (s + v * n))); return a.includes(null) ? null : (a[0] + a[1] + a[2]) / 3; }, a = side(1), b = side(-1); if (a !== null && b !== null && a > level * 0.8 && a - b > top) { top = a - b; at = s; } }
        if (at !== null) points.push([t * len, at]);
      }
      if (points.length < 12) return null;
      const slopes = []; // of all pairs: the middle one is not disturbed by a few wrong points
      points.forEach((a, m) => points.slice(m + 8).forEach(b => slopes.push((b[1] - a[1]) / (b[0] - a[0]))));
      const mid = v => v.sort((a, b) => a - b)[v.length >> 1], k = mid(slopes), c = mid(points.map(([a, b]) => b - k * a));
      return { x: p[0] - uy * c, y: p[1] + ux * c, dx: ux - uy * k, dy: uy + ux * k };
    });
    const better = q.map((p, i) => {
      const a = edges[(i + 3) % 4], b = edges[i], n = a && b && a.dx * b.dy - a.dy * b.dx;
      if (!n || Math.abs(n) < 0.3) return p;
      const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / n, c = [a.x + a.dx * t, a.y + a.dy * t];
      return c[0] > -w * OUTER && c[1] > -h * OUTER && c[0] < w * (1 + OUTER) && c[1] < h * (1 + OUTER) ? c : p;
    });
    return (goodQuad(better, w, h) ? better : q).map(([x, y]) => [x * step, y * step]);
  }

  // What a home cannot hold, in words
  function tooMuch(doc, rooms) {
    const e = extent(doc), size = [0, 1].map(a => metres(doc, a, e[a + 2] - e[a]) || 0), out = [], count = (n, most, what) => { if (n > most) out.push(`This plan has ${n} ${what}, and a home can have ${most}. Delete the ones that are not needed.`); };
    if (Math.max(...size) > MOST.size) out.push(`The home would be ${Math.round(Math.max(...size))} m long, and the most is ${MOST.size} m. Check the length you measured.`);
    else if (doc.scale.x && Math.min(...size) < 1) out.push('The home would be smaller than 1 m. Check the length you measured.');
    count(doc.walls.length, MOST.walls, 'walls'); count(doc.openings.length, MOST.openings, 'doors, windows and openings'); count(rooms.length, MOST.rooms, 'rooms');
    return out;
  }
  function nameRoom(doc, room, change) {
    let n = doc.named[room.named];
    if (!n) { n = { at: [...room.at], name: null, type: null, id: null }; doc.named.push(n); }
    if ('name' in change) n.name = text(change.name) || null;
    if ('type' in change) n.type = typeKey(change.type);
    if (!n.name && !n.type && !n.id) doc.named = doc.named.filter(o => o !== n);
  }

  // A room of a finished home keeps its id, or its furniture would move into another room.
  // The plan has the rooms in the order they were given, but may have left some out.
  function pairsOf(plan, rooms, doc) { // for each room of the plan, which of ours it is, or -1
    const [x0, y0] = extent(doc), inside = (b, x, y) => x > b[0] - 0.05 && y > b[1] - 0.05 && x < b[2] + 0.05 && y < b[3] + 0.05;
    let from = 0;
    return plan.rooms.map(p => { const i = rooms.findIndex((r, k) => k >= from && inside(p.box, metres(doc, 0, r.at[0] - x0), metres(doc, 1, r.at[1] - y0))); if (i >= 0) from = i + 1; return i; });
  }
  const leftOut = (plan, rooms, doc) => { const kept = new Set(pairsOf(plan, rooms, doc)); return rooms.filter((r, i) => !kept.has(i)).map(r => r.name); };
  function keepIds(plan, rooms, doc) {
    const pairs = pairsOf(plan, rooms, doc), taken = new Set(doc.named.map(n => n.id));
    plan.rooms.forEach((p, k) => {
      p.id = pairs[k] >= 0 ? rooms[pairs[k]].id : null;
      while (!p.id) { const id = `r${Math.random().toString(36).slice(2, 10)}`; if (id.length > 3 && !taken.has(id)) { p.id = id; taken.add(id); } }
    });
    return plan;
  }

  const extent = doc => { const all = [...doc.walls, ...doc.openings.map(o => o.rect)]; return all.length ? [0, 1, 2, 3].map(i => (i < 2 ? Math.min : Math.max)(...all.map(r => r[i]))) : [0, 0, ...doc.size]; };
  // Room names on the plan that no closed area holds: something around them is missing
  function openToOutside(doc, regions) {
    const held = new Set(regions.flatMap(r => list(r.labels).map(l => `${l.x} ${l.y}`))), e = extent(doc);
    return doc.labels.filter(l => !held.has(`${l.x} ${l.y}`) && l.x > e[0] && l.x < e[2] && l.y > e[1] && l.y < e[3]);
  }

  // ------------------------------------------------------------------------- undo
  function history(doc) {
    const past = [], future = [];
    const h = {
      doc, get canUndo() { return past.length > 0; }, get canRedo() { return future.length > 0; },
      change(fn) {
        const before = JSON.stringify(h.doc), out = fn(h.doc);
        if (JSON.stringify(h.doc) === before) return undefined;
        past.push(before);
        if (past.length > 200) past.shift();
        future.length = 0;
        return out;
      },
      undo() { if (!past.length) return false; future.push(JSON.stringify(h.doc)); h.doc = JSON.parse(past.pop()); return true; },
      redo() { if (!future.length) return false; past.push(JSON.stringify(h.doc)); h.doc = JSON.parse(future.pop()); return true; }
    };
    return h;
  }

  return { OUTER, goodQuad, onPhoto, paperShape, straighten, flatten, findPaper, guestsFor, TYPES, clean, fromPlan, text, toPlan, toScreen, fit, zoom, textBox, pictureSize, planLook, typedLength, axis, longOf, thickOf, middle, metres, pixels, wallThickness, lineThickness, spot, openingLength, placeOpening, setKind, moveOpening, remove, hit, straight, addWall, addLine, setScale, tidy, withNames, roomsOf, describe, nameRoom, cutBox, holds, beside, doorless, guess, tooMuch, leftOut, keepIds, extent, MOST, openToOutside, history };
})();

const PlanScreen = (() => {
  const E = PlanEdit, HEIGHT = 2.9, HALL_HEIGHT = 4.5, LONG_SIDE = 2000, PHOTO_SIDE = 3600, PAGES = 12, MB = 1024 * 1024;
  const PDF_CODE = ['https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js', 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e'];
  const PDF_WORKER = ['https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js', 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2'];
  const KIND_NAMES = { door: 'Door', window: 'Window', open: 'Opening' };
  // id, name, picture, what to do with it
  const TOOLS = [
    ['select', 'Select', 'M5 4l5.500 15 2.300-6.200L19 10.500z', 'Click a wall, door or window to change it.'],
    ['wall', 'Wall', 'M3 9h18v6H3zM9 9v6M15 9v6', 'Drag to draw a wall.'],
    ['line', 'Room line', 'M4 4h16v16H4zM12 5v2M12 10v4M12 17v2', 'Drag across an open area to make two rooms of it.'],
    ['door', 'Door', 'M4 20h4M20 20V5M8 20A12 15 0 0 1 20 5M8 20h12', 'Click a wall to put a door there, or click a window to make it a door.'],
    ['window', 'Window', 'M3 8h18v8H3zM3 12h18', 'Click a wall to put a window there, or click a door to make it a window.'],
    ['open', 'Opening', 'M3 9h4v6H3zM17 9h4v6h-4zM10 12h.01M14 12h.01', 'Click a wall to open a passage there, or click a door to take only the door out.'],
    ['measure', 'Measure', 'M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4', 'Drag along something you know the length of.']
  ];
  let ui = null, hist = null, rooms = [], shownSlant = 0, view = null, tool = 'select', selected = null, drag = null, ghost = null, measuring = null, job = 0;
  let home = null, picture = null, pdf = null, fitted = true, photo = null, quad = null, frame = 0, saidUntil = 0, busy = false, reading = null, notice = null; // reading: the worker; notice: what went wrong while reading
  const doc = () => hist.doc;

  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs = {}, ...children) => { const n = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); n.append(...children); return n; };
  const sign = d => svg('svg', { class: 'i', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d }));
  // Two frames, so that what was just written is really on the screen. A hidden tab draws no frames.
  const painted = () => new Promise(done => { const t = setTimeout(done, 400); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); setTimeout(done, 0); })); });
  // One digit more than elsewhere, so that width times length agrees with the area beside it
  const sizeText = m => (lengthUnit === 'ft' ? `${(m / FT).toFixed(1)} ft` : `${m.toFixed(2)} m`);
  const plainError = text => Object.assign(new Error(text), { plain: true });

  // ====================================================================== the page
  function build() {
    const button = (cls, name, fn, ...inside) => el('button', { type: 'button', className: cls, title: name, 'aria-label': name, on: { click: fn } }, ...inside);
    const act = (text, fn, cls = 'btn btn-outline') => el('button', { type: 'button', className: cls, text, on: { click: fn } });
    ui = {
      title: el('h3', { id: 'plan-title' }), other: act('Another file', () => { if (mayLeave()) chooseFile(); }, 'btn btn-quiet'),
      undo: button('btn btn-quiet btn-icon', 'Undo (Ctrl+Z)', () => step('undo'), icon('undo')), redo: button('btn btn-quiet btn-icon', 'Redo (Ctrl+Y)', () => step('redo'), icon('redo')),
      input: el('input', { type: 'file', accept: '.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg', className: 'hidden', on: { change: e => { const f = e.target.files[0]; e.target.value = ''; if (f) takeFile(f); } } }),
      problem: el('p', { className: 'plan-warning', role: 'alert', hidden: true }),
      pick: el('button', { type: 'button', className: 'btn btn-primary plan-pick', text: 'Choose a file', on: { click: () => ui.input.click() } }),
      wait: el('div', { className: 'plan-wait', hidden: true }, el('span', { className: 'status-spinner' }), el('strong', { role: 'status' })), done: el('progress', { max: 1, 'aria-label': 'Reading the names of the rooms' }), skip: act('Skip', () => PlanWords.stop()),
      pages: el('div', { className: 'plan-pages', role: 'group', 'aria-label': 'Pages' }), more: act('Show more pages', () => showPages()), read: act('Read this page', () => readPage(), 'btn btn-primary'), pageNote: el('p', { className: 'note' }),
      tools: el('div', { className: 'plan-tools', role: 'group', 'aria-label': 'Tools' }), hint: el('p', { className: 'plan-hint', role: 'status' }), bar: el('div', { className: 'plan-bar panel', hidden: true }),
      art: svg('svg', { 'aria-hidden': 'true', 'data-no-translate': '' }), warnings: el('div', { className: 'plan-warnings' }), rooms: el('div', { className: 'plan-rooms' }), total: el('span', { className: 'note' }),
      name: el('input', { className: 'field', maxLength: 40 }), corners: el('div', { className: 'plan-corners', hidden: true }), bend: act('Straighten photo', () => { if (mayLeave()) askCorners(quad || E.findPaper(photo.x.getImageData(0, 0, photo.c.width, photo.c.height))); }),
      guests: el('input', { className: 'field', type: 'number', min: 1, max: E.MOST.guests, step: 10, inputMode: 'numeric', on: { change: () => { const n = parseInt(ui.guests.value, 10); edit(d => { if (d.venue) d.venue.guests = n > 0 ? Math.min(n, E.MOST.guests) : null; }); fillWarnings(); }, keydown: e => { if (e.key === 'Enter') ui.guests.blur(); } } }), furnish: el('input', { type: 'checkbox', checked: true, on: { change: () => fillWarnings() } }), go: act('Make it 3D', finish, 'btn btn-primary btn-block')
    };
    ui.wait.append(ui.done, ui.skip);
    ui.drop = el('div', { className: 'plan-drop' }, sign('M6 3h8l4 4v14H6zM14 3v4h4M9 17v-6h6v6zM12 11v3'), el('strong', { text: 'Drop a floor plan here' }), el('span', { className: 'note', text: 'PDF up to 30 MB, PNG or JPG up to 20 MB' }), ui.pick);
    ui.chooser = el('div', { className: 'plan-pagebox', hidden: true }, el('h4', { className: 'section-title', text: 'Which page has the plan?' }), ui.pages, ui.pageNote, el('div', { className: 'plan-row' }, ui.read, ui.more));
    ui.file = el('div', { className: 'plan-file' }, el('div', { className: 'plan-file-in' }, ui.problem, ui.drop, ui.wait, ui.chooser, ui.corners, el('p', { className: 'note plan-private' }, icon('lock'), el('span', { text: 'The file stays on this device.' }))));

    TOOLS.forEach(([id, name, d, hint]) => ui.tools.append(el('button', { type: 'button', className: 'plan-tool', title: hint, 'data-plan-tool': id, on: { click: () => setTool(id) } }, sign(d), el('span', { text: name }))));
    ui.stage = el('div', { className: 'plan-stage', tabIndex: 0, role: 'group', 'aria-label': 'Plan. The lists beside it hold the same rooms, walls and doors.' }, ui.art);
    const zooms = el('div', { className: 'plan-zoom panel' }, button('btn-close', 'Zoom in', () => zoomBy(1.4), icon('plus')), button('btn-close', 'Zoom out', () => zoomBy(1 / 1.4), sign('M5 12h14')), button('btn-close', 'Show the whole plan', fitAll, sign('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5')));
    ui.parts = part('Doors, windows and openings', 'opening');
    ui.walls = part('Walls', 'wall');
    ui.ask = PlanAsk.panel({ doc, rooms: () => rooms, edit, measure: () => setTool('measure'), reader: PlanReader });
    ui.nameRow = el('label', {}, ui.nameLabel = el('span', { className: 'field-label', text: 'Name of the home' }), ui.name);
    ui.guestRow = el('label', { className: 'plan-guests' }, el('span', { text: 'Guests' }), ui.guests);
    ui.kinds = el('div', { className: 'home-views plan-kind', role: 'group', 'aria-label': 'What the plan is of' }, ...[['home', 'Home'], ['venue', 'Event venue']].map(([id, text]) => el('button', { type: 'button', className: 'home-chip', 'data-kind': id, text, on: { click: () => setVenue(id === 'venue') } })));
    ui.furnishRow = el('label', { className: 'switch-row' }, ui.furnishText = el('span', { text: 'Add basic furniture' }), ui.furnish, el('span', { className: 'slider' }));
    ui.check = el('div', { className: 'plan-check', hidden: true }, el('div', { className: 'plan-view' }, ui.tools, el('div', { className: 'plan-frame' }, ui.stage, ui.hint, zooms, ui.bar)),
      el('div', { className: 'plan-side' }, ui.scroll = el('div', { className: 'plan-scroll' }, el('div', { className: 'plan-what' }, ui.kinds, ui.guestRow, ui.bend), ui.ask.node, ui.warnings, el('section', { className: 'custom-section' }, el('div', { className: 'row-between' }, el('h4', { className: 'section-title', text: 'Rooms' }), ui.total), ui.rooms), ui.parts.box, ui.walls.box),
        el('div', { className: 'plan-end' }, ui.nameRow, ui.furnishRow, ui.go)));
    ui.dialog = el('dialog', { id: 'plan-screen', className: 'plan-modal', 'aria-labelledby': 'plan-title' },
      el('div', { className: 'drawer-header' }, ui.title, ui.other, ui.undo, ui.redo, button('btn-close', 'Close', leave, icon('close'))), ui.file, ui.check, ui.input);
    document.body.append(ui.dialog);

    ui.dialog.addEventListener('cancel', e => { if (e.target !== ui.dialog) return; e.preventDefault(); leave(); }); // the back key of a phone
    ui.dialog.addEventListener('close', cleanUp);
    ui.dialog.addEventListener('keydown', onKey);
    // A file dropped beside the box must not open in the tab, nor reach the room behind
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(type => ui.dialog.addEventListener(type, e => {
      e.preventDefault(); e.stopPropagation();
      ui.drop.classList.toggle('over', type === 'dragover' || type === 'dragenter');
      if (type === 'drop' && !ui.file.hidden && !ui.drop.hidden && e.dataTransfer.files[0]) takeFile(e.dataTransfer.files[0]);
    }));
    ui.stage.addEventListener('pointerdown', onDown);
    ui.stage.addEventListener('pointermove', onMove);
    ui.stage.addEventListener('pointerup', onUp);
    ui.stage.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); drag = null; draw(); });
    ui.stage.addEventListener('pointerleave', () => { ghost = null; draw(); });
    ui.stage.addEventListener('wheel', e => { e.preventDefault(); const p = spotOf(e); zoomAt(p[0], p[1], view.k * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * (e.ctrlKey ? 0.008 : 0.0016))); }, { passive: false });
    window.addEventListener('beforeunload', e => { if (hist && hist.canUndo) e.preventDefault(); }); // a reload would lose the corrections
    new ResizeObserver(() => { if (ui.check.hidden || !hist) return; if (fitted || !view) fitAll(); else draw(); }).observe(ui.stage);
  }

  function show(phase, title) {
    ui.file.hidden = phase === 'check';
    ui.check.hidden = phase !== 'check';
    ui.drop.hidden = phase !== 'file';
    ui.wait.hidden = phase !== 'wait';
    ui.chooser.hidden = phase !== 'pages';
    ui.corners.hidden = phase !== 'corners';
    ui.bend.hidden = phase !== 'check' || !!home || !photo;
    ui.other.hidden = phase === 'file' || (phase === 'check' && !!home);
    ui.undo.hidden = ui.redo.hidden = phase !== 'check';
    ui.title.textContent = title;
  }
  const waiting = text => { show('wait', 'Home from a plan'); ui.problem.hidden = true; ui.wait.querySelector('strong').textContent = text; ui.done.hidden = ui.skip.hidden = true; };
  function stopReading() { if (reading) reading(null); PlanWords.stop(); }
  const problem = text => { ui.problem.textContent = text; ui.problem.hidden = !text; };
  function chooseFile(text = '') { job++; stopReading(); closePdf(); hist = photo = quad = null; show('file', 'Home from a plan'); problem(text); ui.pick.focus(); }

  // ==================================================================== a file comes in
  async function takeFile(file) {
    const mine = ++job, still = () => mine === job;
    stopReading(); closePdf(); notice = photo = quad = null;
    waiting('Opening the file');
    try {
      if (!file.size) throw plainError('This file is empty.');
      if (file.size > 30 * MB) throw plainError('This file is larger than 30 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      // The first bytes say what it is; the name may be wrong
      const isPdf = String.fromCharCode(...bytes.subarray(0, 1024)).includes('%PDF-'), size = E.pictureSize(bytes);
      if (!isPdf && !size) throw plainError('This is not a PDF, PNG or JPG file.');
      if (!isPdf && file.size > 20 * MB) throw plainError('This picture is larger than 20 MB.');
      ui.name.value = Home.freeName(homeName(file.name));
      if (isPdf) { await openPdf(bytes, still); return; }
      if (!(size[0] > 0 && size[1] > 0) || size[0] * size[1] > 1.2e8) throw plainError('This picture has too many dots. Save it smaller and try again.');
      const image = await createImageBitmap(new Blob([bytes])).catch(() => { throw plainError('This picture is damaged and cannot be opened.'); });
      const sheetOf = most => { const k = Math.min(1, most / Math.max(image.width, image.height)), p = paper(image.width * k, image.height * k); p.x.imageSmoothingQuality = 'high'; p.x.drawImage(image, 0, 0, p.c.width, p.c.height); return p; };
      const page = sheetOf(LONG_SIDE), large = sheetOf(PHOTO_SIDE); // the paper may be only a part of the photo
      image.close();
      if (!still()) return;
      photo = large;
      const sheet = E.findPaper(large.x.getImageData(0, 0, large.c.width, large.c.height));
      if (sheet) askCorners(sheet); else await readPicture(page, [], still);
    } catch (e) {
      if (!still()) return;
      chooseFile(e.plain ? e.message : 'The file could not be opened. Try another file, or a picture of the plan.');
    }
  }

  // A photo of a plan: the user puts four corners on the paper, or on a frame around the plan
  function askCorners(found) {
    const { width: W, height: H } = photo.c, names = ['Top left corner', 'Top right corner', 'Bottom right corner', 'Bottom left corner'], mine = ++job, still = () => mine === job;
    stopReading(); hist = null; notice = null;
    const q = (found || [[0.08, 0.08], [0.92, 0.08], [0.92, 0.92], [0.08, 0.92]].map(([x, y]) => [x * W, y * H])).map(p => [...p]);
    const box = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'data-no-translate': '' }), area = svg('path', { class: 'plan-sheet' }), glass = el('canvas', { className: 'plan-glass-round', width: 132, height: 132, hidden: true, 'aria-hidden': 'true' });
    const holder = el('div', { className: 'plan-photo', style: `aspect-ratio: ${W} / ${H}; --shape: ${W / H}` }, photo.c, box, glass), said = el('p', { className: 'note', role: 'status' });
    const go = async straight => {
      if (!still()) return;
      try {
        waiting(straight ? 'Straightening the photo' : 'Reading the walls');
        await painted();
        if (!still()) return;
        quad = q;
        const k = Math.min(1, LONG_SIDE / Math.max(W, H));
        let page = paper(W * k, H * k);
        if (straight) { const s = E.flatten(E.straighten(photo.x.getImageData(0, 0, W, H), q, LONG_SIDE)); const m = Math.round(Math.max(s.width, s.height) * 0.02); page = paper(s.width + 2 * m, s.height + 2 * m); page.x.putImageData(new ImageData(s.data, s.width, s.height), m, m); } else page.x.drawImage(photo.c, 0, 0, page.c.width, page.c.height);
        await readPicture(page, [], still);
      } catch (e) { if (still()) chooseFile(e.plain ? e.message : 'The photo could not be read. Try another one, taken from straight above.'); }
    };
    const use = el('button', { type: 'button', className: 'btn btn-primary', text: 'Straighten', on: { click: () => go(true) } });
    const dots = names.map((name, i) => svg('circle', { class: 'plan-corner', tabindex: 0, role: 'button', 'aria-label': `${name}. Move it with the arrow keys.` }));
    const place = (i, x, y) => { q[i] = [clamp(x, -E.OUTER * W, (1 + E.OUTER) * W), clamp(y, -E.OUTER * H, (1 + E.OUTER) * H)]; draw(); };
    function draw() {
      const px = W / (box.clientWidth || 600), ok = E.goodQuad(q, W, H);
      area.setAttribute('d', `M${q.map(p => p.join(' ')).join('L')}Z`);
      area.setAttribute('stroke-width', 2 * px);
      dots.forEach((d, i) => { d.setAttribute('cx', q[i][0]); d.setAttribute('cy', q[i][1]); d.setAttribute('r', 13 * px); d.setAttribute('stroke-width', 3 * px); });
      use.disabled = !ok;
      said.textContent = ok ? '' : 'The four corners must go around the plan in order.';
    }
    // The finger hides the corner, so the place under it is shown larger in the corner of the picture
    function magnify(i) {
      glass.hidden = i === null;
      if (i === null) return;
      const [x, y] = q[i], c = glass.getContext('2d'), r = 33 * W / (box.clientWidth || 600);
      glass.classList.toggle('right', x < W / 2);
      c.fillStyle = '#333'; c.fillRect(0, 0, 132, 132);
      c.drawImage(photo.c, x - r, y - r, 2 * r, 2 * r, 0, 0, 132, 132);
      c.strokeStyle = '#0fa3b1'; c.lineWidth = 2; c.beginPath(); c.moveTo(66, 46); c.lineTo(66, 86); c.moveTo(46, 66); c.lineTo(86, 66); c.stroke();
    }
    dots.forEach((d, i) => {
      let from = null;
      const at = e => { const b = box.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };
      const end = () => { from = null; magnify(null); };
      d.addEventListener('pointerdown', e => { e.preventDefault(); d.focus({ preventScroll: true }); store(() => d.setPointerCapture(e.pointerId)); const [x, y] = at(e); from = [q[i][0] - x, q[i][1] - y]; magnify(i); });
      d.addEventListener('pointermove', e => { if (!from) return; const [x, y] = at(e); place(i, x + from[0], y + from[1]); magnify(i); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => d.addEventListener(t, end));
      d.addEventListener('keydown', e => { const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], n = W / (box.clientWidth || 600) * (e.shiftKey ? 10 : 2); if (!by) return; e.preventDefault(); place(i, q[i][0] + by[0] * n, q[i][1] + by[1] * n); });
    });
    box.append(area, ...dots);
    ui.corners.replaceChildren(el('h4', { className: 'section-title', text: 'Put the corners on the corners of the paper' }), el('p', { className: 'note', text: 'The photo is then made straight, as if taken from above. The outer corners of the building work too.' }), holder, said, el('div', { className: 'plan-row' }, use, el('button', { type: 'button', className: 'btn btn-outline', text: 'Use it as it is', on: { click: () => go(false) } })));
    show('corners', 'Straighten the photo');
    problem('');
    draw();
    use.focus();
  }
  const paper = (w, h) => { const c = el('canvas', { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) }), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return { c, x }; };
  // A camera's file name is no name for a home
  function homeName(name) {
    const s = E.text(String(name).replace(/\.[^.]*$/, '').replace(/[_-]+/g, ' '), 40);
    return /\p{L}{3}/u.test(s) && !/^(img|image|dsc|pxl|scan|screenshot|whatsapp|document|download|untitled)/i.test(s) ? s[0].toUpperCase() + s.slice(1) : 'My home';
  }

  // The PDF reader is only fetched when somebody brings a PDF. The worker runs from a copy
  // whose content was checked, and nothing written in the file itself is ever run.
  let pdfCode = null;
  function loadPdfCode() {
    pdfCode = pdfCode || Promise.all([
      new Promise((ok, no) => document.head.append(el('script', { src: PDF_CODE[0], integrity: PDF_CODE[1], crossOrigin: 'anonymous', on: { load: ok, error: no } }))),
      fetch(PDF_WORKER[0], { integrity: PDF_WORKER[1] }).then(r => (r.ok ? r.blob() : Promise.reject(new Error('worker'))))
    ]).then(([, blob]) => URL.createObjectURL(new Blob([blob], { type: 'text/javascript' }))).catch(() => { pdfCode = null; throw plainError('PDFs need the internet the first time, and it could not be reached. Try again, or use a picture of the plan.'); });
    return pdfCode;
  }
  function closePdf() { const was = pdf; pdf = null; if (was) { store(() => was.task.destroy()); was.port.terminate(); } }

  async function openPdf(bytes, still) {
    const code = await loadPdfCode(), lib = window.pdfjsLib;
    if (!still()) return;
    const port = new Worker(code), worker = new lib.PDFWorker({ port });
    const task = lib.getDocument({ data: bytes, worker, isEvalSupported: false, enableXfa: false, disableAutoFetch: true, disableStream: true, stopAtErrors: false, maxImageSize: 1.2e8 });
    const now = pdf = { task, port, file: null, shown: 0, page: 1, best: -1, picked: false };
    task.onPassword = () => { now.locked = true; store(() => task.destroy()); }; // asking for passwords is not our business
    try { now.file = await task.promise; } catch (e) {
      if (still()) throw plainError(now.locked || (e && e.name === 'PasswordException') ? 'This PDF is locked with a password. Save a copy without the password and try again.' : 'This PDF is damaged and cannot be opened.');
      return;
    }
    if (!still()) return;
    if (!now.file.numPages) throw plainError('This PDF has no pages.');
    if (now.file.numPages === 1) { await readPage(); return; }
    ui.pages.replaceChildren();
    show('pages', 'Home from a plan');
    await showPages();
  }

  const drawPage = async (page, side) => {
    const base = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: Math.min(side / Math.max(base.width, base.height, 1), 20) }), p = paper(viewport.width, viewport.height);
    await page.render({ canvasContext: p.x, viewport, annotationMode: 0 }).promise; // 0: no links, forms or notes
    return { ...p, viewport };
  };
  async function showPages() {
    const now = pdf, last = Math.min(now.file.numPages, now.shown + PAGES), first = now.shown + 1;
    now.shown = last;
    ui.more.hidden = last === now.file.numPages;
    ui.pageNote.textContent = last < now.file.numPages ? `Showing ${last} of ${now.file.numPages} pages.` : '';
    const add = [];
    for (let n = first; n <= last; n++) {
      const b = el('button', { type: 'button', className: 'plan-page', 'data-page': n, on: { click: () => { now.picked = true; pickPage(n); }, dblclick: () => readPage() } }, el('span', { className: 'plan-thumb' }), el('span', { text: `Page ${n}` }));
      add.push(b);
      ui.pages.append(b);
    }
    pickPage(now.page);
    for (let n = first; n <= last; n++) {
      try {
        const page = await now.file.getPage(n), p = await drawPage(page, 480), { width, height } = p.c;
        if (pdf !== now) return;
        const look = E.planLook(p.x.getImageData(0, 0, width, height).data, width, height);
        add[n - first].firstChild.append(p.c);
        if (look > now.best) { now.best = look; if (!now.picked) pickPage(n); }
      } catch (e) { if (pdf !== now) return; add[n - first].firstChild.textContent = '?'; } // one bad page does not stop the others
    }
  }
  function pickPage(n) { pdf.page = n; ui.pages.querySelectorAll('[data-page]').forEach(b => { const on = +b.dataset.page === n; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); }); }

  async function readPage() {
    const now = pdf, mine = ++job, still = () => mine === job && pdf === now, back = text => { if (now.file.numPages > 1) { show('pages', 'Home from a plan'); problem(text); } else chooseFile(text); };
    waiting('Opening the page');
    try {
      const page = await now.file.getPage(now.page), p = await drawPage(page, LONG_SIDE), words = await page.getTextContent().catch(() => ({ items: [] }));
      if (!still()) return;
      const texts = words.items.filter(t => t.str && t.str.trim() && t.transform).slice(0, 6000).map(t => E.textBox(p.viewport.transform, t)).filter(t => [t.x, t.y, t.w, t.h].every(Number.isFinite));
      await readPicture(p, texts, still);
    } catch (e) { if (still()) back(e.plain ? e.message : 'This page could not be drawn. Try another page, or a picture of the plan.'); }
  }

  // Every 4th dot of every 4th row is enough to see that there is nothing
  function isBlank({ data, width, height }) {
    let lo = 255, hi = 0;
    for (let y = 0; y < height; y += 2) for (let x = y % 4; x < width; x += 3) { const v = data[(y * width + x) * 4 + 1]; if (v < lo) lo = v; if (v > hi) hi = v; }
    return hi - lo < 24;
  }
  // The reader works beside the page, so Close and Skip answer at once and a hard picture can be given up.
  // Gives the draft, or null when it was stopped or took too long.
  const READ_LIMIT = 30000;
  function readWalls(input) {
    const src = (document.querySelector('script[src*="planread.js"]') || {}).src;
    let worker = null;
    try { worker = new Worker(src); } catch (e) { return Promise.resolve(PlanReader.read(input)); }
    return new Promise((ok, no) => {
      const end = (fn, v) => { clearTimeout(timer); worker.terminate(); if (reading === stop) reading = null; fn(v); }, stop = reading = () => end(ok, null), timer = setTimeout(stop, READ_LIMIT);
      worker.onmessage = e => (e.data.draft ? end(ok, e.data.draft) : end(no, new Error(e.data.error)));
      worker.onerror = e => end(no, new Error(e.message || 'worker'));
      worker.postMessage(input);
    });
  }
  async function readPicture(page, texts, still) {
    const { width, height } = page.c, dots = page.x.getImageData(0, 0, width, height), input = { width, height, data: dots.data, texts };
    if (isBlank(dots)) throw plainError('There is nothing to see on this page.');
    waiting('Reading the walls');
    let draft = null;
    try {
      draft = await readWalls(input);
      if (!still()) return;
      if (!draft) notice = { walls: true, text: 'This picture takes too long to read. Draw the walls on it, or use a cleaner picture.' };
      else if (draft.tooMany) notice = { walls: true, text: 'This picture has too many lines for a plan. Draw the walls on it, or use a cleaner picture.' };
    } catch (e) { if (!still()) return; console.warn('Plan not read:', e); }
    // The file says little about its rooms: read the names in the picture, then everything once more with them
    if (draft && draft.walls.length && draft.labels.length < 2) {
      waiting('Reading the names of the rooms');
      ui.done.hidden = ui.skip.hidden = false; ui.done.removeAttribute('value');
      try {
        const words = await PlanWords.read(page.c, { progress: ({ stage, done }) => { if (still() && stage === 'read') ui.done.value = done; } });
        if (!still()) return;
        if (words.length) { waiting('Reading the walls'); draft = (await readWalls({ ...input, texts: [...texts, ...words] })) || draft; }
      } catch (e) { if (!still()) return; console.warn('Names not read:', e); notice = { text: 'The names in the picture were not read. That needs the internet the first time.' }; }
      if (!still()) return;
    }
    if (draft && draft.walls && draft.walls.length) PlanAsk.fill(draft, PlanReader); // no size read: a guess stands in for it
    const start = E.clean(draft && draft.walls ? draft : { size: [width, height] });
    // The reader straightens crooked scans; the picture under its walls has to turn with them
    let sheet = page.c;
    if (start.angle) {
      const t = paper(...start.size);
      t.x.translate(t.c.width / 2, t.c.height / 2); t.x.rotate(start.angle * Math.PI / 180); t.x.drawImage(page.c, -width / 2, -height / 2);
      sheet = t.c;
    }
    const blob = await new Promise(done => sheet.toBlob(done, 'image/jpeg', 0.88));
    if (!still()) return;
    if (asVenue) start.venue = { guests: null };
    check(start, blob && URL.createObjectURL(blob));
  }

  // ================================================================== the check screen
  function check(start, url) {
    dropPicture();
    picture = url;
    ui.image = ui.shapes = null; ui.art.replaceChildren();
    hist = E.history(start);
    view = null; selected = null; drag = null; ghost = null; measuring = null; fitted = true; setBusy(false);
    show('check', home ? 'Change the plan' : 'Check the plan');
    ui.nameRow.hidden = ui.furnishRow.hidden = !!home;
    ui.go.textContent = goText();
    ui.rooms.replaceChildren(); ui.roomRows = [];
    ui.parts.box.open = ui.walls.box.open = false;
    ui.check.scrollTop = ui.scroll.scrollTop = 0;
    setTool(doc().walls.length && !doc().scale.x ? 'measure' : 'select');
    refresh();
    fitAll();
    ui.stage.focus();
  }
  function dropPicture() { if (picture) URL.revokeObjectURL(picture); picture = null; }

  const say = text => { ui.hint.textContent = text; saidUntil = Date.now() + 4000; setTimeout(() => { if (Date.now() >= saidUntil) showHint(); }, 4050); };
  const showHint = () => { saidUntil = 0; ui.hint.textContent = TOOLS.find(t => t[0] === tool)[3]; };
  function setTool(id) {
    tool = id; ghost = null; drag = null; measuring = null;
    if (id !== 'select') selected = null;
    ui.tools.querySelectorAll('button').forEach(b => { const on = b.dataset.planTool === id; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    ui.stage.dataset.tool = id;
    showHint();
    if (hist) { fillBar(); draw(); }
  }

  // Every edit goes through here: one undo step, then rooms, lists and picture again
  function edit(fn) { const out = hist.change(fn); refresh(); return out; }
  const goText = () => (!home ? 'Make it 3D' : doc().venue ? 'Update the venue' : 'Update the home');
  function setVenue(on) { if (on === !!doc().venue) return; edit(d => { if (on) d.venue = { guests: null }; else delete d.venue; }); }
  function fillKind() {
    const { venue } = doc();
    ui.kinds.querySelectorAll('button').forEach(b => { const on = (b.dataset.kind === 'venue') === !!venue; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
    ui.guestRow.hidden = !venue;
    if (venue && document.activeElement !== ui.guests) ui.guests.value = venue.guests || (doc().scale.x && rooms.some(r => r.type === 'event') ? E.guestsFor(rooms) : '');
    ui.nameLabel.textContent = venue ? 'Name of the venue' : 'Name of the home';
    ui.furnishText.textContent = venue ? 'Add stage, tables and furniture' : 'Add basic furniture';
    if (!busy) ui.go.textContent = goText();
  }
  function step(way) { drag = null; measuring = null; if (hist[way]()) { selected = null; refresh(); } }
  function refresh() {
    try { rooms = E.roomsOf(doc(), PlanReader); } catch (e) { console.warn('Rooms not found:', e); rooms = []; }
    ui.undo.disabled = !hist.canUndo;
    ui.redo.disabled = !hist.canRedo;
    fillKind(); fillWarnings(); fillRooms(); ui.parts.fill(); ui.walls.fill(); fillBar(); draw();
  }

  // -------------------------------------------------------------------- the side list
  function fillWarnings() {
    const d = doc(), out = [], asks = [], warn = (text, name, fn, must) => out.push(el('div', { className: `plan-warning${must ? '' : ' soft'}` }, el('span', { text }), name ? el('button', { type: 'button', className: 'btn btn-outline', text: name, on: { click: fn } }) : null));
    if (notice && (!notice.walls || !d.walls.length)) warn(notice.text, null, null, !!notice.walls);
    if (!d.walls.length) warn('No walls were found. Draw them on the picture.', 'Draw walls', () => setTool('wall'), true);
    else if (!rooms.length) warn('No closed room yet. Draw the walls that are missing.', 'Draw walls', () => setTool('wall'), true);
    if (home) ui.ask.node.hidden = true; else ui.ask.fill();
    (d.outside || []).slice(0, 3).forEach(l => warn(`“${E.tidy(l.name)}” has no walls around it and is left out. Draw walls to make it a room.`, 'Draw walls', () => setTool('wall')));
    const much = E.tooMuch(d, rooms);
    much.forEach(text => warn(text, /measured/.test(text) ? 'Measure' : null, () => setTool('measure'), true));
    [['door', 'door'], ['window', 'window'], ['open', 'opening']].forEach(([type, word]) => {
      const at = d.openings.map((o, i) => (o.type === type && !o.sure ? i : -1)).filter(i => i >= 0);
      if (at.length) asks.push(el('button', { type: 'button', className: 'plan-asks', text: `Check ${at.length} ${word}${at.length === 1 ? '' : 's'}`, on: { click: () => select({ kind: 'opening', i: at[0] }, true) } }));
    });
    const guessed = rooms.filter(r => r.guess), blank = rooms.filter(r => r.type === 'custom' && !r.typed && !r.own && !r.label);
    if (guessed.length) asks.push(el('button', { type: 'button', className: 'plan-asks', text: `Check ${guessed.length} room type${guessed.length === 1 ? '' : 's'}`, on: { click: () => showRoom(guessed[0]) } }));
    if (asks.length) out.push(el('div', { className: 'plan-row' }, ...asks));
    if (d.walls.length) E.openToOutside(d, rooms).slice(0, 3).forEach(l => warn(`“${E.tidy(l.name)}” is open to the outside. Close it with a wall.`, 'Show', () => { setTool('wall'); lookAt([l.x, l.y]); }));
    if (d.scale.x && blank.length && ui.furnish.checked && !home) warn('Choose what each room is, or it stays empty.', 'Show', () => showRoom(blank[0]));
    if (d.venue && rooms.length && !rooms.some(r => r.type === 'event')) warn('No room is an event hall. Choose “Event hall” for the room with the stage.', 'Show', () => showRoom([...rooms].sort((a, b) => boxArea(b) - boxArea(a))[0]));
    if (d.slanted) {
      const n = d.slanted.length;
      warn(n === 1 ? '1 slanted wall was seen but not read. The dashed line shows it. Only straight walls can be built.' : `${n} slanted walls were seen but not read. The dashed lines show them. Only straight walls can be built.`, 'Show', () => { const [x0, y0, x1, y1] = d.slanted[shownSlant++ % n]; lookAt([(x0 + x1) / 2, (y0 + y1) / 2]); });
    }
    E.doorless(d, rooms).slice(0, 3).forEach(r => warn(`“${r.name}” has no door.`, 'Add door', () => { setTool('door'); lookAt(r.at); }));
    if (rooms.small) warn(rooms.small === 1 ? '1 area is narrower than 0.5 m and is left out.' : `${rooms.small} areas are narrower than 0.5 m and are left out.`);
    ui.warnings.replaceChildren(...out);
    ui.go.disabled = busy || !d.scale.x || !rooms.length || !!much.length;
    ui.total.textContent = rooms.length ? `${rooms.length} room${rooms.length === 1 ? '' : 's'}${d.scale.x ? `, ${showArea(rooms.reduce((s, r) => s + r.area, 0))}` : ''}` : '';
  }

  // Rows stay in place while their text changes, so typing and Tab are not disturbed
  function fillRooms() {
    while (ui.roomRows.length > rooms.length) ui.roomRows.pop().box.remove();
    while (ui.roomRows.length < rooms.length) { const row = roomRow(ui.roomRows.length); ui.roomRows.push(row); ui.rooms.append(row.box); }
    ui.roomRows.forEach((row, i) => row.update(rooms[i]));
  }
  function showRoom(r) { const i = rooms.indexOf(r); if (i < 0) return; select({ kind: 'room', i }, true, true); ui.roomRows[i].box.scrollIntoView({ block: 'nearest' }); ui.roomRows[i].type.focus(); }
  function roomRow(i) {
    const name = el('input', { className: 'field', maxLength: 40, 'aria-label': 'Room name', on: { change: () => { if (name.value !== rooms[i].name) edit(d => E.nameRoom(d, rooms[i], { name: name.value })); name.value = rooms[i].name; }, keydown: e => { if (e.key === 'Enter') name.blur(); } } });
    const type = el('select', { className: 'field', 'aria-label': 'Room type', on: { change: () => edit(d => E.nameRoom(d, rooms[i], { type: type.value })) } }, ...E.TYPES.map(t => el('option', { value: t, text: t === 'custom' ? 'Other room' : t === 'event' ? 'Event hall' : ROOM_TYPES[t].name })));
    const guess = el('div', { className: 'plan-guess' }, el('span', { text: 'The type is a guess.' }), el('button', { type: 'button', className: 'btn btn-outline', text: 'This is right', on: { click: () => { edit(d => E.nameRoom(d, rooms[i], { type: rooms[i].type })); type.focus(); } } }));
    const size = el('p', { className: 'note' }), split = el('div', { className: 'plan-split' }, el('span', { className: 'note', text: 'Two names in one open area. Draw a room line or a wall between them to get two rooms.' }), el('button', { type: 'button', className: 'btn btn-outline', text: 'Draw a room line', on: { click: () => { setTool('line'); lookAt(rooms[i].at); } } }));
    const box = el('div', { className: 'plan-room', on: { focusin: () => { if (tool === 'select') select({ kind: 'room', i }); } } }, el('div', { className: 'plan-room-top' }, name, type), guess, size, split);
    return {
      box, name, type,
      update(r) {
        if (document.activeElement !== name || name.value === '') name.value = r.name;
        type.value = r.type;
        guess.hidden = !r.guess;
        size.textContent = r.size ? `${sizeText(r.size[0])} × ${sizeText(r.size[1])}, ${showArea(r.area)}` : '';
        size.hidden = !r.size;
        split.hidden = !r.joined;
        box.classList.toggle('active', !!selected && selected.kind === 'room' && selected.i === i);
      }
    };
  }

  const lengthText = r => { const m = E.metres(doc(), E.axis(r), E.longOf(r)); return m ? sizeText(m) : ''; };
  function part(title, kind) {
    const count = el('span', { className: 'note' }), rows = el('div', { className: 'item-list' });
    const box = el('details', { className: 'plan-part', on: { toggle: () => fill() } }, el('summary', {}, el('span', { text: title }), count, icon('chevron')), rows);
    function fill() {
      const d = doc(), all = kind === 'wall' ? d.walls.map(r => ({ name: 'Wall', r })) : d.openings.map(o => ({ name: KIND_NAMES[o.type], r: o.rect, sure: o.sure }));
      count.textContent = all.length;
      while (rows.children.length > (box.open ? all.length : 0)) rows.lastChild.remove(); // a closed list costs nothing
      if (!box.open) return;
      const nth = {};
      all.forEach((x, i) => {
        if (!rows.children[i]) rows.append(el('div', { className: 'item-row' }, el('button', { type: 'button', className: 'item-row-main', on: { click: () => select({ kind, i }, true, true) } }, el('span'), el('span', { className: 'note' })), el('button', { type: 'button', className: 'btn-close', title: 'Delete', 'aria-label': 'Delete', on: { click: () => removeThis({ kind, i }) } }, icon('trash'))));
        const row = rows.children[i], [main] = row.children, len = lengthText(x.r);
        main.children[0].textContent = `${x.name} ${nth[x.name] = (nth[x.name] || 0) + 1}`;
        main.children[1].textContent = x.sure === false ? 'Not sure, please check' : len;
        const on = !!selected && selected.kind === kind && selected.i === i;
        row.classList.toggle('active', on);
        main.setAttribute('aria-pressed', on);
      });
    }
    return { box, fill };
  }

  // ---------------------------------------------------------- the thing that is selected
  function select(sel, look = false, keepFocus = false) {
    if (sel && tool !== 'select') { setTool('select'); }
    measuring = null;
    selected = sel;
    if (sel && look) lookAt(E.middle(rectOf(sel)));
    if (sel && sel.kind !== 'room') { const under = E.toScreen(view, 0, rectOf(sel)[3])[1] - (stageSize()[1] - 120); if (under > 0) { view = { ...view, y: view.y + under / view.k }; keepNear(); } } // the bar would cover it
    if (sel && look && !keepFocus) ui.stage.focus();
    ui.roomRows.forEach((row, i) => row.box.classList.toggle('active', !!sel && sel.kind === 'room' && sel.i === i));
    ui.parts.fill(); ui.walls.fill(); fillBar(); draw();
  }
  const rectOf = sel => (sel.kind === 'wall' ? doc().walls[sel.i] : sel.kind === 'opening' ? doc().openings[sel.i].rect : rooms[sel.i].box);
  function removeThis(sel) {
    if (!sel || sel.kind === 'room') return;
    selected = null; drag = null; // it may be on the move
    edit(d => E.remove(d, sel));
    ui.stage.focus();
  }
  function shift(by) { const i = selected.i; edit(d => E.moveOpening(d, i, by)); selected = { kind: 'opening', i }; fillBar(); draw(); }
  function startMeasure(rect) { measuring = { a: E.axis(rect), rect }; selected = null; fillBar(); draw(); const f = ui.bar.querySelector('input'); if (f) f.focus(); }

  function fillBar() {
    const d = doc(), focus = ui.bar.contains(document.activeElement) ? document.activeElement.dataset.k : null, out = [];
    const button = (k, text, fn, cls = 'btn btn-outline', ...inside) => el('button', { type: 'button', className: cls, 'data-k': k, on: { click: fn } }, ...inside, el('span', { text }));
    if (measuring) {
      const m = E.metres(d, measuring.a, E.longOf(measuring.rect));
      const field = el('input', { className: 'field', 'data-k': 'len', maxLength: 20, autocomplete: 'off', placeholder: lengthUnit === 'ft' ? '12\'6"' : '3.8', 'aria-label': 'Real length', value: m ? (lengthUnit === 'ft' ? (m / FT).toFixed(1) : m.toFixed(2)) : '' });
      const unit = el('select', { className: 'field', 'data-k': 'unit', 'aria-label': 'Unit' }, el('option', { value: 'ft', text: 'ft' }), el('option', { value: 'm', text: 'm' }));
      unit.value = lengthUnit;
      const set = e => {
        e.preventDefault();
        const v = E.typedLength(field.value, unit.value), { a, rect } = measuring;
        if (!v) { say('Type a length, such as 12\'6" or 3.8 m.'); field.focus(); return; }
        measuring = null;
        edit(q => E.setScale(q, a, E.longOf(rect), v));
        setTool('select');
        ui.stage.focus();
        say(d.measured.x && d.measured.y ? 'Size set.' : 'Size set. If the rooms still look wrong, measure in the other direction too.');
      };
      out.push(el('form', { className: 'plan-measure', on: { submit: set } }, el('strong', { text: 'How long is this really?' }), field, unit, el('button', { type: 'submit', className: 'btn btn-primary', 'data-k': 'set', text: 'Set' }), button('no', 'Cancel', () => { measuring = null; fillBar(); draw(); ui.stage.focus(); }, 'btn btn-quiet')));
    } else if (selected && selected.kind !== 'room') {
      const { kind, i } = selected, rect = rectOf(selected), a = E.axis(rect);
      if (kind === 'wall') {
        out.push(el('div', { className: 'plan-bar-name' }, el('strong', { text: 'Wall' }), el('span', { className: 'note', text: lengthText(rect) })));
        ['door', 'window', 'open'].forEach(type => out.push(button(type, `Add ${KIND_NAMES[type].toLowerCase()}`, () => { const n = edit(q => E.placeOpening(q, i, E.middle(rect), type)); select({ kind: 'opening', i: n }); })));
      } else {
        const o = d.openings[i], m = E.metres(d, a, E.longOf(rect));
        out.push(el('div', { className: 'budget-tabs-bar plan-kinds', role: 'group', 'aria-label': 'Kind' }, ...['door', 'window', 'open'].map(type => { const b = button(type, KIND_NAMES[type], () => edit(q => E.setKind(q, i, type)), `b-tab-btn2${o.type === type ? ' active' : ''}`); b.setAttribute('aria-pressed', o.type === type); return b; })));
        if (m) {
          const field = el('input', { className: 'field', type: 'number', min: 0, step: 'any', inputMode: 'decimal', 'data-k': 'width', value: lengthUnit === 'ft' ? (m / FT).toFixed(1) : m.toFixed(2), on: { change: () => { const v = toMetres(parseFloat(field.value)); if (v > 0.1 && v < 30) edit(q => E.moveOpening(q, i, 0, E.pixels(q, a, v))); else fillBar(); } } });
          out.push(el('label', { className: 'plan-width' }, el('span', { className: 'note', text: `Width in ${lengthUnit}` }), field));
        }
        if (!o.sure) out.push(button('ok', 'This is right', () => { edit(q => E.setKind(q, i, q.openings[i].type)); const next = doc().openings.findIndex(q => !q.sure); select(next < 0 ? null : { kind: 'opening', i: next }, true); }, 'btn btn-primary'));
      }
      out.push(button('real', 'Set real length', () => startMeasure(rect)), el('button', { type: 'button', className: 'btn-close', 'data-k': 'bin', title: 'Delete', 'aria-label': 'Delete', on: { click: () => removeThis(selected) } }, icon('trash')));
    }
    ui.bar.replaceChildren(...out);
    ui.bar.hidden = !out.length;
    if (focus) { const same = ui.bar.querySelector(`[data-k="${focus}"]`); (same || ui.stage).focus(); }
  }

  // ---------------------------------------------------------------- looking around
  const stageSize = () => [ui.stage.clientWidth || 600, ui.stage.clientHeight || 400];
  const spotOf = e => { const r = ui.stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // The plan itself, not the whole sheet: a PDF page can hold a lot of other things
  // and below the hint.
  function fitAll() { const e = E.extent(doc()), m = Math.max(e[2] - e[0], e[3] - e[1]) * 0.03, [W, H] = stageSize(), top = 46; view = E.fit([e[0] - m, e[1] - m, e[2] + m, e[3] + m], W, H - top, W < 500 ? 4 : 14); view.y -= top / view.k; fitted = true; draw(); }
  function keepNear() { const [W, H] = stageSize(), [w, h] = doc().size; view.x = clamp(view.x, -W / view.k * 0.7, w - W / view.k * 0.3); view.y = clamp(view.y, -H / view.k * 0.7, h - H / view.k * 0.3); fitted = false; }
  function zoomAt(sx, sy, k) { const [W, H] = stageSize(), least = Math.min(W / doc().size[0], H / doc().size[1]) * 0.6; view = E.zoom(view, sx, sy, clamp(k, least, 12)); keepNear(); draw(); }
  function zoomBy(f) { const [W, H] = stageSize(); zoomAt(W / 2, H / 2, view.k * f); }
  function lookAt(p) {
    const [W, H] = stageSize(), [x, y] = E.toScreen(view, ...p);
    if (x < 40 || y < 40 || x > W - 40 || y > H - 110) { view = { ...view, x: p[0] - W / 2 / view.k, y: p[1] - H * 0.4 / view.k }; keepNear(); }
    if (ui.stage.getBoundingClientRect().top < 0) ui.stage.scrollIntoView({ block: 'nearest' });
    draw();
  }

  // ------------------------------------------------------------------ mouse and fingers
  const fingers = new Map();
  const reachOf = e => (e.pointerType === 'touch' ? 18 : 10) / view.k;
  const lineFor = (from, to, reach) => (tool === 'line' ? E.straight(doc(), from, to, reach, E.lineThickness(doc()), false) : tool === 'wall' ? E.straight(doc(), from, to, reach, E.wallThickness(doc()), true) : E.straight(doc(), from, to, reach * 0.7, 4 / view.k, false));

  function onDown(e) {
    if (e.button > 1 || !view) return;
    const s = spotOf(e), p = E.toPlan(view, ...s);
    store(() => ui.stage.setPointerCapture(e.pointerId));
    fingers.set(e.pointerId, s);
    if (e.button === 1) e.preventDefault(); // no autoscroll
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; drag = { kind: 'pinch', far: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k: view.k, mid: E.toPlan(view, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; ghost = null; draw(); return; }
    if (fingers.size > 2) return;
    const under = E.hit(doc(), p, reachOf(e)), base = { from: p, start: s, reach: reachOf(e), under, moved: false };
    if (e.button === 0 && ['wall', 'line', 'measure'].includes(tool)) { measuring = null; drag = { ...base, kind: 'draw', rect: null }; fillBar(); } else if (e.button === 0 && tool === 'select' && under && under.kind === 'opening') drag = { ...base, kind: 'slide', by: 0 };
    else drag = { ...base, kind: 'pan', view: { ...view } };
  }

  function onMove(e) {
    if (!view) return;
    const s = spotOf(e), p = E.toPlan(view, ...s);
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, s);
    if (!drag) {
      const under = e.pointerType !== 'touch' && E.hit(doc(), p, reachOf(e));
      ui.stage.classList.toggle('over', !!under && ['select', 'door', 'window', 'open'].includes(tool));
      const was = ghost;
      ghost = KIND_NAMES[tool] && under ? (under.kind === 'wall' ? E.spot(doc().walls[under.i], p, E.openingLength(doc(), doc().walls[under.i], tool)) : doc().openings[under.i].rect) : null;
      if (ghost || was) draw();
      return;
    }
    if (drag.kind === 'pinch') {
      if (fingers.size < 2) return;
      const [a, b] = [...fingers.values()], k = clamp(drag.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / drag.far, 0.05, 12);
      view = { k, x: drag.mid[0] - (a[0] + b[0]) / 2 / k, y: drag.mid[1] - (a[1] + b[1]) / 2 / k };
      keepNear(); draw();
      return;
    }
    if (!drag.moved && Math.hypot(s[0] - drag.start[0], s[1] - drag.start[1]) < (e.pointerType === 'touch' ? 9 : 4)) return;
    drag.moved = true;
    if (drag.kind === 'pan') { view = { ...view, x: drag.view.x - (s[0] - drag.start[0]) / view.k, y: drag.view.y - (s[1] - drag.start[1]) / view.k }; keepNear(); } else if (drag.kind === 'draw') drag.rect = lineFor(drag.from, p, drag.reach);
    else { // slide a door along its wall: tried on a copy, done when let go
      const a = E.axis(rectOf(drag.under)), copy = JSON.parse(JSON.stringify(doc()));
      drag.by = p[a] - drag.from[a];
      E.moveOpening(copy, drag.under.i, drag.by);
      drag.rect = copy.openings[drag.under.i].rect;
    }
    draw();
  }

  function onUp(e) {
    if (!fingers.delete(e.pointerId) || !drag) return;
    const was = drag, p = E.toPlan(view, ...spotOf(e));
    if (was.kind === 'pinch') { if (!fingers.size) drag = null; return; } // the finger that stays does nothing
    drag = null;
    if (was.kind === 'draw') {
      if (!was.moved || !was.rect) say(tool === 'measure' ? 'Drag from one end to the other.' : 'Drag from where it starts to where it ends.');
      else if (tool === 'measure') startMeasure(was.rect);
      else { const id = tool; edit(d => (id === 'wall' ? E.addWall : E.addLine)(d, was.rect)); }
      draw();
      return;
    }
    if (was.kind === 'slide' && was.moved) { const i = was.under.i; edit(d => E.moveOpening(d, i, was.by)); select({ kind: 'opening', i }); return; }
    if (was.moved) return;
    if (KIND_NAMES[tool]) {
      const { under } = was, type = tool;
      if (!under) { say('Click on a wall.'); return; }
      ghost = null;
      edit(d => { if (under.kind === 'wall') E.placeOpening(d, under.i, p, type); else E.setKind(d, under.i, type); });
      return;
    }
    if (was.under) { select(was.under); return; }
    const inside = rooms.map((r, i) => ({ r, i })).filter(({ r }) => holds(r, p)).sort((a, b) => boxArea(a.r) - boxArea(b.r))[0];
    select(inside ? { kind: 'room', i: inside.i } : null);
    if (inside) ui.roomRows[inside.i].box.scrollIntoView({ block: 'nearest' });
  }
  const boxArea = r => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]);
  const { cutBox, holds } = E;

  // ------------------------------------------------------------------------ keyboard
  function onKey(e) {
    e.stopPropagation(); // the room behind has keys of its own
    if (busy && e.key !== 'Escape') return;
    const typing = e.target.closest('input, textarea, select'), mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase(), run = fn => { e.preventDefault(); fn(); };
    if (key === 'escape') {
      run(() => {
        if (hist && (drag || measuring)) { drag = null; measuring = null; fillBar(); draw(); ui.stage.focus(); } else if (typing && typing.type !== 'checkbox') typing.blur();
        else if (hist && tool !== 'select') setTool('select'); else if (selected) select(null); else leave();
      });
      return;
    }
    if (!hist || ui.check.hidden || typing) return;
    if (mod && key === 'z') { run(() => step(e.shiftKey ? 'redo' : 'undo')); return; }
    if (mod && key === 'y') { run(() => step('redo')); return; }
    if (mod || e.altKey) return;
    if ((key === 'delete' || key === 'backspace') && selected && selected.kind !== 'room') { run(() => removeThis(selected)); return; }
    const by = { arrowleft: [0, -1], arrowright: [0, 1], arrowup: [1, -1], arrowdown: [1, 1] }[key];
    if (by && e.target.closest('.plan-stage, .plan-bar, .plan-part')) {
      if (selected && selected.kind === 'opening') { if (E.axis(rectOf(selected)) === by[0]) run(() => shift(by[1] * (E.pixels(doc(), by[0], 0.05) || 3))); else e.preventDefault(); } else if (e.target === ui.stage) run(() => { view[by[0] ? 'y' : 'x'] += by[1] * 60 / view.k; keepNear(); draw(); });
      return;
    }
    if (e.target !== ui.stage) return;
    if (key === '+' || key === '=') run(() => zoomBy(1.4)); else if (key === '-') run(() => zoomBy(1 / 1.4)); else if (key === '0') run(fitAll);
  }

  // -------------------------------------------------------------------------- drawing
  function draw() { if (!frame && ui && !ui.check.hidden) frame = requestAnimationFrame(() => { frame = 0; if (hist && view) paint(); }); }
  const rectAt = (r, cls) => svg('rect', { x: r[0], y: r[1], width: r[2] - r[0], height: r[3] - r[1], class: cls });
  const pathOf = (d, cls) => svg('path', { d, class: cls });

  function paint() {
    const d = doc(), [W, H] = stageSize(), px = 1 / view.k, out = [];
    ui.art.setAttribute('viewBox', `${view.x} ${view.y} ${W * px} ${H * px}`);
    if (picture && !ui.image) { ui.image = svg('image', { href: picture, class: 'plan-picture', preserveAspectRatio: 'none' }); ui.shapes = svg('g'); ui.art.replaceChildren(ui.image, ui.shapes); }
    if (!ui.shapes) { ui.shapes = svg('g'); ui.art.replaceChildren(ui.shapes); }
    if (ui.image) { ui.image.setAttribute('width', d.size[0]); ui.image.setAttribute('height', d.size[1]); }

    const lit = selected && selected.kind === 'room' && rooms[selected.i];
    if (lit) { out.push(rectAt(lit.box, 'plan-lit')); const c = cutBox(lit); if (c) out.push(rectAt(c, 'plan-unlit')); }
    d.walls.forEach(r => out.push(rectAt(r, 'plan-wall')));
    d.openings.forEach((o, i) => drawOpening(o, drag && drag.kind === 'slide' && drag.under.i === i && drag.rect, out));
    (d.slanted || []).forEach(([x0, y0, x1, y1]) => out.push(pathOf(`M${x0} ${y0}L${x1} ${y1}`, 'plan-slanted')));
    rooms.forEach(r => drawName(r, px, out));
    d.openings.filter(o => !o.sure).forEach(o => { const [x, y] = E.middle(o.rect); out.push(svg('circle', { cx: x, cy: y, r: 9 * px, class: 'plan-ask' }), Object.assign(svg('text', { x, y: y + 4.5 * px, 'font-size': 13 * px, class: 'plan-ask-text' }), { textContent: '?' })); });
    const around = (r, cls) => { const m = 4 * px; out.push(rectAt([r[0] - m, r[1] - m, r[2] + m, r[3] + m], cls)); };
    if (selected && selected.kind !== 'room') around(drag && drag.kind === 'slide' && drag.rect ? drag.rect : rectOf(selected), 'plan-chosen');
    if (ghost) around(ghost, 'plan-ghost');
    const line = drag && drag.kind === 'draw' ? drag.rect : measuring && measuring.rect;
    if (line) drawLine(line, drag ? tool : 'measure', px, out);
    ui.shapes.replaceChildren(...out);
  }

  function drawOpening(o, moved, out) {
    const r = moved || o.rect, a = E.axis(r), [mx, my] = E.middle(r), flat = p => (a ? [p[1], p[0]] : p).join(' '), at = a ? mx : my; // flat: along, across
    if (o.type === 'open') { out.push(pathOf(`M${flat([r[a], at])}L${flat([r[a + 2], at])}`, 'plan-open')); return; }
    out.push(rectAt(r, `plan-${o.type}`));
    if (o.type === 'window') { out.push(pathOf(`M${flat([r[a], at])}L${flat([r[a + 2], at])}`, 'plan-glass')); return; }
    if (!o.leaf || moved) return;
    // The leaf and the quarter circle it swings through
    const first = Math.abs(o.leaf[a] - r[a]) <= Math.abs(o.leaf[a] - r[a + 2]), pin = [], end = [];
    pin[a] = first ? r[a] : r[a + 2]; end[a] = first ? r[a + 2] : r[a]; pin[1 - a] = end[1 - a] = at;
    const [lx, ly] = [o.leaf[0] - pin[0], o.leaf[1] - pin[1]], far = Math.hypot(lx, ly), turn = lx * (end[1] - pin[1]) - ly * (end[0] - pin[0]) > 0 ? 1 : 0;
    out.push(pathOf(`M${pin.join(' ')}L${o.leaf.join(' ')}A${far} ${far} 0 0 ${turn} ${end.join(' ')}`, 'plan-leaf'));
  }
  // Names stay readable at any zoom, and are left out where they would not fit
  function drawName(r, px, out) {
    const wide = (r.box[2] - r.box[0]) / px, high = (r.box[3] - r.box[1]) / px, fs = Math.min(stageSize()[0] < 500 ? 12.5 : 15, wide / (r.name.length * 0.56));
    let [x, y] = r.at;
    const printed = r.labels.filter(l => l.size !== undefined && !Number.isInteger(l.named));
    if (printed.length === 1 && holds(r, [printed[0].x, printed[0].y])) ({ x, y } = printed[0]); // over the printed name, not beside it
    if (fs < 8 || high < 18) return;
    const text = (s, fz, dy, cls) => out.push(Object.assign(svg('text', { x, y: y + dy * px, 'font-size': fz * px, class: cls }), { textContent: s }));
    const size = r.size ? `${sizeText(r.size[0])} × ${sizeText(r.size[1])}` : '', small = Math.min(fs * 0.85, wide / (size.length * 0.52));
    const both = size && small >= 8 && high > 40;
    const half = Math.min(wide / 2, Math.max(r.name.length * fs * 0.25, both ? size.length * small * 0.22 : 0) + 5), top = both ? -18 : -10;
    x = clamp(x, r.box[0] + half * px, r.box[2] - half * px); // never across a wall
    out.push(rectAt([x - half * px, y + top * px, x + half * px, y + (both ? 20 : 11) * px], 'plan-tag'));
    text(r.name, fs, both ? -2 : 5, 'plan-name');
    if (both) text(size, small, 14, 'plan-size');
  }
  function drawLine(r, kind, px, out) {
    out.push(rectAt(r, `plan-new ${kind}`));
    const a = E.axis(r), m = E.metres(doc(), a, E.longOf(r)), [x, y] = E.middle(r);
    if (kind === 'measure') [a, a + 2].forEach(q => { const p = a ? [x, r[q]] : [r[q], y], t = 8 * px; out.push(pathOf(a ? `M${p[0] - t} ${p[1]}h${2 * t}` : `M${p[0]} ${p[1] - t}v${2 * t}`, 'plan-tick')); });
    if (m) out.push(Object.assign(svg('text', { x: a ? x + 34 * px : x, y: a ? y : y - 12 * px, 'font-size': 14 * px, class: 'plan-name' }), { textContent: sizeText(m) }));
  }

  // ================================================================= in, out and done
  const mayLeave = () => !hist || !hist.canUndo || confirm('Leave this plan? What you changed here will be lost.');
  function leave() { if (!busy && mayLeave()) ui.dialog.close(); }
  function cleanUp() {
    job++;
    stopReading(); closePdf(); dropPicture(); setBusy(false); fingers.clear();
    hist = null; view = null; home = null; selected = null; drag = null; measuring = null; ghost = null; notice = null;
    ui.image = ui.shapes = null; ui.art.replaceChildren(); ui.pages.replaceChildren();
  }

  function setBusy(on) { busy = on; ui.check.inert = on; ui.other.disabled = on; if (on) ui.undo.disabled = ui.redo.disabled = ui.go.disabled = true; }
  async function finish() {
    if (busy || ui.go.disabled) return;
    const mine = hist;
    setBusy(true);
    ui.go.textContent = doc().venue ? 'Building the venue' : 'Building the home';
    const d = doc(), was = home;
    try {
      await painted();
      if (hist !== mine) return;
      const plan = PlanReader.toPlan({ size: d.size, walls: d.walls, openings: d.openings, labels: d.labels, scale: d.scale, angle: d.angle, slanted: d.slanted }, rooms.map(r => ({ name: r.name, type: r.type, at: r.at })), { height: was && was.venue === !!d.venue ? was.height : d.venue ? HALL_HEIGHT : HEIGHT });
      if (d.venue) plan.venue = { guests: d.venue.guests || E.guestsFor(rooms) };
      if (!plan || !Array.isArray(plan.rooms) || !plan.rooms.length) throw new Error('no rooms');
      const lost = E.leftOut(plan, rooms, d);
      if (lost.length && !confirm(`These rooms cannot be built and are left out: ${lost.join(', ')}. Go on?`)) throw plainError('Nothing was built. Check the walls around the rooms that were left out.');
      const args = { name: E.text(ui.name.value, 40) || Home.freeName(d.venue ? 'My venue' : 'My home'), plan, furnish: ui.furnish.checked };
      const made = await (was ? Home.replan(was.id, E.keepIds(plan, rooms, d)) : Home.create(args));
      if (hist !== mine) return; // closed in the meantime
      if (made === false || made === null) throw plainError('The home could not be saved. This browser may be out of space.');
      ui.dialog.close();
    } catch (e) {
      console.warn('Home not made:', e);
      if (hist !== mine) return;
      setBusy(false);
      ui.go.textContent = goText();
      refresh();
      say(e.plain ? e.message : 'The home could not be made. Check the walls and try again.');
    }
  }

  function open() { if (!ui) build(); if (!ui.dialog.open) ui.dialog.showModal(); }
  let asVenue = false; // started from the event card of the start page
  function start(venue) { open(); home = null; asVenue = venue === true; ui.name.value = Home.freeName(asVenue ? 'My venue' : 'My home'); ui.furnish.checked = true; chooseFile(); }
  function editHome(h) {
    const plan = h && h.plan;
    open();
    home = { id: h.id, height: plan && plan.height >= 2 && plan.height <= 15 ? plan.height : HEIGHT, venue: !!(plan && plan.venue) };
    job++; notice = null;
    check(E.fromPlan(plan), null);
  }
  return { start, startVenue: () => start(true), edit: editHome };
})();
