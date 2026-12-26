// ============================================================================
// START PAGE: the first thing seen at /, a full page over the app.
//
// The script tag stands first in <body>, before the header and all other scripts, so the
// page is there with the first paint and the 3D room never flashes up before it. What
// needs the rest of the app waits for start(), which the app calls as its last setup step.
// Rooms, homes and designs are opened by the functions of studio.js, home.js and
// planscreen.js; nothing of that is copied here.
// Each entry of the browser history says what it shows: { start: 'page' | 'house' | 'app' }.
//
// HousePlan, at the top, lays out a custom house. It is pure and also runs in Node.
// ============================================================================
const HousePlan = (() => {
  const T = 0.15, PASS = 1.1, FT = 0.3048, cm = v => Math.round(v * 100) / 100, sum = (l, f) => l.reduce((n, o) => n + f(o), 0);
  // min: the shortest side a room of this kind may get; size: the first size, in feet
  const KINDS = {
    living: { name: 'Living room', type: 'living', min: 2.7, size: [16, 12] }, kitchen: { name: 'Kitchen', type: 'kitchen', min: 1.8, size: [10, 8] },
    bedroom: { name: 'Bedroom', type: 'bedroom', min: 2.6, size: [12, 11] }, bath: { name: 'Bathroom', type: 'bath', min: 1.2, size: [8, 5] },
    balcony: { name: 'Balcony', type: 'custom', min: 0.95, size: [12, 5] }
  };
  const MOST = { bedroom: 5, bath: 4, kitchen: 1, living: 1, balcony: 2 }, LEAST = { bedroom: 1, bath: 1, kitchen: 0, living: 0, balcony: 0 };
  const PRESETS = { 1: { bedroom: 1, bath: 1, kitchen: 1, living: 1, balcony: 1 }, 2: { bedroom: 2, bath: 2, kitchen: 1, living: 1, balcony: 1 }, 3: { bedroom: 3, bath: 3, kitchen: 1, living: 1, balcony: 2 }, 4: { bedroom: 4, bath: 4, kitchen: 1, living: 1, balcony: 2 } };
  const SIDE = { bedroom: [2.4, 8], bath: [1.2, 5], kitchen: [1.8, 7], living: [2.7, 12], balcony: [1, 8] }; // what may be typed, in metres

  // The rooms for these counts, with sizes in metres. A balcony needs a living room or a bedroom of its own
  function roomsFor(counts) {
    const c = {}, out = [];
    Object.keys(KINDS).forEach(k => { c[k] = Math.min(MOST[k], Math.max(LEAST[k], Math.round(counts[k]) || 0)); });
    c.balcony = Math.min(c.balcony, c.living + c.bedroom);
    Object.keys(KINDS).forEach(kind => {
      for (let i = 1; i <= c[kind]; i++) {
        let size = KINDS[kind].size;
        if (kind === 'living') size = [size[0] + Math.max(0, c.bedroom - 2) * 2, size[1] + Math.max(0, c.bedroom - 2)];
        if (kind === 'bedroom' && i === 1) size = [13, 12];
        const name = kind === 'bedroom' && i === 1 && c.bedroom > 1 ? 'Master bedroom' : c[kind] > 1 ? `${kind === 'bath' ? 'Bath' : KINDS[kind].name} ${i}` : KINDS[kind].name;
        out.push({ id: kind + i, kind, name, size: size.map(v => v * FT) });
      }
    });
    return out;
  }

  // The plan is one rectangle. On the left, over its whole depth: kitchen, living room, balcony.
  // On the right two rows of rooms with a passage between them that starts at the living room.
  // Every room keeps the area that was asked for, unless it would become a strip; which row it is in and how long the rows are
  // is tried out, and the plan whose rooms are closest to the shapes asked for wins.
  // A column is one room, or two behind each other: a balcony behind its bedroom, or a bathroom
  // behind another one, which then belongs to the bedroom next to it.
  const area = r => r.size[0] * r.size[1];
  function misfit(r, w, d) {
    const want = Math.max(...r.size) / Math.min(...r.size), got = Math.max(w, d) / Math.min(w, d), small = Math.max(0, KINDS[r.kind].min - Math.min(w, d)), long = r.kind === 'bedroom' || r.kind === 'living' ? Math.max(0, got - Math.max(want, 1.5)) : 0;
    return Math.log(got / want) ** 2 * ({ balcony: 0.15, bath: 0.9, living: 3 }[r.kind] || 1) + small * small * 60 + small * 4 + long * long * 2;
  }
  const heights = (col, w) => col.map(r => area(r) / w);

  // One row, w wide: how deep it is and how wide each column. null when it cannot be, or costs more than most
  function row(cols, w, most) {
    if (!cols.length) return { d: 0, cols: [], cost: 0 };
    const free = w - (cols.length - 1) * T, areas = cols.map(c => sum(c, area));
    if (free < cols.length * 0.8) return null;
    const wide = (i, d) => areas[i] / (d - (cols[i].length - 1) * T);
    let d = sum(areas, a => a) / free + (cols.some(c => c.length > 1) ? T : 0);
    for (let n = 0; n < 6; n++) d *= cols.reduce((v, c, i) => v + wide(i, d), 0) / free; // walls inside a column take a little depth
    if (!(d > 0.5)) return null;
    const out = cols.map((c, i) => { const cw = wide(i, d); return { rooms: c, w: cw, h: heights(c, cw) }; });
    let cost = sum(out, c => sum(c.rooms.map((r, i) => misfit(r, c.w, c.h[i])), v => v));
    if (cost >= most) return null;
    out.forEach((c, i) => {
      if (c.rooms.length < 2 || c.rooms[0].kind !== 'bath') return;
      // The back bathroom needs a bedroom beside it, with room for a door
      const beside = [i - 1, i + 1].filter(j => out[j] && out[j].rooms[0].kind === 'bedroom' && out[j].h[0] - c.h[0] - T >= 0.95 && !out[j].bath);
      if (!beside.length) { cost = Infinity; return; }
      c.door = beside[0]; out[beside[0]].bath = true;
    });
    return Number.isFinite(cost) ? { d, cols: out, cost } : null;
  }

  function best(rooms) {
    const of = kind => rooms.filter(r => r.kind === kind), [living] = of('living'), [kitchen] = of('kitchen'), beds = of('bedroom').map(b => [b]), baths = of('bath'), balconies = of('balcony');
    const left = living ? [living] : [];
    if (living && balconies.length) left.push(balconies.shift());
    balconies.forEach((b, i) => { if (beds[i]) beds[i].push(b); });
    let win = null;
    // Rooms of the same kind and size can change places, so many ways to divide them are the same
    const sign = c => c.map(r => r.kind + area(r).toFixed(2)).join('+');
    for (let pairs = 0; pairs <= baths.length >> 1; pairs++) {
      const stacks = Array.from({ length: pairs }, (_, i) => [baths[i * 2 + 1], baths[i * 2]]), single = baths.slice(pairs * 2).map(b => [b]);
      for (const kitchenLeft of living && kitchen ? [true, false] : [false]) {
        const cols = [...(kitchen && !kitchenLeft ? [[kitchen]] : []), ...single, ...beds, ...stacks], side = kitchenLeft ? [kitchen, ...left] : left, signs = cols.map(sign), tried = new Set();
        for (let mask = 0; mask < 1 << cols.length; mask++) {
          const same = signs.filter((s, i) => mask >> i & 1).sort().join();
          if (tried.has(same)) continue;
          tried.add(same);
          const parts = [1, 0].map(bit => {
            const own = cols.filter((c, i) => (mask >> i & 1) === bit), is = (c, k) => c[0].kind === k, bed = own.filter(c => is(c, 'bedroom')).sort((a, b) => a.length - b.length), pair = own.filter(c => is(c, 'bath') && c.length > 1);
            const mixed = bed.flatMap((b, i) => (pair[i] ? [b, pair[i]] : [b]));
            return pair.length > bed.length ? null : [...own.filter(c => !is(c, 'bedroom') && !(is(c, 'bath') && c.length > 1)), ...mixed];
          });
          if (parts.includes(null)) continue;
          const areas = parts.map(p => sum(p.flat(), area)), low = Math.min(...areas), high = Math.max(...areas);
          if (low > 0 && low < high * (cols.length > 4 ? 0.5 : 0.3)) continue; // two very unequal rows give one of them no depth
          const attempt = w => {
            const most = win ? win.cost : Infinity, top = row(parts[0], w, most), bottom = top && row(parts[1], w, most - top.cost);
            if (!bottom) return;
            const y0 = top.d ? top.d + T : 0, D = y0 + PASS + (bottom.d ? bottom.d + T : 0);
            let cost = top.cost + bottom.cost + 0.02 * w * PASS, lw = 0, h = [];
            if (side.length) {
              lw = sum(side, area) / (D - (side.length - 1) * T); h = heights(side, lw);
              const i = side.indexOf(living), from = sum(h.slice(0, i), v => v + T), shared = Math.min(from + h[i], y0 + PASS) - Math.max(from, y0);
              if (shared < 0.95) return; // the passage has to start at the living room
              cost += sum(side.map((r, j) => misfit(r, lw, h[j])), v => v) + (PASS - shared) * 0.5;
            }
            const W = w + (side.length ? lw + T : 0);
            cost += 0.25 * Math.log(Math.max(W, D) / Math.min(W, D) / 1.25) ** 2 + (kitchen && !kitchenLeft && living ? 0.15 : 0);
            if (baths.length > 1 && ![...top.cols, ...bottom.cols].some(c => c.bath && c.rooms[0] === beds[0][0])) cost += 0.6; // the first bathroom of their own is for the master bedroom
            if (cost < most) win = { cost, top, bottom, y0, D, w, lw, side, h };
          };
          const was = win;
          for (let w = Math.sqrt(high) * 0.75; w < high / 2.2 + 1; w *= 1.1) attempt(w);
          if (win !== was) { const { w } = win; [0.94, 0.96, 0.98, 1.02, 1.04, 1.06].forEach(f => attempt(w * f)); }
        }
      }
    }
    return win;
  }

  // Walls, doors and windows of the best plan, in metres from the top left corner
  function layout(asked) {
    let rooms = asked, plan = best(rooms);
    // A room that would be squeezed to a strip gets more area than was asked for
    for (let i = 0; i < 12; i++) {
      const { top, bottom, lw, side, h } = plan, short = new Map([...top.cols, ...bottom.cols].flatMap(c => c.rooms.map((r, j) => [r.id, Math.min(c.w, c.h[j])])));
      side.forEach((r, j) => short.set(r.id, Math.min(lw, h[j])));
      const least = r => KINDS[r.kind].min * 0.8, tight = r => short.get(r.id) < least(r);
      if (!rooms.some(tight)) break;
      rooms = rooms.map(r => (tight(r) ? { ...r, size: r.size.map(v => v * Math.sqrt(Math.min(2, 1.05 * least(r) / short.get(r.id)))) } : r));
      plan = best(rooms);
    }
    const { top, bottom, y0, D, w, lw, side, h } = plan, walls = [], openings = [], out = [];
    const x0 = side.length ? T + lw + T : T, x1 = x0 + w, py = T + y0, W = x1 + T, L = D + 2 * T;
    const put = (r, box) => { const b = box.map(cm); out.push({ ...r, box: b }); return b; };
    const wall = (...b) => walls.push(b.map(cm));
    // An opening in a wall between a0 and a1; flat: the wall runs from left to right, c is its upper or left face
    const hole = (type, flat, c, a0, a1, into) => {
      const [p, q, k, e] = [a0, a1, c, c + T].map(cm), tip = into && (into > 0 ? e + (q - p) : k - (q - p));
      openings.push({ type, rect: flat ? [p, k, q, e] : [k, p, e, q], leaf: tip == null || into === 0 ? null : (flat ? [p, tip] : [tip, p]).map(cm) });
    };
    const mid = (type, flat, c, lo, hi, wide, into) => { const len = Math.min(wide, hi - lo - 0.3), a = (lo + hi - len) / 2; if (len >= 0.45) hole(type, flat, c, a, a + len, into); };
    wall(0, 0, W, T); wall(0, L - T, W, L); wall(0, T, T, L - T); wall(W - T, T, W, L - T);

    // Left: kitchen, living room, balcony
    const boxes = {};
    let y = T;
    side.forEach((r, i) => {
      const end = i === side.length - 1 ? L - T : y + h[i];
      boxes[r.kind] = put(r, [T, y, T + lw, end]);
      if (i < side.length - 1) wall(T, end, T + lw, end + T);
      y = end + T;
    });
    if (side.length) wall(T + lw, T, x0, L - T);
    const l = boxes.living;
    if (l) {
      const long = l[3] - l[1], door = Math.min(1, long - 0.6);
      hole('door', false, 0, l[1] + 0.25, l[1] + 0.25 + door, 1); // the way into the home
      if (long - door > 1.4) mid('window', false, 0, l[1] + door + 0.5, l[3], 1.8);
      if (boxes.kitchen) { mid('window', false, 0, boxes.kitchen[1], boxes.kitchen[3], 1.2); mid('open', true, boxes.kitchen[3], l[0], l[2], 1.4); } else mid('window', true, 0, l[0], l[2], 1.8);
      if (boxes.balcony) { mid('door', true, l[3], l[0], l[2], 1.8); mid('window', true, L - T, l[0], l[2], 3); } else mid('window', true, L - T, l[0], l[2], 1.8);
      hole('open', false, T + lw, Math.max(l[1], py), Math.min(l[3], py + PASS));
    } else hole('door', false, 0, py + 0.08, py + PASS - 0.08, 1);
    if (py > T || bottom.d) mid('window', false, W - T, py, py + PASS, 0.7);

    // Right: a row above the passage and one below, each built from the passage outwards
    [[top, -1], [bottom, 1]].forEach(([line, dir]) => {
      if (!line.d) return;
      const face = dir < 0 ? py - T : py + PASS, edge = dir < 0 ? T : L - T; // the wall at the passage, and the inside of the outer wall
      if (dir < 0 || face > T) wall(x0, face, x1, face + T);
      let x = x0;
      const made = line.cols.map((col, i) => {
        const end = i === line.cols.length - 1 ? x1 : x + col.w;
        let from = dir < 0 ? face : face + T;
        const own = col.rooms.map((r, j) => {
          const to = j === col.rooms.length - 1 ? edge : from + dir * col.h[j], b = put(r, [x, Math.min(from, to), end, Math.max(from, to)]);
          if (j < col.rooms.length - 1) wall(x, dir < 0 ? to - T : to, end, dir < 0 ? to : to + T);
          from = to + dir * T;
          return b;
        });
        if (i < line.cols.length - 1) wall(end, Math.min(edge, dir < 0 ? face : face + T), end + T, Math.max(edge, dir < 0 ? face : face + T));
        const [first] = col.rooms, [b, back] = own, isBath = first.kind === 'bath', wide = isBath ? 0.75 : 0.9;
        if (b[2] - b[0] < wide + 0.5) mid('door', true, face, b[0], b[2], wide, dir); else hole('door', true, face, b[0] + 0.2, b[0] + 0.2 + wide, dir);
        const outer = back || b, kind = col.rooms[col.rooms.length - 1].kind;
        mid('window', true, dir < 0 ? 0 : L - T, outer[0], outer[2], { bath: 0.6, kitchen: 1.2, balcony: 3 }[kind] || 1.5);
        if (back && kind === 'balcony') mid('door', true, dir < 0 ? back[3] : b[3], b[0], b[2], 1.5);
        if (end === x1 && back) mid('window', false, W - T, b[1], b[3], isBath ? 0.6 : 1.2);
        x = end + T;
        return own;
      });
      // The back bathroom opens to its bedroom
      line.cols.forEach((col, i) => {
        if (col.door === undefined) return;
        const bath = made[i][1], bed = made[col.door][0], lo = Math.max(bath[1], bed[1]), hi = Math.min(bath[3], bed[3]), right = col.door > i;
        mid('door', false, right ? bath[2] : bath[0] - T, lo, hi, 0.75, right ? -1 : 1);
      });
    });
    out.push({ id: 'passage', kind: 'passage', name: 'Passage', box: [x0, py, x1, py + PASS].map(cm) });
    return { size: [cm(W), cm(L)], walls, openings, rooms: rooms.map(r => out.find(o => o.id === r.id)).filter(Boolean).concat(out[out.length - 1]) };
  }

  // The same as a plan for Home.create, read and checked like one that was drawn
  const toPlan = (lay, height = 2.9) => PlanReader.toPlan({ walls: lay.walls, openings: lay.openings, scale: { x: 1, y: 1 } }, lay.rooms.map(r => ({ name: r.name, type: r.kind === 'passage' ? 'custom' : KINDS[r.kind].type, at: [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2] })), { height });

  return { KINDS, MOST, LEAST, PRESETS, SIDE, roomsFor, layout, toPlan };
})();

