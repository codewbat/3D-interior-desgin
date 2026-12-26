// ============================================================================
// PRICES AND BUDGET
// priceScene(state) is the only place a price is worked out. The solver tries
// real options through it, so a promised saving is always the real one.
// ============================================================================
// Built-in prices are samples in USD. A design can use a vendor's rate list, which
// replaces them one by one; rate() is the only place that decides which one counts.
const PRICES = {
  table: { small: 30, standard: 45, large: 95, grand: 160 },
  chair: { chiavari: 35, crossback: 55, modern_dining: 48, velvet_armchair: 75 },
  extra: { gold: 12, gold_velvet: 18, chrome: 6, velvet: 5 },
  stage: { base: 450, area: 42, tiered_oval: 320, curved_front: 180 },
  sofa: { 1: 480, 2: 720, 3: 950 },
  curtain: { base: 300, drop: 65 },
  arch: { double_corinthian_arch: 850, floral_canopy: 1400, monumental_circle: 650 },
  chandelier: { classic_crystal: 260, cascading: 450, modern_rings: 320, sputnik: 260, lantern: 260 },
  aisle: { black_marble_gold_inlay: 55, red_carpet: 22, wood_runner: 36 },
  wall: { inner: 42 } // per metre of wall
};
let activeRates = null; // the open design's rate list, already checked by cleanRates(); null means sample prices
const ownRate = key => !!activeRates && typeof activeRates.rates[key] === 'number';
// The company's price master (master.js) counts after the design's own rate list, before the samples
const companyRate = key => { const inr = typeof Master === 'undefined' ? null : Master.price(key); return typeof inr === 'number' ? inr / USD_TO_INR : null; };
const priceSource = key => (ownRate(key) ? 'rate' : companyRate(key) !== null ? 'company' : 'sample');
const rate = (key, sampleUSD) => (ownRate(key) ? activeRates.rates[key] / (activeRates.currency === 'INR' ? USD_TO_INR : 1)
  : companyRate(key) ?? sampleUSD * (1 + (activeRates ? activeRates.percent : 0) / 100));

// A style the price table does not know costs the same as the first one in it
const known = (group, style) => (Object.prototype.hasOwnProperty.call(PRICES[group], style) ? style : Object.keys(PRICES[group])[0]);
const listed = (group, style) => { const s = known(group, style); return rate(`${group}.${s}`, PRICES[group][s]); };

