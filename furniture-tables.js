// ============================================================================
// TABLES
// Dining, coffee, console, desk, cocktail and banquet tables for the catalogue.
// Every builder gets (colour, [width, depth, height], { color2, option }) and draws
// itself at that size, so a longer table keeps its legs and its edge as they are.
// ============================================================================
(() => {
  const K = Furniture.kit;
  const { add, box, cyl, ball, lathe, tube, rod, rbox, sheet, metal, fabric, solid, wood, glass, G, done, black, FABRICS, WOODS, GOLD } = K;

  // ------------------------------------------- shared with the next two files
  // Bakes a model and makes it exactly as large as the catalogue says: middle at x = 0,
  // floor at y = 0, back of a wall item at z = 0. node.userData.loose is added after
  // that and not measured (the beam of a lamp).
  const fitted = (build, wall) => (color, { size, option, color2 }) => {
    const raw = build(color, size, { option, color2 }), g = done(raw), at = new THREE.Box3().setFromObject(g);
    const sx = size[0] / (at.max.x - at.min.x), sy = size[2] / at.max.y, sz = size[1] / (at.max.z - (wall ? 0 : at.min.z));
    g.children.forEach(m => m.geometry.translate(-(at.min.x + at.max.x) / 2, 0, wall ? 0 : -(at.min.z + at.max.z) / 2).scale(sx, sy, sz));
    if (raw.userData.loose) g.add(done(raw.userData.loose));
    return g;
  };

  // A picture drawn once and shared. draw(context, width, height)
  const pictures = new Map();
  function picture(key, w, h, draw) {
    if (!pictures.has(key)) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.Texture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      t.needsUpdate = true;
      pictures.set(key, t);
    }
    return pictures.get(key);
  }

  const css = c => `#${c.toString(16).padStart(6, '0')}`;
  const light = c => ((c >> 16) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

  // Polished stone with veins in the colour asked for. One picture covers 1.2 m.
  function marble(color) {
    const map = picture(`marble${color}`, 512, 512, (x, S) => {
      const rnd = K.seeded(color % 9973 + 11), ink = light(color) < 0.4 ? '235,228,214' : '70,74,86';
      x.fillStyle = css(color);
      x.fillRect(0, 0, S, S);
      for (let i = 0; i < 16; i++) {
        let px = rnd() * S, py = rnd() * S, a = 0.7 + rnd() * 0.5;
        const points = [[px, py]], strong = i < 5;
        for (let k = 0; k < 22; k++) { a += (rnd() - 0.5) * 0.7 + (0.9 - a) * 0.2; points.push([px += Math.cos(a) * 16, py += Math.sin(a) * 16]); }
        [[strong ? 12 : 5, 0.05], [strong ? 4 : 2, 0.12], [strong ? 1.6 : 0.8, 0.45]].forEach(([wide, alpha]) => {
          x.strokeStyle = `rgba(${ink},${alpha})`;
          x.lineWidth = wide;
          [0, -S].forEach(ox => [0, -S].forEach(oy => { x.beginPath(); points.forEach(([p, q], n) => x[n ? 'lineTo' : 'moveTo'](p + ox, q + oy)); x.stroke(); }));
        });
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.16, metalness: 0.03 });
  }

  // Texture places straight from above, for tops that get a picture
  function planar(geometry, tile = 1.2) {
    const p = geometry.attributes.position, uv = geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getY(i)) / tile, (p.getZ(i) + p.getY(i)) / tile);
    return geometry;
  }

  // Oval or round slab with a soft edge, its top at y = 0
  const disc = (w, d, t, seg = 56) => planar(lathe([[0, -t], [0.94, -t], [0.985, -t * 0.8], [1, -t * 0.45], [0.99, -t * 0.12], [0.97, 0], [0, 0]], seg).scale(w / 2, 1, d / 2));
  const board = (w, d, t, r = 0.01) => planar(rbox(w, t, d, Math.min(r, t / 2.1), 2).translate(0, -t / 2, 0));

  // The way round a rounded rectangle, by share of its length: [x, z, outward x, outward z]
  function round(w, d, r) {
    r = Math.min(r, w / 2, d / 2);
    const a = w - 2 * r, b = d - 2 * r, q = Math.PI * r / 2, all = 2 * (a + b) + 4 * q;
    const parts = [[a, 0, 1], [b, 1, 1], [a, 0, -1], [b, 1, -1]];
    const path = u => {
      let s = ((u % 1) + 1) % 1 * all;
      for (let i = 0; i < 4; i++) {
        const [len, side, sign] = parts[i], turn = i * Math.PI / 2;
        if (s <= len) { const along = s - len / 2; return side ? [sign * w / 2, -sign * along, sign, 0] : [sign * along, sign * d / 2, 0, sign]; }
        s -= len;
        if (s <= q) { const f = r ? s / r : 0, nx = Math.sin(turn + f), nz = Math.cos(turn + f), cx = i === 0 || i === 1 ? a / 2 : -a / 2, cz = i === 0 || i === 3 ? b / 2 : -b / 2; return [cx + nx * r, cz + nz * r, nx, nz]; }
        s -= q;
      }
      return [0, d / 2, 0, 1];
    };
    path.around = all;
    return path;
  }

  // Cloth round a table or a stage, from y1 down to y0, in pleats that open towards the hem
  function skirt(g, m, w, d, y0, y1, { r = 0.05, flare = 0.05, pleat = 0.16, depth = 0.028 } = {}) {
    const way = round(w, d, r), n = Math.max(12, Math.round(way.around / pleat));
    add(g, sheet(Math.min(n * 5, 420), 4, (u, v) => {
      const [x, z, nx, nz] = way(u), drop = Math.pow(1 - v, 0.8), out = drop * (flare + depth * Math.sin(u * Math.PI * 2 * n));
      return [x + nx * out, y0 + v * (y1 - y0), z + nz * out];
    }), m);
  }
  const clothTop = (w, d, r) => {
    const way = round(w, d, r), g = sheet(96, 1, (u, v) => { const [x, z] = way(u); return [x * (1 - v), 0, z * (1 - v)]; });
    g.userData.metric = false; // the weave goes straight across
    return g;
  };

  // Straight pleated cloth facing +Z. tie = height share where it is gathered, dir = the side it goes to
  const pleated = (g, m, cx, y0, y1, z, w, { pleats = Math.max(3, Math.round(w / 0.17)), depth = 0.035, tie = 0, dir = 0, squeeze = 0.6 } = {}) => add(g, sheet(Math.min(pleats * 6, 300), tie ? 11 : 3, (u, v) => {
    const near = tie ? Math.exp(-Math.pow((v - tie) / 0.17, 2)) : 0;
    return [cx + dir * w * 0.32 * near + (u - 0.5) * w * (1 - squeeze * near), y0 + v * (y1 - y0), z + depth * Math.sin(u * Math.PI * 2 * pleats) * (1.1 - 0.35 * v)];
  }), m);

  const corners = f => [-1, 1].forEach(x => [-1, 1].forEach(z => f(x, z)));
  const sides = f => [-1, 1].forEach(f);
  Object.assign(K, { fitted, picture, css, light, marble, planar, disc, board, round, skirt, clothTop, pleated, corners, sides });

  // ----------------------------------------------------------------- dining
  // Square leg that gets thinner towards the floor
  const taper = (top, foot, h) => new THREE.CylinderGeometry(top * 0.7071, foot * 0.7071, h, 4, 1).rotateY(Math.PI / 4);
  // The first leg colour stands for "as the top", so a table painted in one colour, as in
  // designs from before there was a leg colour, stays in one colour
  const AS_TOP = 0x9a6b44;
  const legs = (c, top) => (c === AS_TOP ? wood(top, 0.45) : c === 0x24282c ? black() : c === GOLD || c === 0xb9a27c ? metal(c, 0.26) : wood(c, 0.45));

  function dining(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.4), l = legs(color2, color), t = 0.036;
    add(g, board(w, d, t, 0.012), m, 0, h, 0);
    sides(s => { add(g, box(w - 0.24, 0.075, 0.022), l, 0, h - t - 0.037, s * (d / 2 - 0.09)); add(g, box(0.022, 0.075, d - 0.24), l, s * (w / 2 - 0.09), h - t - 0.037, 0); });
    corners((x, z) => add(g, taper(0.07, 0.042, h - t), l, x * (w / 2 - 0.09), (h - t) / 2, z * (d / 2 - 0.09)));
    return g;
  }

  function pedestal(g, m, h, reach, x = 0) {
    add(g, lathe([[0.05, 0.05], [0.075, 0.09], [0.052, 0.15], [0.045, 0.2], [0.043, 0.28], [0.052, 0.35], [0.069, 0.41], [0.078, 0.46], [0.076, 0.51], [0.062, 0.555], [0.05, 0.58], [0.058, 0.59], [0.058, 0.605], [0.047, 0.615], [0.048, h - 0.09], [0.13, h - 0.03], [0.13, h]], 24), m, x);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, at = (r, y) => [x + Math.cos(a) * r, y, Math.sin(a) * r];
      add(g, tube([at(0.03, 0.2), at(reach * 0.45, 0.15), at(reach * 0.8, 0.05), at(reach, 0.024)], 0.024, 12, 8), m);
      add(g, ball(0.028, 10, 6), m, ...at(reach, 0.026));
    }
  }

  function roundDining(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.38), l = legs(color2, color);
    add(g, disc(w, d, 0.036), m, 0, h, 0);
    add(g, lathe([[0.72, 0], [0.74, 0.03]], 40).scale(w / 2, 1, d / 2), l, 0, h - 0.066, 0);
    pedestal(g, l, h - 0.036, Math.min(w, d) * 0.34);
    return g;
  }

  function ovalDining(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.38), l = legs(color2, color), x = w * 0.26;
    add(g, disc(w, d, 0.038, 72), m, 0, h, 0);
    // Two trestles with a beam between them
    sides(s => {
      add(g, rbox(0.075, 0.05, d * 0.62, 0.014, 2), l, s * x, 0.027, 0);
      add(g, rbox(0.075, 0.045, d * 0.58, 0.014, 2), l, s * x, h - 0.06, 0);
      sides(z => add(g, rbox(0.06, h - 0.12, 0.075, 0.012), l, s * x, h / 2, z * d * 0.13, z * 0.09));
    });
    add(g, rbox(x * 2, 0.06, 0.035, 0.008), l, 0, h * 0.42, 0);
    return g;
  }

  function squareDining(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.4), l = legs(color2, color), t = 0.045;
    add(g, board(w, d, t, 0.018), m, 0, h, 0);
    // Legs flush with the corners, and a stretcher in the shape of an X
    corners((x, z) => add(g, rbox(0.07, h - t, 0.07, 0.01), l, x * (w / 2 - 0.045), (h - t) / 2, z * (d / 2 - 0.045)));
    [[1, 1], [1, -1]].forEach(([x, z]) => add(g, rod([-x * (w / 2 - 0.06), 0.16, -z * (d / 2 - 0.06)], [x * (w / 2 - 0.06), 0.16, z * (d / 2 - 0.06)], 0.018, 8), l));
    sides(s => { add(g, box(w - 0.16, 0.06, 0.02), l, 0, h - t - 0.03, s * (d / 2 - 0.045)); add(g, box(0.02, 0.06, d - 0.16), l, s * (w / 2 - 0.045), h - t - 0.03, 0); });
    return g;
  }

  // Closed at 1.6 m; the leaves in the middle appear when the table is longer
  function extending(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.4), l = legs(color2, color), t = 0.032, leaves = Math.max(0, Math.round((w - 1.62) / 0.5)), mid = leaves * 0.5, half = (w - mid) / 2, rail = metal(0xaab0b5, 0.3);
    sides(s => add(g, board(half - 0.0025, d, t, 0.008), m, s * (mid / 2 + half / 2), h, 0));
    for (let i = 0; i < leaves; i++) add(g, board(0.495, d, t, 0.004), m, -mid / 2 + 0.25 + i * 0.5, h, 0);
    // Runners under the leaves, legs only under the two ends
    sides(z => { add(g, box(w - 0.3, 0.028, 0.03), rail, 0, h - t - 0.02, z * d * 0.27); add(g, box(half - 0.12, 0.07, 0.022), l, -(mid / 2 + half / 2 - 0.02), h - t - 0.035, z * (d / 2 - 0.07)); add(g, box(half - 0.12, 0.07, 0.022), l, mid / 2 + half / 2 - 0.02, h - t - 0.035, z * (d / 2 - 0.07)); });
    corners((x, z) => add(g, taper(0.075, 0.05, h - t), l, x * (w / 2 - 0.09), (h - t) / 2, z * (d / 2 - 0.08)));
    sides(s => add(g, box(0.022, 0.07, d - 0.2), l, s * (w / 2 - 0.09), h - t - 0.035, 0));
    return g;
  }

  const paneOf = () => { const m = glass(0.36, 0xc4e2de); m.side = THREE.DoubleSide; return m; };
  // Glass seen from its edge is green, which is what makes a glass top readable
  const glassEdge = () => new THREE.MeshStandardMaterial({ color: 0x5fa394, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.75 });

  function glassDining(color, [w, d, h]) {
    const g = G(), l = legs(color), way = K.round(w, d, 0.07), loop = [];
    add(g, clothTop(w, d, 0.07), paneOf(), 0, h, 0);
    for (let i = 0; i < 48; i++) { const [x, z] = way(i / 48); loop.push([x, h - 0.006, z]); }
    add(g, tube(loop, 0.006, 96, 5, true), glassEdge());
    // Two crossed frames of flat bar
    const x = w * 0.3, reach = d * 0.38, len = Math.hypot(reach * 2, h - 0.05), lean = Math.atan2(reach * 2, h - 0.05);
    sides(s => {
      sides(z => add(g, rbox(0.055, len, 0.03, 0.006), l, s * x + z * 0.029, (h - 0.012) / 2, 0, z * lean));
      sides(z => { add(g, cyl(0.032, 0.032, 0.008, 18), l, s * x + z * 0.029, h - 0.016, z * reach); add(g, rbox(0.06, 0.016, 0.1, 0.006), l, s * x - z * 0.029, 0.009, z * reach); });
    });
    add(g, rbox(x * 2, 0.03, 0.04, 0.006), l, 0, h / 2, 0);
    return g;
  }

  function marbleDining(color, [w, d, h], { color2 }) {
    const g = G(), l = legs(color2, color), x = w * 0.27;
    add(g, board(w, d, 0.03, 0.01), marble(color), 0, h, 0);
    // Two open trapezium frames
    sides(s => {
      const top = d * 0.34, foot = d * 0.24, y = h - 0.045;
      add(g, rbox(0.09, 0.022, top * 2 + 0.05, 0.006), l, s * x, y, 0);
      add(g, rbox(0.09, 0.022, foot * 2 + 0.05, 0.006), l, s * x, 0.012, 0);
      sides(z => add(g, rbox(0.09, Math.hypot(top - foot, y), 0.022, 0.006), l, s * x, y / 2, z * (top + foot) / 2, z * Math.atan2(top - foot, y)));
    });
    add(g, rbox(x * 2 + 0.05, 0.02, 0.07, 0.006), l, 0, h - 0.045, 0);
    return g;
  }

  // ----------------------------------------------------------------- coffee
  function dressing(g, y, x = 0, z = 0) {
    add(g, rbox(0.25, 0.028, 0.18, 0.004), solid(0xb5583f, 0.7), x - 0.16, y + 0.014, z + 0.03, 0, 0.2);
    add(g, rbox(0.22, 0.02, 0.16, 0.004), solid(0xeae4d8, 0.7), x - 0.16, y + 0.038, z + 0.03, 0, -0.1);
    add(g, lathe([[0, 0], [0.05, 0], [0.09, 0.05], [0.1, 0.07], [0.09, 0.066], [0, 0.02]], 22), solid(0x365565, 0.35), x + 0.2, y, z - 0.02);
  }

  function coffee(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), l = legs(color2, color), y = h - 0.055;
    add(g, board(w, d, 0.035, 0.012), m, 0, y, 0);
    add(g, board(w - 0.1, d - 0.1, 0.02, 0.006), m, 0, 0.16, 0);
    corners((x, z) => add(g, box(0.024, y - 0.035, 0.024), l, x * (w / 2 - 0.035), (y - 0.035) / 2, z * (d / 2 - 0.035)));
    sides(s => { add(g, box(0.024, 0.024, d - 0.08), l, s * (w / 2 - 0.035), y - 0.047, 0); add(g, box(0.024, 0.02, d - 0.08), l, s * (w / 2 - 0.035), 0.13, 0); });
    dressing(g, y);
    return g;
  }

  function nestedCoffee(color, [w, d, h], { color2 }) {
    const g = G(), l = legs(color2, color), big = Math.min(d, w * 0.7), small = big * 0.68;
    const one = (r, x, z, y, m) => {
      const n = G();
      n.position.set(x, 0, z);
      add(n, disc(r * 2, r * 2, 0.028, 44), m, 0, y, 0);
      add(n, new THREE.TorusGeometry(r * 0.94, 0.009, 6, 44), l, 0, y - 0.036, 0, Math.PI / 2);
      add(n, new THREE.TorusGeometry(r * 0.94, 0.009, 6, 44), l, 0, 0.01, 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; add(n, rod([Math.cos(a) * r * 0.94, 0.01, Math.sin(a) * r * 0.94], [Math.cos(a) * r * 0.94, y - 0.03, Math.sin(a) * r * 0.94], 0.009, 8), l); }
      g.add(n);
    };
    one(big / 2, -w / 2 + big / 2, -d / 2 + big / 2, h, wood(color, 0.4));
    one(small / 2, w / 2 - small / 2, d / 2 - small / 2, h * 0.76, wood(color, 0.4));
    return g;
  }

  function glassCoffee(color, [w, d, h]) {
    const g = G(), l = legs(color), y = h - 0.01;
    add(g, board(w - 0.03, d - 0.03, 0.012, 0.004), paneOf(), 0, y, 0);
    add(g, board(w - 0.07, d - 0.07, 0.008, 0.003), paneOf(), 0, 0.13, 0);
    corners((x, z) => add(g, rbox(0.026, h, 0.026, 0.005), l, x * (w / 2 - 0.013), h / 2, z * (d / 2 - 0.013)));
    [h - 0.013, 0.12].forEach(at => sides(s => { add(g, box(w - 0.04, 0.022, 0.02), l, 0, at, s * (d / 2 - 0.013)); add(g, box(0.02, 0.022, d - 0.04), l, s * (w / 2 - 0.013), at, 0); }));
    return g;
  }

  // Fluted drum under a stone top. A sheet with v going up faces outwards when u runs clockwise
  function marbleCoffee(color, [w, d, h], { color2 }) {
    const g = G(), l = legs(color2, color), n = 40;
    add(g, disc(w, d, 0.032), marble(color), 0, h, 0);
    add(g, sheet(n * 4, 1, (u, v) => { const a = u * Math.PI * 2, r = 0.72 * (1 - 0.035 * Math.pow(Math.abs(Math.cos(u * Math.PI * n)), 3)); return [Math.cos(a) * r * w / 2, 0.03 + v * (h - 0.062), Math.sin(a) * r * d / 2]; }), l);
    [0.015, h - 0.045].forEach(y => add(g, lathe([[0.7, -0.015], [0.745, -0.015], [0.745, 0.015], [0.7, 0.015]], 44).scale(w / 2, 1, d / 2), metal(0xb9a27c, 0.28), 0, y, 0));
    return g;
  }

  function drawerCoffee(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), l = legs(color2, color), y0 = 0.14, body = h - 0.026 - y0;
    add(g, board(w, d, 0.026, 0.008), m, 0, h, 0);
    add(g, box(w - 0.04, body, d - 0.05), m, 0, y0 + body / 2, 0);
    // Drawers in front, an open shelf's shadow behind
    const dw = (w - 0.06) / 2;
    sides(s => sides(z => { add(g, rbox(dw - 0.008, body - 0.03, 0.018, 0.004), m, s * dw / 2, y0 + body / 2, z * (d / 2 - 0.02)); add(g, rbox(0.16, 0.012, 0.018, 0.004), metal(0xb9a27c, 0.3), s * dw / 2, y0 + body * 0.72, z * (d / 2 - 0.004)); }));
    corners((x, z) => add(g, cyl(0.02, 0.013, y0, 12), l, x * (w / 2 - 0.09), y0 / 2, z * (d / 2 - 0.08)));
    return g;
  }

  // --------------------------------------------------------- console and desks
  function consoleTable(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), l = legs(color2, color);
    add(g, board(w, d, 0.032, 0.01), m, 0, h, 0);
    add(g, board(w - 0.06, d - 0.04, 0.02, 0.006), m, 0, 0.18, 0);
    sides(s => {
      sides(z => add(g, box(0.024, h - 0.032, 0.024), l, s * (w / 2 - 0.03), (h - 0.032) / 2, z * (d / 2 - 0.025)));
      add(g, box(0.024, 0.024, d - 0.06), l, s * (w / 2 - 0.03), h - 0.044, 0);
      add(g, box(0.024, 0.024, d - 0.06), l, s * (w / 2 - 0.03), 0.012, 0);
      add(g, rod([s * (w / 2 - 0.03), 0.19, -d / 2 + 0.025], [0, h - 0.04, -d / 2 + 0.025], 0.007, 6), l);
    });
    return g;
  }

  function drawers(g, m, x, w, d, y0, y1, n, z = 0) {
    const fh = (y1 - y0) / n, knob = metal(0xb9a27c, 0.3);
    add(g, box(w, y1 - y0, d - 0.02), m, x, (y0 + y1) / 2, z - 0.01);
    for (let i = 0; i < n; i++) {
      add(g, rbox(w - 0.008, fh - 0.008, 0.018, 0.004), m, x, y0 + fh * (i + 0.5), z + d / 2 - 0.011);
      add(g, rbox(Math.min(0.13, w * 0.45), 0.011, 0.016, 0.004), knob, x, y0 + fh * (i + 0.72), z + d / 2 + 0.006);
    }
  }

  // The user sits on the +Z side
  function study(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), l = legs(color2, color), t = 0.028;
    add(g, board(w, d, t, 0.008), m, 0, h, 0);
    corners((x, z) => add(g, taper(0.05, 0.03, h - t), l, x * (w / 2 - 0.05), (h - t) / 2, z * (d / 2 - 0.05)));
    drawers(g, m, 0, w - 0.18, d - 0.12, h - t - 0.1, h - t, 1);
    add(g, box(w - 0.12, 0.16, 0.016), m, 0, h - t - 0.18, -d / 2 + 0.05);
    return g;
  }

  function studyDrawers(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), l = legs(color2, color), t = 0.03, box3 = Math.min(0.4, w * 0.32), x = w / 2 - box3 / 2 - 0.02;
    add(g, board(w, d, t, 0.008), m, 0, h, 0);
    drawers(g, m, x, box3, d - 0.05, 0.05, h - t, 3);
    add(g, box(box3 - 0.05, 0.05, d - 0.12), solid(0x222222, 0.8), x, 0.025, 0);
    sides(z => add(g, box(0.035, h - t, 0.035), l, -w / 2 + 0.04, (h - t) / 2, z * (d / 2 - 0.045)));
    add(g, box(0.03, 0.03, d - 0.1), l, -w / 2 + 0.04, h - t - 0.016, 0);
    add(g, box(w - box3 - 0.07, 0.3, 0.016), m, -box3 / 2, h - t - 0.16, -d / 2 + 0.05);
    return g;
  }

  // Long side at the back wall, short side coming forward on the left
  function lDesk(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), l = legs(color2, color), t = 0.032, deep = Math.min(0.62, d * 0.45), y = h - t, arm = d - deep, zArm = deep / 2;
    add(g, board(w, deep, t, 0.008), m, 0, h, -d / 2 + deep / 2);
    add(g, board(deep, arm - 0.003, t, 0.008), m, -w / 2 + deep / 2, h, zArm + 0.0015);
    drawers(g, m, w / 2 - 0.24, 0.42, deep - 0.06, 0.05, y, 3, -d / 2 + deep / 2);
    add(g, box(0.36, 0.05, deep - 0.14), solid(0x222222, 0.8), w / 2 - 0.24, 0.025, -d / 2 + deep / 2);
    sides(s => { const x = -w / 2 + deep / 2 + s * (deep / 2 - 0.05); add(g, box(0.036, y, 0.036), l, x, y / 2, d / 2 - 0.05); });
    add(g, box(deep - 0.1, 0.03, 0.03), l, -w / 2 + deep / 2, y - 0.016, d / 2 - 0.05);
    add(g, box(0.036, y, 0.036), l, -w / 2 + 0.05, y / 2, -d / 2 + 0.05);
    add(g, box(w - 0.5, 0.32, 0.016), m, -0.2, y - 0.17, -d / 2 + 0.05);
    add(g, box(0.016, 0.32, d - 0.16), m, -w / 2 + 0.05, y - 0.17, 0);
    add(g, cyl(0.035, 0.035, 0.006, 20), black(), -w / 2 + 0.14, h + 0.002, -d / 2 + 0.13);
    return g;
  }

  // ----------------------------------------------------------------- events
  function cocktail(color, [w, d, h], { color2, option }) {
    const g = G();
    if (option === 'plain') {
      add(g, disc(w, d, 0.03, 40), wood(color, 0.35), 0, h, 0);
      add(g, lathe([[0, 0], [w * 0.36, 0], [w * 0.36, 0.012], [0.06, 0.035], [0.03, 0.07], [0.03, h - 0.09], [0.12, h - 0.03]], 30), black());
      return g;
    }
    // Stretch cover: tight at the waist, pulled to four feet
    const c = fabric(color, 0.6), waist = 0.34;
    add(g, sheet(72, 22, (u, v) => {
      const a = -u * Math.PI * 2, foot = Math.pow(Math.abs(Math.cos(a * 2)), 1.5), low = Math.pow(1 - v, 2.2), high = Math.pow(v, 3.4);
      const r = waist + (0.62 + 0.3 * foot - waist) * low + (0.985 - waist) * high - 0.03 * Math.sin(Math.PI * v);
      return [Math.cos(a) * r * w / 2, 0.012 + v * (h - 0.02) + (1 - v) * (1 - foot) * 0.05, Math.sin(a) * r * d / 2];
    }), c);
    add(g, disc(w, d, 0.022, 48), c, 0, h, 0);
    add(g, lathe([[0.5, -0.03], [0.53, 0], [0.5, 0.03]], 28).scale(w / 2, 1, d / 2), fabric(color2, 0.5), 0, h * 0.47, 0);
    sides(s => add(g, sheet(4, 6, (u, v) => [s * (0.015 + (1 - v) * 0.05) + (u - 0.5) * 0.06, h * 0.47 - (1 - v) * 0.3, w * 0.265 + (1 - v) * 0.02 + 0.012 * Math.sin(v * 6)]), fabric(color2, 0.5)));
    return g;
  }

  function banquetRound(color, [w, d, h], { color2 }) {
    const g = G(), c = fabric(color, 0.75), over = fabric(color2, 0.55), W = w - 0.14, D = d - 0.14;
    skirt(g, c, W, D, 0.01, h - 0.004, { r: 9, flare: 0.045, depth: 0.036, pleat: 0.125 });
    add(g, clothTop(W, D, 9), c, 0, h - 0.004, 0);
    // Square overlay: its corners hang down over the round edge
    const R = W / 2 + 0.004, edge = a => W * 0.47 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), at = (u, f) => { const a = u * Math.PI * 2, [r, y] = f(edge(a)); return [Math.cos(a) * r, y, Math.sin(a) * r * D / W]; };
    const top = sheet(96, 1, (u, v) => at(u, e => [Math.min(e, R) * v, h]));
    top.userData.metric = false;
    add(g, top, over);
    add(g, sheet(96, 5, (u, v) => at(u, e => [R + 0.034 * Math.sqrt(v) * (e > R ? 1 : 0), h - Math.max(0, e - R) * v * 1.25])), over);
    return g;
  }

  function banquetLong(color, [w, d, h], { color2 }) {
    const g = G(), c = fabric(color, 0.75), over = fabric(color2, 0.55), W = w - 0.09, D = d - 0.09;
    skirt(g, c, W, D, 0.01, h - 0.004, { r: 0.04, flare: 0.03, depth: 0.024, pleat: 0.11 });
    add(g, clothTop(W, D, 0.04), c, 0, h - 0.004, 0);
    // Runner along the middle, falling over both ends
    const half = W / 2 + 0.012, over1 = 0.3, len = half + over1;
    add(g, sheet(40, 2, (u, v) => { const s = (u - 0.5) * 2 * len, a = Math.abs(s), z = (0.5 - v) * D * 0.4; return a <= half ? [s, h, z] : [Math.sign(s) * (half + 0.03), h - (a - half), z]; }), over);
    return g;
  }

  // -------------------------------------------------------------- catalogue
  const BASES = [0x24282c, 0xb9a27c, 0x5b3a26, 0x9a6b43, 0xf1efea], STONES = [0xf3f1ec, 0x24262b, 0x3f5d50, 0xd9c7ab, 0x8c4a3f];
  const CLOTHS = [0xfdfbf7, 0xd4af37, 0x721121, 0x0e1f3d, 0x143622, 0x2b2b2d, 0xe8b7bd];
  const wooden = (own = []) => ({ colors: WOODS, colors2: [...own, AS_TOP, ...WOODS.slice(1, 4), 0x24282c, 0xb9a27c].filter((c, i, all) => all.indexOf(c) === i) });
  const opt = (id, label, size, price) => ({ id, label, size, price });
  const seats = (...list) => list.map(([n, w, d, price]) => opt(String(n), `${n} seats`, [w, d, 0.75], price));
  const table = (name, variant, build, options, more) => ({ name, group: 'Tables', family: 'table', variant, price: options[0].price, size: options[0].size, options: options.length > 1 ? options : undefined, build: fitted(build), ...more });

  Furniture.add({
    dining_table: table('Dining table', 'Dining, rectangular', dining, seats([6, 1.8, 0.9, 340], [4, 1.2, 0.8, 240], [8, 2.4, 1.0, 460], [10, 3.0, 1.1, 620]), wooden()),
    dining_round: table('Round dining table', 'Dining, round', roundDining, seats([4, 1.1, 1.1, 260], [6, 1.4, 1.4, 360], [8, 1.75, 1.75, 520]), { ...wooden(), words: ['round dining table', 'gol dining table'] }),
    dining_oval: table('Oval dining table', 'Dining, oval', ovalDining, seats([6, 1.8, 1.0, 390], [8, 2.3, 1.1, 520], [10, 2.9, 1.2, 690]), { ...wooden(), words: ['oval dining table', 'oval table'] }),
    dining_square: table('Square dining table', 'Dining, square', squareDining, seats([4, 0.95, 0.95, 220], [8, 1.5, 1.5, 430]), { ...wooden(), words: ['square dining table', 'square table', 'chaukor table'] }),
    dining_extend: table('Extending dining table', 'Dining, extending', extending, [opt('closed', 'Closed, 6 seats', [1.6, 0.9, 0.75], 480), opt('one', 'One leaf, 8 seats', [2.1, 0.9, 0.75], 480), opt('two', 'Two leaves, 10 seats', [2.6, 0.9, 0.75], 480)], { ...wooden(), words: ['extending dining table', 'extendable table', 'extendable dining table', 'folding dining table'] }),
    dining_glass: table('Glass dining table', 'Dining, glass top', glassDining, seats([6, 1.8, 0.9, 410], [4, 1.25, 0.8, 300], [8, 2.3, 1.0, 560]), { colors: BASES, words: ['glass dining table', 'glass table', 'kaanch ki table'] }),
    dining_marble: table('Marble dining table', 'Dining, marble top', marbleDining, seats([6, 1.8, 0.95, 780], [4, 1.3, 0.85, 560], [8, 2.4, 1.05, 1050], [10, 3.0, 1.1, 1350]), { colors: STONES, colors2: [0xb9a27c, 0x24282c, 0x5b3a26, 0x9a6b43], words: ['marble dining table', 'marble table', 'sangmarmar table'] }),

    coffee_table: table('Coffee table', 'Coffee, wood and metal', coffee, [opt('110', '110 × 60 cm', [1.1, 0.6, 0.47], 120), opt('90', '90 × 50 cm', [0.9, 0.5, 0.45], 100), opt('130', '130 × 70 cm', [1.3, 0.7, 0.47], 150)], wooden([0x24282c])),
    coffee_nest: table('Round nesting tables', 'Coffee, two round', nestedCoffee, [opt('std', 'Standard', [1.05, 0.75, 0.45], 140)], { ...wooden([0x24282c]), words: ['nesting tables', 'round coffee table', 'round center table'] }),
    coffee_glass: table('Glass coffee table', 'Coffee, glass', glassCoffee, [opt('110', '110 × 60 cm', [1.1, 0.6, 0.42], 150), opt('square', '80 × 80 cm', [0.8, 0.8, 0.42], 140)], { colors: [0xb9a27c, 0x24282c, 0x9a6b43], words: ['glass coffee table', 'glass center table'] }),
    coffee_marble: table('Marble coffee table', 'Coffee, marble top', marbleCoffee, [opt('80', 'Round, 80 cm', [0.8, 0.8, 0.4], 260), opt('100', 'Round, 100 cm', [1.0, 1.0, 0.4], 330), opt('oval', 'Oval, 120 × 70 cm', [1.2, 0.7, 0.4], 340)], { colors: STONES, colors2: [0x5b3a26, 0x9a6b43, 0xf1efea, 0x24282c], words: ['marble coffee table', 'marble center table'] }),
    coffee_drawers: table('Coffee table with drawers', 'Coffee, with drawers', drawerCoffee, [opt('110', '110 × 60 cm', [1.1, 0.6, 0.43], 190), opt('130', '130 × 70 cm', [1.3, 0.7, 0.43], 230)], { ...wooden(), words: ['coffee table with drawers', 'storage coffee table'] }),

    console_table: table('Console table', 'Console', consoleTable, [opt('120', '120 cm', [1.2, 0.36, 0.8], 160), opt('90', '90 cm', [0.9, 0.34, 0.8], 130), opt('160', '160 cm', [1.6, 0.4, 0.8], 210)], { ...wooden([0x24282c]), words: ['console table', 'console', 'entry table'] }),
    study_table: table('Study table', 'Study', study, [opt('120', '120 cm', [1.2, 0.6, 0.75], 130), opt('100', '100 cm', [1.0, 0.5, 0.75], 110), opt('140', '140 cm', [1.4, 0.7, 0.75], 160)], wooden()),
    study_drawers: table('Study table with drawers', 'Study, 3 drawers', studyDrawers, [opt('120', '120 cm', [1.2, 0.6, 0.75], 190), opt('150', '150 cm', [1.5, 0.7, 0.75], 240)], { ...wooden([0x24282c]), words: ['study table with drawers', 'desk with drawers'] }),
    l_desk: table('L shaped desk', 'L shaped desk', lDesk, [opt('150', '150 × 140 cm', [1.5, 1.4, 0.75], 320), opt('180', '180 × 160 cm', [1.8, 1.6, 0.75], 390)], { ...wooden([0x24282c]), words: ['l shaped desk', 'l shape desk', 'l desk', 'corner desk', 'l shape table'] }),

    cocktail_table: table('High cocktail table', 'Cocktail, high', cocktail, [opt('cover', 'With cover, 70 cm', [0.7, 0.7, 1.1], 28), opt('cover80', 'With cover, 80 cm', [0.8, 0.8, 1.1], 32), opt('plain', 'No cover, 60 cm', [0.6, 0.6, 1.1], 22)], { colors: [...CLOTHS, 0x5b3a26], colors2: [0xd4af37, 0x721121, 0xc0c4c8, 0x143622], words: ['cocktail table', 'high table', 'standing table', 'bar table'] }),
    banquet_round: table('Round banquet table', 'Banquet, round', banquetRound, [opt('5', '5 ft, 8 guests', [1.52, 1.52, 0.76], 30), opt('4', '4 ft, 6 guests', [1.22, 1.22, 0.76], 25), opt('6', '6 ft, 10 guests', [1.83, 1.83, 0.76], 36)], { colors: CLOTHS, colors2: [0xd4af37, 0xfdfbf7, 0x721121, 0xe8b7bd, 0x143622], words: ['round banquet table', 'guest table', 'gol banquet table'] }),
    banquet_long: table('Long banquet table', 'Banquet, long', banquetLong, [opt('6', '6 ft, 6 guests', [1.83, 0.76, 0.76], 28), opt('4', '4 ft', [1.22, 0.61, 0.76], 22), opt('8', '8 ft, 8 guests', [2.44, 0.76, 0.76], 34)], { colors: CLOTHS, colors2: [0xd4af37, 0xfdfbf7, 0x721121, 0xe8b7bd, 0x143622], words: ['long banquet table', 'long table', 'lambi table', 'registration table'] })
  });
})();
