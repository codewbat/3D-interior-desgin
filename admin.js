// ============================================================================
// THE COMPANY APP
// One page for the people of the company: enquiries, calendar, events, quotes,
// clients, vendors, prices, staff. The server (crm.py) checks every role again;
// what is hidden here is only hidden to keep the page calm.
// The address after # says what is open: #enquiries, #enquiries/<id>, ...
// All text of users goes in as text, never as HTML.
// ============================================================================
const Admin = (() => {
  const $ = id => document.getElementById(id);
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      if (k === 'text') node.textContent = v;
      else if (k === 'on') Object.entries(v).forEach(([type, fn]) => node.addEventListener(type, fn));
      else if (k in node && k !== 'list') node[k] = v;
      else node.setAttribute(k, v);
    });
    node.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
    return node;
  }
  const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS(s.namespaceURI, 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', `#i-${name}`); s.append(u); return s; };
  const button = (text, click, kind = 'btn-outline', more = {}) => el('button', { className: `btn ${kind}`, type: 'button', text, on: { click }, ...more });
  const link = (text, href, props = {}) => el('a', { href, text, ...props });

  // ------------------------------------------------------------ names and numbers
  const STAGES = { new: 'New', contacted: 'Contacted', visit: 'Site visit', quote: 'Quote sent', booked: 'Booked', done: 'Done', lost: 'Lost' };
  const SOURCES = { website: 'Website', phone: 'Phone', whatsapp: 'WhatsApp', walk_in: 'Walk-in', referral: 'Referral', instagram: 'Instagram', wedding_site: 'Wedding site', other: 'Other' };
  const TYPES = { '': 'Not said', wedding: 'Wedding', engagement: 'Engagement', reception: 'Reception', birthday: 'Birthday', corporate: 'Company event', conference: 'Conference', exhibition: 'Exhibition', other: 'Other' };
  const EVENT = { tentative: 'Tentative', confirmed: 'Confirmed', done: 'Done', cancelled: 'Cancelled' };
  const QUOTE = { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', declined: 'Declined', replaced: 'Replaced by a newer version' };
  const MODES = { cash: 'Cash', upi: 'UPI', bank: 'Bank transfer', cheque: 'Cheque', card: 'Card', other: 'Other' };
  const ROLES = { owner: 'Owner', manager: 'Manager', staff: 'Staff' };
  const rupee = v => (v === null || v === undefined || v === '' ? 'Not set' : `₹${Number(v).toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`);
  const dateText = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (d ? new Date(`${d}T00:00`).toLocaleDateString('en-IN', o) : '');
  const timeText = ms => new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
  // "1,25,000", "₹ 450/-" and "1250.50" are numbers. null for empty, NaN for anything else.
  function amount(text) {
    const s = String(text).trim().replace(/^(₹|rs\.?|inr)\s*/i, '').replace(/\/-$/, '').replace(/[\s,\u00a0]/g, '');
    return !s ? null : /^(\d+\.?\d*|\.\d+)$/.test(s) ? Math.round(s * 100) / 100 : NaN;
  }

  // ---------------------------------------------------------------- the server
  let me = null, today = iso(new Date());
  class Problem extends Error { constructor(code, data) { super(data.message || 'The server could not do this. Try again.'); Object.assign(this, data, { code, message: this.message }); } }
  async function call(path, body = {}) {
    let r, data = {};
    try {
      r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(me && me.user ? { 'X-Studio-User': me.user.id } : {}) }, body: JSON.stringify(body) });
    } catch (e) { throw new Problem(0, { message: 'The server cannot be reached. Check the connection and try again.' }); }
    try { data = await r.json(); } catch (e) { /* an answer without text */ }
    if (r.ok) return data;
    if (r.status === 401 && me && me.user && !path.startsWith('/api/account')) { me = null; start(); }
    throw new Problem(r.status, data);
  }
  const api = (path, body) => call(`/api/admin/${path}`, body);
  const can = role => ({ staff: 1, manager: 2, owner: 3 })[me.role] >= ({ staff: 1, manager: 2, owner: 3 })[role];

  let toastTimer = null;
  function toast(text, undo) {
    clearTimeout(toastTimer);
    $('toast').replaceChildren(el('span', { text }), undo ? button('Undo', () => { $('toast').hidden = true; undo(); }, 'btn-quiet') : '');
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, undo ? 10000 : 5000);
  }
  // Runs something that may fail, with the button resting meanwhile
  const run = async (work, b) => { if (b) b.disabled = true; try { return await work(); } catch (e) { if (!(e instanceof Problem)) console.error(e); toast(e.message); return undefined; } finally { if (b) b.disabled = false; } };

  // ------------------------------------------------------------------- dialogs
  function dialog(title, body, wide) {
    const d = el('dialog', { className: `box${wide ? ' wide' : ''}`, 'aria-label': title, on: { close: () => d.remove() } },
      el('div', { className: 'box-head' }, el('h2', { text: title }), el('button', { className: 'btn-close', type: 'button', 'aria-label': 'Close', on: { click: () => d.close() } }, icon('close'))), body);
    document.body.append(d);
    d.showModal();
    return d;
  }
  function ask(title, text, yes, kind = 'btn-danger') {
    return new Promise(done => {
      let answer = false;
      const d = dialog(title, el('div', { className: 'box-body' }, el('p', { text }), el('div', { className: 'actions' }, button(yes, () => { answer = true; d.close(); }, kind), button('Cancel', () => d.close()))));
      d.addEventListener('close', () => done(answer));
    });
  }

  // One field of a form: [name, label, kind, options]. Kinds: text, tel, email, area, date, time, whole, money, choice, check, person, client, vendor
  function makeField([name, label, kind = 'text', o = {}], value, at) {
    const id = `f-${at}-${name}`, hint = o.hint ? el('span', { className: 'note', id: `${id}-hint`, text: o.hint }) : null;
    const props = { className: 'field', id, name, required: !!o.needed, 'aria-describedby': hint ? hint.id : undefined, ...(o.max ? { maxLength: o.max } : {}) };
    let input, read, extra = null;
    if (kind === 'area') input = el('textarea', { ...props, rows: o.rows || 3, value: value || '' });
    else if (kind === 'choice' || kind === 'person') {
      const list = kind === 'person' ? { '': 'Nobody', ...Object.fromEntries(me.staff.map(p => [p.id, p.name])) } : o.list;
      input = el('select', props, ...Object.entries(list).map(([v, text]) => el('option', { value: v, text })));
      input.value = value || (kind === 'person' ? '' : Object.keys(list)[0]);
    } else if (kind === 'check') {
      input = el('input', { id, name, type: 'checkbox', checked: !!value });
      return { name, input, row: el('label', { className: 'check' }, input, label), read: () => input.checked };
    } else if (kind === 'client' || kind === 'vendor') {
      // Types into the server's search; only a name from the list counts
      const list = el('datalist', { id: `${id}-list` }), found = new Map();
      const show = r => [r.name, r.phone || r.work || r.city].filter(Boolean).join(', ');
      input = el('input', { ...props, autocomplete: 'off', placeholder: 'Type to search' });
      input.setAttribute('list', list.id);
      const fill = async q => { try { (await api('list', { kind: `${kind}s`, q, size: 30 })).rows.forEach(r => { if (![...found.values()].includes(r.id)) { let t = show(r); while (found.has(t)) t += ' '; found.set(t, r.id); list.append(el('option', { value: t })); } }); } catch (e) { /* the form says it when it is saved */ } };
      if (value) { found.set(value.name, value.id); input.value = value.name; }
      let wait = null;
      input.addEventListener('input', () => { clearTimeout(wait); if (!found.has(input.value)) wait = setTimeout(() => fill(input.value.trim().slice(0, 80)), 250); });
      fill('');
      read = () => { const t = input.value.trim(); if (!t) return null; const id_ = found.get(input.value) || found.get(t); if (!id_) throw new Error(`Choose a ${kind} from the list, or add it first`); return id_; };
      extra = list;
    } else {
      const type = { tel: 'tel', email: 'email', date: 'date', time: 'time' }[kind] || 'text';
      input = el('input', { ...props, type, value: value ?? '', ...(kind === 'money' ? { inputMode: 'decimal' } : kind === 'whole' ? { inputMode: 'numeric' } : {}) });
      if (kind === 'money' || kind === 'whole') read = () => { const n = amount(input.value); if (Number.isNaN(n) || (kind === 'whole' && n % 1)) throw new Error(`${label} is not a number`); return n; };
    }
    return { name, input, needed: o.needed, label, row: el('div', { className: `row${kind === 'area' || o.full ? ' full' : ''}` }, el('label', { htmlFor: id, text: o.needed ? label : `${label}${o.quiet ? '' : ' (optional)'}` }), input, hint, extra), read: read || (() => input.value) };
  }

  let forms = 0;
  // save(values) may throw a Problem; its field gets the cursor. Returns the form.
  function makeForm(fields, values, label, save, more = []) {
    const at = ++forms, parts = fields.map(f => makeField(f, values[f[0]], at)), error = el('p', { className: 'bad', role: 'alert' }), go = el('button', { className: 'btn btn-primary', type: 'submit', text: label });
    const wrong = (text, p) => { error.textContent = text; if (p) { p.input.setAttribute('aria-invalid', 'true'); p.input.focus(); } };
    return el('form', { className: 'form', noValidate: true, on: { submit: async e => {
      e.preventDefault();
      if (go.disabled) return;
      error.textContent = '';
      parts.forEach(p => p.input.removeAttribute('aria-invalid'));
      const out = {};
      for (const p of parts) {
        if (p.needed && !String(p.input.value).trim()) { wrong(`${p.label} is needed`, p); return; }
        try { out[p.name] = p.read(); } catch (err) { wrong(err.message, p); return; }
      }
      go.disabled = true;
      try { await save(out); } catch (err) { if (!(err instanceof Problem)) console.error(err); wrong(err.message, parts.find(p => p.name === err.field)); }
      go.disabled = false;
    } } }, ...parts.map(p => p.row), error, el('div', { className: 'actions full' }, go, ...more));
  }
  const formBox = (title, fields, values, label, save) => {
    const d = dialog(title, makeForm(fields, values, label, async v => { await save(v); d.close(); }, [button('Cancel', () => d.close())]));
    const first = d.querySelector('form input, form select, form textarea');
    if (first) first.focus();
    return d;
  };

  // The forms of all kinds of records
  const FORMS = {
    clients: ['client', [['name', 'Name', 'text', { needed: true, max: 80 }], ['phone', 'Phone', 'tel', { max: 30 }], ['email', 'Email', 'email', { max: 120 }], ['city', 'City', 'text', { max: 60 }], ['gstin', 'GSTIN', 'text', { max: 20 }], ['address', 'Address', 'area', { max: 300, rows: 2 }], ['note', 'Note', 'area', { max: 4000 }]]],
    enquiries: ['enquiry', [['name', 'Name', 'text', { needed: true, max: 80 }], ['phone', 'Phone', 'tel', { max: 30 }], ['email', 'Email', 'email', { max: 120 }], ['source', 'How they found you', 'choice', { list: SOURCES, quiet: true }], ['event_type', 'Kind of event', 'choice', { list: TYPES, quiet: true }], ['event_date', 'Event date', 'date'], ['guests', 'Guests', 'whole'], ['budget', 'Budget in ₹', 'money'],
      ['venue', 'Venue', 'text', { max: 120 }], ['city', 'City', 'text', { max: 60 }], ['follow_up', 'Next follow-up', 'date'], ['assigned', 'Looked after by', 'person', { quiet: true }], ['note', 'What they want', 'area', { max: 4000 }]]],
    events: ['event', [['name', 'Name', 'text', { needed: true, max: 80 }], ['client_id', 'Client', 'client', { needed: true }], ['event_type', 'Kind of event', 'choice', { list: TYPES, quiet: true }], ['status', 'Status', 'choice', { list: EVENT, quiet: true }], ['value', 'Total for the client in ₹', 'money', { hint: 'An accepted quote fills this in. Left empty, the instalments are added up.' }], ['note', 'Note', 'area', { max: 4000 }]]],
    functions: ['function', [['name', 'Name', 'text', { needed: true, max: 80, hint: 'For example Mehndi, Sangeet, Reception' }], ['date', 'Date', 'date'], ['start', 'From', 'time'], ['end', 'To', 'time'], ['venue', 'Venue', 'text', { max: 120 }], ['guests', 'Guests', 'whole'], ['budget', 'Budget in ₹', 'money'], ['note', 'Note', 'area', { max: 4000 }]]],
    tasks: ['task', [['title', 'What is to be done', 'text', { needed: true, max: 200, full: true }], ['due', 'By when', 'date'], ['assigned', 'Who', 'person', { quiet: true }]]],
    vendors: ['vendor', [['name', 'Name', 'text', { needed: true, max: 80 }], ['work', 'Work', 'text', { max: 80, hint: 'For example flowers, light, catering' }], ['phone', 'Phone', 'tel', { max: 30 }], ['email', 'Email', 'email', { max: 120 }], ['city', 'City', 'text', { max: 60 }], ['terms', 'Rates and terms', 'area', { max: 2000, hint: 'Staff do not see this' }], ['note', 'Note', 'area', { max: 4000 }]]],
    bookings: ['vendor', [['vendor_id', 'Vendor', 'vendor', { needed: true }], ['work', 'Work', 'text', { max: 200 }], ['agreed', 'Amount agreed in ₹', 'money'], ['paid', 'Paid so far in ₹', 'money'], ['due', 'Pay by', 'date']]],
    instalments: ['instalment', [['title', 'Name', 'text', { needed: true, max: 80, hint: 'For example Advance' }], ['amount', 'Amount in ₹', 'money', { needed: true }], ['due', 'Due', 'date']]],
    receipts: ['payment', [['amount', 'Amount in ₹', 'money', { needed: true }], ['date', 'Received on', 'date', { needed: true }], ['mode', 'Paid by', 'choice', { list: MODES, quiet: true }], ['reference', 'Reference', 'text', { max: 80 }]]]
  };
  // Adds or changes a record in a dialog. fixed: values that belong to it but are not asked
  function edit(kind, row, done, fixed = {}, start_ = {}) {
    const [one, fields] = FORMS[kind], values = { ...start_, ...(row || {}) };
    if (kind === 'events' && !(row || start_).client_id) delete values.client_id;
    if (kind === 'events' && values.client_id && typeof values.client_id === 'string') values.client_id = { id: values.client_id, name: values.client_name || 'This client' };
    if (kind === 'bookings' && row) values.vendor_id = { id: row.vendor_id, name: row.vendor_name };
    formBox(row ? `Change ${one}` : `New ${one}`, fields.filter(f => kind !== 'events' || f[0] !== 'value' || can('manager')), values, 'Save', async v => done(await api('save', { kind, id: row ? row.id : undefined, rev: row ? row.rev : undefined, fields: { ...v, ...(row ? {} : fixed) } })));
  }
  async function remove(kind, row, text, done) {
    if (!await ask(`Delete this ${FORMS[kind] ? FORMS[kind][0] : kind.slice(0, -1)}?`, `${text} This cannot be undone.`, 'Delete')) return;
    await run(async () => { await api('delete', { kind, id: row.id }); toast('Deleted'); done(); });
  }

  // ------------------------------------------------------------------ pieces
  const tag = (text, kind = '') => el('span', { className: `tag ${kind}`, text });
  const stageTag = s => tag(STAGES[s], { new: 'blue', booked: 'green', done: 'green', lost: 'grey' }[s] || '');
  const quoteTag = q => { const late = q.status === 'sent' && q.valid_until && q.valid_until < today; return tag(late ? 'Sent, no longer valid' : QUOTE[q.status], { accepted: 'green', declined: 'grey', replaced: 'grey', sent: late ? 'red' : 'blue' }[q.status] || ''); };
  const eventTag = s => tag(EVENT[s], { confirmed: 'green', cancelled: 'grey', done: 'green' }[s] || '');
  const empty = (text, ...more) => el('div', { className: 'empty' }, el('p', { text }), ...more);
  const facts = pairs => el('dl', { className: 'facts' }, ...pairs.filter(([, v]) => v !== '' && v !== null && v !== undefined).flatMap(([k, v]) => [el('dt', { text: k }), el('dd', {}, v instanceof Node ? v : String(v))]));
  const card = (title, actions, ...body) => el('section', { className: 'card' }, el('div', { className: 'card-head' }, el('h2', { text: title }), el('div', { className: 'actions' }, ...[].concat(actions || []))), ...body);
  const cell = (label, v, cls = '') => el('td', { className: cls, 'data-label': label }, v instanceof Node ? v : (v ?? ''));
  // heads: [text, 'num'?]; rows: arrays of cells made with cell()
  const table = (name, heads, rows) => el('div', { className: 'table-wrap' }, el('table', { className: 'list' }, el('caption', { className: 'unseen', text: name }), el('thead', {}, el('tr', {}, ...heads.map(([t, c]) => el('th', { scope: 'col', className: c || '' }, t ? t : el('span', { className: 'unseen', text: 'Actions' }))))), el('tbody', {}, ...rows)));
  const small = (text, label, click, kind = 'btn-quiet') => button(text, click, `${kind} btn-small`, { 'aria-label': label });
  const pager = (d, go) => (d.pages < 2 ? null : el('div', { className: 'pager' }, button('Before', () => go(d.page - 1), 'btn-outline', { disabled: d.page < 2 }), el('span', { text: `Page ${d.page} of ${d.pages}` }), button('Next', () => go(d.page + 1), 'btn-outline', { disabled: d.page >= d.pages })));
  const phoneLink = p => (p ? link(p, `tel:${p.replace(/[^\d+]/g, '')}`) : '');
  // Opens WhatsApp with the text ready. Nothing is sent before the person presses send there.
  function whatsapp(p, text) {
    let n = String(p || '').replace(/\D/g, '').replace(/^0+/, '');
    if (n.length === 10) n = `91${n}`;
    return n.length < 11 ? null : el('a', { className: 'btn btn-outline', href: `https://wa.me/${n}?text=${encodeURIComponent(text)}`, target: '_blank', rel: 'noopener noreferrer', text: 'WhatsApp' });
  }
  const clashText = c => `${dateText(c.date)}: ${c.what} is wanted by ${c.names.join(' and ')}`;
  const clashBox = list => (list.length ? el('div', { className: 'warn', role: 'status' }, el('strong', { text: 'Two events at once' }), el('ul', {}, ...list.map(c => el('li', { text: clashText(c) })))) : null);

  // ---------------------------------------------------------------- the frame
  const PAGES = {}, NAV = [['dashboard', 'Dashboard'], ['enquiries', 'Enquiries'], ['calendar', 'Calendar'], ['events', 'Events'], ['quotes', 'Quotes'], ['clients', 'Clients'], ['vendors', 'Vendors'], ['prices', 'Price master'], ['staff', 'Staff'], ['company', 'Company']];
  let turn = 0, unsaved = null;
  function put(title, actions, ...content) {
    const h = el('h1', { text: title, tabIndex: -1 });
    $('main').replaceChildren(el('div', { className: 'page-head' }, h, el('div', { className: 'actions' }, ...[].concat(actions || []))), ...content.flat().filter(Boolean));
    document.title = `${title}, company app`;
    return h;
  }
  const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
  let shownHash = '', back = false;
  async function route() {
    if (back) { back = false; return; }
    if (unsaved && location.hash !== shownHash && !confirm(unsaved)) { back = true; location.hash = shownHash; return; }
    const [page, id] = location.hash.slice(1).split('/'), name = PAGES[page] ? page : 'dashboard', mine = ++turn, same = shownHash === location.hash;
    unsaved = null;
    shownHash = location.hash;
    menu(false);
    document.querySelectorAll('#nav a').forEach(a => { if (a.hash === `#${name}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    try {
      const paint = await PAGES[name](id);
      if (mine !== turn || !me) return;
      const h = paint();
      if (!same) { window.scrollTo(0, 0); if (h) h.focus({ preventScroll: true }); }
    } catch (e) {
      if (mine !== turn || !me) return;
      if (!(e instanceof Problem)) console.error(e);
      put(e.code === 404 ? 'Not here' : 'This did not work', [], empty(e.message, button('Try again', route), link('To the dashboard', '#dashboard', { className: 'btn btn-quiet' })));
    }
  }
  function menu(open) { $('nav').classList.toggle('open', open); $('menu').setAttribute('aria-expanded', String(open)); }

  function frame() {
    $('nav').replaceChildren(...NAV.filter(([id]) => id !== 'staff' || can('owner')).map(([id, text]) => el('a', { href: `#${id}` }, icon(id), el('span', { text }))));
    $('nav').hidden = $('menu').hidden = $('sign-out').hidden = false;
    $('bar-name').textContent = me.company.name || 'Company app';
    $('bar-user').textContent = `${me.user.name}, ${ROLES[me.role].toLowerCase()}`;
  }

  // -------------------------------------------------------------- signing in
  function signIn(creating = false) {
    $('nav').hidden = $('menu').hidden = $('sign-out').hidden = true;
    $('bar-user').textContent = '';
    const fields = [['name', 'Name or email', 'text', { needed: true, max: 40, full: true }], ['password', 'Password', 'text', { needed: true, max: 200, full: true }]];
    const form = makeForm(fields, {}, creating ? 'Create account' : 'Sign in', async v => { await call(`/api/account/${creating ? 'register' : 'login'}`, v); await start(); });
    const [name, password] = form.querySelectorAll('input');
    Object.assign(name, { autocomplete: 'username', autocapitalize: 'none', spellcheck: false });
    Object.assign(password, { type: 'password', autocomplete: creating ? 'new-password' : 'current-password' });
    put(creating ? 'Create an account' : 'Sign in', [], el('div', { className: 'card narrow' }, el('p', { className: 'note', text: creating ? 'Use at least 8 characters for the password. Afterwards an owner of the company adds you to the staff.' : 'Use the same name and password as in the 3D studio.' }), form,
      button(creating ? 'I have an account' : 'Create an account', () => signIn(!creating), 'btn-quiet')));
    name.focus();
  }

  function noRole() {
    $('sign-out').hidden = false;
    $('bar-user').textContent = me.user.name;
    if (me.setup) {
      put('Set up this company', [], el('div', { className: 'card narrow' }, el('p', { text: 'Nobody runs the company app yet. You are at the computer the server runs on, so you can become its owner.' }),
        makeForm([['name', 'Name of the company', 'text', { needed: true, max: 80, full: true }]], {}, 'Set up this company', async v => { await api('setup', v); location.hash = '#company'; await start(); })));
    } else {
      put('Not on the staff yet', [], el('div', { className: 'card narrow' }, el('p', { text: `You are signed in as ${me.user.name}, but you are not on the staff of this company.` }), el('p', { className: 'note', text: 'An owner can add you under Staff. If there is no owner yet, open this page on the computer the server runs on, or type there: python crm.py make-owner NAME' }), button('Check again', start)));
    }
  }

  async function start() {
    try { me = await call('/api/admin/me'); } catch (e) { put('This did not work', [], empty(e.message, button('Try again', start))); return; }
    if (!me.user) { me = null; signIn(); return; }
    today = me.today || today;
    if (!me.role) { noRole(); return; }
    frame();
    shownHash = null;
    route();
  }

  // --------------------------------------------------------------- dashboard
  PAGES.dashboard = async () => {
    const d = await api('dashboard');
    return () => {
      const tile = (name, value, note, href, kind = '') => el('a', { className: `tile ${kind}`, href }, el('span', { className: 'tile-name', text: name }), el('strong', { text: value }), el('span', { className: 'note', text: note }));
      const list = (title, items, none, more) => card(title, more, items.length ? el('ul', { className: 'lines' }, ...items) : el('p', { className: 'note', text: none }));
      const line = (href, text, note, bad) => el('li', {}, link(text, href), el('span', { className: bad ? 'bad' : 'note', text: note }));
      const fresh = !d.open && !d.month_events && !d.quotes_out && !d.sources.length;
      return put('Dashboard', button('New enquiry', newEnquiry, 'btn-primary'),
        me.demo ? el('div', { className: 'warn' }, el('span', { text: 'Example data is shown. The people in it are made up.' }), can('owner') ? button('Remove example data', removeExample) : null) : null,
        fresh && can('owner') ? empty('Nothing here yet. Add your first enquiry, or look around with made-up example data.', button('New enquiry', newEnquiry, 'btn-primary'), button('Add example data', addExample)) : null,
        clashBox(d.clashes),
        el('div', { className: 'tiles' },
          tile('Open enquiries', String(d.open), d.new ? `${d.new} new` : 'None new', '#enquiries'),
          tile('Follow-ups today', String(d.follow_count), 'Today or earlier', '#enquiries/due', d.follow_count ? 'hot' : ''),
          tile('Events this month', String(d.month_events), dateText(today, { month: 'long', year: 'numeric' }), '#calendar'),
          tile('Quotes waiting', rupee(d.quoted), plural(d.quotes_out, 'quote'), '#quotes'),
          tile('Money due', rupee(d.due), d.late ? `${rupee(d.late)} is late` : 'Nothing late', '#events', d.late ? 'hot' : '')),
        el('div', { className: 'columns' },
          list('Follow-ups', d.follow.map(e => line(`#enquiries/${e.id}`, `${e.number}. ${e.name}`, `${dateText(e.follow_up)}, ${STAGES[e.stage]}`, e.follow_up < today)), 'Nobody is waiting for a call today.'),
          list('Next functions', d.next.map(f => line(`#events/${f.event_id}`, `${f.name}, ${f.event_name}`, [dateText(f.date), f.start, f.venue].filter(Boolean).join(', '))), 'Nothing in the next 60 days.'),
          list('Tasks to do now', d.tasks.map(t => line(`#events/${t.event_id}`, t.title, `${dateText(t.due)}, ${t.event_name}`, t.due < today)), 'No task is due.'),
          list('Money to collect', d.owing.map(o => line(`#events/${o.id}`, o.name, o.late ? `${rupee(o.left)} left, ${rupee(o.late)} late` : `${rupee(o.left)} left`, o.late > 0)), 'Nobody owes anything.')),
        d.sources.length ? card('Where enquiries come from', [], table('Enquiries by source', [['Source'], ['Enquiries', 'num'], ['Booked', 'num'], ['Lost', 'num'], ['Booked share', 'num']], d.sources.map(s => el('tr', {}, cell('Source', SOURCES[s.source] || s.source), cell('Enquiries', s.asked, 'num'), cell('Booked', s.booked, 'num'), cell('Lost', s.lost, 'num'), cell('Booked share', `${Math.round(s.booked / s.asked * 100)}%`, 'num'))))) : null,
        d.income && d.income.length ? card('Money received by kind of event', [], table('Money received by kind of event', [['Kind'], ['Events', 'num'], ['Received', 'num']], d.income.map(i => el('tr', {}, cell('Kind', TYPES[i.event_type] || i.event_type), cell('Events', i.events, 'num'), cell('Received', rupee(i.received), 'num'))))) : null,
        d.vendors && d.vendors.length ? card('Vendors', [], table('Money for vendors', [['Vendor'], ['Agreed', 'num'], ['Paid', 'num'], ['Left', 'num']], d.vendors.map(v => el('tr', {}, cell('Vendor', v.name), cell('Agreed', rupee(v.agreed), 'num'), cell('Paid', rupee(v.paid), 'num'), cell('Left', rupee(Math.max(0, v.agreed - v.paid)), 'num'))))) : null);
    };
  };
  const newEnquiry = () => edit('enquiries', null, r => { toast('Enquiry saved'); go(`#enquiries/${r.row.id}`); });
  const addExample = e => run(async () => { await api('example/add'); me.demo = true; toast('Example data added'); route(); }, e.currentTarget);
  async function removeExample() {
    if (!await ask('Remove the example data?', 'All made-up people, events and quotes are deleted. Your own entries stay.', 'Remove')) return;
    await run(async () => {
      try { await api('example/remove'); } catch (e) {
        if (!e.own) throw e;
        if (!await ask('Some entries are your own', `${e.message}. They would be deleted too, and this cannot be undone.`, 'Delete them too')) return;
        await api('example/remove', { sure: true });
      }
      me.demo = false;
      toast('Example data removed');
      route();
    });
  }

  // --------------------------------------------------------------- enquiries
  const seek = { enquiries: { q: '', stage: '', source: '', assigned: '', page: 1, board: false }, events: { q: '', status: '', page: 1 }, quotes: { q: '', status: '', page: 1 }, clients: { q: '', page: 1 }, vendors: { q: '', page: 1 } };
  // Search box and choices above a list. Typing searches after a short rest and keeps the cursor.
  function filters(name, choices, load) {
    const s = seek[name];
    let wait = null;
    const search = el('input', { className: 'field', type: 'search', value: s.q, placeholder: 'Search', 'aria-label': 'Search', maxLength: 80, on: { input: () => { clearTimeout(wait); wait = setTimeout(() => { s.q = search.value; s.page = 1; load(); }, 250); } } });
    return el('div', { className: 'filters', role: 'search' }, search, ...choices.map(([key, label, list]) => { const pick = el('select', { className: 'field', 'aria-label': label, on: { change: () => { s[key] = pick.value; s.page = 1; load(); } } }, el('option', { value: '', text: label }), ...Object.entries(list).map(([v, text]) => el('option', { value: v, text }))); pick.value = s[key]; return pick; }));
  }
  // The part of a page that is drawn again while the search box stays. The newest answer wins.
  function live(ask_, draw) {
    const box = el('div', { className: 'stack', 'aria-live': 'polite' });
    let n = 0;
    const load = async () => { const mine = ++n; try { const d = await ask_(); if (mine === n) box.replaceChildren(...[].concat(draw(d, load)).filter(Boolean)); } catch (e) { if (mine === n) box.replaceChildren(empty(e.message, button('Try again', load))); } };
    return { box, load };
  }

  async function changeStage(row, stage, done) {
    const save = extra => api('save', { kind: 'enquiries', id: row.id, rev: row.rev, fields: { stage, ...extra } });
    const after = r => { toast(`${row.name}: ${STAGES[stage]}${stage === 'booked' ? '. Make the event from the enquiry, so the date is in the calendar.' : ''}`); done(r.row); };
    if (stage === 'lost') { formBox('Why was it lost?', [['lost_reason', 'Reason', 'text', { max: 200, full: true }]], {}, 'Mark as lost', async v => after(await save(v))).addEventListener('close', () => done(null)); return; }
    try { after(await save({})); } catch (e) { toast(e.message); done(null); }
  }
  const stagePick = (row, done) => { const s = el('select', { className: 'field', 'aria-label': `Stage of ${row.name}`, on: { change: () => changeStage(row, s.value, r => { if (!r) s.value = row.stage; done(r); }) } }, ...Object.entries(STAGES).map(([v, text]) => el('option', { value: v, text }))); s.value = row.stage; return s; };

  PAGES.enquiries = async id => {
    if (id && id !== 'due') return enquiry(id);
    const s = seek.enquiries, due = id === 'due';
    const list = live(() => (s.board && !due ? api('board') : api('list', { kind: 'enquiries', q: due ? '' : s.q, page: s.page, due, filters: due ? {} : { stage: s.stage, source: s.source, assigned: s.assigned } })), (d, load) => {
      if (s.board && !due) return board(d, load);
      if (!d.total) return empty(due ? 'Nobody is waiting for a call today.' : s.q || s.stage || s.source || s.assigned ? 'No enquiry fits this search.' : 'No enquiries yet. They arrive here from “Ask for a quote” in the 3D studio, or you add them.', due ? link('All enquiries', '#enquiries', { className: 'btn btn-outline' }) : button('New enquiry', newEnquiry, 'btn-primary'));
      return [table('Enquiries', [['Name'], ['Event'], ['Date'], ['Guests', 'num'], ['Follow-up'], ['Stage']], d.rows.map(r => el('tr', {}, cell('Name', el('div', {}, link(`${r.number}. ${r.name}`, `#enquiries/${r.id}`), el('div', { className: 'note', text: [r.phone, r.city].filter(Boolean).join(', ') }))), cell('Event', TYPES[r.event_type]), cell('Date', dateText(r.event_date)), cell('Guests', r.guests ?? '', 'num'),
        cell('Follow-up', r.follow_up ? el('span', { className: r.follow_up <= today && !['done', 'lost'].includes(r.stage) ? 'bad' : '', text: dateText(r.follow_up) }) : ''), cell('Stage', stagePick(r, load))))), pager(d, p => { s.page = p; load(); })];
    });
    await list.load();
    return () => put(due ? 'Follow-ups due' : 'Enquiries', button('New enquiry', newEnquiry, 'btn-primary'), el('div', { className: 'switch', role: 'group', 'aria-label': 'View' }, ...[['List', false], ['Board', true]].map(([text, on]) => button(text, () => { s.board = on; go('#enquiries'); }, `btn-quiet${!due && s.board === on ? ' on' : ''}`, { 'aria-pressed': String(!due && s.board === on) })), link('Follow-ups due', '#enquiries/due', { className: `btn btn-quiet${due ? ' on' : ''}` })),
      s.board || due ? null : filters('enquiries', [['stage', 'Every stage', STAGES], ['source', 'Every source', SOURCES], ['assigned', 'Everybody', Object.fromEntries(me.staff.map(p => [p.id, p.name]))]], list.load), list.box);
  };

  function board(d, load) {
    let dragged = null;
    return el('div', { className: 'board' }, ...Object.entries(STAGES).map(([stage, text]) => {
      const rows = d.rows.filter(r => r.stage === stage), count = d.counts[stage] || 0;
      const column = el('section', { className: 'lane', 'aria-label': text, on: {
        dragover: e => { if (dragged) { e.preventDefault(); column.classList.add('over'); } }, dragleave: () => column.classList.remove('over'),
        drop: e => { e.preventDefault(); column.classList.remove('over'); if (dragged && dragged.stage !== stage) changeStage(dragged, stage, load); dragged = null; }
      } }, el('h2', {}, text, el('span', { className: 'note', text: ` ${count}` })), ...rows.map(r => el('article', { className: 'slip', draggable: true, on: { dragstart: e => { dragged = r; e.dataTransfer.effectAllowed = 'move'; }, dragend: () => { dragged = null; } } },
        link(`${r.number}. ${r.name}`, `#enquiries/${r.id}`, { draggable: false }), el('p', { className: 'note', text: [TYPES[r.event_type], dateText(r.event_date), r.guests && plural(r.guests, 'guest')].filter(Boolean).join(', ') }), stagePick(r, load))),
      count > rows.length ? el('p', { className: 'note', text: `${count - rows.length} older ones are in the list` }) : null, rows.length ? null : el('p', { className: 'note', text: 'None' }));
      return column;
    }));
  }

  async function enquiry(id) {
    const d = await api('open', { kind: 'enquiries', id }), r = d.row;
    return () => {
      const text = el('textarea', { className: 'field', rows: 2, maxLength: 2000, 'aria-label': 'New note', placeholder: 'What was said, what is next' });
      const add = button('Add note', () => run(async () => { if (!text.value.trim()) { text.focus(); return; } await api('save', { kind: 'notes', fields: { enquiry_id: id, text: text.value } }); route(); }, add), 'btn-outline');
      const event = d.events[0];
      return put(`${r.number}. ${r.name}`, [event ? link('Open the event', `#events/${event.id}`, { className: 'btn btn-primary' }) : button('Make the event', e => run(async () => { const m = await api('event', { id }); toast(m.existed ? 'The event is already there' : 'Event made'); go(`#events/${m.id}`); }, e.currentTarget), 'btn-primary'),
        whatsapp(r.phone, `Namaste ${r.name}, this is ${me.company.name || 'the event team'} about your event.`), button('Change', () => edit('enquiries', r, route)), can('manager') ? button('Delete', () => remove('enquiries', r, 'Its notes and its design are deleted too. Quotes and events stay.', () => go('#enquiries')), 'btn-quiet danger') : null],
      el('div', { className: 'columns' },
        el('div', { className: 'stack' },
          card('Details', [], el('div', { className: 'stage-row' }, el('span', { text: 'Stage' }), stagePick(r, () => route())), r.stage === 'lost' && r.lost_reason ? el('p', { text: `Reason: ${r.lost_reason}` }) : null,
            facts([['Phone', phoneLink(r.phone)], ['Email', r.email ? link(r.email, `mailto:${r.email}`) : ''], ['Kind of event', TYPES[r.event_type]], ['Event date', dateText(r.event_date)], ['Guests', r.guests], ['Venue', r.venue], ['City', r.city], ['Budget', r.budget === null ? '' : rupee(r.budget)], ['Next follow-up', dateText(r.follow_up)], ['Source', SOURCES[r.source]], ['Looked after by', (me.staff.find(p => p.id === r.assigned) || {}).name], ['Received', timeText(r.created)], ['Consent', r.consent || 'Not recorded']]),
            r.note ? el('p', { className: 'text', text: r.note }) : null),
          card('Notes', [], text, el('div', { className: 'actions' }, add), d.notes.length ? el('ul', { className: 'lines notes' }, ...d.notes.map(n => el('li', {}, el('span', { className: 'text', text: n.text }), el('span', { className: 'note', text: [timeText(n.created), d.people[n.by_user]].filter(Boolean).join(', ') })))) : el('p', { className: 'note', text: 'No notes yet.' }))),
        el('div', { className: 'stack' },
          card('Design', [d.design ? button('Open in the studio', e => openDesign('enquiry', id, `Enquiry ${r.number}`, e.currentTarget)) : null],
            r.picture ? el('img', { className: 'shot', src: r.picture, alt: 'Picture of the design' }) : null,
            d.design ? el('p', { className: 'note', text: [`Saved ${timeText(d.design.updated)}`, r.seen_total && `the visitor saw ${rupee(r.seen_total)}`].filter(Boolean).join(', ') }) : el('p', { className: 'note', text: 'No design yet. Open the studio, make one, and choose Share, then “Save design in an enquiry or event”.' })),
          card('Quotes', [d.design ? button('Quote from the design', e => quoteFrom(e.currentTarget, 'enquiry', id, fromEnquiry(r))) : null, button('Empty quote', e => newQuote(e.currentTarget, fromEnquiry(r), []))], quoteLines(d.quotes)))));
    };
  }
  const fromEnquiry = r => ({ enquiry_id: r.id, client_name: r.name, client_phone: r.phone, title: r.event_type ? TYPES[r.event_type] : '', event_date: r.event_date });
  const quoteLines = list => (list.length ? el('ul', { className: 'lines' }, ...list.map(q => el('li', {}, link(`${q.number}, version ${q.version}`, `#quotes/${q.id}`), el('span', {}, `${rupee(q.total)} `, quoteTag(q))))) : el('p', { className: 'note', text: 'No quotes yet.' }));

  // ---------------------------------------------------------------- calendar
  let month = null;
  PAGES.calendar = async () => {
    if (!month) month = today.slice(0, 7);
    const [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1), start_ = new Date(y, m - 1, 1 - (first.getDay() + 6) % 7), days = Array.from({ length: 42 }, (_, i) => new Date(start_.getFullYear(), start_.getMonth(), start_.getDate() + i)).filter((d, i, all) => i < 35 || all[35].getMonth() === m - 1);
    const d = await api('calendar', { first: iso(days[0]), last: iso(days[days.length - 1]) });
    return () => {
      const step = n => { month = iso(new Date(y, m - 1 + n, 1)).slice(0, 7); route(); }, clash = new Set(d.clashes.map(c => c.date));
      const box = day => {
        const key = iso(day), own = d.functions.filter(f => f.date === key), asked = d.enquiries.filter(e => e.date === key);
        return el('td', { className: [day.getMonth() === m - 1 ? '' : 'other', key === today ? 'today' : '', own.length + asked.length ? '' : 'free', clash.has(key) ? 'clash' : ''].join(' ') },
          el('span', { className: 'day' }, el('span', { className: 'day-long', text: dateText(key, { weekday: 'short', day: 'numeric', month: 'short' }) }), el('span', { className: 'day-short', 'aria-hidden': 'true', text: String(day.getDate()) }), clash.has(key) ? tag('Clash', 'red') : null),
          ...own.map(f => el('a', { className: `slot ${f.status}`, href: `#events/${f.event_id}`, title: [f.name, f.event_name, f.venue].filter(Boolean).join(', ') }, el('strong', { text: [f.start, f.name].filter(Boolean).join(' ') }), el('span', { text: f.event_name }))),
          ...asked.map(e => el('a', { className: 'slot asked', href: `#enquiries/${e.id}` }, el('strong', { text: 'Enquiry' }), el('span', { text: e.name }))));
      };
      const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
      return put(dateText(`${month}-01`, { month: 'long', year: 'numeric' }), [el('button', { className: 'btn btn-outline btn-icon', type: 'button', 'aria-label': 'Month before', on: { click: () => step(-1) } }, icon('left')), button('Today', () => { month = null; route(); }), el('button', { className: 'btn btn-outline btn-icon', type: 'button', 'aria-label': 'Next month', on: { click: () => step(1) } }, icon('right'))],
        clashBox(d.clashes), d.functions.length + d.enquiries.length ? null : el('p', { className: 'note', text: 'Nothing in this month yet. Dates come from the functions of your events and from open enquiries.' }),
        el('table', { className: 'month' }, el('caption', { className: 'unseen', text: 'Calendar' }), el('thead', {}, el('tr', {}, ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(t => el('th', { scope: 'col', text: t })))), el('tbody', {}, ...weeks.map(w => el('tr', {}, ...w.map(box))))));
    };
  };

  // ------------------------------------------------------------------ events
  const newEvent = client => edit('events', null, r => { toast('Event saved. Add its functions.'); go(`#events/${r.row.id}`); }, {}, client ? { client_id: client.id, client_name: client.name } : {});
  PAGES.events = async id => {
    if (id) return event(id);
    const s = seek.events, list = live(() => api('list', { kind: 'events', q: s.q, page: s.page, filters: { status: s.status } }), (d, load) => (d.total ? [table('Events', [['Event'], ['Client'], ['Dates'], ['Total', 'num'], ['Left to pay', 'num'], ['Status']], d.rows.map(r => el('tr', {}, cell('Event', link(r.name, `#events/${r.id}`)), cell('Client', r.client_name), cell('Dates', r.dates.length > 1 ? `${dateText(r.dates[0], { day: 'numeric', month: 'short' })} to ${dateText(r.dates[r.dates.length - 1])}` : dateText(r.dates[0])),
      cell('Total', rupee(r.money.total), 'num'), cell('Left to pay', el('span', { className: r.money.late ? 'bad' : '', text: r.money.late ? `${rupee(r.money.left)}, late` : rupee(r.money.left) }), 'num'), cell('Status', eventTag(r.status))))), pager(d, p => { s.page = p; load(); })]
      : empty(s.q || s.status ? 'No event fits this search.' : 'No events yet. An event holds all its functions, tasks, vendors and payments.', button('New event', () => newEvent(), 'btn-primary'))));
    await list.load();
    return () => put('Events', button('New event', () => newEvent(), 'btn-primary'), filters('events', [['status', 'Every status', EVENT]], list.load), list.box);
  };

  async function event(id) {
    const d = await api('open', { kind: 'events', id }), r = d.row, m = d.money, boss = can('manager');
    const add = (kind, extra) => button('Add', () => edit(kind, null, x => { if (x.clashes && x.clashes.length) toast(`Careful: ${clashText(x.clashes[0])}`); route(); }, { event_id: id }, extra), 'btn-outline btn-small');
    const tools = (kind, row, name, text) => el('div', { className: 'actions' }, small('Change', `Change ${name}`, () => edit(kind, row, x => { if (x.clashes && x.clashes.length) toast(`Careful: ${clashText(x.clashes[0])}`); route(); })), small('Delete', `Delete ${name}`, () => remove(kind, row, text, route), 'btn-quiet danger'));
    return () => {
      let paid = m.received;
      const plan = d.instalments.map(i => { const part = Math.min(paid, i.amount); paid -= part; return { ...i, open: Math.round((i.amount - part) * 100) / 100 }; }), done = d.tasks.filter(t => t.done).length;
      const quote = { event_id: id, enquiry_id: r.enquiry_id, title: r.name, client_name: d.client ? d.client.name : '', client_phone: d.client ? d.client.phone : '', client_address: d.client ? d.client.address : '', client_gstin: d.client ? d.client.gstin : '', event_date: (d.functions.find(f => f.date) || {}).date || '' };
      return put(r.name, [d.client ? whatsapp(d.client.phone, `Namaste ${d.client.name}, this is ${me.company.name || 'the event team'} about ${r.name}.`) : null, button('Change', () => edit('events', { ...r, client_name: d.client && d.client.name }, route)), boss ? button('Delete', () => remove('events', r, 'Its functions, tasks, vendor bookings and payments are deleted too.', () => go('#events')), 'btn-quiet danger') : null],
        el('p', { className: 'sub' }, eventTag(r.status), el('span', { text: TYPES[r.event_type] }), d.client ? link(d.client.name, `#clients/${d.client.id}`) : '', r.enquiry_id ? link('Its enquiry', `#enquiries/${r.enquiry_id}`) : ''), clashBox(d.clashes), r.note ? el('p', { className: 'text', text: r.note }) : null,
        card('Functions', add('functions'), d.functions.length ? table('Functions', [['Function'], ['Date'], ['Time'], ['Venue'], ['Guests', 'num'], ['Design'], ['']], d.functions.map(f => el('tr', {}, cell('Function', el('div', {}, f.name, f.note ? el('div', { className: 'note', text: f.note }) : null)), cell('Date', dateText(f.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })), cell('Time', [f.start, f.end].filter(Boolean).join(' to ')), cell('Venue', f.venue), cell('Guests', f.guests ?? '', 'num'),
          cell('Design', f.design ? el('div', { className: 'actions' }, small('Open', `Open the design of ${f.name}`, e => openDesign('function', f.id, f.name, e.currentTarget)), small('Quote', `Make a quote from the design of ${f.name}`, e => quoteFrom(e.currentTarget, 'function', f.id, { ...quote, title: `${r.name}, ${f.name}`.slice(0, 120), event_date: f.date }))) : el('span', { className: 'note', text: 'None' })), cell('', tools('functions', f, f.name, 'Its design is deleted too.'))))) : el('p', { className: 'note', text: 'Add every function with its own date, venue and guests, such as Mehndi, Sangeet and Wedding.' })),
        el('div', { className: 'columns' },
          el('div', { className: 'stack' },
            card(`Checklist${d.tasks.length ? `, ${done} of ${d.tasks.length} done` : ''}`, add('tasks'), d.tasks.length ? el('ul', { className: 'lines tasks' }, ...d.tasks.map(t => el('li', {}, el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: !!t.done, on: { change: e => run(async () => { await api('save', { kind: 'tasks', id: t.id, rev: t.rev, fields: { done: e.target.checked } }); route(); }, e.target) } }), el('span', { className: t.done ? 'done' : '', text: t.title })), el('span', { className: !t.done && t.due && t.due < today ? 'bad' : 'note', text: [dateText(t.due), (me.staff.find(p => p.id === t.assigned) || {}).name].filter(Boolean).join(', ') }), tools('tasks', t, t.title, 'The task is gone for everybody.')))) : el('p', { className: 'note', text: 'Nothing on the list yet.' })),
            card('Quotes', button('New quote', e => newQuote(e.currentTarget, quote, []), 'btn-outline btn-small'), quoteLines(d.quotes)),
            card('Vendors', boss ? add('bookings') : null, d.bookings.length ? table('Vendors', [['Vendor'], ['Work'], ...(boss ? [['Agreed', 'num'], ['Left', 'num'], ['Pay by'], ['']] : [])], d.bookings.map(b => el('tr', {}, cell('Vendor', link(b.vendor_name, `#vendors/${b.vendor_id}`)), cell('Work', b.work), ...(boss ? [cell('Agreed', b.agreed === null ? '' : rupee(b.agreed), 'num'), cell('Left', b.agreed === null ? '' : rupee(Math.max(0, b.agreed - (b.paid || 0))), 'num'), cell('Pay by', dateText(b.due)), cell('', tools('bookings', b, b.vendor_name, 'The vendor stays in your list.'))] : [])))) : el('p', { className: 'note', text: 'No vendors yet.' }))),
          el('div', { className: 'stack' },
            card('Money', [], facts([['Total', rupee(m.total)], ['Received', rupee(m.received)], ['Left to pay', rupee(m.left)], ['Late', m.late ? el('span', { className: 'bad', text: rupee(m.late) }) : ''], ...(boss ? [['Vendors cost', rupee(d.cost || 0)], ['Left after vendors', rupee(Math.round((m.total - (d.cost || 0)) * 100) / 100)]] : [])]),
              m.planned && Math.abs(m.planned - m.total) > 0.009 ? el('p', { className: 'warn', text: `The instalments add up to ${rupee(m.planned)}, not to the total.` }) : null),
            card('Instalments', boss ? [d.instalments.length || !m.total ? null : button('Split the total', () => split(id, m.total), 'btn-outline btn-small'), add('instalments')] : null, plan.length ? table('Instalments', [['Name'], ['Due'], ['Amount', 'num'], ['State'], ...(boss ? [['']] : [])], plan.map(i => el('tr', {}, cell('Name', i.title), cell('Due', dateText(i.due)), cell('Amount', rupee(i.amount), 'num'), cell('State', !i.open ? tag('Paid', 'green') : i.due && i.due < today ? tag(`${rupee(i.open)} late`, 'red') : tag(i.open < i.amount ? `${rupee(i.open)} open` : 'Open')), boss ? cell('', tools('instalments', i, i.title, 'Money already received stays.')) : null))) : el('p', { className: 'note', text: 'No instalments yet.' })),
            card('Money received', boss ? add('receipts', { date: today, mode: 'upi' }) : null, d.receipts.length ? table('Money received', [['Date'], ['Amount', 'num'], ['Paid by'], ['Reference'], ...(boss ? [['']] : [])], d.receipts.map(p => el('tr', {}, cell('Date', dateText(p.date)), cell('Amount', rupee(p.amount), 'num'), cell('Paid by', MODES[p.mode]), cell('Reference', p.reference), boss ? cell('', tools('receipts', p, `payment of ${rupee(p.amount)}`, 'The money left to pay goes up again.')) : null))) : el('p', { className: 'note', text: 'Nothing received yet.' })))));
    };
  }
  function split(id, total) {
    formBox('Split the total', [['parts', 'Shares in percent', 'text', { needed: true, full: true, hint: `Up to 12 numbers that make 100, for example 20, 60, 20. The total is ${rupee(total)}.` }]], {}, 'Make instalments', async v => {
      const parts = v.parts.split(/[^\d.]+/).filter(Boolean).map(Number);
      if (!parts.length || parts.length > 12 || parts.some(p => !(p > 0)) || Math.abs(parts.reduce((a, b) => a + b, 0) - 100) > 0.001) throw new Problem(400, { message: 'The shares must make 100', field: 'parts' });
      let left = Math.round(total * 100);
      for (const [i, p] of parts.entries()) {
        const part = i === parts.length - 1 ? left : Math.round(total * p);
        left -= part;
        await api('save', { kind: 'instalments', fields: { event_id: id, title: i === 0 ? 'Advance' : i === parts.length - 1 ? 'Last payment' : `Payment ${i + 1}`, amount: part / 100, due: '' } });
      }
      toast('Instalments made. Add the dates.');
      route();
    });
  }

  // ----------------------------------------------------- clients and vendors
  const simpleList = (kind, title, none, heads, line) => async id => {
    if (id) return kind === 'clients' ? client(id) : vendor(id);
    const s = seek[kind], add = () => edit(kind, null, r => { toast('Saved'); go(`#${kind}/${r.row.id}`); }), mayAdd = kind === 'clients' || can('manager');
    const list = live(() => api('list', { kind, q: s.q, page: s.page }), (d, load) => (d.total ? [table(title, heads, d.rows.map(line)), pager(d, p => { s.page = p; load(); })] : empty(s.q ? 'Nothing fits this search.' : none, mayAdd ? button(`New ${FORMS[kind][0]}`, add, 'btn-primary') : null)));
    await list.load();
    return () => put(title, mayAdd ? button(`New ${FORMS[kind][0]}`, add, 'btn-primary') : [], filters(kind, [], list.load), list.box);
  };
  PAGES.clients = simpleList('clients', 'Clients', 'No clients yet. “Make the event” on an enquiry adds its client by itself.', [['Name'], ['Phone'], ['Email'], ['City']], r => el('tr', {}, cell('Name', link(r.name, `#clients/${r.id}`)), cell('Phone', phoneLink(r.phone)), cell('Email', r.email), cell('City', r.city)));
  PAGES.vendors = simpleList('vendors', 'Vendors', 'No vendors yet.', [['Name'], ['Work'], ['Phone'], ['City']], r => el('tr', {}, cell('Name', link(r.name, `#vendors/${r.id}`)), cell('Work', r.work), cell('Phone', phoneLink(r.phone)), cell('City', r.city)));
  async function client(id) {
    const d = await api('open', { kind: 'clients', id }), r = d.row;
    return () => put(r.name, [button('New event', () => newEvent(r), 'btn-primary'), whatsapp(r.phone, `Namaste ${r.name}, this is ${me.company.name || 'the event team'}.`), button('Change', () => edit('clients', r, route)), can('manager') ? button('Delete', () => remove('clients', r, 'Enquiries and quotes stay.', () => go('#clients')), 'btn-quiet danger') : null],
      el('div', { className: 'columns' }, card('Details', [], facts([['Phone', phoneLink(r.phone)], ['Email', r.email ? link(r.email, `mailto:${r.email}`) : ''], ['City', r.city], ['Address', r.address], ['GSTIN', r.gstin]]), r.note ? el('p', { className: 'text', text: r.note }) : null),
        el('div', { className: 'stack' }, card('Events', [], d.events.length ? el('ul', { className: 'lines' }, ...d.events.map(e => el('li', {}, link(e.name, `#events/${e.id}`), eventTag(e.status)))) : el('p', { className: 'note', text: 'No events yet.' })),
          card('Enquiries', [], d.enquiries.length ? el('ul', { className: 'lines' }, ...d.enquiries.map(e => el('li', {}, link(`${e.number}. ${TYPES[e.event_type]}`, `#enquiries/${e.id}`), stageTag(e.stage)))) : el('p', { className: 'note', text: 'No enquiries.' })))));
  }
  async function vendor(id) {
    const d = await api('open', { kind: 'vendors', id }), r = d.row, boss = can('manager');
    return () => put(r.name, [whatsapp(r.phone, `Namaste ${r.name}, this is ${me.company.name || 'the event team'}.`), boss ? button('Change', () => edit('vendors', r, route)) : null, boss ? button('Delete', () => remove('vendors', r, 'The vendor is removed from your list.', () => go('#vendors')), 'btn-quiet danger') : null],
      el('div', { className: 'columns' }, card('Details', [], facts([['Work', r.work], ['Phone', phoneLink(r.phone)], ['Email', r.email ? link(r.email, `mailto:${r.email}`) : ''], ['City', r.city]]), r.terms ? el('div', {}, el('h3', { text: 'Rates and terms' }), el('p', { className: 'text', text: r.terms })) : null, r.note ? el('p', { className: 'text', text: r.note }) : null),
        card('Booked for', [], d.bookings.length ? table('Booked for', [['Event'], ['Work'], ...(boss ? [['Agreed', 'num'], ['Paid', 'num'], ['Left', 'num']] : [])], d.bookings.map(b => el('tr', {}, cell('Event', link(b.event_name, `#events/${b.event_id}`)), cell('Work', b.work), ...(boss ? [cell('Agreed', rupee(b.agreed || 0), 'num'), cell('Paid', rupee(b.paid || 0), 'num'), cell('Left', rupee(Math.max(0, (b.agreed || 0) - (b.paid || 0))), 'num')] : [])))) : el('p', { className: 'note', text: 'Not booked yet. Vendors are booked inside an event.' }))));
  }

  // ------------------------------------------------------------------ quotes
  const unitPaise = v => Math.round((v || 0) * 100);
  const halfUp = (top, bottom) => Number((2n * top + bottom) / (2n * bottom)); // exact, for BigInt
  // The same sums as totals() in crm.py; the server's count when it is saved
  function totals(lines, discount, kind) {
    const paise = lines.map(l => halfUp(BigInt(Math.round((l.qty || 0) * 1000)) * BigInt(unitPaise(l.rate)), 1000n)), subtotal = paise.reduce((a, b) => a + b, 0);
    const off = Math.min(subtotal, kind === 'percent' ? halfUp(BigInt(subtotal) * BigInt(Math.min(unitPaise(discount), 10000)), 10000n) : unitPaise(discount)), groups = new Map();
    let before = 0, taken = 0;
    paise.forEach((p, i) => { before += p; const share = subtotal ? halfUp(BigInt(off) * BigInt(before), BigInt(subtotal)) - taken : 0; taken += share; const g = lines[i].gst || 0; groups.set(g, (groups.get(g) || 0) + p - share); });
    const taxes = [...groups].filter(([g]) => g).sort((a, b) => a[0] - b[0]).map(([gst, on]) => ({ gst, on: on / 100, tax: halfUp(BigInt(on) * BigInt(unitPaise(gst)), 10000n) / 100 })), tax = taxes.reduce((s, t) => s + unitPaise(t.tax), 0);
    return { subtotal: subtotal / 100, off: off / 100, taxes, tax: tax / 100, total: (subtotal - off + tax) / 100 };
  }
  const lineAmount = l => totals([{ ...l, gst: 0 }], 0, 'amount').subtotal;
  const validFrom = () => { const d = new Date(`${today}T00:00`); d.setDate(d.getDate() + (me.company.valid_days || 15)); return iso(d); };
  const newQuote = (b, fields, lines) => run(async () => { const r = await api('quote/save', { fields: { client_name: 'Client', terms: me.company.terms || '', valid_until: validFrom(), ...fields }, lines }); go(`#quotes/${r.row.id}`); }, b);
  // The bill of the design, worked out by the studio's own code with today's company prices, and then frozen in the quote
  const quoteFrom = (b, place, of, fields) => run(async () => {
    toast('Working out the prices');
    const [{ doc }] = await Promise.all([api('design', { place, of }), loadStudio()]);
    const cost = priceScene(cleanState(doc.state));
    // Clients here think in feet: '1.84 × 2.12 × 1.06 m' becomes '6 × 7 × 3.5 ft'
    const sizesInFeet = t => t.replace(/\d+(?:\.\d+)?(?: m)?(?: × \d+(?:\.\d+)?(?: m)?)* m\b(?!²)/g, m => `${m.match(/\d+(?:\.\d+)?/g).map(n => +(n / 0.3048).toFixed(1)).join(' × ')} ft`);
    const lines = cost.lineItems.map(l => ({ name: l.name.slice(0, 120), details: sizesInFeet(String(l.specs || '')).slice(0, 200), unit: '', sac: me.company.sac || '', gst: me.company.gst || 0, qty: Math.round(l.count * 1000) / 1000, rate: Math.round(l.unitRateUSD * USD_TO_INR * 100) / 100, ...(l.real ? {} : { sample: true }) }));
    if (!lines.length) { toast('This design has nothing with a price in it'); return; }
    await newQuote(null, fields, lines);
  }, b);

  PAGES.quotes = async id => {
    if (id) return quote(id);
    const s = seek.quotes, add = e => newQuote(e.currentTarget, {}, []), list = live(() => api('list', { kind: 'quotes', q: s.q, page: s.page, filters: { status: s.status } }), (d, load) => (d.total ? [table('Quotes', [['Quote'], ['Client'], ['For'], ['Valid until'], ['Total', 'num'], ['Status']], d.rows.map(q => el('tr', {}, cell('Quote', link(`${q.number}, version ${q.version}`, `#quotes/${q.id}`)), cell('Client', q.client_name), cell('For', q.title), cell('Valid until', dateText(q.valid_until)), cell('Total', rupee(q.total), 'num'), cell('Status', quoteTag(q))))), pager(d, p => { s.page = p; load(); })]
      : empty(s.q || s.status ? 'No quote fits this search.' : 'No quotes yet. The quickest way: open an enquiry with a design and choose “Quote from the design”.', button('Empty quote', add, 'btn-primary'))));
    await list.load();
    return () => put('Quotes', button('Empty quote', add, 'btn-primary'), filters('quotes', [['status', 'Every status', QUOTE]], list.load), list.box);
  };

  async function quote(id) {
    const d = await api('open', { kind: 'quotes', id }), q = d.row, title = `${q.number}, version ${q.version}`;
    const versions = d.versions.length > 1 ? el('p', { className: 'sub' }, 'Versions: ', ...d.versions.flatMap((v, i) => [i ? ', ' : '', v.id === id ? el('strong', { text: String(v.version) }) : link(String(v.version), `#quotes/${v.id}`), ` (${QUOTE[v.status].toLowerCase()})`])) : null;
    const places = el('p', { className: 'sub' }, quoteTag(q), q.enquiry_id ? link('Its enquiry', `#enquiries/${q.enquiry_id}`) : '', q.event_id ? link('Its event', `#events/${q.event_id}`) : '');
    const status = (to, b) => run(async () => { await api('quote/status', { id, rev: q.rev, to }); toast(`Quote: ${QUOTE[to].toLowerCase()}`); route(); }, b);
    if (q.status !== 'draft') {
      const say = `Namaste ${q.client_name}, your quote ${q.number} from ${me.company.name || 'us'} is ready: ${rupee(q.total)} in total${q.valid_until ? `, valid until ${dateText(q.valid_until)}` : ''}. I will send the PDF here.`;
      return () => put(title, [button('Print or save as PDF', () => print(q), 'btn-primary'), whatsapp(q.client_phone, say), can('manager') && ['sent', 'declined'].includes(q.status) ? button('Accepted', e => status('accepted', e.currentTarget)) : null, can('manager') && ['sent', 'accepted'].includes(q.status) ? button('Declined', e => status('declined', e.currentTarget)) : null,
        button('New version', e => run(async () => { const v = await api('quote/version', { id }); if (v.existed) toast('There is a draft of the next version already'); go(`#quotes/${v.id}`); }, e.currentTarget))], places, versions, el('p', { className: 'note', text: `Sent on ${dateText(q.sent)}. Its prices stay as they are, also when the price master changes.` }), el('div', { className: 'card sheet' }, paper(q)));
    }
    return () => {
      const lines = q.lines.map(l => ({ ...l })), sum = el('div', { className: 'sums', 'aria-live': 'polite' }), body = el('tbody'), error = el('p', { className: 'bad', role: 'alert' }), touch = () => { unsaved = 'The quote has changes that are not saved. Leave it anyway?'; draw(); };
      const heads = [['title', 'For', 'text', { max: 120 }], ['client_name', 'Client', 'text', { needed: true, max: 80 }], ['client_phone', 'Phone', 'tel', { max: 30 }], ['client_gstin', 'GSTIN of the client', 'text', { max: 20 }], ['event_date', 'Event date', 'date'], ['valid_until', 'Valid until', 'date'], ['client_address', 'Address', 'area', { max: 300, rows: 2 }], ['terms', 'Terms', 'area', { max: 4000, rows: 3 }]].map(f => makeField(f, q[f[0]], 'quote'));
      heads.forEach(f => f.input.addEventListener('input', () => { unsaved = 'The quote has changes that are not saved. Leave it anyway?'; }));
      const discount = makeField(['discount', 'Discount', 'money'], q.discount, 'quote'), kind = makeField(['discount_kind', 'Discount in', 'choice', { list: { amount: '₹', percent: 'Percent' }, quiet: true }], q.discount_kind, 'quote');
      [discount, kind].forEach(f => f.input.addEventListener('input', touch));
      const read = f => { try { return f.read(); } catch (e) { return NaN; } };
      function draw() {
        const t = totals(lines, read(discount) || 0, kind.read()), samples = lines.filter(l => l.sample).length;
        sum.replaceChildren(sumTable(t), samples ? el('p', { className: 'warn', text: `${plural(samples, 'line still has', 'lines still have')} a sample price of the app, not one of yours. Type your price, or set it in the price master.` }) : '');
      }
      function lineRow(l) {
        const amountCell = el('td', { className: 'num', 'data-label': 'Amount' }), samples = el('span', { className: 'note' }), n = () => lines.indexOf(l) + 1;
        const show = () => { amountCell.textContent = rupee(lineAmount(l)); samples.textContent = l.sample ? 'Sample price' : ''; };
        const box = (key, label, num, props = {}) => {
          const i = el('input', { className: `field${num ? ' num' : ''}`, value: l[key] || (num && l[key] === 0 && key !== 'gst') ? l[key] : key === 'gst' ? l[key] || '' : '', 'aria-label': label, ...(num ? { inputMode: 'decimal' } : {}), ...props, on: { input: () => {
            if (!num) l[key] = i.value; else {
              const v = key === 'qty' && /^\d+(\.\d{1,3})?$/.test(i.value.trim()) ? Number(i.value) : amount(i.value);
              i.toggleAttribute('aria-invalid', Number.isNaN(v));
              if (Number.isNaN(v)) i.setAttribute('aria-invalid', 'true'); else l[key] = v ?? 0;
              if (key === 'rate') delete l.sample;
            }
            show();
            touch();
          } } });
          return i;
        };
        show();
        const row = el('tr', {}, el('td', { 'data-label': 'Item' }, box('name', 'Item', false, { maxLength: 120 }), box('details', 'Details', false, { maxLength: 200, placeholder: 'Details' })), el('td', { 'data-label': 'Quantity' }, box('qty', 'Quantity', true), box('unit', 'Unit', false, { maxLength: 20, placeholder: 'Unit' })), el('td', { 'data-label': 'Rate in ₹' }, box('rate', 'Rate in rupees', true), samples),
          el('td', { 'data-label': 'GST % and SAC' }, box('gst', 'GST in percent', true, { placeholder: 'GST %' }), box('sac', 'SAC', false, { maxLength: 12, placeholder: 'SAC' })), amountCell,
          el('td', {}, el('button', { className: 'btn-close', type: 'button', 'aria-label': 'Remove this line', on: { click: () => { const at = n() - 1; lines.splice(at, 1); const next = row.nextElementSibling || row.previousElementSibling; row.remove(); touch(); (next ? next.querySelector('input') : addLine).focus(); } } }, icon('trash'))));
        return row;
      }
      lines.forEach(l => body.append(lineRow(l)));
      const addLine = button('Add a line', () => { const l = { name: '', details: '', unit: '', sac: me.company.sac || '', qty: 1, rate: 0, gst: me.company.gst || 0 }; lines.push(l); const r = lineRow(l); body.append(r); touch(); r.querySelector('input').focus(); });
      const everyGst = button('Same GST on every line', () => formBox('Same GST on every line', [['gst', 'GST in percent', 'money', { needed: true }], ['sac', 'SAC', 'text', { max: 12 }]], { gst: me.company.gst, sac: me.company.sac }, 'Use it', async v => { if (v.gst > 50) throw new Problem(400, { message: 'GST must be 50 or less', field: 'gst' }); lines.forEach(l => { l.gst = v.gst; if (v.sac) l.sac = v.sac; }); body.replaceChildren(...lines.map(lineRow)); touch(); }), 'btn-quiet');
      const save = async () => {
        error.textContent = '';
        const bad = $('main').querySelector('[aria-invalid="true"]');
        if (bad) { bad.focus(); throw new Problem(400, { message: 'One of the numbers is not a number' }); }
        const fields = { discount: discount.read(), discount_kind: kind.read() };
        heads.forEach(f => { fields[f.name] = f.read(); });
        const r = await api('quote/save', { id, rev: q.rev, fields, lines });
        unsaved = null;
        Object.assign(q, r.row);
        return r.row;
      };
      const act = (work, b) => run(async () => { try { await work(); } catch (e) { error.textContent = e.message; throw e; } }, b);
      draw();
      return put(title, [button('Save', e => act(async () => { await save(); toast('Quote saved'); }, e.currentTarget), 'btn-primary'), button('Mark as sent', e => { const b = e.currentTarget; act(async () => {
        await save();
        const samples = lines.filter(l => l.sample).length;
        if (samples && !await ask('Send with sample prices?', `${plural(samples, 'line has', 'lines have')} a sample price of the app, not a price of your company.`, 'Send anyway', 'btn-primary')) return;
        if (await ask('Mark this quote as sent?', 'From then on its lines and prices cannot be changed. For changes you make a new version.', 'Mark as sent', 'btn-primary')) await status('sent');
      }, b); }), button('Print or save as PDF', e => act(async () => print(await save()), e.currentTarget)), can('manager') ? button('Delete', () => remove('quotes', q, 'The draft is gone.', () => { unsaved = null; go('#quotes'); }), 'btn-quiet danger') : null],
      places, versions, error, card('Lines', [everyGst, addLine], el('div', { className: 'table-wrap' }, el('table', { className: 'list edit' }, el('caption', { className: 'unseen', text: 'Lines of the quote' }), el('thead', {}, el('tr', {}, ...['Item', 'Quantity', 'Rate in ₹', 'GST % and SAC', 'Amount', ''].map(t => el('th', { scope: 'col', className: t === 'Amount' ? 'num' : '' }, t || el('span', { className: 'unseen', text: 'Remove' }))))), body)), el('div', { className: 'form' }, discount.row, kind.row), sum),
      card('Client and terms', [], el('div', { className: 'form' }, ...heads.map(f => f.row))), el('p', { className: 'note', text: 'Which GST rate and SAC apply is for your accountant to say. This app only calculates with what you type.' }));
    };
  }
  const sumTable = t => el('dl', { className: 'facts right' }, ...[['Sum', rupee(t.subtotal)], ...(t.off ? [['Discount', `-${rupee(t.off)}`]] : []), ...t.taxes.map(x => [`GST ${x.gst}% on ${rupee(x.on)}`, rupee(x.tax)]), ['Total', rupee(t.total)]].flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]));

  // The quote as a page for the client
  function paper(q) {
    const c = me.company, t = totals(q.lines, q.discount, q.discount_kind), gst = q.lines.some(l => l.gst), sac = q.lines.some(l => l.sac), lines_ = (...s) => s.filter(Boolean).map(x => el('div', { text: x }));
    return el('div', { className: 'paper' },
      el('div', { className: 'paper-top' }, el('div', {}, el('strong', { className: 'paper-name', text: c.name || 'Quote' }), ...lines_(c.address, c.city, [c.phone, c.email].filter(Boolean).join(', '), c.gstin && `GSTIN ${c.gstin}`)), el('div', { className: 'num' }, el('h2', { text: 'Quotation' }), ...lines_(`${q.number}, version ${q.version}`, `Date ${dateText(q.sent || today)}`, q.valid_until && `Valid until ${dateText(q.valid_until)}`, q.status === 'draft' && 'Draft'))),
      el('div', {}, el('div', { className: 'note', text: 'For' }), el('strong', { text: q.client_name }), ...lines_(q.client_address, q.client_phone, q.client_gstin && `GSTIN ${q.client_gstin}`), ...lines_([q.title, dateText(q.event_date)].filter(Boolean).join(', '))),
      q.picture ? el('img', { src: q.picture, alt: 'Picture of the design' }) : null,
      el('table', {}, el('thead', {}, el('tr', {}, ...['Item', sac && 'SAC', 'Quantity', 'Rate', gst && 'GST', 'Amount'].filter(Boolean).map((h, i) => el('th', { scope: 'col', className: i && h !== 'SAC' ? 'num' : '', text: h })))), el('tbody', {}, ...q.lines.map(l => el('tr', {}, el('td', {}, l.name, l.details ? el('div', { className: 'note', text: l.details }) : null), sac ? el('td', { text: l.sac }) : null, el('td', { className: 'num', text: `${l.qty.toLocaleString('en-IN')} ${l.unit}`.trim() }), el('td', { className: 'num', text: rupee(l.rate) }), gst ? el('td', { className: 'num', text: `${l.gst}%` }) : null, el('td', { className: 'num', text: rupee(lineAmount(l)) }))))),
      sumTable(t), q.terms ? el('div', {}, el('strong', { text: 'Terms' }), el('p', { className: 'text', text: q.terms })) : null, c.bank ? el('div', {}, el('strong', { text: 'Payment to' }), el('p', { className: 'text', text: c.bank })) : null);
  }
  async function print(q) {
    const title = document.title;
    $('print-sheet').replaceChildren(paper(q));
    await Promise.all([...$('print-sheet').querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    document.title = `${q.number} ${q.client_name}`; // the name the browser suggests for the PDF
    window.print();
    document.title = title;
  }

  // ------------------------------------------------- the studio's own catalogue
  // The price list and the bill come from the same files the studio uses, in the order and version index.html
  // names them. They are loaded when needed; the 3D scene does not start, because this page is already running.
  let studio = null;
  const PARTS = /(?:^|\/)(three\.min|models|furniture[\w-]*|rooms|budget|app|studio|rates|master)\.js(?:\?|$)/;
  function loadStudio() {
    if (studio) return studio;
    studio = (async () => {
      const page = new DOMParser().parseFromString(await (await fetch('/')).text(), 'text/html'), scripts = [...page.querySelectorAll('script[src]')].filter(s => PARTS.test(s.getAttribute('src')));
      for (const s of scripts) {
        await new Promise((ok, no) => {
          const copy = el('script', { src: s.getAttribute('src'), on: { load: ok, error: () => no(new Problem(0, { message: 'The list of furniture could not be loaded. Check the internet connection and try again.' })) } });
          if (s.integrity) { copy.integrity = s.integrity; copy.crossOrigin = 'anonymous'; }
          copy.async = false;
          document.head.append(copy);
        });
      }
      const items = await (await fetch('/api/items-database')).json().catch(() => null);
      if (items && items.items) itemCatalogDB = items; // sample prices for cloths, flowers and floors, as the studio has them
    })().catch(e => { studio = null; throw e; });
    return studio.then(freshPrices);
  }
  const freshPrices = () => (typeof Master === 'undefined' ? null : Master.load());

  async function openDesign(place, of, name, b) {
    const tab = window.open('', '_blank'); // now, while the click counts; a window opened later is blocked
    await run(async () => {
      try {
        const { doc, rev } = await api('design', { place, of });
        const bytes = new TextEncoder().encode(JSON.stringify({ name, state: doc.state, budget: doc.budget }));
        const packed = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
        const code = btoa(Array.from(packed, x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const href = `${location.origin}/?for=${place}.${of}.${rev}#d=${code}`;
        if (tab) { tab.opener = null; tab.location.replace(href); } else location.href = href;
      } catch (e) { if (tab) tab.close(); throw e; }
    }, b);
  }

  // ------------------------------------------------------------ price master
  const brandId = b => String(b).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const own = { q: '', group: '', show: '', page: 1 };
  let prices = {}, rowsAll = [];
  const typeOf = key => (/^item\.([a-z0-9_]+)$/.exec(key) || [])[1];
  // Every priced thing: what the studio lists, all sizes, and the brands that have a price of their own
  function priceRowsNow() {
    const rows = new Map(priceItems().map(p => [p.key, { key: p.key, group: p.group, name: p.name, unit: p.unit, sample: Math.round(p.usd * USD_TO_INR * 100) / 100 }]));
    Object.entries(Furniture.ITEMS).forEach(([t, d]) => {
      const sample = usd => Math.round(usd * USD_TO_INR * 100) / 100, put_ = (key, name, usd) => { if (!rows.has(key)) rows.set(key, { key, group: d.group, name, unit: 'per piece', sample: sample(usd) }); };
      put_(`item.${t}`, d.name, d.price);
      (d.options || []).forEach(o => put_(`item.${t}.${o.id}`, `${d.name}, ${o.label}`, o.price ?? d.price));
      brandsOf(t).forEach(b => [{ id: '-', label: '' }, ...(d.options || [])].forEach(o => { const key = `item.${t}.${o.id}.${brandId(b)}`; if (prices[key]) put_(key, [d.name, o.label, b].filter(Boolean).join(', '), o.price ?? d.price); }));
    });
    // A price whose item is gone from the catalogue is still shown, so it can be removed
    Object.keys(prices).forEach(key => { if (!rows.has(key)) rows.set(key, { key, group: 'No longer in the catalogue', name: key, unit: '', sample: null }); });
    return [...rows.values()];
  }
  const brandsOf = t => [...new Map([...(Furniture.ITEMS[t].brands || []), ...((prices[`item.${t}`] || {}).brands || [])].filter(b => brandId(b)).map(b => [brandId(b), b])).values()];
  const setPrice = key => (prices[key] || {}).price_inr;

  // changes: Map of key -> new entry. Answers with the id of the change, for Undo.
  async function savePrices(changes, note) {
    const body = {}, label = k => (rowsAll.find(r => r.key === k) || brandRow_(k) || { name: k }).name.slice(0, 120);
    changes.forEach((set, key) => { body[key] = { set, was: prices[key] || {}, label: label(key) }; });
    try {
      const d = await api('prices/save', { changes: body, note });
      prices = d.items;
      freshPrices();
      return d;
    } catch (e) { if (e.items) { prices = e.items; route(); } throw e; }
  }
  const undoChange = change => run(async () => { const d = await api('prices/undo', { change }); prices = d.items; freshPrices(); toast(d.left ? `Undone, except for ${plural(d.left, 'price')} changed again later` : 'Undone'); route(); });

  PAGES.prices = async id => {
    if (id === 'history') return history_();
    const [d] = await Promise.all([api('prices'), loadStudio()]);
    prices = d.items;
    rowsAll = priceRowsNow();
    const boss = can('manager');
    const box = el('div'), hits = () => { const q = own.q.trim().toLowerCase().split(/\s+/).filter(Boolean); return rowsAll.filter(r => (!own.group || r.group === own.group) && q.every(w => `${r.name} ${r.key} ${r.group} ${(prices[r.key] || {}).name || ''}`.toLowerCase().includes(w))
      && (!own.show || (own.show === 'own' ? setPrice(r.key) !== undefined : own.show === 'sample' ? setPrice(r.key) === undefined : !!(prices[r.key] || {}).off))); };
    const count = el('p', { className: 'note', role: 'status' });
    let shown = 0;
    const say = () => { count.textContent = `${plural(shown, 'price')} shown. ${rowsAll.filter(r => setPrice(r.key) !== undefined).length} of ${rowsAll.length} are your own, the rest are samples of the app.`; };
    function draw() {
      const all = hits(), size = 40, pages = Math.max(1, Math.ceil(all.length / size));
      own.page = Math.min(own.page, pages);
      shown = all.length;
      say();
      box.replaceChildren(all.length ? table('Prices', [['Item'], ['Sample', 'num'], ['Your price in ₹', 'num'], ['In the studio'], ['']], all.slice((own.page - 1) * size, own.page * size).map(priceRow)) : empty('No price fits this search.'), pager({ page: own.page, pages }, p => { own.page = p; draw(); window.scrollTo(0, 0); }) || '');
    }
    function priceRow(r) {
      const e = prices[r.key] || {}, t = typeOf(r.key), known = t && Object.prototype.hasOwnProperty.call(Furniture.ITEMS, t), sizes = known ? (Furniture.ITEMS[t].options || []).length : 0;
      const input = el('input', { className: 'field num', inputMode: 'decimal', value: e.price_inr ?? '', 'aria-label': `Your price for ${r.name}`, disabled: !boss, on: {
        keydown: ev => { if (ev.key === 'Enter') { ev.preventDefault(); const next = row.nextElementSibling; input.blur(); if (next) next.querySelector('input').focus(); } if (ev.key === 'Escape') { input.value = setPrice(r.key) ?? ''; input.removeAttribute('aria-invalid'); } },
        change: async () => {
          const v = amount(input.value), now = prices[r.key] || {};
          input.removeAttribute('aria-invalid');
          if (Number.isNaN(v) || v > 1e8) { input.setAttribute('aria-invalid', 'true'); toast('This is not a price'); return; }
          if ((v ?? undefined) === now.price_inr) return;
          await run(async () => { const s = await savePrices(new Map([[r.key, { ...now, price_inr: v }]]), ''); input.value = setPrice(r.key) ?? ''; say(); toast(v === null ? `${r.name}: the sample price counts again` : `${r.name}: ${rupee(v)}${sizes > 1 ? '. Other sizes follow in proportion, unless they have their own price' : ''}`, s.change ? () => undoChange(s.change) : null); }, null);
        } } });
      const row = el('tr', {}, cell('Item', el('div', {}, e.name && e.name !== r.name ? `${e.name} (${r.name})` : r.name, el('div', { className: 'note', text: [r.group, r.unit, sizes > 1 && plural(sizes, 'size')].filter(Boolean).join(', ') }))), cell('Sample', r.sample === null ? '' : rupee(r.sample), 'num'), cell('Your price in ₹', input, 'num'),
        cell('In the studio', known ? el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: !e.off, disabled: !boss, on: { change: ev => run(async () => { const now = prices[r.key] || {}, on = ev.target.checked; try { const s = await savePrices(new Map([[r.key, { ...now, off: !on }]]), on ? 'Switched on' : 'Switched off'); toast(`${r.name}: ${on ? 'shown' : 'hidden'} in the studio`, () => undoChange(s.change)); } catch (err) { ev.target.checked = !on; throw err; } }) } }), 'Shown') : ''),
        cell('', known && boss ? small('Name and brands', `Name and brands of ${r.name}`, () => itemBox(r, t)) : ''));
      return row;
    }
    const groups = [...new Set(rowsAll.map(r => r.group))].sort();
    let wait = null;
    const search = el('input', { className: 'field', type: 'search', value: own.q, placeholder: 'Search', 'aria-label': 'Search prices', on: { input: () => { clearTimeout(wait); wait = setTimeout(() => { own.q = search.value; own.page = 1; draw(); }, 150); } } });
    const pick = (key, label, list) => { const s = el('select', { className: 'field', 'aria-label': label, on: { change: () => { own[key] = s.value; own.page = 1; draw(); } } }, el('option', { value: '', text: label }), ...Object.entries(list).map(([v, text]) => el('option', { value: v, text }))); s.value = own[key]; return s; };
    draw();
    return () => {
      const file = el('input', { type: 'file', accept: '.csv,text/csv,text/plain', hidden: true, on: { change: async () => { const f = file.files[0]; file.value = ''; if (f) await run(() => readSheet(f)); } } });
      return put('Price master', boss ? [button('Change by percent', () => bulk(hits()), 'btn-primary'), button('Download CSV', () => sheet(hits())), button('Read CSV', () => file.click()), link('History', '#prices/history', { className: 'btn btn-outline' }), file] : button('Download CSV', () => sheet(hits())),
        el('p', { className: 'note', text: boss ? 'What you type here is used in the 3D studio and in new quotes. Quotes that were sent keep their prices. An empty field means the sample price of the app counts.' : 'Only a manager or an owner can change prices. An empty field means the sample price of the app counts.' }), el('div', { className: 'filters', role: 'search' }, search, pick('group', 'Every group', Object.fromEntries(groups.map(g => [g, g]))), pick('show', 'All prices', { own: 'With your price', sample: 'Still a sample price', off: 'Hidden in the studio' })), count, box);
    };
  };

  // Own name, brands, and a price for each size and brand
  function itemBox(r, t) {
    const def = Furniture.ITEMS[t], e = prices[r.key] || {}, options = def.options || [], built = (def.brands || []).join(', ');
    const name = makeField(['name', 'Your name for it', 'text', { max: 60, hint: 'Empty: the name of the app is shown' }], e.name, 'item'), brands = makeField(['brands', 'Your brands', 'text', { full: true, hint: `Separate them with commas.${built ? ` Already there: ${built}.` : ''}` }], (e.brands || []).join(', '), 'item');
    const grid = el('div'), error = el('p', { className: 'bad', role: 'alert' }), typed = new Map();
    const readBrands = () => [...new Map(brands.read().split(',').map(b => b.trim().replace(/\s+/g, ' ')).filter(b => brandId(b)).map(b => [brandId(b), b])).values()];
    const all = () => [...new Map([...(def.brands || []), ...readBrands()].map(b => [brandId(b), b])).values()];
    function draw() {
      const list = all(), rows = options.length ? options : [{ id: '-', label: 'All sizes' }];
      if (!list.length && !options.length) { grid.replaceChildren(el('p', { className: 'note', text: 'With brands, each of them can have a price of its own.' })); return; }
      const input = (key, label) => { const i = el('input', { className: 'field num', inputMode: 'decimal', 'aria-label': label, value: typed.has(key) ? typed.get(key) : setPrice(key) ?? '', on: { input: () => { typed.set(key, i.value); i.removeAttribute('aria-invalid'); } } }); i.dataset.key = key; return i; };
      grid.replaceChildren(el('h3', { text: 'Price for each size and brand, in ₹' }), el('div', { className: 'table-wrap' }, el('table', { className: 'list grid' }, el('caption', { className: 'unseen', text: 'Price for each size and brand' }), el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Size' }), options.length ? el('th', { scope: 'col', text: 'Any brand' }) : null, ...list.map(b => el('th', { scope: 'col', text: b })))),
        el('tbody', {}, ...rows.map(o => el('tr', {}, el('th', { scope: 'row', text: o.label }), options.length ? el('td', {}, input(`item.${t}.${o.id}`, `${o.label}, any brand`)) : null, ...list.map(b => el('td', {}, input(`item.${t}.${o.id}.${brandId(b)}`, `${o.label}, ${b}`)))))))), el('p', { className: 'note', text: 'Leave a field empty and the price of the size, then the general price of the item counts.' }));
    }
    brands.input.addEventListener('change', draw);
    draw();
    const save = button('Save', () => run(async () => {
      error.textContent = '';
      if (readBrands().some(b => b.length > 30) || readBrands().length > 40) { error.textContent = 'Up to 40 brands of up to 30 letters'; brands.input.focus(); return; }
      const changes = new Map([[r.key, { ...e, name: name.read().trim(), brands: readBrands() }]]);
      for (const [key, v] of typed) {
        const n = amount(v);
        if (Number.isNaN(n) || n > 1e8) { error.textContent = `“${v}” is not a price`; const bad = grid.querySelector(`[data-key="${key}"]`); if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); } return; }
        changes.set(key, { ...(prices[key] || {}), price_inr: n });
      }
      const s = await savePrices(changes, `${r.name}: name and brands`);
      d.close();
      toast(s.change ? 'Saved' : 'Nothing was different', s.change ? () => undoChange(s.change) : null);
      route();
    }, save), 'btn-primary');
    const d = dialog(r.name, el('div', { className: 'box-body' }, el('div', { className: 'form' }, name.row, brands.row), grid, error, el('div', { className: 'actions' }, save, button('Cancel', () => d.close()))), true);
  }

  // A table of old and new prices, and the button that writes them
  function review(title, changes, note, notes = []) {
    const list = [...changes].map(([key, v]) => ({ r: rowsAll.find(x => x.key === key) || { name: key }, was: setPrice(key), v })), few = list.slice(0, 200);
    const save = button(`Change ${plural(list.length, 'price')}`, () => run(async () => { const s = await savePrices(new Map(list.map(x => [x.r.key || x.r.name, { ...(prices[x.r.key] || {}), price_inr: x.v }])), note); d.close(); toast(`${plural(s.changed, 'price')} changed`, s.change ? () => undoChange(s.change) : null); route(); }, save), 'btn-primary');
    const d = dialog(title, el('div', { className: 'box-body' }, ...notes, list.length ? table('Preview', [['Item'], ['Now', 'num'], ['New', 'num']], few.map(x => el('tr', {}, cell('Item', x.r.name), cell('Now', x.was === undefined ? `${rupee(x.r.sample)} (sample)` : rupee(x.was), 'num'), cell('New', rupee(x.v), 'num')))) : el('p', { text: 'No price would change.' }),
      list.length > few.length ? el('p', { className: 'note', text: `and ${list.length - few.length} more` }) : null, el('div', { className: 'actions' }, list.length ? save : null, button('Cancel', () => d.close()))), true);
  }
  function bulk(list) {
    if (!list.length) { toast('No price is shown'); return; }
    formBox('Change by percent', [['percent', 'Percent', 'text', { needed: true, hint: 'For example 10 for more, -5 for less' }], ['which', 'Which prices', 'choice', { list: { own: 'Only those you set yourself', all: 'Sample prices too, they become yours' }, quiet: true }], ['step', 'Round to', 'choice', { list: { 1: '₹1', 10: '₹10', 50: '₹50', 100: '₹100' }, quiet: true }]], {}, 'Show preview', async v => {
      const p = Number(v.percent.replace(/[%\s]/g, '').replace(',', '.'));
      if (!Number.isFinite(p) || p < -90 || p > 500 || !p) throw new Problem(400, { message: 'Type a number from -90 to 500', field: 'percent' });
      const step = Number(v.step), changes = new Map();
      list.forEach(r => { const now = setPrice(r.key) ?? (v.which === 'all' ? r.sample : null); if (now === null || now === undefined) return; const n = Math.min(1e8, Math.round(now * (1 + p / 100) / step + 1e-9) * step); if (n !== setPrice(r.key)) changes.set(r.key, n); });
      review('Check the new prices', changes, `${p > 0 ? '+' : ''}${p}%${own.group ? `, ${own.group}` : ''}`, [el('p', { className: 'note', text: `${p > 0 ? 'Up' : 'Down'} by ${Math.abs(p)}%, for the ${plural(list.length, 'price')} in the list${own.group ? ` (${own.group})` : ''}. Nothing is changed yet.` })]);
    });
  }
  const saveFile = (text, name, type = 'text/csv') => { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  // Excel runs a cell that starts with one of these as a formula
  const safeCell = v => { const raw = String(v ?? ''), s = typeof v !== 'number' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw; return /[",;\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const toCsv = rows => `\ufeff${rows.map(r => r.map(safeCell).join(',')).join('\r\n')}\r\n`;
  const sheet = list => saveFile(toCsv([['key', 'group', 'item', 'unit', 'sample price', 'price (INR)'], ...list.map(r => [r.key, r.group, r.name, r.unit, r.sample ?? '', setPrice(r.key) ?? ''])]), `prices-${today}.csv`);
  async function readSheet(f) {
    if (f.size > 3e6) throw new Error('The file is too big to be a price list');
    const rows = parseCsv(decodeSheet(await f.arrayBuffer())).filter(r => r.some(c => c.trim())).slice(0, 5001), plain_ = s => s.trim().replace(/^'(?=[=+\-@])/, ''), head = (rows[0] || []).map(c => plain_(c).toLowerCase());
    const at = head.findIndex(c => /^(your |my )?(price|rate)/.test(c)), keyAt = head.indexOf('key'), nameAt = head.findIndex(c => c === 'item' || c === 'name');
    if (at < 0 || (keyAt < 0 && nameAt < 0)) throw new Error('The first line must name the columns: key or item, and price (INR). Download the CSV to see how it looks.');
    if (/usd|\$/.test(head[at])) throw new Error('The prices must be in rupees');
    const keys = new Set(rowsAll.map(r => r.key)), names = new Map(rowsAll.map(r => [r.name.toLowerCase(), r.key])), changes = new Map(), skipped = [];
    rows.slice(1).forEach((r, i) => {
      const k = keyAt < 0 ? '' : plain_(r[keyAt] || ''), n = nameAt < 0 ? '' : plain_(r[nameAt] || ''), key = keys.has(k) || (k && brandRow_(k)) ? k : names.get(n.toLowerCase()), v = amount(r[at] || '');
      if (!key) skipped.push(`Line ${i + 2}: there is no item “${(n || k).slice(0, 40)}”`);
      else if (Number.isNaN(v) || v > 1e8) skipped.push(`Line ${i + 2}: “${String(r[at]).slice(0, 20)}” is not a price`);
      else if (v !== null && v !== setPrice(key)) changes.set(key, v); // an empty cell leaves the price as it is
    });
    review('Prices from the file', changes, `From the file ${f.name}`.slice(0, 120), [el('p', { className: 'note', text: `${plural(rows.length - 1, 'line')} read. Nothing is changed yet. Empty cells leave a price as it is.` }), skipped.length ? el('details', { className: 'warn' }, el('summary', { text: `${plural(skipped.length, 'line')} left out` }), el('ul', {}, ...skipped.slice(0, 100).map(s => el('li', { text: s })))) : null].filter(Boolean));
  }
  const brandRow_ = key => typeof brandRow === 'function' && brandRow(key);

  async function history_(page = 1) {
    if (!can('manager')) throw new Problem(403, { message: 'Your role in the company does not allow this' });
    let n = page;
    const say = e => [e.price_inr === undefined ? 'sample price' : rupee(e.price_inr), e.name && `name “${e.name}”`, e.off && 'hidden', e.brands && `brands ${e.brands.join(', ')}`].filter(Boolean).join(', ');
    const list = live(() => api('prices/history', { page: n }), (d, load) => (d.total ? [...d.changes.map(c => el('section', { className: 'card' }, el('div', { className: 'card-head' }, el('div', {}, el('h2', { text: c.note || (c.rows.length === 1 ? c.rows[0].label || c.rows[0].key : plural(c.count, 'price')) }), el('p', { className: 'note', text: `${timeText(c.at)}, ${c.who}, ${plural(c.count, 'entry', 'entries')}` })), button('Undo', async () => { if (await ask('Undo this change?', `${plural(c.count, 'entry goes', 'entries go')} back to what it was before.`, 'Undo', 'btn-primary')) undoChange(c.change); })),
      el('ul', { className: 'lines' }, ...c.rows.slice(0, 5).map(r => el('li', {}, el('span', { text: r.label || r.key }), el('span', { className: 'note', text: `${say(r.before)} to ${say(r.after)}` })))), c.count > 5 ? el('details', {}, el('summary', { text: 'More' }), el('ul', { className: 'lines' }, ...c.rows.slice(5).map(r => el('li', {}, el('span', { text: r.label || r.key }), el('span', { className: 'note', text: `${say(r.before)} to ${say(r.after)}` })))), c.count > c.rows.length ? el('p', { className: 'note', text: `and ${c.count - c.rows.length} more` }) : null) : null)), pager(d, p => { n = p; load(); })] : empty('No price was changed yet.')));
    await list.load();
    return () => put('History of prices', link('Back to the prices', '#prices', { className: 'btn btn-outline' }), list.box);
  }

  // ------------------------------------------------------- staff and company
  PAGES.staff = async () => {
    if (!can('owner')) throw new Problem(403, { message: 'Only an owner can see this' });
    me = { ...me, ...(await api('me')) };
    return () => {
      const pick = p => { const s = el('select', { className: 'field', 'aria-label': `Role of ${p.name}`, on: { change: async () => {
        const self = p.id === me.user.id;
        if (self && s.value !== 'owner' && !await ask('Give up being an owner?', 'You will no longer see this page. Only another owner can change it back.', 'Give it up')) { s.value = p.role; return; }
        await run(async () => { try { await api('staff/save', { name: p.name, role: s.value }); toast(`${p.name}: ${ROLES[s.value]}`); if (self) start(); else route(); } catch (e) { s.value = p.role; throw e; } });
      } } }, ...Object.entries(ROLES).map(([v, text]) => el('option', { value: v, text }))); s.value = p.role; return s; };
      return put('Staff', button('Add a person', () => formBox('Add a person', [['name', 'Name of their account', 'text', { needed: true, max: 40, hint: 'They first make an account themselves, in the studio or on this page' }], ['role', 'Role', 'choice', { list: { staff: 'Staff', manager: 'Manager', owner: 'Owner' }, quiet: true }]], {}, 'Add', async v => { await api('staff/save', v); toast('Added'); route(); }), 'btn-primary'),
        table('Staff', [['Name'], ['Role'], ['']], me.staff.map(p => el('tr', {}, cell('Name', p.id === me.user.id ? `${p.name} (you)` : p.name), cell('Role', pick(p)), cell('', p.id === me.user.id ? '' : small('Remove', `Remove ${p.name}`, async () => { if (await ask(`Remove ${p.name}?`, 'They can no longer open the company app. What they entered stays.', 'Remove')) run(async () => { await api('staff/remove', { id: p.id }); toast('Removed'); route(); }); }, 'btn-quiet danger'))))),
        card('What each role can do', [], el('ul', { className: 'plain' }, ...['Staff: enquiries, clients, events, checklists and draft quotes. They do not see what vendors cost.', 'Manager: also vendors, payments, the price master, accepting quotes and deleting.', 'Owner: also staff, company details, export and example data.'].map(t => el('li', { text: t })))));
    };
  };

  PAGES.company = async () => {
    me = { ...me, ...(await api('me')) };
    const c = me.company, boss = can('owner');
    return () => put('Company', [], !boss ? card('Details', [], facts([['Name', c.name], ['Phone', c.phone], ['Email', c.email], ['City', c.city], ['Address', c.address], ['GSTIN', c.gstin]]), el('p', { className: 'note', text: 'Only an owner can change this.' })) : [
      card('Details', [], makeForm([['name', 'Name', 'text', { needed: true, max: 80 }], ['phone', 'Phone', 'tel', { max: 30 }], ['email', 'Email', 'email', { max: 120 }], ['city', 'City', 'text', { max: 60 }], ['address', 'Address', 'area', { max: 300, rows: 2 }], ['gstin', 'GSTIN', 'text', { max: 20 }], ['sac', 'SAC for new quotes', 'text', { max: 12, hint: 'Ask your accountant' }], ['gst', 'GST percent for new quotes', 'money', { hint: 'Ask your accountant. Every line can be changed.' }], ['valid_days', 'Quotes are valid for, in days', 'whole', { hint: 'Empty: 15 days' }], ['terms', 'Terms for new quotes', 'area', { max: 4000, rows: 4 }], ['bank', 'Where clients pay, shown on quotes', 'area', { max: 500, rows: 2 }], ['enquiries', 'Visitors of the 3D studio can ask for a quote', 'check']],
        c, 'Save', async v => { me.company = (await api('company', { fields: v })).company; frame(); toast('Saved'); }), el('p', { className: 'note', text: 'Name, phone, email and city are shown to visitors of the studio. The rest is only on quotes.' })),
      card('Your data', [], el('p', { text: 'Take all of it out as one file, or as lists for Excel. These files hold personal details of clients, so keep them safe.' }), el('div', { className: 'actions' }, button('Download everything (JSON)', e => run(async () => { saveFile(JSON.stringify(await api('export'), null, 1), `company-${today}.json`, 'application/json'); }, e.currentTarget)),
        ...['enquiries', 'clients', 'events', 'receipts', 'vendors'].map(k => button({ enquiries: 'Enquiries', clients: 'Clients', events: 'Events', receipts: 'Payments', vendors: 'Vendors' }[k], e => run(async () => { const rows = (await api('export'))[k]; if (!rows.length) { toast('This list is empty'); return; } const heads = Object.keys(rows[0]).filter(h => !['rev', 'by_user'].includes(h)); saveFile(toCsv([heads, ...rows.map(r => heads.map(h => (['created', 'updated'].includes(h) ? new Date(r[h]).toISOString() : r[h])))]), `${k}-${today}.csv`); }, e.currentTarget)))), el('p', { className: 'note', text: 'A full backup of the server, on its own computer: python accounts.py backup FILE' })),
      card('Example data', [], el('p', { text: 'Made-up people and one wedding, to look around with. Every name starts with “Example” and all of it can be removed again.' }), el('div', { className: 'actions' }, me.demo ? button('Remove example data', removeExample) : button('Add example data', addExample)))]);
  };

  // ------------------------------------------------------------------ wiring
  window.addEventListener('hashchange', () => { if (me && me.role) route(); });
  window.addEventListener('beforeunload', e => { if (unsaved) e.preventDefault(); });
  $('menu').addEventListener('click', () => menu(!$('nav').classList.contains('open')));
  $('skip').addEventListener('click', e => { e.preventDefault(); $('main').focus(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('nav').classList.contains('open')) { menu(false); $('menu').focus(); } });
  $('sign-out').addEventListener('click', e => { if (unsaved && !confirm(unsaved)) return; run(async () => { await call('/api/account/logout'); me = unsaved = null; document.querySelectorAll('dialog').forEach(d => d.close()); location.hash = ''; signIn(); }, e.currentTarget); });
  start();

  return { totals, amount, loadStudio, safeCell };
})();
