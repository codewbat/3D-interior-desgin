// ============================================================================
// 🏛️ CONVERSATIONAL AI 3D SCENE STUDIO (MULTI-DOMAIN ARCHITECTURAL ENGINE)
// ============================================================================

let scene, camera, renderer, controls;
let ambientLight, dirLight;
let ceilingGroup, wallsGroup, gridHelper, windowsGroup;
let gltfLoader;

// Feature files register here instead of editing the start-up and the draw loop.
//   setup: functions called once, when the page and the studio are ready but no design is open yet
//   frame: functions called before every frame with the seconds since the last; return true to keep drawing
// Events on document: studio:opened (another design is on screen), studio:changed (any edit), studio:saved
const Hooks = { setup: [], frame: [] };
const announce = (name, detail) => document.dispatchEvent(new CustomEvent(`studio:${name}`, { detail }));

// 🧠 Persistent Scene State (Modified dynamically per conversational prompt & Groq AI)
let sceneState = {
  roomType: "hall", // a key of ROOM_TYPES
  room: {
    width: 30,
    length: 40,
    height: 8,
    floorStyle: "italian_white_marble",
    wallColor: 0xf0efe8,
    priceFloor: false, // a rented hall already has a floor
    notch: null // an L-shaped room: { corner: 'ne'|'nw'|'se'|'sw', w, l } in metres is cut away
  },
  innerWalls: [], // { id, x, z, r: 0|90, len, door: null | { at, w } }; at is from the wall's middle
  items: [], // everything added by hand: { id, t: type, x, z, r } or { id, t, wall, u, y }
  hidden: { stage: false, sofa: false, curtains: false, arch: false, aisle: false },
  view: { ceiling: true, walls: true, grid: false },
  walkway: {
    style: "black_marble_gold_inlay",
    width: 4,
    position: { x: 0, y: 0.02, z: 2.0 },
    length: 32.0
  },
  stage: {
    width: 12.0,
    depth: 6.0,
    height: 0.65,
    shape: "curved_front", // "rectangular" | "curved_front" | "tiered_oval"
    floorColor: 0x1c1917,
    position: { x: 0, y: 0.32, z: -17.0 },
    steps: { count: 2, width: 6.0 },
    sofa: {
      count: 1, // 1 central loveseat, or 3 (loveseat + 2 side chairs)
      style: "royal_maharaja", // "royal_maharaja" | "french_baroque" | "modern_luxury"
      fabricColor: 16645111, // 0xfdfbf7 Ivory Silk
      frameColor: 13938487,  // 0xd4af37 Carved Gold Leaf
      tufted: true,
      cushionsCount: 2
    },
    curtains: {
      style: "swag_valance", // "swag_valance" | "pillar_drapes" | "sheer_waterfall"
      color: 7475489,        // 0x721121 Velvet Crimson
      length: 6.5,           // drape drop in meters
      hasGoldTiebacks: true,
      sheerOverlay: true
    },
    floralDecor: {
      hasFloralArches: true,
      archType: "double_corinthian_arch", // "double_corinthian_arch" | "monumental_circle" | "floral_canopy"
      flowerType: "dutch_roses_hydrangea", // "dutch_roses_hydrangea" | "luxury_peonies" | "exotic_orchids" | "carnations_gypsophila" | "marigold_jasmine"
      flowerTier: "dutch_roses_hydrangea",
      primaryColor: 7475489, // Crimson Rose
      secondaryColor: 16766432, // Blush/Gold
      greeneryDensity: "lush"
    },
    lighting: {
      spotlightColor: 16772306,
      intensity: 2.2,
      tier: "palace_chandeliers"
    },
    hasFloralArches: true,
    curtainColor: 7475489,
    curtainPosition: { x: 0, y: 4.0, z: -19.2 }
  },
  tables: {
    count: 40,
    pattern: "dual_wing", // "dual_wing" | "honeycomb" | "dancefloor" | "radial_ring"
    style: "silk_pleated",
    clothColor: 13938487, // 0xd4af37 Gold Brocade Zari
    wrapType: "gold_brocade_zari",
    wrapRate: 48.0,
    wrapRoughness: 0.35,
    wrapMetalness: 0.65,
    radius: 0.9,
    height: 0.76,
    positions: [] // Array of { id, x, y, z } for each table
  },
  chairs: {
    countPerTable: 10,
    style: "chiavari",
    cushionColor: 7475489, // 0x721121
    frameColor: 13938487,  // 0xd4af37
    sashType: "crimson_velvet",
    sashRate: 6.0,
    cushionRate: -1, // extra price of the cushion in USD; -1 = read it from the colour
    sashColor: 7475489,
    distanceFromTable: 1.35
  },
  chandeliers: {
    count: 5,
    style: "cascading",
    lightColor: 16772306, // 0xffecd2
    positions: [] // Array of { id, x, y, z } for each chandelier
  },
  windows: {
    count: 14,
    height: 5
  },
  lighting: {
    theme: "evening"
  },
  customModels: {
    chair: null,
    table: null,
    chandelier: null,
    stage_decor: null
  }
};

function setupSceneLighting() {
  ambientLight = new THREE.AmbientLight(0xffecd2, 0.35);
  scene.add(ambientLight);

  dirLight = new THREE.DirectionalLight(0xfff8ee, 1.2);
  dirLight.position.set(15, 30, 20);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 100;
  dirLight.shadow.bias = -0.0002;
  dirLight.shadow.normalBias = 0.04;
  scene.add(dirLight);
}

// ============================================================================
// 🏗️ RENDER SCENE FROM SCENE STATE (MULTI-ARCHETYPE DISPATCHER)
// ============================================================================
// Free GPU buffers of everything a re-render replaces. Safe for shared or
// custom-model geometry too: three.js re-uploads it if it is drawn again.
function disposeTree(root) {
  if (!root) return;
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) [].concat(o.material).forEach(m => {
      if (m.map && m.map.isCanvasTexture) m.map.dispose();
      m.dispose();
    });
    if (o.isLight && o.shadow && o.shadow.map) {
      o.shadow.map.dispose();
      o.shadow.map = null;
    }
  });
}

// The scene is made of named parts. A part is rebuilt only when the values it is
// made from change, so a new curtain colour touches the curtains and nothing else.
const _parts = new Map(); // name -> { key, group }
let _partsSeen = new Set();
const partGroup = name => { const p = _parts.get(name); return p ? p.group : null; };

function scenePart(name, inputs, build) {
  _partsSeen.add(name);
  const key = JSON.stringify(inputs), old = _parts.get(name);
  if (old && old.key === key) return;
  if (old) scene.remove(old.group);
  const group = new THREE.Group();
  build(group);
  finalizeMaterials(group);
  scene.add(group);
  _parts.set(name, { key, group });
  renderer.shadowMap.needsUpdate = true;
}

// Finished models by their settings, so going back to an earlier choice is instant.
// Materials are not freed on every change: that makes the graphics card compile
// its shaders again, which was most of the old one-second pause.
const _built = new Map();
function builtModel(name, inputs, build) {
  const key = name + JSON.stringify(inputs);
  const model = _built.get(key) || build();
  _built.delete(key);
  _built.set(key, model); // newest last
  if (_built.size > 40) {
    const [oldest, gone] = _built.entries().next().value;
    _built.delete(oldest);
    disposeTree(gone);
  }
  return model;
}

function renderSceneFromState() {
  _partsSeen = new Set();
  if (isHall()) renderBanquetHall();
  else renderPlainRoom();
  _parts.forEach((p, name) => {
    if (_partsSeen.has(name)) return;
    scene.remove(p.group);
    _parts.delete(name);
  });
  ceilingGroup = partGroup('ceiling'); wallsGroup = partGroup('walls'); windowsGroup = partGroup('windows'); gridHelper = partGroup('grid');
  renderItems();

  // The sun's shadow covers just this room, so small rooms get sharp shadows
  const reach = Math.hypot(sceneState.room.width, sceneState.room.length) / 2 + 2;
  if (dirLight.shadow.camera.right !== reach) {
    Object.assign(dirLight.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    dirLight.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }
  syncControls();
  invalidate();
  changed();
}

// A fixed set of lamps, moved to where light is needed. Changing the number of
// lights would make every shader compile again.
const _lamps = [], _stageLamps = [];
function setupLamps() {
  for (let i = 0; i < (window.innerWidth < 768 ? 3 : 5); i++) _lamps.push(new THREE.PointLight(0xffffff, 0, 10, 2));
  for (let i = 0; i < 2; i++) { const l = new THREE.SpotLight(0xfff0dc, 0, 14, Math.PI / 3.5, 0.4); _stageLamps.push(l); scene.add(l.target); }
  scene.add(..._lamps, ..._stageLamps);
}

function placeLamps() {
  const { room, view, stage, chandeliers, items } = sceneState, H = room.height, want = [];
  if (isHall()) {
    const rings = chandeliers.style === 'modern_rings', n = Math.min(_lamps.length, chandeliers.positions.length), boost = chandeliers.positions.length / Math.max(1, n);
    if (view.ceiling) for (let i = 0; i < n; i++) { const p = chandeliers.positions[Math.round((i + 0.5) * chandeliers.positions.length / n - 0.5)]; want.push([p.x, p.y - 1.2, p.z, rings ? 0xfff2d4 : chandeliers.lightColor, (rings ? 1.5 : 1.2) * Math.min(1.6, boost), 18]); }
  } else want.push([roomMiddle().x, H * 0.8, roomMiddle().z, 0xfff1dc, 0.5, Math.max(room.width, room.length) * 2]);
  items.forEach(it => { const d = itemDef(it); if (d.light && want.length < _lamps.length) want.push([it.x, d.light > 0 ? d.light : H + d.light, it.z, 0xffe0b0, 0.7, 6]); });
  _lamps.forEach((l, i) => {
    const w = want[i];
    l.intensity = w ? w[4] : 0;
    if (w) { l.position.set(w[0], w[1], w[2]); l.color.setHex(w[3]); l.distance = w[5]; }
  });
  const onStage = isHall() && partShown(sceneState, 'stage');
  _stageLamps.forEach((l, i) => {
    l.intensity = onStage ? 1 : 0;
    l.position.set(i ? 2.5 : -2.5, H * 0.85, stage.position.z + 4);
    l.target.position.set(0, stage.height + 1, stage.position.z);
  });
}

// Builders use plain sRGB hex colours, but this three.js version lights them as
// linear values, which washes deep tones out (crimson turned pink). Convert each
// material once. Loaded GLB materials are already linear and are pre-registered.
const _linearMaterials = new WeakSet();
const THEME_ENV_INTENSITY = { evening: 0.55, daylight: 0.9, royal: 0.35, cyber: 0.3 };

function finalizeMaterials(root = scene, envIntensity = THEME_ENV_INTENSITY[sceneState.lighting.theme] || 0.55) {
  root.traverse(o => {
    if (!o.material) return;
    [].concat(o.material).forEach(m => {
      if ('envMapIntensity' in m) m.envMapIntensity = envIntensity;
      if (_linearMaterials.has(m)) return;
      _linearMaterials.add(m);
      if (m.color) m.color.convertSRGBToLinear();
      if (m.emissive) m.emissive.convertSRGBToLinear();
      if (m.userData.gain) m.color.multiplyScalar(m.userData.gain); // makes up for the photo texture on it
    });
  });
}

// Soft studio surroundings for reflections; without them metals render near black.
function buildEnvironment(targetRenderer) {
  const env = new THREE.Scene();
  const panel = (color, strength, w, h, d, x, y, z, side = THREE.FrontSide) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side })
    );
    mesh.position.set(x, y, z);
    env.add(mesh);
  };
  panel(0x8a7f72, 1, 20, 10, 20, 0, 4, 0, THREE.BackSide);
  panel(0xfff1dc, 7, 8, 0.2, 8, 0, 8.6, 0);
  panel(0xffe2b8, 4, 0.2, 4, 10, -9.5, 4, 0);
  panel(0xe6efff, 4, 0.2, 4, 10, 9.5, 4, 0);
  const pmrem = new THREE.PMREMGenerator(targetRenderer);
  const texture = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
  disposeTree(env);
  return texture;
}

function getTableWrapInfo(typeId) {
  const defaultList = [
    { id: "gold_brocade_zari", name: "Gold Brocade Zari Wrap", rate_usd: 48.0, hex: 13938487, roughness: 0.35, metalness: 0.65 },
    { id: "royal_sapphire", name: "Royal Sapphire Satin Wrap", rate_usd: 34.0, hex: 1981066, roughness: 0.5, metalness: 0.2 },
    { id: "velvet_crimson", name: "Heavy Velvet Crimson Drape", rate_usd: 28.0, hex: 7475489, roughness: 0.75, metalness: 0.05 },
    { id: "ivory_silk", name: "Pleated Ivory Silk Wrap", rate_usd: 18.0, hex: 16645111, roughness: 0.6, metalness: 0.1 },
    { id: "cotton_linen", name: "Crisp Cotton Linen Wrap", rate_usd: 8.0, hex: 16777215, roughness: 0.9, metalness: 0.0 }
  ];
  const catalog = (itemCatalogDB && itemCatalogDB.elastic_decor_catalog && itemCatalogDB.elastic_decor_catalog.table_cloth_wraps) || defaultList;
  return catalog.find(w => w.id === typeId) || catalog[0];
}

function getChairSashInfo(typeId) {
  const defaultList = [
    { id: "royal_silk", name: "Royal Silk Sash & Bow", rate_usd: 8.0, hex: 13938487 },
    { id: "crimson_velvet", name: "Crimson Velvet Tieback", rate_usd: 6.0, hex: 7475489 },
    { id: "organza_sheer", name: "Golden Organza Sheer Sash", rate_usd: 4.0, hex: 16766432 },
    { id: "standard_poly", name: "Standard Tailored Chair Wrap", rate_usd: 2.0, hex: 16777215 }
  ];
  const catalog = (itemCatalogDB && itemCatalogDB.elastic_decor_catalog && itemCatalogDB.elastic_decor_catalog.chair_sash_wraps) || defaultList;
  return catalog.find(s => s.id === typeId) || catalog[1];
}

function getFlooringMaterialInfo(typeId) {
  const defaultList = [
    { id: "italian_white_marble", name: "Italian Carrara White Marble", rate_per_sqm_usd: 45.0, color_hex: 16382457, roughness: 0.12, metalness: 0.25 },
    { id: "hardwood_walnut", name: "Artisan Hardwood Walnut Parquet", rate_per_sqm_usd: 38.0, color_hex: 4927008, roughness: 0.45, metalness: 0.1 },
    { id: "heritage_floral_carpet", name: "Heritage Royal Floral Woven Carpet", rate_per_sqm_usd: 30.0, color_hex: 5249583, roughness: 0.85, metalness: 0.05 },
    { id: "red_velvet_carpet", name: "Plush Royal Red Velvet Carpet", rate_per_sqm_usd: 22.0, color_hex: 7475489, roughness: 0.8, metalness: 0.0 },
    { id: "standard_carpet", name: "Commercial Event Seamless Carpet", rate_per_sqm_usd: 14.0, color_hex: 3355443, roughness: 0.9, metalness: 0.0 }
  ];
  const catalog = (itemCatalogDB && itemCatalogDB.elastic_decor_catalog && itemCatalogDB.elastic_decor_catalog.venue_flooring_materials) || defaultList;
  let normId = typeId;
  if (typeId === "white_marble") normId = "italian_white_marble";
  else if (typeId === "polished_wood") normId = "hardwood_walnut";
  else if (typeId === "dark_marble") normId = "italian_white_marble";
  return catalog.find(f => f.id === normId) || catalog[0];
}

// The floor's material, with its picture repeated to fit a floor of this size in metres
function floorMaterial(style, width, length, polished) {
  const info = getFlooringMaterialInfo(style);
  return Surfaces.floor(new THREE.MeshStandardMaterial({
    color: style === 'dark_marble' ? 0x24262d : info.color_hex, roughness: Math.max(polished ? 0.26 : 0.3, info.roughness),
    metalness: info.metalness * (polished ? 0.4 : 0.2)
  }), style, width, length);
}

function getFloralBloomInfo(typeId) {
  const defaultList = [
    { id: "luxury_peonies", name: "Imported Dutch Peonies & Orchids", price_usd: 1100.0, color_hex: 16753350 },
    { id: "exotic_orchids", name: "Exotic Royal Orchids & Lilies", price_usd: 750.0, color_hex: 10040319 },
    { id: "dutch_roses_hydrangea", name: "Fresh Dutch Roses & Hydrangea", price_usd: 450.0, color_hex: 7475489 },
    { id: "carnations_gypsophila", name: "White Carnations & Baby's Breath", price_usd: 220.0, color_hex: 16777215 },
    { id: "marigold_jasmine", name: "Heritage Vedic Marigold & Jasmine", price_usd: 120.0, color_hex: 16104971 }
  ];
  const catalog = (itemCatalogDB && itemCatalogDB.elastic_decor_catalog && itemCatalogDB.elastic_decor_catalog.floral_bloom_tiers) || defaultList;
  let normId = typeId;
  if (typeId === "red_roses_orchid") normId = "exotic_orchids";
  else if (typeId === "blush_peony") normId = "luxury_peonies";
  else if (typeId === "white_roses_hydrangea") normId = "dutch_roses_hydrangea";
  return catalog.find(b => b.id === normId) || catalog[2];
}

// ============================================================================
// 🏛️ BANQUET HALL COMPONENT BUILDERS
// ============================================================================
function renderBanquetHall() {
  const { width, length, height, floorStyle, wallColor, walls } = sceneState.room;
  ensureSpatialCoordinates(false);

  scenePart('floor', [width, length, floorStyle, !!itemCatalogDB], g => {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, length), floorMaterial(floorStyle, width, length, true));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    vpTagObject(floor, 'venue_flooring', 'flooring', {});
    g.add(floor);
  });

  scenePart('walls', [width, length, height, wallColor, walls], g => {
    [['n', width, 0, -length / 2, 0], ['s', width, 0, length / 2, Math.PI], ['w', length, -width / 2, 0, Math.PI / 2], ['e', length, width / 2, 0, -Math.PI / 2]].forEach(([id, w, x, z, turn]) => {
      const wall = new THREE.Group();
      wall.add(wallMesh(id, w, height, 0.65)); // each wall can have a colour and finish of its own
      wall.position.set(x, 0, z);
      wall.rotation.y = turn;
      g.add(wall);
    });
    g.add(builtModel('trim', [width, length, height], () => Models.hallTrim({ width, length, height })));
  });

  scenePart('windows', [width, length, sceneState.windows], g => {
    const perSide = Math.floor(sceneState.windows.count / 2), step = length * 0.8 / Math.max(1, perSide - 1);
    const model = builtModel('window', [sceneState.windows.height], () => Models.windowUnit(sceneState.windows.height));
    for (let i = 0; i < perSide; i++) [-1, 1].forEach(side => {
      const win = model.clone();
      win.position.set(side * (width / 2 - 0.05), 0, -length * 0.4 + i * step);
      win.rotation.y = -side * Math.PI / 2;
      g.add(win);
    });
  });

  const ch = sceneState.chandeliers;
  scenePart('ceiling', [width, length, height, ch.style, ch.positions, !!customModel('chandelier')], g => {
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, length), new THREE.MeshStandardMaterial({ color: 0xefe6d6, roughness: 0.9 }));
    ceiling.position.y = height;
    ceiling.rotation.x = Math.PI / 2;
    g.add(ceiling);
    const model = customModel('chandelier') || builtModel('chandelier', [ch.style], () => Models.chandelier({ style: ch.style }));
    ch.positions.forEach(p => {
      const one = model.clone(), holder = new THREE.Group();
      holder.add(one);
      holder.position.set(p.x, p.y, p.z);
      vpTagObject(holder, 'chandelier_crystal', 'chandelier', {});
      g.add(holder);
    });
  });

  if (partShown(sceneState, 'aisle')) {
    const ww = sceneState.walkway, full = length * 0.8, run = Math.min(ww.length, full); // a shorter aisle keeps its stage end in place
    scenePart('aisle', [ww, length], g => {
      const aisle = builtModel('aisle', [ww.width, run, ww.style], () => Models.aisle({ width: ww.width, length: run, style: ww.style }));
      aisle.position.set(ww.position.x, 0.002, ww.position.z - (full - run) / 2);
      vpTagObject(aisle, 'aisle_walkway', 'walkway', {});
      g.add(aisle);
    });
  }

  if (partShown(sceneState, 'stage')) renderStage(sceneState.stage, height);

  // Every table is the same model; each copy only has its own place
  const table = tableModel(), chairs = chairRingModel(), reach = tableReach() * 2;
  scenePart('tables', [table.uuid, chairs.uuid, sceneState.tables.positions, reach], g => {
    sceneState.tables.positions.forEach((p, i) => {
      const unit = new THREE.Group();
      unit.add(cloneTagged(table), cloneTagged(chairs), contactShadow(reach, reach));
      unit.position.set(p.x, 0, p.z);
      unit.userData.tableIndex = i;
      g.add(unit);
    });
  });

  if (sceneState.buffetTable && sceneState.buffetTable.hasBuffet) {
    scenePart('buffet', [width, sceneState.tables.clothColor], g => {
      const buffet = builtModel('buffet', [sceneState.tables.clothColor], () => Models.buffet({ clothColor: sceneState.tables.clothColor }));
      buffet.position.set(-width / 2 + 0.9, 0, -2);
      buffet.rotation.y = Math.PI / 2;
      vpTagObject(buffet, 'buffet_station', 'buffet', {});
      g.add(buffet);
    });
  }

  scenePart('grid', [width, length], g => {
    const grid = new THREE.GridHelper(Math.max(width, length) * 1.1, 40, 0xd4af37, 0x2e3440);
    grid.position.y = 0.01;
    g.add(grid);
  });
}

