// ============================================================================
// SOFAS, CHAIRS AND STOOLS
// More entries for the catalogue in furniture.js, made the same way. A drawing
// function gets (group, colour, { size: [w, d, h], color2, option }) and builds
// itself at that size, so arms and legs keep their thickness. Back at -Z, seat to +Z.
// "Left" and "right" are as seen from the front.
// ============================================================================
(() => {
  const { add, box, cyl, ball, lathe, tube, rod, rbox, metal, fabric, solid, wood, glass, GOLD, G, done, item, FABRICS, WOODS } = Furniture.kit;
  // Smooth sheet whose front is on the side of du x dv. It matters for the shadows it gets.
  const sheet = (cols, rows, f) => Furniture.kit.sheet(cols, rows, (u, v) => f(1 - u, v)), flipped = Furniture.kit.sheet;

  // ----------------------------------------------------------------- colours
  const SILVER = 0xc0c0c0, ROSE = 0xb76e79, WHITE = 0xf1efea, BLACK = 0x2b2b2d, METALS = [GOLD, SILVER, ROSE];
  const LEGS = [0x4a3020, 0x9a6b43, BLACK, GOLD, SILVER], GILT = [GOLD, SILVER, ROSE, WHITE, BLACK];
  const ROYAL = [0x721121, 0xfdfbf7, 0x143622, 0x0e1f3d, 0xd8a7b1, 0x5a2a3a];
  const LEATHER = [0x5b2e1c, 0x2b2b2d, 0x7a1f1f, 0x243b2f, 0xb08a5b, 0xeae4d8];
  // Gold, silver and rose gold shine; browns are wood; the rest is paint
  const finish = c => (METALS.includes(c) ? metal(c, 0.24) : wood(c, 0.45));
  const shade = (c, k) => [16, 8, 0].reduce((sum, s) => sum + (Math.max(0, Math.min(255, Math.round((c >> s & 255) * k))) << s), 0);

  // --------------------------------------------------------------- soft shapes
  // One normal for all corners at the same place, so a bent box has no hard edges
  function smooth(g) {
    g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, sums = new Map(), keys = [];
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join();
      if (!sums.has(key)) sums.set(key, new THREE.Vector3());
      sums.get(key).add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)));
      keys.push(key);
    }
    sums.forEach(v => v.normalize());
    keys.forEach((key, i) => { const v = sums.get(key); n.setXYZ(i, v.x, v.y, v.z); });
    return g;
  }

  // Upholstered block: rounded edges and faces that swell by `crown` (one number, or one per axis)
  function pad(w, h, d, r = 0.05, crown = 0.015, n = 8) {
    const g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, b = 1 - 4 / n, dim = [w, h, d];
    r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    const c = Array.isArray(crown) ? crown : [crown * 0.3, crown, crown], dir = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const t = [p.getX(i), p.getY(i), p.getZ(i)];
      dir.set(...t.map(v => Math.sign(v) * Math.max(0, (Math.abs(v) - b) / (1 - b)))).normalize();
      const at = t.map((v, k) => Math.sign(v) * Math.min(1, Math.abs(v) / b) * (dim[k] / 2 - r) + dir.getComponent(k) * r), X = at.map((v, k) => v / dim[k] * 2);
      p.setXYZ(i, ...at.map((v, k) => v + X[k] * c[k] * (1 - X[(k + 1) % 3] ** 2) * (1 - X[(k + 2) % 3] ** 2)));
    }
    return smooth(g);
  }
  // The same between two corners: [x0, x1], [y0, y1], [z0, z1]
  const mid = a => (a[0] + a[1]) / 2, long = a => Math.abs(a[1] - a[0]);
  const span = (g, m, x, y, z, r, crown, n) => add(g, pad(long(x), long(y), long(z), r, crown, n), m, mid(x), mid(y), mid(z));

  // Sewn cord round a cushion, w by d
  function welt(w, d, r, t = 0.006) {
    const pts = [];
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => [0, 1, 2, 3].forEach(k => { const a = (q + k / 3) * Math.PI / 2; pts.push([sx * (w / 2 - r), sz * (d / 2 - r), Math.cos(a), Math.sin(a)]); }));
    pts.push(pts[0]);
    return sheet(16, 5, (u, v) => { const [x, z, c, s] = pts[Math.round(u * 16)], b = v * Math.PI * 2, o = r + Math.cos(b) * t; return [x + c * o, -Math.sin(b) * t, z + s * o]; });
  }
  // Seat cushion with a cord along the top and bottom edge
  function cushion(g, m, x, y, z, r = 0.045, crown = 0.02, n = 8) {
    span(g, m, x, y, z, r, crown, n);
    [y[1] - r * 0.45, y[0] + r * 0.45].forEach(h => add(g, welt(long(x) - 0.004, long(z) - 0.004, r), m, mid(x), h, mid(z)));
  }

  // Loose pillow lying flat, corners pulled out
  function pillow(g, m, w, d, t, x, y, z, rx = 0, ry = 0, rz = 0) {
    const p = G();
    [1, -1].forEach(s => add(p, (s > 0 ? flipped : sheet)(10, 8, (u, v) => {
      const a = u * 2 - 1, b = v * 2 - 1, thick = Math.pow(Math.max(0, (1 - a ** 4) * (1 - b ** 4)), 0.55);
      return [a * w / 2 * (1 - 0.07 * (1 - b * b)), s * thick * t / 2, b * d / 2 * (1 - 0.07 * (1 - a * a))];
    }), m));
    p.position.set(x, y, z);
    p.rotation.set(rx, ry, rz);
    g.add(p);
  }

  // Round bolster lying along X, with a button and folds at each end
  function bolster(g, m, x, y, z, r, len, ry = 0, end = m) {
    const b = G(), geo = lathe([[0.008, -len / 2 + 0.012], [r * 0.6, -len / 2 - 0.004], [r * 0.92, -len / 2 + 0.012], [r, -len / 2 + 0.05], [r * 1.03, 0], [r, len / 2 - 0.05], [r * 0.92, len / 2 - 0.012], [r * 0.6, len / 2 + 0.004], [0.008, len / 2 - 0.012]], 20);
    add(b, geo, m, 0, 0, 0, 0, 0, Math.PI / 2);
    [-1, 1].forEach(s => add(b, ball(0.022, 8, 6), end, s * (len / 2 - 0.004), 0, 0));
    b.position.set(x, y, z);
    b.rotation.y = ry;
    g.add(b);
  }

  // A line through points [a, b]: u in 0..1 gives [a, b, outward a, outward b, whole length]
  function along(pts) {
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = len[len.length - 1], out = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    });
    return u => {
      const s = Math.max(0, Math.min(1, u)) * total;
      let i = 1;
      while (i < pts.length - 1 && len[i] < s) i++;
      const t = (s - len[i - 1]) / (len[i] - len[i - 1] || 1), mix = (a, b) => a + (b - a) * t;
      return [mix(pts[i - 1][0], pts[i][0]), mix(pts[i - 1][1], pts[i][1]), mix(out[i - 1][0], out[i][0]), mix(out[i - 1][1], out[i][1]), total];
    };
  }
  const curve = (pts, n = 48) => along(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', 0.5).getPoints(n).map(p => [p.x, p.y]));
  // Three sides of a room-shaped line seen from above: front left, round the back, front right
  function horseshoe(w, d, r) {
    const pts = [[-w / 2, d / 2]];
    r = Math.min(r, w / 2, d);
    for (let i = 0; i <= 10; i++) { const a = i / 20 * Math.PI; pts.push([-w / 2 + r - Math.cos(a) * r, -d / 2 + r - Math.sin(a) * r]); }
    for (let i = 0; i <= 10; i++) { const a = i / 20 * Math.PI; pts.push([w / 2 - r + Math.sin(a) * r, -d / 2 + r - Math.cos(a) * r]); }
    pts.push([w / 2, d / 2]);
    return along(pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-4));
  }
  // An outline [offset outwards, height] carried along a line on the floor, and its two closed ends
  const sweep = (path, prof, cols, rows, dent = () => 0) => sheet(cols, rows, (u, v) => {
    const [x, z, ox, oz] = path(u), [o, y] = prof(v), k = o + dent(u, v);
    return [x + ox * k, y, z + oz * k];
  });
  const sweepEnd = (path, prof, u, middle, n = 36) => (u ? sheet : flipped)(n, 1, (a, v) => {
    const [x, z, ox, oz] = path(u), [o, y] = prof(a), k = middle[0] + (o - middle[0]) * v;
    return [x + ox * k, middle[1] + (y - middle[1]) * v, z + oz * k];
  });

  // Diamond tufting: 1 at a button, a soft fold between buttons, 0 in the middle of a diamond.
  // a counts columns and b counts rows; buttons sit where a + b is even.
  function tuft(a, b) {
    const p = Math.abs(Math.cos(Math.PI * (a + b) / 2)), q = Math.abs(Math.cos(Math.PI * (a - b) / 2));
    return Math.min(1, 0.32 * Math.max(p ** 10, q ** 10) + 0.75 * (p * q) ** 5);
  }

  // Padded back that may curve forward at the sides. path: line on the floor, top(u): height
  // above `base`. cols and rows of buttons; 0 columns gives a plain back.
  function shell(g, m, { path, base, top, thick = 0.07, cols = 0, rows = 5, deep = 0.028, button = null, rim = null, rimR = 0.016, backM = m, lean = 0, ribs = 0 }) {
    const steps = cols ? cols * 5 : ribs ? ribs * 6 : 36, up = cols ? Math.round(rows * 4.4) : 10, W = path(0)[4];
    const at = (u, v, o) => { const [x, z, ox, oz] = path(u); return [x + ox * o, base + v * top(u), z + oz * o - lean * v]; };
    const soft = (u, v) => thick * Math.pow(Math.max(0, Math.min(1, 9 * Math.min(u * W, (1 - u) * W, v + 0.06, (1 - v) * top(u)) / 0.55)), 0.5);
    add(g, sheet(steps, up, (u, v) => at(u, v, -soft(u, v) + (cols ? deep * tuft(u * cols, v * rows) : ribs ? deep * (1 - Math.abs(Math.sin(Math.PI * u * ribs)) ** 0.6) : 0))), m);
    add(g, sheet(36, 4, (u, v) => at(1 - u, v, 0.012)), backM);
    if (button) for (let i = 1; i < cols; i++) for (let j = 1; j < rows; j++) if ((i + j) % 2 === 0) { const u = i / cols, v = j / rows; add(g, ball(0.0115, 5, 4), button, ...at(u, v, -soft(u, v) + deep * 0.8)); }
    const edge = [];
    for (let i = 0; i <= 32; i++) edge.push(at(i / 32, 1, 0));
    add(g, tube([at(0, 0, 0), at(0, 0.5, 0), ...edge, at(1, 0.5, 0), at(1, 0, 0)], rimR, 60, 6), rim || m);
  }

  // Flat outline [x, y] cut from a board of the given thickness, edges rounded
  function cut(pts, thick, bevel = 0.006, curved = true) {
    const s = new THREE.Shape(), v = pts.map(p => new THREE.Vector2(...p));
    s.moveTo(v[0].x, v[0].y);
    if (curved) s.splineThru([...v.slice(1), v[0]]); else v.slice(1).forEach(p => s.lineTo(p.x, p.y));
    const g = new THREE.ExtrudeGeometry(s, { depth: thick - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: curved ? pts.length * 6 : 1 });
    g.translate(0, 0, -thick / 2 + bevel);
    return g;
  }

  function scroll(s, turns, size) {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * Math.PI * 2 * turns, r = size * (1 - t * 0.82); pts.push([s * Math.cos(a) * r, Math.sin(a) * r, 0]); }
    return tube(pts, size * 0.17, 24, 5);
  }
  // Curved leg of old furniture; sx, sz point outwards
  function cabriole(g, m, x, z, sx, sz, h, r = 0.022) {
    add(g, tube([[x, h, z], [x + sx * 0.03, h * 0.7, z + sz * 0.03], [x - sx * 0.005, h * 0.3, z - sz * 0.005], [x + sx * 0.03, 0.022, z + sz * 0.03]], r, 12, 7), m);
    add(g, ball(r * 1.35, 8, 6), m, x + sx * 0.032, r * 1.3, z + sz * 0.032);
  }
  const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const legs = (g, m, w, d, h, r = 0.022, inset = 0.08) => CORNERS.forEach(([x, z]) => add(g, rod([x * (w / 2 - inset), h, z * (d / 2 - inset)], [x * (w / 2 - inset + 0.02), 0.002, z * (d / 2 - inset + 0.02)], r, 10), m));
  const turned = (h, r = 0.025) => lathe([[r * 0.55, 0], [r * 0.8, h * 0.05], [r * 0.55, h * 0.12], [r * 0.9, h * 0.55], [r * 1.25, h * 0.72], [r * 0.7, h * 0.8], [r * 1.2, h * 0.86], [r * 1.2, h]], 12);

  Furniture.kit.soft = { SILVER, ROSE, WHITE, BLACK, LEGS, GILT, ROYAL, finish, shade, smooth, pad, span, welt, cushion, pillow, bolster, along, curve, horseshoe, sweep, sweepEnd, tuft, shell, cut, scroll, cabriole, sheet, flipped, CORNERS, legs, turned, mid, long };

  // ==================================================================== sofas
  // How many seats fit a length, about 65 cm each
  const seatsIn = (len, each = 0.65) => Math.max(1, Math.round(len / each));

  const softSofa = seats => (g, color, { size: [w, d, h], color2 }) => {
    const c = fabric(color, 0.88), arm = Math.min(0.17, w * 0.2), inner = w - arm * 2, each = inner / (seats || seatsIn(inner)), zb = -d / 2, sy = Math.min(0.46, h * 0.53);
    span(g, c, [-w / 2 + 0.02, w / 2 - 0.02], [0.13, sy - 0.12], [zb + 0.02, d / 2 - 0.02], 0.03, 0, 6);
    const back = add(g, pad(w - 0.02, h - 0.2, 0.2, 0.07, 0.01), c, 0, 0.17 + (h - 0.2) / 2, zb + 0.13);
    back.rotation.x = -0.06;
    [-1, 1].forEach(s => { span(g, c, [s * (w / 2 - arm), s * w / 2], [0.125, sy + 0.16], [zb + 0.03, d / 2], 0.055, [0.008, 0.012, 0.008]); });
    for (let i = 0; i * each < inner - 0.01; i++) {
      const x = -inner / 2 + each * i;
      cushion(g, c, [x + 0.005, x + each - 0.005], [sy - 0.13, sy + 0.015], [zb + 0.2, d / 2 - 0.005], 0.045, 0.022);
      add(g, pad(each - 0.015, h - sy + 0.02, 0.19, 0.075, [0, 0.02, 0.03]), c, x + each / 2, sy + (h - sy) / 2 - 0.005, zb + 0.29, -0.2);
    }
    legs(g, finish(color2), w, d, 0.14, 0.018);
  };

  // L and U shapes. A side section either has its own back and end arm, or is a lounger to lie on.
  const cornerSofa = (left, right, lounger) => (g, color, { size: [w, d, h], color2 }) => {
    const c = fabric(color, 0.88), D = Math.min(0.95, d * 0.58, w * 0.42), arm = 0.16, bt = 0.19, zb = -d / 2, zf = d / 2, zm = zb + D, top = h - 0.1, sy = 0.45;
    const base = (x, z) => span(g, c, x, [0.12, 0.33], z, 0.03, 0, 6), hold = (x, z) => span(g, c, x, [0.12, 0.6], z, 0.055, 0.012);
    const rest = (x, z, ry, wide) => add(g, pad(wide - 0.015, 0.42, 0.18, 0.075, [0, 0.02, 0.03], 6), c, x, sy + 0.165, z, -0.18, ry).rotation.order = 'YXZ';
    base([-w / 2 + 0.02, w / 2 - 0.02], [zb + 0.02, zm - 0.02]);
    span(g, c, [-w / 2, w / 2], [0.2, top], [zb, zb + bt], 0.06, 0.01);
    const ends = [[-1, left], [1, right]].map(([s, side]) => {
      const X = s * w / 2, inX = s * (w / 2 - D);
      if (!side) { hold([X, X - s * arm], [zb + 0.04, zm]); return X - s * arm; }
      if (lounger) {
        hold([X, X - s * arm], [zb + 0.04, zm]);
        base([inX, X - s * (arm + 0.01)], [zm - 0.06, zf - 0.02]);
        cushion(g, c, [inX + s * 0.005, X - s * (arm + 0.005)], [sy - 0.13, sy + 0.015], [zb + bt - 0.02, zf], 0.045, 0.02, 6);
        rest((inX + X - s * arm) / 2, zb + bt + 0.075, 0, D - arm);
        return inX;
      }
      base([inX, X - s * 0.02], [zm - 0.06, zf - 0.02]);
      span(g, c, [X, X - s * bt], [0.2, top], [zb + 0.05, zf - arm * 0.6], 0.06, 0.01);
      hold([X, inX], [zf - arm, zf]);
      cushion(g, c, [inX + s * 0.005, X - s * bt], [sy - 0.13, sy + 0.015], [zb + bt - 0.02, zm - 0.005], 0.045, 0.02, 6);
      rest((inX + X - s * bt) / 2, zb + bt + 0.075, 0, D - bt - 0.02);
      const run = zf - arm - zm, n = seatsIn(run, 0.7), each = run / n;
      for (let i = 0; i < n; i++) {
        cushion(g, c, [inX + s * 0.005, X - s * bt], [sy - 0.13, sy + 0.015], [zm + each * i + 0.005, zm + each * (i + 1) - 0.005], 0.045, 0.02, 6);
        rest(X - s * (bt + 0.075), zm + each * (i + 0.5), -s * Math.PI / 2, each);
      }
      return inX;
    });
    const run = ends[1] - ends[0], n = seatsIn(run, 0.68), each = run / n;
    for (let i = 0; i < n; i++) {
      cushion(g, c, [ends[0] + each * i + 0.005, ends[0] + each * (i + 1) - 0.005], [sy - 0.13, sy + 0.015], [zb + bt - 0.02, zm], 0.045, 0.02, 6);
      rest(ends[0] + each * (i + 0.5), zb + bt + 0.075, 0, each);
    }
    const throwC = fabric(shade(color, 0.62), 0.85, 'velvet'), light = fabric(0xeae4d8, 0.9);
    [[-1, left], [1, right]].forEach(([s, side], i) => {
      const x = s * (w / 2 - (side && !lounger ? 0.4 : 0.36));
      pillow(g, i ? light : throwC, 0.44, 0.44, 0.15, x, sy + 0.2, zb + bt + 0.26, 1.25, 0, s * 0.12);
    });
    const leg = finish(color2), at = [[-1, zb + 0.08], [1, zb + 0.08], [-1, left ? zf - 0.08 : zm - 0.08], [1, right ? zf - 0.08 : zm - 0.08]];
    at.forEach(([s, z]) => add(g, cyl(0.022, 0.016, 0.13, 10), leg, s * (w / 2 - (lounger && z > zm ? arm + 0.08 : 0.08)), 0.065, z));
    [[left, -1], [right, 1]].forEach(([side, s]) => { if (side) [zm - 0.08, zf - 0.08].forEach(z => add(g, cyl(0.022, 0.016, 0.13, 10), leg, s * (w / 2 - D + 0.08), 0.065, z)); });
  };

  // Low rolled arms and back in one line, deep buttons all round
  function chesterfield(g, color, { size: [w, d, h], color2 }) {
    const c = fabric(color, 0.5, null), t = 0.15, H = h, R = 0.085, cy = H - R - 0.005, path = horseshoe(w - t * 2, d - t, 0.16), pts = [[-0.1, 0.28], [-0.1, 0.42], [-0.088, cy - 0.06]];
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.02 - i / 8 * 1.32); pts.push([Math.cos(a) * R + 0.022, cy + Math.sin(a) * R]); }
    pts.push([0.06, cy - 0.1], [0.058, 0.35], [0.055, 0.13]);
    const prof = curve(pts, 90), len = path(0)[4], cols = Math.round(len / 0.16 / 2) * 2, rows = 9;
    const front = v => Math.max(0, Math.min(1, (0.62 - v) * 12)); // buttons on the inside and over the roll only
    const g1 = G();
    add(g1, sweep(path, prof, cols * 5, 32, (u, v) => 0.024 * tuft(u * cols, v * rows) * front(v)), c);
    [0, 1].forEach(u => {
      add(g1, sweepEnd(path, prof, u, [0, 0.42]), c);
      const [x, z] = path(u);
      add(g1, tube(Array.from({ length: 22 }, (_, i) => { const [o, y] = prof(0.02 + i / 21 * 0.96), k = (u ? 1 : -1); return [x + k * o * 0.9, 0.42 + (y - 0.42) * 0.97, z + 0.002]; }), 0.006, 50, 5), c);
      add(g1, ball(0.02, 10, 8), finish(color2), x + (u ? 1 : -1) * 0.022, cy, z + 0.004);
    });
    for (let i = 1; i < cols; i++) for (let j = 1; j <= 5; j++) if ((i + j) % 2 === 0) {
      const [x, z, ox, oz] = path(i / cols), [o, y] = prof(j / rows);
      if (y > 0.4) add(g1, ball(0.011, 5, 4), c, x + ox * (o + 0.016 * (j < 4)), y, z + oz * (o + 0.016 * (j < 4)));
    }
    g1.position.z = t / 2 - 0.012;
    g.add(g1);
    const inner = w - t * 2 - 0.18, n = seatsIn(inner, 0.55), each = inner / n;
    span(g, c, [-w / 2 + 0.17, w / 2 - 0.17], [0.12, 0.3], [-d / 2 + 0.1, d / 2 - 0.02], 0.035, 0.005);
    for (let i = 0; i < n; i++) cushion(g, c, [-inner / 2 + each * i + 0.003, -inner / 2 + each * (i + 1) - 0.003], [0.29, 0.45], [-d / 2 + 0.2, d / 2 - 0.025], 0.045, 0.03);
    CORNERS.forEach(([x, z]) => add(g, lathe([[0.018, 0], [0.032, 0.02], [0.036, 0.05], [0.022, 0.075], [0.034, 0.09], [0.034, 0.13]], 14), finish(color2), x * (w / 2 - (z > 0 ? 0.13 : 0.19)), 0, z > 0 ? d / 2 - 0.09 : -d / 2 + 0.15));
  }

  // One raised end to lean on, half a back
  function chaise(g, color, { size: [w, d, h], color2 }) {
    const c = fabric(color, 0.75, 'velvet'), leg = finish(color2), L = w / 2, sy = 0.44;
    span(g, c, [-L + 0.1, L - 0.01], [0.2, 0.34], [-d / 2 + 0.02, d / 2 - 0.02], 0.04, 0);
    cushion(g, c, [-L + 0.14, L], [0.32, sy], [-d / 2 + 0.04, d / 2], 0.05, 0.02);
    // The raised end: an S-shaped outline carried across the seat
    const line = curve([[-L + 0.3, 0.36], [-L + 0.235, 0.5], [-L + 0.15, h - 0.14], [-L + 0.075, h - 0.02], [-L + 0.012, h - 0.05], [-L + 0.01, h - 0.13], [-L + 0.07, h - 0.17], [-L + 0.09, 0.45], [-L + 0.12, 0.2]], 70);
    const rows = 6, cols = Math.round(d / 0.13);
    add(g, flipped(cols * 5, 36, (u, v) => { const [x, y, ox, oy] = line(v), a = Math.abs(u - 0.5) * 2, k = (v < 0.5 ? 0.02 * tuft(u * cols, v * rows * 2) * (1 - a ** 8) : 0) + 0.012 * a ** 10; return [x - ox * k, y - oy * k, (u - 0.5) * (d - 0.02)]; }), c);
    [-1, 1].forEach(s => { add(g, (s > 0 ? flipped : sheet)(40, 1, (u, v) => { const [x0, y0, ox, oy] = line(u), x = x0 - ox * 0.012, y = y0 - oy * 0.012; return [-L + 0.14 + (x + L - 0.14) * v, 0.5 + (y - 0.5) * v, s * (d / 2 - 0.01)]; }), c); add(g, tube(Array.from({ length: 24 }, (_, i) => { const [x, y, ox, oy] = line(i / 23); return [x - ox * 0.01, y - oy * 0.01, s * (d / 2 - 0.01)]; }), 0.008, 50, 6), leg); });
    // Low back that falls towards the foot
    const back = along([[-L + 0.2, -d / 2 + 0.035], [L * 0.45, -d / 2 + 0.035]]);
    shell(g, c, { path: back, base: 0.36, top: u => (h - 0.42) * Math.pow(Math.cos(Math.PI / 2 * u), 0.7) + 0.06, thick: 0.08, cols: Math.round(w * 4.2), rows: 4, deep: 0.022, rim: leg, rimR: 0.012 });
    bolster(g, c, -L + 0.34, sy + 0.08, 0, 0.075, d - 0.14, Math.PI / 2, leg);
    CORNERS.forEach(([x, z]) => add(g, turned(0.21, 0.026), leg, x > 0 ? L - 0.09 : -L + 0.2, 0, z * (d / 2 - 0.09)));
  }

  const RECLINERS = { one: 1, two: 2, three: 3 };
  const recliner = open => (g, color, { size: [w, d, h], option }) => {
    const c = fabric(color, 0.55, null), dark = solid(0x24262a, 0.6), n = RECLINERS[option] || seatsIn(w - 0.2, 0.68), arm = Math.min(0.17, w * 0.18), each = (w - arm * 2) / n, k = d / 1.68, hinge = open ? -d / 2 + 0.62 * k : -d / 2 + 0.3, front = open ? hinge + 0.56 * k : d / 2 - 0.05;
    [-1, 1].forEach(s => {
      span(g, c, [s * (w / 2 - arm), s * (w / 2 - 0.006)], [0.03, 0.55], [hinge - (open ? 0.16 : 0.2), front + 0.02], 0.05, [0.006, 0, 0.01]);
      span(g, c, [s * (w / 2 - arm - 0.012), s * w / 2], [0.5, 0.64], [hinge - (open ? 0.18 : 0.22), front + 0.04], 0.065, [0, 0.015, 0.01]);
    });
    span(g, dark, [-w / 2 + arm, w / 2 - arm], [0, 0.2], [hinge - 0.12, front - 0.06], 0.02, 0, 6);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + arm + each * (i + 0.5), half = each / 2 - 0.006;
      span(g, c, [x - half, x + half], [0.2, 0.5], [hinge - 0.04, front], 0.075, [0, 0.035, 0.02]);
      const back = G(), tall = open ? 0.74 * k : (h - 0.42) / Math.cos(0.16);
      // Three soft rolls: lower back, shoulders, head
      [[0, 0.36, 0.2], [0.33, 0.37, 0.2], [0.67, 0.33, 0.22]].forEach(([at, part, t], k) => add(back, pad(half * 2 - (k === 2 ? 0.03 : 0), tall * part, t, 0.085, [0, 0.01, 0.03], n > 1 ? 6 : 8), c, 0, tall * (at + part / 2), k === 2 ? 0.035 : 0));
      add(back, pad(half * 2 - 0.02, tall * 0.94, 0.12, 0.05, 0, 6), c, 0, tall * 0.47, -0.1);
      back.position.set(x, 0.42, hinge);
      back.rotation.x = open ? -Math.acos(Math.max(0.35, Math.min(0.9, (h - 0.52) / tall))) : -0.16;
      g.add(back);
      if (open) { add(g, pad(half * 2 - 0.02, 0.13, 0.42 * k, 0.055, [0, 0.02, 0.01]), c, x, 0.45, front + 0.25 * k, -0.06); [-1, 1].forEach(s => add(g, rod([x + s * half * 0.7, 0.18, front - 0.1], [x + s * half * 0.7, 0.4, front + 0.26 * k], 0.012, 6), dark)); } else { span(g, c, [x - half + 0.004, x + half - 0.004], [0.06, 0.33], [front - 0.05, d / 2], 0.045, [0, 0, 0.015]); }
    }
    add(g, rbox(0.012, 0.03, 0.14, 0.005), metal(0x9aa0a6, 0.3), w / 2 - 0.004, 0.4, front - 0.2, 0.3);
  };

  // Back folds down to make one flat bed
  const sofaBed = open => (g, color, { size: [w, d, h], color2 }) => {
    const c = fabric(color, 0.88), leg = finish(color2), n = Math.max(3, Math.round(w / 0.48)), each = w / n;
    const mat = (depth, rows, place) => { const m = G(); for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { add(m, pad(each - 0.004, 0.17, depth / rows - 0.004, 0.05, [0, 0.022, 0]), c, -w / 2 + each * (i + 0.5), 0, depth / rows * (j + 0.5)); if (i) add(m, ball(0.014, 8, 6), c, -w / 2 + each * i, 0.075, depth / rows * (j + 0.5)); } place(m); g.add(m); };
    if (open) {
      const half = d / 2;
      mat(half - 0.006, 2, m => m.position.set(0, 0.335, 0.004));
      mat(half - 0.006, 2, m => m.position.set(0, 0.335, -d / 2 + 0.002));
      const white = fabric(0xf4f1ea, 0.95);
      [-1, 1].forEach(s => pillow(g, white, 0.6, 0.4, 0.17, s * w * 0.22, 0.5, -d / 2 + 0.26, 0.12, s * 0.05));
      add(g, pad(w * 0.42, 0.06, d * 0.55, 0.028, 0.012, 6), fabric(shade(color, 0.6), 0.95, 'wool'), w * 0.2, 0.45, d * 0.12, 0, 0.04);
    } else {
      const seat = d - 0.2;
      mat(seat, 2, m => m.position.set(0, 0.355, -d / 2 + 0.2));
      mat(h - 0.36, 1, m => { m.position.set(0, 0.36, -d / 2 + 0.185); m.rotation.x = -Math.PI / 2 - 0.13; });
      [-1, 1].forEach(s => bolster(g, c, s * (w / 2 - 0.1), 0.53, 0.06, 0.085, seat - 0.16, Math.PI / 2));
    }
    const rail = open ? [-d / 2 + 0.12, d / 2 - 0.12] : [-d / 2 + 0.26, d / 2 - 0.12];
    rail.forEach(z => { add(g, box(w - 0.24, 0.04, 0.04), leg, 0, 0.235, z); [-1, 1].forEach(s => add(g, rod([s * (w / 2 - 0.16), 0.235, z], [s * (w / 2 - 0.1), 0, z], 0.017, 9), leg)); });
  };

  // Low blocks pushed together, one loose block in front
  function modular(g, color, { size: [w, d, h] }) {
    const c = fabric(color, 0.95, 'wool'), n = Math.max(2, Math.round(w / 0.9)), each = w / n, D = Math.min(0.95, d * 0.52), sy = Math.min(0.43, h * 0.6);
    const seat = (x, z, dd) => { span(g, c, [x + 0.006, x + each - 0.006], [0.035, sy - 0.15], [z, z + dd], 0.06, [0, 0, 0.01]); span(g, c, [x + 0.004, x + each - 0.004], [sy - 0.17, sy], [z, z + dd], 0.08, [0, 0.03, 0.012]); };
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + each * i;
      seat(x, -d / 2, D);
      span(g, c, [x + 0.006, x + each - 0.006], [sy - 0.05, h], [-d / 2, -d / 2 + 0.26], 0.1, [0, 0.02, 0.025]);
    }
    span(g, c, [w / 2 - 0.25, w / 2 - 0.002], [sy - 0.05, h - 0.08], [-d / 2 + 0.24, -d / 2 + D - 0.01], 0.1, [0.02, 0.02, 0]);
    seat(-w / 2, -d / 2 + D + 0.02, d - D - 0.02);
    add(g, box(w - 0.16, 0.05, D - 0.14), solid(0x1c1d1f, 0.9), 0, 0.026, -d / 2 + D / 2);
    add(g, box(each - 0.16, 0.05, d - D - 0.16), solid(0x1c1d1f, 0.9), -w / 2 + each / 2, 0.026, d / 2 - (d - D) / 2);
    pillow(g, fabric(shade(color, 0.6), 0.9, 'velvet'), 0.42, 0.4, 0.17, -w / 2 + each * 0.5, sy + 0.13, -d / 2 + 0.4, 0.9, 0, 0.06);
    pillow(g, fabric(0xb5583f, 0.9), 0.42, 0.3, 0.14, w / 2 - 0.48, sy + 0.14, -d / 2 + 0.38, 1.2, -0.25, -0.1);
  }

  // Teak or sheesham frame with turned spindles and loose cushions
  function woodenSofa(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), c = fabric(color, 0.85), zb = -d / 2 + 0.06, zf = d / 2 - 0.05, X = w / 2 - 0.05, sy = 0.34, rail = h - 0.1;
    [-1, 1].forEach(s => {
      add(g, lathe([[0.022, 0], [0.03, 0.03], [0.02, 0.06], [0.032, 0.2], [0.034, 0.36], [0.02, 0.39], [0.032, 0.44], [0.022, 0.52], [0.03, 0.6]], 14), m, s * X, 0, zf);
      add(g, rod([s * X, 0, zb], [s * X, sy, zb], 0.03, 10), m);
      add(g, rod([s * X, sy, zb], [s * X, rail, zb - 0.03], 0.028, 10), m);
      add(g, lathe([[0.02, 0], [0.032, 0.02], [0.018, 0.05], [0, 0.075]], 12), m, s * X, rail, zb - 0.03);
      // Arm that dips and curls over at the front
      add(g, tube([[s * X, 0.63, zb - 0.01], [s * X, 0.615, 0], [s * X, 0.635, zf - 0.04], [s * X, 0.62, zf + 0.035], [s * X, 0.58, zf + 0.025]], 0.026, 24, 9), m);
      for (let i = 0; i < 4; i++) add(g, lathe([[0.008, 0], [0.013, 0.06], [0.008, 0.1], [0.016, 0.14], [0.008, 0.18], [0.013, 0.22], [0.008, 0.27]], 8), m, s * X, sy + 0.01, zb + (zf - zb) * (i + 1) / 5);
      add(g, box(0.035, 0.09, zf - zb), m, s * X, sy - 0.03, (zb + zf) / 2);
    });
    [zb, zf].forEach(z => add(g, box(X * 2, 0.09, 0.035), m, 0, sy - 0.03, z));
    // Scalloped board under the front rail
    const n = Math.max(2, Math.round(w / 0.32)), low = [[-X + 0.03, sy - 0.07]];
    for (let i = 0; i <= n * 6; i++) low.push([-X + 0.03 + (X * 2 - 0.06) * i / (n * 6), sy - 0.085 - 0.045 * Math.abs(Math.sin(Math.PI * i / 6))]);
    low.push([X - 0.03, sy - 0.07]);
    add(g, cut(low, 0.02, 0.003, false), m, 0, 0, zf + 0.004);
    add(g, box(X * 2, 0.02, zf - zb), m, 0, sy, (zb + zf) / 2);
    // Back: carved top board and spindles
    const crest = [[-X, rail - 0.11], [X, rail - 0.11], [X, rail - 0.02]];
    for (let i = 1; i < 14; i++) { const t = i / 14; crest.push([X - X * 2 * t, rail - 0.02 + 0.09 * Math.sin(Math.PI * t) ** 1.5 + 0.012 * Math.sin(t * Math.PI * 5)]); }
    crest.push([-X, rail - 0.02]);
    add(g, cut(crest, 0.035, 0.006, false), m, 0, 0, zb - 0.026);
    [-0.13, 0, 0.13].forEach((x, i) => add(g, i === 1 ? new THREE.TorusGeometry(0.035, 0.008, 6, 18) : scroll(i ? 1 : -1, 1.3, 0.036), m, x, rail - 0.03, zb - 0.004));
    add(g, box(X * 2, 0.045, 0.03), m, 0, sy + 0.1, zb - 0.006);
    const bars = Math.round(X * 2 / 0.085);
    for (let i = 1; i < bars; i++) add(g, rod([-X + X * 2 * i / bars, sy + 0.11, zb - 0.008], [-X + X * 2 * i / bars, rail - 0.1, zb - 0.026], 0.0095, 7), m);
    const inner = X * 2 - 0.07, seats = seatsIn(inner, 0.58), each = inner / seats;
    for (let i = 0; i < seats; i++) {
      const x = -inner / 2 + each * i;
      cushion(g, c, [x + 0.004, x + each - 0.004], [sy + 0.01, sy + 0.12], [zb + 0.03, zf + 0.015], 0.035, 0.02);
      add(g, pad(each - 0.02, Math.min(0.4, h - sy - 0.2), 0.12, 0.045, [0, 0.01, 0.03]), c, x + each / 2, sy + 0.31, zb + 0.085, -0.13);
      add(g, ball(0.013, 8, 6), c, x + each / 2, sy + 0.31, zb + 0.172);
    }
  }

  // Part of a ring; the ends come forward
  function curvedSofa(g, color, { size: [w, d, h] }) {
    const c = fabric(color, 0.95, 'wool'), deep = Math.min(0.92, d * 0.8);
    let best = 1, off = 9;
    for (let a = 0.3; a < 1.5; a += 0.01) { const R = w / 2 / Math.sin(a), gap = Math.abs(R - (R - deep) * Math.cos(a) - d); if (gap < off && R > deep + 0.2) { off = gap; best = a; } }
    const R = w / 2 / Math.sin(best), pts = Array.from({ length: 41 }, (_, i) => { const a = -best + best * 2 * i / 40; return [Math.sin(a) * R, -d / 2 + R - Math.cos(a) * R]; }), path = along(pts);
    const block = (x0, x1, y0, y1, r, bulge) => { const p = []; [[x0 + r, y0 + r, Math.PI], [x1 - r, y0 + r, Math.PI * 1.5], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2]].forEach(([cx, cy, a0], q) => { for (let i = 0; i <= 4; i++) { const a = a0 + i / 8 * Math.PI; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } if (q === 2) p.push([(x0 + x1) / 2, y1 + bulge]); }); p.push(p[0]); return along(p); };
    const part = (prof, middle, u0 = 0, u1 = 1) => {
      const own = u => path(u0 + (u1 - u0) * u);
      const round = u => { const e = Math.min(u, 1 - u) * (u1 - u0) * path(0)[4]; return e < 0.07 ? 1 - 0.32 * (1 - Math.sqrt(1 - (1 - e / 0.07) ** 2)) : 1; };
      const at = (u, a, k = 1) => { const [x, z, ox, oz] = own(u), [o, y] = prof(a), s = round(u) * k, off2 = middle[0] + (o - middle[0]) * (k < 1 ? s : 1 - (1 - round(u)) * 0.35); return [x + ox * off2, middle[1] + (y - middle[1]) * s, z + oz * off2]; };
      add(g, flipped(40, 26, (u, v) => at(u, v)), c);
      [0, 1].forEach(u => add(g, (u ? flipped : sheet)(26, 4, (a, v) => at(u, a, v)), c));
    };
    const sy = Math.min(0.44, h * 0.58);
    part(block(-deep + 0.03, -0.1, 0.07, sy - 0.14, 0.05, 0), [-deep / 2, (sy - 0.07) / 2]);
    [0, 0.5].forEach(u => part(block(-deep, -0.16, sy - 0.17, sy, 0.075, 0.015), [-deep / 2 - 0.08, sy - 0.085], u + (u ? 0.002 : 0), u + (u ? 0.5 : 0.498)));
    part(block(-0.27, 0, 0.09, h, 0.12, 0), [-0.135, h / 2]);
    const base = solid(0x1c1d1f, 0.9);
    add(g, sheet(40, 1, (u, v) => { const [x, z, ox, oz] = path(0.03 + u * 0.94), o = v ? -0.14 : -deep + 0.13; return [x + ox * o, 0.05, z + oz * o]; }), base);
    [-deep + 0.13, -0.14].forEach(o => add(g, sheet(40, 1, (u, v) => { const [x, z, ox, oz] = path(0.03 + u * 0.94); return [x + ox * o, v * 0.09, z + oz * o]; }), base));
    [[0.2, 0.62, -0.25], [0.8, 1.25, 0.25]].forEach(([u, k, rz]) => { const [x, z, ox, oz] = path(u); pillow(g, fabric(shade(color, k > 1 ? 0.75 : k), 0.9, 'velvet'), 0.4, 0.36, 0.15, x - ox * 0.42, sy + 0.12, z - oz * 0.42, 0.9, Math.atan2(-ox, -oz), rz * 0.4); });
  }

  // Mattress on the floor with round bolsters: for mehndi, sangeet and prayers
  function baithak(g, color, { size: [w, d, h] }) {
    const white = fabric(0xf6f2e8, 0.95), c = fabric(color, 0.8, 'velvet'), gold = fabric(0xd4a83a, 0.6), n = Math.max(1, Math.round(w / 0.9)), each = w / n;
    span(g, white, [-w / 2, w / 2], [0, 0.16], [-d / 2, d / 2], 0.05, [0, 0.01, 0.004]);
    span(g, c, [-w / 2 + 0.03, w / 2 - 0.03], [0.155, 0.176], [-d / 2 + 0.28, d / 2 - 0.05], 0.009, 0.006);
    [-d / 2 + 0.32, d / 2 - 0.09].forEach(z => add(g, box(w - 0.09, 0.003, 0.03), gold, 0, 0.1815, z));
    [-1, 1].forEach(s => add(g, box(0.03, 0.003, d - 0.41), gold, s * (w / 2 - 0.075), 0.1815, 0.115));
    const r = Math.min(0.125, (h - 0.16) / 2);
    for (let i = 0; i < n; i++) { const x = -w / 2 + each * (i + 0.5); bolster(g, i % 2 ? c : white, x, 0.16 + r, -d / 2 + r + 0.03, r, each * 0.86, 0, gold); [-1, 1].forEach(s => add(g, new THREE.TorusGeometry(r * 1.02, 0.007, 5, 22), gold, x + s * each * 0.32, 0.16 + r, -d / 2 + r + 0.03, 0, Math.PI / 2)); }
    for (let i = 0; i < n; i++) pillow(g, i % 2 ? white : c, 0.36, 0.36, 0.13, -w / 2 + each * (i + 0.5) + 0.05, 0.34, -d / 2 + r * 2 + 0.13, 1.15, 0, i % 2 ? 0.12 : -0.1);
  }

  // ------------------------------------------------------------ wedding sofas
  const carvedLegs = (g, gold, w, d, h) => CORNERS.forEach(([x, z]) => cabriole(g, gold, x * (w / 2 - 0.09), z * (d / 2 - 0.09), x, z, h, 0.024));
  function apron(g, m, w, y, z, drop = 0.045) {
    const n = Math.max(3, Math.round(w / 0.28));
    [0.002, -0.014].forEach(o => add(g, (o > 0 ? sheet : flipped)(n * 5, 1, (u, v) => [(u - 0.5) * w, y - (1 - v) * (0.03 + drop * Math.abs(Math.sin(u * Math.PI * n))), z + o]), Object.assign(m.clone(), { side: THREE.DoubleSide })));
  }

  // Tall buttoned back whose sides come forward like wings
  function wingedCouple(g, color, { size: [w, d, h], color2 }) {
    const gold = finish(color2), c = fabric(color, 0.62, 'velvet'), glassy = solid(0xfdf6e3, 0.08, 0.5), path = horseshoe(w - 0.05, d - 0.1, 0.16), len = path(0)[4], side = (d - 0.2) / len;
    const top = u => { const e = Math.min(u, 1 - u); if (e < side) { const t = e / side; return 0.36 + (h - 0.92) * t * t * (3 - 2 * t) * 0.86; } const t = (e - side) / (0.5 - side); return 0.36 + (h - 0.92) * (0.86 + 0.14 * Math.sin(t * Math.PI / 2)) + 0.13 * Math.max(0, Math.sin((t - 0.45) / 0.55 * Math.PI / 2)) ** 2; };
    const cols = Math.round(len / 0.17 / 2) * 2;
    const back = G();
    shell(back, c, { path, base: 0.3, top, thick: 0.1, cols, rows: 7, deep: 0.032, button: glassy, rim: gold, rimR: 0.02 });
    back.position.z = -0.03;
    g.add(back);
    span(g, gold, [-w / 2 + 0.02, w / 2 - 0.02], [0.23, 0.31], [-d / 2 + 0.03, d / 2 - 0.05], 0.02, 0, 6);
    apron(g, gold, w - 0.12, 0.245, d / 2 - 0.045);
    const inner = w - 0.28;
    [-1, 1].forEach(s => cushion(g, c, [s * 0.003, s * inner / 2], [0.3, 0.47], [-d / 2 + 0.13, d / 2 - 0.015], 0.05, 0.028));
    carvedLegs(g, gold, w, d - 0.04, 0.24);
    [-1, 1].forEach(s => pillow(g, fabric(0xe9d9a8, 0.45, null), 0.36, 0.36, 0.14, s * (inner / 2 - 0.2), 0.65, -d / 2 + 0.25, 1.2, 0, -s * 0.15));
    const cy = 0.3 + top(0.5);
    [-1, 1].forEach(s => add(g, scroll(s, 1.4, 0.075), gold, s * 0.11, cy + 0.015, -d / 2 + 0.03));
    add(g, ball(1, 10, 8), gold, 0, cy + 0.065, -d / 2 + 0.03).scale.set(0.026, 0.065, 0.02);
  }

  // Sea-shell back inside a gold ring
  function shellCouple(g, color, { size: [w, d, h], color2 }) {
    const gold = finish(color2), c = fabric(color, 0.62, 'velvet'), R = Math.min(w / 2 - 0.03, (h - 0.3) / 1.45), cy = h - R - 0.03, z = -d / 2 + 0.1, a0 = -Math.asin(Math.min(1, (cy - 0.3) / R)), sweepA = Math.PI - a0 * 2, ribs = 17;
    const at = (u, v, o) => { const a = a0 + sweepA * u, r = R * (0.06 + 0.94 * v); return [Math.cos(a) * r, Math.max(0.3, cy + Math.sin(a) * r - (1 - v) * (cy - 0.36)), z + o]; };
    add(g, flipped(ribs * 6, 14, (u, v) => at(u, v, 0.025 + 0.07 * v * Math.abs(Math.sin(Math.PI * u * ribs)) ** 0.7 * Math.sqrt(Math.max(0, 1 - v ** 14)))), c);
    add(g, flipped(60, 3, (u, v) => at(1 - u, v, -0.03)), c);
    const ring = Array.from({ length: 41 }, (_, i) => at(i / 40, 1, 0));
    add(g, tube(ring, 0.028, 90, 8), gold);
    add(g, tube(ring.map(([x, y]) => [x * 1.035, cy + (y - cy) * 1.035, z - 0.01]), 0.011, 90, 6), gold);
    for (let i = 1; i < ribs; i++) add(g, ball(0.017, 7, 5), gold, ...at(i / ribs, 1.0, 0.026));
    span(g, gold, [-w / 2 + 0.02, w / 2 - 0.02], [0.2, 0.28], [-d / 2 + 0.05, d / 2 - 0.03], 0.02, 0, 6);
    cushion(g, c, [-w / 2 + 0.02, w / 2 - 0.02], [0.27, 0.46], [-d / 2 + 0.12, d / 2], 0.07, 0.03);
    [-1, 1].forEach(s => { bolster(g, c, s * (w / 2 - 0.13), 0.56, 0.05, 0.095, d - 0.3, Math.PI / 2, gold); });
    [-1, 1].forEach(x => [-1, 1].forEach(s => { add(g, lathe([[0.012, 0], [0.018, 0.02], [0.03, 0.2]], 12), gold, x * (w / 2 - 0.12), 0, s * (d / 2 - 0.12)); }));
  }

  // Padded medallion in a carved frame, standing upright at z
  function medallion(g, c, frame, x, y, z, rx, ry, { tilt = 0, r = 0.018, deep = 0.045, back = c } = {}) {
    const m = G();
    add(m, sheet(28, 8, (u, v) => { const a = u * Math.PI * 2, k = 1 - v; return [Math.cos(a) * rx * k, Math.sin(a) * ry * k, deep * Math.sqrt(Math.max(0, 1 - k ** 4))]; }), c);
    add(m, sheet(28, 1, (u, v) => { const a = -u * Math.PI * 2, k = 1 - v; return [Math.cos(a) * rx * k, Math.sin(a) * ry * k, -0.006]; }), back);
    const oval = k => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2; return [Math.cos(a) * rx * k, Math.sin(a) * ry * k, 0]; });
    add(m, tube(oval(1), r, 44, 7, true), frame);
    m.position.set(x, y, z);
    m.rotation.x = -tilt;
    g.add(m);
  }

  // Three padded ovals in a carved frame, open arms
  function carvedCouple(g, color, { size: [w, d, h], color2 }) {
    const gold = finish(color2), c = fabric(color, 0.62, 'velvet'), z = -d / 2 + 0.07, side = w / 2 - 0.05, big = Math.min(0.36, w * 0.18), wing = (side - big) / 2 - 0.02;
    const cy = 0.5 + (h - 0.62) / 2, ry = (h - 0.66) / 2;
    medallion(g, c, gold, 0, cy, z, big, ry, { r: 0.026, deep: 0.06 });
    [-1, 1].forEach(s => {
      const x = s * (big + 0.03 + wing);
      medallion(g, c, gold, x, cy - 0.07, z, wing, ry * 0.8, { r: 0.022, deep: 0.055 });
      add(g, scroll(s, 1.4, 0.08), gold, s * (big + 0.02), cy + ry * 0.86, z);
      add(g, scroll(-s, 1.3, 0.06), gold, s * (side - 0.03), cy + ry * 0.5, z);
      add(g, tube([[s * (side - 0.02), 0.3, z], [s * side, cy - 0.12, z], [s * (side - 0.03), cy + ry * 0.45, z], [s * (big + wing + 0.03), cy + ry * 0.79, z], [s * (big * 0.9), cy + ry * 0.62, z], [s * (big * 0.55), cy + ry * 0.9, z]], 0.02, 36, 7), gold);
      add(g, rod([s * (big + 0.015), 0.32, z], [s * (big + 0.015), cy + ry * 0.7, z], 0.018, 8), gold);
      // Open arm with a pad and a curl
      add(g, tube([[s * side, 0.72, z], [s * (side + 0.005), 0.7, 0], [s * side, 0.68, d / 2 - 0.16], [s * side, 0.6, d / 2 - 0.09], [s * side, 0.5, d / 2 - 0.17], [s * side, 0.32, d / 2 - 0.12]], 0.022, 30, 8), gold);
      add(g, pad(0.075, 0.05, d * 0.42, 0.024, 0.005, 6), c, s * side, 0.725, -0.03);
      add(g, scroll(s, 1.5, 0.045), gold, s * (side + 0.01), 0.64, d / 2 - 0.1, 0, Math.PI / 2);
      add(g, ball(1, 8, 6), gold, s * 0.05, cy + ry + 0.05, z, 0, 0, -s * 0.6).scale.set(0.022, 0.06, 0.018);
    });
    add(g, ball(1, 10, 8), gold, 0, cy + ry + 0.06, z).scale.set(0.028, 0.06, 0.02);
    add(g, ball(0.02, 10, 8), solid(0xa3122f, 0.15, 0.2), 0, cy + ry + 0.025, z + 0.022);
    span(g, gold, [-w / 2 + 0.02, w / 2 - 0.02], [0.25, 0.32], [-d / 2 + 0.03, d / 2 - 0.03], 0.02, 0, 6);
    apron(g, gold, w - 0.1, 0.27, d / 2 - 0.025, 0.06);
    cushion(g, c, [-w / 2 + 0.08, w / 2 - 0.08], [0.31, 0.47], [-d / 2 + 0.11, d / 2 - 0.02], 0.055, 0.03);
    carvedLegs(g, gold, w, d, 0.26);
  }

  // =================================================================== chairs
  function thronePiece(g, color, w, d, h, frame) {
    const gold = finish(frame), c = fabric(color, 0.62, 'velvet'), z = -d / 2 + 0.08, bw = w - 0.16, path = along([[-bw / 2, z], [bw / 2, z]]), top = u => (h - 0.76) + 0.17 * Math.sin(Math.PI * u) ** 1.4;
    shell(g, c, { path, base: 0.42, top, thick: 0.085, cols: Math.round(bw / 0.17 / 2) * 2, rows: 8, deep: 0.028, button: gold, rim: gold, rimR: 0.028, lean: 0.05 });
    [-1, 1].forEach(s => {
      const x = s * (bw / 2 + 0.03), y1 = 0.42 + top(0) + 0.04;
      add(g, lathe([[0.024, 0], [0.034, 0.03], [0.024, 0.07], [0.028, y1 * 0.45], [0.036, y1 * 0.5], [0.024, y1 * 0.55], [0.026, y1 - 0.06], [0.04, y1 - 0.03], [0.018, y1], [0.034, y1 + 0.035], [0.012, y1 + 0.08], [0, y1 + 0.1]], 10), gold, x, 0, z - 0.03);
      const ax = s * (w / 2 - 0.055);
      add(g, tube([[ax, 0.76, z + 0.02], [ax, 0.75, 0.02], [ax, 0.72, d / 2 - 0.13], [ax, 0.63, d / 2 - 0.1], [ax, 0.45, d / 2 - 0.13], [ax, 0.36, d / 2 - 0.09]], 0.026, 20, 7), gold);
      add(g, pad(0.09, 0.055, d * 0.46, 0.026, 0.006, 6), c, ax, 0.785, -0.03);
      add(g, scroll(s, 1.5, 0.055), gold, ax, 0.69, d / 2 - 0.085, 0, Math.PI / 2);
      add(g, scroll(s, 1.5, 0.07), gold, s * 0.12, 0.42 + top(0.5) + 0.03, z - 0.045);
    });
    // Crown: five points and a red stone
    for (let i = -2; i <= 2; i++) { const a = i * 0.36, l = 0.075 - Math.abs(i) * 0.01; add(g, ball(1, 7, 5), gold, Math.sin(a) * 0.09, 0.42 + top(0.5) + 0.02 + Math.cos(a) * 0.075, z - 0.045, 0, 0, -a).scale.set(0.017, l, 0.015); }
    add(g, ball(0.024, 10, 8), solid(0xa3122f, 0.15, 0.2), 0, 0.42 + top(0.5) + 0.04, z - 0.02);
    span(g, gold, [-w / 2 + 0.03, w / 2 - 0.03], [0.29, 0.37], [-d / 2 + 0.05, d / 2 - 0.05], 0.02, 0, 6);
    apron(g, gold, w - 0.14, 0.31, d / 2 - 0.045, 0.05);
    span(g, c, [-w / 2 + 0.09, w / 2 - 0.09], [0.36, 0.52], [z + 0.03, d / 2 - 0.04], 0.055, 0.03, 6);
    CORNERS.forEach(([x, s]) => { if (s > 0) cabriole(g, gold, x * (w / 2 - 0.09), d / 2 - 0.1, x, 1, 0.3, 0.026); });
  }
  const throne = (g, color, { size: [w, d, h], color2 }) => thronePiece(g, color, w, d, h, color2);
  function thronePair(g, color, { size: [w, d, h], color2 }) {
    const one = G(), each = Math.min(0.9, w * 0.47);
    thronePiece(one, color, each, d, h, color2);
    const baked = done(one);
    [-1, 1].forEach(s => { const c = baked.clone(); c.position.x = s * (w - each) / 2; g.add(c); });
  }

  // Padded all over, tall straight back
  function parsons(g, color, { size: [w, d, h], color2 }) {
    const c = fabric(color, 0.85), leg = finish(color2), sy = 0.47;
    span(g, c, [-w / 2, w / 2], [sy - 0.14, sy], [-d / 2 + 0.05, d / 2], 0.035, 0.015);
    add(g, welt(w - 0.01, d - 0.06, 0.035, 0.005), c, 0, sy - 0.02, 0.025);
    add(g, pad(w, h - sy + 0.12, 0.085, 0.036, [0, 0.008, 0.012]), c, 0, sy - 0.12 + (h - sy + 0.12) / 2, -d / 2 + 0.085, -0.1);
    for (let i = 1; i < 4; i++) add(g, rod([-w / 2 + w * i / 4, sy + 0.05, -d / 2 + 0.12], [-w / 2 + w * i / 4, h - 0.05, -d / 2 + 0.085], 0.0028, 4), c);
    CORNERS.forEach(([x, z]) => add(g, rod([x * (w / 2 - 0.045), sy - 0.13, z > 0 ? d / 2 - 0.05 : -d / 2 + 0.1], [x * (w / 2 - 0.035), 0.001, z > 0 ? d / 2 - 0.04 : -d / 2 + 0.05], 0.017, 4), leg));
  }

  // Solid wood, three curved slats in the back
  function ladderBack(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), c = fabric(color, 0.85), zb = -d / 2 + 0.075, X = w / 2 - 0.03;
    [-1, 1].forEach(s => {
      add(g, tube([[s * X, 0, zb - 0.02], [s * X, 0.42, zb + 0.015], [s * (X - 0.005), 0.7, zb], [s * (X - 0.012), h, zb - 0.03]], 0.017, 18, 8), m);
      add(g, rod([s * X, 0.43, d / 2 - 0.035], [s * X, 0, d / 2 - 0.03], 0.017, 8), m);
      add(g, rod([s * X, 0.2, d / 2 - 0.035], [s * X, 0.2, zb], 0.009, 7), m);
    });
    [[h - 0.055, 0.075], [h - 0.18, 0.05], [h - 0.29, 0.05]].forEach(([y, tall]) => [0.011, -0.011].forEach(o => add(g, (o > 0 ? sheet : flipped)(12, 2, (u, v) => [(u - 0.5) * X * 2, y + (v - 0.5) * tall * (1 + 0.25 * Math.sin(Math.PI * u)), zb - 0.028 * (y - 0.45) / 0.45 - 0.035 * Math.sin(Math.PI * u) + o]), Object.assign(m.clone(), { side: THREE.DoubleSide, userData: m.userData }))));
    [d / 2 - 0.035, zb].forEach(z => add(g, box(X * 2, 0.055, 0.02), m, 0, 0.405, z));
    [-1, 1].forEach(s => add(g, box(0.02, 0.055, d - 0.11), m, s * X, 0.405, 0));
    span(g, c, [-w / 2 + 0.005, w / 2 - 0.005], [0.43, 0.48], [zb + 0.01, d / 2 - 0.01], 0.022, 0.012);
  }

  // Teak with woven cane and legs like an upside-down V
  function caneChair(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), cane = fabric(0xd9bd8b, 0.75), X = w / 2 - 0.03, sy = 0.42;
    const weave = (at, n, k) => { for (let i = 0; i <= n; i++) add(g, rod(at(i / n, 0), at(i / n, 1), 0.0032, 4), cane); for (let i = 0; i <= k; i++) add(g, rod(at(0, i / k), at(1, i / k), 0.0032, 4), cane); for (let i = 1; i < n + k; i++) { const a = Math.min(i / n, 1), b = Math.max(0, (i - n) / k), c2 = Math.max(0, (i - k) / n), d2 = Math.min(i / k, 1); add(g, rod(at(a, b), at(c2, d2), 0.0026, 4), cane); add(g, rod(at(1 - a, b), at(1 - c2, d2), 0.0026, 4), cane); } };
    weave((u, v) => [(u - 0.5) * (X * 2 - 0.04), sy, -d / 2 + 0.09 + v * (d - 0.14)], 11, 10);
    weave((u, v) => [(u - 0.5) * (X * 2 - 0.04), sy + 0.16 + v * (h - sy - 0.19), -d / 2 + 0.085 - v * 0.055], 11, 8);
    [-1, 1].forEach(s => {
      add(g, rod([s * X, 0.62, 0], [s * X, 0, d / 2 - 0.03], 0.02, 4), m);
      add(g, rod([s * X, 0.62, 0], [s * X, 0, -d / 2 + 0.03], 0.02, 4), m);
      add(g, rbox(0.05, 0.026, d * 0.82, 0.008), m, s * X, 0.63, 0.01);
      add(g, rod([s * (X - 0.03), sy - 0.03, -d / 2 + 0.1], [s * (X - 0.03), h, -d / 2 + 0.025], 0.016, 4), m);
      add(g, box(0.03, 0.035, d - 0.1), m, s * (X - 0.025), sy, 0.01);
    });
    [d / 2 - 0.045, -d / 2 + 0.085].forEach(z => add(g, box(X * 2 - 0.02, 0.035, 0.03), m, 0, sy, z));
    [[sy + 0.15, 0.075], [h - 0.02, 0.028]].forEach(([y, z]) => add(g, box(X * 2 - 0.04, 0.035, 0.026), m, 0, y, -d / 2 + z));
    span(g, fabric(color, 0.88), [-X + 0.05, X - 0.05], [sy + 0.012, sy + 0.06], [-d / 2 + 0.11, d / 2 - 0.05], 0.022, 0.012);
  }

  function wingChair(g, color, { size: [w, d, h], color2 }) {
    const c = fabric(color, 0.85), leg = finish(color2), path = horseshoe(w - 0.2, d * 0.5, 0.09), len = path(0)[4], side = d * 0.44 / len, back = G();
    const top = u => { const t = Math.min(1, Math.min(u, 1 - u) / side), s = t * t * (3 - 2 * t); return (h - 0.38) * (0.62 + 0.33 * s) + 0.045 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - side) / (1 - side * 2)))); };
    shell(back, c, { path, base: 0.34, top, thick: 0.085, cols: 14, rows: 6, deep: 0.02, button: c, rimR: 0.026, lean: 0.07 });
    back.position.z = -d / 2 + d * 0.25 + 0.09;
    g.add(back);
    [-1, 1].forEach(s => {
      span(g, c, [s * (w / 2 - 0.14), s * (w / 2 - 0.025)], [0.17, 0.56], [-d / 2 + 0.14, d / 2 - 0.05], 0.045, 0.006);
      add(g, lathe([[0.001, 0], [0.066, 0.004], [0.07, 0.03], [0.068, d - 0.24], [0.001, d - 0.22]], 18), c, s * (w / 2 - 0.075), 0.585, d / 2 - 0.02, -Math.PI / 2);
      add(g, new THREE.TorusGeometry(0.052, 0.005, 5, 20), c, s * (w / 2 - 0.075), 0.585, d / 2 - 0.018);
    });
    span(g, c, [-w / 2 + 0.05, w / 2 - 0.05], [0.17, 0.35], [-d / 2 + 0.1, d / 2 - 0.05], 0.03, 0);
    cushion(g, c, [-w / 2 + 0.145, w / 2 - 0.145], [0.33, 0.48], [-d / 2 + 0.2, d / 2 - 0.01], 0.05, 0.03);
    CORNERS.forEach(([x, z]) => (z > 0 ? cabriole(g, leg, x * (w / 2 - 0.11), d / 2 - 0.11, x, 1, 0.19, 0.022) : add(g, rod([x * (w / 2 - 0.12), 0.18, -d / 2 + 0.14], [x * (w / 2 - 0.12), 0, -d / 2 + 0.06], 0.018, 8), leg)));
  }

  function rocking(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), c = fabric(color, 0.85), X = w / 2 - 0.04;
    const runner = t => { const a = (t - 0.5) * 2; return [0.018 + 0.1 * a * a, a * (d / 2 - 0.02)]; };
    [-1, 1].forEach(s => {
      add(g, tube(Array.from({ length: 13 }, (_, i) => { const [y, z] = runner(i / 12); return [s * X, y, z]; }), 0.018, 30, 8), m);
      add(g, lathe([[0.015, 0], [0.024, 0.1], [0.015, 0.16], [0.024, 0.24], [0.018, 0.3], [0.02, 0.58]], 12), m, s * X, 0.05, 0.2);
      add(g, rod([s * X, 0.05, -0.2], [s * X, 0.41, -0.17], 0.019, 8), m);
      add(g, tube([[s * (X - 0.01), 0.4, -0.17], [s * (X - 0.01), 0.7, -0.22], [s * (X - 0.03), h - 0.03, -d / 2 + 0.1]], 0.018, 16, 8), m);
      add(g, tube([[s * X, 0.665, -0.215], [s * X, 0.65, 0], [s * X, 0.645, 0.2], [s * X, 0.61, 0.27]], 0.022, 18, 8), m);
      add(g, rod([s * X, 0.17, 0.2], [s * X, 0.17, -0.19], 0.011, 7), m);
    });
    add(g, rbox(X * 2 + 0.02, 0.035, 0.44, 0.012), m, 0, 0.405, 0.01);
    [0.2, -0.19].forEach(z => add(g, rod([-X, 0.2, z], [X, 0.2, z], 0.011, 7), m));
    const slope = y => -0.2 + (y - 0.42) / (h - 0.45) * (-d / 2 + 0.1 + 0.2);
    for (let i = 0; i < 6; i++) { const x = (i - 2.5) * (X * 2 - 0.1) / 6; add(g, tube([[x, 0.42, -0.18], [x, 0.66, slope(0.66) - 0.025], [x * 0.95, h - 0.08, slope(h - 0.08)]], 0.009, 12, 6), m); }
    const crest = [[-X + 0.01, 0], ...Array.from({ length: 13 }, (_, i) => [(X - 0.01) * (1 - i / 6), 0.075 + 0.045 * Math.cos((i / 6 - 1) * Math.PI / 2)])];
    crest.splice(1, 0, [X - 0.01, 0]);
    add(g, cut(crest, 0.026, 0.006, false), m, 0, h - 0.13, slope(h - 0.07), -0.3);
    cushion(g, c, [-X + 0.04, X - 0.04], [0.42, 0.48], [-0.17, 0.215], 0.028, 0.015);
    add(g, pad(X * 2 - 0.12, 0.36, 0.06, 0.028, [0, 0.005, 0.02]), c, 0, 0.7, slope(0.7) + 0.035, -0.3);
  }

  // Slanted wooden frame with two thick cushions and a footstool
  function lounge(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), c = fabric(color, 0.88, 'wool'), X = w / 2 - 0.025, main = Math.min(0.82, d * 0.62), zb = -d / 2, zf = zb + main;
    [-1, 1].forEach(s => {
      add(g, tube([[s * X, 0.002, zf - 0.03], [s * X, 0.3, zf - 0.1], [s * X, 0.555, zf - 0.13]], 0.018, 14, 8), m);
      add(g, tube([[s * X, 0.002, zb + 0.15], [s * X, 0.3, zb + 0.2], [s * X, 0.52, zb + 0.17]], 0.018, 14, 8), m);
      add(g, cut([[-0.31, 0], [0.24, 0.045], [0.33, 0.05], [0.335, 0.068], [0.23, 0.075], [-0.31, 0.03]], 0.06, 0.008), m, s * X, 0.515, (zb + zf) / 2 - 0.01, 0, -Math.PI / 2);
      add(g, rod([s * X, 0.33, zf - 0.09], [s * X, 0.24, zb + 0.19], 0.016, 8), m);
      add(g, rod([s * (X - 0.05), 0.24, zb + 0.22], [s * (X - 0.05), h - 0.03, zb + 0.02], 0.015, 8), m);
    });
    [[0.33, zf - 0.09], [0.24, zb + 0.19]].forEach(([y, z]) => add(g, rod([-X, y, z], [X, y, z], 0.015, 8), m));
    [0.45, 0.58, 0.7, h - 0.05].forEach(y => { const z = zb + 0.22 - (y - 0.24) / (h - 0.27) * 0.2; add(g, rbox(X * 2 - 0.1, 0.035, 0.014, 0.005), m, 0, y, z, -0.3); });
    const seat = add(g, pad(X * 2 - 0.05, 0.13, main - 0.2, 0.05, [0, 0.025, 0.01]), c, 0, 0.385, (zb + zf) / 2 + 0.07, -0.13);
    add(g, welt(X * 2 - 0.054, main - 0.204, 0.05), c, seat.position.x, 0.43, seat.position.z - 0.005, -0.13);
    add(g, pad(X * 2 - 0.06, h - 0.38, 0.13, 0.05, [0, 0.01, 0.025]), c, 0, 0.4 + (h - 0.38) / 2, zb + 0.195, -0.3);
    const fz = d / 2 - 0.2;
    CORNERS.forEach(([x, z]) => add(g, rod([x * (X - 0.08), 0.29, fz + z * 0.13], [x * (X - 0.06), 0, fz + z * 0.17], 0.015, 8), m));
    add(g, rbox(X * 2 - 0.12, 0.03, 0.33, 0.01), m, 0, 0.29, fz);
    span(g, c, [-X + 0.06, X - 0.06], [0.3, 0.41], [fz - 0.19, fz + 0.19], 0.045, 0.02);
  }

  // Round back that turns into the arms
  function tubChair(g, color, { size: [w, d, h], color2 }) {
    const c = fabric(color, 0.7, 'velvet'), leg = finish(color2), path = horseshoe(w - 0.03, d - 0.08, 0.36), top = u => (h - 0.27) * (0.72 + 0.28 * Math.sin(Math.PI * u) ** 1.5), back = G();
    shell(back, c, { path, base: 0.24, top, thick: 0.1, ribs: 15, deep: 0.02, rimR: 0.024 });
    back.position.z = -0.03;
    g.add(back);
    add(g, sheet(40, 1, (u, v) => { const a = u * Math.PI * 2, k = 1 - v; return [Math.cos(a) * (w / 2 - 0.05) * k, 0.215, Math.sin(a) * (d / 2 - 0.06) * k]; }), c);
    span(g, c, [-w / 2 + 0.03, w / 2 - 0.03], [0.2, 0.33], [-d / 2 + 0.16, d / 2 - 0.035], 0.045, 0);
    cushion(g, c, [-w / 2 + 0.115, w / 2 - 0.115], [0.31, 0.46], [-d / 2 + 0.15, d / 2 - 0.01], 0.06, 0.03);
    legs(g, leg, w - 0.12, d - 0.1, 0.215, 0.014);
  }

  function folding(g, color, { size: [w, d, h], color2 }) {
    const m = METALS.includes(color2) ? metal(color2, 0.3) : solid(color2, 0.4, 0.3), c = solid(color, 0.45), X = w / 2 - 0.02, sy = 0.44;
    [-1, 1].forEach(s => {
      add(g, tube([[s * X, 0.012, d / 2 - 0.03], [s * X, sy, -0.06], [s * X, h - 0.06, -d / 2 + 0.035], [s * (X - 0.04), h - 0.012, -d / 2 + 0.03]], 0.0125, 24, 8), m);
      add(g, rod([s * (X - 0.03), 0.012, -d / 2 + 0.02], [s * (X - 0.03), sy - 0.02, d / 2 - 0.1], 0.0125, 8), m);
      add(g, rod([s * (X - 0.025), sy - 0.02, d / 2 - 0.09], [s * (X - 0.025), sy - 0.01, -0.08], 0.01, 7), m);
      add(g, cyl(0.016, 0.016, 0.05, 10), m, s * (X - 0.015), 0.245, 0.02, 0, 0, Math.PI / 2);
      [[X, d / 2 - 0.03], [X - 0.03, -d / 2 + 0.02]].forEach(([x, z]) => add(g, cyl(0.017, 0.017, 0.024, 10), solid(0x222222, 0.8), s * x, 0.012, z));
    });
    add(g, rod([-X + 0.04, h - 0.012, -d / 2 + 0.03], [X - 0.04, h - 0.012, -d / 2 + 0.03], 0.0125, 8), m);
    [[X - 0.03, 0.13, -d / 2 + 0.125], [X, 0.12, d / 2 - 0.115]].forEach(([x, y, z]) => add(g, rod([-x, y, z], [x, y, z], 0.0095, 7), m));
    add(g, pad(X * 2 - 0.065, 0.035, d * 0.76, 0.016, [0, -0.01, 0]), c, 0, sy, 0.03);
    [0.008, -0.008].forEach(o => add(g, (o > 0 ? sheet : flipped)(14, 5, (u, v) => { const y = h - 0.3 + v * 0.24; return [(u - 0.5) * (X * 2 - 0.02), y, -0.06 - (y - sy) / (h - 0.06 - sy) * (d / 2 - 0.095) - 0.028 * Math.sin(Math.PI * u) + o]; }), Object.assign(c.clone(), { side: THREE.DoubleSide })));
  }

  // Steel frame chair of hotels and halls; made to be stacked
  function banquetChair(g, color, { size: [w, d, h], color2 }) {
    const m = METALS.includes(color2) ? metal(color2, 0.26) : solid(color2, 0.4, 0.3), c = fabric(color, 0.75, 'velvet'), X = w / 2 - 0.022, sy = 0.46;
    [-1, 1].forEach(s => {
      add(g, tube([[s * X, 0.004, d / 2 - 0.02], [s * X, 0.3, d / 2 - 0.05], [s * X, sy - 0.06, d / 2 - 0.09], [s * X, sy - 0.05, 0]], 0.0135, 22, 4), m);
      add(g, tube([[s * X, 0.004, -d / 2 + 0.02], [s * X, 0.4, -d / 2 + 0.1], [s * X, 0.6, -d / 2 + 0.075], [s * (X - 0.012), h - 0.13, -d / 2 + 0.035], [s * (X - 0.07), h - 0.02, -d / 2 + 0.022], [0, h - 0.004, -d / 2 + 0.018]], 0.0135, 34, 6), m);
      add(g, rod([s * X, sy - 0.05, d / 2 - 0.1], [s * X, sy - 0.05, -d / 2 + 0.1], 0.0125, 4), m);
      add(g, rod([s * X, 0.2, d / 2 - 0.035], [s * X, 0.2, -d / 2 + 0.06], 0.008, 6), m);
    });
    [d / 2 - 0.09, -d / 2 + 0.1].forEach(z => add(g, rod([-X, sy - 0.05, z], [X, sy - 0.05, z], 0.0125, 4), m));
    cushion(g, c, [-w / 2 + 0.012, w / 2 - 0.012], [sy - 0.04, sy + 0.035], [-d / 2 + 0.1, d / 2 - 0.02], 0.034, 0.022);
    // Back pad follows the round top of the frame
    const half = v => (X - 0.024) * (v < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.62) / 0.38) ** 2 * 0.72))), y0 = 0.58, tall = h - 0.055 - y0, z = y => -d / 2 + 0.078 - (y - 0.6) * 0.13;
    [[1, 0.034], [-1, 0.022]].forEach(([s, t]) => add(g, (s > 0 ? sheet : flipped)(14, 12, (u, v) => { const a = u * 2 - 1, y = y0 + v * tall; return [a * half(v), y, z(y) + s * t * Math.pow(Math.max(0, (1 - a ** 6) * (1 - (v * 2 - 1) ** 8)), 0.5)]; }), c));
    [-0.06, 0.06].forEach(x => add(g, rod([x, sy, -d / 2 + 0.1], [x, y0 + 0.02, -d / 2 + 0.082], 0.008, 6), m));
  }

  // Oval back and open arms of old French chairs; `clear` makes it all see-through
  const louis = clear => (g, color, { size: [w, d, h], color2 }) => {
    const m = clear ? Object.assign(glass(0.62, shade(color, 0.86)), { roughness: 0.08 }) : finish(color2), c = clear ? glass(0.4, color) : fabric(color, 0.8), X = w / 2 - 0.04, sy = 0.43, z = -d / 2 + 0.075, ry = (h - 0.56) / 2, cy = h - ry - 0.015;
    if (clear) c.side = THREE.DoubleSide;
    medallion(g, c, m, 0, cy, z, X * 0.92, ry, { tilt: 0.14, r: 0.015, deep: clear ? 0.012 : 0.035 });
    [-1, 1].forEach(s => {
      add(g, rod([s * X * 0.5, sy, z + 0.05], [s * X * 0.55, cy - ry * 0.82, z + 0.035], 0.014, 8), m);
      add(g, tube([[s * X * 0.88, cy - ry * 0.32, z + 0.012], [s * (X + 0.01), cy - ry * 0.42, z + 0.13], [s * (X + 0.015), cy - ry * 0.46, z + 0.27], [s * (X + 0.01), cy - ry * 0.62, z + 0.32], [s * X, sy + 0.08, z + 0.27], [s * (X - 0.005), sy - 0.01, z + 0.3]], 0.0135, 28, 8), m);
      if (!clear) add(g, pad(0.04, 0.03, 0.13, 0.014, 0.004, 6), c, s * (X + 0.014), cy - ry * 0.4, z + 0.19);
      [1, -1].forEach(f => add(g, lathe([[0.01, 0], [0.013, 0.03], [0.01, 0.05], [0.019, 0.34], [0.013, 0.36], [0.022, 0.375], [0.022, 0.42]], 10), m, s * (X - 0.02), 0, f > 0 ? d / 2 - 0.05 : z + 0.03));
    });
    const seat = [0, 1].map(k => pad(X * 2 - k * 0.02, k ? 0.07 : 0.05, d - 0.13 - k * 0.01, 0.022 + k * 0.01, [0, k * 0.02, 0.012]));
    add(g, seat[0], m, 0, sy - 0.025, 0.02);
    if (!clear) add(g, seat[1], c, 0, sy + 0.025, 0.02);
  };

  function beanBag(g, color, { size: [w, d, h] }) {
    const c = fabric(color, 0.6, null), line = curve([[0.02, 0.004], [0.34, 0.004], [0.47, 0.07], [0.5, 0.22], [0.485, 0.42], [0.42, 0.63], [0.29, 0.82], [0.13, 0.95], [0.02, 0.99]], 60);
    const f = (u, v) => {
      const a = u * Math.PI * 2, [r, y] = line(v), front = Math.max(0, Math.sin(a)), fold = 0.012 * Math.sin(a * 11 + y * 9) * Math.sin(y * Math.PI) + 0.01 * Math.sin(a * 5 - y * 14);
      const seam = 0.016 * Math.exp(-((((u * 6) % 1 - 0.5) / 0.05) ** 2)) * (y > 0.03), sit = front * Math.exp(-(((y - 0.6) / 0.24) ** 2)) * 0.26, R = r + (r > 0.05 ? fold - seam : 0);
      return [Math.cos(a) * R * w * 0.985, y * h * (1 - 0.1 * front * (y > 0.4) * (y - 0.4)), Math.sin(a) * (R - sit) * d * 0.985 - 0.2 * d * Math.max(0, y - 0.35) ** 1.4];
    };
    add(g, flipped(72, 30, f), c);
    add(g, lathe([[0.055, 0], [0.05, 0.012], [0, 0.016]], 12), c, 0, h * 0.985, -0.2 * d * 0.547);
    add(g, tube([[-0.05, h * 0.965, -0.11 * d], [-0.03, h * 1.0, -0.15 * d], [0.03, h * 1.0, -0.15 * d], [0.05, h * 0.965, -0.11 * d]], 0.009, 14, 6), c);
  }

  // Wooden swing on carved posts, hung on brass rods as in Gujarat and Rajasthan
  function jhoola(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), brass = metal(0xc79a3b, 0.25), c = fabric(color, 0.8, 'velvet'), X = w / 2 - 0.06, sw = w - 0.36, sd = Math.min(0.62, d * 0.6), sy = 0.42, top = h - 0.1;
    [-1, 1].forEach(s => {
      add(g, rbox(0.1, 0.07, d, 0.02), m, s * X, 0.035, 0);
      [-1, 1].forEach(f => {
        // Posts lean together towards the top
        const post = add(g, lathe([[0.034, 0], [0.034, 0.16], [0.022, 0.19], [0.038, 0.25], [0.024, 0.32], [0.028, top * 0.5], [0.04, top * 0.54], [0.028, top * 0.58], [0.024, top * 0.8], [0.038, top * 0.86], [0.028, top * 0.9], [0.03, top - 0.05]], 14), m, s * X, 0.05, f * (d / 2 - 0.08));
        post.rotation.x = -f * Math.atan((d / 2 - 0.16) / top);
      });
      add(g, rbox(0.075, 0.09, 0.3, 0.02), m, s * X, top - 0.02, 0);
      add(g, lathe([[0.03, 0], [0.045, 0.02], [0.02, 0.05], [0.03, 0.075], [0, 0.11]], 14), m, s * X, h - 0.115, 0);
      add(g, rod([s * X, 0.75, -d * 0.255], [s * X, 0.75, d * 0.255], 0.016, 8), m);
      // Brass rods with knobs, two on each side
      [-1, 1].forEach(f => {
        const a = [s * (sw / 2 - 0.05), sy + 0.02, f * (sd / 2 - 0.05)], b = [s * (sw / 2 - 0.05), top - 0.07, f * 0.05], at = t => a.map((v, i) => v + (b[i] - v) * t);
        add(g, rod(a, b, 0.0075, 7), brass);
        for (let i = 0; i < 6; i++) { const big = i % 2 === 0; add(g, ball(big ? 0.024 : 0.015, 10, 8), brass, ...at(0.08 + i * 0.165)); if (big) [-0.018, 0.018].forEach(o => add(g, cyl(0.016, 0.016, 0.008, 10), brass, ...at(0.08 + i * 0.165 + o))); }
      });
      add(g, new THREE.TorusGeometry(0.035, 0.009, 7, 18), brass, s * (sw / 2 - 0.05), top - 0.065, 0, 0, Math.PI / 2);
    });
    add(g, rbox(w, 0.1, 0.09, 0.02), m, 0, top, 0);
    const wave = [[-X + 0.1, 0]], n = 9;
    for (let i = 0; i <= n * 5; i++) wave.push([(X - 0.1) * (i / (n * 5) * 2 - 1), -0.02 - 0.04 * Math.abs(Math.sin(Math.PI * i / 5))]);
    wave.push([X - 0.1, 0]);
    add(g, cut(wave, 0.022, 0.003, false), m, 0, top - 0.045, 0);
    add(g, rbox(sw, 0.05, sd, 0.015), m, 0, sy, 0);
    add(g, rbox(sw - 0.03, 0.025, 0.03, 0.008), m, 0, sy + 0.37, -sd / 2 + 0.01);
    for (let i = 0; i <= 12; i++) add(g, lathe([[0.008, 0], [0.014, 0.08], [0.008, 0.13], [0.016, 0.17], [0.008, 0.21], [0.013, 0.28], [0.008, 0.34]], 8), m, (i / 12 - 0.5) * (sw - 0.08), sy + 0.02, -sd / 2 + 0.025);
    [-1, 1].forEach(s => { add(g, tube([[s * (sw / 2 - 0.02), sy + 0.37, -sd / 2 + 0.01], [s * (sw / 2 - 0.02), sy + 0.3, 0], [s * (sw / 2 - 0.02), sy + 0.22, sd / 2 - 0.06], [s * (sw / 2 - 0.02), sy + 0.02, sd / 2 - 0.05]], 0.014, 20, 8), m); });
    cushion(g, c, [-sw / 2 + 0.05, sw / 2 - 0.05], [sy + 0.025, sy + 0.11], [-sd / 2 + 0.05, sd / 2 - 0.01], 0.035, 0.015);
    [-1, 1].forEach(s => bolster(g, c, s * (sw / 2 - 0.15), sy + 0.19, 0.0, 0.08, sd - 0.16, Math.PI / 2, brass));
    pillow(g, fabric(0xe5c777, 0.55, null), 0.38, 0.34, 0.13, 0, sy + 0.25, -sd / 2 + 0.13, 1.25);
  }

  // Woven basket on a curved stand
  function basketSwing(g, color, { size: [w, d, h], color2 }) {
    const cane = METALS.includes(color2) ? metal(color2, 0.3) : solid(color2, 0.6), c = fabric(color, 0.9, 'wool'), steel = metal(0x34383d, 0.4), R = Math.min(w, d) / 2 - 0.06, cy = 0.42 + R * 1.12, rx = R, ry = R * 1.22, cz = 0.05;
    // Points on the egg; the front is cut open
    const at = (a, t) => [Math.sin(a) * Math.sin(t) * rx, cy + Math.cos(t) * ry, cz + Math.cos(a) * Math.sin(t) * rx * 0.95];
    const open = t => 0.95 * Math.sin(Math.max(0, Math.min(1, (t - 0.45) / 1.65)) * Math.PI) ** 0.45;
    for (let i = 0; i < 20; i++) {
      const a = (i + 0.5) / 20 * Math.PI * 2 - Math.PI, near = Math.abs(a), pts = [];
      for (let j = 0; j <= 26; j++) { const t = 0.05 + j / 26 * 3.04; if (near > open(t)) pts.push(at(a, t)); else if (pts.length > 2) { add(g, tube(pts, 0.007, pts.length, 4), cane); pts.length = 0; } else pts.length = 0; }
      if (pts.length > 2) add(g, tube(pts, 0.007, pts.length, 4), cane);
    }
    for (let j = 1; j < 14; j++) { const t = 0.12 + j / 14 * 2.95, o = open(t), pts = Array.from({ length: 21 }, (_, i) => at(o + 0.01 + (Math.PI * 2 - o * 2 - 0.02) * i / 20, t)); add(g, tube(pts, 0.006, 30, 4), cane); }
    [-1, 1].forEach(s => add(g, tube(Array.from({ length: 16 }, (_, i) => { const t = 0.46 + i / 15 * 1.62; return at(s * Math.max(0.02, open(t)), t); }), 0.016, 40, 7), cane));
    add(g, pad(R * 1.5, 0.15, R * 1.45, 0.07, [0, 0.03, 0], 6), c, 0, cy - ry * 0.55, cz + 0.02);
    add(g, pad(R * 1.35, R * 1.1, 0.14, 0.065, [0, 0, 0.03]), c, 0, cy - ry * 0.02, cz - R * 0.62, -0.18);
    [-1, 1].forEach(s => pillow(g, c, 0.36, 0.3, 0.13, s * R * 0.62, cy - ry * 0.25, cz - R * 0.1, 0.3, 0, s * 1.1));
    add(g, tube([[0, 0.03, -d / 2 + 0.05], [0, h * 0.45, -d / 2 + 0.035], [0, h * 0.82, -d / 2 + 0.07], [0, h - 0.03, -d * 0.22], [0, h - 0.05, cz - 0.03], [0, h - 0.1, cz]], 0.026, 44, 9), steel);
    add(g, rod([0, h - 0.1, cz], [0, cy + ry - 0.01, cz], 0.008, 6), steel);
    add(g, new THREE.TorusGeometry(Math.min(w, d) / 2 - 0.03, 0.024, 8, 48), steel, 0, 0.026, 0, Math.PI / 2);
    [-1, 1].forEach(s => add(g, rod([0, 0.026, -d / 2 + 0.05], [s * R * 0.75, 0.026, R * 0.6], 0.016, 7), steel));
  }

  // ------------------------------------------------------------------- stools
  function woodStool(g, color, { size: [w, d, h], color2 }) {
    const m = finish(color2), r = Math.min(w, d) / 2, sy = h - 0.05;
    CORNERS.forEach(([x, z]) => add(g, rod([x * r * 0.42, sy - 0.02, z * r * 0.42], [x * r * 0.68, 0, z * r * 0.68], 0.017, 9), m));
    [[0.24, 1], [0.34, 0]].forEach(([y, i]) => { const k = r * (0.68 - 0.26 * y / sy); [-1, 1].forEach(s => add(g, i ? rod([-k, y, s * k], [k, y, s * k], 0.011, 7) : rod([s * k, y, -k], [s * k, y, k], 0.011, 7), m)); });
    add(g, lathe([[0, sy - 0.03], [r * 0.8, sy - 0.03], [r * 0.93, sy - 0.018], [r * 0.93, sy], [0, sy]], 32), m);
    add(g, lathe([[0, sy], [r * 0.86, sy], [r * 0.92, sy + 0.016], [r * 0.86, sy + 0.036], [r * 0.5, sy + 0.047], [0, sy + 0.05]], 32), fabric(color, 0.6, null));
  }

  function velvetStool(g, color, { size: [w, d, h], color2 }) {
    const c = fabric(color, 0.65, 'velvet'), m = finish(color2), sy = h - 0.32, path = horseshoe(w - 0.05, d - 0.12, 0.2);
    const back = G();
    shell(back, c, { path, base: sy - 0.06, top: u => 0.17 + 0.19 * Math.sin(Math.PI * u) ** 1.3, thick: 0.055, ribs: 11, deep: 0.014, rimR: 0.017 });
    back.position.z = -0.02;
    g.add(back);
    cushion(g, c, [-w / 2 + 0.055, w / 2 - 0.055], [sy - 0.075, sy + 0.02], [-d / 2 + 0.07, d / 2 - 0.01], 0.045, 0.02);
    add(g, rbox(w - 0.14, 0.025, d - 0.14, 0.01), m, 0, sy - 0.085, 0);
    CORNERS.forEach(([x, z]) => add(g, rod([x * (w / 2 - 0.1), sy - 0.09, z * (d / 2 - 0.1)], [x * (w / 2 - 0.03), 0.001, z * (d / 2 - 0.03)], 0.012, 9), m));
    const k = t => [w / 2 - 0.1 + 0.07 * t, d / 2 - 0.1 + 0.07 * t], [fx, fz] = k(0.62), y = (sy - 0.09) * 0.38;
    add(g, tube([[-fx, y, fz], [fx, y, fz], [fx, y, -fz], [-fx, y, -fz]].flatMap((p, i, all) => { const q = all[(i + 1) % 4]; return [0.03, 0.5, 0.97].map(t => p.map((v, n) => v + (q[n] - v) * t)); }), 0.009, 64, 6, true), m);
  }

  // Pressed steel, as in cafes
  function metalStool(g, color, { size: [w, d, h] }) {
    const m = Object.assign(solid(color, 0.35, 0.45), { side: THREE.DoubleSide }), top = Math.min(w, d) / 2 - 0.055;
    add(g, pad(top * 2, 0.03, top * 2, 0.014, 0), m, 0, h - 0.016, 0);
    add(g, flipped(48, 3, (u, v) => { const a = u * Math.PI * 2, k = Math.pow(Math.abs(Math.cos(a)) ** 8 + Math.abs(Math.sin(a)) ** 8, -1 / 8) * (top + (1 - v) * 0.012); return [Math.cos(a) * k, h - 0.09 + v * 0.075, Math.sin(a) * k]; }), m);
    add(g, cyl(0.019, 0.019, 0.004, 18), solid(0x15171a, 0.9), 0, h - 0.0, 0);
    CORNERS.forEach(([x, z]) => {
      // Folded sheet legs, wider at the foot
      [0, 1].forEach(i => add(g, ((x * z > 0) === (i > 0) ? sheet : flipped)(2, 8, (u, v) => { const k = top - 0.006 + (1 - v) * 0.055, wide = 0.052 - 0.014 * (1 - v), o = u * wide; return [x * (k - (i ? 0 : o)), v * (h - 0.03), z * (k - (i ? o : 0))]; }), m));
      add(g, cyl(0.014, 0.016, 0.014, 10), solid(0x222222, 0.8), x * (top + 0.035), 0.007, z * (top + 0.035));
    });
    [[0.22, 0], [0.22, 1], [0.44, 0], [0.44, 1]].forEach(([t, i]) => { const y = h * t, k = top + (1 - t) * 0.05 - 0.012; [-1, 1].forEach(s => add(g, i ? box(k * 2, 0.022, 0.006) : box(0.006, 0.022, k * 2), m, i ? 0 : s * k, y, i ? s * k : 0)); });
  }

  // Chairs of models.js with a frame in any colour
  const PAINT = [GOLD, SILVER, ROSE, WHITE, BLACK, 0x9a6b43, 0x5b3a26];
  const framed = style => (g, color, { color2 }) => {
    const chair = Models.chair({ style, cushionColor: color, frameColor: color2 }), m = METALS.includes(color2) ? null : solid(color2, 0.4);
    if (m && !(style === 'crossback')) chair.traverse(o => { if (o.isMesh && o.material.metalness > 0.6) o.material = m; });
    g.add(chair);
  };

  // =================================================================== entries
  const items = {};
  const seat = (id, name, price, size, colors, colors2, draw, more = {}) => {
    const second = colors2 && colors2[0];
    items[id] = item(name, 'Seating', price, size, (color, o = {}) => { const g = G(); draw(g, color, { size: o.size || size, color2: o.color2 === undefined || o.color2 === null ? second : o.color2, option: o.option }); return done(g); }, { colors, ...(colors2 && { colors2 }), ...more });
  };
  const opt = (id, label, size, price, seats) => ({ id, label, size, price, ...(seats && { seats }) });
  const CORNER = 'The whole rectangle counts as taken, also the open part.';
  const S = (variant, seats, words, more = {}) => ({ family: 'sofa', variant, seats, words, ...more });
  const C = (variant, words, more = {}) => ({ family: 'chair', variant, seats: 1, words, ...more });

  // Entries that were there before: same names, sizes and prices, now with a kind and a second colour
  seat('armchair', 'Armchair', 190, [0.86, 0.88, 0.85], FABRICS, LEGS, softSofa(1), S('Single seat', 1, ['armchair', 'arm chair', 'single sofa', 'one seater', 'single seater']));
  seat('sofa_2', 'Sofa, 2 seats', 310, [1.5, 0.88, 0.85], FABRICS, LEGS, softSofa(2), S('2 seats', 2, ['small sofa', 'loveseat', 'chota sofa', '2 seater', 'two seater']));
  seat('sofa_3', 'Sofa, 3 seats', 420, [2.1, 0.88, 0.85], FABRICS, LEGS, softSofa(3), S('3 seats', 3, ['sofa', 'couch', 'sofe', '3 seater', 'three seater'], { swap: 'sofa_2' }));

  const Lsizes = [opt('standard', 'Standard', [2.6, 1.8, 0.85], 690), opt('small', 'Small', [2.2, 1.6, 0.85], 590, 4), opt('large', 'Large', [3.1, 2.3, 0.85], 880, 7)];
  [['left', true, false], ['right', false, true]].forEach(([side, l, r]) => {
    seat(`sofa_l_${side}`, `L shape sofa, ${side}`, 690, Lsizes[0].size, FABRICS, LEGS, cornerSofa(l, r, false), S(`L shape, ${side}`, 5, side === 'left' ? ['l shape sofa', 'l sofa', 'l shaped sofa', 'corner sofa', 'sectional', 'l shape left', 'left l sofa'] : ['l shape sofa right', 'l shape right', 'right l sofa'], { swap: 'sofa_3', options: Lsizes, note: CORNER }));
    const size = [2.5, 1.65, 0.85];
    seat(`sofa_lounger_${side}`, `Sofa with lounger, ${side}`, 640, size, FABRICS, LEGS, cornerSofa(l, r, true), S(`Lounger, ${side}`, 4, side === 'left' ? ['lounger sofa', 'sofa with lounger', 'lounger'] : ['lounger sofa right', 'right lounger'], { swap: 'sofa_3', options: [opt('standard', 'Standard', size, 640), opt('large', 'Large', [3.0, 1.75, 0.85], 760)], note: CORNER }));
  });
  seat('sofa_u', 'U shape sofa', 1150, [3.4, 2.0, 0.85], FABRICS, LEGS, cornerSofa(true, true, false), S('U shape', 8, ['u shape sofa', 'u sofa', 'u shaped sofa'], { swap: 'sofa_l_left', options: [opt('standard', 'Standard', [3.4, 2.0, 0.85], 1150), opt('large', 'Large', [4.0, 2.5, 0.85], 1450, 10)], note: CORNER }));
  seat('sofa_chesterfield', 'Chesterfield sofa', 780, [2.1, 0.92, 0.76], LEATHER, LEGS, chesterfield, S('Chesterfield', 3, ['chesterfield', 'chesterfield sofa', 'leather sofa'], { swap: 'sofa_3', options: [opt('three', '3 seats', [2.1, 0.92, 0.76], 780, 3), opt('two', '2 seats', [1.55, 0.92, 0.76], 620, 2), opt('one', '1 seat', [1.02, 0.92, 0.76], 430, 1)] }));
  seat('chaise_longue', 'Chaise longue', 340, [1.75, 0.72, 0.9], ROYAL, LEGS, chaise, S('Chaise longue', 2, ['chaise longue', 'chaise', 'divan chair'], { swap: 'sofa_2' }));
  const rec = [['one', '1 seat', 0.94, 390, 640], ['two', '2 seats', 1.6, 640, 980], ['three', '3 seats', 2.25, 860, 1300]];
  seat('recliner_sofa', 'Recliner', 390, [0.94, 0.95, 1.04], LEATHER, null, recliner(false), S('Recliner', 1, ['recliner', 'recliner sofa', 'recliner chair'], { swap: 'armchair', options: rec.map(([id, label, w, price]) => opt(id, label, [w, 0.95, 1.04], price, RECLINERS[id])) }));
  seat('recliner_sofa_open', 'Recliner, leaned back', 390, [0.94, 1.68, 0.96], LEATHER, null, recliner(true), S('Recliner, leaned back', 1, ['recliner open', 'open recliner'], { swap: 'armchair', options: rec.map(([id, label, w, price]) => opt(id, label, [w, 1.68, 0.96], price, RECLINERS[id])) }));
  seat('sofa_bed', 'Sofa bed', 380, [1.95, 0.92, 0.84], FABRICS, LEGS, sofaBed(false), S('Sofa bed', 3, ['sofa bed', 'sofa cum bed', 'futon'], { swap: 'sofa_2' }));
  seat('sofa_bed_open', 'Sofa bed, opened', 380, [1.95, 1.3, 0.6], FABRICS, LEGS, sofaBed(true), S('Sofa bed, opened', 3, ['sofa bed open', 'open sofa bed'], { swap: 'sofa_2' }));
  seat('sofa_modular', 'Modular sofa', 820, [2.76, 1.84, 0.72], FABRICS, null, modular, S('Modular', 4, ['modular sofa', 'block sofa', 'low sofa'], { swap: 'sofa_3', options: [opt('three', '3 blocks wide', [2.76, 1.84, 0.72], 820, 4), opt('four', '4 blocks wide', [3.68, 1.84, 0.72], 1040, 5), opt('two', '2 blocks wide', [1.84, 1.84, 0.72], 610, 3)], note: CORNER }));
  seat('sofa_curved', 'Curved sofa', 760, [2.6, 1.25, 0.76], FABRICS, null, curvedSofa, S('Curved', 3, ['curved sofa', 'round sofa', 'gol sofa', 'half round sofa'], { swap: 'sofa_3', options: [opt('standard', 'Standard', [2.6, 1.25, 0.76], 760), opt('large', 'Large', [3.4, 1.55, 0.76], 980, 5)], note: CORNER }));
  seat('sofa_wooden', 'Wooden sofa', 360, [1.9, 0.78, 0.95], FABRICS, WOODS, woodenSofa, S('Wooden, Indian', 3, ['wooden sofa', 'lakdi ka sofa', 'sheesham sofa', 'teak sofa'], { swap: 'sofa_2', options: [opt('three', '3 seats', [1.9, 0.78, 0.95], 360, 3), opt('two', '2 seats', [1.32, 0.78, 0.95], 270, 2), opt('one', '1 seat', [0.74, 0.78, 0.95], 170, 1)] }));
  seat('sofa_baithak', 'Floor seating with bolsters', 140, [2.7, 0.95, 0.5], ROYAL, null, baithak, S('Floor seating (baithak)', 3, ['baithak', 'gaddi', 'floor seating', 'floor sofa', 'gadda'], { options: [opt('three', '3 people', [2.7, 0.95, 0.5], 140, 3), opt('two', '2 people', [1.8, 0.95, 0.5], 95, 2), opt('five', '5 people', [4.5, 0.95, 0.5], 220, 5)] }));
  seat('sofa_wedding_wing', 'Wedding sofa, winged', 620, [1.9, 0.85, 1.65], ROYAL, GILT, wingedCouple, S('Wedding, winged', 2, ['wedding sofa', 'couple sofa', 'stage sofa', 'shaadi sofa', 'winged sofa', 'dulha dulhan sofa'], { swap: 'royal_sofa' }));
  seat('sofa_wedding_shell', 'Wedding sofa, shell back', 690, [1.8, 0.85, 1.55], [0xd8a7b1, 0xfdfbf7, 0x721121, 0x143622, 0x0e1f3d], GILT, shellCouple, S('Wedding, shell back', 2, ['shell sofa', 'shell back sofa', 'peacock sofa'], { swap: 'sofa_wedding_wing' }));
  seat('sofa_wedding_carved', 'Wedding sofa, carved', 580, [2.0, 0.85, 1.3], [0xfdfbf7, 0x721121, 0x143622, 0x0e1f3d, 0xd8a7b1], GILT, carvedCouple, S('Wedding, carved', 2, ['carved sofa', 'antique sofa', 'french sofa'], { swap: 'royal_sofa' }));

  seat('dining_chair', 'Dining chair', 48, [0.5, 0.52, 0.88], FABRICS, [BLACK, GOLD, SILVER, WHITE, 0x9a6b43], framed('modern_dining'), C('Dining, padded', ['dining chair', 'chair', 'chairs', 'kursi', 'kursiyan', 'kursiya'], { scales: true }));
  seat('crossback_chair', 'Crossback chair', 55, [0.45, 0.48, 0.92], FABRICS, WOODS, framed('crossback'), C('Crossback', ['crossback chair', 'wooden chair', 'lakdi ki kursi'], { scales: true }));
  seat('chiavari_chair', 'Chiavari chair', 47, [0.42, 0.45, 0.92], FABRICS, PAINT, framed('chiavari'), C('Chiavari', ['chiavari chair', 'wedding chair', 'tiffany chair', 'shaadi ki kursi'], { scales: true }));
  seat('chair_parsons', 'High back dining chair', 72, [0.47, 0.6, 1.02], FABRICS, LEGS, parsons, C('Dining, high back', ['high back chair', 'parsons chair', 'high back dining chair'], { swap: 'dining_chair' }));
  seat('chair_ladder', 'Wooden dining chair', 58, [0.45, 0.5, 0.94], FABRICS, WOODS, ladderBack, C('Dining, wooden', ['wooden dining chair', 'ladder back chair'], { swap: 'dining_chair' }));
  seat('chair_cane', 'Cane chair', 95, [0.54, 0.58, 0.82], [0xeae4d8, ...FABRICS.filter(c => c !== 0xeae4d8)], WOODS, caneChair, C('Cane', ['cane chair', 'bent chair', 'chandigarh chair', 'rattan chair'], { swap: 'dining_chair' }));
  seat('chair_banquet', 'Banquet chair', 32, [0.44, 0.52, 0.93], ROYAL, PAINT, banquetChair, C('Banquet, stackable', ['banquet chair', 'stackable chair', 'hotel chair', 'conference chair', 'hall chair']));
  seat('chair_folding', 'Folding chair', 18, [0.45, 0.5, 0.82], [WHITE, BLACK, 0x9a6b43, 0x2f4b5c], [WHITE, BLACK, GOLD, SILVER], folding, C('Folding', ['folding chair', 'fold chair', 'plastic chair']));
  seat('chair_ghost', 'Louis ghost chair', 78, [0.54, 0.56, 0.94], [0xe6f1f5, 0x59636b, 0xe9b9c3, 0xd9b46a], null, louis(true), C('Louis, clear', ['ghost chair', 'transparent chair', 'acrylic chair', 'louis ghost chair', 'clear chair'], { swap: 'chiavari_chair' }));
  seat('chair_louis', 'Louis chair', 92, [0.56, 0.58, 0.98], [0xfdfbf7, ...ROYAL.filter(c => c !== 0xfdfbf7)], [GOLD, WHITE, 0x9a6b43, SILVER, BLACK], louis(false), C('Louis, padded', ['louis chair', 'french chair', 'bridal chair'], { swap: 'chiavari_chair' }));
  seat('chair_throne', 'Throne chair', 340, [0.86, 0.8, 1.75], ROYAL, GILT, throne, C('Throne', ['throne chair', 'single throne', 'raja kursi', 'king chair'], { swap: 'chair_louis' }));
  seat('chair_throne_pair', 'Throne chairs, pair', 660, [1.95, 0.8, 1.75], ROYAL, GILT, thronePair, { ...C('Thrones, pair', ['throne pair', 'throne chairs', 'pair of thrones', 'raja rani chair', 'raja rani kursi', 'dulha dulhan chair']), seats: 2, swap: 'sofa_wedding_wing' });
  seat('chair_wing', 'Wing chair', 260, [0.78, 0.84, 1.08], FABRICS, LEGS, wingChair, C('Wing', ['wing chair', 'wingback chair', 'wing back'], { swap: 'armchair' }));
  seat('chair_tub', 'Tub chair', 175, [0.74, 0.74, 0.78], FABRICS, [GOLD, BLACK, 0x4a3020, SILVER], tubChair, C('Tub', ['tub chair', 'barrel chair', 'accent chair', 'gol kursi']));
  seat('chair_lounge', 'Lounge chair with footstool', 240, [0.7, 1.32, 0.86], FABRICS, WOODS, lounge, C('Lounge with footstool', ['lounge chair', 'easy chair', 'aaram kursi', 'relax chair'], { swap: 'armchair' }));
  seat('chair_rocking', 'Rocking chair', 130, [0.6, 0.92, 1.06], FABRICS, WOODS, rocking, C('Rocking', ['rocking chair', 'jhoolne wali kursi']));
  seat('chair_bean_bag', 'Bean bag', 55, [0.88, 0.92, 0.82], [0xb5583f, 0x2b2b2d, 0x2f4b5c, 0x8a9a86, 0xd6a13d, 0x7a1f1f], null, beanBag, C('Bean bag', ['bean bag', 'beanbag', 'bin bag'], { extra: true }));
  seat('chair_jhoola', 'Wooden swing (jhoola)', 520, [1.9, 1.05, 2.1], ROYAL, WOODS, jhoola, { ...C('Swing (jhoola)', ['jhoola', 'jhula', 'swing', 'wooden swing', 'hichko']), seats: 2, extra: true });
  seat('chair_basket_swing', 'Hanging basket chair', 190, [1.05, 1.05, 1.95], [0xeae4d8, 0x6b6f76, 0x8a9a86, 0xb5583f, 0x2f4b5c], [0x9a6b43, WHITE, BLACK, GOLD], basketSwing, C('Hanging basket', ['basket swing', 'hanging chair', 'egg chair', 'balcony swing'], { extra: true }));

  const T = (variant, words, more = {}) => ({ family: 'chair', variant, seats: 1, words, ...more });
  seat('bar_stool_wood', 'Bar stool, wooden', 58, [0.4, 0.4, 0.76], [0x5b2e1c, 0x2b2b2d, 0xeae4d8, 0x8a9a86, 0x2f4b5c], WOODS, woodStool, T('Bar stool, wooden', ['wooden bar stool', 'wooden stool', 'lakdi ka stool']));
  seat('bar_stool_velvet', 'Bar stool, velvet', 98, [0.48, 0.5, 1.02], [0x143622, 0x721121, 0x0e1f3d, 0xd8a7b1, 0x6b6f76, 0xeae4d8], [GOLD, BLACK, SILVER, 0x4a3020], velvetStool, T('Bar stool, velvet', ['velvet bar stool', 'velvet stool', 'counter stool'], { swap: 'bar_stool' }));
  seat('bar_stool_metal', 'Bar stool, steel', 42, [0.43, 0.43, 0.76], [0x2b2b2d, 0xf1efea, 0xb5583f, 0xd6a13d, 0x2f4b5c, 0xc9ced3], null, metalStool, T('Bar stool, steel', ['metal stool', 'steel stool', 'cafe stool']));

  Furniture.add(items);
  // Only a kind is added here; the models stay as they are
  Furniture.add({
    royal_sofa: { size: [2.4, 0.85, 1.75], family: 'sofa', variant: 'Royal', seats: 2, scales: true, colors2: GILT, build: (color, { color2 = GOLD } = {}) => Models.sofa({ fabricColor: color, frameColor: color2 }) },
    office_chair: { family: 'chair', variant: 'Office', seats: 1, scales: true },
    pouf: { family: 'chair', variant: 'Pouf', seats: 1, scales: true },
    bar_stool: { family: 'chair', variant: 'Bar stool, round', seats: 1, scales: true },
    bench: { family: 'chair', variant: 'Bench', seats: 3, scales: true }
  });
})();