const StartPage = (() => {
  if (typeof document === 'undefined') return null; // Node, for the tests
  const HOME_KEY = 'studio:home-open', BLANK_KEY = 'studio:start-blank', FEET = 0.3048;
  const PICTURES = ['hall', 'living', 'bedroom', 'kitchen', 'bath', 'office', 'cafe'];
  const keep = (fn, other = null) => { try { return fn(); } catch (e) { return other; } };
  const q = (s, from = root) => from.querySelector(s), all = (s, from = root) => [...from.querySelectorAll(s)];

  // ------------------------------------------------------------------- markup
  // Only texts of our own are written as HTML here. What the user typed goes in with textContent
  const card = (id, name, note, more = '') => `<li class="start-item ${more}" data-card="${id}"><button type="button" class="start-card" data-pick="${id}"><img src="assets/start/${id}.webp?v=1" width="960" height="600" alt="" decoding="async"><span class="start-name">${name}</span><span class="start-note">${note}</span></button></li>`;
  const group = (id, name, note, cards) => `<section class="start-group" aria-labelledby="start-${id}"><div class="start-label"><h2 id="start-${id}">${name}</h2><p>${note}</p></div><ul class="start-cards start-${id}">${cards.join('')}</ul></section>`;
  const stepper = (kind, name) => `<div class="start-count" role="group" aria-label="${name}"><span>${name}</span><button type="button" data-step="${kind}:-1" aria-label="Fewer">&minus;</button><output data-count="${kind}" aria-live="polite"></output><button type="button" data-step="${kind}:1" aria-label="More">+</button></div>`;
  const PAGE = `
    <header class="start-top">
      <span class="start-brand"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 27V14.500C5 8 10 4 16 4s11 4 11 10.500V27M11 27V16c0-3.500 2-5.500 5-5.500s5 2 5 5.500v11M3 27h26"/></svg><span>AI 3D Room Designer</span></span>
      <span class="start-tools"><span class="start-lang" role="group" aria-label="Language" data-no-translate><button type="button" lang="en" data-lang="en">English</button><button type="button" lang="hi" data-lang="hi">हिन्दी</button></span>
      <button type="button" class="btn btn-outline" data-act="return" hidden>Back to the design</button></span>
    </header>
    <main class="start-main" data-view="page">
      <div class="start-hero">
        <div><h1 tabindex="-1">See it in 3D before you spend on it</h1><p>Choose a space. Move, turn and recolour everything in it, with the total cost always in view.</p></div>
        <section class="start-recent" aria-labelledby="start-recent" hidden><div class="start-recent-head"><h2 id="start-recent">Go on where you stopped</h2><button type="button" data-act="designs">All designs</button></div><ul></ul></section>
      </div>
      ${group('events', 'Events', 'Weddings, receptions, conferences', [card('hall', 'Banquet hall', 'Tables, stage, flowers and lights for your guests'), card('venue', 'Event venue plan', 'From the drawing of a hall or lawn', 'hidden')])}
      ${group('home', 'Home', 'A whole home, or one room', [card('plan', 'Home from a plan', 'Upload a PDF or photo of the plan', 'wide'), card('house', 'Custom house', 'Choose the rooms, 1 to 4 BHK', 'wide'), card('living', 'Living room', 'Sofa, TV, dining corner'), card('bedroom', 'Bedroom', 'Bed, wardrobe, dressing table'), card('kitchen', 'Kitchen', 'Counter, fridge, shelves'), card('bath', 'Bathroom', 'Toilet, basin, shower')])}
      ${group('work', 'Work', 'Offices, cafes and any other room', [card('office', 'Office', 'Desks, meeting space, reception'), card('cafe', 'Cafe', 'Counter, tables, bar stools'), card('custom', 'Custom room', 'Start empty, set your own size')])}
    </main>
    <main class="start-main start-house" data-view="house" hidden>
      <button type="button" class="start-back" data-act="page">All choices</button>
      <h1 tabindex="-1">Custom house</h1>
      <p class="start-lead">Choose the rooms. The plan is drawn as you go, and becomes a home in 3D that you can change.</p>
      <form class="start-form" novalidate>
        <div class="start-setup">
          <div class="start-quick" role="group" aria-label="Size of the home">${[1, 2, 3, 4].map(n => `<button type="button" data-bhk="${n}">${n} BHK</button>`).join('')}</div>
          <div class="start-counts">${stepper('bedroom', 'Bedrooms')}${stepper('bath', 'Bathrooms')}${stepper('balcony', 'Balconies')}
            <div class="start-has"><label class="start-count"><span>Living room</span><input type="checkbox" data-has="living"></label><label class="start-count"><span>Kitchen</span><input type="checkbox" data-has="kitchen"></label></div></div>
        </div>
        <figure class="start-sketch"><svg role="img"></svg><figcaption><span data-total></span><span class="start-key"><i class="start-key-door"></i>Door<i class="start-key-window"></i>Window</span></figcaption></figure>
        <details class="start-sizes"><summary>Change the room sizes</summary>
          <div class="start-sizes-head"><p>Width and length. The rooms are fitted into one rectangle: they keep their area, but their shape can change.</p><div class="start-lang" role="group" aria-label="Unit"><button type="button" data-unit="ft">Feet</button><button type="button" data-unit="m">Metres</button></div></div>
          <ul></ul></details>
        <div class="start-make"><label for="start-home-name">Name</label><input id="start-home-name" class="field" maxlength="40" autocomplete="off" spellcheck="false" value="My home">
          <label class="start-check"><input type="checkbox" data-furnish checked><span>Add basic furniture</span></label>
          <p class="start-error" role="alert"></p>
          <button type="submit" class="btn btn-primary btn-block">Make it 3D</button></div>
      </form>
    </main>`;

  // -------------------------------------------------------------- what is shown
  // view: 'page', 'house', or null while the app is on screen
  let root = null, view = null, ready = false, started = false, letDraw = false, waiting = null, before = null, blank = null;
  const said = () => (history.state && history.state.start) || null;
  const homeOpen = () => keep(() => { const mine = sessionStorage.getItem(HOME_KEY); return mine === null ? localStorage.getItem(HOME_KEY) : mine; });
  const mark = v => history.replaceState({ ...history.state, start: v }, '');

  function show(next) {
    const was = view, inside = root.contains(document.activeElement);
    view = next;
    letDraw = false;
    root.hidden = !next;
    document.body.classList.toggle('at-start', !!next);
    all('.start-card[aria-busy]').forEach(b => b.removeAttribute('aria-busy'));
    if (!next) {
      if (!was || !ready) return;
      invalidate();
      if (inside && !Home.view()) $('btn-designs').focus({ preventScroll: true });
      return;
    }
    all('.start-main').forEach(m => { m.hidden = m.dataset.view !== next; });
    if (!ready) return;
    if (!was) {
      Walk.exit();
      if ($('designs-modal').open) $('designs-modal').close();
      before = { id: designId, home: homeOpen() };
      fillRecent();
      q('[data-act=return]').hidden = !(Home.view() || (designId && !isBlank(designDocument())));
    }
    if (next === 'house') drawHouse();
    if (was !== next) { root.scrollTop = 0; q(`[data-view=${next}] h1`).focus({ preventScroll: true }); }
  }
  function go(next) { const v = next || 'app'; if (said() !== v) history.pushState({ start: v }, ''); show(next); }

  // The app takes over once it has drawn a picture, so no black window is seen in between
  function toApp() {
    if (!view || letDraw) return;
    letDraw = true;
    invalidate();
    setTimeout(() => { if (view && letDraw) go(null); }, 60);
  }
  // Shows that something is on its way, and lets the browser paint that before the work starts
  function soon(button, work) {
    if (waiting) return;
    waiting = work;
    button.setAttribute('aria-busy', 'true');
    if (ready) setTimeout(run, 40); // else start() runs it
  }
  function run() {
    const work = waiting;
    waiting = null;
    all('[aria-busy]').forEach(b => b.removeAttribute('aria-busy'));
    if (work) work();
  }

  // ------------------------------------------------------------------- choices
  // A first visit starts with an untouched banquet hall behind the page. It is not something
  // the user made, so it is not listed, and it goes when another room is chosen
  const plainState = d => JSON.stringify({ ...d.state, view: 0 });
  const isBlank = d => !!blank && d.id === blank.id && plainState(d) === blank.state;
  function dropBlank() {
    const d = blank && blank.id !== designId && listDesigns().find(o => o.id === blank.id);
    if (d && isBlank(d)) { store(() => localStorage.removeItem(SAVE_KEY + d.id)); announce('deleted', { id: d.id }); }
    if (!d && blank && blank.id === designId) return;
    blank = null;
    store(() => localStorage.removeItem(BLANK_KEY));
  }

  function newRoom(type) {
    if (type === 'hall' && isBlank(designDocument()) && !Home.view()) return toApp();
    try { newDesign(type); } catch (e) { showGlobalToast('Could not open it', e.message); return undefined; }
    dropBlank();
    return toApp();
  }
  const venue = () => PlanScreen.startVenue || null; // the card is only there when the plan screen can start with a venue

  function pick(id, button) {
    if (id === 'house') { go('house'); return; }
    // These two ask for a file, which a browser only allows straight from the press
    if (ready && id === 'plan') PlanScreen.start();
    else if (ready && id === 'venue') PlanScreen.startVenue();
    else soon(button, () => (id === 'plan' ? PlanScreen.start() : id === 'venue' ? PlanScreen.startVenue() : newRoom(id)));
  }

  function openRecent(kind, id) {
    if (kind === 'home') { if (Home.open(id)) toApp(); return; }
    const doc = listDesigns().find(d => d.id === id);
    if (!doc) { fillRecent(); return; }
    if (id === designId) { Home.exit(); toApp(); } else tryOpen(doc); // opening it brings the app back, see start()
  }

  function fillRecent() {
    const homes = Home.list(), inHome = new Map(homes.flatMap(h => Object.values(h.rooms).map(d => [d, h]))), last = new Map(homes.map(h => [h.id, h.updated])), designs = listDesigns();
    // Work on a room of a home is work on the home
    designs.forEach(d => { const h = inHome.get(d.id); if (h) last.set(h.id, Math.max(last.get(h.id), d.updated)); });
    const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const rows = [
      ...homes.map(h => ({ kind: 'home', id: h.id, name: h.name, what: `${h.plan.rooms.length} ${h.plan.rooms.length === 1 ? 'room' : 'rooms'}`, at: last.get(h.id), picture: h.plan.venue ? 'venue' : 'house' })),
      ...designs.filter(d => !inHome.has(d.id) && !isBlank(d)).map(d => ({ kind: 'design', id: d.id, name: d.name, what: ROOM_TYPES[d.state.roomType] ? ROOM_TYPES[d.state.roomType].name : 'Room', at: d.updated, picture: PICTURES.includes(d.state.roomType) ? d.state.roomType : 'custom' }))
    ].sort((a, b) => b.at - a.at);
    q('.start-recent').hidden = !rows.length;
    q('.start-recent ul').replaceChildren(...rows.slice(0, 3).map(r => el('li', {}, el('button', { type: 'button', on: { click: e => soon(e.currentTarget, () => openRecent(r.kind, r.id)) } },
      el('img', { src: `assets/start/${r.picture}.webp?v=1`, alt: '', width: 72, height: 45 }), el('span', {}, el('strong', { text: r.name, 'data-no-translate': '' }), el('span', { className: 'start-note', text: `${r.what}, ${when(r.at)}` }))))));
  }

  // -------------------------------------------------------------- custom house
  let counts = { ...HousePlan.PRESETS[2] }, sizes = {}, rooms = [], drawn = null, named = false, drawTimer = null;
  const metric = () => ready && lengthUnit === 'm', shown = v => (metric() ? v.toFixed(1) : String(Math.round(v / FEET * 2) / 2)), unit = () => (metric() ? 'm' : 'ft');
  const NS = 'http://www.w3.org/2000/svg';
  const draw = (tag, props, ...kids) => { const n = document.createElementNS(NS, tag); Object.entries(props).forEach(([k, v]) => n.setAttribute(k, v)); n.append(...kids); return n; };

  function drawHouse() {
    rooms = HousePlan.roomsFor(counts).map(r => (sizes[r.id] ? { ...r, size: sizes[r.id] } : r));
    counts.balcony = rooms.filter(r => r.kind === 'balcony').length;
    const bhk = Object.keys(HousePlan.PRESETS).find(n => Object.entries(HousePlan.PRESETS[n]).every(([k, v]) => counts[k] === v));
    all('[data-bhk]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.bhk === bhk)));
    all('[data-count]').forEach(o => { if (o.textContent !== String(counts[o.dataset.count])) o.textContent = counts[o.dataset.count]; });
    all('[data-step]').forEach(b => { const [k, by] = b.dataset.step.split(':'), most = k === 'balcony' ? Math.min(2, counts.living + counts.bedroom) : HousePlan.MOST[k]; b.setAttribute('aria-disabled', String(+by > 0 ? counts[k] >= most : counts[k] <= HousePlan.LEAST[k])); });
    all('[data-has]').forEach(b => { b.checked = !!counts[b.dataset.has]; });
    all('[data-unit]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.unit === unit())));
    if (!named) { const name = `My ${counts.bedroom} BHK home`; q('#start-home-name').value = ready && Home.freeName ? Home.freeName(name) : name; }
    fillSizes();
    sketch();
  }

  // One row per room; rows stay while typing, only their results change
  function fillSizes() {
    const list = q('.start-sizes ul'), key = rooms.map(r => r.id + r.name).join() + unit();
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.replaceChildren(...rooms.map(r => {
      const field = i => {
        const [lo, hi] = HousePlan.SIDE[r.kind], what = i ? 'length' : 'width', f = metric() ? 1 : FEET;
        const input = el('input', { type: 'number', className: 'field', inputMode: 'decimal', step: metric() ? 0.1 : 0.5, min: Math.ceil(lo / f * 10) / 10, max: Math.floor(hi / f * 10) / 10, value: shown(r.size[i]), 'aria-label': `${r.name}, ${what} in ${metric() ? 'metres' : 'feet'}` });
        const take = tidy => {
          const v = parseFloat(input.value) * f, now = sizes[r.id] || r.size, good = v >= lo - 0.02 && v <= hi + 0.02;
          input.setAttribute('aria-invalid', String(!good && !tidy));
          if (good || (tidy && Number.isFinite(v))) { const next = now.slice(); next[i] = Math.min(hi, Math.max(lo, v)); if (Math.abs(next[i] - now[i]) > 0.001) { sizes[r.id] = next; clearTimeout(drawTimer); drawTimer = setTimeout(drawHouse, 180); } }
          if (tidy) { input.value = shown((sizes[r.id] || r.size)[i]); input.setAttribute('aria-invalid', 'false'); }
        };
        input.addEventListener('input', () => take(false));
        input.addEventListener('change', () => take(true));
        return input;
      };
      return el('li', {}, el('span', { className: 'start-size-name' }, el('span', { text: r.name }), el('span', { className: 'start-note', 'data-fitted': r.id })), field(0), el('span', { text: '×', 'aria-hidden': 'true' }), field(1));
    }));
  }

  function sketch() {
    drawn = HousePlan.layout(rooms);
    const [W, L] = drawn.size, svg = q('.start-sketch svg'), rect = (b, cls) => draw('rect', { x: b[0], y: b[1], width: b[2] - b[0], height: b[3] - b[1], class: cls });
    const text = r => `${shown(r.box[2] - r.box[0])} × ${shown(r.box[3] - r.box[1])}`;
    svg.setAttribute('viewBox', `-0.1 -0.1 ${W + 0.2} ${L + 0.2}`);
    svg.style.aspectRatio = `${W} / ${L}`;
    const label = r => {
      const w = r.box[2] - r.box[0], l = r.box[3] - r.box[1], words = r.name.split(' '), lines = w < 0.2 * r.name.length + 0.3 && words.length > 1 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : [r.name];
      const all = r.kind === 'passage' ? lines : [...lines, text(r)], size = Math.min(0.36, (l - 0.15) / (all.length * 1.2), (w - 0.2) / (Math.max(...all.map(t => t.length)) * 0.53));
      return all.map((t, i) => { const n = draw('text', { x: (r.box[0] + r.box[2]) / 2, y: (r.box[1] + r.box[3]) / 2 + (i - (all.length - 1) / 2) * size * 1.2 + size * 0.34, 'font-size': size.toFixed(3), class: i === lines.length ? 'start-dim' : 'start-room' }); n.textContent = t; return n; });
    };
    const gaps = drawn.openings.flatMap(({ type, rect: b, leaf }) => {
      const flat = b[2] - b[0] > b[3] - b[1], out = [rect(b, `start-${type}`)];
      if (leaf) {
        // The leaf stands open, and the arc shows how it swings
        const [hx, hy] = flat ? [b[0], leaf[1] > b[3] ? b[3] : b[1]] : [leaf[0] > b[2] ? b[2] : b[0], b[1]], r = flat ? b[2] - b[0] : b[3] - b[1], end = flat ? [b[2], hy] : [hx, b[3]];
        out.push(draw('path', { class: 'start-swing', d: `M${hx} ${hy}L${leaf[0]} ${leaf[1]}A${r} ${r} 0 0 ${(flat ? leaf[1] < hy : leaf[0] > hx) ? 1 : 0} ${end[0]} ${end[1]}` }));
      }
      return out;
    });
    svg.replaceChildren(...drawn.rooms.map(r => rect(r.box, `start-floor start-${r.kind}`)), ...drawn.walls.map(b => rect(b, 'start-wall')), ...gaps, ...drawn.rooms.flatMap(label));
    const area = drawn.rooms.reduce((n, r) => n + (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]), 0);
    q('[data-total]').textContent = `${shown(W)} × ${shown(L)} ${unit()}, ${metric() ? `${Math.round(area)} m²` : `${Math.round(area / FEET / FEET)} sq ft`} carpet area`;
    svg.setAttribute('aria-label', `Floor plan of the home, ${shown(W)} × ${shown(L)} ${unit()}`);
    drawn.rooms.forEach(r => { const n = q(`[data-fitted="${r.id}"]`); if (n) n.textContent = `In the plan ${text(r)} ${unit()}`; });
  }

  function makeHouse(button) {
    clearTimeout(drawTimer);
    q('.start-error').textContent = '';
    if (!ready) return;
    soon(button, () => {
      try {
        drawHouse();
        const name = q('#start-home-name').value.trim().slice(0, 40) || 'My home', id = Home.create({ name, plan: HousePlan.toPlan(drawn), furnish: q('[data-furnish]').checked });
        if (id) toApp();
      } catch (e) {
        console.error(e);
        q('.start-error').textContent = e.plain ? e.message : 'The home could not be made. Change a size and try again.';
      }
    });
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    const d = b.dataset;
    if (d.pick) pick(d.pick, b);
    else if (d.act === 'return') toApp();
    else if (d.act === 'designs') { if (ready) openRoomChooser(); }
    else if (d.act === 'page') { if (said() === 'house' && cameFromPage) history.back(); else go('page'); }
    else if (d.lang) { const real = document.querySelector(`#mount-language [data-lang=${d.lang}]`); if (real) real.click(); }
    else if (d.unit) { if (ready && d.unit !== lengthUnit) { lengthUnit = d.unit; store(() => localStorage.setItem('studio:unit', lengthUnit)); syncControls(); drawHouse(); } }
    else if (d.bhk) { counts = { ...HousePlan.PRESETS[d.bhk] }; drawHouse(); }
    else if (d.step && b.getAttribute('aria-disabled') !== 'true') { const [k, by] = d.step.split(':'); counts[k] += +by; drawHouse(); }
  }
  let cameFromPage = false;

  // -------------------------------------------------------------------- start
  // Runs before the header is read: decides at once whether the page is shown
  function build() {
    root = document.createElement('div');
    root.id = 'start-page';
    root.innerHTML = PAGE;
    document.body.prepend(root);
    root.addEventListener('click', e => { cameFromPage = view === 'page' ? true : cameFromPage; onClick(e); });
    root.addEventListener('change', e => { const k = e.target.dataset.has; if (k) { counts[k] = e.target.checked ? 1 : 0; drawHouse(); } if (e.target.id === 'start-home-name') named = !!e.target.value.trim(); });
    q('form').addEventListener('submit', e => { e.preventDefault(); makeHouse(q('[type=submit]')); });
    // Shortcuts of the room editor must not work behind the page
    ['keydown', 'keyup'].forEach(type => window.addEventListener(type, e => {
      if (!view || (e.target.closest && e.target.closest('dialog'))) return;
      e.stopImmediatePropagation();
      if (type === 'keydown' && e.key === 'Enter' && e.target.matches && e.target.matches('.start-sizes input')) e.preventDefault(); // only the button makes the home
      if (type === 'keydown' && e.key === 'Escape') { if (view === 'house') q('[data-act=page]').click(); else if (!q('[data-act=return]').hidden) toApp(); }
    }, true));
    window.addEventListener('popstate', () => { const v = said(); if (v && ready) { waiting = null; show(v === 'app' ? null : v); } });

    const home = homeOpen(), advert = /^(utm_\w+|fbclid|gclid|gbraid|wbraid)$/;
    const link = location.hash.length > 1 || [...new URLSearchParams(location.search).keys()].some(k => !advert.test(k)); // a shared design, or a link of the company app
    const first = link ? 'app' : said() || (home && keep(() => localStorage.getItem(`studio:home:${home}`)) ? 'app' : 'page');
    mark(first);
    show(first === 'app' ? null : first);
    document.addEventListener('DOMContentLoaded', () => Hooks.setup.push(start)); // comes before init() of app.js, and start() after all other steps
  }

  function start() {
    ready = true;
    const fresh = !listDesigns().length;
    blank = store(() => JSON.parse(localStorage.getItem(BLANK_KEY)), null);
    const venueCard = q('[data-card=venue]');
    if (venue()) { venueCard.classList.remove('hidden'); venueCard.parentNode.classList.add('two'); }
    fillRecent();

    document.addEventListener('studio:chooser', () => { if (view && !started) $('designs-modal').close(); }); // the page asks the same on a first visit
    document.addEventListener('studio:opened', e => {
      if (!started) {
        if (view && fresh) { const d = designDocument(); blank = { id: d.id, state: plainState(d) }; store(() => localStorage.setItem(BLANK_KEY, JSON.stringify(blank))); }
        if (!view) mark('app'); // a shared link has cleared the address, and with it the mark
        return;
      }
      if (!view) mark('app'); else if (before && e.detail.id !== before.id) toApp();
    });
    ['studio:deleted', 'studio:saved'].forEach(type => document.addEventListener(type, () => { if (view && started) fillRecent(); }));
    // The row that is open already only closes the list of designs
    $('designs-modal').addEventListener('click', e => { if (view && e.target.closest('.item-row.active .item-row-main')) toApp(); });

    Hooks.frame.push(() => {
      if (!started) {
        started = true;
        before = { id: designId, home: homeOpen() };
        q('[data-act=return]').hidden = true;
        if (view === 'house') drawHouse();
        if (waiting) setTimeout(run, 40);
      }
      if (!view || letDraw) return false;
      const home = homeOpen();
      if (home !== before.home && Home.view()) toApp(); // the check screen of a plan has made a home
      else _dirtyFrames = 0; // nothing is drawn behind the page
      return false;
    });
  }

  build();
  return { open: () => go('page'), close: toApp, isOpen: () => !!view };
})();
if (typeof module !== 'undefined') module.exports = HousePlan;
