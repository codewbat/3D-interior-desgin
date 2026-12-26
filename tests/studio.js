// Run with: node tests/studio.js   (no packages needed)
// What a new design is like before anything is changed.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: anything, localStorage: anything, indexedDB: anything, location: anything, console, setTimeout: () => 0, clearTimeout() {}, performance, CustomEvent: anything, addEventListener() {}, fetch: () => new Promise(() => {}) });
const run = code => vm.runInContext(code, ctx);
['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'commands', 'studio', 'shape', 'rates', 'master', 'itemtools']
  .forEach(f => vm.runInContext(fs.readFileSync(path.join(root, `${f}.js`), 'utf8'), ctx, { filename: `${f}.js` }));

let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 6).join('\n     ')}`); } };
const rooms = run('Object.keys(ROOM_TYPES)');

rooms.forEach(id => test(`${id}: starts within its own budget`, () => {
  const inr = Math.round(run('priceScene')(run('freshState')(id)).totalUSD * run('USD_TO_INR'));
  assert.ok(inr <= run('ROOM_TYPES')[id].budgetINR, `${inr} of ${run('ROOM_TYPES')[id].budgetINR}`);
}));
// The ideas under the picture must do something, also the one with a budget
rooms.forEach(id => (run('ROOM_TYPES')[id].ideas || []).filter(([label]) => /^Fit to/.test(label)).forEach(([label, text]) => test(`${id}: "${label}" can be done`, () => {
  const st = run('freshState')(id), money = run('parseMoney')(text), plan = run('planForBudget')(st, money.amount / run('USD_TO_INR'), 'balanced', {});
  assert.ok(plan.state && plan.possible !== false, `the lowest is ${Math.round(plan.minUSD * run('USD_TO_INR'))}`);
})));

// On a phone held sideways the panel stands at the side, or it covers the turn buttons; and the name stays off the undo buttons
test('low and narrow screens have their own layout', () => {
  const css = f => fs.readFileSync(path.join(root, f), 'utf8');
  assert.match(css('css/itemtools.css'), /@media \(max-height: 500px\)[^{]*\{\s*\.item-bar:not\(\.hidden\) \{ left: auto; right: 8px;/);
  assert.match(css('style.css'), /\.design-name \{ width: 130px; max-width: 100%; \}/);
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
