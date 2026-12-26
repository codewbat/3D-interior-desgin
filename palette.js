// ============================================================================
// COLOURS FROM A PHOTO
// Palette.extract  : pixels -> 5 or 6 colours with their share of the picture
// Palette.partsOf  : which parts of a design can take a colour
// Palette.assign   : colours + parts -> one colour for each part (null = leave it)
// Palette.apply    : writes the choice into a state
// All four are plain functions without a page, so tests can run them. The photo
// is only ever drawn on a small canvas here; it is not sent or stored.
// ============================================================================
const Palette = (() => {
  // ------------------------------------------------------- OKLab: distances in
  // this space match what the eye sees, unlike distances in RGB
  const toLinear = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  function lab(hex) {
    const r = toLinear[hex >> 16 & 255], g = toLinear[hex >> 8 & 255], b = toLinear[hex & 255];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function hexOf([L, a, b]) {
    const linear = k => {
      const l = (L + (0.3963377774 * a + 0.2158037573 * b) * k) ** 3, m = (L - (0.1055613458 * a + 0.0638541728 * b) * k) ** 3, s = (L - (0.0894841775 * a + 1.291485548 * b) * k) ** 3;
      return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    };
    // A colour the screen cannot show loses strength, not its hue
    let k = 1, rgb = linear(k);
    while (k > 0 && rgb.some(v => v < -0.001 || v > 1.001)) { k -= 0.05; rgb = linear(Math.max(0, k)); }
    return rgb.reduce((n, v) => { const c = Math.min(1, Math.max(0, v)); return n * 256 + Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); }, 0);
  }
  const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const distance = (c, d) => apart(lab(c), lab(d));
  const chroma = ([, a, b]) => Math.hypot(a, b);
  const hue = ([, a, b]) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
  const isSkin = p => p[0] > 0.42 && p[0] < 0.9 && chroma(p) > 0.03 && chroma(p) < 0.125 && hue(p) > 28 && hue(p) < 75;
  const isWood = p => p[0] > 0.28 && p[0] < 0.72 && chroma(p) > 0.035 && chroma(p) < 0.125 && hue(p) > 45 && hue(p) < 82;
  const isExtreme = p => p[0] < 0.24 || (p[0] > 0.92 && chroma(p) < 0.035);

  // -------------------------------------------------------------- extraction
  // k-means over a histogram. The starting points are chosen by rule, not by
  // chance, so one photo always gives the same colours.
  function extract(pixels) {
    const bins = new Map();
    let total = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], key = (r >> 4) << 8 | (g >> 4) << 4 | b >> 4;
      let n = bins.get(key);
      if (!n) bins.set(key, n = [0, 0, 0, 0]);
      n[0]++; n[1] += r; n[2] += g; n[3] += b;
      total++;
    }
    if (total < 40 || total < pixels.length / 4 * 0.02) return [];
    const points = [...bins.values()].map(([n, r, g, b]) => ({ n, p: lab(Math.round(r / n) << 16 | Math.round(g / n) << 8 | Math.round(b / n)), near: Infinity }));

    // Start from the commonest colour, then the one that is far away and not rare
    let centres = [points.reduce((a, b) => (b.n > a.n ? b : a)).p];
    while (centres.length < 12) {
      const last = centres[centres.length - 1];
      let best = null, top = 1e-6;
      points.forEach(q => { q.near = Math.min(q.near, apart(q.p, last)); const v = q.near * q.near * Math.sqrt(q.n); if (v > top) { top = v; best = q; } });
      if (!best) break;
      centres.push(best.p);
    }
    let groups = [];
    for (let turn = 0; turn < 10; turn++) {
      groups = centres.map(() => [0, 0, 0, 0]);
      for (const { n, p } of points) {
        const x = p[0], y = p[1], z = p[2];
        let k = 0, d = Infinity;
        for (let i = 0; i < centres.length; i++) { const c = centres[i], u = x - c[0], v = y - c[1], w = z - c[2], e = u * u + v * v + w * w; if (e < d) { d = e; k = i; } }
        const s = groups[k];
        s[0] += n; s[1] += n * x; s[2] += n * y; s[3] += n * z;
      }
      groups = groups.filter(s => s[0]);
      centres = groups.map(s => [s[1] / s[0], s[2] / s[0], s[3] / s[0]]);
    }

    // Light and shade on one cloth is one colour, so lightness counts for less here
    let found = groups.map((s, i) => ({ n: s[0], p: centres[i] })).sort((a, b) => b.n - a.n).reduce((kept, c) => {
      const twin = kept.find(k => Math.hypot((k.p[0] - c.p[0]) * 0.55, k.p[1] - c.p[1], k.p[2] - c.p[2]) < 0.055);
      if (twin) { twin.p = twin.p.map((v, i) => (v * twin.n + c.p[i] * c.n) / (twin.n + c.n)); twin.n += c.n; } else kept.push(c);
      return kept;
    }, []);
    const weight = c => Math.sqrt(c.n / total) * (0.04 + chroma(c.p)) * (isSkin(c.p) ? 0.4 : isExtreme(c.p) ? 0.5 : 1);
    found = found.filter(c => c.n / total > 0.004).sort((a, b) => weight(b) - weight(a)).slice(0, 6);

    // A picture of one or two colours still has to dress a whole room: add shades of them
    const main = found[0].p;
    for (const L of [0.92, 0.42, 0.72, 0.3, 0.57]) {
      if (found.length >= 5) break;
      const p = [L, ...main.slice(1).map(v => v * (L > 0.9 ? 0.3 : 0.9))];
      if (found.every(c => apart(c.p, p) > 0.07)) found.push({ n: 0, p });
    }
    return found.sort((a, b) => b.n - a.n).map(c => ({ color: hexOf(c.p), share: c.n / total }));
  }

  // -------------------------------------------------------------- the parts
  const FINISHES = [0xd4af37, 0xc0c0c0, 0x9a6b43]; // gold, silver, wood: the frames chairs are priced in
  const hasTables = s => s.tables.count > 0, hasChairs = s => hasTables(s) && s.chairs.countPerTable > 0 && !s.customModels.chair;
  const onStage = part => s => partShown(s, 'stage') && partShown(s, part);
  const hasArch = s => onStage('arch')(s) && s.stage.floralDecor.hasFloralArches;
  const flowerHex = c => `#${c.toString(16).padStart(6, '0')}`;
  const HALL_COLOURS = {
    curtains: { name: 'Stage curtains', lock: 'stage', show: onStage('curtains'), set: (s, c) => { s.stage.curtainColor = c; s.stage.curtains.color = c; } },
    stageSofa: { name: 'Stage sofa', lock: 'stage', show: onStage('sofa'), set: (s, c) => { s.stage.sofa.fabricColor = c; } },
    cloth: { name: 'Tablecloths', lock: 'tables', show: s => hasTables(s) && !s.customModels.table, set: (s, c) => { s.tables.clothColor = c; } },
    // The price of a cushion used to be read from its colour; keep what it was
    cushion: { name: 'Chair cushions', lock: 'chairs', show: hasChairs, set: (s, c) => { s.chairs.cushionRate = chairCushionRate(s.chairs); s.chairs.cushionColor = c; } },
    sash: { name: 'Chair sashes', lock: 'chairs', show: s => hasChairs(s) && !!s.chairs.sashColor, set: (s, c) => { s.chairs.sashColor = c || 1; } }, // 0 means “no colour of its own”
    frame: { name: 'Chair frames', lock: 'chairs', show: hasChairs, choices: FINISHES, set: (s, c) => { s.chairs.frameColor = c; } },
    flower: { name: 'Flowers', lock: 'decor', show: s => hasTables(s) || hasArch(s), set: (s, c) => { s.stage.floralDecor.flowerColorHex = flowerHex(c); } },
    flower2: { name: 'Second flowers', lock: 'decor', show: s => hasTables(s) || hasArch(s), set: (s, c) => { s.stage.floralDecor.flowerSecondHex = flowerHex(c); } }
  };
  const ROLE_NAMES = { sofa: 'Sofas and armchairs', bed: 'Beds', chair: 'Chairs', cloth: 'Table covers', wood: 'Wood furniture and doors' };
  function roleOf(type, def) {
    if (!def || !def.colors) return null;
    if (def.colors === Furniture.WOODS || type === 'mandir') return 'wood';
    if (/sofa|armchair/.test(type)) return 'sofa';
    if (/chair|stool/.test(type)) return 'chair';
    if (/^bed/.test(type)) return 'bed';
    return { rug: 'rug', window: 'blind', kitchen: 'kitchen', pouf: 'small', wall_art: 'small', floor_lamp: 'lamp', banquet_set: 'cloth', buffet: 'cloth' }[type] || null; // fans, fridges and cabinets keep their colour
  }

  // locks: the “Do not change” choices of the budget panel
  function partsOf(state, locks = {}) {
    const parts = [{ key: 'wall', role: 'wall', name: 'Walls' }];
    if (state.roomType === 'hall') Object.entries(HALL_COLOURS).forEach(([key, h]) => { if (!locks[h.lock] && h.show(state)) parts.push({ key, role: key, name: h.name, choices: h.choices }); });
    // Things of one kind and one colour are a set and stay a set
    const sets = new Map();
    state.items.forEach(it => {
      const def = Furniture.ITEMS[it.t], role = roleOf(it.t, def);
      if (!role || it.locked || locks[def.group]) return;
      const id = role === 'wood' ? role : `${role}${it.c}`;
      if (!sets.has(id)) sets.set(id, { key: `item:${it.id}`, role, ids: [], names: new Set(), choices: role === 'wood' ? Furniture.WOODS : undefined });
      sets.get(id).ids.push(it.id);
      sets.get(id).names.add(def.name);
    });
    sets.forEach(({ names, ...set }) => parts.push({ ...set, name: names.size === 1 ? [...names][0] : ROLE_NAMES[set.role] || [...names].join(', ') }));
    return parts;
  }

  // The colours a part has now (a set of wood items can have several)
  function current(state, part) {
    if (part.ids) return [...new Set(part.ids.map(id => state.items.find(it => it.id === id)).filter(Boolean).map(it => it.c))];
    const { chairs, stage, room, tables } = state, floral = stage.floralDecor, usual = Models.FLOWERS[floral.flowerType] || Models.FLOWERS.white_roses_hydrangea;
    const own = v => v && parseInt(v.slice(1), 16);
    return [{
      wall: () => room.wallColor, curtains: () => stage.curtainColor, stageSofa: () => stage.sofa.fabricColor, cloth: () => tables.clothColor,
      cushion: () => chairs.cushionColor, sash: () => chairs.sashColor, frame: () => chairs.frameColor,
      flower: () => own(floral.flowerColorHex) ?? usual[0], flower2: () => (floral.flowerColorHex ? own(floral.flowerSecondHex) ?? 0xffffff : usual[1])
    }[part.key]()];
  }

  // -------------------------------------------------------------- assignment
  const tint = (c, L, most) => { const p = lab(c), k = Math.min(1, most / (chroma(p) || 1)); return hexOf([L, p[1] * k, p[2] * k]); };
  // Moves a colour lighter or darker, whichever is away from its background, until both can be told apart
  function standOut(c, back, least) {
    const p = lab(c), b = lab(back), step = p[0] > b[0] && b[0] < 0.7 ? 0.02 : -0.02;
    while (apart(p, b) < least && p[0] > 0.1 && p[0] < 0.98) p[0] += step;
    return hexOf(p);
  }

  function assign(swatches, parts, mix = 0) {
    const all = swatches.map(s => ({ ...s, p: lab(s.color) })), strength = s => (chroma(s.p) + 0.012) * Math.sqrt(s.share || 0.002);
    const byStrength = list => list.sort((a, b) => strength(b) - strength(a)).map(s => s.color);
    const pure = byStrength(all.filter(s => !isExtreme(s.p) && !isSkin(s.p))), rest = [...byStrength(all.filter(s => !isExtreme(s.p) && isSkin(s.p))), ...byStrength(all.filter(s => isExtreme(s.p)))];
    const accents = pure.length >= 3 ? pure : [...pure, ...rest].slice(0, 3);
    while (accents.length < 3) accents.push(hexOf(lab(accents[0]).map((v, i) => (i ? v : v + (v > 0.55 ? -0.2 : 0.2) * accents.length))));
    const pick = i => accents[(i + mix) % accents.length];
    const lightest = all.reduce((a, b) => (b.p[0] > a.p[0] ? b : a)), pale = tint(lightest.p[0] > 0.8 ? lightest.color : pick(1), 0.95, 0.03);
    const wall = mix % 2 ? tint(pick(1), 0.92, 0.028) : tint(lightest.p[0] > 0.8 ? lightest.color : pick(0), 0.93, 0.022);
    const onWall = (c, least = 0.2) => standOut(c, wall, least);

    const vivid = [...accents].filter(c => lab(c)[0] > 0.4).sort((a, b) => chroma(lab(b)) - chroma(lab(a)));
    const flower = vivid.length ? vivid[mix % vivid.length] : tint(accents[0], 0.6, 0.2);
    const curtains = onWall(pick(0)), cloth = mix % 2 ? pick(2) : pale, mainSeat = onWall(pick(0));
    // A little gold is telling; grey has to be a real part of the picture
    const metal = (least, near) => all.some(s => s.share > least && near(s.p));
    const finish = metal(0.01, p => apart(p, lab(FINISHES[0])) < 0.1) ? FINISHES[0] : metal(0.05, isWood) ? FINISHES[2] : metal(0.06, p => chroma(p) < 0.02 && p[0] > 0.66 && p[0] < 0.88) ? FINISHES[1] : null;
    const woody = all.filter(s => s.share > 0.03 && isWood(s.p)).sort((a, b) => b.share - a.share)[0];
    const wood = woody ? Furniture.WOODS.reduce((a, b) => (distance(b, woody.color) < distance(a, woody.color) ? b : a)) : null;

    const seen = {};
    const forRole = {
      wall: () => wall, curtains: () => curtains, cloth: () => cloth, frame: () => finish, wood: () => wood, flower: () => flower,
      stageSofa: () => standOut(mix % 2 ? pick(1) : pale, curtains, 0.2),
      cushion: () => standOut(pick(mix % 2 ? 0 : 1), cloth, 0.2),
      sash: () => standOut(pick(mix % 2 ? 1 : 0), cloth, 0.2),
      flower2: () => tint(vivid[(mix + 1) % (vivid.length || 1)] || pale, 0.92, 0.05),
      sofa: n => onWall(pick(n)), bed: () => mainSeat, chair: n => onWall(pick(1 + n)), kitchen: () => onWall(pick(1)),
      rug: n => standOut(pick(2 + n), mainSeat, 0.12), small: n => onWall(pick(2 + n)),
      blind: () => onWall(mix % 2 ? pick(1) : tint(pick(1), 0.86, 0.04), 0.07), lamp: () => tint(pick(1), 0.9, 0.04)
    };
    const out = {};
    parts.forEach(part => { const n = seen[part.role] = (seen[part.role] ?? -1) + 1; out[part.key] = forRole[part.role](n); });
    return out;
  }

  function apply(state, parts, colours) {
    parts.forEach(part => {
      const c = colours[part.key];
      if (c == null) return;
      if (part.key === 'wall') setWalls(state, 'all', { c });
      else if (!part.ids) HALL_COLOURS[part.key].set(state, c);
      else state.items.forEach(it => { if (part.ids.includes(it.id) && !it.locked) it.c = c; });
    });
    return state;
  }

  return { extract, partsOf, current, assign, apply, distance, MIXES: 4 };
})();

