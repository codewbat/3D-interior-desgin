// ============================================================================
// WINDOWS, DOORS AND TVs
// Windows: colour = curtain or blind, second colour = frame. Doors: colour = door,
// second colour = frame. All draw themselves at the size asked for. Loaded after
// furniture-tables.js, which adds the shared helpers to Furniture.kit.
// ============================================================================
(() => {
  const K = Furniture.kit;
  const { add, box, cyl, ball, lathe, tube, rod, rbox, sheet, metal, fabric, solid, wood, glow, G, black, FABRICS, WOODS, fitted, picture, light, pleated, sides, corners } = K;

  // ------------------------------------------------------------------ parts
  const frameOf = c => ((c >> 16) - (c & 255) > (c >> 16) * 0.25 && c !== 0xb9a27c ? wood(c, 0.5) : c === 0xb9a27c ? metal(c, 0.32) : solid(c, light(c) < 0.3 ? 0.38 : 0.45, 0.12));
  const brass = () => metal(0xb9a27c, 0.28);

  const sky = () => new THREE.MeshBasicMaterial({ map: picture('sky', 256, 256, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, 0, h), rnd = K.seeded(23);
    grad.addColorStop(0, '#86b8ea'); grad.addColorStop(0.6, '#dcedf9'); grad.addColorStop(0.72, '#e9f1ee'); grad.addColorStop(1, '#a5bd93');
    x.fillStyle = grad;
    x.fillRect(0, 0, w, h);
    // Soft clouds and a far line of trees
    for (let i = 0; i < 26; i++) { const cx = rnd() * w, cy = 30 + rnd() * 90, r = 12 + rnd() * 22, c = x.createRadialGradient(cx, cy, 0, cx, cy, r); c.addColorStop(0, 'rgba(255,255,255,.35)'); c.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = c; x.fillRect(0, 0, w, h); }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${96 + rnd() * 30},${128 + rnd() * 26},${92 + rnd() * 20},.5)`; x.beginPath(); x.arc(rnd() * w, 196 + rnd() * 14, 6 + rnd() * 12, 0, 7); x.fill(); }
    x.fillStyle = '#a3b98f';
    x.fillRect(0, 204, w, h);
  }) });

  // Pane from (x0, y0) to (x1, y1); the picture always shows its whole height
  const pane = (g, m, x0, y0, x1, y1, z) => add(g, new THREE.PlaneGeometry(x1 - x0, y1 - y0), m, (x0 + x1) / 2, (y0 + y1) / 2, z);
  // Four bars round a rectangle, t wide, their front at z + depth
  function rim(g, m, x0, y0, x1, y1, t, depth, z = 0) {
    [y0 + t / 2, y1 - t / 2].forEach(y => add(g, rbox(x1 - x0, t, depth, 0.005), m, (x0 + x1) / 2, y, z + depth / 2));
    [x0 + t / 2, x1 - t / 2].forEach(x => add(g, rbox(t, y1 - y0 - t * 1.6, depth, 0.005), m, x, (y0 + y1) / 2, z + depth / 2));
  }
  const sill = (g, m, w, y, out) => add(g, rbox(w, 0.035, out, 0.008), m, 0, y, out / 2);

  // Curtains on a rod over the whole width, or a folded blind; inner = width of the window itself
  function dress(g, color, option, w, h, inner, y0, y1) {
    if (option === 'plain') return;
    const c = fabric(color, 0.95);
    if (option === 'blind') {
      const folds = 4, drop = (y1 - y0) * 0.42;
      add(g, rbox(inner, 0.05, 0.05, 0.01), c, 0, y1 - 0.025, 0.1);
      add(g, sheet(2, folds * 6, (u, v) => { const t = (1 - v) * folds; return [(u - 0.5) * inner, y1 - 0.04 - (1 - v) * drop, 0.1 + 0.03 * Math.pow(t % 1 || (t ? 1 : 0), 1.6)]; }), c);
      add(g, rbox(inner, 0.02, 0.022, 0.006), c, 0, y1 - 0.045 - drop, 0.125);
      return;
    }
    const m = brass(), top = h - 0.03, each = Math.max(0.26, (w - inner) / 2 + inner * 0.1);
    add(g, rod([-w / 2 + 0.03, top, 0.1], [w / 2 - 0.03, top, 0.1], 0.012, 8), m);
    sides(s => {
      add(g, lathe([[0, -0.03], [0.02, -0.015], [0.024, 0], [0.012, 0.022], [0, 0.03]], 12), m, s * (w / 2 - 0.025), top, 0.1, 0, 0, Math.PI / 2);
      add(g, box(0.014, 0.014, 0.1), m, s * (w / 2 - 0.12), top, 0.05);
      const n = Math.max(3, Math.round(each / 0.085)), x = s * (w / 2 - 0.06 - each / 2);
      pleated(g, c, x, 0.0, top - 0.02, 0.12, each, { pleats: n, depth: 0.026 });
      for (let i = 0; i < n; i++) add(g, new THREE.TorusGeometry(0.019, 0.004, 5, 14), m, x + ((i + 0.5) / n - 0.5) * each, top - 0.006, 0.1, 0, Math.PI / 2);
    });
  }

  // The rectangle of the window itself inside the size of the whole item
  function hole(w, h, option, low = 0.1) {
    if (option !== 'curtain') return { inner: w - 0.06, y0: 0.035, y1: h };
    const inner = w > 0.9 ? w * 0.7 : w - 0.1;
    return { inner, y0: Math.min(low, h * 0.12), y1: h - Math.min(0.14, h * 0.1) };
  }

  // ---------------------------------------------------------------- windows
  const windowOf = draw => (color, [w, d, h], { color2, option }) => {
    const g = G(), f = frameOf(color2), o = hole(w, h, option), x = o.inner / 2;
    draw(g, f, o, x);
    sill(g, f, option === 'curtain' ? o.inner + 0.08 : w, o.y0 - 0.0175, option === 'curtain' ? 0.085 : 0.11);
    dress(g, color, option, w, h, o.inner, o.y0, o.y1);
    return g;
  };

  const sliding = windowOf((g, f, { inner, y0, y1 }, x) => {
    pane(g, sky(), -x + 0.03, y0 + 0.03, x - 0.03, y1 - 0.03, 0.014);
    rim(g, f, -x, y0, x, y1, 0.05, 0.07);
    const n = inner > 2.2 ? 3 : 2, sash = (inner - 0.1) / n + 0.02;
    for (let i = 0; i < n; i++) {
      const a = -x + 0.05 + i * (inner - 0.1 - sash) / Math.max(1, n - 1), z = i % 2 ? 0.032 : 0.012;
      rim(g, f, a, y0 + 0.05, a + sash, y1 - 0.05, 0.042, 0.024, z);
      add(g, rbox(0.014, 0.1, 0.014, 0.004), black(), i % 2 ? a + 0.021 : a + sash - 0.021, (y0 + y1) / 2, z + 0.03);
    }
  });

  const casement = windowOf((g, f, { inner, y0, y1 }, x) => {
    const n = Math.max(2, Math.round(inner / 0.62)), each = (inner - 0.08) / n, high = y1 - y0, top = high > 1 ? y1 - high * 0.26 : y1 - 0.04;
    pane(g, sky(), -x + 0.03, y0 + 0.03, x - 0.03, y1 - 0.03, 0.014);
    rim(g, f, -x, y0, x, y1, 0.05, 0.075);
    if (high > 1) add(g, rbox(inner - 0.06, 0.045, 0.07, 0.006), f, 0, top, 0.035);
    for (let i = 0; i < n; i++) {
      const a = -x + 0.04 + i * each;
      rim(g, f, a + 0.006, y0 + 0.045, a + each - 0.006, top - 0.016, 0.05, 0.034, 0.026);
      if (high > 1) rim(g, f, a + 0.006, top + 0.018, a + each - 0.006, y1 - 0.045, 0.036, 0.03, 0.02);
      const hx = i < n / 2 ? a + each - 0.03 : a + 0.03;
      add(g, rbox(0.022, 0.05, 0.014, 0.004), brass(), hx, y0 + high * 0.36, 0.066);
      add(g, rbox(0.014, 0.1, 0.014, 0.004), brass(), hx, y0 + high * 0.36 - 0.03, 0.08);
    }
  });

  // Half round head on straight sides
  function archShape(w, h, y = 0) {
    const s = new THREE.Shape(), r = w / 2, spring = Math.max(0.05, h - r), k = (h - spring) / r;
    s.moveTo(-r, y);
    s.lineTo(r, y);
    s.lineTo(r, y + spring);
    for (let i = 1; i <= 28; i++) { const a = i / 28 * Math.PI; s.lineTo(Math.cos(a) * r, y + spring + Math.sin(a) * r * k); }
    s.lineTo(-r, y);
    return s;
  }
  const archRim = (w, h, t, depth) => { const s = archShape(w, h); s.holes.push(archShape(w - 2 * t, h - 2 * t, t)); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); };

  const arched = windowOf((g, f, { inner, y0, y1 }) => {
    const high = y1 - y0, r = inner / 2, spring = y0 + Math.max(0.05, high - r), k = (y1 - spring) / r, glass = new THREE.ShapeGeometry(archShape(inner - 0.06, high - 0.06, 0.03));
    const uv = glass.attributes.uv, p = glass.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / inner + 0.5, p.getY(i) / high);
    add(g, glass, sky(), 0, y0, 0.014);
    add(g, archRim(inner, high, 0.055, 0.075), f, 0, y0, 0);
    add(g, rbox(inner - 0.08, 0.045, 0.06, 0.006), f, 0, spring, 0.034);
    add(g, box(0.05, spring - y0 - 0.06, 0.05), f, 0, (y0 + spring) / 2, 0.03);
    [-0.25, 0.25].forEach(x => add(g, box(0.02, spring - y0 - 0.06, 0.03), f, x * inner, (y0 + spring) / 2, 0.022));
    const rows = Math.max(1, Math.round((spring - y0) / 0.42));
    for (let i = 1; i < rows; i++) add(g, box(inner - 0.08, 0.02, 0.03), f, 0, y0 + (spring - y0) * i / rows, 0.022);
    for (let i = 1; i < 4; i++) { const a = i / 4 * Math.PI; add(g, rod([Math.cos(a) * r * 0.32, spring + Math.sin(a) * r * k * 0.32, 0.024], [Math.cos(a) * r * 0.93, spring + Math.sin(a) * r * k * 0.93, 0.024], 0.01, 6), f); }
    const hub = [];
    for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; hub.push([Math.cos(a) * r * 0.32, spring + Math.sin(a) * r * k * 0.32, 0.024]); }
    add(g, tube(hub, 0.011, 24, 6), f);
  });

  // Glazed double door down to the floor
  function french(color, [w, d, h], { color2, option }) {
    const g = G(), f = frameOf(color2), { inner, y1 } = { ...hole(w, h, option), ...(option === 'curtain' ? {} : { inner: w }) }, x = inner / 2, leaf = inner / 2 - 0.055, foot = 0.34;
    pane(g, sky(), -x + 0.05, 0.02, x - 0.05, y1 - 0.05, 0.014);
    rim(g, f, -x, 0, x, y1, 0.06, 0.085);
    sides(s => {
      const a = s < 0 ? -leaf - 0.002 : 0.002, b = a + leaf, c = (a + b) / 2, rows = Math.max(2, Math.round((y1 - foot) / 0.5));
      rim(g, f, a, 0.012, b, y1 - 0.055, 0.085, 0.04, 0.026);
      add(g, rbox(leaf - 0.1, foot - 0.03, 0.03, 0.004), f, c, foot / 2 + 0.03, 0.036);
      add(g, rbox(leaf - 0.22, foot - 0.17, 0.014, 0.005), f, c, foot / 2 + 0.05, 0.056);
      add(g, box(leaf - 0.12, 0.06, 0.036), f, c, foot + 0.03, 0.046);
      add(g, box(0.02, y1 - foot - 0.14, 0.026), f, c, (y1 + foot) / 2 - 0.02, 0.03);
      for (let i = 1; i < rows; i++) add(g, box(leaf - 0.14, 0.02, 0.026), f, c, foot + 0.05 + (y1 - foot - 0.18) * i / rows, 0.03);
      add(g, rbox(0.03, 0.18, 0.008, 0.003), brass(), s * 0.045, 1.02, 0.07);
      add(g, rod([s * 0.045, 1.05, 0.09], [s * 0.15, 1.05, 0.09], 0.009, 8), brass());
      add(g, rod([s * 0.045, 1.05, 0.066], [s * 0.045, 1.05, 0.094], 0.009, 8), brass());
    });
    dress(g, color, option, w, h, inner, 0.03, y1);
    return g;
  }

  // The wall cannot be cut open, so the bay comes into the room: a deep frame with
  // slanted side windows behind it and a cushioned seat
  function bay(color, [w, d, h], { color2, option }) {
    const g = G(), f = frameOf(color2), c = fabric(color, 0.9), side = 0.13, seat = Math.min(0.46, h * 0.24), top = h - 0.16, x1 = w / 2 - side, x0 = Math.max(x1 * 0.5, x1 - d * 0.75), back = 0.03, front = d - 0.05, view = sky();
    sides(s => add(g, rbox(side, h, d, 0.008), f, s * (w / 2 - side / 2), h / 2, d / 2));
    add(g, rbox(w - side * 1.9, 0.16, d, 0.008), f, 0, h - 0.08, d / 2);
    add(g, rbox(w + 0.05, 0.05, d + 0.03, 0.012), f, 0, h - 0.025, d / 2 + 0.015);
    // Seat with two doors under it
    add(g, box(w - side * 2, seat, d - 0.04), f, 0, seat / 2, d / 2 - 0.02);
    const n = Math.max(2, Math.round(w / 0.7)), dw = (w - side * 2) / n;
    for (let i = 0; i < n; i++) { const x = -w / 2 + side + dw * (i + 0.5); add(g, rbox(dw - 0.03, seat - 0.12, 0.016, 0.004), f, x, seat / 2 + 0.02, d - 0.034); add(g, rbox(dw - 0.15, seat - 0.22, 0.014, 0.004), f, x, seat / 2 + 0.02, d - 0.024); add(g, ball(0.012, 10, 8), brass(), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), seat * 0.72, d - 0.014); }
    add(g, rbox(w - side * 2 - 0.02, 0.09, d - 0.09, 0.034, 2), c, 0, seat + 0.045, d / 2 - 0.01);
    // Three window panels: the middle one flat, the sides slanting forward
    const y0 = seat + 0.02, panel = (ax, az, bx, bz) => {
      const p = G(), len = Math.hypot(bx - ax, bz - az), rows = 2;
      p.position.set((ax + bx) / 2, 0, (az + bz) / 2);
      p.rotation.y = -Math.atan2(bz - az, bx - ax);
      pane(p, view, -len / 2, y0, len / 2, top, 0);
      rim(p, f, -len / 2, y0, len / 2, top, 0.05, 0.045);
      const cols = Math.max(1, Math.round(len / 0.6));
      for (let i = 1; i < cols; i++) add(p, box(0.035, top - y0 - 0.08, 0.035), f, -len / 2 + len * i / cols, (y0 + top) / 2, 0.02);
      for (let i = 1; i < rows; i++) add(p, box(len - 0.08, 0.022, 0.03), f, 0, y0 + (top - y0) * 0.68, 0.018);
      g.add(p);
    };
    panel(-x0, back, x0, back);
    panel(-x1, front - 0.04, -x0, back);
    panel(x0, back, x1, front - 0.04);
    if (option !== 'plain') {
      sides(s => pleated(g, c, s * (x1 - 0.18), seat + 0.09, top, front - 0.03, 0.24, { pleats: 4, depth: 0.022, tie: 0.4, dir: s, squeeze: 0.45 }));
      sides(s => add(g, rbox(0.36, 0.36, 0.13, 0.062, 3), c, s * (x1 - 0.44), seat + 0.25, d * 0.34, -0.3, -s * 0.3, s * 0.08));
    }
    return g;
  }

  // Tilted slats in two or more shutters
  const louvred = windowOf((g, f, { inner, y0, y1 }, x) => {
    const n = Math.max(1, Math.round(inner / 0.5)), each = (inner - 0.07) / n, high = y1 - y0;
    pane(g, sky(), -x + 0.03, y0 + 0.03, x - 0.03, y1 - 0.03, 0.014);
    rim(g, f, -x, y0, x, y1, 0.045, 0.08);
    for (let i = 0; i < n; i++) {
      const a = -x + 0.035 + i * each, c = a + each / 2;
      rim(g, f, a + 0.004, y0 + 0.04, a + each - 0.004, y1 - 0.04, 0.05, 0.036, 0.028);
      const rows = Math.max(3, Math.min(26, Math.round((high - 0.18) / 0.075)));
      for (let r = 0; r < rows; r++) add(g, rbox(each - 0.1, 0.066, 0.009, 0.003), f, c, y0 + 0.09 + (high - 0.18) * (r + 0.5) / rows, 0.044, -0.62);
      add(g, rbox(0.012, high * 0.7, 0.01, 0.003), f, c, (y0 + y1) / 2, 0.078);
    }
  });

  // Floor to ceiling, thin dark frame
  function glassWall(color, [w, d, h], { color2, option }) {
    const g = G(), f = frameOf(color2), n = Math.max(1, Math.round(w / 1.3));
    pane(g, sky(), -w / 2 + 0.04, 0.05, w / 2 - 0.04, h - 0.05, 0.014);
    rim(g, f, -w / 2, 0, w / 2, h, 0.07, 0.1);
    for (let i = 1; i < n; i++) add(g, box(0.06, h - 0.1, 0.09), f, -w / 2 + w * i / n, h / 2, 0.045);
    if (h > 2.2) add(g, box(w - 0.1, 0.05, 0.075), f, 0, h * 0.76, 0.038);
    if (option === 'curtain') {
      add(g, box(w - 0.1, 0.03, 0.035), brass(), 0, h - 0.09, 0.1);
      sides(s => pleated(g, fabric(color, 0.95), s * (w / 2 - 0.05 - w * 0.09), 0.0, h - 0.1, 0.135, w * 0.18, { pleats: Math.max(4, Math.round(w * 0.18 / 0.085)), depth: 0.028 }));
    }
    return g;
  }

  // ------------------------------------------------------------------ doors
  function casing(g, f, w, h, t = 0.07, depth = 0.085) {
    sides(s => { add(g, rbox(t, h - t, depth, 0.006), f, s * (w / 2 - t / 2), (h - t) / 2, depth / 2); add(g, rbox(t * 0.35, h - t, 0.012, 0.004), f, s * (w / 2 - t * 0.75), (h - t) / 2, depth + 0.004); });
    add(g, rbox(w, t, depth, 0.006), f, 0, h - t / 2, depth / 2);
    add(g, rbox(w, t * 0.35, 0.012, 0.004), f, 0, h - t * 0.25, depth + 0.004);
  }
  // Lever handle on a plate; s = the side the lever points to
  function lever(g, x, y, z, s) {
    const m = brass();
    add(g, rbox(0.036, 0.2, 0.01, 0.004), m, x, y, z + 0.005);
    add(g, cyl(0.011, 0.011, 0.045, 12), m, x, y + 0.04, z + 0.03, Math.PI / 2);
    add(g, rbox(0.12, 0.018, 0.014, 0.006, 2), m, x + s * 0.05, y + 0.04, z + 0.052);
    add(g, cyl(0.009, 0.009, 0.006, 12), black(), x, y - 0.05, z + 0.01, Math.PI / 2);
  }
  // A leaf with raised panels between (x0, x1); rows = [from, to] as shares of the height
  function leaf(g, m, x0, x1, h, rows) {
    const w = x1 - x0, x = (x0 + x1) / 2, edge = Math.min(0.13, w * 0.17);
    add(g, box(w, h, 0.036), m, x, h / 2, 0.02);
    sides(s => add(g, rbox(edge, h, 0.014, 0.003), m, x + s * (w - edge) / 2, h / 2, 0.043));
    const cuts = [[0, rows[0][0]], ...rows.slice(1).map((r, i) => [rows[i][1], r[0]]), [rows[rows.length - 1][1], 1]];
    cuts.forEach(([a, b]) => add(g, rbox(w - edge * 2 + 0.006, (b - a) * h, 0.014, 0.003), m, x, (a + b) / 2 * h, 0.043));
    rows.forEach(([a, b]) => add(g, rbox(w - edge * 2 - 0.05, (b - a) * h - 0.05, 0.018, 0.007), m, x, (a + b) / 2 * h, 0.042));
  }

  function panelDoor(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.48), x = w / 2 - 0.072, top = h - 0.074;
    leaf(g, m, -x, x, top, [[0.09, 0.43], [0.52, 0.93]]);
    casing(g, frameOf(color2), w, h);
    lever(g, x - 0.062, 1.0, 0.05, -1);
    [0.2, 0.5, 0.82].forEach(y => add(g, cyl(0.008, 0.008, 0.09, 8), brass(), -x + 0.002, y * top, 0.052));
    return g;
  }

  function flushDoor(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), x = w / 2 - 0.052, top = h - 0.054, line = metal(0xb9a27c, 0.3);
    add(g, box(x * 2, top, 0.045), m, 0, top / 2, 0.024);
    [0.3, 0.42, 0.54, 0.66].forEach(y => add(g, box(x * 2 - 0.02, 0.006, 0.003), line, 0, y * top, 0.0475));
    casing(g, frameOf(color2), w, h, 0.05);
    add(g, rbox(0.022, 0.5, 0.022, 0.006, 2), line, x - 0.075, 1.05, 0.092);
    sides(s => add(g, cyl(0.007, 0.007, 0.05, 10), line, x - 0.075, 1.05 + s * 0.2, 0.068, Math.PI / 2));
    return g;
  }

  function doubleDoor(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.48), x = w / 2 - 0.082, top = h - 0.084;
    sides(s => { leaf(g, m, s < 0 ? -x : 0.002, s < 0 ? -0.002 : x, top, [[0.07, 0.3], [0.36, 0.64], [0.7, 0.94]]); lever(g, s * 0.07, 1.0, 0.05, s); });
    casing(g, frameOf(color2), w, h, 0.08);
    return g;
  }

  // Tinted glass, lighter towards the top, in a metal frame
  const tinted = () => new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0.15, map: picture('doorglass', 64, 256, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#cfe0e2'); grad.addColorStop(0.45, '#a9c2c6'); grad.addColorStop(0.5, '#c4d8da'); grad.addColorStop(1, '#8ba5a9');
    x.fillStyle = grad;
    x.fillRect(0, 0, w, h);
  }) });

  function glassDoor(color, [w, d, h], { color2 }) {
    const g = G(), f = frameOf(color2), x = w / 2 - 0.05, top = h - 0.055, n = w > 1.3 ? 2 : 1, each = x * 2 / n, bar = metal(color, 0.25);
    casing(g, f, w, h, 0.05);
    for (let i = 0; i < n; i++) {
      const a = -x + i * each;
      pane(g, tinted(), a + 0.02, 0.02, a + each - 0.02, top - 0.01, 0.03);
      rim(g, f, a + 0.003, 0.005, a + each - 0.003, top, 0.045, 0.036, 0.012);
      add(g, box(each - 0.08, 0.1, 0.034), f, a + each / 2, 0.07, 0.03);
      // Frosted band and a long pull bar
      [1.12, 1.2, 1.28].forEach(y => add(g, new THREE.PlaneGeometry(each - 0.1, 0.045), solid(0xf4f8f8, 0.6), a + each / 2, y, 0.0315));
      const hx = n === 1 ? x - 0.1 : (i ? 0.1 : -0.1);
      add(g, cyl(0.013, 0.013, 0.7, 14), bar, hx, 1.05, 0.085);
      sides(s => add(g, cyl(0.008, 0.008, 0.055, 10), bar, hx, 1.05 + s * 0.27, 0.058, Math.PI / 2));
    }
    return g;
  }

  // Panels on a visible rail, one in front of the other
  function slidingDoor(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.45), f = frameOf(color2), n = Math.max(2, Math.round(w / 0.95)), top = h - 0.1, each = (w - 0.04) / n + 0.04;
    add(g, rbox(w, 0.05, 0.045, 0.008), f, 0, h - 0.05, 0.075);
    add(g, box(w - 0.02, 0.012, 0.09), f, 0, 0.006, 0.05);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.02 + each / 2 + i * (w - 0.04 - each) / (n - 1), z = i % 2 ? 0.062 : 0.018;
      rim(g, m, x - each / 2, 0.016, x + each / 2, top + 0.02, 0.085, 0.034, z);
      pane(g, tinted(), x - each / 2 + 0.07, 0.09, x + each / 2 - 0.07, top - 0.05, z + 0.014);
      [0.27, 0.52, 0.77].forEach(y => add(g, box(each - 0.15, 0.024, 0.024), m, x, y * top, z + 0.02));
      sides(s => { add(g, cyl(0.03, 0.03, 0.016, 18), black(), x + s * each * 0.3, h - 0.03, z + 0.034, Math.PI / 2); add(g, box(0.026, 0.1, 0.008), black(), x + s * each * 0.3, h - 0.085, z + 0.036); });
      add(g, rbox(0.02, 0.26, 0.012, 0.005), black(), x + (i % 2 ? 1 : -1) * (each / 2 - 0.042), 1.02, z + 0.038);
    }
    return g;
  }

  // Haveli door: heavy carved frame, two leaves of carved squares, brass studs and rings
  function carvedDoor(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.5), f = wood(color2, 0.5), gold = metal(0xc79a3f, 0.3), t = Math.min(0.17, w * 0.11), x = w / 2 - t, crown = 0.24, top = h - crown - 0.03;
    const petals = (r, z, px, py, mat) => {
      add(g, lathe([[r * 0.42, 0], [r * 0.36, r * 0.16], [0, r * 0.26]], 16), mat, px, py, z, Math.PI / 2);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(g, ball(1, 6, 4), mat, px + Math.cos(a) * r * 0.66, py + Math.sin(a) * r * 0.66, z, 0, 0, a).scale.set(r * 0.32, r * 0.17, r * 0.12); }
    };
    sides(s => {
      add(g, rbox(t, top + 0.02, 0.09, 0.008), f, s * (w / 2 - t / 2), top / 2, 0.045);
      [0.22, 0.78].forEach(o => add(g, rbox(0.014, top - 0.2, 0.014, 0.004), f, s * (w / 2 - t * o), top / 2, 0.094));
      const n = Math.min(18, Math.round((top - 0.4) / 0.16));
      for (let i = 0; i < n; i++) add(g, box(t * 0.34, t * 0.34, 0.024), f, s * (w / 2 - t / 2), 0.3 + (top - 0.4) * (i + 0.5) / n, 0.092, 0, 0, Math.PI / 4);
      add(g, rbox(t + 0.02, 0.2, 0.11, 0.012), f, s * (w / 2 - t / 2 - 0.004), 0.1, 0.055);
    });
    // Head beam with flowers and a small cornice
    add(g, rbox(w, crown, 0.1, 0.01), f, 0, top + crown / 2, 0.05);
    add(g, rbox(w + 0.06, 0.035, 0.14, 0.01), f, 0, h - 0.0175, 0.07);
    add(g, rbox(w + 0.02, 0.02, 0.12, 0.006), f, 0, h - 0.045, 0.06);
    const heads = Math.min(11, Math.max(3, Math.round(w / 0.24) | 1));
    for (let i = 0; i < heads; i++) petals(i === (heads - 1) / 2 ? 0.085 : 0.062, 0.102, -w / 2 + w * (i + 0.5) / heads, top + crown * 0.45, i === (heads - 1) / 2 ? gold : f);
    // Leaves
    const cols = 2, lw = x - 0.004, rows = Math.min(7, Math.max(4, Math.round(top / 0.36))), cw = (lw - 0.05) / cols, ch = (top - 0.06) / rows;
    sides(s => {
      add(g, box(lw, top, 0.04), m, s * (x / 2 + 0.002), top / 2, 0.024);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cx = s * (0.03 + cw * (c + 0.5)), cy = 0.03 + ch * (r + 0.5);
        sides(q => { add(g, box(cw - 0.016, 0.022, 0.02), m, cx, cy + q * (ch / 2 - 0.019), 0.053); add(g, box(0.022, ch - 0.06, 0.02), m, cx + q * (cw / 2 - 0.019), cy, 0.053); });
        add(g, rbox(cw - 0.085, ch - 0.085, 0.016, 0.007), m, cx, cy, 0.05);
        if ((r + c) % 2) petals(Math.min(cw, ch) * 0.24, 0.058, cx, cy, m); else add(g, ball(0.017, 10, 6), gold, cx, cy, 0.062);
      }
      // Ring knocker
      add(g, lathe([[0.036, 0], [0.032, 0.012], [0, 0.02]], 18), gold, s * 0.085, 1.12, 0.062, Math.PI / 2);
      add(g, new THREE.TorusGeometry(0.042, 0.007, 8, 22), gold, s * 0.085, 1.075, 0.082);
    });
    add(g, rbox(0.045, top, 0.022, 0.006), m, 0, top / 2, 0.052);
    for (let i = 0; i < 9; i++) add(g, ball(0.012, 8, 6), gold, 0, top * (i + 0.5) / 9, 0.064);
    add(g, rbox(w, 0.03, 0.12, 0.006), f, 0, 0.015, 0.06);
    return g;
  }

  // -------------------------------------------------------------------- TVs
  // True screen size of a 16:9 picture with this diagonal, plus a thin edge
  const EDGE = 0.012, INCH = 0.0254, screen = inch => [inch * INCH * 16 / Math.hypot(16, 9), inch * INCH * 9 / Math.hypot(16, 9)];
  const round2 = v => Math.round(v * 1000) / 1000;
  const TV = [[65, 640], [32, 150], [43, 270], [50, 360], [55, 460], [75, 980], [85, 1500], [98, 2900]];
  const BRANDS = ['Samsung', 'LG', 'Sony', 'Xiaomi', 'TCL', 'Hisense', 'Panasonic', 'Philips', 'Toshiba', 'Haier', 'Vu', 'Acer', 'Thomson', 'Kodak'];

  const show = () => {
    const map = picture('tv', 512, 288, (x, w, h) => {
      // Dusk over hills and water
      const grad = x.createLinearGradient(0, 0, 0, h), rnd = K.seeded(61);
      [[0, '#12254a'], [0.3, '#3d4f86'], [0.5, '#c86f5b'], [0.62, '#f4b567'], [0.63, '#3a3f63'], [1, '#101a33']].forEach(([at, c]) => grad.addColorStop(at, c));
      x.fillStyle = grad;
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffe3a8';
      x.beginPath(); x.arc(w * 0.64, h * 0.53, 17, 0, 7); x.fill();
      [['#5b4a78', 0.5, 34, 90], ['#34325c', 0.56, 26, 60], ['#171c3a', 0.62, 20, 38]].forEach(([c, base, high, wide]) => {
        x.fillStyle = c;
        x.beginPath(); x.moveTo(0, h * 0.63);
        for (let i = 0; i <= w; i += 4) x.lineTo(i, h * base - high * (0.5 + 0.5 * Math.sin(i / wide + base * 40)) * (0.7 + 0.3 * Math.sin(i / 23)));
        x.lineTo(w, h * 0.63); x.fill();
      });
      for (let i = 0; i < 70; i++) { const y = h * (0.64 + rnd() * 0.34), near = Math.abs(rnd() - 0.5) * 120; x.fillStyle = `rgba(255,205,130,${0.05 + rnd() * 0.22})`; x.fillRect(w * 0.64 - near + (rnd() - 0.5) * 60, y, 10 + rnd() * 46, 1.4); }
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * 0.7})`; x.fillRect(rnd() * w, rnd() * h * 0.28, 1.2, 1.2); }
    });
    return new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.12, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.95 });
  };

  // Screen w wide and h high with its foot at y, back at z
  function telly(g, w, h, y, z) {
    const dark = solid(0x0c0e11, 0.3, 0.3);
    add(g, rbox(w, h, 0.024, 0.005), dark, 0, y + h / 2, z + 0.04);
    add(g, rbox(w * 0.62, h * 0.6, 0.03, 0.012), dark, 0, y + h * 0.42, z + 0.015);
    add(g, new THREE.PlaneGeometry(w - EDGE, h - EDGE), show(), 0, y + h / 2 + 0.001, z + 0.0527);
    add(g, box(w * 0.12, 0.004, 0.002), metal(0x8d9399, 0.3), 0, y + 0.004, z + 0.0525);
  }

  const wallTV = (color, [w, d, h]) => { const g = G(); telly(g, w, h, 0, Math.max(0, d - 0.053)); return g; };

  function standTV(color, [w, d, h], { color2 }) {
    const g = G(), m = frameOf(color), high = (w - EDGE) * 9 / 16 + EDGE, y = Math.max(0.3, h - high), pole = metal(color2, 0.3);
    telly(g, w, high, h - high, 0.02);
    // Wooden foot, two poles and a shelf for the box
    add(g, rbox(Math.min(0.9, w * 0.62), 0.03, d, 0.012, 2), m, 0, 0.02, 0);
    sides(s => add(g, cyl(0.019, 0.019, y + high * 0.5, 16), pole, s * 0.09, (y + high * 0.5) / 2 + 0.02, -0.03));
    add(g, rbox(Math.min(0.56, w * 0.45), 0.022, 0.26, 0.008), m, 0, y * 0.55, 0.05);
    add(g, rbox(0.24, 0.035, 0.14, 0.008), solid(0x15181c, 0.35), 0, y * 0.55 + 0.029, 0.06);
    return g;
  }

  // Low unit with drawers and a slatted middle, the TV standing on it
  function unitTV(color, [w, d, h], { color2, option }) {
    const g = G(), m = wood(color, 0.45), l = frameOf(color2), low = 0.5, inch = TV.some(([n]) => String(n) === option) ? +option : 55, [sw, sh] = screen(inch), k = Math.min((w - 0.02) / (sw + EDGE), (h - low - 0.07) / (sh + EDGE)), tw = (sw + EDGE) * k, th = (sh + EDGE) * k;
    add(g, K.board(w, d, 0.028, 0.008), m, 0, low, 0);
    add(g, box(w - 0.03, 0.31, d - 0.04), m, 0, 0.317, -0.005);
    corners((x, z) => add(g, cyl(0.018, 0.012, 0.165, 12), l, x * (w / 2 - 0.12), 0.08, z * (d / 2 - 0.07)));
    const part = (w - 0.05) / 3;
    [-1, 1].forEach(s => [0, 1].forEach(r => { add(g, rbox(part - 0.01, 0.145, 0.018, 0.004), m, s * part, 0.242 + r * 0.152, d / 2 - 0.018); add(g, rbox(0.14, 0.01, 0.016, 0.004), brass(), s * part, 0.29 + r * 0.152, d / 2 - 0.002); }));
    const n = Math.round(part / 0.034);
    for (let i = 0; i < n; i++) add(g, box(0.016, 0.296, 0.018), m, -part / 2 + part * (i + 0.5) / n, 0.318, d / 2 - 0.016);
    telly(g, tw, th, h - th, -0.05);
    sides(s => { add(g, rbox(0.03, 0.012, 0.24, 0.004), black(), s * tw * 0.32, low + 0.006, -0.01); add(g, box(0.026, h - th - low + 0.03, 0.02), black(), s * tw * 0.32, (low + h - th) / 2 + 0.015, -0.01); });
    return g;
  }

  // -------------------------------------------------------------- catalogue
  const CURTAINS = [0xeae4d8, ...FABRICS.filter(c => c !== 0xeae4d8)], FRAMES = [0xf6f4ee, 0x24282c, 0x9a6b43, 0x5b3a26, 0x8d9399, 0xb9a27c];
  const opt = (id, label, size, price) => ({ id, label, size, price });
  // plain: [width, height] of the window without curtains
  const dressed = ([w, d, h], [pw, ph], price) => [opt('curtain', 'With curtains', [w, d, h], price), opt('blind', 'With a blind', [pw, d, ph], Math.round(price * 0.9)), opt('plain', 'No curtain', [pw, 0.11, ph], Math.round(price * 0.75))];
  const win = (name, variant, build, y, options, more) => ({ name, group: 'Doors and windows', family: 'window', variant, mount: 'wall', y, price: options[0].price, size: options[0].size, options, colors: CURTAINS, colors2: FRAMES, build: fitted(build, true), ...more });
  const door = (name, variant, build, price, size, more) => ({ name, group: 'Doors and windows', family: 'door', variant, mount: 'wall', y: 0, price, size, colors: WOODS, colors2: FRAMES, build: fitted(build, true), ...more });
  const tvs = (sizeOf, extra) => TV.map(([inch, price]) => opt(String(inch), `${inch} inch`, sizeOf(...screen(inch).map(v => v + EDGE), inch).map(round2), price + extra));
  const tv = (name, variant, build, options, more) => ({ name, family: 'tv', variant, price: options[0].price, size: options[0].size, options, brands: BRANDS, build, ...more });
  const onUnit = tvs((w, h) => [Math.max(1.4, w + 0.3), 0.4, 0.57 + h], 130), unit55 = onUnit.find(o => o.id === '55');
  onUnit.splice(onUnit.indexOf(unit55), 1);
  onUnit.unshift({ ...unit55, size: [1.8, 0.4, 1.26], price: 520 }); // the size and price it always had

  Furniture.add({
    window: win('Window with curtains', 'Sliding', sliding, 0.75, dressed([2.2, 0.15, 1.65], [1.5, 1.3], 210), { colors: FABRICS }),
    window_casement: win('Casement window', 'Casement', casement, 0.75, dressed([2.2, 0.15, 1.65], [1.5, 1.35], 240), { words: ['casement window', 'opening window'] }),
    window_arched: win('Arched window', 'Arched', arched, 0.6, dressed([2.0, 0.15, 2.0], [1.3, 1.8], 340), { words: ['arched window', 'arch window', 'mehrab window'] }),
    window_french: win('French window', 'French, to the floor', french, 0, dressed([2.5, 0.15, 2.4], [1.7, 2.2], 460), { words: ['french window', 'french door', 'balcony door'] }),
    window_bay: win('Bay window with seat', 'Bay with seat', bay, 0, [opt('curtain', 'With curtains', [2.4, 0.6, 2.35], 820), opt('plain', 'No curtain', [2.4, 0.6, 2.35], 760)], { words: ['bay window', 'window seat'] }),
    window_louvred: win('Louvred window', 'Louvred', louvred, 0.9, [opt('plain', 'No curtain', [1.2, 0.11, 1.2], 170), opt('curtain', 'With curtains', [1.8, 0.15, 1.5], 230)], { words: ['louvred window', 'louver window', 'slatted window'] }),
    office_window: win('Large glass window', 'Large glass', glassWall, 0, [opt('plain', 'No curtain', [4.0, 0.12, 3.3], 520), opt('curtain', 'With curtains', [4.0, 0.15, 3.3], 640)], { colors2: [0x24282c, 0xf6f4ee, 0x8d9399, 0x9a6b43, 0x5b3a26] }),

    door: door('Door', 'Panel door', panelDoor, 180, [1.04, 0.1, 2.13]),
    door_flush: door('Flat door', 'Flat', flushDoor, 160, [1.0, 0.1, 2.12], { words: ['flat door', 'flush door', 'modern door'] }),
    door_double: door('Double door', 'Double', doubleDoor, 340, [1.7, 0.1, 2.2], { words: ['double door', 'main door'] }),
    door_glass: door('Glass door', 'Glass', glassDoor, 320, [1.05, 0.11, 2.2], { colors: [0xc3c8cc, 0xb9a27c, 0x24282c], colors2: [0x24282c, 0x8d9399, 0xf6f4ee, 0xb9a27c, 0x5b3a26], words: ['glass door', 'kaanch ka darwaza'] }),
    door_sliding: door('Sliding door', 'Sliding', slidingDoor, 420, [1.9, 0.11, 2.2], { colors2: [0x24282c, 0x8d9399, 0xf6f4ee, 0xb9a27c], words: ['sliding door'] }),
    door_carved: door('Carved Indian door', 'Carved, haveli', carvedDoor, 980, [1.7, 0.14, 2.5], { colors: [0x5b3a26, 0x9a6b43, 0x7a3b22, 0x2f5b56], colors2: [0x5b3a26, 0x9a6b43, 0x7a3b22, 0x2f5b56], words: ['carved door', 'haveli door', 'indian door', 'nakkashi darwaza'] }),

    wall_tv: tv('Wall TV', 'On the wall', fitted(wallTV, true), tvs((w, h) => [w, 0.06, h], 0), { resize: false }),
    tv_stand: tv('TV on a floor stand', 'On a floor stand', fitted(standTV), tvs((w, h) => [w, 0.45, 0.62 + h], 70), { group: 'Storage', resize: false, colors: [0x24282c, 0x9a6b43, 0x5b3a26, 0xf1efea], colors2: [0x24282c, 0x8d9399, 0xb9a27c], words: ['tv on stand', 'standing tv', 'floor tv'] }),
    tv_unit: tv('TV unit with TV', 'On a unit', fitted(unitTV), onUnit, { colors: WOODS, colors2: [0x24282c, 0xb9a27c, 0x5b3a26] })
  });
})();
