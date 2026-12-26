// ============================================================================
// WHAT A BUDGET CAN BUY
// Suggests changes for the money the user has: better kinds and sizes when there
// is money left, new things that are missing, cheaper ones when it is too much.
// It starts from the design as it is, asks what matters to the user, and only
// suggests what has room. Prices come from budget.js, places from studio.js.
//   Advisor.recommend(state, targetUSD, wants, locks) -> { plans, ... }   no DOM
// ============================================================================
let budgetWants = {}; // the user's answers, kept with the design's budget

const Advisor = (() => {
  // ------------------------------------------------------------- the questions
  const MATTERS = {
    room: { comfort: 'Comfort', screen: 'TV', storage: 'Storage', look: 'Lights and decoration', finish: 'Floor, doors, windows' },
    hall: { seating: 'Tables and chairs', stage: 'Stage', flowers: 'Flowers and decoration', show: 'Lights and sound', entrance: 'Entrance and aisle' }
  };
  const STYLES = { modern: 'Modern', classic: 'Classic', royal: 'Royal', simple: 'Simple' };
  const KEEP = { 0: 'Use all of it', 10: 'Keep 10% aside', 20: 'Keep 20% aside' };
  const USES = { living: 'Living room', bedroom: 'Bedroom', office: 'Office', cafe: 'Cafe', event: 'Event' }; // asked for a custom room only

  function cleanWants(raw) {
    const w = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, out = {}, has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
    const matters = (Array.isArray(w.matters) ? w.matters : []).filter(m => has(MATTERS.room, m) || has(MATTERS.hall, m));
    if (matters.length) out.matters = [...new Set(matters)].slice(0, 5);
    if (has(STYLES, w.style)) out.style = w.style;
    if (Number.isFinite(w.people) && w.people >= 1) out.people = Math.min(2000, Math.round(w.people));
    if (w.keep === 10 || w.keep === 20) out.keep = w.keep;
    if (w.add === false) out.add = false;
    if (has(USES, w.use)) out.use = w.use;
    return out;
  }

  // ------------------------------------------------------------ what belongs together
  // Kinds that do the same job, so one may take the place of the other.
  // group: the answer of the user it belongs to; weight: how much it matters without one
  const ROLES = {
    sofa: { group: 'comfort', weight: 1.25, base: 'sofa_3', slide: true, why: 'More comfortable to sit on', kinds: ['sofa_2', 'sofa_wooden', 'sofa_3', 'sofa_lounger_left', 'sofa_lounger_right', 'sofa_l_left', 'sofa_l_right', 'sofa_chesterfield', 'sofa_curved', 'sofa_modular', 'sofa_u'] },
    armchair: { group: 'comfort', weight: 0.9, base: 'armchair', slide: true, why: 'A better chair to relax in', kinds: ['armchair', 'chair_tub', 'chair_lounge', 'chair_wing', 'recliner_sofa:one'] },
    bed: { group: 'comfort', weight: 1.3, base: 'bed_double', slide: true, why: 'A better bed for good sleep', kinds: ['bed_double', 'bed_panel', 'bed_platform', 'bed_storage', 'bed_tufted', 'bed_poster', 'bed_round'] },
    bed1: { group: 'comfort', weight: 1.2, base: 'bed_single', slide: true, why: 'A better bed for good sleep', kinds: ['bed_single', 'bed_storage:single', 'bed_tufted:single', 'bed_poster:single'] },
    chair: { group: 'comfort', weight: 0.9, base: 'dining_chair', why: 'Better chairs', kinds: ['dining_chair', 'chiavari_chair', 'chair_ladder', 'crossback_chair', 'chair_parsons', 'chair_ghost', 'chair_cane', 'chair_louis'] },
    stool: { group: 'comfort', weight: 0.7, base: 'bar_stool', why: 'Better stools', kinds: ['bar_stool_metal', 'bar_stool_wood', 'bar_stool', 'bar_stool_velvet'] },
    dining: { group: 'comfort', weight: 0.95, base: 'dining_table', slide: true, why: 'A nicer table for meals', kinds: ['dining_square', 'dining_round', 'dining_table', 'dining_oval', 'dining_glass', 'dining_marble'] },
    coffee: { group: 'look', weight: 0.8, base: 'coffee_table', why: 'A nicer table in front of the sofa', kinds: ['coffee_table', 'coffee_nest', 'coffee_glass', 'coffee_drawers', 'coffee_marble'] },
    desk: { group: 'comfort', weight: 0.9, base: 'study_table', slide: true, why: 'More space to work', kinds: ['study_table', 'study_drawers', 'l_desk'] },
    meeting: { group: 'comfort', weight: 0.8, base: 'meeting_table', slide: true, why: 'Room for bigger meetings', kinds: ['meeting_table', 'conference_table'] },
    tv: { group: 'screen', weight: 0.95, base: 'tv_unit', slide: true, why: 'A bigger picture', kinds: ['tv_unit', 'tv_stand'] },
    walltv: { group: 'screen', weight: 0.8, base: 'wall_tv', slide: true, why: 'A bigger picture', kinds: ['wall_tv'] },
    window: { group: 'finish', weight: 0.7, base: 'window', slide: true, why: 'More light and a better view', kinds: ['window', 'window_casement', 'window_arched', 'window_french', 'window_bay'] },
    door: { group: 'finish', weight: 0.6, base: 'door', slide: true, why: 'A better first impression', kinds: ['door_flush', 'door', 'door_glass', 'door_double', 'door_carved'] },
    light: { group: 'look', weight: 0.8, base: 'ring_light', why: 'Better light in the evening', kinds: ['ring_light', 'chandelier_small'] },
    screen: { group: 'show', weight: 0.9, base: 'led_wall', slide: true, why: 'Everybody can see', kinds: ['led_wall'] },
    dance: { group: 'show', weight: 0.7, base: 'dance_floor', slide: true, why: 'More people can dance', kinds: ['dance_floor'] },
    gate: { group: 'entrance', weight: 0.9, base: 'gate_floral', slide: true, why: 'A grander welcome', kinds: ['gate_floral', 'gate_royal'] },
    backdrop: { group: 'flowers', weight: 0.8, base: 'backdrop_drape', slide: true, why: 'Better photos', kinds: ['backdrop_drape', 'backdrop_marigold', 'backdrop_balloons', 'backdrop_panels', 'backdrop_flowers'] },
    mandap: { group: 'stage', weight: 1.2, base: 'mandap_classic', slide: true, why: 'The centre of the wedding', kinds: ['mandap_modern', 'mandap_classic', 'mandap_floral', 'mandap_royal'] }
  };
  const ROLE_OF = {};
  Object.entries(ROLES).forEach(([role, r]) => { r.offers = r.kinds.map(k => k.split(':')).filter(([t]) => Furniture.ITEMS[t]); r.offers.forEach(([t, only]) => { if (!only) ROLE_OF[t] = role; }); });
  Object.assign(ROLE_OF, { recliner_sofa: 'armchair' });

  const FITS = {
    modern: /^(sofa_(l|lounger|modular|curved|u)|chair_(tub|ghost|lounge)|recliner|bed_(platform|storage|low)|dining_(glass|marble|round)|coffee_(glass|nest|marble)|ring_light|bar_light|window_(french|casement)|door_(glass|flush)|tv_stand|wall_tv|l_desk|bar_stool_metal|backdrop_panels|led_wall|mandap_modern)/,
    classic: /^(sofa_(chesterfield|wooden|3)|chair_(wing|ladder|cane|rocking)|crossback|bed_(panel|poster)|dining_(table|oval)|coffee_(table|drawers)|chandelier|window(_arched)?$|door$|study_drawers|bar_stool_wood|bookshelf|backdrop_(marigold|flowers)|mandap_(classic|floral)|gate_floral)/,
    royal: /^(sofa_(chesterfield|curved|u)|royal_sofa|chair_(louis|wing)|bed_(tufted|poster|round)|dining_marble|coffee_marble|chandelier|window_(arched|bay)|door_(carved|double)|bar_stool_velvet|backdrop_flowers|mandap_royal|gate_royal|mirror)/,
    simple: /^(sofa_(3|2|wooden|l)|armchair|dining_(table|chair|square)|bed_(double|platform|panel)|coffee_(table|nest)|ring_light|window(_casement)?$|door(_flush)?$|study_table|tv_unit|backdrop_drape|mandap_modern)/
  };
  const HALL_FITS = {
    modern: /modern|rings|silk|circle|wood/i, classic: /crossback|chiavari|crystal|corinthian|red carpet|roses/i,
    royal: /velvet|crystal|cascading|brocade|marble|canopy|orchid/i, simple: /linen|modern|poly|wood|circle|marigold/i
  };

  // What a room of this use can still get: [kind or set, group, weight, how many the room has at most]
  const MISSING = {
    living: [['sofa_3', 'comfort', 2.4, 1], ['tv_unit', 'screen', 1.9, 1], ['coffee_table', 'look', 1.7, 1], ['split_ac', 'comfort', 1.5, 1], ['rug', 'look', 1.2, 1], ['ring_light', 'look', 1.1, 2], ['set:dining', 'comfort', 1.1, 1], ['armchair', 'comfort', 0.9, 2], ['set:cafe', 'comfort', 0.8, 1], ['bookshelf', 'storage', 0.9, 2],
      ['sideboard', 'storage', 0.85, 1], ['wall_art', 'look', 0.85, 3], ['ceiling_fan', 'comfort', 1.3, 1], ['side_table', 'look', 0.7, 2], ['floor_lamp', 'look', 0.8, 2], ['plant_fig', 'look', 0.8, 2], ['plant_monstera', 'look', 0.7, 2], ['mirror', 'look', 0.6, 1], ['console_table', 'storage', 0.6, 1], ['wall_shelf', 'storage', 0.6, 2]],
    bedroom: [['bed_double', 'comfort', 2.6, 1], ['wardrobe', 'storage', 1.6, 2], ['nightstand', 'storage', 1.5, 2], ['split_ac', 'comfort', 1.5, 1], ['ceiling_fan', 'comfort', 1.3, 1], ['dresser', 'storage', 1.1, 1], ['ring_light', 'look', 1.0, 1], ['rug', 'look', 1.0, 1], ['wall_tv', 'screen', 0.95, 1], ['armchair', 'comfort', 0.85, 1],
      ['set:study', 'comfort', 0.9, 1], ['wall_art', 'look', 0.8, 2], ['mirror', 'look', 0.7, 1], ['floor_lamp', 'look', 0.7, 2], ['plant_fig', 'look', 0.7, 1], ['plant_snake', 'look', 0.6, 1], ['bookshelf', 'storage', 0.7, 1], ['sideboard', 'storage', 0.7, 1], ['bench', 'comfort', 0.6, 1], ['wall_shelf', 'storage', 0.6, 2]],
    office: [['set:work', 'comfort', 1.2, 4], ['split_ac', 'comfort', 1.4, 2], ['wall_tv', 'screen', 1.2, 1], ['ring_light', 'look', 0.9, 4], ['whiteboard', 'storage', 0.9, 2], ['bookshelf', 'storage', 0.9, 3], ['file_cabinet', 'storage', 0.9, 3], ['sofa_2', 'comfort', 0.9, 2], ['coffee_table', 'look', 0.8, 1], ['meeting_table', 'comfort', 0.7, 1],
      ['plant_fig', 'look', 0.8, 4], ['plant_monstera', 'look', 0.8, 3], ['wall_art', 'look', 0.8, 4], ['armchair', 'comfort', 0.7, 2], ['sideboard', 'storage', 0.7, 1], ['rug', 'look', 0.6, 1], ['tower_ac', 'comfort', 0.5, 1]],
    cafe: [['set:cafe', 'comfort', 1.2, 8], ['split_ac', 'comfort', 1.5, 2], ['chandelier_small', 'look', 0.9, 3], ['wall_tv', 'screen', 0.8, 1], ['bar_counter', 'comfort', 0.8, 1], ['wall_art', 'look', 0.9, 5], ['plant_fig', 'look', 0.9, 4], ['plant_monstera', 'look', 0.8, 3], ['speaker', 'screen', 0.8, 2], ['sofa_2', 'comfort', 0.8, 2],
      ['bookshelf', 'storage', 0.7, 1], ['wall_shelf', 'storage', 0.8, 3], ['floor_lamp', 'look', 0.6, 2], ['mirror', 'look', 0.6, 1]],
    kitchen: [['kitchen', 'storage', 2.4, 1], ['fridge', 'storage', 2.2, 1], ['ring_light', 'look', 1.0, 1], ['wall_shelf', 'storage', 1.0, 4], ['ceiling_fan', 'comfort', 1.0, 1], ['sideboard', 'storage', 0.8, 1], ['split_ac', 'comfort', 0.7, 1], ['wall_tv:32', 'screen', 0.6, 1], ['plant_snake', 'look', 0.7, 2], ['wall_art', 'look', 0.6, 2], ['rug', 'look', 0.4, 1]],
    bath: [['toilet', 'comfort', 2.4, 1], ['basin', 'comfort', 2.2, 1], ['shower', 'comfort', 1.8, 1], ['mirror', 'look', 1.4, 1], ['wall_shelf', 'storage', 1.0, 2], ['ring_light', 'look', 0.8, 1], ['plant_snake', 'look', 0.7, 1], ['wall_art', 'look', 0.4, 1]],
    event: [['welcome_board', 'entrance', 1.3, 1], ['speaker_stack', 'show', 1.1, 2], ['backdrop_flowers', 'flowers', 1.0, 1], ['photo_booth', 'flowers', 0.9, 1], ['led_wall', 'show', 1.0, 1], ['dj_console', 'show', 0.9, 1], ['dance_floor', 'show', 0.8, 1], ['gate_floral', 'entrance', 1.0, 1], ['moving_head', 'show', 0.9, 4], ['flower_stand', 'flowers', 1.0, 6],
      ['aisle_pillar', 'entrance', 0.9, 6], ['urli', 'flowers', 0.9, 4], ['cake_table', 'seating', 0.8, 1], ['buffet_stall', 'seating', 0.9, 2], ['chaat_counter', 'seating', 0.8, 2], ['bar_counter', 'seating', 0.6, 1], ['sofa_wedding_wing', 'seating', 0.6, 1], ['lanterns', 'flowers', 0.8, 4], ['samai', 'flowers', 0.6, 2]]
  };
  const PART_GROUP = { chairs: 'seating', tables: 'seating', stage: 'stage', decor: 'flowers', lighting: 'show', walkway: 'entrance', flooring: 'finish' };
  const NEW_WHY = {
    split_ac: 'Cool in summer', tower_ac: 'Cool in summer', ceiling_fan: 'Fresh air at a low cost', rug: 'Makes the room feel warm', ring_light: 'Better light in the evening', chandelier_small: 'Better light in the evening', floor_lamp: 'Soft light in a corner', bookshelf: 'Space for books and small things', sideboard: 'Closed storage', console_table: 'A place for keys and flowers',
    wardrobe: 'More space for clothes', dresser: 'A place to get ready', nightstand: 'For a lamp and your phone', wall_tv: 'Something to watch', tv_unit: 'Something to watch', mirror: 'Makes the room look bigger', wall_art: 'Colour for an empty wall', wall_shelf: 'Storage without using the floor', whiteboard: 'For ideas and plans', file_cabinet: 'For papers', armchair: 'One more seat',
    welcome_board: 'Guests know they are in the right place', speaker_stack: 'Everybody can hear', led_wall: 'Everybody can see', dj_console: 'Music for the evening', dance_floor: 'A place to dance', gate_floral: 'A grand welcome', photo_booth: 'Guests take photos home', backdrop_flowers: 'A place for photos', moving_head: 'Light effects on the stage', buffet_stall: 'Shorter lines for food', chaat_counter: 'Fresh food in front of the guests', bar_counter: 'Drinks for the guests', cake_table: 'For the cake'
  };
  const SETS = {
    dining: { name: 'Dining table with 4 chairs', main: 'dining_table:4', chair: 'dining_chair', sides: 2, why: 'A place to eat together' },
    study: { name: 'Study table with a chair', main: 'study_table', chair: 'dining_chair', front: true, wall: true, why: 'A place to work or study' },
    work: { name: 'Desk with an office chair', main: 'workstation', chair: 'office_chair', back: 0.8, why: 'One more person can work' },
    cafe: { name: 'Cafe table with 2 chairs', main: 'cafe_table', chair: 'crossback_chair', sides: 1, why: '2 more guests can sit' }
  };

  // ------------------------------------------------------------------ helpers
  const copy = v => JSON.parse(JSON.stringify(v)), optionOf = (t, o) => { const d = Furniture.ITEMS[t]; return Furniture.optionOf(d, o) || (d.options || [])[0] || null; };
  const sample = (t, o) => { const op = optionOf(t, o); return op && op.price !== undefined ? op.price : Furniture.ITEMS[t].price; };
  const kindName = t => Furniture.ITEMS[t].name;
  // The places are worked out for the design in sceneState, so a trial stands there for a moment.
  // They must not depend on where the user is looking from: the same question has one answer.
  function within(state, fn) {
    const kept = [sceneState, camera, controls], { width, length } = state.room;
    [sceneState, camera, controls] = [state, { position: { x: width * 0.55, y: 5, z: length * 0.6 } }, { target: { x: 0, y: 0, z: 0 } }];
    try { return fn(); } finally { [sceneState, camera, controls] = kept; }
  }
  const seatsIn = state => state.items.reduce((n, it) => n + (it.t === 'file' ? 0 : seatsOf(it)), 0) + (state.roomType === 'hall' ? state.tables.count * state.chairs.countPerTable : 0);
  const useOf = (state, wants) => (state.roomType === 'hall' ? 'event' : MISSING[state.roomType] ? state.roomType : wants.use || (state.items.some(it => /^bed_/.test(it.t)) ? 'bedroom' : state.room.width * state.room.length > 120 ? 'event' : 'living'));

  // How much of the floor is taken; people still have to walk
  const taken = state => within(state, () => state.items.filter(it => it.t !== 'file' && layer(it) === 'floor').reduce((sum, it) => { const f = footprint(it); return sum + f.w * f.d; }, 0) / floorArea(state));
  const crowded = (state, before) => { const now = taken(state); return now > 0.46 && now > before + 0.001; };

  // ----------------------------------------------------------------- one search
  // Everything a search needs to know. The items as they were stay in `was`, so an item
  // that is changed twice still starts from its own place.
  function begin(state, wants, locks) {
    learn(state);
    stuck = within(copy(state), () => ({ blocked: blocked(sceneState), cut: cutOff(sceneState) }));
    const st = copy(state), clashes = new Map(within(st, () => st.items.map(it => [it.id, it.t === 'file' ? null : clashOf(it)])));
    return {
      st, wants, locks, use: useOf(state, wants), hall: state.roomType === 'hall', was: new Map(state.items.map(it => [it.id, copy(it)])), clashes, cost: priceScene(st).totalUSD, start: priceScene(state).totalUSD,
      moved: new Map(), log: new Map(), banned: new Set(), slotQ: {}, seats: seatsIn(state), taken: taken(state), linked: typeof designHome !== 'undefined' && !!designHome
    };
  }
  const care = (ctx, group) => (!(ctx.wants.matters || []).length ? 1 : ctx.wants.matters.includes(group) ? 2.1 : 0.75);
  const suits = (ctx, t) => (!ctx.wants.style ? 1 : FITS[ctx.wants.style].test(t) ? 1.35 : 0.8);
  // Worth of having this kind, in the money of the usual one. Each further rupee adds a little less.
  // Better material counts for a bit less than a bigger or better kind of the same price.
  const times = g => (GRADES[g] ? 1 + (GRADES[g].times - 1) * 0.85 : 1);
  function worth(ctx, role, t, o, g) {
    const r = ROLES[role], usual = r ? sample(r.base) : sample(t, o);
    return (r ? r.weight : 0.55) * care(ctx, r ? r.group : groupOf(ctx, t)) * usual * Math.log(1 + sample(t, o) * times(g) / usual) * suits(ctx, t);
  }
  const groupOf = (ctx, t) => (ROLES[ROLE_OF[t]] || {}).group || ((MISSING[ctx.use] || []).find(([what]) => what.split(':')[0] === t) || [])[1] || { Storage: 'storage', Lighting: 'look', Decor: 'look' }[Furniture.ITEMS[t].group] || (ctx.hall ? 'flowers' : 'comfort');
  // A TV is not chosen bigger than the room allows: 1.3 times its diagonal away from it
  function tooBigTV(ctx, t, o) {
    const inch = /^(tv_|wall_tv)/.test(t) && parseFloat((optionOf(t, o) || {}).id);
    return !!inch && inch * 0.0254 * 1.3 > Math.min(ctx.st.room.width, ctx.st.room.length) - 1;
  }

  // A small room wants plain doors, windows and lamps; carved doors and round beds are a matter of taste
  function tooGrand(ctx, t) {
    if (['bath', 'kitchen'].includes(ctx.use) && /chandelier|carved|bay|door_double/.test(t)) return true;
    return /door_carved|bed_round|bed_poster/.test(t) && !['royal', 'classic'].includes(ctx.wants.style);
  }

  const label = (t, o) => { const d = Furniture.ITEMS[t], op = optionOf(t, o); return d.options && d.options.length > 1 && op && !/^(standard|with curtains)$/i.test(op.label) ? `${d.name}, ${op.label}` : d.name; };
  function changeText(n, from, to) {
    const many = n > 1 ? `${n} × ` : '', same = from.t === to.t && optionOf2(from) === optionOf2(to), plain = 'Standard', q = it => (gradeOf(it) || { label: plain }).label;
    if (same) return `${many}${kindName(to.t)}: ${q(to)} quality instead of ${q(from).toLowerCase()}`;
    if (q(to) !== plain && q(to) !== q(from)) return `${changeText(n, from, { ...to, g: from.g })}, ${q(to)} quality`;
    if (from.t === to.t) return `${many}${kindName(to.t)}: ${optionOf(to.t, to.o).label} instead of ${optionOf(from.t, from.o).label}`;
    return `${many}${label(to.t, to.o)} instead of ${inText(kindName(from.t))}`;
  }

  // ------------------------------------------------------------- a place of its own
  // Every thing as a box with a height, on the floor, on a wall or under the ceiling. In front of a
  // wall item some room is kept: a door must open, and nobody hangs a picture behind a cupboard.
  const FRONT = it => (/^door/.test(it.t) ? DOOR_ROOM : /^window/.test(it.t) ? (it.y < 0.1 ? 0.6 : 0.25) : 0.4);
  // Models that are wider than their catalogue size, measured from the models: leaves, crystals, brackets
  const WIDER = { plant_monstera: [0.6, 0.6, 0.07, 0], plant_fig: [0.13, 0.13, 0, 0], plant_snake: [0.18, 0.18, 0, 0], chandelier_small: [0.65, 0.65, 0, 0], wall_shelf: [0, 0, 0, 0.12], ring_light: [0, 0, 0.05, 0] };
  function boxOf(st, it) {
    if (it.t === 'file' || it.len || layer(it) === 'rug' && !isDance(it)) return null;
    const def = itemDef(it), [w, d, h] = def.size, [ew, ed, eh, under] = WIDER[it.t] || [0, 0, 0, 0];
    if (def.mount === 'wall') {
      const wall = roomWalls().find(o => o.id === it.wall);
      if (!wall) return null;
      const deep = Math.max(d, 0.04), box = far => { const [x, z] = wallPoint(wall, it.u, far / 2), flat = 'ns'.includes(wall.face); return { x, z, w: flat ? w : far, d: flat ? far : w }; };
      return { kind: 'wall', y0: it.y - under, y1: it.y + h, ...box(deep), front: box(Math.max(deep, FRONT(it))) };
    }
    const f = footprint(it), up = def.mount === 'ceiling', H = st.room.height;
    return { kind: up ? 'ceiling' : 'floor', x: it.x, z: it.z, w: f.w + ew, d: f.d + ed, y0: up ? H - h - eh : 0, y1: up ? H : h + eh };
  }
  // How far two boxes are inside each other, in metres; 0 or less: apart
  function depth(a, b) {
    if (Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) < 0.01) return -1;
    const p = a.kind === 'wall' && b.kind !== 'wall' ? a.front : a, q = b.kind === 'wall' && a.kind !== 'wall' ? b.front : b;
    return Math.min((p.w + q.w) / 2 - Math.abs(p.x - q.x), (p.d + q.d) / 2 - Math.abs(p.z - q.z));
  }
  const GAP = 0.05; // at least this much air between two things
  // Between the coffee table and the dining table or its chairs somebody walks
  const eats = it => ROLE_OF[it.t] === 'dining' || (isChair(it.t) && !/^pouf/.test(it.t)), gapOf = (a, b) => ((/^coffee/.test(a.t) && eats(b)) || (/^coffee/.test(b.t) && eats(a)) ? 0.35 : GAP);
  let known = new Map(); // what already stood inside each other in the user's own design, and how far
  const pairKey = (a, b) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);
  // The boxes of all the others, worked out once for a whole search
  const around = (st, it) => st.items.filter(o => o.id !== it.id).map(o => [o, boxOf(st, o)]).filter(([, box]) => box);
  function clashesWith(st, it, others = around(st, it)) {
    const mine = boxOf(st, it);
    return !mine ? [] : others.filter(([o, box]) => { const deep = depth(mine, box); const gap = gapOf(it, o); return deep > -gap && deep > (known.has(pairKey(it, o)) ? known.get(pairKey(it, o)) + 0.02 : -gap);}).map(([o]) => o);
  }
  const alone = (st, it, others) => !clashesWith(st, it, others).length;
  const learn = st => { known = new Map(); within(st, () => st.items.forEach((a, i) => { const p = boxOf(st, a); if (p) st.items.slice(i + 1).forEach(b => { const q = boxOf(st, b), deep = q ? depth(p, q) : -1; if (deep > -gapOf(a, b)) known.set(pairKey(a, b), deep); }); })); };

  // ------------------------------------------------------------- can the room be used?
  // Doors and cupboards must open. Each entry: whose room, who stands in it, and how far
  function blocked(st) {
    const out = new Map(), solid = st.items.filter(inWay).map(o => [o, { x: o.x, z: o.z, ...footprint(o) }]), walls = wallObstacles(), { width: W, length: L } = st.room;
    if (st.roomType === 'hall') return out;
    st.items.forEach(it => {
      const use = useBox(it), into = b => Math.min((use.w + b.w) / 2 - Math.abs(use.x - b.x), (use.d + b.d) / 2 - Math.abs(use.z - b.z));
      if (!use) return;
      solid.forEach(([o, box]) => { const deep = o.id === it.id ? 0 : into(box); if (deep > 0.03) out.set(`${it.id}|${o.id}`, deep); });
      if (/^door/.test(it.t)) return;
      const deep = Math.max(Math.abs(use.x) + use.w / 2 - W / 2, Math.abs(use.z) + use.d / 2 - L / 2, ...walls.map(into));
      if (deep > 0.03) out.set(`${it.id}|wall`, deep);
    });
    return out;
  }
  // What nobody can walk to from the door: the floor is laid out in squares, and a person 50 cm wide goes everywhere they can
  function cutOff(st) {
    const out = new Set(), { width: W, length: L } = st.room, body = 0.25;
    if (st.roomType === 'hall') return out;
    const step = Math.max(0.1, Math.max(W, L) / 100), nx = Math.ceil(W / step), nz = Math.ceil(L / step), grid = new Uint8Array(nx * nz).fill(1), at = (i, j) => [(i + 0.5) * step - W / 2, (j + 0.5) * step - L / 2];
    const range = (mid, half, n, all) => [Math.max(0, Math.ceil((mid - half + all / 2) / step - 0.5)), Math.min(n - 1, Math.floor((mid + half + all / 2) / step - 0.5))];
    const cells = (b, more) => { const [i0, i1] = range(b.x, b.w / 2 + more, nx, W), [j0, j1] = range(b.z, b.d / 2 + more, nz, L), list = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) list.push(j * nx + i); return list; };
    cells({ x: 0, z: 0, w: W, d: L }, -body).forEach(k => { grid[k] = 0; });
    const solid = st.items.filter(inWay).map(o => [o, { x: o.x, z: o.z, ...footprint(o) }]);
    [...solid.filter(([o]) => !isChair(o.t)).map(([, b]) => b), ...wallObstacles()].forEach(b => cells(b, body - 0.01).forEach(k => { grid[k] = 1; })); // a chair is moved by hand
    const spread = from => { const todo = from.filter(k => !grid[k]); let n = todo.length; todo.forEach(k => { grid[k] = 2; }); while (todo.length) { const k = todo.pop(), i = k % nx; for (const m of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < grid.length && !grid[m]) { grid[m] = 2; n++; todo.push(m); } } return n; };
    const doors = st.items.filter(o => /^door/.test(o.t)).map(useBox).filter(Boolean);
    if (doors.length) { if (!spread(cells(doors[0], 0))) out.add('door'); doors.slice(1).forEach((d, i) => { if (!cells(d, 0).some(k => grid[k] === 2)) out.add(`door ${i}`); }); }
    else { const k = grid.findIndex((v, n) => !v && Math.abs(at(n % nx, 0)[0]) < 1); if (k >= 0) spread([k]); }
    solid.forEach(([o, b]) => {
      const { family } = itemDef(o), use = useBox(o);
      if (!use && !/^(bed|sofa|table|chair|tv)$/.test(family || '')) return;
      let spots = [use ? cells(use, 0) : cells(b, body + 0.2)];
      if (family === 'bed') { // into a bed from the side, not over its foot end
        const [w, d] = itemDef(o).size, a = o.r * Math.PI / 180, sideways = Math.abs(Math.sin(a)) > 0.7;
        spots = [-1, 1].map(s => cells({ x: o.x + s * Math.cos(a) * (w / 2 + 0.3), z: o.z - s * Math.sin(a) * (w / 2 + 0.3), w: sideways ? d * 0.6 : 0.3, d: sideways ? 0.3 : d * 0.6 }, 0));
      }
      if (!spots.some(list => list.some(k => grid[k] === 2))) out.add(o.id);
    });
    return out;
  }
  let stuck = { blocked: new Map(), cut: new Set() }; // what could not be used in the user's own design either
  const worse = (list, had) => [...list].some(([k, deep]) => deep > (had.get(k) || 0) + 0.03);
  const usable = st => !worse(blocked(st), stuck.blocked) && ![...cutOff(st)].some(id => !stuck.cut.has(id));
  // For one item in a search: does it stand in the way, or has it no room itself?
  function opens(st, it, others) {
    if (st.roomType === 'hall') return true;
    const list = others.map(([o]) => o).filter(o => o.t !== 'file'), mine = useBox(it), me = { x: it.x, z: it.z, ...footprint(it) };
    if (inWay(it) && list.some(o => { const use = useBox(o); return use && overlaps(use, me); })) return false;
    if (!mine) return true;
    const { width: W, length: L } = st.room;
    return Math.abs(mine.x) + mine.w / 2 <= W / 2 + 0.03 && Math.abs(mine.z) + mine.d / 2 <= L / 2 + 0.03 && !wallObstacles().some(o => overlaps(mine, o)) && !list.some(o => inWay(o) && overlaps(mine, { x: o.x, z: o.z, ...footprint(o) }));
  }

  const free = (st, it, others = around(st, it)) => alone(st, it, others) && opens(st, it, others) && !clashOf(it, []) && !(st.roomType === 'hall' && layer(it) === 'floor' && holderOf(it));
  const watching = it => ['tv', 'walltv', 'sofa'].includes(ROLE_OF[it.t]);

  // The TV goes where the sofa looks, and the sofa where it sees the TV
  function wallsFor(st, it) {
    const c = camera.position, role = ROLE_OF[it.t], other = role === 'sofa' ? st.items.find(o => ['tv', 'walltv'].includes(ROLE_OF[o.t])) : ['tv', 'walltv'].includes(role) ? st.items.find(o => ROLE_OF[o.t] === 'sofa') : null;
    const from = other && (other.wall ? WALL_TURN[(roomWalls().find(w => w.id === other.wall) || {}).face] : other.r), faces = w => other && ((WALL_TURN[w.face] - from) % 360 + 360) % 360 === 180;
    return roomWalls().sort((a, b) => !!faces(b) - !!faces(a) || nearSide(a.face, c) - nearSide(b.face, c));
  }
  function atWall(st, it, corner) {
    const [w, d] = itemDef(it).size, lines = watching(it) ? [] : sightLines(st), others = around(st, it);
    for (const wall of wallsFor(st, it)) {
      const mid = (wall.from + wall.to) / 2, edge = (wall.to - wall.from) / 2 - w / 2 - 0.05;
      for (let k = 0; k <= edge; k += 0.1) for (const u of [mid + (corner ? edge - k : k), mid - (corner ? edge - k : k)]) {
        const [x, z] = wallPoint(wall, u, d / 2 + 0.05 + (WIDER[it.t] || [0, 0])[1] / 2), spot = { x: +x.toFixed(2), z: +z.toFixed(2), r: (WALL_TURN[wall.face] + 360) % 360 };
        if (free(st, { ...it, ...spot }, others) && !lines.some(l => inSight(l, spot.x, spot.z, 0.5))) return spot;
      }
    }
    return null;
  }
  function onWall(st, it) {
    const w = itemDef(it).size[0], others = around(st, it);
    for (const wall of wallsFor(st, it)) {
      const mid = (wall.from + wall.to) / 2, edge = (wall.to - wall.from) / 2 - w / 2 - 0.05;
      for (let k = 0; k <= edge; k += 0.1) for (const u of [mid + k, mid - k]) { const t = { ...it, wall: wall.id, u: +u.toFixed(2) }; if (alone(st, t, others) && !clashOf(t, [])) return { wall: t.wall, u: t.u }; }
    }
    return null;
  }
  function onFloor(st, it, near = [0, 0]) {
    const { width: W, length: L } = st.room, lines = sightLines(st), others = around(st, it), all = [];
    for (let x = -W / 2 + 0.3; x < W / 2; x += 0.25) for (let z = -L / 2 + 0.3; z < L / 2; z += 0.25) all.push([Math.hypot(x - near[0], z - near[1]), +x.toFixed(2), +z.toFixed(2)]);
    for (const [, x, z] of all.sort((a, b) => a[0] - b[0])) {
      const t = { ...it, x, z }, kept = keepInside({ ...t });
      if (Math.hypot(kept.x - x, kept.z - z) < 0.001 && free(st, t, others) && (itemDef(it).size[2] < 0.6 || !lines.some(l => inSight(l, x, z, 0.4)))) return { x, z };
    }
    return null;
  }

  // Tries a changed item where the old one stood, then along its wall, then with small things moved out of its way
  // People dance on it, so nothing may stand there; to the page it is only a flat thing like a rug
  const isDance = it => it.t === 'dance_floor', standing = (st, it) => [...st.items.filter(o => o.id !== it.id && o.t !== 'file' && (layer(o) === 'floor' || isDance(o))).map(o => ({ x: o.x, z: o.z, ...footprint(o) })), ...hallObstacles(), ...wallObstacles()];
  const danceClear = (st, it) => { const me = { x: it.x, z: it.z, ...footprint(it) }; return !standing(st, it).some(o => overlaps(me, o)); };
  const SMALL = /^(plant|side_table|floor_lamp|pouf|nightstand)/;
  function fitIn(ctx, st, it) {
    const ok = () => { const c = clashOf(it); return (!c || c === ctx.clashes.get(it.id)) && alone(st, it) && !worse(blocked(st), stuck.blocked) && (!isDance(it) || danceClear(st, it)); };
    if (ok()) return true;
    const at = { x: it.x, z: it.z, u: it.u };
    if (ROLES[ROLE_OF[it.t]] && ROLES[ROLE_OF[it.t]].slide) {
      for (let k = 1; k <= 8; k++) for (const by of [k * 0.12, -k * 0.12]) {
        if (it.wall) it.u = +(at.u + by).toFixed(3); else { const a = it.r * Math.PI / 180; it.x = +(at.x + Math.cos(a) * by).toFixed(3); it.z = +(at.z - Math.sin(a) * by).toFixed(3); }
        keepInside(it);
        if (ok()) return true;
      }
    }
    Object.assign(it, it.wall ? { u: at.u } : { x: at.x, z: at.z });
    const hit = o => clashOf(it, [o]) || clashesWith({ ...st, items: [it, o] }, it).length, small = st.items.filter(o => o.id !== it.id && (SMALL.test(o.t) || (!ctx.was.has(o.id) && !isChair(o.t) && itemDef(o).family !== 'table')) && !o.locked && hit(o)); // small things, and what was only just added, make room
    if (!small.length || st.items.some(o => o.id !== it.id && !small.includes(o) && clashesWith({ ...st, items: [it, o] }, it).length)) return false;
    return small.every(o => { const spot = layer(o) === 'wall' ? onWall(st, o) : layer(o) !== 'floor' ? null : atWall(st, o, true) || (o.t === 'pouf' ? onFloor(st, o) : null); return !!spot && !!Object.assign(o, spot); }) && ok();
  }

  // At an event things have their side: the show by the stage, the welcome by the entrance, food along
  // the walls. Looks through the whole floor with plain rectangles, which is quick in a big hall.
  const PLACES = { stage: /^(led_wall|speaker|dj_|dance_floor|moving_head|lanterns|samai|urli|sofa_wedding)/, door: /^(welcome|gate_|photo_booth|flower_stand|aisle_pillar)/, side: /^(buffet|chaat|bar_|cake|backdrop)/ };
  function quickSpot(st, it) {
    const { width: W, length: L } = st.room;
    if (!isDance(it) && (W * L < 120 || layer(it) !== 'floor' || isChair(it.t))) return false;
    const place = Object.keys(PLACES).find(k => PLACES[k].test(it.t)), boxes = standing(st, it);
    if (!place && st.roomType !== 'hall') return false;
    const spots = [], others = around(st, it);
    (place === 'side' ? [90, 270] : [0]).forEach(r => {
      const f = footprint({ ...it, r }), hw = W / 2 - f.w / 2 - 0.1, hl = L / 2 - f.d / 2 - 0.1;
      for (let x = -hw; x <= hw; x += 0.4) for (let z = -hl; z <= hl; z += 0.4) {
        if (z > L / 2 - 2 - f.d / 2 && Math.abs(x) < 1.6 + f.w / 2 && place !== 'door') continue; // people come in here
        const d = place === 'stage' ? (z + L / 2) + Math.abs(x) * 0.25 : place === 'door' ? (L / 2 - z) + Math.abs(x) * 0.3 : place === 'side' ? (r === 90 ? x + W / 2 : W / 2 - x) * 2 + Math.abs(z) * 0.3 : Math.min(W / 2 - Math.abs(x), L / 2 - Math.abs(z));
        spots.push({ d, x: +x.toFixed(2), z: +z.toFixed(2), r, w: f.w + 0.1, deep: f.d + 0.1 });
      }
    });
    const best = spots.sort((a, b) => a.d - b.d).find(({ x, z, r, w, deep }) => !boxes.some(b => Math.abs(x - b.x) < (w + b.w) / 2 && Math.abs(z - b.z) < (deep + b.d) / 2) && free(st, { ...it, x, z, r }, others));
    return !!best && !!Object.assign(it, { x: best.x, z: best.z, r: best.r });
  }

  // What stands before a door or a cupboard in the user's own design gets a better place, as near as there is one
  function tidy(ctx) {
    const st = ctx.st;
    if (ctx.hall) return;
    within(st, () => {
      for (let round = 0; round < 4; round++) {
        const wrong = blocked(st), n = wrong.size, away = cutOff(st).size;
        if (!n) return;
        const tried = new Set(), better = [...wrong.keys()].some(key => key.split('|').reverse().some(id => {
          const it = st.items.find(o => o.id === id), owner = st.items.find(o => o.id === key.split('|')[0]);
          if (!it || it.wall || it.locked || tried.has(id) || isChair(it.t) || itemDef(it).family === 'table') return false; // a table stays with its chairs
          tried.add(id);
          const old = { x: it.x, z: it.z, r: it.r }, [w, d] = itemDef(it).size, others = around(st, it), lines = watching(it) ? [] : sightLines(st), spots = [];
          roomWalls().forEach(wall => {
            const turn = (WALL_TURN[wall.face] + 360) % 360;
            if (watching(it) && turn !== (old.r + 360) % 360) return;
            for (let u = wall.from + w / 2 + 0.02; u <= wall.to - w / 2 - 0.02; u += 0.05) { const [x, z] = wallPoint(wall, u, d / 2 + 0.02); spots.push({ far: Math.hypot(x - old.x, z - old.z) + (turn === (old.r + 360) % 360 ? 0 : 1), x: +x.toFixed(2), z: +z.toFixed(2), r: turn }); }
          });
          return spots.sort((a, b) => a.far - b.far).some(({ x, z, r }) => {
            if (!free(st, { ...it, x, z, r }, others) || lines.some(l => inSight(l, x, z, 0.5))) return false;
            Object.assign(it, { x, z, r });
            if (blocked(st).size < n && cutOff(st).size <= away) { ctx.moved.set(id, /^door/.test(owner.t) ? 'So the door opens fully' : `So there is room to open and use the ${inText(kindName(owner.t))}`); return true; }
            Object.assign(it, old);
            return false;
          });
        }));
        if (!better) return;
      }
    });
    if (ctx.moved.size) { learn(st); stuck = within(st, () => ({ blocked: blocked(st), cut: cutOff(st) })); }
  }

  function put(st, type, option) {
    const like = st.items.find(o => o.t === type && o.c !== undefined), it = makeItem(type, { ...(option ? { o: option } : {}), ...(like ? { c: like.c, ...(like.b !== undefined ? { b: like.b } : {}) } : {}) }); // a second one looks like the first
    if (it.t === 'rug') { // under what stands in the middle
      const mid = st.items.find(o => /^(coffee|bed_|sofa)/.test(o.t));
      if (mid) Object.assign(it, { x: mid.x, z: mid.z, r: mid.r || 0 });
      keepInside(it);
    } else if (itemDef(it).mount === 'ceiling') { // spread over the room, not side by side
      const { width: W, length: L } = st.room, up = st.items.filter(o => o.t !== 'file' && itemDef(o).mount === 'ceiling'), far = (x, z) => Math.min(9, ...up.map(o => Math.hypot(o.x - x, o.z - z))) - Math.hypot(x / W, z / L) * 0.4;
      let best = null;
      for (const fx of [0, -0.13, 0.13, -0.25, 0.25, -0.36, 0.36]) for (const fz of [0, -0.14, 0.14, -0.27, 0.27, -0.38, 0.38]) { const t = keepInside({ ...it, x: +(W * fx).toFixed(2), z: +(L * fz).toFixed(2) }), d = far(t.x, t.z); if ((!best || d > best.d) && !clashOf(t) && alone(st, t)) best = { d, x: t.x, z: t.z }; }
      if (!best) return null;
      Object.assign(it, { x: best.x, z: best.z });
    } else if (!quickSpot(st, it)) {
      if (isDance(it) || st.roomType === 'hall') return null;
      const sofa = /^coffee/.test(it.t) && st.items.find(o => ROLE_OF[o.t] === 'sofa'), a = sofa ? sofa.r * Math.PI / 180 : 0, far = sofa ? itemDef(sofa).size[1] / 2 + itemDef(it).size[1] / 2 + 0.4 : 0;
      if (sofa) it.r = sofa.r; // in front of the sofa, an arm's length away
      const spot = layer(it) === 'wall' ? onWall(st, it) : /^(meeting|conference|coffee)/.test(it.t) ? onFloor(st, it, sofa ? [sofa.x + Math.sin(a) * far, sofa.z + Math.cos(a) * far] : [0, 0]) : atWall(st, it, /^(plant|floor_lamp|speaker|nightstand)/.test(it.t));
      if (!spot) return null; // the room is full enough
      Object.assign(it, spot);
    }
    if (clashOf(it) || !alone(st, it)) return null;
    st.items.push(it);
    return it;
  }

  // From each sofa to the TV it looks at
  const middle = (st, it) => { if (!it.wall) return [it.x, it.z]; const wall = roomWalls().find(w => w.id === it.wall); return wall ? wallPoint(wall, it.u, 0) : [0, 0]; };
  function sightLines(st) {
    const tvs = st.items.filter(o => ['tv', 'walltv'].includes(ROLE_OF[o.t])), sofas = st.items.filter(o => ROLE_OF[o.t] === 'sofa');
    return tvs.flatMap(tv => sofas.map(s => [middle(st, tv), [s.x, s.z]]));
  }
  function inSight([[ax, az], [bx, bz]], x, z, room) {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(x - ax - t * dx, z - az - t * dz) < room;
  }

  // A table with its chairs, all in free places
  function putSet(st, id) {
    const s = SETS[id], [type, option] = s.main.split(':'), { width: W, length: L } = st.room, main = makeItem(type, option ? { o: option } : {}), [w, d] = itemDef(main).size, away = d / 2 + Furniture.ITEMS[s.chair].size[1] / 2 + 0.07, chairs = []; // the chairs stand before the table, not under it
    if (s.sides) for (let k = 0; k < s.sides; k++) { const x = (k - (s.sides - 1) / 2) * Math.min(0.9, w / s.sides); chairs.push([x, -away, 0], [x, away, 180]); }
    if (s.front) chairs.push([0, away, 180]);
    if (s.back) chairs.push([0, -Math.max(s.back, away), 0]);
    const others = around(st, main), tryAt = (x, z, r, air = 0) => {
      const a = r * Math.PI / 180, all = [{ ...main, x, z, r }], turn = (cx, cz) => [x + cx * Math.cos(a) + cz * Math.sin(a), z - cx * Math.sin(a) + cz * Math.cos(a)];
      if (!free(st, all[0], others) || JSON.stringify(keepInside({ ...all[0] })) !== JSON.stringify(all[0])) return false;
      for (const [cx, cz, cr] of chairs) {
        const [px, pz] = turn(cx, cz), c = makeItem(s.chair, { x: +px.toFixed(2), z: +pz.toFixed(2), r: (r + cr) % 360 }), kept = keepInside({ ...c });
        if (Math.hypot(kept.x - c.x, kept.z - c.z) > 0.03 || !free(st, c, [...others, ...all.map(o => [o, boxOf(st, o)])])) return false;
        all.push(c);
      }
      if (air && all.some(p => { const box = boxOf(st, p); return others.some(([o, b]) => b.kind === 'floor' && !SMALL.test(o.t) && depth(box, b) > -air); })) return false;
      st.items.push(...all);
      return true;
    };
    if (s.wall) return wallsFor(st, main).some(wall => {
      const mid = (wall.from + wall.to) / 2, edge = (wall.to - wall.from) / 2 - w / 2 - 0.05;
      for (let k = edge; k >= 0; k -= 0.15) for (const u of [mid + k, mid - k]) { const [x, z] = wallPoint(wall, u, d / 2 + 0.05); if (tryAt(+x.toFixed(2), +z.toFixed(2), (WALL_TURN[wall.face] + 360) % 360)) return true; }
      return false;
    });
    // Not between the sofa and the TV, not on the rug in front of the sofa, and rather at the side of the room
    const step = 0.2, lines = sightLines(st), rugs = st.items.filter(o => o.t === 'rug').map(o => ({ x: o.x, z: o.z, ...footprint(o) })), spots = [], half = Math.min(w, d) / 2 + 0.35;
    for (const r of [0, 90]) for (let z = -L / 2 + 0.6; z <= L / 2 - 0.6; z += step) for (let x = -W / 2 + 0.6; x <= W / 2 - 0.6; x += step) if (!lines.some(l => inSight(l, x, z, half))) spots.push([x, z, r, Math.min(W / 2 - Math.abs(x), L / 2 - Math.abs(z)) + (rugs.some(o => overlaps({ x, z, w: w + 0.9, d: d + 0.9 }, o)) ? 4 : 0)]);
    spots.sort((a, b) => a[3] - b[3]);
    return [0.45, 0.2].some(air => spots.some(([x, z, r]) => tryAt(+x.toFixed(2), +z.toFixed(2), r, air))); // room to walk around it
  }

  // ------------------------------------------------------------------- moves
  // Every single change that is possible now: { key, usd, gain, seats, run(state) -> done?, note() }
  function moves(ctx) {
    const { st, locks, wants } = ctx, out = [], base = ctx.st;
    const groups = new Map();
    st.items.forEach(it => {
      const role = it.t !== 'file' && (ROLE_OF[it.t] || (gradeable(it.t) ? it.t : null));
      if (!role || it.locked || locks[Furniture.ITEMS[it.t].group] || (ctx.linked && it.wall && ['window', 'door'].includes(role))) return;
      if (role === 'armchair' && it.t === 'recliner_sofa' && it.o && it.o !== 'one') return;
      const first = ctx.was.get(it.id), key = `${role}|${first ? `${first.t}|${first.o || ''}|${first.b || ''}|${first.g || 1}|${first.dims || first.size ? first.id : ''}` : `new${it.t}|${it.o || ''}|${it.g || 1}`}|${['sofa', 'bed', 'tv', 'walltv', 'dining', 'meeting', 'mandap', 'gate', 'backdrop'].includes(role) ? it.id : ''}`;
      if (!groups.has(key)) groups.set(key, { role, its: [] });
      groups.get(key).its.push(it);
    });
    groups.forEach(({ role, its }, key) => {
      const now = its[0], n = its.length, have = worth(ctx, role, now.t, now.o, now.g), pays = itemPrice(now), sits = seatsOf(now);
      // The same thing in better, or plainer, material
      if (gradeable(now.t)) [(now.g || 1) + 1, (now.g || 1) - 1].filter(g => g === 1 || GRADES[g]).forEach(g => {
        const usd = (itemPrice({ ...now, g }) - pays) * n;
        out.push({ id: `${key}>grade${g}`, key, usd, gain: (worth(ctx, role, now.t, now.o, g) - have) * n, seats: 0, run: trial => { its.forEach(({ id }) => { const it = trial.items.find(x => x.id === id); if (g === 1) delete it.g; else it.g = g; }); return true; } });
      });
      if (!ROLES[role] || now.dims || now.size) return; // a size of the user's own stays
      ROLES[role].offers.forEach(([t, only]) => {
        if (isOff(t)) return;
        const d = Furniture.ITEMS[t], options = only ? [only] : (d.options || []).length ? d.options.filter(o => !/_open|^(off|plain|blind)$/.test(o.id)).map(o => o.id) : [undefined];
        options.forEach(o => {
          if (t === now.t && (optionOf(t, o) || {}).id === (optionOf(now.t, now.o) || {}).id) return;
          const id = `${key}>${t}:${o || ''}`;
          if (ctx.banned.has(id) || tooBigTV(ctx, t, o) || tooGrand(ctx, t)) return;
          if (role === 'dining') { const area = it => { const s = Furniture.sizeOf(it); return s[0] * s[1]; }; if (area({ t, o }) > area(now) * 1.15) return; } // its chairs stay where they are
          const brand = now.b && (d.brands || []).includes(now.b) ? now.b : undefined, usd = (itemPrice({ t, o, b: brand, g: now.g }) - pays) * n;
          out.push({
            id, key, usd, gain: (worth(ctx, role, t, o, now.g) - have) * n, seats: (seatsOf({ t, o }) - sits) * n,
            run: trial => its.every(({ id: itemId }) => {
              const at = trial.items.findIndex(x => x.id === itemId), from = copy(ctx.was.get(itemId) || trial.items[at]), it = copy(from), wasSize = [...itemDef(from).size];
              trial.items[at] = it;
              if (it.t !== t) Furniture.changeKind(it, t); else delete it.o;
              if (o) it.o = o;
              if (brand) it.b = brand;
              if (now.g) it.g = now.g; else delete it.g;
              ItemTools.settle(it, from, wasSize);
              return fitIn(ctx, trial, it);
            })
          });
        });
      });
    });
    // Other things with a simpler kind
    const twins = new Map();
    st.items.forEach(it => { const d = Furniture.ITEMS[it.t]; if (d && !ROLE_OF[it.t] && d.swap && !isOff(d.swap) && !it.locked && !it.dims && !locks[d.group]) twins.set(it.t, [...(twins.get(it.t) || []), it]); });
    twins.forEach((its, t) => { const to = Furniture.ITEMS[t].swap, usd = its.reduce((sum, it) => sum + itemPrice(to) - itemPrice(it), 0), ids = its.map(it => it.id); if (usd < 0 && !ctx.banned.has(`twin|${t}`)) out.push({ id: `twin|${t}`, key: `twin|${t}`, usd, gain: usd * 0.8, seats: (seatsOf({ t: to }) - seatsOf({ t })) * its.length, run: trial => trial.items.every(it => { if (!ids.includes(it.id)) return true; Furniture.changeKind(it, to); return fitIn(ctx, trial, it); }) }); });
    // Decoration that can go when the money is short
    const extras = new Map();
    st.items.forEach(it => { const d = Furniture.ITEMS[it.t]; if (d && d.extra && !it.locked && !locks[d.group]) extras.set(it.t, [...(extras.get(it.t) || []), it.id]); });
    extras.forEach((ids, t) => { const usd = itemPrice(t) * ids.length; if (usd > 0) out.push({ id: `out|${t}`, key: `out|${t}`, usd: -usd, gain: -usd * 0.9, seats: -(seatsOf({ t }) * ids.length), removes: true, run: trial => { trial.items = trial.items.filter(it => !ids.includes(it.id)); return true; } }); });

    // What was changed or left out to save money comes back first when there is money after all
    if (ctx.over) {
      const back = new Map(), here = new Map(st.items.map(it => [it.id, it]));
      ctx.was.forEach((was, id) => { const it = here.get(id); if (was.t === 'file' || (it && it.t === was.t && it.o === was.o && it.g === was.g)) return; const sig = [was.t, was.o, was.g, it && it.t, it && it.o, it && it.g].join('|'); back.set(sig, [...(back.get(sig) || []), [was, it]]); });
      back.forEach((pairs, sig) => {
        const usd = pairs.reduce((sum, [was, it]) => sum + itemPrice(was) - (it ? itemPrice(it) : 0), 0);
        if (usd <= 0 || ctx.banned.has(`back|${sig}`)) return;
        out.push({ id: `back|${sig}`, key: `back|${sig}`, usd, gain: usd * 0.95, seats: pairs.reduce((n, [was, it]) => n + seatsOf(was) - (it ? seatsOf(it) : 0), 0), run: trial => pairs.every(([was]) => {
          const at = trial.items.findIndex(x => x.id === was.id), it = copy(was), hit = () => { const c = clashOf(it); return c && c !== ctx.clashes.get(it.id); };
          if (at < 0) trial.items.push(it); else trial.items[at] = it;
          return !hit();
        }) });
      });
    }

    // Things the room does not have yet
    if (wants.add !== false) (MISSING[ctx.use] || []).flatMap(m => (/^(tv_unit|wall_tv)$/.test(m[0]) ? [m, [`${m[0]}:32`, ...m.slice(1)]] : [m])).forEach(([what, group, weight, most]) => { // a small TV when there is no money for the usual one
      const set = what.startsWith('set:') && SETS[what.slice(4)], [t, o] = (set ? set.main : what).split(':'), id = `new|${what}`;
      if (!Furniture.ITEMS[t] || isOff(t) || (set && isOff(set.chair)) || locks[Furniture.ITEMS[t].group] || ctx.banned.has(id)) return;
      if (what === 'set:cafe' && ctx.use === 'living' && (st.items.some(it => ROLE_OF[it.t] === 'dining') || !ctx.banned.has('new|set:dining'))) return; // the small table, only where the big one has no room
      const role = ROLE_OF[t], same = base.items.filter(it => it.t === t || (role && ROLE_OF[it.t] === role) || (role === 'walltv' && ROLE_OF[it.t] === 'tv') || (t === 'tower_ac' && it.t === 'split_ac')).length;
      const enough = wants.style === 'simple' && group === 'look' ? Math.ceil(most / 2) : t === 'split_ac' ? Math.max(1, Math.min(6, Math.round(floorArea(base) / 28))) : most;
      if (same >= enough) return;
      const usd = itemPrice({ t, o }) + (set ? itemPrice(set.chair) * (set.sides ? set.sides * 2 : 1) : 0);
      out.push({ id, key: id, usd, gain: usd * 0.69 * weight * care(ctx, group) * suits(ctx, t) * 0.8 ** same, seats: set ? (set.sides ? set.sides * 2 : 1) : seatsOf({ t, o }), adds: { what, t, o, set }, run: trial => (set ? putSet(trial, what.slice(4)) : !!put(trial, t, o)) });
    });

    // The parts of the hall, and the floor of a room
    const slots = budgetSlots({ ...st, items: [] }, locks), look = wants.style && HALL_FITS[wants.style], scale = Math.max(ctx.start, 1) * 0.022;
    slots.forEach((slot, i) => {
      const key = `part|${slot.cat}|${i}`, group = PART_GROUP[slot.cat] || 'look', now = ctx.slotQ[key] ?? slot.options[0].q;
      slot.options.forEach(o => {
        if (!o.apply || ctx.banned.has(`${key}>${o.note}`)) return;
        const trial = copy({ ...st, items: [] });
        o.apply(trial);
        const usd = priceScene(trial).totalUSD - ctx.partsCost, q = o.q + (look && look.test(o.note) ? 18 : 0);
        out.push({ id: `${key}>${o.note}`, key, usd, gain: slot.weight * care(ctx, group) * (q - now) / 100 * scale, seats: 0, removes: o.removes, part: { note: o.note, q, cat: slot.cat }, run: next => { o.apply(next); return true; } });
      });
    });
    return out;
  }

  // Makes one change when there is room for it
  function make(ctx, move, limit = Infinity) {
    const trial = copy(ctx.st), clear = st => st.items.filter(it => isDance(it) && danceClear(st, it)).length, before = within(trial, () => clear(trial)), at = new Map(ctx.st.items.map(it => [it.id, JSON.stringify(it)]));
    const done = within(trial, () => { ensureSpatialCoordinates(false); return move.run(trial) && clear(trial) >= before && trial.items.every(it => at.get(it.id) === JSON.stringify(it) || alone(trial, it)) && usable(trial); });
    if (!done || (move.usd > 0 && move.key.slice(0, 5) !== 'part|' && !ctx.hall && crowded(trial, ctx.taken))) { ctx.banned.add(move.id); return false; }
    const cost = priceScene(trial).totalUSD;
    if (cost > limit + 1e-6) { ctx.banned.add(move.id); return false; }
    if (move.part) ctx.slotQ[move.key] = move.part.q;
    if (move.adds || move.part || move.removes) {
      const old = ctx.log.get(move.key);
      ctx.log.set(move.key, { ...move, n: (old && move.adds ? old.n : 0) + 1, usd: (old ? old.usd : 0) + cost - ctx.cost });
    }
    ctx.st = trial;
    ctx.cost = cost;
    ctx.partsCost = priceScene({ ...trial, items: [] }).totalUSD;
    return true;
  }

  const SPARE = 0.5; // dollars: less is not worth a line
  // Cheaper, one step at a time: always the change that is missed least for the money it saves
  function lower(ctx, limit) {
    for (let i = 0; i < 160 && ctx.cost > limit + 1e-6; i++) {
      const seats = seatsIn(ctx.st), least = ctx.wants.people ? Math.min(ctx.wants.people, seats) : Math.ceil(ctx.seats * 0.6), over = ctx.cost - limit;
      const list = moves(ctx).filter(m => m.usd < -SPARE && seats + m.seats >= least)
        .map(m => ({ m, rank: (Math.max(1, -m.gain) + (m.removes ? ctx.start * 0.004 : 0)) / Math.min(-m.usd, over * 1.2) })).sort((a, b) => a.rank - b.rank);
      if (!list.some(({ m }) => make(ctx, m))) return false;
    }
    return ctx.cost <= limit + 1e-6;
  }
  // Better, one step at a time: always the change that gives most for its money
  function raise(ctx, limit, floorSeats = Math.min(ctx.seats, seatsIn(ctx.st))) {
    for (let i = 0; i < 160; i++) {
      const seats = seatsIn(ctx.st), left = limit - ctx.cost;
      const list = moves(ctx).filter(m => !m.removes && m.gain > 0 && m.seats >= 0 && m.usd <= left && (m.usd > SPARE || m.gain > ctx.start * 0.004) && seats + m.seats >= floorSeats).sort((a, b) => b.gain / Math.max(b.usd, 20) - a.gain / Math.max(a.usd, 20));
      if (!list.some(m => make(ctx, m, limit))) return;
    }
  }
  // Seats for the number of people the user has
  function seat(ctx, limit) {
    const want = ctx.wants.people;
    if (!want) return;
    if (ctx.hall) {
      const { tables, chairs } = ctx.st, count = Math.min(hallTables(ctx.st), Math.ceil(want / Math.max(1, chairs.countPerTable)));
      if (count === tables.count || ctx.locks.tables || ctx.locks.chairs || (count < tables.count && !(ctx.cost > limit))) return;
      const old = ctx.log.get('tables'), before = old ? old.tables[0] : tables.count, trial = copy(ctx.st);
      trial.tables.count = count;
      within(trial, () => ensureSpatialCoordinates(true));
      const cost = priceScene(trial).totalUSD;
      ctx.log.set('tables', { key: 'tables', tables: [before, count, count * chairs.countPerTable], usd: (old ? old.usd : 0) + cost - ctx.cost });
      ctx.st = trial; ctx.cost = cost; ctx.partsCost = priceScene({ ...trial, items: [] }).totalUSD;
      return;
    }
    const kinds = ctx.st.items.filter(it => isChair(it.t) && it.t !== 'pouf').map(it => it.t), kind = kinds[0] || (ctx.use === 'office' ? 'office_chair' : 'dining_chair');
    for (let i = 0; i < 60 && seatsIn(ctx.st) < want; i++) {
      const left = limit - ctx.cost, more = ctx.wants.add === false || isOff(kind) || ctx.banned.has('chair') || ctx.locks[Furniture.ITEMS[kind].group] ? [] : [{ id: 'chair', key: 'chair', usd: itemPrice(kind), gain: 1, seats: 1, adds: { t: kind }, run: trial => !!put(trial, kind) }];
      const list = [...moves(ctx).filter(m => m.seats > 0 && m.gain > 0), ...more].filter(m => m.usd <= left).sort((a, b) => (a.id === 'chair') - (b.id === 'chair') || a.usd / a.seats - b.usd / b.seats); // single chairs only when no sofa or table fits
      if (!list.some(m => make(ctx, m, limit))) return;
    }
  }
  const hallTables = state => within(state, () => (typeof hallCapacity === 'function' ? hallCapacity() : 60));

  // The steps in the user's words, dearest first
  function describe(ctx, state) {
    const steps = [], now = new Map(ctx.st.items.map(it => [it.id, it])), groups = new Map();
    ctx.was.forEach((from, id) => {
      const to = now.get(id);
      if (!to || (from.t === to.t && optionOf2(from) === optionOf2(to) && (from.g || 1) === (to.g || 1))) return;
      const key = [from.t, from.o, from.b, from.g, to.t, to.o, to.g].join('|');
      if (!groups.has(key)) groups.set(key, { from, to, n: 0, usd: 0 });
      const g = groups.get(key); g.n++; g.usd += itemPrice(to) - itemPrice(from);
    });
    groups.forEach(({ from, to, n, usd }) => steps.push({ kind: usd < 0 ? 'cheaper' : 'better', text: changeText(n, from, to), short: from.t === to.t && optionOf2(from) === optionOf2(to) ? `${kindName(to.t)} in better quality` : label(to.t, to.o), why: usd < 0 ? '' : from.t === to.t && optionOf2(from) === optionOf2(to) ? `${GRADES[to.g].about[0].toUpperCase()}${GRADES[to.g].about.slice(1)}` : (ROLES[ROLE_OF[to.t]] || {}).why || '', usd, group: groupOf(ctx, to.t) }));
    ctx.moved.forEach((why, id) => { const it = now.get(id); if (it) steps.push({ kind: 'moved', text: `Move the ${inText(kindName(it.t))}`, short: '', why, usd: 0 }); });
    const added = new Map(); // an added thing may have become a better one since
    ctx.st.items.filter(it => !ctx.was.has(it.id)).forEach(it => { const key = it.t === 'file' ? 'file' : label(it.t, it.o) + (gradeOf(it) ? `, ${gradeOf(it).label} quality` : ''); if (!added.has(key)) added.set(key, { it, n: 0, usd: 0 }); const g = added.get(key); g.n++; g.usd += itemPrice(it); });
    added.forEach(({ it, n, usd }, key) => steps.push({ kind: 'new', text: `${n > 1 ? `${n} × ` : ''}${key}`, short: key, why: NEW_WHY[it.t] || (ROLES[ROLE_OF[it.t]] || {}).why || '', usd, group: it.t === 'file' ? '' : groupOf(ctx, it.t) }));
    const gone = new Map();
    ctx.was.forEach((it, id) => { if (!now.has(id) && it.t !== 'file') { const g = gone.get(it.t) || { n: 0, usd: 0 }; g.n++; g.usd -= itemPrice(it); gone.set(it.t, g); } });
    gone.forEach(({ n, usd }, t) => steps.push({ kind: 'without', text: `${n > 1 ? `${n} × ` : ''}${kindName(t)}`, short: '', why: '', usd }));
    ctx.log.forEach(m => {
      if (m.tables) steps.push({ kind: m.usd < 0 ? 'cheaper' : 'new', text: `${m.tables[1]} tables instead of ${m.tables[0]}, for ${m.tables[2]} guests`, short: `${m.tables[1]} tables`, why: '', usd: m.usd });
      else if (m.part && (Math.abs(m.usd) > SPARE || ctx.wants.style)) steps.push({ kind: m.removes ? 'without' : m.usd < 0 ? 'cheaper' : 'better', text: m.part.note, short: m.part.note.replace(/^Use /, ''), why: '', usd: m.usd, group: PART_GROUP[m.part.cat] });
    });
    return steps.sort((a, b) => Math.abs(b.usd) - Math.abs(a.usd));
  }
  const optionOf2 = it => (it.t === 'file' ? '' : (optionOf(it.t, it.o) || {}).id);

  function start(state, wants, locks) {
    const ctx = begin(state, wants, locks);
    ctx.partsCost = priceScene({ ...ctx.st, items: [] }).totalUSD;
    tidy(ctx);
    return ctx;
  }
  // The next plan goes on from the last one, so a dearer plan holds all of a cheaper one
  function plan(ctx, state, limit, how) {
    seat(ctx, limit);
    if (how === 'lower') ctx.over = true;
    const fits = ctx.cost <= limit + 1e-6 || lower(ctx, limit);
    if (fits) raise(ctx, limit);
    const steps = describe(ctx, state);
    return { mode: how, state: ctx.st, steps, changes: steps.map(s => (s.kind === 'without' && !/^No /.test(s.text) ? `Leave out ${inText(s.text)}` : s.kind === 'new' && !/ instead of /.test(s.text) ? `New: ${s.text}` : s.text)), costUSD: ctx.cost, possible: fits, seats: seatsIn(ctx.st) };
  }

  // The answer for one budget. Plans grow with the money: with twice the budget the
  // middle one uses about twice the free part too.
  function recommend(state, targetUSD, rawWants = {}, locks = {}) {
    const wants = cleanWants(rawWants), up = start(state, wants, locks), now = priceScene(state).totalUSD, limit = targetUSD * (1 - (wants.keep || 0) / 100), free = limit - now, plans = [];
    const out = { now, target: targetUSD, limit, free, over: free < 0, plans };
    if (free < 0) {
      const fit = plan(up, state, limit, 'lower');
      if (!fit.possible) return { ...out, short: true, minUSD: fit.costUSD, plans: fit.steps.length ? [{ ...fit, mode: 'least', possible: false, star: true }] : [] };
      plans.push({ ...fit, mode: 'fit' });
      const other = plan(up, state, limit * 0.82, 'lower');
      if (other.possible) plans.push({ ...other, mode: 'save' });
    } else {
      const parts = free < limit * 0.12 ? [['full', 1]] : [['small', 0.45], ['best', 0.82], ['full', 1]];
      parts.forEach(([mode, share]) => plans.push({ ...plan(up, state, now + free * share, 'raise'), mode }));
      if (parts.length === 1) { const save = plan(start(state, wants, locks), state, now * 0.82, 'lower'); if (save.possible && save.steps.length) plans.push({ ...save, mode: 'save' }); }
      const most = plans.filter(p => p.mode !== 'save').pop();
      // Nothing more to suggest although there is money: say so instead of filling the room up
      if (limit - most.costUSD > limit * 0.12) out.enough = { costUSD: most.costUSD, leftUSD: limit - most.costUSD };
    }
    const seen = new Set();
    out.plans = plans.filter(p => p.steps.length && !seen.has(JSON.stringify(p.changes)) && seen.add(JSON.stringify(p.changes)));
    const star = out.plans.find(p => ['fit', 'best'].includes(p.mode)) || out.plans.find(p => p.mode === 'full') || out.plans[0];
    if (star) star.star = true;
    if (wants.people) out.seats = { want: wants.people, got: Math.max(seatsIn(state), ...out.plans.map(p => p.seats)) };
    return out;
  }

  return { recommend, cleanWants, sightLines, inSight, danceClear, boxOf, depth, blocked, cutOff, MATTERS, STYLES, KEEP, USES, ROLES, MISSING, SETS, NEW_WHY, seatsIn, useOf };
})();
Object.assign(PLAN_NAMES, { small: 'A small step', best: 'Our suggestion', full: 'Use the full budget', fit: 'Fits your budget', save: 'Spend less', least: 'Lowest possible' });

