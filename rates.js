// ============================================================================
// VENDOR RATES
// The user keeps rate lists, for example one per city or vendor. A design uses
// one list, or the built-in sample prices. Amounts are kept in the currency they
// were typed in; rate() in budget.js turns them into the app's USD.
// ============================================================================
const RATES_KEY = 'studio:rates', MAX_LISTS = 30, MAX_RATE = 1e8;
let rateLists = []; // every list on this device; activeRates is one of these, or a copy that came with a design

const niceStyle = s => s.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());

// Everything that has a price: { key, group, name, unit, usd }. Keys are stored in
// saved lists and designs, so they must not be renamed. Names are unique, because
// a sheet from Excel may be matched by name.
function priceItems() {
  const out = [], add = (group, unit, key, name, usd) => out.push({ key, group, name, unit, usd });
  const from = (kind, names, group, unit) => Object.keys(names).forEach(k => add(group, unit, `${kind}.${k}`, names[k], PRICES[kind][k]));
  from('table', { small: 'Hall table, up to 1.4 m wide', standard: 'Hall table, 1.5 to 3.1 m wide', large: 'Hall table, 3.2 to 4.7 m wide', grand: 'Hall table, 4.8 m or wider' }, 'Hall tables', 'per piece');
  ['cotton_linen', 'ivory_silk', 'velvet_crimson', 'royal_sapphire', 'gold_brocade_zari'].map(getTableWrapInfo).forEach(c => add('Hall tables', 'per table', `cloth.${c.id}`, `Tablecloth: ${c.name}`, c.rate_usd));
  from('chair', { chiavari: 'Hall chair: Chiavari', modern_dining: 'Hall chair: Modern', crossback: 'Hall chair: Crossback', velvet_armchair: 'Hall chair: Velvet armchair' }, 'Hall chairs', 'per piece');
  from('extra', { gold: 'Gold frame', gold_velvet: 'Gold frame on a velvet armchair', chrome: 'Chrome frame', velvet: 'Velvet seat' }, 'Hall chairs', 'extra per chair');
  ['standard_poly', 'organza_sheer', 'crimson_velvet', 'royal_silk'].map(getChairSashInfo).forEach(s => add('Hall chairs', 'per chair', `sash.${s.id}`, `Chair sash: ${s.name}`, s.rate_usd));
  from('wall', { inner: 'Inner wall' }, 'Room', 'per metre');
  from('stage', { base: 'Stage: setting up' }, 'Stage', 'per stage');
  from('stage', { area: 'Stage: platform' }, 'Stage', 'per m²');
  from('stage', { curved_front: 'Stage: curved front', tiered_oval: 'Stage: tiered oval front' }, 'Stage', 'extra per stage');
  from('sofa', { 1: 'Stage sofa, 1 piece', 2: 'Stage sofa, 2 pieces', 3: 'Stage sofa, 3 pieces' }, 'Stage', 'per set');
  from('curtain', { base: 'Stage curtains: setting up' }, 'Stage', 'per stage');
  from('curtain', { drop: 'Stage curtains: height' }, 'Stage', 'per metre of height');
  from('arch', { monumental_circle: 'Stage flower arch: ring', double_corinthian_arch: 'Stage flower arch: double arch', floral_canopy: 'Stage flower arch: canopy' }, 'Flowers', 'per piece');
  ['marigold_jasmine', 'carnations_gypsophila', 'dutch_roses_hydrangea', 'exotic_orchids', 'luxury_peonies'].map(getFloralBloomInfo).forEach(f => add('Flowers', 'per hall', `flowers.${f.id}`, `Table flowers: ${f.name}`, f.price_usd));
  Object.keys(PRICES.chandelier).forEach(k => add('Chandeliers', 'per piece', `chandelier.${k}`, `Chandelier: ${niceStyle(k)}`, PRICES.chandelier[k]));
  Object.keys(PRICES.aisle).forEach(k => add('Aisle', 'per m²', `aisle.${k}`, `Aisle: ${niceStyle(k)}`, PRICES.aisle[k]));
  ['standard_carpet', 'red_velvet_carpet', 'heritage_floral_carpet', 'hardwood_walnut', 'italian_white_marble'].map(getFlooringMaterialInfo).forEach(f => add('Floors', 'per m²', `floor.${f.id}`, `Floor: ${f.name}`, f.rate_per_sqm_usd));
  Object.entries(Furniture.ITEMS).forEach(([t, d]) => {
    const options = d.options || [];
    add(d.group, 'per piece', `item.${t}`, d.name, options.length && options[0].price !== undefined ? options[0].price : d.price);
    options.forEach(o => add(d.group, 'per piece', `item.${t}.${o.id}`, `${d.name}, ${o.label}`, o.price !== undefined ? o.price : d.price));
  });
  return out;
}
const _priceKeys = new Set(priceItems().map(p => p.key));