// ============================================================================
// THE PANEL: choose a photo, look at the plan, use it
// ============================================================================
Hooks.setup.push(() => {
  const box = $('mount-palette'), hex = c => `#${c.toString(16).padStart(6, '0')}`;
  let photoCanvas = null, swatches = [], mix = 0, parts = [], plan = {}, own = {}, openKey = null, turn = 0;

  const input = el('input', { type: 'file', accept: 'image/*', className: 'hidden', 'aria-label': 'Photo for colours', on: { change: e => { const f = e.target.files[0]; e.target.value = ''; if (f) usePhoto(f); } } });
  const choose = el('button', { className: 'btn btn-outline', on: { click: () => input.click() } }, icon('image'), el('span', { text: 'Choose a photo' }));
  const status = el('p', { className: 'note', role: 'status' }), result = el('div', { className: 'pal-result' });
  const drop = el('div', { className: 'dropzone-box' }, choose, el('p', { text: 'You can also drop or paste a photo here. It stays on this device and is not saved.' }));
  box.append(el('h4', { className: 'section-title', text: 'Colours from a photo' }), drop, input, status, result);

  const say = (text, bad = false) => { status.textContent = text; status.classList.toggle('over', bad); };

  async function usePhoto(file) {
    const mine = ++turn;
    if (!/^image\//.test(file.type) || /svg/.test(file.type)) { say('This is not a photo. Use a JPG, PNG or WebP picture.', true); return; }
    if (file.size > 15e6) { say('This photo is over 15 MB. Use a smaller one.', true); return; }
    say('Reading the photo');
    let picture;
    try { picture = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { picture = null; }
    if (mine !== turn) { if (picture) picture.close(); return; } // another photo was chosen meanwhile
    if (!picture) { say('This photo cannot be opened. Take a screenshot of it and use that.', true); return; }
    const k = Math.min(1, 160 / Math.max(picture.width, picture.height));
    const canvas = el('canvas', { width: Math.max(1, Math.round(picture.width * k)), height: Math.max(1, Math.round(picture.height * k)), className: 'pal-photo', role: 'img', 'aria-label': 'Your photo' });
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const found = Palette.extract(pen.getImageData(0, 0, canvas.width, canvas.height).data);
    if (!found.length) { say('This picture is too small or see-through. Use another one.', true); return; }
    photoCanvas = canvas; swatches = found; mix = 0; own = {}; openKey = null;
    say('');
    replan();
    result.scrollIntoView({ block: 'nearest' });
  }

  function clearPhoto() {
    turn++;
    photoCanvas = null; swatches = []; own = {}; openKey = null;
    say('');
    replan();
    choose.focus();
  }

  const signature = () => JSON.stringify([designId, Palette.partsOf(sceneState, protectedCategories).map(p => [p.key, p.ids, p.choices && Palette.current(sceneState, p)])]);
  let planned = '';
  function replan() {
    parts = photoCanvas ? Palette.partsOf(sceneState, protectedCategories) : [];
    plan = photoCanvas ? { ...Palette.assign(swatches, parts, mix), ...own } : {};
    planned = photoCanvas ? signature() : '';
    draw();
  }

  const dot = (c, label, active, onclick) => el('button', { className: `color-dot${active ? ' active' : ''}`, style: `background:${hex(c)}`, title: label, 'aria-label': label, 'aria-pressed': String(active), on: { click: onclick } });
  const chip = colours => { const s = el('span', { className: 'pal-chip' }); s.append(...colours.slice(0, 3).map(c => el('i', { style: `background:${hex(c)}` }))); return s; };

  function setPart(key, colour) { own[key] = colour; plan[key] = colour; draw(`[data-pal="${key}"]`); }

  function row(part) {
    const now = Palette.current(sceneState, part), to = plan[part.key], open = openKey === part.key, choices = part.choices || swatches.map(s => s.color);
    const main = el('button', { className: 'item-row pal-row', 'data-pal': part.key, 'aria-expanded': String(open), on: { click: () => { openKey = open ? null : part.key; draw(`[data-pal="${part.key}"]`); } } },
      el('span', { className: 'pal-name' }, el('span', { text: part.name }), part.ids && part.ids.length > 1 ? el('span', { className: 'note', text: ` × ${part.ids.length}` }) : null),
      el('span', { className: 'note', text: to == null ? 'No change' : colorName(to) }), chip(to == null ? now : [to]), icon('chevron'));
    if (!open) return main;
    const dots = el('div', { className: 'color-palette pal-choices', role: 'group', 'aria-label': `Colour for ${part.name}` }, ...choices.map(c => dot(c, colorName(c), c === to, () => setPart(part.key, c))));
    if (!part.choices) dots.append(el('input', { type: 'color', className: 'color-any', title: 'Any colour', 'aria-label': `Any colour for ${part.name}`, value: hex(to == null ? now[0] : to), on: { change: e => setPart(part.key, parseInt(e.target.value.slice(1), 16)) } }));
    dots.append(el('button', { className: `b-chip${to == null ? ' active' : ''}`, text: 'No change', 'aria-pressed': String(to == null), on: { click: () => setPart(part.key, null) } }));
    return el('div', {}, main, dots);
  }

  function draw(focus) {
    drop.classList.toggle('pal-small', !!photoCanvas);
    choose.lastChild.textContent = photoCanvas ? 'Choose another photo' : 'Choose a photo';
    result.replaceChildren();
    if (!photoCanvas) return;
    const strip = el('div', { className: 'ct-swatch-strip', role: 'img', 'aria-label': `Colours found: ${swatches.map(s => colorName(s.color)).join(', ')}` }, ...swatches.map(s => el('div', { className: 'ct-swatch-box', style: `background:${hex(s.color)};flex-grow:${Math.max(0.16, s.share).toFixed(3)}`, title: `${colorName(s.color)}${s.share ? `, ${Math.max(1, Math.round(s.share * 100))}% of the photo` : ''}` })));
    const diff = priceScene(Palette.apply(JSON.parse(JSON.stringify(sceneState)), parts, plan)).totalUSD - priceScene(sceneState).totalUSD;
    const locked = Object.values(protectedCategories).some(Boolean) || sceneState.items.some(it => it.locked);
    const notes = [];
    if (Math.abs(diff) >= 0.5) notes.push(`Total price ${diff > 0 ? 'goes up' : 'goes down'} by ${formatPrice(Math.abs(diff))}: the chair frame is a different finish.`);
    if (locked) notes.push('Locked things keep their colour.');
    result.append(
      el('div', { className: 'pal-top' }, photoCanvas, strip, el('button', { className: 'btn-close', 'aria-label': 'Remove the photo', title: 'Remove the photo', on: { click: clearPhoto } }, icon('close'))),
      el('p', { className: 'note', text: 'Tap a line to change its colour.' }),
      el('div', { className: 'item-list' }, ...parts.map(row)),
      ...notes.map(text => el('p', { className: 'note', text })),
      el('div', { className: 'grid-2' }, el('button', { className: 'btn btn-outline', text: 'Mix again', 'data-pal': 'mix', on: { click: () => { mix = (mix + 1) % Palette.MIXES; own = {}; openKey = null; replan(); result.querySelector('[data-pal="mix"]').focus(); } } }),
        el('button', { className: 'btn btn-primary', text: 'Use these colours', 'data-pal': 'use', on: { click: use } })));
    const target = focus && result.querySelector(focus);
    if (target) target.focus();
  }

  function use() {
    recordStep(); // an edit made a moment ago stays its own undo step
    const before = JSON.stringify(sceneState);
    Palette.apply(sceneState, parts, plan);
    if (JSON.stringify(sceneState) === before) { showGlobalToast('Nothing to change', 'The room already has these colours.'); return; }
    refreshScene();
    recordStep();
    draw('[data-pal="use"]');
    if (window.innerWidth <= 640) openDrawer(null); // on a phone the panel covers the room and the undo message
    showUndoToast('Colours from your photo are in the room');
  }

  // Things were added, removed or locked, or a finish (which can have a price) was
  // changed elsewhere. Any other new colour needs no new plan.
  const follow = () => { if (photoCanvas && signature() !== planned) replan(); };
  document.addEventListener('studio:changed', follow);
  document.addEventListener('studio:opened', () => { own = {}; openKey = null; if (photoCanvas) replan(); });

  const drawer = $('room-drawer'), files = list => [...(list || [])].find(f => /^image\//.test(f.type)) || (list && list[0]);
  drawer.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('dragover'); });
  drawer.addEventListener('dragleave', e => { if (!drawer.contains(e.relatedTarget)) drop.classList.remove('dragover'); });
  drawer.addEventListener('drop', e => {
    e.preventDefault();
    drop.classList.remove('dragover');
    const f = files(e.dataTransfer.files);
    if (f) usePhoto(f); else say('Save the photo on this device first, then drop the file here.', true);
  });
  document.addEventListener('paste', e => {
    const f = files(e.clipboardData && e.clipboardData.files);
    if (!f || drawer.classList.contains('hidden')) return;
    e.preventDefault();
    usePhoto(f);
  });

  // A way in from the hall's Themes dialog
  document.querySelector('.ct-harmony-banner').append(el('button', { className: 'btn btn-outline', on: { click: () => { closeColorTemplatesModal(); openDrawer('room-drawer'); syncControls(); box.scrollIntoView(); choose.focus(); input.click(); } } }, icon('image'), el('span', { text: 'Colours from a photo' })));
});
