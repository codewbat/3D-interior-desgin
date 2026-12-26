// Run with: node tests/words.js   (no packages needed)
// Requests in words about one item, a wall or a price, in English, Hindi and Hinglish:
// first how they are read, then what they do to a real room.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..'), has = f => fs.existsSync(path.join(root, `${f}.js`));

const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout: () => 0, clearTimeout() {}, performance, CustomEvent: anything, addEventListener() {}, fetch: () => new Promise(() => {}) });
const run = code => vm.runInContext(code, ctx);
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'shape', 'rates', 'master', 'itemtools', 'language'].filter(has)
  .forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.stack || e.message).split('\n').slice(0, 6).join('\n     ')}`); } };
const plain = v => JSON.parse(JSON.stringify(v, (k, x) => (x === Infinity || x === -Infinity ? String(x) : x)));
const C = run('COMMAND_COLORS');
const parse = (text, more = {}) => plain(run('parseCommand')(run('toLatin')(text), { hall: false, unit: 'ft', ...more }));

// ---------------------------------------------------------------- how it is read
let sentences = 0;
// Every key given must be there with that value, and no other request may be read
const reads = (text, want, more) => { sentences++; test(`reads: ${text}`, () => {
  const { ops, rest } = parse(text, more), list = [].concat(want);
  assert.strictEqual(ops.length, list.length, `got ${JSON.stringify(ops)} rest "${rest}"`);
  const inside = (got, exp, at) => Object.keys(exp).forEach(k => (exp[k] && typeof exp[k] === 'object' ? inside(got[k] || {}, exp[k], `${at}.${k}`) : typeof exp[k] === 'number' ? assert.ok(Math.abs(got[k] - exp[k]) < 0.011, `${at}.${k}: ${got[k]}, not ${exp[k]} in ${JSON.stringify(ops)}`) : assert.strictEqual(got[k], exp[k], `${at}.${k} in ${JSON.stringify(ops)}`)));
  list.forEach((w, i) => { inside(ops[i], w, i); if (w.patch) assert.deepStrictEqual(Object.keys(ops[i].patch).sort(), Object.keys(w.patch).sort(), JSON.stringify(ops)); });
}); };
const item = (target, patch, more = {}) => ({ op: 'item', target, patch, ...more });
const SOFA = { selected: 'sofa_3' }, BED = { selected: 'bed_double' }, TV = { selected: 'wall_tv' };

// turning
reads('bed ko ghumao', item('bed', { turn: -90 }));
reads('sofa 90 degree rotate karo', item('sofa', { turn: -90 }));
reads('rotate the bed 45 degrees', item('bed', { turn: -45 }));
reads('sofa ko thoda ghuma do', item('sofa', { turn: -15 }));
reads('sofa ko left ghumao', item('sofa', { turn: 90 }));
reads('turn the sofa 30 degrees anticlockwise', item('sofa', { turn: 30 }));
reads('bed ulta karo', item('bed', { turn: -180 }));
reads('palang ghuma do bhai', item('bed', { turn: -90 }));
reads('isko ghumao', item('selected', { turn: -90 }), SOFA);
reads('rotate karo', item('selected', { turn: -90 }));
reads('ise 45 degree ghumao', item('selected', { turn: -45 }), BED);
reads('chairs ko ghumao', item('chair', { turn: -90 }, { which: 'all' }));
reads('doosra bed ghumao', item('bed', { turn: -90 }, { which: 2 }));
reads('second sofa rotate karo', item('sofa', { turn: -90 }, { which: 2 }));
reads('left wala sofa ghumao', item('sofa', { turn: -90 }, { which: 'left' }));
reads('sofa seedha karo', { op: 'item', target: 'sofa', straight: true });
reads('coffee table ko 90 degree ghumao', item('coffee_table', { turn: -90 }));
reads('sofa aur bed ko ghumao', [item('sofa', { turn: -90 }), item('bed', { turn: -90 })]);
reads('बेड को घुमाओ', item('bed', { turn: -90 }));
reads('सोफे को 90 डिग्री घुमा दो', item('sofa', { turn: -90 }));
reads('इसको घुमाओ', item('selected', { turn: -90 }), SOFA);
reads('bed ko mat ghumao', []);
reads('bed ke liye lamp lagao', { op: 'add', item: 'floor_lamp', count: 1, near: true });
reads('sofa ke paas 2 lamp lagao', { op: 'add', item: 'floor_lamp', count: 2 });
reads('stage ke liye ek led wall lagao', { op: 'add', item: 'led_wall', count: 1 }, { hall: true });
reads('stage par podium lagao', { op: 'add', item: 'podium', count: 1 }, { hall: true });
reads('टीवी 65 इंच सैमसंग', item('tv', { o: '65', b: 'Samsung' }));
reads('बेड को किंग साइज करो', item('bed', { o: 'king' }));
reads('सामने वाली दीवार नीली करो', { op: 'wall' });
reads('इसको नीला करो', { op: 'wall', side: 'e' }, { wall: 'e' });
// kinds
reads('isko L shape karo', { op: 'item', target: 'selected', like: 'L shape' }, SOFA);
reads('sofa ko L shape karo', { op: 'item', target: 'sofa', like: 'L shape' });
reads('make the sofa L shaped', { op: 'item', target: 'sofa', like: 'L shape' });
reads('सोफा एल शेप करो', { op: 'item', target: 'sofa', like: 'L shape' });
reads('sofa ko 2 seater karo', { op: 'item', target: 'sofa' });
reads('sofa single seater karo', { op: 'item', target: 'sofa' });
reads('bed mat hatao', []);
reads('sofa hata do', { op: 'remove', item: 'sofa_3', said: 'sofa' });
reads('dining table ko gol karo', { op: 'item', target: 'dining_table', like: 'round' });
reads('dining table 8 seater karo', { op: 'item', target: 'dining_table', like: '8 seats' });
reads('chair ko office chair banao', item('chair', { t: 'office_chair' }));
reads('sofa ka design badlo', { op: 'item', target: 'sofa', like: 'next' });
reads('darwaza sliding karo', { op: 'item', target: 'door', like: 'sliding' });
reads('L shape room', { op: 'shape', kind: 'l' });
reads('room ko L shape karo', { op: 'shape', kind: 'l' }, SOFA);
// sizes
reads('bed king size', item('bed', { o: 'king' }));
reads('bed ko queen size karo', item('bed', { o: 'queen' }));
reads('make the bed king size', item('bed', { o: 'king' }));
reads('isko king size karo', item('selected', { o: 'king' }), BED);
reads('बेड किंग साइज करो', item('bed', { o: 'king' }));
reads('tv 65 inch', item('tv', { o: '65' }));
reads('tv 65 inch samsung', item('tv', { o: '65', b: 'Samsung' }));
reads('TV 55" LG', item('tv', { o: '55', b: 'LG' }));
reads('टीवी 65 इंच करो', item('tv', { o: '65' }));
reads('tv ko 75 inch ka karo', item('tv', { o: '75' }));
reads('ise 43 inch karo', item('selected', { o: '43' }), TV);
reads('sofa bada karo', { op: 'item', target: 'sofa', grow: 1 });
reads('tv chhota kar do', { op: 'item', target: 'tv', grow: -1 });
reads('sofa 7 feet chauda karo', { op: 'item', target: 'sofa', dim: { w: 2.13 } });
reads('almari 8 feet unchi karo', { op: 'item', target: 'wardrobe', dim: { h: 2.44 } });
reads('table 6x3 feet karo', { op: 'item', target: 'table', dim: { w: 1.83, d: 0.91 } });
reads('khidki 5 x 4 feet karo', { op: 'item', target: 'window', dim: { w: 1.52, h: 1.22 } });
reads('bed 6 feet wide and 7 feet long', [{ op: 'item', target: 'bed', dim: { w: 1.83 } }, { op: 'item', target: 'bed', dim: { long: 2.13 } }]);
reads('wardrobe height 210 cm', { op: 'item', target: 'wardrobe', dim: { h: 2.1 } });
reads('sofa width 2', { op: 'item', target: 'sofa', dim: { w: 2 } }, { unit: 'm' });
reads('room 20x15 feet', { op: 'size', width: 6.096 });
// colours, second colours, brands
reads('khidki ka frame kala karo', item('window', { c2: C.kala }));
reads('khidki kali karo', item('window', { c2: C.kali }));
reads('khidkiyan safed karo', item('window', { c2: C.safed }, { which: 'all' }));
reads('parda neela karo', { op: 'color', target: 'window', color: C.neela });
reads('खिड़की का फ्रेम काला करो', item('window', { c2: C.kala }));
reads('door ka frame white karo', item('door', { c2: C.white }));
reads('blue sofa gold legs', item('sofa', { c: C.blue, c2: C.gold }));
reads('sofa blue karo aur legs gold karo', [{ op: 'color', color: C.blue }, item('sofa', { c2: C.gold })]);
reads('table ke pair black karo', item('table', { c2: C.black }));
reads('isko laal karo', item('selected', { c: C.laal }), SOFA);
reads('blue karo', item('selected', { c: C.blue }), SOFA);
reads('sab chairs green karo', { op: 'color', color: C.green, which: 'all' });
reads('tv samsung ka karo', item('tv', { b: 'Samsung' }));
reads('tv ka brand Sony karo', item('tv', { b: 'Sony' }));
reads('sofa ka brand godrej karo', item('sofa', { b: 'Godrej' }));
// curtains belong to the window
reads('khidki ka parda hata do', item('window', { o: 'plain' }));
reads('parde hatao', item('window', { o: 'plain' }));
reads('khidki par blind lagao', item('window', { o: 'blind' }));
// several things at once
reads('bed king size karo aur blue karo', [item('bed', { o: 'king' }), item('bed', { c: C.blue })]);
reads('bed ko ghumao, sofa ko laal karo', [item('bed', { turn: -90 }), { op: 'color', color: C.laal }]);
reads('55 inch samsung tv lagao', { op: 'add', item: 'wall_tv', count: 1, patch: { o: '55', b: 'Samsung' } });
reads('L shape sofa add karo', { op: 'add', count: 1 });
reads('2 king size bed add karo', { op: 'add', item: 'bed_double', count: 2, patch: { o: 'king' } });
reads('mujhe king size bed chahiye', { op: 'item', target: 'bed', orAdd: 'bed_double', patch: { o: 'king' } });
reads('sofa ke paas lamp lagao', { op: 'add', item: 'floor_lamp', near: true });
reads('isko hata do', { op: 'remove', item: 'selected' }, SOFA);
// found while using it as an event planner would
reads('ek mandap lagao', { op: 'add', item: 'mandap_classic', count: 1 }, { hall: true });
reads('mandap ko thoda ghumao', item('mandap', { turn: -15 }), { hall: true });
reads('stage hatao', { op: 'part', part: 'stage', show: false }, { hall: true });
reads('2 speaker aur ek dj booth lagao', [{ op: 'add', item: 'speaker', count: 2 }, { op: 'add', item: 'dj_console', count: 1 }], { hall: true });
reads('sofa hatao aur ek kursi lagao', [{ op: 'remove', item: 'sofa_3' }, { op: 'add', item: 'dining_chair', count: 1 }]);
reads('ek aur kursi rakh do', { op: 'add', item: 'dining_chair', count: 1 });
reads('bed ke paas lamp rakho', { op: 'add', item: 'floor_lamp', near: true });
reads('bed ke paas aur ek lamp lagao', { op: 'add', item: 'floor_lamp', near: true });
reads('sofa ko khidki ke paas rakho', []);
reads('stage ka parda gulabi karo', { op: 'color', target: 'curtains', color: C.gulabi }, { hall: true });
reads('iske pair sunehre kar do', item('selected', { c2: C.gold }), SOFA);
reads('sari deewarein pili kar do', { op: 'color', target: 'wall', color: C.peela });
reads('दरवाज़ा कांच का कर दो', { op: 'item', target: 'door', like: 'glass' });
reads('हॉल में फोटो बूथ लगाओ', { op: 'add', item: 'photo_booth' }, { hall: true });
test('the head of a name takes the s', () => assert.deepStrictEqual([run("plural(2, 'Speaker on a stand')"), run("plural(1, 'LED wall')"), run("plural(3, 'Chair')")], ['2 speakers on a stand', '1 LED wall', '3 chairs']));
reads('isko copy karo', { op: 'copy', target: 'selected' }, SOFA);
// walls
reads('saamne wali deewar neeli', { op: 'wall', side: 'front', c: C.neeli });
reads('peeche wali deewar green karo', { op: 'wall', side: 'front', c: C.green });
reads('baayi wali deewar white karo', { op: 'wall', side: 'left', c: C.white });
reads('isko neela karo', { op: 'wall', side: 'e', c: C.neela }, { wall: 'e' });
reads('left wall white', { op: 'wall', side: 'w', c: C.white });
reads('saamne wali deewar par brick lagao', { op: 'wall', side: 'front', f: 'brick' });
reads('sab deewar par wallpaper lagao', { op: 'wall', side: 'all', f: 'wallpaper' });
reads('north wall blue stripes', { op: 'wall', side: 'n', c: C.blue, f: 'stripes' });
reads('tv wali deewar grey karo', { op: 'wall', by: 'tv', c: C.grey });
reads('bed ke peeche wali deewar par panelling karo', { op: 'wall', by: 'bed', f: 'panelling' });
reads('deewar ka color furniture se match karo', { op: 'wall', match: true });
reads('सामने वाली दीवार नीली करो', { op: 'wall', side: 'front', c: C.neeli });
reads('deewar neeli karo', { op: 'color', target: 'wall', color: C.neeli });
reads('saamne wali deewar par tv lagao', { op: 'add', item: 'wall_tv', side: 'front' });
reads('पीछे वाली दीवार पर ईंट लगाओ', { op: 'wall', side: 'front', f: 'brick' });
reads('टीवी 65 इंच सैमसंग', item('tv', { o: '65', b: 'Samsung' }));
reads('क्या टीवी 75 इंच आएगा', { op: 'ask', about: 'fits', target: 'tv' });
// questions
reads('bed ka price kya hai', { op: 'ask', about: 'price', target: 'bed' });
reads('tv kitne ka hai?', { op: 'ask', about: 'price', target: 'tv' });
reads('75 inch tv ka price?', { op: 'ask', about: 'price', target: 'tv', patch: { o: '75' } });
reads('kya TV 75 inch aayega', { op: 'ask', about: 'fits', target: 'tv', patch: { o: '75' } });
reads('will a king size bed fit', { op: 'ask', about: 'fits', target: 'bed', patch: { o: 'king' } });
reads('kitne chair hai', { op: 'ask', about: 'count', target: 'chair' });
reads('sofa kitna bada hai', { op: 'ask', about: 'size', target: 'sofa' });
reads('sofa ke kitne type hai', { op: 'ask', about: 'kinds', target: 'sofa' });
reads('total kitna hua', { op: 'ask', about: 'total' });
reads('room ka size kya hai', { op: 'ask', about: 'room' });
reads('बेड की कीमत क्या है', { op: 'ask', about: 'price', target: 'bed' });
// the hall keeps its own words
reads('sofa blue karo', { op: 'color', target: 'sofa', color: C.blue }, { hall: true });
reads('chandelier ka price kya hai', { op: 'ask', about: 'price', part: 'lights' }, { hall: true });
reads('isko ghumao', item('selected', { turn: -90 }), { hall: true, ...SOFA });
reads('blue karo', [], { hall: true });
// not understood is said, not guessed
reads('kuch accha sa kar do', []);
reads('sofa par billi bithao', []);

reads('blue sofa ko red karo', item('sofa', { c: C.red }));
reads('king size bed ko ghumao', item('bed', { turn: -90 }));
reads('queen bed lagao', { op: 'add', item: 'bed_double', patch: { o: 'queen' } });

test('at least 80 sentences', () => assert.ok(sentences >= 80, String(sentences)));
// -------------------------------------------------------------- what it does
run(`refreshScene = renderItems = updateUIStats = itemsChanged = () => {}; showGlobalToast = () => {}; camera = { position: { x: 0, y: 2, z: 9 } }; controls = { target: { x: 0, y: 0, z: 0 } }; designId = 'test1'; var shown = null; showPromptResult = d => { shown = d; };`);
const S = () => plain(run('sceneState')), open = (type, items) => { run('closeChoice()'); ctx.T = type; ctx.I = items; run('sceneState = freshState(T); selectedId = null; if (I) sceneState.items = I.map(([t, over]) => makeItem(t, { ...over }))'); return S(); };
const say = text => { ctx.X = text; const r = run('runCommands(X)'); return { ...plain({ done: r.done, rest: r.rest, asked: r.asked, unchanged: r.unchanged }), text: r.done.join('. ') }; };
const one = t => S().items.find(it => it.t.startsWith(t)), pick = t => { ctx.T = t; run('selectedId = sceneState.items.find(it => it.t.startsWith(T)).id'); };
const does = (room, text, check, items, before) => test(`does: ${text}`, () => { open(room, items); if (before) before(); const was = S(), r = say(text); check(r, S(), was); });
const same = (now, was) => assert.deepStrictEqual(now, was);

// "mandap" means the one that is there, whatever its kind
does('custom', 'mandap ka color laal karo', () => assert.strictEqual(one('mandap_floral').c, C.laal), [['mandap_floral', { x: 0, z: 0 }]]);
does('custom', 'mandap ko royal dome karo', () => assert.ok(one('mandap_royal')), [['mandap_floral', { x: 0, z: 0 }]]);
does('custom', 'stage gol karo', () => assert.ok(one('stage_round')), [['stage_platform', { x: 0, z: 0 }]]);
does('bedroom', 'bed ko ghumao', (r, s) => { assert.strictEqual(one('bed_double').r, 270); assert.match(r.text, /turned 90/); assert.ok(!r.unchanged); });
does('bedroom', 'bed queen size karo aur laal karo', r => { const b = one('bed_double'); assert.strictEqual(b.o, 'queen'); assert.strictEqual(b.c, C.laal); assert.match(r.text, /Queen/); });
does('living', 'tv 75 inch samsung', () => { const tv = one('tv_unit'); assert.strictEqual(tv.o, '75'); assert.strictEqual(tv.b, 'Samsung'); });
does('living', 'tv 60 inch karo', (r, s, was) => { same(s, was); assert.match(r.text, /does not come in 60 inch.*65 inch/); });
does('living', 'sofa ko L shape karo', () => assert.ok(one('sofa_l_'), JSON.stringify(S().items.map(i => i.t))));
does('living', 'sofa blue karo', (r, s) => { assert.strictEqual(one('sofa_3').c, C.blue); assert.notStrictEqual(one('armchair').c, C.blue); });
does('living', 'isko L shape karo', () => assert.ok(one('sofa_l_')), null, () => pick('sofa_3'));
does('bedroom', 'isko L shape karo', (r, s, was) => { same(s, was); assert.match(r.text, /There is no L shape for the double bed/); }, null, () => pick('bed_double'));
does('living', 'isko ghumao', (r, s, was) => { same(s, was); assert.match(r.text, /Click the item first/); });
does('living', 'bed ghumao', (r, s, was) => { same(s, was); assert.ok(r.unchanged); assert.match(r.text, /There is no bed here/); });
does('living', 'mujhe king size bed chahiye', () => assert.strictEqual(one('bed_double').o, 'king'));
does('living', '55 inch LG tv lagao', () => { const tv = one('wall_tv'); assert.strictEqual(tv.o, '55'); assert.strictEqual(tv.b, 'LG'); });
does('bedroom', 'khidki ka frame kala karo', () => assert.strictEqual(one('window').c2, C.kala));
does('bedroom', 'parda hatao', () => assert.strictEqual(one('window').o, 'plain'));
does('bedroom', 'wardrobe 9 feet chauda karo', () => assert.ok(Math.abs(run('Furniture.sizeOf')(one('wardrobe'))[0] - 2.74) < 0.02));
does('bedroom', 'wardrobe 90 feet chauda karo', r => { assert.ok(Math.abs(run('Furniture.sizeOf')(one('wardrobe'))[0] - 3.6) < 0.02); assert.match(r.text, /as far as this model allows/); });
does('bedroom', 'bed chhota karo', () => assert.strictEqual(one('bed_double').o, 'queen'));
does('bedroom', 'bed ghumao', (r, s, was) => { same(s, was); assert.match(r.text, /locked/); }, null, () => run("sceneState.items.find(it => it.t === 'bed_double').locked = true"));
does('living', 'saamne wali deewar neeli', (r, s) => { assert.strictEqual(s.room.walls.n.c, C.neeli); assert.deepStrictEqual(Object.keys(s.room.walls), ['n']); });
does('living', 'saamne wali deewar neeli', (r, s) => assert.strictEqual(s.room.walls.w.c, C.neeli), null, () => run('camera.position = { x: 9, y: 2, z: 0 }'));
run('camera.position = { x: 0, y: 2, z: 9 }');
does('living', 'tv wali deewar par brick lagao', (r, s) => assert.strictEqual(s.room.walls.e.f, 'brick'));
does('living', 'deewar furniture se match karo', (r, s, was) => assert.notStrictEqual(s.room.wallColor, was.room.wallColor));
does('living', 'saamne wali deewar par tv lagao', () => assert.strictEqual(one('wall_tv').wall, 'n'));

does('living', 'sofa ko L shape karo', r => assert.match(r.text, /overlaps/), [['sofa_3', { x: 0, z: 0 }], ['side_table', { x: 0.9, z: 0.75 }]]);
does('living', '65 inch samsung tv lagao', r => assert.match(r.text, /Added 1 wall TV, 65 inch, Samsung/));

// two beds: never a guess
const TWO = [['bed_double', { x: -1.2, z: -1, c: 1 }], ['bed_double', { x: 1.2, z: -1, c: 2 }]];
does('bedroom', 'bed ghumao', (r, s, was) => { same(s, was); assert.ok(r.asked); assert.strictEqual(say('2').asked, false); assert.deepStrictEqual(S().items.map(it => it.r), [0, 270]); }, TWO);
does('bedroom', 'bed ghumao aur blue karo', r => { assert.ok(r.asked); say('dono'); assert.deepStrictEqual(S().items.map(it => [it.r, it.c]), [[270, C.blue], [270, C.blue]]); }, TWO);
does('bedroom', 'bed hata do', (r, s, was) => { same(s, was); say('pehla'); assert.deepStrictEqual(S().items.map(it => it.c), [2]); }, TWO);
does('bedroom', 'bed blue karo', r => { assert.ok(!r.asked); assert.deepStrictEqual(S().items.map(it => it.c), [1, C.blue]); }, TWO, () => run('selectedId = sceneState.items[1].id'));
does('bedroom', 'doosra bed ghumao', () => assert.deepStrictEqual(S().items.map(it => it.r), [0, 270]), TWO);
does('bedroom', 'sab bed ghumao', () => assert.deepStrictEqual(S().items.map(it => it.r), [270, 270]), TWO);
does('bedroom', 'bed ghumao', (r, s, was) => { say('cancel'); same(S(), was); say('2'); same(S(), was); }, TWO);
does('bedroom', 'teesra bed ghumao', (r, s, was) => { same(s, was); assert.match(r.text, /only 2/); }, TWO);

// questions change nothing
const asks = (room, text, re, items, before) => does(room, text, (r, s, was) => { same(s, was); assert.ok(r.unchanged, 'undo is offered for a question'); assert.match(r.text, re); }, items, before);
asks('bedroom', 'bed ka price kya hai', /^Double bed.*: ₹[\d,]+.*\(sample price\)$/);
asks('living', 'tv kitne ka hai', /₹[\d,]+/);
asks('living', '75 inch tv ka price?', /75 inch: ₹/);
asks('living', 'kya TV 75 inch aayega', /^(Yes|No)/);
asks('bath', 'kya king size bed aayega', /^No/);
asks('office', 'kitne chair hai', /13 chairs/);
asks('living', 'room ka size kya hai', /18 ft × 16 ft/);
asks('living', 'sofa ke kitne type hai', /L shape/);
asks('living', 'total kitna hua', /₹/);
asks('hall', 'chandelier ka price kya hai', /Chandeliers: ₹/);
test('a size asked about has the price of that size', () => { open('living', [['wall_tv', {}]]); const p = t => +/₹([\d,]+)/.exec(say(t).text)[1].replace(/,/g, ''); assert.ok(p('32 inch tv ka price') < p('75 inch tv ka price')); assert.strictEqual(p('75 inch tv ka price'), Math.round(run("itemPriceInfo({ t: 'wall_tv', o: '75' }).usd * USD_TO_INR"))); });

// ------------------------------------------------- what comes back from a model
test('only known things pass from the model', () => {
  open('bedroom', TWO);
  const id = S().items[0].id, clean = raw => { ctx.R = raw; return plain(run('cleanOps(R)')); };
  assert.deepStrictEqual(clean([{ op: 'item', target: 'bed', id, patch: { turn: 90, c: 0xff0000, evil: 1, t: 'door' } }]), []); // a bed does not become a door
  assert.deepStrictEqual(clean([{ op: 'item', target: 'bed', id, patch: { turn: 9999, c: 0xff0000, evil: 1, b: '<b>LG</b>' } }]), [{ op: 'item', target: 'bed', id, patch: { b: 'bLGb', c: 0xff0000, turn: 360 } }]);
  assert.deepStrictEqual(clean([{ op: 'item', target: '__proto__', patch: { turn: 90 } }, { op: 'add', item: 'constructor' }, { op: 'eval' }, null, 7, { op: 'wall', f: 'lava' }, { op: 'size', width: NaN, length: 4 }]), []);
  assert.deepStrictEqual(clean('x'), []);
});
test('the model is told kinds, ids and sizes, and nothing personal', () => {
  open('living'); run("designName = 'Sharma ji'; sceneState.items[1].b = 'Secret brand'; sceneState.items.push({ id: 'file1234', t: 'file', asset: 'abcd1234', name: 'Ramesh sofa', x: 0, z: 0, r: 0 })");
  const r = plain(run('roomForModel()')), text = JSON.stringify(r);
  assert.ok(!/Sharma|Secret|Ramesh/.test(text)); assert.ok(r.items.every(i => i.id && i.type && i.size.length === 3)); assert.ok(r.families.sofa.length > 3); assert.ok(text.length < 32000, String(text.length));
});
console.log(`${sentences} sentences`);
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
