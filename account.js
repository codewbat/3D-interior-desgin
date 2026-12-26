// ============================================================================
// ACCOUNT: sign in, and a copy of every design and home on the app's own server.
//
// The copy on this device always comes first; the server is only told afterwards.
// studio:sync:<design id> remembers, apart from the design itself, what the server
// was last known to hold:
//   { uid, rev, hash, sent, gone }  belongs to that user's account
//   { ask } or { keep }             made before signing in; not uploaded unless asked for
// Without an entry a design is new and is uploaded at the next sync.
// Homes (see home.js) follow the same rules. In this file the id of a home is written
// h:<id>, so one list holds both. The rooms of a home are designs, and come and go with it.
// ============================================================================
const Account = (() => {
  const USER_KEY = 'studio:account', META = 'studio:sync:', ID = /^[a-z0-9]{4,20}$/, MAX_DOC = 256 * 1024;
  const readUser = () => { const u = store(() => JSON.parse(localStorage.getItem(USER_KEY)), null); return u && typeof u.id === 'string' && typeof u.name === 'string' ? { id: u.id, name: u.name.slice(0, 40) } : null; };
  let user = null, available = false, registration = true, notice = '';
  let remote = null;                 // id -> { id, name, room, updated, rev }, once the server has answered
  let busy = false, trouble = '';    // trouble: why the last sync stopped
  const waiting = new Set(), problems = new Map(), pending = new Set();
  let timer = null, retry = null, retryMs = 60000, lastSync = 0, queue = Promise.resolve();

  // ------------------------------------------------------------- what is here
  const HOME = 'h:', HOME_KEY = 'studio:home:', MAX_HOME = 128 * 1024, isHome = id => id.startsWith(HOME), bareId = id => (isHome(id) ? id.slice(HOME.length) : id);
  const keyOf = id => (isHome(id) ? HOME_KEY : SAVE_KEY) + bareId(id), pathOf = id => (isHome(id) ? 'homes' : 'designs');
  let homesToo = true; // false when the server is older than this page and does not know homes
  // Designs first: a home must not arrive somewhere before its rooms
  const localIds = () => { const keys = store(() => Object.keys(localStorage), []), of = (key, mark) => keys.filter(k => k.startsWith(key) && ID.test(k.slice(key.length))).map(k => mark + k.slice(key.length)); return [...of(SAVE_KEY, ''), ...of(HOME_KEY, HOME)]; };
  const isHere = id => store(() => localStorage.getItem(keyOf(id)), null) !== null;
  const readLocal = id => { if (isHome(id)) return Home.read(bareId(id)); const d = store(() => JSON.parse(localStorage.getItem(SAVE_KEY + id)), null); return d && d.state && d.id === id ? d : null; };
  const writeLocal = (id, doc) => localStorage.setItem(keyOf(id), JSON.stringify(doc));
  const meta = id => store(() => JSON.parse(localStorage.getItem(META + id)), null);
  const setMeta = (id, m) => store(() => (m ? localStorage.setItem(META + id, JSON.stringify(m)) : localStorage.removeItem(META + id)));
  const mine = m => !!(m && user && m.uid === user.id);
  const syncs = id => { const m = meta(id); return (homesToo || !isHome(id)) && (!m || (mine(m) && !m.gone)); };
  const setAside = kind => localIds().filter(id => (meta(id) || {})[kind]);

  // Two devices must agree on whether a design is the same. Key order, the camera and
  // fields at their default (added by a newer version of the app) do not count.
  const slim = (v, d) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return JSON.stringify(v) === JSON.stringify(d) ? undefined : v;
    const out = {};
    Object.keys(v).sort().forEach(k => { const s = slim(v[k], d && d[k]); if (s !== undefined) out[k] = s; });
    return Object.keys(out).length ? out : undefined;
  };
  function digest(text) { // cyrb53: quick, and 53 bits are plenty to notice a change
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  function hashOf(doc) {
    const { id, version, updated, camera: view, state, budget, ...rest } = doc, b = budget || {};
    const locks = Object.keys(b.locks || {}).filter(k => b.locks[k] === true).sort();
    return digest(JSON.stringify([slim(rest), slim(cleanState(state), DEFAULT_STATE), b.target || 0, b.currency === 'USD' ? 'USD' : 'INR', locks, ...(b.rates ? [slim(cleanRates(b.rates))] : [])]));
  }
  function hashHome({ id, version, updated, ...rest }) { return digest(JSON.stringify(slim(rest))); }
  const hashFor = (id, doc) => (isHome(id) ? hashHome(doc) : hashOf(doc));
  const hashes = new Map(); // id -> { text, hash }: hashing every design again would be slow
  function localHash(id) {
    const text = store(() => localStorage.getItem(keyOf(id)), null), known = hashes.get(id);
    if (known && known.text === text) return known.hash;
    const hash = store(() => hashFor(id, readLocal(id)), null); // null: damaged, so it is left alone
    hashes.set(id, { text, hash });
    return hash;
  }
  // Work on screen that a full storage could not keep. It must not be replaced.
  const unsaved = id => {
    if (id !== designId || hashOf(JSON.parse(JSON.stringify(designDocument()))) === localHash(id)) return false;
    problems.set(id, 'This device is full. Delete a design you do not need.');
    return true;
  };
  const isChanged = id => { const h = localHash(id), m = meta(id); return h !== null && h !== (m && m.hash); };

  // What the server sends is checked like a file from a stranger
  function cleanDoc(raw, id) {
    if (isHome(id)) { const home = Home.cleanHome({ ...raw, id: bareId(id) }); if (!home) throw new Error('This is not a home.'); return home; }
    if (!raw || typeof raw !== 'object') throw new Error('This is not a design.');
    const state = cleanState(raw.state);
    return { ...raw, version: SAVE_VERSION, id, name: String(raw.name || ROOM_TYPES[state.roomType].name).slice(0, 60), updated: Number.isFinite(raw.updated) ? raw.updated : Date.now(), state };
  }

  // -------------------------------------------------------------- the server
  class ServerError extends Error { constructor(code, data) { super(data.message || 'The server did not answer. Try again.'); this.code = code; this.field = data.field; } }

  async function api(path, body, last) {
    const text = body && JSON.stringify(body);
    const r = await fetch(`/api/${path}`, {
      method: body ? 'POST' : 'GET', body: text, cache: 'no-store',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(user && path !== 'account/me' ? { 'X-Studio-User': user.id } : {}) },
      ...(last ? { keepalive: text.length < 60000 } : { signal: AbortSignal.timeout(20000) })
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok && data.status === 'success', code: r.status, data };
  }
  const fetchDesign = async id => {
    const r = await api(`${pathOf(id)}/${bareId(id)}`);
    if (!r.ok && r.code !== 404) throw new ServerError(r.code, r.data);
    return r.ok ? r.data : null;
  };

  async function upload(id, base, last, tries = 0) {
    const doc = readLocal(id), hash = localHash(id), who = user, m = meta(id) || {};
    if (!doc || !hash || !who) return;
    waiting.add(id);
    if (JSON.stringify(doc).length > (isHome(id) ? MAX_HOME : MAX_DOC)) { problems.set(id, `“${doc.name}” is too big for your account. It is saved on this device.`); return; }
    // If the page closes before the answer comes, this tells our own upload from another device's
    setMeta(id, { uid: who.id, rev: m.rev || 0, hash: m.hash || '', sent: [...(m.sent || []), hash].slice(-5) });
    const r = await api(`${pathOf(id)}/save`, { id: bareId(id), doc, base_rev: base }, last);
    if (user !== who) return;
    if (r.ok) {
      const now = meta(id);
      setMeta(id, { uid: who.id, rev: r.data.rev, hash, ...(now && now.gone ? { gone: true } : {}) });
      if (remote) remote.set(id, { id, name: doc.name, ...(isHome(id) ? { rooms: Object.values(doc.rooms) } : { room: doc.state.roomType }), updated: r.data.updated, rev: r.data.rev });
      problems.delete(id);
      if (!isChanged(id)) waiting.delete(id);
    } else if (r.code === 409 && tries < 3) await resolve(id, tries + 1);
    else if ([400, 403, 413].includes(r.code)) problems.set(id, r.data.message || `“${doc.name}” could not be put in your account.`);
    else throw new ServerError(r.code, r.data);
  }

  // The server holds something other than what we last saw there
  async function resolve(id, tries = 0) {
    const who = user, found = await fetchDesign(id);
    if (user !== who || !readLocal(id)) return;
    if (!found) { await upload(id, 0, false, tries); return; }
    let theirs;
    try { theirs = cleanDoc(found.doc, id); } catch (e) { problems.set(id, `“${readLocal(id).name}” in your account cannot be read here. Reload the page to get the newest app.`); return; }
    if (id === designId) saveNow(); // the last half second of work counts too
    if (unsaved(id)) return;
    const h = hashFor(id, theirs), here = localHash(id), m = meta(id) || {};
    const settle = () => { setMeta(id, { uid: who.id, rev: found.rev, hash: h }); waiting.delete(id); problems.delete(id); };
    if (h === here) settle();
    else if (h === m.hash || (m.sent || []).includes(h)) await upload(id, found.rev, false, tries);
    else if (here === m.hash && !(found.rev < m.rev)) { // a lower number: the server went back to a backup, so keep both
      if (id === designId) {
        settle();
        openDesign({ ...theirs, camera: designDocument().camera });
        showGlobalToast('Newer version opened', 'This design was changed on another device.');
      } else { writeLocal(id, theirs); settle(); } // a home on screen sees this by itself
    } else if (isHome(id)) {
      const name = await keepBoth(id, theirs, h);
      await upload(id, found.rev, false, tries);
      showGlobalToast('Two versions kept', `“${readLocal(id).name}” was also changed on another device. That version is now “${name}”.`);
    } else {
      // Both changed: keep both. The id comes from the content, so doing this twice makes one copy.
      const copy = { ...theirs, id: `x${digest(`${id}:${h}`)}`, name: `${theirs.name.slice(0, 45)} (other device)` };
      writeLocal(copy.id, copy); // full storage stops here, with nothing lost
      setMeta(copy.id, null);
      await upload(copy.id, 0, false, 2);
      await upload(id, found.rev, false, tries);
      showGlobalToast('Two versions kept', `“${readLocal(id).name}” was also changed on another device. That version is now “${copy.name}”.`);
    }
  }

  // The other version of a home, as a home of its own. A room that is in both gets its own
  // copy of the design, or the two homes would pull at one room.
  async function keepBoth(id, theirs, h) {
    const copyId = `x${digest(`${id}:${h}`)}`, name = `${theirs.name.slice(0, 25)} (other device)`, ours = Object.values(readLocal(id).rooms), rooms = {};
    for (const [room, d] of Object.entries(theirs.rooms)) {
      if (!ours.includes(d)) { rooms[room] = d; continue; }
      const there = readLocal(d) || await fetchDesign(d), doc = there && (there.state ? there : cleanDoc(there.doc, d)), own = `x${digest(`${copyId}:${d}`)}`;
      if (!doc) continue;
      writeLocal(own, { ...doc, id: own, name: (doc.name.startsWith(`${theirs.name}:`) ? name + doc.name.slice(theirs.name.length) : doc.name).slice(0, 60), home: { id: copyId, room } });
      setMeta(own, null);
      await upload(own, 0, false, 2);
      rooms[room] = own;
    }
    writeLocal(HOME + copyId, { ...theirs, id: copyId, name, rooms });
    setMeta(HOME + copyId, null);
    await upload(HOME + copyId, 0, false, 2);
    return name;
  }

  // The designs of a home that are in the account but not here. Returns the ids that came.
  async function bringRooms(id, came = []) {
    const who = user, home = readLocal(id);
    for (const d of home ? Object.values(home.rooms) : []) {
      if (!remote.has(d) || isHere(d) || (meta(d) || {}).gone) continue;
      const found = await fetchDesign(d), doc = found && store(() => cleanDoc(found.doc, d), null);
      if (user !== who) return came;
      if (!doc || isHere(d)) continue;
      writeLocal(d, doc);
      came.push(d);
      setMeta(d, { uid: who.id, rev: found.rev, hash: hashOf(doc) });
    }
    return came;
  }

  async function removeRemote(id) {
    const m = meta(id), send = rev => api(`${pathOf(id)}/delete`, { id: bareId(id), base_rev: rev });
    let r = await send(m.rev || 0);
    if (r.code === 409) {
      const found = await fetchDesign(id), h = found && store(() => hashFor(id, cleanDoc(found.doc, id)), null);
      if (!found || h === m.hash || (m.sent || []).includes(h)) r = await send(found ? found.rev : 0);
      else { setMeta(id, null); showGlobalToast(isHome(id) ? 'Home kept in your account' : 'Design kept in your account', `“${found.doc.name}” was changed on another device after you last had it here.`); return; }
    }
    if (!r.ok) throw new ServerError(r.code, r.data);
    setMeta(id, null);
    if (remote) remote.delete(id);
  }

  // ---------------------------------------------------------------- syncing
  // One tab at a time. Where the browser has no locks, the server's revision
  // numbers still keep two tabs from covering each other.
  const alone = fn => (navigator.locks ? navigator.locks.request('studio-sync', fn) : fn());

  function run(work) {
    queue = queue.then(() => alone(async () => {
      if (!user) return;
      busy = true;
      paint();
      try {
        await work();
        trouble = '';
        retryMs = 60000;
        clearTimeout(retry);
      } catch (e) {
        if (e.code === 401) await recheck().catch(() => {});
        else {
          trouble = e.name === 'QuotaExceededError' ? 'This device is full. Delete a design you do not need.' : e.code ? 'The server is busy, saved on this device' : 'Offline, saved on this device';
          clearTimeout(retry);
          retry = setTimeout(syncAll, retryMs);
          retryMs = Math.min(retryMs * 2, 900000);
        }
      }
      busy = false;
      paint();
      decorate();
    })).catch(e => { busy = false; console.warn('Sync stopped:', e.message); });
    return queue;
  }

  const syncAll = () => run(async () => {
    const who = user;
    lastSync = Date.now();
    clearTimeout(timer);
    pending.clear();
    problems.clear();
    waiting.clear();
    saveNow();
    for (const id of localIds()) {
      const known = hashes.has(id);
      if (syncs(id) && isChanged(id)) waiting.add(id);
      if (!known) await new Promise(ok => setTimeout(ok)); // let clicks in between
    }
    const r = await api('designs');
    if (!r.ok) throw new ServerError(r.code, r.data);
    if (user !== who) return;
    homesToo = Array.isArray(r.data.homes);
    remote = new Map([...r.data.designs, ...(homesToo ? r.data.homes : []).map(d => ({ ...d, id: HOME + d.id }))].map(d => [d.id, d]));
    const deleted = new Set([...r.data.deleted, ...(homesToo ? r.data.deleted_homes : []).map(d => HOME + d)]);
    let gone = 0, homesGone = 0;
    for (const id of store(() => Object.keys(localStorage), []).filter(k => k.startsWith(META)).map(k => k.slice(META.length))) {
      const m = meta(id);
      if (isHome(id) && !homesToo) continue;
      if (mine(m) && m.gone) await removeRemote(id);
      else if (!(m && m.gone) && !isHere(id)) setMeta(id, null); // someone else's delete still has to be sent
    }
    for (const id of localIds()) {
      if (user !== who) return;
      if (!syncs(id) || localHash(id) === null || unsaved(id)) continue;
      const m = meta(id), there = remote.get(id);
      if (there && m && m.rev === there.rev) { if (isChanged(id)) await upload(id, there.rev); } else if (there) await resolve(id);
      else if (deleted.has(id) && m && m.rev && !isChanged(id)) {
        // Deleted on another device. The one on screen stays until something else is opened.
        if (id !== designId) { localStorage.removeItem(keyOf(id)); setMeta(id, null); if (isHome(id)) homesGone++; else gone++; }
      } else await upload(id, 0);
    }
    for (const id of localIds()) if (isHome(id) && mine(meta(id)) && remote.has(id)) await bringRooms(id);
    if (homesGone) showGlobalToast(homesGone === 1 ? '1 home removed here' : `${homesGone} homes removed here`, 'You deleted it on another device.');
    else if (gone) showGlobalToast(gone === 1 ? '1 design removed here' : `${gone} designs removed here`, 'You deleted it on another device.');
  });

  const push = ids => run(async () => {
    for (const id of ids) if (syncs(id) && isChanged(id)) await upload(id, (meta(id) || {}).rev || 0);
  });
  const takePending = () => { const ids = [...pending]; clearTimeout(timer); pending.clear(); return ids; };

  // The tab may be closing: no waiting for a turn, the request must leave now
  function leave() {
    saveNow();
    if (!user || busy) return;
    takePending().filter(id => syncs(id) && isChanged(id)).forEach(id => upload(id, (meta(id) || {}).rev || 0, true).catch(() => pending.add(id)));
  }

  // ------------------------------------------------------ signing in and out
  function setUser(next, why = '') {
    // Designs that were here before must not slip into an account unasked
    if (next && (!user || user.id !== next.id)) localIds().filter(id => !meta(id)).forEach(id => setMeta(id, { ask: 1 }));
    if (!next || !user || user.id !== next.id) { remote = null; waiting.clear(); problems.clear(); pending.clear(); trouble = ''; clearTimeout(retry); }
    user = next;
    notice = why;
    store(() => (user ? localStorage.setItem(USER_KEY, JSON.stringify(user)) : localStorage.removeItem(USER_KEY)));
    paint();
    decorate();
  }

  async function recheck() {
    const known = user, r = await api('account/me'); // whose cookie is it really?
    if (!r.ok) { available = !!known; if (known) trouble = 'Offline, saved on this device'; return; }
    available = true;
    registration = r.data.registration !== false;
    const u = r.data.user;
    if (u) setUser(u); else setUser(null, known ? 'You were signed out. Your designs are safe on this device; sign in to sync them.' : '');
  }

  async function begin() {
    user = readUser();
    available = !!user;
    try { await recheck(); } catch (e) { if (user) trouble = 'Offline, saved on this device'; }
    paint();
    if (user) syncAll();
  }

  async function signOut(remove, forgetRates = false) {
    if (remove) await syncAll();
    const who = user, ids = remove && remote ? localIds().filter(id => mine(meta(id)) && remote.has(id) && !isChanged(id)) : [];
    const r = await api('account/logout', {}); // only the server can end the session, so this must work
    if (!r.ok) throw new ServerError(r.code, r.data);
    const left = remove ? localIds().length - ids.length : 0;
    if (remove) Home.forget(); // before anything goes: a home on screen must be closed first
    ids.forEach(id => { localStorage.removeItem(keyOf(id)); setMeta(id, null); });
    if (forgetRates) forgetRateLists();
    if (user === who) setUser(null);
    if (ids.includes(designId)) leaveRemoved();
    if (remove) showGlobalToast('Signed out', left ? `Designs and homes that are not in your account stay on this device: ${left}.` : 'Your designs and homes were removed from this device.');
  }

  // The design on screen was removed: do not save it back
  function leaveRemoved() {
    if (!designId || store(() => localStorage.getItem(SAVE_KEY + designId), '') !== null) return;
    designId = null;
    clearTimeout(_saveTimer);
    openDrawer(null);
    restoreLast();
  }

  async function openRemote(d) {
    try {
      const found = await fetchDesign(d.id);
      if (!found) throw new Error('It was deleted on another device.');
      const doc = cleanDoc(found.doc, d.id);
      setMeta(d.id, { uid: user.id, rev: found.rev, hash: hashOf(doc) });
      $('designs-modal').close();
      openDesign(doc);
    } catch (e) { showGlobalToast('Could not open it', e instanceof TypeError || e.name === 'TimeoutError' ? 'The server cannot be reached. Try again.' : e.message); }
  }

  // A home from the account with all its rooms, or nothing of it
  async function openRemoteHome(d) {
    const came = [];
    try {
      const found = await fetchDesign(d.id);
      if (!found) throw new Error('It was deleted on another device.');
      const home = cleanDoc(found.doc, d.id);
      writeLocal(d.id, home);
      came.push(d.id);
      setMeta(d.id, { uid: user.id, rev: found.rev, hash: hashHome(home) });
      await bringRooms(d.id, came);
    } catch (e) {
      came.forEach(id => { store(() => localStorage.removeItem(keyOf(id))); setMeta(id, null); });
      showGlobalToast('Could not open it', e.name === 'QuotaExceededError' ? 'This device is full. Delete a design you do not need.' : e instanceof TypeError || e.name === 'TimeoutError' ? 'The server cannot be reached. Try again.' : e.message);
      decorate();
      return;
    }
    Home.open(bareId(d.id));
  }

  function deleteRemote(d) {
    if (!confirm(isHome(d.id) ? `Delete “${d.name}” and the designs of its rooms from your account? This cannot be undone.` : `Delete “${d.name}” from your account? This cannot be undone.`)) return;
    [d, ...(d.rooms || []).filter(id => !isHere(id)).map(id => remote.get(id)).filter(Boolean)].forEach(o => setMeta(o.id, { uid: user.id, rev: o.rev, hash: '', gone: true }));
    syncAll();
  }

  // ---------------------------------------------------------------- the panel
  const count = (n, one, many) => (n === 1 ? one : many.replace('{}', n));
  function statusText() {
    if (busy) return 'Syncing';
    if (trouble) return trouble;
    if (problems.size) return [...problems.values()][0];
    if (waiting.size) return `${waiting.size} waiting`;
    return remote && localIds().every(id => mine(meta(id)) && remote.has(id)) ? 'All designs are in your account' : 'Up to date';
  }
  const hasFiles = doc => (doc.state.items || []).some(it => it && it.t === 'file') || Object.values(doc.state.customModels || {}).some(Boolean);

  let drawn = '';
  function paint() {
    const box = $('mount-account'), key = JSON.stringify([available, registration, user, notice, setAside('ask').length, setAside('keep').length]);
    if (key !== drawn) {
      drawn = key;
      const had = box.contains(document.activeElement);
      box.hidden = !available;
      box.replaceChildren(...(user ? signedIn() : signedOut()));
      if (had) box.querySelector('input, button').focus();
    }
    if (!user) return;
    const text = statusText(), line = $('account-status');
    if (line.textContent !== text) line.textContent = text;
    line.classList.toggle('over', !busy && (!!trouble || problems.size > 0));
    $('account-files').hidden = !(designId && hasFiles({ state: sceneState }));
  }

  const button = (text, click, kind = 'btn-outline') => el('button', { className: `btn ${kind}`, type: 'button', text, on: { click } });

  // Fields, a line for errors and a button; the button waits while the server works
  function form(fields, label, submit) {
    const error = el('p', { className: 'note over', role: 'alert', id: `account-error-${fields[0].id}` }), inputs = {};
    const rows = fields.map(f => {
      const input = inputs[f.name] = el('input', { className: 'field', id: f.id, name: f.name, type: f.type || 'password', autocomplete: f.autocomplete, required: true, 'aria-describedby': error.id, ...(f.type ? { maxLength: 40, autocapitalize: 'none', spellcheck: false } : { maxLength: 200 }) });
      return el('div', { className: 'account-field' }, el('label', { htmlFor: f.id, text: f.label }), input);
    });
    const show = el('input', { type: 'checkbox', on: { change: () => fields.forEach(f => { if (!f.type) inputs[f.name].type = show.checked ? 'text' : 'password'; }) } });
    const go = el('button', { className: 'btn btn-primary btn-block', type: 'submit', text: label });
    return el('form', { className: 'account-form', noValidate: true, on: { submit: async e => {
      e.preventDefault();
      const empty = fields.find(f => !inputs[f.name].value.trim());
      Object.values(inputs).forEach(i => i.removeAttribute('aria-invalid'));
      if (empty) { error.textContent = `${empty.label} is needed`; inputs[empty.name].focus(); return; }
      error.textContent = '';
      go.disabled = true;
      try { await submit(Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value]))); } catch (err) {
        error.textContent = err instanceof ServerError ? err.message : 'The server cannot be reached. Try again.';
        const bad = inputs[err.field] || inputs[fields[fields.length - 1].name];
        bad.setAttribute('aria-invalid', 'true');
        bad.focus();
      }
      go.disabled = false;
    } } }, ...rows, el('label', { className: 'account-check' }, show, 'Show password'), error, go);
  }
  const post = async (path, body) => { const r = await api(`account/${path}`, body); if (!r.ok) throw new ServerError(r.code, r.data); return r.data; };

  let creating = false;
  function signedOut() {
    creating = creating && registration;
    const mode = (text, on) => el('button', { className: `b-chip${creating === on ? ' active' : ''}`, type: 'button', text, 'aria-pressed': String(creating === on), on: { click: () => { creating = on; drawn = ''; paint(); $('account-name').focus(); } } });
    return [
      el('h4', { className: 'section-title', text: 'Your account' }),
      el('p', { className: 'note', text: notice || 'With an account your designs are also kept on this site, and you can open them on another phone or computer. The studio works without one too.' }),
      registration ? el('div', { className: 'account-modes' }, mode('Sign in', false), mode('Create account', true)) : null,
      form([{ id: 'account-name', name: 'name', label: 'Name or email', type: 'text', autocomplete: 'username' }, { id: 'account-password', name: 'password', label: 'Password', autocomplete: creating ? 'new-password' : 'current-password' }],
        creating ? 'Create account' : 'Sign in', async v => { setUser((await post(creating ? 'register' : 'login', v)).user); creating = false; syncAll(); }),
      creating ? el('p', { className: 'note', text: 'Use at least 8 characters. Keep the password safe: only the person who runs this site can set a new one for you.' }) : null
    ].filter(Boolean);
  }

  function answer(kinds, upload) {
    kinds.flatMap(setAside).forEach(id => setMeta(id, upload ? null : { keep: 1 }));
    paint();
    if (upload) syncAll(); else decorate();
  }

  function signedIn() {
    const designs = kind => setAside(kind).filter(id => !isHome(id)).length || setAside(kind).length, ask = designs('ask'), keep = designs('keep');
    const remove = el('input', { type: 'checkbox', on: { change: () => { ratesRow.hidden = !remove.checked || !rateLists.length; } } }), rates = el('input', { type: 'checkbox' }), problem = el('p', { className: 'note over', role: 'alert' });
    const ratesRow = el('div', { hidden: true }, el('p', { className: 'note', text: 'Your rate lists are only on this device and are not in your account. They stay here unless you tick this.' }), el('label', { className: 'account-check' }, rates, 'Also delete my rate lists. This cannot be undone.'));
    const leaving = el('div', { className: 'account-ask', hidden: true },
      el('p', { text: 'Your designs and homes stay on this device after you sign out.' }),
      el('label', { className: 'account-check' }, remove, 'Remove them from this device. Choose this on a shared computer.'), ratesRow, problem,
      el('div', { className: 'grid-2' }, button('Sign out', async e => {
        const b = e.currentTarget;
        b.disabled = true;
        problem.textContent = '';
        try { await signOut(remove.checked, remove.checked && rates.checked); } catch (err) { problem.textContent = err instanceof ServerError ? err.message : 'The server cannot be reached, so you are still signed in. Try again.'; b.disabled = false; }
      }, 'btn-primary'), button('Cancel', () => { leaving.hidden = true; out.focus(); })));
    const out = button('Sign out', () => { leaving.hidden = false; remove.focus(); });
    return [
      el('h4', { className: 'section-title', text: 'Your account' }),
      el('div', { className: 'account-row' }, el('div', {}, el('strong', { text: user.name, 'data-no-translate': '' }), el('p', { className: 'note', id: 'account-status', role: 'status' })), button('Sync now', syncAll)),
      ask ? el('div', { className: 'account-ask', role: 'group', 'aria-label': 'Designs on this device' },
        el('p', { text: count(ask, 'Put the design on this device in your account?', 'Put your {} designs in your account?') }), setAside('ask').some(isHome) ? el('p', { className: 'note', text: 'Your homes go in with their rooms.' }) : null,
        el('div', { className: 'grid-2' }, button('Yes, put them in', () => answer(['ask'], true), 'btn-primary'), button('No, only here', () => answer(['ask'], false)))) : null,
      keep ? el('div', { className: 'account-row' }, el('p', { className: 'note', text: count(keep, '1 design is only on this device.', '{} designs are only on this device.') }), button('Put in account', () => answer(['keep'], true))) : null,
      el('p', { className: 'note', id: 'account-files', hidden: true, text: 'This design uses your own 3D files. They stay on this device. Another device shows a plain stand-in instead.' }),
      out, leaving,
      el('details', { className: 'account-more' }, el('summary', { text: 'Change password' }),
        form([{ id: 'account-old', name: 'password', label: 'Password now', autocomplete: 'current-password' }, { id: 'account-new', name: 'new_password', label: 'New password', autocomplete: 'new-password' }], 'Change password', async v => {
          await post('change-password', v);
          drawn = '';
          paint();
          showGlobalToast('Password changed', 'Other devices were signed out.');
        })),
      el('details', { className: 'account-more' }, el('summary', { text: 'Delete account' }),
        el('p', { className: 'note', text: 'This deletes your account and every design and home in it from this site. What is on this device stays here. It cannot be undone.' }),
        form([{ id: 'account-confirm', name: 'password', label: 'Password', autocomplete: 'current-password' }], 'Delete account', async v => {
          if (!confirm('Delete your account and the designs in it? This cannot be undone.')) return;
          const id = user.id;
          await post('delete-account', v);
          localIds().filter(d => (meta(d) || {}).uid === id).forEach(d => setMeta(d, null));
          setUser(null);
          showGlobalToast('Account deleted', 'The designs on this device are still here.');
        }))
    ].filter(Boolean);
  }

  // ------------------------------------------------- in the list of designs
  function placeOf(id) {
    const m = meta(id);
    if (m && m.uid && !mine(m)) return 'From another account, only on this device';
    if (m && !m.uid) return 'Only on this device';
    if (waiting.has(id) || !m || !m.rev) return 'Waiting to go to your account';
    if (remote && !remote.has(id)) return 'Deleted from your account, still on this device';
    const doc = readLocal(id);
    return doc && doc.state && hasFiles(doc) ? 'In your account, without your own 3D files' : 'In your account';
  }

  let whereText = '';
  function decorate() {
    if (!$('designs-modal').open) return;
    document.querySelectorAll('.account-place').forEach(n => n.remove());
    const away = user && remote ? [...remote.values()].filter(d => ID.test(bareId(d.id)) && !readLocal(d.id) && !(meta(d.id) || {}).gone) : [], homes = away.filter(d => isHome(d.id));
    const inHomes = new Set(homes.flatMap(d => d.rooms || [])), only = [...homes, ...away.filter(d => !isHome(d.id) && !inHomes.has(d.id))], box = $('mount-account-designs');
    box.hidden = !available || (!!user && !only.length);
    box.replaceChildren();
    const where = $('design-list').nextElementSibling;
    if (user) where.textContent = 'Designs are saved in this browser first, then copied to your account.';
    else where.textContent = whereText;
    if (!user) {
      if (available) box.append(el('div', { className: 'account-row' }, el('p', { className: 'note', text: 'Have designs in your account?' }), button('Sign in', () => { $('designs-modal').close(); openDrawer('share-drawer'); $('account-name').focus(); })));
      return;
    }
    document.querySelectorAll('#design-list [data-design]').forEach(row => row.querySelector('.item-row-main').append(el('span', { className: 'note account-place', text: placeOf(row.dataset.design) })));
    document.querySelectorAll('#home-list [data-home]').forEach(row => row.querySelector('.item-row-main').append(el('span', { className: 'note account-place', text: placeOf(HOME + row.dataset.home) })));
    if (!only.length) return;
    box.append(el('h4', { className: 'section-title', text: 'In your account, not on this device' }), el('div', { className: 'item-list' }, ...only.map(d => {
      const type = isHome(d.id) ? `Home, ${count((d.rooms || []).length, '1 room', '{} rooms')}` : Object.prototype.hasOwnProperty.call(ROOM_TYPES, d.room) ? ROOM_TYPES[d.room].name : 'Room';
      const when = new Date(d.updated).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
      return el('div', { className: 'item-row' }, el('div', { className: 'item-row-main' }, el('span', { text: d.name || type, ...(d.name && { 'data-no-translate': '' }) }), el('span', { className: 'note', text: `${type}, ${when}` })),
        el('button', { className: 'btn btn-outline', type: 'button', text: 'Open', 'aria-label': `Open ${d.name || type}`, on: { click: async e => {
          if (!isHome(d.id)) { openRemote(d); return; }
          e.currentTarget.disabled = true; // several rooms may take a moment
          e.currentTarget.textContent = 'Opening the home';
          await openRemoteHome(d);
        } } }),
        el('button', { className: 'btn-close', type: 'button', title: 'Delete', 'aria-label': `Delete ${d.name || type} from your account`, on: { click: () => deleteRemote(d) } }, icon('trash')));
    })));
  }

  // ------------------------------------------------------------------ wiring
  function setup() {
    whereText = $('design-list').nextElementSibling.textContent;
    $('mount-account').hidden = $('mount-account-designs').hidden = true;
    const later = id => { if (!user) return; pending.add(id); clearTimeout(timer); timer = setTimeout(() => push(takePending()), 3000); };
    document.addEventListener('studio:saved', e => later(e.detail.id));
    document.addEventListener('studio:home-saved', e => later(HOME + e.detail.id));
    document.addEventListener('studio:opened', () => paint());
    document.addEventListener('studio:chooser', decorate);
    let soon = false; // a home goes with all its rooms: one sync is enough
    const wasDeleted = id => {
      const m = meta(id);
      // Signed out, a delete is only about this device
      setMeta(id, mine(m) ? { ...m, gone: true } : null);
      waiting.delete(id);
      if (!user || soon) return;
      soon = true;
      setTimeout(() => { soon = false; syncAll(); }, 0);
    };
    document.addEventListener('studio:deleted', e => wasDeleted(e.detail.id));
    document.addEventListener('studio:home-deleted', e => wasDeleted(HOME + e.detail.id));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) leave();
      else if (user && (pending.size || Date.now() - lastSync > 30000)) syncAll();
    });
    window.addEventListener('online', () => (user ? syncAll() : begin()));
    window.addEventListener('storage', e => { // another tab signed in or out
      if (e.key !== USER_KEY) return;
      const next = readUser();
      if ((next && next.id) === (user && user.id)) return;
      user = next;
      remote = null; trouble = notice = ''; waiting.clear(); problems.clear(); pending.clear();
      paint();
      if (user) syncAll(); else leaveRemoved();
    });
    begin();
  }

  // Said in the question before a design is deleted
  const deleteNote = id => (mine(meta(id)) ? 'It is also deleted from your account. ' : ''), deletesHome = id => mine(meta(HOME + id));
  // Is this design in the account? null when nobody is signed in or the server has not answered yet
  const has = id => (user && remote ? remote.has(id) : null);
  return { setup, deleteNote, deletesHome, decorate, openRemoteHome: id => (remote && remote.has(HOME + id) ? openRemoteHome(remote.get(HOME + id)) : undefined), has, syncAll, signOut, answer, hashOf, get user() { return user; }, get status() { return statusText(); } };
})();
Hooks.setup.push(Account.setup);