// ============================================================================
// THE BUDGET SCREEN: the questions, and the suggestions in plain words
// ============================================================================
let _plansFor = '', _planTimer = 0, _shownPlan = null, _allSteps = false;
const planInputs = () => JSON.stringify([sceneState, userTargetBudget, activeCurrency, budgetWants, protectedCategories]);
const budgetInView = () => !$('budget-drawer').classList.contains('hidden') && !$('tab-budget-manager').classList.contains('hidden');
// The suggestions are for one exact design and budget, so they follow every change while they are seen
function hideOldPlans() {
  if (!budgetInView() || (planInputs() === _plansFor && !$('ai-tradeoff-box').classList.contains('hidden'))) return;
  $('ai-tradeoff-box').classList.add('old');
  clearTimeout(_planTimer);
  _planTimer = setTimeout(() => { if (budgetInView()) showBudgetPlans(); }, 500);
}

function renderBudgetQuestions() {
  const box = $('budget-asks'), hall = isHall(), w = budgetWants, use = Advisor.useOf(sceneState, w);
  const set = patch => { budgetWants = Advisor.cleanWants({ ...budgetWants, ...patch }); renderBudgetQuestions(); changed(); hideOldPlans(); };
  const chip = (text, on, click, key) => el('button', { type: 'button', className: `want-chip${on ? ' active' : ''}`, text, 'aria-pressed': String(on), 'data-keep': key, on: { click } });
  const ask = (title, hint, ...chips) => el('div', { className: 'want', role: 'group', 'aria-label': title }, el('strong', { text: title }), hint && el('span', { className: 'note', text: hint }), el('div', { className: 'want-chips' }, ...chips));
  const mine = w.matters || [], groups = use === 'event' ? Advisor.MATTERS.hall : Advisor.MATTERS.room, picked = mine.filter(m => groups[m]);
  const people = el('input', { type: 'number', className: 'field want-people', min: 1, max: 2000, step: 1, value: w.people || '', placeholder: String(Advisor.seatsIn(sceneState) || ''), 'aria-label': 'How many people?', 'data-keep': 'people', on: { change: e => set({ people: Number(e.target.value) || undefined }) } });
  const parts = [
    sceneState.roomType === 'custom' && ask('What is this room for?', '', ...Object.entries(Advisor.USES).map(([id, name]) => chip(name, use === id, () => set({ use: id }), `use${id}`))),
    ask('What matters most to you?', 'Choose one or more. More money goes there.', ...Object.entries(groups).map(([id, name]) => chip(name, picked.includes(id), () => set({ matters: picked.includes(id) ? picked.filter(m => m !== id) : [...picked, id] }), `matters${id}`))),
    ask('Which style do you like?', '', chip('Any', !w.style, () => set({ style: undefined }), 'styleany'), ...Object.entries(Advisor.STYLES).map(([id, name]) => chip(name, w.style === id, () => set({ style: id }), `style${id}`))),
    !['bath', 'kitchen'].includes(use) && el('div', { className: 'want want-row' }, el('div', {}, el('strong', { text: hall || use === 'event' ? 'How many guests?' : 'How many people should have a seat?' }), el('span', { className: 'note', text: `Now: ${plural(Advisor.seatsIn(sceneState), 'seat')}` })), people),
    ask('How much of the budget may we use?', '', ...Object.entries(Advisor.KEEP).map(([k, name]) => chip(name, (w.keep || 0) === +k, () => set({ keep: +k }), `keep${k}`))),
    ask('May we suggest new things?', '', chip('Yes', w.add !== false, () => set({ add: undefined }), 'addyes'), chip('No, only change what is here', w.add === false, () => set({ add: false }), 'addno'))
  ].filter(Boolean), more = parts.splice(-2), at = document.activeElement && box.contains(document.activeElement) && document.activeElement.dataset.keep;
  $('budget-questions').replaceChildren(...parts);
  $('budget-questions-more').replaceChildren(...more);
  const again = at && box.querySelector(`[data-keep="${at}"]`);
  if (again) again.focus({ preventScroll: true });
}

