// ============================================================================
// 3D MODEL LIBRARY
// Every built-in model lives here. A builder takes plain options, returns a
// THREE.Group standing on y = 0 (chandeliers hang down from y = 0), and never
// reads sceneState. Units are metres. Seats face +Z.
// To try one alone in the browser console: scene.add(Models.chair({ style: "crossback" }))
// ============================================================================

const Models = (() => {
  // ---------------------------------------------------------------- materials
  const metal = (color, roughness = 0.24) => new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness });
  // kind: a photo texture from materials.js, or null for a plain surface
  const textured = (material, kind) => (kind && typeof Surfaces !== 'undefined' ? Surfaces.dress(material, kind) : material);
  const fabric = (color, roughness = 0.8, kind = 'linen') => textured(new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide }), kind);
  const solid = (color, roughness = 0.5, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  // Browns show wood grain; other colours are paint and stay smooth
  const wood = (color, roughness = 0.55) => textured(solid(color, roughness, 0.02), (color >> 16) - (color & 255) > (color >> 16) * 0.25 ? 'oak' : null);
  const glow = (color, emissiveIntensity = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity, roughness: 0.4 });
  // Plain transparency: "transmission" materials make three.js draw the scene twice.
  const glass = (opacity = 0.3, color = 0xffffff) => new THREE.MeshStandardMaterial({ color, roughness: 0.04, metalness: 0.1, transparent: true, opacity, depthWrite: false });
  const crystal = () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 0.16, roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.72, flatShading: true });
  const GOLD = 0xd4af37;

  // ----------------------------------------------------------------- geometry
  function add(group, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    group.add(mesh);
    return mesh;
  }

  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (top, bottom, h, seg = 12) => new THREE.CylinderGeometry(top, bottom, h, seg);
  const ball = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);
  // Points run so the outside is on the right: bottom to top, or rim to centre for a plate.
  const lathe = (points, seg = 16) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const vec = p => new THREE.Vector3(p[0], p[1], p[2]);
  const tube = (points, r, seg = 16, sides = 6, closed = false) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(vec), closed, 'catmullrom', 0.5), seg, r, sides, closed);
  const rod = (a, b, r, sides = 6) => new THREE.TubeGeometry(new THREE.LineCurve3(vec(a), vec(b)), 1, r, sides, false);

  // Box with rounded edges and correct normals. seg = curve steps per edge.
  function rbox(w, h, d, r = 0.02, seg = 1) {
    const n = seg * 2 + 1;
    const g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
    const pos = g.attributes.position, nor = g.attributes.normal;
    const inner = 0.5 / n;
    const half = [w / 2 - r, h / 2 - r, d / 2 - r];
    const p = new THREE.Vector3(), dir = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const curve = v => Math.sign(v) * Math.max(0, (Math.abs(v) - inner) / (0.5 - inner));
      dir.set(curve(p.x), curve(p.y), curve(p.z)).normalize();
      pos.setXYZ(i, Math.sign(p.x) * half[0] + dir.x * r, Math.sign(p.y) * half[1] + dir.y * r, Math.sign(p.z) * half[2] + dir.z * r);
      nor.setXYZ(i, dir.x, dir.y, dir.z);
    }
    return g;
  }

  // Smooth sheet from f(u, v) -> [x, y, z], with u and v in 0..1.
  function sheet(cols, rows, f) {
    const g = new THREE.PlaneGeometry(1, 1, cols, rows);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...f(pos.getX(i) + 0.5, 0.5 - pos.getY(i)));
    g.computeVertexNormals();
    // Texture coordinates in metres measured along the sheet, so a weave follows the folds
    const p = pos.array, row = cols + 1, gap = (a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]), us = [0], vs = [0];
    for (let c = 1; c <= cols; c++) { let sum = 0; for (let r = 0; r <= rows; r++) sum += gap(r * row + c, r * row + c - 1); us.push(us[c - 1] + sum / (rows + 1)); }
    for (let r = 1; r <= rows; r++) { let sum = 0; for (let c = 0; c <= cols; c++) sum += gap(r * row + c, (r - 1) * row + c); vs.push(vs[r - 1] + sum / row); }
    for (let i = 0; i < pos.count; i++) g.attributes.uv.setXY(i, us[i % row], vs[Math.floor(i / row)]);
    g.userData.metric = true;
    return g;
  }

  // Repeatable random numbers, so a re-render does not reshuffle flowers.
  function seeded(seed) {
    return () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  // Merge a group into one mesh per material. Lights are not kept.
  function bake(group) {
    group.updateMatrixWorld(true);
    const byMaterial = new Map();
    group.traverse(o => {
      if (!o.isMesh) return;
      if (!byMaterial.has(o.material)) byMaterial.set(o.material, []);
      byMaterial.get(o.material).push(o);
    });

    const merged = new THREE.Group();
    byMaterial.forEach((meshes, material) => {
      const kind = material.userData.surface;
      if (kind) meshes = meshes.map((m, i) => (m.geometry.userData.metric ? m : { geometry: Surfaces.unwrap(m.geometry, new THREE.Vector3().setFromMatrixScale(m.matrixWorld), kind, i), matrixWorld: m.matrixWorld }));
      let vertices = 0, indices = 0;
      meshes.forEach(({ geometry: g }) => {
        vertices += g.attributes.position.count;
        indices += g.index ? g.index.count : g.attributes.position.count;
      });
      const position = new Float32Array(vertices * 3), normal = new Float32Array(vertices * 3), uv = new Float32Array(vertices * 2);
      const index = new Uint32Array(indices);
      let v = 0, n = 0;
      meshes.forEach(m => {
        const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
        const count = g.attributes.position.count;
        position.set(g.attributes.position.array, v * 3);
        normal.set(g.attributes.normal.array, v * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
        const total = g.index ? g.index.count : count;
        for (let i = 0; i < total; i++) index[n++] = v + (g.index ? g.index.array[i] : i);
        v += count;
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geometry.setIndex(new THREE.BufferAttribute(index, 1));
      geometry.userData.metric = !!kind; // baked again as part of something bigger: keep the uv
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = !material.transparent;
      merged.add(mesh);
    });
    return merged;
  }

  // ------------------------------------------------------------------ flowers
  // Low-poly bloom: a flattened ball whose surface is pushed into petal folds.
  function bloomGeometry(w = 10, h = 6) {
    const g = new THREE.SphereGeometry(1, w, h);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const swirl = Math.atan2(z, x) * 5 + y * 5;
      const k = 1 + 0.16 * Math.sin(swirl) * Math.sqrt(Math.max(0, 1 - y * y));
      pos.setXYZ(i, x * k, y * 0.72, z * k);
    }
    g.computeVertexNormals();
    return g;
  }

  // Pointed leaf with a raised centre fold, growing along +Z.
  function leafGeometry(w = 0.35, l = 1) {
    return sheet(2, 4, (u, v) => {
      const half = w * Math.sin(Math.PI * Math.pow(v, 0.75)) * (u - 0.5);
      return [half, 0.12 * l * Math.sin(v * Math.PI) - Math.abs(half) * 0.5, v * l];
    });
  }

  function flowerKit(primary, secondary, seed) {
    return {
      rnd: seeded(seed),
      bloom: bloomGeometry(),
      leaf: leafGeometry(),
      mats: [fabric(primary, 0.7, null), fabric(secondary, 0.7, null)],
      green: fabric(0x2f6b35, 0.7, null)
    };
  }

  // One bloom plus a leaf at a point, pushed outwards by a random amount.
  function placeFlower(group, kit, x, y, z, size, spread = 0.08) {
    const { rnd } = kit;
    const off = () => (rnd() - 0.5) * 2 * spread;
    const s = size * (0.75 + rnd() * 0.5);
    const px = x + off(), py = y + off(), pz = z + off();
    add(group, kit.bloom, kit.mats[rnd() < 0.6 ? 0 : 1], px, py, pz, rnd() * 3, rnd() * 6, rnd() * 3).scale.setScalar(s);
    if (rnd() < 0.6) add(group, kit.leaf, kit.green, px, py, pz, rnd() * 6, rnd() * 6, rnd() * 6).scale.setScalar(s * 2.3);
  }

  // Dome of flowers used for centrepieces.
  function bouquet(group, kit, y, radius, count, size) {
    for (let i = 0; i < count; i++) {
      const up = 1 - (i + 0.5) / count * 1.15;
      const ring = Math.sqrt(Math.max(0, 1 - up * up)), a = i * 2.39996;
      placeFlower(group, kit, Math.cos(a) * ring * radius, y + up * radius * 0.8, Math.sin(a) * ring * radius, size, size * 0.2);
    }
  }

  const FLOWERS = {
    dutch_roses_hydrangea: [0x9f1d35, 0xffd5e0], luxury_peonies: [0xffa38a, 0xfff0ee], exotic_orchids: [0x9934ff, 0xf5e6ff],
    carnations_gypsophila: [0xffffff, 0xfdeff2], marigold_jasmine: [0xf59e0b, 0xfff7d1], marigold: [0xf59e0b, 0xfff7d1],
    white_roses_hydrangea: [0xffffff, 0xffe4e6], red_roses: [0x991b1b, 0xffe4e6], red_roses_orchid: [0x991b1b, 0xc026d3],
    blush_peony: [0xfbcfe8, 0xffffff], sunflower: [0xfacc15, 0x854d0e], lotus: [0xf472b6, 0xffffff], lily: [0xffffff, 0xffe4e6]
  };

  // ------------------------------------------------------------------- chairs
  function chair({ style = 'chiavari', frameColor = GOLD, cushionColor = 0x721121, sashColor = null } = {}) {
    const g = new THREE.Group();
    const isWood = style === 'crossback' && frameColor !== GOLD && frameColor !== 0xc0c0c0;
    const frame = isWood ? wood(frameColor) : metal(frameColor);
    const cushion = fabric(cushionColor, 0.8, 'velvet');
    let sashAt = null;

    if (style === 'velvet_armchair') {
      [[-0.23, -0.2], [0.23, -0.2], [-0.23, 0.22], [0.23, 0.22]].forEach(([x, z]) =>
        add(g, lathe([[0.012, 0], [0.02, 0.02], [0.014, 0.05], [0.026, 0.2], [0.034, 0.26]], 8), frame, x, 0, z));
      add(g, rbox(0.56, 0.06, 0.54, 0.015), frame, 0, 0.28, 0.01);
      add(g, rbox(0.5, 0.15, 0.5, 0.055, 2), cushion, 0, 0.385, 0.03);
      // Curved, button-tufted back
      const H = 0.6, W = 0.54;
      const top = u => H * (0.82 + 0.18 * Math.sin(Math.PI * u));
      const wrap = u => 0.1 * Math.pow(Math.abs(u - 0.5) * 2, 2.2);
      add(g, sheet(24, 16, (u, v) => {
        const tuft = 0.022 * Math.pow(Math.abs(Math.cos(Math.PI * (u * 2 + v * 2)) * Math.cos(Math.PI * (u * 2 - v * 2))), 6);
        return [(u - 0.5) * W, 0.42 + v * top(u), -0.175 + wrap(u) - tuft + 0.03 * Math.sin(Math.PI * v)];
      }), cushion);
      add(g, sheet(14, 4, (u, v) => [(0.5 - u) * (W + 0.02), 0.36 + v * (top(1 - u) + 0.06), -0.24 + wrap(1 - u)]), cushion);
      const rim = [];
      for (let i = 0; i <= 10; i++) rim.push([(i / 10 - 0.5) * (W + 0.02), 0.42 + top(i / 10), -0.215 + wrap(i / 10)]);
      add(g, tube([[-0.28, 0.34, -0.12], ...rim, [0.28, 0.34, -0.12]], 0.016, 26, 6), frame);
      [-0.27, 0.27].forEach(x => {
        add(g, rbox(0.075, 0.2, 0.42, 0.034, 2), cushion, x, 0.49, 0.03);
        add(g, cyl(0.04, 0.04, 0.02, 12), frame, x, 0.55, 0.245, Math.PI / 2);
      });
      return bake(g);
    }

    if (style === 'crossback') {
      // Bentwood hoop: back legs and top rail are one continuous curve
      add(g, tube([[-0.2, 0, -0.25], [-0.19, 0.45, -0.19], [-0.18, 0.8, -0.23], [-0.1, 0.93, -0.25], [0.1, 0.93, -0.25], [0.18, 0.8, -0.23], [0.19, 0.45, -0.19], [0.2, 0, -0.25]], 0.016, 36, 7), frame);
      [1, -1].forEach(s => add(g, tube([[-0.17 * s, 0.48, -0.19], [0, 0.68, -0.195 - 0.012 * s], [0.15 * s, 0.88, -0.24]], 0.01, 10, 6), frame));
      add(g, ball(0.018, 8, 6), frame, 0, 0.68, -0.195);
      [-0.18, 0.18].forEach(x => add(g, rod([x * 1.02, 0, 0.18], [x * 0.8, 0.44, 0.13], 0.016, 7), frame));
      add(g, cyl(0.225, 0.215, 0.035, 20), frame, 0, 0.445, -0.01);
      add(g, lathe([[0.2, 0], [0.205, 0.008], [0.2, 0.03], [0.17, 0.046], [0, 0.05]], 20), cushion, 0, 0.462, -0.01);
      add(g, rod([-0.165, 0.2, 0.157], [0.165, 0.2, 0.157], 0.009), frame);
      [-1, 1].forEach(s => add(g, rod([0.163 * s, 0.24, 0.153], [0.195 * s, 0.24, -0.215], 0.009), frame));
      sashAt = [0.72, -0.225, 0.17];
    } else if (style === 'modern_dining') {
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) =>
        add(g, rod([0.22 * sx, 0, 0.22 * sz], [0.13 * sx, 0.42, 0.13 * sz], 0.012, 7), frame));
      add(g, rbox(0.32, 0.025, 0.32, 0.01), frame, 0, 0.42, 0);
      add(g, rbox(0.47, 0.075, 0.45, 0.035, 2), cushion, 0, 0.465, 0.01);
      const shell = (z, flip) => sheet(12, 6, (a, v) => {
        const u = flip ? 1 - a : a, edge = Math.abs(u - 0.5) * 2;
        return [(u - 0.5) * (0.5 - 0.06 * v), 0.47 + v * (0.4 - 0.07 * edge * edge), z + 0.13 * edge * edge - 0.07 * v];
      });
      add(g, shell(-0.19, false), cushion);
      add(g, shell(-0.215, true), cushion);
    } else {
      // Chiavari: turned bamboo-style legs, stretchers and a spindle back
      const joints = (h, r) => {
        const pts = [[r * 0.75, 0]];
        for (let i = 1; i < 4; i++) { const y = h * i / 4; pts.push([r * 0.85, y - 0.014], [r * 1.35, y], [r * 0.85, y + 0.014]); }
        return pts.concat([[r, h]]);
      };
      [-0.175, 0.175].forEach(x => {
        add(g, lathe(joints(0.44, 0.0135), 7), frame, x, 0, 0.175);
        add(g, lathe(joints(0.92, 0.0135), 7), frame, x, 0, -0.17, -0.06);
        [0.14, 0.25].forEach(y => add(g, rod([x, y, 0.175], [x, y, -0.18], 0.007, 5), frame));
      });
      [0.17, 0.28].forEach(y => add(g, rod([-0.175, y, 0.175], [0.175, y, 0.175], 0.007, 5), frame));
      add(g, rod([-0.175, 0.2, -0.185], [0.175, 0.2, -0.185], 0.007, 5), frame);
      add(g, rbox(0.41, 0.03, 0.4, 0.012), frame, 0, 0.435, 0);
      add(g, rbox(0.385, 0.05, 0.375, 0.024, 2), cushion, 0, 0.472, 0);
      [[0.6, -0.206], [0.83, -0.22], [0.9, -0.224]].forEach(([y, z]) => add(g, rod([-0.175, y, z], [0.175, y, z], 0.0105, 6), frame));
      for (let i = -2; i <= 2; i++) add(g, rod([i * 0.058, 0.6, -0.206], [i * 0.058, 0.83, -0.22], 0.0065, 5), frame);
      sashAt = [0.71, -0.213, 0.185];
    }

    // Sash: a band round the back with a bow and two tails behind the chair
    if (sashColor !== null && sashAt) {
      const [y, z, half] = sashAt, sash = fabric(sashColor, 0.55);
      add(g, rbox(half * 2 + 0.05, 0.085, 0.045, 0.02), sash, 0, y, z);
      [-1, 1].forEach(s => {
        add(g, ball(1, 8, 6), sash, 0.065 * s, y + 0.012, z - 0.045, 0, 0, 0.3 * s).scale.set(0.062, 0.038, 0.022);
        add(g, sheet(2, 5, (u, v) => [s * (0.012 + v * 0.06) + (u - 0.5) * (0.035 + v * 0.045), y - v * 0.3, z - 0.035 - 0.02 * Math.sin(v * 5)]), sash);
      });
      add(g, ball(0.02, 8, 6), sash, 0, y, z - 0.05);
    }
    return bake(g);
  }

  // ------------------------------------------------------------------- tables
  // Distance from centre to table edge at angle a, for each supported shape.
  function outline(shape, radius) {
    if (shape === 'rectangular' || shape === 'square') {
      const hx = shape === 'square' ? radius : radius * 1.25, hz = shape === 'square' ? radius : radius * 0.6;
      return a => Math.pow(Math.pow(Math.abs(Math.cos(a)) / hx, 14) + Math.pow(Math.abs(Math.sin(a)) / hz, 14), -1 / 14);
    }
    return () => radius;
  }

  // Tablecloth falling to the floor in pleats that deepen towards the hem.
  function clothGeometry(edge, height, pleats, flare = 0.07) {
    const N = 720, along = [0];
    const at = i => { const a = i / N * Math.PI * 2; return [Math.cos(a) * edge(a), Math.sin(a) * edge(a)]; };
    for (let i = 1; i <= N; i++) along.push(along[i - 1] + Math.hypot(at(i)[0] - at(i - 1)[0], at(i)[1] - at(i - 1)[1]));
    const angleAt = u => {
      const target = Math.min(1, u) * along[N];
      let i = 1;
      while (i < N && along[i] < target) i++;
      return (i - 1 + (target - along[i - 1]) / (along[i] - along[i - 1])) / N * Math.PI * 2;
    };
    return sheet(pleats * 5, 6, (u, v) => {
      const a = -angleAt(u), drop = 1 - v;
      const r = edge(a) + Math.pow(drop, 0.8) * (flare * 0.6 + flare * 0.55 * Math.sin(u * Math.PI * 2 * pleats));
      return [Math.cos(a) * r, 0.012 + v * (height - 0.012), Math.sin(a) * r];
    });
  }

  function topGeometry(edge, seg = 72) {
    const g = sheet(seg, 1, (u, v) => {
      const a = -u * Math.PI * 2, r = edge(a) * (1 - v);
      return [Math.cos(a) * r, 0, Math.sin(a) * r];
    });
    g.userData.metric = false; // round about the middle: the weave must go straight across
    return g;
  }

  function placeSetting(g, m, x, y, z, rot) {
    const s = new THREE.Group();
    s.position.set(x, y, z);
    s.rotation.y = rot;
    add(s, lathe([[0.155, 0], [0.155, 0.012], [0.15, 0.006], [0, 0.004]], 18), m.gold);
    add(s, lathe([[0.09, 0.008], [0.128, 0.026], [0.085, 0.013], [0, 0.012]], 18), m.china);
    add(s, lathe([[0.045, 0.014], [0.03, 0.05], [0.035, 0.07], [0, 0.13]], 6), m.napkin);
    add(s, box(0.012, 0.004, 0.17), m.steel, 0.185, 0.006, 0);
    add(s, box(0.012, 0.004, 0.17), m.steel, -0.185, 0.006, 0);
    add(s, lathe([[0.03, 0], [0.004, 0.006], [0.004, 0.075], [0.032, 0.11], [0.028, 0.165]], 9), m.glass, 0.13, 0.002, -0.17);
    g.add(s);
  }

  function table({ shape = 'round', radius = 0.9, height = 0.76, clothColor = 0xfdfbf7, roughness = 0.7, metalness = 0.05,
    glassTop = false, napkinColor = 0x721121, flowers = [0x9f1d35, 0xffd5e0], seats = 0 } = {}) {
    const g = new THREE.Group();
    const m = { gold: metal(GOLD), china: solid(0xffffff, 0.25), napkin: fabric(napkinColor, 0.8, null), steel: metal(0xd8dce2, 0.2), glass: glass(0.32) };
    const edge = outline(shape, radius);

    if (glassTop) {
      const top = glass(0.35, 0xdff3f5);
      top.side = THREE.DoubleSide; // its faces point down
      add(g, topGeometry(edge), top, 0, height, 0);
      const ring = [];
      for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; ring.push([Math.cos(a) * edge(a), height, Math.sin(a) * edge(a)]); }
      add(g, tube(ring, 0.014, 80, 6, true), m.gold);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2, r = Math.min(edge(0), edge(Math.PI / 2));
        add(g, tube([[Math.cos(a) * r * 0.6, 0, Math.sin(a) * r * 0.6], [Math.cos(a + 0.5) * r * 0.22, height * 0.5, Math.sin(a + 0.5) * r * 0.22], [Math.cos(a + 1) * r * 0.7, height - 0.01, Math.sin(a + 1) * r * 0.7]], 0.014, 14, 6), m.gold);
      }
    } else {
      const cloth = fabric(clothColor, roughness);
      cloth.metalness = metalness * 0.45;
      add(g, clothGeometry(edge, height, Math.round(16 + radius * 10)), cloth);
      add(g, topGeometry(edge), cloth, 0, height, 0);
    }

    // One place setting per seat, lined up with the chairs
    if (radius >= 0.6) {
      for (let i = 0; i < seats; i++) {
        const a = i / seats * Math.PI * 2, r = edge(a) - 0.2;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        // Straight edges: square the setting up to the side it sits on
        const onX = Math.abs(x) / edge(0) > Math.abs(z) / edge(Math.PI / 2);
        const rot = shape === 'round' ? Math.PI / 2 - a : (onX ? Math.sign(x) * Math.PI / 2 : (z > 0 ? 0 : Math.PI));
        placeSetting(g, m, x, height + 0.003, z, rot);
      }
    }

    // Centrepiece: raised gold vase, flower dome and candles
    const k = Math.min(1.5, Math.max(0.6, Math.min(edge(0), edge(Math.PI / 2)) / 0.9));
    add(g, lathe([[0.075, 0], [0.08, 0.012], [0.02, 0.03], [0.016, 0.13], [0.03, 0.17], [0.065, 0.21], [0.075, 0.25]], 14), m.gold, 0, height, 0).scale.setScalar(k);
    const kit = flowerKit(flowers[0], flowers[1], 11);
    kit.bloom = bloomGeometry(8, 5);
    bouquet(g, kit, height + 0.31 * k, 0.15 * k, 18, 0.05 * k);
    const wax = solid(0xfff8ea, 0.6), flame = glow(0xffc86b, 1.8);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.4, x = Math.cos(a) * 0.24 * k, z = Math.sin(a) * 0.24 * k;
      add(g, lathe([[0.03, 0], [0.03, 0.006], [0.012, 0.012], [0.014, 0.03]], 8), m.gold, x, height, z);
      add(g, cyl(0.011, 0.011, 0.12, 7), wax, x, height + 0.09, z);
      add(g, lathe([[0, 0], [0.007, 0.01], [0, 0.035]], 6), flame, x, height + 0.15, z);
    }
    return bake(g);
  }

  function buffet({ shape = 'rectangular', clothColor = 0xfdfbf7 } = {}) {
    const g = new THREE.Group();
    const L = shape === 'square' ? 2.0 : 4.0, D = shape === 'square' ? 2.0 : 1.2, H = 0.9;
    const edge = a => Math.pow(Math.pow(Math.abs(Math.cos(a)) / (L / 2), 20) + Math.pow(Math.abs(Math.sin(a)) / (D / 2), 20), -1 / 20);
    const cloth = fabric(clothColor), steel = metal(0xd6dade, 0.18), gold = metal(GOLD), food = solid(0xb5651d, 0.8);
    add(g, clothGeometry(edge, H, shape === 'square' ? 32 : 44, 0.05), cloth);
    add(g, topGeometry(edge, 160), cloth, 0, H, 0);

    const dishes = shape === 'square' ? 2 : 4, step = (L - 0.9) / dishes;
    for (let i = 0; i < dishes; i++) {
      const x = -(L - 0.9) / 2 + step * (i + 0.5);
      add(g, rbox(0.6, 0.07, 0.4, 0.02), steel, x, H + 0.19, 0);
      add(g, box(0.54, 0.01, 0.34), food, x, H + 0.226, 0);
      [[-0.26, -0.16], [0.26, -0.16], [-0.26, 0.16], [0.26, 0.16]].forEach(([dx, dz]) => add(g, rod([x + dx, H, dz], [x + dx * 0.95, H + 0.17, dz], 0.009), gold));
      // Roll-top lid, open towards the guests
      add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.58, 18, 1, true, -0.2, Math.PI * 0.72), new THREE.MeshStandardMaterial({ color: 0xd6dade, metalness: 0.9, roughness: 0.18, side: THREE.DoubleSide }), x, H + 0.23, 0, 0, 0, Math.PI / 2);
      add(g, rod([x - 0.1, H + 0.45, 0.02], [x + 0.1, H + 0.45, 0.02], 0.011), gold);
      add(g, cyl(0.035, 0.035, 0.045, 10), steel, x, H + 0.024, 0);
      add(g, lathe([[0, 0], [0.014, 0.015], [0, 0.05]], 6), glow(0x6db7ff, 1.2), x, H + 0.05, 0);
    }
    const china = solid(0xffffff, 0.25);
    for (let i = 0; i < 12; i++) add(g, lathe([[0.08, 0], [0.13, 0.014], [0.08, 0.004], [0, 0.003]], 18), china, L / 2 - 0.27, H + 0.004 + i * 0.009, 0.1);
    const flowers = new THREE.Group();
    add(flowers, lathe([[0.07, 0], [0.03, 0.03], [0.05, 0.16], [0.09, 0.24]], 14), gold);
    bouquet(flowers, flowerKit(0xffffff, 0xffd5e0, 5), 0.34, 0.19, 22, 0.06);
    flowers.position.set(-L / 2 + 0.27, H, 0);
    g.add(flowers);
    return bake(g);
  }

  // --------------------------------------------------------------- chandeliers
  const drop = (r, h) => lathe([[0, -h], [r, -h * 0.68], [0, 0]], 6);

  function chandelier({ style = 'cascading' } = {}) {
    const g = new THREE.Group();
    const gold = metal(GOLD, 0.18), cr = crystal(), warm = glow(0xffe2a8, 1.7);
    add(g, lathe([[0, -0.1], [0.06, -0.09], [0.12, -0.05], [0.3, -0.035], [0.34, 0]], 28), gold);

    if (style === 'modern_rings') {
      [[1.8, -0.55, 0.1, 0.06], [1.25, -1.0, -0.12, -0.08], [0.72, -1.45, 0.05, 0.12]].forEach(([r, y, tx, tz]) => {
        const ring = new THREE.Group();
        ring.position.y = y;
        ring.rotation.set(tx, 0, tz);
        // Flat gold band with a glowing channel on the inside and underside
        add(ring, lathe([[r - 0.02, -0.05], [r + 0.02, -0.05], [r + 0.02, 0.05], [r - 0.02, 0.05]], 72), gold);
        add(ring, lathe([[r - 0.024, -0.036], [r - 0.024, 0.036]], 72), new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffe2a8, emissiveIntensity: 1.8, side: THREE.DoubleSide }));
        add(ring, new THREE.TorusGeometry(r, 0.014, 6, 72), warm, 0, -0.052, 0, Math.PI / 2);
        g.add(ring);
        ring.updateMatrixWorld(true);
        for (let k = 0; k < 4; k++) {
          const a = k / 4 * Math.PI * 2 + 0.4;
          const p = ring.localToWorld(new THREE.Vector3(Math.cos(a) * r, 0.05, Math.sin(a) * r));
          add(g, rod([Math.cos(a) * 0.2, -0.04, Math.sin(a) * 0.2], [p.x, p.y, p.z], 0.005, 4), gold);
        }
      });
    } else if (style === 'sputnik') {
      add(g, rod([0, -0.08, 0], [0, -1.1, 0], 0.02, 8), gold);
      add(g, ball(0.2, 20, 14), gold, 0, -1.2, 0);
      const n = 26, dir = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996;
        if (y > 0.88) continue;
        dir.set(Math.cos(a) * r, y, Math.sin(a) * r);
        const len = i % 2 ? 1.25 : 0.95, tip = dir.clone().multiplyScalar(len).add(new THREE.Vector3(0, -1.2, 0));
        add(g, rod([0, -1.2, 0], tip.toArray(), 0.011, 6), gold);
        add(g, ball(0.034, 8, 6), gold, tip.x, tip.y, tip.z);
        const bulb = tip.clone().addScaledVector(dir, 0.075);
        add(g, ball(0.062, 12, 8), warm, bulb.x, bulb.y, bulb.z);
      }
    } else if (style === 'lantern') {
      // Six-sided Moroccan lantern cluster: one large, four small
      const lantern = (x, y, z, s) => {
        const l = new THREE.Group();
        const pts = [[0.05, 0.62], [0.2, 0.42], [0.36, 0.2], [0.36, -0.25], [0.14, -0.55]];
        add(l, lathe(pts, 6), new THREE.MeshStandardMaterial({ color: 0xffd68f, emissive: 0xffae42, emissiveIntensity: 0.55, roughness: 0.3, transparent: true, opacity: 0.55, side: THREE.DoubleSide, flatShading: true }));
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2, p = pts.map(([r, py]) => [Math.sin(a) * r, py, Math.cos(a) * r]);
          for (let j = 0; j < p.length - 1; j++) add(l, rod(p[j], p[j + 1], 0.013, 5), gold);
          const b = (i + 1) / 6 * Math.PI * 2;
          [[0.36, 0.2], [0.36, -0.25], [0.2, 0.42], [0.14, -0.55]].forEach(([r, py]) => add(l, rod([Math.sin(a) * r, py, Math.cos(a) * r], [Math.sin(b) * r, py, Math.cos(b) * r], 0.013, 5), gold));
          [[0.2, -0.25], [-0.25, 0.2]].forEach(([y1, y2]) => add(l, rod([Math.sin(a) * 0.36, y1, Math.cos(a) * 0.36], [Math.sin(b) * 0.36, y2, Math.cos(b) * 0.36], 0.007, 4), gold));
        }
        add(l, lathe([[0.09, 0.6], [0.05, 0.7], [0.02, 0.76], [0, 0.8]], 10), gold);
        add(l, lathe([[0, -0.72], [0.04, -0.64], [0.02, -0.6], [0.15, -0.55]], 10), gold);
        add(l, ball(0.09, 10, 8), warm);
        l.scale.setScalar(s);
        l.position.set(x, y, z);
        g.add(l);
        add(g, rod([x * 0.25, -0.05, z * 0.25], [x, y + 0.78 * s, z], 0.008, 5), gold);
      };
      lantern(0, -1.5, 0, 1);
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.78; lantern(Math.cos(a) * 0.95, i % 2 ? -0.95 : -1.25, Math.sin(a) * 0.95, 0.55); }
    } else if (style === 'classic_crystal') {
      add(g, lathe([[0, -1.3], [0.12, -1.2], [0.05, -1.12], [0.08, -1.02], [0.17, -0.86], [0.13, -0.72], [0.04, -0.56], [0.09, -0.46], [0.02, -0.4], [0.02, -0.08]], 18), gold);
      const arms = (n, reach, y, lift) => {
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), at = (r, py) => [c * r, py, s * r];
          add(g, tube([at(0.1, y), at(reach * 0.4, y - 0.24), at(reach * 0.8, y - 0.18), at(reach, y + lift)], 0.017, 16, 6), gold);
          const [x, , z] = at(reach, 0), top = y + lift;
          add(g, lathe([[0.02, 0], [0.09, 0.03], [0.1, 0.045]], 10), gold, x, top, z);
          add(g, cyl(0.02, 0.02, 0.15, 8), solid(0xfffaf0, 0.5), x, top + 0.11, z);
          add(g, lathe([[0, 0], [0.018, 0.025], [0, 0.085]], 7), warm, x, top + 0.185, z);
          for (let k = 0; k < 4; k++) { const b = k / 4 * Math.PI * 2; add(g, drop(0.018, 0.12), cr, x + Math.cos(b) * 0.09, top + 0.03, z + Math.sin(b) * 0.09); }
          // Crystal swag to the next arm
          const next = (i + 1) / n * Math.PI * 2;
          for (let k = 1; k < 8; k++) {
            const t = k / 8, bx = c * (1 - t) + Math.cos(next) * t, bz = s * (1 - t) + Math.sin(next) * t;
            add(g, new THREE.OctahedronGeometry(0.022, 0), cr, bx * reach, top - 0.24 * Math.sin(t * Math.PI), bz * reach);
          }
        }
      };
      arms(8, 1.2, -0.95, 0.1);
      arms(5, 0.68, -0.6, 0.12);
      add(g, ball(0.13, 8, 6), cr, 0, -1.42, 0);
    } else {
      // Cascading: crystal curtains on five gold tiers around a lit core
      add(g, lathe([[0.05, -1.7], [0.05, -0.55], [0.1, -0.42], [0.03, -0.35], [0.03, -0.08]], 14), gold);
      const tiers = [[1.7, -0.42, 40, 0.42], [1.3, -0.82, 32, 0.4], [0.92, -1.2, 24, 0.38], [0.56, -1.56, 16, 0.36], [0.26, -1.9, 9, 0.34]];
      tiers.forEach(([r, y, n, len], t) => {
        add(g, lathe([[r - 0.02, y - 0.03], [r + 0.025, y - 0.03], [r + 0.045, y], [r + 0.025, y + 0.035], [r - 0.02, y + 0.03]], 48), gold);
        for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + t * 0.4; add(g, rod([Math.cos(a) * 0.05, y + 0.06, Math.sin(a) * 0.05], [Math.cos(a) * r, y, Math.sin(a) * r], 0.01, 5), gold); }
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
          add(g, new THREE.OctahedronGeometry(0.024, 0), cr, x, y - 0.06, z);
          add(g, new THREE.OctahedronGeometry(0.02, 0), cr, x, y - 0.115, z);
          add(g, drop(0.036, len - 0.12 + (i % 2) * 0.05), cr, x, y - 0.13, z);
        }
        const lamps = Math.max(3, Math.round(r * 6));
        for (let i = 0; i < lamps; i++) { const a = (i + 0.5) / lamps * Math.PI * 2; add(g, ball(0.035, 8, 6), warm, Math.cos(a) * r * 0.82, y + 0.03, Math.sin(a) * r * 0.82); }
      });
      add(g, drop(0.09, 0.34), cr, 0, -1.95, 0);
    }
    return bake(g);
  }

  // --------------------------------------------------------------- stage sofa
  function sofaUnit({ width: w, depth: d, grand, fabricColor, frameColor }) {
    const g = new THREE.Group();
    const gold = metal(frameColor, 0.2), cloth = fabric(fabricColor, 0.62, 'velvet'), accent = fabric(GOLD, 0.45);
    const seatY = 0.3;

    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const x = sx * (w / 2 - 0.09), z = sz * (d / 2 - 0.09);
      add(g, tube([[x + sx * 0.05, 0.015, z + sz * 0.05], [x - sx * 0.005, 0.09, z], [x + sx * 0.035, 0.17, z + sz * 0.03], [x, 0.25, z]], 0.026, 10, 7), gold);
      add(g, ball(0.038, 9, 7), gold, x + sx * 0.05, 0.034, z + sz * 0.05);
    });
    add(g, rbox(w, 0.085, d, 0.022, 2), gold, 0, seatY - 0.03, 0);
    // Scalloped apron along the front rail
    const waves = Math.max(3, Math.round(w / 0.3));
    add(g, sheet(waves * 6, 2, (u, v) => [(u - 0.5) * (w - 0.1), seatY - 0.06 - (1 - v) * (0.03 + 0.045 * Math.abs(Math.sin(u * Math.PI * waves))), d / 2 + 0.004]), new THREE.MeshStandardMaterial({ color: frameColor, metalness: 0.9, roughness: 0.2, side: THREE.DoubleSide }));

    const cushions = w > 1.6 ? 2 : 1, cw = (w - 0.26) / cushions;
    for (let i = 0; i < cushions; i++) add(g, rbox(cw - 0.012, 0.17, d - 0.2, 0.06, 3), cloth, -(w - 0.26) / 2 + cw * (i + 0.5), seatY + 0.095, 0.06);

    // Arched, diamond-tufted back
    const bw = w - 0.12, base = grand ? 0.72 : 0.68, rise = grand ? 0.42 : 0.34, z0 = -d / 2 + 0.09;
    const top = u => base + rise * Math.pow(Math.sin(Math.PI * u), 1.6);
    const cols = Math.max(3, Math.round(bw / 0.17)), rows = 5;
    const bulge = (u, v) => 0.075 * Math.pow(Math.min(1, 6 * Math.min(u, 1 - u, v + 0.05, 1 - v)), 0.5)
      - 0.03 * Math.pow(Math.abs(Math.cos(Math.PI * (u * cols + v * rows) / 2 * 1) * Math.cos(Math.PI * (u * cols - v * rows) / 2)), 6);
    add(g, sheet(cols * 6, 26, (u, v) => [(u - 0.5) * bw, seatY + 0.02 + v * top(u), z0 + bulge(u, v)]), cloth);
    add(g, sheet(16, 4, (u, v) => [(0.5 - u) * bw, seatY + 0.02 + v * top(1 - u), z0 - 0.04]), cloth);
    const rim = [];
    for (let i = 0; i <= 18; i++) rim.push([(i / 18 - 0.5) * bw, seatY + 0.02 + top(i / 18), z0]);
    add(g, tube([[-bw / 2, seatY, z0], ...rim, [bw / 2, seatY, z0]], 0.034, 52, 8), gold);

    // Crown crest: a fan of petals with a pair of scrolls
    const cy = seatY + 0.04 + top(0.5), k = grand ? 1 : 0.65;
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.36, len = (0.2 - Math.abs(i) * 0.022) * k;
      add(g, ball(1, 8, 6), gold, Math.sin(a) * len * 0.72, cy + Math.cos(a) * len * 0.72, z0, 0, 0, -a).scale.set(0.03 * k, len * 0.62, 0.022);
    }
    add(g, ball(0.036 * k, 12, 8), new THREE.MeshStandardMaterial({ color: 0xa3122f, roughness: 0.15, metalness: 0.2 }), 0, cy + 0.035 * k, z0 + 0.034);
    const scroll = (s, turns, size) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * Math.PI * 2 * turns, r = size * (1 - t * 0.82); pts.push([s * Math.cos(a) * r, Math.sin(a) * r, 0]); }
      return tube(pts, size * 0.17, 40, 6);
    };
    [-1, 1].forEach(s => add(g, scroll(s, 1.4, 0.1 * k), gold, s * 0.27 * k, cy + 0.015, z0));

    // Padded arms ending in carved scrolls
    [-1, 1].forEach(s => {
      const x = s * (w / 2 - 0.075);
      add(g, rbox(0.12, 0.3, d - 0.16, 0.05, 2), cloth, x, seatY + 0.17, 0);
      add(g, cyl(0.075, 0.075, d - 0.12, 16), cloth, x, seatY + 0.34, 0, Math.PI / 2);
      add(g, cyl(0.082, 0.082, 0.02, 18), gold, x, seatY + 0.34, d / 2 - 0.055, Math.PI / 2);
      add(g, scroll(s, 1.6, 0.062), gold, x, seatY + 0.34, d / 2 - 0.04);
      add(g, tube([[x, seatY + 0.27, d / 2 - 0.05], [x + s * 0.02, seatY + 0.13, d / 2 - 0.06], [x, seatY - 0.02, d / 2 - 0.02]], 0.02, 10, 6), gold);
    });

    if (grand) [-1, 1].forEach(s => {
      const x = s * (w / 2 - 0.33);
      add(g, rbox(0.34, 0.34, 0.12, 0.055, 2), accent, x, seatY + 0.36, z0 + 0.19, -0.28, -s * 0.25, s * 0.12);
      add(g, cyl(0.075, 0.075, 0.34, 14), accent, s * (w / 2 - 0.23), seatY + 0.25, 0.12, Math.PI / 2);
      add(g, lathe([[0, 0], [0.035, 0.01], [0.012, 0.03], [0.026, 0.085]], 8), gold, s * (w / 2 - 0.23), seatY + 0.25, 0.29, Math.PI / 2);
    });
    return bake(g);
  }

  function sofa({ count = 1, fabricColor = 0xfdfbf7, frameColor = GOLD } = {}) {
    const g = new THREE.Group();
    const put = (opts, x, z, ry) => { const u = sofaUnit({ ...opts, fabricColor, frameColor }); u.position.set(x, 0, z); u.rotation.y = ry; g.add(u); };
    put({ width: 2.4, depth: 0.85, grand: true }, 0, 0, 0);
    if (count >= 2) put({ width: 0.92, depth: 0.8, grand: false }, -1.95, 0.22, 0.32);
    if (count >= 3) put({ width: 0.92, depth: 0.8, grand: false }, 1.95, 0.22, -0.32);
    if (count === 2) g.children.forEach(u => { u.position.x += 0.6; }); // keep the pair centred on the stage
    return bake(g);
  }

  // ------------------------------------------------------------- floral arches
  function floralArch({ archType = 'double_corinthian_arch', stageWidth = 12, primary = 0xffffff, secondary = 0xffe4e6 } = {}) {
    const g = new THREE.Group();
    const gold = metal(GOLD, 0.2), stone = solid(0xf7f1e4, 0.45), kit = flowerKit(primary, secondary, 97);
    const flower = (x, y, z, size = 0.13, spread = 0.12) => placeFlower(g, kit, x, y, z, size, spread);

    if (archType === 'monumental_circle') {
      const R = 2.5, cy = R + 0.12, at = (a, r = R) => [Math.cos(a) * r, cy + Math.sin(a) * r];
      add(g, new THREE.TorusGeometry(R, 0.06, 10, 90), gold, 0, cy, 0);
      add(g, new THREE.TorusGeometry(R - 0.22, 0.025, 8, 90), gold, 0, cy, 0);
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; add(g, rod([...at(a), 0], [...at(a, R - 0.22), 0], 0.012, 5), gold); }
      add(g, rbox(2.6, 0.14, 0.7, 0.03), gold, 0, 0.07, 0);
      // Asymmetric garland: heavy at lower left, thinning over the top
      for (let i = 0; i < 150; i++) {
        const t = Math.pow(i / 150, 1.35), a = Math.PI * 1.42 - t * Math.PI * 1.15, [x, y] = at(a);
        flower(x, Math.max(0.12, y), 0.05, 0.15 - t * 0.05, 0.3 - t * 0.17);
      }
      for (let i = 0; i < 40; i++) { const a = -Math.PI * 0.42 + i / 40 * 0.7, [x, y] = at(a); flower(x, y, 0.05, 0.12, 0.2); }
      return bake(g);
    }

    if (archType === 'floral_canopy') {
      // Four-pillar mandap around the sofa. The sofa sits about 2 m in front of z = 0.
      const hx = Math.min(3, stageWidth * 0.32), z0 = 0.35, z1 = 3.5, H = 3.7, mid = (z0 + z1) / 2;
      const drape = fabric(0xfff6e6, 0.8);
      [[-hx, z0], [hx, z0], [-hx, z1], [hx, z1]].forEach(([x, z], c) => {
        add(g, lathe([[0.24, 0], [0.24, 0.1], [0.17, 0.16], [0.12, 0.26], [0.17, 0.4], [0.1, 0.55], [0.095, 2.9], [0.14, 3.0], [0.1, 3.08], [0.2, 3.4], [0.22, H]], 18), gold, x, 0, z);
        for (let i = 0; i < 34; i++) { const a = i * 0.62; flower(x + Math.cos(a) * 0.15, 0.75 + i * 0.066, z + Math.sin(a) * 0.15, 0.085, 0.03); }
        for (let i = 0; i < 14; i++) flower(x, H - 0.05, z, 0.14, 0.26);
      });
      const sides = [[[-hx, z0], [hx, z0]], [[-hx, z1], [hx, z1]], [[-hx, z0], [-hx, z1]], [[hx, z0], [hx, z1]]];
      sides.forEach(([[ax, az], [bx, bz]]) => {
        add(g, rod([ax, H, az], [bx, H, bz], 0.07, 8), gold);
        const n = 3, lx = bx - ax, lz = bz - az;
        for (let s = 0; s < n; s++) add(g, sheet(14, 5, (u, v) => {
          const t = (s + u) / n, sag = Math.sin(Math.PI * u), fold = 0.05 * Math.sin(v * 9);
          return [ax + lx * t + (lz ? fold : 0), H - 0.05 - (1 - v) * (0.16 + 0.42 * sag), az + lz * t + (lx ? fold : 0)];
        }), drape);
        for (let i = 0; i <= 26; i++) { const t = i / 26; flower(ax + lx * t, H + 0.08, az + lz * t, 0.12, 0.09); }
      });
      // Onion dome and finial
      const dome = add(g, lathe([[1, 0], [1.05, 0.18], [0.92, 0.5], [0.6, 0.85], [0.25, 1.1], [0.08, 1.32], [0, 1.4]], 32), new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.6, side: THREE.DoubleSide }), 0, H + 0.05, mid);
      dome.scale.set(hx * 0.92, 1, (z1 - z0) / 2 * 0.92);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, rib = [[1, 0], [1.05, 0.18], [0.92, 0.5], [0.6, 0.85], [0.25, 1.1], [0.08, 1.32]];
        add(g, tube(rib.map(([r, y]) => [Math.cos(a) * r * hx * 0.93, H + 0.05 + y, mid + Math.sin(a) * r * (z1 - z0) / 2 * 0.93]), 0.02, 18, 5), gold);
      }
      add(g, lathe([[0.1, 0], [0.16, 0.12], [0.05, 0.24], [0.1, 0.34], [0.02, 0.46], [0, 0.72]], 14), gold, 0, H + 1.38, mid);
      return bake(g);
    }

    // Double Corinthian columns with an entablature and garlands
    const cx = Math.min(stageWidth * 0.4, 4.6), H = 4.3;
    [-cx, cx].forEach(x => {
      add(g, rbox(0.86, 0.22, 0.86, 0.02), stone, x, 0.11, 0);
      add(g, lathe([[0.4, 0.22], [0.4, 0.3], [0.33, 0.34], [0.36, 0.42], [0.29, 0.48]], 28), gold, x, 0, 0);
      // Fluted shaft with a slight taper
      add(g, sheet(96, 4, (u, v) => {
        const a = -u * Math.PI * 2, r = (0.275 - 0.045 * v) * (1 - 0.055 * Math.pow(Math.abs(Math.sin(a * 12)), 0.6));
        return [Math.cos(a) * r, 0.46 + v * (H - 1.0), Math.sin(a) * r];
      }), stone, x, 0, 0);
      add(g, lathe([[0.24, H - 0.56], [0.28, H - 0.52], [0.24, H - 0.48], [0.25, H - 0.3], [0.38, H - 0.06]], 24), gold, x, 0, 0);
      for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) {
        const a = (i + row * 0.5) / 8 * Math.PI * 2, lf = new THREE.Group();
        lf.position.set(x, H - 0.5 + row * 0.16, 0);
        lf.rotation.y = a;
        add(lf, tube([[0, 0, 0.24], [0, 0.17, 0.28], [0, 0.25, 0.36], [0, 0.21, 0.42]], 0.032, 8, 5), gold);
        g.add(lf);
      }
      add(g, rbox(0.84, 0.09, 0.84, 0.02), gold, x, H, 0);
      for (let i = 0; i < 54; i++) { const a = i * 0.52, y = 0.75 + i * 0.054; flower(x + Math.cos(a) * 0.31, y, Math.sin(a) * 0.31, 0.1, 0.05); }
    });
    [[0.2, 0.62, stone, 0.15], [0.16, 0.52, stone, 0.33], [0.07, 0.74, gold, 0.45]].forEach(([h, d, mat, y]) => add(g, rbox(cx * 2 + d + 0.25, h, d, 0.015), mat, 0, H + y, 0));
    for (let i = 0; i < 120; i++) { const t = i / 119; flower(-cx + t * cx * 2, H + 0.56 + 0.22 * Math.sin(t * Math.PI), 0.08, 0.15, 0.16); }
    // Three hanging garlands
    for (let s = 0; s < 3; s++) for (let i = 0; i <= 30; i++) {
      const u = i / 30, x = -cx + (s + u) / 3 * cx * 2;
      flower(x, H + 0.05 - 0.62 * Math.sin(Math.PI * u), 0.34, 0.09, 0.035);
    }
    return bake(g);
  }

  // ----------------------------------------------------------------- curtains
  function curtains({ width = 12, drop: H = 6.5, color = 0x721121, style = 'swag_valance', sheer = true } = {}) {
    const g = new THREE.Group();
    const velvet = fabric(color, 0.85, 'velvet'), gold = metal(GOLD, 0.2), W = width * 0.98;

    // Pleated panel. tie = 0..1 height of the tieback, dir = side it is pulled to.
    const panel = (cx, w, mat, z, tie, dir, pleats, depth) => add(g, sheet(pleats * 6, 22, (u, v) => {
      const pinch = tie ? 1 - 0.68 * Math.exp(-Math.pow((v - tie) / 0.17, 2)) : 1;
      const shift = tie ? dir * w * 0.33 * Math.exp(-Math.pow((v - tie) / 0.2, 2)) : 0;
      return [cx + shift + (u - 0.5) * w * pinch, 0.02 + v * (H - 0.02), z + depth * Math.sin(u * Math.PI * 2 * pleats) * (0.6 + 0.4 * pinch)];
    }), mat);

    add(g, rod([-W / 2 - 0.1, H, 0], [W / 2 + 0.1, H, 0], 0.045, 10), gold);
    [-1, 1].forEach(s => add(g, lathe([[0.03, 0], [0.09, 0.06], [0.05, 0.12], [0.02, 0.2], [0, 0.26]], 12), gold, s * (W / 2 + 0.1), H, 0, 0, 0, -s * Math.PI / 2));

    if (sheer) panel(0, W * 0.97, fabric(0xfbf4e8, 0.75), -0.12, 0, 0, 40, 0.035);

    const side = width * 0.17;
    const tied = (cx, w, dir) => {
      const tie = 0.36;
      panel(cx, w, velvet, 0.08, tie, dir, 9, 0.075);
      const tx = cx + dir * w * 0.33, ty = H * tie;
      add(g, new THREE.TorusGeometry(1, 0.13, 8, 26), gold, tx, ty, 0.08, Math.PI / 2, 0, 0).scale.set(w * 0.19, 0.16, 0.22);
      add(g, lathe([[0.055, -0.2], [0.028, 0.03], [0.045, 0.06], [0.035, 0.1], [0, 0.12]], 10), gold, tx - dir * 0.05, ty - 0.18, 0.27);
    };
    if (style !== 'sheer_waterfall') {
      tied(-W / 2 + side / 2, side, -1);
      tied(W / 2 - side / 2, side, 1);
    }
    if (style === 'pillar_drapes') { tied(-W * 0.2, side * 0.6, -1); tied(W * 0.2, side * 0.6, 1); }

    if (style === 'swag_valance') {
      const n = Math.max(3, Math.round(W / 2.3)), sw = W / n;
      for (let s = 0; s < n; s++) {
        const x0 = -W / 2 + s * sw, sag = 0.85;
        const curve = (u, t) => H - 0.02 - t * (0.12 + sag * Math.sin(Math.PI * u));
        add(g, sheet(22, 16, (u, v) => { const t = 1 - v; return [x0 + u * sw, curve(u, t), 0.17 + 0.05 * Math.sin(t * 22) * Math.sin(Math.PI * u) + 0.1 * Math.sin(Math.PI * u) * t]; }), velvet);
        const hem = [];
        for (let i = 0; i <= 12; i++) { const u = i / 12; hem.push([x0 + u * sw, curve(u, 1), 0.17 + 0.1 * Math.sin(Math.PI * u)]); }
        add(g, tube(hem, 0.022, 28, 6), gold);
      }
      for (let s = 0; s <= n; s++) {
        const x = -W / 2 + s * sw;
        add(g, sheet(12, 5, (u, v) => [x + (u - 0.5) * (0.22 + (1 - v) * 0.16), H - (1 - v) * (0.75 + 0.3 * Math.abs(u - 0.5)), 0.24 + 0.035 * Math.sin(u * 19)]), velvet);
        add(g, ball(0.075, 10, 8), gold, x, H - 0.03, 0.27);
      }
    }
    return bake(g);
  }

  // -------------------------------------------------------------------- stage
  function stage({ width: w = 12, depth: d = 6, height: h = 0.65, shape = 'curved_front', floorColor = 0x1c1917, stepCount = 2, stepWidth = 6, carpetColor = 0x8b1526 } = {}) {
    const g = new THREE.Group();
    const deck = solid(floorColor, 0.22, 0.15), face = solid(0xf4ede0, 0.5), gold = metal(GOLD, 0.2), carpet = fabric(carpetColor, 0.9, 'wool');

    // Footprint in plan view. y is towards the back, so front edges are negative.
    const footprint = inset => {
      const s = new THREE.Shape(), x = w / 2 - inset, back = d / 2 - inset, front = d / 2 - inset;
      if (shape === 'tiered_oval') s.absellipse(0, 0, x, back, 0, Math.PI * 2, false);
      else if (shape === 'curved_front') { s.moveTo(x, back); s.lineTo(-x, back); s.lineTo(-x, -front * 0.45); s.absellipse(0, -front * 0.45, x, front * 0.55, Math.PI, Math.PI * 2, false); s.lineTo(x, back); }
      else { s.moveTo(x, back); s.lineTo(-x, back); s.lineTo(-x, -front); s.lineTo(x, -front); s.lineTo(x, back); }
      return s;
    };
    const slab = (inset, y, t, mat) => add(g, new THREE.ExtrudeGeometry(footprint(inset), { depth: t, bevelEnabled: false, curveSegments: 40 }), mat, 0, y, 0, -Math.PI / 2);
    const trim = (inset, y, r, mat) => {
      const pts = footprint(inset).getPoints(40).map(p => new THREE.Vector3(p.x, y, -p.y));
      const path = new THREE.CurvePath();
      for (let i = 0; i < pts.length; i++) { const b = pts[(i + 1) % pts.length]; if (pts[i].distanceTo(b) > 1e-4) path.add(new THREE.LineCurve3(pts[i], b)); }
      path.curves.forEach(c => add(g, new THREE.TubeGeometry(c, 1, r, 6, false), mat));
    };

    slab(0.06, 0, h - 0.05, face);
    slab(0, h - 0.05, 0.05, deck);
    trim(0, h - 0.025, 0.03, gold);
    trim(0.04, 0.05, 0.045, gold);
    trim(0.045, h - 0.085, 0.012, glow(0xffdf9e, 1.6));

    // Raised gold panels around the visible edge
    const edge = footprint(0.05).getSpacedPoints(Math.round((w + d) * 1.6)).map(p => [p.x, -p.y]);
    for (let i = 0; i < edge.length - 1; i++) {
      const [ax, az] = edge[i], [bx, bz] = edge[i + 1], len = Math.hypot(bx - ax, bz - az);
      if (len < 0.3 || (az + bz) / 2 < -d / 2 + 0.2) continue;
      const p = new THREE.Group(), pw = len * 0.74, ph = h * 0.5;
      p.position.set((ax + bx) / 2, h * 0.46, (az + bz) / 2);
      p.rotation.y = Math.atan2(-(bz - az), bx - ax);
      [[0, ph / 2, pw, 0.018], [0, -ph / 2, pw, 0.018], [-pw / 2, 0, 0.018, ph], [pw / 2, 0, 0.018, ph]].forEach(([x, y, bw, bh]) => add(p, box(bw, bh, 0.04), gold, x, y, 0));
      g.add(p);
    }

    // Steps with carpet and gold nosing
    const rise = h / (stepCount + 1), run = 0.42;
    for (let s = 1; s <= stepCount; s++) {
      const sw = stepWidth + (stepCount - s) * 0.4, top = rise * s, z = d / 2 + (stepCount - s + 0.5) * run - 0.06;
      const len = run + 0.5;
      add(g, box(sw, top, len), face, 0, top / 2, z - 0.25);
      add(g, box(sw * 0.62, 0.012, len + 0.01), carpet, 0, top + 0.006, z - 0.25);
      add(g, box(sw * 0.62, top, 0.012), carpet, 0, top / 2, z + run / 2 + 0.004);
      add(g, rod([-sw / 2, top, z + run / 2], [sw / 2, top, z + run / 2], 0.014), gold);
    }

    // Stage carpet with a gold border, wide enough for the sofa group
    const cw = Math.min(w * 0.62, 7), cd = d * 0.6;
    add(g, box(cw, 0.012, cd), carpet, 0, h + 0.006, 0.05);
    [[0, cd / 2 - 0.12, cw - 0.24, 0.035], [0, -cd / 2 + 0.12, cw - 0.24, 0.035], [cw / 2 - 0.12, 0, 0.035, cd - 0.2], [-cw / 2 + 0.12, 0, 0.035, cd - 0.2]].forEach(([x, z, bw, bd]) => add(g, box(bw, 0.004, bd), gold, x, h + 0.013, z + 0.05));
    return bake(g);
  }

  // ------------------------------------------------------------ hall and aisle
  function hallTrim({ width, length, height }) {
    const g = new THREE.Group(), plaster = solid(0xfaf7f0, 0.6), gold = metal(GOLD, 0.25);
    const wall = (len, place) => {
      const s = new THREE.Group();
      add(s, box(len, 0.28, 0.06), plaster, 0, 0.14, 0.03);
      add(s, box(len, 0.03, 0.08), gold, 0, 0.29, 0.04);
      add(s, box(len, 0.2, 0.16), plaster, 0, height - 0.1, 0.08);
      add(s, box(len, 0.12, 0.08), plaster, 0, height - 0.26, 0.04);
      add(s, box(len, 0.03, 0.1), gold, 0, height - 0.335, 0.05);
      place(s);
      g.add(s);
      return s;
    };
    const pilaster = (s, x) => {
      add(s, box(0.62, 0.4, 0.16), plaster, x, 0.2, 0.08);
      add(s, box(0.46, height - 0.9, 0.1), plaster, x, height / 2, 0.05);
      [-0.12, 0, 0.12].forEach(o => add(s, box(0.03, height - 1.6, 0.02), plaster, x + o, height / 2, 0.108));
      add(s, box(0.6, 0.16, 0.16), gold, x, height - 0.52, 0.08);
    };
    const back = wall(width, s => s.position.set(0, 0, -length / 2));
    wall(length, s => { s.position.set(-width / 2, 0, 0); s.rotation.y = Math.PI / 2; });
    wall(length, s => { s.position.set(width / 2, 0, 0); s.rotation.y = -Math.PI / 2; });
    wall(width, s => { s.position.set(0, 0, length / 2); s.rotation.y = Math.PI; });
    [-0.46, -0.28, 0.28, 0.46].forEach(f => pilaster(back, f * width));
    return bake(g);
  }

  function windowUnit(height) {
    const g = new THREE.Group(), frame = metal(GOLD, 0.25), pane = new THREE.MeshStandardMaterial({ color: 0x8fb3cf, emissive: 0x5d86a8, emissiveIntensity: 0.6, roughness: 0.08, metalness: 0.1 });
    const w = 2.2, h = height * 0.8, bar = 0.1, sill = Math.max(0.42, height * 0.09);
    const arch = (aw, ah) => { const s = new THREE.Shape(); s.moveTo(-aw / 2, 0); s.lineTo(aw / 2, 0); s.lineTo(aw / 2, ah - aw / 2); s.absarc(0, ah - aw / 2, aw / 2, 0, Math.PI, false); s.lineTo(-aw / 2, 0); return s; };
    add(g, new THREE.ShapeGeometry(arch(w, h), 24), pane, 0, sill, 0.01);
    const rim = arch(w, h);
    rim.holes.push(new THREE.Path(arch(w - bar * 2, h - bar * 2).getPoints(24).map(p => new THREE.Vector2(p.x, p.y + bar))));
    add(g, new THREE.ExtrudeGeometry(rim, { depth: 0.1, bevelEnabled: false, curveSegments: 24 }), frame, 0, sill, 0);
    const spring = sill + h - w / 2;
    [-w / 6, w / 6].forEach(x => add(g, box(0.04, h - w / 2, 0.05), frame, x, sill + (h - w / 2) / 2, 0.04));
    [0.33, 0.66, 1].forEach(f => add(g, box(w - bar, 0.045, 0.05), frame, 0, sill + (spring - sill) * f, 0.04));
    for (let i = 1; i < 4; i++) { const a = i / 4 * Math.PI; add(g, rod([0, spring, 0.04], [Math.cos(a) * (w / 2 - 0.05), spring + Math.sin(a) * (w / 2 - 0.05), 0.04], 0.018, 5), frame); }
    add(g, rbox(w + 0.3, 0.09, 0.28, 0.02), solid(0xfaf7f0, 0.6), 0, sill - 0.04, 0.12);
    // Curtains on both sides
    const velvet = fabric(0xefe4cf, 0.85, 'velvet');
    [-1, 1].forEach(s => add(g, sheet(30, 10, (u, v) => {
      const pinch = 1 - 0.5 * Math.exp(-Math.pow((v - 0.38) / 0.2, 2));
      return [s * (w / 2 + 0.3 - (0.3 - 0.6 * u) * pinch + (1 - pinch) * 0.12), 0.32 + v * (h + sill - 0.2), 0.16 + 0.045 * Math.sin(u * Math.PI * 10)];
    }), velvet));
    add(g, rod([-w / 2 - 0.75, h + sill + 0.12, 0.17], [w / 2 + 0.75, h + sill + 0.12, 0.17], 0.03, 8), frame);
    return bake(g);
  }

  function aisle({ width, length, style }) {
    const g = new THREE.Group(), gold = metal(GOLD, 0.2);
    const base = style === 'red_carpet' ? fabric(0x991b1b, 0.92, 'wool') : (style === 'wood_runner' ? wood(0x5a3a28, 0.4) : solid(0x101014, 0.3, 0.1));
    add(g, box(width, 0.02, length), base, 0, 0.01, 0);
    [-1, 1].forEach(s => {
      add(g, box(0.07, 0.012, length), gold, s * (width / 2 - 0.035), 0.024, 0);
      add(g, box(0.02, 0.006, length - 0.3), gold, s * (width / 2 - 0.22), 0.021, 0);
    });
    if (style === 'wood_runner') {
      const seam = solid(0x2b1a11, 0.8), n = Math.round(length / 0.3);
      for (let i = 1; i < n; i++) add(g, box(width - 0.5, 0.004, 0.012), seam, 0, 0.0205, -length / 2 + i * length / n);
    } else if (style !== 'red_carpet') {
      // Inlaid diamonds down the marble
      const n = Math.floor(length / 2), s = Math.min(0.9, width * 0.24);
      for (let i = 0; i < n; i++) {
        const z = -length / 2 + (i + 0.5) * length / n, p = [[0, z - s], [s, z], [0, z + s], [-s, z]];
        for (let k = 0; k < 4; k++) add(g, rod([p[k][0], 0.021, p[k][1]], [p[(k + 1) % 4][0], 0.021, p[(k + 1) % 4][1]], 0.012, 4), gold);
      }
    }
    return bake(g);
  }

  // Grey-scale floor pattern, tinted by the material colour.
  const patterns = {};
  function floorPattern(kind) {
    if (patterns[kind]) return patterns[kind];
    const S = 1024, c = document.createElement('canvas'), x = c.getContext('2d'), rnd = seeded(kind.length * 991 + 7);
    c.width = c.height = S;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, S, S);
    if (kind === 'marble') {
      // Four large slabs with soft veins and thin joints
      for (let q = 0; q < 4; q++) {
        x.save();
        x.beginPath(); x.rect((q % 2) * S / 2, (q >> 1) * S / 2, S / 2, S / 2); x.clip();
        x.fillStyle = `rgba(90,90,105,${rnd() * 0.05})`; x.fillRect(0, 0, S, S);
        for (let i = 0; i < 13; i++) {
          let px = (q % 2) * S / 2 + rnd() * S / 2, py = (q >> 1) * S / 2, a = 0.8 + rnd() * 1.1;
          x.beginPath(); x.moveTo(px, py);
          for (let k = 0; k < 26; k++) { a += (rnd() - 0.5) * 0.55; px += Math.cos(a) * 30; py += Math.sin(a) * 30; x.lineTo(px, py); }
          const major = i < 3;
          x.strokeStyle = `rgba(80,82,98,${major ? 0.3 : 0.12})`; x.lineWidth = major ? 3.5 : 1.3;
          x.shadowColor = 'rgba(80,82,98,.45)'; x.shadowBlur = major ? 16 : 5; x.stroke();
        }
        x.restore();
      }
      x.strokeStyle = 'rgba(70,70,80,.45)'; x.lineWidth = 3; x.strokeRect(0, 0, S, S);
      x.beginPath(); x.moveTo(S / 2, 0); x.lineTo(S / 2, S); x.moveTo(0, S / 2); x.lineTo(S, S / 2); x.stroke();
    } else if (kind === 'wood') {
      const rows = 8, h = S / rows;
      for (let r = 0; r < rows; r++) for (let p = -1; p < 2; p++) {
        const px = p * S / 2 + (r % 2) * S / 4, tone = 185 + Math.floor(rnd() * 70);
        x.fillStyle = `rgb(${tone},${tone},${tone})`; x.fillRect(px, r * h, S / 2, h);
        for (let k = 0; k < 9; k++) { x.fillStyle = `rgba(40,30,25,${0.05 + rnd() * 0.1})`; x.fillRect(px, r * h + rnd() * h, S / 2, 1 + rnd() * 2); }
        x.strokeStyle = 'rgba(10,6,4,.7)'; x.lineWidth = 2; x.strokeRect(px, r * h, S / 2, h);
      }
    } else {
      for (let i = 0; i < 26000; i++) { x.fillStyle = `rgba(0,0,0,${rnd() * 0.16})`; x.fillRect(rnd() * S, rnd() * S, 2, 3); }
      if (kind === 'floral') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const cx = (i + 0.5) * S / 4, cy = (j + 0.5) * S / 4;
        x.fillStyle = 'rgba(0,0,0,.4)';
        for (let p = 0; p < 8; p++) { x.save(); x.translate(cx, cy); x.rotate(p * Math.PI / 4); x.beginPath(); x.ellipse(0, -52, 15, 38, 0, 0, 7); x.fill(); x.restore(); }
        x.beginPath(); x.arc(cx, cy, 14, 0, 7); x.fill();
        x.strokeStyle = 'rgba(0,0,0,.32)'; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, 108, 0, 7); x.stroke();
      }
    }
    return (patterns[kind] = c);
  }

  // ------------------------------------------------------------------- office
  function officeChair() {
    const g = new THREE.Group(), chrome = metal(0xdfe5ec, 0.15), mesh = fabric(0x1e293b, 0.85), dark = solid(0x0f172a, 0.5), accent = fabric(0x0284c7, 0.6);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      add(g, tube([[0, 0.12, 0], [c * 0.15, 0.1, s * 0.15], [c * 0.29, 0.065, s * 0.29]], 0.017, 8, 6), chrome);
      add(g, cyl(0.028, 0.028, 0.04, 12), dark, c * 0.29, 0.028, s * 0.29, Math.PI / 2, 0, a);
    }
    add(g, cyl(0.022, 0.03, 0.3, 12), chrome, 0, 0.26, 0);
    add(g, rbox(0.24, 0.05, 0.24, 0.015), dark, 0, 0.42, 0);
    add(g, rbox(0.52, 0.085, 0.49, 0.04, 2), mesh, 0, 0.475, 0.02);
    const curve = v => -0.23 + 0.05 * Math.sin(v * Math.PI * 1.4) - 0.07 * v;
    add(g, sheet(12, 12, (u, v) => { const e = Math.abs(u - 0.5) * 2; return [(u - 0.5) * (0.46 - 0.07 * v * v), 0.56 + v * 0.52, curve(v) + 0.055 * e * e]; }), mesh);
    const rim = [];
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, u = 0.5 + 0.5 * Math.cos(a), v = 0.5 + 0.5 * Math.sin(a), e = Math.abs(u - 0.5) * 2; rim.push([Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.45) * 0.225, 0.82 + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.45) * 0.26, curve(v) + 0.055 * e * e]); }
    add(g, tube(rim.slice(0, 24), 0.014, 60, 6, true), dark);
    add(g, tube([[0, 0.42, -0.1], [0, 0.5, -0.27], [0, 0.78, -0.24]], 0.02, 12, 7), chrome);
    add(g, rbox(0.3, 0.13, 0.06, 0.028, 2), accent, 0, 1.17, -0.28, -0.1);
    add(g, rod([0, 1.05, -0.27], [0, 1.14, -0.29], 0.012), chrome);
    [-1, 1].forEach(s => {
      add(g, tube([[s * 0.2, 0.43, 0], [s * 0.29, 0.47, 0], [s * 0.29, 0.66, -0.02]], 0.014, 10, 6), chrome);
      add(g, rbox(0.075, 0.03, 0.26, 0.013), dark, s * 0.29, 0.675, 0.03);
    });
    return bake(g);
  }

  // Workstation. The user sits on the -Z side, facing +Z.
  function desk() {
    const g = new THREE.Group(), top = solid(0xf1f5f9, 0.4), leg = metal(0x2a3547, 0.35), dark = solid(0x0f172a, 0.35, 0.3), key = solid(0x475569, 0.6);
    add(g, rbox(1.4, 0.035, 0.7, 0.012), top, 0, 0.735, 0);
    [-1, 1].forEach(s => {
      add(g, box(0.05, 0.03, 0.6), leg, s * 0.62, 0.015, 0);
      add(g, box(0.06, 0.68, 0.08), leg, s * 0.62, 0.36, 0);
      add(g, box(0.05, 0.03, 0.56), leg, s * 0.62, 0.705, 0);
    });
    add(g, box(1.2, 0.05, 0.03), leg, 0, 0.66, 0.05);
    [[-0.29, 0.16, 0x0284c7, 0x38bdf8], [0.29, -0.16, 0x4f46e5, 0x818cf8]].forEach(([x, ry, col, em]) => {
      const m = new THREE.Group();
      m.position.set(x, 0.752, 0.17);
      m.rotation.y = Math.PI + ry;
      add(m, rbox(0.56, 0.33, 0.022, 0.009), dark, 0, 0.29, 0);
      const ui = new THREE.MeshStandardMaterial({ color: col, emissive: em, emissiveIntensity: 0.6 }), line = glow(0xffffff, 0.7);
      add(m, new THREE.PlaneGeometry(0.535, 0.3), ui, 0, 0.292, 0.0125);
      [0.36, 0.3, 0.24].forEach((w, i) => add(m, box(w, 0.013, 0.001), line, -0.05 - i * 0.03, 0.37 - i * 0.045, 0.0135));
      add(m, rod([0, 0.01, -0.03], [0, 0.26, -0.03], 0.014, 8), leg);
      add(m, rbox(0.22, 0.012, 0.16, 0.005), leg, 0, 0.006, -0.01);
      g.add(m);
    });
    add(g, rbox(0.43, 0.014, 0.13, 0.006), dark, 0.06, 0.76, -0.13);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) add(g, box(0.026, 0.006, 0.021), key, 0.06 - 0.187 + c * 0.034, 0.77, -0.175 + r * 0.029);
    add(g, ball(1, 10, 8), dark, -0.24, 0.76, -0.13).scale.set(0.03, 0.02, 0.05);
    add(g, lathe([[0, 0.005], [0.035, 0], [0.038, 0.09], [0.033, 0.09], [0.031, 0.012]], 14), solid(0xffffff, 0.3), 0.55, 0.753, -0.12);
    return bake(g);
  }

  function plant(type = 'fig') {
    const g = new THREE.Group(), rnd = seeded(type.length * 131 + 3);
    const leafMat = fabric(type === 'snake' ? 0x3f7d3a : 0x2f7a3b, 0.55, null), stem = solid(0x5b4a32, 0.9);
    add(g, lathe([[0, 0], [0.15, 0], [0.165, 0.02], [0.225, 0.42], [0.235, 0.46], [0.205, 0.46], [0.2, 0.41]], 24), solid(0xf3efe8, 0.4));
    add(g, cyl(0.2, 0.2, 0.01, 20), solid(0x3b2a1e, 1), 0, 0.41, 0);
    if (type === 'snake') {
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, r = 0.03 + (i % 4) * 0.03, h = 0.55 + rnd() * 0.45, tw = rnd() * 6, lean = 0.12 + rnd() * 0.12;
        add(g, sheet(2, 8, (u, v) => {
          const wd = 0.05 * (1 - Math.pow(v, 4)) * (u - 0.5) * 2, t = tw + v * 0.9;
          return [Math.cos(a) * (r + v * v * lean) + Math.cos(t) * wd, 0.4 + v * h, Math.sin(a) * (r + v * v * lean) + Math.sin(t) * wd];
        }), leafMat);
      }
      return bake(g);
    }
    const fig = type === 'fig', n = fig ? 34 : 15, trunk = fig ? 0.85 : 0;
    if (fig) add(g, tube([[0, 0.38, 0], [0.03, 0.7, 0.02], [-0.02, 1.0, 0], [0.01, 1.27, 0.01]], 0.018, 12, 6), stem);
    const leaf = leafGeometry(fig ? 0.55 : 0.95, 1);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, t = i / n, base = [0, 0.42 + trunk * (0.35 + 0.65 * t), 0], reach = fig ? 0.12 : 0.16 + rnd() * 0.22, up = fig ? 0.08 : 0.3 + (1 - t) * 0.55;
      const tip = [Math.cos(a) * reach, base[1] + up, Math.sin(a) * reach];
      add(g, tube([base, [tip[0] * 0.45, base[1] + up * 0.65, tip[2] * 0.45], tip], 0.007, 6, 4), stem);
      const l = add(g, leaf, leafMat, ...tip);
      l.rotation.order = 'YXZ';
      l.rotation.set(0.25 + rnd() * 0.5, Math.PI / 2 - a, 0);
      l.scale.setScalar(fig ? 0.2 + rnd() * 0.08 : 0.3 + rnd() * 0.1);
    }
    return bake(g);
  }

  function fountain() {
    const g = new THREE.Group(), slate = solid(0x3d4a5c, 0.75), dark = solid(0x27313f, 0.8), rnd = seeded(17);
    const water = new THREE.MeshStandardMaterial({ color: 0x5cc4ee, emissive: 0x0b6fa4, emissiveIntensity: 0.35, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
    [[0, 0.46, 1.0, 0.08], [0, -0.46, 1.0, 0.08], [0.46, 0, 0.08, 0.84], [-0.46, 0, 0.08, 0.84]].forEach(([x, z, w, d]) => add(g, rbox(w, 0.36, d, 0.015), slate, x, 0.18, z));
    add(g, box(0.88, 0.04, 0.88), dark, 0, 0.02, 0);
    add(g, sheet(18, 18, (u, v) => [(u - 0.5) * 0.86, 0.29 + 0.008 * Math.sin(u * 21) * Math.cos(v * 17), (0.5 - v) * 0.86]), water);
    // Stacked, uneven slate slabs
    for (let i = 0; i < 15; i++) add(g, rbox(0.5 + rnd() * 0.08, 0.09, 0.22 + rnd() * 0.05, 0.012), i % 2 ? slate : dark, (rnd() - 0.5) * 0.03, 0.3 + 0.05 + i * 0.098, -0.28);
    [[0.66, 0.52], [1.05, 0.44], [1.44, 0.36]].forEach(([y, w], i, all) => {
      add(g, rbox(w, 0.035, 0.26, 0.012), slate, 0, y, -0.1);
      const below = i ? all[i - 1][0] + 0.02 : 0.29;
      add(g, sheet(14, 8, (u, v) => { const t = 1 - v; return [(u - 0.5) * w * 0.86, y + 0.02 - t * (y + 0.02 - below), 0.03 + 0.05 * Math.sqrt(t) + 0.006 * Math.sin(u * 40 + v * 7)]; }), water);
    });
    for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = 0.3 + rnd() * 0.08; add(g, ball(1, 7, 5), i % 2 ? solid(0xb8bec7, 0.7) : slate, Math.cos(a) * r, 0.29, Math.abs(Math.sin(a)) * r).scale.set(0.05, 0.026, 0.04); }
    return bake(g);
  }

  function acUnit() {
    const g = new THREE.Group(), body = solid(0xf8fafc, 0.35), vent = solid(0x334155, 0.6), dark = solid(0x0f172a, 0.3);
    add(g, rbox(0.35, 0.69, 0.35, 0.04, 2), body, 0, 0.385, 0);
    add(g, rbox(0.29, 0.13, 0.02, 0.008), vent, 0, 0.61, 0.17);
    for (let i = 0; i < 4; i++) add(g, box(0.27, 0.008, 0.035), body, 0, 0.57 + i * 0.027, 0.18, 0.5);
    for (let i = 0; i < 10; i++) add(g, box(0.25, 0.008, 0.01), vent, 0, 0.14 + i * 0.026, 0.174);
    add(g, rbox(0.2, 0.012, 0.11, 0.005), dark, 0, 0.734, -0.02);
    add(g, box(0.07, 0.002, 0.03), glow(0x38bdf8, 1), 0, 0.741, -0.02);
    [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]].forEach(([x, z]) => add(g, ball(0.024, 8, 6), vent, x, 0.024, z));
    return bake(g);
  }

  function partition() {
    const g = new THREE.Group(), frame = metal(0x1b2433, 0.35), pane = glass(0.2, 0xd9eefb), frost = new THREE.MeshStandardMaterial({ color: 0xffffff, opacity: 0.5, transparent: true, roughness: 0.4, side: THREE.DoubleSide, depthWrite: false });
    [0.03, 2.47].forEach(y => add(g, box(3, 0.06, 0.06), frame, 0, y, 0));
    [-1.47, -0.5, 0.5, 1.47].forEach(x => add(g, box(0.05, 2.44, 0.05), frame, x, 1.25, 0));
    [-0.985, 0, 0.985].forEach(x => add(g, box(0.92, 2.38, 0.012), pane, x, 1.25, 0));
    for (let i = 0; i < 5; i++) add(g, new THREE.PlaneGeometry(2.88, 0.05), frost, 0, 1.0 + i * 0.09, 0.012);
    add(g, rod([0.4, 0.9, 0.05], [0.4, 1.35, 0.05], 0.012, 8), metal(0xdfe5ec, 0.2));
    return bake(g);
  }

  function officeWindow() {
    const g = new THREE.Group(), frame = metal(0x1b2433, 0.35);
    const sky = document.createElement('canvas');
    sky.width = 4; sky.height = 128;
    const x = sky.getContext('2d'), grad = x.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#7db4ec'); grad.addColorStop(0.7, '#d8ecfb'); grad.addColorStop(1, '#b9cfae');
    x.fillStyle = grad; x.fillRect(0, 0, 4, 128);
    const map = new THREE.CanvasTexture(sky);
    map.encoding = THREE.sRGBEncoding;
    add(g, new THREE.PlaneGeometry(3.9, 3.1), new THREE.MeshBasicMaterial({ map }), 0, 1.7, 0.0);
    [0.13, 3.27].forEach(y => add(g, box(4, 0.08, 0.12), frame, 0, y, 0.04));
    [-1.96, -0.66, 0.66, 1.96].forEach(px => add(g, box(0.07, 3.2, 0.12), frame, px, 1.7, 0.04));
    add(g, box(4, 0.05, 0.08), frame, 0, 2.5, 0.04);
    return bake(g);
  }

  function meetingTable() {
    const g = new THREE.Group(), top = wood(0x5b3d2b, 0.4), leg = metal(0x1b2433, 0.35);
    add(g, lathe([[0, 0.7], [0.56, 0.7], [0.6, 0.72], [0.6, 0.74], [0.59, 0.75], [0, 0.75]], 48), top);
    add(g, lathe([[0.33, 0], [0.33, 0.012], [0.1, 0.04], [0.045, 0.12], [0.045, 0.6], [0.16, 0.7]], 28), leg);
    add(g, lathe([[0, 0], [0.05, 0], [0.065, 0.05], [0.04, 0.12], [0.03, 0.15]], 16), solid(0xf3efe8, 0.4), 0, 0.75, 0);
    bouquet(g, flowerKit(0xffffff, 0xffd5e0, 3), 0.94, 0.07, 10, 0.035);
    return bake(g);
  }

  function pendantBar() {
    const g = new THREE.Group(), dark = metal(0x1b2433, 0.35);
    add(g, rbox(2.8, 0.05, 0.07, 0.015), dark);
    add(g, box(2.7, 0.01, 0.05), glow(0xfff4e0, 1.6), 0, -0.027, 0);
    [-1.2, 1.2].forEach(x => { add(g, rod([x, 0, 0], [x, 0.88, 0], 0.004, 4), dark); add(g, cyl(0.05, 0.05, 0.02, 14), dark, x, 0.89, 0); });
    return bake(g);
  }

  function pendantRing() {
    const g = new THREE.Group(), gold = metal(GOLD, 0.2), r = 0.48;
    add(g, lathe([[r - 0.015, -0.03], [r + 0.015, -0.03], [r + 0.015, 0.03], [r - 0.015, 0.03]], 48), gold);
    add(g, new THREE.TorusGeometry(r, 0.012, 6, 48), glow(0xffe2a8, 1.7), 0, -0.032, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; add(g, rod([Math.cos(a) * r, 0.03, Math.sin(a) * r], [0, 1.08, 0], 0.004, 4), gold); }
    add(g, cyl(0.07, 0.07, 0.02, 16), gold, 0, 1.09, 0);
    return bake(g);
  }

  // Building blocks for furniture.js
  const kit = { placeFlower, add, box, cyl, ball, lathe, tube, rod, rbox, sheet, seeded, metal, fabric, solid, wood, glow, glass, flowerKit, bouquet, GOLD };

  return {
    kit, FLOWERS, bake, chair, table, buffet, chandelier, sofa, floralArch, curtains, stage, hallTrim, windowUnit, aisle, floorPattern,
    officeChair, desk, plant, fountain, acUnit, partition, officeWindow, meetingTable, pendantBar, pendantRing
  };
})();
