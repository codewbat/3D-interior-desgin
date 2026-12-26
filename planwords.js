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
  const CDN = 'https://cdn.jsdelivr.net/npm/', LIMIT = 40000, LOAD_LIMIT = 60000;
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
  // One side of a size in feet: [feet, inches], or null. weak: a mark must have got lost, so it is worth less
  function feet(text) {
    const s = text.trim().replace(/[OoQD]/g, '0').replace(/[Il|!]/g, '1'), ok = (f, i, weak) => (f > 1 && f <= 60 && i < 12 ? { f, i, weak, mark: /['"]/.test(s), dash: /\d ?- ?\d/.test(s) } : null);
    const m = /^(\d{1,2}) ?['"-]? ?-? ?(?:(\d{1,2}) ?['"]{0,2})?$/.exec(s);
    if (m && (m[2] === undefined || /^\d{1,2} ?['" -]/.test(s))) { const r = ok(+m[1], +(m[2] || 0), false); if (r) return r; }
    const n = /^(\d{2,4}) ?['"]{0,2}$/.exec(s), d = n && n[1]; // 7'6" read as 76", 17'6" as 176"
    return d && !(d.length > 3 && +d.slice(2) < 10) ? ok(+d.slice(0, d.length === 2 ? 1 : 2), +d.slice(d.length === 2 ? 1 : 2), true) : null;
  }
  // What a line says: { s, kind: 'size' | 'length' | 'name' } or null for rubbish. sure: 0 to 100 from the reading program.
  // loose: a size without any mark, which counts only when the rest of the plan is in feet or a name stands beside it
  function fix(raw, sure = 100) {
    const s = String(raw == null ? '' : raw).slice(0, 80).replace(/[’‘`´′°ʹ]/g, "'").replace(/[“”″]|''/g, '"').replace(/[—–_~]/g, '-').replace(/(\d ?['"]?m?m?) ?(?:in ?to|by) ?(?=\d)/i, '$1 X ').replace(/\s+/g, ' ').trim(), N = "[\\dOoQDIl|!ZzSs$B&Gb]";
    let m = new RegExp(`^\\W*(${N}{3,5}) ?(?:mm)? ?[xX×*%K] ?(${N}{3,5}?g?)(?: ?mm)?\\W*$`).exec(s);
    if (m && (m[1] + m[2]).replace(/\D/g, '').length >= (m[1] + m[2]).length / 2) {
      const [a, b] = [m[1], m[2]].map(digits); // a last g is a 0 with something under it
      return [a, b].every(v => +v >= 500 && +v <= 20000) ? { s: `${a} X ${b}`, kind: 'size' } : null; // a digit too many or too few would only confuse
    }
    // Metres and bare numbers with a point: 17.6 can be 17 feet 6 inches, which the plan reader decides
    m = /^\W*(\d{1,2}(?:[.,]\d{1,2})?) ?(m?) ?[xX×*] ?(\d{1,2}(?:[.,]\d{1,2})?) ?(m?)\W*$/.exec(s);
    if (m && (m[2] || m[4] || /[.,]\d/.test(m[1] + m[3]))) { const u = m[2] || m[4] ? ' m' : ''; return { s: `${m[1].replace(',', '.')}${u} X ${m[3].replace(',', '.')}${u}`, kind: 'size' }; }
    // Feet and inches lose their small marks first
    m = /^[^\dOIl|]*([\dOoQDIl|!'" -]+?) ?[xX×*] ?([\dOoQDIl|!'" -]+?)[^\d'"]*$/.exec(s);
    if (m && /\d/.test(m[1]) && /\d/.test(m[2])) {
      const p = feet(m[1]), q = feet(m[2]);
      if (!p || !q) return null;
      const marked = p.mark || q.mark || (p.dash && q.dash);
      if (!marked && (p.weak || q.weak)) return null;
      const say = v => (marked || v.i ? `${v.f}'-${v.i}"` : `${v.f}`);
      return { s: `${say(p)} X ${say(q)}`, kind: 'size', ...(p.weak || q.weak ? { weak: true } : {}), ...(marked ? {} : { loose: true }) };
    }
    if (/^\d{4,5}$|^\d{1,2}'(?:-?\d{1,2}"?)?$/.test(s) && sure >= 60) return { s, kind: 'length' };
    // Names: every word must be one that rooms have, or be read very clearly
    const parts = s.toUpperCase().replace(/[^A-Z0-9.|\/&' -]/g, ' ').split(/[\s/&-]+/).filter(p => /[A-Z0-9]/.test(p));
    for (let i = 0; i < parts.length - 1; i++) if (parts[i].length + parts[i + 1].length > 4 && !roomWord(parts[i]) && !roomWord(parts[i + 1]) && roomWord(parts[i] + parts[i + 1])) parts.splice(i, 2, parts[i] + parts[i + 1]); // K TCHEN
    const known = parts.map(p => (/^\d$/.test(p) ? p : roomWord(p)));
    if (sure < 60 && known.some((w, i) => w !== parts[i].replace(/\W/g, ''))) return null; // half guessed by the program, half by us: too little
    const hits = known.filter(w => w && !/^\d$/.test(w)), lost = parts.filter((p, i) => !known[i]);
    if (hits.length && lost.every(p => p.length < 3 || hits.join('').length > p.length)) return { s: known.filter(Boolean).join(' ').replace(/^BED( \d)?$/, 'BEDROOM$1').replace(/^BED ?ROOM$/, w => (/^M[. ]/.test(s.toUpperCase()) ? 'MASTER BEDROOM' : w)), kind: 'name' };
    return sure >= 88 && /^[A-Z][A-Z. ]{3,30}$/i.test(s) && parts.some(p => p.length > 3) ? { s: s.toUpperCase(), kind: 'name', odd: true } : null; // odd: a word that is not known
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
    const small = list.filter(b => b.n > 2).map(turned), all = small.filter(o => o.b.n > 5), high = o => o.c1 - o.c0, wide = o => o.a1 - o.a0;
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
      const marks = small.filter(o => !l.includes(o) && high(o) <= H * 0.72 && wide(o) < H && o.a0 > a0 - H * 0.6 && o.a1 < a1 + H * 0.8 && o.c0 >= c0 - 2 && o.c1 <= c1 + 2); // points, inch marks, dashes
      // Foot and inch marks are small and high up. Their places are sure where the reading program is not: DD'D"D is 17'6"x
      const ticks = marks.filter(o => o.b.n > 3 && high(o) >= H * 0.15 && o.c1 < c0 + H * 0.62 && o.c0 < c0 + H * 0.25 && wide(o) < H * 0.5), form = [...l.map(o => ({ o, k: 'D' })), ...ticks.map(o => ({ o, k: wide(o) > H * 0.27 ? '"' : "'" }))].sort((p, q) => p.o.a0 - q.o.a0).map(p => p.k).join('').replace(/''/g, '"');
      const last = Math.max(a1, ...ticks.map(o => o.a1)); // the mark at the end belongs to the line
      return { up, H, n: l.length, form, ids: new Set([...l, ...marks].map(o => o.b.id)), box: up ? [c0, -last, c1, -a0] : [a0, c0, last, c1] };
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

  // The letters as read, the marks as seen: 176" x 11 with DD'D"DDD' is 17'6"x11'
  function join(raw, form) {
    const letters = String(raw || '').replace(/[^\dA-Za-z×|!$&]/g, '');
    if (!/['"]/.test(form || '') || letters.length !== form.replace(/['"]/g, '').length || /[.,]\d/.test(raw) || !/^[\dOoQDIl|!]+[xX×][\dOoQDIl|!]+$/.test(letters)) return null;
    let i = 0;
    return form.replace(/D/g, () => letters[i++]);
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
    const ended = new Promise(ok => { end = () => { over = true; ok(null); }; }), mine = end;
    let late = false, timer = setTimeout(() => { late = true; mine(); }, LOAD_LIMIT);
    if (signal) signal.addEventListener('abort', mine);
    try {
      const { width: w, height: h } = canvas, dots = canvas.getContext('2d').getImageData(0, 0, w, h).data, grey = new Uint8Array(w * h);
      for (let i = 0; i < grey.length; i++) grey[i] = (dots[i * 4] * 77 + dots[i * 4 + 1] * 150 + dots[i * 4 + 2] * 29) >> 8;
      const levels = levelsOf(grey), pic = { grey, w, h, dark: levels.dark * 0.6, light: levels.light }, todo = places(levels.flatMap(v => look(grey, w, h, v)));
      if (!todo.length) return [];
      tell('load', 0);
      const gaveUp = () => { if (late) throw new Error('the reading program did not load in time'); return []; }; // not the same as a picture without words
      const code = await Promise.race([load(), ended]);
      if (over) return gaveUp();
      const making = window.Tesseract.createWorker('eng', 1, { workerPath: code, langPath: LETTERS[0], workerBlobURL: false, cacheMethod: 'none', errorHandler: () => {} });
      making.then(k => { if (over) k.terminate(); }, () => {});
      worker = await Promise.race([making, ended]);
      if (over) return gaveUp();
      await Promise.race([worker.setParameters({ tessedit_pageseg_mode: '7', user_defined_dpi: '150' }), ended]); // 7: one line
      const one = async (c, form) => {
        const r = await Promise.race([worker.recognize(c), ended]), marked = r && fix(join(r.data.text, form), r.data.confidence), t = marked || r && fix(r.data.text, r.data.confidence);
        const sure = r && (marked ? Math.max(82, r.data.confidence) : r.data.confidence * (t && t.weak ? 0.4 : t && t.loose ? 0.6 : 1));
        return t && (t.kind !== 'size' || sure >= 30) ? { ...t, sure, raw: r.data.text.trim() } : null;
      };
      clearTimeout(timer); timer = setTimeout(mine, LIMIT); // a slow line must not take the time for reading
      // Every line once, then again those that are not clear yet: on a slow computer, or when it is stopped, something is known of all of them
      const jobs = todo.map(p => {
        const shape = p.lines.some(l => l.n > 3), tries = levels.flatMap(v => { const of = p.lines.filter(l => l.level === v); return of.length ? [{ level: v, at: of[0].at, form: of.length === 1 ? of[0].form : '', ids: new Set(of.flatMap(l => [...l.ids])) }] : []; });
        // Then stretched, and last with what stands around it: a letter may hang on something dark
        return { p, shape, got: [], tries: [...tries, { ...tries[0], wide: 1.3 }, { top: Math.max(levels[0], Math.min(...tries.map(t => t.level))) * 1.25 }, { top: levels[1] }] };
      });
      let open = jobs;
      while (open.length && !over) {
        for (const j of open) {
          const t0 = j.tries.shift();
          if (!t0 || (!t0.level && ((!j.got.length && !j.shape) || j.got.length > 1))) { j.done = true; continue; } // not worth it, or clear enough
          const t = await one(copy(pic, j.p, t0), t0.form);
          if (over) break;
          if (t) j.got.push(t);
          j.done = !!t && t.sure >= 80 && ((!t.odd && j.got.filter(o => o.s === t.s).length > 1) || (t.kind === 'name' && good(t))); // a number must be read twice
          tell('read', jobs.filter(o => o.done).length / jobs.length);
        }
        open = open.filter(j => !j.done);
      }
      jobs.forEach(({ p, got }) => {
        const best = choose(got), t = best && { s: best.s, x: (p.box[0] + p.box[2]) / 2, y: (p.box[1] + p.box[3]) / 2, w: p.box[2] - p.box[0], h: p.box[3] - p.box[1], ...best, up: p.up, H: p.H };
        if (t && !out.some(o => Math.abs(o.x - t.x) < (o.w + t.w) * 0.3 && Math.abs(o.y - t.y) < (o.h + t.h) * 0.3)) out.push(t); // the same words found twice
      });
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
    // 7 X 4 in a plan with 12' X 10' is 7' X 4'
    const inFeet = list.some(t => t.kind !== 'name' && !t.loose && /'/.test(t.s)), said = t => ({ ...t, s: t.loose && inFeet ? t.s.replace(/^(\d+) X (\d+)$/, "$1'-0\" X $2'-0\"") : t.s });
    list = list.filter(t => !t.loose || inFeet || list.some(o => o.kind === 'name' && by(t, o))).map(said);
    return list.filter(t => t.kind !== 'name' || (t.sure >= 75 && t.s.length > 2) || list.some(o => o.kind === 'size' && by(t, o))).map(({ s, x, y, w, h }) => ({ s, x, y, w, h }));
  }

  return { read, stop, fix, join, look, places, choose, proven };
})();
if (typeof module !== 'undefined') module.exports = PlanWords;