const tableSize = r => (r >= 2.4 ? 'grand' : r >= 1.6 ? 'large' : r <= 0.7 ? 'small' : 'standard');
const tablePrice = r => listed('table', tableSize(r));
const chandelierPrice = style => listed('chandelier', style);
const aislePrice = style => listed('aisle', style);
const archPrice = type => listed('arch', type);
const sofaPrice = n => listed('sofa', n);
const clothPrice = id => { const c = getTableWrapInfo(id); return rate(`cloth.${c.id}`, c.rate_usd); };
const sashPrice = id => { const s = getChairSashInfo(id); return rate(`sash.${s.id}`, s.rate_usd); };
const flowersPrice = id => { const f = getFloralBloomInfo(id); return rate(`flowers.${f.id}`, f.price_usd); };
const floorPrice = id => { const f = getFlooringMaterialInfo(id); return rate(`floor.${f.id}`, f.rate_per_sqm_usd); };
// An added item can have a price for its size and its brand. The most exact key the rate
// list knows wins, then the most exact one of the company, then the sample for that size.
const brandKey = b => String(b).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
function itemKeys({ t, o, b }) {
  const options = Furniture.ITEMS[t].options, option = options && options.length ? (options.find(x => x.id === o) || options[0]).id : null, brand = b && brandKey(b);
  return [brand && `item.${t}.${option || '-'}.${brand}`, option && `item.${t}.${option}`, `item.${t}`].filter(Boolean);
}
// The same thing in better material and make. Its price follows the standard one, whoever set that
const GRADES = { 2: { label: 'Premium', times: 1.6, about: 'better wood, cloth and fittings' }, 3: { label: 'Luxury', times: 2.5, about: 'the best material and a top maker' } };
const gradeable = t => { const d = Furniture.ITEMS[t]; return !!d && d.price > 0 && !/^(plant|ceiling_fan|table_fan)/.test(t); };
const gradeOf = it => (it && (it.g === 2 || it.g === 3) && gradeable(it.t) ? GRADES[it.g] : null);
// What one item costs, for an item of a design or just a type: { usd, key, source }
function itemPriceInfo(it) {
  it = typeof it === 'string' ? { t: it } : it;
  const info = standardPrice(it), grade = gradeOf(it);
  return grade ? { ...info, usd: info.usd * grade.times } : info;
}
function standardPrice(it) {
  const def = Furniture.ITEMS[it.t];
  if (!def) return { usd: 0, key: '', source: 'sample' };
  const keys = itemKeys(it), found = keys.find(ownRate) || keys.find(k => companyRate(k) !== null), option = Furniture.optionOf(def, it.o) || (def.options || [])[0];
  const key = found || (option ? `item.${it.t}.${option.id}` : `item.${it.t}`);
  // The company's one price for an item is that of its first size; the other sizes follow in the
  // proportion of the sample prices, so that a single bed never costs what a king bed does
  const first = (def.options || [])[0];
  if (option && option !== first && key === `item.${it.t}` && !ownRate(key) && option.price > 0 && first.price > 0) {
    return { usd: Math.round(companyRate(key) * USD_TO_INR * option.price / first.price / 10) * 10 / USD_TO_INR, key, source: 'company' };
  }
  return { usd: rate(key, option && option.price !== undefined ? option.price : def.price), key, source: priceSource(key) };
}
const itemPrice = it => itemPriceInfo(it).usd;
const isOff = type => typeof Master !== 'undefined' && Master.off(type);
const curtainPrice = drop => listed('curtain', 'base') + drop * listed('curtain', 'drop');

const stageKeys = shape => ['stage.base', 'stage.area', ...(shape === 'tiered_oval' || shape === 'curved_front' ? [`stage.${shape}`] : [])];
const stagePrice = ({ width, depth, shape }) => stageKeys(shape).reduce((sum, k) => sum + listed('stage', k.slice(6)) * (k === 'stage.area' ? width * depth : 1), 0);

// A vendor's price for a chair is for the whole chair, so the sample extras for a
// gold frame or velvet seat are added to it only when the vendor charges them too.
const chairCushionRate = ({ cushionColor: c, cushionRate: fixed }) => (fixed >= 0 ? fixed : [0x721121, 0x143622, 0x111317].includes(c) ? PRICES.extra.velvet : 0);
function chairPrice(style, frameColor, cushionColor, cushionRate) {
  const s = known('chair', style), extras = [];
  if (frameColor === 0xd4af37) extras.push(s === 'velvet_armchair' ? 'gold_velvet' : 'gold'); else if (frameColor === 0xe2e8f0) extras.push('chrome');
  if (chairCushionRate({ cushionColor, cushionRate }) > 0) extras.push('velvet');
  const from = priceSource(`chair.${s}`), charged = extras.filter(e => from === 'sample' || priceSource(`extra.${e}`) === from);
  return { usd: charged.reduce((sum, e) => sum + listed('extra', e), listed('chair', s)), keys: [`chair.${s}`, ...extras.map(e => `extra.${e}`)], source: from };
}

const partShown = (state, part) => !(state.hidden && state.hidden[part]);

const PART_NAMES = { stage: 'Stage platform', sofa: 'Stage sofa', curtains: 'Stage curtains', arch: 'Flower arch', aisle: 'Aisle runner' };

// Square metres of floor
const floorArea = state => state.room.width * state.room.length - (state.room.notch ? state.room.notch.w * state.room.notch.l : 0);