// A price for one brand has a key of its own, item.<type>.<size or ->.<brand>. There
// can be any number of brands, so they are not in priceItems(). Returns its row or null.
function brandRow(key) {
  const [, t, o, brand] = /^item\.([a-z0-9_]+)\.([A-Za-z0-9_.-]+)\.([a-z0-9_]{1,30})$/.exec(key) || [], d = brand && Object.prototype.hasOwnProperty.call(Furniture.ITEMS, t) && Furniture.ITEMS[t];
  if (!d) return null;
  const option = Furniture.optionOf(d, o);
  if (d.options && d.options.length ? !option : o !== '-') return null;
  const known = [...(d.brands || []), ...(typeof Master === 'undefined' ? [] : Master.brands(t))].find(b => brandKey(b) === brand);
  return { key, group: d.group, name: [d.name, option && option.label, known || niceStyle(brand)].filter(Boolean).join(', '), unit: 'per piece', usd: option && option.price !== undefined ? option.price : d.price };
}
const isPriceKey = k => _priceKeys.has(k) || !!brandRow(k);
// All rows, with those of the brands in this list or set of keys
const priceRows = keys => [...priceItems(), ...[...keys].filter(k => !_priceKeys.has(k)).map(brandRow).filter(Boolean)];

// ------------------------------------------------------------ checking a list
// Lists come from storage, share links and files, so nothing in them is trusted.
// Returns a complete list, or null when it is not one.
function cleanRates(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max) : '');
  const list = {
    id: typeof raw.id === 'string' && /^[a-z0-9]{4,20}$/.test(raw.id) ? raw.id : newId(),
    name: text(raw.name, 60) || 'My rates', city: text(raw.city, 40), vendor: text(raw.vendor, 60), phone: text(raw.phone, 24).replace(/[^\d+() -]/g, '').trim(),
    currency: raw.currency === 'USD' ? 'USD' : 'INR', updated: Number.isFinite(raw.updated) ? clamp(raw.updated, 0, 4e12) : 0,
    percent: Number.isFinite(raw.percent) ? clamp(raw.percent, -90, 300) : 0, rates: {}
  };
  const rates = raw.rates && typeof raw.rates === 'object' ? raw.rates : {};
  Object.keys(rates).slice(0, 5000).forEach(k => { if (isPriceKey(k) && Number.isFinite(rates[k]) && rates[k] >= 0 && rates[k] <= MAX_RATE) list.rates[k] = Math.round(rates[k] * 100) / 100; });
  return list;
}

function loadRateLists() {
  const raw = store(() => JSON.parse(localStorage.getItem(RATES_KEY)), null), ids = new Set();
  rateLists = (Array.isArray(raw) ? raw : []).slice(0, MAX_LISTS).map(cleanRates).filter(l => l && !ids.has(l.id) && ids.add(l.id));
}

function saveRateLists() {
  try { localStorage.setItem(RATES_KEY, JSON.stringify(rateLists)); } catch (e) { showGlobalToast('Rates not saved', 'Storage is full or blocked. Download the sheet to keep them.'); }
}

// ------------------------------------------------------------- with a design
// A design keeps the name of its list and the rates it uses, so its total is the
// same on a device without the list. The phone number stays out of shared links.
function ratesForDocument() {
  if (!activeRates) return undefined;
  const { id, name, city, vendor, currency, percent, rates } = activeRates, used = {};
  if (activeRates.copy) Object.assign(used, rates);
  else priceScene(sceneState).lineItems.forEach(l => l.keys.forEach(k => { if (ownRate(k)) used[k] = rates[k]; }));
  return { id, name, city, vendor, currency, percent, rates: used };
}

// The list on this device wins over the copy, so today's rates are used
function ratesOfDesign(raw) {
  const list = cleanRates(raw);
  return list && (rateLists.find(l => l.id === list.id) || Object.assign(list, { copy: true }));
}

