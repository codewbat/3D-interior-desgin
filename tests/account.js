// Run with: node tests/account.js   (no packages needed; starts its own server and database)
// Several "devices" are signed in to one real server. Nothing is drawn.
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), assert = require('assert'), crypto = require('crypto'), { spawn } = require('child_process');
const root = path.join(__dirname, '..'), folder = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-test-')), PORT = 20000 + crypto.randomInt(20000);
const source = Object.fromEntries(['models', 'furniture', 'furniture-seating', 'furniture-beds', 'furniture-tables', 'furniture-openings', 'furniture-events', 'rooms', 'budget', 'app', 'rates', 'commands', 'studio', 'walk', 'shape', 'facts', 'materials', 'account', 'home'].map(f => [f, fs.readFileSync(path.join(root, `${f}.js`), 'utf8')]));
const anything = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : anything), apply: () => anything, construct: () => anything, set: () => true });
const plain = v => JSON.parse(JSON.stringify(v));

let devices = 0;
// One browser: its own storage, cookie and network address (new accounts are limited per address). tab() opens another page on the same ones.
function device() {
  const d = { address: `10.1.0.${++devices}`, data: new Map(), cookie: '', online: true, loseReply: false, calls: [], toasts: [], tabs: [] };
  const storage = new Proxy({}, {
    get: (t, k) => ({ getItem: i => (d.data.has(i) ? d.data.get(i) : null), setItem: (i, v) => { if (d.full) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); d.data.set(i, String(v)); }, removeItem: i => d.data.delete(i) })[k],
    ownKeys: () => [...d.data.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true })
  });
  let turn = Promise.resolve();
  const locks = { request: (name, fn) => { const p = turn.then(fn); turn = p.catch(() => {}); return p; } };
  d.fetch = async (url, o = {}) => {
    d.calls.push(url);
    if (!d.online) throw new TypeError('offline');
    const r = await fetch(`http://127.0.0.1:${PORT}${url}`, { ...o, keepalive: undefined, headers: { ...o.headers, 'X-Forwarded-For': d.address, 'X-Forwarded-Proto': 'https', ...(d.cookie ? { Cookie: d.cookie } : {}) } });
    if (r.headers.get('set-cookie')) d.cookie = r.headers.get('set-cookie').split(';')[0];
    if (d.loseReply && url.endsWith('/save')) { await r.text(); throw new TypeError('closed'); }
    return r;
  };
  d.tab = (withLocks = true) => {
    const ctx = vm.createContext({ THREE: anything, document: anything, window: anything, navigator: withLocks ? { locks } : {}, localStorage: storage, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, indexedDB: anything, location: anything, console, setTimeout, clearTimeout, performance, AbortSignal, addEventListener() {}, fetch: d.fetch, toast: (...t) => d.toasts.push(t.join(': ')) });
    Object.entries(source).forEach(([f, code]) => vm.runInContext(code, ctx, { filename: `${f}.js` }));
    const run = code => vm.runInContext(code, ctx);
    run('Hooks.setup[Hooks.setup.length - 1]()'); // the part of home.js, which is last
    run('Home.open = id => { homeOpened = id; }; var homeOpened = null'); // drawing is not under test
    // The scene is not under test: opening a design only takes over its data
    run(`openDesign = doc => { const state = cleanState(doc.state); designId = doc.id || newId(); designName = doc.name; sceneState = state; saveNow(); };
      restoreLast = () => { const d = listDesigns()[0]; openDesign(d || { name: 'Fresh', state: freshState('hall') }); }; openDrawer = () => {}; showGlobalToast = toast;
      designDocument = () => ({ version: 1, id: designId, name: designName, updated: Date.now(), state: sceneState, budget: { target: 5, currency: 'INR', locks: {} }, camera: { p: [Math.random(), 1, 1], t: [0, 0, 0] } });`);
    const t = {
      run, sync: () => run('Account.syncAll()'), status: () => run('Account.status'),
      start: async () => { run('Account.setup()'); for (let i = 0; i < 100 && !run('Account.user'); i++) await new Promise(ok => setTimeout(ok, 20)); await t.sync(); },
      make: (name, room = 'living') => run(`openDesign({ name: ${JSON.stringify(name)}, state: freshState('${room}') }); designId`),
      open: id => run(`openDesign(JSON.parse(localStorage.getItem(SAVE_KEY + '${id}')))`),
      edit: height => run(`sceneState.room.height = ${height}; saveNow()`),
      del: id => { run(`designId = null; localStorage.removeItem(SAVE_KEY + '${id}')`); const m = d.meta(id); if (m && m.uid) d.data.set(`studio:sync:${id}`, JSON.stringify({ ...m, gone: true })); return t.sync(); }
    };
    return t;
  };
  d.docs = () => [...d.data].filter(([k]) => k.startsWith('studio:design:')).map(([, v]) => JSON.parse(v));
  d.names = () => d.docs().map(x => x.name).sort();
  d.doc = id => d.docs().find(x => x.id === id);
  d.meta = id => JSON.parse(d.data.get(`studio:sync:${id}`) || 'null');
  d.enter = async (kind, who) => { const r = await d.fetch(`/api/account/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(who) }); assert.ok(r.ok, `${kind}: ${r.status}`); };
  d.account = async () => (await (await d.fetch('/api/designs')).json()).designs;
  return d;
}
const person = () => ({ name: `test-${crypto.randomBytes(5).toString('hex')}`, password: crypto.randomBytes(9).toString('base64') });

let failed = 0, passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.stack).split('\n').slice(0, 14).join('\n     ')}`); } };

