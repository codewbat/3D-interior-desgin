// ============================================================================
// L-SHAPED ROOMS AND INNER WALLS
// The geometry every other part relies on (roomWalls, fitInside, wallObstacles,
// insideRoom) is in studio.js under "THE SHAPE OF THE ROOM". Here: drawing, editing,
// the Shape section of the Room panel, and the typed commands.
// ============================================================================
const LOW_WALL = 1.1, DOORWAY_HEIGHT = 2.1;

// Floor or ceiling. Its picture coordinates run 0..1 over the whole W x L box, as on a
// PlaneGeometry, so floor textures keep their scale in an L.
function floorPlane(room, ceiling) {
  const { width: W, length: L } = room, cut = notchBox(room), flip = ceiling ? 1 : -1; // the ceiling is turned the other way up
  if (!cut) return new THREE.PlaneGeometry(W, L);
  const X = cut.sx * W / 2, Z = cut.sz * L / 2;
  const shape = new THREE.Shape([[-X, -Z], [X, -Z], [X, cut.z], [cut.x, cut.z], [cut.x, Z], [-X, Z]].map(([x, z]) => new THREE.Vector2(x, z * flip)));
  const plane = new THREE.ShapeGeometry(shape), at = plane.attributes.position, uv = plane.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / W + 0.5, at.getY(i) / L + 0.5);
  return plane;
}

// ------------------------------------------------------------- inner walls in 3D
let _wallBlock = null;
function renderInnerWalls() {
  const { height: H, wallColor } = sceneState.room, before = partGroup('inner');
  scenePart('inner', ['plain', H, wallColor, sceneState.innerWalls.map(({ locked, ...w }) => w)], g => {
    if (!sceneState.innerWalls.length) return;
    _wallBlock = _wallBlock || new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const paint = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.9 }), white = new THREE.MeshStandardMaterial({ color: 0xf7f6f2, roughness: 0.65 });
    sceneState.innerWalls.forEach(it => {
      const node = new THREE.Group(), body = new THREE.Group(), h = it.len / 2, d = it.door;
      const block = (from, to, y, high, mat, extra = 0) => {
        if (to - from < 0.02 || high <= 0) return;
        const m = new THREE.Mesh(_wallBlock, mat);
        m.position.set((from + to) / 2, y, 0);
        m.scale.set(to - from + extra, high, WALL_THICK + extra);
        m.castShadow = m.receiveShadow = true;
        m.userData.full = [y, high];
        body.add(m);
      };
      (d ? [[-h, d.at - d.w / 2], [d.at + d.w / 2, h]] : [[-h, h]]).forEach(([a, b]) => { block(a, b, 0, H, paint); block(a, b, 0, 0.09, white, 0.012); });
      if (d) block(d.at - d.w / 2, d.at + d.w / 2, DOORWAY_HEIGHT, H - DOORWAY_HEIGHT, paint);
      node.add(body);
      node.userData.itemId = it.id;
      placeNode(node, it);
      vpTagObject(node, it.id, 'item', { name: 'Inner wall' });
      g.add(node);
    });
  });
  if (partGroup('inner') !== before) { cutInnerWalls(); updateSelectionBox(); }
}

// Seen from outside or above, inner walls are cut low so the room stays in view.
// Runs before every drawn frame; does work only when the camera goes in or out.
function cutInnerWalls(low = camera.position.y > sceneState.room.height || !insideRoom(camera.position.x, camera.position.z)) {
  const g = partGroup('inner');
  if (!g) return;
  g.visible = sceneState.view.walls;
  if (g.userData.low === low) return;
  g.userData.low = low;
  g.traverse(m => {
    if (!m.userData.full) return;
    const [y, high] = m.userData.full, over = low && y > 0; // the piece above a doorway
    m.visible = !over;
    m.position.y = over ? 0 : y;
    m.scale.y = over ? 0.01 : low ? Math.min(high, LOW_WALL) : high;
  });
  if (!g.children.length) return;
  renderer.shadowMap.needsUpdate = true;
  if (selectedId && findItem(selectedId) && findItem(selectedId).len) updateSelectionBox();
}

