// ============================================================================
// PLAN ASK: the size of a plan when none is printed, or none could be read.
//
// First a guess from the drawing: doors, walls and the usual sizes of bathrooms, kitchens
// and bedrooms. Then the easiest question there is: how large is one room? One answer sets
// everything, and all rooms are shown with it, so that a wrong answer is seen at once.
// guess, parse and the two scales are pure and run in Node; panel() is for the check screen.
// ============================================================================
const PlanAsk = (() => {
  const FOOT = 0.3048, SOUND = 0.8; // SOUND: how much the two sides of an answer may differ from the drawn shape
  // Usual clear widths in metres. Baths have narrow doors; walls are one brick (230 mm) outside and half a brick inside
  const DOOR = 0.9, BATH_DOOR = 0.75, ANY_DOOR = 0.86, WALL = Math.sqrt(0.23 * 0.115), SHORT = { bath: 1.2, kitchen: 2, bedroom: 3.1 };
  const ln = Math.log, median = list => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
  const good = v => Number.isFinite(v) && v > 0, off = (a, b) => Math.abs(ln(a / b));
  const sides = b => [b[2] - b[0], b[3] - b[1]], longOf = b => Math.max(...sides(b)), thinOf = b => Math.min(...sides(b));

  // ------------------------------------------------------------------- the guess
  // The middle of the lengths, long walls counting more
  function middle(list) { let n = 0; const s = [...list].sort((a, b) => a.v - b.v), half = s.reduce((k, o) => k + o.n, 0) / 2; for (const o of s) { n += o.n; if (n >= half) return o.v; } return 0; }
  function outline(doc) { const b = [...doc.walls, ...doc.openings.map(o => o.rect)]; return [0, 1].map(a => Math.max(...b.map(r => r[a + 2])) - Math.min(...b.map(r => r[a]))); }

  // Pixels per metre with its uncertainty, or null: { x, y, error (a part, 0.1 = 10 percent), from: ['doors', 'walls', 'rooms', 'plot'] }
  function guess(doc, reader) {
    if (!doc || !Array.isArray(doc.walls) || !doc.walls.length) return null;
    const rooms = reader.regions({ ...doc, openings: doc.openings || [] }).map(r => ({ ...r, type: (r.labels || []).map(l => reader.roomType(l.name)).find(t => t !== 'custom') || null })), named = rooms.some(r => r.type), said = [];
    const beside = ([x0, y0, x1, y1]) => { const e = thinOf([x0, y0, x1, y1]) * 0.6; return rooms.filter(r => x0 < r.box[2] + e && x1 > r.box[0] - e && y0 < r.box[3] + e && y1 > r.box[1] - e); };
    const say = (what, scale, weight) => { if (good(scale)) said.push({ what, scale, weight }); };
    const leaves = (doc.openings || []).filter(o => o.type === 'door' && o.sure !== false && o.leaf), doors = leaves.map(o => longOf(o.rect) / (!named ? ANY_DOOR : beside(o.rect).some(r => r.type === 'bath') ? BATH_DOOR : DOOR));
    if (doors.length) say('doors', median(doors), Math.min(doors.length, 4));
    // Two kinds of wall, when the thick ones are clearly thicker
    const walls = doc.walls.filter(b => longOf(b) > thinOf(b) * 1.5).map(b => ({ v: thinOf(b), n: longOf(b) })), mid = Math.sqrt(Math.min(...walls.map(o => o.v)) * Math.max(...walls.map(o => o.v))), [thin, thick] = [walls.filter(o => o.v < mid), walls.filter(o => o.v >= mid)].map(middle);
    if (walls.length) say('walls', thin && thick > thin * 1.4 ? Math.sqrt(thin * thick) / WALL : middle(walls) / 0.15, thin && thick > thin * 1.4 ? 1.5 : 0.5);
    const typical = rooms.filter(r => SHORT[r.type] && r.labels.length === 1).map(r => thinOf(r.box) / SHORT[r.type]);
    if (typical.length) say('rooms', median(typical), Math.min(typical.length, 4) * 0.5);
    if (!said.length) return null;
    const all = said.reduce((n, o) => n + o.weight, 0), mean = Math.exp(said.reduce((n, o) => n + ln(o.scale) * o.weight, 0) / all), spread = Math.sqrt(said.reduce((n, o) => n + off(o.scale, mean) ** 2 * o.weight, 0) / all);
    // The house cannot be larger than its plot. That moves the guess only when the two are not far apart
    const plot = Array.isArray(doc.plot) && doc.plot.every(good) ? least(outline(doc), doc.plot) : 0, held = plot > mean && plot < mean * 1.25, scale = held ? plot : mean;
    // Measured on five known plans: 4 to 5 percent off on average, 11 at most, 15 along one side of a stretched picture
    const error = Math.min(0.5, Math.max(said.length > 1 ? 0.15 : 0.25, spread * 1.5));
    return { x: +scale.toFixed(3), y: +scale.toFixed(3), error: +error.toFixed(2), from: [...said.map(o => o.what), ...(held ? ['plot'] : [])] };
  }
  // The smallest scale at which the outline fits on the plot, whichever way round
  const least = ([w, l], [a, b]) => Math.min(Math.max(w / a, l / b), Math.max(w / b, l / a));
  // For the reader's draft: no size read, so the guess stands in for it
  function fill(draft, reader) {
    if (!draft || (draft.scale && draft.scale.x)) return draft;
    let g = null;
    try { g = guess(draft, reader); } catch (e) { /* the question is still asked */ }
    if (g) draft.scale = { x: g.x, y: g.y, from: 'guess', error: g.error };
    return draft;
  }

  // --------------------------------------------------------------- what was typed
  // All a text can mean, best first: [{ m, ft }]. 17.6 is 17 feet 6 inches, 17.6 feet or 17.6 metres
  function meanings(text) {
    const s = String(text == null ? '' : text).slice(0, 30).replace(/[’‘′`´°]/g, "'").replace(/[“”″]|''/g, '"').replace(/[–—]/g, '-').replace(/(\d),(\d{3})\b/g, '$1$2').replace(/,/g, '.').trim().toLowerCase();
    let m = /^(\d{1,3}(?:\.\d+)?) ?(?:'|ft\.?|feet|foot) ?-? ?(?:(\d{1,2}(?:\.\d+)?) ?(?:"|in\.?|inch(?:es)?)?)?$/.exec(s) || /^(\d{1,3})(?: ?- ?| )(\d{1,2})"?$/.exec(s);
    if (m) return +(m[2] || 0) < 12 ? [{ m: (+m[1] + (m[2] || 0) / 12) * FOOT, ft: true }] : [];
    m = /^(\d+(?:\.\d+)?) ?(mm|cm|m|mtrs?|met(?:er|re)s?)\.?$/.exec(s);
    if (m) return [{ m: m[1] / (m[2] === 'mm' ? 1000 : m[2] === 'cm' ? 100 : 1), ft: false }];
    m = /^(\d+)(?:\.(\d+))?$/.exec(s);
    if (!m) return [];
    const n = +s;
    if (n >= 1000) return [{ m: n / 1000, ft: false }];
    if (n >= 200) return [{ m: n / 100, ft: false }];
    return [...(m[2] && m[2].length < 3 && +m[2] < 12 ? [{ m: (+m[1] + m[2] / 12) * FOOT, ft: true }] : []), { m: n * FOOT, ft: true }, { m: n, ft: false }];
  }
  // hint: about how long it should be. Without one, feet count first
  const parse = (text, hint) => { const all = meanings(text).filter(o => o.m > 0.3 && o.m < 200); return (good(hint) ? all.sort((a, b) => off(a.m, hint) - off(b.m, hint)) : all)[0] || null; };

  // Two sides, typed in any order, against a drawn shape. ways: [[across, down]] in pixels; hint: pixels per metre or null
  function match(ways, a, b, hint) {
    let best = null;
    const one = meanings(a), two = meanings(b);
    ways.forEach(([W, L]) => one.forEach((p, i) => two.forEach((q, j) => [[p.m, q.m], [q.m, p.m]].forEach(size => {
      if (p.ft !== q.ft && one.length > 1 && two.length > 1) return; // both bare: in the same unit
      const x = W / size[0], y = L / size[1], shape = off(x, y), far = good(hint) ? Math.max(0, off(Math.sqrt(x * y), hint) - 0.12) : 0, cost = shape + far * 1.5 + (i + j) * 0.01;
      if (size.every(v => v > 0.3 && v < 200) && (!best || cost < best.cost)) best = { x, y, size, shape, cost };
    }))));
    return best;
  }
  const waysOf = r => { const [W, L] = sides(r.box); return r.cut ? [[W, L], [W - r.cut.w, L], [W, L - r.cut.l]] : [[W, L]]; };
  // Printed sizes are rounded: a small difference between the directions is no stretched picture
  const even = ({ x, y, shape }) => (shape < 0.07 ? [Math.sqrt(x * y), Math.sqrt(x * y)] : [x, y]);
  // The scale from one room: { x, y, size } or { problem }
  function fromRoom(room, a, b, hint) {
    const hit = match(waysOf(room), a, b, hint);
    if (!hit) return { problem: 'Write both sides, for example 17\'6 and 11, or 5.3 m and 3.4 m.' };
    if (Math.exp(-hit.shape) < SOUND) return { problem: 'These two numbers do not fit the shape of this room in the drawing. Check them, or choose another room.' };
    const [x, y] = even(hit);
    return { x, y, size: hit.size };
  }
  // From the outside size. When the shape is not the same it was the plot, and only says how large the house can be
  function fromTotal(doc, a, b, guessed) {
    const out = outline(doc), hit = match([out], a, b, guessed && guessed.x);
    if (!hit) return { problem: 'Write both sides, for example 25 and 45, or 7.6 m and 13.7 m.' };
    if (hit.shape < 0.09) { const [x, y] = even(hit); return { x, y, size: hit.size }; }
    const k = least(out, hit.size);
    if (guessed && off(k, guessed.x) > 0.3) return { problem: 'This does not fit the drawing. Give the size of one room instead.' };
    return { x: k, y: k, size: hit.size, plot: true, error: 0.1 };
  }

  // --------------------------------------------------------------------- texts
  const inFeet = m => { const n = Math.round(m / FOOT * 12); return `${Math.floor(n / 12)}'${n % 12 ? ` ${n % 12}"` : ''}`; };
  const show = (w, l) => `${inFeet(w)} x ${inFeet(l)} (${w.toFixed(1)} x ${l.toFixed(1)} m)`;
  const sizesAt = (rooms, s) => rooms.map(r => ({ name: r.name, text: show((r.box[2] - r.box[0]) / s.x, (r.box[3] - r.box[1]) / s.y) }));

  const calm = s => (s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s); // plans shout

  // ---------------------------------------------------------------- the panel
  // o: { doc(), rooms(), edit(fn), measure(), reader }. Gives { node, fill() }; fill() after every change
  function panel(o) {
    let open = false, now = null, stamp = '';
    const node = el('section', { className: 'plan-known', 'aria-label': 'Sizes of the plan' }), head = el('strong'), note = el('p', { className: 'note' });
    const which = el('select', { className: 'field', 'aria-label': 'Which room', on: { change: () => preview() } }), side = label => el('input', { className: 'field', type: 'text', maxLength: 16, autocomplete: 'off', placeholder: label === 'One side' ? "17'6" : "11'", 'aria-label': label, on: { input: () => preview() } });
    const a = side('One side'), b = side('Other side'), list = el('ul', { className: 'plan-known-list', 'aria-live': 'polite' }), wrong = el('p', { className: 'plan-known-wrong', role: 'alert', hidden: true }), set = el('button', { type: 'submit', className: 'btn btn-primary', text: 'Set all sizes' });
    const form = el('form', { on: { submit: e => { e.preventDefault(); preview(true); if (now) use(); } } }, el('span', { className: 'field-label', text: 'Do you know the size of any one room?' }), which, el('div', { className: 'plan-known-sides' }, a, el('span', { text: 'x', 'aria-hidden': 'true' }), b, set), el('p', { className: 'note', text: "Feet or metres: 17'6, 17.6 or 5.3 m" }), wrong, list, el('button', { type: 'button', className: 'btn btn-quiet', text: 'Measure something else', on: { click: () => o.measure() } }));
    const change = el('button', { type: 'button', className: 'btn btn-quiet', text: 'Change', on: { click: () => { open = !open; fill(); if (open) which.focus(); } } });
    node.append(el('div', { className: 'row-between' }, head, change), note, form);

    function use() {
      const { x, y, plot, error } = now, room = o.rooms()[+which.value];
      open = false; a.value = b.value = ''; now = null;
      o.edit(d => { d.scale = plot ? { x, y, from: 'guess', error } : { x, y, from: 'said', rooms: room ? [room.name] : [] }; d.measured = { x: false, y: false }; });
    }
    function preview(asked) {
      const rooms = o.rooms(), d = o.doc(), room = rooms[+which.value], has = a.value.trim() && b.value.trim(), g = d.scale.from === 'guess' ? d.scale : guess(d, o.reader);
      now = has ? (which.value === 'all' ? fromTotal(d, a.value, b.value, g) : room ? fromRoom(room, a.value, b.value, g && g.x) : null) : null;
      const bad = now && now.problem || (asked && !has ? 'Fill in both sides.' : '');
      if (bad) now = null;
      wrong.hidden = !bad; wrong.textContent = bad; set.disabled = !!(has && bad);
      const s = now || (d.scale.x ? d.scale : null);
      list.replaceChildren(...(s ? sizesAt(rooms, s).map(r => el('li', {}, el('span', { text: r.name, 'data-no-translate': '' }), el('span', { text: r.text, 'data-no-translate': '' }))) : []));
    }
    function fill() {
      const d = o.doc(), s = d.scale, rooms = o.rooms(), sure = s.x && s.from !== 'guess', from = Array.isArray(s.rooms) ? s.rooms : [];
      node.hidden = !d.walls.length || !rooms.length;
      if (node.hidden) return;
      node.classList.toggle('soft', !sure);
      head.textContent = !s.x ? 'No size was found' : !sure ? 'Sizes are a guess' : 'Sizes';
      const [w, l] = outline(d);
      note.textContent = !s.x ? 'Tell the size of one room and all others follow.' : !sure ? `No size could be read. From the doors and walls the home is about ${show(w / s.x, l / s.y)}. It may be up to ${Math.round((s.error || 0.2) * 100)} percent larger or smaller. You can go on with this.`
        : s.from === 'said' ? (from.length ? `From the size you gave for ${from[0]}.` : 'From the total size you gave.') : s.from === 'dimensions' ? (d.measured && (d.measured.x || d.measured.y) ? 'From the length you measured.' : 'From the lengths printed in the plan.') : from.length === 1 ? `From the size printed in ${calm(from[0])}.` : from.length ? `From the sizes printed in ${from.length} rooms.` : 'From the sizes printed in the plan.';
      change.hidden = !sure; change.setAttribute('aria-expanded', open); form.hidden = !!sure && !open;
      const names = JSON.stringify(rooms.map(r => r.name));
      if (names !== stamp) { // the choice stays while something else is edited
        const was = which.value; stamp = names;
        which.replaceChildren(...rooms.map((r, i) => el('option', { value: i, text: r.name, 'data-no-translate': '' })), el('option', { value: 'all', text: 'Total size of the house or plot' }));
        if (was === 'all' || rooms[was]) which.value = was;
        else which.value = Math.max(0, rooms.findIndex(r => !r.cut && /living|hall|bed/i.test(r.name))); // a plain rectangle is the easiest to answer
      }
      if (!form.hidden) preview();
    }
    return { node, fill };
  }

  return { guess, fill, parse, match, fromRoom, fromTotal, sizesAt, show, panel };
})();
if (typeof module !== 'undefined') module.exports = PlanAsk;