function ensureSpatialCoordinates(forceRecalc = false) {
  const { width, length, height } = sceneState.room;
  const ww = sceneState.walkway;

  if (!sceneState.stage.position) {
    sceneState.stage.position = { x: 0, y: 0.3, z: parseFloat((-length / 2 + sceneState.stage.depth / 2 + 0.5).toFixed(2)) };
  }
  if (!sceneState.stage.curtainPosition) {
    sceneState.stage.curtainPosition = { x: 0, y: 4.0, z: parseFloat((sceneState.stage.position.z - 2.2).toFixed(2)) };
  }
  if (!sceneState.walkway.position) {
    sceneState.walkway.position = { x: 0, y: 0.02, z: 2.0 };
  }

  // Chandeliers spatial coordinates
  if (forceRecalc || !sceneState.chandeliers.positions || sceneState.chandeliers.positions.length !== sceneState.chandeliers.count) {
    sceneState.chandeliers.positions = [];
    const chCount = sceneState.chandeliers.count;
    const chZStep = (length * 0.76) / Math.max(1, chCount - 1);
    for (let i = 0; i < chCount; i++) {
      const chZ = chCount === 1 ? 0 : -length * 0.38 + i * chZStep;
      sceneState.chandeliers.positions.push({
        id: i + 1,
        x: 0,
        y: parseFloat((height - 0.2).toFixed(2)),
        z: parseFloat(chZ.toFixed(2))
      });
    }
  }

  // Tables spatial coordinates
  if (forceRecalc || !sceneState.tables.positions || sceneState.tables.positions.length !== sceneState.tables.count) {
    sceneState.tables.positions = [];
    const coords = computeTableCoords(sceneState.tables.pattern, sceneState.tables.count, width, length, ww.width);
    coords.forEach((pt, idx) => {
      sceneState.tables.positions.push({
        id: idx + 1,
        x: parseFloat(pt[0].toFixed(2)),
        y: 0,
        z: parseFloat(pt[1].toFixed(2))
      });
    });
  }
}

function computeTableCoords(pattern, count, width, length, walkwayWidth) {
  const coords = [];
  const minX = -width / 2 + 2.8;
  const maxX = width / 2 - 2.8;
  // Stage platform is at z <= -14.5m. Setting minZ to -length/2 + 8.5 (-11.5m) ensures 3m clearance!
  const minZ = -length / 2 + 8.5;
  const maxZ = length / 2 - 4.5;

  if (pattern === "radial_ring") {
    const centerX = 0, centerZ = 2.0;
    const ring1Radius = 6.5;
    const ring1Count = Math.min(16, Math.floor(count * 0.4));
    for (let i = 0; i < ring1Count; i++) {
      const angle = (i / ring1Count) * Math.PI * 2;
      coords.push([centerX + Math.cos(angle) * ring1Radius, centerZ + Math.sin(angle) * ring1Radius]);
    }
    const ring2Radius = 11.2;
    const ring2Count = count - coords.length;
    for (let i = 0; i < ring2Count; i++) {
      const angle = (i / ring2Count) * Math.PI * 2;
      coords.push([centerX + Math.cos(angle) * ring2Radius, centerZ + Math.sin(angle) * ring2Radius]);
    }
    return coords.slice(0, count);
  } else if (pattern === "dancefloor") {
    const leftCount = Math.ceil(count / 2);
    const rightCount = count - leftCount;
    const zSpan = maxZ - minZ;
    for (let i = 0; i < leftCount; i++) {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const x = -walkwayWidth / 2 - 2.8 - col * 4.2;
      const z = minZ + row * (zSpan / Math.max(1, Math.ceil(leftCount / 2) - 1));
      coords.push([x, z]);
    }
    for (let i = 0; i < rightCount; i++) {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const x = walkwayWidth / 2 + 2.8 + col * 4.2;
      const z = minZ + row * (zSpan / Math.max(1, Math.ceil(rightCount / 2) - 1));
      coords.push([x, z]);
    }
    return coords.slice(0, count);
  }

  return seatingGrid(count, width, length, walkwayWidth);
}

// How far a table with its chairs reaches from its centre
function tableReach() {
  const { radius, shape } = sceneState.tables;
  return (shape === 'rectangular' ? radius * 1.25 : radius) + 0.8;
}

// Every spot where a table fits: rows on both sides of the aisle, a walkway
// between chair backs, clear of the stage and the buffet.
function seatingSpots(width, length, walkwayWidth) {
  const reach = tableReach(), pitch = reach * 2 + 0.4, stage = sceneState.stage;
  const front = -length / 2 + (partShown(sceneState, 'stage') ? stage.depth + 2.2 : 0.5) + reach, back = length / 2 - 1 - reach;
  const aisle = partShown(sceneState, 'aisle') ? walkwayWidth : 1.6;
  const cols = Math.max(0, Math.floor((width / 2 - 0.35 - aisle / 2 - 0.2 - reach * 2) / pitch) + 1);
  const rows = Math.max(0, Math.floor((back - front) / pitch) + 1);
  const buffet = sceneState.buffetTable && sceneState.buffetTable.hasBuffet;
  const spots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) [-1, 1].forEach(side => {
    const x = side * (aisle / 2 + 0.2 + reach + c * pitch), z = rows > 1 ? front + r * (back - front) / (rows - 1) : (front + back) / 2;
    if (buffet && x - reach < -width / 2 + 1.7 && Math.abs(z + 2) < 2.2 + reach) return;
    spots.push([x, z]);
  });
  return spots;
}
const hallCapacity = () => Math.min(60, seatingSpots(sceneState.room.width, sceneState.room.length, sceneState.walkway.width).length);

// Few tables are spread out over the hall; many fill it from the front
function seatingGrid(count, width, length, walkwayWidth) {
  const spots = seatingSpots(width, length, walkwayWidth), step = Math.max(1, Math.floor(spots.length / 2 / Math.max(1, Math.ceil(count / 2))));
  if (count > spots.length) sceneState.tables.count = spots.length; // never through a wall
  const spread = [];
  for (let i = 0; i < spots.length / 2; i += step) spread.push(spots[i * 2], spots[i * 2 + 1]);
  return (spread.filter(Boolean).length >= count ? spread.filter(Boolean) : spots).slice(0, count);
}


function renderStage(stg, roomHeight) {
  const { width, depth, height, position, steps, sofa, curtains, floralDecor } = stg;
  const place = (name, inputs, itemId, type, y, z, build) => scenePart(name, [inputs, position.x, position.z, y, z], g => {
    const model = builtModel(name, inputs, build);
    model.position.set(position.x, y, position.z + z);
    vpTagObject(model, itemId, type, {});
    g.add(model);
  });

  const platform = { width, depth, height, shape: stg.shape, floorColor: stg.floorColor, stepCount: steps.count, stepWidth: steps.width };
  place('stage', platform, 'stage_platform', 'stage', 0, 0, () => Models.stage(platform));

  if (partShown(sceneState, 'sofa')) {
    const look = { count: sofa.count, fabricColor: sofa.fabricColor, frameColor: sofa.frameColor };
    place('stage-sofa', look, 'stage_maharaja_sofa', 'stage_sofa', height, -0.2, () => Models.sofa(look));
  }
  // Curtains hang just inside the back edge, so the hall wall never hides them
  if (partShown(sceneState, 'curtains')) {
    const look = { width, color: stg.curtainColor, style: curtains.style, sheer: curtains.sheerOverlay, drop: Math.min(curtains.length, roomHeight - height - 0.6) };
    place('stage-curtains', look, 'stage_curtains', 'stage_curtains', height, -depth / 2 + 0.3, () => Models.curtains(look));
  }
  if (floralDecor.hasFloralArches && partShown(sceneState, 'arch')) {
    const [primary, secondary] = stageFlowerColors(), look = { archType: floralDecor.archType, stageWidth: width, primary, secondary };
    place('stage-arch', look, 'stage_floral_decor', 'floral_arch', height, -depth / 2 + 0.95, () => Models.floralArch(look));
  }
}

// [main, second] flower colours for the stage arch and table centrepieces.
function stageFlowerColors() {
  const floral = sceneState.stage.floralDecor || {};
  if (floral.flowerColorHex) return [parseInt(floral.flowerColorHex.replace('#', ''), 16), floral.flowerSecondHex ? parseInt(floral.flowerSecondHex.slice(1), 16) : 0xffffff];
  return Models.FLOWERS[floral.flowerType] || Models.FLOWERS[floral.flowerTier] || Models.FLOWERS.white_roses_hydrangea;
}

// Clone an object and carry over its click-to-customize tags.
function cloneTagged(source) {
  const copy = source.clone();
  const from = [], to = [];
  source.traverse(o => from.push(o));
  copy.traverse(o => to.push(o));
  from.forEach((o, i) => {
    if (_vpClickableMap.has(o)) _vpClickableMap.set(to[i], _vpClickableMap.get(o));
  });
  return copy;
}


// Merged chair geometry -> chair positions, so a click still selects one chair.
const _chairSpots = new WeakMap();

function chairSelectionTarget(hit) {
  const spots = _chairSpots.get(hit.object.geometry);
  if (!spots) return null;
  const local = hit.object.worldToLocal(hit.point.clone()).setY(0);
  const nearest = spots.reduce((a, b) => (a.distanceTo(local) <= b.distanceTo(local) ? a : b));
  const target = new THREE.Object3D();
  target.position.copy(hit.object.localToWorld(nearest.clone()));
  target.userData.selectionSize = 0.5;
  return target;
}

function tableModel() {
  const { tables, chairs } = sceneState, custom = customModel('table'), k = tables.radius / 0.9;
  if (custom) return builtModel('own-table', [sceneState.customModels.table, k], () => {
    const g = new THREE.Group(), own = custom.clone();
    own.scale.set(k, 1, k);
    g.add(own);
    vpTagObject(g, 'table_banquet_round', 'table', {});
    return g;
  });
  const look = {
    shape: tables.shape || 'round', radius: tables.radius, height: tables.height, glassTop: tables.style === 'glass_gold',
    clothColor: tables.clothColor, roughness: tables.wrapRoughness, metalness: tables.wrapMetalness,
    napkinColor: chairs.sashColor || chairs.cushionColor, flowers: stageFlowerColors(), seats: chairs.countPerTable
  };
  return builtModel('table', look, () => {
    const g = new THREE.Group();
    g.add(Models.table(look));
    vpTagObject(g, vpGetDbItemId('table'), 'table', {});
    return g;
  });
}

// All chairs of one table, merged into a few meshes
function chairRingModel() {
  const { tables, chairs } = sceneState;
  return builtModel('chairs', [tables.shape, tables.radius, chairs, sceneState.customModels.chair, !!customModel('chair')], () => buildChairRing(chairs.countPerTable));
}

// Seats along the four sides in proportion to their length, never at a corner
function rectangularSeat(i, count, w, d) {
  const ends = Math.min(2, Math.floor(d / 0.6)) * (count > 4 ? 1 : 0), long = Math.max(1, Math.ceil((count - ends * 2) / 2));
  const spread = (k, n, len) => (n === 1 ? 0 : (k - (n - 1) / 2) * Math.max(0.5, Math.min(0.75, len / n)));
  if (i < long) return [spread(i, long, w), d / 2 + 0.42, Math.PI];
  if (i < long * 2) return [spread(i - long, long, w), -d / 2 - 0.42, 0];
  const k = i - long * 2;
  return k % 2 ? [w / 2 + 0.42, spread(k >> 1, Math.max(1, ends), d), -Math.PI / 2] : [-w / 2 - 0.42, spread(k >> 1, Math.max(1, ends), d), Math.PI / 2];
}

function buildChairRing(chairCount) {
  const tShape = sceneState.tables.shape || "round", tableRadius = sceneState.tables.radius;
  const lenX = tableRadius * 2.5, lenZ = tShape === "rectangular" ? tableRadius * 1.2 : tableRadius * 2;
  // Position chairs around the table perimeter with adequate spacing
  const chairDist = chairCount <= 4 ? (tableRadius + 0.42) : (tableRadius + 0.55);
  const chairTemplate = buildSingleChairMesh();
  const chairs = new THREE.Group();
  for (let i = 0; i < chairCount; i++) {
    const angle = (i / chairCount) * Math.PI * 2;
    
    let cx = 0, cz = 0, rotY = 0;
    
    if (tShape === "square" || tShape === "rectangular") {
      const w = tShape === "square" ? tableRadius * 2 : lenX, seat = rectangularSeat(i, chairCount, w, lenZ);
      cx = seat[0]; cz = seat[1]; rotY = seat[2];
    } else {
      cx = Math.cos(angle) * chairDist;
      cz = Math.sin(angle) * chairDist;
      rotY = -angle - Math.PI / 2;
    }

    const chair = chairTemplate.clone();
    chair.position.set(cx, 0, cz);
    chair.rotation.y = rotY;
    chairs.add(chair);
  }

  // Custom GLB chairs keep their own meshes; built-in ones are merged.
  let seating = chairs;
  if (!customModel('chair')) {
    seating = Models.bake(chairs);
    const spots = chairs.children.map(ch => ch.position.clone());
    seating.children.forEach(m => _chairSpots.set(m.geometry, spots));
  }
  vpTagObject(seating, vpGetDbItemId('chair'), 'chair', {});
  return seating;
}

function buildSingleChairMesh() {
  if (customModel('chair')) return customModel('chair').clone();
  const { style, frameColor, cushionColor, sashType, sashColor } = sceneState.chairs;
  return Models.chair({
    style, frameColor, cushionColor,
    sashColor: sashColor || getChairSashInfo(sashType || "crimson_velvet").hex
  });
}

// ============================================================================
// 🎨 AI AESTHETIC COLOR TEMPLATES & HARMONY ENGINE
// ============================================================================
const AI_COLOR_TEMPLATES = [
  {
    id: "royal_crimson_gold",
    name: "Royal Crimson & Imperial Gold",
    occasion: "Traditional Grand Wedding & Vedic Sangeet",
    vibe: "Opulent regal ambiance with deep crimson velvet and imperial gold leaf highlights.",
    aestheticScore: 98,
    budgetTier: "Luxury ($$$)",
    swatches: [
      { role: "Accent", name: "Crimson Velvet", hex: "#721121", color: 0x721121 },
      { role: "Metal", name: "Imperial Gold", hex: "#D4AF37", color: 0xd4af37 },
      { role: "Base", name: "Ivory Silk", hex: "#FDFBF7", color: 0xfdfbf7 },
      { role: "Light", name: "Warm Amber", hex: "#FFE8C8", color: 0xffe8c8 }
    ],
    patch: {
      stage: { curtainColor: 0x721121, sofa: { fabricColor: 0x721121 } },
      tables: { clothColor: 0xfdfbf7, wrapType: "gold_brocade" },
      chairs: { frameColor: 0xd4af37, cushionColor: 0x721121, sashType: "crimson_velvet" },
      room: { floorStyle: "italian_white_marble" },
      lighting: { tier: "palace_chandeliers" },
      floralDecor: { flowerTier: "dutch_roses_hydrangea", flowerType: "dutch_roses_hydrangea", primaryColor: 0x721121 }
    }
  },
  {
    id: "sapphire_silver_elegance",
    name: "Royal Sapphire & Chrome Silver",
    occasion: "Contemporary Aristocratic Gala & Reception",
    vibe: "Cool majestic nobility with royal sapphire blue drapery and mirror chrome silver chairs.",
    aestheticScore: 96,
    budgetTier: "Balanced ($$)",
    swatches: [
      { role: "Accent", name: "Sapphire Blue", hex: "#1E3A8A", color: 0x1e3a8a },
      { role: "Metal", name: "Chrome Silver", hex: "#C0C0C0", color: 0xc0c0c0 },
      { role: "Base", name: "Crisp Snow", hex: "#FFFFFF", color: 0xffffff },
      { role: "Light", name: "Crystal White", hex: "#F0F4FF", color: 0xf0f4ff }
    ],
    patch: {
      stage: { curtainColor: 0x1e3a8a, sofa: { fabricColor: 0x1e3a8a } },
      tables: { clothColor: 0xffffff, wrapType: "pure_silk" },
      chairs: { frameColor: 0xc0c0c0, cushionColor: 0x1e3a8a, sashType: "standard_poly" },
      room: { floorStyle: "italian_white_marble" },
      lighting: { tier: "dmx_moving_beams" },
      floralDecor: { flowerTier: "carnations_gypsophila", flowerType: "carnations_gypsophila", primaryColor: 0xffffff }
    }
  },
  {
    id: "emerald_champagne_brass",
    name: "Imperial Emerald & Champagne",
    occasion: "Palatial Heritage & Botanical Luxury",
    vibe: "Lush botanical prestige with forest emerald velvet and brushed champagne gold frames.",
    aestheticScore: 97,
    budgetTier: "Luxury ($$$)",
    swatches: [
      { role: "Accent", name: "Forest Emerald", hex: "#143622", color: 0x143622 },
      { role: "Metal", name: "Champagne Gold", hex: "#C5A059", color: 0xc5a059 },
      { role: "Base", name: "Champagne Silk", hex: "#F7F3E9", color: 0xf7f3e9 },
      { role: "Light", name: "Golden Glow", hex: "#FFF0D4", color: 0xfff0d4 }
    ],
    patch: {
      stage: { curtainColor: 0x143622, sofa: { fabricColor: 0x143622 } },
      tables: { clothColor: 0xf7f3e9, wrapType: "gold_brocade" },
      chairs: { frameColor: 0xd4af37, cushionColor: 0x143622, sashType: "gold_organza" },
      room: { floorStyle: "hardwood_walnut" },
      lighting: { tier: "golden_pinspots" },
      floralDecor: { flowerTier: "dutch_roses_hydrangea", flowerType: "dutch_roses_hydrangea", primaryColor: 0x143622 }
    }
  },
  {
    id: "blush_rose_pearl",
    name: "Blush Rose Quartz & Pearl",
    occasion: "Romantic Evening & Intimate Cocktail",
    vibe: "Soft ethereal romance with dusty blush rose drapes, warm champagne and ivory pearls.",
    aestheticScore: 94,
    budgetTier: "Economy ($)",
    swatches: [
      { role: "Accent", name: "Blush Rose", hex: "#C97A7E", color: 0xc97a7e },
      { role: "Metal", name: "Rose Gold", hex: "#E0A899", color: 0xe0a899 },
      { role: "Base", name: "Pearl Ivory", hex: "#FFFDF9", color: 0xfffdf9 },
      { role: "Light", name: "Soft Glow", hex: "#FFEAEF", color: 0xffeaef }
    ],
    patch: {
      stage: { curtainColor: 0xc97a7e, sofa: { fabricColor: 0xc97a7e } },
      tables: { clothColor: 0xfffdf9, wrapType: "cotton_linen" },
      chairs: { frameColor: 0xc0c0c0, cushionColor: 0xc97a7e, sashType: "ivory_satin" },
      room: { floorStyle: "italian_white_marble" },
      lighting: { tier: "ambient_led" },
      floralDecor: { flowerTier: "carnations_gypsophila", flowerType: "carnations_gypsophila", primaryColor: 0xc97a7e }
    }
  },
  {
    id: "midnight_onyx_gold",
    name: "Midnight Onyx & Polished Gold",
    occasion: "Modern High-Society Black-Tie Gala",
    vibe: "Architectural contrast with matte obsidian onyx finishes and gleaming gold leaf.",
    aestheticScore: 97,
    budgetTier: "Luxury ($$$)",
    swatches: [
      { role: "Accent", name: "Obsidian Onyx", hex: "#111317", color: 0x111317 },
      { role: "Metal", name: "Imperial Gold", hex: "#D4AF37", color: 0xd4af37 },
      { role: "Base", name: "Deep Charcoal", hex: "#1F242D", color: 0x1f242d },
      { role: "Light", name: "Tungsten Pin", hex: "#FFE0B2", color: 0xffe0b2 }
    ],
    patch: {
      stage: { curtainColor: 0x111317, sofa: { fabricColor: 0x111317 } },
      tables: { clothColor: 0x111317, wrapType: "royal_velvet" },
      chairs: { frameColor: 0x1c1917, cushionColor: 0xd4af37, sashType: "gold_organza" },
      room: { floorStyle: "dark_marble" },
      lighting: { tier: "palace_chandeliers" },
      floralDecor: { flowerTier: "dutch_roses_hydrangea", flowerType: "dutch_roses_hydrangea", primaryColor: 0xffffff }
    }
  },
  {
    id: "vedic_saffron_marigold",
    name: "Vedic Saffron & Royal Amber",
    occasion: "Traditional Mehendi, Haldi & Mandap Rituals",
    vibe: "Festive auspicious warmth with marigold garlands, saffron silks, and amber illumination.",
    aestheticScore: 95,
    budgetTier: "Economy ($)",
    swatches: [
      { role: "Accent", name: "Vedic Saffron", hex: "#D97706", color: 0xd97706 },
      { role: "Metal", name: "Warm Brass", hex: "#B45309", color: 0xb45309 },
      { role: "Base", name: "Raw Silk", hex: "#FEF3C7", color: 0xfef3c7 },
      { role: "Light", name: "Golden Diya", hex: "#FFD54F", color: 0xffd54f }
    ],
    patch: {
      stage: { curtainColor: 0xd97706, sofa: { fabricColor: 0xd97706 } },
      tables: { clothColor: 0xfef3c7, wrapType: "cotton_linen" },
      chairs: { frameColor: 0xd4af37, cushionColor: 0xd97706, sashType: "standard_poly" },
      room: { floorStyle: "heritage_floral_carpet" },
      lighting: { tier: "ambient_led" },
      floralDecor: { flowerTier: "marigold_jasmine", flowerType: "marigold_jasmine", primaryColor: 0xf59e0b }
    }
  }
];