// ------------------------------------------------------------------- editing
// Cuts a corner away, or fills it again with null. What stood there moves inside.
function setNotch(notch) {
  const { room, items, innerWalls } = sceneState, old = room.notch, place = it => JSON.stringify([it.x, it.z, it.wall, it.u]);
  if (isHall()) return;
  const before = new Map(items.map(it => [it, place(it)]));
  room.notch = cleanNotch(room, notch);
  const walls = roomWalls();
  items.forEach(it => {
    if (it.wall === 'a') it.wall = old.corner[0]; else if (it.wall === 'b') it.wall = old.corner[1];
    const wall = walls.find(w => w.id === it.wall);
    if (wall && (it.u < wall.from || it.u > wall.to)) it.wall = 'ns'.includes(it.wall) ? 'a' : 'b';
    keepInside(it);
  });
  innerWalls.forEach(w => keepInside(w));
  items.forEach(it => { if ((place(it) !== before.get(it) && clashOf(it)) || (it.wall && tooWide(it))) findSpot(it); });
  refreshScene();
}

function innerWallsFull() {
  const full = sceneState.innerWalls.length >= MAX_INNER_WALLS;
  if (full) showGlobalToast('No more walls', `A room can hold ${MAX_INNER_WALLS} inner walls.`);
  return full;
}

// A new wall starts at an outer wall and reaches into the room, as near the middle as
// the furniture, doors and windows allow
function addInnerWall() {
  if (innerWallsFull()) return null;
  const { width: W, length: L } = sceneState.room, id = newId();
  let best = null;
  roomWalls().forEach(w => {
    const r = 'ns'.includes(w.face) ? 90 : 0, len = +((r ? L : W) * 0.45).toFixed(2), mid = (w.from + w.to) / 2;
    for (let k = 0; k < (w.to - w.from) / 2 - 0.5; k += 0.2) [mid + k, mid - k].forEach(u => {
      const [x, z] = wallPoint(w, u, len / 2), it = { id, x: +x.toFixed(3), z: +z.toFixed(3), r, len, door: null }, far = Math.hypot(x, z);
      if (best && far >= best.far) return;
      const fits = keepInside({ ...it }), blocked = sceneState.items.some(o => o.wall === w.id && Math.abs(o.u - u) < itemDef(o).size[0] / 2 + 0.1)
        || sceneState.innerWalls.some(o => o.r === r && Math.abs(r ? o.x - x : o.z - z) < 0.6 && Math.abs(r ? o.z - z : o.x - x) < (o.len + len) / 2);
      if (!blocked && Math.hypot(fits.x - it.x, fits.z - it.z) < 0.01 && !clashOf(it)) best = { far, it };
    });
  });
  const it = best ? best.it : findSpot({ id, ...roomMiddle(), r: 0, len: +(W * 0.45).toFixed(2), door: null });
  sceneState.innerWalls.push(it);
  return it;
}

function runShape(o) {
  if (isHall()) return 'The banquet hall stays a plain rectangle';
  if (o.op === 'shape') {
    if (o.kind === 'rect') { if (!sceneState.room.notch) return 'The room is a rectangle already'; setNotch(null); return 'The room is a rectangle'; }
    if (!sceneState.room.notch) setNotch({ corner: 'ne' });
    return 'The room is L-shaped; change it in the Room panel';
  }
  const walls = sceneState.innerWalls;
  if (o.by < 0) {
    const gone = Math.min(-o.by, walls.length);
    walls.splice(walls.length - gone, gone);
    return gone ? `Removed ${gone} inner wall${gone === 1 ? '' : 's'}` : 'There is no inner wall here';
  }
  let n = 0;
  for (; n < Math.min(o.by, MAX_INNER_WALLS); n++) { const it = addInnerWall(); if (!it) break; selectedId = it.id; }
  return n ? `Added ${n} inner wall${n === 1 ? '' : 's'}; drag to move` : '';
}