function priceScene(state) {
  const lineItems = [];
  // keys: the price list entries behind a line; source: 'rate' (the design's list), 'company' or
  // 'sample', which is said as soon as any part of the price is one; real: no part of it is a sample
  const worst = keys => { const from = keys.map(priceSource); return ['sample', 'company', 'rate'].find(s => from.includes(s)); };
  const line = (category, name, specs, unitRateUSD, count, keys, source = worst(keys), more = {}) => {
    const real = source !== 'sample';
    if (count > 0 && (unitRateUSD > 0 || real)) lineItems.push({ category, name, specs, unitRateUSD, count, subtotalUSD: unitRateUSD * count, keys, real, source, ...more });
  };
  const { room } = state;

  if (state.roomType === 'hall') {
    const { tables, chairs, stage, chandeliers, walkway } = state;
    const seats = tables.count * chairs.countPerTable;
    const cloth = getTableWrapInfo(tables.wrapType), sash = getChairSashInfo(chairs.sashType);
    line('tables', 'Tables', `${(tables.radius * 2).toFixed(1)} m wide`, tablePrice(tables.radius), tables.count, [`table.${tableSize(tables.radius)}`]);
    line('tables', cloth.name, 'Tablecloth', clothPrice(cloth.id), tables.count, [`cloth.${cloth.id}`]);
    const chair = chairPrice(chairs.style, chairs.frameColor, chairs.cushionColor, chairs.cushionRate);
    line('chairs', 'Chairs', `${chairs.countPerTable} at each table`, chair.usd, seats, chair.keys, chair.source);
    line('chairs', sash.name, 'Chair sash', sashPrice(sash.id), seats, [`sash.${sash.id}`]);
    if (partShown(state, 'stage')) {
      line('stage', PART_NAMES.stage, `${stage.width} m × ${stage.depth} m`, stagePrice(stage), 1, stageKeys(stage.shape));
      if (partShown(state, 'sofa')) line('stage', PART_NAMES.sofa, `${stage.sofa.count} piece`, sofaPrice(stage.sofa.count), 1, [`sofa.${known('sofa', stage.sofa.count)}`]);
      if (partShown(state, 'curtains')) line('stage', PART_NAMES.curtains, `${stage.curtains.length} m drop`, curtainPrice(stage.curtains.length), 1, ['curtain.base', 'curtain.drop']);
      if (partShown(state, 'arch')) line('decor', PART_NAMES.arch, String(stage.floralDecor.archType).replace(/_/g, ' '), archPrice(stage.floralDecor.archType), 1, [`arch.${known('arch', stage.floralDecor.archType)}`]);
    }
    if (tables.count) { const f = getFloralBloomInfo(stage.floralDecor.flowerTier); line('decor', f.name, 'Table flowers', flowersPrice(f.id), 1, [`flowers.${f.id}`]); }
    line('lighting', 'Chandeliers', chandeliers.style.replace(/_/g, ' '), chandelierPrice(chandeliers.style), chandeliers.count, [`chandelier.${known('chandelier', chandeliers.style)}`]);
    if (partShown(state, 'aisle')) line('walkway', PART_NAMES.aisle, `${walkway.width} m × ${walkway.length} m, ${walkway.style.replace(/_/g, ' ')}`, walkway.width * walkway.length * aislePrice(walkway.style), 1, [`aisle.${known('aisle', walkway.style)}`]);
    if (state.buffetTable && state.buffetTable.hasBuffet) line('buffet', 'Buffet counter', '4 m with serving dishes', itemPrice('buffet'), 1, ['item.buffet']);
  }

  // Everything added by hand, one line per kind, size on offer and brand
  const kinds = new Map();
  state.items.filter(it => Furniture.ITEMS[it.t]).forEach(it => { const k = JSON.stringify([itemKeys(it)[0], it.b || '', gradeOf(it) ? it.g : 0]); kinds.set(k, [...(kinds.get(k) || []), it]); });
  kinds.forEach(same => {
    const [it] = same, def = Furniture.ITEMS[it.t], { usd, key, source } = itemPriceInfo(it), option = Furniture.optionOf(def, it.o) || (def.options || [])[0];
    const sizes = [...new Set(same.map(x => Furniture.sizeOf(x).map(v => +v.toFixed(2)).join(' × ')))], size = sizes.length > 1 ? 'different sizes' : `${sizes[0]} m`;
    line(def.group, [def.name, it.b, (gradeOf(it) || {}).label].filter(Boolean).join(', '), option ? `${option.label}, ${size}` : size[0].toUpperCase() + size.slice(1), usd, same.length, [key], source, it.b ? { brandKey: itemKeys(it)[0] } : {});
  });

  const wallMetres = (state.innerWalls || []).reduce((sum, w) => sum + w.len, 0);
  line('walls', 'Inner walls', 'Per metre', listed('wall', 'inner'), Math.round(wallMetres * 10) / 10, ['wall.inner']);

  if (room.priceFloor) {
    const info = getFlooringMaterialInfo(room.floorStyle), area = Math.round(floorArea(state) * 10) / 10;
    line('flooring', info.name, 'Floor, per m²', floorPrice(info.id), area, [`floor.${info.id}`]);
  }

  const totalUSD = lineItems.reduce((sum, l) => sum + l.subtotalUSD, 0);
  lineItems.forEach(l => { l.percentOfTotal = Math.round(l.subtotalUSD / (totalUSD || 1) * 100); });
  return { totalUSD, lineItems };
}

