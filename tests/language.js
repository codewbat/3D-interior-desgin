// Run with: node tests/language.js   (no packages needed)
// Hindi texts, typed Hindi, and switching a small made-up page there and back.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');

const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
// Just enough of a page: elements, texts and attributes
class Node { get isConnected() { return true; } }
class Text extends Node { constructor(d) { super(); this.nodeType = 3; this.nodeName = '#text'; this.data = d; } get parentElement() { return this.parentNode; } }
class Element extends Node {
  constructor(name, attrs = {}, ...kids) { super(); this.nodeType = 1; this.nodeName = name.toUpperCase(); this.attrs = { ...attrs }; this.childNodes = kids.map(k => (typeof k === 'string' ? new Text(k) : k)); this.childNodes.forEach(k => { k.parentNode = this; }); }
  get parentElement() { return this.parentNode || null; }
  hasAttribute(n) { return n in this.attrs; } getAttribute(n) { return n in this.attrs ? this.attrs[n] : null; } setAttribute(n, v) { this.attrs[n] = String(v); }
  matches() { return 'data-no-translate' in this.attrs || ['SCRIPT', 'STYLE'].includes(this.nodeName); }
  closest(s) { return this.matches(s) ? this : this.parentNode ? this.parentNode.closest(s) : null; }
  get text() { return this.childNodes.map(c => (c.nodeType === 3 ? c.data : c.text)).join('|'); }
}
const h = (...a) => new Element(...a);
const page = h('html', {}, h('head', {}, h('title', {}, 'AI 3D Room Designer')), h('body', {}));
let watcher = null;
const document = { documentElement: page, querySelectorAll: () => [], getElementById: () => anything, addEventListener() {} };
class MutationObserver { constructor(fn) { this.fn = fn; watcher = this; } observe() {} disconnect() { watcher = null; } takeRecords() { return []; } }
const ctx = vm.createContext({ THREE: anything, document, MutationObserver, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, addEventListener() {}, fetch: () => new Promise(() => {}) });
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'language'].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));
const run = code => vm.runInContext(code, ctx);

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); } };
const hindi = s => { const r = run('findHindi')(s); return r && r.all ? r.hi : null; };
const says = (en, hi) => test(en, () => assert.strictEqual(hindi(en), hi));
const known = (what, list) => test(`${what} all have Hindi`, () => assert.deepStrictEqual([...list].filter(s => !hindi(s)), []));

// ---- whole texts, values, and texts inside texts
says('Budget', 'बजट');
says('BUDGET', 'बजट');
says('40 tables, 400 chairs', '40 टेबल, 400 कुर्सियां');
says('Saves ₹1,24,500', '₹1,24,500 की बचत');
says('Overlaps fig plant', 'फ़िग का पौधा से टकरा रहा है');
says('18 ft × 16 ft', '18 फ़ीट × 16 फ़ीट');
says('0.90m (1.8m dia)', '0.90 मी (गोलाई 1.8 मी)');
says('302 sq ft', '302 वर्ग फ़ीट');
says('₹4 lakh', '₹4 लाख');
says('4 × Office chair becomes dining chair (saves ₹43,824)', '4 × ऑफ़िस कुर्सी की जगह डाइनिंग कुर्सी (₹43,824 की बचत)');
says('Living room, open now', 'लिविंग रूम, अभी खुला है');
says('Living room, 24 Dec, 5:45 pm', 'लिविंग रूम, 24 दिसंबर, शाम 5:45');
says('Living room, 18 ft × 16 ft × 9.5 ft. 24 December 2026', 'लिविंग रूम, 18 फ़ीट × 16 फ़ीट × 9.5 फ़ीट। 24 दिसंबर 2026');
says('Added 1 sofa, 3 seats, Walls: green', 'जोड़ा: 1 सोफ़ा, 3 सीट, दीवारें: हरा');
says('Added 2 fig plants', 'जोड़ा: 2 फ़िग का पौधा');
says('The width is kept between 8 ft and 46 ft; the length is kept between 8 ft and 46 ft.', 'चौड़ाई 8 फ़ीट से 46 फ़ीट के बीच रहती है; लंबाई 8 फ़ीट से 46 फ़ीट के बीच रहती है।');
test('texts of the user stay as typed', () => {
  assert.strictEqual(hindi('Delete “Office”? This cannot be undone.'), '“Office” को हटाएं? यह वापस नहीं आएगा।');
  assert.strictEqual(hindi('Copy Bedroom'), 'Bedroom की कॉपी बनाएं');
  run("sceneState.items.push({ t: 'file', name: 'Sofa' })");
  assert.strictEqual(hindi('Remove Sofa'), 'Sofa हटाएं');
  run('sceneState.items.pop()');
  assert.strictEqual(hindi('Sharma ji ka ghar'), null);
});