function calculateAestheticHarmonyScore(state = sceneState) {
  if (!state) return { score: 90, verdict: "Harmonious", tip: "Colors coordinated.", matchingTemplate: null };

  const curtainCol = state.stage?.curtainColor || 0x721121;
  const clothCol = state.tables?.clothColor || 0xfdfbf7;
  const chairFrame = state.chairs?.frameColor || 0xd4af37;
  const chairCushion = state.chairs?.cushionColor || 0x721121;

  let bestTpl = null;
  let maxMatchPoints = -1;

  AI_COLOR_TEMPLATES.forEach(tpl => {
    let points = 0;
    if (tpl.patch.stage && tpl.patch.stage.curtainColor === curtainCol) points += 30;
    if (tpl.patch.tables && tpl.patch.tables.clothColor === clothCol) points += 25;
    if (tpl.patch.chairs && tpl.patch.chairs.frameColor === chairFrame) points += 25;
    if (tpl.patch.chairs && tpl.patch.chairs.cushionColor === chairCushion) points += 20;

    if (points > maxMatchPoints) {
      maxMatchPoints = points;
      bestTpl = tpl;
    }
  });

  let score = Math.min(100, Math.max(70, 75 + Math.round(maxMatchPoints * 0.23)));
  if (maxMatchPoints >= 90) score = 98;
  else if (maxMatchPoints >= 70) score = 95;
  else if (maxMatchPoints >= 50) score = 91;

  let verdict = "Optimal Aesthetic Harmony";
  let tip = `Theme aligns with "${bestTpl ? bestTpl.name : 'Royal Heritage'}". Colors are professionally coordinated.`;

  if (score < 85) {
    verdict = "Moderate Contrast Synergy";
    tip = "Some fabrics or chair cushions have contrasting tones. Consider applying a unified AI Color Template.";
  }

  return {
    score,
    verdict,
    tip,
    matchingTemplate: bestTpl,
    matchPoints: maxMatchPoints
  };
}

function applyColorTemplate(templateId, notify = true) {
  const tpl = AI_COLOR_TEMPLATES.find(t => t.id === templateId);
  if (!tpl) return;

  if (tpl.patch.stage) {
    if (tpl.patch.stage.curtainColor !== undefined) {
      sceneState.stage.curtainColor = tpl.patch.stage.curtainColor;
    }
    if (tpl.patch.stage.sofa) {
      sceneState.stage.sofa = sceneState.stage.sofa || {};
      Object.assign(sceneState.stage.sofa, tpl.patch.stage.sofa);
    }
  }
  if (tpl.patch.tables) {
    if (tpl.patch.tables.clothColor !== undefined) sceneState.tables.clothColor = tpl.patch.tables.clothColor;
    if (tpl.patch.tables.wrapType !== undefined) sceneState.tables.wrapType = tpl.patch.tables.wrapType;
  }
  if (tpl.patch.chairs) {
    if (tpl.patch.chairs.frameColor !== undefined) sceneState.chairs.frameColor = tpl.patch.chairs.frameColor;
    if (tpl.patch.chairs.cushionColor !== undefined) setCushion(tpl.patch.chairs.cushionColor);
    if (tpl.patch.chairs.sashType !== undefined) sceneState.chairs.sashType = tpl.patch.chairs.sashType;
    if (tpl.patch.chairs.sashColor !== undefined) sceneState.chairs.sashColor = tpl.patch.chairs.sashColor;
  }
  if (tpl.patch.room) {
    if (tpl.patch.room.floorStyle !== undefined) sceneState.room.floorStyle = tpl.patch.room.floorStyle;
  }
  if (tpl.patch.lighting) {
    sceneState.lighting = sceneState.lighting || {};
    if (tpl.patch.lighting.tier !== undefined) sceneState.lighting.tier = tpl.patch.lighting.tier;
  }
  if (tpl.patch.floralDecor) {
    sceneState.stage.floralDecor = sceneState.stage.floralDecor || {};
    Object.assign(sceneState.stage.floralDecor, tpl.patch.floralDecor);
  }

  renderSceneFromState();
  updateUIStats();
  renderColorTemplatesModal();

  if (typeof calculateSceneTotalCost === 'function') {
    calculateSceneTotalCost(activeCurrency || "USD");
  }

  if (notify) {
    const toast = document.getElementById('ai-action-toast');
    const toastMsg = document.getElementById('toast-message');
    if (toast && toastMsg) {
      toastMsg.textContent = `Theme applied: ${tpl.name} (${tpl.aestheticScore}% Harmony)`;
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 3500);
    }
  }
}

function renderColorTemplatesModal() {
  const container = document.getElementById('ct-templates-grid');
  if (!container) return;
  container.innerHTML = '';

  const harmony = calculateAestheticHarmonyScore(sceneState);

  const scoreEl = document.getElementById('ct-harmony-score');
  const verdictEl = document.getElementById('ct-harmony-verdict');
  const barFillEl = document.getElementById('ct-harmony-bar-fill');
  const tipEl = document.getElementById('ct-harmony-tip');

  if (scoreEl) scoreEl.textContent = `${harmony.score}%`;
  if (verdictEl) verdictEl.textContent = harmony.verdict;
  if (barFillEl) barFillEl.style.width = `${harmony.score}%`;
  if (tipEl) tipEl.textContent = harmony.tip;

  AI_COLOR_TEMPLATES.forEach(tpl => {
    const isCurrentMatch = (harmony.matchingTemplate && harmony.matchingTemplate.id === tpl.id && harmony.score >= 93);

    const card = document.createElement('div');
    card.className = `ct-card${isCurrentMatch ? ' active' : ''}`;
    card.id = `ct-card-${tpl.id}`;

    const swatchesHtml = tpl.swatches.map(s =>
      `<div class="ct-swatch-box" style="background: ${s.hex};" title="${s.role}: ${s.name} (${s.hex})"></div>`
    ).join('');

    card.innerHTML = `
      <div class="ct-card-header">
        <div class="ct-card-title-wrap">
          <span class="ct-card-title">${tpl.name}</span>
          <span class="ct-card-occasion">${tpl.occasion}</span>
        </div>
        <span class="ct-harmony-tag${isCurrentMatch ? ' active' : ''}">
          ${isCurrentMatch ? '✓ Active' : `${tpl.aestheticScore}% match`}
        </span>
      </div>

      <div class="ct-swatch-strip">
        ${swatchesHtml}
      </div>
      <p class="ct-card-desc">${tpl.vibe}</p>

      <div class="ct-card-footer">
        <span class="ct-budget-tier">${tpl.budgetTier}</span>
        <button class="ct-apply-btn" data-template-id="${tpl.id}">
          ${isCurrentMatch ? '✓ Applied' : 'Use theme'}
        </button>
      </div>
    `;

    const btn = card.querySelector('.ct-apply-btn');
    if (btn) {
      btn.addEventListener('click', () => {
        applyColorTemplate(tpl.id);
        btn.textContent = '✓ Applied';
        btn.classList.add('applied');
        setTimeout(() => renderColorTemplatesModal(), 300);
      });
    }

    container.appendChild(card);
  });
}

function openColorTemplatesModal() {
  const modal = document.getElementById('color-templates-modal');
  if (!modal) return;
  renderColorTemplatesModal();
  modal.classList.remove('hidden');
}

function closeColorTemplatesModal() {
  const modal = document.getElementById('color-templates-modal');
  if (modal) modal.classList.add('hidden');
}

// ============================================================================
// 💡 PROACTIVE AI SUGGESTIONS ENGINE (GROQ & HARMONY DRIVEN)
// ============================================================================
function getDefaultAISuggestions() {
  return [
    {
      id: "sugg_royal_crimson",
      title: "Crimson and gold",
      description: "98% Aesthetic Harmony • Crimson velvet drapery with imperial gold leaf frames and ivory silk tables",
      icon: "",
      patch: {
        stage: { curtainColor: 0x721121 },
        tables: { clothColor: 0xfdfbf7, wrapType: "gold_brocade" },
        chairs: { frameColor: 0xd4af37, cushionColor: 0x721121, sashType: "crimson_velvet" }
      }
    },
    {
      id: "sugg_sapphire_silver",
      title: "Sapphire and silver",
      description: "96% Aesthetic Harmony • Regal sapphire blue curtains with chrome silver chiavari chairs and crisp linen",
      icon: "",
      patch: {
        stage: { curtainColor: 0x1e3a8a },
        tables: { clothColor: 0xffffff, wrapType: "pure_silk" },
        chairs: { frameColor: 0xc0c0c0, cushionColor: 0x1e3a8a, sashType: "standard_poly" }
      }
    },
    {
      id: "sugg_emerald_champagne",
      title: "Emerald and champagne",
      description: "97% Aesthetic Harmony • Lush forest emerald velvet curtains with champagne gold tables and warm amber pinspots",
      icon: "",
      patch: {
        stage: { curtainColor: 0x143622 },
        tables: { clothColor: 0xf7f3e9, wrapType: "gold_brocade" },
        chairs: { frameColor: 0xd4af37, cushionColor: 0x143622, sashType: "gold_organza" }
      }
    },
    {
      id: "sugg_blush_rose",
      title: "Blush and pearl",
      description: "94% Aesthetic Harmony • Romantic dusty rose velvet with pearl ivory table runners and soft glow",
      icon: "",
      patch: {
        stage: { curtainColor: 0xc97a7e },
        tables: { clothColor: 0xfffdf9, wrapType: "cotton_linen" },
        chairs: { frameColor: 0xc0c0c0, cushionColor: 0xc97a7e, sashType: "ivory_satin" }
      }
    },
    {
      id: "sugg_black_gold",
      title: "Black and gold",
      description: "97% Aesthetic Harmony • Midnight black velvet tablecloths with polished gold chairs and dark marble flooring",
      icon: "",
      patch: {
        tables: { clothColor: 0x111317 },
        chairs: { cushionColor: 0xd4af37, frameColor: 0x1c1917 },
        room: { floorStyle: "dark_marble" }
      }
    }
  ];
}

function renderAISuggestions(suggestions) {
  const container = document.getElementById('ai-suggestions-list');
  if (!container) return;
  container.innerHTML = '';

  const list = (suggestions && suggestions.length > 0) ? suggestions : getDefaultAISuggestions();

  list.forEach(sug => {
    const { stage = {}, tables = {}, chairs = {} } = sug.patch || {};
    const dots = [stage.curtainColor, tables.clothColor, chairs.cushionColor, chairs.frameColor]
      .filter((c, i, all) => typeof c === 'number' && all.indexOf(c) === i)
      .map(c => `<i style="background:#${c.toString(16).padStart(6, '0')}"></i>`).join('');
    const card = document.createElement('button');
    card.className = 'suggestion-card';
    card.id = `card-${sug.id}`;
    card.title = sug.description;
    card.innerHTML = `<span class="suggestion-dots">${dots}</span><span></span>`;
    card.lastElementChild.textContent = sug.title.replace(/^[^\p{L}\p{N}]+/u, '');
    card.addEventListener('click', () => {
      applyAISuggestion(sug.patch, sug.title);
      card.classList.add('applied');
      setTimeout(() => card.classList.remove('applied'), 1500);
    });
    container.appendChild(card);
  });
}

function applyAISuggestion(patch, title) {
  if (!patch) return;

  const appliedItems = [];

  if (patch.stage) {
    Object.assign(sceneState.stage, patch.stage);
    appliedItems.push("Stage & Curtains");
  }
  if (patch.tables) {
    const oldPattern = sceneState.tables.pattern;
    Object.assign(sceneState.tables, patch.tables);
    if (patch.tables.pattern && patch.tables.pattern !== oldPattern) {
      ensureSpatialCoordinates(true);
    }
    appliedItems.push("Tables");
  }
  if (patch.chairs) {
    Object.assign(sceneState.chairs, patch.chairs);
    appliedItems.push("Chairs");
  }
  if (patch.chandeliers) {
    Object.assign(sceneState.chandeliers, patch.chandeliers);
    appliedItems.push("Chandeliers");
  }
  if (patch.walkway) {
    Object.assign(sceneState.walkway, patch.walkway);
    appliedItems.push("Walkway");
  }
  if (patch.room) {
    Object.assign(sceneState.room, patch.room);
    appliedItems.push("Room Material");
  }
  if (patch.curtain_color_int) {
    sceneState.stage.curtainColor = patch.curtain_color_int;
  }
  if (patch.tablecloth_color_int) {
    sceneState.tables.clothColor = patch.tablecloth_color_int;
  }
  if (patch.floor_style) {
    sceneState.room.floorStyle = patch.floor_style;
  }
  if (patch.chandeliers_style) {
    sceneState.chandeliers.style = patch.chandeliers_style;
  }

  renderSceneFromState();
  updateUIStats();

  const toast = document.getElementById('ai-action-toast');
  const toastMsg = document.getElementById('toast-message');
  if (toast && toastMsg) {
    toastMsg.textContent = `Changed: ${title} (${appliedItems.join(', ')})`;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
  }
}

// ============================================================================
// 🧠 CONVERSATIONAL PROMPT NLP PARSER (MULTI-DOMAIN & SCALE-AWARE)
// ============================================================================
function showPromptResult(changes, notUnderstood, undoable = true) {
  const input = document.getElementById('ai-prompt-input');
  const text = changes.join(', ').replace(/#[0-9a-f]{6}/gi, hex => colorName(parseInt(hex.slice(1), 16)).toLowerCase());
  const help = roomType().hint.replace('Try ', 'try ');
  showUndoToast(!notUnderstood ? text : `${text ? `${text}. ` : ''}Not understood: “${asTyped(notUnderstood).slice(0, 80)}”; ${help}`);
  document.getElementById('toast-undo').classList.toggle('hidden', !changes.length || !undoable);
  if (!notUnderstood) { input.value = ''; input.style.height = ''; }
}

showPromptResult.clear = () => { const input = document.getElementById('ai-prompt-input'); input.value = ''; input.style.height = ''; };

// The server's reading of a request, with the room's kinds, ids and sizes. null when there is no server.
async function askServer(prompt) {
  try {
    const res = await fetch('/api/extract-prompt', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(25000),
      body: JSON.stringify({ prompt, room: roomForModel() })
    });
    const json = await res.json();
    return json.status === 'success' && json.data ? json.data : null;
  } catch (err) {
    console.warn('Could not read the request on the server:', err);
    return null;
  }
}

