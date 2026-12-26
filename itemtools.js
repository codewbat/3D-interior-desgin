// ============================================================================
// CHANGING WHAT IS SELECTED
// ItemTools.apply(id, patch) is the one way an item is changed: the buttons beside
// the item, the panel, the typed requests and the language model all use it.
// WallTools does the same for the walls of the room.
// ============================================================================
const TURN_STEP = 15, HOLD_MS = 450;
const turned = (r, by) => ((Math.round(r + by) % 360) + 360) % 360;
const colorText = c => `#${c.toString(16).padStart(6, '0')}`;

// Buttons with ready colours and one for any colour
function colorRow(colors, now, name, pick) {
  const row = el('div', { className: 'color-palette' });
  colors.forEach(c => row.append(el('button', { type: 'button', className: `color-dot${c === now ? ' active' : ''}`, style: `background:${colorText(c)}`, title: colorName(c), 'aria-label': `${name}: ${colorName(c)}`, 'aria-pressed': String(c === now), 'data-keep': `${name}${c}`, on: { click: () => pick(c) } })));
  row.append(el('input', { type: 'color', className: `color-any${now !== undefined && !colors.includes(now) ? ' active' : ''}`, title: 'Any colour', 'aria-label': `${name}: any colour`, value: colorText(now || 0), 'data-keep': `${name}any`, on: { change: e => pick(parseInt(e.target.value.slice(1), 16)) } }));
  return row;
}

// Redraws a panel and puts the cursor back where it was
function redrawPanel(box, ...children) {
  const at = document.activeElement, keep = box.contains(at) && at.dataset.keep, scrolls = [...box.querySelectorAll('.tool-types')].map(n => [n.scrollLeft, n.scrollTop]);
  box.replaceChildren(...children.filter(Boolean));
  box.querySelectorAll('.tool-types').forEach((n, i) => { if (scrolls[i]) [n.scrollLeft, n.scrollTop] = scrolls[i]; });
  if (keep) { const again = [...box.querySelectorAll('[data-keep]')].find(n => n.dataset.keep === keep); if (again) again.focus({ preventScroll: true }); }
}

