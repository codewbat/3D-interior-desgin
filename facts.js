// ============================================================================
// "IN THIS ROOM": the summary in the View panel, typed over to change the room
// ============================================================================
const SEATS = { sofa_3: 3, sofa_2: 2, royal_sofa: 2, bench: 3, banquet_set: 8 };
// New kinds of sofa are counted by their width, 60 cm for each person between the arms
function seatsOf(it) {
  const def = Furniture.ITEMS[it.t] || {}, { family } = def, size = def.size && Furniture.sizeOf(it), seats = (Furniture.optionOf(def, it.o) || {}).seats ?? def.seats;
  if (seats !== undefined) return seats;
  if (SEATS[it.t]) return SEATS[it.t];
  return family === 'sofa' ? Math.max(1, Math.round((size[0] - 0.3) / 0.6)) : family === 'chair' || /chair|stool|pouf/.test(it.t) ? 1 : 0;
}
const countSeats = () => sceneState.items.reduce((n, it) => n + seatsOf(it), 0);

// Both sides grow or shrink together, so the room keeps its shape
function setFloorArea(area) {
  const { width: W, length: L } = sceneState.room, limits = roomType().limits, whole = area * W * L / floorArea(sceneState);
  const fit = (v, k) => clamp(v, limits[k][0], limits[k][1]);
  let width = fit(W * Math.sqrt(whole / (W * L)), 'width');
  const length = fit(whole / width, 'length');
  width = fit(whole / length, 'width');
  const note = resizeRoom({ width, length }, true), got = floorArea(sceneState); // the note says how many tables still fit
  if (Math.abs(got - area) > area * 0.02) showGlobalToast('Size adjusted', `The nearest this room can get is ${showArea(got)}.`);
  else if (note) showGlobalToast('Size adjusted', `${note[0].toUpperCase()}${note.slice(1)}.`);
}

// More seats are chairs of the kind the room already has. Fewer takes chairs
// first, then sofas that fit in what is left; locked things stay.
function setSeats(want) {
  const before = countSeats();
  let now = before;
  if (want > now) {
    const kinds = sceneState.items.filter(it => isChair(it.t) && it.t !== 'pouf' && !isOff(it.t)).map(it => it.t), often = t => kinds.filter(k => k === t).length;
    const kind = kinds.length ? kinds.reduce((a, b) => (often(b) > often(a) ? b : a)) : sceneState.roomType === 'office' ? 'office_chair' : 'dining_chair';
    while (now < want) {
      const it = addItem(kind);
      if (!it) break;
      if (clashOf(it)) { sceneState.items = sceneState.items.filter(o => o !== it); break; }
      now++;
    }
  } else {
    const spare = sceneState.items.filter(it => seatsOf(it) && !it.locked).reverse().sort((a, b) => seatsOf(a) - seatsOf(b)), gone = new Set();
    spare.forEach(it => { if (now - seatsOf(it) >= want) { gone.add(it); now -= seatsOf(it); } });
    sceneState.items = sceneState.items.filter(it => !gone.has(it));
    if (selectedId && !findItem(selectedId)) selectItem(null);
  }
  refreshScene();
  if (now !== before) showUndoToast(now > before ? `Added ${now - before} seats` : `Removed ${before - now} seats`);
  if (now !== want) showGlobalToast(`Seats: ${now}`, now < want ? 'There is no free space for more. Make the room bigger or move things.' : 'The other seats are locked, or are sofas that seat more.');
}

const areaIn = m2 => (lengthUnit === 'ft' ? Math.round(m2 / FT / FT) : +m2.toFixed(1));
const areaUnit = () => (lengthUnit === 'ft' ? 'sq ft' : 'm²');
const showArea = m2 => `${areaIn(m2).toLocaleString('en-IN')} ${areaUnit()}`;
const lengthIn = m => +(lengthUnit === 'ft' ? m / FT : m).toFixed(1);
const toMetres = v => (lengthUnit === 'ft' ? v * FT : v);

const Facts = (() => {
  let rows = null, drawn = '';
  const field = (name, get, set, min) => {
    const input = el('input', { type: 'number', className: 'field fact-field', min, step: 'any', inputMode: 'decimal', 'aria-label': name });
    const show = () => { input.value = get(); };
    input.addEventListener('change', () => {
      const v = parseFloat(input.value);
      if (Number.isFinite(v) && v >= min && v !== get()) set(v);
      show(); // the room may not have taken the number as typed
    });
    input.addEventListener('keydown', e => { if (e.key === 'Escape') { show(); input.blur(); } });
    return { node: input, show: () => { if (document.activeElement !== input) show(); } };
  };
  const text = get => { const node = el('span', { className: 'note' }); return { node, show: () => { node.textContent = get(); } }; };
  const link = (get, title, click) => { const node = el('button', { type: 'button', className: 'fact-link', title, on: { click } }); return { node, show: () => { node.textContent = get(); } }; };
  const decor = () => openDrawer('customizer-drawer');

  function plan() {
    const s = () => sceneState, side = k => field(k === 'width' ? 'Width' : 'Length', () => lengthIn(s().room[k]), v => resizeRoom({ [k]: toMetres(v) }), 1);
    const out = [['Size', side('width'), text(() => '×'), side('length'), text(() => lengthUnit)], ['Floor area', field('Floor area', () => areaIn(floorArea(s())), v => setFloorArea(lengthUnit === 'ft' ? v * FT * FT : v), 1), text(areaUnit)]];
    if (isHall()) {
      const colour = get => link(get, 'Change', decor);
      out.push(['Tables', field('Tables', () => s().tables.count, v => {
        const max = hallCapacity(), n = Math.round(v);
        s().tables.count = Math.min(n, max);
        ensureSpatialCoordinates(true);
        refreshScene();
        if (n > max) showGlobalToast(`${max} tables`, 'That is the most that fit in this hall.');
      }, 0)], ['Seats', field('Seats', () => s().tables.count * s().chairs.countPerTable, v => { const said = seatGuests(Math.round(v)); refreshScene(); showUndoToast(said); }, 1)],
      ['Curtains', colour(() => (partShown(s(), 'curtains') && partShown(s(), 'stage') ? colorName(s().stage.curtainColor) : 'None'))], ['Tablecloth', colour(() => colorName(s().tables.clothColor))]);
    }
    out.push([isHall() ? 'Added items' : 'Items', link(() => String(s().items.length), 'See, add or remove items', () => { openDrawer('add-drawer'); document.querySelector('[data-add-tab="list"]').click(); })]);
    if (!isHall()) out.push(['Seats', field('Seats', countSeats, v => setSeats(Math.min(Math.round(v), 300)), 0)]);
    return out;
  }

  // The fields stay on the page between changes, so typing and Tab are never cut off
  function sync() {
    if (!rows || drawn !== String(isHall())) {
      drawn = String(isHall());
      rows = plan();
      $('quick-stats').replaceChildren(...rows.flatMap(([name, ...parts]) => [el('dt', { text: name }), el('dd', {}, ...parts.map(p => p.node))]));
    }
    rows.forEach(([, ...parts]) => parts.forEach(p => p.show()));
  }
  return { sync };
})();