const rateListLabel = l => [l.name, l.vendor, l.city].filter((s, i, a) => s && !a.slice(0, i).some(p => p.toLowerCase().includes(s.toLowerCase()))).join(', ');
const allReal = cost => cost.lineItems.length > 0 && cost.lineItems.every(l => l.real);
const totalLabel = cost => (allReal(cost) ? 'Total' : 'Estimated total');
// Where the price of a line comes from, in words
const sourceName = line => ({ rate: 'Your rate list', company: 'Company price', sample: 'Sample price' })[line.source];
// Lines are marked only when the bill mixes both kinds; otherwise the note says it all
const sampleTag = (line, cost) => (!line.real && cost.lineItems.some(l => l.real) ? ' (sample)' : '');
// A vendor's rate shows as it was typed; a worked-out sample for one piece is rounded like the amount beside it
const lineRate = line => (line.count === 1 && !line.real ? formatPrice(line.unitRateUSD) : formatRate(line.unitRateUSD));

function rateNote(cost) {
  const all = cost.lineItems.length, real = cost.lineItems.filter(l => l.source === 'rate').length, company = cost.lineItems.filter(l => l.source === 'company').length, percent = activeRates && activeRates.percent;
  const change = percent ? ` Sample prices are ${percent > 0 ? 'raised' : 'lowered'} by ${Math.abs(percent)}%.` : '';
  if (!all) return '';
  if (company) {
    const who = (typeof Master !== 'undefined' && Master.company().name) || 'the company', rest = all - real - company;
    if (company === all) return `All prices are company prices from ${who}.`;
    return `${real ? `${real} of ${all} prices ${real === 1 ? 'is' : 'are'} from ${rateListLabel(activeRates)}, ` : ''}${company}${real ? '' : ` of ${all} prices`} ${company === 1 ? 'is' : 'are'} from ${who}${rest ? `; the rest are samples, not a vendor quotation.${change}` : '.'}`;
  }
  if (!real) return `All prices are sample prices, not a vendor quotation.${change}`;
  if (real === all) return `All prices are rates from ${rateListLabel(activeRates)}${activeRates.updated ? `, updated ${new Date(activeRates.updated).toLocaleDateString('en-IN', { dateStyle: 'medium' })}` : ''}.`;
  return `${real} of ${all} prices ${real === 1 ? 'is' : 'are'} from ${rateListLabel(activeRates)}; the rest are samples, not a vendor quotation.${change}`;
}

// Rates change the bill, never the room, so the 3D scene is left alone
function ratesChanged(edited, redraw) {
  if (redraw) _ratesUI.drawn = ''; // the change event at the end draws the tab once
  if (edited) { activeRates.updated = Date.now(); saveRateLists(); }
  $('ai-tradeoff-box').classList.add('hidden'); _plansFor = ''; hideOldPlans(); // its plans were worked out with the old prices
  updateUIStats();
  syncDimensionSlidersFromState();
  syncItemList();
  if (selectedId) selectItem(selectedId);
  if (!$('add-drawer').classList.contains('hidden')) renderCatalogue();
}

function useRateList(list) {
  activeRates = list;
  ratesChanged(false, true);
}

// ---------------------------------------------------------------------- CSV
// "₹1,25,000", "Rs. 450/-" and "45,50" are all numbers. Returns null for an empty
// cell and NaN for anything that is not a price.
function parseAmount(text) {
  let s = String(text).trim().replace(/^(₹|\$|\?|rs\.?|inr|usd)\s*/i, '').replace(/\/-$|\s*(inr|usd)$/i, '').replace(/[\s\u00a0\u202f]/g, '');
  if (!s) return null;
  s = /^[\d.]*\d,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  const n = /^(\d+\.?\d*|\.\d+)$/.test(s) ? Math.round(s * 100) / 100 : NaN;
  return n <= MAX_RATE ? n : NaN;
}

