// ============================================================================
// TYPED COMMANDS (English, Hindi and Hinglish in Latin letters)
// Common requests are understood here, in the browser: instant, free, and tested
// in tests/run.js. Only what is left over goes to the server's language model.
// parseCommand(text, ctx) has no side effects. ctx: { hall, unit }.
// ============================================================================
const COMMAND_COLORS = {
  'royal blue': 0x1e3a8a, 'navy blue': 0x0e1f3d, 'emerald green': 0x143622, 'rose gold': 0xb76e79, 'light blue': 0xbfd0d9,
  crimson: 0x721121, maroon: 0x721121, red: 0x9b1c2c, laal: 0x9b1c2c, lal: 0x9b1c2c, emerald: 0x143622, green: 0x4f7a52, hara: 0x4f7a52, hari: 0x4f7a52, hare: 0x4f7a52, sage: 0xb9c4ae,
  navy: 0x0e1f3d, blue: 0x2f4b8c, neela: 0x2f4b8c, neeli: 0x2f4b8c, nila: 0x2f4b8c, sapphire: 0x1e3a8a, gold: 0xd4af37, golden: 0xd4af37, sunehra: 0xd4af37, yellow: 0xe0b83c, peela: 0xe0b83c, haldi: 0xe0a21a,
  purple: 0x4a154b, jamuni: 0x4a154b, black: 0x1b1d20, kaala: 0x1b1d20, kala: 0x1b1d20, kali: 0x1b1d20, white: 0xf4f3ef, safed: 0xf4f3ef, ivory: 0xfdfbf7, cream: 0xefe5d0, silver: 0xc0c0c0, chandi: 0xc0c0c0,
  pink: 0xe3b7b7, gulabi: 0xe3b7b7, blush: 0xe3c9c0, orange: 0xd97706, narangi: 0xd97706, saffron: 0xd97706, kesari: 0xd97706, brown: 0x6b4630, bhura: 0x6b4630, grey: 0x8b9094, gray: 0x8b9094, beige: 0xd8c9b0
};
// What the hall is made of. Longer words win, so "table chairs" means chairs.
const HALL_PARTS = {
  tables: ['table', 'mez'], cloth: ['tablecloth', 'table cloth', 'cloth', 'mezposh', 'table cover'], chairs: ['chair', 'table chair', 'kursi', 'kursiya', 'kursiyan', 'cushion', 'chair cushion'],
  curtains: ['curtain', 'parda', 'parde', 'pardo', 'stage curtain', 'drape'], arch: ['flower', 'phool', 'phoolon', 'floral decor', 'flower decoration', 'flower arch', 'floral arch'], sofa: ['sofa', 'stage sofa', 'stage ka sofa', 'throne'],
  stage: ['stage', 'mandap', 'manch'], aisle: ['aisle', 'walkway', 'runner', 'aisle runner'], lights: ['chandelier', 'jhumer', 'jhoomer', 'jhumar'], buffet: ['buffet', 'food counter', 'khana counter']
};
const PART_LABEL = { tables: 'Tables', cloth: 'Tablecloth', chairs: 'Chairs', curtains: 'Curtains', arch: 'Flower arch', sofa: 'Stage sofa', stage: 'Stage', aisle: 'Aisle', lights: 'Chandeliers', buffet: 'Buffet', wall: 'Walls' };
const ROOM_WORDS = { hall: ['banquet hall', 'wedding hall', 'shaadi hall', 'marriage hall'], office: ['office'], living: ['living room', 'drawing room', 'baithak', 'lounge'], bedroom: ['bedroom', 'bed room'], cafe: ['cafe', 'restaurant', 'coffee shop'], custom: ['custom room', 'empty room', 'blank room', 'khali kamra', 'khali room'] };

