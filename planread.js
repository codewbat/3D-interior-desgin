// ============================================================================
// PLAN READER: a picture of a floor plan becomes walls, openings, names and scale.
//
// Pure: no page, no 3D, so it runs in a worker and in Node. Order of work: make the
// picture small and straight, find the colour walls are filled with, cut those areas
// into straight pieces, look into every gap between wall ends for a window or a door
// arc, and measure the rooms against the sizes printed in them.
// Inside, a wall is { v, c0, c1, a0, a1 }: v = runs down the page, c = across it (its
// thickness), a = along it.
// ============================================================================
const PlanReader = (() => {
  const WORK = 1600, MAX_SIDE = 12000, FOOT = 0.3048, ROOM_SIZE = [0.5, 60];
  const MOST = { size: 100, walls: 800, openings: 300, rooms: 60, guests: 5000, slanted: 40, room: 0.5 }; // the same as in home.js: metres, counts, and the narrowest room
  const PIECES = 400; // more walls than this in a picture are bricks, tiles or hatching
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const sum = (list, f) => list.reduce((n, o) => n + f(o), 0);
  const median = list => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
  const near = (a, b, part) => Math.abs(a - b) <= part * Math.max(Math.abs(a), Math.abs(b));
  const shared = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
  const isBox = r => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && r[2] > r[0] && r[3] > r[1];

  // ------------------------------------------------------------------- texts
  const tidyText = s => String(s == null ? '' : s).slice(0, 120).replace(/[’‘′`´]/g, "'").replace(/[“”″]|''/g, '"').replace(/[‐-―−]/g, '-').replace(/\s+/g, ' ').trim();

  // One length as printed. unit: what to take a bare number for
  function lengthOf(text, unit) {
    const s = tidyText(text).toLowerCase().replace(/(\d),(\d{3})\b/g, '$1$2').replace(/[()]/g, ' ').trim(), num = '(\\d+(?:\\.\\d+)?)';
    let m = new RegExp(`^${num} ?(?:'|ft\\.?|feet|foot)(?: ?-? ?${num}(?: (\\d)/(\\d+))? ?(?:"|in\\.?|inch(?:es)?)?)?$`).exec(s);
    if (m) { const inch = +(m[2] || 0) + (+m[4] ? m[3] / m[4] : 0); return inch < 12 ? (+m[1] + inch / 12) * FOOT : null; }
    m = /^(\d{1,2}) ?- ?(\d{1,2}) ?["']?$/.exec(s); // 17-6
    if (m) return +m[2] < 12 ? (+m[1] + m[2] / 12) * FOOT : null;
    m = new RegExp(`^${num} ?(mm|cm|mtrs?\\.?|met(?:er|re)s?|m\\.?|"|in\\.?|inch(?:es)?)?$`).exec(s);
    if (!m) return null;
    const n = +m[1], u = m[2] || unit || (n >= 300 ? 'mm' : /\./.test(m[1]) && n < 60 ? 'm' : '');
    return u === 'mm' ? n / 1000 : u === 'cm' ? n / 100 : u === 'ft' ? n * FOOT : u === '"' || /^in/.test(u) ? n * FOOT / 12 : u ? n : null;
  }
  const sane = v => (v > 0.02 && v < 500 ? +v.toFixed(4) : null);
  const parseLength = text => sane(lengthOf(text));

  const LEN = '(?:\\d{1,2} ?- ?\\d{1,2}(?=\\D|$)["\']?|\\d[\\d,]*(?:\\.\\d+)?(?: ?(?:\'|ft\\.?|feet)(?: ?-? ?\\d+(?:\\.\\d+)?(?: \\d/\\d+)? ?(?:"|in\\b\\.?)?)?| ?(?:mm|cm|mtrs?\\b\\.?|met(?:er|re)s?|m\\b\\.?|"))?)';
  const SIZE = new RegExp(`(${LEN}) ?(?:\\((?:w|l|b)\\))? ?(?:x|×|\\*|by|in ?to) ?(${LEN})(?: ?\\(? ?(mm|cm|m|ft)\\b\\.? ?\\)?)?`, 'i');
  // plan: what the other sizes of the plan are in, for bare numbers
  function parseSize(text, plan) {
    const m = SIZE.exec(tidyText(text).replace(/(\d),(\d{3})\b/g, '$1$2'));
    if (!m) return null;
    const pair = [m[1], m[2]].map((p, i, all) => (all.every(v => /^\d{1,2} ?"?$/.test(v)) ? p.replace('"', "'") : p)), bare = pair.map(p => /^[\d.]+$/.test(p.trim())), n = pair.map(parseFloat);
    let unit = m[3] && m[3].toLowerCase();
    if (!unit && bare[0] !== bare[1]) { const u = pair[bare[0] ? 1 : 0]; unit = /'|f/i.test(u) ? 'ft' : /mm/i.test(u) ? 'mm' : /cm/i.test(u) ? 'cm' : /m/i.test(u) ? 'm' : null; }
    if (!unit && bare[0] && plan && Math.max(...n) < 60) unit = plan;
    // Bare numbers: 3500 x 3100 mm, 350 x 310 cm, 3.5 x 3.1 m, 12 x 10 ft
    if (!unit && bare[0]) unit = Math.max(...n) >= 1000 ? 'mm' : Math.min(...n) >= 100 ? 'cm' : Math.max(...n) > 7.5 && pair.every(p => !/\.\d\d/.test(p)) ? 'ft' : 'm';
    const out = pair.map((p, i) => lengthOf(p, bare[i] ? unit : undefined));
    return out.every(v => v >= ROOM_SIZE[0] && v <= ROOM_SIZE[1]) ? out.map(v => +v.toFixed(4)) : null;
  }

  // 17.6 x 11 on a plan in feet means 17 feet 6 inches more often than 17.6 feet. Both are given; the drawing decides
  function sizesOf(text, plan) {
    const size = parseSize(text, plan), m = /^\D*(\d{1,2})(?:\.(\d{1,2}))? ?(?:x|×|\*|by|in ?to) ?(\d{1,2})(?:\.(\d{1,2}))?\W*$/i.exec(tidyText(text));
    if (!size || !m || !(m[2] || m[4]) || [m[2], m[4]].some(v => +(v || 0) > 11) || Math.abs(size[0] - parseFloat(`${m[1]}.${m[2] || 0}`) * FOOT) > 0.01) return size ? [size] : [];
    return [[m[1], m[2]], [m[3], m[4]]].map(([f, i]) => +((+f + (i || 0) / 12) * FOOT).toFixed(4)).reduce((inches, v, i, all) => (i ? [all, size] : null), null);
  }

  // Order matters: "bed and bath" is a bath only when nothing says bedroom
  const TYPES = [
    ['bedroom', /\bbed ?(?:room)?s?\b|\bm\.? ?bed|\bbed ?rm\b|guest|\bkids?\b|children|\bmaster\b/], ['bath', /\bbath|toilet|\bw\.? ?c\b|wash ?room|lavatory|powder|shower|\btoi\b/],
    ['kitchen', /kitchen|kitchn|pantry|\bkit\b/], ['office', /study|office|work ?room|library|cabin/], ['living', /living|hall|lounge|drawing|dining|family|sitting|\blobby\b/]
  ];
  const OTHER = /balcony|\bwash\b|utility|passage|corridor|foyer|entr(?:y|ance)|store|pooja|puja|prayer|terrace|verandah?|sit ?-?out|deck|dress|closet|wardrobe|garage|parking|porch|stair|\blift\b|duct|shaft|\bo\.?t\.?s\b|\broom\b|laundry|court|lawn|garden/;
  const NOT_NAME = /\bplan\b|scale|drawing (?:no|title)|sheet|\bdate\b|project|north|all (?:dim|size)|sq\.? ?(?:ft|m)|area|elevation|section|legend|schedule/;
  function roomType(name) {
    const s = tidyText(name).toLowerCase(), hit = TYPES.find(([, re]) => re.test(s));
    return hit ? hit[0] : 'custom';
  }
  const known = name => { const s = name.toLowerCase(); return !NOT_NAME.test(s) && (roomType(s) !== 'custom' || OTHER.test(s)); };

  // PDF text comes in pieces: join what stands on one line, sideways text too
  function textLines(texts) {
    const list = [];
    texts.forEach(t => {
      const s = tidyText(t.s);
      if (!s) return;
      const up = t.h > t.w * 1.4 && s.length > 2; // written up the page
      list.push(up ? { s, up, at: -t.y, line: t.x, len: t.h, high: t.w } : { s, up, at: t.x, line: t.y, len: t.w, high: t.h });
    });
    // A single short letter does not show which way it runs: it follows its neighbours only when level with them
    list.sort((a, b) => a.up - b.up || a.at - b.at);
    const out = [];
    list.forEach(t => {
      const on = out.find(o => {
        const h = Math.min(o.high, t.high), gap = t.at - t.len / 2 - (o.at + o.len / 2);
        return o.up === t.up && Math.abs(o.line - t.line) < h * 0.4 && near(o.high, t.high, 0.4) && gap < h * 0.75 && gap > -h * 0.6 && !(parseSize(o.s) && /^\d/.test(t.s));
      });
      if (!on) { out.push({ ...t }); return; }
      const a = Math.min(on.at - on.len / 2, t.at - t.len / 2), b = Math.max(on.at + on.len / 2, t.at + t.len / 2), gap = t.at - t.len / 2 - (on.at + on.len / 2);
      on.s = tidyText(on.s + (gap > on.high * 0.12 ? ' ' : '') + t.s);
      on.at = (a + b) / 2; on.len = b - a; on.high = Math.max(on.high, t.high);
    });
    return out;
  }

  // Names with the size printed under, beside or after them
  function findLabels(lines) {
    const below = (a, b) => { const d = b.line - a.line, h = Math.max(a.high, b.high); return a.up === b.up && d > h * 0.4 && d < h * 2.4 && shared(a.at - a.len / 2, a.at + a.len / 2, b.at - b.len / 2, b.at + b.len / 2) > Math.min(a.len, b.len) * 0.4 ? d : Infinity; };
    const inFeet = lines.some(l => /\d ?(?:'|ft\b|feet)/i.test(tidyText(l.s)) && (parseSize(l.s) || parseLength(l.s))), plan = inFeet ? 'ft' : undefined;
    const rows = lines.map(l => {
      const [size, other] = sizesOf(l.s, plan), name = tidyText((size ? l.s.replace(SIZE, ' ') : l.s).replace(/[()[\]:;=*"]/g, ' ')).replace(/^[-,. ]+|[-,. ]+$/g, '');
      return { ...l, size, or: other, name: /[a-z]{2}|w\.?c/i.test(name) && !/\d{3}|^(?:mm|cm|ft|sq)\b/i.test(name) ? name : '' };
    });
    const used = new Set(), out = [];
    const nearest = (row, ok) => rows.filter(r => r !== row && !used.has(r) && ok(r) && below(r, row) < Infinity).sort((a, b) => below(a, row) - below(b, row))[0];
    const add = (parts, size, or) => {
      const name = tidyText(parts.map(p => p.name).join(' ')).slice(0, 40), all = [...parts], at = sum(all, p => p.at) / all.length, line = sum(all, p => p.line) / all.length;
      all.forEach(p => used.add(p));
      out.push({ name, x: all[0].up ? line : at, y: all[0].up ? -at : line, size: size ? [...size] : null, ...(or ? { or } : {}) });
    };
    rows.filter(r => r.size).forEach(r => {
      if (r.name) { add([r], r.size, r.or); return; }
      const a = nearest(r, o => o.name && !o.size && !NOT_NAME.test(o.name.toLowerCase()));
      if (!a) return;
      used.add(r);
      const b = nearest(a, o => o.name && !o.size && near(o.high, a.high, 0.2) && !NOT_NAME.test(o.name.toLowerCase())); // MASTER / BEDROOM
      add(b ? [b, a] : [a], r.size, r.or);
    });
    rows.filter(r => r.name && !r.size && !used.has(r) && known(r.name)).forEach(r => { if (!used.has(r)) add([r], null); });
    // A size with no room, such as 25' X 45' in the title: most likely the plot
    const plot = rows.filter(r => r.size && !used.has(r) && Math.min(...r.size) > 4).sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1])[0];
    return Object.assign(out.slice(0, 60), { plot: plot ? plot.size : null });
  }

  // ----------------------------------------------------------------- picture
  // Three colour planes at most WORK pixels long; small pictures are doubled so thin walls survive
  function shrink({ width: W, height: H, data }) {
    const big = Math.max(W, H), k = big > WORK ? WORK / big : big < 700 ? 2 : 1, w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), n = w * h;
    const c = [new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)];
    const over = (p, q) => { const a = data[q + 3] / 255; for (let i = 0; i < 3; i++) c[i][p] = data[q + i] * a + 255 * (1 - a); }; // clear areas are paper
    if (k >= 1) for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) over(p, (Math.min(H - 1, (y / k) | 0) * W + Math.min(W - 1, (x / k) | 0)) * 4);
    else {
      for (let y = 0, p = 0; y < h; y++) {
        const y0 = Math.floor(y / k), y1 = Math.min(H, Math.max(y0 + 1, Math.floor((y + 1) / k)));
        for (let x = 0; x < w; x++, p++) {
          const x0 = Math.floor(x / k), x1 = Math.min(W, Math.max(x0 + 1, Math.floor((x + 1) / k)));
          let r = 0, g = 0, b = 0, m = 0;
          for (let yy = y0; yy < y1; yy++) for (let xx = x0, q = (yy * W + x0) * 4; xx < x1; xx++, q += 4) { const a = data[q + 3] / 255, e = 255 * (1 - a); r += data[q] * a + e; g += data[q + 1] * a + e; b += data[q + 2] * a + e; m++; }
          c[0][p] = r / m; c[1][p] = g / m; c[2][p] = b / m;
        }
      }
    }
    return { w, h, k, c };
  }
  const brightness = ({ w, h, c: [r, g, b] }) => { const L = new Uint8Array(w * h); for (let i = 0; i < L.length; i++) L[i] = (r[i] * 77 + g[i] * 150 + b[i] * 29) >> 8; return L; };

  // Typical jump between neighbours on what should be flat paper
  function noiseOf({ w, h }, L) {
    const jumps = [];
    for (let i = 1, step = Math.max(1, (w * h / 40000) | 0); i < w * h - 1; i += step) jumps.push(Math.abs(2 * L[i] - L[i - 1] - L[i + 1]));
    return median(jumps) / 1.65;
  }
  function soften(img) {
    const { w, h } = img;
    img.c = img.c.map(src => {
      const mid = new Uint8Array(w * h), out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; mid[i] = (src[x ? i - 1 : i] + 2 * src[i] + src[x < w - 1 ? i + 1 : i] + 2) >> 2; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; out[i] = (mid[y ? i - w : i] + 2 * mid[i] + mid[y < h - 1 ? i + w : i] + 2) >> 2; }
      return out;
    });
  }

  // The light colour most of the paper has, and a level half way down to the darkest ink
  function levels(L) {
    const hist = new Float64Array(256);
    for (let i = 0; i < L.length; i++) hist[L[i]]++;
    let paper = 255, best = -1, dark = 0, seen = 0;
    for (let v = 100; v < 256; v++) { const n = hist[v] + (hist[v - 1] + (hist[v + 1] || 0)) / 2; if (n > best) { best = n; paper = v; } }
    for (let v = 0; v < 256; v++) { seen += hist[v]; if (seen > L.length * 0.004) { dark = v; break; } }
    return { paper, dark, mid: (paper + dark) / 2 };
  }

  // How far a scan is turned: straight walls make the sharpest shadow on the two edges
  function skewOf({ w, h }, L, mid) {
    const pts = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (L[i] < mid && (L[i - 1] >= mid || L[i + 1] >= mid || L[i - w] >= mid || L[i + w] >= mid)) pts.push(x - w / 2, y - h / 2); }
    const n = pts.length / 2, step = Math.max(1, Math.ceil(n / 25000));
    if (n < 200) return 0;
    const R = Math.ceil(Math.hypot(w, h) / 2) + 2, across = new Float64Array(2 * R + 1), down = new Float64Array(2 * R + 1);
    const sharp = deg => {
      const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
      across.fill(0); down.fill(0);
      for (let i = 0; i < n; i += step) { const x = pts[2 * i], y = pts[2 * i + 1]; across[Math.round(x * c - y * s) + R]++; down[Math.round(x * s + y * c) + R]++; }
      let v = 0;
      for (let i = 0; i <= 2 * R; i++) v += across[i] * across[i] + down[i] * down[i];
      return v;
    };
    const flat = sharp(0);
    let best = 0, top = flat;
    const look = (from, to, by) => { for (let d = from; d <= to + 1e-9; d += by) { const v = sharp(d); if (v > top) { top = v; best = d; } } };
    look(-3, 3, 0.15); look(best - 0.12, best + 0.12, 0.03);
    return Math.abs(best) >= 0.12 && top > flat * 1.08 ? +best.toFixed(2) : 0;
  }
  // Turns the picture clockwise by deg about its middle; the sheet grows so no corner is lost
  function turnedSize(w, h, deg) { const c = Math.abs(Math.cos(deg * Math.PI / 180)), s = Math.abs(Math.sin(deg * Math.PI / 180)); return [w * c + h * s, w * s + h * c]; }
  function turn(img, deg) {
    const { w, h } = img, [W, H] = turnedSize(w, h, deg).map(Math.ceil), c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), paper = levels(brightness(img)).paper;
    img.c = img.c.map(src => {
      const out = new Uint8Array(W * H).fill(paper);
      for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p++) {
        const dx = x - W / 2, dy = y - H / 2, u = dx * c + dy * s + w / 2, v = dy * c - dx * s + h / 2, a = Math.floor(u), b = Math.floor(v);
        if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) continue;
        const fu = u - a, fv = v - b, i = b * w + a;
        out[p] = (src[i] * (1 - fu) + src[i + 1] * fu) * (1 - fv) + (src[i + w] * (1 - fu) + src[i + w + 1] * fu) * fv;
      }
      return out;
    });
    img.w = W; img.h = H;
  }

  // ------------------------------------------------------------------- walls
  // Length of the run each marked pixel is in, along the rows
  function runs(mask, w, h) {
    const out = new Uint16Array(w * h);
    for (let y = 0; y < h; y++) for (let i = y * w, end = i + w; i < end;) {
      if (!mask[i]) { i++; continue; }
      let j = i + 1;
      while (j < end && mask[j]) j++;
      out.fill(j - i, i, j);
      i = j;
    }
    return out;
  }
  function flip(src, w, h) { // rows become columns
    const out = new src.constructor(w * h);
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) out[x * h + y] = src[i];
    return out;
  }
  const bothRuns = (mask, w, h) => [runs(mask, w, h), flip(runs(flip(mask, w, h), h, w), h, w)];

  function maskOf({ w, h, c: [r, g, b] }, col, tol) {
    const out = new Uint8Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = Math.abs(r[i] - col[0]) <= tol && Math.abs(g[i] - col[1]) <= tol && Math.abs(b[i] - col[2]) <= tol ? 1 : 0;
    return out;
  }
  // Shaded edges of a wall are darker than its middle: take in dark pixels a few steps away,
  // starting from places at least 3 x 3 big so that thin lines do not grow
  function growDark(img, mask, col, tol) {
    const { w, h, c: [r, g, b] } = img, dark = i => r[i] <= col[0] + tol && g[i] <= col[1] + tol && b[i] <= col[2] + tol;
    let edge = [];
    for (let i = 0; i < mask.length; i++) { const x = i % w; if (mask[i] && x && x < w - 1 && i >= w && i < mask.length - w && mask[i - 1] && mask[i + 1] && mask[i - w] && mask[i + w] && mask[i - w - 1] && mask[i - w + 1] && mask[i + w - 1] && mask[i + w + 1]) edge.push(i); }
    for (let n = Math.max(4, Math.round(Math.max(w, h) * 0.005)); n > 0; n--) {
      const next = [];
      for (const i of edge) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < mask.length && !mask[j] && dark(j)) { mask[j] = 1; next.push(j); } }
      edge = next;
    }
    return mask;
  }
  // Metres of long thin strips of one colour, and how thick they are
  function strips(mask, w, h, least = 3) {
    const [H, V] = bothRuns(mask, w, h), side = Math.max(w, h), hist = new Float64Array(Math.ceil(side * 0.045) + 2);
    let length = 0;
    for (let i = 0; i < H.length; i++) {
      if (!mask[i]) continue;
      const t = Math.min(H[i], V[i]), l = Math.max(H[i], V[i]);
      if (t >= least && t < hist.length && l >= 4.5 * t && l >= side * 0.025) { hist[t] += 1 / t; length += 1 / t; }
    }
    return { length, hist };
  }

  // Walls are filled with one flat colour. Furniture is often dark as well, so the
  // colour that makes the longest thin strips wins, not the one with the most ink.
  function wallColour(img, L, paper, noise) {
    const { w, h, c } = img, s = Math.max(w, h) > 900 ? 2 : 1, W = (w / s) | 0, H = (h / s) | 0, n = W * H;
    const small = { w: W, h: H, c: c.map(src => { const o = new Uint8Array(n); for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p++) o[p] = src[y * s * w + x * s]; return o; }) };
    const bins = new Float64Array(4096 * 4), [cr, cg, cb] = small.c, flat = 10 + noise * 3;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, q = y * s * w + x * s, v = L[q];
      if (v > paper - 30 || (Math.abs(v - L[q + s]) > flat && Math.abs(v - L[q - s]) > flat) || (Math.abs(v - L[q + s * w]) > flat && Math.abs(v - L[q - s * w]) > flat)) continue;
      const at = ((cr[i] >> 4) * 256 + (cg[i] >> 4) * 16 + (cb[i] >> 4)) * 4;
      bins[at]++; bins[at + 1] += cr[i]; bins[at + 2] += cg[i]; bins[at + 3] += cb[i];
    }
    const seeds = [];
    Array.from({ length: 4096 }, (_, i) => bins.subarray(i * 4, i * 4 + 4)).filter(b => b[0]).sort((a, b) => b[0] - a[0]).slice(0, 40).forEach(b => {
      const col = [1, 2, 3].map(k => b[k] / b[0]);
      if (seeds.length < 12 && !seeds.some(o => o.every((v, k) => Math.abs(v - col[k]) < 9))) seeds.push(col);
    });
    let best = null;
    seeds.forEach(col => {
      const mask = maskOf(small, col, 14 + noise * 2), found = strips(mask, W, H, s === 2 ? 2 : 3), lum = (col[0] * 77 + col[1] * 150 + col[2] * 29) / 256, clear = paper - lum;
      const score = found.length * clear / (clear + 80);
      if (!best || score > best.score) best = { score, col, mask };
    });
    if (!best || best.score * s < Math.max(w, h) * 0.2) return null;
    // The exact shade, and how much it varies, from the strips themselves
    const [A, B] = bothRuns(best.mask, W, H), px = [[], [], []];
    for (let i = 0; i < n; i++) if (best.mask[i] && Math.max(A[i], B[i]) > 5 * Math.min(A[i], B[i]) && Math.min(A[i], B[i]) > 2) small.c.forEach((o, k) => px[k].push(o[i]));
    if (px[0].length < 50) return { col: best.col, tol: 14 + noise * 2 };
    const col = px.map(median), off = px[0].map((v, i) => Math.max(...px.map((p, k) => Math.abs(p[i] - col[k])))).sort((a, b) => a - b);
    return { col, tol: lim(off[(off.length * 0.85) | 0] * 1.5 + 4, 8, 16) + noise * 2 };
  }

  // Straight pieces lying along the rows of a mask: { c0, c1, a0, a1 }
  function piecesIn(mask, w, h, least) {
    const R = runs(mask, w, h), done = [];
    let open = [];
    for (let x = 0; x <= w; x++) {
      const next = [];
      for (let y = 0; x < w && y < h; y++) {
        if (R[y * w + x] < least) continue;
        const from = y;
        while (y < h && R[y * w + x] >= least) y++;
        const t = y - from, tol = 1.5 + t * 0.1, i = open.findIndex(p => Math.abs(p.c0 - from) <= tol && Math.abs(p.c1 - y) <= tol);
        if (i >= 0) { const p = open.splice(i, 1)[0]; p.a1 = x + 1; next.push(p); } else next.push({ c0: from, c1: y, a0: x, a1: x + 1 });
      }
      done.push(...open);
      open = next;
    }
    return done.filter(p => p.a1 - p.a0 >= 3);
  }
  const boxOf = o => (o.v ? [o.c0, o.a0, o.c1, o.a1] : [o.a0, o.c0, o.a1, o.c1]);
  const frame = ([x0, y0, x1, y1], v) => (v ? { v, c0: x0, c1: x1, a0: y0, a1: y1 } : { v, c0: y0, c1: y1, a0: x0, a1: x1 });
  const thick = o => o.c1 - o.c0, long = o => o.a1 - o.a0;
  const touch = (a, b, e = 2) => { const p = boxOf(a), q = boxOf(b); return shared(p[0], p[2], q[0], q[2]) >= -e && shared(p[1], p[3], q[1], q[3]) >= -e; };

  // Pieces in one line become one wall
  function joinLine(walls, gap, tol) {
    walls.sort((a, b) => a.a0 - b.a0);
    for (let i = 0; i < walls.length; i++) for (let j = i + 1; j < walls.length; j++) {
      const p = walls[i], q = walls[j];
      if (p.v !== q.v || q.a0 - p.a1 > gap || q.a0 < p.a0 || Math.max(Math.abs(p.c0 - q.c0), Math.abs(p.c1 - q.c1)) > Math.max(tol, 0.3 * Math.min(thick(p), thick(q)))) continue;
      const n = long(p), m = long(q);
      p.c0 = (p.c0 * n + q.c0 * m) / (n + m); p.c1 = (p.c1 * n + q.c1 * m) / (n + m); p.a1 = Math.max(p.a1, q.a1);
      walls.splice(j, 1); j = i;
    }
    return walls;
  }

  function solidWalls(mask, w, h, shade) {
    const { hist, length } = strips(mask, w, h), near12 = t => { let n = 0; for (let i = Math.floor(t * 0.88); i <= Math.ceil(t * 1.12) && i < hist.length; i++) n += hist[i]; return n; };
    let tOut = 0, tIn = 0;
    for (let t = 3; t < hist.length; t++) if (near12(t) >= length * 0.1 && hist[t] >= length * 0.02) { tOut = t; tIn = tIn || t; }
    if (!tOut) return null;
    const least = Math.max(1.4 * tOut, 12), walls = [];
    [false, true].forEach(v => {
      const [m, W, H] = v ? [flip(mask, w, h), h, w] : [mask, w, h], all = piecesIn(m, W, H, least), ok = p => thick(p) <= tOut * 1.35 && thick(p) >= Math.max(3, tIn * 0.6);
      const good = all.filter(ok);
      // Where something dark stands against the wall the strip is too thick: the wall goes straight on
      all.filter(p => thick(p) > tOut * 1.35).forEach(p => {
        const beside = good.filter(q => q.c0 >= p.c0 - 3 && q.c1 <= p.c1 + 3 && (Math.abs(q.a1 - p.a0) < 5 || Math.abs(q.a0 - p.a1) < 5)).sort((a, b) => long(b) - long(a))[0];
        if (beside) good.push({ ...p, c0: beside.c0, c1: beside.c1 });
      });
      walls.push(...joinLine(good.map(p => ({ ...p, v })), 6, Math.max(2.5, tIn * 0.25)).filter(p => long(p) >= thick(p) * 1.2));
    });
    // Short stumps beside doors: solid leftovers that touch a wall or stand in line with one
    const without = more => { const left = Uint8Array.from(mask); walls.forEach(o => { const [x0, y0, x1, y1] = boxOf({ ...o, a0: o.a0 - more, a1: o.a1 + more }); for (let y = Math.max(0, Math.floor(y0) - 1); y < Math.min(h, y1 + 1); y++) left.fill(0, y * w + Math.max(0, Math.floor(x0) - 1), y * w + Math.min(w, Math.ceil(x1) + 1)); }); return blobs(left, w, h, tIn * tIn * 0.5); };
    // Two stumps on both sides of a wall end can hang together by a hair: then once more, with the wall a little longer
    const full = b => b.n >= (b.x1 - b.x0) * (b.y1 - b.y0) * 0.82, first = without(0), torn = first.filter(b => !full(b)), again = torn.length ? without(3).filter(b => torn.some(o => b.x0 >= o.x0 && b.x1 <= o.x1 && b.y0 >= o.y0 && b.y1 <= o.y1)) : [];
    [...first.filter(full), ...again].forEach(b => {
      const bw = b.x1 - b.x0, bh = b.y1 - b.y0, v = bh > bw, t = Math.min(bw, bh);
      if (b.n < bw * bh * 0.82 || t < Math.max(3, tIn * 0.6) || t > tOut * 1.35 || Math.max(bw, bh) > least * 1.3) return;
      const o = { ...frame([b.x0, b.y0, b.x1, b.y1], v), stump: true }, by = walls.find(u => !u.stump && touch(u, o, 3));
      // A square one goes on in line with the wall at whose end it stands, and square to one whose side it stands at
      const side = by && ((f = frame([b.x0, b.y0, b.x1, b.y1], by.v)) => shared(f.a0, f.a1, by.a0, by.a1) > (f.a1 - f.a0) * 0.6)();
      if (by && (side ? by.v === v : by.v !== v) && Math.max(bw, bh) < t * 1.4) o.v = !v, Object.assign(o, frame([b.x0, b.y0, b.x1, b.y1], !v));
      walls.push(o); // one that no opening needs is dropped later
    });
    // Out to the true edge: soft edges and dark outlines belong to the wall
    walls.forEach(o => [['c0', -1], ['c1', 1], ['a0', -1], ['a1', 1]].forEach(([k, s]) => {
      let step = 0;
      const start = o[k], along = k[0] === 'c';
      for (; step < 4; step++) {
        const at = Math.round(start) + (s > 0 ? step : -step - 1), from = Math.round(along ? o.a0 : o.c0), to = Math.round(along ? o.a1 : o.c1);
        let n = 0, on = 0;
        for (let i = from; i < to; i++) { const x = along === o.v ? at : i, y = along === o.v ? i : at; if (x < 0 || y < 0 || x >= w || y >= h) continue; n++; if (shade.L[y * w + x] < shade.mid) on++; }
        if (!n || on < n * 0.7) break;
      }
      if (step < 4) o[k] = Math.round(start) + s * step; else o[k] = Math.round(start) + s;
    }));
    // A darker or lighter end of the same wall: go on as long as the full width is dark, if that is not far
    walls.forEach(o => [['a0', -1], ['a1', 1]].forEach(([k, s]) => {
      let step = 0;
      for (; step <= tOut * 2; step++) {
        const a = Math.round(o[k]) + (s > 0 ? step : -step - 1), from = Math.round(o.c0) + 1, to = Math.round(o.c1) - 1;
        let on = 0;
        for (let c = from; c < to; c++) { const x = o.v ? c : a, y = o.v ? a : c; if (x >= 0 && y >= 0 && x < w && y < h && shade.L[y * w + x] < shade.mid * 0.6 + shade.dark * 0.4) on++; }
        if (on < (to - from) * 0.9) break;
      }
      if (step <= tOut * 2) o[k] = Math.round(o[k]) + s * step;
    }));
    return { walls, tIn, tOut, filled: true };
  }

  // Walls that run at an angle. They cannot be built, but the user has to hear of them.
  // From points in the wall colour the longest straight way is measured in all directions:
  // in a slanted wall it is much longer than the ways across, down and square to it.
  function slantedWalls(mask, w, h, tIn, tOut) {
    const most = Math.hypot(w, h), least = Math.max(4 * tOut, 0.03 * Math.max(w, h)), dirs = Array.from({ length: 60 }, (_, i) => [Math.cos(i * Math.PI / 60), Math.sin(i * Math.PI / 60)]), found = [], out = [];
    const way = (x, y, dx, dy) => { let n = 0; while (n < most) { const i = Math.round(x + dx * (n + 1)), j = Math.round(y + dy * (n + 1)); if (i < 0 || j < 0 || i >= w || j >= h || !mask[j * w + i]) break; n++; } return n; };
    const both = (x, y, [dx, dy]) => way(x, y, dx, dy) + way(x, y, -dx, -dy) + 1, step = Math.max(2, Math.floor(tIn / 2));
    for (let y = step; y < h; y += step) for (let x = step; x < w; x += step) {
      if (!mask[y * w + x] || found.length > 6000) continue;
      const flat = Math.max(both(x, y, dirs[0]), both(x, y, dirs[30]));
      if (flat > most / 4) continue;
      let long = 0, at = 0;
      for (let i = 0; i < 60; i++) { const n = both(x, y, dirs[i]); if (n > long) { long = n; at = i; } }
      if (at % 30 < 4 || at % 30 > 26) continue; // under 12 degrees a thick straight wall looks the same
      if (long < least || long < flat * 1.6) continue;
      const [dx, dy] = dirs[at], thickness = both(x, y, [-dy, dx]);
      if (thickness < tIn * 0.6 || thickness > tOut * 1.7 || long < thickness * 3) continue;
      const a = way(x, y, dx, dy), b = way(x, y, -dx, -dy);
      found.push({ long, p: [x, y], l: [x - dx * b, y - dy * b, x + dx * a, y + dy * a] });
    }
    found.sort((a, b) => b.long - a.long);
    for (const f of found) {
      if (out.length >= MOST.slanted) break;
      const hit = out.find(({ l: [x0, y0, x1, y1], long }) => { const ux = (x1 - x0) / long, uy = (y1 - y0) / long, a = (f.p[0] - x0) * ux + (f.p[1] - y0) * uy, c = Math.abs((f.p[0] - x0) * uy - (f.p[1] - y0) * ux); return c < 1.6 * tOut && a > -2 * tOut && a < long + 2 * tOut; });
      if (hit) hit.n++; else out.push({ ...f, n: 1 });
    }
    return out.filter(o => o.n * step * step > o.long * tIn * 0.3).map(o => o.l); // a line of points, not one lucky spot
  }

  // Connected areas of a mask, bigger than least pixels
  function blobs(mask, w, h, least) {
    const m = Uint8Array.from(mask), out = [], stack = [];
    for (let s = 0; s < m.length; s++) {
      if (!m[s]) continue;
      const b = { x0: w, y0: h, x1: 0, y1: 0, n: 0 };
      stack.push(s); m[s] = 0;
      while (stack.length) {
        const i = stack.pop(), x = i % w, y = (i / w) | 0;
        b.n++; if (x < b.x0) b.x0 = x; if (y < b.y0) b.y0 = y; if (x >= b.x1) b.x1 = x + 1; if (y >= b.y1) b.y1 = y + 1;
        if (x && m[i - 1]) { m[i - 1] = 0; stack.push(i - 1); } if (x < w - 1 && m[i + 1]) { m[i + 1] = 0; stack.push(i + 1); }
        if (y && m[i - w]) { m[i - w] = 0; stack.push(i - w); } if (y < h - 1 && m[i + w]) { m[i + w] = 0; stack.push(i + w); }
      }
      if (b.n >= least) out.push(b);
    }
    return out;
  }

  // Walls drawn as two lines, empty or hatched: pairs of long lines at the distance most pairs have
  function lineWalls({ w, h }, shade) {
    const ink = new Uint8Array(w * h), side = Math.max(w, h), least = Math.max(10, side * 0.02), walls = [], pairs = [];
    const level = Math.min(shade.paper - 40, shade.mid + (shade.paper - shade.mid) * 0.35);
    for (let i = 0; i < ink.length; i++) ink[i] = shade.L[i] < level ? 1 : 0;
    const lines = [false, true].map(v => {
      const [m, W, H] = v ? [flip(ink, w, h), h, w] : [ink, w, h];
      return joinLine(piecesIn(m, W, H, least).filter(p => thick(p) <= Math.max(6, side * 0.005) && long(p) >= least * 0.6).map(p => ({ ...p, v })), 4, 2).filter(p => long(p) >= least).sort((a, b) => a.c0 - b.c0).slice(0, 1500);
    });
    const hist = new Float64Array(Math.ceil(side * 0.045) + 2);
    lines.forEach(list => list.forEach((p, i) => {
      for (let j = i + 1; j < list.length; j++) {
        const q = list[j], d = q.c1 - p.c0, a0 = Math.max(p.a0, q.a0), a1 = Math.min(p.a1, q.a1);
        if (d >= hist.length - 1) break;
        if (d < 5 || a1 - a0 < Math.max(least * 0.7, d)) continue;
        let free = [[a0, a1]]; // where another line runs between the two, that is a window or two walls, not one wall
        list.slice(i + 1, j).filter(o => o.c0 > p.c1 && o.c1 < q.c0 && shared(o.a0, o.a1, a0, a1) > 0).forEach(o => { free = free.flatMap(([s, e]) => (o.a1 <= s || o.a0 >= e ? [[s, e]] : [[s, o.a0], [o.a1, e]])); });
        // Three lines the same distance apart are a window too
        const third = (s, e) => list.some(o => o !== p && o !== q && (Math.abs(o.c0 - q.c0 - (q.c0 - p.c0)) <= 2 || Math.abs(p.c0 - o.c0 - (q.c0 - p.c0)) <= 2) && shared(o.a0, o.a1, s, e) > (e - s) * 0.8);
        free.filter(([s, e]) => e - s >= Math.max(least * 0.7, d) && !third(s, e)).forEach(([s, e]) => { pairs.push({ v: p.v, c0: p.c0, c1: q.c1, a0: s, a1: e, p, q }); hist[Math.round(d)] += e - s; });
      }
    }));
    const wide = d => (hist[d - 1] || 0) + hist[d] + (hist[d + 1] || 0), all = hist.reduce((a, b) => a + b, 0);
    const sizes = [];
    for (let d = 5; d < hist.length; d++) if (hist[d] && wide(d) >= all * 0.12 && wide(d) >= wide(d - 1) && wide(d) >= wide(d + 1)) sizes.push(d);
    if (!sizes.length || all < side) return null;
    pairs.forEach(o => {
      const d = thick(o);
      if (!sizes.some(s => Math.abs(s - d) <= 1.6)) return;
      // At a corner only the outer line goes on, at a T only the far one: fill up to there
      const ends = [Math.min(o.p.a0, o.q.a0), Math.max(o.p.a1, o.q.a1)], most = 1.5 * Math.max(...sizes);
      const wall = { v: o.v, c0: o.c0, c1: o.c1, a0: o.a0 - ends[0] <= most ? ends[0] : o.a0, a1: ends[1] - o.a1 <= most ? ends[1] : o.a1 };
      const far = [o.p, o.q].find(l => l.a0 < o.a0 - most), far2 = [o.p, o.q].find(l => l.a1 > o.a1 + most); // the line passes a joint
      if (far) { const next = pairs.find(q => q !== o && q.v === o.v && (q.p === far || q.q === far) && Math.abs(thick(q) - d) < 2 && o.a0 - q.a1 > 0 && o.a0 - q.a1 <= most); if (next) wall.a0 = next.a1; }
      if (far2 && !far) wall.a1 = o.a1;
      walls.push(wall);
    });
    joinLine(walls, 3, 2.5);
    const kept = walls.filter((o, i) => long(o) >= thick(o) && !walls.some((q, j) => j !== i && inside(boxOf(o), boxOf(q)) && (j < i || !inside(boxOf(q), boxOf(o)))));
    return { walls: kept, tIn: Math.min(...sizes), tOut: Math.max(...sizes) };
  }
  const inside = (a, b, e = 2) => a[0] >= b[0] - e && a[1] >= b[1] - e && a[2] <= b[2] + e && a[3] <= b[3] + e;

  // Clean joints: ends that stop just short reach their wall, ends inside a wall stop at its face
  function tidyJoints(walls, snap) {
    walls = walls.filter((o, i) => !walls.some((q, j) => j !== i && inside(boxOf(o), boxOf(q)) && (j < i || !inside(boxOf(q), boxOf(o)))));
    // A strip lying against the side of a longer wall is something standing there
    walls = walls.filter(o => !walls.some(q => q !== o && q.v === o.v && long(q) > long(o) * 1.3 && thick(q) >= thick(o) * 0.8 && shared(o.a0, o.a1, q.a0, q.a1) > long(o) * 0.7 && shared(o.c0, o.c1, q.c0, q.c1) >= -3));
    const cross = (o, q) => frame(boxOf(q), o.v);
    walls.forEach(o => walls.forEach(q => {
      if (o === q) return;
      const f = cross(o, q);
      if (shared(o.c0, o.c1, f.c0, f.c1) < Math.min(thick(o), f.c1 - f.c0) * 0.4) {
        // Two ends that meet only at a corner point: this one takes the corner
        if (q.v !== o.v && shared(o.c0, o.c1, f.c0, f.c1) >= -snap) {
          const end = Math.abs(f.c0 - o.c1) <= snap || Math.abs(f.c1 - o.c0) <= snap;
          if (end && Math.abs(f.a0 - o.a1) <= snap) o.a1 = f.a1; else if (end && Math.abs(f.a1 - o.a0) <= snap) o.a0 = f.a0;
        }
        return;
      }
      if (f.a0 > o.a1 && f.a0 - o.a1 <= snap) o.a1 = f.a0;
      if (f.a1 < o.a0 && o.a0 - f.a1 <= snap) o.a0 = f.a1;
    }));
    walls.forEach(o => walls.forEach(q => {
      if (o === q || o.v === q.v) return;
      const f = cross(o, q), g = cross(q, o);
      if (shared(o.a0, o.a1, f.a0, f.a1) <= 0 || shared(o.c0, o.c1, f.c0, f.c1) <= 0) return;
      const endIn = o.a1 <= f.a1 + 1 ? 1 : o.a0 >= f.a0 - 1 ? 0 : -1, qThrough = q.a0 < g.a0 - 1 && q.a1 > g.a1 + 1;
      if (endIn < 0 || (!qThrough && o.v === false)) return; // at a corner the wall along the page keeps the corner
      if (endIn) o.a1 = f.a0; else o.a0 = f.a1;
    }));
    return walls.filter(o => long(o) > 2);
  }

  // ---------------------------------------------------------------- openings
  // Reads the picture in a wall's own direction
  const reader = ({ w, h }, L) => (v, a, c) => { const x = Math.round(v ? c : a), y = Math.round(v ? a : c); return x < 0 || y < 0 || x >= w || y >= h ? 255 : L[y * w + x]; };

  // The first wall straight ahead of an end of o. dir 1 looks towards larger a
  function ahead(o, dir, walls, from = dir > 0 ? o.a1 : o.a0) {
    let best = null;
    if (walls.some(q => q !== o && q.v === o.v && q.a0 < from - 2 && q.a1 > from + 2 && shared(o.c0, o.c1, q.c0, q.c1) > thick(o) * 0.4)) return null; // another wall already goes on from here
    walls.forEach(q => {
      if (q === o) return;
      const f = frame(boxOf(q), o.v), d = dir > 0 ? f.a0 - from : from - f.a1;
      if (d < -2 || shared(o.c0, o.c1, f.c0, f.c1) < Math.min(thick(o), f.c1 - f.c0) * 0.4) return;
      if (!best || d < best.d) best = { d: Math.max(0, d), wall: q, f };
    });
    return best;
  }

  // Lines running along a gap: how many edges cross each short stretch of it
  function edgesAlong(px, g, thr, bin) {
    const c0 = Math.round(g.c0) - 3, n = Math.round(g.c1) + 3 - c0, out = [];
    for (let a = g.a0; a < g.a1 - bin * 0.4; a += bin) {
      const to = Math.min(g.a1, a + bin), m = Math.max(1, Math.floor(to - a));
      let last = 0, groups = 0;
      for (let i = 0; i < n; i++) {
        let up = 0, down = 0;
        for (let k = 0; k < m; k++) { const d = px(g.v, a + k, c0 + i + 1) - px(g.v, a + k, c0 + i - 1); if (d > thr) up++; else if (d < -thr) down++; }
        const s = up >= m * 0.8 ? 1 : down >= m * 0.8 ? -1 : 0;
        if (s && s !== last) groups++;
        last = s;
      }
      out.push({ a0: a, a1: to, groups });
    }
    return out;
  }
  // Stretches of a gap that carry the lines of a window
  function glassIn(px, g, thr, m) {
    const bins = edgesAlong(px, g, thr, Math.max(5, m * 0.07)), on = bins.map(b => b.groups >= 4);
    const lit = on.map((v, i) => v || (i > 0 && i < on.length - 1 && on[i - 1] && on[i + 1]) || (i > 1 && i < on.length - 2 && on[i - 2] && on[i + 2])), out = [];
    bins.forEach((b, i) => { if (!lit[i]) return; const l = out[out.length - 1]; if (l && lit[i - 1]) l.a1 = b.a1; else out.push({ a0: b.a0, a1: b.a1 }); });
    return out.filter(o => o.a1 - o.a0 >= m * 0.3);
  }

  // A quarter circle from one end of the gap: the way a door leaf swings
  function arcIn(px, g, thr, m, most) {
    const W = g.a1 - g.a0, step = Math.max(1.5, W * 0.022), angles = [12, 20, 28, 36, 44, 52, 60, 68, 76].map(d => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)]);
    const thin = (a, c, na, nc) => {
      let dark = 255;
      for (let r = -2; r <= 2; r++) dark = Math.min(dark, px(g.v, a + na * r, c + nc * r));
      return px(g.v, a + na * 5, c + nc * 5) - dark > thr && px(g.v, a - na * 5, c - nc * 5) - dark > thr;
    };
    let best = null;
    [[g.a0, 1], [g.a1, -1]].forEach(([end, dir]) => [0, 0.05, -0.04].forEach(off => {
      const hinge = end + dir * off * W;
      for (let ra = Math.min(W * 1.06, most); ra >= Math.max(W * 0.3, m * 0.5); ra -= step) for (const side of [-1, 1]) for (const c of [side < 0 ? g.c0 : g.c1, (g.c0 + g.c1) / 2, side < 0 ? g.c1 : g.c0]) for (let rc = ra * 0.8; rc <= ra * 1.26; rc += step) {
        let hit = 0;
        for (let i = 0; i < angles.length && hit >= i - 2; i++) { const [cs, sn] = angles[i]; if (thin(hinge + dir * ra * cs, c + side * rc * sn, dir * cs, side * sn)) hit++; }
        if (hit < angles.length - 2) continue;
        let leaf = 0;
        for (const k of [0.3, 0.5, 0.7, 0.9]) if ([-0.03, 0, 0.03, 0.06].some(e => thin(hinge + dir * e * W, c + side * rc * k, 1, 0))) leaf++;
        if (!(leaf > 2 && hit + leaf > 11) && !(hit === 9 && ra > W * 0.85)) continue; // arcs in pictures of furniture are never this complete
        const score = hit + leaf * 0.7 + ra / W - Math.abs(rc / ra - 1);
        if (!best || score > best.score) best = { score, hinge, dir, ra, side, c, rc };
      }
    }));
    if (!best) return null;
    const tip = [best.hinge, best.c + best.side * best.rc];
    return { a0: Math.min(best.hinge, best.hinge + best.dir * best.ra), a1: Math.max(best.hinge, best.hinge + best.dir * best.ra), leaf: g.v ? [tip[1], tip[0]] : tip };
  }

  function darkGap(px, g, mid) {
    let n = 0, on = 0;
    for (let a = g.a0 + 1; a < g.a1; a += 3) for (let c = g.c0 + 2; c < g.c1 - 1; c += 2) { n++; if (px(g.v, a, c) < mid) on++; }
    return n > 0 && on > n * 0.85;
  }
  // What stands in a gap: a door arc first (its jambs look like glass), then window lines
  function readGap(px, g, thr, m, most) {
    const out = [];
    const look = (a0, a1, tries) => {
      if (a1 - a0 < m * 0.12) return;
      const part = { ...g, a0, a1 }, wide = a1 - a0, arc = tries && wide > m * 0.5 && wide < m * 3.2 ? arcIn(px, part, thr, m, most) : null;
      if (arc) {
        const lo = arc.a0 - a0 < m * 0.12 ? a0 : arc.a0, hi = a1 - arc.a1 < m * 0.12 ? a1 : arc.a1;
        out.push({ ...part, a0: lo, a1: hi, type: 'door', leaf: arc.leaf, sure: true });
        look(a0, lo, tries - 1); look(hi, a1, tries - 1);
        return;
      }
      const glass = glassIn(px, part, thr, m), rest = [];
      let at = a0;
      glass.forEach(o => { if (o.a0 - at < m * 0.4) o.a0 = at; else rest.push([at, o.a0]); at = o.a1; });
      if (a1 - at < m * 0.4 && glass.length) glass[glass.length - 1].a1 = a1; else rest.push([at, a1]);
      glass.forEach(o => out.push({ ...part, a0: o.a0, a1: o.a1, type: 'window', leaf: null, sure: true }));
      rest.forEach(([p, q]) => out.push({ ...part, a0: p, a1: q, type: 'gap', leaf: null, sure: false }));
    };
    look(g.a0, g.a1, 2);
    return out;
  }

  // ----------------------------------------------------------------- regions
  // Free areas between boxes, on a grid whose lines are the edges of the boxes: exact, and small
  function areas(raw, e = 0.01) {
    // Edges less than e apart are one line, so a hair's breadth between two walls does not leak
    const snapTo = (i, j) => { const all = raw.flatMap(b => [b[i], b[j]]).sort((a, b) => a - b), to = new Map(); let first = NaN; all.forEach(v => { if (!(v - first <= e)) first = v; to.set(v, first); }); return to; };
    const mx = snapTo(0, 2), my = snapTo(1, 3), boxes = raw.map(b => [mx.get(b[0]), my.get(b[1]), mx.get(b[2]), my.get(b[3])]);
    const xs = [...new Set(boxes.flatMap(b => [b[0], b[2]]))].sort((a, b) => a - b), ys = [...new Set(boxes.flatMap(b => [b[1], b[3]]))].sort((a, b) => a - b);
    const X = [xs[0] - 10, ...xs, xs[xs.length - 1] + 10], Y = [ys[0] - 10, ...ys, ys[ys.length - 1] + 10], W = X.length - 1, H = Y.length - 1, id = new Int16Array(W * H).fill(0);
    boxes.forEach(b => { const x0 = X.indexOf(b[0]), x1 = X.indexOf(b[2]), y0 = Y.indexOf(b[1]), y1 = Y.indexOf(b[3]); for (let y = y0; y < y1; y++) id.fill(-1, y * W + x0, y * W + x1); });
    const list = [];
    for (let s = 0; s < id.length; s++) { // the first one found is the outside, number 1
      if (id[s]) continue;
      const n = list.length + 1, cells = [s], r = { n, cells, area: 0, box: [Infinity, Infinity, -Infinity, -Infinity] };
      id[s] = n;
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i], x = c % W, y = (c / W) | 0;
        r.area += (X[x + 1] - X[x]) * (Y[y + 1] - Y[y]);
        r.box = [Math.min(r.box[0], X[x]), Math.min(r.box[1], Y[y]), Math.max(r.box[2], X[x + 1]), Math.max(r.box[3], Y[y + 1])];
        [[x > 0, c - 1], [x < W - 1, c + 1], [y > 0, c - W], [y < H - 1, c + W]].forEach(([ok, q]) => { if (ok && !id[q]) { id[q] = n; cells.push(q); } });
      }
      list.push(r);
    }
    const find = (arr, v) => { let i = 0; while (i < arr.length - 1 && arr[i + 1] <= v) i++; return i; };
    const at = (x, y) => (x <= X[0] || y <= Y[0] || x >= X[W] || y >= Y[H] ? 1 : id[find(Y, y) * W + find(X, x)]);
    return { X, Y, W, H, id, list, at };
  }
  // Where a printed name stands on a wall, the nearest free area counts
  function areaNear(map, x, y, reach) {
    let n = map.at(x, y);
    for (let r = 1; n < 2 && r <= 4; r++) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const k = map.at(x + dx * r * reach / 4, y + dy * r * reach / 4); if (k > 1) { n = k; break; } }
    return n;
  }
  const medianThickness = draft => median((draft.walls || []).filter(isBox).map(b => Math.min(b[2] - b[0], b[3] - b[1])));
  const solids = draft => [...draft.walls, ...draft.openings.map(o => o.rect)].filter(isBox);

  function cutOf(map, r) {
    const { X, Y, W, id } = map, [x0, y0, x1, y1] = r.box, full = (x1 - x0) * (y1 - y0), missing = full - r.area;
    if (missing < full * 0.04) return null;
    const ax = X.indexOf(x0), bx = X.indexOf(x1), ay = Y.indexOf(y0), by = Y.indexOf(y1);
    let best = null;
    [['nw', 1, 1], ['ne', -1, 1], ['sw', 1, -1], ['se', -1, -1]].forEach(([corner, sx, sy]) => {
      let wide = bx - ax;
      for (let j = 0; j < by - ay; j++) {
        const y = sy > 0 ? ay + j : by - 1 - j;
        let i = 0;
        while (i < wide && id[y * W + (sx > 0 ? ax + i : bx - 1 - i)] !== r.n) i++;
        wide = i;
        if (!wide) break;
        const w = sx > 0 ? X[ax + wide] - x0 : x1 - X[bx - wide], l = sy > 0 ? Y[y + 1] - y0 : y1 - Y[y];
        if (!best || w * l > best.w * best.l) best = { corner, w, l };
      }
    });
    return best && best.w * best.l >= full * 0.04 ? best : null;
  }
  // The point farthest from every wall, but a name printed well inside is as good
  function middleOf(map, r, boxes) {
    const [x0, y0, x1, y1] = r.box, pts = [], N = 24;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + (x1 - x0) * (i + 0.5) / N, y = y0 + (y1 - y0) * (j + 0.5) / N; if (map.at(x, y) === r.n) pts.push([x, y]); }
    r.cells.slice(0, 200).forEach(c => pts.push([(map.X[c % map.W] + map.X[c % map.W + 1]) / 2, (map.Y[(c / map.W) | 0] + map.Y[((c / map.W) | 0) + 1]) / 2]));
    let best = null;
    pts.forEach(([x, y]) => { const d = boxes.reduce((n, b) => Math.min(n, Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3])), Infinity); if (!best || d > best.d) best = { d, p: [x, y] }; });
    return best;
  }
  function regionsOf(draft) {
    const boxes = solids(draft);
    if (!boxes.length) return { map: null, list: [] };
    const map = areas(boxes, Math.max(0.01, medianThickness(draft) * 0.22)), whole = (map.X[map.W - 1] - map.X[1]) * (map.Y[map.H - 1] - map.Y[1]), t = medianThickness(draft);
    const list = map.list.filter(r => r.n > 1).map(r => {
      const mid = middleOf(map, r, boxes);
      return { n: r.n, box: r.box, area: r.area, at: mid.p, room: mid.d, labels: [], cut: cutOf(map, r) };
    }).filter(r => r.area > whole * 0.002 && r.room > t * 0.9);
    (draft.labels || []).forEach(l => { const r = list.find(o => o.n === areaNear(map, l.x, l.y, t * 2)); if (r) r.labels.push(l); });
    return { map, list };
  }
  const regions = draft => regionsOf(draft).list.map(({ n, room, ...r }) => r);

  // ------------------------------------------------------------------- scale
  // Each room says how many pixels a metre is; the scale most rooms agree on wins.
  // Plans print sizes as width x length or the other way round, so both are tried.
  // hint: what doors and walls say, for when one room stands against another
  function voteScale(rooms, hint) {
    let best = null;
    rooms.forEach(r => { r.sizes = [r.l.size, ...(r.l.or ? [r.l.or] : [])].flatMap(([a, b], i) => [{ s: [a, b], i }, { s: [b, a], i }]); });
    const all = rooms.flatMap(r => r.ways.flatMap(([X, Y]) => r.sizes.map(({ s }) => [X / s[0], Y / s[1]]))).filter(([a, b]) => a / b > 0.8 && a / b < 1.25);
    all.forEach(([sx, sy]) => {
      const fit = rooms.map(r => r.ways.flatMap(([X, Y]) => r.sizes.map(({ s, i }) => { const x = X / s[0], y = Y / s[1], ex = Math.abs(x / sx - 1), ey = Math.abs(y / sy - 1); return { x: ex < 0.07 ? x : 0, y: ey < 0.07 ? y : 0, err: Math.min(ex, 0.2) + Math.min(ey, 0.2) + i * 0.004, size: s, r }; })).sort((a, b) => a.err - b.err)[0]);
      const score = sum(fit, f => (f.x ? 1 : 0) + (f.y ? 1 : 0) + (f.x && f.y ? 1 : 0) - f.err) - Math.abs(Math.log(sx / sy)) * 0.5 - (hint ? Math.max(0, Math.abs(Math.log(Math.sqrt(sx * sy) / hint)) - 0.35) * 0.6 : 0);
      if (!best || score > best.score) best = { score, fit };
    });
    if (!best) return null;
    const xs = best.fit.filter(f => f.x).map(f => f.x), ys = best.fit.filter(f => f.y).map(f => f.y);
    if (!xs.length || !ys.length) return null;
    const by = best.fit.filter(f => f.x && f.y), one = Math.sqrt(median(xs) * median(ys)); // one room alone says nothing about a stretched picture
    if (rooms.length === 1 && hint && Math.abs(Math.log(one / hint)) > 0.7) return null; // half or double of what doors and walls say
    return { x: rooms.length === 1 ? one : median(xs), y: rooms.length === 1 ? one : median(ys), votes: by.length, rooms: by.map(f => f.r.l.name), fit: best.fit };
  }

  // Lengths printed beside a dimension line, measured between its end marks
  function readDimensions(px, lines, thr, img) {
    const found = [[], []];
    lines.forEach(t => {
      const real = parseLength(t.s);
      if (!real || real < 0.3) return;
      const v = t.up, mid = v ? -t.at : t.at, dark = (a, c) => Math.min(px(v, a, c - 1), px(v, a, c), px(v, a, c + 1)) < Math.max(px(v, a, c - 4), px(v, a, c + 4)) - thr * 0.7;
      const side = v ? img.h : img.w;
      let best = null;
      for (let d = 0; d <= t.high * 2.2; d++) for (const c of d ? [t.line - d, t.line + d] : [t.line]) {
        const go = (from, s) => { let miss = 0, a = from; for (; miss < 4 && a > 0 && a < side; a += s) miss = dark(a, c) ? 0 : miss + 1; return a - s * miss; };
        const start = dark(mid, c) && dark(mid + 5, c) && dark(mid - 5, c) ? [mid, mid] : [mid - t.len / 2 - 4, mid + t.len / 2 + 4]; // the text may stand in the line
        const a0 = go(start[0], -1), a1 = go(start[1], 1);
        if (start[0] - a0 < 5 || a1 - start[1] < 5 || a1 - a0 < t.len * 0.8) continue;
        const mark = a => [3, 4, 5].every(k => px(v, a, c - k) < px(v, a - 4, c - k) - thr * 0.5 || px(v, a, c - k) < px(v, a + 4, c - k) - thr * 0.5) && [3, 4, 5].every(k => px(v, a, c + k) < px(v, a - 4, c + k) - thr * 0.5 || px(v, a, c + k) < px(v, a + 4, c + k) - thr * 0.5);
        let l = a0, r = a1;
        for (let a = mid - t.len * 0.2; a >= a0 - 2; a--) if (mark(a)) { l = a; break; }
        for (let a = mid + t.len * 0.2; a <= a1 + 2; a++) if (mark(a)) { r = a; break; }
        if (r - l > t.len * 0.4) { best = (r - l) / real; break; }
      }
      if (best) found[v ? 1 : 0].push(best);
    });
    const agree = list => { let top = []; list.forEach(s => { const g = list.filter(o => near(o, s, 0.025)); if (g.length > top.length) top = g; }); return top; };
    const [X, Y] = found.map(agree), both = agree([...found[0], ...found[1]]);
    if (both.length < 2) return null;
    return { x: median(X.length ? X : both), y: median(Y.length ? Y : both), votes: both.length };
  }

  // -------------------------------------------------------------------- read
  const empty = (size, angle = 0) => ({ size, walls: [], openings: [], labels: [], scale: { x: null, y: null, from: null }, angle });

  function read(input) {
    const { width, height, data } = input || {};
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 20 || height < 20 || width > MAX_SIDE || height > MAX_SIDE || !data || data.length < width * height * 4) throw new Error('This picture cannot be read.');
    const img = shrink(input), k = img.k;
    let L = brightness(img);
    const noise = noiseOf(img, L);
    if (noise > 3) { soften(img); if (noise > 7) soften(img); L = brightness(img); }
    const angle = skewOf(img, L, levels(L).mid);
    const size = angle ? turnedSize(width, height, angle).map(Math.ceil) : [width, height];
    if (angle) { turn(img, angle); L = brightness(img); }
    const { w, h } = img, shade = { L, ...levels(L) }, rough = Math.min(4, noise > 7 ? noise / 4 : noise > 3 ? noise / 2 : noise);

    // Texts, in the pixels used here
    const turnPoint = (x, y) => { if (!angle) return [x * k, y * k]; const r = angle * Math.PI / 180, dx = (x - width / 2) * k, dy = (y - height / 2) * k; return [dx * Math.cos(r) - dy * Math.sin(r) + w / 2, dx * Math.sin(r) + dy * Math.cos(r) + h / 2]; };
    const texts = (Array.isArray(input.texts) ? input.texts : []).slice(0, 4000).filter(t => t && [t.x, t.y, t.w, t.h].every(Number.isFinite) && t.w > 0 && t.h > 0).map(t => { const [x, y] = turnPoint(t.x, t.y); return { s: t.s, x, y, w: t.w * k, h: t.h * k }; });
    const lines = textLines(texts);
    let labels = findLabels(lines);

    // Walls: filled ones first; pairs of lines when those do not make a building
    const colour = wallColour(img, L, shade.paper, rough), mask = colour && growDark(img, maskOf(img, colour.col, colour.tol), colour.col, colour.tol), solid = colour && solidWalls(mask, w, h, shade);
    let tooMany = false; // bricks, tiles or hatching: more pieces than any home has, and they take minutes
    const finish = f => { if (!f || !f.walls.length) return null; if (f.walls.length > PIECES * 2) { tooMany = true; return null; } const px = reader(img, L); const out = build(px, f, labels, { w, h, mid: shade.mid * 0.7 + shade.dark * 0.3 }, 12 + rough * 2.5, texts); if (out && out.tooMany) { tooMany = true; return null; } return out; };
    let got = finish(solid);
    if (!got || got.weak) { const other = finish(lineWalls(img, shade)); if (other && (!got || other.worth > got.worth * 1.3)) got = other; }
    if (!got) return { ...empty(size, angle), ...(tooMany ? { tooMany } : {}), labels: labels.map(l => ({ name: l.name, x: l.x / k, y: l.y / k, size: l.size })) };

    const dims = readDimensions(reader(img, L), lines, 14 + rough * 2, img);
    let scale = got.scale && got.scale.votes >= 1 ? { ...got.scale, from: 'sizes' } : null;
    // Three or more dimension lines that agree are exact; room sizes are often rounded or measured to the middle of the wall
    if (dims && (dims.votes >= 3 || !scale || scale.votes < 2)) scale = { ...dims, from: 'dimensions' };
    const round = v => +(v / k).toFixed(1), slanted = solid && !tooMany ? slantedWalls(mask, w, h, solid.tIn, solid.tOut).map(l => l.map(round)) : [];
    return {
      ...(slanted.length ? { slanted } : {}),
      size, angle,
      walls: got.walls.map(o => boxOf(o).map(round)),
      openings: got.openings.map(o => ({ type: o.type, rect: boxOf(o).map(round), leaf: o.leaf ? o.leaf.map(round) : null, sure: o.sure })),
      labels: got.labels.map(l => ({ name: l.name, x: round(l.x), y: round(l.y), size: l.size })),
      ...(labels.plot ? { plot: labels.plot } : {}),
      ...(got.outside.length ? { outside: got.outside.map(l => ({ name: l.name, x: round(l.x), y: round(l.y), size: l.size })) } : {}), // printed where there are no walls: parking, garden
      scale: scale ? { x: +(scale.x / k).toFixed(3), y: +(scale.y / k).toFixed(3), from: scale.from, ...(scale.rooms && scale.from === 'sizes' ? { rooms: scale.rooms } : {}) } : { x: null, y: null, from: null }
    };
  }

  const draftOf = (walls, openings, labels) => ({ walls: walls.map(boxOf), openings: openings.map(o => ({ rect: boxOf(o) })), labels });

  function build(px, found, labels, page, thr, texts) {
    const { tIn, tOut, filled } = found, snap = Math.max(4, tIn * 1.1, tOut * 0.5);
    let walls = tidyJoints(joinLine(found.walls, snap, 2.5), snap);
    walls = network(walls, tOut, page);
    if (!walls.length) return null;
    if (walls.length > PIECES) return { tooMany: true };
    const edge = walls.map(boxOf), hull = [Math.min(...edge.map(b => b[0])), Math.min(...edge.map(b => b[1])), Math.max(...edge.map(b => b[2])), Math.max(...edge.map(b => b[3]))];
    const inHull = l => l.x > hull[0] && l.x < hull[2] && l.y > hull[1] && l.y < hull[3], outside = labels.filter(l => !inHull(l) && known(l.name) && !/\b(one|two|three|each|every|per|for|with|unit)\b/i.test(l.name)); // "One bedroom with attached toilet" is a line of text, not a room
    labels = labels.filter(inHull);

    // A picture cut through the building: two or more free walls end on one outer level. That line stands in for the missing walls
    const cutLines = [];
    [[false, 1, 'a0'], [false, 3, 'a1'], [true, 0, 'a0'], [true, 2, 'a1']].forEach(([v, i, k]) => {
      const ends = walls.filter(o => o.v !== v && Math.abs(o[k] - hull[i]) <= 3 && long(o) > tOut * 2 && !walls.some(q => q.v === v && touch(q, { ...o, a0: o[k] - 1, a1: o[k] + 1 }, 1)));
      if (ends.length < 2 || walls.some(o => o.v === v && Math.abs(o[i > 1 ? 'c1' : 'c0'] - hull[i]) <= tOut)) return;
      const line = { v, c0: i > 1 ? hull[i] : hull[i] - tIn, c1: i > 1 ? hull[i] + tIn : hull[i], a0: hull[v ? 1 : 0], a1: hull[v ? 3 : 2], cut: true, edge: true };
      cutLines.push(line); walls.push(line);
    });

    // Pixels per metre: from the sizes at the names, else walls are taken as 0.11 to 0.23 m thick
    const clear = l => { const o = v => { const a = v ? l.y : l.x, c = v ? l.x : l.y; let lo = -Infinity, hi = Infinity; walls.forEach(q => { const f = frame(boxOf(q), v); if (c < f.c0 || c > f.c1) return; if (f.a1 <= a) lo = Math.max(lo, f.a1); else if (f.a0 >= a) hi = Math.min(hi, f.a0); }); return hi - lo; }; return [o(false), o(true)]; };
    const byThick = Math.sqrt(tIn * tOut) / (tOut > tIn * 1.4 ? 0.16 : 0.15), sized = labels.filter(l => l.size);
    const first = voteScale(sized.map(l => ({ l, size: l.size, ways: [clear(l)].filter(p => p.every(Number.isFinite)) })).filter(r => r.ways.length), byThick);
    if (first) first.fit.forEach(f => { if (f.r.l.or && f.x && f.y) f.r.l.size = f.size; });
    let m = first && first.votes >= 2 && Math.sqrt(first.x * first.y) > byThick * 0.45 && Math.sqrt(first.x * first.y) < byThick * 2.2 ? Math.sqrt(first.x * first.y) : byThick;
    const sureM = m !== byThick;

    // Two walls in one line less than 30 cm apart are one wall with a flaw in the picture
    walls.forEach(o => { const hit = ahead(o, 1, walls); if (hit && hit.wall.v === o.v && hit.d <= m * 0.3) o.a1 = hit.f.a0; });

    // Gaps straight ahead of wall ends
    const openings = [], taken = g => openings.some(o => { const p = boxOf(o), q = boxOf(g), s = Math.max(0, shared(p[0], p[2], q[0], q[2])) * Math.max(0, shared(p[1], p[3], q[1], q[3])); return s > 0.5 * Math.min((p[2] - p[0]) * (p[3] - p[1]), (q[2] - q[0]) * (q[3] - q[1])); });
    const span = sureM ? 4.3 : 6, gaps = [];
    walls.forEach(o => [1, -1].forEach(dir => {
      // Straight on from the end, and on behind walls that cross: doors often stand in a line with a wall further back
      let start = dir > 0 ? o.a1 : o.a0, seen = walls;
      const tip = { ...o, a0: start - 1, a1: start + 1 };
      let free = !walls.some(q => q.v !== o.v && touch(q, tip, 1));
      for (let n = 0; n < 4; n++) {
        const hit = ahead(o, dir, seen, start);
        if (!hit || hit.d > m * span) return;
        if (hit.d >= m * 0.3) {
          const g = { v: o.v, c0: o.c0, c1: o.c1, a0: dir > 0 ? start : hit.f.a1, a1: dir > 0 ? hit.f.a0 : start, line: free && hit.wall.v === o.v };
          if (hit.wall.v === o.v && shared(o.c0, o.c1, hit.f.c0, hit.f.c1) > 0.6 * Math.min(thick(o), hit.f.c1 - hit.f.c0)) { g.c0 = Math.max(o.c0, hit.f.c0); g.c1 = Math.min(o.c1, hit.f.c1); if (n < 2) g.line = true; }
          gaps.push({ g, free });
        }
        if (hit.wall.v === o.v) return; // that wall looks on by itself
        start = dir > 0 ? hit.f.a1 : hit.f.a0; free = false; seen = seen.filter(q => q !== hit.wall);
      }
    }));
    // Gaps at a free wall end first. One seen only through another wall counts when something is drawn in it, or walls go on in the same line
    gaps.sort((p, q) => q.free - p.free || long(p.g) - long(q.g)).forEach(({ g, free }) => {
      if (taken(g)) return;
      if (filled && darkGap(px, g, page.mid)) { walls.push({ v: g.v, c0: g.c0, c1: g.c1, a0: g.a0, a1: g.a1 }); return; } // a wall in another shade
      const read = readGap(px, g, thr, m, m * (sureM ? 1.35 : 1.8)), drawn = sum(read, q => (q.sure ? long(q) : 0)) > long(g) * 0.75;
      if (free || g.line || drawn) read.forEach(q => { if (!taken(q)) openings.push(q); });
    });
    const arcs = openings.filter(o => o.type === 'door');
    if (!sureM && arcs.length >= 2) m = lim(median(arcs.map(long)) / 0.88, m * 0.5, m * 2);

    // Railings: two thin lines from a free wall end, sideways or on and round one corner
    const strip = (v, c0, c1, a0, a1) => ({ v, c0, c1, a0: Math.min(a0, a1), a1: Math.max(a0, a1) });
    const lined = g => { const b = edgesAlong(px, g, thr, Math.max(5, m * 0.07)); return b.length ? b.filter(q => q.groups >= 3).length / b.length : 0; };
    const rail = g => ({ ...g, type: 'window', leaf: null, sure: false, rail: true });
    const sideways = (v, edgeA, inward, from, dir) => { // a strip just inside edgeA, starting at from and running along the other axis
      const s = { v: !v, c0: Math.min(edgeA, edgeA + inward * tIn), c1: Math.max(edgeA, edgeA + inward * tIn), a0: from, a1: from }, hit = ahead(s, dir, walls, from);
      return hit && hit.d > m * 0.4 && hit.d < m * 6 ? { ...s, a0: dir > 0 ? from : hit.f.a1, a1: dir > 0 ? hit.f.a0 : from } : null;
    };
    const freeEnds = () => walls.flatMap(o => [1, -1].map(dir => ({ o, dir, a: dir > 0 ? o.a1 : o.a0 }))).filter(({ o, dir, a }) => { const tip = { ...o, a0: a - 1, a1: a + 1 }; return !walls.some(q => q !== o && touch(q, tip, 1)) && !openings.some(q => touch(q, tip, 1) && q.v === o.v); });
    freeEnds().forEach(({ o, dir, a }) => {
      for (const s of [1, -1]) { const g = sideways(o.v, a, -dir, s > 0 ? o.c1 : o.c0, s); if (g && !taken(g) && lined(g) >= 0.8) openings.push(rail(g)); }
      const far = ahead(o, dir, walls);
      if (far && far.d < m * span) return;
      const on = edgesAlong(px, strip(o.v, o.c0, o.c1, a, a + dir * m * 6), thr, Math.max(5, m * 0.07)), list = dir > 0 ? on : on.reverse();
      let n = 0;
      while (n < list.length && (list[n].groups >= 3 || (list[n + 1] && list[n + 1].groups >= 3))) n++;
      if (n < 5) return;
      const end = dir > 0 ? list[n - 1].a1 : list[n - 1].a0;
      let best = null;
      for (let e = -tOut * 1.5; e <= tOut * 1.5; e += 2) for (const s of [1, -1]) { const g = sideways(o.v, end + e, -dir, s > 0 ? o.c1 : o.c0, s), q = g ? lined(g) : 0; if (q >= 0.8 && (!best || q > best.q)) best = { q, g, end: end + e, s }; }
      if (best && !taken(best.g)) { best.g[best.s > 0 ? 'a0' : 'a1'] = best.s > 0 ? o.c0 : o.c1; openings.push(rail(best.g), rail(strip(o.v, o.c0, o.c1, a, best.end - dir * tIn))); }
    });

    // Furniture as dark as the walls: short stubs that end in the open, and pieces that hang on nothing.
    // Taking one away can leave the next one loose, so this goes round until nothing changes.
    let live = openings;
    const held = (o, a, self) => { const tip = { ...o, a0: a - 1, a1: a + 1 }; return walls.some(q => q !== self && touch(q, tip, 2.5)) || live.some(q => q !== self && (q.v === o.v || (q.rail && o.rail)) && touch(q, tip, 2.5) && (q.sure || (self.type || !self.stump) && long(q) < m * 2.6)); };
    for (let n = -1; n !== walls.length + live.length;) {
      n = walls.length + live.length;
      live = live.filter(o => held(o, o.a0, o) && held(o, o.a1, o));
      walls = walls.filter(o => {
        const ends = [held(o, o.a0, o), held(o, o.a1, o)], tied = walls.some(q => q !== o && touch(q, o, 1.5)) || (long(o) > m * 1.2 && live.some(q => q.v !== o.v && q.sure && touch(q, o, 2.5))), short = long(o) < m * 0.75 || (thick(o) > tOut * 1.3 && long(o) < m * 1.6);
        if ((ends[0] && ends[1]) || o.cut) return true;
        return tied && !short && !o.stump || !tied && long(o) > m * 1.8 && (ends[0] || ends[1]);
      });
    }
    openings.splice(0, openings.length, ...live);
    // A leftover short piece beside a door or window is wall: a jamb or a post drawn in another way
    openings.filter(o => o.type === 'gap' && long(o) < m * 0.45 && openings.some(q => q !== o && q.sure && q.v === o.v && touch(q, o, 1))).forEach(o => { openings.splice(openings.indexOf(o), 1); walls.push({ v: o.v, c0: o.c0, c1: o.c1, a0: o.a0, a1: o.a1 }); });
    // What is still not joined to the building by a wall, a door or a window stands in a room
    const parts = groupsOf([...walls, ...openings.filter(o => o.type !== 'gap')], (a, b) => touch(a, b, 2.5)).sort((a, b) => sum(b, long) - sum(a, long));
    const loose = new Set(parts.slice(1).filter(g => !g.some(o => o.cut) && sum(g, long) < sum(parts[0], long) * 0.25).flat());
    walls = walls.filter(o => !loose.has(o)); live = openings.filter(o => !loose.has(o)); openings.splice(0, openings.length, ...live.filter(o => o.type !== 'gap' || (held(o, o.a0, o) && held(o, o.a1, o))));

    // A gap with nothing drawn in it: a door of ordinary width, or a passage
    openings.forEach(o => { if (o.type === 'gap') { o.type = long(o) > m * (arcs.length > 1 ? 1.05 : 1.3) ? 'open' : 'door'; o.sure = false; } });
    let keep = openings.filter(o => o.type !== 'open' || long(o) < m * (o.line ? 4.2 : labels.length ? 2.8 : 1.6));

    // A passage must divide two rooms. It is kept only where names say so, or closes the building
    const sides = (map, o) => [-1, 1].map(s => { const c = s < 0 ? o.c0 - 1.5 : o.c1 + 1.5, a = (o.a0 + o.a1) / 2; return map.at(o.v ? c : a, o.v ? a : c); });
    for (let again = true; again;) {
      again = false;
      const { map, list } = regionsOf(draftOf(walls, keep, labels)), named = n => list.some(r => r.n === n && r.labels.length);
      for (const o of [...keep].sort((a, b) => long(b) - long(a))) {
        const [a, b] = sides(map, o), same = a === b, loose = o.type === 'open' || !o.sure && o.type === 'door';
        if ((same && !(o.sure && o.type === 'door')) || (o.type === 'open' && labels.length && a > 1 && b > 1 && !(named(a) && named(b))) || (loose && same)) { keep = keep.filter(q => q !== o); again = true; break; }
      }
    }
    // The front edge of a niche is not a window: a tiny space behind one single "window" belongs to the room
    const { map: all0, list: spaces } = regionsOf(draftOf(walls, keep, labels));
    spaces.filter(r => !r.labels.length && r.area < m * m * 0.7).forEach(r => { const at = keep.filter(o => sides(all0, o).includes(r.n)); if (at.length === 1 && at[0].type === 'window') keep = keep.filter(o => o !== at[0]); });
    keep = closeLeaks(walls, keep, labels, m, tIn);
    keep.push(...splitNames(walls, keep, labels, tIn, m));
    wayIn(walls, keep, labels, m);

    // The cut itself is no wall, only the edge of what is known
    cutLines.forEach(c => { walls = walls.filter(o => o !== c); const by = [...walls, ...keep].filter(o => o.v !== c.v && touch(o, c, 1)).map(o => frame(boxOf(o), c.v)); if (by.length > 1) keep.push({ ...c, a0: Math.min(...by.map(f => f.a0)), a1: Math.max(...by.map(f => f.a1)), type: 'open', leaf: null, sure: false }); });

    // Measured scale, now that rooms are closed
    const after = regionsOf(draftOf(walls, keep, labels)), rooms = sized.map(l => {
      const r = after.list.find(o => o.labels.includes(l)), ways = [clear(l)].filter(p => p.every(Number.isFinite));
      if (r) ways.push(...waysOf(r));
      return { l, size: l.size, ways };
    }).filter(r => r.ways.length), scale = voteScale(rooms, m);
    if (scale) scale.fit.forEach(f => { f.r.l.size = f.err < 0.2 ? f.size : null; }); // now [across, down the page]; one far off was misread
    const worth = sum(after.list, r => r.area) + 1, all = page.w * page.h;
    return { walls, openings: keep, labels, outside, scale, worth, weak: after.list.length < 3 || worth < all * 0.06 };
  }

  function groupsOf(items, joined) {
    const groups = items.map(o => [o]);
    if (items.length > PIECES * 3) return groups; // brickwork, not a building: finish() gives up on it
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) if (groups[i].some(a => groups[j].some(b => joined(a, b)))) { groups[i].push(...groups[j]); groups.splice(j, 1); j = i; }
    return groups;
  }
  // The building is the set of walls that hang together; page borders and loose furniture go
  function network(walls, tOut, page) {
    let groups = groupsOf(walls, (a, b) => touch(a, b));
    const len = g => sum(g, long), hull = g => { const b = g.map(boxOf); return [Math.min(...b.map(p => p[0])), Math.min(...b.map(p => p[1])), Math.max(...b.map(p => p[2])), Math.max(...b.map(p => p[3]))]; };
    // A frame round the page: few pieces, along the edges of everything
    groups = groups.filter(g => { const b = hull(g), others = groups.filter(o => o !== g && inside(hull(o), b, 0)); return !(g.length <= 5 && b[2] - b[0] > page.w * 0.8 && b[3] - b[1] > page.h * 0.8 && sum(others, len) > len(g) * 0.35); });
    // Across a door or window: ends in one line, or an end that points at a wall not far off
    const reach = tOut * 20;
    const points = (a, b) => [1, -1].some(d => { const f = frame(boxOf(b), a.v), gap = d > 0 ? f.a0 - a.a1 : a.a0 - f.a1; return gap > 0 && gap < reach && shared(a.c0, a.c1, f.c0, f.c1) > 0.6 * Math.min(thick(a), f.c1 - f.c0) && (a.v === b.v ? near(thick(a), thick(b), 0.5) : gap < reach * 0.8 && long(b) > thick(b) * 3); });
    groups = groupsOf(groups, (g, k) => g.some(a => k.some(b => points(a, b) || points(b, a)))).map(g => g.flat());
    groups.sort((a, b) => len(b) - len(a));
    const main = groups[0] || [], outer = hull(main);
    // Where the picture is cut off, walls end on one level with nothing between them
    walls.forEach(o => { if (long(o) > tOut * 6 && !walls.some(q => q !== o && touch(q, o)) && [['a0', 0], ['a1', 2]].some(([k, i]) => { const edge = outer[i + (o.v ? 1 : 0)]; return Math.abs(o[k] - edge) <= 3 && main.some(q => q !== o && q.v === o.v && Math.abs(q[k] - edge) <= 3); })) o.cut = true; });
    return groups.filter(g => g === main || g[0].cut || (len(g) > len(main) * 0.3 && g.length > 3)).flat().filter(o => !(o.stump && !main.some(q => q !== o && !q.stump)));
  }

  // Rooms that are open to the outside because the picture is cut off or a line is missing:
  // join wall ends that stop on the same level
  function closeLeaks(walls, openings, labels, m, t) {
    const out = [...openings], leaking = () => { const { map } = regionsOf(draftOf(walls, out, labels)); return labels.filter(l => areaNear(map, l.x, l.y, t * 2) < 2).length; };
    let left = leaking();
    if (!left) return out;
    const ends = walls.filter(o => !o.edge).flatMap(o => [1, -1].map(dir => ({ o, dir, a: dir > 0 ? o.a1 : o.a0 }))), tries = [];
    ends.forEach((p, i) => ends.forEach((q, j) => {
      if (j <= i || p.o === q.o || p.o.v !== q.o.v || p.dir !== q.dir || Math.abs(p.a - q.a) > t * 1.5) return;
      const [lo, hi] = p.o.c0 < q.o.c0 ? [p, q] : [q, p], a = p.dir > 0 ? Math.min(p.a, q.a) : Math.max(p.a, q.a);
      const g = { v: !p.o.v, c0: Math.min(a, a - p.dir * t), c1: Math.max(a, a - p.dir * t), a0: lo.o.c1, a1: hi.o.c0, type: 'open', leaf: null, sure: false };
      if (long(g) < m * 0.5 || long(g) > m * 7 || walls.some(o => touch(o, { ...g, a0: g.a0 + 3, a1: g.a1 - 3 }, 0))) return;
      tries.push(g);
    }));
    tries.sort((a, b) => long(a) - long(b));
    let added = true;
    while (left && added) {
      added = false;
      for (const g of tries) { if (out.includes(g)) continue; out.push(g); const n = leaking(); if (n < left) { left = n; added = true; } else out.pop(); }
    }
    return out;
  }

  // A room without a door or passage gets one: its widest window to another room is a sliding
  // door to the balcony more often than not. The user is asked, so it is not sure.
  function wayIn(walls, openings, labels, m) {
    const { map, list } = regionsOf(draftOf(walls, openings, labels));
    const beside = o => [-1, 1].map(s => { const c = s < 0 ? o.c0 - 1.5 : o.c1 + 1.5, a = (o.a0 + o.a1) / 2; return map.at(o.v ? c : a, o.v ? a : c); });
    list.filter(r => r.labels.length || (r.area > m * m && Math.min(r.box[2] - r.box[0], r.box[3] - r.box[1]) > m * 0.6)).forEach(r => {
      const own = openings.filter(o => beside(o).includes(r.n));
      if (own.some(o => o.type !== 'window')) return;
      const best = own.filter(o => long(o) > m * 0.55 && beside(o).every(n => list.some(q => q.n === n))).sort((a, b) => long(b) - long(a))[0];
      if (best) Object.assign(best, { type: 'door', leaf: null, sure: false });
    });
  }

  const waysOf = r => { const W = r.box[2] - r.box[0], L = r.box[3] - r.box[1]; return r.cut ? [[W, L], [W - r.cut.w, L], [W, L - r.cut.l]] : [[W, L]]; };

  // Two names in one free area (a kitchen open to the hall): divide it where the passage is narrowest
  function splitNames(walls, openings, labels, t, m, all = false) {
    const extra = [];
    // Does this area have the size printed at the name? With one corner taken away also counts
    const misses = (list, l) => {
      const r = list.find(o => o.labels.includes(l));
      if (!l.size || !r) return 0;
      return waysOf(r).some(([X, Y]) => [l.size, [l.size[1], l.size[0]]].some(([a, b]) => near(X / m, a, 0.14) && near(Y / m, b, 0.14))) ? 0 : 1;
    };
    for (let round = 0; round < 8; round++) {
      const boxes = [...walls, ...openings, ...extra].map(boxOf), { map, list } = regionsOf(draftOf(walls, [...openings, ...extra], labels));
      let best = null;
      list.forEach(r => r.labels.forEach((p, i) => r.labels.slice(i + 1).forEach(q => {
        const tp = roomType(p.name), tq = roomType(q.name);
        if (!all && tp === tq && (tp === 'living' || p.name === q.name)) return; // living and dining are one room
        [false, true].forEach(v => {
          const lo = v ? Math.min(p.x, q.x) : Math.min(p.y, q.y), hi = v ? Math.max(p.x, q.x) : Math.max(p.y, q.y);
          if (hi - lo < t * 3) return;
          const cuts = [...boxes.flatMap(b => { const f = frame(b, v); return [f.c0, f.c1 - t]; }), (lo + hi) / 2 - t / 2].filter(c => c > lo + t * 0.7 && c < hi - t * 1.7);
          cuts.forEach(c => {
            // The free stretches of this line inside the room
            const L = v ? map.Y : map.X, bits = [];
            for (let i2 = 0; i2 < L.length - 1; i2++) { const a = (L[i2] + L[i2 + 1]) / 2, free = [0.2, 0.5, 0.8].some(e => (v ? map.at(c + t * e, a) : map.at(a, c + t * e)) === r.n); if (!free) continue; const l = bits[bits.length - 1]; if (l && Math.abs(l.a1 - L[i2]) < 0.01) l.a1 = L[i2 + 1]; else bits.push({ a0: L[i2], a1: L[i2 + 1] }); }
            // One stretch may be enough to divide them; else all of them
            [...bits.map(b => [b]), ...(bits.length > 1 ? [bits] : [])].forEach(some => {
              const cost = sum(some, long) * (1 + (some.length - 1) * 0.2);
              if (best && cost >= best.cost) return;
              const add = some.map(b => ({ v, c0: c, c1: c + t, ...b, type: 'open', leaf: null, sure: false })), test = regionsOf(draftOf(walls, [...openings, ...extra, ...add], labels));
              const ap = areaNear(test.map, p.x, p.y, t), aq = areaNear(test.map, q.x, q.y, t);
              if (ap === aq || ap < 2 || aq < 2) return;
              const full = cost * (1 + 0.6 * (misses(test.list, p) + misses(test.list, q)));
              if (!best || full < best.cost) best = { cost: full, add };
            });
          });
        });
      })));
      if (!best) break;
      extra.push(...best.add);
    }
    return extra;
  }

  // -------------------------------------------------------------------- plan
  const ROOM_KINDS = ['living', 'bedroom', 'kitchen', 'bath', 'office', 'event', 'custom'], OPENINGS = ['door', 'window', 'open'], UNIT = 100; // worked out in centimetres

  // The draft, as the user corrected it, in metres from the top left corner of the building
  function toPlan(draft, rooms, { height } = {}) {
    const d = draft && typeof draft === 'object' ? draft : {}, list = v => (Array.isArray(v) ? v : []), ok = v => Number.isFinite(v) && v > 0;
    const sorted = r => (Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) ? [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])] : null);
    const boxes = list(d.walls).slice(0, MOST.walls).map(sorted).filter(isBox), gaps = list(d.openings).slice(0, MOST.openings).filter(o => o && OPENINGS.includes(o.type) && isBox(sorted(o.rect)));
    if (!boxes.length) throw new Error('There are no walls to build.');
    // Without a scale, walls are taken as 15 cm thick
    const s = d.scale || {}, guess = median(boxes.map(b => Math.min(b[2] - b[0], b[3] - b[1]))) / 0.15, sx = ok(s.x) ? s.x : ok(s.y) ? s.y : guess, sy = ok(s.y) ? s.y : sx;
    const every = [...boxes, ...gaps.map(o => sorted(o.rect))], x0 = Math.min(...every.map(b => b[0])), y0 = Math.min(...every.map(b => b[1]));
    const X = x => (x - x0) / sx * UNIT, Y = y => (y - y0) / sy * UNIT, cm = b => [X(b[0]), Y(b[1]), X(b[2]), Y(b[3])];
    if (Math.max(...every.map(b => X(b[2])), ...every.map(b => Y(b[3]))) > MOST.size * UNIT) throw new Error('The scale is not right: the home would be more than 100 m long.');

    // Ends that stop up to 15 cm short of the next wall are closed
    const lie = b => b[3] - b[1] > b[2] - b[0], reach = 0.15 * UNIT;
    let walls = tidyJoints(boxes.map(cm).map(b => frame(b, lie(b))), reach);
    const openings = gaps.map(o => ({ ...frame(cm(sorted(o.rect)), lie(cm(sorted(o.rect)))), type: o.type, leaf: Array.isArray(o.leaf) && o.leaf.length === 2 && o.leaf.every(Number.isFinite) ? [X(o.leaf[0]), Y(o.leaf[1])] : null }));
    openings.forEach(o => [1, -1].forEach(dir => { const hit = ahead(o, dir, walls); if (hit && hit.d > 0 && hit.d <= reach) { if (dir > 0) o.a1 = hit.f.a0; else o.a0 = hit.f.a1; } }));

    const names = list(rooms).filter(r => r && Array.isArray(r.at) && r.at.length === 2 && r.at.every(Number.isFinite)).slice(0, MOST.rooms).map(r => {
      const name = tidyText(r.name).slice(0, 40) || 'Room';
      return { name, type: ROOM_KINDS.includes(r.type) ? r.type : roomType(name), x: X(r.at[0]), y: Y(r.at[1]), size: null };
    });
    const t = median(walls.map(thick));
    let all = closeLeaks(walls, openings, names, UNIT, t);
    all = [...all, ...splitNames(walls, all, names, t, UNIT, true)];
    const { map, list: free } = regionsOf(draftOf(walls, all, names)), used = new Set(), out = [];
    const m = v => +(v / UNIT).toFixed(3), size = [Math.max(...[...walls, ...all].map(o => boxOf(o)[2])), Math.max(...[...walls, ...all].map(o => boxOf(o)[3]))];
    names.forEach(l => {
      const r = free.find(o => o.labels.includes(l));
      if (r && used.has(r)) return; // two names on one spot: the first one keeps the room
      let box = r && r.box, at = r && r.at, area = r && r.area;
      if (r) used.add(r);
      else {
        // Still open to the outside: as far as the nearest walls, at most 3 m each way
        if (map.at(l.x, l.y) !== 1 || l.x <= 0 || l.y <= 0 || l.x >= size[0] || l.y >= size[1]) return;
        const o = v => { const a = v ? l.y : l.x, c = v ? l.x : l.y; let lo = Math.max(0, a - 3 * UNIT), hi = Math.min(size[v ? 1 : 0], a + 3 * UNIT); [...walls, ...all].forEach(q => { const f = frame(boxOf(q), v); if (c < f.c0 || c > f.c1) return; if (f.a1 <= a) lo = Math.max(lo, f.a1); else if (f.a0 >= a) hi = Math.min(hi, f.a0); }); return [lo, hi]; };
        const [a0, a1] = o(false), [b0, b1] = o(true);
        box = [a0, b0, a1, b1]; at = [(a0 + a1) / 2, (b0 + b1) / 2]; area = (a1 - a0) * (b1 - b0);
        if (Math.min(a1 - a0, b1 - b0) < 0.6 * UNIT || out.some(q => shared(q.box[0] * UNIT, q.box[2] * UNIT, a0, a1) > 1 && shared(q.box[1] * UNIT, q.box[3] * UNIT, b0, b1) > 1)) return;
      }
      if (Math.min(box[2] - box[0], box[3] - box[1]) < MOST.room * UNIT) return; // a shaft or a niche
      const cut = r && r.cut ? { corner: r.cut.corner, w: m(r.cut.w), l: m(r.cut.l) } : null;
      out.push({ id: `room${out.length + 1}`, name: l.name, type: l.type, box: box.map(m), cut, area: +(area / UNIT / UNIT).toFixed(2), at: at.map(m) });
    });
    const slanted = list(d.slanted).slice(0, MOST.slanted).filter(l => Array.isArray(l) && l.length === 4 && l.every(Number.isFinite)).map(l => [X(l[0]), Y(l[1]), X(l[2]), Y(l[3])].map((v, i) => m(lim(v, 0, size[i % 2]))));
    const plan = {
      ...(slanted.length ? { slanted } : {}),
      size: size.map(m), height: Number.isFinite(height) ? lim(height, 2, 6) : 2.9,
      walls: walls.map(o => boxOf(o).map(m)).filter(isBox),
      openings: all.map(o => ({ type: o.type, rect: boxOf(o).map(m), leaf: o.leaf ? o.leaf.map(m) : null })).filter(o => isBox(o.rect)),
      rooms: out
    };
    const wrong = check(plan);
    if (wrong.length) throw new Error(`This plan cannot be built: ${wrong[0]}.`);
    return plan;
  }

  // What is wrong with a plan in metres: an empty list when nothing is
  function check(plan) {
    const bad = [], say = (ok, text) => { if (!ok) bad.push(text); }, [W, L] = (plan && plan.size) || [], within = b => isBox(b) && b[0] >= -0.01 && b[1] >= -0.01 && b[2] <= W + 0.01 && b[3] <= L + 0.01;
    if (!(W > 0 && L > 0 && Array.isArray(plan.walls) && Array.isArray(plan.openings) && Array.isArray(plan.rooms))) return ['the plan is not complete'];
    say(plan.walls.length && plan.walls.every(within), 'a wall is outside the building');
    say(plan.openings.every(o => OPENINGS.includes(o.type) && within(o.rect)), 'an opening is outside the building');
    const ids = new Set(plan.rooms.map(r => r.id));
    say(ids.size === plan.rooms.length && [...ids].every(id => /^[a-z0-9]{4,20}$/.test(id)), 'two rooms have the same id');
    plan.rooms.forEach(r => {
      const [w, l] = isBox(r.box) ? [r.box[2] - r.box[0], r.box[3] - r.box[1]] : [0, 0];
      say(within(r.box) && ROOM_KINDS.includes(r.type) && r.area > 0 && r.area <= w * l + 0.05, `${r.name} has no clear size`);
      say(!r.cut || (r.cut.w > 0 && r.cut.l > 0 && r.cut.w < w && r.cut.l < l), `${r.name} has a wrong corner`);
      say(r.at[0] > r.box[0] && r.at[0] < r.box[2] && r.at[1] > r.box[1] && r.at[1] < r.box[3] && !plan.walls.some(b => r.at[0] > b[0] && r.at[0] < b[2] && r.at[1] > b[1] && r.at[1] < b[3]), `the middle of ${r.name} is in a wall`);
    });
    return bad;
  }

  return { read, regions, toPlan, check, parseLength, parseSize, sizesOf, roomType, MOST };
})();
if (typeof module !== 'undefined') module.exports = PlanReader;
// Started as a worker by planscreen.js: one picture in, one draft out
if (typeof window === 'undefined' && typeof importScripts === 'function') self.onmessage = e => { try { postMessage({ draft: PlanReader.read(e.data) }); } catch (err) { postMessage({ error: err.message }); } };