// Excel runs a cell that starts with one of these as a formula
const csvCell = v => { const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v); return /[",;\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

const ratesToCsv = list => `\ufeff${[['key', 'item', 'unit', `rate (${list.currency})`], ...priceRows(Object.keys(list.rates)).map(p => [p.key, p.name, p.unit, list.rates[p.key] === undefined ? '' : String(list.rates[p.key])])].map(r => r.map(csvCell).join(',')).join('\r\n')}\r\n`;

function parseCsv(text) {
  text = text.replace(/^\ufeff/, '');
  const told = /^"?sep=(.)"?\r?\n/i.exec(text);
  if (told) text = text.slice(told[0].length);
  const head = text.split(/\r?\n/, 1)[0], sep = told ? told[1] : [',', ';', '\t'].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a));
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; } else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { rows.push([...row, cell]); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

// Reads a sheet into a list. Lines are found by key, then by name; an empty rate
// leaves the list as it is. Returns { read, skipped: [reason] }.
function readRatesCsv(text, list) {
  const rows = parseCsv(text).slice(0, 5000), items = priceItems(), skipped = [];
  const plain = s => s.trim().replace(/^'(?=[=+\-@])/, '').toLowerCase();
  const byName = new Map(items.map(p => [p.name.toLowerCase(), p.key]));
  const head = (rows[0] || []).map(plain), col = head.findIndex(c => /^(your |my )?(rate|price)/.test(c));
  // A sheet kept in the other currency is converted at the app's fixed rate
  const kind = col < 0 ? '' : /usd|\$/.test(head[col]) ? 'USD' : /inr|₹|rs/.test(head[col]) ? 'INR' : '';
  const k = !kind || kind === list.currency ? 1 : kind === 'USD' ? USD_TO_INR : 1 / USD_TO_INR;
  let read = 0;
  rows.forEach((row, i) => {
    if ((i === 0 && col >= 0) || row.every(c => !c.trim())) return;
    const at = col >= 0 ? col : row.length - 1, names = row.filter((c, j) => j !== at).map(plain);
    const key = names.find(isPriceKey) || byName.get(names.find(n => byName.has(n)));
    const cell = (row[at] || '').trim(), amount = parseAmount(cell), label = (names.find(Boolean) || '').slice(0, 40);
    if (key && amount === null) return;
    if (!key) skipped.push(`Line ${i + 1}: no item called “${label}”`);
    else if (Number.isNaN(amount) || amount * k > MAX_RATE) skipped.push(`Line ${i + 1}: “${cell.slice(0, 20)}” is not a price`);
    else { list.rates[key] = Math.round(amount * k * 100) / 100; read++; }
  });
  return { read, skipped };
}

// Excel may save as UTF-8, as "Unicode text" (UTF-16) or in the old Windows letters
function decodeSheet(bytes) {
  const b = new Uint8Array(bytes);
  if (b[0] === 0x50 && b[1] === 0x4b) throw new Error('This is an Excel workbook. In Excel choose Save As, then CSV, and open that file.');
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); }
}

// ------------------------------------------------------------------- the tab
const _ratesUI = { drawn: '', form: null, report: null };

function renderRatesTab(force) {
  const tab = $('tab-budget-rates');
  if (tab.classList.contains('hidden') || $('budget-drawer').classList.contains('hidden')) return;
  const cost = priceScene(sceneState), used = [...new Set(cost.lineItems.flatMap(l => [...l.keys, l.brandKey].filter(Boolean)))].sort();
  // Typing a rate must not redraw the list: the next field would lose the cursor
  const now = JSON.stringify([used, activeCurrency, rateLists.map(l => [l.id, rateListLabel(l)]), activeRates && [activeRates.id, activeRates.copy]]);
  if (force || now !== _ratesUI.drawn) drawRatesTab(tab, new Set(used));
  _ratesUI.drawn = now;
  $('rates-summary').textContent = rateNote(cost);
}