function calculateSceneTotalCost(currency = activeCurrency) {
  const cost = priceScene(sceneState);
  return { ...cost, currency, totalConverted: currency === 'INR' ? cost.totalUSD * USD_TO_INR : cost.totalUSD };
}

// ----------------------------------------------------------------- choices
// Each slot is one decision. Option 0 is the design as it is now. q (0-100) says
// how good an option looks; weight says how much the slot matters.
function budgetSlots(state, locks) {
  const slots = [];
  const slot = (cat, weight, currentQ, options) => {
    if (!locks[cat]) slots.push({ cat, weight, options: [{ q: currentQ, note: '', apply: null }, ...options] });
  };
  const money = usd => formatPrice(usd);

  if (state.roomType === 'hall') {
    const { tables, chairs, stage, chandeliers, walkway } = state;
    const chairQ = { velvet_armchair: 100, crossback: 80, chiavari: 78, modern_dining: 70 };
    const chairName = { velvet_armchair: 'velvet armchairs', crossback: 'crossback chairs', chiavari: 'chiavari chairs', modern_dining: 'modern chairs' };
    if (tables.count) {
      slot('chairs', 10, chairQ[chairs.style] || 75, [
        ...Object.keys(chairQ).filter(s => s !== chairs.style).map(s => ({ q: chairQ[s], note: `Use ${chairName[s]}`, apply: st => { st.chairs.style = s; } })),
        ...(chairs.frameColor === 0xd4af37 ? [{ q: (chairQ[chairs.style] || 75) - 20, note: 'Use a plain wood chair frame, not gold', apply: st => { st.chairs.frameColor = 0x9a6b43; } }] : [])
      ]);
      const sashQ = { royal_silk: 100, crimson_velvet: 85, organza_sheer: 70, standard_poly: 45 };
      slot('chairs', 3, sashQ[chairs.sashType] || 70, Object.keys(sashQ).filter(s => s !== chairs.sashType).map(s => ({ q: sashQ[s], note: `Chair sash: ${getChairSashInfo(s).name}`, apply: st => { st.chairs.sashType = s; } })));
      const clothQ = { gold_brocade_zari: 100, royal_sapphire: 88, velvet_crimson: 82, ivory_silk: 70, cotton_linen: 45 };
      slot('tables', 7, clothQ[tables.wrapType] || 70, Object.keys(clothQ).filter(s => s !== tables.wrapType).map(s => ({
        q: clothQ[s], note: `Tablecloth fabric: ${getTableWrapInfo(s).name.replace(/ (Wrap|Drape)$/, '')}, same colour`,
        apply: st => { const w = getTableWrapInfo(s); Object.assign(st.tables, { wrapType: s, wrapRate: w.rate_usd, wrapRoughness: w.roughness, wrapMetalness: w.metalness }); }
      })));
    }
    if (partShown(state, 'stage')) {
      const sizes = [[12, 6], [10, 5], [8, 4]].filter(([w, d]) => w < stage.width || d < stage.depth);
      slot('stage', 6, 100, sizes.map(([w, d]) => ({ q: 40 + w * 4, note: `Make the stage ${w} m × ${d} m`, apply: st => { st.stage.width = Math.min(w, st.stage.width); st.stage.depth = Math.min(d, st.stage.depth); st.stage.steps.width = Math.min(6, w / 2); } })));
      if (partShown(state, 'sofa')) slot('stage', 5, [0, 70, 85, 100][stage.sofa.count] || 70, [1, 2, 3].filter(n => n !== stage.sofa.count).map(n => ({ q: [0, 70, 85, 100][n], note: `Stage sofa set of ${n}`, apply: st => { st.stage.sofa.count = n; } })));
      if (partShown(state, 'arch')) {
        const archQ = { floral_canopy: 100, double_corinthian_arch: 85, monumental_circle: 78 }, now = stage.floralDecor.archType;
        slot('decor', 6, archQ[now] || 80, [
          ...Object.keys(archQ).filter(a => a !== now).map(a => ({ q: archQ[a], note: `Flower arch: ${a.replace(/_/g, ' ')}`, apply: st => { st.stage.floralDecor.archType = a; } })),
          { q: 0, removes: true, note: 'No flower arch', apply: st => { st.hidden.arch = true; } }
        ]);
      }
    }
    const flowerQ = { luxury_peonies: 100, exotic_orchids: 92, dutch_roses_hydrangea: 80, carnations_gypsophila: 60, marigold_jasmine: 50 };
    if (tables.count) slot('decor', 4, flowerQ[stage.floralDecor.flowerTier] || 75, Object.keys(flowerQ).filter(f => f !== stage.floralDecor.flowerTier).map(f => ({ q: flowerQ[f], note: `Flowers: ${getFloralBloomInfo(f).name}`, apply: st => { Object.assign(st.stage.floralDecor, { flowerTier: f, flowerType: f }); delete st.stage.floralDecor.flowerColorHex; } })));

    const lightQ = { cascading: 100, modern_rings: 82, classic_crystal: 76, sputnik: 68, lantern: 66 };
    const lightOptions = [];
    [chandeliers.style, 'cascading', 'modern_rings', 'classic_crystal'].filter((s, i, a) => a.indexOf(s) === i).forEach(s => [1, 3, 4, 5, 7].forEach(n => {
      if (s === chandeliers.style && n === chandeliers.count) return;
      lightOptions.push({ q: (lightQ[s] || 70) * Math.min(1, 0.45 + n * 0.11), note: `${n} ${s.replace(/_/g, ' ')} chandelier${n > 1 ? 's' : ''}`, apply: st => { st.chandeliers.style = s; st.chandeliers.count = n; } });
    }));
    if (chandeliers.count) slot('lighting', 8, (lightQ[chandeliers.style] || 70) * Math.min(1, 0.45 + chandeliers.count * 0.11), lightOptions);

    if (partShown(state, 'aisle')) {
      const aisleQ = { black_marble_gold_inlay: 100, wood_runner: 70, red_carpet: 72 }, options = [];
      [walkway.style, 'red_carpet', 'wood_runner', 'black_marble_gold_inlay'].filter((s, i, a) => a.indexOf(s) === i).forEach(s => [walkway.width, 3, 2].filter((w, i, a) => a.indexOf(w) === i && w <= walkway.width).forEach(w => {
        if (s === walkway.style && w === walkway.width) return;
        options.push({ q: (aisleQ[s] || 85) * (0.6 + 0.4 * w / walkway.width), note: `Aisle: ${s.replace(/_/g, ' ')}, ${w} m wide`, apply: st => { st.walkway.style = s; st.walkway.width = w; } });
      }));
      options.push({ q: 0, removes: true, note: 'No aisle runner', apply: st => { st.hidden.aisle = true; } });
      slot('walkway', 6, aisleQ[walkway.style] || 85, options);
    }
  }

  // Added items: cheaper twins, and decoration that can go
  const kinds = new Map();
  state.items.filter(it => !it.locked && Furniture.ITEMS[it.t]).forEach(it => kinds.set(it.t, [...(kinds.get(it.t) || []), it]));
  kinds.forEach((same, t) => { // by id: a swapped item must not be swapped again as its new kind
    const ids = new Set(same.map(it => it.id)), n = same.length, now = same.reduce((sum, it) => sum + itemPrice(it), 0);
    const def = Furniture.ITEMS[t], twin = def.swap && !isOff(def.swap) && Furniture.ITEMS[def.swap], options = [], many = n > 1 ? `${n} × ` : '';
    if (twin && itemPrice(def.swap) * n < now) options.push({ q: 55, note: `${many}${def.name} becomes ${twin.name.toLowerCase()} (saves ${money(now - itemPrice(def.swap) * n)})`, apply: st => st.items.forEach(it => { if (ids.has(it.id)) { Furniture.changeKind(it, def.swap); if (twin.colors && !twin.colors.includes(it.c)) it.c = twin.colors[0]; } }) });
    if (def.extra) options.push({ q: 0, removes: true, note: `Leave out ${many}${def.name.toLowerCase()} (saves ${money(now)})`, apply: st => { st.items = st.items.filter(it => !ids.has(it.id)); } });
    if (options.length) slot(def.group, def.extra ? 3 : 7, 100, options);
  });

  if (state.room.priceFloor) {
    const floorQ = { italian_white_marble: 100, hardwood_walnut: 92, heritage_floral_carpet: 78, red_velvet_carpet: 66, standard_carpet: 50 };
    slot('flooring', 6, floorQ[state.room.floorStyle] || 90, Object.keys(floorQ).filter(f => f !== state.room.floorStyle).map(f => ({ q: floorQ[f], note: `Floor: ${getFlooringMaterialInfo(f).name}`, apply: st => { st.room.floorStyle = f; } })));
  }
  return slots;
}

