// ============================================================================
// EVENT ITEMS
// Stages, LED walls, trusses, mandaps, backdrops, gates, sound, counters and decor
// for weddings and company events. Loaded after furniture-tables.js, which adds the
// shared helpers to Furniture.kit. Fronts face +Z.
// ============================================================================
(() => {
  const K = Furniture.kit;
  const { add, box, cyl, ball, lathe, tube, rod, rbox, sheet, metal, fabric, solid, wood, glow, glass, flowerKit, GOLD, G, done, black, WOODS, fitted, picture, css, light, round, skirt, clothTop, pleated, disc, board, corners, sides, marble } = K;

  // ------------------------------------------------------------------ parts
  // Flowers of two colours. kind: 'rose' (three cups of petals round a bud, opening to +Z),
  // 'fine' (the same with more petals, for small pieces seen close by) or 'marigold'
  function garden(primary, secondary, seed, kind = 'rose') {
    const kit = flowerKit(primary, secondary, seed);
    if (kind === 'marigold') {
      const g = new THREE.SphereGeometry(1, 9, 5), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(Math.atan2(z, x) * 4 + y * 5) * Math.sqrt(Math.max(0, 1 - y * y)); p.setXYZ(i, x * k, y * 0.75, z * k); }
      g.computeVertexNormals();
      kit.bloom = g;
    } else {
      const b = G(), petals = 5, seg = kind === 'fine' ? 3 : 2, m = kit.green;
      // [foot radius, lip radius, foot height, lip height, turn]
      [[0.1, 1.04, -0.28, 0.02, 0], [0.12, 0.76, -0.2, 0.34, 0.6], [0.1, 0.48, -0.1, 0.52, 1.2]].forEach(([r0, r1, z0, z1, turn], i) => add(b, sheet(petals * seg, kind === 'fine' && !i ? 2 : 1, (u, v) => {
        const a = u * Math.PI * 2 + turn, lobe = Math.abs(Math.sin(u * Math.PI * petals)), r = r0 + (r1 * (0.8 + 0.2 * lobe) - r0) * Math.pow(v, 0.8);
        return [Math.cos(a) * r, Math.sin(a) * r, z0 + (z1 - z0) * v * v + 0.06 * lobe * v];
      }), m));
      add(b, ball(1, 5, 3), m, 0, 0, 0.32).scale.set(0.24, 0.24, 0.24);
      kit.bloom = done(b).children[0].geometry;
    }
    kit.leaf = sheet(2, 3, (u, v) => { const x = 0.4 * Math.sin(Math.PI * Math.pow(v, 0.7)) * (u - 0.5); return [x, 0.12 * Math.sin(v * Math.PI) - Math.abs(x) * 0.5, v * 0.75]; });
    return kit;
  }
  // One flower looking in the direction `out`, a little to a side of the point asked for,
  // and never under the floor (unless low says so)
  const FRONT = new THREE.Vector3(0, 0, 1);
  function flower(g, kit, x, y, z, size, spread = size * 0.7, out = null, low = 0) {
    const { rnd } = kit, off = () => (rnd() - 0.5) * 2 * spread, s = size * (0.8 + rnd() * 0.4), turn = rnd() * 6.28, dir = new THREE.Vector3(...(out || [Math.cos(turn), 0.5, Math.sin(turn)]));
    dir.normalize().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.7)).normalize();
    const at = [x + off(), Math.max(low + s, y + off()), z + off()], m = add(g, kit.bloom, kit.mats[rnd() < 0.6 ? 0 : 1], ...at);
    m.quaternion.setFromUnitVectors(FRONT, dir);
    m.rotateZ(turn);
    m.scale.setScalar(s);
    if (rnd() < 0.45) { const l = add(g, kit.leaf, kit.green, ...at); l.quaternion.setFromUnitVectors(FRONT, dir); l.rotateZ(turn * 3); l.rotateX(1.25); l.scale.setScalar(s * 1.9); }
  }
  // Ball of flowers
  function posy(g, kit, x, y, z, r, n = 24, size = r * 0.42) {
    add(g, ball(r * 0.8, 10, 7), kit.green, x, y, z);
    for (let i = 0; i < n; i++) { const up = 1 - 2 * (i + 0.5) / n, ring = Math.sqrt(1 - up * up), a = i * 2.39996; flower(g, kit, x + Math.cos(a) * ring * r * 0.86, y + up * r * 0.86, z + Math.sin(a) * ring * r * 0.86, size, size * 0.12, [Math.cos(a) * ring, up, Math.sin(a) * ring]); }
  }
  // Marigolds on a string, hanging down from y1
  function string(g, m, x, y0, y1, z, r = 0.03) {
    const n = Math.min(44, Math.max(3, Math.round((y1 - y0) / (r * 1.7)))), step = (y1 - y0) / n, points = [[0.004, 0]];
    for (let i = 0; i < n; i++) points.push([r * (i % 2 ? 1 : 0.9), step * (i + 0.5)], [r * 0.55, step * (i + 1)]);
    add(g, lathe(points, 5), m, x, y0, z);
  }
  // Cloth hanging in a bow from a to b (both [x, y, z])
  const swag = (g, m, a, b, sag, deep = 0.3) => add(g, sheet(14, 5, (u, v) => {
    const bow = Math.sin(Math.PI * u), t = 1 - v;
    return [a[0] + (b[0] - a[0]) * u + (a[2] === b[2] ? 0 : 0.05 * Math.sin(t * 15) * bow), a[1] + (b[1] - a[1]) * u - t * (deep * 0.35 + sag * bow), a[2] + (b[2] - a[2]) * u + (a[2] === b[2] ? 0.05 * Math.sin(t * 15) * bow + 0.05 * bow * t : 0)];
  }), m);
  // Lathe through a softened outline
  const smooth = (points, seg, n) => lathe(new THREE.SplineCurve(points.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => [Math.max(0, p.x), p.y]), seg);
  const gilt = () => metal(GOLD, 0.24);
  const turned = (h, r) => lathe([[0, 0], [r * 1.7, 0], [r * 1.7, h * 0.03], [r * 1.15, h * 0.05], [r * 1.4, h * 0.08], [r * 0.9, h * 0.12], [r * 1.25, h * 0.2], [r * 0.85, h * 0.27], [r * 0.8, h * 0.82], [r * 1.15, h * 0.85], [r * 0.85, h * 0.88], [r * 1.5, h * 0.97], [r * 1.55, h], [0, h]], 12);
  // Square lattice girder from (x0, y0) to (x1, y1), s wide
  function truss(g, m, x0, y0, x1, y1, z, s) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / s)), t = G(), e = s / 2 - 0.02;
    t.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    t.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    corners((y, q) => add(t, rod([-len / 2, y * e, q * e], [len / 2, y * e, q * e], 0.02, 6), m));
    for (let i = 0; i < n; i++) {
      const a = -len / 2 + len * i / n, b = a + len / n, f = i % 2 ? 1 : -1;
      sides(q => { add(t, rod([a, -f * e, q * e], [b, f * e, q * e], 0.009, 4), m); add(t, rod([a, q * e, -f * e], [b, q * e, f * e], 0.009, 4), m); });
    }
    g.add(t);
  }

  // Beam of light: bright at the lamp, gone at the end. Not part of the item's size.
  function beam(color, len, r) {
    const map = picture('beam', 4, 128, (x, w, h) => { const grad = x.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, '#3c3c3c'); grad.addColorStop(0.3, '#1e1e1e'); grad.addColorStop(1, '#000'); x.fillStyle = grad; x.fillRect(0, 0, w, h); });
    // Adds light but no opacity: plain additive blending makes the beam black on the see-through pictures of the cards
    const m = new THREE.MeshBasicMaterial({ color, map, transparent: true, blending: THREE.CustomBlending, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, side: THREE.DoubleSide });
    return new THREE.Mesh(new THREE.CylinderGeometry(0.05, r, len, 24, 1, true).translate(0, -len / 2, 0), m);
  }
  // Lamp head on a yoke; up = standing on its base, else hanging. Returns where the beam starts and its turn.
  function head(g, m, lens, x, y, z, up, tilt, turn, k = 1) {
    const h = G(), s = up ? 1 : -1;
    h.position.set(x, y, z);
    h.rotation.y = turn;
    h.scale.setScalar(k);
    add(h, rbox(0.3, 0.1, 0.24, 0.02, 2), m, 0, s * 0.05, 0);
    add(h, cyl(0.09, 0.1, 0.03, 20), m, 0, s * 0.115, 0);
    sides(q => add(h, rbox(0.035, 0.24, 0.1, 0.014), m, q * 0.145, s * 0.24, 0));
    const lamp = G();
    lamp.position.y = s * 0.3;
    lamp.rotation.x = tilt;
    add(lamp, lathe([[0, -0.15], [0.07, -0.14], [0.1, -0.08], [0.115, 0.02], [0.105, 0.13], [0.085, 0.13]], 20), m);
    add(lamp, cyl(0.086, 0.086, 0.006, 20), lens, 0, 0.12, 0);
    h.add(lamp);
    g.add(h);
    return lamp;
  }
  function shine(g, lamps, color, len, r) {
    const loose = G();
    g.updateMatrixWorld(true);
    lamps.forEach(l => { const b = beam(color, len, r); b.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.13, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI))); b.applyMatrix4(l.matrixWorld); loose.add(b); });
    g.userData.loose = loose;
  }

  // Colours in movement, for LED walls. No words and no logos.
  const screenArt = () => picture('led', 768, 432, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, w, h), rnd = K.seeded(83);
    [[0, '#1b0b3b'], [0.4, '#5b1766'], [0.7, '#c2356b'], [1, '#f7a13d']].forEach(([at, c]) => grad.addColorStop(at, c));
    x.fillStyle = grad;
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      x.strokeStyle = `hsla(${280 + i * 9},90%,62%,.16)`;
      x.lineWidth = 3 + rnd() * 16;
      x.beginPath();
      for (let p = 0; p <= w; p += 8) x.lineTo(p, h * (0.55 + 0.02 * i - 0.12) + Math.sin(p / 120 + i * 0.35) * (30 + i * 6) + Math.sin(p / 47 + i) * 6);
      x.stroke();
    }
    for (let i = 0; i < 70; i++) { const cx = rnd() * w, cy = rnd() * h, r = 3 + rnd() * 20, c = x.createRadialGradient(cx, cy, 0, cx, cy, r); c.addColorStop(0, `rgba(255,${190 + rnd() * 60},150,.34)`); c.addColorStop(0.7, 'rgba(255,190,140,.14)'); c.addColorStop(1, 'rgba(255,190,140,0)'); x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  });

  // ----------------------------------------------------------------- stages
  function steps(g, m, top, w, z, h, run, n) {
    for (let i = 1; i <= n; i++) { const y = h * i / (n + 1), deep = run * (n + 1 - i); add(g, box(w, y - 0.012, deep), m, 0, (y - 0.012) / 2, z + deep / 2); add(g, box(w - 0.06, 0.014, deep + 0.012), top, 0, y - 0.006, z + deep / 2 + 0.006); }
  }
  const stepsFor = h => Math.max(1, Math.round(h / 0.17) - 1);

  function stage(color, [w, d, h], { color2 }) {
    const g = G(), top = fabric(color, 0.9, 'wool'), gold = gilt(), n = stepsFor(h), run = Math.min(0.28, d * 0.18 / n), deck = d - n * run, z = -n * run / 2, dark = solid(0x24262b, 0.6);
    add(g, box(w - 0.02, 0.07, deck - 0.02), dark, 0, h - 0.045, z);
    add(g, box(w, 0.014, deck), top, 0, h - 0.007, z);
    // Pleated skirt all round, gold edge above it
    const inside = G();
    skirt(inside, fabric(color2, 0.6), w - 0.1, deck - 0.1, 0.01, h - 0.05, { r: 0.03, flare: 0.012, depth: 0.016, pleat: 0.13 });
    inside.position.z = z;
    g.add(inside);
    sides(s => { add(g, box(w + 0.01, 0.035, 0.016), gold, 0, h - 0.03, z + s * deck / 2); add(g, box(0.016, 0.035, deck), gold, s * w / 2, h - 0.03, z); });
    const sw = Math.min(w * 0.42, 2.4);
    steps(g, solid(0xf4ede0, 0.5), top, sw, z + deck / 2, h, run, n);
    return g;
  }

  // Two levels: a lower one all round, the upper one at the back
  function tiered(color, [w, d, h], { color2 }) {
    const g = G(), low = h * 0.5, top = solid(color, 0.14, 0.1), face = solid(color2, 0.35, 0.1), gold = gilt(), led = glow(0xffd9a0, 1.5), n = stepsFor(low), run = Math.min(0.28, d * 0.12 / n), deck = d - n * run, z = -n * run / 2, up = deck * 0.6, zu = z - deck / 2 + up / 2, wu = w * 0.72;
    [[w, deck, 0, low, z], [wu, up, low, h, zu]].forEach(([a, b, y0, y1, at]) => {
      add(g, box(a - 0.06, y1 - y0 - 0.04, b - 0.06), face, 0, (y0 + y1 - 0.04) / 2, at);
      add(g, rbox(a, 0.04, b, 0.012), top, 0, y1 - 0.02, at);
      add(g, box(a - 0.05, 0.02, b - 0.05), led, 0, y1 - 0.05, at);
      add(g, box(a - 0.04, 0.025, b - 0.04), gold, 0, y0 + 0.0125, at);
    });
    steps(g, face, top, Math.min(2.2, w * 0.4), z + deck / 2, low, run, n);
    // One step up to the upper level
    const uw = Math.min(1.8, w * 0.3), uz = zu + up / 2 + 0.15;
    add(g, box(uw, low / 2, 0.3), face, 0, low * 1.25, uz);
    add(g, box(uw, 0.014, 0.31), top, 0, low * 1.5 + 0.007, uz);
    return g;
  }

  function roundStage(color, [w, d, h], { color2 }) {
    const g = G(), top = solid(color, 0.14, 0.08), face = solid(color2, 0.35, 0.1), gold = gilt(), led = glow(0xffd9a0, 1.5);
    [[1, 0, h * 0.5], [0.78, h * 0.5, h]].forEach(([r, y0, y1]) => {
      const part = (pts, m) => add(g, lathe(pts, 72).scale(w / 2, 1, d / 2), m, 0, y0, 0), t = y1 - y0, thin = 0.035;
      part([[r * 0.975, 0], [r * 0.975, t - thin - 0.016]], face);
      part([[r * 0.982, t - thin - 0.02], [r * 0.982, t - thin]], led);
      part([[r * 0.985, t - thin], [r, t - thin], [r, t - 0.006], [r * 0.995, t], [0, t]], top);
      part([[r * 0.976, 0], [r * 0.99, 0], [r * 0.99, 0.022], [r * 0.976, 0.026]], gold);
    });
    add(g, new THREE.TorusGeometry(0.55, 0.008, 6, 64).rotateX(Math.PI / 2).scale(w / 2, 1, d / 2), gold, 0, h + 0.001, 0);
    return g;
  }

  function ramp(color, [w, d, h], { color2 }) {
    const g = G(), top = solid(color, 0.12, 0.08), face = solid(color2, 0.4, 0.1), led = glow(0xfff0d0, 1.7), n = Math.max(2, Math.round(d / 1.2));
    add(g, box(w - 0.06, h - 0.04, d - 0.06), face, 0, (h - 0.04) / 2, 0);
    add(g, rbox(w, 0.04, d, 0.01), top, 0, h - 0.02, 0);
    sides(s => { add(g, box(0.03, 0.012, d - 0.12), led, s * (w / 2 - 0.09), h + 0.002, 0); add(g, box(0.012, 0.02, d - 0.1), led, s * (w / 2 - 0.026), 0.03, 0); });
    add(g, box(w - 0.15, 0.012, 0.03), led, 0, h + 0.002, d / 2 - 0.09);
    for (let i = 1; i < n; i++) add(g, box(w - 0.24, 0.002, 0.008), solid(0x8a8a8a, 0.5), 0, h + 0.001, -d / 2 + d * i / n);
    return g;
  }

  function danceFloor(color, [w, d, h], { color2 }) {
    const g = G(), nx = Math.max(2, Math.round(w / 0.6)), nz = Math.max(2, Math.round(d / 0.6)), a = solid(color, 0.07, 0.08), b = solid(color2, 0.07, 0.08), edge = metal(0xc3c8cc, 0.28), led = glow(0xffe2b0, 1.3), W = w - 0.16, D = d - 0.16, y = h - 0.006;
    add(g, box(W, y, D), led, 0, y / 2, 0);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) add(g, box(W / nx - 0.01, 0.006, D / nz - 0.01), (i + k) % 2 ? b : a, -W / 2 + W * (i + 0.5) / nx, h - 0.003, -D / 2 + D * (k + 0.5) / nz);
    // Sloping metal edge
    const slope = new THREE.Shape();
    slope.moveTo(0, 0); slope.lineTo(0.08, 0); slope.lineTo(0, h); slope.lineTo(0, 0);
    [[0, d / 2 - 0.08, w - 0.08, 0], [0, -d / 2 + 0.08, w - 0.08, Math.PI], [w / 2 - 0.08, 0, d - 0.08, Math.PI / 2], [-w / 2 + 0.08, 0, d - 0.08, -Math.PI / 2]].forEach(([x, z, len, ry]) => {
      const e = G();
      e.position.set(x, 0, z);
      e.rotation.y = ry;
      add(e, new THREE.ExtrudeGeometry(slope, { depth: len, bevelEnabled: false }), edge, len / 2, 0, 0, 0, -Math.PI / 2);
      g.add(e);
    });
    return g;
  }

  // ------------------------------------------------------- screens and lights
  function ledWall(color, [w, d, h]) {
    const g = G(), foot = 0.35, dark = solid(0x15171b, 0.5, 0.3), m = black(), sh = h - foot, nx = Math.max(2, Math.round(w / 0.5)), ny = Math.max(2, Math.round(sh / 0.5)), z = d / 2 - 0.05;
    add(g, box(w, sh, 0.07), dark, 0, foot + sh / 2, z - 0.045);
    const face = new THREE.PlaneGeometry(w - 0.012, sh - 0.012), uv = face.attributes.uv, wide = w / sh / (16 / 9), art = new THREE.MeshBasicMaterial({ map: screenArt(), toneMapped: false });
    for (let i = 0; i < uv.count; i++) { if (wide > 1) uv.setY(i, 0.5 + (uv.getY(i) - 0.5) / wide); else uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * wide); }
    add(g, face, art, 0, foot + sh / 2, z - 0.009);
    // Joints between the half metre cabinets
    const seam = new THREE.MeshBasicMaterial({ color: 0x140a24 });
    for (let i = 1; i < nx; i++) add(g, box(0.003, sh, 0.001), seam, -w / 2 + w * i / nx, foot + sh / 2, z - 0.008);
    for (let i = 1; i < ny; i++) add(g, box(w, 0.003, 0.001), seam, 0, foot + sh * i / ny, z - 0.008);
    // Black base in front, ladders and weights behind
    add(g, box(w, foot, 0.1), dark, 0, foot / 2, z);
    add(g, box(w, 0.02, 0.012), metal(color, 0.3), 0, foot - 0.015, d / 2 + 0.002);
    const n = Math.max(2, Math.round(w / 1.4) + 1), back = -d / 2 + 0.03;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.2 + (w - 0.4) * i / (n - 1), tall = foot + sh * 0.94;
      [z - 0.1, z - 0.32].forEach(q => add(g, cyl(0.022, 0.022, tall, 8), m, x, tall / 2, q));
      for (let y = 0.3; y < tall; y += 0.4) add(g, rod([x, y, z - 0.1], [x, y, z - 0.32], 0.011, 5), m);
      add(g, rod([x, tall * 0.7, z - 0.32], [x, 0.04, back], 0.018, 6), m);
      add(g, box(0.05, 0.04, z - back), m, x, 0.02, (z + back) / 2);
      add(g, rbox(0.3, 0.13, 0.22, 0.012), dark, x, 0.105, back + 0.12);
    }
    return g;
  }

  // Goal post truss with washes and moving heads
  function trussGate(color, [w, d, h], { option, color2 }) {
    const g = G(), alu = metal(color, 0.32), m = solid(0x17191d, 0.45, 0.3), lens = glow(color2, 2.2), s = 0.29, y = h - s / 2, x = w / 2 - s / 2 - 0.12, lamps = [];
    sides(q => {
      truss(g, alu, q * x, 0.04, q * x, h - s, 0, s);
      add(g, rbox(s, s, s, 0.02), alu, q * x, y, 0);
      add(g, rbox(s + 0.24, 0.035, d, 0.012), solid(0x24262b, 0.5, 0.4), q * x, 0.0175, 0);
      sides(z => add(g, rbox(0.36, 0.1, 0.16, 0.012), solid(0x24262b, 0.5, 0.4), q * x, 0.085, z * (d / 2 - 0.1)));
    });
    truss(g, alu, -x + s / 2, y, x - s / 2, y, 0, s);
    const n = Math.max(4, Math.round(w / 0.85));
    for (let i = 0; i < n; i++) {
      const px = -x + 0.4 + (x * 2 - 0.8) * i / (n - 1);
      if (i % 2) lamps.push(head(g, m, lens, px, h - s - 0.005, 0, false, Math.PI - 0.55, 0.35 * Math.sign(-px) * Math.min(1, Math.abs(px)), 0.9));
      else {
        // Par can on a hook
        const p = G();
        p.position.set(px, h - s - 0.14, 0.05);
        p.rotation.x = -0.55;
        add(p, lathe([[0, 0.13], [0.06, 0.12], [0.085, 0.05], [0.09, -0.1], [0.075, -0.1]], 18), m);
        add(p, cyl(0.076, 0.076, 0.006, 18), lens, 0, -0.085, 0);
        g.add(p);
        add(g, box(0.03, 0.12, 0.03), m, px, h - s - 0.05, 0);
      }
    }
    if (option !== 'off') shine(g, lamps, color2, Math.min(3.4, h * 0.85), 0.42);
    return g;
  }

  function movingHead(color, [w, d, h], { color2, option }) {
    const g = G(), k = w / 0.3, m = solid(color, 0.4, 0.25), lamp = head(g, m, glow(color2, 2.4), 0, 0, 0, true, 0.32, 0, k);
    add(g, box(0.1 * k, 0.035 * k, 0.003), glow(0x4a86c8, 0.8), 0, 0.055 * k, 0.121 * k);
    if (option !== 'off') shine(g, [lamp], color2, 3.4, 0.42);
    return g;
  }

  // ------------------------------------------------------------------- sound
  const boxes = () => ({ body: solid(0x1b1d21, 0.7, 0.05), mesh: solid(0x0d0e10, 0.85), rim: metal(0x3a3e44, 0.4), cone: solid(0x2a2d32, 0.6) });
  function cabinetSpeaker(g, { body, mesh, rim, cone }, w, h, d, cones) {
    add(g, rbox(w, h, d, 0.018, 2), body, 0, h / 2, 0);
    add(g, rbox(w - 0.04, h - 0.04, 0.012, 0.005), mesh, 0, h / 2, d / 2 + 0.002);
    cones.forEach(([y, r]) => {
      add(g, new THREE.TorusGeometry(r, r * 0.07, 6, 32), rim, 0, y, d / 2 + 0.009);
      add(g, lathe([[r * 0.95, 0], [r * 0.4, -0.004 - r * 0.02], [r * 0.32, 0.004], [0, r * 0.12]], 28), cone, 0, y, d / 2 + 0.012, Math.PI / 2);
    });
  }
  function speaker(color, [w, d, h]) {
    const g = G(), m = black(), top = G(), bh = 0.66, y = h - bh;
    cabinetSpeaker(top, boxes(), 0.38, bh, 0.36, [[0.22, 0.145]]);
    add(top, rbox(0.24, 0.13, 0.012, 0.03, 2), solid(0x2a2d32, 0.5), 0, 0.5, 0.186);
    add(top, rbox(0.12, 0.05, 0.014, 0.02, 2), solid(0x08090a, 0.8), 0, 0.5, 0.19);
    top.position.y = y;
    g.add(top);
    add(g, cyl(0.018, 0.018, y - 0.5, 12), m, 0, (y + 0.5) / 2, 0);
    add(g, cyl(0.024, 0.024, 0.62, 12), m, 0, 0.55, 0);
    [0.86, 0.5, 0.24].forEach(at => add(g, cyl(0.034, 0.034, 0.05, 12), solid(0x24262b, 0.5), 0, at, 0));
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 6, c = Math.cos(a), s = Math.sin(a), rx = w / 1.75, rz = d / 1.52; add(g, rod([c * 0.03, 0.5, s * 0.03], [c * rx, 0.015, s * rz], 0.011, 7), m); add(g, rod([c * 0.03, 0.24, s * 0.03], [c * rx * 0.55, 0.23, s * rz * 0.55], 0.008, 6), m); add(g, ball(0.018, 8, 6), solid(0x101114, 0.8), c * rx, 0.018, s * rz); }
    return g;
  }
  // Two bass boxes with a curved line of four tops
  function stack(color, [w, d, h]) {
    const g = G(), m = boxes(), bass = Math.min(0.58, h * 0.27);
    [0, 1].forEach(i => { const b = G(); cabinetSpeaker(b, m, w, bass - 0.01, d - 0.02, [[bass / 2, bass * 0.4]]); b.position.y = i * bass; g.add(b); });
    const y0 = bass * 2 + 0.03, each = (h - y0) / 4;
    add(g, box(w * 0.7, 0.03, d * 0.6), black(), 0, bass * 2 + 0.012, 0);
    for (let i = 0; i < 4; i++) {
      const b = G();
      add(b, rbox(w * 0.92, each - 0.014, d * 0.62, 0.014, 2), m.body, 0, each / 2, 0);
      add(b, rbox(w * 0.86, each - 0.05, 0.012, 0.004), m.mesh, 0, each / 2, d * 0.31);
      sides(s => { add(b, new THREE.TorusGeometry(each * 0.33, 0.007, 6, 24), m.rim, s * w * 0.27, each / 2, d * 0.31 + 0.008); add(b, rbox(0.03, each - 0.03, d * 0.4, 0.006), m.rim, s * w * 0.468, each / 2, 0); });
      add(b, box(w * 0.14, each * 0.62, 0.012), m.cone, 0, each / 2, d * 0.31 + 0.003);
      b.position.set(0, y0 + i * each, -0.06 + 0.012 * i * i);
      b.rotation.x = 0.1 - i * 0.055;
      g.add(b);
    }
    return g;
  }

  function dj(color, [w, d, h], { color2 }) {
    const g = G(), body = solid(color, 0.3, 0.1), led = glow(color2, 1.7), y = h - 0.14, dark = solid(0x15171b, 0.35, 0.3), steel = metal(0xb9bec3, 0.28), fx = w / 2 - 0.1;
    add(g, rbox(w, 0.035, d - 0.06, 0.008), dark, 0, y, -0.03);
    // Folded front of light and dark facets
    const n = 5, fw = w / n;
    for (let i = 0; i < n; i++) sides(s => { const x = -w / 2 + fw * (i + 0.5) + s * fw / 4; add(g, box(fw / 2 / Math.cos(0.42), y - 0.06, 0.02), body, x, y / 2 + 0.01, d / 2 - 0.09, 0, s * 0.42); });
    for (let i = 0; i <= n; i++) add(g, box(0.012, y - 0.08, 0.012), led, -w / 2 + fw * i + (i ? (i === n ? -0.012 : 0) : 0.012), y / 2 + 0.01, d / 2 - 0.135 + 0.012);
    for (let i = 0; i < n; i++) add(g, box(0.012, y - 0.08, 0.012), led, -w / 2 + fw * (i + 0.5), y / 2 + 0.01, d / 2 - 0.032);
    [0.02, y - 0.03].forEach(at => add(g, box(w, 0.035, 0.16), dark, 0, at, d / 2 - 0.08));
    sides(s => add(g, box(0.03, y, d - 0.16), body, s * (w / 2 - 0.02), y / 2, -0.05));
    // Two decks and a mixer, all facing the DJ at -Z
    const t = y + 0.018;
    sides(s => {
      const x = s * Math.min(0.42, fx * 0.55);
      add(g, rbox(0.33, 0.06, 0.4, 0.01), dark, x, t + 0.03, -0.04);
      add(g, cyl(0.125, 0.13, 0.022, 36), steel, x, t + 0.07, -0.06);
      add(g, cyl(0.075, 0.075, 0.004, 28), glow(color2, 0.8), x, t + 0.083, -0.06);
      add(g, box(0.16, 0.004, 0.06), glow(0x9fc7e8, 0.7), x, t + 0.062, 0.12);
      [0, 1, 2].forEach(i => add(g, cyl(0.014, 0.014, 0.01, 12), led, x - 0.13, t + 0.064, -0.18 + i * 0.045));
    });
    add(g, rbox(0.26, 0.07, 0.4, 0.01), dark, 0, t + 0.035, -0.04);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) add(g, cyl(0.009, 0.011, 0.016, 10), steel, -0.09 + i * 0.06, t + 0.078, 0.1 - k * 0.055);
    for (let i = 0; i < 4; i++) add(g, box(0.02, 0.014, 0.012), steel, -0.09 + i * 0.06, t + 0.076, -0.16 + (i % 2) * 0.03);
    // Laptop
    const lx = -Math.min(0.78, fx - 0.16);
    add(g, rbox(0.33, 0.016, 0.23, 0.005), steel, lx, t + 0.008, -0.06);
    add(g, rbox(0.33, 0.21, 0.01, 0.004), steel, lx, t + 0.11, 0.08, 0.25);
    add(g, new THREE.PlaneGeometry(0.31, 0.19), glow(0x5f86a8, 0.7), lx, t + 0.11, 0.073, 0.25, Math.PI);
    return g;
  }

  // ----------------------------------------------------------------- mandaps
  // Fire pit and low seats that every mandap has
  function ritual(g, s = 1, color = 0xb3202e) {
    const brick = solid(0xa5512f, 0.85), copper = metal(0xb06a3b, 0.32), c = fabric(color, 0.6, 'velvet'), gold = gilt();
    [[0.62, 0], [0.5, 1], [0.38, 2]].forEach(([w, i]) => add(g, rbox(w * s, 0.07, w * s, 0.008), i === 1 ? solid(0xe9dcc3, 0.7) : brick, 0, 0.035 + i * 0.07, 0.12));
    add(g, box(0.28 * s, 0.03, 0.28 * s), copper, 0, 0.222, 0.12);
    [0.3, -0.5, 1.2].forEach((a, i) => add(g, rod([-Math.cos(a) * 0.1, 0.24 + i * 0.014, 0.12 - Math.sin(a) * 0.1], [Math.cos(a) * 0.1, 0.24 + i * 0.014, 0.12 + Math.sin(a) * 0.1], 0.014, 6), wood(0x5b3a26)));
    [[0, 0, 0.2], [0.045, 0.02, 0.14], [-0.04, -0.02, 0.15]].forEach(([x, z, h]) => add(g, lathe([[0.004, 0], [0.035, h * 0.25], [0.02, h * 0.6], [0, h]], 8), glow(0xff8a2a, 1.6), x, 0.24, 0.12 + z));
    // Two seats at the back, one on each side
    [[-0.34, -0.72, 0], [0.34, -0.72, 0], [-0.95, 0.12, Math.PI / 2], [0.95, 0.12, -Math.PI / 2]].forEach(([x, z, ry]) => {
      const t = G();
      t.position.set(x * s, 0, z * s);
      t.rotation.y = ry;
      add(t, rbox(0.5, 0.05, 0.44, 0.012), gold, 0, 0.21, 0);
      add(t, rbox(0.48, 0.1, 0.42, 0.04), c, 0, 0.28, 0);
      corners((q, r) => add(t, lathe([[0, 0], [0.018, 0], [0.026, 0.04], [0.014, 0.08], [0.028, 0.19]], 7), gold, q * 0.2, 0, r * 0.17));
      g.add(t);
    });
  }

  // Carved pillars, cloth roof and tied curtains, marigold strings
  function mandapClassic(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(0x7a4a2b, 0.4), gold = gilt(), c = fabric(color, 0.65), kit = garden(color2, 0xfff3d0, 31, 'marigold'), x = w / 2 - 0.2, z = d / 2 - 0.2, H = h * 0.8, bloom = fabric(color2, 0.8, null);
    corners((q, r) => {
      add(g, turned(H, 0.085), m, q * x, 0, r * z);
      [0.2, 0.85].forEach(y => add(g, new THREE.TorusGeometry(0.115, 0.014, 5, 14), gold, q * x, H * y + 0.02, r * z, Math.PI / 2));
      posy(g, kit, q * x, H + 0.03, r * z, 0.17, 14, 0.08);
      pleated(g, c, q * (x - 0.13), 0.02, H - 0.1, r * z + r * 0.02, 0.5, { pleats: 5, depth: 0.03, tie: 0.42, dir: q, squeeze: 0.62 });
    });
    sides(s => { add(g, rbox(x * 2, 0.11, 0.09, 0.012), m, 0, H - 0.05, s * z); add(g, rbox(0.09, 0.11, z * 2, 0.012), m, s * x, H - 0.05, 0); add(g, box(x * 2, 0.02, 0.1), gold, 0, H - 0.1, s * z); add(g, box(0.1, 0.02, z * 2), gold, s * x, H - 0.1, 0); });
    // Tent roof rising to a finial, its sides hanging in soft folds
    add(g, sheet(64, 6, (u, v) => {
      const way = round(x * 2 + 0.1, z * 2 + 0.1, 0.05), [px, pz] = way(u), k = 1 - v, fold = 0.018 * Math.sin(u * Math.PI * 2 * 32) * k;
      return [px * k * (1 + fold), H + 0.01 + (h - H - 0.12) * Math.pow(v, 1.5), pz * k * (1 + fold)];
    }), c);
    add(g, lathe([[0, 0], [0.05, 0], [0.075, 0.04], [0.03, 0.09], [0.045, 0.12], [0, 0.22]], 14), gold, 0, h - 0.22, 0);
    sides(s => { swag(g, c, [-x, H - 0.1, s * (z + 0.05)], [0, H - 0.1, s * (z + 0.05)], 0.26, 0.3); swag(g, c, [0, H - 0.1, s * (z + 0.05)], [x, H - 0.1, s * (z + 0.05)], 0.26, 0.3); swag(g, c, [s * (x + 0.05), H - 0.1, -z], [s * (x + 0.05), H - 0.1, z], 0.26, 0.3); });
    const n = Math.round(x * 2 / 0.3);
    for (let i = 1; i < n; i++) string(g, bloom, -x + x * 2 * i / n, H - 0.42 - 0.2 * Math.abs(i / n - 0.5) * 2, H - 0.1, z + 0.12, 0.026);
    ritual(g, Math.min(1, w / 2.9), color);
    return g;
  }

  // Open square of flowers without a roof cloth
  function mandapFloral(color, [w, d, h], { color2 }) {
    const g = G(), gold = gilt(), c = fabric(color, 0.7), kit = garden(color2, 0xffffff, 53), x = w / 2 - 0.16, z = d / 2 - 0.16, H = h - 0.16;
    corners((q, r) => {
      sides(s => add(g, cyl(0.022, 0.022, H, 10), gold, q * x + s * 0.045, H / 2, r * z + s * 0.045));
      add(g, rbox(0.3, 0.05, 0.3, 0.012), gold, q * x, 0.025, r * z);
      const n = 8;
      for (let i = 0; i < n; i++) { const a = i * 2.4, y = 0.1 + 0.55 * i / n; flower(g, kit, q * x + Math.cos(a) * 0.12, y, r * z + Math.sin(a) * 0.12, 0.12 - 0.04 * i / n, 0.03, [Math.cos(a), 0.3, Math.sin(a)]); }
      for (let i = 0; i < 7; i++) { const a = i * 2.4, y = H * 0.72 + H * 0.26 * i / 7; flower(g, kit, q * x + Math.cos(a) * 0.09, y, r * z + Math.sin(a) * 0.09, 0.09 + 0.03 * i / 7, 0.03, [Math.cos(a), 0, Math.sin(a)]); }
      pleated(g, c, q * (x - 0.1), 0.02, H, r * z, 0.42, { pleats: 5, depth: 0.028, tie: 0.45, dir: q, squeeze: 0.6 });
    });
    const line = (ax, az, bx, bz, n, size) => { for (let i = 0; i <= n; i++) { const t = i / n; flower(g, kit, ax + (bx - ax) * t, H + 0.03, az + (bz - az) * t, size * (1 + 0.25 * Math.cos(t * Math.PI * 2)), size * 0.5, i % 3 ? [ax + bx, 0.6, az + bz] : [0, 1, 0]); } };
    sides(s => { add(g, rod([-x, H, s * z], [x, H, s * z], 0.028, 8), gold); add(g, rod([s * x, H, -z], [s * x, H, z], 0.028, 8), gold); });
    line(-x, z, x, z, 21, 0.135);
    line(-x, -z, x, -z, 13, 0.125);
    sides(s => line(s * x, -z, s * x, z, 11, 0.125));
    // Sheer bands across the top
    for (let i = 0; i < 3; i++) swag(g, c, [-x + 0.05, H - 0.02, -z + z * 2 * (i + 0.5) / 3], [x - 0.05, H - 0.02, -z + z * 2 * (i + 0.5) / 3], 0.2, 0.5);
    ritual(g, Math.min(1, w / 2.9), color2);
    return g;
  }

  // Golden dome on eight pillars
  function mandapRoyal(color, [w, d, h], { color2 }) {
    const g = G(), gold = gilt(), ivory = solid(0xf8f1e2, 0.4), c = fabric(color, 0.6), kit = garden(color2, 0xfff1f3, 71), x = w / 2 - 0.22, z = d / 2 - 0.22, H = h * 0.68, top = h - H - 0.12;
    const posts = [...[-1, 1].flatMap(q => [-1, 1].map(r => [q * x, r * z])), ...[-1, 1].flatMap(r => [[-x * 0.5, r * z], [x * 0.5, r * z]]).filter(p => p[1] < 0)];
    posts.forEach(([px, pz]) => { add(g, turned(H, 0.09), gold, px, 0, pz); for (let i = 0; i < 6; i++) { const a = i * 1.7; flower(g, kit, px + Math.cos(a) * 0.07, H * 0.36 + i * H * 0.06, pz + Math.sin(a) * 0.07, 0.075, 0.01, [Math.cos(a), 0.1, Math.sin(a)]); } });
    [[0, 0.13, 0.36], [0.13, 0.05, 0.46]].forEach(([y, t, wide], i) => sides(s => { add(g, rbox(x * 2 + wide, t, wide * 0.8, 0.012), i ? gold : ivory, 0, H + y + t / 2, s * z); add(g, rbox(wide * 0.8, t, z * 2 + wide * 0.4, 0.012), i ? gold : ivory, s * x, H + y + t / 2, 0); }));
    // Dome with ribs, on the beams
    const y0 = H + 0.17, prof = [[1.0, 0], [1.03, 0.14], [0.94, 0.4], [0.7, 0.66], [0.4, 0.84], [0.16, 0.95], [0.05, 1]], rx = x + 0.12, rz = z + 0.12, dh = top * 0.86;
    const dome = new THREE.MeshStandardMaterial({ color: 0xf8f1e2, roughness: 0.42, side: THREE.DoubleSide });
    add(g, lathe(prof.map(([r, y]) => [r, y * dh]), 40).scale(rx, 1, rz), dome, 0, y0, 0);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(g, tube(prof.map(([r, y]) => [Math.cos(a) * r * rx * 1.005, y0 + y * dh, Math.sin(a) * r * rz * 1.005]), 0.016, 12, 4), gold); }
    add(g, lathe([[1.0, -0.03], [1.06, -0.03], [1.06, 0.03], [1.0, 0.03]], 48).scale(rx, 1, rz), gold, 0, y0 + 0.02, 0);
    add(g, lathe([[0.07, 0], [0.11, 0.06], [0.04, 0.12], [0.07, 0.17], [0.015, 0.23], [0, 0.34]], 14), gold, 0, h - 0.34, 0);
    sides(s => { for (let i = 0; i < 3; i++) swag(g, c, [-x + x * 2 * i / 3, H, s * z + s * 0.12], [-x + x * 2 * (i + 1) / 3, H, s * z + s * 0.12], 0.24, 0.3); sides(q => swag(g, c, [s * (x + 0.12), H, q < 0 ? -z : 0], [s * (x + 0.12), H, q < 0 ? 0 : z], 0.24, 0.3)); });
    corners((q, r) => { posy(g, kit, q * x, H + 0.02, r * (z + 0.1), 0.21, 10, 0.11); pleated(g, c, q * (x - 0.14), 0.02, H - 0.02, r * z, 0.42, { pleats: 5, depth: 0.028, tie: 0.4, dir: q, squeeze: 0.62 }); });
    ritual(g, Math.min(1, w / 3.1), color);
    return g;
  }

  // Slim frame of square bar with one hanging ring, for modern weddings
  function mandapModern(color, [w, d, h], { color2 }) {
    const g = G(), m = metal(0xb9a27c, 0.28), c = fabric(color, 0.7), kit = garden(color2, 0xffffff, 91), x = w / 2 - 0.04, z = d / 2 - 0.04, H = h - 0.04, t = 0.055;
    corners((q, r) => add(g, box(t, H, t), m, q * x, H / 2, r * z));
    [0.03, H].forEach(y => sides(s => { if (y > 1 || s < 0) add(g, box(w - 0.02, t, t), m, 0, y, s * z); add(g, box(t, t, d - 0.02), m, s * x, y, 0); }));
    // Slats at the back, bare on one side
    const n = Math.round(w / 0.17);
    for (let i = 1; i < n * 0.38; i++) add(g, box(0.03, H - 0.05, 0.03), m, -x + i * 0.17, H / 2, -z);
    pleated(g, c, x - w * 0.2, 0.03, H - 0.03, -z + 0.06, w * 0.38, { pleats: 11, depth: 0.03 });
    for (let i = 0; i < 4; i++) swag(g, c, [-x + 0.03, H, -z + z * 2 * (i + 0.5) / 4], [x - 0.03, H, -z + z * 2 * (i + 0.5) / 4], 0.24, 0.4);
    // Flowers from one corner, thinning along the beams
    for (let i = 0; i < 46; i++) { const u = Math.pow(i / 46, 1.5); flower(g, kit, -x + u * w * 0.8, H + 0.03, z, 0.16 - 0.07 * u, 0.12 - 0.08 * u, [0, 0.4, 1]); }
    for (let i = 0; i < 34; i++) { const u = Math.pow(i / 34, 1.4), a = i * 2.4; flower(g, kit, -x + Math.cos(a) * 0.09, H - u * H * 0.75, z + Math.sin(a) * 0.09, 0.15 - 0.06 * u, 0.09 - 0.05 * u, [Math.cos(a), 0.1, Math.sin(a) + 0.4]); }
    for (let i = 0; i < 24; i++) { const u = Math.pow(i / 24, 1.3); flower(g, kit, x - u * w * 0.16, 0.1 + u * 0.5 * Math.abs(Math.sin(i)), z - 0.05, 0.14 - 0.05 * u, 0.09, [0, 0.6, 1]); }
    ritual(g, Math.min(1, w / 2.9), color2);
    return g;
  }

  // --------------------------------------------------------------- backdrops
  const pipe = (g, m, w, h, z) => { sides(s => { add(g, cyl(0.022, 0.022, h, 10), m, s * (w / 2 - 0.05), h / 2, z); add(g, rbox(0.3, 0.02, 0.4, 0.006), m, s * (w / 2 - 0.15), 0.01, 0); }); add(g, rod([-w / 2 + 0.03, h - 0.022, z], [w / 2 - 0.03, h - 0.022, z], 0.02, 8), m); };

  function backdropDrape(color, [w, d, h], { color2 }) {
    const g = G(), m = black(), c = fabric(color, 0.75), s2 = fabric(color2, 0.55, 'velvet'), n = Math.max(2, Math.round(w / 1.2)), z = -d / 2 + 0.1, gold = gilt();
    pipe(g, m, w, h, z);
    pleated(g, c, 0, 0.01, h - 0.03, z + 0.04, w - 0.12, { pleats: Math.round(w / 0.15), depth: 0.032 });
    sides(s => {
      pleated(g, s2, s * (w / 2 - w * 0.1), 0.01, h - 0.02, z + 0.13, w * 0.2, { pleats: 8, depth: 0.04, tie: 0.42, dir: s, squeeze: 0.66 });
      add(g, new THREE.TorusGeometry(1, 0.16, 7, 24), gold, s * (w / 2 - w * 0.1 + w * 0.064), h * 0.42, z + 0.13, Math.PI / 2).scale.set(w * 0.045, 0.085, 0.12);
    });
    for (let i = 0; i < n; i++) swag(g, s2, [-w / 2 + 0.04 + (w - 0.08) * i / n, h - 0.01, z + 0.2], [-w / 2 + 0.04 + (w - 0.08) * (i + 1) / n, h - 0.01, z + 0.2], 0.34, 0.34);
    for (let i = 0; i <= n; i++) add(g, lathe([[0, -0.3], [0.05, -0.28], [0.028, -0.1], [0.045, -0.05], [0, 0]], 10), gold, -w / 2 + 0.04 + (w - 0.08) * i / n, h - 0.02, z + 0.25);
    return g;
  }

  function flowerWall(color, [w, d, h], { color2 }) {
    const g = G(), kit = garden(color, color2, 37), z = -d / 2 + 0.16, W = w - 0.16, H = h - 0.12, n = Math.min(230, Math.round(W * H * 31)), size = Math.sqrt(W * H / n) * 0.82;
    pipe(g, black(), w - 0.1, H, z - 0.06);
    add(g, sheet(24, 18, (u, v) => [(u - 0.5) * W, 0.03 + v * H, z + 0.03 * Math.sin(u * 47) * Math.cos(v * 39)]), kit.green);
    add(g, box(W, H, 0.03), kit.green, 0, 0.03 + H / 2, z - 0.035);
    // Even places by the golden ratio, so there are no bare patches
    for (let i = 0; i < n; i++) flower(g, kit, ((i * 0.618034) % 1 - 0.5) * W, size * 1.3 + (i + 0.5) / n * (H + 0.02 - size * 1.3), z + 0.05, size * (0.85 + 0.4 * ((i * 0.37) % 1)), size * 0.18, [0, 0.1, 1]);
    return g;
  }

  function balloons(color, [w, d, h], { color2 }) {
    const g = G(), rnd = K.seeded(19), mats = [color, color2, 0xfaf6ef].map(c => solid(c, 0.16, 0.02)).concat(metal(GOLD, 0.2)), one = lathe([[0, -1.12], [0.12, -1.13], [0.05, -1.02], [0.42, -0.86], [0.8, -0.5], [0.98, 0], [0.86, 0.48], [0.5, 0.86], [0, 1]], 11), R = w / 2 - 0.26, spring = Math.max(0.3, h - 0.26 - R);
    const panel = new THREE.Shape(), r = R - 0.12;
    panel.moveTo(-r, 0); panel.lineTo(r, 0); panel.lineTo(r, spring);
    for (let i = 1; i <= 30; i++) { const a = i / 30 * Math.PI; panel.lineTo(Math.cos(a) * r, spring + Math.sin(a) * r); }
    add(g, new THREE.ExtrudeGeometry(panel, { depth: 0.04, bevelEnabled: false }), solid(0xf5efe4, 0.55), 0, 0, -d / 2 + 0.06);
    sides(s => add(g, box(0.05, 0.03, d - 0.1), black(), s * r * 0.8, 0.015, -0.02));
    // Along the arch: full at the left foot, thinner towards the right
    const len = spring * 2 + Math.PI * R, n = Math.min(105, Math.round(len * 14));
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n * len * 0.9, thick = 1.15 - 0.5 * i / n, a = (s - spring) / R, [x, y] = s < spring ? [-R, s] : a < Math.PI ? [-Math.cos(a) * R, spring + Math.sin(a) * R] : [R, spring - (s - spring - Math.PI * R)];
      const small = rnd() < 0.3, k = (small ? 0.06 + rnd() * 0.03 : 0.11 + rnd() * 0.055) * thick, t = i * 2.4, out = small ? 0.19 * thick : 0.1 * thick;
      add(g, one, mats[rnd() < 0.42 ? 0 : rnd() < 0.55 ? 1 : rnd() < 0.7 ? 2 : 3], x + Math.cos(t) * out, Math.max(k, y + (rnd() - 0.5) * 0.08), Math.sin(t) * out * 0.8 + 0.02, rnd() * 2 - 1, rnd() * 6, rnd() * 2 - 1).scale.setScalar(k);
    }
    return g;
  }

  // Three arched boards of different height, with stands for flowers
  function panels(color, [w, d, h], { color2 }) {
    const g = G(), gold = gilt(), kit = garden(0xffffff, color, 47);
    [[-0.29, 0.8, 0.36, color2, 0.02], [0.29, 0.68, 0.36, color2, 0.02], [0, 1, 0.46, color, 0.1]].forEach(([x, k, wide, c, z], i) => {
      const s = (sw, sh) => { const p = new THREE.Shape(), r = sw / 2, y = Math.max(0.1, sh - r); p.moveTo(-r, 0); p.lineTo(r, 0); p.lineTo(r, y); for (let j = 1; j <= 28; j++) { const a = j / 28 * Math.PI; p.lineTo(Math.cos(a) * r, y + Math.sin(a) * r); } return p; }, at = -d / 2 + 0.06 + z, pw = w * wide, ph = h * k;
      add(g, new THREE.ExtrudeGeometry(s(pw, ph), { depth: 0.045, bevelEnabled: false }), gold, x * w, 0, at);
      add(g, new THREE.ExtrudeGeometry(s(pw - 0.05, ph - 0.025), { depth: 0.012, bevelEnabled: false }), solid(c, 0.6), x * w, 0, at + 0.045);
      // Raised ribs on the side boards, an inner line on the middle one
      const r = pw / 2, y = ph - r, n = 9;
      if (i < 2) for (let j = 1; j < n; j++) { const px = (j / n - 0.5) * pw, tall = y + Math.sqrt(Math.max(0, r * r - px * px)) - 0.05; add(g, cyl(0.014, 0.014, tall, 6), solid(c, 0.6), x * w + px, tall / 2, at + 0.058); }
      else { const line = []; for (let j = 0; j <= 20; j++) { const a = j / 20 * Math.PI, q = r - 0.16; line.push([Math.cos(a) * q, y + Math.sin(a) * q, at + 0.06]); } add(g, tube([[r - 0.16, 0.05, at + 0.06], ...line, [-r + 0.16, 0.05, at + 0.06]], 0.008, 60, 5), gold); }
    });
    [[-0.37, 0.62, 0.14], [0.35, 0.44, 0.15], [0.235, 0.24, 0.12]].forEach(([x, y, r], i) => { add(g, cyl(r, r, y, 28), solid(0xfaf6ef, 0.45), x * w, y / 2, d / 2 - 0.2 + (i === 2 ? 0.04 : 0)); if (i < 2) posy(g, kit, x * w, y + r * 0.95, d / 2 - 0.2, r * 1.2, 34); });
    for (let i = 0; i < 40; i++) { const u = i / 40; flower(g, kit, -w * 0.2 + u * w * 0.36, h * 0.09 * (1 - u) * Math.abs(Math.sin(i * 1.7)) + 0.06, d / 2 - 0.22, 0.085 - 0.03 * u, 0.06, [0, 0.7, 1]); }
    return g;
  }

  // Curtain of marigold strings with a full valance and hanging bells
  function marigolds(color, [w, d, h], { color2 }) {
    const g = G(), kit = garden(color, color2, 29, 'marigold'), a = fabric(color, 0.85, null), b = fabric(color2, 0.85, null), z = 0, n = Math.min(22, Math.round(w / 0.14)), bell = metal(0xc79a3f, 0.3);
    pipe(g, black(), w, h - 0.04, z - 0.05);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.09 + (w - 0.18) * i / (n - 1), low = 0.14 + 0.5 * h * Math.pow(Math.sin(Math.PI * i / (n - 1)), 2) * 0.55;
      string(g, i % 3 === 1 ? b : a, x, low, h - 0.08, z + (i % 2) * 0.05, 0.034);
      if (i % 2) add(g, lathe([[0.032, -0.055], [0.03, -0.04], [0.02, -0.015], [0.006, 0]], 10), bell, x, low - 0.004, z + 0.05);
    }
    for (let i = 0; i < 46; i++) flower(g, kit, -w / 2 + 0.07 + (w - 0.14) * i / 45, h - 0.06, z + 0.04, 0.058, 0.03);
    return g;
  }

  // ------------------------------------------------------------ gates, photos
  function gateFloral(color, [w, d, h], { color2 }) {
    const g = G(), kit = garden(color, color2, 67), c = fabric(0xfbf5ea, 0.7), gold = gilt(), x = w / 2 - 0.3, H = h - 0.3, open = x - 0.28;
    sides(s => {
      corners((q, r) => add(g, box(0.035, H, 0.035), gold, s * x + q * 0.2, H / 2, r * (d / 2 - 0.12)));
      add(g, rbox(0.56, 0.1, d - 0.06, 0.02), solid(0xf5efe4, 0.5), s * x, 0.05, 0);
      pleated(g, c, s * x, 0.1, H, d / 2 - 0.16, 0.4, { pleats: 6, depth: 0.025 });
      pleated(g, c, s * x, 0.1, H, -d / 2 + 0.16, 0.4, { pleats: 6, depth: 0.025 });
      for (let i = 0; i < 26; i++) { const u = Math.pow(i / 26, 1.25), a = i * 2.4; flower(g, kit, s * x + Math.cos(a) * 0.2, 0.16 + u * H * 0.5, Math.sin(a) * (d / 2 - 0.14), 0.13 - 0.06 * u, 0.05, [Math.cos(a), 0.3, Math.sin(a)]); }
    });
    // Top beam covered in flowers, fuller at both ends
    add(g, rbox(w - 0.24, 0.15, d - 0.34, 0.03), kit.green, 0, H + 0.06, 0);
    for (let i = 0; i < 88; i++) { const t = (i * 0.618034) % 1, e = Math.pow(Math.abs(t - 0.5) * 2, 2), a = i * 1.9; flower(g, kit, (t - 0.5) * (w - 0.24), H + 0.06 + Math.sin(a) * (0.12 + 0.05 * e) - 0.14 * e * (i % 3 === 0 ? 1 : 0), Math.cos(a) * (d / 2 - 0.16), 0.14 + 0.03 * e, 0.03, [0, Math.sin(a), Math.cos(a)]); }
    const n = Math.round(open * 2 / 0.22), m = fabric(color2, 0.8, null);
    for (let i = 1; i < n; i++) { const t = i / n * 2 - 1; string(g, m, t * open, H - 0.12 - (0.16 + 0.42 * t * t) * h * 0.3, H - 0.02, 0, 0.022); }
    return g;
  }

  // Palace gate: scalloped arch between two pillars with small domes
  function gateRoyal(color, [w, d, h], { color2 }) {
    const g = G(), stone = solid(color, 0.5), gold = metal(color2, 0.28), pw = Math.min(0.62, w * 0.17), x = w / 2 - pw / 2, H = h * 0.76, open = w - pw * 2, dep = d * 0.62;
    // Arch panel with nine scallops cut out of it
    const s = new THREE.Shape(), hole = new THREE.Path(), rx = open / 2 - 0.05, spring = H * 0.52, ry = H * 0.88 - spring, cut = [];
    s.moveTo(-open / 2 - 0.02, 0); s.lineTo(open / 2 + 0.02, 0); s.lineTo(open / 2 + 0.02, H); s.lineTo(-open / 2 - 0.02, H); s.lineTo(-open / 2 - 0.02, 0);
    for (let i = 0; i <= 144; i++) { const a = i / 144 * Math.PI, cusp = 1 - 0.13 * Math.abs(Math.cos(a * 9)) ** 5 * Math.min(1, Math.sin(a) * 4), tip = 1 + 0.1 * Math.exp(-Math.pow((a - Math.PI / 2) / 0.12, 2)); cut.push([Math.cos(a) * rx * cusp, spring + Math.sin(a) * ry * cusp * tip]); }
    hole.moveTo(rx, 0.0); cut.forEach(([a, b]) => hole.lineTo(a, b)); hole.lineTo(-rx, 0.0); hole.lineTo(rx, 0.0);
    s.holes.push(hole);
    add(g, new THREE.ExtrudeGeometry(s, { depth: dep * 0.6, bevelEnabled: false }), stone, 0, 0, -dep * 0.3);
    sides(z => add(g, tube([[rx, 0.05, z * dep * 0.3], ...cut.filter((p, i) => i % 2 === 0).map(([a, b]) => [a, b, z * dep * 0.3]), [-rx, 0.05, z * dep * 0.3]], 0.022, 190, 5), gold));
    // Flowers in relief in the two upper corners
    sides(q => sides(z => { const cx = q * rx * 0.8, cy = H * 0.86; add(g, ball(0.05, 12, 8), gold, cx, cy, z * dep * 0.31); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(g, ball(1, 8, 5), gold, cx + Math.cos(a) * 0.1, cy + Math.sin(a) * 0.1, z * dep * 0.3, 0, 0, a).scale.set(0.055, 0.028, 0.02); } }));
    sides(q => {
      add(g, rbox(pw, 0.34, dep + 0.08, 0.015), stone, q * x, 0.17, 0);
      add(g, rbox(pw - 0.08, H - 0.3, dep, 0.012), stone, q * x, 0.3 + (H - 0.3) / 2, 0);
      [0.35, H * 0.5, H - 0.02].forEach(y => add(g, rbox(pw - 0.03, 0.045, dep + 0.06, 0.01), gold, q * x, y, 0));
      // Niches on front and back
      sides(z => [[0.43, H * 0.5 - 0.09], [H * 0.5 + 0.09, H - 0.12]].forEach(([a, b]) => { const n = new THREE.Shape(), r = pw * 0.24, t = b - a; n.moveTo(-r, 0); n.lineTo(r, 0); n.lineTo(r, t - r * 1.5); n.quadraticCurveTo(r, t - r * 0.5, 0, t); n.quadraticCurveTo(-r, t - r * 0.5, -r, t - r * 1.5); n.lineTo(-r, 0); add(g, new THREE.ExtrudeGeometry(n, { depth: 0.014, bevelEnabled: false }), gold, q * x, a, z > 0 ? dep / 2 : -dep / 2 - 0.014); add(g, new THREE.ExtrudeGeometry(n, { depth: 0.01, bevelEnabled: false }).scale(0.84, 0.94, 1), solid(0x8f2f3b, 0.6), q * x, a + 0.03 * t, z > 0 ? dep / 2 + 0.012 : -dep / 2 - 0.022); }));
    });
    // Cornice, then a row of small domes, the middle one larger
    add(g, rbox(w - 0.06, 0.1, dep + 0.1, 0.02), stone, 0, H + 0.05, 0);
    add(g, rbox(w, 0.045, dep + 0.2, 0.012), gold, 0, H + 0.12, 0);
    const chhatri = (cx, r, tall) => {
      const y = H + 0.14, post = tall * 0.38;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(g, cyl(r * 0.09, r * 0.11, post, 8), stone, cx + Math.cos(a) * r * 0.8, y + post / 2, Math.sin(a) * r * 0.8); }
      add(g, lathe([[0, post - 0.02], [r * 1.25, post - 0.02], [r * 1.25, post + 0.012], [r * 0.95, post + 0.04]], 24), gold, cx, y, 0);
      add(g, lathe([[r * 0.94, post + 0.03], [r * 1.0, post + tall * 0.12], [r * 0.85, post + tall * 0.27], [r * 0.45, post + tall * 0.42], [r * 0.08, post + tall * 0.49]], 24), stone, cx, y, 0);
      add(g, lathe([[r * 0.12, 0], [r * 0.16, tall * 0.03], [r * 0.05, tall * 0.06], [0, tall * 0.14]], 12), gold, cx, y + post + tall * 0.48, 0);
    };
    chhatri(0, Math.min(0.34, dep * 0.5), h - H - 0.14);
    sides(q => chhatri(q * x, Math.min(0.24, dep * 0.4), (h - H) * 0.68));
    sides(q => chhatri(q * w * 0.21, Math.min(0.18, dep * 0.32), (h - H) * 0.5));
    return g;
  }

  // Sequin wall, flower hoop, ring light with a camera in front
  function photoBooth(color, [w, d, h], { color2 }) {
    const g = G(), gold = gilt(), m = black(), z = -d / 2 + 0.1, bw = w - 0.1, bh = h - 0.06, kit = garden(color2, 0xffffff, 43);
    const map = picture('sequins', 256, 256, (x, S) => { const rnd = K.seeded(5); x.fillStyle = '#777'; x.fillRect(0, 0, S, S); for (let r = 0; r < 17; r++) for (let c = 0; c < 17; c++) { const v = 110 + Math.floor(rnd() * 145); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc((c + (r % 2) / 2) * 16, r * 16, 8.4, 0, 7); x.fill(); } });
    const seq = new THREE.MeshStandardMaterial({ color, map, metalness: 0.55, roughness: 0.3 }), wall = new THREE.PlaneGeometry(bw - 0.06, bh - 0.06), uv = wall.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * bw / 0.5, uv.getY(i) * bh / 0.5);
    add(g, box(bw, bh, 0.05), m, 0, bh / 2, z);
    add(g, wall, seq, 0, bh / 2, z + 0.027);
    sides(s => { add(g, box(0.045, bh, 0.07), gold, s * bw / 2, bh / 2, z); add(g, box(0.05, 0.03, 0.5), m, s * (bw / 2 - 0.1), 0.015, z + 0.15); });
    add(g, box(bw + 0.045, 0.045, 0.07), gold, 0, bh, z);
    // Hoop with flowers on one side
    const R = Math.min(bw * 0.36, bh * 0.4), cy = R + 0.12;
    add(g, new THREE.TorusGeometry(R, 0.018, 8, 64), gold, 0, cy, z + 0.2);
    sides(s => add(g, box(0.03, 0.025, 0.36), gold, s * R * 0.45, 0.0125, z + 0.2));
    for (let i = 0; i < 74; i++) { const u = Math.pow(i / 74, 1.3), a = Math.PI * 1.35 - u * Math.PI * 0.95; flower(g, kit, Math.cos(a) * R, Math.max(0.07, cy + Math.sin(a) * R), z + 0.22, 0.095 - 0.045 * u, 0.1 - 0.06 * u, [0, 0.2, 1]); }
    for (let i = 0; i < 16; i++) { const a = -0.55 + i / 16 * 0.75; flower(g, kit, Math.cos(a) * R, cy + Math.sin(a) * R, z + 0.22, 0.06, 0.05, [0, 0.2, 1]); }
    // Ring light and camera
    const lx = w * 0.38, lz = d / 2 - 0.3, ly = 1.42;
    add(g, new THREE.TorusGeometry(0.2, 0.026, 10, 48), glow(0xfff1da, 1.8), lx, ly, lz - 0.02, 0, -0.18);
    add(g, new THREE.TorusGeometry(0.2, 0.03, 8, 48), m, lx + 0.005, ly, lz + 0.012, 0, -0.18);
    add(g, cyl(0.013, 0.013, ly - 0.2, 10), m, lx, (ly - 0.2) / 2, lz + 0.02);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; add(g, rod([lx, 0.42, lz + 0.02], [lx + Math.cos(a) * 0.27, 0.01, lz + 0.02 + Math.sin(a) * 0.27], 0.009, 6), m); }
    add(g, rbox(0.13, 0.09, 0.07, 0.012), m, lx, ly, lz + 0.02);
    add(g, cyl(0.033, 0.036, 0.07, 18), solid(0x1c1e22, 0.3, 0.3), lx, ly, lz - 0.045, Math.PI / 2);
    return g;
  }

  // ---------------------------------------------------------------- counters
  const BOTTLES = [0x2f5b3a, 0x7a3b16, 0xb9c4c0, 0x3a2030, 0xc9902e];
  function bottle(g, mats, i, x, y, z) { add(g, lathe([[0, 0], [0.036, 0], [0.038, 0.012], [0.038, 0.17], [0.014, 0.215], [0.013, 0.28], [0, 0.282]], 9), mats[i % mats.length], x, y, z).scale.setScalar(0.92 + (i * 7 % 5) * 0.04); }

  // Counter in front, lit shelf with bottles behind; the barman stands between them
  function bar(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), gold = metal(color2, 0.28), led = glow(0xffc987, 1.6), top = marble(0x24262b), ch = 1.08, cd = 0.58, z = d / 2 - cd / 2, sz = -d / 2 + 0.16;
    add(g, board(w, cd, 0.045, 0.012), top, 0, ch, z);
    add(g, box(w - 0.12, ch - 0.1, 0.05), m, 0, (ch - 0.1) / 2 + 0.05, z + cd / 2 - 0.12);
    sides(s => add(g, box(0.05, ch - 0.05, cd - 0.14), m, s * (w / 2 - 0.08), (ch - 0.05) / 2, z - 0.02));
    const n = Math.round(w / 0.075);
    for (let i = 0; i < n; i++) add(g, cyl(0.026, 0.026, ch - 0.22, 8), m, -w / 2 + 0.09 + (w - 0.18) * i / (n - 1), ch / 2 + 0.03, z + cd / 2 - 0.09);
    add(g, box(w - 0.12, 0.02, 0.02), led, 0, ch - 0.065, z + cd / 2 - 0.06);
    add(g, box(w - 0.08, 0.08, 0.08), gold, 0, 0.04, z + cd / 2 - 0.1);
    add(g, rod([-w / 2 + 0.12, 0.2, z + cd / 2], [w / 2 - 0.12, 0.2, z + cd / 2], 0.018, 10), gold);
    // Shelf unit
    const rows = 3, y0 = 0.9, sw = w * 0.86, mats = BOTTLES.map(c => solid(c, 0.12, 0.1));
    add(g, rbox(sw, y0, 0.32, 0.01), m, 0, y0 / 2, sz);
    add(g, box(sw, h - y0, 0.03), m, 0, (h + y0) / 2, sz - 0.14);
    sides(s => add(g, box(0.04, h - y0, 0.28), m, s * (sw / 2 - 0.02), (h + y0) / 2, sz - 0.01));
    add(g, box(sw, 0.05, 0.3), m, 0, h - 0.025, sz);
    for (let r = 0; r < rows; r++) {
      const y = y0 + (h - y0) * r / rows + (r ? 0 : 0.01), k = Math.round(sw / 0.13);
      if (r) add(g, box(sw - 0.06, 0.022, 0.24), m, 0, y, sz);
      add(g, box(sw - 0.1, 0.012, 0.012), led, 0, y + (h - y0) / rows - 0.035, sz - 0.115);
      for (let i = 0; i < k; i++) if ((i * 5 + r * 3) % 7) bottle(g, mats, i * 3 + r, -sw / 2 + 0.1 + (sw - 0.2) * i / (k - 1), y + 0.012, sz + ((i + r) % 2) * 0.05);
    }
    // Glasses and a shaker on the counter
    const gl = glass(0.4, 0xe8f2f4);
    for (let i = 0; i < 5; i++) add(g, lathe([[0.032, 0], [0.004, 0.006], [0.004, 0.085], [0.04, 0.125], [0.034, 0.185]], 14), gl, w * 0.18 + i * 0.1, ch, z + (i % 2) * 0.07 - 0.05);
    add(g, lathe([[0, 0], [0.034, 0], [0.043, 0.13], [0.03, 0.17], [0.018, 0.2], [0, 0.22]], 18), metal(0xc9ced3, 0.18), -w * 0.25, ch, z);
    return g;
  }

  // Scalloped, striped valance round a roof edge
  function valance(g, mats, w, d, y, drop) {
    [[0, d / 2, w, 0], [0, -d / 2, w, Math.PI], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, -Math.PI / 2]].forEach(([x, z, len, ry]) => {
      const n = Math.max(2, Math.round(len / 0.24)), e = G();
      e.position.set(x, y, z);
      e.rotation.y = ry;
      for (let i = 0; i < n; i++) add(e, sheet(6, 1, (u, v) => [-len / 2 + len * (i + u) / n, -(1 - v) * drop * (0.55 + 0.45 * Math.sin(Math.PI * u)), 0.004]), mats[i % 2]);
      g.add(e);
    });
  }
  const chafing = (g, x, y, z, steel, food) => {
    add(g, rbox(0.5, 0.07, 0.34, 0.02), steel, x, y + 0.17, z);
    add(g, box(0.45, 0.01, 0.29), food, x, y + 0.207, z);
    corners((a, b) => add(g, rod([x + a * 0.22, y, z + b * 0.14], [x + a * 0.21, y + 0.15, z + b * 0.13], 0.008, 5), steel));
    add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.48, 16, 1, true, -0.2 + Math.PI, Math.PI * 0.72), new THREE.MeshStandardMaterial({ color: 0xd6dade, metalness: 0.9, roughness: 0.2, side: THREE.DoubleSide }), x, y + 0.21, z, 0, 0, Math.PI / 2);
    add(g, cyl(0.03, 0.03, 0.045, 10), steel, x, y + 0.024, z);
  };
  const FOODS = [0xb5651d, 0xf0d9a0, 0x7c8f3a, 0xa63a1e];

  function buffetStall(color, [w, d, h], { color2 }) {
    const g = G(), post = wood(0x7a4a2b, 0.45), a = fabric(color, 0.8), b = fabric(color2, 0.8), steel = metal(0xd6dade, 0.2), x = w / 2 - 0.12, z = d / 2 - 0.12, roof = h - 0.42, ty = 0.88, tz = d / 2 - 0.42;
    corners((q, r) => { add(g, cyl(0.028, 0.034, roof, 12), post, q * x, roof / 2, r * z); add(g, cyl(0.06, 0.07, 0.03, 14), post, q * x, 0.015, r * z); });
    sides(s => { add(g, box(x * 2, 0.045, 0.045), post, 0, roof, s * z); add(g, box(0.045, 0.045, z * 2), post, s * x, roof, 0); });
    // Hipped cloth roof in stripes
    const n = Math.max(6, Math.round(w / 0.3)) | 1, ridge = w * 0.26;
    sides(s => { for (let i = 0; i < n; i++) add(g, sheet(1, 1, (u, v) => { const t = (i + u) / n * 2 - 1; return [t * (v > 0.5 ? ridge : w / 2), v > 0.5 ? h : roof, s * (v > 0.5 ? 0 : d / 2)]; }), i % 2 ? b : a); });
    sides(s => add(g, sheet(1, 1, (u, v) => [s * (v > 0.5 ? ridge : w / 2), v > 0.5 ? h : roof, (u - 0.5) * d * (v > 0.5 ? 0 : 1)]), a));
    valance(g, [a, b], w, d, roof + 0.01, 0.2);
    // Counter with skirt and dishes
    const t = G(), tw = w - 0.4, td = 0.62;
    skirt(t, a, tw, td, 0.01, ty - 0.004, { r: 0.04, flare: 0.02, depth: 0.018, pleat: 0.15 });
    add(t, clothTop(tw, td, 0.04), a, 0, ty - 0.004, 0);
    add(t, sheet(1, 6, (u, v) => { const s = (1 - v) * (td * 0.9); return [(u - 0.5) * tw * 0.98, s < td * 0.5 ? ty + 0.003 : ty + 0.003 - (s - td * 0.5), Math.min(s, td * 0.5 + 0.03)]; }), b);
    const dishes = Math.max(2, Math.floor((tw - 0.5) / 0.62));
    for (let i = 0; i < dishes; i++) chafing(t, -tw / 2 + 0.36 + i * 0.62, ty, -0.03, steel, solid(FOODS[i % 4], 0.8));
    for (let i = 0; i < 9; i++) add(t, lathe([[0.08, 0], [0.13, 0.014], [0.08, 0.004], [0, 0.003]], 16), solid(0xffffff, 0.25), tw / 2 - 0.2, ty + 0.004 + i * 0.009, 0);
    t.position.z = tz;
    g.add(t);
    // Warm lamps under the roof
    for (let i = 0; i < 3; i++) { const px = (i - 1) * w * 0.3; add(g, rod([px, roof, tz], [px, roof - 0.14, tz], 0.005, 5), post); add(g, lathe([[0.09, -0.24], [0.045, -0.17], [0.014, -0.13]], 18), solid(0x24262b, 0.4, 0.3), px, roof, tz); add(g, ball(0.034, 12, 8), glow(0xffdca8, 2), px, roof - 0.225, tz); }
    return g;
  }

  // Street cart on wheels with everything for pani puri
  function chaat(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(0x8a4b2a, 0.5), paint = solid(color, 0.45), brassy = metal(0xc79a3f, 0.28), steel = metal(0xd0d5d9, 0.22), a = fabric(color, 0.8), b = fabric(color2, 0.8), y = 0.86, W = w - 0.2, D = d - 0.24, roof = h - 0.3, gl = glass(0.28, 0xdff0f0);
    // Body with painted panels
    add(g, box(W, 0.4, D), paint, 0, y - 0.22, 0);
    add(g, board(W + 0.08, D + 0.08, 0.04, 0.01), steel, 0, y + 0.02, 0);
    sides(s => { [y - 0.03, y - 0.41].forEach(at => add(g, box(W + 0.02, 0.035, D + 0.02), m, 0, at, 0)); const n = Math.max(3, Math.round(W / 0.36)), spot = solid(color2, 0.5); for (let i = 0; i < n; i++) { const px = -W / 2 + W * (i + 0.5) / n; add(g, new THREE.TorusGeometry(0.085, 0.01, 6, 24), brassy, px, y - 0.22, s * (D / 2 + 0.006)); add(g, cyl(0.05, 0.05, 0.012, 18), spot, px, y - 0.22, s * (D / 2 + 0.004), Math.PI / 2); } });
    // Spoked wheels
    const R = 0.3;
    sides(s => {
      const q = G();
      q.position.set(-W * 0.24, R, s * (D / 2 + 0.05));
      add(q, new THREE.TorusGeometry(R - 0.02, 0.02, 8, 36), m);
      add(q, new THREE.TorusGeometry(R - 0.045, 0.01, 6, 36), brassy);
      add(q, cyl(0.045, 0.045, 0.07, 16), brassy, 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2; add(q, rod([Math.cos(t) * 0.03, Math.sin(t) * 0.03, 0], [Math.cos(t) * (R - 0.03), Math.sin(t) * (R - 0.03), 0], 0.011, 6), m); }
      g.add(q);
      add(g, box(0.05, 0.46, 0.05), m, W * 0.36, 0.23, s * (D / 2 - 0.05));
      add(g, tube([[W / 2, y - 0.1, s * D * 0.3], [W / 2 + 0.08, y - 0.08, s * D * 0.3], [W / 2 + 0.1, y - 0.06, s * D * 0.12]], 0.014, 10, 8), brassy);
    });
    add(g, rod([-W * 0.24, R, -D / 2 - 0.05], [-W * 0.24, R, D / 2 + 0.05], 0.018, 8), m);
    // Roof
    corners((q, r) => add(g, lathe([[0.02, 0], [0.014, 0.1], [0.024, 0.16], [0.013, 0.24], [0.013, roof - y]], 10), brassy, q * (W / 2 - 0.03), y, r * (D / 2 - 0.03)));
    const n = Math.max(5, Math.round(w / 0.22)) | 1;
    for (let i = 0; i < n; i++) add(g, sheet(1, 10, (u, v) => { const t = (v - 0.5) * 2; return [-w / 2 + w * (i + u) / n, roof + (h - roof) * (1 - t * t), -t * d / 2]; }), i % 2 ? b : a);
    valance(g, [a, b], w, d, roof + 0.006, 0.15);
    // Glass box of puris, two clay pots with ladles, bowls of chutney
    const bx = -W * 0.27, bw = W * 0.38, bh = 0.32, puri = solid(0xd9973f, 0.6), clay = solid(0xa4532f, 0.75), rnd = K.seeded(13);
    sides(s => add(g, box(bw, bh, 0.006), gl, bx, y + 0.02 + bh / 2, s * D * 0.31));
    sides(s => add(g, box(0.006, bh, D * 0.62), gl, bx + s * bw / 2, y + 0.02 + bh / 2, 0));
    corners((q, r) => add(g, box(0.014, bh, 0.014), brassy, bx + q * bw / 2, y + 0.02 + bh / 2, r * D * 0.31));
    sides(s => { add(g, box(bw + 0.014, 0.014, 0.014), brassy, bx, y + 0.02 + bh, s * D * 0.31); add(g, box(0.014, 0.014, D * 0.62), brassy, bx + s * bw / 2, y + 0.02 + bh, 0); });
    for (let i = 0; i < 46; i++) { const lay = i < 26 ? 0 : i < 39 ? 1 : 2, k = 0.86 - lay * 0.24; add(g, ball(0.034, 8, 6), puri, bx + (rnd() - 0.5) * bw * k, y + 0.05 + lay * 0.052, (rnd() - 0.5) * D * 0.56 * k); }
    [[W * 0.07, -0.09], [W * 0.2, 0.05]].forEach(([px, pz], i) => {
      add(g, lathe([[0.03, 0], [0.09, 0.03], [0.115, 0.1], [0.09, 0.17], [0.066, 0.19], [0.085, 0.215]], 22), clay, px, y + 0.02, pz);
      add(g, cyl(0.07, 0.07, 0.004, 18), solid(i ? 0x4d6b2b : 0x6b3a1c, 0.2), px, y + 0.21, pz);
      add(g, rod([px, y + 0.17, pz], [px + 0.1, y + 0.36, pz + 0.03], 0.007, 6), steel);
      add(g, new THREE.TorusGeometry(0.1, 0.018, 6, 20), a, px, y + 0.055, pz, Math.PI / 2);
    });
    [[0.32, 0.14, 0x4f7a2f], [0.41, 0.14, 0x7a3320], [0.32, -0.04, 0xf5f0e4], [0.41, -0.04, 0xd9a441]].forEach(([f, z, c]) => { const px = W * f; add(g, lathe([[0, 0], [0.04, 0], [0.062, 0.05], [0.057, 0.05], [0.035, 0.012]], 18), steel, px, y + 0.02, z); add(g, cyl(0.054, 0.05, 0.004, 16), solid(c, 0.5), px, y + 0.056, z); });
    const garlands = [0xea580c, 0xf59e0b].map(c => fabric(c, 0.8, null));
    for (let i = 0; i < 7; i++) string(g, garlands[i % 2], -W / 2 + 0.06 + (W - 0.12) * i / 6, roof - 0.34, roof - 0.12, d / 2 - 0.05, 0.02);
    return g;
  }

  // ------------------------------------------------------------------- decor
  function welcome(color, [w, d, h], { color2 }) {
    const g = G(), m = color2 === GOLD || color2 === 0xb9a27c ? metal(color2, 0.3) : wood(color2, 0.5), bw = w - 0.06, bh = h * 0.56, y = h * 0.62, lean = (d / 2 + 0.03) / h, legZ = at => (h - at) * lean - 0.06, dark = light(color) < 0.45, kit = garden(0xffffff, 0xe8a7b0, 21, 'fine');
    const map = picture(`welcome${color}`, 512, 704, (x, W, H) => {
      const ink = dark ? '#f0d9a2' : '#6b4a2b';
      x.fillStyle = css(color); x.fillRect(0, 0, W, H);
      x.strokeStyle = ink; x.lineWidth = 3; x.strokeRect(26, 26, W - 52, H - 52); x.lineWidth = 1.2; x.strokeRect(36, 36, W - 72, H - 72);
      x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'italic 98px Georgia, "Times New Roman", serif'; x.fillText('Welcome', W / 2, H * 0.4);
      x.font = '30px Georgia, "Times New Roman", serif'; x.fillText('to our celebration', W / 2, H * 0.52);
      sides(s => { x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 + s * 20, H * 0.61); x.bezierCurveTo(W / 2 + s * 70, H * 0.58, W / 2 + s * 90, H * 0.65, W / 2 + s * 140, H * 0.61); x.stroke(); });
      x.beginPath(); x.arc(W / 2, H * 0.61, 6, 0, 7); x.fill();
    });
    const b = G();
    b.position.set(0, y, legZ(y) + 0.036);
    b.rotation.x = -Math.atan(lean);
    add(b, rbox(bw, bh, 0.022, 0.006), solid(color, 0.6), 0, 0, 0);
    add(b, new THREE.PlaneGeometry(bw - 0.05, bh - 0.05), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), 0, 0, 0.0125);
    sides(s => { add(b, box(bw + 0.03, 0.028, 0.034), m, 0, s * bh / 2, 0); add(b, box(0.028, bh, 0.034), m, s * bw / 2, 0, 0); });
    for (let i = 0; i < 30; i++) { const u = i / 30; flower(b, kit, -bw / 2 + 0.02 + (i % 2 ? u * 0.34 * w : 0), bh / 2 - (i % 2 ? 0 : u * 0.3), 0.035, 0.058 - 0.025 * u, 0.02, [0, 0.1, 1], -9); }
    for (let i = 0; i < 18; i++) { const u = i / 18; flower(b, kit, bw / 2 - 0.01 - (i % 2 ? u * 0.24 : 0), -bh / 2 + (i % 2 ? 0 : u * 0.2), 0.035, 0.052 - 0.022 * u, 0.02, [0, 0.1, 1], -9); }
    g.add(b);
    // Easel
    const foot = y - bh / 2 - 0.03;
    sides(s => add(g, rod([s * 0.05, h, -0.06], [s * (w / 2 - 0.06), 0, d / 2 - 0.03], 0.014, 8), m));
    add(g, rod([0, h - 0.06, -0.075], [0, 0, -d / 2 + 0.02], 0.014, 8), m);
    add(g, rbox(w * 0.8, 0.026, 0.07, 0.006), m, 0, foot, legZ(foot) + 0.03);
    return g;
  }

  // Centrepieces: 'table' stands at table height, 'floor' on the floor
  const lifted = build => (color, [w, d, h], o) => { const g = G(), up = o.option === 'floor' ? 0 : 0.765, m = build(color, [w, d, h - up], o); m.position.y = up; g.add(m); return g; };
  const tallVase = lifted((color, [w, d, h], { color2 }) => {
    const g = G(), gold = metal(color2, 0.24), r = w / 2 - 0.045, y = h - r * 1.7, kit = garden(color, 0xfff4ee, 15, 'fine');
    add(g, lathe([[0, 0], [0.085, 0], [0.088, 0.012], [0.03, 0.035], [0.017, 0.07], [0.015, y * 0.5], [0.026, y * 0.53], [0.015, y * 0.56], [0.018, y - 0.1], [0.06, y - 0.02], [0.07, y + 0.02]], 20), gold);
    posy(g, kit, 0, y + r * 0.72, 0, r, 54, r * 0.37);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; string(g, kit.mats[1], Math.cos(a) * r * 0.75, y - 0.12 - (i % 3) * 0.05, y + 0.12, Math.sin(a) * r * 0.75, 0.011); }
    return g;
  });
  const candles = lifted((color, [w, d, h], { color2 }) => {
    const g = G(), gold = metal(color2, 0.24), wax = solid(0xfffaf0, 0.55), fire = glow(0xffc86b, 2), kit = garden(color, 0xffffff, 25, 'fine'), R = w / 2 - 0.05;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, x = i ? Math.cos(a) * R * 0.55 : 0, z = i ? Math.sin(a) * R * 0.55 : 0, t = i ? h * (0.42 + 0.13 * (i % 3)) : h - 0.2;
      add(g, lathe([[0, 0], [0.042, 0], [0.042, 0.008], [0.009, 0.022], [0.008, t * 0.5], [0.014, t * 0.53], [0.008, t * 0.56], [0.009, t - 0.02], [0.026, t], [0, t + 0.002]], 14), gold, x, 0, z);
      add(g, cyl(0.011, 0.011, 0.15, 10), wax, x, t + 0.075, z);
      add(g, lathe([[0, 0], [0.007, 0.012], [0, 0.045]], 8), fire, x, t + 0.153, z);
    }
    for (let i = 0; i < 40; i++) { const a = i * 2.4, q = 0.62 + 0.38 * ((i * 0.618) % 1); flower(g, kit, Math.cos(a) * R * q, 0.03 + 0.03 * (1 - q), Math.sin(a) * R * q, 0.045, 0.012, [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]); }
    return g;
  });

  function pillar(color, [w, d, h], { color2 }) {
    const g = G(), stone = solid(color2, 0.45), gold = gilt(), r = w * 0.3, y = h - w * 0.86, kit = garden(color, 0xffffff, 33, 'fine');
    add(g, rbox(w * 0.86, 0.07, w * 0.86, 0.012), stone, 0, 0.035, 0);
    add(g, lathe([[r * 1.3, 0.07], [r * 1.32, 0.1], [r * 1.08, 0.125], [r * 1.16, 0.155], [r, 0.18]], 28), gold);
    add(g, sheet(80, 2, (u, v) => { const a = u * Math.PI * 2, q = r * (1 - 0.08 * v) * (1 - 0.06 * Math.pow(Math.abs(Math.sin(a * 8)), 0.6)); return [Math.cos(a) * q, 0.17 + v * (y - 0.3), Math.sin(a) * q]; }), stone);
    add(g, lathe([[r * 0.92, y - 0.14], [r * 1.05, y - 0.11], [r * 0.95, y - 0.085], [r * 1.25, y - 0.045], [0, y - 0.045]], 28), gold);
    add(g, rbox(w * 0.8, 0.045, w * 0.8, 0.01), stone, 0, y - 0.022, 0);
    posy(g, kit, 0, y + w * 0.38, 0, w * 0.42, 54, w * 0.15);
    return g;
  }

  // Open metal frame with flowers on top and at the foot
  function flowerStand(color, [w, d, h], { color2 }) {
    const g = G(), gold = metal(color2, 0.26), kit = garden(color, 0xffffff, 39, 'fine'), s = w * 0.3, y = h - w * 0.72, t = 0.016;
    corners((q, r) => add(g, box(t, y, t), gold, q * s, y / 2, r * s));
    [t / 2, y * 0.5, y].forEach(at => sides(q => { add(g, box(s * 2 + t, t, t), gold, 0, at, q * s); add(g, box(t, t, s * 2), gold, q * s, at, 0); }));
    add(g, box(s * 2, 0.008, s * 2), gold, 0, y, 0);
    posy(g, kit, 0, y + w * 0.33, 0, w * 0.4, 52, w * 0.145);
    for (let i = 0; i < 22; i++) { const a = i * 2.4; flower(g, kit, Math.cos(a) * s * 0.8, 0.05 + (i % 3) * 0.035, Math.sin(a) * s * 0.8, 0.065, 0.02, [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6]); }
    return g;
  }

  function urli(color, [w, d, h], { color2 }) {
    const g = G(), m = metal(color, 0.28), k = w / 2, kit = garden(color2, 0xfff3d0, 9, 'marigold'), top = h - 0.045, clay = solid(0xa4532f, 0.7), fire = glow(0xffc86b, 2.2);
    add(g, lathe([[0, 0.03], [k * 0.42, 0.03], [k * 0.72, top * 0.35], [k * 0.86, top * 0.7], [k * 0.84, top * 0.88], [k, top * 0.95], [k, top], [k * 0.93, top], [k * 0.78, top * 0.86], [k * 0.7, top * 0.6]], 48), m);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; add(g, lathe([[0, 0], [0.026, 0], [0.034, 0.02], [0.02, 0.045], [0.03, 0.09]], 12), m, Math.cos(a) * k * 0.45, 0, Math.sin(a) * k * 0.45); }
    sides(s => add(g, new THREE.TorusGeometry(0.055, 0.011, 8, 22), m, s * k * 0.93, top * 0.75, 0, 0.4, Math.PI / 2));
    const y = top * 0.88;
    add(g, new THREE.CircleGeometry(k * 0.82, 40), new THREE.MeshStandardMaterial({ color: 0x35606b, roughness: 0.04, metalness: 0.35 }), 0, y, 0, -Math.PI / 2);
    // Ring of marigolds, loose petals and four floating lamps
    const n = Math.round(k * 110);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; flower(g, kit, Math.cos(a) * k * 0.72, y + 0.012, Math.sin(a) * k * 0.72, 0.034, 0.006); }
    for (let i = 0; i < 9; i++) { const a = i * 2.4; flower(g, kit, Math.cos(a) * k * 0.13, y + 0.012, Math.sin(a) * k * 0.13, 0.034, 0.01); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6, x = Math.cos(a) * k * 0.43, z = Math.sin(a) * k * 0.43; add(g, lathe([[0, 0], [0.028, 0.002], [0.04, 0.02], [0.034, 0.02], [0, 0.012]], 16), clay, x, y, z); add(g, lathe([[0, 0], [0.008, 0.012], [0, 0.04]], 8), fire, x, y + 0.014, z); }
    return g;
  }

  // Three lanterns of different height with candles
  function lanterns(color, [w, d, h], { color2 }) {
    const g = G(), m = color === GOLD || color === 0xb9a27c || color === 0xc3c8cc ? metal(color, 0.28) : solid(color, 0.4, 0.2), pane = glass(0.18, 0xfff3dc), wax = solid(color2, 0.6), fire = glow(0xffc86b, 2.4), wick = glow(0xffe2b0, 0.35);
    const one = (x, z, s, tall) => {
      const l = G(), body = tall * 0.62, r = s / 2;
      l.position.set(x, 0, z);
      add(l, rbox(s, 0.03, s, 0.006), m, 0, 0.022, 0);
      corners((q, e) => { add(l, box(0.016, body, 0.016), m, q * (r - 0.02), 0.035 + body / 2, e * (r - 0.02)); add(l, ball(0.012, 8, 6), m, q * (r - 0.03), 0.01, e * (r - 0.03)); });
      sides(q => { add(l, box(s - 0.04, body, 0.004), pane, 0, 0.035 + body / 2, q * (r - 0.02)); add(l, box(0.004, body, s - 0.04), pane, q * (r - 0.02), 0.035 + body / 2, 0); add(l, box(s - 0.03, 0.01, 0.01), m, 0, 0.035 + body * 0.72, q * (r - 0.016)); add(l, box(0.01, 0.01, s - 0.03), m, q * (r - 0.016), 0.035 + body * 0.72, 0); });
      add(l, rbox(s + 0.02, 0.022, s + 0.02, 0.006), m, 0, 0.045 + body, 0);
      add(l, new THREE.CylinderGeometry(s * 0.2, s * 0.68, tall * 0.13, 4, 1).rotateY(Math.PI / 4), m, 0, 0.055 + body + tall * 0.065, 0);
      add(l, cyl(s * 0.13, s * 0.13, tall * 0.05, 14), m, 0, 0.055 + body + tall * 0.155, 0);
      const ry = 0.055 + body + tall * 0.18, rr = tall - ry - 0.006;
      add(l, new THREE.TorusGeometry(rr / 2, 0.006, 6, 24), m, 0, ry + rr / 2, 0);
      add(l, cyl(s * 0.2, s * 0.2, body * 0.42, 18), wax, 0, 0.037 + body * 0.21, 0);
      add(l, cyl(s * 0.17, s * 0.17, 0.004, 18), wick, 0, 0.038 + body * 0.42, 0);
      add(l, lathe([[0, 0], [0.011, 0.016], [0, 0.058]], 8), fire, 0, 0.04 + body * 0.42, 0);
      g.add(l);
    };
    one(-w / 2 + 0.13, -d / 2 + 0.13, 0.24, h);
    one(w / 2 - 0.12, -d / 2 + 0.17, 0.21, h * 0.74);
    one(0.03, d / 2 - 0.1, 0.18, h * 0.52);
    return g;
  }

  function cake(color, [w, d, h], { color2 }) {
    const g = G(), c = fabric(color, 0.7), ty = Math.min(0.75, h * 0.48), ice = solid(0xfffaf3, 0.42), gold = metal(GOLD, 0.25), kit = garden(color2, 0xfff0ee, 57, 'fine'), W = w - 0.1, D = d - 0.1;
    skirt(g, c, W, D, 0.01, ty - 0.004, { r: 9, flare: 0.032, depth: 0.022, pleat: 0.13 });
    add(g, clothTop(W, D, 9), c, 0, ty - 0.004, 0);
    // Gathered band under the edge
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2; add(g, sheet(8, 3, (u, v) => { const t = a + (b - a) * u, bow = Math.sin(Math.PI * u); return [Math.cos(t) * (W / 2 + 0.028), ty - 0.01 - (1 - v) * (0.05 + 0.12 * bow), -Math.sin(t) * (D / 2 + 0.028)]; }), fabric(color2, 0.6)); }
    add(g, lathe([[0, 0], [0.12, 0], [0.05, 0.02], [0.045, 0.07], [0.25, 0.085], [0.255, 0.1], [0, 0.1]], 36), gold, 0, ty, 0);
    // Tiers: smooth sides, piped pearls at the foot of each
    const y0 = ty + 0.1, all = h - y0 - 0.1;
    [[0.215, 0], [0.155, 1], [0.1, 2]].forEach(([r, i]) => {
      const t = all / 3, y = y0 + i * t;
      add(g, lathe([[0, 0], [r, 0], [r, t - 0.018], [r - 0.006, t - 0.005], [r - 0.018, t], [0, t]], 44), ice, 0, y, 0);
      const n = Math.round(r * 150);
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; add(g, ball(0.0095, 6, 4), i === 1 ? gold : ice, Math.cos(a) * (r + 0.004), y + 0.008, Math.sin(a) * (r + 0.004)); }
      if (i === 1) add(g, lathe([[r + 0.0015, t * 0.4], [r + 0.0015, t * 0.6]], 44), gold, 0, y, 0);
    });
    posy(g, kit, 0, h - 0.075, 0, 0.07, 18, 0.034);
    for (let i = 0; i < 26; i++) { const u = i / 26, a = 0.9 + u * 2.6, r = 0.225 - u * 0.1; flower(g, kit, Math.cos(a) * r, y0 + 0.02 + u * all * 0.9, Math.sin(a) * r, 0.034 - 0.008 * u, 0.01, [Math.cos(a), 0.2, Math.sin(a)]); }
    return g;
  }

  function carpet(color, [w, d, h], { color2 }) {
    const g = G(), gold = fabric(color2, 0.7), t = h - 0.004;
    add(g, rbox(w, t, d, 0.004), fabric(color, 0.95, 'wool'), 0, t / 2, 0);
    sides(s => { add(g, box(0.05, 0.004, d - 0.02), gold, s * (w / 2 - 0.06), h - 0.002, 0); add(g, box(w - 0.07, 0.004, 0.05), gold, 0, h - 0.002, s * (d / 2 - 0.05)); });
    return g;
  }

  function ropes(color, [w, d, h], { color2 }) {
    const g = G(), m = metal(color2, 0.2), c = fabric(color, 0.7, 'velvet'), n = Math.max(1, Math.round(w / 1.6)), r = Math.min(0.16, d / 2), x = w / 2 - r, y = h - 0.1;
    for (let i = 0; i <= n; i++) add(g, lathe([[0, 0], [r, 0], [r, 0.012], [r * 0.85, 0.026], [0.04, 0.05], [0.024, 0.08], [0.022, h - 0.15], [0.036, h - 0.14], [0.036, h - 0.07], [0.024, h - 0.06], [0.02, h - 0.05], [0.036, h - 0.03], [0.026, h - 0.006], [0, h]], 26), m, -x + x * 2 * i / n);
    for (let i = 0; i < n; i++) {
      const a = -x + x * 2 * i / n + 0.05, b = -x + x * 2 * (i + 1) / n - 0.05, pts = [];
      for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([a + (b - a) * t, y - 0.24 * 4 * t * (1 - t), 0]); }
      add(g, tube(pts, 0.02, 30, 9), c);
      [[a, 0.5], [b, -0.5]].forEach(([px, tilt]) => add(g, cyl(0.024, 0.024, 0.05, 12), m, px + Math.sign(tilt) * 0.012, y - 0.014, 0, 0, 0, Math.PI / 2 - tilt));
    }
    return g;
  }

  function podium(color, [w, d, h], { color2 }) {
    const g = G(), m = wood(color, 0.42), gold = metal(color2, 0.28), H = h - 0.26;
    add(g, rbox(w * 0.86, 0.06, d * 0.9, 0.012), m, 0, 0.03, 0);
    add(g, rbox(w * 0.72, H - 0.12, d * 0.62, 0.012), m, 0, H / 2, 0);
    add(g, rbox(w * 0.56, H * 0.62, 0.016, 0.006), m, 0, H * 0.5, d * 0.31 + 0.006);
    sides(s => { add(g, box(0.012, H * 0.62, 0.02), gold, s * w * 0.28, H * 0.5, d * 0.31 + 0.007); add(g, box(w * 0.56 + 0.012, 0.012, 0.02), gold, 0, H * 0.5 + s * H * 0.31, d * 0.31 + 0.007); });
    add(g, box(w * 0.74, 0.02, d * 0.64), gold, 0, 0.075, 0);
    // Slanted top, low towards the speaker at -Z, with a rim and a microphone
    add(g, rbox(w, 0.035, d * 0.96, 0.01), m, 0, H - 0.02, 0, -0.2);
    add(g, box(w * 0.9, 0.025, 0.016), m, 0, H - 0.085, -d * 0.45, -0.2);
    add(g, rbox(0.21, 0.004, 0.29, 0.001), solid(0xfbfaf6, 0.8), 0, H + 0.004, -0.02, -0.2);
    sides(s => { add(g, tube([[s * w * 0.3, H + 0.02, d * 0.3], [s * w * 0.29, H + 0.13, d * 0.27], [s * w * 0.14, H + 0.21, d * 0.08]], 0.005, 18, 6), black()); add(g, lathe([[0, -0.03], [0.012, -0.024], [0.014, 0.012], [0, 0.03]], 12), black(), s * w * 0.125, H + 0.222, d * 0.055, -0.9, 0, s * 0.7); });
    return g;
  }

  // Tall brass lamp with five wicks for opening ceremonies
  function samai(color, [w, d, h], { color2 }) {
    const g = G(), m = metal(color, 0.24), k = w / 2, kit = garden(color2, 0xfff3d0, 73, 'marigold'), y = h - 0.34, fire = glow(0xffb84d, 2.4);
    add(g, smooth([[0, 0], [k, 0], [k, 0.018], [k * 0.86, 0.04], [k * 0.5, 0.075], [k * 0.22, 0.12], [k * 0.3, 0.15], [k * 0.14, 0.2], [k * 0.12, y * 0.4], [k * 0.26, y * 0.44], [k * 0.12, y * 0.48], [k * 0.12, y * 0.72], [k * 0.26, y * 0.76], [k * 0.12, y * 0.8], [k * 0.12, y - 0.05], [k * 0.3, y - 0.02], [k * 0.78, y + 0.02], [k * 0.82, y + 0.05], [k * 0.7, y + 0.04], [k * 0.12, y + 0.015], [k * 0.1, y + 0.1], [k * 0.22, y + 0.14], [k * 0.08, y + 0.19], [k * 0.15, y + 0.23], [0, h]], 24, 84), m);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 2, x = Math.cos(a) * k * 0.8, z = Math.sin(a) * k * 0.8; add(g, ball(1, 10, 6), m, x, y + 0.036, z, 0, -a).scale.set(0.034, 0.013, 0.02); add(g, lathe([[0, 0], [0.008, 0.014], [0, 0.048]], 8), fire, x * 1.08, y + 0.045, z * 1.08); }
    const n = Math.round(k * 150);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; flower(g, kit, Math.cos(a) * k * 0.9, 0.045, Math.sin(a) * k * 0.9, 0.03, 0.006); }
    string(g, kit.mats[0], k * 0.16, y * 0.5, y - 0.03, k * 0.1, 0.02);
    return g;
  }

  // -------------------------------------------------------------- catalogue
  const DRAPES = [0xfdf6ea, 0xb3202e, 0xe8b7bd, 0xd4af37, 0x721121, 0x143622, 0x0e1f3d], BLOOMS = [0xf59e0b, 0xb3202e, 0xf3b6c4, 0xffffff, 0xea580c, 0x8b5cc6], LIGHTS = [0xffd9a0, 0x7fb2ff, 0xff7ac8, 0xb48cff, 0xffffff];
  const METALS = [GOLD, 0xc3c8cc, 0x24282c, 0xb87a5a], swapped = (list, first) => [first, ...list.filter(c => c !== first)];
  const opt = (id, label, size, price) => ({ id, label, size, price });
  const thing = (name, group, family, variant, build, options, more) => ({ name, group, family, variant, price: options[0].price, size: options[0].size, options: options.length > 1 ? options : undefined, build: fitted(build), ...more });
  const STAGE = 'Stage and sound', DECOR = 'Event decor', FOOD = 'Food counters';
  const ft = (w, d) => [+(w * 0.3048).toFixed(2), +(d * 0.3048).toFixed(2)];
  const deck = (w, d, h, price, extra = 0) => opt(`${w}x${d}`, `${w} × ${d} ft`, [ft(w, d)[0], +(ft(w, d)[1] + extra).toFixed(2), h], price);

  const wide = (w, d, h, price) => ({ ...deck(w, d, h, price), id: String(w), label: `${w} ft wide` });

  Furniture.add({
    // Stage depth includes the steps in front
    stage_platform: thing('Stage with steps', STAGE, 'stage', 'Skirted, with steps', stage, [deck(16, 12, 0.6, 420, 0.84), deck(12, 8, 0.45, 260, 0.56), deck(20, 12, 0.6, 520, 0.84), deck(24, 16, 0.75, 780, 0.84), deck(32, 16, 0.9, 1050, 1.12)], { colors: [0x8b1526, 0x24262b, 0xf3efe6, 0x143622, 0x0e1f3d], colors2: [0xfdf6ea, 0x24262b, 0x721121, 0xd4af37], words: ['stage platform', 'stage', 'manch'] }),
    stage_tiered: thing('Two level stage', STAGE, 'stage', 'Two levels', tiered, [deck(20, 16, 0.6, 760, 0.28), deck(16, 12, 0.6, 560, 0.28), deck(28, 18, 0.8, 1180, 0.28)], { colors: [0xf7f4ee, 0x1c1d21, 0x8b1526], colors2: [0xf4ede0, 0x24262b, 0xd4af37], words: ['two level stage', 'tiered stage'] }),
    stage_round: thing('Round stage', STAGE, 'stage', 'Round', roundStage, [opt('12', '12 ft', [3.66, 3.66, 0.4], 380), opt('8', '8 ft', [2.44, 2.44, 0.4], 240), opt('16', '16 ft', [4.88, 4.88, 0.5], 560)], { colors: [0xf7f4ee, 0x1c1d21, 0x8b1526], colors2: [0xf4ede0, 0x24262b, 0xd4af37], words: ['round stage', 'gol stage', 'varmala stage'] }),
    stage_ramp: thing('Ramp walk', STAGE, 'stage', 'Ramp', ramp, [deck(5, 24, 0.45, 620), deck(5, 16, 0.45, 430), deck(6, 40, 0.6, 1050)], { colors: [0xf7f4ee, 0x1c1d21], colors2: [0x24262b, 0xf4ede0], words: ['ramp', 'ramp walk', 'catwalk'] }),
    dance_floor: thing('Dance floor', STAGE, 'floor', 'Dance floor', danceFloor, [deck(16, 16, 0.05, 520), deck(12, 12, 0.05, 320), deck(20, 20, 0.05, 780), deck(24, 24, 0.05, 1080)], { flat: true, colors: [0xf7f7f5, 0x15161a, 0x5b1766, 0x0e1f3d], colors2: [0x15161a, 0xf7f7f5, 0xd4af37, 0xe8b7bd], words: ['dance floor', 'dancing floor'] }),
    led_wall: thing('LED wall', STAGE, 'screen', 'LED wall', ledWall, [opt('12x8', '12 × 8 ft', [3.66, 1.0, 2.79], 540), opt('8x6', '8 × 6 ft', [2.44, 0.9, 2.18], 300), opt('16x9', '16 × 9 ft', [4.88, 1.1, 3.09], 780), opt('20x10', '20 × 10 ft', [6.1, 1.2, 3.4], 1080)], { colors: [0x24282c, GOLD], words: ['led wall', 'led screen', 'video wall'] }),
    truss_gate: thing('Truss with lights', STAGE, 'lighting', 'Truss', trussGate, [opt('20', '20 ft, beams on', [6.1, 1.0, 3.6], 460), opt('off', '20 ft, beams off', [6.1, 1.0, 3.6], 460), opt('12', '12 ft, beams on', [3.66, 0.9, 3.0], 320), opt('30', '30 ft, beams on', [9.14, 1.1, 4.5], 690)], { light: 2.8, colors: [0xc3c8cc, 0x24282c, GOLD], colors2: LIGHTS, words: ['truss', 'light truss', 'lighting truss'] }),
    moving_head: thing('Moving head light', STAGE, 'lighting', 'Moving head', movingHead, [opt('on', 'Beam on', [0.3, 0.24, 0.45], 45), opt('off', 'Beam off', [0.3, 0.24, 0.45], 45)], { colors: [0x1c1e22, 0xf1f1ef], colors2: LIGHTS, words: ['moving head', 'sharpy', 'beam light', 'stage light'] }),
    speaker: thing('Speaker on a stand', STAGE, 'sound', 'On a stand', speaker, [opt('std', 'Standard', [1.0, 0.9, 1.95], 60)], { words: ['speaker', 'speakers', 'sound box'] }),
    speaker_stack: thing('Speaker stack with bass', STAGE, 'sound', 'Stack with bass', stack, [opt('std', 'Standard', [0.72, 0.72, 2.1], 180)], { words: ['speaker stack', 'bass speaker', 'line array', 'big speaker'] }),
    dj_console: thing('DJ console', STAGE, 'sound', 'DJ console', dj, [opt('6', '6 ft', [1.83, 0.75, 1.15], 240), opt('8', '8 ft', [2.44, 0.8, 1.15], 320)], { colors: [0xf3f1ec, 0x1c1d21, 0x5b1766, GOLD], colors2: swapped(LIGHTS, 0xb48cff), words: ['dj console', 'dj', 'dj booth', 'dj table'] }),
    podium: thing('Speaker podium', STAGE, 'podium', 'Podium', podium, [opt('std', 'Standard', [0.62, 0.5, 1.42], 55)], { colors: WOODS, colors2: [GOLD, 0xc3c8cc, 0x24282c], words: ['podium', 'lectern', 'dais'] }),

    mandap_classic: thing('Wooden pillar mandap', DECOR, 'mandap', 'Wooden pillars', mandapClassic, [deck(12, 12, 3.5, 900), deck(10, 10, 3.2, 720), deck(16, 14, 3.9, 1250)], { colors: swapped(DRAPES, 0xb3202e), colors2: BLOOMS, words: ['mandap', 'mandapam', 'wedding mandap', 'wooden mandap'] }),
    mandap_floral: thing('Flower mandap', DECOR, 'mandap', 'Flowers', mandapFloral, [deck(12, 10, 3.1, 1150), deck(10, 9, 2.9, 940), deck(16, 12, 3.5, 1580)], { colors: DRAPES, colors2: swapped(BLOOMS, 0xf3b6c4), words: ['flower mandap', 'floral mandap', 'phoolon ka mandap'] }),
    mandap_royal: thing('Royal dome mandap', DECOR, 'mandap', 'Dome', mandapRoyal, [deck(14, 12, 4.4, 1900), deck(12, 11, 4.0, 1550), deck(18, 14, 5.0, 2600)], { colors: swapped(DRAPES, 0x721121), colors2: swapped(BLOOMS, 0xb3202e), words: ['royal mandap', 'dome mandap', 'shahi mandap'] }),
    mandap_modern: thing('Modern frame mandap', DECOR, 'mandap', 'Modern frame', mandapModern, [deck(12, 10, 3.0, 860), deck(10, 9, 2.8, 700), deck(16, 12, 3.4, 1180)], { colors: DRAPES, colors2: swapped(BLOOMS, 0xffffff), words: ['modern mandap', 'frame mandap', 'simple mandap'] }),

    backdrop_drape: thing('Cloth backdrop', DECOR, 'backdrop', 'Cloth', backdropDrape, [wide(12, 1.6, 2.75, 190), wide(8, 1.6, 2.45, 130), wide(16, 1.6, 3.05, 250), wide(24, 1.6, 3.6, 380)], { colors: DRAPES, colors2: swapped(DRAPES, 0x721121), words: ['cloth backdrop', 'backdrop', 'drape backdrop', 'parda backdrop'] }),
    backdrop_flowers: thing('Flower wall', DECOR, 'backdrop', 'Flower wall', flowerWall, [wide(8, 1.4, 2.45, 480), wide(6, 1.4, 2.3, 360), wide(12, 1.4, 2.6, 720)], { colors: swapped(BLOOMS, 0xf3b6c4), colors2: swapped(BLOOMS, 0xffffff), words: ['flower wall', 'floral wall', 'phoolon ki deewar'] }),
    backdrop_balloons: thing('Balloon arch', DECOR, 'backdrop', 'Balloons', balloons, [wide(8, 2, 2.5, 160), wide(10, 2, 2.8, 210)], { colors: [0xe8a7b0, 0x7fa8cf, 0x9a7cc0, 0xb3202e, 0x8fae8b], colors2: [0xf4dcd6, 0x2f4b5c, 0xd4af37, 0xfaf6ef], words: ['balloon arch', 'balloons', 'gubbare', 'balloon backdrop'] }),
    backdrop_panels: thing('Arched panels', DECOR, 'backdrop', 'Arched panels', panels, [wide(10, 2.4, 2.5, 320), wide(8, 2.4, 2.3, 260), wide(14, 2.6, 2.9, 440)], { colors: [0xe9c9bd, 0xc9d3c0, 0x721121, 0x2f4b5c, 0xf3efe6], colors2: [0xf6ece2, 0xb98f7c, 0xd4af37, 0x143622], words: ['arched panels', 'panel backdrop', 'arch panel'] }),
    backdrop_marigold: thing('Marigold curtain', DECOR, 'backdrop', 'Marigold strings', marigolds, [wide(8, 1.4, 2.45, 170), wide(6, 1.4, 2.3, 130), wide(10, 1.4, 2.6, 210)], { colors: [0xf59e0b, 0xea580c, 0xffffff, 0xb3202e], colors2: [0xea580c, 0xf59e0b, 0xffffff, 0xf3b6c4], words: ['marigold curtain', 'marigold backdrop', 'genda phool', 'genda curtain'] }),
    gate_floral: thing('Flower entrance gate', DECOR, 'gate', 'Flowers', gateFloral, [wide(12, 2.4, 3.2, 540), wide(10, 2.4, 3.0, 450), wide(16, 2.6, 3.8, 740)], { colors: swapped(BLOOMS, 0xf3b6c4), colors2: swapped(BLOOMS, 0xffffff), words: ['entrance gate', 'entry gate', 'flower gate', 'swagat dwar'] }),
    gate_royal: thing('Palace entrance gate', DECOR, 'gate', 'Palace', gateRoyal, [wide(14, 3, 4.2, 980), wide(12, 2.8, 3.8, 820), wide(18, 3.4, 5.0, 1350)], { colors: [0xf3e6cf, 0xe3b7a0, 0xc98a72, 0xfaf7f0], colors2: [GOLD, 0xb87a5a, 0x8f2f3b], words: ['palace gate', 'royal gate', 'rajasthani gate', 'shahi gate'] }),
    photo_booth: thing('Photo booth', DECOR, 'photo', 'Photo booth', photoBooth, [opt('8', '8 ft', [2.44, 1.9, 2.4], 260), opt('10', '10 ft', [3.05, 2.1, 2.5], 320)], { colors: [GOLD, 0xc3c8cc, 0xe8a7b0, 0x7a5ab0, 0x1f6f63], colors2: swapped(BLOOMS, 0xf3b6c4), words: ['photo booth', 'selfie booth', 'selfie point', 'photobooth'] }),
    welcome_board: thing('Welcome board', DECOR, 'sign', 'On an easel', welcome, [opt('std', '2 × 5.5 ft', [0.66, 0.6, 1.68], 40), opt('big', '3 × 6 ft', [0.92, 0.7, 1.85], 60)], { colors: [0xfaf6ef, 0x143622, 0x24262b, 0x721121, 0xe8b7bd], colors2: [GOLD, 0x9a6b43, 0x24282c, 0xf1efea], words: ['welcome board', 'welcome sign', 'easel', 'swagat board'] }),
    centrepiece_tall: thing('Tall flower centrepiece', DECOR, 'centrepiece', 'Tall vase', tallVase, [opt('table', 'On a table', [0.42, 0.42, 1.52], 35), opt('floor', 'On the floor', [0.5, 0.5, 1.05], 40)], { flat: true, extra: true, colors: swapped(BLOOMS, 0xf3b6c4), colors2: METALS, words: ['centrepiece', 'centerpiece', 'table flowers', 'flower vase'] }),
    centrepiece_candles: thing('Candle centrepiece', DECOR, 'centrepiece', 'Candles', candles, [opt('table', 'On a table', [0.46, 0.46, 1.25], 28), opt('floor', 'On the floor', [0.5, 0.5, 0.6], 30)], { flat: true, extra: true, colors: swapped(BLOOMS, 0xffffff), colors2: METALS, words: ['candle centrepiece', 'candle stand', 'candles', 'candelabra', 'mombatti'] }),
    aisle_pillar: thing('Aisle pillar with flowers', DECOR, 'aisle', 'Pillar', pillar, [opt('std', '4.5 ft', [0.46, 0.46, 1.38], 45), opt('low', '3 ft', [0.42, 0.42, 0.95], 36)], { extra: true, colors: swapped(BLOOMS, 0xf3b6c4), colors2: [0xf7f1e4, 0xe3b7a0, 0x24262b], words: ['aisle pillar', 'pillar', 'flower pillar', 'khamba'] }),
    flower_stand: thing('Metal flower stand', DECOR, 'aisle', 'Metal stand', flowerStand, [opt('std', '4.5 ft', [0.46, 0.46, 1.4], 38), opt('low', '3 ft', [0.42, 0.42, 0.95], 30)], { extra: true, colors: swapped(BLOOMS, 0xffffff), colors2: METALS, words: ['flower stand', 'flower pedestal'] }),
    urli: thing('Urli with flowers', DECOR, 'lamp', 'Urli', urli, [opt('24', '24 inch', [0.61, 0.61, 0.26], 30), opt('18', '18 inch', [0.46, 0.46, 0.22], 22), opt('36', '36 inch', [0.91, 0.91, 0.34], 55)], { extra: true, colors: [0xc79a3f, 0xb06a3b, 0xc3c8cc], colors2: BLOOMS, words: ['urli', 'uruli', 'flower bowl'] }),
    samai: thing('Brass ceremony lamp', DECOR, 'lamp', 'Brass lamp', samai, [opt('4', '4 ft', [0.36, 0.36, 1.22], 45), opt('3', '3 ft', [0.32, 0.32, 0.91], 35), opt('5', '5 ft', [0.42, 0.42, 1.52], 60)], { extra: true, colors: [0xc79a3f, 0xb06a3b, 0xc3c8cc], colors2: BLOOMS, words: ['brass lamp', 'samai', 'deepam', 'diya stand', 'lamp lighting', 'kuthuvilakku'] }),
    lanterns: thing('Floor lanterns, set of 3', DECOR, 'lamp', 'Lanterns', lanterns, [opt('std', 'Standard', [0.56, 0.5, 0.62], 32)], { extra: true, light: 0.5, colors: [GOLD, 0x24282c, 0xf1efea, 0xb87a5a], colors2: [0xfffaf0, 0xb3202e], words: ['lantern', 'lanterns', 'laltern', 'kandil'] }),
    cake_table: thing('Cake table', DECOR, 'cake', 'Three tiers', cake, [opt('std', 'Standard', [0.85, 0.85, 1.52], 90)], { colors: [0xfdfbf7, 0xe8b7bd, 0x0e1f3d, 0x143622], colors2: [0xf3b6c4, 0xb3202e, 0xffffff, 0xd4af37], words: ['cake table', 'cake', 'cake stand'] }),
    red_carpet: thing('Red carpet', DECOR, 'floor', 'Carpet runner', carpet, [deck(4, 20, 0.012, 60), deck(4, 12, 0.012, 40), deck(6, 30, 0.012, 120), deck(8, 40, 0.012, 190)], { flat: true, colors: [0x9b1524, 0x143622, 0x0e1f3d, 0xf3efe6, 0x24262b], colors2: [GOLD, 0xf3efe6, 0x24262b], words: ['red carpet', 'carpet runner', 'aisle carpet', 'lal kaleen'] }),
    rope_stand: thing('Rope stand', DECOR, 'aisle', 'Rope stand', ropes, [opt('1', '1 rope', [1.6, 0.32, 1.0], 25), opt('2', '2 ropes', [3.2, 0.32, 1.0], 38), opt('4', '4 ropes', [6.4, 0.32, 1.0], 64)], { colors: [0x9b1524, 0x24262b, 0x0e1f3d, 0x143622], colors2: [GOLD, 0xc3c8cc, 0x24282c], words: ['rope stand', 'queue stand', 'rope barrier', 'stanchion'] }),

    bar_counter: thing('Bar counter with shelf', FOOD, 'counter', 'Bar', bar, [opt('8', '8 ft', [2.44, 1.75, 2.1], 480), opt('6', '6 ft', [1.83, 1.75, 2.1], 390), opt('12', '12 ft', [3.66, 1.8, 2.2], 690)], { colors: swapped(WOODS, 0x5b3a26), colors2: [0xb9a27c, 0xc3c8cc, 0x24282c], words: ['bar counter', 'bar', 'mocktail counter', 'juice counter', 'drinks counter'] }),
    buffet_stall: thing('Buffet stall with roof', FOOD, 'counter', 'Buffet stall', buffetStall, [opt('10', '10 ft', [3.05, 1.85, 2.75], 380), opt('8', '8 ft', [2.44, 1.75, 2.65], 310), opt('14', '14 ft', [4.27, 1.95, 2.85], 510)], { colors: [0xfdf6ea, 0x143622, 0x721121, 0xd4af37], colors2: [0x721121, 0xfdf6ea, 0x143622, 0xd4af37], words: ['buffet stall', 'food stall', 'khane ka stall', 'live counter'] }),
    chaat_counter: thing('Chaat counter', FOOD, 'counter', 'Chaat cart', chaat, [opt('6', '6 ft', [1.85, 1.05, 2.15], 210), opt('8', '8 ft', [2.44, 1.1, 2.2], 270)], { colors: [0xb3202e, 0x1f6f63, 0xd9822b, 0x0e1f3d], colors2: [0xf7d774, 0xfdf6ea, 0xf3b6c4], words: ['chaat counter', 'chaat', 'pani puri', 'pani puri stall', 'golgappa', 'gol gappe', 'thela'] })
  });
})();