function drawRatesTab(tab, used) {
  const list = activeRates, mine = list && !list.copy, query = $('rates-search') ? $('rates-search').value : '', scroll = tab.scrollTop;
  const button = (text, click, more = {}) => el('button', { className: 'btn btn-outline', text, on: { click }, ...more });
  tab.innerHTML = '';

  const choice = el('select', { id: 'rates-choice', className: 'field', on: { change: e => { _ratesUI.form = _ratesUI.report = null; useRateList(e.target.value === 'copy' ? list : rateLists.find(l => l.id === e.target.value) || null); $('rates-choice').focus(); } } },
    el('option', { value: '', text: typeof Master !== 'undefined' && Master.company().name ? 'Company prices' : 'Sample prices' }), ...rateLists.map(l => el('option', { value: l.id, text: rateListLabel(l), 'data-no-translate': '' })), list && list.copy ? el('option', { value: 'copy', text: `${rateListLabel(list)} (saved in this design)` }) : null);
  choice.value = !list ? '' : list.copy ? 'copy' : list.id;
  const actions = el('div', { className: 'rates-actions' }, button('New list', () => openRateForm('new')));
  if (mine) actions.append(button('Edit details', () => openRateForm('edit')), button('Copy', () => addRateList({ ...list, name: `${list.name.slice(0, 55)} copy` })), button('Delete', deleteRateList, { className: 'btn btn-outline danger' }));
  if (list && list.copy) actions.append(button('Save as my list', () => addRateList(list)));
  tab.append(el('section', { className: 'custom-section' }, el('label', { className: 'section-title', htmlFor: 'rates-choice', text: 'Prices used in this design' }), choice, el('p', { id: 'rates-summary', className: 'note', role: 'status' }), actions, _ratesUI.form ? rateForm(_ratesUI.form) : null));

  if (!list) tab.append(el('p', { className: 'rates-hint', text: 'The app’s own prices are only samples. Make a list to type in what your vendors charge; you can keep one for each city or vendor.' }));
  if (list && list.copy) tab.append(el('p', { className: 'rates-hint', text: 'These rates came with the design. Save them as your list to change them.' }));
  if (mine) {
    tab.append(el('section', { className: 'custom-section' },
      el('div', { className: 'row-between rates-percent' }, el('label', { htmlFor: 'rates-percent', text: 'Raise or lower all sample prices by' }), el('span', {}, el('input', { id: 'rates-percent', type: 'number', className: 'field', min: -90, max: 300, step: 1, value: list.percent, on: { change: e => { const v = parseFloat(e.target.value); list.percent = Number.isFinite(v) ? clamp(Math.round(v * 10) / 10, -90, 300) : 0; e.target.value = list.percent; ratesChanged(true); showSamples(); } } }), ' %')),
      el('p', { className: 'note', text: 'Only for items without your own rate. Use a minus sign to lower.' })),
    el('section', { className: 'custom-section' },
      button('Download as Excel sheet (CSV)', () => download(new Blob([ratesToCsv(list)], { type: 'text/csv' }), `${rateListLabel(list).replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'rates'}.csv`)),
      button('Open a filled sheet', () => $('rates-file').click()),
      el('input', { id: 'rates-file', type: 'file', accept: '.csv,.txt,text/csv', hidden: true, 'aria-label': 'Filled rate sheet', on: { change: openRateSheet } }),
      _ratesUI.report && el('div', { className: 'note', role: 'status' }, el('p', { text: _ratesUI.report.text }), el('ul', {}, ..._ratesUI.report.skipped.slice(0, 20).map(t => el('li', { text: t })), _ratesUI.report.skipped.length > 20 ? el('li', { text: `and ${_ratesUI.report.skipped.length - 20} more` }) : null))));
  }

  const rows = el('div', { id: 'rates-rows' }), items = priceRows(new Set([...used, ...Object.keys(list ? list.rates : {})])), show = list ? list.currency : activeCurrency, sign = show === 'INR' ? '₹' : '$';
  const section = (title, part) => part.length && rows.append(el('div', { className: 'rates-group' }, el('h4', { className: 'row-between' }, el('span', { text: title }), mine ? el('span', { className: 'note', text: `Your rate (${sign})` }) : null), ...part.map(p => rateRow(p, show))));
  section('In this design', items.filter(p => used.has(p.key)));
  [...new Set(items.map(p => p.group))].forEach(g => section(g, items.filter(p => p.group === g && !used.has(p.key))));
  const search = el('input', { id: 'rates-search', type: 'search', className: 'field', placeholder: 'Search: chair, carpet, sofa', 'aria-label': 'Search prices', value: query, on: { input: filterRates } });
  tab.append(el('section', { className: 'custom-section' }, search, rows, el('p', { id: 'rates-none', className: 'note hidden', text: 'No item with that name.' })));
  filterRates();
  tab.scrollTop = scroll;
}

const shownAmount = n => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