async function pair() { // one person, two devices, one design on both
  const who = person(), a = device(), b = device();
  await a.enter('register', who); await b.enter('login', who);
  const A = a.tab(), B = b.tab();
  await A.start(); await B.start();
  const id = A.make('Drawing room');
  await A.sync(); await B.sync();
  const got = await (await b.fetch(`/api/designs/${id}`)).json();
  b.data.set(`studio:design:${id}`, JSON.stringify(got.doc)); // as "Open" does
  b.data.set(`studio:sync:${id}`, JSON.stringify({ uid: a.meta(id).uid, rev: got.rev, hash: B.run('Account.hashOf')(got.doc) }));
  B.open(id);
  return { who, a, b, A, B, id };
}

(async () => {
  const server = spawn('python', ['trellis_server.py'], { cwd: root, stdio: 'ignore', env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', STUDIO_TRUST_PROXY: '1', STUDIO_REGISTRATION: '1', STUDIO_DB: path.join(folder, 'test.db'), PYTHONDONTWRITEBYTECODE: '1' } });
  try {
    for (let i = 0; i < 100; i++) { if (await fetch(`http://127.0.0.1:${PORT}/api/health`).then(r => r.ok, () => false)) break; await new Promise(ok => setTimeout(ok, 100)); }

    await test('the fingerprint sees real changes only', async () => {
      const T = device().tab(), hash = T.run('Account.hashOf'), base = T.run(`({ version: 1, id: 'abcd', name: 'x', updated: 1, state: freshState('living'), budget: { target: 5, currency: 'INR', locks: { chairs: false } }, camera: 1 })`), h = hash(base);
      assert.strictEqual(hash({ ...base, updated: 9, camera: 2, id: 'zzzz', budget: { locks: {}, currency: 'INR', target: 5 } }), h);
      assert.strictEqual(hash({ ...base, state: T.run('cleanState')(plain(base.state)) }), h);
      const old = plain(base.state); delete old.view; delete old.customModels; // saved before those fields existed
      assert.strictEqual(hash({ ...base, state: old }), h);
      assert.notStrictEqual(hash({ ...base, name: 'y' }), h);
      assert.notStrictEqual(hash({ ...base, budget: { ...base.budget, target: 6 } }), h);
      assert.notStrictEqual(hash({ ...base, extra: 1 }), h);
      const priced = p => hash({ ...base, budget: { ...base.budget, rates: { id: 'abcdef', name: 'Delhi', currency: 'INR', percent: p, rates: { 'item.sofa_3': 9 } } } });
      assert.notStrictEqual(priced(0), h); assert.notStrictEqual(priced(0), priced(5));
      const moved = plain(base.state); moved.items[0].x += 0.01;
      assert.notStrictEqual(hash({ ...base, state: moved }), h);
    });

    await test('every room type goes up and comes back the same', async () => {
      const { a, A } = await pair();
      for (const room of ['hall', 'office', 'living', 'bedroom', 'cafe', 'custom']) A.make(room, room);
      await A.sync();
      assert.strictEqual((await a.account()).length, 7);
      assert.strictEqual(A.status(), 'All designs are in your account');
      const n = a.calls.length;
      await A.sync();
      assert.deepStrictEqual(a.calls.slice(n), ['/api/designs']); // nothing is sent twice
    });

    await test('a newer version comes down when nothing changed here', async () => {
      const { b, A, B, id } = await pair();
      A.edit(3.3); await A.sync(); await B.sync();
      assert.strictEqual(b.doc(id).state.room.height, 3.3);
      assert.strictEqual(B.run('sceneState.room.height'), 3.3);
      assert.deepStrictEqual(b.names(), ['Drawing room']);
      const n = b.calls.length; await B.sync();
      assert.deepStrictEqual(b.calls.slice(n), ['/api/designs']);
    });

    await test('both changed: both are kept, on both devices', async () => {
      const { a, b, A, B, id } = await pair();
      A.edit(3.3); await A.sync(); B.edit(3.6); await B.sync();
      assert.deepStrictEqual(b.names(), ['Drawing room', 'Drawing room (other device)']);
      assert.strictEqual(b.doc(id).state.room.height, 3.6);
      assert.strictEqual(b.docs().find(d => d.id !== id).state.room.height, 3.3);
      assert.strictEqual((await a.account()).length, 2);
      await A.sync(); await A.sync(); await B.sync();
      assert.strictEqual(a.doc(id).state.room.height, 3.6);
      assert.strictEqual((await a.account()).length, 2);
      assert.strictEqual(B.status(), 'All designs are in your account');
    });

    await test('a server put back from a backup does not cover newer work', async () => {
      const { a, A, id } = await pair();
      A.edit(3.1); await A.sync(); A.edit(3.2); await A.sync();
      const key = `studio:sync:${id}`, m = JSON.parse(a.data.get(key));
      a.data.set(key, JSON.stringify({ ...m, rev: m.rev + 5, sent: [] })); // this device saw a later number than the server now has
      await A.sync();
      assert.strictEqual(a.doc(id).state.room.height, 3.2);
    });

    await test('full storage during a conflict loses nothing', async () => {
      const { a, b, A, B, id } = await pair();
      A.edit(3.3); await A.sync(); B.edit(3.6);
      b.full = true; await B.sync();
      assert.strictEqual(b.doc(id).state.room.height, 3.6);
      assert.strictEqual((await (await a.fetch(`/api/designs/${id}`)).json()).doc.state.room.height, 3.3);
      b.full = false; await B.sync();
      assert.strictEqual(b.docs().length, 2);
    });

    await test('an upload whose answer was lost is not taken for another device', async () => {
      const { a, A, id } = await pair();
      a.loseReply = true; A.edit(3.3); await A.sync();
      a.loseReply = false; A.edit(3.4); await A.sync();
      assert.deepStrictEqual(a.names(), ['Drawing room']);
      assert.strictEqual((await (await a.fetch(`/api/designs/${id}`)).json()).doc.state.room.height, 3.4);
    });

    await test('offline work waits and goes up later', async () => {
      const { a, A } = await pair();
      a.online = false; A.edit(3.7); A.make('Second'); await A.sync();
      assert.strictEqual(A.status(), 'Offline, saved on this device');
      a.online = true; await A.sync();
      assert.strictEqual(A.status(), 'All designs are in your account');
      assert.strictEqual((await a.account()).length, 2);
    });

    await test('two tabs send a design once, with and without locks', async () => {
      for (const locks of [true, false]) {
        const { a, A, id } = await pair(), T = a.tab(locks);
        await T.start(); T.open(id); A.edit(3.2); T.open(id);
        await Promise.all([A.sync(), T.sync()]);
        assert.deepStrictEqual(a.names(), ['Drawing room']);
        assert.strictEqual((await a.account())[0].rev, 2, `locks ${locks}`);
      }
    });

    await test('deleting here deletes there, unless it was changed there', async () => {
      const { a, b, A, B, id } = await pair();
      const other = B.make('Another'); await B.sync();      // the first one is no longer on screen
      await A.del(id); await B.sync();
      assert.deepStrictEqual(b.names(), ['Another']);
      await B.sync(); await A.sync();
      assert.deepStrictEqual((await a.account()).map(d => d.id), [other]);
      const again = await pair();
      again.B.edit(3.9); await again.B.sync(); await again.A.del(again.id);
      assert.strictEqual((await again.a.account()).length, 1);
      assert.strictEqual(again.b.docs().length, 1);
    });

    await test('a design deleted elsewhere stays while it is open, and comes back only if edited', async () => {
      const { a, b, A, B, id } = await pair();
      await A.del(id); await B.sync();
      assert.strictEqual(b.docs().length, 1);
      assert.strictEqual((await a.account()).length, 0);
      B.edit(4); await B.sync();
      assert.strictEqual((await a.account()).length, 1);
      assert.strictEqual(b.doc(id).state.room.height, 4);
    });

    await test('designs from before signing in are asked about, not taken', async () => {
      const who = person(), d = device(), T = d.tab();
      T.make('Old one'); await d.enter('register', who); await T.start();
      assert.strictEqual((await d.account()).length, 0);
      T.run('Account.answer')(['ask'], false); T.make('New one'); await T.sync();
      assert.deepStrictEqual((await d.account()).map(x => x.name), ['New one']);
      T.run('Account.answer')(['keep'], true); await T.sync();
      assert.strictEqual((await d.account()).length, 2);
    });

    await test('the next person on this browser does not get these designs', async () => {
      const { a, A, B, id } = await pair();
      await A.run('Account.signOut')(false);
      assert.deepStrictEqual(a.names(), ['Drawing room']);
      await a.enter('register', person());
      const N = a.tab(); await N.start(); N.open(id); N.edit(2.5); await N.sync();
      assert.strictEqual((await a.account()).length, 0);
      A.run('Account.signOut'); // the old tab still believes the first person is here
      await B.sync();
      assert.strictEqual(B.run('sceneState.room.height') === 2.5, false);
    });

    await test('signing out on a shared computer removes only what is safe', async () => {
      const { a, A } = await pair();
      A.make('Kept here'); a.data.set(`studio:sync:${A.run('designId')}`, '{"keep":1}');
      await A.run('Account.signOut')(true);
      assert.deepStrictEqual(a.names(), ['Kept here']);
      assert.strictEqual(a.data.has('studio:account'), false);
      const { b, B } = await pair();
      await B.run('Account.signOut')(true);
      assert.deepStrictEqual(b.names(), ['Fresh']); // the open one is not saved back
    });

    await test('signing out with remove also takes the homes, and signing in again uploads no new rooms', async () => {
      const { a, A } = await pair(), plan = { size: [4, 4], walls: [], openings: [], rooms: [{ id: 'room1', name: 'Hall', type: 'living', box: [0.2, 0.2, 3.8, 3.8] }] };
      const id = A.make('Flat: Hall'); a.data.set('studio:home:home1', JSON.stringify({ id: 'home1', name: 'Flat', plan, rooms: { room1: id } })); a.data.set('studio:home-open', 'home1');
      await A.sync(); assert.strictEqual(A.run('Account.has')(id), true); assert.strictEqual(A.run('Account.has')('nothere1'), false);
      const there = (await a.account()).length;
      assert.strictEqual(A.run('Home.list().length'), 1);
      await A.run('Account.signOut')(true);
      assert.deepStrictEqual([...a.data.keys()].filter(k => k.startsWith('studio:home')), []); assert.strictEqual(A.run('Account.has')(id), null); assert.ok(there >= 2);
    });

    // A flat with two rooms, made on the first of two devices
    const PLAN = { size: [6, 4], walls: [[0, 0, 6, 0.2]], openings: [], rooms: [{ id: 'room1', name: 'Hall', type: 'living', box: [0.2, 0.2, 3.8, 3.8] }, { id: 'room2', name: 'Bed', type: 'bedroom', box: [3.9, 0.2, 5.8, 3.8] }] };
    async function flat() {
      const p = await pair(), ids = [p.A.make('Flat: Hall'), p.A.make('Flat: Bed', 'bedroom')];
      p.A.open(p.id); // so that neither room is on screen
      ids.forEach((id, i) => p.a.data.set(`studio:design:${id}`, JSON.stringify({ ...p.a.doc(id), home: { id: 'home1', room: `room${i + 1}` } })));
      const put = (d, home) => d.data.set('studio:home:home1', JSON.stringify({ version: 1, id: 'home1', name: 'Flat', updated: 1, plan: PLAN, rooms: { room1: ids[0], room2: ids[1] }, ...home }));
      const get = (d, id = 'home1') => JSON.parse(d.data.get(`studio:home:${id}`) || 'null'), homes = d => [...d.data.keys()].filter(k => k.startsWith('studio:home:')).map(k => k.slice(12));
      put(p.a);
      await p.A.sync();
      return { ...p, ids, put, get, homes };
    }
    const both = async p => { await p.B.sync(); await p.B.run("Account.openRemoteHome('home1')"); };

    await test('a home goes to the account and opens on another device with all its rooms', async () => {
      const p = await flat(), n = p.a.calls.length;
      await p.A.sync(); assert.deepStrictEqual(p.a.calls.slice(n), ['/api/designs']); // nothing is sent twice
      assert.strictEqual(p.a.meta('h:home1').rev, 1); assert.strictEqual(p.A.status(), 'All designs are in your account');
      await p.B.sync(); assert.deepStrictEqual(p.homes(p.b), []); // it waits in the list until it is opened
      await p.B.run("Account.openRemoteHome('home1')");
      const { updated, ...there } = p.get(p.b), { updated: u, ...here } = plain(p.A.run("Home.read('home1')")); assert.deepStrictEqual(there, here);
      p.ids.forEach((id, i) => { assert.ok(p.b.doc(id), 'a room is missing'); assert.deepStrictEqual(p.b.doc(id).home, { id: 'home1', room: `room${i + 1}` }); });
      assert.strictEqual(p.B.run('homeOpened'), 'home1');
      const m = p.b.calls.length; await p.B.sync(); assert.deepStrictEqual(p.b.calls.slice(m), ['/api/designs']);
    });

    await test('a home changed on one device follows on the other, with rooms that are new', async () => {
      const p = await flat(); await both(p);
      const third = p.A.make('Flat: Store', 'custom');
      p.put(p.a, { name: 'Our flat', plan: { ...PLAN, rooms: [...PLAN.rooms, { id: 'room3', name: 'Store', type: 'custom', box: [3.9, 0.2, 5, 2] }] }, rooms: { room1: p.ids[0], room2: p.ids[1], room3: third } });
      await p.A.sync(); await p.B.sync();
      assert.strictEqual(p.get(p.b).name, 'Our flat'); assert.strictEqual(p.get(p.b).plan.rooms.length, 3); assert.ok(p.b.doc(third)); assert.deepStrictEqual(p.homes(p.b), ['home1']);
    });

    await test('a home changed on both devices is kept twice, and no room belongs to both', async () => {
      const p = await flat(); await both(p);
      p.put(p.a, { name: 'From A' }); p.put(p.b, { name: 'From B' });
      await p.A.sync(); await p.B.sync(); await p.B.sync(); await p.A.sync();
      const [copy] = p.homes(p.b).filter(id => id !== 'home1');
      assert.strictEqual(p.homes(p.b).length, 2); assert.strictEqual(p.get(p.b).name, 'From B'); assert.strictEqual(p.get(p.b, copy).name, 'From A (other device)');
      const mine = Object.values(p.get(p.b).rooms), theirs = Object.values(p.get(p.b, copy).rooms);
      assert.deepStrictEqual(mine, p.ids); assert.strictEqual(theirs.length, 2); assert.ok(!theirs.some(id => mine.includes(id)));
      theirs.forEach(id => { assert.strictEqual(p.b.doc(id).home.id, copy); assert.ok(p.b.meta(id).rev); });
      assert.strictEqual(p.get(p.a).name, 'From B'); // A had nothing newer
      const listed = (await (await p.a.fetch('/api/designs')).json()).homes; assert.deepStrictEqual(listed.map(h => h.name).sort(), ['From A (other device)', 'From B']);
    });

    await test('a home deleted on one device goes on the other, unless it was changed there', async () => {
      const p = await flat(); await both(p);
      const del = (d, id) => { const m = d.meta(id); d.data.delete(id.startsWith('h:') ? `studio:home:${id.slice(2)}` : `studio:design:${id}`); d.data.set(`studio:sync:${id}`, JSON.stringify({ ...m, gone: true })); };
      ['h:home1', ...p.ids].forEach(id => del(p.a, id)); await p.A.sync(); await p.B.sync();
      assert.deepStrictEqual(p.homes(p.b), []); assert.ok(!p.ids.some(id => p.b.doc(id))); assert.strictEqual(p.a.meta('h:home1'), null);
      const q = await flat(); await both(q);
      del(q.a, 'h:home1'); await q.A.sync(); q.put(q.b, { name: 'Still wanted' }); await q.B.sync();
      assert.strictEqual(q.get(q.b).name, 'Still wanted'); assert.strictEqual((await (await q.b.fetch('/api/designs')).json()).homes.length, 1);
    });

    await test('homes made before signing in are not uploaded unasked, and go in when asked', async () => {
      const p = await flat(), c = device(), C = c.tab();
      p.put(c); await c.enter('register', person()); await C.start();
      const homes = async () => (await (await c.fetch('/api/designs')).json()).homes.length;
      assert.strictEqual(await homes(), 0); assert.strictEqual(c.meta('h:home1').ask, 1);
      C.run("Account.answer(['ask'], true)"); await C.sync(); assert.strictEqual(await homes(), 1);
    });

    await test('remove from this device: a home that could not be uploaded stays, the rest is in the account', async () => {
      const p = await flat(); p.a.data.set('studio:home:home2', JSON.stringify({ id: 'home2', name: 'Only here', plan: PLAN, rooms: {} })); p.a.data.set('studio:sync:h:home2', '{"keep":1}');
      await p.A.run('Account.signOut')(true);
      assert.deepStrictEqual(p.homes(p.a), ['home2']); assert.ok(!p.ids.some(id => p.a.doc(id)));
      const c = device(), C = c.tab(); await c.enter('login', p.who); await C.start(); await C.run("Account.openRemoteHome('home1')");
      assert.deepStrictEqual(p.homes(c), ['home1']); assert.strictEqual(c.docs().filter(d => p.ids.includes(d.id)).length, 2);
    });

    await test('no space for a home from the account: nothing of it stays behind', async () => {
      const p = await flat(); await p.B.sync();
      const before = [...p.b.data.keys()].sort(), set = p.b.data.set.bind(p.b.data);
      p.b.data.set = (k, v) => { if (k === `studio:design:${p.ids[1]}`) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); return set(k, v); };
      await p.B.run("Account.openRemoteHome('home1')"); p.b.data.set = set;
      assert.deepStrictEqual([...p.b.data.keys()].sort(), before);
    });

    await test('a server that does not know homes yet still gets the designs', async () => {
      const c = device(), real = c.fetch, asked = [];
      c.fetch = async (url, o) => { asked.push(url); if (/homes/.test(url)) return { ok: false, status: 404, json: async () => ({}) }; const r = await real(url, o); if (url !== '/api/designs') return r; const { homes, deleted_homes, ...old } = await r.json(); return { ok: true, status: 200, json: async () => old }; };
      await c.enter('register', person()); asked.length = 0;
      const C = c.tab(); await C.start(); const id = C.make('Room'); c.data.set('studio:home:home1', JSON.stringify({ id: 'home1', name: 'Flat', plan: PLAN, rooms: { room1: id } })); await C.sync();
      assert.strictEqual((await c.account()).length, 1); assert.ok(!asked.some(u => /homes/.test(u))); assert.ok(c.data.has('studio:home:home1')); assert.strictEqual(C.status(), 'Up to date');
    });

    await test('no server for accounts: the studio carries on', async () => {
      const d = device(), T = d.tab();
      d.fetch = null; T.run("fetch = async () => ({ ok: false, status: 404, json: async () => { throw new SyntaxError('html'); } })");
      T.make('Mine'); T.run('Account.setup()'); await new Promise(ok => setTimeout(ok, 30)); T.edit(3);
      assert.strictEqual(d.docs()[0].state.room.height, 3);
      assert.strictEqual(T.run('Account.user'), null);
    });
  } finally {
    server.kill();
    await new Promise(ok => { server.once('exit', ok); setTimeout(ok, 3000); });
    fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  }
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
