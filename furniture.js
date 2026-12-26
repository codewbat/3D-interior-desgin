// ============================================================================
// FURNITURE CATALOGUE
// One entry per thing a user can add to any room. An entry holds everything the
// app needs: name, group, price, size, colours, words for typed commands, and
// the 3D builder. To add a new item, add one entry here, or call
// Furniture.add({ id: entry }) in a file of your own.
//   price : indicative rent or purchase estimate in USD
//   size  : [width, depth, height] in metres
//   mount : 'wall' (back at z = 0, hung at height y) or 'ceiling'; default floor
//   flat  : may lie under other items (rugs)
//   extra : decoration; Economy budgets may drop it
//   family, variant : kinds that may take each other's place, and the short name of this one
//   options : [{ id, label, size, price }], sizes of the same model, the first is the default
//   brands, colors2, resize: false, scales: true (the model is stretched to a new size)
// build(color, { color2, size, option }) should draw itself at that size, so that legs
// and arms keep their thickness. More entries come from the furniture-*.js files.
// Builders stand on y = 0 and face +Z, like everything in models.js.
// ============================================================================
const Furniture = (() => {
  const { add, box, cyl, ball, lathe, tube, rod, rbox, sheet, metal, fabric, solid, wood, glow, glass, flowerKit, bouquet, GOLD } = Models.kit;
  const G = () => new THREE.Group();
  const done = g => Models.bake(g);
  const black = () => metal(0x24282c, 0.42);

  const FABRICS = [0x8a9a86, 0xc9b79c, 0x2f4b5c, 0xb5583f, 0x6b6f76, 0xeae4d8, 0x5a2a3a, 0xd6a13d];
  const WOODS = [0x9a6b43, 0x5b3a26, 0xc9a377, 0xf1efea, 0x2b2b2d];
  const RUGS = [0xd8c9b0, 0x9c4a3c, 0x365565, 0x7f8c79, 0x55555a];

  // ---------------------------------------------------------------- seating
  function sofa(w, seats) {
    return color => {
      const g = G(), c = fabric(color, 0.88), leg = wood(0x4a3020), arm = 0.17, inner = w - arm * 2, each = inner / seats;
      add(g, rbox(w - 0.04, 0.2, 0.84, 0.03, 2), c, 0, 0.24, 0);
      add(g, rbox(w - 0.06, 0.5, 0.2, 0.07, 3), c, 0, 0.56, -0.33, -0.1);
      [-1, 1].forEach(s => add(g, rbox(arm, 0.46, 0.86, 0.06, 3), c, s * (w / 2 - arm / 2), 0.38, 0));
      for (let i = 0; i < seats; i++) {
        const x = -inner / 2 + each * (i + 0.5);
        add(g, rbox(each - 0.012, 0.17, 0.66, 0.05, 3), c, x, 0.415, 0.09);
        add(g, rbox(each - 0.02, 0.4, 0.17, 0.07, 3), c, x, 0.665, -0.19, -0.2);
      }
      [-1, 1].forEach(x => [-1, 1].forEach(z => add(g, cyl(0.022, 0.014, 0.14, 10), leg, x * (w / 2 - 0.1), 0.07, z * 0.34)));
      return done(g);
    };
  }

  function pouf(color) {
    const g = G(), c = fabric(color, 0.9, 'wool');
    add(g, lathe([[0, 0.02], [0.2, 0.02], [0.25, 0.08], [0.265, 0.2], [0.25, 0.34], [0.2, 0.4], [0, 0.42]], 28), c);
    add(g, new THREE.TorusGeometry(0.262, 0.009, 6, 32), c, 0, 0.21, 0, Math.PI / 2);
    return done(g);
  }

  function barStool(color) {
    const g = G(), leg = black(), c = fabric(color, 0.7);
    add(g, lathe([[0, 0], [0.2, 0], [0.2, 0.012], [0.05, 0.03], [0.022, 0.06], [0.022, 0.68]], 24), leg);
    add(g, new THREE.TorusGeometry(0.15, 0.01, 6, 28), leg, 0, 0.28, 0, Math.PI / 2);
    [0, 1].forEach(i => add(g, rod([i ? 0 : -0.15, 0.28, i ? -0.15 : 0], [i ? 0 : 0.15, 0.28, i ? 0.15 : 0], 0.008), leg));
    add(g, lathe([[0, 0.68], [0.15, 0.68], [0.185, 0.71], [0.175, 0.75], [0, 0.765]], 26), c);
    add(g, tube([[-0.17, 0.74, -0.02], [-0.16, 0.86, -0.13], [0, 0.89, -0.19], [0.16, 0.86, -0.13], [0.17, 0.74, -0.02]], 0.018, 24, 8), c);
    return done(g);
  }

  function bench(color) {
    const g = G(), w = wood(color), leg = black();
    for (let i = 0; i < 4; i++) add(g, rbox(1.4, 0.03, 0.085, 0.008), w, 0, 0.44, -0.144 + i * 0.096);
    [-0.55, 0.55].forEach(x => { [-0.15, 0.15].forEach(z => add(g, box(0.04, 0.42, 0.04), leg, x, 0.21, z)); add(g, box(0.04, 0.03, 0.34), leg, x, 0.41, 0); });
    return done(g);
  }

  // ----------------------------------------------------------------- tables
  function legTable(w, d, h, topThick = 0.035) {
    return color => {
      const g = G(), m = wood(color, 0.45);
      add(g, rbox(w, topThick, d, 0.01, 2), m, 0, h - topThick / 2, 0);
      [-1, 1].forEach(s => add(g, box(w - 0.18, 0.06, 0.022), m, 0, h - topThick - 0.03, s * (d / 2 - 0.09)));
      [-1, 1].forEach(s => add(g, box(0.022, 0.06, d - 0.18), m, s * (w / 2 - 0.09), h - topThick - 0.03, 0));
      [-1, 1].forEach(x => [-1, 1].forEach(z => add(g, cyl(0.032, 0.021, h - topThick, 12), m, x * (w / 2 - 0.08), (h - topThick) / 2, z * (d / 2 - 0.08))));
      return done(g);
    };
  }

  function coffeeTable(color) {
    const g = G(), m = wood(color, 0.42), leg = black();
    add(g, rbox(1.1, 0.035, 0.6, 0.012, 2), m, 0, 0.4, 0);
    add(g, rbox(0.98, 0.02, 0.48, 0.006), m, 0, 0.15, 0);
    [-1, 1].forEach(x => { [-1, 1].forEach(z => add(g, box(0.022, 0.385, 0.022), leg, x * 0.51, 0.19, z * 0.26)); add(g, box(0.022, 0.022, 0.52), leg, x * 0.51, 0.372, 0); });
    add(g, rbox(0.26, 0.03, 0.19, 0.004), solid(0xb5583f, 0.7), -0.2, 0.433, 0.04, 0, 0.2);
    add(g, rbox(0.23, 0.022, 0.17, 0.004), solid(0xeae4d8, 0.7), -0.2, 0.459, 0.04, 0, -0.1);
    add(g, lathe([[0, 0], [0.05, 0], [0.09, 0.05], [0.1, 0.07], [0.09, 0.066], [0, 0.02]], 22), solid(0x365565, 0.35), 0.24, 0.418, 0);
    return done(g);
  }

  function sideTable(color) {
    const g = G(), m = wood(color, 0.42), leg = black();
    add(g, lathe([[0, 0.5], [0.21, 0.5], [0.225, 0.51], [0.225, 0.525], [0, 0.53]], 32), m);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; add(g, rod([Math.cos(a) * 0.08, 0.5, Math.sin(a) * 0.08], [Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19], 0.011, 8), leg); }
    return done(g);
  }

  function pedestalTable(color) {
    const g = G(), leg = black();
    add(g, lathe([[0, 0.715], [0.37, 0.715], [0.4, 0.725], [0.4, 0.745], [0, 0.75]], 40), wood(color, 0.35));
    add(g, lathe([[0, 0], [0.24, 0], [0.24, 0.012], [0.06, 0.04], [0.03, 0.08], [0.03, 0.66], [0.13, 0.715]], 28), leg);
    return done(g);
  }

  function conferenceTable(color) {
    const g = G(), m = wood(color, 0.38), leg = black(), shape = new THREE.Shape(), w = 1.5, d = 0.6, r = 0.42;
    shape.moveTo(-w + r, -d); shape.lineTo(w - r, -d); shape.quadraticCurveTo(w, -d, w, -d + r); shape.lineTo(w, d - r); shape.quadraticCurveTo(w, d, w - r, d);
    shape.lineTo(-w + r, d); shape.quadraticCurveTo(-w, d, -w, d - r); shape.lineTo(-w, -d + r); shape.quadraticCurveTo(-w, -d, -w + r, -d);
    add(g, new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false, curveSegments: 10 }), m, 0, 0.71, 0, -Math.PI / 2);
    [-0.85, 0.85].forEach(x => { add(g, rbox(0.09, 0.7, 0.55, 0.02), leg, x, 0.355, 0); add(g, rbox(0.12, 0.03, 0.8, 0.012), leg, x, 0.015, 0); });
    add(g, rbox(0.34, 0.012, 0.13, 0.004), leg, 0, 0.75, 0);
    return done(g);
  }

  function banquetSet(color) {
    const g = G();
    g.add(Models.table({ clothColor: color, seats: 8, flowers: Models.FLOWERS.white_roses_hydrangea }));
    const chair = Models.chair({ style: 'chiavari', cushionColor: 0xfdfbf7 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = chair.clone(); c.position.set(Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35); c.rotation.y = -a - Math.PI / 2; g.add(c); }
    return done(g);
  }

  // ---------------------------------------------------------------- storage
  // Cabinet with doors or drawers on the front. rows/cols split the front.
  function cabinet({ w, d, h, rows = 1, cols = 2, plinth = 0.07, handle = 'bar' }) {
    return color => {
      const g = G(), body = wood(color, 0.5), knob = metal(0xb9a27c, 0.3), gap = 0.006, fh = (h - plinth) / rows, fw = w / cols;
      add(g, rbox(w, h - plinth, d - 0.02, 0.006), body, 0, plinth + (h - plinth) / 2, -0.01);
      add(g, box(w - 0.08, plinth, d - 0.1), solid(0x222222, 0.8), 0, plinth / 2, -0.02);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = -w / 2 + fw * (c + 0.5), y = plinth + fh * (r + 0.5);
        add(g, rbox(fw - gap, fh - gap, 0.02, 0.005), body, x, y, d / 2 - 0.008);
        if (handle === 'drawer') add(g, rbox(Math.min(0.16, fw * 0.4), 0.012, 0.018, 0.004), knob, x, y + fh * 0.2, d / 2 + 0.012);
        else add(g, rbox(0.012, Math.min(0.3, fh * 0.3), 0.018, 0.004), knob, x + (c % 2 ? -1 : 1) * (fw / 2 - 0.05), y, d / 2 + 0.012);
      }
      return done(g);
    };
  }

  function bookshelf(color) {
    const g = G(), m = wood(color), W = 0.9, H = 1.9, D = 0.3, rnd = Models.kit.seeded(41);
    const covers = [0xb5583f, 0x365565, 0xd6a13d, 0xeae4d8, 0x7f8c79, 0x5a2a3a, 0x2b2b2d].map(c => solid(c, 0.75));
    [-1, 1].forEach(s => add(g, box(0.025, H, D), m, s * (W / 2 - 0.0125), H / 2, 0));
    add(g, box(W - 0.05, H, 0.01), m, 0, H / 2, -D / 2 + 0.005);
    for (let i = 0; i < 6; i++) {
      const y = 0.04 + i * (H - 0.06) / 5;
      add(g, box(W - 0.05, 0.022, D), m, 0, y, 0);
      if (i === 5) break;
      let x = -W / 2 + 0.05;
      const end = [0.4, 0.05, 0.4, 0.2, -0.1][i];
      while (x < end) { const t = 0.02 + rnd() * 0.025, h = 0.2 + rnd() * 0.09; add(g, box(t, h, 0.19), covers[Math.floor(rnd() * 7)], x + t / 2, y + 0.011 + h / 2, -0.03); x += t + 0.002; }
    }
    add(g, lathe([[0, 0], [0.05, 0], [0.08, 0.08], [0.05, 0.17], [0.035, 0.2]], 20), solid(0xeae4d8, 0.4), 0.28, 0.42 + 0.01, 0);
    add(g, ball(0.07, 16, 12), solid(0xd6a13d, 0.4), 0.2, 1.52 + 0.1, 0);
    return done(g);
  }

  function tvUnit(color) {
    const g = G(), dark = solid(0x0c0e11, 0.18, 0.2);
    g.add(cabinet({ w: 1.8, d: 0.4, h: 0.46, cols: 3, handle: 'drawer' })(color));
    add(g, rbox(1.23, 0.71, 0.035, 0.008), dark, 0, 0.9, -0.04);
    add(g, new THREE.PlaneGeometry(1.2, 0.675), new THREE.MeshStandardMaterial({ color: 0x1a2a33, roughness: 0.1, emissive: 0x16323d, emissiveIntensity: 0.6 }), 0, 0.902, -0.021);
    [-0.35, 0.35].forEach(x => add(g, box(0.03, 0.09, 0.2), dark, x, 0.505, -0.03));
    return done(g);
  }

  function mirrorDresser(color) {
    const g = G();
    g.add(cabinet({ w: 1.1, d: 0.42, h: 0.78, rows: 3, cols: 2, handle: 'drawer' })(color));
    add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.025, 48), metal(0xb9a27c, 0.3), 0, 1.24, -0.17, Math.PI / 2);
    add(g, new THREE.CircleGeometry(0.375, 48), solid(0xdfeaf0, 0.03, 0.95), 0, 1.24, -0.155);
    return done(g);
  }

  function kitchenCounter(color) {
    const g = G(), steel = metal(0xc9ced3, 0.25);
    g.add(cabinet({ w: 2.4, d: 0.6, h: 0.86, cols: 4 })(color));
    add(g, rbox(2.42, 0.04, 0.63, 0.008), solid(0x2d3033, 0.25), 0, 0.88, 0);
    add(g, box(0.56, 0.006, 0.4), solid(0x0b0c0e, 0.1), -0.65, 0.904, 0);
    [[-0.79, 0.09], [-0.51, 0.09], [-0.79, -0.09], [-0.51, -0.09]].forEach(([x, z]) => add(g, new THREE.TorusGeometry(0.06, 0.008, 6, 24), steel, x, 0.915, z, Math.PI / 2));
    add(g, box(0.52, 0.008, 0.4), steel, 0.6, 0.903, 0.02);
    add(g, box(0.45, 0.004, 0.33), solid(0x80878d, 0.3, 0.6), 0.6, 0.909, 0.02);
    add(g, tube([[0.6, 0.9, -0.21], [0.6, 1.16, -0.21], [0.6, 1.2, -0.12], [0.6, 1.12, -0.04]], 0.013, 18, 8), steel);
    return done(g);
  }

  function fridge(color) {
    const g = G(), m = solid(color, 0.28, 0.45), bar = metal(0x8d9399, 0.3);
    add(g, rbox(0.72, 1.76, 0.62, 0.02, 2), m, 0, 0.9, -0.03);
    add(g, rbox(0.71, 0.58, 0.05, 0.015, 2), m, 0, 1.48, 0.3);
    add(g, rbox(0.71, 1.14, 0.05, 0.015, 2), m, 0, 0.61, 0.3);
    add(g, rbox(0.022, 0.32, 0.03, 0.008), bar, -0.28, 1.42, 0.345);
    add(g, rbox(0.022, 0.5, 0.03, 0.008), bar, -0.28, 0.86, 0.345);
    return done(g);
  }

  function mandir(color) {
    const g = G(), m = wood(color, 0.5), gold = metal(GOLD, 0.25);
    add(g, rbox(0.8, 0.62, 0.42, 0.012), m, 0, 0.31, 0);
    [-0.195, 0.195].forEach(x => { add(g, rbox(0.37, 0.52, 0.02, 0.006), m, x, 0.31, 0.215); add(g, ball(0.014), gold, x > 0 ? 0.03 : -0.03, 0.33, 0.235); });
    add(g, rbox(0.86, 0.04, 0.48, 0.01), m, 0, 0.64, 0);
    add(g, box(0.74, 0.72, 0.02), m, 0, 1.02, -0.19);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => add(g, lathe([[0, 0], [0.035, 0], [0.035, 0.04], [0.02, 0.07], [0.022, 0.6], [0.035, 0.66], [0.035, 0.7], [0, 0.7]], 14), m, x * 0.35, 0.66, z * 0.17));
    add(g, rbox(0.86, 0.05, 0.48, 0.012), m, 0, 1.385, 0);
    add(g, lathe([[0.2, 0], [0.24, 0.08], [0.2, 0.2], [0.08, 0.32], [0.03, 0.36], [0.03, 0.4], [0, 0.46]], 28), m, 0, 1.41, 0);
    add(g, lathe([[0, 0], [0.03, 0.01], [0.02, 0.05], [0, 0.1]], 12), gold, 0, 1.85, 0);
    add(g, lathe([[0, 0], [0.1, 0], [0.13, 0.05], [0.09, 0.09], [0.05, 0.22], [0, 0.26]], 20), gold, 0, 0.66, -0.06);
    [-0.2, 0.2].forEach(x => { add(g, lathe([[0, 0], [0.03, 0], [0.012, 0.02], [0.012, 0.06], [0.04, 0.085], [0.035, 0.082], [0, 0.07]], 14), gold, x, 0.66, 0.08); add(g, ball(1, 8, 8), glow(0xffb347, 2), x, 0.765, 0.08).scale.set(0.009, 0.022, 0.009); });
    const kit = flowerKit(0xf59e0b, 0xea580c, 5);
    for (let i = 0; i <= 14; i++) { const t = i / 14; Models.kit.placeFlower(g, kit, -0.35 + t * 0.7, 1.33 - Math.sin(t * Math.PI) * 0.12, 0.23, 0.026, 0); }
    return done(g);
  }

  // ------------------------------------------------------------------- beds
  function bed(w, pillows) {
    return color => {
      const g = G(), frame = wood(0x7a5233), white = fabric(0xf4f1ea, 0.95), c = fabric(color, 0.92), L = 2.02;
      add(g, rbox(w, 0.22, L, 0.02), frame, 0, 0.2, 0);
      [-1, 1].forEach(x => [-1, 1].forEach(z => add(g, box(0.06, 0.1, 0.06), frame, x * (w / 2 - 0.08), 0.05, z * (L / 2 - 0.1))));
      add(g, rbox(w + 0.04, 0.78, 0.09, 0.035, 3), c, 0, 0.67, -L / 2 - 0.01);
      const n = Math.round(w / 0.24);
      for (let i = 1; i < n; i++) add(g, box(0.006, 0.6, 0.004), solid(0x000000, 1), -w / 2 + i * w / n, 0.72, -L / 2 + 0.037).material.opacity = 1;
      add(g, rbox(w - 0.05, 0.22, L - 0.08, 0.06, 3), white, 0, 0.42, 0.03);
      // Quilt: rounded over the sides and the foot, with soft waves
      add(g, sheet(40, 40, (u, v) => {
        const hw = w / 2 + 0.02, x = (u - 0.5) * 2, edge = Math.max(0, (Math.abs(x) - 0.88) / 0.12), foot = Math.max(0, (0.1 - v) / 0.1);
        const drop = Math.max(edge * edge, foot * foot) * 0.26;
        return [Math.sign(x) * Math.min(Math.abs(x) * hw * 1.06, hw), 0.556 - drop + 0.006 * Math.sin(u * 17 + v * 5) * Math.sin(v * 13), Math.min(1.03, 1.05 - v * 1.52)];
      }), c);
      add(g, rbox(w - 0.0, 0.035, 0.3, 0.016, 2), white, 0, 0.56, -0.36);
      for (let i = 0; i < pillows; i++) {
        const pw = Math.min(0.68, w / pillows - 0.06), x = (i - (pillows - 1) / 2) * (w / pillows);
        add(g, ball(1, 24, 14), white, x, 0.62, -0.74, -0.35).scale.set(pw / 2, 0.085, 0.22);
        add(g, ball(1, 20, 12), c, x, 0.665, -0.55, -0.55).scale.set(pw / 2.7, 0.07, 0.17);
      }
      return done(g);
    };
  }

  // ----------------------------------------------------------------- lights
  function floorLamp(color) {
    const g = G(), leg = black();
    add(g, lathe([[0, 0], [0.15, 0], [0.15, 0.015], [0.02, 0.03], [0.011, 0.05], [0.011, 1.42]], 24), leg);
    const shade = new THREE.MeshStandardMaterial({ color, emissive: 0xffd9a0, emissiveIntensity: 0.55, roughness: 0.9, side: THREE.DoubleSide });
    add(g, new THREE.CylinderGeometry(0.15, 0.21, 0.27, 32, 1, true), shade, 0, 1.5, 0);
    add(g, ball(0.045, 14, 10), glow(0xfff0d0, 2), 0, 1.47, 0);
    return done(g);
  }

  function ceilingFan(color) {
    const g = G(), m = solid(color, 0.35, 0.2), rim = metal(0xb9a27c, 0.3);
    add(g, lathe([[0, -0.06], [0.05, -0.06], [0.07, 0]], 18), m);
    add(g, cyl(0.012, 0.012, 0.3, 10), m, 0, -0.18, 0);
    add(g, lathe([[0, -0.47], [0.06, -0.465], [0.12, -0.43], [0.14, -0.38], [0.1, -0.33], [0, -0.32]], 28), m);
    add(g, new THREE.TorusGeometry(0.137, 0.006, 6, 32), rim, 0, -0.39, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const b = G();
      b.rotation.y = i / 3 * Math.PI * 2;
      add(b, box(0.12, 0.006, 0.03), rim, 0.17, -0.385, 0);
      add(b, rbox(0.46, 0.008, 0.13, 0.003), m, 0.42, -0.385, 0, 0.16);
      g.add(b);
    }
    return done(g);
  }

  // ------------------------------------------------------------------ decor
  function rug(color) {
    const g = G(), base = fabric(color, 1, 'wool'), light = fabric(0xf2ead9, 1, 'wool'), W = 2.4, D = 1.7;
    add(g, rbox(W, 0.012, D, 0.005), base, 0, 0.008, 0);
    [[W - 0.16, 0.02, 0, D / 2 - 0.09], [W - 0.16, 0.02, 0, -D / 2 + 0.09]].forEach(([w, d, x, z]) => add(g, box(w, 0.002, d), light, x, 0.0146, z));
    [-1, 1].forEach(s => add(g, box(0.02, 0.002, D - 0.18), light, s * (W / 2 - 0.09), 0.0146, 0));
    for (let i = -2; i <= 2; i++) add(g, new THREE.RingGeometry(0.13, 0.15, 4), light, i * 0.42, 0.0158, 0, -Math.PI / 2);
    return done(g);
  }

  function wallArt(color) {
    const g = G(), c = solid(color, 0.9);
    add(g, box(0.9, 0.65, 0.03), wood(0x3a2a1e), 0, 0.325, 0.015);
    add(g, box(0.85, 0.6, 0.004), solid(0xf6f1e6, 0.95), 0, 0.325, 0.032);
    add(g, new THREE.CircleGeometry(0.13, 40), solid(0xd6a13d, 0.9), 0.14, 0.42, 0.0355);
    add(g, sheet(30, 1, (u, v) => [-0.36 + u * 0.72, 0.09 + v * (0.13 + 0.06 * Math.sin(u * 5)), 0.037]), c);
    add(g, sheet(30, 1, (u, v) => [-0.36 + u * 0.72, 0.09 + v * (0.07 + 0.05 * Math.sin(u * 6 + 2)), 0.039]), solid(0x2f4b5c, 0.9));
    return done(g);
  }

  function wallMirror(color) {
    const g = G();
    add(g, new THREE.CylinderGeometry(0.37, 0.37, 0.03, 48), metal(color, 0.3), 0, 0.37, 0.015, Math.PI / 2);
    add(g, new THREE.CircleGeometry(0.345, 48), solid(0xdfeaf0, 0.03, 0.95), 0, 0.37, 0.0315);
    return done(g);
  }

  // ------------------------------------------------------------ wall-mounted
  function door(color) {
    const g = G(), m = wood(color, 0.5), frame = wood(0xf4f1ea, 0.6), knob = metal(0xb9a27c, 0.25);
    add(g, box(0.9, 2.06, 0.05), m, 0, 1.03, 0.025);
    [[0.55, 0.62], [1.42, 0.86]].forEach(([y, h]) => { add(g, rbox(0.62, h, 0.012, 0.004), m, 0, y, 0.054); add(g, rbox(0.52, h - 0.1, 0.012, 0.004), m, 0, y, 0.062); });
    [-1, 1].forEach(s => add(g, box(0.07, 2.13, 0.08), frame, s * 0.485, 1.065, 0.04));
    add(g, box(1.04, 0.07, 0.08), frame, 0, 2.095, 0.04);
    add(g, ball(0.03, 14, 10), knob, 0.37, 1.0, 0.1);
    add(g, cyl(0.012, 0.012, 0.05, 8), knob, 0.37, 1.0, 0.07, Math.PI / 2);
    return done(g);
  }

  function skyTexture() {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 128;
    const x = c.getContext('2d'), grad = x.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#8dbfee'); grad.addColorStop(0.65, '#e3f1fb'); grad.addColorStop(1, '#a9c39a');
    x.fillStyle = grad; x.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function curtainWindow(color) {
    const g = G(), frame = solid(0xf6f4ee, 0.5), c = fabric(color, 0.95), rodM = metal(0xb9a27c, 0.3);
    add(g, new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshBasicMaterial({ map: skyTexture() }), 0, 0.72, 0.012);
    [0.1, 0.72, 1.34].forEach((y, i) => add(g, box(1.5, i === 1 ? 0.03 : 0.06, 0.05), frame, 0, y, 0.03));
    [-0.72, 0, 0.72].forEach(x => add(g, box(0.05, 1.28, 0.05), frame, x, 0.72, 0.03));
    add(g, rod([-1.05, 1.5, 0.1], [1.05, 1.5, 0.1], 0.012, 8), rodM);
    [-1, 1].forEach(s => {
      add(g, ball(0.024), rodM, s * 1.07, 1.5, 0.1);
      add(g, sheet(30, 6, (u, v) => [s * (0.6 + u * 0.42), -0.15 + v * 1.65, 0.1 + 0.035 * Math.sin(u * 34) * (1 - 0.35 * v)]), c);
    });
    return done(g);
  }

  function splitAC() {
    const g = G(), m = solid(0xf7f8f8, 0.35);
    add(g, rbox(0.95, 0.3, 0.21, 0.04, 3), m, 0, 0.15, 0.105);
    add(g, box(0.84, 0.022, 0.08), solid(0x30363b, 0.7), 0, 0.03, 0.165, 0.5);
    add(g, box(0.05, 0.008, 0.004), glow(0x4fd1a5, 1.5), 0.36, 0.13, 0.211);
    return done(g);
  }

  function wallTV() {
    const g = G();
    add(g, rbox(1.45, 0.83, 0.04, 0.008), solid(0x0c0e11, 0.2, 0.2), 0, 0.415, 0.035);
    add(g, new THREE.PlaneGeometry(1.42, 0.8), new THREE.MeshStandardMaterial({ color: 0x1a2a33, roughness: 0.1, emissive: 0x16323d, emissiveIntensity: 0.6 }), 0, 0.415, 0.056);
    return done(g);
  }

  function whiteboard() {
    const g = G(), ink = solid(0x2f4b5c, 0.7);
    add(g, box(1.8, 1.0, 0.02), metal(0xb9bec3, 0.35), 0, 0.5, 0.01);
    add(g, box(1.75, 0.95, 0.004), solid(0xfbfcfc, 0.2), 0, 0.5, 0.022);
    add(g, box(1.0, 0.018, 0.06), metal(0xb9bec3, 0.35), 0, 0.01, 0.045);
    [[-0.45, 0.78, 0.5], [-0.5, 0.66, 0.4], [-0.42, 0.54, 0.56]].forEach(([x, y, w]) => add(g, box(w, 0.012, 0.001), ink, x, y, 0.0245));
    [0.2, 0.34, 0.26, 0.48].forEach((h, i) => add(g, box(0.09, h, 0.001), i === 3 ? solid(0xb5583f, 0.7) : ink, 0.25 + i * 0.14, 0.28 + h / 2, 0.0245));
    return done(g);
  }

  function shelf(color) {
    const g = G(), m = wood(color);
    [0, 0.34].forEach((y, i) => { add(g, box(0.9, 0.03, 0.22), m, 0, y + 0.015, 0.11); [-0.33, 0.33].forEach(x => add(g, box(0.02, 0.1, 0.16), black(), x, y - 0.05 + 0.0, 0.09)); });
    [[0.05, 0xb5583f], [0.09, 0x365565], [0.13, 0xeae4d8], [0.17, 0xd6a13d]].forEach(([x, c], i) => add(g, box(0.034, 0.2 + (i % 2) * 0.03, 0.15), solid(c, 0.8), x + 0.15, 0.13 + (i % 2) * 0.015, 0.1));
    add(g, lathe([[0, 0], [0.04, 0], [0.06, 0.07], [0.03, 0.15]], 18), solid(0xeae4d8, 0.4), -0.25, 0.37, 0.11);
    return done(g);
  }

  // ----------------------------------------------------------------- office
  function receptionDesk(color) {
    const g = G(), m = wood(color, 0.45), white = solid(0xf4f3f0, 0.4);
    add(g, rbox(2.0, 1.02, 0.08, 0.01), m, 0, 0.55, 0.32);
    for (let i = 0; i < 16; i++) add(g, box(0.05, 0.94, 0.02), m, -0.94 + i * 0.1253, 0.54, 0.37);
    [-0.96, 0.96].forEach(x => add(g, rbox(0.08, 1.02, 0.66, 0.01), m, x, 0.55, 0));
    add(g, rbox(2.1, 0.04, 0.34, 0.01), white, 0, 1.08, 0.24);
    add(g, rbox(1.84, 0.03, 0.55, 0.006), white, 0, 0.74, 0);
    add(g, rbox(0.52, 0.32, 0.02, 0.006), solid(0x15181c, 0.3), 0.3, 1.0, 0.02);
    add(g, box(0.04, 0.12, 0.04), black(), 0.3, 0.81, 0.02);
    return done(g);
  }

  // --------------------------------------------------------------- bathroom
  const china = () => solid(0xfbfbf9, 0.12);
  function toilet() {
    const g = G(), c = china();
    add(g, rbox(0.38, 0.38, 0.17, 0.03, 2), c, 0, 0.6, -0.25);
    add(g, rbox(0.4, 0.03, 0.19, 0.012), c, 0, 0.8, -0.25);
    add(g, cyl(0.022, 0.022, 0.012, 16), metal(0xc3c8cc, 0.2), 0, 0.82, -0.25);
    add(g, rbox(0.24, 0.4, 0.42, 0.06, 3), c, 0, 0.2, -0.08);
    const bowl = add(g, lathe([[0, 0], [0.12, 0], [0.185, 0.12], [0.19, 0.17], [0, 0.17]], 28), c, 0, 0.24, 0.08);
    bowl.scale.z = 1.3;
    const lid = add(g, cyl(0.195, 0.195, 0.028, 32), c, 0, 0.427, 0.08);
    lid.scale.z = 1.3;
    return done(g);
  }

  function basin() {
    const g = G(), c = china(), steel = metal(0xc3c8cc, 0.18);
    add(g, lathe([[0, 0], [0.1, 0], [0.075, 0.08], [0.065, 0.6], [0.09, 0.68], [0, 0.68]], 24), c, 0, 0, -0.04);
    const bowl = add(g, lathe([[0, 0], [0.1, 0], [0.24, 0.13], [0.25, 0.16], [0.225, 0.16], [0.1, 0.05], [0, 0.04]], 32), c, 0, 0.67, 0);
    bowl.scale.z = 0.86;
    add(g, rbox(0.42, 0.04, 0.12, 0.012), c, 0, 0.81, -0.17);
    add(g, cyl(0.013, 0.016, 0.13, 14), steel, 0, 0.89, -0.17);
    add(g, box(0.02, 0.018, 0.12), steel, 0, 0.945, -0.12);
    return done(g);
  }

  function shower() {
    const g = G(), steel = metal(0xc3c8cc, 0.18), pane = glass();
    add(g, rbox(0.86, 0.06, 0.86, 0.015), china(), 0, 0.03, 0);
    add(g, cyl(0.035, 0.035, 0.006, 18), steel, 0, 0.063, 0);
    add(g, box(0.012, 1.86, 0.82), pane, -0.42, 0.99, 0);
    add(g, box(0.4, 1.86, 0.012), pane, -0.22, 0.99, 0.42);
    [[-0.42, 0.42], [-0.42, -0.41], [-0.02, 0.42]].forEach(([x, z]) => add(g, box(0.02, 1.88, 0.02), steel, x, 0.99, z));
    add(g, cyl(0.011, 0.011, 1.25, 12), steel, 0.2, 1.4, -0.39);
    add(g, box(0.018, 0.018, 0.26), steel, 0.2, 2.02, -0.27);
    add(g, cyl(0.1, 0.1, 0.014, 26), steel, 0.2, 1.995, -0.15);
    add(g, box(0.13, 0.05, 0.05), steel, 0.2, 1.05, -0.385);
    return done(g);
  }

  // Shortcuts
  const C = (style, extra = {}) => color => Models.chair({ style, cushionColor: color, ...extra });
  const item = (name, group, price, size, build, more = {}) => ({ name, group, price, size, build, ...more });
  const F = { colors: FABRICS }, W = { colors: WOODS };

  const ITEMS = {
    sofa_3: item('Sofa, 3 seats', 'Seating', 420, [2.1, 0.88, 0.85], sofa(2.1, 3), { ...F, swap: 'sofa_2', words: ['sofa', 'couch', 'sofe'] }),
    sofa_2: item('Sofa, 2 seats', 'Seating', 310, [1.5, 0.88, 0.85], sofa(1.5, 2), { ...F, words: ['small sofa', 'loveseat', 'chota sofa'] }),
    armchair: item('Armchair', 'Seating', 190, [0.86, 0.88, 0.85], sofa(0.86, 1), { ...F, words: ['armchair', 'arm chair', 'single sofa'] }),
    dining_chair: item('Dining chair', 'Seating', 48, [0.5, 0.52, 0.88], C('modern_dining', { frameColor: 0x2b2b2d }), { ...F, words: ['dining chair', 'chair', 'chairs', 'kursi', 'kursiyan', 'kursiya'] }),
    crossback_chair: item('Crossback chair', 'Seating', 55, [0.45, 0.48, 0.92], C('crossback', { frameColor: 0x9a6b43 }), { ...F, words: ['crossback chair', 'wooden chair'] }),
    chiavari_chair: item('Chiavari chair', 'Seating', 47, [0.42, 0.45, 0.92], C('chiavari'), { ...F, words: ['chiavari chair', 'wedding chair'] }),
    office_chair: item('Office chair', 'Seating', 180, [0.66, 0.66, 1.2], () => Models.officeChair(), { swap: 'dining_chair', words: ['office chair', 'computer chair', 'desk chair'] }),
    pouf: item('Pouf', 'Seating', 45, [0.53, 0.53, 0.42], pouf, { ...F, extra: true, words: ['pouf', 'stool', 'ottoman', 'mudda'] }),
    bar_stool: item('Bar stool', 'Seating', 65, [0.4, 0.42, 0.9], barStool, { ...F, words: ['bar stool', 'high chair'] }),
    bench: item('Wooden bench', 'Seating', 95, [1.4, 0.38, 0.46], bench, { ...W, words: ['bench'] }),
    royal_sofa: item('Royal sofa', 'Seating', 480, [2.4, 0.85, 1.3], color => Models.sofa({ fabricColor: color }), { colors: [0xfdfbf7, 0x721121, 0x143622, 0x0e1f3d], swap: 'sofa_3', words: ['royal sofa', 'throne', 'maharaja sofa'] }),

    coffee_table: item('Coffee table', 'Tables', 120, [1.1, 0.6, 0.47], coffeeTable, { ...W, words: ['coffee table', 'center table', 'centre table', 'tea table'] }),
    side_table: item('Side table', 'Tables', 45, [0.45, 0.45, 0.53], sideTable, { ...W, extra: true, words: ['side table', 'corner table'] }),
    dining_table: item('Dining table, 6 seats', 'Tables', 340, [1.8, 0.9, 0.75], legTable(1.8, 0.9, 0.75), { ...W, swap: 'cafe_table', words: ['dining table', 'table', 'tables', 'mez'] }),
    cafe_table: item('Cafe table', 'Tables', 85, [0.8, 0.8, 0.75], pedestalTable, { ...W, words: ['cafe table', 'round table', 'gol table'] }),
    study_table: item('Study table', 'Tables', 130, [1.2, 0.6, 0.75], legTable(1.2, 0.6, 0.75, 0.028), { ...W, words: ['study table', 'writing table', 'study desk'] }),
    workstation: item('Office desk with screens', 'Tables', 280, [1.4, 0.7, 1.25], () => Models.desk(), { swap: 'study_table', words: ['workstation', 'office desk', 'computer table', 'desk', 'desks'] }),
    meeting_table: item('Round meeting table', 'Tables', 240, [1.2, 1.2, 1.0], () => Models.meetingTable(), { words: ['meeting table', 'round meeting table'] }),
    conference_table: item('Conference table', 'Tables', 620, [3.0, 1.2, 0.76], conferenceTable, { ...W, swap: 'meeting_table', words: ['conference table', 'boardroom table'] }),
    banquet_set: item('Banquet table with 8 chairs', 'Tables', 470, [3.2, 3.2, 1.1], banquetSet, { colors: [0xfdfbf7, 0xd4af37, 0x721121, 0x0e1f3d, 0x143622], words: ['banquet table', 'wedding table', 'party table'] }),
    buffet: item('Buffet counter', 'Tables', 580, [4.0, 1.0, 1.3], color => Models.buffet({ clothColor: color }), { colors: [0xfdfbf7, 0x721121, 0x143622], words: ['buffet', 'food counter', 'khana counter'] }),

    tv_unit: item('TV unit with TV', 'Storage', 520, [1.8, 0.4, 1.26], tvUnit, { ...W, words: ['tv unit', 'tv cabinet', 'tv stand'] }),
    bookshelf: item('Bookshelf', 'Storage', 160, [0.9, 0.3, 1.9], bookshelf, { ...W, words: ['bookshelf', 'book shelf', 'bookcase', 'almirah for books'] }),
    wardrobe: item('Wardrobe', 'Storage', 460, [1.8, 0.6, 2.2], cabinet({ w: 1.8, d: 0.6, h: 2.2, cols: 4 }), { ...W, words: ['wardrobe', 'almirah', 'almari', 'cupboard', 'closet'] }),
    sideboard: item('Sideboard', 'Storage', 260, [1.5, 0.42, 0.8], cabinet({ w: 1.5, d: 0.42, h: 0.8, cols: 3 }), { ...W, words: ['sideboard', 'cabinet', 'crockery unit'] }),
    nightstand: item('Bedside table', 'Storage', 60, [0.45, 0.4, 0.5], cabinet({ w: 0.45, d: 0.4, h: 0.5, rows: 2, cols: 1, handle: 'drawer' }), { ...W, words: ['nightstand', 'bedside table', 'bed side table'] }),
    dresser: item('Dressing table with mirror', 'Storage', 280, [1.1, 0.42, 1.64], mirrorDresser, { ...W, words: ['dresser', 'dressing table'] }),
    file_cabinet: item('Filing cabinet', 'Storage', 140, [0.46, 0.55, 1.1], cabinet({ w: 0.46, d: 0.55, h: 1.1, rows: 3, cols: 1, handle: 'drawer' }), { colors: [0x6b6f76, 0x2b2b2d, 0xf1efea], words: ['filing cabinet', 'file cabinet', 'drawers'] }),
    kitchen: item('Kitchen counter', 'Storage', 890, [2.4, 0.63, 1.2], kitchenCounter, { colors: [0xf1efea, 0x7f8c79, 0x2f4b5c, 0x9a6b43], words: ['kitchen counter', 'kitchen', 'counter', 'rasoi'] }),
    fridge: item('Fridge', 'Storage', 480, [0.72, 0.68, 1.78], fridge, { colors: [0xc9ced3, 0xf1efea, 0x2b2b2d], words: ['fridge', 'refrigerator'] }),
    mandir: item('Mandir', 'Storage', 220, [0.86, 0.48, 1.95], mandir, { colors: [0x9a6b43, 0xf1efea, 0x5b3a26], words: ['mandir', 'pooja unit', 'temple', 'pooja'] }),

    bed_double: item('Double bed', 'Beds', 540, [1.84, 2.12, 1.06], bed(1.8, 2), { ...F, words: ['double bed', 'king bed', 'queen bed', 'bed', 'palang', 'bistar'] }),
    bed_single: item('Single bed', 'Beds', 320, [1.04, 2.12, 1.06], bed(1.0, 1), { ...F, words: ['single bed', 'kids bed'] }),

    floor_lamp: item('Floor lamp', 'Lights', 70, [0.42, 0.42, 1.64], floorLamp, { colors: [0xf3e7d0, 0xb5583f, 0x2f4b5c], extra: true, light: 1.45, words: ['floor lamp', 'lamp'] }),
    ceiling_fan: item('Ceiling fan', 'Lights', 55, [1.3, 1.3, 0.47], ceilingFan, { mount: 'ceiling', colors: [0xf1efea, 0x5b3a26, 0x2b2b2d], words: ['ceiling fan', 'fan', 'pankha'] }),
    ring_light: item('Ring pendant light', 'Lights', 150, [0.98, 0.98, 1.1], () => { const g = G(), m = Models.pendantRing(); m.position.y = -1.1; g.add(m); return done(g); }, { mount: 'ceiling', light: -1.2, words: ['ring light', 'pendant', 'hanging light', 'light', 'lights'] }),
    bar_light: item('Bar pendant light', 'Lights', 130, [2.8, 0.07, 0.95], () => { const g = G(), m = Models.pendantBar(); m.position.y = -0.9; g.add(m); return done(g); }, { mount: 'ceiling', light: -1, words: ['bar light', 'linear light', 'tube light'] }),
    chandelier_small: item('Crystal chandelier', 'Lights', 260, [1.1, 1.1, 1.2], () => { const g = G(), m = Models.chandelier({ style: 'cascading' }); m.scale.setScalar(0.5); g.add(m); return done(g); }, { mount: 'ceiling', light: -1, swap: 'ring_light', words: ['chandelier', 'jhumer', 'jhoomer'] }),

    rug: item('Rug', 'Decor', 110, [2.4, 1.7, 0.02], rug, { colors: RUGS, flat: true, extra: true, words: ['rug', 'carpet piece', 'dari', 'kaleen'] }),
    plant_fig: item('Fig plant', 'Decor', 40, [0.6, 0.6, 1.5], () => Models.plant('fig'), { extra: true, words: ['fig plant', 'plant', 'plants', 'paudha', 'tree'] }),
    plant_monstera: item('Monstera plant', 'Decor', 35, [0.8, 0.8, 1.2], () => Models.plant('monstera'), { extra: true, words: ['monstera'] }),
    plant_snake: item('Snake plant', 'Decor', 25, [0.5, 0.5, 1.4], () => Models.plant('snake'), { extra: true, words: ['snake plant'] }),
    fountain: item('Slate fountain', 'Decor', 850, [1.0, 1.0, 1.8], () => Models.fountain(), { extra: true, words: ['fountain', 'waterfall', 'fawara'] }),
    wall_art: item('Painting', 'Decor', 60, [0.9, 0.04, 0.65], wallArt, { mount: 'wall', y: 1.35, extra: true, colors: [0xb5583f, 0x7f8c79, 0x5a2a3a], words: ['painting', 'wall art', 'photo frame', 'tasveer'] }),
    mirror: item('Round mirror', 'Decor', 75, [0.74, 0.03, 0.74], wallMirror, { mount: 'wall', y: 1.2, extra: true, colors: [0xb9a27c, 0x2b2b2d], words: ['mirror', 'sheesha', 'aaina'] }),
    wall_shelf: item('Wall shelves', 'Decor', 55, [0.9, 0.22, 0.6], shelf, { mount: 'wall', y: 1.25, ...W, extra: true, words: ['wall shelf', 'shelf', 'shelves'] }),
    flower_arch: item('Flower arch', 'Decor', 650, [5.2, 1.2, 4.2], () => Models.floralArch({ archType: 'monumental_circle', stageWidth: 6, primary: 0xffffff, secondary: 0xffd5e0 }), { extra: true, words: ['flower arch', 'floral arch'] }),

    door: item('Door', 'Doors and windows', 180, [1.04, 0.1, 2.13], door, { mount: 'wall', y: 0, ...W, words: ['door', 'darwaza'] }),
    window: item('Window with curtains', 'Doors and windows', 210, [2.2, 0.15, 1.65], curtainWindow, { mount: 'wall', y: 0.75, ...F, words: ['window', 'khidki', 'curtain', 'curtains', 'parda', 'parde'] }),
    office_window: item('Large glass window', 'Doors and windows', 520, [4.0, 0.12, 3.3], () => Models.officeWindow(), { mount: 'wall', y: 0, words: ['glass window', 'big window'] }),
    split_ac: item('Split AC', 'Doors and windows', 420, [0.95, 0.21, 0.3], splitAC, { mount: 'wall', y: 2.15, words: ['split ac', 'ac', 'air conditioner'] }),
    wall_tv: item('Wall TV, 65 inch', 'Doors and windows', 640, [1.45, 0.06, 0.83], wallTV, { mount: 'wall', y: 1.05, words: ['wall tv', 'tv', 'television'] }),
    whiteboard: item('Whiteboard', 'Doors and windows', 90, [1.8, 0.08, 1.0], whiteboard, { mount: 'wall', y: 0.95, words: ['whiteboard', 'white board', 'board'] }),

    toilet: item('Toilet', 'Bathroom', 160, [0.4, 0.7, 0.84], toilet, { words: ['toilet', 'commode', 'western toilet', 'wc'] }),
    basin: item('Wash basin', 'Bathroom', 90, [0.52, 0.46, 0.96], basin, { words: ['wash basin', 'basin', 'sink'] }),
    shower: item('Shower', 'Bathroom', 340, [0.88, 0.88, 2.06], shower, { words: ['shower', 'shower cabin'] }),

    partition: item('Glass partition', 'Office', 450, [3.0, 0.06, 2.5], () => Models.partition(), { words: ['partition', 'glass wall', 'divider'] }),
    reception: item('Reception desk', 'Office', 560, [2.1, 0.74, 1.1], receptionDesk, { ...W, swap: 'study_table', words: ['reception desk', 'reception', 'front desk'] }),
    tower_ac: item('Tower AC', 'Office', 380, [0.35, 0.35, 0.75], () => Models.acUnit(), { words: ['tower ac', 'portable ac', 'cooler'] })
  };

  // Which kinds may take each other's place, and the short name of each kind
  const FAMILIES = {
    sofa: { sofa_3: '3 seats', sofa_2: '2 seats', armchair: 'Single', royal_sofa: 'Royal' },
    chair: { dining_chair: 'Dining', crossback_chair: 'Crossback', chiavari_chair: 'Chiavari', office_chair: 'Office', pouf: 'Pouf', bar_stool: 'Bar stool', bench: 'Bench' },
    table: { coffee_table: 'Coffee', side_table: 'Side', dining_table: 'Dining, 6 seats', cafe_table: 'Cafe', study_table: 'Study', workstation: 'With screens', meeting_table: 'Round meeting', conference_table: 'Conference', banquet_set: 'Banquet, 8 chairs' },
    bed: { bed_double: 'Double', bed_single: 'Single' },
    tv: { wall_tv: 'On the wall', tv_unit: 'On a unit' },
    wardrobe: { wardrobe: '4 doors' },
    storage: { bookshelf: 'Bookshelf', sideboard: 'Sideboard', nightstand: 'Bedside table', dresser: 'Dressing table', file_cabinet: 'Filing cabinet' },
    light: { ceiling_fan: 'Fan', ring_light: 'Ring', bar_light: 'Bar', chandelier_small: 'Chandelier' },
    plant: { plant_fig: 'Fig', plant_monstera: 'Monstera', plant_snake: 'Snake plant' },
    picture: { wall_art: 'Painting', mirror: 'Round mirror', wall_shelf: 'Shelves' },
    window: { window: 'With curtains', office_window: 'Large glass' },
    door: { door: 'Panel door' },
    buffet: { buffet: 'Counter' },
    backdrop: { flower_arch: 'Flower ring' }
  };
  Object.entries(FAMILIES).forEach(([family, kinds]) => Object.entries(kinds).forEach(([t, variant]) => Object.assign(ITEMS[t], { family, variant })));
  Object.values(ITEMS).forEach(d => { d.scales = true; }); // these are drawn at one size only

  // More entries, from the furniture-*.js files. An id that exists already keeps
  // what the new entry does not say, so an old model can be replaced by a better one.
  function add_(items) {
    Object.entries(items).forEach(([id, d]) => {
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(id)) throw new Error(`Not a good item id: ${id}`);
      const def = ITEMS[id] = { words: [], ...ITEMS[id], ...(d.build ? { scales: false } : {}), ...d };
      // A builder may be called with a colour alone, for a picture in a list
      if (d.build) def.build = (color, own) => d.build(color, { size: def.size, option: def.options && def.options[0] && def.options[0].id, color2: def.colors2 && def.colors2[0], ...own });
    });
  }

  const optionOf = (def, id) => (def.options || []).find(o => o.id === id) || null;
  // The size of the chosen kind and option, before the user's own changes
  const baseSize = it => { const d = ITEMS[it.t], o = optionOf(d, it.o); return (o && o.size) || d.size; };
  const takesSize = type => type === 'kitchen' || (!!ITEMS[type] && ['door', 'window'].includes(ITEMS[type].family)); // these carry size: [width, height]
  function sizeOf(it) {
    const d = ITEMS[it.t];
    if (!d) return [1, 1, 1.2];
    const base = baseSize(it);
    if (takesSize(it.t)) return it.size ? [it.size[0], base[1], it.size[1]] : base;
    return it.dims && d.resize !== false ? it.dims : base;
  }

  // Turns an item into another kind, keeping what the new kind can also have
  function changeKind(it, type) {
    const d = ITEMS[type], old = ITEMS[it.t] || {};
    if (d.colors) it.c = d.colors.includes(it.c) || (it.c !== undefined && old.colors === d.colors) ? it.c : d.colors[0]; else delete it.c;
    if (!(d.colors2 && it.c2 !== undefined)) delete it.c2;
    if (it.b && !(d.brands || []).includes(it.b)) delete it.b;
    ['o', 'dims', 'size'].forEach(k => { delete it[k]; });
    it.t = type;
    return it;
  }

  // Each model is built once per kind, colours and size; every copy in a room shares it.
  // Dragging a size makes many, so the ones not used for longest are let go.
  const cache = new Map();
  function build(type, color, opts = {}) {
    const def = ITEMS[type], option = optionOf(def, opts.option), color2 = def.colors2 ? opts.color2 ?? def.colors2[0] : undefined;
    const size = (opts.size || (option && option.size) || def.size).map(v => Math.round(v * 100) / 100);
    const key = [type, color, color2, option && option.id, !def.scales && size].join('|');
    let model = cache.get(key);
    if (model) cache.delete(key); else model = def.build(color, { color2, size, option: option ? option.id : def.options && def.options[0] && def.options[0].id });
    cache.set(key, model);
    if (cache.size > 200) {
      const [oldest, gone] = cache.entries().next().value;
      cache.delete(oldest);
      gone.traverse(o => { if (o.geometry) o.geometry.dispose(); }); // three.js sends it again if it is still on screen
    }
    const copy = model.clone();
    if (!def.scales || size.every((v, i) => Math.abs(v - def.size[i]) < 0.006)) return copy;
    const g = G();
    g.add(copy);
    g.scale.set(size[0] / def.size[0], size[2] / def.size[2], size[1] / def.size[1]);
    return g;
  }
  // The model of one item of a design, with all of its own choices
  const model = it => build(it.t, it.c, { color2: it.c2, size: sizeOf(it), option: it.o });

  const family = name => Object.keys(ITEMS).filter(t => ITEMS[t].family === name);
  const kit = { ...Models.kit, item, F, W, G, done, black, FABRICS, WOODS, RUGS };
  return { ITEMS, build, model, add: add_, kit, sizeOf, baseSize, optionOf, takesSize, changeKind, family, WOODS, FABRICS };
})();
