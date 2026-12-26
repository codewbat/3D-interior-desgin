// ============================================================================
// COMPARE: two versions of a design from the same camera, with one divider
// between them, the price of each, and a list of what changed.
// ============================================================================
const THEME_NAMES = { evening: 'warm gold', daylight: 'daylight', royal: 'royal', cyber: 'midnight' };

// What changed from one state to another, in plain words. Draws and changes nothing.
function describeChanges(before, after) {
  const lines = [], say = (what, text) => lines.push(`${what}: ${text}`);
  const words = v => String(v).replace(/_/g, ' ');
  const change = (what, a, b, name = words) => { if (a !== b) say(what, `${name(a)} to ${name(b)}`); };
  const shades = (a, b, name = c => ({ 0x9a6b43: 'Wood', 0xc9a377: 'Light wood' })[c] || colorName(c)) => { const from = name(a).toLowerCase(), to = name(b).toLowerCase(); return from === to ? `another shade of ${to}` : `${from} to ${to}`; };
  const color = (what, a, b, name) => { if (a !== b) say(what, shades(a, b, name)); };
  const size = (w, l) => `${showLength(w).split(' ')[0]} × ${showLength(l)}`;
  const resized = (what, a, b) => { if (size(...a) !== size(...b)) say(what, `${size(...a)} to ${size(...b)}`); };

  if (before.roomType !== after.roomType) change('Room type', before.roomType, after.roomType, t => ROOM_TYPES[t].name.toLowerCase());
  resized('Room', [before.room.width, before.room.length], [after.room.width, after.room.length]);
  change('Ceiling height', showLength(before.room.height), showLength(after.room.height));
  const cut = s => (s.room.notch ? `L shape, ${{ ne: 'back right', nw: 'back left', se: 'front right', sw: 'front left' }[s.room.notch.corner]} corner cut` : 'rectangle');
  change('Room shape', cut(before), cut(after));
  if (before.room.notch && after.room.notch) resized('Corner cut', [before.room.notch.w, before.room.notch.l], [after.room.notch.w, after.room.notch.l]);
  change('Inner walls', before.innerWalls.length, after.innerWalls.length);
  if (before.innerWalls.length === after.innerWalls.length && JSON.stringify(before.innerWalls) !== JSON.stringify(after.innerWalls)) say('Inner walls', 'moved or changed');
  color('Walls', before.room.wallColor, after.room.wallColor, c => (WALL_COLORS.find(w => w[1] === c) || [colorName(c)])[0]);
  if (JSON.stringify(before.room.walls || {}) !== JSON.stringify(after.room.walls || {})) say('Single walls', 'colour or finish changed');
  change('Floor', before.room.floorStyle, after.room.floorStyle, id => (FLOOR_CHOICES.find(f => f[0] === id) || ['', words(id)])[1].toLowerCase());
  if (before.room.priceFloor !== after.room.priceFloor) say('Floor price', after.room.priceFloor ? 'now counted' : 'no longer counted');
  change('Lighting', before.lighting.theme, after.lighting.theme, t => THEME_NAMES[t] || words(t));

  if (before.roomType === 'hall' && after.roomType === 'hall') {
    const shown = (s, part) => partShown(s, part) && (part === 'aisle' || partShown(s, 'stage'));
    // Reports a part that came or went; true when both versions have it, so its details matter
    const both = part => {
      const a = shown(before, part), b = shown(after, part);
      if (a !== b) say(PART_NAMES[part], b ? 'added' : 'removed');
      return a && b;
    };
    const [s1, s2] = [before.stage, after.stage], [t1, t2] = [before.tables, after.tables], [c1, c2] = [before.chairs, after.chairs];
    if (both('stage')) { resized('Stage', [s1.width, s1.depth], [s2.width, s2.depth]); change('Stage shape', s1.shape, s2.shape); }
    if (both('sofa')) { change('Stage sofa', s1.sofa.count, s2.sofa.count, n => `set of ${n}`); color('Stage sofa', s1.sofa.fabricColor, s2.sofa.fabricColor); }
    if (both('curtains')) { color('Curtains', s1.curtainColor, s2.curtainColor); change('Curtain style', s1.curtains.style, s2.curtains.style); }
    const f1 = s1.floralDecor, f2 = s2.floralDecor;
    if (both('arch')) change('Flower arch', f1.archType, f2.archType);
    change('Flowers', f1.flowerTier, f2.flowerTier, id => getFloralBloomInfo(id).name);
    if (f1.flowerTier === f2.flowerTier && f1.flowerColorHex !== f2.flowerColorHex) say('Flower colour', f2.flowerColorHex ? `now ${colorName(parseInt(f2.flowerColorHex.slice(1), 16)).toLowerCase()}` : 'back to natural');
    change('Tables', t1.count, t2.count);
    change('Table shape', t1.shape || 'round', t2.shape || 'round');
    change('Table width', showLength(t1.radius * 2), showLength(t2.radius * 2));
    change('Table layout', t1.pattern, t2.pattern);
    const at = t => JSON.stringify(t.positions.map(p => [p.x, p.z]));
    if (t1.count === t2.count && t1.pattern === t2.pattern && before.room.width === after.room.width && before.room.length === after.room.length && at(t1) !== at(t2)) say('Tables', 'moved');
    color('Tablecloth', t1.clothColor, t2.clothColor);
    change('Tablecloth fabric', t1.wrapType, t2.wrapType, id => getTableWrapInfo(id).name);
    change('Chairs at each table', c1.countPerTable, c2.countPerTable);
    change('Chairs', c1.style, c2.style);
    color('Chair frame', c1.frameColor, c2.frameColor);
    color('Chair cushion', c1.cushionColor, c2.cushionColor);
    change('Chair sash', c1.sashType, c2.sashType, id => getChairSashInfo(id).name);
    change('Chandeliers', before.chandeliers.count, after.chandeliers.count);
    change('Chandelier style', before.chandeliers.style, after.chandeliers.style);
    if (both('aisle')) { change('Aisle', before.walkway.style, after.walkway.style); change('Aisle width', showLength(before.walkway.width), showLength(after.walkway.width)); }
    const buffet = s => !!(s.buffetTable && s.buffetTable.hasBuffet);
    if (buffet(before) !== buffet(after)) say('Buffet counter', buffet(after) ? 'added' : 'removed');
    Object.keys(after.customModels).forEach(k => { const a = before.customModels[k], b = after.customModels[k]; if (a !== b) say(`Your own ${words(k)} model`, !a ? 'added' : b ? 'changed' : 'removed'); });
  }

  // Pair the items: the same one first, then any of the same kind
  const nameOf = it => (Furniture.ITEMS[it.t] || { name: it.name || '3D file' }).name;
  const left = [...before.items], fresh = [], pairs = [];
  const pair = (it, fits) => { const i = left.findIndex(fits); if (i < 0) return false; pairs.push([left.splice(i, 1)[0], it]); return true; };
  after.items.filter(it => !pair(it, o => o.id === it.id)).filter(it => !pair(it, o => o.t === it.t && o.c === it.c && o.name === it.name))
    .forEach(it => { if (!pair(it, o => o.t === it.t && o.name === it.name)) fresh.push(it); });
  const groups = new Map(), tally = (name, text) => { const g = groups.get(name + text) || { name, text, n: 0 }; g.n++; groups.set(name + text, g); };
  const moved = [];
  pairs.forEach(([a, b]) => {
    if (nameOf(a) !== nameOf(b)) tally(nameOf(a), `changed to ${nameOf(b).toLowerCase()}`);
    else if (a.c !== b.c) tally(nameOf(a), shades(a.c, b.c));
    else if ((a.o || '') !== (b.o || '') || JSON.stringify(a.dims || a.size || 0) !== JSON.stringify(b.dims || b.size || 0)) tally(nameOf(a), 'size or style changed');
    else if ((a.b || '') !== (b.b || '')) tally(nameOf(a), b.b ? `brand ${b.b}` : 'no brand');
    else if ((a.g || 1) !== (b.g || 1)) tally(nameOf(a), `${(gradeOf(b) || { label: 'Standard' }).label.toLowerCase()} quality`);
    else if (a.c2 !== b.c2) tally(nameOf(a), 'second colour changed');
    if (a.wall !== b.wall || ['x', 'z', 'r', 'u', 'y'].some(k => Math.abs((a[k] || 0) - (b[k] || 0)) > 0.02)) moved.push(nameOf(b));
  });
  left.forEach(it => tally(nameOf(it), 'removed'));
  fresh.forEach(it => tally(nameOf(it), 'added'));
  groups.forEach(g => say(g.name, /^(added|removed)$/.test(g.text) ? (g.n > 1 ? `${g.text} ${g.n}` : g.text) : g.text + (g.n > 1 ? ` (${g.n})` : '')));
  if (moved.length) lines.push(moved.length > 3 ? `${moved.length} items moved` : `Moved: ${moved.map(n => n.toLowerCase()).join('; ')}`);

  const all = s => JSON.stringify({ ...s, view: 0, items: s.items.map(it => ({ ...it, id: 0 })) });
  if (!lines.length && all(before) !== all(after)) lines.push('Small details');
  return lines;
}

