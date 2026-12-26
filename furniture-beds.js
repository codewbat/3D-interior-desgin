// ============================================================================
// BEDS
// Colour is the bedding, the second colour is the frame or headboard. Uses the soft
// shapes of furniture-seating.js. Headboard at -Z.
// ============================================================================
(() => {
  const { add, box, cyl, ball, lathe, tube, rod, rbox, metal, fabric, solid, GOLD, G, done, item, FABRICS, WOODS, soft } = Furniture.kit;
  const { WHITE, BLACK, SILVER, ROSE, finish, shade, sheet, flipped, pad, span, cushion, pillow, bolster, along, shell, cut, CORNERS, turned } = soft;

  // ----------------------------------------------------------------- bedding
  // Cloth over the end or the sides of a mattress. a: across, b: along, both in metres from
  // the middle; past the edge it bends down over a round corner. drops: [sides, foot]
  function drape(g, m, { w, y, from, to, foot, drop, lift = 0, waves = 0.01, fall = 0.05 }) {
    const over = foot === undefined ? 0 : drop, X = w / 2 - fall, Z = foot === undefined ? to : foot - fall;
    const bend = e => (e <= 0 ? [0, 0] : e < fall * Math.PI / 2 ? [Math.sin(e / fall) * fall, (1 - Math.cos(e / fall)) * fall] : [fall, fall + e - fall * Math.PI / 2]);
    const half = X + drop, end = Z + over, spread = t => (t < 0.28 ? -half + t / 0.28 * drop : t > 0.72 ? X + (t - 0.72) / 0.28 * drop : -X + (t - 0.28) / 0.44 * X * 2);
    add(g, sheet(over ? 40 : 32, over ? 24 : 5, (u, v) => {
      const a = spread(u), t = 1 - v, b = over ? (t < 0.66 ? from + (Z - from) * t / 0.66 : Z + (t - 0.66) / 0.34 * over) : from + (to - from) * t;
      const ex = Math.abs(a) - X, ez = b - Z, [ox, dx] = bend(ex), [oz, dz] = over ? bend(ez) : [0, 0], deep = Math.max(dx, dz), hang = Math.max(0, deep - fall) / Math.max(0.01, drop);
      const flat = (0.005 * Math.sin(a * 9 + b * 5) * Math.sin(b * 7 - a * 3)) * (deep ? 0 : 1), swing = waves * hang * Math.sin((dx > dz ? b : a) * 21 + 1);
      const sx = ex > 0 ? Math.sign(a) * (X + ox + lift + (dx >= dz ? swing : 0)) : a, sz = over && ez > 0 ? Z + oz + lift + (dz > dx ? swing : 0) : b;
      return [sx, y + lift + flat - deep, sz];
    }), m);
  }

  // Mattress, quilt with a turned-back edge, runner and pillows between z0 (head) and z1 (foot)
  function bedding(g, { w, z0, z1, y, tall = 0.2, color, pillows, drop = 0.24, foot = true, runner = true, back = 0 }) {
    const white = fabric(0xf6f3ec, 0.95), c = fabric(color, 0.92), dark = fabric(shade(color, 0.62), 0.8, 'velvet'), top = y + tall, L = z1 - z0;
    cushion(g, white, [-w / 2, w / 2], [y, top], [z0, z1], 0.045, [0, 0.008, 0]);
    const start = z0 + Math.min(0.78, L * 0.38), cover = { w: w + 0.012, y: top + 0.004, drop: Math.min(drop, tall + 0.04) };
    drape(g, c, { ...cover, from: start, to: z1, ...(foot && { foot: z1 + 0.012 }), lift: 0.008 });
    drape(g, white, { ...cover, from: start - 0.07, to: start + 0.2, lift: 0.018 });
    drape(g, c, { ...cover, from: start - 0.09, to: start - 0.04, lift: 0.014, waves: 0 });
    if (runner) drape(g, dark, { ...cover, from: z1 - L * 0.3, to: z1 - L * 0.09, lift: 0.017 });
    const each = w / pillows, pw = Math.min(0.7, each - 0.05), lean = z0 + back;
    for (let i = 0; i < pillows; i++) {
      const x = (i - (pillows - 1) / 2) * each;
      pillow(g, white, pw, 0.46, 0.19, x, top + 0.115, lean + 0.25, 0.42, i % 2 ? 0.03 : -0.03);
      pillow(g, c, pw * 0.92, 0.42, 0.17, x, top + 0.2, lean + 0.36, 0.78, i % 2 ? -0.05 : 0.04);
    }
    if (pillows > 1) pillow(g, dark, 0.46, 0.28, 0.14, 0, top + 0.15, lean + 0.56, 0.95, 0, 0.02);
  }

  const posts = (g, m, w, z0, z1, h, r = 0.03) => CORNERS.forEach(([x, z]) => add(g, cyl(r, r * 0.75, h, 12), m, x * (w / 2 - 0.1), h / 2, z < 0 ? z0 + 0.12 : z1 - 0.1));
  const heads = w => (w < 1.2 ? 1 : 2);

  // ------------------------------------------------------------------- kinds
  // Channelled headboard in the bedding colour on a wooden box, as the first beds here
  function upholstered(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), c = fabric(color, 0.9), z = -d / 2, n = Math.max(4, Math.round(w / 0.17));
    span(g, m, [-w / 2 + 0.02, w / 2 - 0.02], [0.1, 0.31], [z + 0.08, d / 2 - 0.01], 0.018, 0, 6);
    posts(g, m, w, z, d / 2, 0.11);
    span(g, c, [-w / 2, w / 2], [0.12, h], [z, z + 0.07], 0.03, 0, 6);
    for (let i = 0; i < n; i++) span(g, c, [-w / 2 + w * i / n + 0.001, -w / 2 + w * (i + 1) / n - 0.001], [0.3, h - 0.012], [z + 0.03, z + 0.115], 0.032, [0, 0, 0.008], 6);
    bedding(g, { w: w - 0.07, z0: z + 0.12, z1: d / 2 - 0.03, y: 0.3, tall: 0.23, color, pillows: heads(w) });
  }

  // Wooden frame, headboard and footboard with raised panels
  function panel(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), z = -d / 2, X = w / 2 - 0.035;
    const board = (at, tall, s) => {
      [-1, 1].forEach(x => { add(g, rbox(0.07, tall, 0.07, 0.012), m, x * X, tall / 2, at); add(g, rbox(0.09, 0.025, 0.09, 0.008), m, x * X, tall + 0.01, at); add(g, lathe([[0.025, 0], [0.035, 0.02], [0.02, 0.045], [0, 0.055]], 12), m, x * X, tall + 0.02, at); });
      const y0 = 0.24, n = Math.max(2, Math.round(w / 0.5)), pw = (X * 2 - 0.07) / n, ph = tall - y0 - 0.1;
      add(g, box(X * 2, tall - y0 - 0.03, 0.022), m, 0, y0 + (tall - y0 - 0.03) / 2, at);
      add(g, rbox(X * 2, 0.06, 0.05, 0.012), m, 0, tall - 0.05, at);
      add(g, rbox(X * 2, 0.06, 0.04, 0.01), m, 0, y0 + 0.02, at);
      for (let i = 0; i < n; i++) {
        const x = -X + 0.035 + pw * (i + 0.5);
        if (i) add(g, rbox(0.045, ph, 0.036, 0.008), m, x - pw / 2, y0 + 0.05 + ph / 2, at);
        [1, -1].forEach(f => { add(g, rbox(pw - 0.11, ph - 0.09, 0.024, 0.01), m, x, y0 + 0.04 + ph / 2, at + f * 0.012); if (f === s) add(g, rbox(pw - 0.19, ph - 0.17, 0.014, 0.006), m, x, y0 + 0.04 + ph / 2, at + f * 0.026); });
      }
    };
    board(z + 0.045, h - 0.075, 1);
    board(d / 2 - 0.045, Math.min(0.56, h * 0.5), 1);
    [-1, 1].forEach(s => add(g, rbox(0.035, 0.18, d - 0.12, 0.008), m, s * (X + 0.005), 0.3, 0));
    add(g, box(X * 2, 0.03, d - 0.14), m, 0, 0.27, 0);
    bedding(g, { w: X * 2 - 0.05, z0: z + 0.09, z1: d / 2 - 0.09, y: 0.29, tall: 0.23, color, pillows: heads(w), foot: false, drop: 0.13 });
  }

  // Deep diamond tufting with side wings
  function tuftedBed(g, color, { size: [w, d, h], color2 }) {
    const c = fabric(color2, 0.7, 'velvet'), z = -d / 2, leg = metal(GOLD, 0.25), path = along([[-w / 2 + 0.055, z + 0.03], [w / 2 - 0.055, z + 0.03]]), top = u => h - 0.3 + 0.055 * (Math.sin(Math.PI * u) ** 0.5 - 1);
    shell(g, c, { path, base: 0.28, top, thick: 0.1, cols: Math.round(w / 0.2 / 2) * 2, rows: 6, deep: 0.036, button: solid(shade(color2, 1.25), 0.35), rimR: 0.024 });
    [-1, 1].forEach(s => {
      span(g, c, [s * (w / 2 - 0.065), s * w / 2], [0.1, h - 0.05], [z, z + 0.24], 0.03, 0.004);
      for (let i = 0; i < 22; i++) add(g, ball(0.008, 5, 4), leg, s * (w / 2 - 0.032), 0.14 + (h - 0.24) * i / 21, z + 0.241);
      span(g, c, [s * (w / 2 - 0.07), s * (w / 2 - 0.005)], [0.1, 0.34], [z + 0.2, d / 2 - 0.005], 0.028, 0);
    });
    span(g, c, [-w / 2 + 0.005, w / 2 - 0.005], [0.1, 0.34], [d / 2 - 0.075, d / 2], 0.028, 0);
    add(g, box(w - 0.12, 0.03, d - 0.2), solid(0x2a2522, 0.9), 0, 0.27, 0.03);
    posts(g, leg, w, z + 0.02, d / 2, 0.11, 0.022);
    bedding(g, { w: w - 0.15, z0: z + 0.15, z1: d / 2 - 0.085, y: 0.285, tall: 0.26, color, pillows: heads(w), drop: 0.2 });
  }

  // Turned posts and a rail on top, with light curtains tied to them
  function fourPoster(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), z = -d / 2, X = w / 2 - 0.045, Z = d / 2 - 0.045, net = fabric(0xfaf6ec, 0.95, null);
    CORNERS.forEach(([x, s]) => {
      add(g, rbox(0.085, 0.46, 0.085, 0.012), m, x * X, 0.23, s * Z);
      add(g, lathe([[0.03, 0], [0.04, 0.02], [0.022, 0.06], [0.036, 0.16], [0.04, 0.24], [0.022, 0.34], [0.03, 0.37], [0.02, 0.41], [0.024, h - 0.75], [0.034, h - 0.7], [0.022, h - 0.66], [0.028, h - 0.5]], 14), m, x * X, 0.45, s * Z);
      add(g, lathe([[0.03, 0], [0.036, 0.02], [0.02, 0.045], [0.024, 0.065], [0, 0.08]], 12), m, x * X, h - 0.08, s * Z);
      // Curtain: full at the top, held in at a tie, loose below
      const wide = v => (v > 0.45 ? 0.1 + 0.55 * (v - 0.45) : 0.1 + 0.16 * (0.45 - v) / 0.45);
      add(g, sheet(28, 16, (u, v) => { const o = 0.02 + u * wide(v), f = 0.022 * Math.sin(u * 30) * (0.45 + Math.abs(v - 0.45)); return [x * (X - 0.004 + f), 0.12 + v * (h - 0.25), s * (Z - o)]; }), net);
      add(g, new THREE.TorusGeometry(0.052, 0.009, 6, 18), metal(GOLD, 0.3), x * X, 0.12 + 0.45 * (h - 0.25), s * (Z - 0.055), Math.PI / 2).scale.set(0.55, 1.2, 1);
    });
    [-1, 1].forEach(s => { add(g, rbox(X * 2, 0.05, 0.05, 0.01), m, 0, h - 0.1, s * Z); add(g, rbox(0.05, 0.05, Z * 2, 0.01), m, s * X, h - 0.1, 0); add(g, rbox(0.04, 0.18, Z * 2, 0.01), m, s * X, 0.32, 0); });
    add(g, rbox(X * 2, 0.18, 0.04, 0.01), m, 0, 0.32, Z);
    const crest = [[-X, 0.3], [X, 0.3], [X, 0.95]];
    for (let i = 1; i < 16; i++) { const t = i / 16; crest.push([X - X * 2 * t, 0.95 + 0.2 * Math.sin(Math.PI * t) ** 1.6 + 0.02 * Math.sin(Math.PI * t * 6)]); }
    crest.push([-X, 0.95]);
    add(g, cut(crest, 0.035, 0.008, false), m, 0, 0, -Z);
    span(g, m, [-X + 0.12, X - 0.12], [0.56, 0.9], [-Z + 0.012, -Z + 0.03], 0.008, 0, 6);
    add(g, box(X * 2, 0.03, Z * 2), m, 0, 0.27, 0);
    bedding(g, { w: X * 2 - 0.06, z0: z + 0.075, z1: Z - 0.03, y: 0.29, tall: 0.24, color, pillows: heads(w), drop: 0.13 });
  }

  // Wide low deck that seems to float, thin leaning headboard
  function platform(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), z = -d / 2, cushionC = fabric(0xcfc6b6, 0.9);
    span(g, m, [-w / 2, w / 2], [0.15, 0.225], [z + 0.03, d / 2], 0.014, 0, 6);
    add(g, box(w - 0.4, 0.15, d - 0.45), solid(0x17181a, 0.9), 0, 0.075, 0);
    [0, 1].forEach(i => add(g, rbox(w, (h - 0.22) / 2 - 0.004, 0.035, 0.008), m, 0, 0.22 + (h - 0.22) / 2 * (i + 0.5), z + 0.065 - i * 0.022, -0.05));
    [-1, 1].forEach(s => add(g, pad((w - 0.34) / 2 - 0.01, h - 0.42, 0.08, 0.035, [0, 0, 0.015]), cushionC, s * (w - 0.34) / 4, 0.4 + (h - 0.42) / 2, z + 0.115, -0.06));
    bedding(g, { w: w - 0.28, z0: z + 0.17, z1: d / 2 - 0.1, y: 0.222, tall: 0.22, color, pillows: heads(w), drop: 0.2 });
  }

  // Drawers under the mattress and a headboard with shelves; one drawer stands open
  function storage(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), dark = solid(0x1d1b1a, 0.9), knob = metal(0xb9a27c, 0.3), z = -d / 2, hb = 0.24, box0 = z + hb, len = d / 2 - box0, X = w / 2 - 0.02;
    span(g, m, [-X, X], [0.06, 0.4], [box0, d / 2 - 0.01], 0.012, 0, 6);
    add(g, box(w - 0.16, 0.07, d - 0.2), dark, 0, 0.035, 0);
    [-1, 1].forEach(s => [0, 1].forEach(i => {
      const out = 0, zc = box0 + len * (0.27 + i * 0.47), wide = len * 0.44;
      add(g, rbox(0.02, 0.27, wide, 0.006), m, s * (X + 0.006 + out), 0.23, zc);
      add(g, rbox(0.016, 0.014, 0.2, 0.005), knob, s * (X + 0.018 + out), 0.29, zc);
    }));
    // Foot drawer pulled out a little, with folded sheets
    const fw = w * 0.42, front = d / 2 + 0.0;
    [-1, 1].forEach(s => { add(g, rbox(fw, 0.27, 0.02, 0.006), m, s * w * 0.235, 0.23, front - 0.008); add(g, rbox(0.2, 0.014, 0.016, 0.005), knob, s * w * 0.235, 0.29, front + 0.004); });
    // Headboard box with open shelves
    const wall = 0.022, y0 = 0.06, n = w > 1.3 ? 3 : 2;
    [-1, 1].forEach(s => add(g, box(wall, h - y0, hb), m, s * (w / 2 - wall / 2), y0 + (h - y0) / 2, z + hb / 2));
    add(g, box(w - wall, h - y0 - 0.02, 0.015), m, 0, y0 + (h - y0) / 2, z + 0.01);
    [h - wall / 2, h - 0.29].forEach(y => add(g, box(w - wall, wall, hb), m, 0, y, z + hb / 2));
    add(g, box(w - wall, h - 0.32 - y0, 0.02), m, 0, y0 + (h - 0.32 - y0) / 2, z + hb - 0.01);
    for (let i = 1; i < n; i++) add(g, box(wall, 0.27, hb - 0.02), m, -w / 2 + w * i / n, h - 0.15, z + hb / 2);
    const covers = [0xb5583f, 0x365565, 0xeae4d8, 0xd6a13d, 0x7f8c79];
    for (let i = 0; i < 5; i++) add(g, box(0.028, 0.17 + (i % 3) * 0.014, 0.13), solid(covers[i], 0.8), -w / 2 + 0.07 + i * 0.031, h - 0.278 + (0.17 + (i % 3) * 0.014) / 2, z + 0.12);
    add(g, lathe([[0, 0], [0.035, 0], [0.055, 0.05], [0.035, 0.11], [0.025, 0.13]], 18), solid(0xeae4d8, 0.4), w / 2 - 0.13, h - 0.278, z + 0.12);
    bedding(g, { w: w - 0.06, z0: box0 + 0.02, z1: d / 2 - 0.03, y: 0.395, tall: 0.2, color, pillows: heads(w), drop: 0.13 });
  }

  function bunk(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), X = w / 2 - 0.04, Z = d / 2 - 0.04, z = -d / 2, white = fabric(0xf6f3ec, 0.95), c = fabric(color, 0.92), up = h - 0.62;
    CORNERS.forEach(([x, s]) => { add(g, rbox(0.075, h, 0.075, 0.012), m, x * X, h / 2, s * Z); });
    [0.3, up].forEach((y, k) => {
      [-1, 1].forEach(s => { add(g, rbox(0.03, 0.15, Z * 2, 0.008), m, s * X, y, 0); add(g, rbox(X * 2, 0.15, 0.03, 0.008), m, 0, y, s * Z); });
      add(g, box(X * 2, 0.02, Z * 2), m, 0, y - 0.03, 0);
      // End boards with bars
      [-1, 1].forEach(s => { const tall = k ? h - 0.06 - y : 0.52; add(g, rbox(X * 2, 0.055, 0.032, 0.01), m, 0, y + tall, s * Z); for (let i = 1; i < 6; i++) add(g, rbox(0.032, tall - 0.06, 0.018, 0.005), m, -X + X * 2 * i / 6, y + 0.05 + tall / 2, s * Z); });
      const y0 = y - 0.02, z0 = z + 0.09, z1 = d / 2 - 0.09, wide = X * 2 - 0.05;
      cushion(g, white, [-wide / 2, wide / 2], [y0, y0 + 0.16], [z0, z1], 0.04, [0, 0.006, 0]);
      drape(g, c, { w: wide + 0.008, y: y0 + 0.163, from: z0 + 0.62, to: z1 - 0.01, drop: 0.075, lift: 0.006, waves: 0, fall: 0.035 });
      drape(g, white, { w: wide + 0.008, y: y0 + 0.163, from: z0 + 0.55, to: z0 + 0.78, drop: 0.075, lift: 0.014, waves: 0, fall: 0.035 });
      pillow(g, k ? c : white, Math.min(0.62, wide - 0.14), 0.4, 0.16, 0, y0 + 0.25, z0 + 0.25, 0.22);
    });
    // Rails of the upper bed; an opening for the ladder at the right foot end
    [[-1, -Z, Z], [1, -Z, Z - 0.55]].forEach(([s, a, b]) => { [0.21, 0.36].forEach(o => add(g, rbox(0.024, 0.06, b - a, 0.008), m, s * X, up + o, (a + b) / 2)); add(g, rbox(0.03, 0.36, 0.05, 0.008), m, s * X, up + 0.21, b - 0.02); });
    [Z - 0.5, Z - 0.1].forEach(q => add(g, rbox(0.03, up + 0.36, 0.045, 0.01), m, X + 0.025, (up + 0.36) / 2, q));
    for (let i = 1; i <= 5; i++) add(g, rod([X + 0.025, i * up / 5.4, Z - 0.49], [X + 0.025, i * up / 5.4, Z - 0.11], 0.016, 9), m);
  }

  function roundBed(g, color, { size: [w, d, h], color2 }) {
    const c2 = fabric(color2, 0.75, 'velvet'), c = fabric(color, 0.92), white = fabric(0xf6f3ec, 0.95), dark = fabric(shade(color, 0.62), 0.8, 'velvet'), R = Math.min(w, d - 0.08) / 2, zc = d / 2 - R, r = R - 0.11;
    add(g, lathe([[R - 0.16, 0.0], [R - 0.16, 0.06]], 40), solid(0x1a1a1c, 0.9), 0, 0, zc);
    add(g, lathe([[0, 0.06], [R - 0.04, 0.06], [R, 0.1], [R, 0.27], [R - 0.03, 0.32], [r, 0.33], [0, 0.33]], 56), c2, 0, 0, zc);
    add(g, lathe([[r, 0.31], [r + 0.012, 0.35], [r + 0.012, 0.5], [r - 0.045, 0.555], [0, 0.565]], 56), white, 0, 0, zc);
    // Quilt over the front two thirds, cut straight across
    const line = -r * 0.28;
    const quilt = (m, from, to, lift) => add(g, sheet(48, 22, (u, v) => {
      const b = to === undefined ? from + (r - from) * (1 - v) : from + (to - from) * (1 - v), half = Math.sqrt(Math.max(0, r * r - Math.min(b, r * 0.9999) ** 2)), a = (u * 2 - 1), q = Math.hypot(a * half, b) / r, e = Math.max(0, (q - 0.93) / 0.07);
      return [a * (half + lift + 0.006 * e), 0.572 + lift - 0.055 * e * e + 0.004 * Math.sin(a * 7 + b * 6) * (1 - e), zc + b + (lift + 0.006) * e * Math.max(0, b / r)];
    }), m);
    quilt(c, line, undefined, 0.008);
    quilt(white, line - 0.03, line + 0.17, 0.016);
    const skirtA = Math.asin(-line / r);
    const skirt = (m, a0, a1, lift, low) => add(g, flipped(90, 4, (u, v) => { const a = a0 + (a1 - a0) * u, k = r + 0.02 + lift + 0.006 * Math.sin(a * 34) * (1 - v); return [Math.cos(a) * k, low + v * (0.527 - low + lift), zc + Math.sin(a) * k]; }), m);
    skirt(c, -skirtA, Math.PI + skirtA, 0, 0.34);
    quilt(dark, r * 0.42, r * 0.72, 0.015);
    // Headboard follows the round edge
    const a0 = Math.PI * 1.02, pts = Array.from({ length: 31 }, (_, i) => { const a = Math.PI + 0.18 + (Math.PI - 0.36) * i / 30; return [Math.cos(a) * (R - 0.005), zc + Math.sin(a) * (R - 0.005)]; });
    const back = G();
    shell(back, c2, { path: along(pts), base: 0.12, top: u => 0.32 + (h - 0.47) * Math.sin(Math.PI * u) ** 0.55, thick: 0.1, ribs: Math.round(R * 17), deep: 0.02, rimR: 0.026 });
    back.position.z = -0.045;
    g.add(back);
    [-1, 1].forEach(s => { pillow(g, white, 0.62, 0.42, 0.18, s * 0.34, 0.68, zc - r * 0.68, 0.5, -s * 0.12); pillow(g, c, 0.56, 0.38, 0.16, s * 0.31, 0.75, zc - r * 0.55, 0.85, -s * 0.1); });
    pillow(g, dark, 0.44, 0.28, 0.13, 0, 0.7, zc - r * 0.4, 0.95);
  }

  // Japanese style, close to the floor
  function lowBed(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), z = -d / 2, X = w / 2;
    [-1, 1].forEach(s => add(g, rbox(0.12, 0.07, d - 0.09, 0.012), m, s * (X - 0.06), 0.155, 0.04));
    [z + 0.14, d / 2 - 0.06].forEach(q => add(g, rbox(w, 0.07, 0.12, 0.012), m, 0, 0.155, q));
    [-0.3, 0.05, 0.4].forEach(t => add(g, box(w - 0.22, 0.03, 0.1), m, 0, 0.15, t * d));
    CORNERS.forEach(([x, s]) => add(g, rbox(0.1, 0.13, 0.1, 0.012), m, x * (X - 0.15), 0.065, s * (d / 2 - 0.18)));
    [-1, 1].forEach(s => add(g, rbox(0.055, h - 0.1, 0.045, 0.01), m, s * (X - 0.11), 0.1 + (h - 0.1) / 2, z + 0.06, -0.09));
    [h - 0.035, h - 0.33].forEach(y => add(g, rbox(w - 0.08, 0.05, 0.03, 0.01), m, 0, y, z + 0.06 - (y - h / 2) * 0.09, -0.09));
    const bars = Math.round(w / 0.095);
    for (let i = 1; i < bars; i++) add(g, rbox(0.02, 0.27, 0.016, 0.005), m, -X + 0.1 + (w - 0.2) * i / bars, h - 0.18, z + 0.06 - (h / 2 - 0.18) * 0.09, -0.09);
    bedding(g, { w: w - 0.24, z0: z + 0.13, z1: d / 2 - 0.12, y: 0.175, tall: 0.18, color, pillows: heads(w), drop: 0.16, runner: false });
  }

  // Three-sided frame, for sitting by day. Its long side is the back.
  function daybed(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), white = fabric(0xf6f3ec, 0.95), c = fabric(color, 0.9), dark = fabric(shade(color, 0.62), 0.8, 'velvet'), X = w / 2 - 0.03, zb = -d / 2 + 0.03, zf = d / 2 - 0.03;
    [-1, 1].forEach(s => {
      add(g, tube([[s * X, 0, zf], [s * X, h * 0.62, zf], [s * X, h * 0.76, zf - 0.09], [s * X, h * 0.79, 0], [s * X, h * 0.86, zb + 0.12], [s * X, h * 0.9, zb]], 0.018, 40, 8), m);
      add(g, rod([s * X, 0, zb], [s * X, h * 0.95, zb], 0.018, 10), m);
      add(g, ball(0.03, 12, 9), m, s * X, h * 0.97, zb);
      add(g, rod([s * X, 0.27, zb], [s * X, 0.27, zf], 0.016, 8), m);
      for (let i = 1; i < 7; i++) { const z = zb + (zf - zb) * i / 7; add(g, rod([s * X, 0.27, z], [s * X, h * (i > 5 ? 0.77 : 0.79 + 0.055 * Math.max(0, 1 - i / 2.5)), z], 0.0085, 7), m); }
    });
    [0.27, h * 0.9].forEach(y => add(g, rod([-X, y, zb], [X, y, zb], 0.016, 8), m));
    add(g, tube([[-X, h * 0.9, zb], [-X * 0.5, h * 0.94, zb], [0, h - 0.02, zb], [X * 0.5, h * 0.94, zb], [X, h * 0.9, zb]], 0.016, 30, 8), m);
    add(g, rod([-X, 0.27, zf], [X, 0.27, zf], 0.016, 8), m);
    const n = Math.round(w / 0.13);
    for (let i = 1; i < n; i++) { const x = -X + X * 2 * i / n; add(g, rod([x, 0.27, zb], [x, h * (0.9 + 0.075 * (1 - Math.abs(x / X)) ** 0.9), zb], 0.0085, 7), m); }
    add(g, box(X * 2, 0.02, zf - zb), solid(0x8f8a80, 0.9), 0, 0.285, 0);
    cushion(g, white, [-X + 0.02, X - 0.02], [0.295, 0.47], [zb + 0.025, zf - 0.012], 0.045, 0.006);
    // Cover hanging over the front edge
    add(g, sheet(60, 22, (u, v) => { const x = (u - 0.5) * (X * 2 - 0.05), t = 1 - v, z0 = zb + 0.05, run = zf - z0, s = t * (run + 0.2), e = s - run + 0.03; const k = Math.max(0, e), a = Math.min(k / 0.045, Math.PI / 2); return [x, 0.482 - (k ? (1 - Math.cos(a)) * 0.045 + Math.max(0, k - 0.0707) : 0) + 0.003 * Math.sin(x * 9 + s * 7), Math.min(s, run - 0.03) + z0 + Math.sin(a) * 0.045 + (k > 0.07 ? 0.007 * Math.sin(x * 26) * (k - 0.07) * 8 : 0)]; }), c);
    [-1, 0, 1].forEach(i => pillow(g, i ? white : c, 0.56, 0.46, 0.17, i * w * 0.29, 0.7, zb + 0.15, 1.25, 0, i * 0.03));
    [-1, 1].forEach(s => { bolster(g, dark, s * (X - 0.13), 0.58, 0.03, 0.095, zf - zb - 0.18, Math.PI / 2); pillow(g, dark, 0.4, 0.34, 0.13, s * w * 0.15, 0.63, zb + 0.29, 1.15, 0, s * 0.12); });
  }

  // Broad wooden seat for the hall or veranda, with a mattress and bolsters
  function diwan(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), c = fabric(color, 0.75, 'velvet'), trim = fabric(0xd4a83a, 0.55), white = fabric(0xf6f2e8, 0.95), X = w / 2 - 0.05, Z = d / 2 - 0.05, sy = 0.32;
    CORNERS.forEach(([x, z]) => add(g, turned(sy, 0.042), m, x * X, 0, z * Z));
    [-1, 1].forEach(s => { add(g, rbox(X * 2, 0.11, 0.04, 0.008), m, 0, sy - 0.04, s * Z); add(g, rbox(0.04, 0.11, Z * 2, 0.008), m, s * X, sy - 0.04, 0); });
    const n = Math.round(w / 0.2), wave = [[-X + 0.05, sy - 0.08]];
    for (let i = 0; i <= n * 5; i++) wave.push([(X - 0.05) * (i / (n * 5) * 2 - 1), sy - 0.095 - 0.045 * Math.abs(Math.sin(Math.PI * i / 5))]);
    wave.push([X - 0.05, sy - 0.08]);
    add(g, cut(wave, 0.02, 0.003, false), m, 0, 0, Z + 0.004);
    for (let i = 0; i < n; i++) add(g, ball(0.012, 8, 6), metal(0xc79a3b, 0.3), -X + 0.05 + (X * 2 - 0.1) * (i + 0.5) / n, sy - 0.04, Z + 0.022);
    // Side rails with spindles
    [-1, 1].forEach(s => {
      [-1, 1].forEach(z => add(g, lathe([[0.03, 0], [0.036, 0.03], [0.02, 0.06], [0.032, 0.2], [0.02, 0.3], [0.032, 0.33], [0, 0.38]], 12), m, s * X, sy, z * Z));
      add(g, rod([s * X, sy + 0.3, -Z], [s * X, sy + 0.3, Z], 0.018, 10), m);
      for (let i = 1; i < 6; i++) add(g, lathe([[0.008, 0], [0.014, 0.08], [0.008, 0.15], [0.014, 0.22], [0.008, 0.29]], 8), m, s * X, sy + 0.01, -Z + Z * 2 * i / 6);
    });
    add(g, box(X * 2, 0.02, Z * 2), m, 0, sy, 0);
    cushion(g, c, [-X + 0.03, X - 0.03], [sy + 0.01, sy + 0.15], [-Z + 0.0, Z + 0.02], 0.04, 0.008);
    [-1, 1].forEach(s => add(g, box(X * 2 - 0.14, 0.004, 0.025), trim, 0, sy + 0.156, s * (Z - 0.09)));
    [-1, 1].forEach(s => add(g, box(0.025, 0.004, Z * 2 - 0.19), trim, s * (X - 0.11), sy + 0.155, 0));
    const r = Math.min(0.125, h * 0.17);
    [-1, 1].forEach(s => { bolster(g, white, s * (X - 0.17), sy + 0.15 + r, 0.02, r, Z * 2 - 0.12, Math.PI / 2, trim); [-1, 1].forEach(z => add(g, new THREE.TorusGeometry(r * 1.02, 0.008, 5, 22), trim, s * (X - 0.17), sy + 0.15 + r, 0.02 + z * (Z - 0.18))); });
    [-1, 0, 1].forEach(i => pillow(g, i ? white : trim, 0.42, 0.34, 0.15, i * w * 0.2, sy + 0.29, -Z + 0.17, 1.15, 0, i * 0.06));
  }

  // =================================================================== entries
  // Mattress widths in India: single 0.92, double 1.22, queen 1.52, king 1.83 m; length 1.98 m
  const items = {};
  const WIDE = { king: ['King', 1.83, 1], queen: ['Queen', 1.52, 0.85], double: ['Double', 1.22, 0.72], single: ['Single', 0.92, 0.56] };
  const sizes = (more, d, h, price, ids = ['king', 'queen', 'double', 'single']) => ids.map(id => ({ id, label: WIDE[id][0], size: [+(WIDE[id][1] + more).toFixed(2), d, h], price: Math.round(price * WIDE[id][2] / WIDE[ids[0]][2] / 5) * 5 }));
  const bed = (id, name, price, size, options, colors2, draw, variant, words, more = {}) => {
    items[id] = item(name, 'Beds', price, size, (color, o = {}) => { const g = G(); draw(g, color, { size: o.size || size, color2: o.color2 === undefined || o.color2 === null ? colors2[0] : o.color2, option: o.option }); return done(g); }, { colors: FABRICS, colors2, family: 'bed', variant, words, ...(options && { options }), ...more });
  };
  const by = (more, d, h, price, ids) => { const o = sizes(more, d, h, price, ids); return [price, o[0].size, o]; };
  const FRAME = [0x7a5233, ...WOODS], PLUSH = [0x6b6f76, 0xeae4d8, 0x2f4b5c, 0x143622, 0x5a2a3a, 0xd8a7b1, 0xc9b79c], METAL = [BLACK, WHITE, GOLD, SILVER, ROSE];

  // The two beds that were there before keep their names, sizes and prices
  const old = [['king', 'King', 1.84, 540], ['queen', 'Queen', 1.56, 460], ['double', 'Double', 1.26, 390], ['single', 'Single', 1.04, 320]].map(([id, label, w, price]) => ({ id, label, size: [w, 2.12, 1.06], price }));
  bed('bed_double', 'Double bed', 540, old[0].size, old, FRAME, upholstered, 'Padded headboard', ['double bed', 'king bed', 'queen bed', 'bed', 'palang', 'bistar']);
  bed('bed_single', 'Single bed', 320, old[3].size, null, FRAME, upholstered, 'Single, padded headboard', ['single bed', 'kids bed']);
  bed('bed_panel', 'Wooden panel bed', ...by(0.13, 2.16, 1.15, 580), WOODS, panel, 'Panel', ['panel bed', 'wooden bed', 'lakdi ka palang', 'sheesham bed'], { swap: 'bed_double' });
  bed('bed_tufted', 'Tufted bed', ...by(0.2, 2.2, 1.32, 760), PLUSH, tuftedBed, 'Tufted', ['tufted bed', 'velvet bed', 'luxury bed', 'cushion bed'], { swap: 'bed_double' });
  bed('bed_poster', 'Four poster bed', ...by(0.2, 2.18, 2.1, 890), [0x5b3a26, ...WOODS.filter(c => c !== 0x5b3a26)], fourPoster, 'Four poster', ['four poster bed', 'poster bed', 'canopy bed', 'suhag bed'], { swap: 'bed_panel' });
  bed('bed_platform', 'Platform bed', ...by(0.42, 2.24, 0.95, 620), WOODS, platform, 'Platform', ['platform bed', 'floating bed', 'modern bed'], { swap: 'bed_double' });
  bed('bed_storage', 'Storage bed', ...by(0.09, 2.26, 1.1, 660), WOODS, storage, 'Storage', ['storage bed', 'box bed', 'bed with drawers'], { swap: 'bed_double' });
  bed('bed_bunk', 'Bunk bed', 480, [1.08, 2.1, 1.75], [{ id: 'single', label: 'Single', size: [1.08, 2.1, 1.75], price: 480 }, { id: 'double', label: 'Double', size: [1.36, 2.1, 1.75], price: 590 }], WOODS, bunk, 'Bunk', ['bunk bed', 'double decker bed', 'bunk'], { swap: 'bed_single' });
  bed('bed_round', 'Round bed', 980, [2.2, 2.28, 1.1], [{ id: 'standard', label: '2.2 m', size: [2.2, 2.28, 1.1], price: 980 }, { id: 'large', label: '2.5 m', size: [2.5, 2.58, 1.1], price: 1180 }], PLUSH, roundBed, 'Round', ['round bed', 'gol bed', 'circle bed'], { swap: 'bed_tufted', note: 'The square around the bed counts as taken.' });
  bed('bed_low', 'Low wooden bed', ...by(0.24, 2.2, 0.76, 440), WOODS, lowBed, 'Low wooden', ['low bed', 'low wooden bed', 'japanese bed', 'floor bed'], { swap: 'bed_single' });
  bed('bed_daybed', 'Daybed', 340, [2.06, 0.98, 1.0], null, METAL, daybed, 'Daybed', ['daybed', 'day bed'], { seats: 3, swap: 'bed_single' });
  bed('bed_diwan', 'Diwan', 290, [1.96, 0.94, 0.76], null, WOODS, diwan, 'Diwan', ['diwan', 'divan', 'deewan', 'takht'], { seats: 3, colors: [0x721121, 0x143622, 0x0e1f3d, 0xd6a13d, 0xb5583f, 0xeae4d8] });

  Furniture.add(items);
})();