async function processConversationalPrompt(promptText) {
  // Whatever the browser understands by itself costs nothing and is instant
  const local = runCommands(promptText);
  const appliedChanges = local.done;
  if (local.shown) return; // it answered "which one?"
  if (local.asked) {
    if (appliedChanges.length || local.rest) showPromptResult(appliedChanges, local.rest, !local.unchanged);
    else { document.getElementById('ai-action-toast').classList.add('hidden'); showPromptResult.clear(); }
    return;
  }
  if (!local.rest) {
    showPromptResult(appliedChanges, '', !local.unchanged);
    return;
  }
  promptText = local.rest;
  if (!isHall()) {
    const design = designId;
    showUndoToast('Reading your request');
    document.getElementById('toast-undo').classList.add('hidden');
    const data = await askServer(promptText);
    if (designId !== design) return; // another design was opened meanwhile
    const more = data && data.groq_powered ? runOps(cleanOps(data.ops)) : { done: [], unchanged: true };
    if (more.asked && !appliedChanges.length) { document.getElementById('ai-action-toast').classList.add('hidden'); showPromptResult.clear(); return; }
    showPromptResult([...appliedChanges, ...more.done], more.done.length || more.asked ? '' : promptText, !(local.unchanged && more.unchanged));
    return;
  }

  const promptLower = promptText.toLowerCase();

  // 🎨 AI Color Template intent detection in prompt
  const isColorTemplateQuery = promptLower.includes('color template') ||
                               promptLower.includes('color palette') ||
                               promptLower.includes('accha color') ||
                               promptLower.includes('matching color') ||
                               promptLower.includes('color suggest') ||
                               promptLower.includes('aesthetic color') ||
                               promptLower.includes('theme badlo') ||
                               promptLower.includes('color combination') ||
                               promptLower.includes('color temeplate') ||
                               promptLower.includes('color harmony');

  if (isColorTemplateQuery) {
    let matchedTpl = null;
    if (promptLower.includes('sapphire') || promptLower.includes('blue') || promptLower.includes('silver')) {
      matchedTpl = 'sapphire_silver_elegance';
    } else if (promptLower.includes('emerald') || promptLower.includes('green')) {
      matchedTpl = 'emerald_champagne_brass';
    } else if (promptLower.includes('blush') || promptLower.includes('rose') || promptLower.includes('pink')) {
      matchedTpl = 'blush_rose_pearl';
    } else if (promptLower.includes('black') || promptLower.includes('onyx') || promptLower.includes('gala')) {
      matchedTpl = 'midnight_onyx_gold';
    } else if (promptLower.includes('saffron') || promptLower.includes('marigold') || promptLower.includes('haldi') || promptLower.includes('mehendi')) {
      matchedTpl = 'vedic_saffron_marigold';
    } else if (promptLower.includes('crimson') || promptLower.includes('gold') || promptLower.includes('royal')) {
      matchedTpl = 'royal_crimson_gold';
    }

    if (matchedTpl) {
      applyColorTemplate(matchedTpl, false);
      const tObj = AI_COLOR_TEMPLATES.find(t => t.id === matchedTpl);
      appliedChanges.push(`Harmonized Color Palette: ${tObj ? tObj.name : matchedTpl} (${tObj ? tObj.aestheticScore : 98}% Harmony Synergy)`);
    } else {
      openColorTemplatesModal();
      appliedChanges.push(`AI Color Templates Panel opened with 6 curated aesthetic palettes`);
    }
  }

  showGeneratingHUD(true);
  updateHUDProgress(15, "Reading your request");

  const nodesContainer = document.getElementById('hud-nodes-container');
  const assembledBox = document.getElementById('hud-assembled-preview');
  if (nodesContainer) nodesContainer.classList.add('hidden');
  if (assembledBox) assembledBox.classList.add('hidden');

  const design = designId, was = JSON.stringify(sceneState);
  const extractionData = await askServer(promptText);
  if (designId !== design) { showGeneratingHUD(false); return; } // another design was opened meanwhile

  // What the model understood is only of interest while a 3D model is being made
  const makesModel = !!(extractionData && extractionData.should_trigger_trellis && extractionData.assembled_trellis_prompt);
  if (extractionData && extractionData.nodes) {
    const n = extractionData.nodes;
    const targetElem = document.getElementById('hud-node-target-val');
    const styleElem = document.getElementById('hud-node-style-val');
    const matElem = document.getElementById('hud-node-mat-val');
    const geomElem = document.getElementById('hud-node-geom-val');
    const assembledTextElem = document.getElementById('hud-assembled-text');

    if (targetElem) targetElem.textContent = (n.target_object || extractionData.target_asset || 'Asset').toUpperCase();
    if (styleElem) styleElem.textContent = n.style_aesthetic || '-';
    if (matElem) matElem.textContent = `${n.primary_material || ''} • ${n.secondary_material || ''}`;
    if (geomElem) geomElem.textContent = n.geometry_silhouette || '-';
    if (nodesContainer && makesModel) nodesContainer.classList.remove('hidden');

    if (assembledTextElem && makesModel) {
      assembledTextElem.textContent = extractionData.assembled_trellis_prompt;
      if (assembledBox) assembledBox.classList.remove('hidden');
    }

    updateHUDProgress(45, `Spatial & style intent parsed: ${n.style_aesthetic || 'Custom'} ${n.target_object || '3D Asset'}`);

    // Apply scene delta updates from extraction (Colors & Positions)
    if (extractionData.scene_edits) {
      const se = extractionData.scene_edits;
      if (se.curtain_color_int) {
        sceneState.stage.curtainColor = se.curtain_color_int;
        if (sceneState.stage.curtains) sceneState.stage.curtains.color = se.curtain_color_int;
        appliedChanges.push(`Curtains: ${colorName(sceneState.stage.curtainColor).toLowerCase()}`);
      } else if (se.curtain_color) {
        const cVal = parseInt(se.curtain_color.replace('#', '0x'));
        if (!isNaN(cVal)) {
          sceneState.stage.curtainColor = cVal;
          if (sceneState.stage.curtains) sceneState.stage.curtains.color = cVal;
          appliedChanges.push(`Curtains: ${se.curtain_color}`);
        }
      }

      if (se.tablecloth_color_int) {
        sceneState.tables.clothColor = se.tablecloth_color_int;
        appliedChanges.push(`Tablecloth: ${se.tablecloth_color || se.tablecloth_color_int}`);
      } else if (se.tablecloth_color) {
        let cVal = parseInt(se.tablecloth_color.replace('#', '0x'));
        // Normalize electric blue / plain blue to rich Royal Sapphire Blue
        if (cVal === 0x0000ff || cVal === 0x0000FF || se.tablecloth_color.toLowerCase().includes('blue')) {
          cVal = 0x1e3a8a;
        }
        if (!isNaN(cVal)) {
          sceneState.tables.clothColor = cVal;
          appliedChanges.push(`Tablecloth: Royal Sapphire Blue`);
        }
      }

      // Harmonious background change when tables are blue
      const isBlueTheme = (sceneState.tables.clothColor === 0x1e3a8a || sceneState.tables.clothColor === 0x0e1f3d || (se.tablecloth_color && se.tablecloth_color.toLowerCase().includes('blue')));
      const promptLower = promptText.toLowerCase();
      const wantsBgChange = promptLower.includes('background') || promptLower.includes('theme') || promptLower.includes('uske hisab se');

      if (se.floor_style) {
        sceneState.room.floorStyle = se.floor_style;
        appliedChanges.push(`Floor: ${se.floor_style.replace('_', ' ')}`);
      } else if (isBlueTheme && wantsBgChange) {
        sceneState.room.floorStyle = "dark_marble";
        sceneState.stage.curtainColor = 0x0e1f3d;
        if (sceneState.stage.curtains) sceneState.stage.curtains.color = 0x0e1f3d;
        setCushion(0x1e3a8a);
        sceneState.chairs.frameColor = 0xd4af37;
        appliedChanges.push(`Harmonized: Dark Marble Floor & Midnight Velvet Drapes`);
      }

      // Chair cushion and frame color
      if (se.chair_cushion_color || se.chair_color) {
        const colStr = (se.chair_cushion_color || se.chair_color).toLowerCase();
        let cVal = parseInt(colStr.replace('#', '0x'));
        if (colStr.includes('blue') || cVal === 0x0000ff) cVal = 0x1e3a8a;
        else if (colStr.includes('crimson') || colStr.includes('burgundy') || colStr.includes('red')) cVal = 0x721121;
        else if (colStr.includes('emerald') || colStr.includes('green')) cVal = 0x143622;
        else if (colStr.includes('gold')) cVal = 0xd4af37;
        else if (colStr.includes('black') || colStr.includes('onyx')) cVal = 0x111317;
        else if (colStr.includes('white') || colStr.includes('ivory')) cVal = 0xfdfbf7;
        if (!isNaN(cVal)) {
          setCushion(cVal);
          appliedChanges.push(`Chair Cushion: ${se.chair_cushion_color || se.chair_color}`);
        }
      }
      if (se.chair_frame_color) {
        let fVal = parseInt(se.chair_frame_color.replace('#', '0x'));
        if (!isNaN(fVal)) {
          sceneState.chairs.frameColor = fVal;
          appliedChanges.push(`Chair Frame: ${se.chair_frame_color}`);
        }
      }
      if (se.chair_style) {
        sceneState.chairs.style = se.chair_style;
        appliedChanges.push(`Chair Style: ${se.chair_style.replace(/_/g, ' ')}`);
      }

      if (se.chandeliers_style) {
        sceneState.chandeliers.style = se.chandeliers_style;
        appliedChanges.push(`Jhumer: ${se.chandeliers_style.replace('_', ' ')}`);
      }

      if (se.walkway_style) {
        sceneState.walkway.style = se.walkway_style;
        appliedChanges.push(`Walkway: ${se.walkway_style.replace('_', ' ')}`);
      }

      // Spatial 3D Position updates
      if (se.stage_position) {
        sceneState.stage.position = se.stage_position;
        appliedChanges.push(`Stage position updated [x: ${se.stage_position.x}, z: ${se.stage_position.z}]`);
      }

      if (se.curtain_position) {
        sceneState.stage.curtainPosition = se.curtain_position;
      }
      
      // Stage Platform Shape
      if (se.stage_shape) {
        sceneState.stage.shape = se.stage_shape;
        appliedChanges.push(`Platform Shape: ${se.stage_shape.replace(/_/g, ' ')}`);
      }
      
      // Stage Sofa
      if (se.stage_sofa || se.sofa_count != null || se.sofa_style || se.sofa_fabric_color || se.sofa_frame_color) {
        if (!sceneState.stage.sofa) sceneState.stage.sofa = { count: 1, style: "royal_maharaja" };
        if (se.sofa_count != null) sceneState.stage.sofa.count = parseInt(se.sofa_count);
        if (se.sofa_style) sceneState.stage.sofa.style = se.sofa_style;
        if (se.sofa_fabric_color) {
          const sfc = parseInt(se.sofa_fabric_color.replace('#', '0x'));
          if (!isNaN(sfc)) sceneState.stage.sofa.fabricColor = sfc;
        }
        if (se.sofa_frame_color) {
          const sfr = parseInt(se.sofa_frame_color.replace('#', '0x'));
          if (!isNaN(sfr)) sceneState.stage.sofa.frameColor = sfr;
        }
        appliedChanges.push('Stage sofa');
      }
      
      // Stage Curtains Enhancements
      if (se.stage_curtains || se.curtains_length != null || se.curtain_style) {
        if (!sceneState.stage.curtains) sceneState.stage.curtains = { length: 6.5, style: "swag_valance", color: sceneState.stage.curtainColor || 0x721121 };
        if (se.curtains_length != null) {
          sceneState.stage.curtains.length = parseFloat(se.curtains_length);
          appliedChanges.push(`Curtain Drop: ${se.curtains_length}m`);
        }
        if (se.curtain_style) sceneState.stage.curtains.style = se.curtain_style;
        // color handled above for legacy curtain_color support, but applying to nested object
        sceneState.stage.curtains.color = sceneState.stage.curtainColor;
      }
      
      // Floral Arch & Decor
      if (se.stage_floral || se.flower_type || se.flower_color_hex || se.floral_arch_type || se.has_floral_arches != null) {
        if (!sceneState.stage.floralDecor) sceneState.stage.floralDecor = { hasFloralArches: true, archType: "double_corinthian_arch", flowerType: "white_roses_hydrangea" };
        if (se.flower_type) {
          sceneState.stage.floralDecor.flowerType = se.flower_type;
          appliedChanges.push(`Stage Flowers: ${se.flower_type.replace(/_/g, ' ')}`);
          // If changing flower type but not explicitly setting color, reset to the type's default color
          if (!se.flower_color_hex) {
            delete sceneState.stage.floralDecor.flowerColorHex;
            delete sceneState.tables.flowerColorHex;
          }
        }
        if (se.flower_color_hex) {
          sceneState.stage.floralDecor.flowerColorHex = se.flower_color_hex;
          sceneState.tables.flowerColorHex = se.flower_color_hex; // apply to table centerpieces too
          appliedChanges.push(`Flower Color: ${se.flower_color_hex}`);
        }
        if (se.floral_arch_type) sceneState.stage.floralDecor.archType = se.floral_arch_type;
        if (se.has_floral_arches != null) sceneState.stage.floralDecor.hasFloralArches = se.has_floral_arches;
      }

      // Tables count update
      let tableStructureChanged = false;
      if (se.tables_count != null) {
        const tc = parseInt(se.tables_count);
        if (!isNaN(tc) && tc > 0) {
          sceneState.tables.count = tc;
          tableStructureChanged = true;
          appliedChanges.push(`Tables: ${tc}`);
        }
      }

      // Room-area aware chair allotment
      if (se.chairs_per_table != null) {
        const cc = parseInt(se.chairs_per_table);
        if (!isNaN(cc) && cc > 0) {
          sceneState.chairs.countPerTable = cc;
          appliedChanges.push(`Chairs per table: ${cc}`);
        }
      }

      // Table radius update (e.g. large banquet table)
      if (se.table_radius != null) {
        const tr = parseFloat(se.table_radius);
        if (!isNaN(tr) && tr > 0) {
          sceneState.tables.radius = tr;
          appliedChanges.push(`Tables radius: ${tr}m`);
        }
      } else if (sceneState.chairs.countPerTable >= 16) {
        sceneState.tables.radius = 2.6;
      } else if (sceneState.tables.count <= 6) {
        sceneState.tables.radius = 1.8;
      }

      if (se.tables_pattern && se.tables_pattern !== sceneState.tables.pattern) {
        sceneState.tables.pattern = se.tables_pattern;
        tableStructureChanged = true;
        appliedChanges.push(`Table layout: ${se.tables_pattern}`);
      }

      if (se.tables_shape) {
        sceneState.tables.shape = se.tables_shape;
        tableStructureChanged = true;
        appliedChanges.push(`Table Shape: ${se.tables_shape}`);
      }

      if (se.has_buffet_table) {
        if (!sceneState.buffetTable) {
          sceneState.buffetTable = { hasBuffet: true, shape: "rectangular" };
        } else {
          sceneState.buffetTable.hasBuffet = true;
        }
        appliedChanges.push(`Added Buffet Table`);
      }

      // Explicit 3D spatial positions with Collision Guard
      if (se.tables_positions && Array.isArray(se.tables_positions) && se.tables_positions.length > 0) {
        const candidates = se.tables_positions.map((tp, idx) => ({
          id: tp.id || (idx + 1),
          x: parseFloat(tp.x),
          y: parseFloat(tp.y || 0),
          z: parseFloat(tp.z)
        }));

        const effRadius = sceneState.tables.radius || (sceneState.chairs.countPerTable <= 4 ? 0.65 : (sceneState.chairs.countPerTable >= 16 ? 2.6 : 1.8));
        const minCenterDist = (effRadius + 0.5) * 2 + 0.3; // clearance requirement

        let hasCollision = false;
        for (let i = 0; i < candidates.length; i++) {
          // Check collision with stage platform (stage is at z <= -14.5m)
          if (candidates[i].z - effRadius < -12.5) {
            hasCollision = true;
            console.warn(`[Collision Guard] Table ${i+1} at z=${candidates[i].z} is within stage platform buffer zone. Auto-spacing.`);
            break;
          }
          for (let j = i + 1; j < candidates.length; j++) {
            const dist = Math.hypot(candidates[i].x - candidates[j].x, candidates[i].z - candidates[j].z);
            if (dist < minCenterDist) {
              hasCollision = true;
              console.warn(`[Collision Guard] Tables ${i+1} and ${j+1} too close (${dist.toFixed(2)}m < min ${minCenterDist.toFixed(2)}m). Auto-spacing.`);
              break;
            }
          }
          if (hasCollision) break;
        }

        if (!hasCollision) {
          sceneState.tables.positions = candidates;
          sceneState.tables.count = candidates.length;
          appliedChanges.push(`Placed ${candidates.length} tables (Collision Guard: Clean)`);
        } else {
          // Re-solve mathematically collision-free positions
          sceneState.tables.count = candidates.length;
          ensureSpatialCoordinates(true);
          appliedChanges.push(`Placed ${candidates.length} tables (Stage & Table Clearance Active)`);
        }
      } else if (tableStructureChanged) {
        ensureSpatialCoordinates(true);
      }

      // Stage Platform dimensions
      if (se.stage_width != null) {
        sceneState.stage.width = parseFloat(se.stage_width);
        appliedChanges.push(`Stage Width: ${se.stage_width}m`);
      }
      if (se.stage_depth != null) {
        sceneState.stage.depth = parseFloat(se.stage_depth);
        appliedChanges.push(`Stage Depth: ${se.stage_depth}m`);
      }

      // 💰 Budget Management & Auto-Adjust from prompt
      if (se.budget_currency) {
        setCurrency(se.budget_currency);
      }

      // Category Protection Locks (e.g. user says "chairs gold leaf hi rehni chahiye")
      if (se.protected_categories && Array.isArray(se.protected_categories)) {
        se.protected_categories.forEach(cat => {
          if (protectedCategories[cat] !== undefined) {
            protectedCategories[cat] = true;
          }
        });
        document.querySelectorAll('.btn-protect-chip').forEach(chip => {
          const c = chip.dataset.cat;
          chip.classList.toggle('active', !!protectedCategories[c]);
        });
        appliedChanges.push(`Protected: ${se.protected_categories.join(', ')}`);
      }

      if (se.budget_target != null) {
        userTargetBudget = parseFloat(se.budget_target) || userTargetBudget;
        document.getElementById('input-target-budget').value = userTargetBudget;
        appliedChanges.push(`Budget: ${formatTarget()}`);
      }
      if (se.budget_action === "auto_adjust" || se.budget_action === "fit_to_budget") appliedChanges.push(fitNow());

      // The answer came from outside, so it passes the same checks as an import
      sceneState = cleanState(sceneState);
    }
    if (extractionData.ops && extractionData.ops.length) appliedChanges.push(...runOps(cleanOps(extractionData.ops)).done);
  }

  // Instant 3D scene material/geometry re-render
  renderSceneFromState();
  updateUIStats();

  // Render proactive AI suggestions from Groq
  if (extractionData && extractionData.ai_suggestions && extractionData.ai_suggestions.length > 0) {
    renderAISuggestions(extractionData.ai_suggestions);
  }

  // If 3D Object generation with TRELLIS is triggered
  if (makesModel) {
    const targetAsset = extractionData.target_asset || 'chair';
    updateHUDProgress(65, `TRELLIS AI: Generating 3D Neural Mesh for ${targetAsset.toUpperCase()}...`);

    try {
      const trellisResp = await fetch('/api/generate-3d', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: extractionData.assembled_trellis_prompt,
          asset_type: targetAsset
        })
      });
      const trellisData = await trellisResp.json();

      if (trellisData.status === 'success' && trellisData.glb_url) {
        updateHUDProgress(90, `Loading & instancing 3D ${targetAsset} into scene...`);
        const displayName = (extractionData.nodes && extractionData.nodes.style_aesthetic) ?
          `${extractionData.nodes.style_aesthetic} ${targetAsset}` : (extractionData.summary || targetAsset);
        useGeneratedModel(trellisData.glb_url, targetAsset, displayName);
        appliedChanges.push(`3D Model: Generated & Instanced ${targetAsset}`);
      } else {
        appliedChanges.push(trellisData.message || "The 3D model was not made");
      }
    } catch (tErr) {
      console.error("TRELLIS generation error:", tErr);
      appliedChanges.push(`TRELLIS notice: ${tErr.message}`);
    }
  }

  showPromptResult(appliedChanges, appliedChanges.length ? '' : promptText, !(local.unchanged && JSON.stringify(sceneState) === was));
  if (!makesModel) { showGeneratingHUD(false); return; }
  updateHUDProgress(100, "Done!");
  setTimeout(() => {
    showGeneratingHUD(false);
    updateUIStats();
  }, 1400);
}

// ============================================================================
// 💰 ADVANCED ITEM DATABASE, DYNAMIC DIMENSIONS PRICING & AI BUDGET ENGINE
// ============================================================================

let itemCatalogDB = null;
let userTargetBudget = 4000000; // in activeCurrency
let activeCurrency = "INR"; // "USD" | "INR"
const USD_TO_INR = 83.0;

// Default catalog fallback in case fetch is delayed or running locally without backend
const DEFAULT_CATALOG_DB = {
  currency_rates: { "USD": 1.0, "INR": 83.0 },
  items: {
    "table_banquet_round": {
      id: "table_banquet_round",
      name: "Round Banquet Table",
      category: "tables",
      shape: "round",
      description: "Round banquet dining table with silk pleated skirting and gold trim. Price scales with area: Base + Area m² × Rate.",
      default_dimensions: { radius: 0.9, height: 0.76 },
      pricing: { base_price_usd: 65.0, area_rate_usd_per_sqm: 35.0 }
    },
    "chair_chiavari": {
      id: "chair_chiavari",
      name: "Chiavari Banquet Chair",
      category: "chairs",
      style: "chiavari",
      description: "Carved gold spindle chair with high-density velvet cushion.",
      pricing: { base_price_usd: 35.0, gold_addon_usd: 12.0 }
    },
    "stage_platform": {
      id: "stage_platform",
      name: "Stage Platform & Mandap Riser",
      category: "stage",
      description: "Elevated stage platform with curved front apron and steps. Scaled per m².",
      pricing: { base_setup_usd: 450.0, area_rate_usd_per_sqm: 42.0 }
    },
    "stage_curtains": {
      id: "stage_curtains",
      name: "Velvet Stage Backdrop Drapes",
      category: "stage",
      description: "Opulent velvet drapery with gold tiebacks and valance.",
      pricing: { base_price_usd: 300.0, rate_per_meter_drop_usd: 65.0 }
    },
    "stage_maharaja_sofa": {
      id: "stage_maharaja_sofa",
      name: "Royal Maharaja Throne & Sofa Set",
      category: "stage",
      pricing: { "1": 480.0, "2": 720.0, "3": 950.0 }
    },
    "stage_floral_decor": {
      id: "stage_floral_decor",
      name: "Stage Floral Arch Installation",
      category: "decor",
      pricing: { "monumental_circle": 650.0, "double_corinthian_arch": 850.0, "floral_canopy": 1400.0 }
    },
    "chandelier_cascading": {
      id: "chandelier_cascading",
      name: "Imperial Cascading Crystal Chandelier",
      category: "lighting",
      pricing: { unit_price_usd: 450.0 }
    },
    "walkway_runner": {
      id: "walkway_runner",
      name: "Central Aisle Walkway Runner",
      category: "walkway",
      pricing: { rate_red_carpet: 22.0, rate_marble_inlay: 55.0, rate_wood: 36.0 }
    }
  }
};

async function loadItemDatabase() {
  try {
    const res = await fetch('/api/items-database');
    if (res.ok) {
      itemCatalogDB = await res.json();
      console.log("[ITEM DB] Loaded items database successfully:", Object.keys(itemCatalogDB.items || {}).length, "items");
    } else {
      itemCatalogDB = DEFAULT_CATALOG_DB;
    }
  } catch (e) {
    console.warn("[ITEM DB] Using embedded catalog defaults:", e.message);
    itemCatalogDB = DEFAULT_CATALOG_DB;
  }
  renderCatalogTab();
}

function formatPrice(amountUSD, currency = activeCurrency) {
  if (currency === "INR") {
    const inr = Math.round(amountUSD * USD_TO_INR);
    return "₹" + inr.toLocaleString("en-IN");
  }
  return "$" + Math.round(amountUSD).toLocaleString("en-US");
}

// For the price of one piece: keeps paise when a vendor's rate has them
function formatRate(amountUSD) {
  const inr = activeCurrency === 'INR', n = Math.round(amountUSD * (inr ? USD_TO_INR : 1) * 100) / 100, digits = n % 1 ? 2 : 0;
  return (inr ? '₹' : '$') + n.toLocaleString(inr ? 'en-IN' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 });
}

// Table and cloth together. The colour of a cloth does not change its price.
function calculateTableUnitPrice(radius = sceneState.tables.radius) {
  return tablePrice(radius) + clothPrice(sceneState.tables.wrapType);
}

// A cushion picked by hand is priced by its colour; only the photo tool fixes the rate
function setCushion(color) { sceneState.chairs.cushionColor = color; sceneState.chairs.cushionRate = -1; }

function calculateChairUnitPrice(style, frameColor, cushionColor, cushionRate = sceneState.chairs.cushionRate) {
  const c = sceneState.chairs;
  return chairPrice(style || c.style, frameColor !== undefined ? frameColor : c.frameColor, cushionColor !== undefined ? cushionColor : c.cushionColor, cushionRate).usd;
}

function showGlobalToast(title, message, duration = 4500) {
  const toast = document.getElementById('ai-global-toast');
  const titleEl = document.getElementById('toast-title');
  const msgEl = document.getElementById('toast-msg');
  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = message;

  toast.classList.remove('hidden');

  if (window._toastTimer) clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, duration);
}