// ------------------------------------------------------------------ solver
// Exact multiple-choice knapsack: one option per slot, highest total value whose
// total cost stays under the limit. Only undominated partial answers are kept.
function solveSlots(slots, limit) {
  const cheapestAfter = new Array(slots.length + 1).fill(0);
  for (let i = slots.length - 1; i >= 0; i--) cheapestAfter[i] = cheapestAfter[i + 1] + Math.min(...slots[i].options.map(o => o.cost));
  if (cheapestAfter[0] > limit + 1e-6) return null;
  let front = [{ cost: 0, value: 0, picks: null }];
  slots.forEach((slot, i) => {
    const next = [];
    front.forEach(a => slot.options.forEach((o, k) => {
      const cost = a.cost + o.cost;
      if (cost + cheapestAfter[i + 1] <= limit + 1e-6) next.push({ cost, value: a.value + o.value, picks: { k, prev: a.picks } });
    }));
    next.sort((a, b) => a.cost - b.cost || b.value - a.value);
    front = [];
    next.forEach(n => { if (!front.length || n.value > front[front.length - 1].value) front.push(n); });
  });
  const picks = [];
  for (let p = front[front.length - 1].picks; p; p = p.prev) picks.unshift(p.k);
  return picks;
}

const PLAN_NAMES = { balanced: 'Fewest changes', economy: 'Lowest cost', luxury: 'Best look' };