const sameFloor = (a, b) => Math.abs(a.room.width - b.room.width) < 0.01 && Math.abs(a.room.length - b.room.length) < 0.01 && JSON.stringify(a.room.notch) === JSON.stringify(b.room.notch);

// Draws each state from where the camera is now and returns one canvas per state;
// rooms of different sizes are drawn from the same standard view instead.
// The design on screen, its undo steps, its save and the camera stay as they were.
function drawStates(states, width) {
  const shown = sceneState, wasRestoring = _restoring, selected = selectedId, editor = $('json-editor-area').value;
  const { position, quaternion, aspect, fov } = camera, eye = position.clone(), turn = quaternion.clone(), target = controls.target.clone();
  const size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(), theme = shown.lighting.theme;
  const activeView = [...document.querySelectorAll('.preset-btn')].map(b => [b, b.classList.contains('active')]);
  const { width: W, length: L, height: H } = shown.room;
  const sameSize = states.every(s => sameFloor(s, states[0]));
  const view = !isHall() && Math.abs(eye.x) < W / 2 && Math.abs(eye.z) < L / 2 && eye.y < H ? 'inside' : 'corner';
  // A phone's tall screen would make very tall pictures: keep the width, trim top and bottom
  const shape = Math.max(aspect, 0.8), ring = _vpIndicatorMesh && _vpIndicatorMesh.visible;
  let lit = shown.roomType + theme;
  const light = state => { const key = state.roomType + state.lighting.theme; if (key !== lit) applyLightingTheme(state.lighting.theme); lit = key; };
  _restoring = true; // changed() neither saves nor records while this is set
  try {
    selectedId = null;
    if (ring) _vpIndicatorMesh.visible = false;
    renderer.setPixelRatio(1);
    renderer.setSize(width, Math.round(width / shape), false);
    return states.map(state => {
      sceneState = JSON.parse(JSON.stringify(state));
      sceneState.view = { ...shown.view, grid: false };
      renderSceneFromState();
      light(sceneState);
      if (!sameSize) { camera.aspect = aspect; setCameraView(view); }
      camera.aspect = shape;
      camera.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * aspect / shape) * 180 / Math.PI;
      camera.updateProjectionMatrix();
      hideNearSide();
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      const c = el('canvas', { width: renderer.domElement.width, height: renderer.domElement.height });
      c.getContext('2d').drawImage(renderer.domElement, 0, 0);
      return c;
    });
  } finally {
    sceneState = shown;
    selectedId = selected;
    camera.position.copy(eye); camera.quaternion.copy(turn); controls.target.copy(target);
    camera.aspect = aspect; camera.fov = fov;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.x, size.y, false);
    activeView.forEach(([b, on]) => b.classList.toggle('active', on));
    try {
      renderSceneFromState();
      light(shown);
      updateSelectionBox();
    } finally {
      if (ring) _vpIndicatorMesh.visible = true;
      $('json-editor-area').value = editor; // may hold text the user has not applied yet
      renderer.shadowMap.needsUpdate = true;
      _restoring = wasRestoring;
      invalidate();
    }
  }
}