// ============================================================================
// 🎯 3D CLICK-TO-CUSTOMIZE — RAYCASTER + LIVE VARIANT PICKER ENGINE
// ============================================================================

const _vpRaycaster = new THREE.Raycaster();
const _vpMouse = new THREE.Vector2();
let _vpPickerOpen = false;
let _vpCurrentItemData = null;  // { itemId, type, targetObj, extra }
let _vpOriginalStateSnapshot = null;  // Snapshot for 1-click Revert
let _vpIndicatorMesh = null;    // Golden ground selection ring

// ─── Selection Glow & Indicator ───────────────────────────────────────────────
function vpShowSelectionIndicator(targetObj) {
  if (!targetObj || !scene) return;
  if (!_vpIndicatorMesh) {
    const ringGeom = new THREE.RingGeometry(0.7, 0.78, 36);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xd4af37, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    _vpIndicatorMesh = new THREE.Mesh(ringGeom, ringMat);
    _vpIndicatorMesh.rotation.x = -Math.PI / 2;
    scene.add(_vpIndicatorMesh);
  }

  const box = new THREE.Box3().setFromObject(targetObj);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  let radius = targetObj.userData.selectionSize;
  if (radius) {
    targetObj.getWorldPosition(center);
  } else {
    box.getCenter(center);
    box.getSize(size);
    radius = Math.max(0.6, Math.max(size.x, size.z) * 0.55);
  }

  _vpIndicatorMesh.position.set(center.x, 0.03, center.z);
  _vpIndicatorMesh.scale.set(radius / 0.7, radius / 0.7, 1);
  _vpIndicatorMesh.visible = true;
}

function vpHideSelectionIndicator() {
  if (_vpIndicatorMesh) _vpIndicatorMesh.visible = false;
}

// ─── Supported item types for click detection ─────────────────────────────────
const _vpClickableMap = new WeakMap();

/**
 * Tag all meshes inside a THREE.Group (or Mesh) so raycasting can find them.
 * @param {THREE.Object3D} obj
 * @param {string} itemId  — maps to items_database.json key
 * @param {string} type    — 'table' | 'chair' | 'chandelier' | 'stage' | 'walkway' | 'stage_sofa' | 'stage_curtains' | 'floral_arch'
 * @param {object} extra   — any extra ctx (e.g. tableIdx)
 */
function vpTagObject(obj, itemId, type, extra = {}) {
  obj.traverse(child => {
    if (child.isMesh || child.isGroup) {
      _vpClickableMap.set(child, { itemId, type, extra });
    }
  });
  _vpClickableMap.set(obj, { itemId, type, extra });
}

// ─── Item Type → DB Key resolver ─────────────────────────────────────────────
function vpGetDbItemId(type) {
  const shape = sceneState.tables.shape || 'round';
  const chStyle = sceneState.chairs.style || 'chiavari';
  const chStyle2Id = {
    chiavari: 'chair_chiavari',
    velvet_armchair: 'chair_royal_armchair',
    crossback: 'chair_crossback',
    modern_dining: 'chair_modern_dining'
  };
  const map = {
    table: shape === 'rectangular' ? 'table_banquet_rect' : 'table_banquet_round',
    chair: chStyle2Id[chStyle] || 'chair_chiavari',
    chandelier: 'chandelier_cascading',
    stage: 'stage_platform',
    walkway: 'aisle_walkway',
    floral_arch: 'stage_floral_decor',
    stage_sofa: 'stage_maharaja_sofa',
    stage_curtains: 'stage_curtains',
    buffet: 'buffet_station',
    flooring: 'venue_flooring'
  };
  return map[type] || type;
}


// ─── Color int → hex string ────────────────────────────────────────────────────
function colorIntToHex(c) {
  return '#' + (c >>> 0).toString(16).padStart(6, '0');
}

// ─── Tablecloth color map ──────────────────────────────────────────────────────
const CLOTH_OPTIONS = [
  { label: 'Ivory Silk', hex: 0xfdfbf7, addon: 0 },
  { label: 'Velvet Crimson', hex: 0x721121, addon: 18 },
  { label: 'Black Velvet', hex: 0x111317, addon: 22 },
  { label: 'Royal Sapphire', hex: 0x1e3a8a, addon: 18 },
  { label: 'Emerald Green', hex: 0x143622, addon: 20 },
  { label: 'Gold Brocade', hex: 0xd4af37, addon: 35 },
  { label: 'Dark Marble', hex: 0x09090b, addon: 55 }
];

const FRAME_OPTIONS = [
  { label: 'Imperial Gold Leaf', hex: 0xd4af37, addon: 12, finishId: 'gold_leaf' },
  { label: 'Chrome Silver', hex: 0xc0c0c0, addon: 6, finishId: 'chrome' },
  { label: 'Matte Black Onyx', hex: 0x1c1917, addon: 0, finishId: 'black_onyx' },
  { label: 'Rich Mahogany', hex: 0x4b2e20, addon: 8, finishId: 'mahogany_wood' }
];

const CUSHION_FABRIC_OPTIONS = [
  { label: 'Standard Fabric', addon: 0, fabricId: 'standard' },
  { label: 'Premium Velvet', addon: 5, fabricId: 'velvet' },
  { label: 'Silk Luxury', addon: 8, fabricId: 'silk' }
];

const CUSHION_COLOR_OPTIONS = [
  { label: 'Velvet Crimson', hex: 0x721121 },
  { label: 'Royal Sapphire', hex: 0x1e3a8a },
  { label: 'Emerald Green', hex: 0x143622 },
  { label: 'Ivory Silk', hex: 0xfdfbf7 },
  { label: 'Imperial Gold', hex: 0xd4af37 },
  { label: 'Black Velvet', hex: 0x111317 }
];

const CHANDELIER_STYLES = [
  { label: 'Cascading Crystal Tiers', id: 'cascading' },
  { label: 'Sleek LED Modern Rings', id: 'modern_rings' },
  { label: 'Classic Crystal Globe', id: 'classic_crystal' }
];

const WALKWAY_STYLES = [
  { label: 'Inlaid Black Marble & Gold', id: 'black_marble_gold_inlay' },
  { label: 'Royal Red Velvet Carpet', id: 'red_carpet' },
  { label: 'Natural Wood Runner', id: 'wood_runner' }
];

// ─── Reactive Instant Live Mutation ──────────────────────────────────────────
function vpApplyLiveMutation(mutatorFn, type) {
  mutatorFn();

  // Instant 3D Scene Re-Render
  renderSceneFromState();
  updateUIStats();

  // Instant Budget & Line Items Sync
  updateBudgetUI();
  syncDimensionSlidersFromState();

  // Refresh picker option cards to reflect newly active option
  const dbId = _vpCurrentItemData?.extra?.itemId || vpGetDbItemId(type);
  const db = (itemCatalogDB && itemCatalogDB.items) ? itemCatalogDB.items : (DEFAULT_CATALOG_DB.items || {});
  const dbItem = db[dbId] || {};
  const container = document.getElementById('vp-options-container');
  if (container) {
    container.innerHTML = '';
    vpBuildOptions(type, dbItem, container);
  }
  vpRefreshPriceDisplay(type);

  // Keep selection indicator attached to item
  if (_vpCurrentItemData?.targetObj) {
    vpShowSelectionIndicator(_vpCurrentItemData.targetObj);
  }

  // Show revert button
  const revertBtn = document.getElementById('vp-revert-btn');
  if (revertBtn) revertBtn.classList.remove('hidden');
}

// ─── Revert Changes to Initial Snapshot ──────────────────────────────────────
function vpRevertChanges() {
  if (!_vpOriginalStateSnapshot || !_vpCurrentItemData) return;
  sceneState = JSON.parse(JSON.stringify(_vpOriginalStateSnapshot));

  renderSceneFromState();
  updateUIStats();
  updateBudgetUI();
  syncDimensionSlidersFromState();

  const type = _vpCurrentItemData.type;
  const dbId = _vpCurrentItemData?.extra?.itemId || vpGetDbItemId(type);
  const db = (itemCatalogDB && itemCatalogDB.items) ? itemCatalogDB.items : (DEFAULT_CATALOG_DB.items || {});
  const dbItem = db[dbId] || {};
  const container = document.getElementById('vp-options-container');
  if (container) {
    container.innerHTML = '';
    vpBuildOptions(type, dbItem, container);
  }
  vpRefreshPriceDisplay(type);

  const revertBtn = document.getElementById('vp-revert-btn');
  if (revertBtn) revertBtn.classList.add('hidden');

  showGlobalToast('↩ Reverted', 'Restored to original configuration.');
}

// ─── Compute live unit price for display ──────────────────────────────────────
function vpComputeUnitPrice(type) {
  if (type === 'table') {
    return calculateTableUnitPrice(sceneState.tables.radius, sceneState.tables.clothColor);
  }
  if (type === 'chair') {
    return calculateChairUnitPrice(sceneState.chairs.style, sceneState.chairs.frameColor, sceneState.chairs.cushionColor);
  }
  if (type === 'chandelier') {
    return chandelierPrice(sceneState.chandeliers.style);
  }
  if (type === 'walkway') {
    return aislePrice(sceneState.walkway.style) * (sceneState.walkway.width || 4) * (sceneState.walkway.length || 32);
  }
  if (type === 'stage') {
    return stagePrice(sceneState.stage);
  }
  if (type === 'stage_sofa') {
    const c = sceneState.stage.sofa ? sceneState.stage.sofa.count : 1;
    return sofaPrice(c);
  }
  if (type === 'stage_curtains') {
    const l = sceneState.stage.curtains ? sceneState.stage.curtains.length : 6.5;
    return curtainPrice(l);
  }
  if (type === 'floral_arch') {
    const at = sceneState.stage.floralDecor ? sceneState.stage.floralDecor.archType : 'double_corinthian_arch';
    return archPrice(at);
  }
  if (type === 'flooring') {
    return (sceneState.room.priceFloor ? floorArea(sceneState) : 0) * floorPrice(sceneState.room.floorStyle);
  }
  return 0;
}

// ─── Open Variant Picker ───────────────────────────────────────────────────────
function vpOpenPicker(type, extra = {}) {
  const panel = document.getElementById('variant-picker-panel');
  const container = document.getElementById('vp-options-container');
  if (!panel || !container) return;

  _vpPickerOpen = true;
  _vpCurrentItemData = { type, extra, targetObj: extra.targetObj || null };
  _vpOriginalStateSnapshot = JSON.parse(JSON.stringify(sceneState));

  const dbId = extra.itemId || vpGetDbItemId(type);
  const db = (itemCatalogDB && itemCatalogDB.items) ? itemCatalogDB.items : (DEFAULT_CATALOG_DB.items || {});
  const dbItem = db[dbId] || {};

  // Header setup
  document.getElementById('vp-item-name').textContent = dbItem.name || type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  // Hide revert button initially
  const revertBtn = document.getElementById('vp-revert-btn');
  if (revertBtn) revertBtn.classList.add('hidden');

  // Build options
  container.innerHTML = '';
  vpBuildOptions(type, dbItem, container);

  // Refresh price display
  vpRefreshPriceDisplay(type);

  const remove = document.getElementById('vp-remove-btn');
  const label = { table: 'Remove this table', chair: 'Remove this table', chandelier: 'Remove one chandelier', flooring: '' }[type];
  remove.textContent = label === undefined ? 'Remove' : label;
  remove.classList.toggle('hidden', label === '');
  openDrawer('variant-picker-panel');
}

// ─── 3D Visual Preview Engine for Variant Cards ──────────────────────────────
// One WebGL renderer draws every card and copies the picture to the card's canvas.
let _vpPreviewRenderer = null;
let _vpPreviewEnv = null;
// Build one model with its own light and camera, ready for the shared renderer.
// The box around a model, without its beams of light, which are far longer than the lamp
function solidBox(root) {
  const box = new THREE.Box3(), one = new THREE.Box3();
  root.updateWorldMatrix(true, true);
  root.traverse(o => { if (o.isMesh && o.material.blending !== THREE.CustomBlending) box.union(one.setFromObject(o)); });
  return box;
}

function vpCreatePreview(type, previewConfig) {
  if (!_vpPreviewRenderer) {
    _vpPreviewRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    _vpPreviewRenderer.setSize(480, 240, false);
    _vpPreviewRenderer.outputEncoding = THREE.sRGBEncoding;
    _vpPreviewRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    _vpPreviewRenderer.toneMappingExposure = 0.9;
    _vpPreviewEnv = buildEnvironment(_vpPreviewRenderer);
  }
  const prevScene = new THREE.Scene();
  prevScene.environment = _vpPreviewEnv;
  const key = new THREE.DirectionalLight(0xfff0dd, 1.5);
  key.position.set(2, 4, 3);
  prevScene.add(new THREE.AmbientLight(0xffffff, 0.3), key);

  const mesh = vpCreate3DPreviewMesh(type, previewConfig);
  finalizeMaterials(mesh, 0.7);
  prevScene.add(mesh);

  // Spin around the model's own centre
  const box = solidBox(mesh);
  mesh.children.forEach(c => c.position.sub(box.getCenter(new THREE.Vector3())));
  const r = Math.max(0.1, box.getBoundingSphere(new THREE.Sphere()).radius);
  const prevCamera = new THREE.PerspectiveCamera(35, 2, r * 0.1, r * 10);
  prevCamera.position.set(0, r * 0.9, r * 2.7);
  prevCamera.lookAt(0, 0, 0);
  return { scene: prevScene, camera: prevCamera, mesh };
}

// Pictures of the real models on the chair and chandelier choices.
function fillStyleThumbs() {
  const { frameColor, cushionColor } = sceneState.chairs;
  document.querySelectorAll('#customizer-drawer .style-card').forEach(card => {
    const isChair = 'chairStyle' in card.dataset;
    const cfg = isChair ? { style: card.dataset.chairStyle, frameColor, cushionColor } : { style: card.dataset.chStyle };
    showCardPicture(card.querySelector('.card-thumb'), isChair ? 'chair' : 'chandelier', cfg);
  });
}

// Pictures for the option cards. Each is drawn once, one per frame, and kept, so
// choosing an option never rebuilds the other cards' models.
const _cardPictures = new Map();
const _pictureQueue = [];
function showCardPicture(node, type, config) {
  const key = JSON.stringify([type, config, type === 'table' ? stageFlowerColors() : 0]);
  if (_cardPictures.has(key)) { node.style.backgroundImage = `url(${_cardPictures.get(key)})`; return; }
  _pictureQueue.push({ node, type, config, key });
  if (_pictureQueue.length === 1) requestAnimationFrame(drawNextPicture);
}

function drawNextPicture() {
  const { node, type, config, key } = _pictureQueue[0];
  if (node.isConnected) {
    if (!_cardPictures.has(key)) {
      const preview = vpCreatePreview(type, config);
      // Pictures are kept, so wait for the photo textures this model needs
      if (Surfaces.busy()) { disposeTree(preview.scene); Surfaces.whenReady(() => requestAnimationFrame(drawNextPicture)); return; }
      preview.mesh.rotation.y = 0.5;
      _vpPreviewRenderer.render(preview.scene, preview.camera);
      _cardPictures.set(key, _vpPreviewRenderer.domElement.toDataURL());
      disposeTree(preview.scene);
    }
    node.style.backgroundImage = `url(${_cardPictures.get(key)})`;
  }
  _pictureQueue.shift();
  if (_pictureQueue.length) requestAnimationFrame(drawNextPicture);
}

// ─── 3D Mini Model Mesh Factory ──────────────────────────────────────────────
// Picker thumbnails show the same models as the hall.
function vpCreate3DPreviewMesh(type, cfg = {}) {
  const wrap = model => {
    const group = new THREE.Group();
    group.add(model);
    return group;
  };
  switch (type) {
    case 'item': return wrap(Furniture.ITEMS[cfg.item].build(defaultColor(cfg.item)));
    case 'chair': return wrap(Models.chair(cfg));
    case 'table': return wrap(Models.table({ ...cfg, flowers: stageFlowerColors(), seats: 8 }));
    case 'chandelier': return wrap(Models.chandelier(cfg));
    case 'stage_sofa': return wrap(Models.sofa(cfg));
    case 'stage': return wrap(Models.stage(cfg));
    case 'floral_arch': return wrap(Models.floralArch({ archType: cfg.archType, primary: cfg.flowerColor, secondary: 0xffffff }));
    case 'stage_curtains': return wrap(Models.curtains({ color: cfg.color, drop: cfg.length }));
    case 'walkway': return wrap(Models.aisle({ width: cfg.width || 4, length: 6, style: cfg.style }));
    case 'flooring': {
      return wrap(new THREE.Mesh(new THREE.BoxGeometry(4, 0.12, 4), floorMaterial(cfg.style, 4, 4, false)));
    }
    default: return new THREE.Group();
  }
}

// ─── Mount Individual 3D Alternative Card ──────────────────────────────────────
function vpMount3DCard({ container, title, sub, colorHex, unitPrice, totalPrice, deltaUSD, isActive, type, previewConfig, onSelect }) {
  const card = document.createElement('button');
  card.className = `vp-3d-card${isActive ? ' active' : ''}`;
  card.setAttribute('aria-pressed', String(isActive));

  // Delta Badge
  let deltaHtml = '';
  if (isActive) {
    deltaHtml = `<span class="vp-3d-delta-tag current">Active</span>`;
  } else if (deltaUSD < -5) {
    deltaHtml = `<span class="vp-3d-delta-tag saving">Save ${formatPrice(Math.abs(deltaUSD), activeCurrency)}</span>`;
  } else if (deltaUSD > 5) {
    deltaHtml = `<span class="vp-3d-delta-tag premium">+${formatPrice(deltaUSD, activeCurrency)}</span>`;
  } else {
    deltaHtml = `<span class="vp-3d-delta-tag current">Similar</span>`;
  }

  // Swatch Pill
  let swatchHtml = '';
  if (colorHex !== null && colorHex !== undefined) {
    const hexStr = typeof colorHex === 'string' ? colorHex : '#' + (colorHex >>> 0).toString(16).padStart(6, '0');
    swatchHtml = `<span class="vp-3d-color-pill" style="background: ${hexStr};"></span>`;
  }

  card.innerHTML = `
    <div class="card-thumb"></div>
    <div class="vp-3d-card-body">
      <div class="vp-3d-title-row">
        <span class="vp-3d-card-name" title="${title}">${title}</span>
        ${deltaHtml}
      </div>
      <div class="vp-3d-card-sub">
        ${swatchHtml}
        <span>${sub}</span>
      </div>
      <div class="vp-3d-price-row">
        <span class="vp-3d-unit-price">${unitPrice === totalPrice ? formatPrice(unitPrice) : formatRate(unitPrice)}</span>
        <span class="vp-3d-total-price">Total: ${formatPrice(totalPrice, activeCurrency)}</span>
      </div>
    </div>
  `;

  card.addEventListener('click', () => {
    vpApplyLiveMutation(onSelect, type);
  });

  container.appendChild(card);

  showCardPicture(card.querySelector('.card-thumb'), type, previewConfig);
  return card;
}

