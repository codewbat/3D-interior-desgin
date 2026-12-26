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

  // ------------------------------------------------------------------- walls
  // Finishes are drawn in the wall's own colour: tile is [width, height] of the picture in
  // metres, rough and bump the surface. Each is drawn twice with the same dice, once in
  // colours and once as heights for the bumps. ink(light, shade): light 0 is the wall's own
  // colour, below it darker, above it lighter; shade is the height, 0 to 1.
  const FINISH = {
    texture: { tile: [1.6, 1.6], bump: 0.55, draw(x, S, ink, rnd) {
      const mark = (n, size, light, shade) => { for (let i = 0; i < n; i++) { const px = rnd() * S, py = rnd() * S, r = size * (0.5 + rnd()), a = rnd() * 3.1, up = rnd() > 0.5; x.fillStyle = ink(up ? light : -light, up ? 0.5 + shade : 0.5 - shade); wrap(S, r, px, py, (cx, cy) => { x.beginPath(); x.ellipse(cx, cy, r, r * 0.3, a, 0, 7); x.fill(); }); } };
      mark(500, 26, 0.012, 0.09); mark(900, 9, 0.018, 0.14);
    } },
    brick: { tile: [0.96, 0.64], bump: 1.5, draw(x, S, ink, rnd) {
      x.fillStyle = ink(0.55, 0.15); x.fillRect(0, 0, S, S);
      const w = S / 4, h = S / 8, gap = S * 0.011;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
        const left = c * w + (r % 2 ? w / 2 : 0), light = (rnd() - 0.55) * 0.22, tall = 0.7 + rnd() * 0.2;
        [left, left - S].forEach(px => { x.fillStyle = ink(light, tall); x.beginPath(); x.rect(px + gap, r * h + gap, w - gap * 2, h - gap * 2); x.fill(); });
        for (let i = 0; i < 26; i++) { const px = left + gap * 2 + rnd() * (w - gap * 4), py = r * h + gap * 2 + rnd() * (h - gap * 4), s = 1 + rnd() * 3; x.fillStyle = ink(light + (rnd() - 0.5) * 0.12, tall - 0.12); x.fillRect(px % S, py, s, s); }
      }
    } },
    stripes: { tile: [0.4, 0.4], bump: 0.15, draw(x, S, ink) {
      [[0, 0.5, 0], [0.5, 0.5, 0.2], [0.5, 0.012, -0.14], [0.988, 0.012, -0.14]].forEach(([from, wide, light]) => { x.fillStyle = ink(light, 0.5 + light); x.fillRect(from * S, 0, wide * S + 0.5, S); });
    } },
    damask: { tile: [0.62, 0.86], bump: 0.35, draw(x, S, ink) {
      const leaf = (px, py, angle, len, wide) => { x.save(); x.translate(px, py); x.rotate(angle); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(wide, -len * 0.3, wide * 0.7, -len * 0.8, 0, -len); x.bezierCurveTo(-wide * 0.7, -len * 0.8, -wide, -len * 0.3, 0, 0); x.fill(); x.restore(); };
      const motif = (px, py) => {
        const k = S / 512;
        x.fillStyle = ink(0.24, 0.8);
        [[0, 118, 30], [0.42, 100, 24], [-0.42, 100, 24], [0.92, 80, 20], [-0.92, 80, 20], [1.6, 62, 16], [-1.6, 62, 16], [2.35, 74, 17], [-2.35, 74, 17], [Math.PI, 104, 22]].forEach(([a, len, wide]) => leaf(px + Math.sin(a) * 13 * k, py - Math.cos(a) * 13 * k, a, len * k, wide * k));
        x.strokeStyle = ink(0.24, 0.8); x.lineWidth = 5 * k;
        [-1, 1].forEach(s => { x.beginPath(); x.moveTo(px, py + 118 * k); x.bezierCurveTo(px + s * 120 * k, py + 96 * k, px + s * 128 * k, py - 30 * k, px + s * 74 * k, py - 96 * k); x.stroke(); });
        x.fillStyle = ink(0, 0.4);
        [[0, 70, 9], [0.42, 58, 7], [-0.42, 58, 7], [Math.PI, 62, 7]].forEach(([a, len, wide]) => leaf(px + Math.sin(a) * 28 * k, py - Math.cos(a) * 28 * k, a, len * k, wide * k));
      };
      [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v]) => motif(u * S, v * S));
    } },
    leaves: { tile: [0.8, 0.8], bump: 0.25, draw(x, S, ink, rnd) {
      for (let i = 0; i < 34; i++) {
        const px = rnd() * S, py = rnd() * S, turn = rnd() * 6.3, len = S * (0.09 + rnd() * 0.05), light = [0.22, 0.3, -0.13][i % 3];
        wrap(S, len * 1.7, px, py, (cx, cy) => {
          x.save(); x.translate(cx, cy); x.rotate(turn);
          x.strokeStyle = x.fillStyle = ink(light, 0.75); x.lineWidth = S * 0.005;
          x.beginPath(); x.moveTo(0, len); x.quadraticCurveTo(len * 0.2, 0, 0, -len); x.stroke();
          for (let k = -2; k <= 2; k++) [-1, 1].forEach(s => { const y = -k * len * 0.36; x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(s * len * 0.34, y - len * 0.36, s * len * 0.5, y - len * 0.3); x.quadraticCurveTo(s * len * 0.36, y - len * 0.02, 0, y); x.fill(); });
          x.restore();
        });
      }
    } },
    geometric: { tile: [0.5, 0.5], bump: 0.25, draw(x, S, ink) {
      x.strokeStyle = ink(0.3, 0.85); x.lineWidth = S * 0.014;
      const h = S / 2, ring = (cx, cy, r) => { x.beginPath(); for (let i = 0; i <= 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.stroke(); };
      [[0, 0], [h, h], [S, 0], [0, S], [S, S]].forEach(([cx, cy]) => { ring(cx, cy, h * 0.76); ring(cx, cy, h * 0.6); });
      x.beginPath(); [[0, h], [h, 0], [S, h], [h, S], [0, h]].forEach(([cx, cy]) => x.lineTo(cx, cy)); x.stroke();
    } }
  };
  // Draws something again on the other side where it runs over the edge, so the picture repeats
  function wrap(S, r, px, py, draw) { [-S, 0, S].forEach(dx => [-S, 0, S].forEach(dy => { if (px + dx > -r && px + dx < S + r && py + dy > -r && py + dy < S + r) draw(px + dx, py + dy); })); }

  function drawFinish(kind, ink) {
    const [c, x] = canvas(SIZE / 2);
    x.fillStyle = ink(0, 0.5);
    x.fillRect(0, 0, c.width, c.height);
    FINISH[kind].draw(x, c.width, ink, Models.kit.seeded(23));
    return c;
  }
  const inkOf = color => { const rgb = [color >> 16 & 255, color >> 8 & 255, color & 255], dark = Math.max(...rgb) < 90; return light => { const k = light > 0 && dark ? light * 0.7 : light; return `rgb(${rgb.map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))})`; }; };

  // From a picture of heights to the directions a surface faces
  function bumpsOf(kind) {
    const source = drawFinish(kind, (light, shade) => `rgb(${[shade, shade, shade].map(v => Math.round(clamp(v, 0, 1) * 255))})`), S = source.width;
    const px = source.getContext('2d').getImageData(0, 0, S, S).data, [c, x] = canvas(S), image = x.createImageData(S, S), at = (i, j) => px[((j + S) % S * S + (i + S) % S) * 4] / 255;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const dx = (at(i - 1, j) - at(i + 1, j)) * 2, dy = (at(i, j + 1) - at(i, j - 1)) * 2, n = Math.hypot(dx, dy, 1), k = (j * S + i) * 4;
      image.data[k] = (dx / n * 0.5 + 0.5) * 255; image.data[k + 1] = (dy / n * 0.5 + 0.5) * 255; image.data[k + 2] = (1 / n * 0.5 + 0.5) * 255; image.data[k + 3] = 255;
    }
    x.putImageData(image, 0, 0);
    return c;
  }

  function wallTexture(c, encoding) {
    const t = texture('255,255,255', 1, encoding);
    t.image = c;
    return t;
  }
  const bumps = new Map(), papers = new Map(); // drawn pictures; the last 24 colours are kept
  function finishMaterial(kind, color, roughness) {
    if (!bumps.has(kind)) bumps.set(kind, wallTexture(bumpsOf(kind), THREE.LinearEncoding));
    const key = `${kind}|${color}`;
    if (!papers.has(key)) {
      papers.set(key, wallTexture(drawFinish(kind, inkOf(color)), THREE.sRGBEncoding));
      if (papers.size > 24) { const [oldest, gone] = papers.entries().next().value; papers.delete(oldest); gone.dispose(); }
    }
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: papers.get(key), normalMap: bumps.get(kind), roughness: kind === 'brick' ? 0.95 : roughness });
    m.normalScale.set(FINISH[kind].bump, FINISH[kind].bump);
    return m;
  }

  // Frames of moulding on a painted wall: a rail, low panels under it and high ones above
  // Its edge is drawn a little darker, so the frames show from across the room
  function panelling(length, height, color) {
    const g = new THREE.Group(), n = Math.max(1, Math.round(length / 1.05)), wide = length / n, rail = Math.min(0.95, height * 0.36), gap = 0.11, t = 0.045, deep = 0.011, ink = inkOf(color);
    const [face, edge] = [0.1, -0.24].map(light => new THREE.MeshStandardMaterial({ color: new THREE.Color(ink(light)).getHex(), roughness: 0.55 }));
    const strip = (x, y, w, h) => [[face, 0, deep], [edge, 0.014, 0.005]].forEach(([material, more, thick]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w + more * 2, h + more * 2, thick), material); m.position.set(x, y - height / 2, thick / 2); g.add(m); });
    strip(0, rail, length, 0.05);
    strip(0, height - 0.05, length, 0.09);
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + wide * (i + 0.5), w = wide - gap * 2;
      if (w > 0.12) [[0.2, rail - gap], [rail + gap, height - 0.24]].forEach(([a, b]) => { if (b - a < 0.15) return; strip(x, a, w, t); strip(x, b, w, t); [-1, 1].forEach(s => strip(x + s * (w - t) / 2, (a + b) / 2, t, b - a)); });
    }
    return Models.bake(g);
  }

  // A wall of this size, its middle at 0, 0, 0 and its front to +z
  function wall(color, finish, length, height, roughness) {
    const g = new THREE.Group(), plane = new THREE.PlaneGeometry(length, height), drawn = FINISH[finish];
    if (drawn) { const uv = plane.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * length / drawn.tile[0], uv.getY(i) * height / drawn.tile[1]); }
    const material = drawn ? finishMaterial(finish, color, roughness) : new THREE.MeshStandardMaterial({ color, roughness: finish === 'panelling' ? 0.6 : roughness });
    g.add(new THREE.Mesh(plane, material));
    if (finish === 'panelling') g.add(panelling(length, height, color));
    return g;
  }
  // A small picture of a finish, for its button
  const swatches = new Map();
  function swatch(finish, color) {
    const key = `${finish}|${color}`;
    if (!swatches.has(key)) {
      const [c, x] = canvas(120), ink = inkOf(color);
      if (FINISH[finish]) x.drawImage(drawFinish(finish, ink), 0, 0, 120, 120); else {
        x.fillStyle = ink(0); x.fillRect(0, 0, 120, 120);
        if (finish === 'panelling') [[14, 12, 40, 56], [66, 12, 40, 56], [14, 84, 40, 24], [66, 84, 40, 24]].forEach(([a, b, w, h]) => { x.lineWidth = 3; x.strokeStyle = ink(-0.22); x.strokeRect(a + 1, b + 1, w, h); x.strokeStyle = ink(0.4); x.strokeRect(a, b, w, h); });
      }
      if (swatches.size > 80) swatches.clear();
      swatches.set(key, c.toDataURL());
    }
    return swatches.get(key);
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

  return { KINDS, dress, floor, floorKind, wall, swatch, unwrap, toneCurve, forExport, whenReady, busy: () => waiting > 0 };
})();