// -------------------------------------------------- Shape, in the Room panel
Hooks.setup.push(() => {
  const mount = $('mount-shape');
  if (!mount) return;
  const toUnit = m => (lengthUnit === 'ft' ? +(m / FT).toFixed(1) : +m.toFixed(2)), show = (field, v) => { if (document.activeElement !== field) field.value = v; };
  const lengthField = (label, set) => {
    const input = el('input', { type: 'number', className: 'field', min: '0', step: '0.5', on: { change: e => { const v = parseFloat(e.target.value); e.target.blur(); if (v > 0) set(lengthUnit === 'ft' ? v * FT : v); sync(); } } });
    return { input, label: el('label', {}, el('span', { className: 'field-label', text: label }), input) };
  };

  const rect = el('button', { className: 'strat-btn', text: 'Rectangle', on: { click: () => { if (sceneState.room.notch) setNotch(null); } } });
  const ell = el('button', { className: 'strat-btn', text: 'L shape', on: { click: () => { if (!sceneState.room.notch) setNotch({ corner: 'ne' }); } } });
  const corners = [['nw', 'Top left'], ['ne', 'Top right'], ['sw', 'Bottom left'], ['se', 'Bottom right']].map(([corner, name]) => el('button', { className: 'strat-btn shape-corner', title: `${name} corner cut away`, 'aria-label': `${name} corner cut away`, 'data-corner': corner, on: { click: () => setNotch({ ...sceneState.room.notch, corner }) } }, icon('shape-l')));
  const cutW = lengthField('Cut width', w => setNotch({ ...sceneState.room.notch, w })), cutL = lengthField('Cut length', l => setNotch({ ...sceneState.room.notch, l }));
  const cut = el('div', { className: 'shape-cut' }, el('div', { className: 'shape-corners', role: 'group', 'aria-label': 'Which corner is cut away, seen from above' }, ...corners), el('div', { className: 'grid-2' }, cutW.label, cutL.label));

  const list = el('div', { className: 'inner-walls' });
  const add = el('button', { className: 'btn btn-outline', on: { click: () => {
    const it = addInnerWall();
    if (!it) return;
    itemsChanged();
    const clash = clashOf(it);
    if (clash) showGlobalToast('No free space', `The wall was added but overlaps ${clash}.`);
  } } }, icon('plus'), 'Add wall');
  mount.append(el('h4', { className: 'section-title', text: 'Shape' }), el('div', { className: 'grid-2' }, rect, ell), cut, el('h4', { className: 'section-title', text: 'Inner walls' }), list, add);

  // The frame in the room that shows which wall a row is about
  const point = id => { const was = selectedId; selectedId = id; updateSelectionBox(); selectedId = was; };
  const edit = (id, fn) => { const it = findItem(id); if (!it) return; fn(it); keepInside(it); itemsChanged(); point(id); };
  let rows = [];
  function buildRow(id) {
    const name = el('button', { className: 'item-row-main', title: 'Select in the room, then drag it', on: { click: () => selectItem(id) } });
    const len = lengthField('Length', v => edit(id, it => { it.len = +v.toFixed(3); }));
    const door = el('input', { type: 'checkbox', on: { change: () => edit(id, it => { it.door = door.checked ? { at: 0, w: 0.9 } : null; }) } });
    const at = el('input', { type: 'range', step: '0.05', 'aria-label': 'Doorway position', on: { input: () => edit(id, it => { if (it.door) it.door.at = +at.value; }) } });
    const turn = el('button', { className: 'btn-close', title: 'Turn', on: { click: () => edit(id, it => { it.r = 90 - it.r; }) } }, icon('turn-right'));
    const bin = el('button', { className: 'btn-close', title: 'Delete', on: { click: () => { deleteItem(id); add.focus(); } } }, icon('trash'));
    const box = el('div', { className: 'inner-wall', on: { pointerenter: () => point(id), pointerleave: () => updateSelectionBox(), focusin: () => point(id), focusout: () => updateSelectionBox() } },
      el('div', { className: 'inner-wall-head' }, name, turn, bin), len.label, el('label', { className: 'switch-row' }, el('span', { text: 'Doorway' }), door, el('span', { className: 'slider' })), at);
    const update = (it, i) => {
      name.textContent = `Wall ${i + 1}`;
      turn.setAttribute('aria-label', `Turn wall ${i + 1}`); bin.setAttribute('aria-label', `Delete wall ${i + 1}`);
      show(len.input, toUnit(it.len));
      door.checked = !!it.door; door.disabled = it.len < 1;
      at.classList.toggle('hidden', !it.door);
      if (it.door) { const far = (it.len - it.door.w) / 2 - 0.1; at.min = -far; at.max = far; at.value = it.door.at; }
    };
    return { id, box, update };
  }

  function sync() {
    const { notch } = sceneState.room, walls = sceneState.innerWalls;
    mount.classList.toggle('hidden', isHall());
    if (isHall()) return;
    [[rect, !notch], [ell, !!notch], ...corners.map(b => [b, !!notch && notch.corner === b.dataset.corner])].forEach(([b, on]) => { b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    cut.classList.toggle('hidden', !notch);
    if (notch) { show(cutW.input, toUnit(notch.w)); show(cutL.input, toUnit(notch.l)); }
    if (rows.map(r => r.id).join() !== walls.map(w => w.id).join()) { rows = walls.map(w => buildRow(w.id)); list.replaceChildren(...rows.map(r => r.box)); }
    rows.forEach((r, i) => r.update(walls[i], i));
  }
  ['studio:opened', 'studio:changed'].forEach(type => document.addEventListener(type, sync));
  document.querySelectorAll('.unit-btn').forEach(b => b.addEventListener('click', sync));
});