// ─── Build 3D Visual Alternative Cards per item type ──────────────────────────
function vpBuildOptions(type, dbItem, container) {
  const grid = document.createElement('div');
  grid.className = 'vp-3d-cards-grid';
  grid.id = 'vp-3d-cards-grid';
  container.appendChild(grid);

  const currentUnitPrice = vpComputeUnitPrice(type);
  const chairCount = (sceneState.tables.count || 13) * (sceneState.chairs.countPerTable || 10);
  const tableCount = sceneState.tables.count || 13;
  const currentTotal = type === 'chair' ? (currentUnitPrice * chairCount) : (type === 'table' ? (currentUnitPrice * tableCount) : currentUnitPrice * (type === 'chandelier' ? sceneState.chandeliers.count || 5 : 1));

  if (type === 'chair') {
    const chairAlternatives = [
      {
        title: 'Chiavari Imperial Gold',
        sub: 'Carved Gold Leaf • Crimson Velvet',
        style: 'chiavari',
        frameColor: 0xd4af37,
        cushionColor: 0x721121,
        colorHex: 0xd4af37
      },
      {
        title: 'Chiavari Chrome Silver',
        sub: 'Polished Silver • Ivory Silk',
        style: 'chiavari',
        frameColor: 0xc0c0c0,
        cushionColor: 0xfdfbf7,
        colorHex: 0xc0c0c0
      },
      {
        title: 'Matte Black Onyx Chair',
        sub: 'Architectural Onyx • Crimson Velvet',
        style: 'chiavari',
        frameColor: 0x1c1917,
        cushionColor: 0x721121,
        colorHex: 0x1c1917
      },
      {
        title: 'Royal Velvet Armchair (Crimson)',
        sub: 'Carved Gold Trim • Wingback Shell',
        style: 'velvet_armchair',
        frameColor: 0xd4af37,
        cushionColor: 0x721121,
        colorHex: 0x721121
      },
      {
        title: 'Royal Velvet Armchair (Sapphire)',
        sub: 'Silver Leaf • Royal Blue Velvet',
        style: 'velvet_armchair',
        frameColor: 0xc0c0c0,
        cushionColor: 0x1e3a8a,
        colorHex: 0x1e3a8a
      },
      {
        title: 'French Crossback Wood',
        sub: 'Mahogany Artisan Wood • Crossback',
        style: 'crossback',
        frameColor: 0x4b2e20,
        cushionColor: 0xfdfbf7,
        colorHex: 0x4b2e20
      },
      {
        title: 'Chiavari Emerald Velvet',
        sub: 'Carved Gold Leaf • Deep Emerald',
        style: 'chiavari',
        frameColor: 0xd4af37,
        cushionColor: 0x143622,
        colorHex: 0x143622
      },
      {
        title: 'Chiavari Royal Brocade',
        sub: 'Gold Leaf • Imperial Gold Cushion',
        style: 'chiavari',
        frameColor: 0xd4af37,
        cushionColor: 0xd4af37,
        colorHex: 0xd4af37
      }
    ];

    chairAlternatives.forEach(alt => {
      const uPrice = calculateChairUnitPrice(alt.style, alt.frameColor, alt.cushionColor, -1);
      const tPrice = uPrice * chairCount;
      const isActive = (sceneState.chairs.style === alt.style &&
                        sceneState.chairs.frameColor === alt.frameColor &&
                        sceneState.chairs.cushionColor === alt.cushionColor);
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
        colorHex: alt.colorHex,
        unitPrice: uPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'chair',
        previewConfig: { style: alt.style, frameColor: alt.frameColor, cushionColor: alt.cushionColor },
        onSelect: () => {
          sceneState.chairs.style = alt.style;
          sceneState.chairs.frameColor = alt.frameColor;
          setCushion(alt.cushionColor);
        }
      });
    });

  } else if (type === 'table') {
    const tableAlternatives = [
      {
        title: 'Standard Banquet (0.9m) • Ivory',
        sub: 'Seats 8-10 • Pleated Ivory Silk',
        radius: 0.9,
        clothColor: 0xfdfbf7,
        shape: 'round',
        colorHex: 0xfdfbf7
      },
      {
        title: 'Standard Banquet (0.9m) • Crimson',
        sub: 'Seats 8-10 • Velvet Crimson Drape',
        radius: 0.9,
        clothColor: 0x721121,
        shape: 'round',
        colorHex: 0x721121
      },
      {
        title: 'Standard Banquet (0.9m) • Gold Brocade',
        sub: 'Seats 8-10 • Metallic Gold Brocade',
        radius: 0.9,
        clothColor: 0xd4af37,
        shape: 'round',
        colorHex: 0xd4af37
      },
      {
        title: 'Executive Banquet (1.8m) • Ivory',
        sub: 'Seats 12 • Grand 3.6m Surface',
        radius: 1.8,
        clothColor: 0xfdfbf7,
        shape: 'round',
        colorHex: 0xfdfbf7
      },
      {
        title: 'Executive Banquet (1.8m) • Sapphire',
        sub: 'Seats 12 • Royal Sapphire Blue',
        radius: 1.8,
        clothColor: 0x1e3a8a,
        shape: 'round',
        colorHex: 0x1e3a8a
      },
      {
        title: 'Grand Imperial (2.6m) • Gold',
        sub: 'Seats 18 • High Royal Table',
        radius: 2.6,
        clothColor: 0xd4af37,
        shape: 'round',
        colorHex: 0xd4af37
      },
      {
        title: 'Compact Bistro (0.65m) • Dark Marble',
        sub: 'Seats 4 • Modern Minimalist',
        radius: 0.65,
        clothColor: 0x09090b,
        shape: 'round',
        colorHex: 0x09090b
      },
      {
        title: 'Rectangular Executive Banquet',
        sub: 'Seats 10 • Long Presidential Table',
        radius: 0.9,
        clothColor: 0xfdfbf7,
        shape: 'rectangular',
        colorHex: 0xfdfbf7
      }
    ];

    tableAlternatives.forEach(alt => {
      const uPrice = calculateTableUnitPrice(alt.radius, alt.clothColor);
      const tPrice = uPrice * tableCount;
      const isActive = (Math.abs(sceneState.tables.radius - alt.radius) < 0.1 &&
                        sceneState.tables.clothColor === alt.clothColor &&
                        (sceneState.tables.shape || 'round') === alt.shape);
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
        colorHex: alt.colorHex,
        unitPrice: uPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'table',
        previewConfig: { radius: alt.radius, clothColor: alt.clothColor, shape: alt.shape },
        onSelect: () => {
          sceneState.tables.radius = alt.radius;
          sceneState.tables.clothColor = alt.clothColor;
          sceneState.tables.shape = alt.shape;
        }
      });
    });

  } else if (type === 'chandelier') {
    const chAlternatives = [
      {
        title: 'Imperial Cascading Crystals (5x)',
        sub: '4-Tier Crystal Pendants • Gold Crown',
        style: 'cascading',
        count: 5
      },
      {
        title: 'Imperial Cascading Crystals (7x)',
        sub: 'Cathedral Grand Hall Coverage',
        style: 'cascading',
        count: 7
      },
      {
        title: 'Sleek LED Modern Rings (5x)',
        sub: 'Concentric Golden Glowing Rings',
        style: 'modern_rings',
        count: 5
      },
      {
        title: 'Sleek LED Modern Rings (3x)',
        sub: 'Streamlined Modern Ambient Fixtures',
        style: 'modern_rings',
        count: 3
      },
      {
        title: 'Classic Crystal Globe (5x)',
        sub: 'Faceted Royal Crystal Spheres',
        style: 'classic_crystal',
        count: 5
      }
    ];

    chAlternatives.forEach(alt => {
      const uPrice = chandelierPrice(alt.style);
      const tPrice = uPrice * alt.count;
      const isActive = (sceneState.chandeliers.style === alt.style && (sceneState.chandeliers.count || 5) === alt.count);
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
        colorHex: alt.style === 'modern_rings' ? 0xfff0cc : 0xd4af37,
        unitPrice: uPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'chandelier',
        previewConfig: { style: alt.style, count: alt.count },
        onSelect: () => {
          sceneState.chandeliers.style = alt.style;
          sceneState.chandeliers.count = alt.count;
          ensureSpatialCoordinates(true);
        }
      });
    });

  } else if (type === 'stage_sofa') {
    const sofaAlternatives = [
      {
        title: 'Royal Maharaja Central Throne',
        sub: 'Single Loveseat • Carved Gold & Crimson',
        count: 1,
        fabricColor: 0x721121
      },
      {
        title: 'Double Imperial Thrones',
        sub: 'King & Queen Thrones • Crimson Velvet',
        count: 2,
        fabricColor: 0x721121
      },
      {
        title: 'Triple Royal Ensemble',
        sub: 'Central Loveseat + 2 Royal Side Thrones',
        count: 3,
        fabricColor: 0x721121
      },
      {
        title: 'Ivory Silk Maharaja Throne',
        sub: 'Carved Gold Trim • Pure Ivory Silk',
        count: 1,
        fabricColor: 0xfdfbf7
      }
    ];

    sofaAlternatives.forEach(alt => {
      const tPrice = sofaPrice(alt.count);
      const isActive = ((sceneState.stage.sofa?.count || 1) === alt.count &&
                        (sceneState.stage.sofa?.fabricColor || 0x721121) === alt.fabricColor);
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
        colorHex: alt.fabricColor,
        unitPrice: tPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'stage_sofa',
        previewConfig: { count: alt.count, fabricColor: alt.fabricColor },
        onSelect: () => {
          if (!sceneState.stage.sofa) sceneState.stage.sofa = {};
          sceneState.stage.sofa.count = alt.count;
          sceneState.stage.sofa.fabricColor = alt.fabricColor;
        }
      });
    });

  } else if (type === 'stage') {
    const stageAlternatives = [
      {
        title: 'Grand Curved Platform (12m × 6m)',
        sub: 'Curved Front Apron • Gold Edge Trim',
        w: 12, d: 6, shape: 'curved_front'
      },
      {
        title: 'Standard Mandap (10m × 5m)',
        sub: 'Curved Apron • Classical Scale',
        w: 10, d: 5, shape: 'curved_front'
      },
      {
        title: 'Intimate Stage (8m × 4m)',
        sub: 'Rectangular Riser • Streamlined',
        w: 8, d: 4, shape: 'rectangular'
      },
      {
        title: 'Tiered Royal Oval (14m × 7m)',
        sub: '3-Tier Royal Steps • Imperial Mandap',
        w: 14, d: 7, shape: 'tiered_oval'
      }
    ];

    stageAlternatives.forEach(alt => {
      const tPrice = stagePrice({ width: alt.w, depth: alt.d, shape: alt.shape });
      const isActive = (Math.abs((sceneState.stage.width || 12) - alt.w) < 0.5 &&
                        (sceneState.stage.shape || 'curved_front') === alt.shape);
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
        colorHex: 0xd4af37,
        unitPrice: tPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'stage',
        previewConfig: { width: alt.w, depth: alt.d, shape: alt.shape },
        onSelect: () => {
          sceneState.stage.width = alt.w;
          sceneState.stage.depth = alt.d;
          sceneState.stage.shape = alt.shape;
        }
      });
    });

  } else if (type === 'floral_arch') {
    const floralAlternatives = [
      {
        title: 'Double Corinthian Grand Arch',
        sub: 'Fluted Columns • White Roses & Hydrangea',
        archType: 'double_corinthian_arch',
        flowerType: 'white_roses_hydrangea',
        flowerColor: 0xffffff
      },
      {
        title: 'Double Corinthian • Royal Red Roses',
        sub: 'Crimson Velvet Roses & Fresh Foliage',
        archType: 'double_corinthian_arch',
        flowerType: 'red_roses_orchid',
        flowerColor: 0x721121
      },
      {
        title: 'Monumental 3.2m Floral Ring',
        sub: 'Continuous Circular Ring of Blooms',
        archType: 'monumental_circle',
        flowerType: 'white_roses_hydrangea',
        flowerColor: 0xf59e0b
      },
      {
        title: 'Imperial 4-Pillar Mandap Canopy',
        sub: 'Full 4-Pillar Overhead Floral Canopy',
        archType: 'floral_canopy',
        flowerType: 'marigold_jasmine',
        flowerColor: 0xf59e0b
      }
    ];

    floralAlternatives.forEach(alt => {
      const tPrice = archPrice(alt.archType);
      const isActive = (sceneState.stage.floralDecor?.archType === alt.archType &&
                        sceneState.stage.floralDecor?.flowerType === alt.flowerType);
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
        colorHex: alt.flowerColor,
        unitPrice: tPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'floral_arch',
        previewConfig: { archType: alt.archType, flowerColor: alt.flowerColor },
        onSelect: () => {
          if (!sceneState.stage.floralDecor) sceneState.stage.floralDecor = {};
          sceneState.stage.floralDecor.archType = alt.archType;
          sceneState.stage.floralDecor.flowerType = alt.flowerType;
          sceneState.stage.floralDecor.hasFloralArches = true;
        }
      });
    });

  } else if (type === 'stage_curtains') {
    const curtainAlternatives = [
      {
        title: '6.5m Grand Drop • Velvet Crimson',
        sub: 'Pleated Velvet • Gold Tiebacks',
        color: 0x721121,
        len: 6.5
      },
      {
        title: '6.5m Grand Drop • Midnight Navy',
        sub: 'Starlit Evening Drama • Deep Navy',
        color: 0x0e1f3d,
        len: 6.5
      },
      {
        title: '6.5m Grand Drop • Imperial Gold',
        sub: 'Regal Gold Velvet • Swag Valance',
        color: 0xd4af37,
        len: 6.5
      },
      {
        title: '4.5m Intimate Drop • Velvet Crimson',
        sub: 'Streamlined Height for Medium Halls',
        color: 0x721121,
        len: 4.5
      },
      {
        title: '8.0m Cathedral Height • Velvet Crimson',
        sub: 'Monumental Palace Ceiling Drop',
        color: 0x721121,
        len: 8.0
      }
    ];

    curtainAlternatives.forEach(alt => {
      const tPrice = curtainPrice(alt.len);
      const curColor = sceneState.stage.curtains ? sceneState.stage.curtains.color : sceneState.stage.curtainColor;
      const curLen = sceneState.stage.curtains ? (sceneState.stage.curtains.length || 6.5) : 6.5;
      const isActive = (curColor === alt.color && Math.abs(curLen - alt.len) < 0.2);
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
        colorHex: alt.color,
        unitPrice: tPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'stage_curtains',
        previewConfig: { color: alt.color, length: alt.len },
        onSelect: () => {
          if (!sceneState.stage.curtains) sceneState.stage.curtains = {};
          sceneState.stage.curtains.color = alt.color;
          sceneState.stage.curtains.length = alt.len;
          sceneState.stage.curtainColor = alt.color;
        }
      });
    });

  } else if (type === 'walkway') {
    const walkwayAlternatives = [
      {
        title: 'Royal Red Velvet Carpet (4m × 32m)',
        sub: 'Plush Velvet Runner • Gold Piping',
        style: 'red_carpet',
        width: 4
      },
      {
        title: 'Inlaid Black Marble & Gold (4m × 32m)',
        sub: 'Polished Black Marble • Brass Inlay',
        style: 'black_marble_gold_inlay',
        width: 4
      },
      {
        title: 'Natural Walnut Wood Runner (4m × 32m)',
        sub: 'Artisan Wood Planks • Satin Finish',
        style: 'wood_runner',
        width: 4
      },
      {
        title: 'Royal Red Carpet (Streamlined 2.5m)',
        sub: 'Optimized Aisle • High Guest Space',
        style: 'red_carpet',
        width: 2.5
      }
    ];

    walkwayAlternatives.forEach(alt => {
      const area = alt.width * (sceneState.walkway.length || 32);
      const tPrice = area * aislePrice(alt.style);
      const isActive = (sceneState.walkway.style === alt.style &&
                        Math.abs((sceneState.walkway.width || 4) - alt.width) < 0.2);
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
        colorHex: alt.style === 'black_marble_gold_inlay' ? 0x09090b : 0x721121,
        unitPrice: tPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'walkway',
        previewConfig: { style: alt.style, width: alt.width },
        onSelect: () => {
          sceneState.walkway.style = alt.style;
          sceneState.walkway.width = alt.width;
        }
      });
    });

  } else if (type === 'flooring') {
    const flooringAlternatives = [
      {
        title: 'Italian Carrara White Marble',
        sub: 'High-Gloss Polished • Gold Veining',
        style: 'italian_white_marble',
        colorHex: 0xf4f3f0
      },
      {
        title: 'Artisan Hardwood Walnut Parquet',
        sub: 'Warm Wood Planks • Satin Lacquer',
        style: 'hardwood_walnut',
        colorHex: 0x4b2d16
      },
      {
        title: 'Heritage Royal Floral Woven Carpet',
        sub: 'Intricate Woven Floral Motif',
        style: 'heritage_floral_carpet',
        colorHex: 0x501824
      },
      {
        title: 'Plush Royal Red Velvet Carpet',
        sub: 'Classic Wedding Red Velvet',
        style: 'red_velvet_carpet',
        colorHex: 0x721121
      },
      {
        title: 'Commercial Event Seamless Carpet',
        sub: 'Clean Durable Charcoal Event Pile',
        style: 'standard_carpet',
        colorHex: 0x333333
      }
    ];

    flooringAlternatives.forEach(alt => {
      const tPrice = (sceneState.room.priceFloor ? floorArea(sceneState) : 0) * floorPrice(alt.style);
      const curStyle = sceneState.room.floorStyle;
      const isActive = (curStyle === alt.style || (curStyle === 'white_marble' && alt.style === 'italian_white_marble') || (curStyle === 'polished_wood' && alt.style === 'hardwood_walnut'));
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: `${alt.sub} (${formatRate(floorPrice(alt.style))}/m²)`,
        colorHex: alt.colorHex,
        unitPrice: tPrice,
        totalPrice: tPrice,
        deltaUSD: delta,
        isActive,
        type: 'flooring',
        previewConfig: { style: alt.style },
        onSelect: () => {
          sceneState.room.floorStyle = alt.style;
        }
      });
    });
  }
}

// ─── Refresh price display in picker header ───────────────────────────────────
function vpRefreshPriceDisplay(type) {
  const unitPriceEl = document.getElementById('vp-unit-price');
  const totalImpactEl = document.getElementById('vp-total-impact');

  let unitPrice = vpComputeUnitPrice(type);
  let totalImpact = unitPrice;

  if (type === 'table') {
    totalImpact = unitPrice * (sceneState.tables.count || 13);
  } else if (type === 'chair') {
    const count = (sceneState.tables.count || 13) * (sceneState.chairs.countPerTable || 10);
    totalImpact = unitPrice * count;
  } else if (type === 'chandelier') {
    totalImpact = unitPrice * (sceneState.chandeliers.count || 5);
  } else if (type === 'flooring') {
    totalImpact = unitPrice;
  }

  if (unitPriceEl) unitPriceEl.textContent = unitPrice === totalImpact ? formatPrice(unitPrice) : formatRate(unitPrice);
  if (totalImpactEl) totalImpactEl.textContent = formatPrice(totalImpact, activeCurrency);
}

// ─── Close picker & free WebGL contexts ───────────────────────────────────────
function vpClosePicker() {
  _vpPickerOpen = false;
  _vpCurrentItemData = null;
  _vpOriginalStateSnapshot = null;
  vpHideSelectionIndicator();
  const panel = document.getElementById('variant-picker-panel');
  if (panel) panel.classList.add('hidden');
}

// Take the clicked part of the hall away. Undo, or Add > Hall parts, brings it back.
function vpRemoveCurrent() {
  const { type, extra } = _vpCurrentItemData;
  const part = { stage: 'stage', stage_sofa: 'sofa', stage_curtains: 'curtains', floral_arch: 'arch', walkway: 'aisle' }[type];
  if (part) sceneState.hidden[part] = true;
  else if (type === 'buffet') delete sceneState.buffetTable;
  else if (type === 'chandelier') { sceneState.chandeliers.count--; ensureSpatialCoordinates(true); }
  else if (extra.tableIndex !== undefined) { sceneState.tables.positions.splice(extra.tableIndex, 1); sceneState.tables.count--; }
  openDrawer(null);
  refreshScene();
  showUndoToast('Removed');
}

// ─── Setup variant picker event listeners ─────────────────────────────────────
function setupVariantPickerUI() {
  document.getElementById('vp-close-btn')?.addEventListener('click', vpClosePicker);
  document.getElementById('vp-apply-btn')?.addEventListener('click', vpClosePicker);
  document.getElementById('vp-revert-btn')?.addEventListener('click', vpRevertChanges);
  document.getElementById('vp-remove-btn').addEventListener('click', vpRemoveCurrent);

  // Close on Escape key
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { openDrawer(null); closeColorTemplatesModal(); }
  });
}