// ------------------------------------------------------------------- window
const Compare = (() => {
  let ui = null, plan = null, pictures = [], openedState = null, openedId = null, waiting = null;
  const copy = state => cleanState(JSON.parse(JSON.stringify(state)));

  document.addEventListener('studio:opened', () => {
    if (ui && ui.dialog.open) ui.dialog.close();
    if (openedId === designId) return; // the same design came back from another tab
    openedId = designId;
    openedState = copy(sceneState);
  });

  function build() {
    const button = (cls, text, click, name) => el('button', { type: 'button', className: `btn ${cls}`, on: { click } }, name && icon(name), text);
    ui = {
      stage: el('div', { className: 'cmp-stage' }), choice: el('select', { className: 'field', id: 'cmp-choice', on: { change: refresh } }),
      prices: el('div', { className: 'cmp-prices' }), list: el('ul', { className: 'cmp-list' }), note: el('p', { className: 'note', role: 'status' }),
      planName: el('p', { className: 'note' }),
      remember: button('btn-outline', 'Remember this version', remember), apply: button('btn-primary', 'Apply this plan', () => { applyBudgetPlan(plan); showBudgetPlans(); ui.dialog.close(); }),
      handle: el('div', { className: 'cmp-handle', role: 'slider', tabIndex: 0, 'aria-label': 'Divider between before and after', 'aria-valuemin': 0, 'aria-valuemax': 100, on: { keydown: onKey } }, el('span'))
    };
    ui.chooser = el('div', {}, el('label', { className: 'field-label', htmlFor: 'cmp-choice', text: 'Compare the design now with' }), ui.choice);
    ui.dialog = el('dialog', { className: 'cmp-modal', 'aria-labelledby': 'cmp-title', on: { close: () => { if (ui.dialog.open) return; clearTimeout(waiting); plan = null; pictures = []; ui.stage.replaceChildren(); }, click: e => { if (e.target === ui.dialog) ui.dialog.close(); } } },
      el('div', { className: 'drawer-header' }, el('h3', { id: 'cmp-title', text: 'Before and after' }), el('button', { type: 'button', className: 'btn-close', 'aria-label': 'Close', on: { click: () => ui.dialog.close() } }, icon('close'))),
      el('div', { className: 'cmp-body' }, el('div', { className: 'cmp-view' }, ui.stage),
        el('div', { className: 'cmp-side' }, ui.chooser, ui.planName, ui.prices, el('h4', { className: 'section-title', text: 'What changed' }), ui.list, ui.note,
          el('div', { className: 'cmp-actions' }, ui.apply, button('btn-outline', 'Download comparison', save, 'download'), ui.remember))));
    let dragging = false;
    const follow = e => { const r = ui.stage.getBoundingClientRect(); divide((e.clientX - r.left) / r.width * 100); };
    ui.stage.addEventListener('pointerdown', e => { if (e.button !== 0) return; dragging = true; store(() => ui.stage.setPointerCapture(e.pointerId)); follow(e); });
    ui.stage.addEventListener('pointermove', e => { if (dragging) follow(e); });
    ['pointerup', 'pointercancel'].forEach(t => ui.stage.addEventListener(t, () => { dragging = false; }));
    document.body.append(ui.dialog);
  }

  function divide(at) {
    at = clamp(Math.round(at), 0, 100);
    ui.stage.style.setProperty('--at', `${at}%`);
    ui.handle.setAttribute('aria-valuenow', at);
    ui.handle.setAttribute('aria-valuetext', `${at}% before, ${100 - at}% after`);
  }
  function onKey(e) {
    const now = +ui.handle.getAttribute('aria-valuenow');
    const to = { ArrowLeft: now - 2, ArrowDown: now - 2, ArrowRight: now + 2, ArrowUp: now + 2, PageDown: now - 10, PageUp: now + 10, Home: 0, End: 100 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    divide(to);
  }

  const sameNow = state => !describeChanges(state, copy(sceneState)).length;
  function fillChoices(pick) {
    const when = rememberedVersion && new Date(rememberedVersion.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const others = listDesigns().filter(d => d.id !== designId && d.state.roomType === sceneState.roomType);
    ui.choice.replaceChildren(el('option', { value: 'opened', text: 'The design as you opened it' }));
    if (rememberedVersion) ui.choice.append(el('option', { value: 'remembered', text: `Remembered, ${when}` }));
    if (others.length) ui.choice.append(el('optgroup', { label: 'Your other designs' }, ...others.map(d => el('option', { value: `design:${d.id}`, text: String(d.name || 'Design').slice(0, 60), 'data-no-translate': '' }))));
    ui.choice.value = pick || (rememberedVersion && (!sameNow(rememberedVersion.state) || sameNow(openedState)) ? 'remembered' : 'opened');
  }

  const otherDesign = () => listDesigns().find(d => `design:${d.id}` === ui.choice.value);
  // Another design is priced with the rate list it was made with
  const costOf = (state, rates) => { const mine = activeRates; activeRates = rates; try { return priceScene(state).totalUSD; } finally { activeRates = mine; } };

  // [before, after]
  function versions() {
    const now = copy(sceneState), pick = ui.choice.value;
    if (plan) return [now, copy(plan.state)];
    if (pick === 'remembered') return [rememberedVersion.state, now];
    if (pick === 'opened') return [openedState, now];
    return [copy(otherDesign().state), now];
  }

  function refresh() {
    clearTimeout(waiting);
    ui.note.textContent = '';
    let states;
    try { states = versions(); } catch (e) { ui.note.textContent = 'That design could not be opened. Choose another one.'; return; }
    const other = !plan && otherDesign(), costs = [costOf(states[0], other ? ratesOfDesign(other.budget && other.budget.rates) : activeRates), costOf(states[1], activeRates)], diff = costs[1] - costs[0], lines = describeChanges(...states), same = Math.round(diff * USD_TO_INR) === 0;
    ui.prices.replaceChildren(...['Before', 'After'].map((t, i) => el('div', {}, el('span', { className: 'note', text: t }), el('strong', { text: formatPrice(costs[i]) }))),
      el('p', { className: same ? 'note' : diff > 0 ? 'cmp-more' : 'cmp-less', text: same ? 'The price is the same' : `After costs ${formatPrice(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'}` }));
    ui.list.replaceChildren(...(lines.length ? lines : ['Nothing yet. These two versions are the same. Change something in the room, then compare again.']).map(text => {
      // The name of the user's own file is never translated
      const own = states.flatMap(s => s.items).find(it => it.t === 'file' && text.startsWith(`${it.name}: `));
      return own ? el('li', {}, el('span', { text: own.name, 'data-no-translate': '' }), ': ', text.slice(own.name.length + 2)) : el('li', { text });
    }));
    ui.list.classList.toggle('empty', !lines.length);
    if (!sameFloor(...states)) ui.note.textContent = 'The rooms differ in size, so both are shown from the same standard view.';
    draw(states, costs, 8);
  }

  function draw(states, costs, tries) {
    const canvases = drawStates(states, camera.aspect < 0.9 ? 900 : 1400);
    pictures = canvases.map((canvas, i) => ({ canvas, label: i ? 'After' : 'Before', price: formatPrice(costs[i]) }));
    ui.stage.style.setProperty('--shape', canvases[0].width / canvases[0].height);
    ui.stage.replaceChildren(...[...pictures].reverse().map(p => el('div', { className: `cmp-half cmp-${p.label.toLowerCase()}` }, p.canvas, el('span', { className: 'cmp-tag' }, el('strong', { text: p.label }), p.price))), ui.handle);
    // The user's own 3D files load a moment later: draw once more when they are here
    const files = states.flatMap(s => [...s.items.map(it => it.asset), ...Object.values(s.customModels)]).filter(Boolean);
    const wait = left => { waiting = setTimeout(() => { if (!ui.dialog.open) return; if (files.every(id => Assets.get(id))) draw(states, costs, 0); else if (left > 1) wait(left - 1); }, 500); };
    if (tries && files.some(id => !Assets.get(id))) wait(tries);
  }

  function remember() {
    rememberedVersion = { at: Date.now(), state: copy(sceneState) };
    saveNow();
    fillChoices('remembered');
    refresh();
    ui.note.textContent = 'Remembered. Change the design, then compare again.';
  }

  // Both pictures side by side on one sheet
  function save() {
    if (!pictures.length) return;
    const [a, b] = pictures, w = a.canvas.width, h = a.canvas.height, gap = Math.round(w * 0.012), bar = Math.round(w * 0.075);
    const sheet = el('canvas', { width: w * 2 + gap * 3, height: h + bar + gap }), x = sheet.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, sheet.width, sheet.height);
    x.textBaseline = 'middle';
    [a, b].forEach((p, i) => {
      const at = gap + i * (w + gap);
      x.font = `700 ${Math.round(bar * 0.5)}px Mukta, sans-serif`;
      x.fillStyle = '#17242a';
      const label = inLanguage(p.label);
      x.fillText(label, at, bar / 2 + 2);
      const next = at + x.measureText(label).width + gap;
      x.fillStyle = '#0c5a63';
      x.fillText(p.price, next, bar / 2 + 2);
      x.drawImage(p.canvas, at, bar);
    });
    sheet.toBlob(blob => download(blob, fileName('png').replace(/\.png$/, ' - before and after.png')));
  }

  function open(forPlan = null) {
    if (!openedState) return;
    if (!ui) build();
    plan = forPlan;
    ui.chooser.hidden = ui.remember.hidden = !!plan;
    ui.apply.hidden = ui.planName.hidden = !plan;
    ui.planName.textContent = plan ? `Budget plan: ${PLAN_NAMES[plan.mode].toLowerCase()}. Your design stays as it is until you apply the plan.` : '';
    if (!plan) fillChoices();
    ui.dialog.showModal();
    divide(50);
    refresh();
    ui.handle.focus();
  }

  Hooks.setup.push(() => $('mount-compare').append(el('button', { type: 'button', id: 'btn-compare', className: 'btn btn-quiet btn-icon', title: 'Compare before and after', 'aria-label': 'Compare', on: { click: () => open() } }, icon('compare'))));
  return { open };
})();
