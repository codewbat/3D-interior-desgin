// ============================================================================
// TYPED COMMANDS (English, Hindi and Hinglish in Latin letters)
// Common requests are understood here, in the browser: instant, free, and tested
// in tests/run.js and tests/words.js. Only what is left over goes to the server's
// language model. parseCommand(text, ctx) has no side effects.
// ctx: { hall, unit, selected: type of the selected item or null }.
// ============================================================================
const COMMAND_COLORS = {
  'royal blue': 0x1e3a8a, 'navy blue': 0x0e1f3d, 'emerald green': 0x143622, 'rose gold': 0xb76e79, 'light blue': 0xbfd0d9,
  crimson: 0x721121, maroon: 0x721121, red: 0x9b1c2c, laal: 0x9b1c2c, lal: 0x9b1c2c, emerald: 0x143622, green: 0x4f7a52, hara: 0x4f7a52, hari: 0x4f7a52, hare: 0x4f7a52, sage: 0xb9c4ae,
  navy: 0x0e1f3d, blue: 0x2f4b8c, neela: 0x2f4b8c, neeli: 0x2f4b8c, nila: 0x2f4b8c, sapphire: 0x1e3a8a, gold: 0xd4af37, golden: 0xd4af37, sunehra: 0xd4af37, sunehri: 0xd4af37, sunehre: 0xd4af37, yellow: 0xe0b83c, peela: 0xe0b83c, haldi: 0xe0a21a,
  purple: 0x4a154b, jamuni: 0x4a154b, black: 0x1b1d20, kaala: 0x1b1d20, kala: 0x1b1d20, kali: 0x1b1d20, white: 0xf4f3ef, safed: 0xf4f3ef, ivory: 0xfdfbf7, cream: 0xefe5d0, silver: 0xc0c0c0, chandi: 0xc0c0c0,
  pink: 0xe3b7b7, gulabi: 0xe3b7b7, blush: 0xe3c9c0, orange: 0xd97706, narangi: 0xd97706, saffron: 0xd97706, kesari: 0xd97706, brown: 0x6b4630, bhura: 0x6b4630, grey: 0x8b9094, gray: 0x8b9094, beige: 0xd8c9b0,
  'sky blue': 0xbfd0d9, aasmani: 0xbfd0d9, asmani: 0xbfd0d9, 'dark blue': 0x0e1f3d, 'dark green': 0x143622, 'dark brown': 0x4b2e20, 'dark grey': 0x4a4d50, 'dark gray': 0x4a4d50, 'light grey': 0xc3c8cc, 'light gray': 0xc3c8cc, 'light green': 0xb9c4ae, 'light pink': 0xe3c9c0, 'light brown': 0xc9a377,
  teal: 0x2f5b63, turquoise: 0x3f9c9c, firozi: 0x3f9c9c, mustard: 0xd6a13d, wine: 0x5a2a3a, charcoal: 0x4a4d50, tan: 0xc9a377, lavender: 0xb9a6d3, violet: 0x4a154b, baingani: 0x4a154b, mehroon: 0x721121, mehrun: 0x721121, olive: 0x6f7443, peach: 0xf0c2a2, copper: 0xb5683f, bronze: 0x8c6239, neele: 0x2f4b8c, peeli: 0xe0b83c, pila: 0xe0b83c, pili: 0xe0b83c, pile: 0xe0b83c, peele: 0xe0b83c, kaali: 0x1b1d20, kaale: 0x1b1d20, kale: 0x1b1d20, walnut: 0x5b3a26, teak: 0x9a6b43, sagwan: 0x9a6b43, oak: 0xc9a377
};
// What the hall is made of. Longer words win, so "table chairs" means chairs.
const HALL_PARTS = {
  tables: ['table', 'mez'], cloth: ['tablecloth', 'table cloth', 'cloth', 'mezposh', 'table cover'], chairs: ['chair', 'table chair', 'kursi', 'kursiya', 'kursiyan', 'cushion', 'chair cushion'],
  curtains: ['curtain', 'parda', 'parde', 'pardo', 'stage curtain', 'drape'], arch: ['flower', 'phool', 'phoolon', 'floral decor', 'flower decoration', 'flower arch', 'floral arch'], sofa: ['sofa', 'stage sofa', 'stage ka sofa', 'throne'],
  stage: ['stage', 'manch'], aisle: ['aisle', 'walkway', 'runner', 'aisle runner'], lights: ['chandelier', 'jhumer', 'jhoomer', 'jhumar'], buffet: ['buffet', 'food counter', 'khana counter']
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

// ------------------------------------------------- one item: turn, kind, size, colour
// A word such as "bed" means every kind of bed; "double bed" only that kind.
const FAMILY_WORDS = {
  sofa: ['sofa', 'sofe', 'couch'], bed: ['bed', 'palang', 'bistar'], chair: ['chair', 'kursi', 'kursiya', 'kursiyan', 'kursiyon'], table: ['table', 'mez'], tv: ['tv', 'television', 't v'],
  window: ['window', 'khidki', 'khidkiya', 'khidkiyan', 'khidkiyon'], door: ['door', 'darwaza', 'darwaze', 'darwaja', 'darwaje'], wardrobe: ['wardrobe', 'almirah', 'almari', 'cupboard', 'closet'],
  plant: ['plant', 'paudha', 'paudhe'], light: ['light', 'lights', 'batti'],
  mandap: ['mandap', 'mandapam'], stage: ['stage', 'manch'], backdrop: ['backdrop'], gate: ['gate']
};
// The type that stands for each family when something is added or coloured
const FAMILY_TYPE = { sofa: 'sofa_3', bed: 'bed_double', chair: 'dining_chair', table: 'dining_table', tv: 'wall_tv', window: 'window', door: 'door', wardrobe: 'wardrobe', plant: 'plant_fig', light: 'ring_light', mandap: 'mandap_classic', stage: 'stage_platform', backdrop: 'backdrop_drape', gate: 'gate_floral' };
// Members nobody means by the plain word as long as there is a better one
const NOT_QUITE = { sofa: /armchair|recliner|chaise|single/, chair: /pouf|stool|bench|jhoola|swing|bean_bag/, light: /fan/, table: /workstation/, tv: /unit/ };
const HALL_FAMILY = { sofa: 'sofa', chairs: 'chair', tables: 'table', stage: 'stage', lights: 'light', buffet: 'buffet', arch: 'backdrop' };
const familyOf = type => (Furniture.ITEMS[type] && Furniture.ITEMS[type].family) || type;
const familyOfWord = w => Object.keys(FAMILY_WORDS).find(f => FAMILY_WORDS[f].includes(w) || FAMILY_WORDS[f].includes(w.replace(/e?s$/, '')));

const WALL_WORDS = ['wall', 'deewar', 'diwar', 'deewaar', 'divar', 'deewaare', 'deeware', 'deewaren', 'diware', 'diwaren', 'deewarein', 'diwarein', 'deewaron', 'diwaron'];
const NOT = /\b(mat|nahi|nahin|not|don't|dont|never|na karo|bina)\b/;
const THIS = /\b(isko|ise|isse|iska|iski|iske|yeh|ye|usko|use|uska|uski|inko|isko|isako|isaka|isaki|this|selected)\b/;
const TURN = /\b(rotate|turn|spin|flip|ghum\w*|ghoom\w*|modo|mod do|palat\w*|ulta|rotet|roteshan|rotation)\b/;
const EVERY = /\b(all|sab|sabhi|saare|saari|sari|sare|dono|donon|teeno|both|every|each|charo|chaaro)\b/;
const FRAME = /\b(frames?|legs?|pair|paer|pairon|paye|paaye|taang\w*|tange?|border|kinar\w*|chaukhat)\b/g;
const SIDES = {
  back: /\b(mere (peeche|piche|pichhe)|behind me)\b/, front: /\b(saamne|samne|samane|saamane|front|opposite|peeche|piche|pichhe|pichhli|pichli|back|behind)\b/, left: /\b(left|baa?yi?n?|baaye?n?|baa?yee|ulte haath)\b/, right: /\b(right|daa?yi?n?|daaye?n?|daa?yee|dahini|seedhe haath)\b/,
  n: /\b(north|uttar)\b/, e: /\b(east|purab|poorab)\b/, s: /\b(south|dakshin)\b/, w: /\b(west|pashchim|paschim)\b/
};
const ORDER = { 1: /\b(first|1st|pehl[aie]|pahl[aie]|pahal[aie])\b/, 2: /\b(second|2nd|d[ou]+sr[aie]|dusar[aie])\b/, 3: /\b(third|3rd|t[ei]+sr[aie]|tisar[aie])\b/, 4: /\b(fourth|4th|chauth[aie])\b/ };
// Shapes and kinds: how they are said, and how the catalogue names them
const KINDS = {
  'L shape': [/\bl[\s-]*(shaped?|shep|aakaar|aakar|akar|type|wal[aie])\b|\bcorner sofa\b/, /\bl[\s-]?shape|\bcorner\b|sectional/], 'U shape': [/\bu[\s-]*(shaped?|shep|aakaar|aakar|akar|type|wal[aie])\b/, /\bu[\s-]?shape/],
  '1 seat': [/\b(1|one|ek|single)[\s-]*(seat(er)?s?|sitar)\b/, /\b(1|one|single)[\s-]?seat|\bsingle\b|armchair/], '2 seats': [/\b(2|two|do)[\s-]*(seat(er)?s?|sitar)\b/, /\b(2|two)[\s-]?seat|loveseat/], '3 seats': [/\b(3|three|teen)[\s-]*(seat(er)?s?|sitar)\b/, /\b(3|three)[\s-]?seat/],
  '4 seats': [/\b(4|four|char|chaar)[\s-]*(seat(er)?s?|sitar)\b/, /\b(4|four)[\s-]?seat/], '6 seats': [/\b(6|six|chhe)[\s-]*(seat(er)?s?|sitar)\b/, /\b(6|six)[\s-]?seat/], '8 seats': [/\b(8|eight|aath)[\s-]*(seat(er)?s?|sitar)\b/, /\b(8|eight)[\s-]?(seat|chair)/],
  round: [/\b(gol|golai|round|circular)\b/, /\b(round|circular)\b/], square: [/\b(square|chaukor|chokor)\b/, /\bsquare\b/], rectangle: [/\b(rectang\w+|aayat\w*)\b/, /rectang|\b6 seats\b/], oval: [/\b(oval|anda\w*)\b/, /\boval\b/],
  glass: [/\b(glass|ka+nch)\b/, /\bglass\b/],
  sliding: [/\b(sliding|slide wal[aie]|khisak\w*|sarak\w*)\b/, /\bsliding\b/], single: [/\bsingle\b/, /\bsingle\b|armchair/], double: [/\bdouble\b/, /\bdouble\b/]
};
const BED_SIZE = /\b(super king|king|queen|twin|single|double|kids|kids')\b/;
const LENGTH = '(\\d+(?:\\.\\d+)?)\\s*(feet|feets|foot|ft|fit|fut|meters?|metres?|mtr|mitar|m|cm|inch(?:es)?|in)\\b';
const IN_METRES = u => (/^f/.test(u) ? 0.3048 : /^i/.test(u) ? 0.0254 : u === 'cm' ? 0.01 : 1);
const AXES = { h: /\b(height|high|tall|oonch\w*|unch\w*|uch\w*)\b/, d: /\b(deep|depth|gehr\w*|gahr\w*|gahar\w*)\b/, w: /\b(wide|width|chaud\w*|chaur\w*)\b/, long: /\b(long|length|lamb\w*)\b/ };

const _brandList = () => {
  const names = new Map(), extra = typeof Master !== 'undefined' && Master.brands ? t => Master.brands(t) || [] : () => [];
  Object.entries(Furniture.ITEMS).forEach(([t, d]) => [...(d.brands || []), ...extra(t)].forEach(b => names.set(String(b).toLowerCase(), b)));
  return names;
};

// What a clause asks of one item, whatever item that is. Returns null when nothing is asked.
//   patch  exactly what ItemTools.apply takes
//   like   a kind by name, grow -1 or 1, dim some of w, d, h, long in metres, straight
function readEdit(left, ctx, family) {
  const o = { patch: {} };
  let text = ` ${left} `;
  const take = re => { const m = re.exec(text); if (m) text = text.slice(0, m.index) + ' '.repeat(m[0].length) + text.slice(m.index + m[0].length); return m; };
  if (TURN.test(text) && !/\b(off|on|into)\b/.test(text)) {
    const deg = take(/(\d+)\s*(degrees?|deg|digri|digree|digre|dgree|°)/) || take(/\b(\d{2,3})\b/);
    const by = deg ? +deg[1] : take(/\b(half|aadha|ulta|palat\w*|flip|reverse|poora ulta)\b/) ? 180 : take(/\b(thod[aie]\w*|slightly|little|zara|halka)\b/) ? 15 : 90;
    // Seen from above a positive turn goes to the left, as in ItemTools; people mean the clock's way
    o.patch.turn = /\b(anti|counter)[\s-]*clock\w*/.test(text) || SIDES.left.test(text) ? by : -by;
    text = text.replace(/\b(anti|counter)?[\s-]*clock\w*/, ' ');
  } else if (take(/\b(seedha|sidha|seedhi|sidhi|straight|straighten)\b/)) o.straight = true;

  // Sizes: a TV by inches, a bed by name, anything by feet or metres
  const unit = ctx.unit === 'm' ? 'm' : 'ft', box = take(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:feet|ft|m)?\\s*(?:x|×|\\*|by)\\s*(\\d+(?:\\.\\d+)?)(?:\\s*(?:feet|ft|m)?\\s*(?:x|×|\\*|by)\\s*(\\d+(?:\\.\\d+)?))?\\s*(feet|foot|ft|fit|meters?|metres?|m|cm|inch(?:es)?)?\\b`));
  if (box) {
    const k = IN_METRES(box[4] || (/(?:\d)\s*(ft|feet)/.test(box[0]) ? 'ft' : unit)), n = [1, 2, 3].map(i => (box[i] ? +(box[i] * k).toFixed(3) : 0));
    o.dim = ['window', 'door', 'tv'].includes(family) ? { w: n[0], h: n[1] } : { w: n[0], d: n[1], ...(n[2] ? { h: n[2] } : {}) };
  } else {
    const re = new RegExp(LENGTH, 'g'), all = [];
    let m;
    while ((m = re.exec(text))) all.push(m);
    if (!all.length && !o.patch.turn && Object.values(AXES).some(a => a.test(text)) && (m = /\b(\d+(?:\.\d+)?)\b(?!\s*%)/.exec(text))) all.push(Object.assign([m[0], m[1], unit], { index: m.index }));
    all.forEach((hit, i) => {
      const after = text.slice(hit.index + hit[0].length, i + 1 < all.length ? all[i + 1].index : undefined), before = text.slice(i ? all[i - 1].index + all[i - 1][0].length : 0, hit.index);
      const axis = Object.keys(AXES).find(a => AXES[a].test(before) && all.length === 1) || Object.keys(AXES).find(a => new RegExp(`^\\W*(ki |ka |ke )?(${AXES[a].source})`).test(after)) || Object.keys(AXES).find(a => new RegExp(`(${AXES[a].source})\\W*(ko |is |=|to |ki |ka |rakho )?$`).test(before));
      const metres = +(hit[1] * IN_METRES(hit[2])).toFixed(3);
      if (/^i/.test(hit[2]) && !axis && (family === 'tv' || !family)) o.patch.o = String(+hit[1]);
      else (o.dim = o.dim || {})[axis || 'long'] = metres;
    });
    text = text.replace(re, h => ' '.repeat(h.length));
    if (all.length) Object.values(AXES).forEach(a => { text = text.replace(a, ' '); });
    if (!all.length && family === 'tv' && (m = take(/\b(\d{2,3})\b/)) && +m[1] >= 24 && +m[1] <= 120) o.patch.o = String(+m[1]);
  }
  Object.keys(KINDS).some(k => !['single', 'double'].includes(k) && take(KINDS[k][0]) && (o.like = k));
  if (family === 'bed' || !family) { const b = take(BED_SIZE); if (b) o.patch.o = b[1].replace("'", '').replace(' ', '_'); } else Object.keys(KINDS).slice(-2).some(k => take(KINDS[k][0]) && (o.like = k));
  const kinds = Object.entries(Furniture.ITEMS).filter(([t, d]) => d.variant && (!family || familyOf(t) === family)).flatMap(([, d]) => { const v = d.variant.toLowerCase(); return [v, ...v.split(/, /)]; }).filter(v => v.length > 3 && !COMMAND_COLORS[v]);
  if (!o.like) o.like = kinds.sort((a, b) => b.length - a.length).find(v => take(new RegExp(`\\b${esc(v)}\\b`)));
  if (!o.like && /\b(type|model|design|shape|style|kism)\b/.test(text) && /\b(badl\w*|badal\w*|change|dusr\w*|doosr\w*|another|next|agl\w*)\b/.test(text)) o.like = 'next';
  if (!o.like) delete o.like;
  if (!o.dim && take(/\b(bigger|larger|enlarge|bad[aie]|badh\w*|badaa)\b/)) o.grow = 1; else if (!o.dim && take(/\b(smaller|chh?ot[aie]|shrink)\b/)) o.grow = -1;
  const size = !o.patch.o && !o.grow && take(/\b(small|medium|large)\b/);
  if (size) o.patch.o = size[1];

  // Brand: a known name, or any word next to "brand"
  const brands = _brandList(), known = [...brands.keys()].sort((a, b) => b.length - a.length).find(b => take(new RegExp(`(?<![\\w])${esc(b)}(?![\\w])`)));
  if (known) o.patch.b = brands.get(known); else if (brands.has('xiaomi') && take(/\bmi\b/)) o.patch.b = brands.get('xiaomi'); else {
    const said = /\bbrand\s+(?:ko\s+|is\s+|to\s+)?([\w&]{2,30})/.exec(text) || /\b([\w&]{2,30})\s+(?:brand|company)\b/.exec(text);
    if (said && !/^(ka|ki|ke|ko|kya|kaun|kis|change|badlo|badal|karo|kar|the|a|do|name|konsa|kaunsa|dusra|which|what)$/.test(said[1])) o.patch.b = said[1].replace(/^./, c => c.toUpperCase());
  }

  // "frame kala": the colour next to a word for the frame or legs is the second colour
  const colors = findNames(text, Object.fromEntries(Object.keys(COMMAND_COLORS).map(c => [c, [c]]))).found, parts = [...text.matchAll(FRAME)];
  if (parts.length && colors.length) {
    const p = parts[0], end = p.index + p[0].length, after = colors.find(c => c.at >= end), before = colors.filter(c => c.at < p.index).pop();
    const tight = before && /^\s*$/.test(text.slice(before.at + before.len, p.index)), hit = tight && (colors.length === 1 || !after || colors.indexOf(before) !== 0 || !/^\s*$/.test(text.slice(end, after.at))) ? before : after || before;
    o.patch.c2 = COMMAND_COLORS[hit.id];
    colors.splice(colors.indexOf(hit), 1);
  }
  if (colors.length) o.patch.c = COMMAND_COLORS[colors[0].id];
  return Object.keys(o.patch).length || o.like || o.grow || o.dim || o.straight ? o : null;
}

const WHICH_SIDE = /\b(left|right|baa?ya|baaya|baayi|bayi|daa?ya|daaya|daayi|dayi)\w*\s+(wal[aie]|side wal[aie]|one)/;
// Which of several: "doosra bed", "left wala sofa", "sab chairs". Undefined when not said.
function readWhich(text, word) {
  if (EVERY.test(text) || /(?:[^s]s|iyan|iya|iyon)$/.test(word || '')) return 'all';
  const n = Object.keys(ORDER).find(k => ORDER[k].test(text));
  if (n) return +n;
  const side = WHICH_SIDE.exec(text);
  return side ? (/^(l|b)/.test(side[1]) ? 'left' : 'right') : undefined;
}

const FINISH_WORDS = { brick: /\b(bricks?|eent\w*|int|eet)\b/, panelling: /\b(panel\w*|moulding)\b/, texture: /\b(textur\w*|tekschar)\b/, stripes: /\b(strip\w*|dhari\w*|line wal\w*)\b/, damask: /\b(floral|flowers?|phool\w*|damask)\b/, leaves: /\b(leaf|leaves|patt[aeio]\w*)\b/, geometric: /\b(geometric\w*|geometry)\b/, wallpaper: /\b(wall[\s-]?papers?|valapepar)\b/, paint: /\b(plain|paint|simple|saad[aie])\b/ };

// "saamne wali deewar neeli karo", "tv wali wall par brick", "deewar furniture se match karo"
function parseWall(clause, ctx, names) {
  const chosen = ctx.wall && !ctx.last && !names.found.length; // a wall was clicked: "isko neela karo"
  const wallName = chosen || names.found.find(n => n.id === 'wall') || /\bwall[\s-]?papers?\b/.test(clause);
  if (!wallName || NOT.test(clause)) return null;
  const others = names.found.filter(n => n.id !== 'wall'), left = names.left, o = { op: 'wall' };
  if (/\b(match|matching|mail)\b|furniture ke hisaab/.test(left)) return [{ op: 'wall', side: 'all', match: true }];
  const color = findNames(left, Object.fromEntries(Object.keys(COMMAND_COLORS).map(c => [c, [c]]))).found[0];
  const finish = Object.keys(FINISH_WORDS).find(f => FINISH_WORDS[f].test(clause.replace(/\bwallpaper/, m => (Object.keys(FINISH_WORDS).some(k => k !== 'wallpaper' && FINISH_WORDS[k].test(clause)) ? ' ' : m))));
  if (!color && !finish) return null;
  // "left wall" is the wall with that name in the panel; "baayi wali deewar" the one on the left now
  const named = /\b(left|right|front|back) wall\b/.exec(clause), side = named ? { left: 'w', right: 'e', front: 's', back: 'n' }[named[1]] : Object.keys(SIDES).find(k => SIDES[k].test(left));
  if (others.length) {
    if (!/\b(wal[aie]|vali|behind|peeche|piche|pichhe|with|near|paas)\b/.test(left)) return null;
    o.by = itemTarget(others[0], clause);
  } else if (side) o.side = side;
  if (!finish && !o.side && !o.by && !chosen) return null; // all walls in one colour: the plain colour command
  if (!o.side && !o.by) o.side = chosen ? ctx.wall : 'all';
  if (color) o.c = COMMAND_COLORS[color.id];
  if (finish) o.f = finish;
  return [o];
}

// The word used decides: "bed" is the family, "double bed" the type
const itemTarget = (n, clause) => { const f = familyOfWord(clause.slice(n.at, n.at + n.len)); return f && (familyOf(n.id) === f || familyOfWord(f)) && Object.keys(Furniture.ITEMS).some(t => familyOf(t) === f) ? f : n.id; };

const ASK = {
  price: /\b(price|prices|daam|dam|kimat|keemat|qeemat|kimmat|rate|cost|costs|kitne (?:ka|ki|ke|rupaye|mein|me)|kitane (?:ka|ki|ke)|how much|kharcha|total)\b/,
  fits: /\b(aa?yeg[aie]|aa?eg[aie]|aa?yenge|aa?enge|aa? jaa?yeg[aie]|samayeg[aie]|samaeg[aie]|jagah|space for|will .*\bfit|does .*\bfit|can .*\bfit|fit (?:ho|hog|hai|aa)\w*)\b/,
  count: /\b(kita?n[aie] (?!(?:ka|ki|ke|mein|me|rupaye)\b).*\b(?:hai|hain)|how many)\b/,
  size: /\b(size kya|kya size|kitn[aie] (?:bad[aie]|lamb[aie]|chaud[aie]|oonch[aie])|what size|how (?:big|wide|long|tall)|size kitn[aie]|what is the size)\b/,
  kinds: /\b((?:kaun|kon|kis|kitne|kitni|which|what)[\s-]*(?:se|si|sa|ke)?\s*(?:\w+\s+)?(?:type|types|tarah|kism|models?|brands?|sizes?|options?|kinds?))\b/
};
function parseQuestion(clause, ctx, names) {
  const left = names.left, target = names.found[0], money = parseMoney(clause);
  if (/\b(set|badlo|badal|change|kar do|karo|karna|rakho|banao|make)\b/.test(clause) && !/\bkya\b/.test(clause)) return null;
  const part = target && ctx.hall && HALL_PARTS[target.id] ? { part: target.id } : target ? { target: itemTarget(target, clause) } : THIS.test(clause) ? { target: ctx.last || 'selected' } : null;
  const about = ['kinds', 'size', 'fits', 'count', 'price'].find(k => ASK[k].test(clause));
  if (!about) return null;
  if (about === 'price') {
    if (money || (/\bbudget\b/.test(clause) && !/\b(kitna|kya|what)\b/.test(clause)) || ADDING.test(left)) return null;
    if (!part) return /\b(total|kitna|kitne|kharcha|how much|kya)\b/.test(clause) ? [{ op: 'ask', about: 'total' }] : null;
  }
  if (!part) return about === 'size' && /\b(room|kamra|hall|office|bedroom|kitchen)\b/.test(clause) ? [{ op: 'ask', about: 'room' }] : null;
  if (part.part && about !== 'price' && about !== 'count') return null;
  const family = part.target && part.target !== 'selected' ? (Furniture.ITEMS[part.target] ? familyOf(part.target) : part.target) : ctx.selected ? familyOf(ctx.selected) : null;
  const edit = part.target ? readEdit(left, ctx, family) : null;
  return [{ op: 'ask', about, ...part, ...(edit ? { patch: edit.patch, ...(edit.like && { like: edit.like }), ...(edit.dim && { dim: edit.dim }) } : {}) }];
}

const ADDING = /\b(add|lagao|lagado|jodo|jod|insert|place|put|daalo|dalo|daal)\b/;
function parseItem(clause, ctx, names) {
  if (NOT.test(clause)) return null;
  const left = names.left, items = names.found.filter(n => n.id !== 'wall'), first = items[0];
  if (names.found.length > 1 && names.found.some(n => n.id === 'wall')) return null;
  if (names.found.length === 1 && !first) return null;
  const chosen = ctx.selected ? familyOf(ctx.selected) : null;
  // In a hall "sofa" is the one on the stage, unless a loose sofa is selected
  if (first && ctx.hall && HALL_PARTS[first.id] && HALL_FAMILY[first.id] !== chosen) return null;
  const tie = n => /^\s*(ko|ka|ki|ke)\b/.test(clause.slice(n.at + n.len));
  // "khidki ka parda hatao": the curtain is a choice of the window, not a thing of its own
  const drape = !ctx.hall && /\b(curtains?|parda|parde|pardo|blinds?)\b/.exec(clause);
  if (drape && items.every(n => familyOf(n.id) === 'window') && (RE.remove.test(left) || (!colorIn(left) && RE.add.test(left)) || /blind/.test(drape[0]))) return [{ op: 'item', target: 'window', ...(EVERY.test(left) || /\bwindows|khidkiy/.test(clause) ? { which: 'all' } : {}), patch: { o: RE.remove.test(left) ? 'plain' : /blind/.test(drape[0]) ? 'blind' : 'curtain' } }];
  // "chair ko office chair banao", "sofa ki jagah L shape sofa"
  if (items.length === 2 && (tie(first) || (/\b(karo|kar|kardo|banao|bana|make|change|badlo)\b/.test(left) && !ADDING.test(left) && familyOfWord(clause.slice(first.at, first.at + first.len)))) && items[0].id !== items[1].id && familyOf(first.id) === familyOf(items[1].id) && !RE.remove.test(left)) return [{ op: 'item', target: itemTarget(first, clause), patch: { t: items[1].id } }];
  if (items.length > 1) return null;
  const said = THIS.test(left), word = first && clause.slice(first.at, first.at + first.len);
  if (!first && !said && !ctx.last && !ctx.selected && !TURN.test(left)) return null;
  if (!first && /\b(room|kamra|kamre|hall|floor|farsh|ceiling|chhat|theme|light|lights|budget)\b/.test(left)) return null;
  const target = first ? (ctx.hall && HALL_PARTS[first.id] ? HALL_FAMILY[first.id] : itemTarget(first, clause)) : (ctx.last && !(said && ctx.selected && !ctx.lastNamed) ? ctx.last : 'selected');
  const family = target === 'selected' ? chosen : Furniture.ITEMS[target] ? familyOf(target) : target;
  const which = readWhich(left, word);
  if (!TURN.test(left) && /\b(copy|duplicate|kopi)\b/.test(left)) return [{ op: 'copy', target, ...(which !== undefined && { which }) }];
  if (RE.remove.test(left)) return first || (!said && !ctx.last) || /\b(frame|legs?|brand)\b/.test(left) ? null : [{ op: 'remove', item: target, count: Infinity }];
  const tied = first && tie(first), text = left.replace(WHICH_SIDE, h => ' '.repeat(h.length));
  // "blue sofa ko red karo", "king size bed ko ghumao": what stands before the name only describes it
  const after = tied && readEdit(' '.repeat(first.at) + text.slice(first.at), ctx, family), edit = after || readEdit(text, ctx, family);
  if (!edit) return null;
  const { patch } = edit, keys = [...Object.keys(patch), ...Object.keys(edit).filter(k => k !== 'patch')];
  if (!first && patch.b && keys.length === 1 && !said && !ctx.last && !ctx.selected) return null;
  // "65 inch tv lagao" is a new one; "tv ko 65 inch karo" is the one that is there
  if (first && !tied && patch.turn === undefined && !edit.straight && (ADDING.test(left) || /\b(laga|rakho|rakh|daal|dal)\b/.test(left) && !/\bkar\w*\b/.test(left))) {
    const seats = edit.like && /^(\d) seat/.exec(edit.like), text = seats ? left.replace(KINDS[edit.like][0], ' ') : left;
    const count = /^\s*(\d+)\b(?!\s*(?:inch|in\b|feet|foot|ft|fit|m\b|cm|x|by|degree|seat))/.exec(text) || /\b(ek|do|teen|char|two|three|four)\b(?=.*\S)/.exec(text.slice(0, first.at));
    return [{ op: 'add', item: first.id, count: count ? +count[1] || { ...NUMBER_WORDS, do: 2 }[count[1]] : 1, ...(patch.c !== undefined && { color: patch.c }), ...edit }];
  }
  if (keys.length === 1 && patch.c !== undefined && first) {
    // The colour of a window is its frame; the cloth is asked for as "parda"
    if (family === 'window' && !drape) edit.patch = { c2: patch.c };
    else if (!after || !colorIn(text.slice(0, first.at))) return null; // a plain colour: the older command below
  }
  const wish = /\b(chahiye|chahie|need|want)\b/.test(left);
  return [{ op: 'item', target, ...(which !== undefined && { which }), ...edit, ...(wish && first && { orAdd: first.id }) }];
}

const colorIn = text => findNames(text, Object.fromEntries(Object.keys(COMMAND_COLORS).map(c => [c, [c]]))).found[0];

function parseClause(clause, ctx) {
  const ops = [];
  if (/^\s*(undo|wapas|wapas karo|pehle jaisa( kar do)?)\s*$/.test(clause)) return [{ op: 'undo' }];
  if (/^\s*(redo)\s*$/.test(clause)) return [{ op: 'redo' }];
  if (/\b(lock|chart|research|search)\b/.test(clause)) return null;
  // "bed mat ghumao", "sofa mat hatao": asked not to do it, so nothing is done
  if (/\b(mat|nahi|nahin|not|don't|dont|never)\b/.test(clause) && (TURN.test(clause) || /\b(hata\w*|nikal\w*|remove|delete|badl\w*|change|karo|kar do|karna)\b/.test(clause))) return null;
  // "queen bed" is a bed in the size queen
  const plainBed = w => !(Furniture.ITEMS.bed_double.options && /^(king|queen|double) bed$/.test(w));
  const words = { ...ctx.items, ...Object.fromEntries(Object.entries(FAMILY_WORDS).filter(([f]) => ctx.items[FAMILY_TYPE[f]]).map(([f, w]) => [FAMILY_TYPE[f], [...new Set([...ctx.items[FAMILY_TYPE[f]], ...w])].filter(plainBed)])) };
  // "bed room" is a room, and "wallpaper" is not a wall
  const spoken = findNames(/\bbed room\b/.test(clause) ? clause.replace(/\bbed room\b/, 'bedroom ') : clause, ctx.hall ? { ...HALL_PARTS, wall: WALL_WORDS, ...words, ...HALL_PARTS } : { ...words, wall: WALL_WORDS });
  const item = parseQuestion(clause, ctx, spoken) || parseWall(clause, ctx, spoken) || (parseMoney(clause) ? null : parseItem(clause, ctx, spoken));
  if (item) return item;
  // "deewar par tv lagao" puts up a TV, "sofa ke paas lamp lagao" a lamp
  const onWall = spoken.found.length === 2 && spoken.found.some(n => n.id === 'wall') && RE.add.test(spoken.left) && spoken.found.find(n => n.id !== 'wall');
  if (onWall && familyOf(onWall.id) === 'tv' && /^\s*ko\b/.test(clause.slice(onWall.at + onWall.len))) return [{ op: 'item', target: 'tv', like: 'on the wall', patch: {} }];
  if (onWall && !RE.remove.test(spoken.left) && !(ctx.hall && HALL_PARTS[onWall.id])) { const side = Object.keys(SIDES).find(k => SIDES[k].test(spoken.left)); return [{ op: 'add', item: onWall.id, count: 1, ...(side && { side }) }]; }
  const putting = ADDING.test(spoken.left) || /\brakh\w*\b/.test(spoken.left);
  const near = spoken.found.length === 2 && putting && !colorIn(spoken.left) && /\b(ke (paas|saamne|samne|upar|neeche|niche|peeche|piche|side|bagal|beech|sath|saath|liye|lie)|par|pe|near|beside|next to|behind|in front of|under|on)\b/.exec(spoken.left);
  if (near && /^\s*ko\b/.test(clause.slice(spoken.found[0].at + spoken.found[0].len))) return null; // "sofa ko khidki ke paas rakho" moves it, which only the mouse can
  // The new thing comes last in Hindi and first in English; the other one may also be a part of the hall
  const fresh = near && spoken.found[/^(ke|par|pe)\b/.test(near[1]) ? 1 : 0].id;
  if (fresh && ctx.items[fresh] && !(ctx.hall && HALL_PARTS[fresh])) return [{ op: 'add', item: fresh, count: countIn(spoken.left) || 1, near: true }];
  ctx = { ...ctx, items: words };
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
  const targets = ctx.hall ? { ...HALL_PARTS, wall: WALL_WORDS, ...ctx.items, ...HALL_PARTS } : { ...ctx.items, wall: WALL_WORDS };
  const names = findNames(clause, targets), removing = RE.remove.test(names.left);
  const colors = findNames(names.left, Object.fromEntries(Object.keys(COMMAND_COLORS).map(c => [c, [c]])));
  const adding = RE.add.test(names.left);
  if (colors.found.length && names.found.length && !removing) {
    if (/\b(ring|frame|design|style|pattern|theme|marble|wood|carpet|background)s?\b/.test(clause)) return null;
    const colorFirst = colors.found[0].at < names.found[0].at;
    if (adding && !HALL_PARTS[names.found[0].id] && names.found[0].id !== 'wall') return [{ op: 'add', item: names.found[0].id, count: countIn(names.left) || 1, color: COMMAND_COLORS[colors.found[0].id] }];
    // "stage ka parda gulabi": the curtain is meant, the stage only says which
    names.found.filter(n => n.id !== 'stage' || names.found.length === 1).forEach(n => {
      const c = colorFirst ? colors.found.filter(x => x.at < n.at).pop() : colors.found.find(x => x.at > n.at);
      const which = readWhich(names.left, clause.slice(n.at, n.at + n.len));
      if (c) ops.push({ op: 'color', target: n.id === 'tables' ? 'cloth' : n.id, color: COMMAND_COLORS[c.id], ...(which !== undefined && !HALL_PARTS[n.id] && n.id !== 'wall' && { which }), ...(ctx.items[n.id] && { said: itemTarget(n, clause) }) });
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
  if (removing) { const which = readWhich(names.left, clause.slice(target.at, target.at + target.len)); return [{ op: 'remove', item: target.id, count: n || Infinity, ...(which !== undefined && { which }), said: itemTarget(target, clause) }]; }
  const bare = clause.replace(clause.slice(target.at, target.at + target.len), '').replace(/\b(\d+|one|two|ek|a|an|please|karo|kar|do|me|mein|in|the|room|bhai)\b/g, '').trim() === '';
  return adding || bare ? [{ op: 'add', item: target.id, count: n || 1, ...(bare && !adding && !n && { bare: true }) }] : null;
}

// "L shape room" and inner walls. A wall is also something to paint or to hang things
// on, so an inner wall is only meant when every other word is a plain filler word.
function parseShape(clause, ctx) {
  const L = /\bl[\s-]*(shaped?|aakaar|aakar|akar)\b/, names = findNames(clause, { ...(ctx.hall ? HALL_PARTS : {}), ...ctx.items, wall: WALL_WORDS });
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

// Hindi letters spelled out by sound (toLatin in language.js) come out like this
const SPELLED = { saimasang: 'samsung', samasang: 'samsung', elaji: 'lg', soni: 'sony', shaomi: 'xiaomi', buth: 'booth', vala: 'wala', vali: 'wali', vale: 'wale' };

function parseCommand(text, ctx) {
  const items = ctx.items || Object.fromEntries(Object.entries(Furniture.ITEMS).map(([id, d]) => [id, d.words]));
  const clauses = text.toLowerCase().replace(/[a-z]+/g, w => (Object.prototype.hasOwnProperty.call(SPELLED, w) ? SPELLED[w] : w)).replace(/(\d)\s*(?:"|”|''|″)/g, '$1 inch ').replace(/[“”"]/g, '').split(/[;\n!?]+|,(?!\d)|\.(?!\d)|\band\b|(?<!\bek )\baur\b(?! ek)|\bwith\b|\bphir\b|\bthen\b/).map(c => c.trim()).filter(Boolean).flatMap(c => {
    // "2 speaker aur ek dj booth lagao" is two requests; "bed ke paas aur ek lamp lagao" is one
    const two = /^(.*\S)\s+aur\s+(ek\b.*)$/.exec(c), words = { ...HALL_PARTS, ...items, ...FAMILY_WORDS };
    return two && !/\b(paas|saath|sath|saamne|samne|upar|bagal|par|pe|me|mein)$/.test(two[1]) && findNames(two[1], words).found.length && findNames(two[2], words).found.length ? [two[1], two[2]] : [c];
  });
  const ops = [], rest = [];
  let last = null; // the item the clause before was about
  clauses.forEach(c => {
    if (/^(please|bhai|sangeet|shaadi|wedding|haldi|mehe?ndi|reception|royal wedding)( function| rang| colou?r| ceremony)?$/.test(c)) { if (/haldi|mehe?ndi/.test(c)) ops.push({ op: 'theme', theme: 'vedic_saffron_marigold' }); return; }
    const got = parseClause(c, { ...ctx, items, last: last && last.target, lastNamed: !!last });
    if (!got) { rest.push(c); return; }
    // "sofa aur bed ko ghumao": the first name waited for its verb
    const prev = ops[ops.length - 1], verb = got[0];
    if (prev && prev.bare && ['item', 'color', 'remove'].includes(verb.op) && verb.item !== 'selected' && !(verb.patch && (verb.patch.o || verb.patch.t || verb.patch.b)) && !verb.like && !verb.dim) {
      const said = familyOf(prev.item) in FAMILY_WORDS && FAMILY_TYPE[familyOf(prev.item)] === prev.item ? familyOf(prev.item) : prev.item;
      ops[ops.length - 1] = verb.op === 'item' ? { ...verb, target: said } : verb.op === 'remove' ? { ...verb, item: prev.item, said } : { ...verb, target: prev.item, said };
    }
    ops.push(...got);
    got.forEach(o => { const t = o.op === 'item' || o.op === 'copy' ? o.target : o.said || (o.op === 'add' && o.item); if (t) last = { target: t }; else if (o.op !== 'ask') last = null; });
  });
  ops.forEach(o => { delete o.bare; });
  // A budget is set before the design is fitted to it, whatever the order typed
  ops.sort((a, b) => (a.op === 'fit') - (b.op === 'fit') || (b.op === 'room') - (a.op === 'room'));
  return { ops, rest: rest.join(', ') };
}

// ----------------------------------------------------------------- doing it
const lower = name => name.toLowerCase().replace(/\b(tv|led|dj|ac)\b/g, x => x.toUpperCase()).replace(/\b([lu]) shape/g, (m, x) => `${x.toUpperCase()} shape`);
// "2 speakers on a stand"
const plural = (n, name) => { const [, thing, more] = /^(.*?)( (?:on|with|for|of|without) .*)?$/.exec(lower(name)); return `${n} ${thing}${n === 1 || /s$/.test(thing) ? '' : 's'}${more || ''}`; };
function runCommands(text) {
  const chosen = answerChoice(text);
  if (chosen) return chosen;
  closeChoice();
  const sel = selectedId && sceneState.items.find(it => it.id === selectedId);
  const { ops, rest } = parseCommand(toLatin(text), { hall: isHall(), unit: lengthUnit, selected: sel ? sel.t : null, wall: (typeof WallTools !== 'undefined' && WallTools.selected && WallTools.selected()) || null });
  return { ...runOps(ops), rest };
}

// Does the requests one by one. When it is not clear which item is meant, it stops
// and asks; the answer carries on with what is left. asked: true in that case.
// unchanged: true when the design is as it was, so there is nothing to undo.
function runOps(ops) {
  const done = [], was = JSON.stringify(sceneState);
  let asked = false, edits = 0;
  ops.every((o, i) => {
    const got = doOp(o);
    if (got && got.ask) { asked = true; askWhich(got.ask, ops.slice(i), got.name); return false; }
    if (got) done.push(got);
    if (o.op !== 'ask') edits++;
    return true;
  });
  if (edits) { refreshScene(); if (selectedId) selectItem(findItem(selectedId) ? selectedId : null); else syncItemList(); } // a chosen wall stays chosen
  return { done: done.filter(Boolean), asked, unchanged: JSON.stringify(sceneState) === was };
}

function doOp(o) {
  const done = [];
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
    } else if (o.op === 'color') { const r = recolor(o); if (r && r.ask) return r; done.push(r); }
    else if (o.op === 'add') {
      let n = 0;
      const over = o.color !== undefined && Furniture.ITEMS[o.item].colors ? { c: o.color } : {}, made = newItem(o), notes = [];
      for (let i = 0; i < Math.min(o.count, 30); i++) { const it = addItem(made.t, { ...over, ...made.over }); if (it) { n++; selectedId = it.id; if (o.side) hangOn(it, sideWall(o.side)); if (!i && clashOf(it)) notes.push('no free space, so it overlaps'); } }
      if (o.near) notes.push('drag it to its place');
      const said = [optionNames(made.t) && made.over.o && Furniture.optionOf(Furniture.ITEMS[made.t], made.over.o).label, made.over.b].filter(Boolean).join(', ');
      done.push(`Added ${plural(n, itemLabel(findItem(selectedId) || { t: made.t }))}${said ? `, ${said}` : ''}${notes.length ? ` (${notes.join('; ')})` : ''}${made.note ? `. ${made.note}` : ''}`);
    } else if (o.op === 'remove') {
      const pool = itemsOf(o.said || o.item), few = Number.isFinite(o.count) && o.count < pool.length;
      const got = few ? { items: pool.slice(-o.count) } : Number.isFinite(o.count) ? { items: pool } : pickItems(o.said || o.item, o.which, o.id);
      if (!got.items) return got.ask ? got : got.none;
      const gone = new Set(got.items.map(it => it.id)), name = Furniture.ITEMS[got.items[0].t] ? Furniture.ITEMS[got.items[0].t].name : 'item', mixed = got.items.some(it => it.t !== got.items[0].t);
      sceneState.items = sceneState.items.filter(it => !gone.has(it.id));
      done.push(`Removed ${mixed ? `${gone.size} ${familyName(o.said || o.item)}${gone.size > 1 ? 's' : ''}` : plural(gone.size, name)}`);
    } else if (o.op === 'item') return editItems(o);
    else if (o.op === 'wall') return paintWall(o);
    else if (o.op === 'ask') return answer(o);
    else if (o.op === 'copy') {
      const got = pickItems(o.target, o.which);
      if (!got.items) return got.ask ? got : got.none;
      got.items.forEach(it => duplicateItem(it.id));
      done.push(`Copied ${plural(got.items.length, itemLabel(got.items[0]))}`);
    }
  return done.filter(Boolean).join(', ');
}

// ---------------------------------------------------------- finding the item meant
const familyName = target => (target === 'selected' ? 'item' : Furniture.ITEMS[target] ? Furniture.ITEMS[target].name.split(',')[0].toLowerCase() : target === 'tv' ? 'TV' : target);
const itemLabel = it => itemDef(it).name.split(',')[0];
function itemsOf(target) {
  const items = sceneState.items, word = new RegExp(`\\b${esc(target)}\\b`);
  if (Furniture.ITEMS[target]) {
    // "dining table" is also the round one, when there is no plain one
    const same = items.filter(it => it.t === target), group = t => `${familyOf(t)}|${String((Furniture.ITEMS[t] || {}).variant || t).split(',')[0]}`;
    return same.length ? same : items.filter(it => group(it.t) === group(target));
  }
  const all = items.filter(it => familyOf(it.t) === target), exact = NOT_QUITE[target] ? all.filter(it => !NOT_QUITE[target].test(it.t)) : all;
  return exact.length ? exact : all.length ? all : items.filter(it => (Furniture.ITEMS[it.t] || { words: [] }).words.some(w => word.test(w)));
}
// Left to right as they stand on the screen, so "doosra bed" is the one labelled 2
function inViewOrder(items) {
  const x = it => { const p = itemPoint(it); return p && Number.isFinite(p.x) ? p.x : 0; };
  return items.map((it, i) => [x(it), i, it]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(a => a[2]);
}
// { items } when it is clear what is meant, { ask } when the user has to choose, { none } with a reason
function pickItems(target, which, id) {
  const sel = selectedId && findItem(selectedId);
  if (id) { const it = sceneState.items.find(o => o.id === id); if (it) return { items: [it] }; }
  if (target === 'selected') return sel ? { items: [sel] } : { none: 'Click the item first, or say its name' };
  const all = itemsOf(target);
  if (!all.length) return { none: `There is no ${familyName(target)} here` };
  if (which === 'all' || all.length === 1) return { items: all };
  const row = inViewOrder(all);
  if (which === 'left') return { items: [row[0]] };
  if (which === 'right') return { items: [row[row.length - 1]] };
  if (which) return which <= row.length ? { items: [row[which - 1]] } : { none: `There are only ${row.length} here` };
  // The selected one, also an armchair when "sofa" is said
  if (sel && !sel.len && (sel.t === target || familyOf(sel.t) === target)) return { items: [sel] };
  return { ask: row, name: familyName(target) };
}

// ------------------------------------------------------------- changing the item
// The kind in a family that fits a name such as "L shape", nearest in size to the item
function kindLike(family, like, it) {
  const kinds = Object.keys(Furniture.ITEMS).filter(t => familyOf(t) === family && !(typeof Master !== 'undefined' && Master.off && Master.off(t)));
  if (like === 'next') return kinds[(kinds.indexOf(it.t) + 1) % kinds.length];
  const re = KINDS[like] ? KINDS[like][1] : new RegExp(`\\b${esc(like.toLowerCase())}\\b`), area = d => d.size[0] * d.size[1], now = it ? area(itemDef(it)) : 0;
  const score = t => { const d = Furniture.ITEMS[t]; return re.test(String(d.variant || '').toLowerCase()) ? 3 : re.test(d.name.toLowerCase()) ? 2 : (d.words || []).some(w => re.test(w)) ? 1 : 0; };
  const first = t => String((Furniture.ITEMS[t] || {}).variant || '').split(',')[0], kin = t => (first(t) === first(it.t) ? 1 : 0); // a dining table becomes another dining table
  return kinds.filter(score).sort((a, b) => score(b) - score(a) || (it ? kin(b) - kin(a) || Math.abs(area(Furniture.ITEMS[a]) - now) - Math.abs(area(Furniture.ITEMS[b]) - now) : 0))[0];
}
// A size by name: { o }, or { t, o } when another kind of the family has it, or null
function optionLike(type, want) {
  const match = o => { const a = `${o.id} ${o.label || ''}`.toLowerCase().replace(/_/g, ' '), w = String(want).toLowerCase().replace(/_/g, ' '); return o.id === want ? 3 : a.startsWith(`${w} `) ? 2 : new RegExp(`\\b${esc(w)}\\b`).test(a) && !/super/.test(a) ? 1 : 0; };
  const best = t => (Furniture.ITEMS[t].options || []).filter(match).sort((a, b) => match(b) - match(a))[0];
  const own = best(type);
  if (own) return { o: own.id };
  const other = Object.keys(Furniture.ITEMS).filter(t => t !== type && familyOf(t) === familyOf(type) && best(t))[0];
  if (other) return { t: other, o: best(other).id };
  const kind = KINDS[want] && kindLike(familyOf(type), want);
  return kind ? { t: kind } : null;
}
const optionNames = type => (Furniture.ITEMS[type].options || []).map(o => o.label || o.id).join(', ');
// "L shape, left" and "L shape, right" are one kind here; a long list is cut
const kindNames = family => { const all = [...new Set(Object.keys(Furniture.ITEMS).filter(t => familyOf(t) === family).map(t => String(Furniture.ITEMS[t].variant || Furniture.ITEMS[t].name).split(/[,(]/)[0].trim()))]; return all.slice(0, 12).join(', ') + (all.length > 12 ? ` and ${all.length - 12} more` : ''); };
const sizeNow = it => (Furniture.sizeOf ? Furniture.sizeOf(it) : itemDef(it).size);
const wallSized = type => (Furniture.takesSize ? Furniture.takesSize(type) : RESIZES.has(type));

// The patch for this very item, or a sentence why it cannot be done
function patchFor(it, o) {
  const def = Furniture.ITEMS[it.t], patch = { ...o.patch }, name = lower(itemLabel(it));
  if (!def) return patch.turn !== undefined || patch.r !== undefined ? { turn: patch.turn || 0 } : 'Your own 3D file can only be turned and moved';
  if ((patch.turn !== undefined || patch.r !== undefined || o.straight) && it.locked) return `The ${name} is locked; unlock it first`;
  if (o.straight) patch.r = Math.round((it.r || 0) / 90) * 90 % 360;
  // "8 seats" and "round" can be a size of the same model
  const own = o.like && KINDS[o.like] && (def.options || []).find(x => KINDS[o.like][1].test(String(x.label).toLowerCase()));
  if (own) { if (own.id === (it.o || def.options[0].id) && !Object.keys(patch).length) return `The ${name} is already like that`; patch.o = own.id; } else if (o.like) {
    const t = kindLike(familyOf(it.t), o.like, it);
    if (!t) return `There is no ${o.like} for the ${name}. Kinds: ${kindNames(familyOf(it.t)) || itemLabel(it)}`;
    if (t === it.t && Object.keys(o).filter(k => !['op', 'target', 'which', 'like', 'patch'].includes(k)).length + Object.keys(patch).length === 0) return `The ${name} is already like that`;
    if (t !== it.t) patch.t = t;
  }
  const type = patch.t || it.t;
  if (patch.o !== undefined) {
    const got = optionLike(type, patch.o);
    if (!got) return `The ${name} does not come in ${/^\d+$/.test(patch.o) ? `${patch.o} inch` : String(patch.o).replace(/_/g, ' ')}. ${optionNames(type) ? `Sizes: ${optionNames(type)}` : 'It has one size'}`;
    Object.assign(patch, got);
  }
  if (o.grow || o.dim) {
    const list = def.options || [], at = Math.max(0, list.findIndex(x => x.id === it.o)), d = Furniture.ITEMS[type];
    const by = [...list].sort((a, b) => a.size[0] * a.size[1] * a.size[2] - b.size[0] * b.size[1] * b.size[2]), next = by[by.indexOf(list[at]) + (o.grow || 0)];
    if (o.grow && list.length > 1 && !it.dims && !wallSized(type)) { if (!next) return `The ${name} is already the ${o.grow > 0 ? 'largest' : 'smallest'} size`; patch.o = next.id; } else if (d.resize === false && !wallSized(type)) return `The size of the ${name} is fixed`; else {
      const now = sizeNow({ ...it, ...patch }), dim = o.dim || {}, k = o.grow > 0 ? 1.15 : o.grow < 0 ? 1 / 1.15 : 1, to = now.map(v => v * k);
      if (dim.long) to[to[0] >= to[1] ? 0 : 1] = dim.long;
      if (dim.w) to[0] = dim.w; if (dim.d) to[1] = dim.d; if (dim.h) to[2] = dim.h;
      const size = to.map(v => +v.toFixed(2));
      if (wallSized(type)) patch.size = [size[0], size[2]]; else patch.dims = size;
    }
  }
  return patch;
}

function editItems(o) {
  const got = pickItems(o.target, o.which, o.id);
  if (got.none && o.orAdd) return doOp({ ...o, op: 'add', item: o.orAdd, count: 1, color: o.patch.c });
  if (!got.items) return got.ask ? got : got.none;
  const said = new Set();
  let n = 0;
  got.items.forEach(it => {
    const patch = patchFor(it, o);
    if (typeof patch === 'string') { said.add(patch); return; }
    const hitBefore = clashOf(it), text = ItemTools.apply(it.id, patch), now = findItem(it.id), wish = patch.dims || patch.size, is = now && wish && (patch.dims ? sizeNow(now) : now.size || [sizeNow(now)[0], sizeNow(now)[2]]);
    if (!text) { said.add(`${itemLabel(it)}: nothing to change`); return; }
    n++;
    said.add(text + (o.dim && is && wish.some((v, i) => Math.abs(v - is[i]) > 0.03) ? ' (as far as this model allows)' : '') + (now && clashOf(now) && !hitBefore ? `. It overlaps ${clashOf(now)} now` : ''));
  });
  if (got.items.length === 1) selectedId = got.items[0].id;
  return `${n > 1 ? `${n} changed. ` : ''}${[...said].slice(0, 2).join('. ')}`;
}

// What "add" should make: the type and its fields
function newItem(o) {
  let t = o.item, note = '';
  const over = {}, patch = o.patch || {};
  if (o.like) { const k = kindLike(familyOf(t), o.like, null); if (k) t = k; else note = `There is no ${o.like} in the list`; }
  if (patch.o !== undefined) { const got = optionLike(t, patch.o); if (got) { t = got.t || t; if (got.o) over.o = got.o; } else note = `It does not come in ${/^\d+$/.test(patch.o) ? `${patch.o} inch` : patch.o}. ${optionNames(t) ? `Sizes: ${optionNames(t)}` : 'It has one size'}`; }
  const def = Furniture.ITEMS[t];
  if (patch.b) over.b = String(patch.b).slice(0, 30);
  if (patch.c2 !== undefined && def.colors2) over.c2 = patch.c2;
  if (o.dim || o.grow) {
    const p = patchFor({ t, ...over }, { patch: {}, dim: o.dim, grow: o.grow });
    if (typeof p === 'string') note = p; else {
      const base = sizeNow({ t, ...over }), keep = (v, i) => clamp(v, base[i] / 2, base[i] * 2);
      if (p.dims) over.dims = p.dims.map(keep);
      if (p.size) over.size = [keep(p.size[0], 0), keep(p.size[1], 2)];
      if (p.o) over.o = p.o;
    }
  }
  return { t, over, note };
}

// ----------------------------------------------------------------------- walls
// "Saamne" is the wall the user looks at, whatever way the camera stands
function sideWall(side) {
  if ('nesw'.includes(side)) return side;
  const dx = controls.target.x - camera.position.x, dz = controls.target.z - camera.position.z, ring = ['n', 'e', 's', 'w'];
  const front = Math.abs(dz) >= Math.abs(dx) ? (dz <= 0 ? 0 : 2) : dx > 0 ? 1 : 3;
  return ring[(front + { front: 0, right: 1, back: 2, left: 3 }[side]) % 4];
}
function wallNear(it) {
  if (it.wall) return it.wall[0];
  const { width: W, length: L } = sceneState.room, far = { n: it.z + L / 2, s: L / 2 - it.z, w: it.x + W / 2, e: W / 2 - it.x };
  return Object.keys(far).reduce((a, b) => (far[b] < far[a] ? b : a));
}
function hangOn(it, side) {
  const wall = roomWalls().find(w => w.id === side), w = itemDef(it).size[0];
  if (!wall || itemDef(it).mount !== 'wall') return;
  const mid = (wall.from + wall.to) / 2, half = (wall.to - wall.from - w) / 2;
  for (let d = 0; d <= half; d += 0.1) for (const u of [mid + d, mid - d]) if (!clashOf({ ...it, wall: side, u })) { it.wall = side; it.u = +u.toFixed(2); return; }
}
// The finishes of the walls as the studio lists them: [id, name]
const wallFinishes = () => WALL_FINISHES;
function finishLike(f) {
  return wallFinishes().find(x => x[0] === (f === 'wallpaper' ? 'damask' : f)); // just "wallpaper": the first pattern
}
function paintWall(o) {
  if (o.match) return WallTools.match(o.side || 'all') || 'The walls already go with the furniture';
  let sides = ['all'];
  if (o.by) {
    const got = pickItems(o.by, o.which);
    if (!got.items) return got.ask ? got : got.none;
    sides = [...new Set(got.items.map(wallNear))];
  } else if (o.side && o.side !== 'all') sides = [sideWall(o.side)];
  const finish = o.f !== undefined ? finishLike(o.f) : null;
  if (o.f !== undefined && !finish) return `That wall finish is not in the list${wallFinishes().length ? `: ${wallFinishes().map(f => f[1]).join(', ')}` : ''}`;
  const done = sides.map(s => WallTools.apply(s, { c: o.c, f: finish ? finish[0] : undefined })).filter(Boolean);
  return done.join(', ') || 'The wall is already like that';
}

// ------------------------------------------------------------------- questions
// Answered from what is in the design, the catalogue and the prices in use. Nothing changes.
const priceOf = it => { const p = itemPriceInfo(it); return { usd: p.usd, from: sourceName(p).toLowerCase() }; };
const inMetres = ([w, d, h], flat) => (flat ? `${showLength(w)} × ${showLength(h)}` : `${showLength(w)} × ${showLength(d)}, ${showLength(h)} high`);
function answer(o) {
  const s = sceneState;
  if (o.about === 'total') { const c = priceScene(s); return `${totalLabel(c)}: ${formatPrice(c.totalUSD)}`; }
  if (o.about === 'room') return `The room is ${showLength(s.room.width)} × ${showLength(s.room.length)}, ${showLength(s.room.height)} high`;
  if (o.part) {
    if (o.about === 'count') return { tables: plural(s.tables.count, 'table'), chairs: plural(s.tables.count * s.chairs.countPerTable, 'chair'), lights: plural(s.chandeliers.count, 'chandelier') }[o.part] || `${PART_LABEL[o.part]}: ${partShown(s, o.part) ? 'yes' : 'no'}`;
    const cats = { tables: 'Tables', chairs: 'Chairs', lights: 'Chandeliers', buffet: 'Buffet counter', arch: PART_NAMES.arch, curtains: PART_NAMES.curtains, sofa: PART_NAMES.sofa, stage: PART_NAMES.stage, aisle: PART_NAMES.aisle }, line = priceScene(s).lineItems.find(l => l.name === cats[o.part]);
    return line ? `${line.name}: ${formatRate(line.unitRateUSD)}${line.count > 1 ? ` each, ${formatPrice(line.subtotalUSD)} for ${line.count}` : ''}` : `There is no price for ${PART_LABEL[o.part].toLowerCase()} in this design`;
  }
  const here = o.target === 'selected' ? [findItem(selectedId)].filter(Boolean) : itemsOf(o.target), sel = here.find(it => it.id === selectedId);
  if (o.target === 'selected' && !here.length) return 'Click the item first, or say its name';
  const type = here.length ? (sel || here[0]).t : Furniture.ITEMS[o.target] ? o.target : FAMILY_TYPE[o.target] || Object.keys(Furniture.ITEMS).find(t => familyOf(t) === o.target), def = Furniture.ITEMS[type];
  if (!def) return 'This is your own 3D file; it has no price here';
  if (o.about === 'count') return here.length ? plural(here.length, familyName(o.target)) : `There is no ${familyName(o.target)} here`;
  if (o.about === 'kinds') {
    const brands = [...new Set([...(def.brands || []), ...(typeof Master !== 'undefined' && Master.brands ? Master.brands(type) || [] : [])])];
    return [`Kinds: ${kindNames(familyOf(type)) || def.name}`, optionNames(type) && `Sizes: ${optionNames(type)}`, brands.length && `Brands: ${brands.join(', ')}`].filter(Boolean).join('. ');
  }
  // The item asked about: the one here with the size, kind or brand that was said
  const asked = it => { const p = patchFor({ ...it, locked: false }, { patch: { ...(o.patch || {}) }, like: o.like, dim: o.dim }); if (typeof p === 'string') return p; const { turn, r, ...rest } = p, t = { ...it, ...rest }; if (p.t || p.o) { delete t.dims; delete t.size; } if (p.t && !p.o) delete t.o; return t; };
  const changed = o.like || o.dim || (o.patch && Object.keys(o.patch).length);
  if (o.about === 'price') {
    const list = (sel ? [sel] : here.length ? here : [{ t: type }]).map(it => (changed ? asked(it) : it));
    if (typeof list[0] === 'string') return list[0];
    const by = new Map();
    list.filter(it => typeof it !== 'string').forEach(it => { const p = priceOf(it), label = `${itemLabel(it)}${it.o ? ` ${(((Furniture.ITEMS[it.t] || {}).options || []).find(x => x.id === it.o) || {}).label || ''}`.trimEnd() : ''}`, key = `${label}|${p.usd}`; by.set(key, { label, p, n: (by.get(key) || { n: 0 }).n + 1 }); });
    return [...by.values()].slice(0, 4).map(({ label, p, n }) => `${label}: ${p.usd ? formatRate(p.usd) : 'no price'}${n > 1 ? ` each, ${n} here` : ''} (${p.from})`).join('. ');
  }
  const it = changed ? asked(sel || here[0] || makeItem(type)) : sel || here[0] || { t: type };
  if (typeof it === 'string') return it;
  const flat = itemDef(it).mount === 'wall', size = inMetres(sizeNow(it), flat), name = `${itemLabel(it)}${it.o ? ` ${(((Furniture.ITEMS[it.t] || {}).options || []).find(x => x.id === it.o) || {}).label || ''}`.trimEnd() : ''}`;
  if (o.about === 'size') return `${name}: ${size}`;
  return fitsHere(it, here.length && changed ? sel || here[0] : null, name, size);
}
// Tries the item on a copy: where it stands now, then anywhere in the room
function fitsHere(it, old, name, size) {
  const { room, items } = sceneState, [w, d, h] = sizeNow(it), flat = itemDef(it).mount === 'wall', others = old ? items.filter(x => x.id !== old.id) : items;
  if (h > room.height + 0.01) return `No. ${name} is ${showLength(h)} high and the room ${showLength(room.height)}`;
  if (!flat && (Math.min(w, d) > Math.min(room.width, room.length) || Math.max(w, d) > Math.max(room.width, room.length))) return `No. ${name} is ${size}, larger than the room`;
  if (old && itemDef(old).mount === itemDef(it).mount && !clashOf(keepInside({ ...it }), others)) return `Yes. ${name} (${size}) fits where the ${lower(itemLabel(old))} is now`;
  const spot = { ...makeItem(it.t), ...it, id: 'trial' };
  sceneState.items = others; // the search looks at the design, so the old one steps aside for a moment
  try { findSpot(spot); if (!clashOf(spot, others)) return `Yes. ${name} (${size}) fits${old ? ', but not in the same place' : ''}`; } finally { sceneState.items = items; }
  return `No free place for it. ${name} is ${size}`;
}

// ------------------------------------------------------------- "which one?"
// Numbers on the items themselves, and the same numbers as buttons above the prompt
let _choice = null; // { ids, ops, name, bar, tags, outlines }
const itemPoint = it => {
  if (!it || (it.x === undefined && it.u === undefined)) return null;
  const node = itemNode(it.id);
  if (!node) return null;
  const box = new THREE.Box3().setFromObject(node), p = box.getCenter(new THREE.Vector3());
  p.y = box.max.y;
  const out = p.project(camera);
  return { x: (out.x + 1) / 2 * window.innerWidth, y: (1 - out.y) / 2 * window.innerHeight, behind: out.z > 1 };
};
function askWhich(items, ops, name) {
  closeChoice();
  const pick = i => finishChoice(i), ids = items.map(it => it.id), many = items.length > 9;
  const tag = (it, i) => el('button', { type: 'button', className: 'which-tag', text: String(i + 1), 'aria-label': `${itemLabel(it)} ${i + 1}`, on: { click: () => pick(i) } });
  const tags = items.map(tag);
  const bar = el('div', { className: 'which-bar', role: 'group', 'aria-label': `Which ${name}?` },
    el('span', { text: `Which ${name}?` }), ...(many ? [] : items.map((it, i) => el('button', { type: 'button', className: 'chip', text: String(i + 1), title: itemLabel(it), on: { click: () => pick(i) } }))),
    el('button', { type: 'button', className: 'chip', text: 'All', on: { click: () => pick('all') } }), el('button', { type: 'button', className: 'chip', text: 'Cancel', on: { click: closeChoice } }));
  document.querySelector('.ai-prompt-dock').prepend(bar);
  document.body.append(...tags);
  const outlines = items.map(it => itemNode(it.id)).filter(Boolean).map(node => { node.updateWorldMatrix(true, true); const b = new THREE.BoxHelper(node.children[0] || node, 0x0fa3b1); b.material.depthTest = false; _linearMaterials.add(b.material); scene.add(b); return b; });
  if (selectedId) selectItem(null);
  _choice = { ids, ops, name, bar, tags, outlines };
  placeTags();
  invalidate();
}
function placeTags() {
  if (!_choice) return;
  _choice.ids.forEach((id, i) => { const p = itemPoint(findItem(id)), t = _choice.tags[i]; t.classList.toggle('hidden', !p || p.behind); if (p) { t.style.left = `${Math.round(clamp(p.x, 24, window.innerWidth - 24))}px`; t.style.top = `${Math.round(clamp(p.y, 90, window.innerHeight - 170))}px`; } });
}
function closeChoice() {
  if (!_choice) return;
  [_choice.bar, ..._choice.tags].forEach(n => n.remove());
  _choice.outlines.forEach(b => { scene.remove(b); b.geometry.dispose(); b.material.dispose(); });
  _choice = null;
  invalidate();
}
function finishChoice(i) {
  const { ids, ops, name } = _choice;
  closeChoice();
  // Every request left that means the same kind of item is about the one chosen
  const target = o => (o.op === 'item' || o.op === 'copy' ? o.target : o.op === 'wall' ? o.by : o.said || o.item || o.target), first = target(ops[0]);
  if (i !== 'all') selectedId = ids[i];
  const res = runOps(ops.map(o => (target(o) === first && i === 'all' ? { ...o, which: 'all' } : o)));
  if (!res.asked) showPromptResult(res.done, '', !res.unchanged);
  return { ...res, rest: '', name };
}
// "2", "doosra", "sab", "left wala": an answer to the question on screen
function answerChoice(text) {
  if (!_choice) return null;
  const t = toLatin(text).toLowerCase().trim(), n = _choice.ids.length;
  if (t.split(/\s+/).length > 4) return null;
  const said = /^\D{0,8}(\d+)\D{0,10}$/.exec(t), which = said ? +said[1] : /\b(cancel|rehne do|chhodo|kuch nahi)\b/.test(t) ? 'none' : readWhich(t) || (NUMBER_WORDS[t] || (t === 'do' ? 2 : undefined));
  if (which === 'none') { closeChoice(); return { done: ['Cancelled'], rest: '', unchanged: true }; }
  if (which === undefined || (typeof which === 'number' && (which < 1 || which > n))) return null;
  const res = finishChoice(which === 'all' ? 'all' : which === 'left' ? 0 : which === 'right' ? n - 1 : which - 1);
  return { ...res, shown: true };
}
Hooks.setup.push(() => document.addEventListener('studio:opened', closeChoice));
Hooks.frame.push(() => {
  if (!_choice) return false;
  // Clicking the item itself is an answer too
  const i = selectedId ? _choice.ids.indexOf(selectedId) : -1;
  if (i >= 0) { finishChoice(i); return true; }
  if (selectedId || _choice.ids.some(id => !findItem(id))) { closeChoice(); return true; }
  placeTags();
  return false;
});

// ----------------------------------------------------------- the language model
// What the model is told about the room: kinds, ids and sizes. No names, no brands,
// nothing the user typed.
function roomForModel() {
  const items = [...sceneState.items].filter(it => Furniture.ITEMS[it.t]).sort((a, b) => (b.id === selectedId) - (a.id === selectedId)).slice(0, 60);
  const families = {}, sizes = {};
  items.forEach(it => { const f = familyOf(it.t); families[f] = Object.keys(Furniture.ITEMS).filter(t => familyOf(t) === f); (Furniture.ITEMS[it.t].options || []).length && (sizes[it.t] = Furniture.ITEMS[it.t].options.map(o => o.id)); });
  return {
    type: sceneState.roomType, width: +sceneState.room.width.toFixed(2), length: +sceneState.room.length.toFixed(2), front: sideWall('front'), finishes: wallFinishes().map(f => f[0]),
    items: items.map(it => ({ id: it.id, type: it.t, family: familyOf(it.t), size: sizeNow(it).map(v => +v.toFixed(2)), ...(it.id === selectedId && { selected: true }) })),
    families, sizes, types: Object.keys(Furniture.ITEMS)
  };
}
// The server has checked the answer; it still came from outside, so only known things pass
function cleanOps(raw) {
  const types = Furniture.ITEMS, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : undefined);
  const target = t => (typeof t === 'string' && (t === 'selected' || own(types, t) || Object.keys(types).some(k => familyOf(k) === t)) ? t : null), colour = v => (isColor(v) ? v : undefined);
  const which = w => (w === 'all' || (Number.isInteger(w) && w > 0 && w <= 300) ? w : undefined), tidy = o => { Object.keys(o).forEach(k => o[k] === undefined && delete o[k]); return o; };
  const patch = p => {
    const q = p && typeof p === 'object' ? p : {}, list = (v, n) => (Array.isArray(v) && v.length === n && v.every(x => num(x, 0, 100) > 0) ? v.map(Number) : undefined);
    return tidy({ t: typeof q.t === 'string' && own(types, q.t) ? q.t : undefined, o: typeof q.o === 'string' && /^\w{1,20}$/.test(q.o) ? q.o : undefined, b: typeof q.b === 'string' && q.b.trim() ? q.b.replace(/[^\p{L}\p{N} &.'-]/gu, '').slice(0, 30) : undefined, c: colour(q.c), c2: colour(q.c2), dims: list(q.dims, 3), size: list(q.size, 2), r: num(q.r, 0, 359), turn: num(q.turn, -360, 360) });
  };
  return (Array.isArray(raw) ? raw : []).slice(0, 12).map(o => {
    if (!o || typeof o !== 'object') return null;
    const id = typeof o.id === 'string' && sceneState.items.some(it => it.id === o.id) ? o.id : undefined, t = target(o.target) || (id ? sceneState.items.find(it => it.id === id).t : null), p = patch(o.patch);
    if (o.op === 'item') {
      if (!t || !Object.keys(p).length) return null;
      const now = id && sceneState.items.find(it => it.id === id);
      if (p.t && familyOf(p.t) !== (now ? familyOf(now.t) : t === 'selected' ? familyOf(p.t) : own(types, t) ? familyOf(t) : t)) return null; // a bed does not become a door
      return tidy({ op: 'item', target: t, id, which: which(o.which), patch: p });
    }
    if (o.op === 'add') return own(types, o.item || '') ? tidy({ op: 'add', item: o.item, count: Math.round(num(o.count, 1, 30) || 1), color: p.c, patch: p }) : null;
    if (o.op === 'remove') return t ? tidy({ op: 'remove', item: t, said: t, count: Infinity, which: which(o.which), id }) : null;
    if (o.op === 'wall') { const f = finishLike(o.f) ? o.f : undefined, c = colour(o.c); return c === undefined && !f ? null : tidy({ op: 'wall', side: ['n', 'e', 's', 'w', 'all'].includes(o.side) ? o.side : 'all', c, f }); }
    if (o.op === 'size') return num(o.width, 0.8, 60) && num(o.length, 0.8, 80) ? { op: 'size', width: o.width, length: o.length } : null;
    return null;
  }).filter(Boolean);
}

function recolor(o) {
  const { target, color } = o, s = sceneState, name = colorName(color).toLowerCase();
  if (target === 'wall') return paintWall({ side: 'all', c: color });
  else if (HALL_PARTS[target] && isHall()) {
    if (target === 'curtains') { s.stage.curtainColor = color; s.stage.curtains.color = color; } else if (target === 'cloth') s.tables.clothColor = color;
    else if (target === 'chairs') setCushion(color);
    else if (target === 'sofa') s.stage.sofa.fabricColor = color;
    else if (target === 'arch') s.stage.floralDecor.flowerColorHex = `#${color.toString(16).padStart(6, '0')}`;
    else return `${PART_LABEL[target]} cannot change colour`;
  } else {
    const got = pickItems(o.said || target, o.which);
    if (!got.items) return got.ask ? got : got.none;
    const hit = got.items.filter(it => itemDef(it).colors);
    if (!hit.length) return `The ${lower(itemLabel(got.items[0]))} has one colour`;
    hit.forEach(it => { it.c = color; });
    if (hit.length === 1) selectedId = hit[0].id;
    return `${hit.length > 1 ? plural(hit.length, familyName(o.said || target)) : itemLabel(hit[0])}: ${name}`;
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
  const r = Advisor.recommend(sceneState, targetUSD(), budgetWants, protectedCategories), plan = r.plans.find(p => p.star), show = () => setTimeout(() => { openBudgetDrawer(); showBudgetPlans(); }, 0);
  if (r.short) { show(); return `${formatTarget()} is too low; the lowest possible is ${formatPrice(r.minUSD)}`; }
  if (!r.over) { // nothing has to go; what the rest can buy is for the user to choose
    if (!plan || plan.mode === 'save') return 'Already within budget';
    show();
    return `Already within budget. ${shortPrice(r.free)} is free: see the suggestions in Budget`;
  }
  sceneState = plan.state;
  ensureSpatialCoordinates(false);
  return `${plural2(plan.changes.length)} to reach ${formatPrice(plan.costUSD)}`;
}
const plural2 = n => `${n} change${n === 1 ? '' : 's'}`;
