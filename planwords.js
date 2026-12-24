// ============================================================================
// PLAN WORDS: names and sizes of rooms read out of a picture
//
// Only used when a file has no text of its own. Everything happens on this device:
// the reading program (Tesseract.js, Apache-2.0) is fetched, the picture is never sent.
// Order of work: find dark spots of letter size, put them together to lines, across and
// up the page, copy each line alone onto white paper, enlarged, and have only those
// read. Then the usual mistakes are put right and everything that is no room name,
// size or length is dropped.
// ============================================================================
const PlanWords = (() => {
  const CDN = 'https://cdn.jsdelivr.net/npm/', LIMIT = 40000;
  const CODE = [`${CDN}tesseract.js@6.0.1/dist/tesseract.min.js`, 'sha384-r1ru3tcf6FhnCFR4B7pIFG+BhFF9LlFtz/P1y4pblWn3AGs9y3lBx5SKLNf4+rED'];
  // The worker is started from checked copies: first the core, then the program that uses it
  const PARTS = [
    [`${CDN}tesseract.js-core@6.0.0/tesseract-core-simd-lstm.wasm.js`, 'sha384-IXa0WOg/XVLE+nXJvEIMHDDzgqsdVFjNLBKIewFWZ5Xn6//0VfHM6vWV9ziK+psu'],
    [`${CDN}tesseract.js@6.0.1/dist/worker.min.js`, 'sha384-Xz8ctHtZgH/eWwOqd6igOU/kepnilz4dowW84REE2KL9DtDbxEnd/xxYhzBhNCzd']
  ];
  const LETTERS = [`${CDN}@tesseract.js-data/eng@1.0.0/4.0.0_best_int`, 'sha384-JI+fraGAoc5GBGIliuqzHRnP1nJyrukg5ggNSBv/TO+YOVj+6Te6XXQOx7ia10xq'];

  // ------------------------------------------------------------------- words
  const WORDS = `BEDROOM BED ROOM MASTER GUEST KIDS CHILDREN BATH BATHROOM TOILET W.C. WC POWDER KITCHEN PANTRY LIVING HALL LOUNGE DRAWING DINING FAMILY LOBBY STUDY OFFICE LIBRARY
    BALCONY WASH UTILITY PASSAGE CORRIDOR FOYER ENTRY ENTRANCE STORE POOJA PUJA PRAYER TERRACE VERANDAH VERANDA SITOUT DECK DRESS DRESSING CLOSET WARDROBE GARAGE PARKING PORCH STAIR STAIRCASE LIFT DUCT SHAFT LAUNDRY COURTYARD GARDEN SERVANT AREA`.split(/\s+/);
  // How many letters must change to make one word of the other; look-alikes count half
  const TWINS = ['O0QDC', 'I1L|T', 'S5', 'B83', 'Z27', 'G6C', 'A4', 'UVW', 'MNH', 'EF', 'RK', 'PF'];
  const alike = (a, b) => (a === b ? 0 : TWINS.some(t => t.includes(a) && t.includes(b)) ? 0.5 : 1);
  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + alike(a[i - 1], b[j - 1])); row = next; }
    return row[b.length];
  }
  function roomWord(s) {
    if (/^W[.,]? ?[C6G(][.,]?$/.test(s)) return 'WC';
    let best = null;
    WORDS.forEach(w => { const d = distance(s, w); if (!best || d < best.d) best = { w, d }; });
    return best.d <= (s.length < 4 ? 0 : s.length < 6 ? 1 : s.length * 0.3) ? best.w : null;
  }

  // Digits that were taken for letters. Only for text that is a size already by its shape.
  const digits = s => s.replace(/g$/, '0').replace(/[OoQD]/g, '0').replace(/[Il|!]/g, '1').replace(/[Zz]/g, '2').replace(/[Ss$]/g, '5').replace(/[B&]/g, '8').replace(/[Gb]/g, '6');
  // What a line says: { s, kind: 'size' | 'length' | 'name' } or null for rubbish. sure: 0 to 100 from the reading program
  function fix(raw, sure = 100) {
    const s = String(raw == null ? '' : raw).slice(0, 80).replace(/[’‘`´]/g, "'").replace(/[“”″]|''/g, '"').replace(/[—–_~]/g, '-').replace(/\s+/g, ' ').trim(), N = "[\\dOoQDIl|!ZzSs$B&Gb]";
    let m = new RegExp(`^\\W*(${N}{3,5}) ?(?:mm)? ?[xX×*%K] ?(${N}{3,5}?g?)(?: ?mm)?\\W*$`).exec(s);
    if (m && (m[1] + m[2]).replace(/\D/g, '').length >= (m[1] + m[2]).length / 2) {
      const [a, b] = [m[1], m[2]].map(digits); // a last g is a 0 with something under it
      return [a, b].every(v => +v >= 500 && +v <= 20000) ? { s: `${a} X ${b}`, kind: 'size' } : null; // a digit too many or too few would only confuse
    }
    // 13'-0" loses its small marks first; the dash is enough when some mark is left
    const foot = "(\\d{1,2}) ?(?:['\"] ?-?|-) ?(?:(\\d{1,2}) ?[\"']?)?", f = new RegExp(`^\\W*${foot} ?[xX×*] ?${foot}\\W*$`).exec(s);
    if (f && /['"]/.test(s)) return +(f[2] || 0) < 12 && +(f[4] || 0) < 12 && +f[1] > 1 && +f[3] > 1 ? { s: `${+f[1]}'-${+(f[2] || 0)}" X ${+f[3]}'-${+(f[4] || 0)}"`, kind: 'size' } : null;
    m = /^\W*(\d{1,2}[.,]\d{1,2}) ?m? ?[xX×*] ?(\d{1,2}[.,]\d{1,2}) ?m?\W*$/.exec(s);
    if (m) return { s: `${m[1].replace(',', '.')} m X ${m[2].replace(',', '.')} m`, kind: 'size' };
    if (/^\d{4,5}$|^\d{1,2}'(?:-?\d{1,2}"?)?$/.test(s) && sure >= 60) return { s, kind: 'length' };
    // Names: every word must be one that rooms have, or be read very clearly
    const parts = s.toUpperCase().replace(/[^A-Z0-9.|\/&' -]/g, ' ').split(/[\s/&-]+/).filter(p => /[A-Z0-9]/.test(p)), known = parts.map(p => (/^\d$/.test(p) ? p : roomWord(p)));
    if (sure < 60 && known.some((w, i) => w !== parts[i].replace(/\W/g, ''))) return null; // half guessed by the program, half by us: too little
    const hits = known.filter(w => w && !/^\d$/.test(w)), lost = parts.filter((p, i) => !known[i]);
    if (hits.length && lost.every(p => p.length < 3 || hits.join('').length > p.length)) return { s: known.filter(Boolean).join(' ').replace(/^BED( \d)?$/, 'BEDROOM$1'), kind: 'name' };
    return sure >= 88 && /^[A-Z][A-Z. ]{3,30}$/i.test(s) && parts.some(p => p.length > 3) ? { s: s.toUpperCase(), kind: 'name' } : null;
  }

  // ------------------------------------------------------------------- lines
  // Connected dark dots. at: which spot each dot belongs to, from 1
  function spots(grey, w, h, level) {
    const at = new Int32Array(w * h), list = [], stack = [];
    for (let s = 0; s < at.length; s++) {
      if (at[s] || grey[s] >= level) continue;
      const b = { id: list.length + 1, x0: w, y0: h, x1: 0, y1: 0, n: 0 };
      stack.push(s); at[s] = b.id;
      while (stack.length) {
        const i = stack.pop(), x = i % w, y = (i / w) | 0;
        b.n++; if (x < b.x0) b.x0 = x; if (y < b.y0) b.y0 = y; if (x >= b.x1) b.x1 = x + 1; if (y >= b.y1) b.y1 = y + 1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !at[j] && grey[j] < level) { at[j] = b.id; stack.push(j); } }
      }
      list.push(b);
    }
    return { at, list };
  }

  // Letters of one height side by side. up: the same for text written up the page
  function linesOf(list, side, up) {
    const most = Math.max(24, side * 0.035), turned = b => (up ? { b, a0: -b.y1, a1: -b.y0, c0: b.x0, c1: b.x1 } : { b, a0: b.x0, a1: b.x1, c0: b.y0, c1: b.y1 });
    const all = list.filter(b => b.n > 5).map(turned), high = o => o.c1 - o.c0, wide = o => o.a1 - o.a0;
    const letters = all.filter(o => high(o) >= 8 && high(o) <= most && wide(o) <= high(o) * 3.2 && o.b.n > high(o) * 1.2 && o.b.n < wide(o) * high(o) * 0.92 + 8).sort((p, q) => p.a0 - q.a0), lines = [];
    letters.forEach(o => {
      let best = null;
      lines.forEach(l => {
        const e = l[l.length - 1], H = Math.max(high(e), high(o)), gap = o.a0 - e.a1;
        if (gap > H * 1.25 || gap < -H * 0.3 || Math.min(high(e), high(o)) < H * 0.5 || Math.min(e.c1, o.c1) - Math.max(e.c0, o.c0) < Math.min(high(e), high(o)) * 0.8) return;
        if (!best || gap < best.gap) best = { l, gap };
      });
      if (best) best.l.push(o); else lines.push([o]);
    });
    return lines.filter(l => l.length > (up ? 2 : 1)).map(l => {
      const H = l.map(high).sort((a, b) => a - b)[l.length >> 1], c0 = Math.min(...l.map(o => o.c0)), c1 = Math.max(...l.map(o => o.c1)), a0 = l[0].a0, a1 = Math.max(...l.map(o => o.a1));
      const marks = all.filter(o => !l.includes(o) && high(o) <= H * 0.72 && wide(o) < H && o.a0 > a0 - H * 0.6 && o.a1 < a1 + H * 0.6 && o.c0 >= c0 - 2 && o.c1 <= c1 + 2); // points, inch marks, dashes
      return { up, H, n: l.length, ids: new Set([...l, ...marks].map(o => o.b.id)), box: up ? [c0, -a1, c1, -a0] : [a0, c0, a1, c1] };
    });
  }

  // Lines at one level of darkness; letters of a good line across are not used for one up the page
  function look(grey, w, h, level) {
    const { at, list } = spots(grey, w, h, level), side = Math.max(w, h), across = linesOf(list, side, false), used = new Set(across.filter(l => l.n > 3).flatMap(l => [...l.ids]));
    return [...across, ...linesOf(list.filter(b => !used.has(b.id)), side, true)].map(l => ({ ...l, at, level }));
  }

  // The same line is often whole at one level and in pieces at another: all of them make one place
  function places(found) {
    const span = p => (p.up ? [p.box[1], p.box[3], p.box[0], p.box[2]] : [p.box[0], p.box[2], p.box[1], p.box[3]]), out = found.map(l => ({ up: l.up, H: l.H, n: l.n, box: [...l.box], lines: [l] }));
    const same = (p, q) => { const [a0, a1, c0, c1] = span(p), [b0, b1, d0, d1] = span(q); return p.up === q.up && Math.min(c1, d1) - Math.max(c0, d0) > Math.min(c1 - c0, d1 - d0) * 0.7 && Math.max(a0, b0) - Math.min(a1, b1) < Math.min(p.H, q.H) * 1.1 && Math.abs(p.H - q.H) < p.H * 0.4; };
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const p = out[i], q = out[j];
      if (!same(p, q)) continue;
      p.box = [0, 1, 2, 3].map(k => (k < 2 ? Math.min : Math.max)(p.box[k], q.box[k])); p.n = Math.max(p.n, q.n); p.lines.push(...q.lines);
      out.splice(j, 1); j = i;
    }
    return out.sort((p, q) => q.n - p.n).slice(0, 150);
  }

  // ----------------------------------------------------------------- reading
  const paper = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const levelsOf = grey => {
    const n = new Float64Array(256), at = part => { let sum = 0; for (let v = 0; v < 256; v++) { sum += n[v]; if (sum > grey.length * part) return v; } return 255; };
    grey.forEach(v => n[v]++);
    const dark = at(0.004), light = Math.max(at(0.5), dark + 60);
    return Object.assign([0.35, 0.2, 0.5, 0.7].map(k => dark + (light - dark) * k), { dark, light });
  };
  // One place as a picture of its own, letters 44 dots high, reading from left to right.
  // level: only the letters found there; without it the picture as it is, a little wider, with everything lighter than top as paper.
  // wide: narrow letters are easier to tell apart when they are stretched
  function copy({ grey, w, h, dark, light }, p, { level, ids, at, top = Math.min(level * 1.5, light * 0.96), wide = 1 }) {
    const grow = level === undefined ? 1.3 * p.H : 2, side = p.H * 0.35, [gx, gy] = p.up ? [side, grow] : [grow, side];
    const x0 = Math.max(0, Math.floor(p.box[0] - gx)), y0 = Math.max(0, Math.floor(p.box[1] - gy)), x1 = Math.min(w, Math.ceil(p.box[2] + gx)), y1 = Math.min(h, Math.ceil(p.box[3] + gy)), W = x1 - x0, H = y1 - y0;
    const c = paper(W, H), x = c.getContext('2d'), d = x.createImageData(W, H);
    const mine = i => ids.has(at[i]);
    for (let Y = 0, q = 0; Y < H; Y++) for (let X = 0; X < W; X++, q += 4) {
      const i = (Y + y0) * w + X + x0, on = level === undefined || mine(i) || (X && mine(i - 1)) || (X < W - 1 && mine(i + 1)) || (Y && mine(i - w)) || (Y < H - 1 && mine(i + w));
      d.data[q] = d.data[q + 1] = d.data[q + 2] = on ? Math.min(255, Math.max(0, (grey[i] - dark) / (top - dark) * 255)) : 255; d.data[q + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    const k = 44 / p.H, m = 16, out = paper((p.up ? H : W) * k * wide + 2 * m, (p.up ? W : H) * k + 2 * m), o = out.getContext('2d');
    o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height); o.imageSmoothingQuality = 'high';
    o.translate(m, m); o.scale(wide, 1);
    if (p.up) { o.translate(H * k, 0); o.rotate(Math.PI / 2); }
    o.drawImage(c, 0, 0, W * k, H * k);
    return out;
  }

  let parts = null, end = null; // fetched once; end() stops the reading that is going on
  function load() {
    const piece = ([url, integrity]) => fetch(url, { integrity }).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`not found: ${url}`))));
    const check = `{ const get = self.fetch; self.fetch = (url, o) => get(url, { ...o, ...(/traineddata/.test(url) ? { integrity: '${LETTERS[1]}' } : {}) }); }\n`; // what the worker fetches itself is checked too
    const script = window.Tesseract ? null : new Promise((ok, no) => { const s = document.createElement('script'); Object.assign(s, { src: CODE[0], integrity: CODE[1], crossOrigin: 'anonymous', onload: ok, onerror: () => { s.remove(); no(new Error('not loaded')); } }); document.head.append(s); });
    parts = parts || Promise.all([script, ...PARTS.map(piece)]).then(([, ...code]) => URL.createObjectURL(new Blob([check, ...code.flatMap(c => [c, '\n'])], { type: 'text/javascript' }))).catch(e => { parts = null; throw e; });
    return parts;
  }

  const stop = () => { if (end) end(); };

  // What was read until the end, the limit or stop(), whichever comes first
  async function read(canvas, { signal, progress } = {}) {
    stop();
    if (signal && signal.aborted) return [];
    const out = [], tell = (stage, done) => { if (progress) progress({ stage, done }); }; // stage: 'load' or 'read'; done: 0 to 1
    let worker = null, over = false;
    const ended = new Promise(ok => { end = () => { over = true; ok(null); }; }), mine = end, timer = setTimeout(mine, LIMIT);
    if (signal) signal.addEventListener('abort', mine);
    try {
      const { width: w, height: h } = canvas, dots = canvas.getContext('2d').getImageData(0, 0, w, h).data, grey = new Uint8Array(w * h);
      for (let i = 0; i < grey.length; i++) grey[i] = (dots[i * 4] * 77 + dots[i * 4 + 1] * 150 + dots[i * 4 + 2] * 29) >> 8;
      const levels = levelsOf(grey), pic = { grey, w, h, dark: levels.dark * 0.6, light: levels.light }, todo = places(levels.flatMap(v => look(grey, w, h, v)));
      if (!todo.length) return [];
      tell('load', 0);
      const code = await Promise.race([load(), ended]);
      if (over) return [];
      const making = window.Tesseract.createWorker('eng', 1, { workerPath: code, langPath: LETTERS[0], workerBlobURL: false, cacheMethod: 'none', errorHandler: () => {} });
      making.then(k => { if (over) k.terminate(); }, () => {});
      worker = await Promise.race([making, ended]);
      if (over) return [];
      await Promise.race([worker.setParameters({ tessedit_pageseg_mode: '7', user_defined_dpi: '150' }), ended]); // 7: one line
      const one = async c => { const r = await Promise.race([worker.recognize(c), ended]); const t = r && fix(r.data.text, r.data.confidence); return t && { ...t, sure: r.data.confidence, raw: r.data.text.trim() }; };
      for (let i = 0; i < todo.length && !over; i++) {
        const p = todo[i], got = [], shape = p.lines.some(l => l.n > 3);
        tell('read', i / todo.length);
        const tries = levels.flatMap(v => { const of = p.lines.filter(l => l.level === v); return of.length ? [{ level: v, at: of[0].at, ids: new Set(of.flatMap(l => [...l.ids])) }] : []; });
        // Then stretched, and last with what stands around it: a letter may hang on something dark
        for (const t0 of [...tries, { ...tries[0], wide: 1.3 }, { top: Math.max(levels[0], Math.min(...tries.map(t => t.level))) * 1.25 }, { top: levels[1] }]) {
          if (!t0.level && !got.length && !shape) break; // not worth it
          if (!t0.level && got.length > 1) break;
          const t = await one(copy(pic, p, t0));
          if (over) break;
          if (t) got.push(t);
          if (t && t.sure >= 80 && good(t) && (t.kind === 'name' || got.filter(o => o.s === t.s).length > 1)) break; // a number must be read twice
        }
        const best = choose(got);
        const t = best && { s: best.s, x: (p.box[0] + p.box[2]) / 2, y: (p.box[1] + p.box[3]) / 2, w: p.box[2] - p.box[0], h: p.box[3] - p.box[1], ...best, up: p.up, H: p.H };
        if (t && !out.some(o => Math.abs(o.x - t.x) < (o.w + t.w) * 0.3 && Math.abs(o.y - t.y) < (o.h + t.h) * 0.3)) out.push(t); // the same words found twice
      }
      tell('read', 1);
      return proven(out);
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', mine);
      over = true;
      if (worker) worker.terminate();
      if (end === mine) end = null;
    }
  }
  const good = t => (t.kind === 'size' ? /^\d{4,5} X \d{4,5}$|['m]/.test(t.s) : t.kind === 'name' && t.s.split(' ').every(q => WORDS.includes(q)) && t.s === t.raw.toUpperCase());
  // Of several readings of one line: the one that came most often, then the longest.
  // One that is a longer one without its first or last digit was cut off: 900 X 3000 is 3900 X 3000.
  function choose(got) {
    got = got.filter(t => t.kind === 'name' || !got.some(o => o.kind === 'size' && o.s.length > t.s.length && (o.s.startsWith(t.s) || o.s.endsWith(t.s))));
    const votes = t => got.filter(o => o.s === t.s).reduce((n, o) => n + o.sure, 0) + t.s.length * 12;
    return [...got].sort((a, b) => votes(b) - votes(a))[0] || null;
  }

  // Two letters, or a word read badly, may be a chair. It counts only with a size beside it, as rooms are lettered.
  function proven(list) {
    const across = t => (t.up ? [t.y, t.x] : [t.x, t.y]), by = (t, o) => { const [a, c] = across(t), [b, d] = across(o); return t.up === o.up && Math.abs(a - b) < o.H * 3 && Math.abs(c - d) < o.H * 2.6; };
    return list.filter(t => t.kind !== 'name' || (t.sure >= 75 && t.s.length > 2) || list.some(o => o.kind === 'size' && by(t, o))).map(({ s, x, y, w, h }) => ({ s, x, y, w, h }));
  }

  return { read, stop, fix, look, places, choose, proven };
})();
if (typeof module !== 'undefined') module.exports = PlanWords;