// ---- nothing may be forgotten
known('room texts and ideas', Object.values(run('ROOM_TYPES')).flatMap(r => [r.name, r.note, r.hint, ...r.ideas.flat(), ...(r.cameras || []).map(c => c[1]), ...(r.locks || []).map(c => c[1])]));
known('furniture names and groups', Object.values(run('Furniture.ITEMS')).flatMap(d => [d.name, d.group, `Add ${d.name.toLowerCase()}`, `There is no ${d.name.toLowerCase()} here`]));
known('floors, walls and cameras', [...run('FLOOR_CHOICES'), ...run('WALL_COLORS')].map(c => c[c.length === 2 && typeof c[1] === 'string' ? 1 : 0]).concat(run('ROOM_CAMERAS').map(c => c[1])));
known('budget words', [...Object.values(run('CATEGORY_NAMES')), ...Object.values(run('PLAN_NAMES')), ...Object.values(run('PART_NAMES')), ...Object.values(run('PART_LABEL'))]);
known('themes', Array.from(run('AI_COLOR_TEMPLATES').flatMap(t => [t.name, t.occasion, t.vibe, t.budgetTier, ...t.swatches.map(s => `${s.role}: ${s.name} (${s.hex})`)])));
known('suggestions', Array.from(run('getDefaultAISuggestions')()).flatMap(s => [s.title, s.description]));
known('colour names', Array.from({ length: 400 }, (_, i) => run('colorName')((i * 41943) & 0xffffff)));
const priceList = JSON.parse(fs.readFileSync(path.join(root, 'items_database.json'), 'utf8'));
known('the price list', [priceList.items, run('DEFAULT_CATALOG_DB').items].flatMap(l => Object.values(l)).flatMap(i => [i.name, i.category, i.description, ...[...(i.dimension_variants || []), ...(i.variants || [])].map(v => v.name), i.pricing && i.pricing.formula && `Formula: ${i.pricing.formula}`]).filter(Boolean));
known('cloth, flowers and floors in the price list', ['table_cloth_wraps', 'chair_sash_wraps', 'floral_bloom_tiers', 'venue_flooring_materials'].flatMap(k => priceList.elastic_decor_catalog[k].map(x => x.name)));
Object.keys(run('ROOM_TYPES')).forEach(id => {
  const state = JSON.parse(JSON.stringify(run('sceneState'))), type = run('ROOM_TYPES')[id];
  state.roomType = id; state.room.priceFloor = true;
  state.items = Object.keys(run('Furniture.ITEMS')).flatMap(t => [{ id: `${t}1`, t }, { id: `${t}2`, t }]);
  Object.assign(state.room, type.room, { priceFloor: true });
  known(`${id}: bill and budget changes`, [...run('priceScene')(state).lineItems.flatMap(l => [l.name, l.specs]), ...run('budgetSlots')(state, {}).flatMap(s => s.options.map(o => o.note)).filter(Boolean)]);
});
test('the texts written in index.html all have Hindi', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->|<(script|style|svg)[\s\S]*?<\/\1>/g, '');
  const texts = [...html.matchAll(/>([^<]+)</g), ...html.matchAll(/ (?:title|aria-label|placeholder|alt)="([^"]+)"/g)].map(m => m[1].trim().replace(/&quot;/g, '"').replace(/\s+/g, ' '));
  assert.deepStrictEqual([...new Set(texts)].filter(t => /[a-z]{2}/i.test(t) && !['₹ INR', '$ USD', 'gsk_...'].includes(t) && !hindi(t)), []);
});