const STEP_GROUPS = { new: 'New in the room', better: 'Better than now', cheaper: 'Cheaper than now', without: 'Left out', moved: 'In a better place' };

function showBudgetPlans() {
  clearTimeout(_planTimer);
  _plansFor = planInputs();
  const box = $('tradeoff-cards-container'), frame = $('ai-tradeoff-box'), r = Advisor.recommend(sceneState, targetUSD(), budgetWants, protectedCategories);
  frame.classList.remove('hidden', 'old');
  const say = (text, cls = 'plan-say') => el('p', { className: cls, text }), out = [];
  if (r.short) {
    out.push(say(`${shortPrice(r.limit)} is not enough for this design. The lowest we can reach is ${shortPrice(r.minUSD)}.`, 'plan-warning'));
    const fit = isHall() ? tablesThatFit(sceneState, r.limit) : 0;
    if (fit > 0) out.push(el('button', { type: 'button', className: 'btn btn-outline', text: `Use ${fit} tables (${fit * sceneState.chairs.countPerTable} seats)`, on: { click: () => { sceneState.tables.count = fit; ensureSpatialCoordinates(true); refreshScene(); showBudgetPlans(); } } }));
  } else if (r.over) out.push(say(`Your design costs ${shortPrice(r.now)}. That is ${shortPrice(r.free)} more than you want to spend. This is how it can fit:`));
  else if (!r.plans.some(p => p.mode !== 'save')) out.push(say(r.enough ? `This room already has the best we can suggest. ${shortPrice(r.enough.leftUSD)} stays with you.` : 'Your design already makes good use of your budget.', 'plan-say good'));
  else out.push(say(`Your design costs ${shortPrice(r.now)}. You can spend ${shortPrice(r.free)} more. This is what it can buy:`));
  if (r.enough && r.plans.some(p => p.mode !== 'save')) out.push(say(`The best version of this room costs ${shortPrice(r.enough.costUSD)}. ${shortPrice(r.enough.leftUSD)} stays with you. A bigger room could use more.`, 'plan-say good'));
  if (r.seats && r.seats.got < r.seats.want) out.push(say(`You asked for ${r.seats.want} seats. We could reach ${r.seats.got}: there is no free space or no money for more.`, 'plan-warning'));

  const plan = r.plans.find(p => p.mode === _shownPlan) || r.plans.find(p => p.star);
  if (plan) {
    const choose = (mode, all = false) => { _shownPlan = mode; _allSteps = all; draw(); }, area = el('div', { className: 'plan-area' });
    const draw = () => area.replaceChildren(...planParts(r, r.plans.find(p => p.mode === _shownPlan) || plan, choose));
    draw();
    out.push(area);
  }
  box.replaceChildren(...out);
}

