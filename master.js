// ============================================================================
// THE COMPANY'S PRICE MASTER
// Prices, names and switched-off items that the company keeps on its server
// (crm.py, GET /api/catalog). They count after the vendor rate list a design
// uses and before the built-in sample prices; see priceOf() in budget.js.
// The last good copy stays on the device, so the app also works offline.
// ============================================================================
const Master = (() => {
  const KEY = 'studio:master', EMPTY = { rev: '', company: {}, items: {} };
  const names = Object.fromEntries(Object.entries(Furniture.ITEMS).map(([t, d]) => [t, d.name])); // as built in
  let data = EMPTY, asked = 0;

  const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
  // Nothing from the server or the device is used unchecked. Returns null when it is not a catalogue.
  function clean(raw) {
    if (!raw || typeof raw !== 'object' || !raw.items || typeof raw.items !== 'object' || Array.isArray(raw.items)) return null;
    const company = raw.company && typeof raw.company === 'object' ? raw.company : {}, items = {};
    Object.keys(raw.items).slice(0, 5000).forEach(k => {
      const v = raw.items[k], out = {};
      if (!/^[a-z0-9_.-]{1,120}$/.test(k) || k === '__proto__' || !v || typeof v !== 'object') return;
      if (Number.isFinite(v.price_inr) && v.price_inr >= 0 && v.price_inr <= 1e8) out.price_inr = v.price_inr;
      if (text(v.name, 60)) out.name = text(v.name, 60);
      if (v.off === true || v.off === 1) out.off = true;
      if (Array.isArray(v.brands)) { const b = [...new Set(v.brands.slice(0, 40).map(s => text(s, 30)).filter(Boolean))]; if (b.length) out.brands = b; }
      if (Object.keys(out).length) items[k] = out;
    });
    return { rev: String(raw.rev ?? '').slice(0, 40), company: Object.fromEntries(['name', 'phone', 'email', 'city'].map(k => [k, text(company[k], 80)]).filter(([, v]) => v)), items };
  }

  const entry = key => (Object.prototype.hasOwnProperty.call(data.items, key) ? data.items[key] : null);
  const price = key => { const e = entry(key); return e && e.price_inr !== undefined ? e.price_inr : null; };
  const off = type => !!(entry(`item.${type}`) || {}).off;
  const name = type => (entry(`item.${type}`) || {}).name || null;
  const brands = type => (entry(`item.${type}`) || {}).brands || [];
  const company = () => data.company;

  // Takes a catalogue in use. An own name replaces the built-in one, so every list,
  // bill and message shows it without asking here.
  function use(raw) {
    const next = clean(raw);
    if (!next || JSON.stringify(next) === JSON.stringify(data)) return false;
    data = next;
    Object.keys(names).forEach(t => { if (Furniture.ITEMS[t]) Furniture.ITEMS[t].name = name(t) || names[t]; });
    return true;
  }

  async function load() {
    asked = Date.now();
    try {
      const res = await fetch('/api/catalog', { headers: { Accept: 'application/json' } });
      if (!res.ok) return false;
      const raw = await res.json();
      if (!use(raw)) return false;
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage full: it is asked for again next time */ }
      document.dispatchEvent(new CustomEvent('studio:prices'));
      return true;
    } catch (e) { return false; } // no server, or not this one: keep what is here
  }

  try { use(JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* no good copy */ }

  Hooks.setup.push(() => {
    // Prices change the bill and the lists, never the room
    document.addEventListener('studio:prices', () => { if (designId) ratesChanged(false, true); });
    // The company changes a price in another tab: it is here as soon as this one is looked at
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 15000) load(); });
    load();
  });

  return { price, off, name, builtIn: t => names[t], brands, company, use, clean, load };
})();