// mode: balanced keeps as much of the design as possible, economy goes as low as
// it can without removing things, luxury spends the budget on better materials.
function planForBudget(state, targetUSD, mode, locks = protectedCategories) {
  const base = priceScene(state).totalUSD;
  const slots = budgetSlots(state, locks).map(s => ({
    ...s,
    options: s.options.map(o => {
      const trial = JSON.parse(JSON.stringify(state));
      if (o.apply) o.apply(trial);
      const cost = o.apply ? priceScene(trial).totalUSD - base : 0;
      const q = mode === 'balanced' && !o.apply ? 140 : o.q;
      return { ...o, cost, value: Math.round(s.weight * q) };
    }).filter(o => mode === 'luxury' || !o.apply || o.cost < 0)
  }));
  const room = targetUSD - base;
  let picks;
  if (mode === 'economy') {
    const cheapest = allowRemoval => slots.map(s => s.options.reduce((best, o, k) => ((allowRemoval || !o.removes) && o.cost < s.options[best].cost ? k : best), 0));
    picks = cheapest(false);
    if (picks.reduce((sum, k, i) => sum + slots[i].options[k].cost, 0) > room) picks = cheapest(true);
  } else picks = solveSlots(slots, room);

  const minUSD = base + slots.reduce((sum, s) => sum + Math.min(...s.options.map(o => o.cost)), 0);
  if (!picks) return { mode, possible: false, minUSD };
  const next = JSON.parse(JSON.stringify(state)), changes = [];
  picks.forEach((k, i) => { const o = slots[i].options[k]; if (o.apply) { o.apply(next); changes.push(o.note); } });
  const costUSD = priceScene(next).totalUSD;
  return { mode, possible: costUSD <= targetUSD + 0.5, minUSD, state: next, changes, costUSD };
}