function planParts(r, plan, choose) {
  const diff = plan.costUSD - r.now, left = r.target - plan.costUSD;
  const tiles = r.plans.length > 1 && el('div', { className: 'plan-tiles', role: 'group', 'aria-label': 'Suggestions' }, ...r.plans.map(p => el('button', { type: 'button', className: `plan-tile${p === plan ? ' active' : ''}`, 'aria-pressed': String(p === plan), on: { click: () => choose(p.mode) } }, el('span', { text: PLAN_NAMES[p.mode] }), el('strong', { text: shortPrice(p.costUSD) }))));
  const groups = Object.entries(STEP_GROUPS).map(([kind, name]) => [name, plan.steps.filter(s => s.kind === kind)]).filter(([, steps]) => steps.length), many = plan.steps.length > 7;
  // The dearest few of each group say what the plan is about
  const shown = steps => (many && !_allSteps ? steps.slice(0, Math.max(2, Math.floor(6 / groups.length))) : steps), row = s => el('li', {}, el('div', {}, el('span', { text: s.text }), s.why && el('small', { text: s.why })), el('b', { className: s.usd < 0 ? 'less' : '', text: s.kind === 'moved' ? '' : `${s.usd < 0 ? '−' : '+'}${shortPrice(s.usd)}` }));
  const use = el('button', { type: 'button', className: 'btn btn-primary', text: 'Use this design', on: { click: () => { _shownPlan = null; applyBudgetPlan(plan); showBudgetPlans(); } } });
  return [tiles, el('article', { className: 'plan-card' },
    el('header', {}, el('h4', { text: PLAN_NAMES[plan.mode] }), plan.star && r.plans.length > 1 && !r.over && el('span', { className: 'plan-star', text: 'Best value' })),
    el('div', { className: 'plan-price', text: shortPrice(plan.costUSD) }),
    el('p', { className: 'note', text: diff >= 0 ? `${shortPrice(diff)} more than now` : `${shortPrice(diff)} less than now` }),
    left >= 0 && el('p', { className: 'note', text: `${shortPrice(left)} of your budget stays with you` }),
    ...groups.map(([name, steps]) => el('section', {}, el('h5', {}, el('span', { text: name }), el('span', { className: 'count', text: String(steps.length) })), el('ul', {}, ...shown(steps).map(row)))),
    many && el('button', { type: 'button', className: 'btn btn-quiet plan-all', 'aria-expanded': String(_allSteps), text: _allSteps ? 'Show less' : `Show all ${plan.steps.length} changes`, on: { click: () => choose(plan.mode, !_allSteps) } }),
    el('div', { className: 'plan-actions' }, el('button', { type: 'button', className: 'btn btn-outline', text: 'See before and after', on: { click: () => Compare.open(plan) } }), use),
    el('p', { className: 'note', text: 'Nothing changes until you press “Use this design”. You can undo it.' }))].filter(Boolean);
}
