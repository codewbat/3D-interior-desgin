// ============================================================================
// ASKING FOR A QUOTE, AND THE WAY BACK TO THE COMPANY APP
// A visitor sends the open design with a name and a phone number to the company
// (crm.py, POST /api/enquiry). Staff who are signed in can keep the open design
// with an enquiry or with one function of an event; a design opened from the
// company app remembers where it belongs.
// ============================================================================
const Enquiry = (() => {
  const PLACES = 'studio:places', KINDS = { wedding: 'Wedding', engagement: 'Engagement', reception: 'Reception', birthday: 'Birthday', corporate: 'Company event', conference: 'Conference', exhibition: 'Exhibition', other: 'Something else' };
  let company = {}, box = null, staffBox = null, dialog = null, staff = false;

  async function send(path, body) {
    let r, data = {};
    try { r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw new Error('The server cannot be reached. Try again.'); }
    try { data = await r.json(); } catch (e) { /* an answer without text */ }
    if (!r.ok) throw Object.assign(new Error(data.message || 'The server could not do this. Try again.'), { code: r.status, field: data.field });
    return data;
  }

  // The design and a small picture of it. The server drops vendor rates, but they need not leave the device at all.
  function parcel() {
    const { version, name, state, budget, camera } = designDocument();
    let picture = null;
    try { picture = [0.75, 0.5, 0.3].map(q => photo(640).toDataURL('image/jpeg', q)).find(p => p.length < 120000) || null; } catch (e) { /* the design is enough */ }
    return { doc: { version, name, state, budget: { ...budget, rates: undefined }, camera }, picture };
  }

  // ------------------------------------------------------- the visitor's form
  function open() {
    if (dialog) dialog.remove();
    const field = (id, label, props = {}, needed = false) => {
      const input = el(props.rows ? 'textarea' : 'input', { className: 'field', id: `enquiry-${id}`, name: id, ...props, ...(needed ? { required: true } : {}) });
      return { id, label, needed, input, row: el('div', { className: 'account-field' }, el('label', { htmlFor: input.id, text: needed ? label : `${label} (optional)` }), input) };
    };
    const kind = el('select', { className: 'field', id: 'enquiry-event_type', name: 'event_type' }, el('option', { value: '', text: 'Choose' }), ...Object.entries(KINDS).map(([v, text]) => el('option', { value: v, text })));
    const fields = [
      field('name', 'Your name', { maxLength: 80, autocomplete: 'name' }, true), field('phone', 'Phone', { type: 'tel', maxLength: 30, autocomplete: 'tel' }, true), field('email', 'Email', { type: 'email', maxLength: 120, autocomplete: 'email' }),
      { id: 'event_type', label: 'Kind of event', input: kind, row: el('div', { className: 'account-field' }, el('label', { htmlFor: kind.id, text: 'Kind of event (optional)' }), kind) },
      field('event_date', 'Event date', { type: 'date', min: new Date().toLocaleDateString('en-CA') }), field('guests', 'Guests', { type: 'number', min: 1, max: 100000, inputMode: 'numeric' }), field('city', 'City', { maxLength: 60 }), field('note', 'What is important to you?', { rows: 3, maxLength: 2000 })
    ];
    const agreeText = `${company.name || 'The company'} may keep these details and this design and contact me about my event.`;
    const agree = el('input', { type: 'checkbox', id: 'enquiry-consent' }), trap = el('input', { name: 'website', tabIndex: -1, autocomplete: 'off', 'aria-hidden': 'true', hidden: true });
    const error = el('p', { className: 'note over', role: 'alert', id: 'enquiry-error' }), go = el('button', { className: 'btn btn-primary btn-block', type: 'submit', text: 'Send' });
    const wrong = (text, input) => { error.textContent = text; if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } };
    const form = el('form', { className: 'account-form', noValidate: true, on: { submit: async e => {
      e.preventDefault();
      if (go.disabled) return;
      error.textContent = '';
      fields.forEach(f => f.input.removeAttribute('aria-invalid'));
      const empty = fields.find(f => f.needed && !f.input.value.trim());
      if (empty) { wrong(`${empty.label} is needed`, empty.input); return; }
      if (!agree.checked) { wrong('Please tick the box, so the company may contact you', agree); return; }
      go.disabled = true;
      try {
        const values = Object.fromEntries(fields.map(f => [f.id, f.input.value.trim()]).filter(([, v]) => v));
        if (values.guests) values.guests = Number(values.guests);
        await send('/api/enquiry', { ...values, consent: true, consent_text: agreeText, website: trap.value, seen_total: Math.round(priceScene(sceneState).totalUSD * USD_TO_INR), ...parcel() });
        body.replaceChildren(el('p', { role: 'status', text: 'Your request and your design were sent. The company will contact you.' }), el('button', { className: 'btn btn-primary btn-block', type: 'button', text: 'Done', on: { click: () => dialog.close() } }));
        body.querySelector('button').focus();
      } catch (err) { const bad = fields.find(f => f.id === err.field); wrong(err.message, bad && bad.input); }
      go.disabled = false;
    } } }, ...fields.map(f => f.row), el('label', { className: 'account-check' }, agree, el('span', { text: agreeText })), trap, error, go);
    const body = el('div', { className: 'drawer-body' }, el('p', { className: 'note', text: 'Your design goes with this request, so the company can work out the price. The total you see here is not a binding offer.' }), form);
    show('Ask for a quote', body);
    fields[0].input.focus();
  }

  function show(title, body) {
    if (dialog) dialog.remove();
    dialog = el('dialog', { className: 'designs-modal', style: 'width: min(480px, calc(100vw - 16px))', 'aria-labelledby': 'enquiry-title' },
      el('div', { className: 'drawer-header' }, el('h3', { id: 'enquiry-title', text: title }), el('button', { className: 'btn-close', type: 'button', 'aria-label': 'Close', on: { click: () => dialog.close() } }, icon('close'))), body);
    document.body.append(dialog);
    dialog.showModal();
  }

  // ------------------------------------------------- for staff: keep the design
  const known = () => { const p = store(() => JSON.parse(localStorage.getItem(PLACES)), null); return p && typeof p === 'object' ? p : {}; };
  function remember(id, place) {
    const all = Object.entries(known()).filter(([k]) => k !== id).slice(-60);
    store(() => localStorage.setItem(PLACES, JSON.stringify(Object.fromEntries([...all, [id, place]]))));
  }

  async function keep(place, replace) {
    const id = designId, { doc, picture } = parcel();
    try {
      const { rev } = await send('/api/admin/design/save', { ...place, doc, picture, replace });
      remember(id, { ...place, rev });
      showGlobalToast('Design saved', 'It is in the company app now.');
      return true;
    } catch (err) {
      if (err.code === 409 && !replace) return confirm('Somebody else saved a newer design there. Replace it with yours?') ? keep(place, true) : false;
      showGlobalToast('Design not saved', err.message);
      return false;
    }
  }

  async function choose() {
    let all;
    try { all = await send('/api/admin/places', {}); } catch (err) { showGlobalToast('Could not open the list', err.message); return; }
    const row = (place, of, title, note, rev) => el('div', { className: 'item-row' }, el('button', { className: 'item-row-main', type: 'button', on: { click: async () => {
      if (rev && !confirm('There is a design here already. Replace it with the open one?')) return;
      if (await keep({ place, of, rev: rev || 0 }, !!rev)) dialog.close();
    } } }, el('span', { text: title, 'data-no-translate': '' }), el('span', { className: 'note', text: note })));
    const part = (title, rows) => (rows.length ? el('section', { className: 'custom-section' }, el('h4', { className: 'section-title', text: title }), el('div', { className: 'item-list' }, ...rows)) : null);
    const lists = [
      part('Enquiries', all.enquiries.map(e => row('enquiry', e.id, `${e.number}. ${e.name}`, e.rev ? 'Has a design' : 'No design yet', e.rev))),
      part('Events', all.functions.map(f => row('function', f.id, [f.name, f.event_name, f.date].filter(Boolean).join(', '), f.rev ? 'Has a design' : 'No design yet', f.rev)))
    ].filter(Boolean);
    show('Where does this design belong?', el('div', { className: 'drawer-body' }, ...(lists.length ? lists : [el('p', { className: 'note', text: 'There are no open enquiries or events in the company app yet.' })])));
  }

  function drawStaff() {
    if (!staffBox) return;
    staffBox.hidden = !staff;
    if (!staff) return;
    const place = known()[designId];
    staffBox.replaceChildren(el('h4', { className: 'section-title', text: 'Company app' }),
      ...(place ? [el('button', { className: 'btn btn-primary btn-block', type: 'button', text: place.place === 'enquiry' ? 'Save design in the enquiry' : 'Save design in the event', on: { click: () => keep({ place: place.place, of: place.of, rev: place.rev }) } })] : []),
      el('button', { className: 'btn btn-outline', type: 'button', text: place ? 'Save it somewhere else' : 'Save design in an enquiry or event', on: { click: choose } }),
      el('button', { className: 'btn btn-outline', type: 'button', text: 'Open the company app', on: { click: () => window.open('/admin.html', '_blank', 'noopener') } }));
  }

  async function checkStaff() {
    try { staff = !!(typeof Account !== 'undefined' && Account.user && (await send('/api/admin/me', {})).role); } catch (e) { staff = false; }
    drawStaff();
  }

  // Opened by the company app: /?for=enquiry.<id>.<version>#d=<design>. No name and no number is in the address.
  const link = /[?&]for=(enquiry|function)\.([a-f0-9]{16})\.(\d{1,9})(?:&|$)/.exec(location.search), code = /^#d=([\w-]+)$/.exec(location.hash);

  Hooks.setup.push(() => {
    box = el('section', { className: 'custom-section', hidden: true }, el('h4', { className: 'section-title', text: 'Like this design?' }), el('button', { className: 'btn btn-primary btn-block', id: 'btn-enquiry', type: 'button', text: 'Ask for a quote', on: { click: open } }), el('p', { className: 'note', id: 'enquiry-company', 'data-no-translate': '' }));
    staffBox = el('section', { className: 'custom-section', id: 'mount-staff', hidden: true });
    document.querySelector('#share-drawer .drawer-body').prepend(box, staffBox);
    const second = el('button', { className: 'btn btn-outline', type: 'button', hidden: true, text: 'Ask for a quote', on: { click: open } });
    $('tab-budget-manager').append(second);
    fetch('/api/catalog').then(r => (r.ok ? r.json() : {})).then(d => {
      company = d.company || {};
      box.hidden = second.hidden = d.enquiries !== true;
      $('enquiry-company').textContent = [company.name, company.city, company.phone].filter(Boolean).join(', ');
    }).catch(() => {}); // no server: the studio works without this
    $('btn-toggle-share').addEventListener('click', checkStaff);
    document.addEventListener('studio:opened', drawStaff);
    if (link && code) {
      // Only a design that really came out of the link belongs to the enquiry, not one opened because the link was broken
      const before = new Set(listDesigns().map(d => d.id)), good = unpackLink(code[1]).then(() => true, () => false);
      document.addEventListener('studio:opened', async () => {
        const id = designId;
        if (!await good || before.has(id)) return;
        remember(id, { place: link[1], of: link[2], rev: Number(link[3]) });
        checkStaff();
      }, { once: true });
    }
  });

  return { open, choose, keep, known };
})();