// Most hall tables whose cheapest version still fits the budget.
function tablesThatFit(state, targetUSD, locks = protectedCategories) {
  const min = n => { const st = JSON.parse(JSON.stringify(state)); st.tables.count = n; return planForBudget(st, targetUSD, 'economy', locks).minUSD; };
  let low = 0, high = state.tables.count;
  while (low < high) { const mid = Math.ceil((low + high) / 2); if (min(mid) <= targetUSD) low = mid; else high = mid - 1; }
  return low;
}

// ---------------------------------------------------------- budget panel (the suggestions are in advisor.js)
// "₹7.9 lakh" is read faster than "₹7,90,412"
function shortPrice(usd) {
  if (activeCurrency !== 'INR') return formatPrice(usd);
  const inr = Math.abs(usd) * USD_TO_INR;
  if (inr >= 99.95e5) return `₹${+(inr / 1e7).toFixed(2)} crore`;
  if (inr >= 99950) return `₹${+(inr / 1e5).toFixed(1)} lakh`;
  return `₹${(inr >= 1000 ? Math.round(inr / 100) * 100 : Math.round(inr)).toLocaleString('en-IN')}`;
}

const targetUSD = () => (activeCurrency === 'INR' ? userTargetBudget / USD_TO_INR : userTargetBudget);

function applyBudgetPlan(plan) {
  sceneState = plan.state;
  ensureSpatialCoordinates(false);
  refreshScene();
  showGlobalToast('Plan applied', `The design now costs ${formatPrice(plan.costUSD)}. Undo brings the old one back.`);
}

const CATEGORY_NAMES = { tables: 'Tables', chairs: 'Chairs', stage: 'Stage', decor: 'Flowers', lighting: 'Chandeliers', walkway: 'Aisle', buffet: 'Buffet', flooring: 'Floor', walls: 'Inner walls' };
const categoryName = c => CATEGORY_NAMES[c] || c;

function renderSpendBars(cost) {
  const sums = {};
  cost.lineItems.forEach(l => { sums[l.category] = (sums[l.category] || 0) + l.subtotalUSD; });
  const box = document.getElementById('spend-bars');
  box.innerHTML = '';
  Object.entries(sums).sort((a, b) => b[1] - a[1]).forEach(([cat, usd]) => {
    const row = document.createElement('div');
    row.className = 'alloc-item';
    row.innerHTML = '<div class="row-between"><span></span><span></span></div><div class="cat-mini-bar"><div class="cat-mini-fill"></div></div>';
    row.querySelectorAll('span')[0].textContent = categoryName(cat);
    row.querySelectorAll('span')[1].textContent = formatPrice(usd);
    row.querySelector('.cat-mini-fill').style.width = `${usd / (cost.totalUSD || 1) * 100}%`;
    box.append(row);
  });
}