const ItemTools = (() => {
  // ================================================================== changing
  // Moves an item to a wall, or from a wall to the floor in front of it, when its new
  // kind hangs differently; otherwise its back stays where it was
  function settle(it, was, wasSize) {
    const def = itemDef(it), [, d] = def.size;
    if ((was.wall !== undefined) !== (def.mount === 'wall')) {
      if (was.wall !== undefined) {
        const wall = roomWalls().find(w => w.id === was.wall), [x, z] = wallPoint(wall, was.u, d / 2 + 0.03);
        ['wall', 'u', 'y', 'size'].forEach(k => { delete it[k]; });
        Object.assign(it, { x: +x.toFixed(3), z: +z.toFixed(3), r: (WALL_TURN[wall.face] + 360) % 360 });
      } else {
        // The wall behind it, or else the nearest one
        const back = { 0: 'n', 90: 'w', 180: 's', 270: 'e' }[turned(Math.round(was.r / 90) * 90, 0)];
        const far = w => { const along = 'ns'.includes(w.face); return Math.abs((along ? was.z : was.x) - w.at) + Math.max(0, w.from - (along ? was.x : was.z), (along ? was.x : was.z) - w.to) + (w.face === back ? -1.5 : 0); };
        const wall = roomWalls().sort((a, b) => far(a) - far(b))[0];
        ['x', 'z', 'r'].forEach(k => { delete it[k]; });
        Object.assign(it, { wall: wall.id, u: +('ns'.includes(wall.face) ? was.x : was.z).toFixed(3), y: def.y });
      }
    } else if (def.mount === 'wall') { if (def.y === 0) it.y = 0; } else if (!def.mount && it.r === was.r && wallGaps(was).some(g => g.gap < 0.12)) {
      const a = it.r * Math.PI / 180, by = (d - wasSize[1]) / 2;
      it.x = +(it.x + Math.sin(a) * by).toFixed(3); it.z = +(it.z + Math.cos(a) * by).toFixed(3);
    }
    keepInside(it);
  }

  const sizeText = size => `${size.map(v => showLength(v).split(' ')[0]).join(' × ')} ${lengthUnit}`;

  // patch: t type, o option, b brand, c and c2 colours, dims [w, d, h], size [w, h] of an
  // opening, r angle, turn degrees to add. null for o, b, c2, dims or size means the usual.
  // Returns what changed in a few words, or null when nothing did.
  function apply(id, patch) {
    const it = findItem(id);
    if (!it || !patch || typeof patch !== 'object') return null;
    const was = JSON.parse(JSON.stringify(it)), before = itemDef(it), wasSize = [...before.size], said = [], has = k => patch[k] !== undefined;
    if (it.locked && ['t', 'o', 'dims', 'size', 'r', 'turn'].some(has)) return `${before.name} is locked`;
    const num = v => typeof v === 'number' && Number.isFinite(v);

    if (it.t !== undefined && it.t !== 'file') {
      if (typeof patch.t === 'string' && patch.t !== it.t && Object.prototype.hasOwnProperty.call(Furniture.ITEMS, patch.t)) {
        const to = Furniture.ITEMS[patch.t];
        if (to.family && to.family === before.family && !isOff(patch.t)) { Furniture.changeKind(it, patch.t); said.push(`changed to ${lower(to.name)}`); }
      }
      const def = Furniture.ITEMS[it.t], option = Furniture.optionOf(def, patch.o);
      if (option || patch.o === null) {
        if (option) it.o = option.id; else delete it.o;
        if (!Furniture.takesSize(it.t)) delete it.dims; // a size on offer replaces the user's own
        if (it.o !== was.o || (was.dims && !it.dims)) said.push(`${(option || (def.options || [{ label: 'usual size' }])[0]).label}`);
      }
      const own = Array.isArray(patch.dims) ? patch.dims : Array.isArray(patch.size) && patch.size.length === 2 ? [patch.size[0], null, patch.size[1]] : null;
      if (patch.dims === null || patch.size === null) { delete it.dims; delete it.size; if (was.dims || was.size) said.push('usual size'); } else if (own && def.resize !== false) {
        const now = Furniture.sizeOf(it), want = own.length === 3 && now.map((v, i) => (num(own[i]) ? own[i] : v));
        if (want && Furniture.takesSize(it.t)) it.size = [+clamp(want[0], 0.4, 6).toFixed(3), +clamp(want[2], 0.3, 4).toFixed(3)];
        else if (want) { const dims = cleanDims(it, want); if (dims) it.dims = dims; else delete it.dims; }
        const got = Furniture.sizeOf(it);
        if (got.some((v, i) => Math.abs(v - now[i]) > 0.001)) said.push(sizeText(Furniture.takesSize(it.t) ? [got[0], got[2]] : got));
      }
      if (isColor(patch.c) && def.colors && it.c !== patch.c) { it.c = patch.c; said.push(colorName(patch.c).toLowerCase()); }
      if (def.colors2 && (isColor(patch.c2) || patch.c2 === null) && (it.c2 ?? null) !== patch.c2) { if (patch.c2 === null) delete it.c2; else it.c2 = patch.c2; said.push(`${secondName(def).toLowerCase()} ${colorName(it.c2 ?? def.colors2[0]).toLowerCase()}`); }
      if (has('b') && (it.b || '') !== cleanBrand(patch.b)) { if (cleanBrand(patch.b)) it.b = cleanBrand(patch.b); else delete it.b; said.push(it.b ? `brand ${it.b}` : 'no brand'); }
      if (has('g') && gradeable(it.t) && (it.g || 1) !== ([2, 3].includes(patch.g) ? patch.g : 1)) { if ([2, 3].includes(patch.g)) it.g = patch.g; else delete it.g; said.push(`${(gradeOf(it) || { label: 'Standard' }).label.toLowerCase()} quality`); }
    }

    const by = num(patch.r) ? patch.r - (it.r || 0) : num(patch.turn) ? patch.turn : 0;
    if (it.r !== undefined && before.mount !== 'wall' && by % 360) {
      if (it.len) { if (Math.round(by / 90) % 2 || Math.abs(by) < 90) { it.r = 90 - it.r; said.push('turned'); } } else { it.r = turned(it.r, by); if (it.r !== was.r) said.push(`turned ${Math.abs(Math.round(num(patch.turn) ? patch.turn : by))}°`); }
    }
    if (JSON.stringify(it) === JSON.stringify(was)) return null;
    settle(it, was, wasSize);
    itemsChanged();
    if (selectedId === id) selectItem(id);
    return said.length ? `${before.name}: ${said.join(', ')}` : null;
  }

  const secondName = def => ({ window: 'Frame', door: 'Frame', bed: 'Bed frame', sofa: 'Legs', chair: 'Legs and frame', table: 'Legs' })[def.family] || 'Second colour';

  // ==================================================================== panel
  const ui = {};
  let openPart = null; // on small screens one part is open at a time

  function lengthStep(label, value, set) {
    const step = lengthUnit === 'ft' ? 0.5 : 0.1, shown = lengthIn2(value);
    const input = el('input', { type: 'number', className: 'field', step: 'any', min: 0, inputMode: 'decimal', value: shown, 'aria-label': `${label} in ${lengthUnit === 'ft' ? 'feet' : 'metres'}`, 'data-keep': label, on: { change: e => { const v = parseFloat(e.target.value); if (v > 0 && v !== shown) set(toMetres(v)); e.target.value = lengthIn2(value); } } });
    const button = (sign, word) => el('button', { type: 'button', className: 'tool-step', text: sign < 0 ? '−' : '+', 'aria-label': `${label}: ${word}`, 'data-keep': label + sign, on: { click: () => set(toMetres(Math.round((shown + sign * step) * 100) / 100)) } });
    return el('div', { className: 'tool-length' }, el('span', { text: label }), button(-1, 'smaller'), input, button(1, 'bigger'));
  }
  const lengthIn2 = m => +(lengthUnit === 'ft' ? m / FT : m).toFixed(lengthUnit === 'ft' ? 1 : 2);

  // The parts of the panel for this item: [id, name, content]
  function partsFor(it) {
    const def = itemDef(it), id = it.id, set = patch => apply(id, patch), out = [], choose = el('div', { className: 'tool-chips' });
    const chip = (text, on, click, more = {}) => el('button', { type: 'button', className: `b-chip${on ? ' active' : ''}`, text, 'aria-pressed': String(!!on), 'data-keep': `chip${text}`, on: { click }, ...more });
    if (it.len) return [['turn', 'Turn', el('div', { className: 'tool-chips' }, chip('Turn', false, () => set({ turn: 90 })))]];
    if (def.mount !== 'wall' && !it.locked) {
      // Shown with the clock, as the arrows go; it.r runs the other way
      const angle = el('input', { type: 'number', className: 'field', min: 0, max: 359, step: 1, value: turned(0, -it.r), 'aria-label': 'Angle in degrees', 'data-keep': 'angle', on: { change: e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) set({ r: turned(0, -v) }); e.target.value = turned(0, -it.r); } } });
      const turn = (by, name, picture) => el('button', { type: 'button', className: 'tool-step', title: name, 'aria-label': name, 'data-keep': name, on: { click: e => set({ turn: by * (e.shiftKey ? 90 / TURN_STEP : 1) }) } }, icon(picture));
      out.push(['turn', 'Turn', el('div', {}, el('div', { className: 'tool-turn' }, turn(TURN_STEP, 'Turn left a little', 'turn-left'), el('span', { className: 'tool-angle' }, angle, el('span', { text: '°' })), turn(-TURN_STEP, 'Turn right a little', 'turn-right')),
        el('div', { className: 'tool-chips' }, chip('Quarter turn', false, () => set({ turn: -90 })), chip('Turn around', false, () => set({ turn: 180 }))))]);
    }
    if (it.t !== 'file') {
      if (def.colors) out.push(['color', 'Colour', colorRow(def.colors, it.c, 'Colour', c => set({ c }))]);
      if (def.colors2) out.push(['color2', secondName(def), colorRow(def.colors2, it.c2 ?? def.colors2[0], secondName(def), c => set({ c2: c }))]);
      const kinds = def.family ? Furniture.family(def.family).filter(t => t === it.t || !isOff(t)) : [];
      if (kinds.length > 1 && !it.locked) out.push(['type', 'Type', el('div', { className: 'tool-types' }, ...kinds.map(t => {
        const d = Furniture.ITEMS[t], thumb = el('span', { className: 'card-thumb' });
        showCardPicture(thumb, 'item', { item: t });
        return el('button', { type: 'button', className: `style-card${t === it.t ? ' active' : ''}`, title: d.name, 'aria-label': d.name, 'aria-pressed': String(t === it.t), 'data-keep': `type${t}`, on: { click: () => set({ t }) } }, thumb, el('strong', { text: d.variant || d.name }), el('span', { className: 'note', text: formatPrice(itemPrice(t)) }));
      }))]);
      // Options are sizes, or looks of the same size, such as a window with a blind
      const options = it.locked ? [] : def.options || [], own = it.dims || it.size, sizes = new Set(options.map(o => String(o.size || def.size))).size > 1 && !Furniture.takesSize(it.t);
      options.forEach((o, i) => choose.append(chip(o.label, (sizes ? !own : true) && (Furniture.optionOf(def, it.o) ? it.o === o.id : i === 0), () => set({ o: o.id }))));
      if (options.length && !sizes) out.push(['style', 'Style', choose]);
      if (def.resize !== false && !it.locked) {
        const [w, d, h] = def.size;
        const lengths = [lengthStep('Width', w, v => set({ dims: [v, null, null] })), Furniture.takesSize(it.t) ? null : lengthStep('Depth', d, v => set({ dims: [null, v, null] })), lengthStep('Height', h, v => set({ dims: [null, null, v] }))];
        out.push(['size', 'Size', el('div', {}, sizes ? choose : null, el('div', { className: 'tool-lengths' }, ...lengths.filter(Boolean)), own ? el('div', { className: 'tool-chips' }, chip('Usual size', false, () => set({ dims: null }))) : null)]);
      } else if (sizes) out.push(['size', 'Size', choose]);
      const brands = [...new Set([...(def.brands || []), ...(typeof Master === 'undefined' ? [] : Master.brands(it.t))])];
      if (brands.length || it.b) {
        const other = !!it.b && !brands.includes(it.b), typed = el('input', { type: 'text', className: 'field', maxLength: 30, value: other ? it.b : '', placeholder: 'Name of the brand', 'aria-label': 'Name of the brand', 'data-no-translate': '', 'data-keep': 'brandname', on: { change: e => set({ b: e.target.value }) } });
        typed.classList.toggle('hidden', !other);
        const select = el('select', { className: 'field', 'aria-label': 'Brand', 'data-keep': 'brand', on: { change: e => { const v = e.target.value; typed.classList.toggle('hidden', v !== 'other'); if (v === 'other') typed.focus(); else set({ b: v.slice(1) }); } } }, el('option', { value: '-', text: 'No brand' }), ...brands.map(b => el('option', { value: `-${b}`, text: b, 'data-no-translate': '' })), el('option', { value: 'other', text: 'Another brand' }));
        select.value = other ? 'other' : `-${it.b || ''}`;
        out.push(['brand', 'Brand', el('div', { className: 'tool-brand' }, select, typed)]);
      }
      if (gradeable(it.t) && !it.locked) out.push(['quality', 'Quality', el('div', { className: 'tool-chips' }, ...[[1, 'Standard'], ...Object.entries(GRADES).map(([g, { label }]) => [+g, label])].map(([g, label]) => chip(label, (it.g || 1) === g, () => set({ g }))))]);
    }
    return out;
  }

  function show(it) {
    if (!ui.parts) return;
    const parts = partsFor(it), open = parts.some(([id]) => id === openPart) ? openPart : null;
    redrawPanel(ui.parts,
      el('div', { className: 'tool-tabs' }, ...parts.map(([id, name]) => el('button', { type: 'button', className: `b-chip${id === open ? ' active' : ''}`, text: name, 'aria-expanded': String(id === open), 'data-keep': `tab${id}`, on: { click: () => { openPart = openPart === id ? null : id; show(it); wantView(); } } }))),
      ...parts.map(([id, name, content]) => el('section', { className: `tool-part${id === open ? ' open' : ''}`, 'data-part-of': id }, el('h3', { text: name }), content)),
      itemDef(it).note && el('p', { className: 'note item-about', text: itemDef(it).note }));
    if (ui.shown !== it.id) {
      ui.shown = it.id;
      if (innerWidth < 1060 && !$('sidebar').classList.contains('collapsed')) $('btn-toggle-sidebar').click(); // both do not fit on a small screen
      wantView();
    }
    track();
  }

  // ===================================================== buttons beside the item
  let ring = null, turning = null, viewWanted = false, down = 0;
  const _v = new THREE.Vector3(), _ray = new THREE.Raycaster(), _mouse = new THREE.Vector2();
  const wantView = () => { viewWanted = true; };

  function makeRing() {
    ring = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0x0fa3b1, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    _linearMaterials.add(m);
    const line = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 96), m), arrow = new THREE.Mesh(new THREE.CircleGeometry(0.1, 3), m);
    line.rotation.x = arrow.rotation.x = -Math.PI / 2;
    arrow.rotation.z = -Math.PI / 2; // points to the front of the item
    ring.userData.arrow = arrow;
    ring.add(line, arrow);
    ring.traverse(o => { o.raycast = () => {}; });
    scene.add(ring);
  }

  // The item, when buttons belong beside it
  function target() {
    const it = selectedId && findItem(selectedId), node = it && itemNode(selectedId);
    if (!node || !node.visible || it.locked || itemDef(it).mount === 'wall' || handOn() || Home.view() || document.body.classList.contains('walking')) return null;
    return $('item-bar').offsetParent === null && getComputedStyle($('item-bar')).display === 'none' ? null : it;
  }

  const toScreen = (x, y, z) => { _v.set(x, y, z).project(camera); return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight, behind: _v.z > 1 }; };
  const planeOf = it => (itemDef(it).mount === 'ceiling' ? sceneState.room.height : itemNode(it.id).position.y);

  // The box an item takes on the screen, from its eight corners
  function screenBox(it) {
    const def = itemDef(it), [w, d, h] = def.size, node = itemNode(it.id), a = node.rotation.y, out = { left: 1e9, right: -1e9, top: 1e9, bottom: -1e9 };
    const back = def.mount === 'wall' ? 0 : -d / 2, low = def.mount === 'ceiling' ? -h : 0;
    for (let i = 0; i < 8; i++) {
      const lx = i & 1 ? w / 2 : -w / 2, lz = back + (i & 2 ? d : 0), p = toScreen(node.position.x + lx * Math.cos(a) + lz * Math.sin(a), node.position.y + low + (i & 4 ? h : 0), node.position.z - lx * Math.sin(a) + lz * Math.cos(a));
      if (p.behind) return null;
      out.left = Math.min(out.left, p.x); out.right = Math.max(out.right, p.x); out.top = Math.min(out.top, p.y); out.bottom = Math.max(out.bottom, p.y);
    }
    return out;
  }

  // The part of the screen no panel lies over
  function freeScreen() {
    const free = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, W = innerWidth;
    const rects = sel => [...document.querySelectorAll(sel)].map(n => n.getBoundingClientRect()).filter(r => r.width && r.height);
    rects('.top-nav').forEach(r => { free.top = Math.max(free.top, r.bottom); });
    if (W > 768) rects('#sidebar:not(.collapsed)').forEach(r => { free.left = Math.max(free.left, r.right); });
    rects('#item-bar, #wall-bar, .drawer, .ai-prompt-dock, .nav-actions').forEach(r => { if (r.left > W * 0.4 && r.height > 160) free.right = Math.min(free.right, r.left); else if (r.top > innerHeight * 0.3) free.bottom = Math.min(free.bottom, r.top); });
    return free;
  }

  // Slides the picture so that the item is not under a panel. The view keeps its direction.
  function clearView(it) {
    const box = screenBox(it), free = freeScreen(), edge = 58;
    if (!box) return;
    const slide = (lo, hi, from, to) => { if (hi - lo > to - from) return (from + to) / 2 - (lo + hi) / 2; return lo < from ? from - lo : hi > to ? to - hi : 0; };
    const dx = slide(box.left, box.right, free.left + edge, free.right - edge), dy = slide(box.top, box.bottom, free.top + 10, free.bottom - 62);
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    const node = itemNode(it.id), far = _v.copy(node.position).sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3())), k = 2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(0.5, far) / innerHeight;
    const by = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(-dx * k).add(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(dy * k));
    if (camera.position.y + by.y < 0.5) by.y = Math.min(0, 0.5 - camera.position.y);
    glide = { left: by, done: 0 };
  }
  let glide = null;
  function moveView(seconds) {
    if (!glide) return false;
    const before = glide.done, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    glide.done = still ? 1 : Math.min(1, glide.done + seconds * 4);
    const ease = t => 1 - (1 - t) ** 3, step = glide.left.clone().multiplyScalar(ease(glide.done) - ease(before));
    camera.position.add(step); controls.target.add(step);
    if (glide.done >= 1) { glide = null; changed(); }
    return true;
  }

  // Puts the ring and the buttons where the item is now; runs before every frame
  function track() {
    if (!ui.left) return;
    const it = target();
    if (ring) ring.visible = !!it && !it.len;
    [ui.left, ui.right].forEach(b => b.classList.toggle('hidden', !it));
    ui.knob.classList.toggle('hidden', !it || !!it.len);
    ui.angle.classList.toggle('hidden', !turning);
    if (!it) return;
    const def = itemDef(it), box = screenBox(it), y = planeOf(it), [w, d] = def.size, radius = Math.hypot(w, d) / 2 + 0.12, node = itemNode(it.id), { x, z } = node.position, free = freeScreen();
    if (!it.len) {
      if (!ring) makeRing();
      ring.visible = true;
      ring.position.set(x, y + (def.mount === 'ceiling' ? -0.02 : 0.028), z);
      ring.rotation.y = node.rotation.y;
      ring.scale.setScalar(radius);
      const small = clamp(0.35 / radius, 0.4, 2.2);
      ring.userData.arrow.scale.setScalar(small);
      ring.userData.arrow.position.z = 1 + 0.1 * small;
    }
    // On the screen: how far the ring reaches, and its nearest point
    const edge = { left: box ? box.left : innerWidth / 2, right: box ? box.right : innerWidth / 2 };
    let near = null;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, p = toScreen(x + Math.sin(a) * radius, y, z + Math.cos(a) * radius);
      if (p.behind) continue;
      edge.left = Math.min(edge.left, p.x); edge.right = Math.max(edge.right, p.x);
      if (!near || p.y > near.y) near = p;
    }
    const toCamera = Math.atan2(camera.position.x - x, camera.position.z - z), handle = turning ? turning.pointer : toScreen(x + Math.sin(toCamera) * radius, y, z + Math.cos(toCamera) * radius);
    const S = 48, place = (node, px, py) => { node.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`; };
    const row = clamp(near ? near.y - S * 0.4 : (free.top + free.bottom) / 2, free.top + 8, free.bottom - S - 8);
    place(ui.left, clamp(edge.left - S - 10, free.left + 8, free.right - S * 3 - 24), row);
    place(ui.right, clamp(edge.right + 10, free.left + S * 2 + 24, free.right - S - 8), row);
    const under = box ? Math.max(handle.y, turning ? 0 : box.bottom + S / 2 - 6) : handle.y, kx = clamp(handle.x, free.left + S + 8, free.right - S - 8), ky = clamp(under, free.top + S, free.bottom - S / 2 - 4);
    place(ui.knob, kx - S / 2, ky - S / 2);
    place(ui.angle, kx - 30, ky - S / 2 - 38);
  }

  // The direction from the item to the pointer, in degrees, on the plane it stands on
  function pointerAngle(e, it) {
    const p = new THREE.Vector3(), { x, z } = turning;
    _mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    _ray.setFromCamera(_mouse, camera);
    if (!_ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeOf(it)), p) || Math.hypot(p.x - x, p.z - z) < 0.05) return null;
    return Math.atan2(p.x - x, p.z - z) * 180 / Math.PI;
  }

  function startTurning(e) {
    const it = target();
    if (!it || e.button) return;
    e.preventDefault();
    ui.knob.setPointerCapture(e.pointerId);
    turning = { id: it.id, r: it.r, x: it.x, z: it.z, pointer: { x: e.clientX, y: e.clientY } };
    turning.from = pointerAngle(e, it);
    controls.enabled = false;
    ui.angle.textContent = `${turned(0, -it.r)}°`;
  }
  function keepTurning(e) {
    const it = turning && findItem(turning.id);
    if (!it) return;
    turning.pointer = { x: e.clientX, y: e.clientY };
    const a = pointerAngle(e, it);
    if (a === null) return;
    if (turning.from === null) { turning.from = a; return; }
    const free = turned(turning.r, a - turning.from), step = Math.round(free / TURN_STEP) * TURN_STEP;
    // Free, but it holds on to every 15 degrees when it comes near one
    Object.assign(it, { x: turning.x, z: turning.z, r: Math.abs(free - step) <= 4 ? turned(step, 0) : free });
    keepInside(it);
    placeNode(itemNode(it.id), it);
    updateSelectionBox(!!clashOf(it));
    showItemNote(it);
    const typed = ui.parts.querySelector('[data-keep=angle]');
    if (typed) typed.value = turned(0, -it.r);
    ui.angle.textContent = `${turned(0, -it.r)}°`;
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }
  function stopTurning() {
    if (!turning) return;
    const { id } = turning;
    turning = null;
    controls.enabled = true;
    itemsChanged();
    selectItem(id);
  }

  // A press turns by 15 degrees; holding it, or Shift, by a quarter
  function turnButton(name, by, picture) {
    let timer = null, held = false;
    const go = far => { if (selectedId) apply(selectedId, { turn: by * (far ? 90 : TURN_STEP) }); };
    const stop = () => clearTimeout(timer);
    const words = `Turn ${name}. Hold for a quarter turn`;
    return el('button', { type: 'button', className: 'turn-button hidden', title: words, 'aria-label': words, on: {
      pointerdown: e => { if (e.button) return; held = false; stop(); timer = setTimeout(() => { held = true; go(true); }, HOLD_MS); },
      pointerup: stop, pointerleave: stop, pointercancel: stop, contextmenu: e => e.preventDefault(),
      click: e => { stop(); if (held) held = false; else go(e.shiftKey); }
    } }, icon(picture));
  }

  Hooks.setup.push(() => {
    ui.parts = el('div', { id: 'item-parts' });
    $('item-bar').append(ui.parts);
    ui.left = turnButton('left', 1, 'turn-left');
    ui.right = turnButton('right', -1, 'turn-right');
    ui.knob = el('button', { type: 'button', className: 'turn-knob hidden', title: 'Drag to turn', 'aria-label': 'Drag to turn, or use the arrow keys', on: {
      pointerdown: startTurning, pointermove: keepTurning, pointerup: stopTurning, pointercancel: stopTurning, contextmenu: e => e.preventDefault(),
      keydown: e => { const by = { ArrowLeft: TURN_STEP, ArrowRight: -TURN_STEP }[e.key]; if (by && selectedId) { e.preventDefault(); apply(selectedId, { turn: by }); } }
    } }, el('span', { text: '⟷', 'aria-hidden': 'true' }));
    ui.angle = el('output', { className: 'turn-angle hidden' });
    document.body.append(el('div', { id: 'item-tools' }, ui.left, ui.right, ui.knob, ui.angle));
    ['pointerdown', 'pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, () => { down = type === 'pointerdown' ? 1 : 0; if (down) glide = null; }, true));
    document.querySelectorAll('.unit-btn').forEach(b => b.addEventListener('click', () => { const it = selectedId && findItem(selectedId); if (it) show(it); }));
    window.addEventListener('resize', wantView);
    Hooks.frame.push(seconds => {
      const it = selectedId && findItem(selectedId);
      if (!it) { ui.shown = null; viewWanted = false; } else if (viewWanted && !down && !turning && itemNode(it.id)) { viewWanted = false; if (!Home.view() && !document.body.classList.contains('walking')) clearView(it); }
      const moving = moveView(seconds);
      if (moving) camera.updateMatrixWorld();
      track();
      return moving;
    });
  });

  return { apply, settle, show, track, freeScreen, screenBox, helpers: () => (ring ? [ring] : []) };
})();

// ============================================================================
// WALLS: press one in the room, then choose its colour and finish
// ============================================================================
const WallTools = (() => {
  const NAMES = { n: 'Back wall', s: 'Front wall', w: 'Left wall', e: 'Right wall', a: 'Corner wall', b: 'Corner wall' };
  let bar = null, body = null, side = null, all = false, frame = null, from = null;

  // The one way walls are changed. side: n, e, s, w, a, b or 'all'. Returns what changed, or null.
  function apply(which, patch) {
    const f = patch && WALL_FINISHES.find(([id]) => id === patch.f), c = patch && isColor(patch.c) ? patch.c : undefined, before = JSON.stringify(sceneState.room);
    if ((which !== 'all' && !roomWalls().some(w => w.id === which)) || (!f && c === undefined)) return null;
    setWalls(sceneState, which, { c, f: f && f[0] });
    if (JSON.stringify(sceneState.room) === before) return null;
    refreshScene();
    return `${which === 'all' ? 'All walls' : NAMES[which]}: ${[c !== undefined && colorName(c).toLowerCase(), f && f[1].toLowerCase()].filter(Boolean).join(', ')}`;
  }

  // Wall colours that go with what stands in the room: soft versions of its main colour,
  // of the colour across from it, and one that is deeper
  function matching(state = sceneState) {
    const found = [], put = (c, weight) => { if (isColor(c)) found.push({ c, weight }); };
    if (state.roomType === 'hall') { put(state.stage.curtainColor, 6); put(state.tables.clothColor, 4); put(state.chairs.cushionColor, 3); }
    state.items.forEach(it => { const d = Furniture.ITEMS[it.t]; if (d && d.colors && d.colors !== Furniture.WOODS && ['Seating', 'Beds', 'Decor', 'Tables'].includes(d.group)) { const [w, dp] = Furniture.sizeOf(it); put(it.c, w * dp * (d.flat ? 0.2 : 1)); } });
    const hsl = c => { const [r, g, b] = [c >> 16 & 255, c >> 8 & 255, c & 255].map(v => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2; return { h: !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 / 6 : hi === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l }; };
    const make = (h, s, l) => { const k = n => { const a = (n + h * 12) % 12; return Math.round((l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(a - 3, 9 - a, 1))) * 255); }; return k(0) << 16 | k(8) << 8 | k(4); };
    // Between white and black, the stronger a colour is the more it counts
    const main = found.map(f => ({ ...f, ...hsl(f.c) })).sort((a, b) => b.weight * (0.1 + b.s * (1 - Math.abs(2 * b.l - 1))) - a.weight * (0.1 + a.s * (1 - Math.abs(2 * a.l - 1))))[0];
    if (!main) return [0xece5d8, 0xb9c4ae, 0xbfd0d9];
    const s = Math.min(0.42, main.s * 0.6);
    if (s < 0.06) return main.l > 0.65 ? [0xb9c4ae, 0xc08a6b, 0x2f5b63] : [0xece5d8, 0xe3c9c0, 0xbfd0d9];
    return [make(main.h, s, 0.87), make((main.h + 0.5) % 1, s * 0.8, 0.87), make(main.h, s * 0.75, main.l < 0.45 ? 0.68 : 0.36)];
  }
  function match(which = 'all') {
    const list = matching(), now = wallLook(which === 'all' ? 'n' : which).c;
    return apply(which, { c: list[(list.indexOf(now) + 1) % list.length] });
  }

  function outline() {
    if (frame) { scene.remove(frame); frame.geometry.dispose(); frame = null; }
    const wall = side && roomWalls().find(w => w.id === side);
    if (!wall) return;
    const H = sceneState.room.height, at = (u, y) => { const [x, z] = wallPoint(wall, u, 0.02); return new THREE.Vector3(x, y, z); };
    frame = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([at(wall.from, 0.02), at(wall.to, 0.02), at(wall.to, H - 0.02), at(wall.from, H - 0.02)]), new THREE.LineBasicMaterial({ color: 0x0fa3b1, depthTest: false }));
    _linearMaterials.add(frame.material);
    frame.raycast = () => {};
    scene.add(frame);
  }

  function draw() {
    if (!side) return;
    const look = wallLook(side), target = () => (all ? 'all' : side), pick = (on, text, click) => el('button', { type: 'button', className: `b-chip${on ? ' active' : ''}`, text, 'aria-pressed': String(on), 'data-keep': text, on: { click } });
    redrawPanel(body,
      el('div', { className: 'tool-chips', role: 'group', 'aria-label': 'Which walls' }, pick(!all, 'This wall', () => { all = false; draw(); }), pick(all, 'All walls', () => { all = true; draw(); })),
      el('section', { className: 'tool-part open' }, el('h3', { text: 'Colour' }), colorRow(WALL_COLORS.map(w => w[1]), look.c, 'Wall', c => apply(target(), { c })),
        el('div', { className: 'tool-chips' }, el('button', { type: 'button', className: 'btn btn-outline', text: 'Match the furniture', title: 'Picks a wall colour that goes with the room. Press again for another one', 'data-keep': 'match', on: { click: () => { if (!match(target())) return; showGlobalToast('Walls matched', 'Press again for another colour.', 2500); } } }))),
      el('section', { className: 'tool-part open' }, el('h3', { text: 'Finish' }), el('div', { className: 'tool-types tool-finishes' }, ...WALL_FINISHES.map(([id, name]) => el('button', { type: 'button', className: `style-card${id === look.f ? ' active' : ''}`, 'aria-pressed': String(id === look.f), 'data-keep': `f${id}`, on: { click: () => apply(target(), { f: id }) } }, el('span', { className: 'card-thumb', style: `background-image:url(${Surfaces.swatch(id, look.c)})` }), el('strong', { text: name }))))));
    $('wall-bar-name').textContent = all ? 'All walls' : NAMES[side];
  }

  function select(id) {
    selectItem(null);
    openDrawer(null);
    side = id;
    bar.classList.remove('hidden');
    draw();
    outline();
    invalidate();
  }
  function close() {
    if (!side) return;
    side = null;
    bar.classList.add('hidden');
    outline();
    invalidate();
  }

  // The wall under the pointer, if nothing else that can be chosen is in front of it
  function wallAt(e) {
    const r = renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(), meshes = [];
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    scene.traverseVisible(o => { if (o.isMesh && o !== _vpIndicatorMesh) meshes.push(o); });
    for (const hit of ray.intersectObjects(meshes, false)) {
      for (let o = hit.object; o; o = o.parent) {
        if (o.userData.wallId) return o.userData.wallId;
        if (o.userData.itemId || _vpClickableMap.has(o)) return null;
      }
    }
    return null;
  }

  Hooks.setup.push(() => {
    body = el('div', { id: 'wall-parts' });
    bar = el('div', { id: 'wall-bar', className: 'item-bar panel hidden', role: 'toolbar', 'aria-label': 'Selected wall' },
      el('div', { className: 'item-bar-info' }, el('strong', { id: 'wall-bar-name' })), el('div', { className: 'item-bar-actions' }, el('button', { type: 'button', className: 'btn-close', 'aria-label': 'Done', on: { click: close } }, icon('close'))), body);
    document.body.append(bar);
    const area = renderer.domElement.parentElement;
    area.addEventListener('pointerdown', e => { from = e.button || !e.isPrimary || handOn() ? null : { x: e.clientX, y: e.clientY, at: Date.now() }; }, true);
    // Runs before the click handling in app.js, which knows nothing of walls
    area.addEventListener('pointerup', e => {
      const start = from;
      from = null;
      if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12 || Date.now() - start.at > 700 || Date.now() - _suppressPick < 250) return;
      const id = wallAt(e);
      if (!id) { close(); return; }
      _suppressPick = Date.now();
      select(id);
    }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && side && !e.target.closest('input, textarea, dialog')) close(); });
    document.addEventListener('studio:opened', close);
    document.addEventListener('studio:changed', () => { if (!side) return; if (!roomWalls().some(w => w.id === side)) close(); else { draw(); outline(); } });
    Hooks.frame.push(() => { if (side && (handOn() || Home.view() || document.querySelector('.drawer:not(.hidden)'))) close(); return false; });
  });

  return { apply, match, matching, select, close, selected: () => side, helpers: () => (frame ? [frame] : []) };
})();