// ─── RAYCASTER — Canvas Click Handler ─────────────────────────────────────────
function setupRaycasterClickDetection() {
  const canvas = renderer.domElement;
  const tooltip = document.getElementById('vp-hover-tooltip');
  const tooltipText = document.getElementById('vp-hover-tooltip-text');
  const canvasContainer = document.getElementById('canvas-container');
  
  let _pointerDownAt = null;
  let _lastHandledTime = 0;

  function performRaycastPick(clientX, clientY) {
    if (Date.now() - _lastHandledTime < 250 || Date.now() - _suppressPick < 250) return;
    _lastHandledTime = Date.now();

    const rect = canvas.getBoundingClientRect();
    _vpMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _vpMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    _vpRaycaster.setFromCamera(_vpMouse, camera);

    // Collect all renderable meshes in scene (excluding grid helper and indicators)
    const allObjects = [];
    scene.traverseVisible(child => {
      if (child.isMesh && child !== _vpIndicatorMesh) {
        allObjects.push(child);
      }
    });

    const intersects = _vpRaycaster.intersectObjects(allObjects, false);
    if (intersects.length === 0) {
      if (_vpPickerOpen) vpClosePicker();
      selectItem(null);
      return;
    }

    // Identify tagged object. Prioritize foreground items (table, chair, stage_sofa, chandelier, floral_arch) over flooring.
    let tagged = null;
    let hitObject = null;
    let chairTarget = null;

    // First pass: look for non-flooring furniture items
    for (const hit of intersects) {
      let obj = hit.object;
      while (obj) {
        if (_vpClickableMap.has(obj)) {
          const t = _vpClickableMap.get(obj);
          if (t.type !== 'flooring') {
            tagged = t;
            hitObject = obj;
            chairTarget = chairSelectionTarget(hit);
            break;
          }
        }
        obj = obj.parent;
      }
      if (tagged) break;
    }

    // Second pass: if no furniture item was hit, accept flooring
    if (!tagged) {
      for (const hit of intersects) {
        let obj = hit.object;
        while (obj) {
          if (_vpClickableMap.has(obj)) {
            tagged = _vpClickableMap.get(obj);
            hitObject = obj;
            break;
          }
          obj = obj.parent;
        }
        if (tagged) break;
      }
    }

    if (!tagged) {
      if (_vpPickerOpen) vpClosePicker();
      return;
    }

    if (tagged.type === 'item') { vpClosePicker(); selectItem(tagged.itemId); return; }
    selectItem(null);
    // The floor and walls of a plain room are edited in the Room panel
    if (tagged.type === 'flooring' && !isHall()) return;
    let tableNode = hitObject;
    while (tableNode && tableNode.userData.tableIndex === undefined) tableNode = tableNode.parent;
    if (tableNode) tagged = { ...tagged, extra: { ...tagged.extra, tableIndex: tableNode.userData.tableIndex } };
    if (chairTarget) hitObject = chairTarget;
    vpShowSelectionIndicator(hitObject);
    vpOpenPicker(tagged.type, { ...tagged.extra, itemId: tagged.itemId || vpGetDbItemId(tagged.type), targetObj: hitObject });
  }

  // Pointer Down
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || handOn()) { _pointerDownAt = null; return; } // a pinch is not a tap
    _pointerDownAt = { x: e.clientX, y: e.clientY, time: Date.now() };
  });

  // Pointer Up (with generous drag threshold so small hand tremors don't cancel click)
  canvas.addEventListener('pointerup', e => {
    if (e.button !== 0 || !_pointerDownAt) return;
    const dx = Math.abs(e.clientX - _pointerDownAt.x);
    const dy = Math.abs(e.clientY - _pointerDownAt.y);
    const dt = Date.now() - _pointerDownAt.time;
    _pointerDownAt = null;
    // Allow up to 14px movement and 700ms duration
    if (dx <= 14 && dy <= 14 && dt < 700) {
      performRaycastPick(e.clientX, e.clientY);
    }
  });

  // Hover Tooltip & Cursor Pointer
  canvas.addEventListener('pointermove', e => {
    if (_vpPickerOpen || e.buttons || e.pointerType === 'touch' || handOn()) {
      if (tooltip) tooltip.classList.add('hidden');
      canvas.style.cursor = 'default';
      return;
    }

    const rect = canvas.getBoundingClientRect();
    _vpMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _vpMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    _vpRaycaster.setFromCamera(_vpMouse, camera);

    const allObjects = [];
    scene.traverseVisible(child => {
      if (child.isMesh && child !== _vpIndicatorMesh) {
        allObjects.push(child);
      }
    });

    const intersects = _vpRaycaster.intersectObjects(allObjects, false);
    let found = false;
    let foundInfo = null;

    // Prioritize furniture items first
    for (const hit of intersects) {
      let obj = hit.object;
      while (obj) {
        if (_vpClickableMap.has(obj)) {
          const t = _vpClickableMap.get(obj);
          if (t.type !== 'flooring') {
            found = true;
            foundInfo = t;
            break;
          }
        }
        obj = obj.parent;
      }
      if (found) break;
    }

    if (!found) {
      for (const hit of intersects) {
        let obj = hit.object;
        while (obj) {
          if (_vpClickableMap.has(obj)) {
            found = true;
            foundInfo = _vpClickableMap.get(obj);
            break;
          }
          obj = obj.parent;
        }
        if (found) break;
      }
    }

    if (found && foundInfo) {
      const label = (foundInfo.type || 'item').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      if (tooltipText) tooltipText.toggleAttribute('data-no-translate', foundInfo.type === 'item' && (findItem(foundInfo.itemId) || {}).t === 'file');
      if (tooltipText) tooltipText.textContent = foundInfo.type === 'item' ? foundInfo.extra.name : `Change ${label.toLowerCase()}`;
      if (tooltip) {
        tooltip.style.left = (e.clientX + 14) + 'px';
        tooltip.style.top = (e.clientY - 8) + 'px';
        tooltip.classList.remove('hidden');
      }
      if (canvasContainer) canvasContainer.classList.add('vp-hover-active');
      canvas.style.cursor = 'pointer';
    } else {
      if (tooltip) tooltip.classList.add('hidden');
      if (canvasContainer) canvasContainer.classList.remove('vp-hover-active');
      canvas.style.cursor = 'default';
    }

  });
  canvas.addEventListener('pointerleave', () => tooltip.classList.add('hidden'));
}

// 💰 BUDGET PANEL (prices and the solver are in budget.js)
// ============================================================================
let protectedCategories = {}; // price categories the solver must leave alone

function updateBudgetUI() {
  const costData = calculateSceneTotalCost(activeCurrency);
  const currentCost = costData.totalConverted;
  const target = userTargetBudget;

  const totalElem = document.getElementById('budget-hero-total');
  if (totalElem) totalElem.textContent = formatPrice(costData.totalUSD, activeCurrency);

  const statTotal = document.getElementById('stat-budget-total');
  if (statTotal) statTotal.textContent = formatPrice(costData.totalUSD, activeCurrency);

  const statDelta = document.getElementById('stat-budget-delta');
  const heroDelta = document.getElementById('budget-delta-badge');
  const varianceText = document.getElementById('budget-variance-text');
  const meterPercent = document.getElementById('meter-percent-label');
  const meterBar = document.getElementById('meter-bar-fill');
  const meterSpent = document.getElementById('meter-spent-val');
  const meterTarget = document.getElementById('meter-target-val');

  if (meterSpent) meterSpent.textContent = formatPrice(costData.totalUSD, activeCurrency);
  if (meterTarget) meterTarget.textContent = formatPrice(target / (activeCurrency === 'INR' ? USD_TO_INR : 1.0), activeCurrency);

  const pct = target > 0 ? Math.round((currentCost / target) * 100) : 100;
  if (meterPercent) meterPercent.textContent = `${pct}%`;

  if (meterBar) {
    meterBar.style.width = `${Math.min(100, pct)}%`;
    meterBar.className = 'meter-bar-fill ' + (pct > 105 ? 'status-danger' : (pct >= 90 ? 'status-warning' : 'status-safe'));
  }

  document.querySelectorAll('#target-quick-chips .b-chip').forEach(c => c.classList.toggle('active', Number(c.dataset.value) === target));
  document.getElementById('budget-in-words').textContent = activeCurrency === 'INR' && target >= 1e5 ? `That is ${shortPrice(target / USD_TO_INR)}` : '';

  const diff = currentCost - target;
  if (statDelta) statDelta.classList.toggle('over', diff > 0);
  if (varianceText) varianceText.classList.toggle('over', diff > 0);
  if (diff > 0) {
    const diffStr = `${formatPrice(diff / (activeCurrency === 'INR' ? USD_TO_INR : 1.0), activeCurrency)} over`;
    if (heroDelta) {
      heroDelta.textContent = diffStr;
      heroDelta.className = 'budget-delta-badge over';
    }
    if (statDelta) {
      statDelta.textContent = diffStr;
    }
    if (varianceText) {
      varianceText.textContent = `Over by ${formatPrice(diff / (activeCurrency === 'INR' ? USD_TO_INR : 1.0), activeCurrency)}`;
    }
  } else {
    const diffStr = `${formatPrice(Math.abs(diff) / (activeCurrency === 'INR' ? USD_TO_INR : 1.0), activeCurrency)} left`;
    if (heroDelta) {
      heroDelta.textContent = `${diffStr}`;
      heroDelta.className = 'budget-delta-badge';
    }
    if (statDelta) {
      statDelta.textContent = diffStr;
    }
    if (varianceText) {
      varianceText.textContent = diffStr;
    }
  }

  renderSpendBars(costData);
  document.getElementById('budget-hero-sub').textContent = rateNote(costData);

  // Sync Category Protect Chips UI
  document.querySelectorAll('.btn-protect-chip').forEach(chip => {
    const cat = chip.dataset.cat;
    chip.classList.toggle('active', !!protectedCategories[cat]);
    chip.setAttribute('aria-pressed', String(!!protectedCategories[cat]));
  });

  renderReceiptTable(costData);
  changed();
}