// In a hall, "table" means the guest tables, so hall words are listed (and win) first.
const RE = {
  add: /\b(add|lagao|laga|lagado|lagana|rakho|rakh|rakhna|daalo|daal|dalo|dal|jodo|jod|insert|place|put|chahiye|need|want|more|aur ek)\b/,
  remove: /\b(remove|delete|hatao|hata|hatado|hatana|nikalo|nikal|no|without|band|mat|nahi|nahin|don't|dont|bina)\b/,
  make: /\b(banao|bana|banado|make|create|new|naya|nayi|design|start|chahiye|kholo|open)\b/,
  fit: /\b(fit|adjust|optimi[sz]e|andar|kam karo|ke hisaab|sasta)\b/
};
const NUMBER_WORDS = { ek: 1, one: 1, a: 1, an: 1, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5, six: 6, chhe: 6 };
const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Money such as "2 lakh 50 hazaar", "₹5,00,000", "$12k". Returns { amount, currency, text }.
function parseMoney(text) {
  const mult = { lakh: 1e5, lac: 1e5, lacs: 1e5, lakhs: 1e5, crore: 1e7, crores: 1e7, cr: 1e7, hazaar: 1e3, hazar: 1e3, hajar: 1e3, thousand: 1e3, k: 1e3 };
  const re = /(₹|\$|\brs\.?|\binr\b|\busd\b)?\s*(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|cr|hazaar|hazar|hajar|thousand|k)?\b\s*(rupaye|rupees|rupay|rupee|rs\.?|inr|dollars?|usd|₹|\$)?/g;
  const about = /\bbudget\b|\bkharcha\b|\bcost\b/.test(text);
  let amount = 0, currency = null, money = false, used = '', m, end = -1;
  while ((m = re.exec(text))) {
    const near = end >= 0 && m.index - end < 3;
    if (!m[1] && !m[3] && !m[4] && !(about && parseFloat(m[2].replace(/,/g, '')) >= 1000)) continue;
    if (amount && !near) continue;
    amount += parseFloat(m[2].replace(/,/g, '')) * (mult[m[3]] || 1);
    money = true; used += m[0]; end = m.index + m[0].length;
    const cur = `${m[1] || ''} ${m[4] || ''}`;
    if (/\$|usd|dollar/.test(cur)) currency = 'USD'; else if (/₹|rs|inr|rup/.test(cur) || /lakh|lac|crore|cr|haz|haj/.test(m[3] || '')) currency = 'INR';
  }
  return money && amount >= 100 ? { amount, currency, text: used } : null;
}

// Names found in a clause, longest first, each letter used once
function findNames(clause, dict) {
  const all = [];
  Object.entries(dict).forEach(([id, words]) => words.forEach(w => all.push([w, id])));
  const size = w => w.replace(/e?s$/, '').length;
  all.sort((a, b) => size(b[0]) - size(a[0]));
  let text = clause;
  const found = [];
  all.forEach(([w, id]) => {
    const re = new RegExp(`\\b${esc(w)}(?:e?s)?\\b`, 'g');
    text = text.replace(re, (hit, at) => { found.push({ id, at, len: hit.length }); return ' '.repeat(hit.length); });
  });
  return { found: found.sort((a, b) => a.at - b.at), left: text };
}

function parseClause(clause, ctx) {
  const ops = [];
  if (/^\s*(undo|wapas|wapas karo|pehle jaisa( kar do)?)\s*$/.test(clause)) return [{ op: 'undo' }];
  if (/^\s*(redo)\s*$/.test(clause)) return [{ op: 'redo' }];
  if (/\b(lock|chart|research|search)\b/.test(clause)) return null;
  const shape = parseShape(clause, ctx);
  if (shape) return shape;

  // Budget
  const money = parseMoney(clause), fit = RE.fit.test(clause);
  if (money) { ops.push({ op: 'budget', amount: money.amount, currency: money.currency }); if (fit && !/\bbudget [\d.]+ \w+$/.test(clause)) ops.push({ op: 'fit' }); return ops; }
  if (/\bbudget\b/.test(clause) && fit) return [{ op: 'fit' }];

  // Size: 20x15 feet
  const size = /(\d+(?:\.\d+)?)\s*(?:x|×|\*|by)\s*(\d+(?:\.\d+)?)\s*(feet|foot|ft|meters?|metres?|m)?\b/.exec(clause);
  if (size) {
    const k = size[3] ? (/^f/.test(size[3]) ? 0.3048 : 1) : ctx.unit === 'ft' ? 0.3048 : 1, a = size[1] * k, b = size[2] * k;
    if (/\bstage\b/.test(clause)) return ctx.hall ? [{ op: 'stageSize', width: a, depth: b }] : null;
    if (/\b(table|rug|bed|sofa|window|door)\b/.test(clause)) return null;
    const type = findNames(clause, ROOM_WORDS).found[0];
    return [...(type && RE.make.test(clause) ? [{ op: 'room', type: type.id }] : []), { op: 'size', width: a, length: b }];
  }

  // Guests
  const guests = /(\d+)\s*(?:guests?|log|logon|logo|people|persons?|mehmaa?n)\b/.exec(clause), room = findNames(clause, ROOM_WORDS).found[0];
  if (guests && /\bunder\b|\bmax\b/.test(clause)) return null;
  if (guests && +guests[1] >= 1) {
    if (room && RE.make.test(clause + ' make')) ops.push({ op: 'room', type: room.id });
    return [...ops, { op: 'guests', count: +guests[1] }];
  }

  // Colours: "blue sofa" or "sofa blue karo"
  const targets = ctx.hall ? { ...HALL_PARTS, wall: ['wall', 'deewar', 'diwar', 'deewaar'], ...ctx.items, ...HALL_PARTS } : { ...ctx.items, wall: ['wall', 'deewar', 'diwar', 'deewaar'] };
  const names = findNames(clause, targets), removing = RE.remove.test(names.left);
  const colors = findNames(names.left, Object.fromEntries(Object.keys(COMMAND_COLORS).map(c => [c, [c]])));
  const adding = RE.add.test(names.left);
  if (colors.found.length && names.found.length && !removing) {
    if (/\b(ring|frame|design|style|pattern|theme|marble|wood|carpet|background)s?\b/.test(clause)) return null;
    const colorFirst = colors.found[0].at < names.found[0].at;
    if (adding && !HALL_PARTS[names.found[0].id] && names.found[0].id !== 'wall') return [{ op: 'add', item: names.found[0].id, count: countIn(names.left) || 1, color: COMMAND_COLORS[colors.found[0].id] }];
    names.found.forEach(n => {
      const c = colorFirst ? colors.found.filter(x => x.at < n.at).pop() : colors.found.find(x => x.at > n.at);
      if (c) ops.push({ op: 'color', target: n.id === 'tables' ? 'cloth' : n.id, color: COMMAND_COLORS[c.id] });
    });
    return ops.length ? ops : null;
  }

  // A new room: "bedroom banao", or just "bedroom"
  if (room && !removing && (!names.found.length || names.found.every(n => clause.slice(room.at, room.at + room.len).includes(clause.slice(n.at, n.at + n.len)))) && (RE.make.test(clause) || clause.trim().split(/\s+/).length <= 2)) return [{ op: 'room', type: room.id }];

  if (!names.found.length) return null;
  const target = names.found[0], n = countIn(names.left), digits = (names.left.match(/\d+/g) || []).length;
  if (digits > 1 || names.found.length > 2) return null;
  const each = /\b(per|each|har|prati)\b/.test(clause);
  if (ctx.hall && HALL_PARTS[target.id]) {
    // "8 chairs per table"
    if (target.id === 'chairs' && names.found[1] && names.found[1].id === 'tables' && n && each) return [{ op: 'perTable', count: n }];
    if (names.found.length > 1 || each) return null;
    if (digits && !/\d+\s*$/.test(clause.slice(0, target.at)) && !/^\D{0,3}\d+\s*(kar|karo|rakho|chahiye|$)/.test(clause.slice(target.at + target.len).trim())) return null;
    if (['tables', 'lights'].includes(target.id)) {
      if (removing) return [{ op: 'count', part: target.id, by: n ? -n : -Infinity }];
      if (n && /\b(add|more|jodo|jod)\b/.test(names.left)) return [{ op: 'count', part: target.id, by: n }];
      if (n) return [{ op: 'count', part: target.id, to: n }];
      return adding ? [{ op: 'count', part: target.id, by: 1 }] : null;
    }
    if (target.id === 'cloth') return null;
    if (target.id === 'chairs') return removing && !n ? [{ op: 'perTable', count: 0 }] : null;
    if (removing) return [{ op: 'part', part: target.id, show: false }];
    return adding && !n ? [{ op: 'part', part: target.id, show: true }] : null;
  }
  if (target.id === 'wall') return null;
  if (digits && !/\d+\s*$/.test(clause.slice(0, target.at)) && !/^\d+\s*(add|more|aur|chahiye|lag|rakh)/.test(clause.slice(target.at + target.len).trim())) return null;
  if (removing) return [{ op: 'remove', item: target.id, count: n || Infinity }];
  const bare = clause.replace(clause.slice(target.at, target.at + target.len), '').replace(/\b(\d+|one|two|ek|a|an|please|karo|kar|do|me|mein|in|the|room|bhai)\b/g, '').trim() === '';
  return adding || bare ? [{ op: 'add', item: target.id, count: n || 1 }] : null;
}

// "L shape room" and inner walls. A wall is also something to paint or to hang things
// on, so an inner wall is only meant when every other word is a plain filler word.
function parseShape(clause, ctx) {
  const L = /\bl[\s-]*(shaped?|aakaar|aakar|akar)\b/, names = findNames(clause, { ...(ctx.hall ? HALL_PARTS : {}), ...ctx.items, wall: ['wall', 'deewar', 'diwar', 'deewaar', 'deewaare', 'deeware', 'deewaren'] });
  if (L.test(clause) && !names.found.length) {
    if (RE.remove.test(clause)) return [{ op: 'shape', kind: 'rect' }];
    // The size comes before the shape, and people and money after it, so desks fit the final floor
    const more = parseClause(clause.replace(L, ' '), ctx) || [], first = o => o.op === 'room' || o.op === 'size';
    return [...more.filter(first), { op: 'shape', kind: 'l' }, ...more.filter(o => !first(o) && o.op !== 'undo' && o.op !== 'redo')];
  }
  if (!ctx.hall && !names.found.length && /^\s*(make |the )*(rectang(le|ular)|chaukor)( room| kamra| shape| karo| kar do| banao)*\s*$/.test(clause)) return [{ op: 'shape', kind: 'rect' }];
  if (!names.found.length || names.found.some(n => n.id !== 'wall')) return null;
  const rest = names.left.replace(/\b(\d+|one|two|three|four|five|ek|teen|char|a|an|the|i|we|please|bhai|karo|kar|do|de|dijiye|to|ho|hai|bee?ch|bich|middle|cent(er|re)|me|mein|main|in|of|inner|inside|andar|andruni|room|kamr[ae]|ke|ka|ki|new|another|all|sab|saari|sari|build|khadi|bana|banao|banado|make|want)\b/g, ' ');
  if (rest.replace(new RegExp(`${RE.add.source}|${RE.remove.source}`, 'g'), ' ').trim()) return null;
  const n = countIn(names.left);
  if (RE.remove.test(names.left)) return [{ op: 'innerWall', by: n ? -n : -Infinity }];
  return RE.add.test(names.left) || /\b(bee?ch|bich|middle|cent(er|re)|build|make|bana\w*|khadi)\b/.test(names.left) ? [{ op: 'innerWall', by: n || 1 }] : null;
}

// "do deewar lagao": two walls. "do" is also "give", so only in front of the name,
// which is blanked out here.
function countIn(text) {
  const d = /\d+/.exec(text);
  if (d) return +d[0];
  const w = new RegExp(`\\b(${Object.keys(NUMBER_WORDS).join('|')})\\b`).exec(text);
  return w ? NUMBER_WORDS[w[1]] : /^\s*do\s{4,}/.test(text) ? 2 : 0;
}

function parseCommand(text, ctx) {
  const items = ctx.items || Object.fromEntries(Object.entries(Furniture.ITEMS).map(([id, d]) => [id, d.words]));
  const clauses = text.toLowerCase().replace(/[“”"]/g, '').split(/[;\n!?]+|,(?!\d)|\.(?!\d)|\band\b|\baur\b(?! ek)|\bwith\b|\bphir\b|\bthen\b/).map(c => c.trim()).filter(Boolean);
  const ops = [], rest = [];
  clauses.forEach(c => {
    if (/^(please|bhai|sangeet|shaadi|wedding|haldi|mehe?ndi|reception|royal wedding)( function| rang| colou?r| ceremony)?$/.test(c)) { if (/haldi|mehe?ndi/.test(c)) ops.push({ op: 'theme', theme: 'vedic_saffron_marigold' }); return; }
    const got = parseClause(c, { ...ctx, items });
    if (got) ops.push(...got); else rest.push(c);
  });
  // A budget is set before the design is fitted to it, whatever the order typed
  ops.sort((a, b) => (a.op === 'fit') - (b.op === 'fit') || (b.op === 'room') - (a.op === 'room'));
  return { ops, rest: rest.join(', ') };
}

// ----------------------------------------------------------------- doing it
function runCommands(text) {
  const { ops, rest } = parseCommand(toLatin(text), { hall: isHall(), unit: lengthUnit }), done = [];
  const plural = (n, name) => `${n} ${name.toLowerCase()}${n === 1 ? '' : /s$/.test(name) ? '' : 's'}`;
  ops.forEach(o => {
    if (o.op === 'undo') done.push(undo() ? 'Undone' : 'Nothing to undo');
    else if (o.op === 'redo') done.push(redo() ? 'Redone' : 'Nothing to redo');
    else if (o.op === 'room') { if (sceneState.roomType !== o.type) { newDesign(o.type); done.push(`New design: ${ROOM_TYPES[o.type].name}`); } } else if (o.op === 'size') {
      const note = resizeRoom({ width: o.width, length: o.length }, true);
      done.push(`Room is ${showLength(sceneState.room.width)} × ${showLength(sceneState.room.length)}${note ? ` (${note})` : ''}`);
    } else if (o.op === 'stageSize') { sceneState.stage.width = clamp(o.width, 4, sceneState.room.width - 4); sceneState.stage.depth = clamp(o.depth, 2.5, 9); resizeRoom({}); done.push(`Stage is ${sceneState.stage.width.toFixed(1)} × ${sceneState.stage.depth.toFixed(1)} m`); } else if (o.op === 'budget') {
      if (o.currency) setCurrency(o.currency);
      userTargetBudget = o.amount;
      $('input-target-budget').value = o.amount;
      done.push(`Budget is ${formatTarget()}`);
    } else if (o.op === 'fit') done.push(fitNow());
    else if (o.op === 'shape' || o.op === 'innerWall') done.push(runShape(o));
    else if (o.op === 'guests') done.push(seatGuests(o.count));
    else if (o.op === 'theme') { if (isHall()) { applyColorTemplate(o.theme, false); done.push('Marigold and saffron colours'); } } else if (o.op === 'perTable') { sceneState.chairs.countPerTable = clamp(o.count, 0, 20); ensureSpatialCoordinates(true); done.push(`${sceneState.chairs.countPerTable} chairs at each table`); } else if (o.op === 'count') {
      const part = o.part === 'tables' ? sceneState.tables : sceneState.chandeliers, max = o.part === 'tables' ? hallCapacity() : 12, want = o.to !== undefined ? o.to : part.count + o.by;
      part.count = clamp(want, 0, max);
      ensureSpatialCoordinates(true);
      done.push(`${plural(part.count, o.part === 'tables' ? 'table' : 'chandelier')}${want > max ? ` (the most that fit)` : ''}`);
    } else if (o.op === 'part') {
      if (o.part === 'buffet') { if (o.show) sceneState.buffetTable = { hasBuffet: true }; else delete sceneState.buffetTable; ensureSpatialCoordinates(true); } else sceneState.hidden[o.part] = !o.show;
      done.push(`${PART_LABEL[o.part]} ${o.show ? 'added' : 'removed'}`);
    } else if (o.op === 'color') done.push(recolor(o.target, o.color));
    else if (o.op === 'add') {
      let n = 0;
      for (let i = 0; i < Math.min(o.count, 30); i++) { const it = addItem(o.item, o.color !== undefined && Furniture.ITEMS[o.item].colors ? { c: o.color } : {}); if (it) { n++; selectedId = it.id; } }
      done.push(`Added ${plural(n, Furniture.ITEMS[o.item].name)}`);
    } else if (o.op === 'remove') {
      const same = sceneState.items.filter(it => it.t === o.item || (Furniture.ITEMS[o.item].words.length && sameKind(it.t, o.item))), gone = new Set(same.slice(-Math.min(o.count, same.length)).map(it => it.id));
      sceneState.items = sceneState.items.filter(it => !gone.has(it.id));
      done.push(gone.size ? `Removed ${plural(gone.size, Furniture.ITEMS[o.item].name)}` : `There is no ${Furniture.ITEMS[o.item].name.toLowerCase()} here`);
    }
  });
  if (ops.length) { refreshScene(); selectItem(selectedId && findItem(selectedId) ? selectedId : null); }
  return { done: done.filter(Boolean), rest };
}

// "sofa hata do" should find any sofa, "plant" any plant
function sameKind(a, b) {
  const kind = t => (/sofa/.test(t) ? 'sofa' : /plant/.test(t) ? 'plant' : /chair/.test(t) && t !== 'office_chair' ? 'chair' : /^bed/.test(t) ? 'bed' : /light|chandelier/.test(t) ? 'light' : /window/.test(t) ? 'window' : /_table$/.test(t) ? 'table' : t);
  return ['sofa_3', 'plant_fig', 'dining_chair', 'bed_double', 'ring_light', 'window', 'dining_table'].includes(b) && kind(a) === kind(b);
}

function recolor(target, color) {
  const s = sceneState, name = colorName(color).toLowerCase();
  if (target === 'wall') s.room.wallColor = color;
  else if (HALL_PARTS[target] && isHall()) {
    if (target === 'curtains') { s.stage.curtainColor = color; s.stage.curtains.color = color; } else if (target === 'cloth') s.tables.clothColor = color;
    else if (target === 'chairs') setCushion(color);
    else if (target === 'sofa') s.stage.sofa.fabricColor = color;
    else if (target === 'arch') s.stage.floralDecor.flowerColorHex = `#${color.toString(16).padStart(6, '0')}`;
    else return `${PART_LABEL[target]} cannot change colour`;
  } else {
    const hit = s.items.filter(it => (it.t === target || sameKind(it.t, target)) && itemDef(it).colors);
    if (!hit.length) return `There is no ${Furniture.ITEMS[target].name.toLowerCase()} to colour`;
    hit.forEach(it => { it.c = color; });
    return `${Furniture.ITEMS[target].name.split(',')[0]}: ${name}`;
  }
  return `${PART_LABEL[target]}: ${name}`;
}

function seatGuests(count) {
  if (isHall()) {
    const per = sceneState.chairs.countPerTable || 10, max = hallCapacity();
    sceneState.chairs.countPerTable = per;
    sceneState.tables.count = clamp(Math.ceil(count / per), 1, max);
    ensureSpatialCoordinates(true);
    const seated = sceneState.tables.count * per;
    return seated >= count ? `${count} guests at ${sceneState.tables.count} tables` : `${seated} of ${count} guests can sit; the rest need standing room or a bigger hall`;
  }
  if (sceneState.roomType === 'office') {
    const have = sceneState.items.filter(it => it.t === 'workstation').length;
    let added = 0;
    for (let i = have; i < Math.min(count, 60); i++) {
      const desk = addItem('workstation');
      if (!desk || clashOf(desk)) { sceneState.items = sceneState.items.filter(it => it !== desk); break; }
      sceneState.items.push(keepInside(makeItem('office_chair', { x: desk.x, z: +(desk.z - 0.8).toFixed(2), r: 0 })));
      added++;
    }
    return have + added >= count ? `${have + added} desks` : `${have + added} desks fit in this size; make the room bigger for ${count}`;
  }
  return '';
}

function fitNow() {
  const plan = planForBudget(sceneState, targetUSD(), 'balanced');
  if (!plan.possible) { setTimeout(() => { openBudgetDrawer(); showBudgetPlans(); }, 0); return `${formatTarget()} is too low; the lowest possible is ${formatPrice(plan.minUSD)}`; }
  if (!plan.changes.length) return 'Already within budget';
  sceneState = plan.state;
  ensureSpatialCoordinates(false);
  return `${plural2(plan.changes.length)} to reach ${formatPrice(plan.costUSD)}`;
}
const plural2 = n => `${n} change${n === 1 ? '' : 's'}`;