function rateRow(p, currency) {
  const list = activeRates, own = ownRate(p.key), id = `rate-${p.key}`;
  const name = el('span', { className: 'rate-name' }, p.name, el('span', { className: 'note', text: otherPrice(p, currency), 'data-sample': p.key }));
  const find = searchText(p);
  if (!list || list.copy) return el('div', { className: 'rate-row', 'data-find': find }, name, el('span', { className: 'rate-price', text: own ? (currency === 'INR' ? '₹' : '$') + shownAmount(list.rates[p.key]) : list ? { company: 'Company', sample: 'Sample' }[priceSource(p.key)] : '' }));
  const hint = p.key.startsWith('extra.') ? 'Leave empty if your chair rate includes it.' : /\.base$/.test(p.key) ? 'Type 0 if your vendor has no such charge.' : '';
  if (hint) name.append(el('span', { className: 'note', text: hint }));
  const error = el('span', { id: `${id}-error`, className: 'note over hidden', text: 'Type a price, for example 1250' });
  name.append(error);
  return el('label', { className: 'rate-row', 'data-find': find }, name, el('input', { id, className: 'field', type: 'text', inputMode: 'decimal', autocomplete: 'off', placeholder: companyRate(p.key) === null ? 'Sample' : 'Company', 'aria-describedby': error.id, value: own ? shownAmount(list.rates[p.key]) : '', on: { change: e => {
    const n = parseAmount(e.target.value), bad = Number.isNaN(n);
    error.classList.toggle('hidden', !bad);
    e.target.setAttribute('aria-invalid', String(bad));
    if (bad) return;
    if (n === null) delete list.rates[p.key]; else list.rates[p.key] = n;
    e.target.value = n === null ? '' : shownAmount(n);
    ratesChanged(true);
  } } }));
}

// Fixed text, whatever language is on screen: "kursi" and "chair" both find a chair
function searchText(p) {
  const hindi = typeof findHindi === 'function' ? [p.group, p.name].map(t => (findHindi(t) || { hi: '' }).hi).join(' ') : '', item = Furniture.ITEMS[p.key.split('.')[1]];
  return `${p.group} ${p.name} ${p.unit} ${item ? item.words.join(' ') : ''} ${typeof plainHindi === 'function' ? plainHindi(hindi) : ''}`.toLowerCase();
}

// What the item costs without a rate of the design's own list
function otherPrice(p, currency) {
  const company = companyRate(p.key);
  return company === null ? `${p.unit}, sample ${formatPrice(p.usd * (1 + (activeRates ? activeRates.percent : 0) / 100), currency)}` : `${p.unit}, company ${formatPrice(company, currency)}`;
}

// Only the sample notes change with the percentage; the fields stay as they are
function showSamples() {
  const items = new Map(priceItems().map(p => [p.key, p])), byKey = k => items.get(k) || brandRow(k), currency = activeRates ? activeRates.currency : activeCurrency;
  document.querySelectorAll('#rates-rows [data-sample]').forEach(n => { n.textContent = otherPrice(byKey(n.dataset.sample), currency); });
}

function filterRates() {
  const typed = $('rates-search').value.trim().toLowerCase(), words = (typeof plainHindi === 'function' ? plainHindi(typed) : typed).split(/\s+/).filter(Boolean);
  let any = false;
  document.querySelectorAll('#rates-rows .rates-group').forEach(g => {
    let some = false;
    g.querySelectorAll('.rate-row').forEach(r => { const hit = words.every(w => r.dataset.find.includes(w)); r.classList.toggle('hidden', !hit); some = some || hit; });
    g.classList.toggle('hidden', !some);
    any = any || some;
  });
  $('rates-none').classList.toggle('hidden', any);
}

// ------------------------------------------------- making and changing lists
function openRateForm(kind) {
  if (kind === 'new' && !roomForList()) return;
  _ratesUI.form = kind;
  renderRatesTab(true);
  $('rates-form-name').focus();
}