function renderReceiptTable(costData) {
  const tbody = document.getElementById('receipt-table-body');
  const tfoot = document.getElementById('receipt-table-foot');
  if (!tbody || !tfoot) return;

  const data = costData || calculateSceneTotalCost(activeCurrency);
  tbody.innerHTML = '';

  data.lineItems.forEach(item => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong></strong> <span class="badge-tag"></span></td>
      <td class="note"></td>
      <td class="receipt-num">${lineRate(item)}</td>
      <td class="receipt-num">${item.count}</td>
      <td class="receipt-num">${formatPrice(item.subtotalUSD, activeCurrency)}</td>
    `;
    // Names and brands are typed by people, so they are never written as HTML
    tr.querySelector('strong').textContent = item.name;
    tr.querySelector('.note').textContent = item.specs;
    const tag = tr.querySelector('.badge-tag'), from = sampleTag(item, data) ? 'Sample' : item.source === 'company' ? 'Company price' : '';
    if (from) tag.textContent = from; else tag.remove();
    tbody.appendChild(tr);
  });

  tfoot.innerHTML = `
    <tr>
      <td colspan="4"><strong>${totalLabel(data)}</strong></td>
      <td class="receipt-num">${formatPrice(data.totalUSD, activeCurrency)}</td>
    </tr>
  `;
  document.getElementById('receipt-note').textContent = rateNote(data);
}

function renderCatalogTab() {
  const container = document.getElementById('catalog-items-container');
  container.innerHTML = '';
  let group = '';
  priceItems().forEach(p => {
    if (p.group !== group) container.append(el('h4', { className: 'section-title', text: group = p.group }));
    container.append(el('div', { className: 'rate-row' }, el('span', { className: 'rate-name' }, p.name, el('span', { className: 'note', text: `${p.unit}, ${{ rate: 'your rate', company: 'company price', sample: 'sample price' }[priceSource(p.key)]}` })), el('span', { className: 'rate-price', text: formatRate(rate(p.key, p.usd)) })));
  });
}

function syncDimensionSlidersFromState() {
  const r = sceneState.tables.radius || 0.9;
  const sRadius = document.getElementById('slider-table-radius');
  const vRadius = document.getElementById('val-table-radius');
  const pTable = document.getElementById('price-table-unit');
  if (sRadius) sRadius.value = r;
  if (vRadius) vRadius.textContent = `${r.toFixed(2)}m (${(r * 2).toFixed(1)}m dia)`;
  if (pTable) pTable.textContent = `${formatRate(calculateTableUnitPrice(r))} / table`;

  const tCount = sceneState.tables.count;
  const sTCount = document.getElementById('slider-table-count');
  const vTCount = document.getElementById('val-table-count');
  if (sTCount) sTCount.value = tCount;
  if (vTCount) vTCount.textContent = `${tCount} Tables`;

  const cCount = sceneState.chairs.countPerTable;
  const sCCount = document.getElementById('slider-chair-count');
  const vCCount = document.getElementById('val-chair-count');
  const pChair = document.getElementById('price-chair-unit');
  if (sCCount) sCCount.value = cCount;
  if (vCCount) vCCount.textContent = `${cCount} Chairs`;
  if (pChair) pChair.textContent = `${formatRate(calculateChairUnitPrice())} / chair`;

  const stgW = sceneState.stage.width || 12.0;
  const sStgW = document.getElementById('slider-stage-width');
  const vStgW = document.getElementById('val-stage-width');
  if (sStgW) sStgW.value = stgW;
  if (vStgW) vStgW.textContent = `${stgW.toFixed(1)}m`;

  const stgD = sceneState.stage.depth || 6.0;
  const sStgD = document.getElementById('slider-stage-depth');
  const vStgD = document.getElementById('val-stage-depth');
  const pStage = document.getElementById('price-stage-total');
  if (sStgD) sStgD.value = stgD;
  if (vStgD) vStgD.textContent = `${stgD.toFixed(1)}m (${(stgW * stgD).toFixed(0)} m²)`;
  if (pStage) pStage.textContent = `${formatPrice(stagePrice(sceneState.stage), activeCurrency)} stage`;

  const curtLen = (sceneState.stage.curtains && sceneState.stage.curtains.length) ? sceneState.stage.curtains.length : 6.5;
  const sCurt = document.getElementById('slider-curtain-length');
  const vCurt = document.getElementById('val-curtain-length');
  const pCurt = document.getElementById('price-curtain-total');
  if (sCurt) sCurt.value = curtLen;
  if (vCurt) vCurt.textContent = `${curtLen.toFixed(1)}m drop`;
  if (pCurt) pCurt.textContent = `${formatPrice(curtainPrice(curtLen), activeCurrency)} drapes`;

  const chCount = sceneState.chandeliers.count;
  const sCh = document.getElementById('slider-chandelier-count');
  const vCh = document.getElementById('val-chandelier-count');
  const pCh = document.getElementById('price-chandelier-unit');
  if (sCh) sCh.value = chCount;
  if (vCh) vCh.textContent = `${chCount} Jhumer`;
  if (pCh) pCh.textContent = `${formatRate(chandelierPrice(sceneState.chandeliers.style))} / unit`;

  const wwW = sceneState.walkway.width || 4.0;
  const sWw = document.getElementById('slider-walkway-width');
  const vWw = document.getElementById('val-walkway-width');
  const pWw = document.getElementById('price-walkway-total');
  if (sWw) sWw.value = wwW;
  if (vWw) vWw.textContent = `${wwW.toFixed(1)}m`;
  if (pWw) pWw.textContent = `${formatPrice(wwW * sceneState.walkway.length * aislePrice(sceneState.walkway.style), activeCurrency)} runner`;
}

// The target is stored in the chosen currency; formatPrice expects dollars.
function formatTarget() {
  return formatPrice(activeCurrency === 'INR' ? userTargetBudget / USD_TO_INR : userTargetBudget, activeCurrency);
}

function setCurrency(curr) {
  if (curr === activeCurrency) return;
  const oldCurr = activeCurrency, plans = document.getElementById('ai-tradeoff-box'), planning = plans && !plans.classList.contains('hidden');
  activeCurrency = curr;

  if (curr === "INR" && oldCurr === "USD") {
    userTargetBudget = Math.round(userTargetBudget * USD_TO_INR * 100) / 100; // looking in dollars and back must not change it
  } else if (curr === "USD" && oldCurr === "INR") {
    userTargetBudget = userTargetBudget / USD_TO_INR;
  }

  const input = document.getElementById('input-target-budget');
  if (input) input.value = Math.round(userTargetBudget);

  document.querySelectorAll('.curr-btn').forEach(b => b.classList.toggle('active', b.dataset.currency === curr));

  const symLabel = document.getElementById('curr-symbol-label');
  if (symLabel) symLabel.textContent = curr === "INR" ? "₹" : "$";

  renderQuickChips();
  updateBudgetUI();
  syncDimensionSlidersFromState();
  renderCatalogTab();
  if (planning) showBudgetPlans();
}

function renderQuickChips() {
  const container = document.getElementById('target-quick-chips');
  if (!container) return;
  container.innerHTML = '';

  const presets = activeCurrency === "INR"
    ? [
        // around what this kind of room usually costs
        ...[0.6, 1, 1.5, 2, 3].map(k => roomType().budgetINR * k).map(v => { const step = v >= 1e6 ? 5e5 : v >= 3e5 ? 1e5 : 5e4; return Math.round(v / step) * step; }).filter((v, i, all) => all.indexOf(v) === i).map(v => ({ label: `₹${+(v / 1e5).toFixed(1)} lakh`, val: v }))
      ]
    : [0.6, 1, 1.5, 2, 3].map(k => Math.round(roomType().budgetINR * k / USD_TO_INR / 500) * 500 || 500).map(v => ({ label: `$${v.toLocaleString('en-US')}`, val: v }));

  presets.forEach(p => {
    const chip = document.createElement('button');
    chip.className = `b-chip ${Math.abs(userTargetBudget - p.val) < 0.5 ? 'active' : ''}`;
    chip.dataset.value = p.val;
    chip.textContent = p.label;
    chip.addEventListener('click', () => {
      userTargetBudget = p.val;
      const input = document.getElementById('input-target-budget');
      if (input) input.value = p.val;
      renderQuickChips();
      updateBudgetUI();
      hideOldPlans();
    });
    container.appendChild(chip);
  });
}

function setupBudgetEventListeners() {
  document.addEventListener('studio:changed', hideOldPlans);
  // Tabs switching
  document.querySelectorAll('.b-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.b-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tabKey = btn.dataset.btab;
      const tManager = document.getElementById('tab-budget-manager');
      const tDim = document.getElementById('tab-budget-dimensions');
      const tCat = document.getElementById('tab-budget-catalog');
      const tQuote = document.getElementById('tab-budget-quote');

      if (tManager) tManager.classList.toggle('hidden', tabKey !== 'manager');
      if (tDim) tDim.classList.toggle('hidden', tabKey !== 'dimensions');
      if (tCat) tCat.classList.toggle('hidden', tabKey !== 'catalog');
      if (tQuote) tQuote.classList.toggle('hidden', tabKey !== 'quote');
      document.getElementById('tab-budget-rates').classList.toggle('hidden', tabKey !== 'rates');

      if (tabKey === 'dimensions') syncDimensionSlidersFromState();
      if (tabKey === 'catalog') renderCatalogTab();
      if (tabKey === 'quote') renderReceiptTable();
      if (tabKey === 'rates') renderRatesTab(true);
      if (tabKey === 'manager') hideOldPlans();
    });
  });

  // Currency Toggle
  document.querySelectorAll('.curr-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setCurrency(btn.dataset.currency);
    });
  });

  // Target Budget Input
  const targetInput = document.getElementById('input-target-budget');
  if (targetInput) {
    targetInput.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      if (!isNaN(val) && val > 0) {
        userTargetBudget = val;
        updateBudgetUI();
        hideOldPlans();
      }
    });
  }


  // Dimension Sliders Real-time Handlers
  const sRadius = document.getElementById('slider-table-radius');
  if (sRadius) {
    sRadius.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      sceneState.tables.radius = val;
      renderSceneFromState();
      updateUIStats();
      syncDimensionSlidersFromState();
    });
  }

  const sTCount = document.getElementById('slider-table-count');
  if (sTCount) {
    sTCount.addEventListener('input', (e) => {
      const val = Math.min(parseInt(e.target.value), hallCapacity());
      sceneState.tables.count = val;
      ensureSpatialCoordinates(true);
      renderSceneFromState();
      updateUIStats();
      syncDimensionSlidersFromState();
    });
  }

  const sCCount = document.getElementById('slider-chair-count');
  if (sCCount) {
    sCCount.addEventListener('input', (e) => {
      const val = parseInt(e.target.value);
      sceneState.chairs.countPerTable = val;
      renderSceneFromState();
      updateUIStats();
      syncDimensionSlidersFromState();
    });
  }

  const sStgW = document.getElementById('slider-stage-width');
  if (sStgW) {
    sStgW.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      sceneState.stage.width = val;
      renderSceneFromState();
      updateUIStats();
      syncDimensionSlidersFromState();
    });
  }

  const sStgD = document.getElementById('slider-stage-depth');
  if (sStgD) {
    sStgD.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      sceneState.stage.depth = val;
      renderSceneFromState();
      updateUIStats();
      syncDimensionSlidersFromState();
    });
  }

  const sCurt = document.getElementById('slider-curtain-length');
  if (sCurt) {
    sCurt.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      if (!sceneState.stage.curtains) sceneState.stage.curtains = {};
      sceneState.stage.curtains.length = val;
      renderSceneFromState();
      updateUIStats();
      syncDimensionSlidersFromState();
    });
  }

  const sCh = document.getElementById('slider-chandelier-count');
  if (sCh) {
    sCh.addEventListener('input', (e) => {
      const val = parseInt(e.target.value);
      sceneState.chandeliers.count = val;
      ensureSpatialCoordinates(true);
      renderSceneFromState();
      updateUIStats();
      syncDimensionSlidersFromState();
    });
  }

  const sWw = document.getElementById('slider-walkway-width');
  if (sWw) {
    sWw.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      sceneState.walkway.width = val;
      ensureSpatialCoordinates(true);
      renderSceneFromState();
      updateUIStats();
      syncDimensionSlidersFromState();
    });
  }

  // Copy Quote & Download JSON
  const btnCopy = document.getElementById('btn-copy-budget-quote');
  if (btnCopy) {
    btnCopy.addEventListener('click', () => {
      const costData = calculateSceneTotalCost(activeCurrency);
      let quoteText = `========================================\n${designName.toUpperCase()}: ${allReal(costData) ? 'QUOTE' : 'ESTIMATE'} (${costData.currency})\n========================================\n`;
      costData.lineItems.forEach(item => {
        quoteText += `${item.name} (${item.specs})${sampleTag(item, costData)}\n  Qty: ${item.count} @ ${lineRate(item)} = ${formatPrice(item.subtotalUSD, activeCurrency)}\n`;
      });
      quoteText += `========================================\n${totalLabel(costData).toUpperCase()}: ${formatPrice(costData.totalUSD, activeCurrency)}\n========================================\n${rateNote(costData)}\n`;
      navigator.clipboard.writeText(inLanguage(quoteText));
      showGlobalToast('Quote copied', 'Paste it in a message or email.');
    });
  }

  const btnExport = document.getElementById('btn-export-quote-json');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const costData = calculateSceneTotalCost(activeCurrency);
      const blob = new Blob([JSON.stringify({ ...costData, note: rateNote(costData) }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `event_budget_quote_${activeCurrency}.json`;
      a.click();
    });
  }

  renderQuickChips();
}

// ============================================================================
// 📊 HUD & UI UPDATES
// ============================================================================
function showGeneratingHUD(show) {
  const hud = document.getElementById('generating-hud');
  if (show) hud.classList.remove('hidden');
  else hud.classList.add('hidden');
}

function updateHUDProgress(percent, msg) {
  document.getElementById('hud-progress-fill').style.width = `${percent}%`;
  document.getElementById('hud-status-sub').textContent = msg;
}

// Closest everyday name for a colour, for labels.
function colorName(value) {
  const named = {
    Crimson: 0x721121, Emerald: 0x143622, Navy: 0x0e1f3d, 'Royal blue': 0x1e3a8a, Gold: 0xd4af37, Purple: 0x4a154b,
    Black: 0x111317, Charcoal: 0x2b2b2d, Ivory: 0xfdfbf7, Silver: 0xc0c0c0, Blush: 0xe3c9c0, Pink: 0xe3b7b7, Rose: 0xb76e79, Red: 0x9b1c2c, Green: 0x4f7a52, Sage: 0xb9c4ae, Blue: 0x2f4b8c, Yellow: 0xe0b83c, Cream: 0xefe5d0, White: 0xf4f3ef,
    Beige: 0xd8c9b0, Grey: 0x8b9094, Teal: 0x2f5b63, Saffron: 0xd97706, Brown: 0x6b4630, 'Dark brown': 0x4b2e20, 'Light brown': 0x9a6b40, Tan: 0xc8a06e, Terracotta: 0xb5563c, Olive: 0x8a9a7b
  };
  const rgb = v => [v >> 16 & 255, v >> 8 & 255, v & 255];
  const distance = v => rgb(v).reduce((sum, c, k) => sum + (c - rgb(value)[k]) ** 2, 0);
  return Object.keys(named).reduce((a, b) => (distance(named[a]) <= distance(named[b]) ? a : b));
}

// Everything that depends on prices
function updateUIStats() {
  updateBudgetUI();
}

function openDrawer(id) {
  if (_vpPickerOpen && id !== 'variant-picker-panel') vpClosePicker();
  if (id && id !== 'add-drawer' && selectedId) selectItem(null);
  document.querySelectorAll('.drawer').forEach(d => d.classList.toggle('hidden', d.id !== id));
}

function setupUIEventListeners() {
  const genBtn = document.getElementById('btn-generate-3d');
  const input = document.getElementById('ai-prompt-input');

  const triggerGen = () => {
    const text = input.value.trim();
    if (text) processConversationalPrompt(text);
  };

  const fitInput = () => {
    input.style.height = 'auto';
    input.style.height = `${input.scrollHeight}px`;
  };
  input.addEventListener('input', fitInput);
  genBtn.addEventListener('click', triggerGen);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerGen();
    }
  });

  // 🎨 AI Color Templates Modal Trigger
  const btnColorTpl = document.getElementById('btn-color-templates');
  if (btnColorTpl) btnColorTpl.addEventListener('click', openColorTemplatesModal);
  const ctCloseBtn = document.getElementById('ct-close-btn');
  if (ctCloseBtn) ctCloseBtn.addEventListener('click', closeColorTemplatesModal);
  const ctBackdrop = document.getElementById('ct-modal-backdrop');
  if (ctBackdrop) ctBackdrop.addEventListener('click', closeColorTemplatesModal);

  // Drawers: one open at a time
  window.openBudgetDrawer = () => {
    openDrawer('budget-drawer');
    updateBudgetUI();
    syncDimensionSlidersFromState();
  };
  document.getElementById('btn-quick-budget').addEventListener('click', () => {
    if (document.getElementById('budget-drawer').classList.contains('hidden')) openBudgetDrawer();
    else openDrawer(null);
  });
  [['btn-toggle-customizer', 'customizer-drawer'], ['btn-toggle-json', 'json-drawer'], ['btn-toggle-trellis', 'trellis-drawer']].forEach(([button, drawer]) => {
    document.getElementById(button).addEventListener('click', () => {
      const closed = document.getElementById(drawer).classList.contains('hidden');
      openDrawer(closed ? drawer : null);
      if (closed && drawer === 'customizer-drawer') fillStyleThumbs();
    });
  });
  ['btn-close-budget', 'btn-close-customizer', 'btn-close-json', 'btn-close-trellis'].forEach(id => {
    document.getElementById(id).addEventListener('click', () => openDrawer(null));
  });

  // View panel folds away; it starts folded on small screens
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('btn-toggle-sidebar');
  const foldSidebar = fold => {
    sidebar.classList.toggle('collapsed', fold);
    sidebarToggle.setAttribute('aria-expanded', String(!fold));
  };
  sidebarToggle.addEventListener('click', () => foldSidebar(!sidebar.classList.contains('collapsed')));
  foldSidebar(window.innerWidth < 900);

  setupBudgetEventListeners();

  // Apply JSON Changes
  document.getElementById('btn-apply-json').addEventListener('click', () => {
    try {
      const next = cleanState(JSON.parse(document.getElementById('json-editor-area').value));
      if (next.roomType !== sceneState.roomType) openDesign({ name: designName, state: next });
      else { sceneState = next; refreshScene(); applyLightingTheme(next.lighting.theme); }
      showGlobalToast('Applied', 'Anything missing or out of range was set to a safe value.');
    } catch (err) {
      showGlobalToast('Not applied', err.message);
    }
  });

  document.getElementById('btn-copy-json').addEventListener('click', () => {
    navigator.clipboard.writeText(document.getElementById('json-editor-area').value);
    showGlobalToast('Copied', 'The scene data is on the clipboard.');
  });

  // Curtains Palette
  document.querySelectorAll('[data-curtain]').forEach(dot => {
    dot.addEventListener('click', () => {
      document.querySelectorAll('[data-curtain]').forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      const hexVal = parseInt(dot.dataset.curtain.replace('#', '0x'));
      sceneState.stage.curtainColor = hexVal;
      if (sceneState.stage.curtains) {
        sceneState.stage.curtains.color = hexVal;
      }
      renderSceneFromState();
      updateUIStats();
    });
  });

  // Chandelier Style
  document.querySelectorAll('[data-ch-style]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-ch-style]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sceneState.chandeliers.style = btn.dataset.chStyle;
      renderSceneFromState();
      updateUIStats();
    });
  });

  // Tablecloth Palette
  document.querySelectorAll('[data-cloth]').forEach(dot => {
    dot.addEventListener('click', () => {
      document.querySelectorAll('[data-cloth]').forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      sceneState.tables.clothColor = parseInt(dot.dataset.cloth.replace('#', '0x'));
      renderSceneFromState();
      updateUIStats();
    });
  });

  // Chair Cushion Palette
  document.querySelectorAll('[data-cushion]').forEach(dot => {
    dot.addEventListener('click', () => {
      document.querySelectorAll('[data-cushion]').forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      setCushion(parseInt(dot.dataset.cushion.replace('#', '0x')));
      renderSceneFromState();
      updateUIStats();
    });
  });

  // Lighting Themes
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyLightingTheme(btn.dataset.theme);
    });
  });

  // Export GLB
  document.getElementById('btn-export-glb').addEventListener('click', exportSceneToGLB);

  // Setup TRELLIS Text-to-3D Drawer & Drag-Drop
  setupTrellisUI();
}

// [ambient colour, strength, sun colour, strength, background in the hall, background around a plain room]
const LIGHTING = {
  evening: [0xffecd2, 0.35, 0xfff0d8, 1.1, 0x0a0d14, 0x8d8a84],
  daylight: [0xffffff, 0.55, 0xffffff, 1.3, 0x181f2a, 0xc7d2d1],
  royal: [0x6b4a55, 0.55, 0xffe2b0, 0.8, 0x0e060c, 0x4a3a40],
  cyber: [0x3a4668, 0.6, 0xb8c8ff, 0.35, 0x05040a, 0x1b2130]
};

function applyLightingTheme(theme) {
  if (!LIGHTING[theme]) theme = 'evening';
  sceneState.lighting.theme = theme;
  const [ambient, ambientPower, sun, sunPower, hall, plain] = LIGHTING[theme];
  ambientLight.color.setHex(ambient);
  ambientLight.intensity = ambientPower * (isHall() ? 1 : 1.35);
  dirLight.color.setHex(sun);
  dirLight.intensity = sunPower;
  scene.background.setHex(isHall() ? hall : plain).convertSRGBToLinear();
  scene.fog.color.copy(scene.background);
  finalizeMaterials();
  syncControls();
  invalidate();
  changed();
}

function exportSceneToGLB() {
  const exporter = new THREE.GLTFExporter();
  const exportGroup = new THREE.Group();

  cutInnerWalls(false); // the file gets them at full height
  _parts.forEach((p, name) => { if (name !== 'grid') exportGroup.add(p.group.clone()); });
  cutInnerWalls();
  exportGroup.add(itemsGroup.clone());
  Surfaces.forExport(exportGroup);

  exporter.parse(
    exportGroup,
    function (gltf) {
      download(new Blob([gltf], { type: 'model/gltf-binary' }), fileName('glb'));
    },
    { binary: true }
  );
}

// ============================================================================
// 🤖 TRELLIS AI UI & MODEL NORMALIZER
// ============================================================================
let currentTrellisTarget = 'chair';

function setupTrellisUI() {
  document.querySelectorAll('.target-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.target-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      currentTrellisTarget = card.dataset.targetType;
    });
  });

  document.querySelectorAll('.t-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const target = chip.dataset.tTarget;
      const prompt = chip.dataset.tPrompt;
      const targetCard = document.querySelector(`.target-card[data-target-type="${target}"]`);
      if (targetCard) targetCard.click();
      const input = document.getElementById('trellis-prompt-input');
      if (input) input.value = prompt;
    });
  });

  // 🧠 Groq Status & Key Management
  const groqBadge = document.getElementById('groq-status-badge');
  const btnSaveGroqKey = document.getElementById('btn-save-groq-key');
  const groqKeyInput = document.getElementById('groq-key-input');

  const checkGroqStatus = async () => {
    try {
      const res = await fetch('/api/groq-status');
      const data = await res.json();
      if (groqBadge) {
        if (data.groq_configured) {
          groqBadge.textContent = "Connected";
          groqBadge.classList.add('on');
        } else {
          groqBadge.textContent = "Not set";
          groqBadge.classList.remove('on');
        }
      }
    } catch (e) {
      console.warn("Could not check groq status:", e);
    }
  };
  checkGroqStatus();

  if (btnSaveGroqKey && groqKeyInput) {
    btnSaveGroqKey.addEventListener('click', async () => {
      const keyVal = groqKeyInput.value.trim();
      if (!keyVal) {
        showGlobalToast('AI model', 'Please enter a valid Groq API Key (gsk_...)');
        return;
      }
      btnSaveGroqKey.disabled = true;
      btnSaveGroqKey.textContent = "...";
      try {
        const res = await fetch('/api/save-groq-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ groq_api_key: keyVal })
        });
        const d = await res.json();
        if (d.status === 'success') {
          groqKeyInput.value = '';
          groqKeyInput.placeholder = "Key saved (Active)";
          checkGroqStatus();
          showGlobalToast('AI model', 'Key saved. Prompts are now read by the language model.');
        } else {
          showGlobalToast('Key not saved', d.message);
        }
      } catch (err) {
        showGlobalToast('Key not saved', err.message);
      } finally {
        btnSaveGroqKey.disabled = false;
        btnSaveGroqKey.textContent = "Save";
      }
    });
  }

  // 🧩 Node Deconstruction & Preview
  const btnDeconstruct = document.getElementById('btn-deconstruct-nodes');
  const nodeGraphBox = document.getElementById('node-graph-container');
  const nodeTarget = document.getElementById('node-val-target');
  const nodeStyle = document.getElementById('node-val-style');
  const nodeMat = document.getElementById('node-val-materials');
  const nodeGeom = document.getElementById('node-val-geom');
  const assembledText = document.getElementById('assembled-prompt-text');
  const btnUseAssembled = document.getElementById('btn-use-assembled');

  let currentAssembledPrompt = "";

  if (btnDeconstruct) {
    btnDeconstruct.addEventListener('click', async () => {
      const input = document.getElementById('trellis-prompt-input');
      const promptText = (input ? input.value : '').trim();
      if (!promptText) {
        showGlobalToast('AI model', 'Please enter a description for the 3D model first.');
        return;
      }

      btnDeconstruct.disabled = true;
      btnDeconstruct.innerHTML = "<span>Extracting...</span>";

      try {
        const res = await fetch('/api/extract-prompt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptText,
            target_hint: currentTrellisTarget
          })
        });
        const resData = await res.json();
        if (resData.status === 'success' && resData.data) {
          const d = resData.data;
          const n = d.nodes;

          if (nodeTarget) nodeTarget.textContent = (n.target_object || d.target_asset || currentTrellisTarget).toUpperCase();
          if (nodeStyle) nodeStyle.textContent = n.style_aesthetic || '-';
          if (nodeMat) nodeMat.textContent = `${n.primary_material || ''} • ${n.secondary_material || ''}`;
          if (nodeGeom) nodeGeom.textContent = n.geometry_silhouette || '-';

          currentAssembledPrompt = d.assembled_trellis_prompt || promptText;
          if (assembledText) assembledText.textContent = currentAssembledPrompt;

          if (nodeGraphBox) nodeGraphBox.classList.remove('hidden');

          // Auto-select target card if classified differently
          if (d.target_asset) {
            const matchCard = document.querySelector(`.target-card[data-target-type="${d.target_asset}"]`);
            if (matchCard) matchCard.click();
          }
        }
      } catch (err) {
        console.error("Deconstruct error:", err);
      } finally {
        btnDeconstruct.disabled = false;
        btnDeconstruct.innerHTML = "<span>Improve my description</span>";
      }
    });
  }

  if (btnUseAssembled) {
    btnUseAssembled.addEventListener('click', () => {
      if (currentAssembledPrompt) {
        const input = document.getElementById('trellis-prompt-input');
        if (input) input.value = currentAssembledPrompt;
      }
    });
  }

  const btnRun = document.getElementById('btn-run-trellis');
  if (btnRun) {
    btnRun.addEventListener('click', async () => {
      const input = document.getElementById('trellis-prompt-input');
      const promptText = (input ? input.value : '').trim();
      if (!promptText) {
        showGlobalToast('AI model', 'Please enter a description for the 3D model.');
        return;
      }

      const statusBox = document.getElementById('trellis-status-box');
      const statusTitle = document.getElementById('trellis-status-title');
      const statusDesc = document.getElementById('trellis-status-desc');

      if (statusBox) statusBox.classList.remove('hidden');
      if (statusTitle) statusTitle.textContent = "Contacting the model server";
      if (statusDesc) statusDesc.textContent = "This can take a few minutes";
      btnRun.disabled = true;

      try {
        const resp = await fetch("/api/generate-3d", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: promptText,
            asset_type: currentTrellisTarget
          })
        });

        const data = await resp.json();

        if (data.status === "success" && data.glb_url) {
          if (statusTitle) statusTitle.textContent = "Adding it to the room";
          useGeneratedModel(data.glb_url, currentTrellisTarget, promptText);
          setTimeout(() => {
            if (statusBox) statusBox.classList.add('hidden');
            btnRun.disabled = false;
          }, 1500);
        } else {
          if (statusTitle) statusTitle.textContent = "No model was made";
          if (statusDesc) statusDesc.textContent = data.message || "The model server did not finish. Try again later.";
          setTimeout(() => {
            if (statusBox) statusBox.classList.add('hidden');
            btnRun.disabled = false;
          }, 3000);
        }
      } catch (err) {
        if (statusTitle) statusTitle.textContent = "The server did not answer";
        if (statusDesc) statusDesc.textContent = err.message;
        setTimeout(() => {
          if (statusBox) statusBox.classList.add('hidden');
          btnRun.disabled = false;
        }, 3000);
      }
    });
  }

  const dropzone = document.getElementById('glb-dropzone');
  const fileInput = document.getElementById('file-input-glb');
  document.getElementById('btn-browse-glb').addEventListener('click', () => fileInput.click());

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) handleGLBFile(file);
    });
  }

  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('dragover');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file && file.name.match(/\.(glb|gltf)$/i)) {
        handleGLBFile(file);
      }
    });
  }
}

// The user's own file becomes one item in the room, never a silent replacement
async function handleGLBFile(file) {
  if (file.size > 40e6) { showGlobalToast('File too big', 'Use a .glb under 40 MB.'); return; }
  try {
    const name = file.name.replace(/\.(glb|gltf)$/i, '').slice(0, 60);
    const asset = await Assets.add(await file.arrayBuffer(), [1.2, 1.6]);
    const it = findSpot({ id: newId(), t: 'file', asset, name, x: 0, z: 0, r: 0 });
    sceneState.items.push(it);
    itemsChanged();
    selectItem(it.id);
  } catch (err) {
    showGlobalToast('Could not read that file', 'It does not look like a valid .glb model.');
  }
}

// A generated model takes the place of every chair, table or chandelier
async function useGeneratedModel(url, kind, name) {
  const size = { table: [1.8, 0.78], chandelier: [2, 2.2], stage_decor: [3, 3.5] }[kind] || [0.5, 0.95];
  const bytes = await (await fetch(url)).arrayBuffer();
  const asset = await Assets.add(bytes, size);
  if (!isHall() || kind === 'stage_decor') sceneState.items.push(findSpot({ id: newId(), t: 'file', asset, name: name.slice(0, 60), x: 0, z: 0, r: 0 }));
  else sceneState.customModels[kind] = asset;
  refreshScene();
  showGlobalToast('Model added', name.slice(0, 80));
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  invalidate();
}

// Draw only when something changed; a still scene uses no battery
let _dirtyFrames = 3;
function invalidate() { _dirtyFrames = 2; }
let _lowDetail = false, _slowFrames = 0, _lastDraw = 0, _lastTick = 0;
const fullPixelRatio = () => Math.min(window.devicePixelRatio, 1.5);
function setDetail(low) {
  _lowDetail = low;
  _slowFrames = 0;
  renderer.setPixelRatio(fullPixelRatio() * (low ? 0.6 : 1));
}

function animate() {
  requestAnimationFrame(animate);
  if (controls.update()) _dirtyFrames = Math.max(_dirtyFrames, 1);
  const now = performance.now(), seconds = Math.min(0.1, (now - _lastTick) / 1000);
  _lastTick = now;
  Hooks.frame.forEach(fn => { if (fn(seconds)) _dirtyFrames = Math.max(_dirtyFrames, 1); });
  if (_dirtyFrames <= 0) {
    if (_lowDetail && now - _lastDraw > 180) { setDetail(false); invalidate(); }
    return;
  }
  _dirtyFrames--;
  // Drawing cost is mostly pixels. If a slow computer cannot keep up during a long
  // movement, draw fewer of them until the movement stops.
  const gap = now - _lastDraw;
  _slowFrames = gap > 33 && gap < 180 ? _slowFrames + 1 : 0;
  _lastDraw = now;
  if (!_lowDetail && _slowFrames > 3) setDetail(true);
  const home = Home.view(); // a whole home on screen, see home.js
  if (home) { renderer.render(home.scene, home.camera); return; }
  hideNearSide();
  renderer.render(scene, camera);
}

function init() {
  const container = document.getElementById('canvas-container');

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0d14);
  scene.fog = new THREE.FogExp2(0x0a0d14, 0.008);

  camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 250);
  camera.position.set(0, 2.2, sceneState.room.length * 0.46);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(fullPixelRatio());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.55;
  renderer.outputEncoding = THREE.sRGBEncoding;
  // The scene only changes when it is re-rendered from state, so shadows do too.
  renderer.shadowMap.autoUpdate = false;
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.minDistance = 1.0;
  controls.maxDistance = 150;
  controls.target.set(0, 1.5, 0);

  gltfLoader = new THREE.GLTFLoader();

  setupSceneLighting();
  setupLamps();
  scene.environment = buildEnvironment(renderer);
  loadItemDatabase();
  setupUIEventListeners();
  setupVariantPickerUI();
  setupRaycasterClickDetection();
  window.addEventListener('resize', onWindowResize);

  setupStudio();
  Hooks.setup.forEach(fn => fn());
  controls.addEventListener('end', changed);
  controls.addEventListener('change', invalidate); // zooming with the wheel fires no 'end' in time // remember where the camera was left
  startDesigns();

  animate();
}

window.addEventListener('DOMContentLoaded', init);