// ---- a page, there and back
test('switching to Hindi and back gives the exact page again', () => {
  const button = h('button', { title: 'Undo (Ctrl+Z)', 'aria-label': 'Undo' }, h('span', {}, '\n   Add \n')), user = h('span', { 'data-no-translate': '', title: 'Room' }, 'Office');
  const option = h('option', {}, 'White'), box = h('textarea', { placeholder: 'Describe it' }, 'Sofa'), body = h('body', {}, button, user, option, box, h('p', {}, 'Sharma ji ka ghar'));
  body.parentNode = page; page.childNodes[1] = body;
  run('setLanguage')('hi');
  assert.strictEqual(page.lang, 'hi');
  assert.strictEqual(page.text, 'AI 3D रूम डिज़ाइनर|\n   जोड़ें \n|Office|सफ़ेद|Sofa|Sharma ji ka ghar');
  assert.deepStrictEqual(button.attrs, { title: 'वापस लें (Ctrl+Z)', 'aria-label': 'वापस लें' });
  assert.strictEqual(user.attrs.title, 'Room');
  assert.strictEqual(option.attrs.value, 'White');
  assert.strictEqual(box.attrs.placeholder, 'बताएं कैसा हो');
  // The app writes again, in English; and our own change comes back as news
  const t = button.childNodes[0].childNodes[0];
  watcher.fn([{ type: 'characterData', target: t }]);
  assert.strictEqual(t.data, '\n   जोड़ें \n');
  t.data = '12 tables';
  watcher.fn([{ type: 'characterData', target: t }]);
  assert.strictEqual(t.data, '12 टेबल');
  button.attrs.title = 'Redo';
  watcher.fn([{ type: 'attributes', target: button, attributeName: 'title' }]);
  assert.strictEqual(button.attrs.title, 'फिर से करें');
  assert.strictEqual(run('inLanguage')('  Budget\nSharma'), '  बजट\nSharma');
  run('setLanguage')('en');
  assert.strictEqual(watcher, null);
  assert.strictEqual(page.text, 'AI 3D Room Designer|12 tables|Office|White|Sofa|Sharma ji ka ghar');
  assert.deepStrictEqual(button.attrs, { title: 'Redo', 'aria-label': 'Undo' });
  assert.strictEqual(run('inLanguage')('Budget'), 'Budget');
});

// ---- typed Hindi
const parse = (text, hall) => JSON.parse(JSON.stringify(run('parseCommand')(run('toLatin')(text), { hall, unit: 'ft' }), (k, v) => (v === Infinity || v === -Infinity ? String(v) : v)));
const same = (typed, latin, hall) => test(typed, () => { const want = parse(latin, hall).ops; assert.ok(want.length, `no such command: ${latin}`); assert.deepStrictEqual(parse(typed, hall).ops, want, run('toLatin')(typed)); });
same('सोफ़ा जोड़ो', 'sofa add karo');
same('सोफा जोड़ो', 'sofa add karo');
same('दीवार हरी करो', 'walls green');
same('300 लोग, 25 लाख', '300 log, 25 lakh', true);
same('३०० लोग, २५ लाख', '300 log, 25 lakh', true);
same('तीन सौ लोग', '300 log', true);
same('ढाई लाख', '2.5 lakh', true);
same('पर्दे हरे कर दो', 'parde green karo', true);
same('पर्दे हरे करो और कुर्सियाँ लाल करो', 'parde green karo aur chairs red karo', true);
same('फूल हटा दो', 'flowers hata do', true);
same('हर टेबल पर 8 कुर्सियां', '8 chairs per table', true);
same('दो पौधे लगा दो', '2 plant add karo');
same('कमरा 20x15 फीट', 'room 20x15 feet');
same('कमरा बीस बाई पंद्रह फीट', 'room 20x15 feet');
same('बेडरूम बनाओ', 'bedroom banao');
same('१० लोग का ऑफ़िस', '10 log ka office');
same('खिड़की हटाओ', 'window hata do');
same('5 लाख के अंदर', '5 lakh ke andar', true);
same('वापस', 'undo');
Object.values(run('ROOM_TYPES')).forEach(r => r.ideas.forEach(([, text]) => { if (parse(text, r.name === 'Banquet hall').ops.length) same(hindi(text), text, r.name === 'Banquet hall'); }));
Object.values(run('ROOM_TYPES')).forEach(r => (hindi(r.hint) || '').match(/“[^”]+”/g).forEach(q => test(`hint ${q}`, () => { const p = parse(q.slice(1, -1), r.name === 'Banquet hall'); assert.ok(p.ops.length && !p.rest, JSON.stringify(p)); })));
test('what was not understood is shown as typed', () => { const r = parse('जादू दिखाओ', false); assert.ok(r.rest); assert.strictEqual(run('asTyped')(r.rest), 'जादू दिखाओ'); });
test('Latin letters pass through untouched', () => assert.strictEqual(run('toLatin')('sofa add karo'), 'sofa add karo'));
test('the Hindi name of every item finds it', () => Object.values(run('Furniture.ITEMS')).forEach(d => assert.ok(run('plainHindi')(hindi(d.name)).toLowerCase().split(' ').every(w => d.hindi.toLowerCase().includes(w)), d.name)));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