function rateForm(kind) {
  const from = kind === 'edit' ? activeRates : { name: '', city: '', vendor: '', phone: '', currency: activeCurrency };
  const field = (id, label, value, max, more = {}) => el('label', { className: 'rates-field' }, el('span', { className: 'field-label', text: label }), el('input', { id: `rates-form-${id}`, className: 'field', value, maxLength: max, ...more }));
  const close = () => { _ratesUI.form = null; renderRatesTab(true); $('rates-choice').focus(); };
  const currency = kind === 'new' ? el('label', { className: 'rates-field' }, el('span', { className: 'field-label', text: 'Rates are in' }), el('select', { id: 'rates-form-currency', className: 'field' }, el('option', { value: 'INR', text: 'Rupees (₹)' }), el('option', { value: 'USD', text: 'Dollars ($)' }))) : null;
  if (currency) currency.lastChild.value = from.currency;
  const form = el('form', { className: 'rates-form', on: { submit: e => {
    e.preventDefault();
    const values = Object.fromEntries(['name', 'city', 'vendor', 'phone'].map(k => [k, $(`rates-form-${k}`).value]));
    if (kind === 'new') { addRateList({ ...values, currency: $('rates-form-currency').value }); return; }
    const { name, city, vendor, phone } = cleanRates({ ...activeRates, ...values });
    Object.assign(activeRates, { name, city, vendor, phone });
    ratesChanged(true);
    close();
  } } },
  field('name', 'Name of the list', from.name, 60, { required: true, placeholder: 'For example: Wedding season' }), field('city', 'City', from.city, 40),
  field('vendor', 'Vendor (optional)', from.vendor, 60), field('phone', 'Phone (kept private)', from.phone, 24, { type: 'tel' }), currency,
  el('div', { className: 'field-row' }, el('button', { type: 'submit', className: 'btn btn-primary', text: kind === 'new' ? 'Make the list' : 'Save' }), el('button', { type: 'button', className: 'btn btn-outline', text: 'Cancel', on: { click: close } })));
  return form;
}

function roomForList() {
  if (rateLists.length < MAX_LISTS) return true;
  showGlobalToast('Too many lists', `You can keep ${MAX_LISTS} rate lists. Delete one first.`);
  return false;
}

// Adds a list under a new id and uses it in the open design
function addRateList(raw) {
  if (!roomForList()) return;
  const list = cleanRates({ ...raw, id: newId(), updated: Date.now() });
  rateLists.push(list);
  saveRateLists();
  _ratesUI.form = _ratesUI.report = null;
  useRateList(list);
  $('rates-choice').focus();
}

function forgetRateLists() {
  if (activeRates && !activeRates.copy) activeRates.copy = true; // the design keeps the prices it uses
  rateLists = [];
  saveRateLists();
  _ratesUI.form = _ratesUI.report = null;
  renderRatesTab(true);
}

function deleteRateList() {
  if (!confirm(`Delete the list “${activeRates.name}”? Designs that use it keep the prices they were saved with.`)) return;
  rateLists = rateLists.filter(l => l !== activeRates);
  activeRates.copy = true;
  saveRateLists();
  _ratesUI.form = _ratesUI.report = null;
  useRateList(activeRates);
  $('rates-choice').focus();
}

async function openRateSheet(e) {
  const file = e.target.files[0], list = activeRates;
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 1e6) throw new Error('The file is too big to be a rate sheet.');
    const text = decodeSheet(await file.arrayBuffer());
    if (list !== activeRates || list.copy) return; // another list or design was opened meanwhile
    const { read, skipped } = readRatesCsv(text, list);
    _ratesUI.report = { text: `${read} rate${read === 1 ? '' : 's'} read${skipped.length ? `, ${skipped.length} line${skipped.length === 1 ? '' : 's'} skipped:` : '.'}`, skipped };
    if (read) ratesChanged(true, true); else renderRatesTab(true);
  } catch (err) { showGlobalToast('Could not open the sheet', err.message); }
}

Hooks.setup.push(() => {
  loadRateLists();
  document.addEventListener('studio:changed', () => renderRatesTab());
  document.addEventListener('studio:opened', () => { _ratesUI.form = _ratesUI.report = null; renderRatesTab(true); });
  // Rates changed in another tab: use them here too
  window.addEventListener('storage', e => {
    if (e.key !== RATES_KEY) return;
    const old = activeRates;
    loadRateLists();
    if (!old || old.copy) { renderRatesTab(); return; }
    activeRates = rateLists.find(l => l.id === old.id) || Object.assign(old, { copy: true });
    // The tab where the rate was typed saves the design; saving here too would cover its next edit
    const was = _restoring;
    _restoring = true;
    try { ratesChanged(false, true); } finally { _restoring = was; }
    _savedText = JSON.stringify({ ...designDocument(), updated: 0 });
    renderRatesTab();
  });
});
