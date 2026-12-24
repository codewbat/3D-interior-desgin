// ============================================================================
// PHOTO TEXTURES FOR FLOORS, CLOTH AND WOOD
// Every material of a kind shares the same three textures: colour variation, bumps
// and roughness. They start as one neutral pixel and are
// filled in when the photos arrive, so no material changes and no shader compiles again.
// The photos (assets/textures) hold real colours. They are toned to a fixed average
// (`mean`) and the material's colour is raised by 1 / mean, so a surface still reads
// as the colour the user picked.
// ============================================================================
const Surfaces = (() => {
  // tile: metres one picture covers. Cloth is shown a little larger than life; at true
  // size the threads are finer than a screen pixel. contrast: strength of the variation.
  const KINDS = {
    linen: { files: 'rough_linen', tile: 0.5, mean: 0.8, contrast: 3, bump: 3 },
    velvet: { files: 'velour_velvet', tile: 0.6, mean: 0.8, contrast: 2, bump: 1.6 },
    // The wool photo is a tartan, so only its weave is used: light and dark come from the bumps
    wool: { files: 'wool_boucle', color: 'wool_boucle_normal', tile: 0.8, mean: 0.7, contrast: 1.3, bump: 2 },
    oak: { files: 'oak_veneer_01', tile: 1.3, mean: 0.75, contrast: 1.1, bump: 1, hue: true },
    // Floors (the parquet is 2.25 m in life). cell: pieces per picture [across, along, offset, offset]; each piece takes its own
    // part of the picture (jump), which hides the repeat. joint: [width in pieces, darkness, tone change]
    // weave: the bump picture's scale compared with the colour picture
    parquet: { files: 'rectangular_parquet', tile: 2.8, mean: 0.7, contrast: 1.2, bump: 1.5, hue: true, pattern: 'wood', cell: [0, 8, 0.5, 0.43], jump: [1, 0], joint: [0.012, 0.35, 0.12], weave: 1 },
    marble: { photo: 'marble_01_color', tile: 3.6, mean: 0.88, contrast: 1, bump: 0, cell: [3, 3, 0, 0], jump: [1, 1], joint: [0.0035, 0.45, 0.035], weave: 1 },
    darkMarble: { photo: 'marble_01_color', tile: 3.6, mean: 0.1, contrast: 1, bump: 0, dark: true, cell: [3, 3, 0, 0], jump: [1, 1], joint: [0.0035, 0.6, 0.1], weave: 1 },
    carpet: { bumps: 'wool_boucle', tile: 3, mean: 0.8, contrast: 1, bump: 2, pattern: 'carpet', cell: [0, 0, 0, 0], jump: [0, 0], joint: [0, 0, 0], weave: 4 },
    floral: { bumps: 'wool_boucle', tile: 4, mean: 0.65, contrast: 1, bump: 2, pattern: 'floral', cell: [0, 0, 0, 0], jump: [0, 0], joint: [0, 0, 0], weave: 5 }
  };
  const ROUGH_MEAN = 0.8;
  const SIZE = window.innerWidth < 768 ? 512 : 1024; // phones have little graphics memory

  // ------------------------------------------------------------------- tone
  const toLinear = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const toSRGB = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

  // From how often each level 0-255 occurs: a new level for each, so that the picture's
  // average light is `mean`, with its differences raised to `contrast`.
  function toneCurve(counts, contrast, mean) {
    let total = 0, sum = 0;
    counts.forEach((n, i) => { total += n; sum += n * toLinear(i / 255); });
    const average = sum / total || 1, shaped = Array.from(counts, (n, i) => Math.pow(toLinear(i / 255) / average, contrast));
    let lo = 0, hi = 1;
    const at = s => shaped.reduce((a, v, i) => a + Math.min(1, v * s) * counts[i], 0) / total;
    while (at(hi) < mean && hi < 1e6) hi *= 2;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (at(mid) < mean) lo = mid; else hi = mid; }
    return Uint8ClampedArray.from(shaped, v => toSRGB(Math.min(1, v * hi)) * 255);
  }

  function canvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d', { willReadFrequently: true })];
  }

  // A whole pixel at a time (red is the lowest byte), in two small loops: a million pixels in a few ms
  function countLevels(px, shift, grey) {
    const counts = new Uint32Array(256);
    for (let i = 0; i < px.length; i += 4) { const p = px[i]; counts[grey ? ((p & 255) * 77 + (p >> 8 & 255) * 151 + (p >> 16 & 255) * 28) >> 8 : p >> shift & 255]++; }
    return counts; // every fourth pixel is plenty
  }
  function recolour(px, [r, g, b], grey) {
    for (let i = 0; i < px.length; i++) {
      const p = px[i];
      if (grey) px[i] = -16777216 | r[((p & 255) * 77 + (p >> 8 & 255) * 151 + (p >> 16 & 255) * 28) >> 8] * 65793;
      else px[i] = -16777216 | r[p & 255] | g[p >> 8 & 255] << 8 | b[p >> 16 & 255] << 16;
    }
  }

  function toned(source, k) {
    const [c, x] = canvas(Math.min(SIZE, source.width)), grey = !k.hue;
    x.drawImage(source, 0, 0, c.width, c.height);
    const image = x.getImageData(0, 0, c.width, c.height), px = new Int32Array(image.data.buffer);
    recolour(px, (grey ? [0] : [0, 8, 16]).map(shift => toneCurve(countLevels(px, shift, grey), k.contrast, k.mean)), grey);
    x.putImageData(image, 0, 0);
    return c;
  }

  // Long soft veins on a picture that repeats without a seam. The photo is of plain beige
  // stone, so one of its slabs gives the clouding and the veins are drawn.
  function marbleCanvas(dark, photo) {
    const [c, x] = canvas(1024), S = 1024, rnd = Models.kit.seeded(dark ? 311 : 97), ink = dark ? '225,222,215' : '92,96,108';
    x.fillStyle = dark ? '#48484c' : '#f4f4f4';
    x.fillRect(0, 0, S, S);
    if (photo) {
      const k = photo.width / 1024;
      x.globalAlpha = dark ? 0.35 : 0.5;
      x.globalCompositeOperation = dark ? 'soft-light' : 'luminosity';
      for (let i = 0; i < 4; i++) { x.save(); x.translate(i % 2 ? S : 0, i > 1 ? S : 0); x.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1); x.drawImage(photo, 505 * k, 225 * k, 215 * k, 220 * k, 0, 0, S / 2 + 1, S / 2 + 1); x.restore(); }
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'source-over';
    }
    x.lineCap = 'round';
    const vein = (px, py, angle, steps, width, alpha) => {
      const points = [[px, py]];
      let a = angle;
      for (let i = 0; i < steps; i++) {
        a += (rnd() - 0.5) * 0.9 + (angle - a) * 0.25;
        const len = 8 + rnd() * 22;
        points.push([px += Math.cos(a) * len, py += Math.sin(a) * len]);
        if (width > 1 && rnd() < 0.14) vein(px, py, angle + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), 5 + rnd() * 14, width * 0.35, alpha * 0.7);
      }
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
      for (let ox = -2; ox <= 1; ox++) for (let oy = -2; oy <= 1; oy++) {
        const dx = ox * S, dy = oy * S;
        if (Math.max(...xs) + dx < -60 || Math.min(...xs) + dx > S + 60 || Math.max(...ys) + dy < -60 || Math.min(...ys) + dy > S + 60) continue;
        [[14, 0.05], [5, 0.12], [1, 1]].forEach(([wide, strength]) => points.forEach((p, i) => {
          if (!i) return;
          const swell = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.31 + width * 9));
          x.strokeStyle = `rgba(${ink},${alpha * strength * swell})`;
          x.lineWidth = width * wide * swell;
          x.beginPath(); x.moveTo(points[i - 1][0] + dx, points[i - 1][1] + dy); x.lineTo(p[0] + dx, p[1] + dy); x.stroke();
        }));
      }
    };
    for (let i = 0; i < 7; i++) vein(rnd() * S, rnd() * S, 0.75 + (rnd() - 0.5) * 0.7, 36 + rnd() * 30, 1.6 + rnd() * 2, 0.5);
    for (let i = 0; i < 12; i++) vein(rnd() * S, rnd() * S, 0.9 + (rnd() - 0.5) * 1.8, 12 + rnd() * 20, 0.9, dark ? 0.28 : 0.32);
    return c;
  }

  // --------------------------------------------------------------- textures
  const sets = new Map(); // kind -> its three textures
  let waiting = 0, readyCalls = [];

  // THREE.Texture, not CanvasTexture: disposeTree frees those, and these are shared
  function texture(rgb, repeat, encoding) {
    const [c, x] = canvas(1);
    x.fillStyle = `rgb(${rgb})`;
    x.fillRect(0, 0, 1, 1);
    const t = new THREE.Texture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.format = THREE.RGBFormat; // the .glb exporter writes these as small JPEGs
    t.encoding = encoding;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }

  function setOf(kind) {
    if (sets.has(kind)) return sets.get(kind);
    const k = KINDS[kind], repeat = k.cell ? 1 : 1 / k.tile, grey = v => [v, v, v].map(n => Math.round(n * 255)).join();
    const set = {
      map: texture(grey(toSRGB(k.mean)), repeat, THREE.sRGBEncoding),
      normalMap: texture('128,128,255', repeat, THREE.LinearEncoding),
      roughnessMap: texture(grey(ROUGH_MEAN), repeat, THREE.LinearEncoding)
    };
    sets.set(kind, set);
    if (k.cell) {
      set.cell = { value: new THREE.Vector4() };
      if (k.photo) set.cell.value.fromArray(k.cell);
    }
    load(k, set);
    return set;
  }

  // A missing file gives null, and that texture simply stays as it is
  const images = new Map();
  function image(name) {
    if (!images.has(name)) images.set(name, new Promise(done => new THREE.ImageLoader().load(`assets/textures/${name}.jpg?v=1`, done, undefined, () => done(null))));
    return images.get(name);
  }
  // Lets clicks in between. Not setTimeout: browsers hold that back for minutes in a hidden tab
  const pause = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); });

  async function load(k, set) {
    waiting++;
    const bumps = k.files || k.bumps;
    // Made in short steps and never inside the click itself, so no click waits for it
    const put = async (t, ...steps) => {
      let made;
      for (const step of steps) { await pause(); made = step(made); }
      await pause();
      t.image = made;
      t.needsUpdate = true;
      renderer.initTexture(t);
    };
    // A floor shows its drawn pattern while the photo is slow to come, or missing
    const tone = c => toned(c, k), draw = photo => (k.pattern ? Models.floorPattern(k.pattern) : marbleCanvas(k.dark, photo));
    const slow = setTimeout(() => { if (k.cell) put(set.map, () => draw(null), tone).then(invalidate); }, 400);
    try {
      const [color, normal, rough] = await Promise.all([k.photo || (k.files && (k.color || `${k.files}_color`)), bumps && `${bumps}_normal`, bumps && `${bumps}_rough`].map(n => (n ? image(n) : null)));
      clearTimeout(slow);
      if (k.cell && !color) await put(set.map, () => draw(null), tone);
      if (color) await put(set.map, () => (k.photo ? draw(color) : color), tone);
      if (color && set.cell) set.cell.value.fromArray(k.cell);
      if (rough) await put(set.roughnessMap, () => toned(rough, { contrast: 1, mean: toLinear(ROUGH_MEAN) }));
      if (normal) await put(set.normalMap, () => {
        if (normal.width <= SIZE) return normal;
        const [c, x] = canvas(SIZE);
        x.drawImage(normal, 0, 0, SIZE, SIZE);
        return c;
      });
    } catch (e) { console.warn('A photo texture was not used:', e.message); }
    waiting--;
    invalidate();
    if (!waiting) readyCalls.splice(0).forEach(fn => fn());
  }

  // --------------------------------------------------------------- materials
  // Gives a material the look of a kind. finalizeMaterials applies the gain.
  function dress(material, kind) {
    const k = KINDS[kind], { map, normalMap, roughnessMap } = setOf(kind);
    Object.assign(material, { map, normalMap, roughnessMap, roughness: material.roughness / ROUGH_MEAN });
    material.normalScale.set(k.bump, k.bump);
    material.userData.surface = kind;
    material.userData.gain = 1 / k.mean;
    return material;
  }

  const floorKind = style => (/wood|walnut/.test(style) ? 'parquet' : /floral/.test(style) ? 'floral' : /carpet/.test(style) ? 'carpet' : style === 'dark_marble' ? 'darkMarble' : 'marble');
  const _floors = new WeakMap(); // material -> values its shader needs

  // All floors share one shader. uv runs 0..1 over width x length.
  function floor(material, style, width, length) {
    const kind = floorKind(style), k = KINDS[kind];
    dress(material, kind);
    _floors.set(material, {
      floorRepeat: { value: new THREE.Vector2(width / k.tile, length / k.tile) }, floorCell: setOf(kind).cell,
      floorJump: { value: new THREE.Vector2(...k.jump) }, floorJoint: { value: new THREE.Vector4(...k.joint, k.weave) }
    });
    material.onBeforeCompile = floorShader;
    return material;
  }

  function floorShader(shader) {
    Object.assign(shader.uniforms, _floors.get(this));
    shader.vertexShader = `uniform vec2 floorRepeat;\n${shader.vertexShader.replace('#include <uv_vertex>', 'vUv = (uv - 0.5) * floorRepeat;')}`;
    const swap = (chunk, from, to) => { shader.fragmentShader = shader.fragmentShader.replace(`#include <${chunk}>`, THREE.ShaderChunk[chunk].replace(from, to)); };
    // The step size is given by hand, or the jump between pieces would draw a line of blurred pixels
    shader.fragmentShader = `uniform vec4 floorCell; uniform vec2 floorJump; uniform vec4 floorJoint;
#ifdef texture2DGradEXT
#define floorPixel(image, scale) texture2DGradEXT(image, floorUv * scale, floorDx * scale, floorDy * scale)
#else
#define floorPixel(image, scale) texture2D(image, floorUv * scale)
#endif
${shader.fragmentShader}`;
    swap('map_fragment', 'texture2D( map, vUv )', 'floorPixel(map, 1.0)');
    shader.fragmentShader = shader.fragmentShader.replace('#ifdef USE_MAP', `vec2 floorAt = vUv * floorCell.xy + floorCell.zw, floorId = floor(floorAt), floorDx = dFdx(vUv), floorDy = dFdy(vUv);
vec2 floorDice = fract(sin(vec2(dot(floorId, vec2(12.9898, 78.233)), dot(floorId, vec2(39.346, 11.135)))) * 43758.5453);
vec2 floorUv = vUv + floorDice * floorJump, floorWide = max(fwidth(floorAt), 0.00001);
vec2 floorLine = clamp((floorJoint.x * 0.5 - (0.5 - abs(fract(floorAt) - 0.5))) / floorWide + 0.5, 0.0, 1.0) * min(vec2(1.0), floorJoint.x / floorWide);
float floorGap = max(floorLine.x, floorLine.y);
diffuseColor.rgb *= (1.0 + (floorDice.x - 0.5) * floorJoint.z) * (1.0 - floorGap * floorJoint.y);
#ifdef USE_MAP`);
    swap('roughnessmap_fragment', 'texture2D( roughnessMap, vUv )', 'floorPixel(roughnessMap, floorJoint.w)');
    swap('normal_fragment_maps', /texture2D\( normalMap, vUv \)/g, 'floorPixel(normalMap, floorJoint.w)');
  }

  // ---------------------------------------------------------- texture places
  // Texture coordinates in metres, projected from the side each triangle faces. Points
  // shared by triangles facing different sides are doubled. Wood grain runs along the piece.
  function unwrap(source, scale, kind, piece) {
    const pos = source.attributes.position, nor = source.attributes.normal, s = scale.toArray();
    source.computeBoundingBox();
    const size = source.boundingBox.getSize(new THREE.Vector3()).toArray().map((v, i) => v * s[i]);
    const grain = kind === 'oak' ? size.indexOf(Math.max(...size)) : 1;
    const total = source.index ? source.index.count : pos.count, from = [], uv = [], index = new Uint32Array(total), made = new Int32Array(pos.count * 3).fill(-1);
    const p = pos.array, tri = [0, 0, 0], shift = [(piece * 0.379) % 1, (piece * 0.733) % 1];
    for (let t = 0; t < total; t += 3) {
      for (let k = 0; k < 3; k++) tri[k] = source.index ? source.index.array[t + k] : t + k;
      const [a, b, c] = tri.map(i => i * 3);
      const e = [0, 1, 2].map(i => (p[b + i] - p[a + i]) * s[i]), f = [0, 1, 2].map(i => (p[c + i] - p[a + i]) * s[i]);
      const n = [Math.abs(e[1] * f[2] - e[2] * f[1]), Math.abs(e[2] * f[0] - e[0] * f[2]), Math.abs(e[0] * f[1] - e[1] * f[0])];
      const axis = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] >= n[2] ? 1 : 2;
      const along = axis === grain ? (axis + 2) % 3 : grain, across = 3 - axis - along;
      for (let k = 0; k < 3; k++) {
        const key = tri[k] * 3 + axis;
        if (made[key] < 0) {
          made[key] = from.length;
          from.push(tri[k]);
          uv.push(p[tri[k] * 3 + across] * s[across] + shift[0], p[tri[k] * 3 + along] * s[along] + shift[1]);
        }
        index[t + k] = made[key];
      }
    }
    const g = new THREE.BufferGeometry(), copy = attr => { const out = new Float32Array(from.length * 3); from.forEach((v, i) => { out[i * 3] = attr.array[v * 3]; out[i * 3 + 1] = attr.array[v * 3 + 1]; out[i * 3 + 2] = attr.array[v * 3 + 2]; }); return new THREE.BufferAttribute(out, 3); };
    g.setAttribute('position', copy(pos));
    g.setAttribute('normal', copy(nor));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv), 2));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return g;
  }

  // ------------------------------------------------------------------ export
  // Plain copies for a .glb file, which knows nothing of the gain, the floor shader,
  // or a roughness picture without a metalness picture.
  function forExport(root) {
    const copies = new Map();
    root.traverse(o => {
      const kind = o.material && o.material.userData && o.material.userData.surface;
      if (!kind) return;
      if (!copies.has(o.material)) {
        const m = o.material.clone(), own = _floors.get(o.material);
        m.color.setRGB(...m.color.toArray().map(v => Math.min(1, v)));
        m.roughness *= ROUGH_MEAN;
        m.roughnessMap = null;
        m.userData = {};
        if (own) {
          m.map = m.map.clone();
          m.map.repeat.copy(own.floorRepeat.value);
          m.normalMap = null;
        }
        copies.set(o.material, m);
      }
      o.material = copies.get(o.material);
    });
  }

  // Two empty shapes, so that the shaders for textured wood and cloth are ready at the
  // start and the first wooden chair in a hall does not make a click wait for one
  Hooks.setup.push(() => [THREE.FrontSide, THREE.DoubleSide].forEach(side => {
    const maps = { map: texture('255,255,255', 1, THREE.sRGBEncoding), normalMap: texture('128,128,255', 1, THREE.LinearEncoding), roughnessMap: texture('255,255,255', 1, THREE.LinearEncoding) };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0, 0), new THREE.MeshStandardMaterial({ side, ...maps }));
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    scene.add(mesh);
  }));

  // Calls fn when nothing is loading any more
  const whenReady = fn => { if (waiting) readyCalls.push(fn); else fn(); };

  return { KINDS, dress, floor, floorKind, unwrap, toneCurve, forExport, whenReady, busy: () => waiting > 0 };
})();
