// ============================================================================
// 🏛️ CONVERSATIONAL AI 3D SCENE STUDIO (MULTI-DOMAIN ARCHITECTURAL ENGINE)
// ============================================================================

let scene, camera, renderer, controls;
let active3DObjects = [];
let pointLights = [], spotLights = [], ambientLight, dirLight;
let ceilingGroup, wallsGroup, gridHelper, windowsGroup;
let gltfLoader;

// 🧠 Persistent Scene State (Modified dynamically per conversational prompt & Groq AI)
let sceneState = {
  archetype: "banquet_hall",
  room: {
    width: 30,
    length: 40,
    height: 8,
    floorStyle: "italian_white_marble"
  },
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

let pbrTextures = {};

// ============================================================================
// 🎨 PROCEDURAL PBR TEXTURES
// ============================================================================
function generateProceduralPBRTextures() {
  const normCanvas = document.createElement('canvas');
  normCanvas.width = 512; normCanvas.height = 512;
  const ctx = normCanvas.getContext('2d');
  ctx.fillStyle = 'rgb(128, 128, 255)'; ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgb(115, 115, 245)'; ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
  }
  const marbleNormTex = new THREE.CanvasTexture(normCanvas);
  marbleNormTex.wrapS = THREE.RepeatWrapping; marbleNormTex.wrapT = THREE.RepeatWrapping;
  marbleNormTex.repeat.set(16, 16);
  pbrTextures.marbleNormal = marbleNormTex;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256; roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#666'; rctx.fillRect(0, 0, 256, 256);
  rctx.fillStyle = '#888';
  for (let i = 0; i < 40; i++) {
    rctx.fillRect(0, Math.random() * 256, 256, 2 + Math.random() * 4);
  }
  const woodRoughTex = new THREE.CanvasTexture(roughCanvas);
  woodRoughTex.wrapS = THREE.RepeatWrapping; woodRoughTex.wrapT = THREE.RepeatWrapping;
  woodRoughTex.repeat.set(4, 4);
  pbrTextures.woodRoughness = woodRoughTex;
}

function setupSceneLighting() {
  ambientLight = new THREE.AmbientLight(0xffecd2, 0.7);
  scene.add(ambientLight);

  dirLight = new THREE.DirectionalLight(0xfff8ee, 1.2);
  dirLight.position.set(15, 30, 20);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 100;
  dirLight.shadow.camera.left = -25;
  dirLight.shadow.camera.right = 25;
  dirLight.shadow.camera.top = 25;
  dirLight.shadow.camera.bottom = -25;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);
}

// ============================================================================
// 🏗️ RENDER SCENE FROM SCENE STATE (MULTI-ARCHETYPE DISPATCHER)
// ============================================================================
function clearScene() {
  active3DObjects.forEach(obj => scene.remove(obj));
  active3DObjects = [];

  pointLights.forEach(l => scene.remove(l));
  pointLights = [];

  if (gridHelper) scene.remove(gridHelper);
  if (ceilingGroup) scene.remove(ceilingGroup);
  if (wallsGroup) scene.remove(wallsGroup);
  if (windowsGroup) scene.remove(windowsGroup);
}

function renderSceneFromState() {
  clearScene();

  if (sceneState.archetype === "modern_office") {
    renderModernOfficeDiorama();
  } else {
    renderBanquetHall();
  }
}

// ============================================================================
// 🏢 3D DIORAMA OF MODERN OPEN-PLAN OFFICE
// ============================================================================
function renderModernOfficeDiorama() {
  const width = 9.0;
  const length = 12.0;
  const height = 3.8;

  ceilingGroup = new THREE.Group();
  wallsGroup = new THREE.Group();
  windowsGroup = new THREE.Group();
  scene.add(ceilingGroup);
  scene.add(wallsGroup);
  scene.add(windowsGroup);

  // 1. Polished Wood Floor Planks
  const floorMat = new THREE.MeshStandardMaterial({
    color: sceneState.room.floorStyle === 'dark_marble' ? 0x141822 : (sceneState.room.floorStyle === 'white_marble' ? 0xf0efe8 : 0x8a6240),
    roughness: 0.28,
    metalness: 0.12,
    normalMap: pbrTextures.woodRoughness,
    roughnessMap: pbrTextures.woodRoughness
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, length), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  active3DObjects.push(floor);

  // Baseboard Trim
  const baseboardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const bLineB = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, 0.05), baseboardMat);
  bLineB.position.set(0, 0.05, -length / 2 + 0.025);
  scene.add(bLineB);
  active3DObjects.push(bLineB);

  const bLineL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, length), baseboardMat);
  bLineL.position.set(-width / 2 + 0.025, 0.05, 0);
  scene.add(bLineL);
  active3DObjects.push(bLineL);

  // 2. Grey Concrete Cutaway Walls
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x828894,
    roughness: 0.88,
    metalness: 0.08
  });

  // Back Wall
  const bWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.2), concreteMat);
  bWall.position.set(0, height / 2, -length / 2 - 0.1);
  bWall.receiveShadow = true;
  wallsGroup.add(bWall);

  // Left Wall
  const lWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, height, length), concreteMat);
  lWall.position.set(-width / 2 - 0.1, height / 2, 0);
  lWall.receiveShadow = true;
  wallsGroup.add(lWall);

  // Right Wall with Large Architectural Windows
  const rWallFrameMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.2 });
  const glassWinMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.95, roughness: 0.05, ior: 1.52, transparent: true });

  [-2.8, 2.8].forEach(wz => {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.2, 4.0), rWallFrameMat);
    winFrame.position.set(width / 2 + 0.04, 1.7, wz);
    windowsGroup.add(winFrame);

    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.02, 3.1, 3.9), glassWinMat);
    winGlass.position.set(width / 2 + 0.04, 1.7, wz);
    windowsGroup.add(winGlass);

    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 4.0), new THREE.MeshBasicMaterial({ color: 0x93c5fd }));
    skyPlane.position.set(width / 2 + 0.6, 2.0, wz);
    skyPlane.rotation.y = -Math.PI / 2;
    windowsGroup.add(skyPlane);
  });

  // 3. Workstation Desks (140x70x75 cm) & Ergonomic Chairs (60x60x110 cm)
  const pod1 = buildWorkstationPod(-2.0, 1.2);
  scene.add(pod1);
  active3DObjects.push(pod1);

  const pod2 = buildWindowWorkstationPod(2.6, 1.2);
  scene.add(pod2);
  active3DObjects.push(pod2);

  // 4. Glass Partition Wall (300x2x250 cm)
  const partition = buildGlassPartitionWall(-1.0, -1.2, 0);
  scene.add(partition);
  active3DObjects.push(partition);

  // 5. Indoor Fountain (100x100x180 cm) in Corner
  const fountain = buildIndoorCornerFountain(-width / 2 + 1.2, -length / 2 + 1.2);
  scene.add(fountain);
  active3DObjects.push(fountain);

  // 6. Portable AC Unit (35x35x75 cm)
  const acUnit = buildPortableACUnit(0.6, -1.35, 0);
  scene.add(acUnit);
  active3DObjects.push(acUnit);

  // 7. Round Meeting Table (120 dia x 75 cm) with 4 Chairs (55x55x90 cm)
  const meetingZone = buildRoundMeetingZone(2.4, -3.0);
  scene.add(meetingZone);
  active3DObjects.push(meetingZone);

  // 8. Potted Plants
  const plant1 = buildPottedPlant(-width / 2 + 0.8, 4.5, "monstera");
  scene.add(plant1);
  active3DObjects.push(plant1);

  const plant2 = buildPottedPlant(-0.2, -1.2, "fig");
  scene.add(plant2);
  active3DObjects.push(plant2);

  const plant3 = buildPottedPlant(width / 2 - 0.8, -length / 2 + 1.0, "snake");
  scene.add(plant3);
  active3DObjects.push(plant3);

  // 9. Pendant Lights
  const pendant1 = buildLinearPendantLight(-2.0, 2.9, 1.2);
  ceilingGroup.add(pendant1);

  const pendant2 = buildLinearPendantLight(2.6, 2.9, 1.2);
  ceilingGroup.add(pendant2);

  const ringPendant = buildHaloRingPendant(2.4, 2.7, -3.0);
  ceilingGroup.add(ringPendant);

  // Spotlights
  const deskSpot = new THREE.SpotLight(0xfff8ee, 1.8, 12, Math.PI / 4, 0.4);
  deskSpot.position.set(-2.0, 3.6, 1.2);
  deskSpot.target.position.set(-2.0, 0, 1.2);
  scene.add(deskSpot);
  scene.add(deskSpot.target);
  pointLights.push(deskSpot);

  const fountainSpot = new THREE.SpotLight(0x38bdf8, 2.2, 8, Math.PI / 3, 0.5);
  fountainSpot.position.set(-width / 2 + 1.2, 3.5, -length / 2 + 1.2);
  fountainSpot.target.position.set(-width / 2 + 1.2, 0.5, -length / 2 + 1.2);
  scene.add(fountainSpot);
  scene.add(fountainSpot.target);
  pointLights.push(fountainSpot);

  // Floor Edge Line
  const edgeLine = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(width, 0.05, length)),
    new THREE.LineBasicMaterial({ color: 0x64748b })
  );
  edgeLine.position.y = -0.025;
  scene.add(edgeLine);
  active3DObjects.push(edgeLine);

  document.getElementById('json-editor-area').value = JSON.stringify(sceneState, null, 2);
}

// ============================================================================
// 💻 OFFICE COMPONENT BUILDERS (SCALED CM)
// ============================================================================
function buildWorkstationPod(centerX, centerZ) {
  const group = new THREE.Group();
  group.position.set(centerX, 0, centerZ);

  group.add(buildSingleWorkstationDesk(-0.72, -0.36, 0));
  group.add(buildErgonomicOfficeChair(-0.72, -1.0, 0));

  group.add(buildSingleWorkstationDesk(0.72, -0.36, 0));
  group.add(buildErgonomicOfficeChair(0.72, -1.0, 0));

  group.add(buildSingleWorkstationDesk(-0.72, 0.36, Math.PI));
  group.add(buildErgonomicOfficeChair(-0.72, 1.0, Math.PI));

  group.add(buildSingleWorkstationDesk(0.72, 0.36, Math.PI));
  group.add(buildErgonomicOfficeChair(0.72, 1.0, Math.PI));

  const screenMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.45, 0.04), screenMat);
  screen.position.set(0, 0.75 + 0.225, 0);
  group.add(screen);

  return group;
}

function buildWindowWorkstationPod(centerX, centerZ) {
  const group = new THREE.Group();
  group.position.set(centerX, 0, centerZ);

  group.add(buildSingleWorkstationDesk(0, -0.72, Math.PI / 2));
  group.add(buildErgonomicOfficeChair(-0.65, -0.72, Math.PI / 2));

  group.add(buildSingleWorkstationDesk(0, 0.72, Math.PI / 2));
  group.add(buildErgonomicOfficeChair(-0.65, 0.72, Math.PI / 2));

  return group;
}

function buildSingleWorkstationDesk(x, z, rotY) {
  const desk = new THREE.Group();
  desk.position.set(x, 0, z);
  desk.rotation.y = rotY;

  const topMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.05 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.7), topMat);
  top.position.y = 0.73;
  top.castShadow = true;
  desk.add(top);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  [[-0.65, -0.3], [0.65, -0.3], [-0.65, 0.3], [0.65, 0.3]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.71, 0.04), legMat);
    leg.position.set(lx, 0.355, lz);
    leg.castShadow = true;
    desk.add(leg);
  });

  const monitorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.2 });
  const screenMat1 = new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x38bdf8, emissiveIntensity: 0.75 });
  const screenMat2 = new THREE.MeshStandardMaterial({ color: 0x4f46e5, emissive: 0x818cf8, emissiveIntensity: 0.75 });

  const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.02), monitorMat);
  m1.position.set(-0.28, 0.75 + 0.24, -0.15);
  m1.rotation.y = 0.18;
  desk.add(m1);

  const scr1 = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.31), screenMat1);
  scr1.position.set(-0.28, 0.75 + 0.24, -0.138);
  scr1.rotation.y = 0.18;
  desk.add(scr1);

  const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.02), monitorMat);
  m2.position.set(0.28, 0.75 + 0.24, -0.15);
  m2.rotation.y = -0.18;
  desk.add(m2);

  const scr2 = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.31), screenMat2);
  scr2.position.set(0.28, 0.75 + 0.24, -0.138);
  scr2.rotation.y = -0.18;
  desk.add(scr2);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 12), legMat);
  stand.position.set(0, 0.75 + 0.175, -0.2);
  desk.add(stand);

  const kbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.012, 0.14), kbMat);
  keyboard.position.set(-0.08, 0.758, 0.12);
  desk.add(keyboard);

  const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.015, 0.1), kbMat);
  mouse.position.set(0.22, 0.758, 0.12);
  desk.add(mouse);

  return desk;
}

function buildErgonomicOfficeChair(x, z, rotY) {
  if (sceneState.customModels && sceneState.customModels.chair) {
    const custom = sceneState.customModels.chair.clone();
    custom.position.set(x, 0, z);
    custom.rotation.y = rotY;
    return custom;
  }

  const chair = new THREE.Group();
  chair.position.set(x, 0, z);
  chair.rotation.y = rotY;

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.12 });
  const meshMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 });

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.28, 8), chromeMat);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = angle;
    spoke.position.set(Math.cos(angle) * 0.14, 0.06, Math.sin(angle) * 0.14);
    chair.add(spoke);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), meshMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(Math.cos(angle) * 0.28, 0.03, Math.sin(angle) * 0.28);
    chair.add(wheel);
  }

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.38, 16), chromeMat);
  column.position.y = 0.25;
  chair.add(column);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.48), meshMat);
  seat.position.set(0, 0.45, 0.02);
  seat.castShadow = true;
  chair.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.55, 0.04), meshMat);
  back.position.set(0, 0.75, -0.22);
  back.rotation.x = -0.08;
  back.castShadow = true;
  chair.add(back);

  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.05), accentMat);
  headrest.position.set(0, 1.05, -0.26);
  headrest.rotation.x = -0.12;
  chair.add(headrest);

  [-0.26, 0.26].forEach(ax => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8), chromeMat);
    post.position.set(ax, 0.55, 0.02);
    chair.add(post);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.24), meshMat);
    pad.position.set(ax, 0.67, 0.02);
    chair.add(pad);
  });

  return chair;
}

function buildGlassPartitionWall(x, z, rotY) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.9, roughness: 0.15 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transmission: 0.92, transparent: true, roughness: 0.04, ior: 1.52 });
  const frostedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, opacity: 0.5, transparent: true, roughness: 0.3 });

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.06, 0.06), frameMat);
  topRail.position.set(0, 2.47, 0);
  group.add(topRail);

  const btmRail = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.06, 0.06), frameMat);
  btmRail.position.set(0, 0.03, 0);
  group.add(btmRail);

  const lPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.06), frameMat);
  lPost.position.set(-1.47, 1.25, 0);
  group.add(lPost);

  const rPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.06), frameMat);
  rPost.position.set(1.47, 1.25, 0);
  group.add(rPost);

  const glassL = new THREE.Mesh(new THREE.BoxGeometry(1.44, 2.38, 0.02), glassMat);
  glassL.position.set(-0.73, 1.25, 0);
  group.add(glassL);

  const glassR = new THREE.Mesh(new THREE.BoxGeometry(1.44, 2.38, 0.02), glassMat);
  glassR.position.set(0.73, 1.25, 0);
  group.add(glassR);

  for (let s = 0; s < 3; s++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.08), frostedMat);
    stripe.position.set(0, 1.1 + s * 0.2, 0.012);
    group.add(stripe);
  }

  return group;
}

function buildIndoorCornerFountain(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.1 });
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7, transmission: 0.85, transparent: true, roughness: 0.05, ior: 1.33 });

  const basinRim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 1.0), slateMat);
  basinRim.position.y = 0.175;
  basinRim.castShadow = true;
  group.add(basinRim);

  const waterPool = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), waterMat);
  waterPool.rotation.x = -Math.PI / 2;
  waterPool.position.y = 0.32;
  group.add(waterPool);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 0.25), slateMat);
  pillar.position.set(0, 0.35 + 0.75, -0.2);
  pillar.castShadow = true;
  group.add(pillar);

  for (let t = 0; t < 3; t++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.55 - t * 0.08, 0.04, 0.2), slateMat);
    shelf.position.set(0, 0.75 + t * 0.35, -0.08);
    group.add(shelf);
  }

  const fLight = new THREE.PointLight(0x38bdf8, 1.6, 6);
  fLight.position.set(0, 1.0, 0.1);
  group.add(fLight);
  pointLights.push(fLight);

  return group;
}

function buildPortableACUnit(x, z, rotY) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.05 });
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.6 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.70, 0.35), bodyMat);
  body.position.y = 0.38;
  body.castShadow = true;
  group.add(body);

  for (let l = 0; l < 8; l++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.02), ventMat);
    louver.position.set(0, 0.25 + l * 0.04, 0.176);
    group.add(louver);
  }

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.12), screenMat);
  panel.position.set(0, 0.732, -0.05);
  panel.rotation.x = -0.2;
  group.add(panel);

  [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10), ventMat);
    wheel.position.set(wx, 0.02, wz);
    group.add(wheel);
  });

  return group;
}

function buildRoundMeetingZone(centerX, centerZ) {
  const group = new THREE.Group();
  group.position.set(centerX, 0, centerZ);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3d271d, roughness: 0.3, metalness: 0.1, normalMap: pbrTextures.woodRoughness });
  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.9, roughness: 0.2 });

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 32), woodMat);
  tableTop.position.y = 0.73;
  tableTop.castShadow = true;
  group.add(tableTop);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 0.71, 24), pedestalMat);
  pedestal.position.y = 0.355;
  group.add(pedestal);

  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 32), pedestalMat);
  baseDisc.position.y = 0.01;
  group.add(baseDisc);

  const chairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const chairLegMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.18 });

  for (let c = 0; c < 4; c++) {
    const angle = (c / 4) * Math.PI * 2;
    const cDist = 0.95;
    const cx = Math.cos(angle) * cDist;
    const cz = Math.sin(angle) * cDist;

    const mChair = new THREE.Group();
    mChair.position.set(cx, 0, cz);
    mChair.rotation.y = -angle - Math.PI / 2;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), chairMat);
    seat.position.y = 0.45;
    seat.castShadow = true;
    mChair.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.04), chairMat);
    back.position.set(0, 0.68, -0.2);
    back.rotation.x = -0.1;
    mChair.add(back);

    [[-0.18, -0.18, -0.12], [0.18, -0.18, 0.12], [-0.18, 0.18, -0.12], [0.18, 0.18, 0.12]].forEach(([lx, lz, tilt]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.45, 8), chairLegMat);
      leg.position.set(lx, 0.225, lz);
      leg.rotation.z = tilt;
      mChair.add(leg);
    });

    group.add(mChair);
  }

  return group;
}

function buildPottedPlant(x, z, type) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const potMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.48, 16), potMat);
  pot.position.y = 0.24;
  pot.castShadow = true;
  group.add(pot);

  const leafCount = type === "monstera" ? 8 : 12;
  for (let l = 0; l < leafCount; l++) {
    const lAngle = (l / leafCount) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.38), leafMat);
    leaf.position.set(Math.cos(lAngle) * 0.12, 0.55 + (l % 4) * 0.12, Math.sin(lAngle) * 0.12);
    leaf.rotation.y = lAngle;
    leaf.rotation.x = 0.45;
    leaf.castShadow = true;
    group.add(leaf);
  }

  return group;
}

function buildLinearPendantLight(x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const fixtureMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.9, roughness: 0.15 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8ee, emissiveIntensity: 1.4 });

  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 0.06), fixtureMat);
  group.add(bar);

  const led = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.04), ledMat);
  led.position.y = -0.026;
  led.rotation.x = Math.PI / 2;
  group.add(led);

  [-1.2, 1.2].forEach(wx => {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.9, 6), fixtureMat);
    wire.position.set(wx, 0.45, 0);
    group.add(wire);
  });

  return group;
}

function buildHaloRingPendant(x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const ringMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.95, roughness: 0.15 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.025, 16, 32), ringMat);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  const pLight = new THREE.PointLight(0xffecd2, 1.6, 8);
  pLight.position.y = -0.2;
  group.add(pLight);
  pointLights.push(pLight);

  return group;
}

// ============================================================================
// 🎨 ELASTIC DECOR CATALOG LOOKUP HELPERS
// ============================================================================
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

function getLightingTierInfo(typeId) {
  const defaultList = [
    { id: "palace_chandeliers", name: "Grand Palace Crystal Chandelier Symphony", price_usd: 2800.0 },
    { id: "dmx_moving_beams", name: "Intelligent DMX Moving Stage Beams & LED", price_usd: 1600.0 },
    { id: "golden_pinspots", name: "Warm Golden Banquet Pinspots", price_usd: 850.0 },
    { id: "ambient_led", name: "Ambient Architectural Perimeter LED", price_usd: 400.0 }
  ];
  const catalog = (itemCatalogDB && itemCatalogDB.elastic_decor_catalog && itemCatalogDB.elastic_decor_catalog.venue_lighting_tiers) || defaultList;
  return catalog.find(l => l.id === typeId) || catalog[0];
}

// ============================================================================
// 🏛️ BANQUET HALL COMPONENT BUILDERS
// ============================================================================
function renderBanquetHall() {
  const { width, length, height, floorStyle } = sceneState.room;
  ceilingGroup = new THREE.Group();
  wallsGroup = new THREE.Group();
  windowsGroup = new THREE.Group();
  scene.add(ceilingGroup);
  scene.add(wallsGroup);
  scene.add(windowsGroup);

  const floorInfo = getFlooringMaterialInfo(floorStyle);
  const floorMat = new THREE.MeshStandardMaterial({
    color: floorInfo.color_hex,
    roughness: floorInfo.roughness,
    metalness: floorInfo.metalness,
    normalMap: pbrTextures.marbleNormal,
    roughnessMap: pbrTextures.woodRoughness
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, length), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  active3DObjects.push(floor);
  vpTagObject(floor, 'venue_flooring', 'flooring', {});

  const goldBorderMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.88, roughness: 0.18 });
  const fBorder = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.8, length - 0.8), new THREE.MeshBasicMaterial({ color: 0xd4af37, wireframe: true }));
  fBorder.rotation.x = -Math.PI / 2;
  fBorder.position.y = 0.002;
  scene.add(fBorder);
  active3DObjects.push(fBorder);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf0efe8, roughness: 0.65 });
  const bWall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMat);
  bWall.position.set(0, height / 2, -length / 2);
  wallsGroup.add(bWall);

  const fWall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMat);
  fWall.position.set(0, height / 2, length / 2);
  fWall.rotation.y = Math.PI;
  wallsGroup.add(fWall);

  const lWall = new THREE.Mesh(new THREE.PlaneGeometry(length, height), wallMat);
  lWall.position.set(-width / 2, height / 2, 0);
  lWall.rotation.y = Math.PI / 2;
  wallsGroup.add(lWall);

  const rWall = new THREE.Mesh(new THREE.PlaneGeometry(length, height), wallMat);
  rWall.position.set(width / 2, height / 2, 0);
  rWall.rotation.y = -Math.PI / 2;
  wallsGroup.add(rWall);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, length), new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.8 }));
  ceiling.position.set(0, height, 0);
  ceiling.rotation.x = Math.PI / 2;
  ceilingGroup.add(ceiling);

  const winCount = sceneState.windows.count || 14;
  const sideCount = Math.floor(winCount / 2);
  const zStep = (length * 0.8) / Math.max(1, sideCount - 1);

  for (let i = 0; i < sideCount; i++) {
    const zPos = -length * 0.4 + i * zStep;
    windowsGroup.add(createArchedGardenWindow(-width / 2 + 0.05, zPos, Math.PI / 2, sceneState.windows.height));
    windowsGroup.add(createArchedGardenWindow(width / 2 - 0.05, zPos, -Math.PI / 2, sceneState.windows.height));
  }

  ensureSpatialCoordinates(false);

  // Walkway rendered from explicit position
  const ww = sceneState.walkway;
  const wwPos = ww.position || { x: 0, y: 0.02, z: 2.0 };
  const wwMat = new THREE.MeshStandardMaterial({
    color: ww.style === 'red_carpet' ? 0x991b1b : (ww.style === 'wood_runner' ? 0x3e2723 : 0x09090b),
    roughness: ww.style === 'red_carpet' ? 0.85 : 0.15,
    metalness: ww.style === 'black_marble_gold_inlay' ? 0.3 : 0.05
  });
  const walkway = new THREE.Mesh(new THREE.PlaneGeometry(ww.width, length * 0.8), wwMat);
  walkway.rotation.x = -Math.PI / 2;
  walkway.position.set(wwPos.x, wwPos.y, wwPos.z);
  walkway.receiveShadow = true;
  vpTagObject(walkway, 'aisle_walkway', 'walkway', {});
  scene.add(walkway);
  active3DObjects.push(walkway);

  // Gold Trim on Walkway
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.95, roughness: 0.1 });
  [-ww.width / 2, ww.width / 2].forEach(tx => {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, length * 0.8), trimMat);
    trim.position.set(wwPos.x + tx, wwPos.y + 0.01, wwPos.z);
    scene.add(trim);
    active3DObjects.push(trim);
  });

  // Stage rendered from explicit stage.position
  const stg = sceneState.stage;
  const stgPos = stg.position || { x: 0, y: 0.3, z: -length / 2 + stg.depth / 2 + 0.5 };
  if (!stg.position) stg.position = stgPos;
  const stageGroup = createCustomStage(stg, height);
  scene.add(stageGroup);
  active3DObjects.push(stageGroup);

  // Chandeliers rendered from explicit chandeliers.positions
  const ch = sceneState.chandeliers;
  sceneState.chandeliers.positions.forEach(cp => {
    const chandelierObj = buildCustomChandelier(cp.x, cp.y, cp.z, ch.style);
    ceilingGroup.add(chandelierObj);
  });

  // Tables rendered from explicit tables.positions
  sceneState.tables.positions.forEach(tp => {
    const tableUnit = buildCustomTableUnit(tp.x, tp.z, sceneState.chairs.countPerTable);
    scene.add(tableUnit);
    active3DObjects.push(tableUnit);
  });

  // Render Buffet Table if requested
  if (sceneState.buffetTable && sceneState.buffetTable.hasBuffet) {
    const buffetObj = buildBuffetTable(sceneState.buffetTable);
    vpTagObject(buffetObj, 'buffet_station', 'buffet', {});
    scene.add(buffetObj);
    active3DObjects.push(buffetObj);
  }

  gridHelper = new THREE.GridHelper(Math.max(width, length) * 1.1, 40, 0xd4af37, 0x2e3440);
  gridHelper.position.y = 0.01;
  scene.add(gridHelper);

  // Sync Live Scene Graph JSON schema with all colors and coordinates!
  const jsonArea = document.getElementById('json-editor-area');
  if (jsonArea) jsonArea.value = JSON.stringify(sceneState, null, 2);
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
    const chCount = sceneState.chandeliers.count || 5;
    const chZStep = (length * 0.76) / Math.max(1, chCount - 1);
    for (let i = 0; i < chCount; i++) {
      const chZ = -length * 0.38 + i * chZStep;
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

  // Special handling for discrete small table counts (Guaranteed Non-Colliding)
  if (count === 1) {
    return [[0, 1.0]];
  }
  if (count === 2) {
    // 1 Table on Left Wing, 1 Table on Right Wing
    const leftX = -walkwayWidth / 2 - 5.5; // -7.5m
    const rightX = walkwayWidth / 2 + 5.5; // +7.5m
    return [[leftX, 1.0], [rightX, 1.0]];
  }
  if (count === 4) {
    const leftX = -walkwayWidth / 2 - 5.5;
    const rightX = walkwayWidth / 2 + 5.5;
    return [
      [leftX, -6.0], [leftX, 6.0],
      [rightX, -6.0], [rightX, 6.0]
    ];
  }
  if (count === 6) {
    // 3 Tables on Left Wing, 3 Tables on Right Wing (11m center spacing -> ZERO collision)
    const leftX = -walkwayWidth / 2 - 5.5; // -7.5m
    const rightX = walkwayWidth / 2 + 5.5; // +7.5m
    return [
      [leftX, -10.0], [leftX, 1.0], [leftX, 12.0],
      [rightX, -10.0], [rightX, 1.0], [rightX, 12.0]
    ];
  }
  if (count === 8) {
    const leftX = -walkwayWidth / 2 - 5.5;
    const rightX = walkwayWidth / 2 + 5.5;
    return [
      [leftX, -11.0], [leftX, -3.5], [leftX, 4.0], [leftX, 11.5],
      [rightX, -11.0], [rightX, -3.5], [rightX, 4.0], [rightX, 11.5]
    ];
  }
  if (count === 30) {
    // 30 small banquet tables: 15 on Left Wing (3 cols x 5 rows), 15 on Right Wing (3 cols x 5 rows)
    // Center Z range: -10.5m to +13.5m (stage is at z <= -14.5m -> ZERO COLLISION WITH PLATFORM!)
    const leftCols = [-walkwayWidth / 2 - 2.2, -walkwayWidth / 2 - 5.7, -walkwayWidth / 2 - 9.2];
    const rightCols = [walkwayWidth / 2 + 2.2, walkwayWidth / 2 + 5.7, walkwayWidth / 2 + 9.2];
    const rows = 5;
    const zSpan = maxZ - minZ;
    const zStep = zSpan / (rows - 1);

    for (let r = 0; r < rows; r++) {
      const z = minZ + r * zStep;
      leftCols.forEach(x => coords.push([parseFloat(x.toFixed(2)), parseFloat(z.toFixed(2))]));
    }
    for (let r = 0; r < rows; r++) {
      const z = minZ + r * zStep;
      rightCols.forEach(x => coords.push([parseFloat(x.toFixed(2)), parseFloat(z.toFixed(2))]));
    }
    return coords.slice(0, count);
  }

  // Default: dual_wing
  const perWing = Math.ceil(count / 2);
  const colsPerWing = perWing > 10 ? 3 : 2;
  const rowsPerWing = Math.max(1, Math.ceil(perWing / colsPerWing));
  const zStep = rowsPerWing > 1 ? (maxZ - minZ) / (rowsPerWing - 1) : 0;

  const leftCols = colsPerWing === 3 
    ? [-walkwayWidth / 2 - 2.2, -walkwayWidth / 2 - 5.7, -walkwayWidth / 2 - 9.2]
    : [-walkwayWidth / 2 - 2.6, -walkwayWidth / 2 - 6.8];
  const rightCols = colsPerWing === 3 
    ? [walkwayWidth / 2 + 2.2, walkwayWidth / 2 + 5.7, walkwayWidth / 2 + 9.2]
    : [walkwayWidth / 2 + 2.6, walkwayWidth / 2 + 6.8];

  for (let r = 0; r < rowsPerWing; r++) {
    const z = minZ + r * zStep;
    leftCols.forEach(x => {
      if (coords.length < perWing) coords.push([parseFloat(x.toFixed(2)), parseFloat(z.toFixed(2))]);
    });
  }
  for (let r = 0; r < rowsPerWing; r++) {
    const z = minZ + r * zStep;
    rightCols.forEach(x => {
      if (coords.length < count) coords.push([parseFloat(x.toFixed(2)), parseFloat(z.toFixed(2))]);
    });
  }

  return coords.slice(0, count);
}

function createArchedGardenWindow(x, z, rotY, height) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.92, roughness: 0.18 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.9, opacity: 1, transparent: true, roughness: 0.05, ior: 1.5 });

  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, height * 0.8, 2.2), frameMat);
  winFrame.position.y = height * 0.45;
  group.add(winFrame);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.04, height * 0.76, 2.1), glassMat);
  glass.position.y = height * 0.45;
  group.add(glass);

  return group;
}

function createCustomStage(stg, roomHeight) {
  const group = new THREE.Group();
  const width = stg.width || 12.0;
  const depth = stg.depth || 6.0;
  const height = stg.height || 0.65;
  const shape = stg.shape || "curved_front";
  const floorColor = stg.floorColor || 0x1c1917;

  const zPos = (stg.position && typeof stg.position.z === 'number') ? stg.position.z : -17.0;
  group.position.set((stg.position && typeof stg.position.x === 'number') ? stg.position.x : 0, 0, zPos);

  // 1. Stage Platform Riser with Shape & Materials
  const stageBaseGroup = new THREE.Group();
  const stageFloorMat = new THREE.MeshStandardMaterial({
    color: floorColor,
    roughness: 0.22,
    metalness: 0.15
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.92,
    roughness: 0.15
  });

  if (shape === "curved_front") {
    // Rectangular base + curved front apron
    const mainBox = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth * 0.75), stageFloorMat);
    mainBox.position.set(0, height / 2, -depth * 0.125);
    mainBox.receiveShadow = true;
    mainBox.castShadow = true;
    stageBaseGroup.add(mainBox);

    const apron = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.5, width * 0.5, height, 32, 1, false, 0, Math.PI), stageFloorMat);
    apron.position.set(0, height / 2, depth * 0.25);
    apron.rotation.y = Math.PI;
    apron.scale.set(1, 1, 0.45);
    apron.receiveShadow = true;
    stageBaseGroup.add(apron);
  } else if (shape === "tiered_oval") {
    const oval = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.5, width * 0.52, height, 36), stageFloorMat);
    oval.position.set(0, height / 2, 0);
    oval.scale.set(1, 1, depth / width);
    oval.receiveShadow = true;
    stageBaseGroup.add(oval);
  } else {
    // Rectangular base
    const riser = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), stageFloorMat);
    riser.position.y = height / 2;
    riser.receiveShadow = true;
    riser.castShadow = true;
    stageBaseGroup.add(riser);
  }

  // Gold Trim Nosing along perimeter
  const nosing = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.04, depth + 0.1), goldTrimMat);
  nosing.position.y = height + 0.02;
  stageBaseGroup.add(nosing);

  // Front Entrance Steps (2 steps)
  const stepCount = (stg.steps && stg.steps.count) || 2;
  const stepW = (stg.steps && stg.steps.width) || (width * 0.5);
  for (let s = 1; s <= stepCount; s++) {
    const sH = (height / (stepCount + 1)) * s;
    const sDepth = 0.55;
    const step = new THREE.Mesh(new THREE.BoxGeometry(stepW + (stepCount - s) * 0.4, sH, sDepth), stageFloorMat);
    step.position.set(0, sH / 2, depth / 2 + (stepCount - s + 1) * sDepth - 0.2);
    step.receiveShadow = true;
    stageBaseGroup.add(step);

    const stepNose = new THREE.Mesh(new THREE.BoxGeometry(stepW + (stepCount - s) * 0.4 + 0.04, 0.025, 0.04), goldTrimMat);
    stepNose.position.set(0, sH + 0.012, step.position.z + sDepth / 2);
    stageBaseGroup.add(stepNose);
  }

  // Plush Stage Runner / Velvet Carpet on Platform
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x8b1526, roughness: 0.82 });
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.7, depth * 0.75), carpetMat);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, height + 0.005, 0);
  runner.receiveShadow = true;
  stageBaseGroup.add(runner);

  vpTagObject(stageBaseGroup, 'stage_platform', 'stage', {});
  group.add(stageBaseGroup);

  // 2. Royal Wedding Sofa / Mandap Thrones
  const sofaConfig = stg.sofa || { count: 1, style: "royal_maharaja" };
  const sofaObj = buildRoyalWeddingSofa(sofaConfig, height);
  vpTagObject(sofaObj, 'stage_maharaja_sofa', 'stage_sofa', {});
  group.add(sofaObj);

  // 3. Stage Curtains & Backdrop
  const curtainConfig = stg.curtains || { color: stg.curtainColor || 0x721121, length: 6.5, style: "swag_valance" };
  const curtainObj = buildStageCurtains(curtainConfig, width, height, roomHeight);
  vpTagObject(curtainObj, 'stage_curtains', 'stage_curtains', {});
  group.add(curtainObj);

  // 4. Floral Arch & Floral Installations
  const floralConfig = stg.floralDecor || { hasFloralArches: true, archType: "double_corinthian_arch", flowerType: "white_roses_hydrangea" };
  if (floralConfig.hasFloralArches !== false) {
    const floralObj = buildFloralArchInstallation(floralConfig, width, height);
    vpTagObject(floralObj, 'stage_floral_decor', 'floral_arch', {});
    group.add(floralObj);
  }

  // 5. Stage Spotlights
  const spotLight1 = new THREE.SpotLight(0xfff5ea, 2.2, 14, Math.PI / 3.5, 0.4);
  spotLight1.position.set(-2.5, roomHeight * 0.85, 4.0);
  spotLight1.target.position.set(0, height + 1.0, 0);
  group.add(spotLight1);
  group.add(spotLight1.target);
  pointLights.push(spotLight1);

  const spotLight2 = new THREE.SpotLight(0xffecd2, 2.2, 14, Math.PI / 3.5, 0.4);
  spotLight2.position.set(2.5, roomHeight * 0.85, 4.0);
  spotLight2.target.position.set(0, height + 1.0, 0);
  group.add(spotLight2);
  group.add(spotLight2.target);
  pointLights.push(spotLight2);

  return group;
}

function buildRoyalWeddingSofa(sofaConfig, stageHeight) {
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(0, stageHeight, -0.2); // Centered on stage

  const count = sofaConfig.count || 1;
  const fabricColor = sofaConfig.fabricColor || 0xfdfbf7; // Ivory Silk
  const frameColor = sofaConfig.frameColor || 0xd4af37;   // Carved Gold

  const fabricMat = new THREE.MeshStandardMaterial({ color: fabricColor, roughness: 0.68 });
  const goldFrameMat = new THREE.MeshStandardMaterial({ color: frameColor, metalness: 0.92, roughness: 0.15 });

  // Helper to build a single royal sofa unit (width, isCentral)
  function createSofaUnit(w, d, h, isCentral = true) {
    const unit = new THREE.Group();

    // 1. Plinth / Carved Gold Base
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), goldFrameMat);
    base.position.y = 0.22;
    base.castShadow = true;
    unit.add(base);

    // 4 Fluted Gold Cabriole Legs
    [[-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [-w / 2 + 0.12, d / 2 - 0.12], [w / 2 - 0.12, d / 2 - 0.12]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.025, 0.22, 12), goldFrameMat);
      leg.position.set(lx, 0.11, lz);
      leg.castShadow = true;
      unit.add(leg);
    });

    // 2. Thick Tufted Seat Cushion
    const seat = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.18, d - 0.06), fabricMat);
    seat.position.y = 0.37;
    seat.castShadow = true;
    unit.add(seat);

    // 3. High-Back Arch with Carved Gold Filigree Crest
    const backH = isCentral ? 1.25 : 1.05;
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, backH, 0.14), fabricMat);
    backrest.position.set(0, 0.46 + backH / 2, -d / 2 + 0.08);
    backrest.castShadow = true;
    unit.add(backrest);

    // Tufted buttons on backrest (procedural gold dots)
    const btnRows = isCentral ? 3 : 2;
    const btnCols = Math.max(2, Math.floor(w / 0.4));
    for (let r = 0; r < btnRows; r++) {
      for (let c = 0; c < btnCols; c++) {
        const bx = -w / 2 + 0.25 + c * ((w - 0.5) / Math.max(1, btnCols - 1));
        const by = 0.55 + r * 0.28;
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), goldFrameMat);
        btn.position.set(bx, by, -d / 2 + 0.16);
        unit.add(btn);
      }
    }

    // Carved Gold Crest / Crown on Top of Backrest
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, w + 0.08, 16), goldFrameMat);
    crest.rotation.z = Math.PI / 2;
    crest.position.set(0, 0.46 + backH + 0.04, -d / 2 + 0.08);
    unit.add(crest);

    // Crown Medallion in Center
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.32, 16), goldFrameMat);
    crown.position.set(0, 0.46 + backH + 0.2, -d / 2 + 0.08);
    unit.add(crown);

    // 4. Scrolled Armrests on Left & Right
    [-w / 2 + 0.06, w / 2 - 0.06].forEach((ax, idx) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, d - 0.1, 16), goldFrameMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(ax, 0.58, 0);
      unit.add(arm);

      const armPad = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, d - 0.16, 16), fabricMat);
      armPad.rotation.x = Math.PI / 2;
      armPad.position.set(ax, 0.61, 0);
      unit.add(armPad);
    });

    // 5. Cylindrical Bolster Cushions (Pillows)
    const bolsterMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.4 });
    [-w / 2 + 0.24, w / 2 - 0.24].forEach(bx => {
      const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.36, 16), bolsterMat);
      bolster.rotation.x = Math.PI / 2;
      bolster.position.set(bx, 0.52, -0.04);
      unit.add(bolster);
    });

    return unit;
  }

  // Central Grand Loveseat (width = 2.4m)
  const centralSofa = createSofaUnit(2.4, 0.85, 1.4, true);
  sofaGroup.add(centralSofa);

  // If sofa.count >= 2, add flanking matching single chairs
  if (count >= 2) {
    const leftThrone = createSofaUnit(0.9, 0.8, 1.2, false);
    leftThrone.position.set(-1.8, 0, 0.15);
    leftThrone.rotation.y = 0.25; // Slightly angled inward
    sofaGroup.add(leftThrone);

    if (count >= 3) {
      const rightThrone = createSofaUnit(0.9, 0.8, 1.2, false);
      rightThrone.position.set(1.8, 0, 0.15);
      rightThrone.rotation.y = -0.25; // Slightly angled inward
      sofaGroup.add(rightThrone);
    }
  }

  return sofaGroup;
}

function buildFloralArchInstallation(floralConfig, stageWidth, stageHeight) {
  const floralGroup = new THREE.Group();
  floralGroup.position.set(0, stageHeight, -stageWidth * 0.15 - 0.5);

  const flowerType = floralConfig.flowerType || "white_roses_hydrangea";
  const archType = floralConfig.archType || "double_corinthian_arch";

  // Palette based on flowerType
  let pFlowerHex = 0xffffff;   // White
  let sFlowerHex = 0xffe4e6;   // Soft Pink / Cream
  
  if (floralConfig.flowerColorHex) {
    // If a custom hex color is provided, override the primary color
    pFlowerHex = parseInt(floralConfig.flowerColorHex.replace('#', '0x'));
    sFlowerHex = 0xffffff; // Default secondary to white to contrast
  } else if (flowerType === "red_roses" || flowerType === "red_roses_orchid") {
    pFlowerHex = 0x991b1b;     // Crimson Rose
    sFlowerHex = 0xc026d3;     // Purple Orchid
  } else if (flowerType === "marigold_jasmine" || flowerType === "marigold") {
    pFlowerHex = 0xf59e0b;     // Orange Marigold
    sFlowerHex = 0xfef08a;     // Yellow/White Jasmine
  } else if (flowerType === "blush_peony") {
    pFlowerHex = 0xfbcfe8;     // Blush Peony
    sFlowerHex = 0xffffff;     // White Blossom
  } else if (flowerType === "sunflower") {
    pFlowerHex = 0xfacc15;     // Bright Yellow
    sFlowerHex = 0x854d0e;     // Brown Center
  } else if (flowerType === "lotus") {
    pFlowerHex = 0xf472b6;     // Pink Lotus
    sFlowerHex = 0x14b8a6;     // Teal leaves/water feel
  } else if (flowerType === "lily") {
    pFlowerHex = 0xffffff;
    sFlowerHex = 0xffe4e6;
  }

  const pFlowerMat = new THREE.MeshStandardMaterial({ color: pFlowerHex, roughness: 0.65 });
  const sFlowerMat = new THREE.MeshStandardMaterial({ color: sFlowerHex, roughness: 0.65 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
  const goldColumnMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.15 });

  if (archType === "monumental_circle") {
    // Grand Golden Ring Arch (Radius = 3.2m)
    const ringRadius = 3.2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, 0.08, 16, 64), goldColumnMat);
    ring.position.set(0, ringRadius * 0.9, 0);
    floralGroup.add(ring);

    // Dense clusters of flowers along the upper arc
    const flowerClusters = 48;
    for (let f = 0; f < flowerClusters; f++) {
      const angle = Math.PI * 0.15 + (f / flowerClusters) * Math.PI * 1.7;
      const fx = Math.cos(angle) * ringRadius;
      const fy = ringRadius * 0.9 + Math.sin(angle) * ringRadius;
      const fz = (Math.random() - 0.5) * 0.25;

      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.12 + Math.random() * 0.08, 12, 12), f % 2 === 0 ? pFlowerMat : sFlowerMat);
      fl.position.set(fx, fy, fz);
      floralGroup.add(fl);

      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.01, 0.22), leafMat);
      leaf.position.set(fx + (Math.random() - 0.5) * 0.15, fy - 0.08, fz);
      leaf.rotation.set(Math.random(), Math.random(), Math.random());
      floralGroup.add(leaf);
    }
  } else {
    // Double Corinthian Columns with Top Floral Header
    const colSpacing = stageWidth * 0.45;
    [-colSpacing, colSpacing].forEach(cx => {
      // Fluted Pillar
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 24), goldColumnMat);
      pillar.position.set(cx, 2.4, 0);
      pillar.castShadow = true;
      floralGroup.add(pillar);

      // Capital & Base
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 0.7), goldColumnMat);
      cap.position.set(cx, 4.8, 0);
      floralGroup.add(cap);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.25, 0.75), goldColumnMat);
      base.position.set(cx, 0.125, 0);
      floralGroup.add(base);

      // Pillar floral cascades
      for (let p = 0; p < 18; p++) {
        const py = 1.0 + p * 0.2;
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), p % 2 === 0 ? pFlowerMat : sFlowerMat);
        fl.position.set(cx + Math.cos(p) * 0.28, py, Math.sin(p) * 0.28);
        floralGroup.add(fl);
      }
    });

    // Top Arch Beam connecting columns
    const beam = new THREE.Mesh(new THREE.BoxGeometry(colSpacing * 2 + 0.6, 0.22, 0.5), goldColumnMat);
    beam.position.set(0, 4.9, 0);
    floralGroup.add(beam);

    // Dense Top Floral Header
    const topCount = 36;
    for (let t = 0; t < topCount; t++) {
      const tx = -colSpacing + (t / topCount) * (colSpacing * 2);
      const ty = 5.1 + (Math.random() - 0.5) * 0.2;
      const tz = (Math.random() - 0.5) * 0.3;

      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.14 + Math.random() * 0.08, 10, 10), t % 3 === 0 ? pFlowerMat : sFlowerMat);
      fl.position.set(tx, ty, tz);
      floralGroup.add(fl);

      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.26), leafMat);
      leaf.position.set(tx, ty - 0.12, tz + 0.1);
      leaf.rotation.x = 0.5;
      floralGroup.add(leaf);
    }
  }

  return floralGroup;
}

function buildStageCurtains(curtainConfig, stageWidth, stageHeight, roomHeight) {
  const curtainGroup = new THREE.Group();
  const dropLength = curtainConfig.length || 6.5;
  const curtainHex = curtainConfig.color || 0x721121;
  const curtainZ = -stageWidth * 0.22 - 0.8;
  curtainGroup.position.set(0, stageHeight, curtainZ);

  const velvetMat = new THREE.MeshStandardMaterial({ color: curtainHex, roughness: 0.78 });
  const goldPelmetMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.92, roughness: 0.15 });
  const sheerMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.82,
    opacity: 0.88,
    transparent: true,
    roughness: 0.2
  });

  // 1. Top Grand Gold Pelmet / Valance with Swags
  const pelmetW = stageWidth * 1.1;
  const pelmet = new THREE.Mesh(new THREE.BoxGeometry(pelmetW, 0.35, 0.2), goldPelmetMat);
  pelmet.position.set(0, dropLength + 0.1, 0);
  curtainGroup.add(pelmet);

  // Swag Drapes below the pelmet
  const swagCount = 5;
  for (let s = 0; s < swagCount; s++) {
    const sx = -pelmetW / 2 + (s + 0.5) * (pelmetW / swagCount);
    const swag = new THREE.Mesh(new THREE.TorusGeometry(pelmetW / (swagCount * 2), 0.12, 12, 24, Math.PI), velvetMat);
    swag.position.set(sx, dropLength - 0.05, 0.08);
    curtainGroup.add(swag);
  }

  // 2. Translucent Sheer Silk Backdrop
  if (curtainConfig.sheerOverlay !== false) {
    const sheer = new THREE.Mesh(new THREE.PlaneGeometry(stageWidth * 0.85, dropLength), sheerMat);
    sheer.position.set(0, dropLength / 2, -0.05);
    curtainGroup.add(sheer);
  }

  // 3. Side Fluted Velvet Drapes with Gold Tiebacks
  const drapeW = 1.6;
  [-stageWidth / 2 + 0.3, stageWidth / 2 - 0.3].forEach((dx, idx) => {
    // Pleated main drape
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(drapeW * 0.45, drapeW * 0.65, dropLength, 16), velvetMat);
    drape.position.set(dx, dropLength / 2, 0);
    curtainGroup.add(drape);

    // Gold Tieback Cord & Tassel
    const tieback = new THREE.Mesh(new THREE.TorusGeometry(drapeW * 0.52, 0.04, 12, 24), goldPelmetMat);
    tieback.position.set(dx, dropLength * 0.45, 0.05);
    tieback.rotation.x = Math.PI / 2;
    curtainGroup.add(tieback);

    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 12), goldPelmetMat);
    tassel.position.set(dx + (idx === 0 ? 0.3 : -0.3), dropLength * 0.45 - 0.2, 0.05);
    curtainGroup.add(tassel);
  });

  return curtainGroup;
}

function buildCustomChandelier(x, y, z, style) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  if (sceneState.customModels && sceneState.customModels.chandelier) {
    const customCh = sceneState.customModels.chandelier.clone();
    group.add(customCh);
    vpTagObject(group, 'chandelier_crystal', 'chandelier', {});
    return group;
  }

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.95,
    roughness: 0.12
  });

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.88,
    roughness: 0.05,
    ior: 1.55,
    metalness: 0.05,
    transparent: true,
    opacity: 0.95
  });

  // Ceiling canopy rosette
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.06, 24), goldMat);
  canopy.position.y = 0;
  group.add(canopy);

  // Central suspension rod
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 12), goldMat);
  stem.position.y = -0.42;
  group.add(stem);

  if (style === "modern_rings") {
    // ✨ SLEEK LED MODERN RINGS (Architectural Concentric Glowing Fixtures)
    const ledGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: 0xffe29a,
      emissiveIntensity: 1.6,
      roughness: 0.15,
      metalness: 0.1
    });

    const ringConfigs = [
      { r: 1.8, y: -0.45, tiltX: 0.12, tiltZ: 0.08 },
      { r: 1.25, y: -0.85, tiltX: -0.15, tiltZ: -0.1 },
      { r: 0.72, y: -1.25, tiltX: 0.05, tiltZ: 0.12 }
    ];

    ringConfigs.forEach((cfg) => {
      const ringGroup = new THREE.Group();
      ringGroup.position.y = cfg.y;
      ringGroup.rotation.x = Math.PI / 2 + cfg.tiltX;
      ringGroup.rotation.z = cfg.tiltZ;

      // Outer gold housing
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, 0.045, 16, 64), goldMat);
      // Inner glowing LED tube
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, 0.028, 16, 64), ledGlowMat);
      innerRing.position.z = 0.01;
      ringGroup.add(outerRing, innerRing);
      group.add(ringGroup);

      // 3 Suspension cables to canopy
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2;
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, Math.abs(cfg.y), 6), goldMat);
        cable.position.set(Math.cos(ang) * (cfg.r * 0.9), cfg.y / 2, Math.sin(ang) * (cfg.r * 0.9));
        cable.rotation.z = -(Math.cos(ang) * (cfg.r * 0.9)) / Math.abs(cfg.y) * 0.5;
        group.add(cable);
      }
    });

  } else if (style === "classic_crystal") {
    // 👑 CLASSIC CRYSTAL GLOBE & CANDLE ARMS
    // Central faceted crystal orb
    const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 2), crystalMat);
    globe.position.y = -0.85;
    group.add(globe);

    // Upper & Lower Decorative Filigree Caps
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 0.14, 16), goldMat);
    topCap.position.y = -0.55;
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.12, 0.14, 16), goldMat);
    botCap.position.y = -1.15;
    group.add(topCap, botCap);

    // Bottom teardrop finial
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 8), crystalMat);
    finial.position.y = -1.35;
    finial.rotation.x = Math.PI;
    group.add(finial);

    // 6 Curved Brass Candle Arms with Crystal Saucers & Candle Flames
    const armCount = 6;
    const armRadius = 1.15;
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xffe088,
      emissive: 0xff9900,
      emissiveIntensity: 2.2,
      roughness: 0.2
    });
    const candleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });

    for (let i = 0; i < armCount; i++) {
      const angle = (i / armCount) * Math.PI * 2;
      const armX = Math.cos(angle) * armRadius;
      const armZ = Math.sin(angle) * armRadius;
      const armY = -0.85;

      // Arm branch (horizontal bar)
      const armBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, armRadius * 0.9, 8), goldMat);
      armBranch.position.set(armX * 0.5, armY, armZ * 0.5);
      armBranch.rotation.y = -angle;
      armBranch.rotation.z = Math.PI / 2;
      group.add(armBranch);

      // Crystal Saucer (Bobeche)
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.06, 0.035, 12), crystalMat);
      saucer.position.set(armX, armY + 0.08, armZ);
      group.add(saucer);

      // Candle Stick
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 10), candleMat);
      candle.position.set(armX, armY + 0.18, armZ);
      group.add(candle);

      // Flame
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 8), flameMat);
      flame.position.set(armX, armY + 0.31, armZ);
      group.add(flame);

      // Hanging crystal teardrop from each saucer
      const drop = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 6), crystalMat);
      drop.position.set(armX, armY + 0.01, armZ);
      drop.rotation.x = Math.PI;
      group.add(drop);
    }

  } else {
    // 💎 IMPERIAL CASCADING CRYSTALS (4-Tier Opulent Cascades)
    const tierParams = [
      { r: 1.7, y: -0.42, drops: 20, dropLen: 0.36 },
      { r: 1.25, y: -0.82, drops: 16, dropLen: 0.34 },
      { r: 0.82, y: -1.22, drops: 12, dropLen: 0.32 },
      { r: 0.42, y: -1.62, drops: 8, dropLen: 0.30 }
    ];

    tierParams.forEach((t) => {
      // Golden Crown Ring
      const ring = new THREE.Mesh(new THREE.TorusGeometry(t.r, 0.032, 12, 48), goldMat);
      ring.position.y = t.y;
      ring.rotation.x = Math.PI / 2;
      group.add(ring);

      // Hanging faceted crystal pendants along the circumference
      for (let j = 0; j < t.drops; j++) {
        const theta = (j / t.drops) * Math.PI * 2;
        const px = Math.cos(theta) * t.r;
        const pz = Math.sin(theta) * t.r;

        // Crystal pendant teardrop cone
        const pendant = new THREE.Mesh(new THREE.ConeGeometry(0.045, t.dropLen, 6), crystalMat);
        pendant.position.set(px, t.y - t.dropLen * 0.5, pz);
        pendant.rotation.x = Math.PI;
        group.add(pendant);

        // Gold connector bead
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), goldMat);
        bead.position.set(px, t.y, pz);
        group.add(bead);
      }
    });

    // Central bottom crystal finial
    const centerFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalMat);
    centerFinial.position.y = -1.95;
    group.add(centerFinial);

    // Radiant Gold Chains from top to tiers
    for (let c = 0; c < 4; c++) {
      const ang = (c / 4) * Math.PI * 2;
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.3, 6), goldMat);
      chain.position.set(Math.cos(ang) * 0.85, -0.65, Math.sin(ang) * 0.85);
      chain.rotation.z = Math.cos(ang) * 0.35;
      chain.rotation.x = Math.sin(ang) * 0.35;
      group.add(chain);
    }
  }

  const light = new THREE.PointLight(
    style === 'modern_rings' ? 0xfff2d4 : sceneState.chandeliers.lightColor,
    style === 'modern_rings' ? 2.8 : 2.2,
    18,
    2
  );
  light.position.set(0, -1.2, 0);
  light.castShadow = true;
  group.add(light);
  pointLights.push(light);

  // Tag for click-to-customize
  vpTagObject(group, 'chandelier_crystal', 'chandelier', {});

  return group;
}

function buildCustomTableUnit(x, z, chairCount) {
  const table = buildSingleTableGroup(chairCount);
  table.position.set(x, 0, z);
  return table;
}

function buildSingleTableGroup(chairCount) {
  const group = new THREE.Group();
  const tStyle = sceneState.tables.style;
  const tShape = sceneState.tables.shape || "round";

  // Calculate table radius dynamically: small table (0.65m) for <= 4 chairs, large banquet table (radius 2.6m) for >= 16 chairs
  const tableRadius = sceneState.tables.radius || (chairCount <= 4 ? 0.65 : (chairCount >= 16 ? 2.6 : (chairCount >= 12 ? 1.8 : 0.9)));
  const tableHeight = sceneState.tables.height || 0.76;

  const wrapInfo = getTableWrapInfo(sceneState.tables.wrapType || "gold_brocade_zari");
  const clothColor = sceneState.tables.clothColor || wrapInfo.hex;
  const clothRoughness = sceneState.tables.wrapRoughness !== undefined ? sceneState.tables.wrapRoughness : wrapInfo.roughness;
  const clothMetalness = sceneState.tables.wrapMetalness !== undefined ? sceneState.tables.wrapMetalness : wrapInfo.metalness;
  const clothMat = new THREE.MeshStandardMaterial({
    color: clothColor,
    roughness: clothRoughness,
    metalness: clothMetalness
  });
  
  let topGeom, skirtGeom;
  let lenX = tableRadius * 2, lenZ = tableRadius * 2;
  
  if (tShape === "square") {
    topGeom = new THREE.BoxGeometry(lenX, 0.06, lenZ);
    skirtGeom = new THREE.BoxGeometry(lenX * 0.98, tableHeight, lenZ * 0.98);
  } else if (tShape === "rectangular") {
    lenX = tableRadius * 2.5;
    lenZ = tableRadius * 1.2;
    topGeom = new THREE.BoxGeometry(lenX, 0.06, lenZ);
    skirtGeom = new THREE.BoxGeometry(lenX * 0.98, tableHeight, lenZ * 0.98);
  } else {
    // round
    topGeom = new THREE.CylinderGeometry(tableRadius, tableRadius, 0.06, 48);
    skirtGeom = new THREE.CylinderGeometry(tableRadius * 0.98, tableRadius * 1.02, tableHeight, 48, 1, true);
  }

  const tableMeshGroup = new THREE.Group();

  if (sceneState.customModels && sceneState.customModels.table) {
    const customTable = sceneState.customModels.table.clone();
    customTable.scale.set(tableRadius / 0.9, 1, tableRadius / 0.9);
    tableMeshGroup.add(customTable);
  } else if (tStyle === "glass_gold") {
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.92, transparent: true, roughness: 0.05, ior: 1.5 });
    const glassTop = new THREE.Mesh(topGeom, glassMat);
    glassTop.position.y = tableHeight;
    tableMeshGroup.add(glassTop);
  } else {
    const top = new THREE.Mesh(topGeom, clothMat);
    top.position.y = tableHeight;
    top.castShadow = true;
    tableMeshGroup.add(top);

    const skirt = new THREE.Mesh(skirtGeom, clothMat);
    skirt.position.y = tableHeight / 2;
    tableMeshGroup.add(skirt);

    // Elegant centerpiece with flowers matching stage floral bloom tier
    if (tableRadius >= 0.7) {
      const centerpieceMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.88, roughness: 0.18 });
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(tableRadius * 0.12, tableRadius * 0.08, 0.22, 24), centerpieceMat);
      vase.position.y = tableHeight + 0.11;
      tableMeshGroup.add(vase);

      let tcHex = 0x721121;
      if (sceneState.stage.floralDecor && sceneState.stage.floralDecor.flowerTier) {
        tcHex = getFloralBloomInfo(sceneState.stage.floralDecor.flowerTier).color_hex;
      } else if (sceneState.stage.floralDecor && sceneState.stage.floralDecor.primaryColor) {
        tcHex = sceneState.stage.floralDecor.primaryColor;
      }

      const flowerMat = new THREE.MeshStandardMaterial({ color: tcHex, roughness: 0.7 });
      const flowers = new THREE.Mesh(new THREE.SphereGeometry(tableRadius * 0.18, 16, 16), flowerMat);
      flowers.position.y = tableHeight + 0.28;
      tableMeshGroup.add(flowers);
    }
  }

  vpTagObject(tableMeshGroup, vpGetDbItemId('table'), 'table', {});
  group.add(tableMeshGroup);

  // Position chairs around the table perimeter with adequate spacing
  const chairDist = chairCount <= 4 ? (tableRadius + 0.42) : (tableRadius + 0.55);
  for (let i = 0; i < chairCount; i++) {
    const angle = (i / chairCount) * Math.PI * 2;
    
    let cx = 0, cz = 0, rotY = 0;
    
    if (tShape === "square" || tShape === "rectangular") {
      // simplified rectangular placement: project circle to rectangle perimeter
      const px = Math.cos(angle);
      const pz = Math.sin(angle);
      const hwX = lenX / 2 + 0.3;
      const hwZ = lenZ / 2 + 0.3;
      
      if (Math.abs(px) * hwZ > Math.abs(pz) * hwX) {
        // Intersects X border
        cx = px > 0 ? hwX : -hwX;
        cz = pz * (hwX / Math.abs(px));
        rotY = px > 0 ? -Math.PI/2 : Math.PI/2;
      } else {
        // Intersects Z border
        cz = pz > 0 ? hwZ : -hwZ;
        cx = px * (hwZ / Math.abs(pz));
        rotY = pz > 0 ? 0 : Math.PI;
      }
    } else {
      cx = Math.cos(angle) * chairDist;
      cz = Math.sin(angle) * chairDist;
      rotY = -angle - Math.PI / 2;
    }

    const chair = buildSingleChairMesh();
    chair.position.set(cx, 0, cz);
    chair.rotation.y = rotY;
    vpTagObject(chair, vpGetDbItemId('chair'), 'chair', {});
    group.add(chair);
  }

  return group;
}

function buildBuffetTable(config) {
  const group = new THREE.Group();
  
  // Placement: place at the back of the room (-z) but not colliding with the stage
  // If stage is at -14, put buffet table along a side wall. Let's put it along left wall.
  const pos = config.position || { x: -sceneState.room.width/2 + 1.5, y: 0, z: -2.0 };
  const shape = config.shape || "rectangular";
  const lenX = shape === "square" ? 2.0 : 4.0;
  const lenZ = shape === "square" ? 2.0 : 1.2;
  const height = 0.9; // Taller than sitting table

  group.position.set(pos.x, pos.y, pos.z);
  
  const clothColor = config.color || sceneState.tables.clothColor;
  const clothMat = new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.8 });
  
  // Table Top
  const top = new THREE.Mesh(new THREE.BoxGeometry(lenX, 0.06, lenZ), clothMat);
  top.position.y = height;
  top.castShadow = true;
  group.add(top);
  
  // Skirt
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(lenX * 0.98, height, lenZ * 0.98), clothMat);
  skirt.position.y = height / 2;
  group.add(skirt);
  
  // Add some Chafing Dishes (Food Containers)
  const dishCount = shape === "square" ? 2 : 4;
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.2 });
  const step = lenX / (dishCount + 1);
  for(let i=1; i<=dishCount; i++) {
    const dx = -lenX/2 + i*step;
    const dish = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.4), metalMat);
    dish.position.set(dx, height + 0.1, 0);
    group.add(dish);
    
    // Dish Lid (half open)
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 16, 1, false, 0, Math.PI));
    lid.rotation.z = Math.PI/2;
    lid.position.set(dx, height + 0.2, -0.1);
    group.add(lid);
  }

  return group;
}

function buildSingleChairMesh() {
  if (sceneState.customModels && sceneState.customModels.chair) {
    const customChair = sceneState.customModels.chair.clone();
    return customChair;
  }

  const frameColor = sceneState.chairs.frameColor;
  const cushionColor = sceneState.chairs.cushionColor;

  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, metalness: 0.88, roughness: 0.2 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: cushionColor, roughness: 0.72 });

  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), cushionMat);
  seat.position.y = 0.44;
  chair.add(seat);

  [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.44, 8), frameMat);
    leg.position.set(lx, 0.22, lz);
    chair.add(leg);
  });

  const backCushion = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16), cushionMat);
  backCushion.rotation.x = Math.PI / 2;
  backCushion.position.set(0, 0.75, -0.18);
  chair.add(backCushion);

  // 🎀 Chair Sash Wrap ribbon & bow around backrest
  const sashInfo = getChairSashInfo(sceneState.chairs.sashType || "crimson_velvet");
  const sashColor = sceneState.chairs.sashColor || sashInfo.hex;
  const sashMat = new THREE.MeshStandardMaterial({ color: sashColor, roughness: 0.55, metalness: 0.15 });
  const sashBand = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.05, 16, 1, true), sashMat);
  sashBand.rotation.x = Math.PI / 2;
  sashBand.position.set(0, 0.75, -0.18);
  chair.add(sashBand);
  const sashKnot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), sashMat);
  sashKnot.position.set(0, 0.75, -0.21);
  chair.add(sashKnot);

  return chair;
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
    if (tpl.patch.stage.curtainColor !== undefined) sceneState.stage.curtainColor = tpl.patch.stage.curtainColor;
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
    if (tpl.patch.chairs.cushionColor !== undefined) sceneState.chairs.cushionColor = tpl.patch.chairs.cushionColor;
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
      toastMsg.textContent = `🎨 AI Color Template Applied: ${tpl.name} (${tpl.aestheticScore}% Harmony)`;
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

    const swatchLabelsHtml = tpl.swatches.map(s =>
      `<span>${s.name.split(' ')[0]}</span>`
    ).join('');

    card.innerHTML = `
      <div class="ct-card-header">
        <div class="ct-card-title-wrap">
          <span class="ct-card-title">${tpl.name}</span>
          <span class="ct-card-occasion">${tpl.occasion}</span>
        </div>
        <span class="ct-harmony-tag${isCurrentMatch ? ' active' : ''}">
          ${isCurrentMatch ? '✓ Active' : `${tpl.aestheticScore}% Synergy`}
        </span>
      </div>

      <div class="ct-swatch-strip">
        ${swatchesHtml}
      </div>
      <div class="ct-swatch-labels">
        ${swatchLabelsHtml}
      </div>

      <p class="ct-card-desc">${tpl.vibe}</p>

      <div class="ct-specs-chips">
        <span class="ct-spec-chip">Drapes: ${tpl.swatches[0].name}</span>
        <span class="ct-spec-chip">Chairs: ${tpl.swatches[1].name}</span>
        <span class="ct-spec-chip">Tables: ${tpl.swatches[2].name}</span>
        <span class="ct-spec-chip">Light: ${tpl.swatches[3].name}</span>
      </div>

      <div class="ct-card-footer">
        <span class="ct-budget-tier">${tpl.budgetTier}</span>
        <button class="ct-apply-btn" data-template-id="${tpl.id}">
          ${isCurrentMatch ? '✓ Applied' : 'Harmonize Scene'}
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
      title: "👑 Royal Crimson & Gold Theme",
      description: "98% Aesthetic Harmony • Crimson velvet drapery with imperial gold leaf frames and ivory silk tables",
      icon: "👑",
      patch: {
        stage: { curtainColor: 0x721121 },
        tables: { clothColor: 0xfdfbf7, wrapType: "gold_brocade" },
        chairs: { frameColor: 0xd4af37, cushionColor: 0x721121, sashType: "crimson_velvet" }
      }
    },
    {
      id: "sugg_sapphire_silver",
      title: "💎 Sapphire & Chrome Silver Elegance",
      description: "96% Aesthetic Harmony • Regal sapphire blue curtains with chrome silver chiavari chairs and crisp linen",
      icon: "💎",
      patch: {
        stage: { curtainColor: 0x1e3a8a },
        tables: { clothColor: 0xffffff, wrapType: "pure_silk" },
        chairs: { frameColor: 0xc0c0c0, cushionColor: 0x1e3a8a, sashType: "standard_poly" }
      }
    },
    {
      id: "sugg_emerald_champagne",
      title: "🌿 Imperial Emerald & Champagne",
      description: "97% Aesthetic Harmony • Lush forest emerald velvet curtains with champagne gold tables and warm amber pinspots",
      icon: "🌿",
      patch: {
        stage: { curtainColor: 0x143622 },
        tables: { clothColor: 0xf7f3e9, wrapType: "gold_brocade" },
        chairs: { frameColor: 0xd4af37, cushionColor: 0x143622, sashType: "gold_organza" }
      }
    },
    {
      id: "sugg_blush_rose",
      title: "🌸 Blush Rose Quartz & Pearl",
      description: "94% Aesthetic Harmony • Romantic dusty rose velvet with pearl ivory table runners and soft glow",
      icon: "🌸",
      patch: {
        stage: { curtainColor: 0xc97a7e },
        tables: { clothColor: 0xfffdf9, wrapType: "cotton_linen" },
        chairs: { frameColor: 0xc0c0c0, cushionColor: 0xc97a7e, sashType: "ivory_satin" }
      }
    },
    {
      id: "sugg_black_gold",
      title: "🖤 Midnight Onyx & Gold Gala",
      description: "97% Aesthetic Harmony • Midnight black velvet tablecloths with polished gold chairs and dark marble flooring",
      icon: "🖤",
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
    const card = document.createElement('div');
    card.className = 'suggestion-card';
    card.id = `card-${sug.id}`;
    card.innerHTML = `
      <span class="suggestion-icon">${sug.icon || '✨'}</span>
      <div class="suggestion-info">
        <strong class="suggestion-title">${sug.title}</strong>
        <span class="suggestion-desc">${sug.description}</span>
      </div>
      <span class="suggestion-action-tag">Apply</span>
    `;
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
    toastMsg.textContent = `⚡ AI Applied: ${title} (${appliedItems.join(', ')})`;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
  }
}

// ============================================================================
// 🧠 CONVERSATIONAL PROMPT NLP PARSER (MULTI-DOMAIN & SCALE-AWARE)
// ============================================================================
async function processConversationalPrompt(promptText) {
  const appliedChanges = [];

  // ──────────────────────────────────────────────────────────────────────────
  // 👥 WEDDING GUEST CAPACITY & FLOATING SEATING PLANNER (500-GUEST ENGINE)
  // ──────────────────────────────────────────────────────────────────────────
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
      appliedChanges.push(`🎨 Harmonized Color Palette: ${tObj ? tObj.name : matchedTpl} (${tObj ? tObj.aestheticScore : 98}% Harmony Synergy)`);
    } else {
      openColorTemplatesModal();
      appliedChanges.push(`🎨 AI Color Templates Panel opened with 6 curated aesthetic palettes`);
    }
  }

  const guestMatch = promptLower.match(/(\d+)\s*(?:guests?|logon?|logo|person|people|sitting|seats?)/i);
  let guestCapacityTriggered = false;
  let plannedTablesCount = null;
  let plannedChairsCount = null;
  let plannedTotalGuests = null;
  let plannedActualSeated = null;
  let plannedFloatingCapacity = null;
  let plannedBudget = null;

  if (guestMatch) {
    const totalGuests = parseInt(guestMatch[1], 10);
    if (totalGuests >= 20) {
      guestCapacityTriggered = true;
      // Real-world Indian Wedding Floating Dynamic: 25% seated dining, 75% cocktail/promenade
      const seatedRatio = totalGuests >= 400 ? 0.25 : (totalGuests >= 200 ? 0.30 : 0.40);
      const seatedTarget = Math.min(180, Math.max(30, Math.round(totalGuests * seatedRatio)));
      const chairsPerTable = 10;
      const tablesCount = Math.max(4, Math.min(24, Math.ceil(seatedTarget / chairsPerTable)));
      const actualSeated = tablesCount * chairsPerTable;
      const floatingCapacity = totalGuests - actualSeated;

      plannedTablesCount = tablesCount;
      plannedChairsCount = chairsPerTable;
      plannedTotalGuests = totalGuests;
      plannedActualSeated = actualSeated;
      plannedFloatingCapacity = floatingCapacity;

      sceneState.tables.count = tablesCount;
      sceneState.chairs.countPerTable = chairsPerTable;
      sceneState.tables.radius = 0.9; // Standard 1.8m banquet table
      ensureSpatialCoordinates(true);

      // Lock seating hardware as non-negotiable core capacity
      protectedCategories.tables = true;
      protectedCategories.chairs = true;
      document.querySelectorAll('.btn-protect-chip').forEach(chip => {
        const c = chip.dataset.cat;
        if (c === 'tables' || c === 'chairs') chip.classList.add('active');
      });

      appliedChanges.push(
        `Guest Capacity: ${totalGuests} Guests planned (${actualSeated} Seated at ${tablesCount} Tables + ${floatingCapacity} Floating Buffet Reception)`
      );
    }
  }

  // Budget detection in prompt (e.g. 12000 dollar, $12k, 15000 budget, 8k, 8000 dollar)
  const budgetMatch = promptLower.match(/(?:budget|fit in|target)?\s*(?:of)?\s*(?:\$|usd|rs\.?|inr)?\s*(\d+(?:,\d+)?(?:\.\d+)?)\s*(k|thousand|dollar|dollars|rs|rupees|usd)?/i);
  if (budgetMatch && (promptLower.includes('budget') || promptLower.includes('dollar') || promptLower.includes('$') || promptLower.includes('cost') || promptLower.includes('adjust') || promptLower.includes('optimize'))) {
    let rawNum = parseFloat(budgetMatch[1].replace(/,/g, ''));
    const unit = (budgetMatch[2] || '').toLowerCase();
    if (unit === 'k' || unit === 'thousand') rawNum *= 1000;
    if (rawNum >= 1000) {
      plannedBudget = rawNum;
      userTargetBudget = rawNum;
      const targetInput = document.getElementById('input-target-budget');
      if (targetInput) targetInput.value = userTargetBudget;
    }
  }

  showGeneratingHUD(true);
  updateHUDProgress(15, guestCapacityTriggered ? "👥 Spatial Planner: Calculating floating wedding guest layout..." : "🧠 Groq LLM: Analyzing natural language & 3D spatial intent...");

  const nodesContainer = document.getElementById('hud-nodes-container');
  const assembledBox = document.getElementById('hud-assembled-preview');
  if (nodesContainer) nodesContainer.classList.add('hidden');
  if (assembledBox) assembledBox.classList.add('hidden');

  let extractionData = null;

  try {
    const res = await fetch('/api/extract-prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: promptText,
        current_scene_state: sceneState
      })
    });
    const json = await res.json();
    if (json.status === 'success' && json.data) {
      extractionData = json.data;
    }
  } catch (err) {
    console.warn("Groq node extractor error:", err);
  }

  // Display Extracted Nodes in HUD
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
    if (nodesContainer) nodesContainer.classList.remove('hidden');

    if (assembledTextElem && extractionData.assembled_trellis_prompt) {
      assembledTextElem.textContent = extractionData.assembled_trellis_prompt;
      if (assembledBox) assembledBox.classList.remove('hidden');
    }

    updateHUDProgress(45, `Spatial & style intent parsed: ${n.style_aesthetic || 'Custom'} ${n.target_object || '3D Asset'}`);

    // Apply scene delta updates from extraction (Colors & Positions)
    if (extractionData.scene_edits) {
      const se = extractionData.scene_edits;
      if (se.archetype && se.archetype !== sceneState.archetype) {
        sceneState.archetype = se.archetype;
        appliedChanges.push(`Archetype: ${se.archetype === 'modern_office' ? 'Modern Office' : 'Banquet Hall'}`);
        if (se.archetype === 'modern_office') {
          sceneState.room.width = 9.0;
          sceneState.room.length = 12.0;
          sceneState.room.height = 3.8;
          sceneState.room.floorStyle = "polished_wood";
          camera.position.set(9.5, 7.2, 10.5);
          controls.target.set(0, 1.2, 0);
        } else {
          sceneState.room.width = 30.0;
          sceneState.room.length = 40.0;
          sceneState.room.height = 8.0;
          camera.position.set(0, 2.2, sceneState.room.length * 0.46);
          controls.target.set(0, 2.0, -sceneState.room.length * 0.35);
        }
        controls.update();
      }

      if (se.curtain_color_int) {
        sceneState.stage.curtainColor = se.curtain_color_int;
        if (sceneState.stage.curtains) sceneState.stage.curtains.color = se.curtain_color_int;
        appliedChanges.push(`Curtains: ${se.curtain_color || se.curtain_color_int}`);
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
        sceneState.chairs.cushionColor = 0x1e3a8a;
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
          sceneState.chairs.cushionColor = cVal;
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
      if (se.stage_sofa || se.sofa_count !== undefined || se.sofa_style || se.sofa_fabric_color || se.sofa_frame_color) {
        if (!sceneState.stage.sofa) sceneState.stage.sofa = { count: 1, style: "royal_maharaja" };
        if (se.sofa_count !== undefined && se.sofa_count !== null) sceneState.stage.sofa.count = parseInt(se.sofa_count);
        if (se.sofa_style) sceneState.stage.sofa.style = se.sofa_style;
        if (se.sofa_fabric_color) {
          const sfc = parseInt(se.sofa_fabric_color.replace('#', '0x'));
          if (!isNaN(sfc)) sceneState.stage.sofa.fabricColor = sfc;
        }
        if (se.sofa_frame_color) {
          const sfr = parseInt(se.sofa_frame_color.replace('#', '0x'));
          if (!isNaN(sfr)) sceneState.stage.sofa.frameColor = sfr;
        }
        appliedChanges.push(`Stage Sofa: ${sceneState.stage.sofa.count || 1}x ${sceneState.stage.sofa.style || 'Royal'}`);
      }
      
      // Stage Curtains Enhancements
      if (se.stage_curtains || se.curtains_length !== undefined || se.curtain_style) {
        if (!sceneState.stage.curtains) sceneState.stage.curtains = { length: 6.5, style: "swag_valance", color: sceneState.stage.curtainColor || 0x721121 };
        if (se.curtains_length !== undefined && se.curtains_length !== null) {
          sceneState.stage.curtains.length = parseFloat(se.curtains_length);
          appliedChanges.push(`Curtain Drop: ${se.curtains_length}m`);
        }
        if (se.curtain_style) sceneState.stage.curtains.style = se.curtain_style;
        // color handled above for legacy curtain_color support, but applying to nested object
        sceneState.stage.curtains.color = sceneState.stage.curtainColor;
      }
      
      // Floral Arch & Decor
      if (se.stage_floral || se.flower_type || se.flower_color_hex || se.floral_arch_type || se.has_floral_arches !== undefined) {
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
        if (se.has_floral_arches !== undefined) sceneState.stage.floralDecor.hasFloralArches = se.has_floral_arches;
      }

      // Tables count update
      let tableStructureChanged = false;
      if (!plannedTablesCount && se.tables_count !== undefined && se.tables_count !== null) {
        const tc = parseInt(se.tables_count);
        if (!isNaN(tc) && tc > 0) {
          sceneState.tables.count = tc;
          tableStructureChanged = true;
          appliedChanges.push(`Tables: ${tc}`);
        }
      }

      // Room-area aware chair allotment
      if (!plannedTablesCount && se.chairs_per_table !== undefined && se.chairs_per_table !== null) {
        const cc = parseInt(se.chairs_per_table);
        if (!isNaN(cc) && cc > 0) {
          sceneState.chairs.countPerTable = cc;
          appliedChanges.push(`Chairs per table: ${cc}`);
        }
      } else if (!plannedTablesCount && sceneState.tables.count === 6) {
        // Area-aware optimal allotment for 6 banquet tables: 12 chairs per table (72 total, 6m clearance)
        sceneState.chairs.countPerTable = 12;
        sceneState.tables.radius = 1.8;
        appliedChanges.push(`Area Allotment: 12 chairs/table (72 total, zero collision)`);
      }

      // Table radius update (e.g. large banquet table)
      if (se.table_radius !== undefined && se.table_radius !== null) {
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
      if (!plannedTablesCount && se.tables_positions && Array.isArray(se.tables_positions) && se.tables_positions.length > 0) {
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
      if (se.stage_width !== undefined && se.stage_width !== null) {
        sceneState.stage.width = parseFloat(se.stage_width);
        appliedChanges.push(`Stage Width: ${se.stage_width}m`);
      }
      if (se.stage_depth !== undefined && se.stage_depth !== null) {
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

      // Category Budget Allocation
      if (se.category_budgets && typeof se.category_budgets === 'object') {
        const total = userTargetBudget || 15000;
        if (se.category_budgets.seating) categoryBudgetSplits.seating = se.category_budgets.seating / total;
        if (se.category_budgets.stage) categoryBudgetSplits.stage_decor = se.category_budgets.stage / total;
        if (se.category_budgets.lighting) categoryBudgetSplits.lighting_walkway = se.category_budgets.lighting / total;
        appliedChanges.push(`Custom Category Allocations`);
      }

      if (se.budget_target !== undefined && se.budget_target !== null) {
        userTargetBudget = parseFloat(se.budget_target);
        appliedChanges.push(`Target Budget set to ${formatPrice(userTargetBudget, activeCurrency)}`);
        if (se.budget_action === "auto_adjust" || se.budget_action === "fit_to_budget") {
          if (typeof window.openBudgetDrawer === 'function') window.openBudgetDrawer();
          const opt = optimizeSceneToBudget(userTargetBudget, activeCurrency, "balanced");
          showGlobalToast("⚡ AI Auto-Adjust Applied", opt.summary);
          appliedChanges.push(opt.summary);
        }
      } else if (se.budget_action === "auto_adjust") {
        if (typeof window.openBudgetDrawer === 'function') window.openBudgetDrawer();
        const opt = optimizeSceneToBudget(userTargetBudget, activeCurrency, "balanced");
        showGlobalToast("⚡ AI Auto-Adjust Applied", opt.summary);
        appliedChanges.push(opt.summary);
      }
    }
  }

  // 👥 Post-Groq Re-enforcement for Wedding Seating & Budget Fit
  if (plannedTablesCount !== null) {
    sceneState.tables.count = plannedTablesCount;
    sceneState.chairs.countPerTable = plannedChairsCount || 10;
    sceneState.tables.radius = 0.9;
    ensureSpatialCoordinates(true);

    // Re-lock seating hardware as non-negotiable
    protectedCategories.tables = true;
    protectedCategories.chairs = true;
    document.querySelectorAll('.btn-protect-chip').forEach(chip => {
      const c = chip.dataset.cat;
      if (c === 'tables' || c === 'chairs') chip.classList.add('active');
    });

    if (plannedBudget !== null) {
      userTargetBudget = plannedBudget;
      const targetInput = document.getElementById('input-target-budget');
      if (targetInput) targetInput.value = userTargetBudget;
      const opt = optimizeSceneToBudget(userTargetBudget, activeCurrency, "balanced");
      showGlobalToast(
        "👑 Royal Seating & Budget Optimized",
        `${plannedTotalGuests} Guests: ${plannedActualSeated} Seated (${plannedTablesCount} Tables x 10) + ${plannedFloatingCapacity} Floating Buffet. Budget fitted to ${formatPrice(userTargetBudget, activeCurrency)}!`
      );
      appliedChanges.push(`Fitted to ${formatPrice(userTargetBudget, activeCurrency)} with ${plannedTablesCount} Tables protected.`);
    } else {
      showGlobalToast(
        "👥 Guest Layout Applied",
        `${plannedTotalGuests} Guests: ${plannedActualSeated} Seated (${plannedTablesCount} Tables x 10) + ${plannedFloatingCapacity} Floating Promenade.`
      );
    }
  }

  // Instant 3D scene material/geometry re-render
  renderSceneFromState();
  updateUIStats();

  // Render proactive AI suggestions from Groq
  if (extractionData && extractionData.ai_suggestions && extractionData.ai_suggestions.length > 0) {
    renderAISuggestions(extractionData.ai_suggestions);
  }

  // If 3D Object generation with TRELLIS is triggered
  if (extractionData && extractionData.should_trigger_trellis && extractionData.assembled_trellis_prompt) {
    const targetAsset = extractionData.target_asset || 'chair';
    updateHUDProgress(65, `🤖 TRELLIS AI: Generating 3D Neural Mesh for ${targetAsset.toUpperCase()}...`);

    try {
      const trellisResp = await fetch('/api/generate-3d', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: extractionData.assembled_trellis_prompt,
          asset_type: targetAsset,
          use_groq_enhancer: false
        })
      });
      const trellisData = await trellisResp.json();

      if (trellisData.status === 'success' && trellisData.glb_url) {
        updateHUDProgress(90, `Loading & instancing 3D ${targetAsset} into scene...`);
        const displayName = (extractionData.nodes && extractionData.nodes.style_aesthetic) ?
          `${extractionData.nodes.style_aesthetic} ${targetAsset}` : (extractionData.summary || targetAsset);
        normalizeAndLoadGLB(trellisData.glb_url, targetAsset, displayName);
        appliedChanges.push(`3D Model: Generated & Instanced ${targetAsset}`);
      } else {
        appliedChanges.push(trellisData.message || "Model generating in background queue");
      }
    } catch (tErr) {
      console.error("TRELLIS generation error:", tErr);
      appliedChanges.push(`TRELLIS notice: ${tErr.message}`);
    }
  }

  updateHUDProgress(100, "Done!");

  const toast = document.getElementById('ai-action-toast');
  const toastMsg = document.getElementById('toast-message');
  if (appliedChanges.length > 0) {
    toastMsg.textContent = `⚡ AI Applied: ${appliedChanges.join(' • ')}`;
    toast.classList.remove('hidden');
  } else {
    toastMsg.textContent = "⚡ AI Re-rendered 3D Scene based on prompt.";
    toast.classList.remove('hidden');
  }

  setTimeout(() => {
    showGeneratingHUD(false);
    updateUIStats();
  }, 1400);
}

// ============================================================================
// 💰 ADVANCED ITEM DATABASE, DYNAMIC DIMENSIONS PRICING & AI BUDGET ENGINE
// ============================================================================

let itemCatalogDB = null;
let userTargetBudget = 15000;
let activeCurrency = "USD"; // "USD" | "INR"
let currentBudgetStrategy = "balanced"; // "balanced" | "economy" | "luxury"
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

function calculateTableUnitPrice(radius, clothColor) {
  const r = radius !== undefined ? radius : (sceneState.tables.radius || 0.9);
  const area = Math.PI * r * r;
  let base = 65.0;
  let areaRate = 35.0;
  let materialAddon = 0.0;

  const col = clothColor !== undefined ? clothColor : sceneState.tables.clothColor;
  if (col === 0x111317) materialAddon = 22.0; // Black Velvet
  else if (col === 0x721121) materialAddon = 18.0; // Burgundy Velvet
  else if (col === 0x0e1f3d) materialAddon = 18.0; // Navy Blue
  else if (col === 0x143622) materialAddon = 20.0; // Emerald
  else if (col === 0xd4af37) materialAddon = 35.0; // Gold Brocade

  const centerpieceAddon = r > 1.2 ? 30.0 : 0.0;
  return base + (area * areaRate) + materialAddon + centerpieceAddon;
}

function calculateChairUnitPrice(style, frameColor, cushionColor) {
  let base = 35.0;
  const s = style || sceneState.chairs.style;
  if (s === "velvet_armchair") base = 75.0;
  else if (s === "crossback") base = 55.0;
  else if (s === "modern_dining") base = 48.0;

  let frameAddon = 0;
  const fc = frameColor !== undefined ? frameColor : sceneState.chairs.frameColor;
  if (fc === 0xd4af37) frameAddon = (s === "velvet_armchair" ? 18.0 : 12.0); // Gold Leaf
  else if (fc === 0xe2e8f0) frameAddon = 6.0; // Chrome

  const cc = cushionColor !== undefined ? cushionColor : sceneState.chairs.cushionColor;
  let cushionAddon = (cc === 0x721121 || cc === 0x143622 || cc === 0x111317) ? 5.0 : 0;
  return base + frameAddon + cushionAddon;
}

function calculateSceneTotalCost(currency = activeCurrency) {
  const lineItems = [];
  let grandTotalUSD = 0;

  if (sceneState.archetype === "modern_office") {
    const desks = {
      category: "office",
      name: "Modular Workstation Desks (140×70×75 cm)",
      specs: "6 Workstations • Dual Display Monitors & Cable Management",
      unitRateUSD: 280.0,
      count: 6,
      subtotalUSD: 6 * 280.0
    };
    const chairs = {
      category: "office",
      name: "Executive Swivel Ergonomic Chairs",
      specs: "10 Swivel Chairs • Chrome 5-Star Base & Lumbar Support",
      unitRateUSD: 180.0,
      count: 10,
      subtotalUSD: 10 * 180.0
    };
    const glass = {
      category: "office",
      name: "Frameless Architectural Glass Partition",
      specs: "300×2×250 cm Acoustic Tempered Glass",
      unitRateUSD: 450.0,
      count: 1,
      subtotalUSD: 450.0
    };
    const fountain = {
      category: "office",
      name: "Corner Slate Water Fountain",
      specs: "100×100×180 cm Cascading Natural Slate",
      unitRateUSD: 850.0,
      count: 1,
      subtotalUSD: 850.0
    };
    const meeting = {
      category: "office",
      name: "Round Executive Meeting Zone",
      specs: "120cm Dia Table + 4 Mid-Century Chairs",
      unitRateUSD: 520.0,
      count: 1,
      subtotalUSD: 520.0
    };
    const ac = {
      category: "office",
      name: "Portable Commercial AC Unit",
      specs: "35×35×75 cm High-Capacity Climate Tower",
      unitRateUSD: 380.0,
      count: 1,
      subtotalUSD: 380.0
    };

    [desks, chairs, glass, fountain, meeting, ac].forEach(item => {
      lineItems.push(item);
      grandTotalUSD += item.subtotalUSD;
    });

  } else {
    // 🏛️ Banquet Hall Items (Data-Driven Hardware & Elastic Decor Layers)

    // 1. Dining Tables (Fixed Capacity Seating Hardware)
    const tCount = sceneState.tables.count || 40;
    const tRad = sceneState.tables.radius || 0.9;
    let tBaseRate = 45.0;
    let tStyleName = "Standard Banquet (0.9m)";
    if (tRad >= 2.4) { tBaseRate = 160.0; tStyleName = `Grand Imperial (${tRad}m)`; }
    else if (tRad >= 1.6) { tBaseRate = 95.0; tStyleName = `Executive Banquet (${tRad}m)`; }
    else if (tRad <= 0.7) { tBaseRate = 30.0; tStyleName = `Bistro Table (${tRad}m)`; }
    const tBaseSubtotal = tCount * tBaseRate;
    lineItems.push({
      category: "tables",
      name: `Banquet Dining Tables (${tStyleName})`,
      specs: `${tCount} Tables • Physical Seating Capacity • [LOCKED CAPACITY]`,
      unitRateUSD: tBaseRate,
      count: tCount,
      subtotalUSD: tBaseSubtotal
    });
    grandTotalUSD += tBaseSubtotal;

    // 2. Tablecloth Wraps & Color Drapery Skin
    const wrapInfo = getTableWrapInfo(sceneState.tables.wrapType || "gold_brocade_zari");
    const wrapSubtotal = tCount * wrapInfo.rate_usd;
    lineItems.push({
      category: "tables",
      name: `Tablecloth Wrap (${wrapInfo.name})`,
      specs: `${tCount} Fitted Wraps • Custom Fabric Color Drape & Sheen`,
      unitRateUSD: wrapInfo.rate_usd,
      count: tCount,
      subtotalUSD: wrapSubtotal
    });
    grandTotalUSD += wrapSubtotal;

    // 3. Dining Chairs (Fixed Capacity Seating Hardware)
    const cCountPerTable = sceneState.chairs.countPerTable || 10;
    const cTotalCount = tCount * cCountPerTable;
    const cUnitPrice = calculateChairUnitPrice(sceneState.chairs.style, sceneState.chairs.frameColor, sceneState.chairs.cushionColor);
    const cBaseSubtotal = cTotalCount * cUnitPrice;
    let cStyleName = "Chiavari Imperial Gold";
    if (sceneState.chairs.style === 'velvet_armchair') cStyleName = "Royal Velvet Armchair";
    else if (sceneState.chairs.style === 'crossback') cStyleName = "French Crossback Wood";
    else if (sceneState.chairs.frameColor === 0x1c1917) cStyleName = "Matte Black Onyx Chair";
    else if (sceneState.chairs.frameColor === 0xc0c0c0) cStyleName = "Chiavari Chrome Silver";
    else if (sceneState.chairs.cushionColor === 0x143622) cStyleName = "Chiavari Emerald Velvet";

    lineItems.push({
      category: "chairs",
      name: `Banquet Chairs (${cStyleName})`,
      specs: `${cTotalCount} Chairs (${cCountPerTable}/table) • Fixed Guest Seating • [LOCKED CAPACITY]`,
      unitRateUSD: cUnitPrice,
      count: cTotalCount,
      subtotalUSD: cBaseSubtotal
    });
    grandTotalUSD += cBaseSubtotal;

    // 4. Chair Sashes & Fabric Tiebacks Skin
    const sashInfo = getChairSashInfo(sceneState.chairs.sashType || "crimson_velvet");
    const sashSubtotal = cTotalCount * sashInfo.rate_usd;
    lineItems.push({
      category: "chairs",
      name: `Chair Sash Wraps (${sashInfo.name})`,
      specs: `${cTotalCount} Tied Wraps • Backrest Color Bow & Sash`,
      unitRateUSD: sashInfo.rate_usd,
      count: cTotalCount,
      subtotalUSD: sashSubtotal
    });
    grandTotalUSD += sashSubtotal;

    // 5. Venue Flooring Material
    const floorInfo = getFlooringMaterialInfo(sceneState.room.floorStyle || "italian_white_marble");
    const floorArea = 120; // 120 m² main banquet focal zone
    const floorSubtotal = floorArea * floorInfo.rate_per_sqm_usd;
    lineItems.push({
      category: "flooring",
      name: `Venue Flooring (${floorInfo.name})`,
      specs: `${floorArea} m² Main Banquet Focal Zone • @ $${floorInfo.rate_per_sqm_usd}/m²`,
      unitRateUSD: floorInfo.rate_per_sqm_usd,
      count: floorArea,
      subtotalUSD: floorSubtotal
    });
    grandTotalUSD += floorSubtotal;

    // 6. Stage Platform Riser
    const stgW = sceneState.stage.width || 12.0;
    const stgD = sceneState.stage.depth || 6.0;
    const stgArea = stgW * stgD;
    const stgShape = sceneState.stage.shape || "curved_front";
    const stgShapeAddon = stgShape === "tiered_oval" ? 320.0 : (stgShape === "curved_front" ? 180.0 : 0.0);
    const stgSubtotal = 450.0 + (stgArea * 42.0) + stgShapeAddon;
    lineItems.push({
      category: "stage",
      name: "Stage Platform & Mandap Riser",
      specs: `${stgW.toFixed(1)}m W × ${stgD.toFixed(1)}m D (${stgArea.toFixed(0)} m²) • ${stgShape.replace(/_/g, ' ')}`,
      unitRateUSD: stgSubtotal,
      count: 1,
      subtotalUSD: stgSubtotal
    });
    grandTotalUSD += stgSubtotal;

    // 7. Stage Curtains & Drapes
    const curtDrop = (sceneState.stage.curtains && sceneState.stage.curtains.length) ? sceneState.stage.curtains.length : 6.5;
    const curtSubtotal = 300.0 + (curtDrop * 65.0);
    lineItems.push({
      category: "stage",
      name: "Stage Velvet Curtains & Valance",
      specs: `${curtDrop.toFixed(1)}m Drop Length • Gold Tiebacks & Sheer Overlay`,
      unitRateUSD: curtSubtotal,
      count: 1,
      subtotalUSD: curtSubtotal
    });
    grandTotalUSD += curtSubtotal;

    // 8. Stage Sofa / Royal Throne
    const sofaCount = (sceneState.stage.sofa && sceneState.stage.sofa.count) ? sceneState.stage.sofa.count : 1;
    const sofaCost = sofaCount === 3 ? 950.0 : (sofaCount === 2 ? 720.0 : 480.0);
    lineItems.push({
      category: "stage",
      name: "Maharaja Royal Throne & Sofa Set",
      specs: sofaCount === 3 ? "3-Piece Throne Set (Loveseat + 2 Flanking Chairs)" : (sofaCount === 2 ? "2-Piece Throne Set" : "Central Grand Loveseat (2.4m)"),
      unitRateUSD: sofaCost,
      count: 1,
      subtotalUSD: sofaCost
    });
    grandTotalUSD += sofaCost;

    // 9. Floral Bloom Installation
    const floralInfo = getFloralBloomInfo(sceneState.stage.floralDecor?.flowerTier || "dutch_roses_hydrangea");
    lineItems.push({
      category: "decor",
      name: `Floral Bloom Tier (${floralInfo.name})`,
      specs: "Stage Arches, Mandap Garlands & Dining Centerpieces",
      unitRateUSD: floralInfo.price_usd,
      count: 1,
      subtotalUSD: floralInfo.price_usd
    });
    grandTotalUSD += floralInfo.price_usd;

    // 10. Architectural Venue Lighting Package
    const lightInfo = getLightingTierInfo(sceneState.lighting?.tier || "palace_chandeliers");
    lineItems.push({
      category: "lighting",
      name: `Venue Lighting (${lightInfo.name})`,
      specs: `${sceneState.chandeliers.count || 5} Jhumer Fixtures • Stage Spotlights & Ambient Rig`,
      unitRateUSD: lightInfo.price_usd,
      count: 1,
      subtotalUSD: lightInfo.price_usd
    });
    grandTotalUSD += lightInfo.price_usd;

    // 11. Walkway Runner
    const wwW = sceneState.walkway.width || 4.0;
    const wwL = sceneState.walkway.length || 32.0;
    const wwStyle = sceneState.walkway.style || "black_marble_gold_inlay";
    const wwRate = wwStyle === "red_carpet" ? 22.0 : (wwStyle === "wood_runner" ? 36.0 : 55.0);
    const wwSubtotal = wwW * wwL * wwRate;
    lineItems.push({
      category: "walkway",
      name: "Grand Aisle Walkway Runway",
      specs: `${wwW.toFixed(1)}m W × ${wwL.toFixed(0)}m L • ${(wwW * wwL).toFixed(0)} m² • ${wwStyle.replace(/_/g, ' ')}`,
      unitRateUSD: wwRate,
      count: 1,
      subtotalUSD: wwSubtotal
    });
    grandTotalUSD += wwSubtotal;

    // 12. Buffet Catering Station
    if (sceneState.buffetTable && sceneState.buffetTable.hasBuffet) {
      lineItems.push({
        category: "buffet",
        name: "Gourmet Buffet Display Station",
        specs: "4.0m Station with Silver Chafing Dishes & Skirting",
        unitRateUSD: 580.0,
        count: 1,
        subtotalUSD: 580.0
      });
      grandTotalUSD += 580.0;
    }
  }

  lineItems.forEach(item => {
    item.percentOfTotal = Math.round((item.subtotalUSD / grandTotalUSD) * 100);
  });

  return {
    totalUSD: grandTotalUSD,
    totalConverted: currency === "INR" ? grandTotalUSD * USD_TO_INR : grandTotalUSD,
    currency: currency,
    lineItems: lineItems
  };
}

function showGlobalToast(title, message, duration = 4500) {
  let toast = document.getElementById('ai-global-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'ai-global-toast';
    toast.className = 'ai-global-toast hidden';
    toast.innerHTML = `
      <div class="toast-glow"></div>
      <div class="toast-icon">⚡</div>
      <div class="toast-body">
        <div class="toast-title" id="toast-title">AI Auto-Adjust Applied</div>
        <div class="toast-msg" id="toast-msg">Scene optimized within budget!</div>
      </div>
    `;
    document.body.appendChild(toast);
  }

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
let _vpHoveredObject = null;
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
  box.getCenter(center);
  const size = new THREE.Vector3();
  box.getSize(size);
  const radius = Math.max(0.6, Math.max(size.x, size.z) * 0.55);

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

const VP_ICONS = {
  table: '🍽️', chair: '🪑', chandelier: '✨', stage: '👑',
  walkway: '🚶', floral_arch: '🌸', stage_sofa: '🛋️', stage_curtains: '🎭', buffet: '🍲',
  flooring: '🏛️'
};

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
  { label: 'Cascading Crystal Tiers', id: 'cascading', unitPrice: 450 },
  { label: 'Sleek LED Modern Rings', id: 'modern_rings', unitPrice: 320 },
  { label: 'Classic Crystal Globe', id: 'classic_crystal', unitPrice: 260 }
];

const WALKWAY_STYLES = [
  { label: 'Inlaid Black Marble & Gold', id: 'black_marble_gold_inlay', ratePerSqm: 55 },
  { label: 'Royal Red Velvet Carpet', id: 'red_carpet', ratePerSqm: 22 },
  { label: 'Natural Wood Runner', id: 'wood_runner', ratePerSqm: 36 }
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
    const s = sceneState.chandeliers.style;
    return s === 'cascading' ? 450 : (s === 'modern_rings' ? 320 : 260);
  }
  if (type === 'walkway') {
    const wStyle = sceneState.walkway.style;
    const rate = wStyle === 'red_carpet' ? 22 : (wStyle === 'wood_runner' ? 36 : 55);
    return rate * (sceneState.walkway.width || 4) * (sceneState.walkway.length || 32);
  }
  if (type === 'stage') {
    return 450 + ((sceneState.stage.width || 12) * (sceneState.stage.depth || 6) * 42) + (sceneState.stage.shape === 'curved_front' ? 180 : (sceneState.stage.shape === 'tiered_oval' ? 320 : 0));
  }
  if (type === 'stage_sofa') {
    const c = sceneState.stage.sofa ? sceneState.stage.sofa.count : 1;
    return c === 3 ? 950 : (c === 2 ? 720 : 480);
  }
  if (type === 'stage_curtains') {
    const l = sceneState.stage.curtains ? sceneState.stage.curtains.length : 6.5;
    return 300 + l * 65;
  }
  if (type === 'floral_arch') {
    const at = sceneState.stage.floralDecor ? sceneState.stage.floralDecor.archType : 'double_corinthian_arch';
    return at === 'floral_canopy' ? 1400 : (at === 'monumental_circle' ? 650 : 850);
  }
  if (type === 'flooring') {
    return 120 * getFlooringMaterialInfo(sceneState.room.floorStyle).rate_per_sqm_usd;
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
  const iconEl = document.getElementById('vp-icon');
  if (iconEl) iconEl.textContent = VP_ICONS[type] || '🎨';
  document.getElementById('vp-item-name').textContent = dbItem.name || type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  document.getElementById('vp-category').textContent = (dbItem.category || type).toUpperCase();

  // Hide revert button initially
  const revertBtn = document.getElementById('vp-revert-btn');
  if (revertBtn) revertBtn.classList.add('hidden');

  // Build options
  container.innerHTML = '';
  vpBuildOptions(type, dbItem, container);

  // Refresh price display
  vpRefreshPriceDisplay(type);

  panel.classList.remove('hidden');
}

// ─── 3D Visual Preview Engine for Variant Cards ──────────────────────────────
let _vpPreviewRenderers = [];

function vpDispose3DPreviews() {
  _vpPreviewRenderers.forEach(item => {
    if (item.animId) cancelAnimationFrame(item.animId);
    if (item.scene) {
      item.scene.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
          else child.material.dispose();
        }
      });
    }
    if (item.renderer) {
      item.renderer.dispose();
      item.renderer.forceContextLoss?.();
    }
  });
  _vpPreviewRenderers = [];
}

// ─── 3D Mini Model Mesh Factory ──────────────────────────────────────────────
function vpCreate3DPreviewMesh(type, cfg = {}) {
  const group = new THREE.Group();

  if (type === 'chair') {
    const frameCol = cfg.frameColor || 0xd4af37;
    const cushCol = cfg.cushionColor || 0x721121;
    const isGoldOrSilver = (frameCol === 0xd4af37 || frameCol === 0xc0c0c0);
    const frameMat = new THREE.MeshStandardMaterial({
      color: frameCol,
      metalness: isGoldOrSilver ? 0.85 : 0.25,
      roughness: isGoldOrSilver ? 0.25 : 0.45
    });
    const cushMat = new THREE.MeshStandardMaterial({
      color: cushCol,
      roughness: 0.7,
      metalness: 0.05
    });

    // 4 Legs
    const legGeom = new THREE.CylinderGeometry(0.025, 0.02, 0.48, 12);
    const legPositions = [
      [-0.18, 0.24, -0.18],
      [0.18, 0.24, -0.18],
      [-0.18, 0.24, 0.18],
      [0.18, 0.24, 0.18]
    ];
    legPositions.forEach(pos => {
      const leg = new THREE.Mesh(legGeom, frameMat);
      leg.position.set(...pos);
      group.add(leg);
    });

    // Seat cushion
    const seatGeom = new THREE.BoxGeometry(0.44, 0.08, 0.44);
    const seat = new THREE.Mesh(seatGeom, cushMat);
    seat.position.set(0, 0.48, 0);
    group.add(seat);

    // Backrest style
    const style = cfg.style || 'chiavari';
    if (style === 'velvet_armchair') {
      // Royal Wingback Shell
      const backGeom = new THREE.BoxGeometry(0.44, 0.55, 0.08);
      const back = new THREE.Mesh(backGeom, cushMat);
      back.position.set(0, 0.75, -0.18);
      group.add(back);

      // Gold Trim Frame around back
      const trimGeom = new THREE.BoxGeometry(0.46, 0.05, 0.09);
      const topTrim = new THREE.Mesh(trimGeom, frameMat);
      topTrim.position.set(0, 1.03, -0.18);
      group.add(topTrim);

      // Curved armrests
      const armGeom = new THREE.BoxGeometry(0.06, 0.16, 0.38);
      const armL = new THREE.Mesh(armGeom, cushMat);
      armL.position.set(-0.21, 0.58, 0);
      const armR = new THREE.Mesh(armGeom, cushMat);
      armR.position.set(0.21, 0.58, 0);
      group.add(armL, armR);
    } else if (style === 'crossback') {
      // Vintage Crossback Wood
      const postGeom = new THREE.CylinderGeometry(0.025, 0.025, 0.6, 10);
      const postL = new THREE.Mesh(postGeom, frameMat);
      postL.position.set(-0.18, 0.76, -0.18);
      const postR = new THREE.Mesh(postGeom, frameMat);
      postR.position.set(0.18, 0.76, -0.18);
      const topArch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 12), frameMat);
      topArch.rotation.z = Math.PI / 2;
      topArch.position.set(0, 1.05, -0.18);
      group.add(postL, postR, topArch);

      // X braces
      const braceGeom = new THREE.CylinderGeometry(0.015, 0.015, 0.55, 8);
      const brace1 = new THREE.Mesh(braceGeom, frameMat);
      brace1.rotation.z = 0.55;
      brace1.position.set(0, 0.76, -0.18);
      const brace2 = new THREE.Mesh(braceGeom, frameMat);
      brace2.rotation.z = -0.55;
      brace2.position.set(0, 0.76, -0.18);
      group.add(brace1, brace2);
    } else {
      // Chiavari Spindles (Default)
      const postGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.6, 12);
      const postL = new THREE.Mesh(postGeom, frameMat);
      postL.position.set(-0.18, 0.76, -0.18);
      const postR = new THREE.Mesh(postGeom, frameMat);
      postR.position.set(0.18, 0.76, -0.18);
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 12), frameMat);
      topBar.rotation.z = Math.PI / 2;
      topBar.position.set(0, 1.04, -0.18);
      group.add(postL, postR, topBar);

      // 4 horizontal spindle rungs
      for (let i = 0; i < 4; i++) {
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 10), frameMat);
        rung.rotation.z = Math.PI / 2;
        rung.position.set(0, 0.56 + i * 0.11, -0.18);
        group.add(rung);
      }
    }

  } else if (type === 'table') {
    const clothCol = cfg.clothColor || 0xfdfbf7;
    const rad = (cfg.radius || 0.9) * 0.55;
    const isGold = clothCol === 0xd4af37;
    const isMarble = clothCol === 0x09090b;

    const clothMat = new THREE.MeshStandardMaterial({
      color: clothCol,
      roughness: isMarble ? 0.2 : (isGold ? 0.35 : 0.75),
      metalness: isMarble ? 0.4 : (isGold ? 0.6 : 0.05)
    });

    if (cfg.shape === 'rectangular') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(rad * 2.8, 0.06, rad * 1.4), clothMat);
      top.position.set(0, 0.5, 0);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(rad * 2.84, 0.48, rad * 1.44), clothMat);
      skirt.position.set(0, 0.24, 0);
      group.add(top, skirt);
    } else {
      // Round Table
      const top = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.06, 36), clothMat);
      top.position.set(0, 0.5, 0);
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.01, rad * 1.15, 0.48, 36, 1, true), clothMat);
      skirt.position.set(0, 0.24, 0);
      group.add(top, skirt);
    }

    // Mini Gold Centerpiece Floral Vase
    const vaseMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.14, 16), vaseMat);
    vase.position.set(0, 0.6, 0);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), new THREE.MeshStandardMaterial({ color: 0x721121, roughness: 0.8 }));
    flower.position.set(0, 0.7, 0);
    group.add(vase, flower);

  } else if (type === 'chandelier') {
    const style = cfg.style || 'cascading';
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 12), goldMat);
    stem.position.set(0, 0.6, 0);
    group.add(stem);

    if (style === 'modern_rings') {
      // 3 Concentric Glowing Rings
      const ringRadii = [0.45, 0.3, 0.16];
      const ringEmissive = new THREE.MeshStandardMaterial({
        color: 0xfff0cc,
        emissive: 0xd4af37,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.6
      });
      ringRadii.forEach((r, idx) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 12, 36), ringEmissive);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.38 - idx * 0.12, 0);
        group.add(ring);
      });
    } else if (style === 'classic_crystal') {
      // Crystal Faceted Globe
      const globeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.8, roughness: 0.1, ior: 1.5 });
      const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 2), globeMat);
      globe.position.set(0, 0.28, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.04, 0.08, 16), goldMat);
      cap.position.set(0, 0.44, 0);
      group.add(globe, cap);
    } else {
      // Cascading 4-Tier Crystals
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0.82,
        roughness: 0.08,
        ior: 1.52
      });
      [0.4, 0.3, 0.2, 0.1].forEach((r, idx) => {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 32), goldMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.set(0, 0.45 - idx * 0.13, 0);
        group.add(crown);

        const count = 10 + idx * 4;
        for (let j = 0; j < count; j++) {
          const angle = (j / count) * Math.PI * 2;
          const drop = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.1, 6), crystalMat);
          drop.rotation.x = Math.PI;
          drop.position.set(Math.cos(angle) * r, 0.38 - idx * 0.13, Math.sin(angle) * r);
          group.add(drop);
        }
      });
    }

  } else if (type === 'stage_sofa') {
    const isDouble = (cfg.count === 2);
    const fabCol = cfg.fabricColor || 0x721121;
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });
    const velvetMat = new THREE.MeshStandardMaterial({ color: fabCol, roughness: 0.8, metalness: 0.05 });

    const w = isDouble ? 0.95 : 0.65;
    // Base platform
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.4), goldMat);
    base.position.set(0, 0.14, 0);
    // Cushion
    const cush = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.1, 0.38), velvetMat);
    cush.position.set(0, 0.24, 0);
    // Backrest
    const back = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.42, 0.08), velvetMat);
    back.position.set(0, 0.48, -0.16);
    // Carved Gold Crown Peak
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 0.16, 8), goldMat);
    crown.position.set(0, 0.74, -0.16);
    // Arms
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 12), goldMat);
    armL.rotation.x = Math.PI / 2;
    armL.position.set(-w * 0.48, 0.3, 0);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 12), goldMat);
    armR.rotation.x = Math.PI / 2;
    armR.position.set(w * 0.48, 0.3, 0);

    group.add(base, cush, back, crown, armL, armR);

  } else if (type === 'stage') {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.3 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.4 });
    const carpetMat = new THREE.MeshStandardMaterial({ color: 0x721121, roughness: 0.8 });

    const stagePlat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.75), woodMat);
    stagePlat.position.set(0, 0.2, 0);
    const border = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 0.77), goldMat);
    border.position.set(0, 0.26, 0);
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.02, 0.65), carpetMat);
    carpet.position.set(0, 0.27, 0);

    // Front step
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.07, 0.2), carpetMat);
    step.position.set(0, 0.08, 0.46);

    group.add(stagePlat, border, carpet, step);

  } else if (type === 'floral_arch') {
    const archMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf7, roughness: 0.3, metalness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });
    const roseMat = new THREE.MeshStandardMaterial({ color: cfg.flowerColor || 0x721121, roughness: 0.7 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x143622, roughness: 0.8 });

    // 2 Columns
    const colL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.8, 16), archMat);
    colL.position.set(-0.38, 0.4, 0);
    const colR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.8, 16), archMat);
    colR.position.set(0.38, 0.4, 0);

    // Arch Ring / Header
    const archTorus = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 12, 24, Math.PI), foliageMat);
    archTorus.position.set(0, 0.8, 0);

    group.add(colL, colR, archTorus);

    // Clustered Rose Blooms
    for (let i = 0; i <= 8; i++) {
      const angle = (i / 8) * Math.PI;
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), roseMat);
      bloom.position.set(Math.cos(angle) * 0.38, 0.8 + Math.sin(angle) * 0.38, 0.02);
      group.add(bloom);
    }

  } else if (type === 'stage_curtains') {
    const drapeMat = new THREE.MeshStandardMaterial({
      color: cfg.color || 0x721121,
      roughness: 0.82,
      metalness: 0.05
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });

    // Pelmet / Valance
    const valance = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.15, 0.06), drapeMat);
    valance.position.set(0, 0.75, 0);
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.02, 0.07), goldMat);
    fringe.position.set(0, 0.67, 0);

    // 2 Gathered Drapes
    const drapeL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 16), drapeMat);
    drapeL.position.set(-0.36, 0.35, 0);
    const drapeR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 16), drapeMat);
    drapeR.position.set(0.36, 0.35, 0);

    group.add(valance, fringe, drapeL, drapeR);

  } else if (type === 'walkway') {
    const isMarble = (cfg.style === 'black_marble_gold_inlay');
    const isWood = (cfg.style === 'wood_runner');
    const runMat = new THREE.MeshStandardMaterial({
      color: isMarble ? 0x09090b : (isWood ? 0x4b2e20 : 0x721121),
      roughness: isMarble ? 0.15 : (isWood ? 0.5 : 0.85),
      metalness: isMarble ? 0.6 : 0.05
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 1.2), runMat);
    slab.position.set(0, 0.08, 0);
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 1.2), goldMat);
    trimL.position.set(-0.25, 0.08, 0);
    const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 1.2), goldMat);
    trimR.position.set(0.25, 0.08, 0);

    group.add(slab, trimL, trimR);
  } else if (type === 'flooring') {
    const fMatInfo = getFlooringMaterialInfo(cfg.style || 'italian_white_marble');
    const fMat = new THREE.MeshStandardMaterial({
      color: fMatInfo.color_hex,
      roughness: fMatInfo.roughness,
      metalness: fMatInfo.metalness
    });
    const tile = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1.2), fMat);
    tile.position.set(0, 0.04, 0);
    const borderMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });
    const border = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 1.24), borderMat);
    border.position.set(0, 0.03, 0);
    group.add(tile, border);
  }

  return group;
}

// ─── Mount Individual 3D Alternative Card ──────────────────────────────────────
function vpMount3DCard({ container, title, sub, colorHex, unitPrice, totalPrice, deltaUSD, isActive, type, previewConfig, onSelect }) {
  const card = document.createElement('div');
  card.className = `vp-3d-card${isActive ? ' active' : ''}`;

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
    <div class="vp-3d-active-badge">✓</div>
    <div class="vp-3d-canvas-wrap">
      <canvas width="240" height="120"></canvas>
    </div>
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
        <span class="vp-3d-unit-price">${formatPrice(unitPrice, activeCurrency)}</span>
        <span class="vp-3d-total-price">Total: ${formatPrice(totalPrice, activeCurrency)}</span>
      </div>
    </div>
  `;

  card.addEventListener('click', () => {
    vpApplyLiveMutation(onSelect, type);
  });

  container.appendChild(card);

  // Setup Three.js Mini Preview Scene
  const canvas = card.querySelector('canvas');
  if (canvas) {
    try {
      const prevScene = new THREE.Scene();
      const prevCamera = new THREE.PerspectiveCamera(35, 240 / 120, 0.1, 100);

      const amb = new THREE.AmbientLight(0xffffff, 1.3);
      const key = new THREE.DirectionalLight(0xffeedd, 1.8);
      key.position.set(2, 4, 3);
      const rim = new THREE.DirectionalLight(0xd4af37, 1.2);
      rim.position.set(-2, -1, -2);
      prevScene.add(amb, key, rim);

      const mesh = vpCreate3DPreviewMesh(type, previewConfig);
      prevScene.add(mesh);

      // Center mesh around origin
      const box = new THREE.Box3().setFromObject(mesh);
      const center = new THREE.Vector3();
      box.getCenter(center);
      mesh.position.sub(center);

      const sphere = new THREE.Sphere();
      box.getBoundingSphere(sphere);
      const r = Math.max(0.4, sphere.radius);
      prevCamera.position.set(0, r * 0.45, r * 2.35);
      prevCamera.lookAt(0, 0, 0);

      const prevRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
      prevRenderer.setSize(canvas.clientWidth || 240, canvas.clientHeight || 120, false);
      prevRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      let animId = null;
      const animatePreview = () => {
        mesh.rotation.y += 0.012;
        prevRenderer.render(prevScene, prevCamera);
        animId = requestAnimationFrame(animatePreview);
      };
      animId = requestAnimationFrame(animatePreview);

      _vpPreviewRenderers.push({ renderer: prevRenderer, scene: prevScene, animId });
    } catch (err) {
      console.warn('Mini 3D preview init warning:', err);
    }
  }

  return card;
}

// ─── Build 3D Visual Alternative Cards per item type ──────────────────────────
function vpBuildOptions(type, dbItem, container) {
  // Dispose existing preview renderers & contexts
  vpDispose3DPreviews();

  const grid = document.createElement('div');
  grid.className = 'vp-3d-cards-grid';
  grid.id = 'vp-3d-cards-grid';
  container.appendChild(grid);

  const currentUnitPrice = vpComputeUnitPrice(type);
  const chairCount = (sceneState.tables.count || 13) * (sceneState.chairs.countPerTable || 10);
  const tableCount = sceneState.tables.count || 13;
  const currentTotal = type === 'chair' ? (currentUnitPrice * chairCount) : (type === 'table' ? (currentUnitPrice * tableCount) : currentUnitPrice);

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
      const uPrice = calculateChairUnitPrice(alt.style, alt.frameColor, alt.cushionColor);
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
          sceneState.chairs.cushionColor = alt.cushionColor;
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
        count: 5,
        unitPrice: 450
      },
      {
        title: 'Imperial Cascading Crystals (7x)',
        sub: 'Cathedral Grand Hall Coverage',
        style: 'cascading',
        count: 7,
        unitPrice: 450
      },
      {
        title: 'Sleek LED Modern Rings (5x)',
        sub: 'Concentric Golden Glowing Rings',
        style: 'modern_rings',
        count: 5,
        unitPrice: 320
      },
      {
        title: 'Sleek LED Modern Rings (3x)',
        sub: 'Streamlined Modern Ambient Fixtures',
        style: 'modern_rings',
        count: 3,
        unitPrice: 320
      },
      {
        title: 'Classic Crystal Globe (5x)',
        sub: 'Faceted Royal Crystal Spheres',
        style: 'classic_crystal',
        count: 5,
        unitPrice: 260
      }
    ];

    chAlternatives.forEach(alt => {
      const uPrice = alt.unitPrice;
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
        fabricColor: 0x721121,
        price: 480
      },
      {
        title: 'Double Imperial Thrones',
        sub: 'King & Queen Thrones • Crimson Velvet',
        count: 2,
        fabricColor: 0x721121,
        price: 720
      },
      {
        title: 'Triple Royal Ensemble',
        sub: 'Central Loveseat + 2 Royal Side Thrones',
        count: 3,
        fabricColor: 0x721121,
        price: 950
      },
      {
        title: 'Ivory Silk Maharaja Throne',
        sub: 'Carved Gold Trim • Pure Ivory Silk',
        count: 1,
        fabricColor: 0xfdfbf7,
        price: 480
      }
    ];

    sofaAlternatives.forEach(alt => {
      const tPrice = alt.price;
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
        w: 12, d: 6, shape: 'curved_front', price: 3654
      },
      {
        title: 'Standard Mandap (10m × 5m)',
        sub: 'Curved Apron • Classical Scale',
        w: 10, d: 5, shape: 'curved_front', price: 2730
      },
      {
        title: 'Intimate Stage (8m × 4m)',
        sub: 'Rectangular Riser • Streamlined',
        w: 8, d: 4, shape: 'rectangular', price: 1974
      },
      {
        title: 'Tiered Royal Oval (14m × 7m)',
        sub: '3-Tier Royal Steps • Imperial Mandap',
        w: 14, d: 7, shape: 'tiered_oval', price: 4746
      }
    ];

    stageAlternatives.forEach(alt => {
      const tPrice = alt.price;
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
        flowerColor: 0xffffff,
        price: 850
      },
      {
        title: 'Double Corinthian • Royal Red Roses',
        sub: 'Crimson Velvet Roses & Fresh Foliage',
        archType: 'double_corinthian_arch',
        flowerType: 'red_roses_orchid',
        flowerColor: 0x721121,
        price: 970
      },
      {
        title: 'Monumental 3.2m Floral Ring',
        sub: 'Continuous Circular Ring of Blooms',
        archType: 'monumental_circle',
        flowerType: 'white_roses_hydrangea',
        flowerColor: 0xf59e0b,
        price: 650
      },
      {
        title: 'Imperial 4-Pillar Mandap Canopy',
        sub: 'Full 4-Pillar Overhead Floral Canopy',
        archType: 'floral_canopy',
        flowerType: 'marigold_jasmine',
        flowerColor: 0xf59e0b,
        price: 1400
      }
    ];

    floralAlternatives.forEach(alt => {
      const tPrice = alt.price;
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
        len: 6.5,
        price: 722
      },
      {
        title: '6.5m Grand Drop • Midnight Navy',
        sub: 'Starlit Evening Drama • Deep Navy',
        color: 0x0e1f3d,
        len: 6.5,
        price: 722
      },
      {
        title: '6.5m Grand Drop • Imperial Gold',
        sub: 'Regal Gold Velvet • Swag Valance',
        color: 0xd4af37,
        len: 6.5,
        price: 722
      },
      {
        title: '4.5m Intimate Drop • Velvet Crimson',
        sub: 'Streamlined Height for Medium Halls',
        color: 0x721121,
        len: 4.5,
        price: 592
      },
      {
        title: '8.0m Cathedral Height • Velvet Crimson',
        sub: 'Monumental Palace Ceiling Drop',
        color: 0x721121,
        len: 8.0,
        price: 820
      }
    ];

    curtainAlternatives.forEach(alt => {
      const tPrice = alt.price;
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
        width: 4,
        rate: 22
      },
      {
        title: 'Inlaid Black Marble & Gold (4m × 32m)',
        sub: 'Polished Black Marble • Brass Inlay',
        style: 'black_marble_gold_inlay',
        width: 4,
        rate: 55
      },
      {
        title: 'Natural Walnut Wood Runner (4m × 32m)',
        sub: 'Artisan Wood Planks • Satin Finish',
        style: 'wood_runner',
        width: 4,
        rate: 36
      },
      {
        title: 'Royal Red Carpet (Streamlined 2.5m)',
        sub: 'Optimized Aisle • High Guest Space',
        style: 'red_carpet',
        width: 2.5,
        rate: 22
      }
    ];

    walkwayAlternatives.forEach(alt => {
      const area = alt.width * (sceneState.walkway.length || 32);
      const tPrice = area * alt.rate;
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
        sub: 'High-Gloss Polished • Gold Veining ($45/m²)',
        style: 'italian_white_marble',
        rate: 45,
        colorHex: 0xf4f3f0
      },
      {
        title: 'Artisan Hardwood Walnut Parquet',
        sub: 'Warm Wood Planks • Satin Lacquer ($38/m²)',
        style: 'hardwood_walnut',
        rate: 38,
        colorHex: 0x4b2d16
      },
      {
        title: 'Heritage Royal Floral Woven Carpet',
        sub: 'Intricate Woven Floral Motif ($30/m²)',
        style: 'heritage_floral_carpet',
        rate: 30,
        colorHex: 0x501824
      },
      {
        title: 'Plush Royal Red Velvet Carpet',
        sub: 'Classic Wedding Red Velvet ($22/m²)',
        style: 'red_velvet_carpet',
        rate: 22,
        colorHex: 0x721121
      },
      {
        title: 'Commercial Event Seamless Carpet',
        sub: 'Clean Durable Charcoal Event Pile ($14/m²)',
        style: 'standard_carpet',
        rate: 14,
        colorHex: 0x333333
      }
    ];

    flooringAlternatives.forEach(alt => {
      const tPrice = 120 * alt.rate;
      const curStyle = sceneState.room.floorStyle;
      const isActive = (curStyle === alt.style || (curStyle === 'white_marble' && alt.style === 'italian_white_marble') || (curStyle === 'polished_wood' && alt.style === 'hardwood_walnut'));
      const delta = tPrice - currentTotal;

      vpMount3DCard({
        container: grid,
        title: alt.title,
        sub: alt.sub,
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

  if (unitPriceEl) unitPriceEl.textContent = formatPrice(unitPrice, activeCurrency);
  if (totalImpactEl) totalImpactEl.textContent = formatPrice(totalImpact, activeCurrency);
}

// ─── Close picker & free WebGL contexts ───────────────────────────────────────
function vpClosePicker() {
  _vpPickerOpen = false;
  _vpCurrentItemData = null;
  _vpOriginalStateSnapshot = null;
  vpHideSelectionIndicator();
  vpDispose3DPreviews();
  const panel = document.getElementById('variant-picker-panel');
  if (panel) panel.classList.add('hidden');
}

// ─── Setup variant picker event listeners ─────────────────────────────────────
function setupVariantPickerUI() {
  document.getElementById('vp-close-btn')?.addEventListener('click', vpClosePicker);
  document.getElementById('vp-apply-btn')?.addEventListener('click', vpClosePicker);
  document.getElementById('vp-revert-btn')?.addEventListener('click', vpRevertChanges);

  // Close on Escape key
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && _vpPickerOpen) vpClosePicker();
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
    if (Date.now() - _lastHandledTime < 250) return;
    _lastHandledTime = Date.now();

    const rect = canvas.getBoundingClientRect();
    _vpMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _vpMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    _vpRaycaster.setFromCamera(_vpMouse, camera);

    // Collect all renderable meshes in scene (excluding grid helper and indicators)
    const allObjects = [];
    scene.traverse(child => {
      if (child.isMesh && child !== gridHelper && child !== _vpIndicatorMesh) {
        allObjects.push(child);
      }
    });

    const intersects = _vpRaycaster.intersectObjects(allObjects, false);
    if (intersects.length === 0) {
      if (_vpPickerOpen) vpClosePicker();
      return;
    }

    // Identify tagged object. Prioritize foreground items (table, chair, stage_sofa, chandelier, floral_arch) over flooring.
    let tagged = null;
    let hitObject = null;

    // First pass: look for non-flooring furniture items
    for (const hit of intersects) {
      let obj = hit.object;
      while (obj) {
        if (_vpClickableMap.has(obj)) {
          const t = _vpClickableMap.get(obj);
          if (t.type !== 'flooring') {
            tagged = t;
            hitObject = obj;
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

    vpShowSelectionIndicator(hitObject);
    vpOpenPicker(tagged.type, { ...tagged.extra, itemId: tagged.itemId || vpGetDbItemId(tagged.type), targetObj: hitObject });
  }

  // Pointer Down
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return; // Only left click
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

  // Native Click fallback
  canvas.addEventListener('click', e => {
    if (e.button !== 0) return;
    performRaycastPick(e.clientX, e.clientY);
  });

  // Hover Tooltip & Cursor Pointer
  canvas.addEventListener('pointermove', e => {
    if (_vpPickerOpen) {
      if (tooltip) tooltip.classList.add('hidden');
      canvas.style.cursor = 'default';
      return;
    }

    const rect = canvas.getBoundingClientRect();
    _vpMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _vpMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    _vpRaycaster.setFromCamera(_vpMouse, camera);

    const allObjects = [];
    scene.traverse(child => {
      if (child.isMesh && child !== gridHelper && child !== _vpIndicatorMesh) {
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
      const icon = VP_ICONS[foundInfo.type] || '🎨';
      const label = (foundInfo.type || 'item').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      if (tooltipText) tooltipText.textContent = `${icon} Click to customize ${label}`;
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

    _vpHoveredObject = found ? intersects[0]?.object : null;
  });
}

function vpTagBanquetObjects() {
  // Since we already patched the builder, the tagging is handled inline.
  // This function is a no-op placeholder if builders already tag.
}

// ============================================================================
// ⚖️ DATA-DRIVEN GREEDY KNAPSACK OPTIMIZER & CATEGORY BUDGET ALLOCATION
// ============================================================================

let protectedCategories = {
  lockSeatingHardware: true, // Default: Core seating capacity is locked and never compromised!
  chairs: false,
  tables: false,
  stage: false,
  lighting: false,
  walkway: false,
  decor: false
};

let categoryBudgetSplits = {
  seating: 0.45,
  stage_decor: 0.35,
  lighting_walkway: 0.20
};

function getCategoryGroupCost(group) {
  const costData = calculateSceneTotalCost("USD");
  let subtotal = 0;
  costData.lineItems.forEach(item => {
    if (group === "seating" && (item.category === "tables" || item.category === "chairs")) {
      subtotal += item.subtotalUSD;
    } else if (group === "stage_decor" && (item.category === "stage" || item.category === "decor" || item.category === "buffet" || item.category === "flooring")) {
      subtotal += item.subtotalUSD;
    } else if (group === "lighting_walkway" && (item.category === "lighting" || item.category === "walkway")) {
      subtotal += item.subtotalUSD;
    } else if (group === "workstations" && item.category === "office") {
      subtotal += item.subtotalUSD;
    }
  });
  return subtotal;
}

function getDowngradeSteps(state, protectedCats = {}) {
  const steps = [];

  // ==========================================================================
  // BANQUET HALL ARCHETYPE STEPS (ELASTIC SKINS + PRESERVED CAPACITY)
  // ==========================================================================
  if (state.archetype !== "modern_office") {
    const tCount = state.tables.count || 40;
    const cTotalCount = tCount * (state.chairs.countPerTable || 10);

    // ─── 1. CHAIR SASH WRAPS (Elastic Fabric Layer) ───
    const curSash = state.chairs.sashType || "crimson_velvet";
    if (!protectedCats.chairs) {
      if (curSash === "royal_silk") {
        const saving = cTotalCount * (8.0 - 6.0);
        steps.push({
          id: "sash_to_velvet",
          category: "chairs",
          group: "seating",
          label: "Switch Chair Wraps (Royal Silk Sash → Crimson Velvet Tieback)",
          dollarSavingUSD: saving,
          qualityPainScore: 0.8,
          efficiency: saving / 0.8,
          apply: () => {
            state.chairs.sashType = "crimson_velvet";
            state.chairs.sashRate = 6.0;
            state.chairs.sashColor = 7475489;
          }
        });
      } else if (curSash === "crimson_velvet") {
        const saving = cTotalCount * (6.0 - 4.0);
        steps.push({
          id: "sash_to_organza",
          category: "chairs",
          group: "seating",
          label: "Switch Chair Wraps (Crimson Velvet → Golden Organza Sheer)",
          dollarSavingUSD: saving,
          qualityPainScore: 1.0,
          efficiency: saving / 1.0,
          apply: () => {
            state.chairs.sashType = "organza_sheer";
            state.chairs.sashRate = 4.0;
            state.chairs.sashColor = 16766432;
          }
        });
      } else if (curSash === "organza_sheer") {
        const saving = cTotalCount * (4.0 - 2.0);
        steps.push({
          id: "sash_to_standard",
          category: "chairs",
          group: "seating",
          label: "Switch Chair Wraps (Golden Organza → Standard Tailored Poly)",
          dollarSavingUSD: saving,
          qualityPainScore: 1.2,
          efficiency: saving / 1.2,
          apply: () => {
            state.chairs.sashType = "standard_poly";
            state.chairs.sashRate = 2.0;
            state.chairs.sashColor = 16777215;
          }
        });
      }
    }

    // ─── 2. TABLECLOTH WRAPS & FABRIC SKINS (Elastic Color & Material Layer) ───
    const curWrap = state.tables.wrapType || "gold_brocade_zari";
    if (!protectedCats.tables) {
      if (curWrap === "gold_brocade_zari") {
        const saving = tCount * (48.0 - 34.0);
        steps.push({
          id: "wrap_to_sapphire",
          category: "tables",
          group: "seating",
          label: "Switch Tablecloth Wrap (Gold Brocade Zari → Royal Sapphire Satin)",
          dollarSavingUSD: saving,
          qualityPainScore: 1.0,
          efficiency: saving / 1.0,
          apply: () => {
            state.tables.wrapType = "royal_sapphire";
            state.tables.wrapRate = 34.0;
            state.tables.clothColor = 1981066;
            state.tables.wrapRoughness = 0.5;
            state.tables.wrapMetalness = 0.2;
          }
        });
      } else if (curWrap === "royal_sapphire") {
        const saving = tCount * (34.0 - 28.0);
        steps.push({
          id: "wrap_to_crimson",
          category: "tables",
          group: "seating",
          label: "Switch Tablecloth Wrap (Royal Sapphire → Heavy Velvet Crimson)",
          dollarSavingUSD: saving,
          qualityPainScore: 1.1,
          efficiency: saving / 1.1,
          apply: () => {
            state.tables.wrapType = "velvet_crimson";
            state.tables.wrapRate = 28.0;
            state.tables.clothColor = 7475489;
            state.tables.wrapRoughness = 0.75;
            state.tables.wrapMetalness = 0.05;
          }
        });
      } else if (curWrap === "velvet_crimson") {
        const saving = tCount * (28.0 - 18.0);
        steps.push({
          id: "wrap_to_silk",
          category: "tables",
          group: "seating",
          label: "Switch Tablecloth Wrap (Heavy Velvet → Pleated Ivory Silk)",
          dollarSavingUSD: saving,
          qualityPainScore: 1.3,
          efficiency: saving / 1.3,
          apply: () => {
            state.tables.wrapType = "ivory_silk";
            state.tables.wrapRate = 18.0;
            state.tables.clothColor = 16645111;
            state.tables.wrapRoughness = 0.6;
            state.tables.wrapMetalness = 0.1;
          }
        });
      } else if (curWrap === "ivory_silk") {
        const saving = tCount * (18.0 - 8.0);
        steps.push({
          id: "wrap_to_linen",
          category: "tables",
          group: "seating",
          label: "Switch Tablecloth Wrap (Pleated Silk → Crisp Cotton Linen)",
          dollarSavingUSD: saving,
          qualityPainScore: 1.5,
          efficiency: saving / 1.5,
          apply: () => {
            state.tables.wrapType = "cotton_linen";
            state.tables.wrapRate = 8.0;
            state.tables.clothColor = 16777215;
            state.tables.wrapRoughness = 0.9;
            state.tables.wrapMetalness = 0.0;
          }
        });
      }
    }

    // ─── 3. FLORAL BLOOM TIERS (Elastic Botanical Layer) ───
    const curFloral = (state.stage.floralDecor && state.stage.floralDecor.flowerTier) ? state.stage.floralDecor.flowerTier : "dutch_roses_hydrangea";
    if (!protectedCats.decor) {
      if (curFloral === "luxury_peonies") {
        steps.push({
          id: "floral_to_orchids",
          category: "decor",
          group: "stage_decor",
          label: "Tune Floral Tier (Imported Dutch Peonies → Exotic Royal Orchids)",
          dollarSavingUSD: 350.0,
          qualityPainScore: 1.2,
          efficiency: 350.0 / 1.2,
          apply: () => {
            if (!state.stage.floralDecor) state.stage.floralDecor = {};
            state.stage.floralDecor.flowerTier = "exotic_orchids";
            state.stage.floralDecor.flowerType = "exotic_orchids";
            state.stage.floralDecor.primaryColor = 10040319;
          }
        });
      } else if (curFloral === "exotic_orchids") {
        steps.push({
          id: "floral_to_roses",
          category: "decor",
          group: "stage_decor",
          label: "Tune Floral Tier (Royal Orchids → Fresh Dutch Roses & Hydrangea)",
          dollarSavingUSD: 300.0,
          qualityPainScore: 1.4,
          efficiency: 300.0 / 1.4,
          apply: () => {
            if (!state.stage.floralDecor) state.stage.floralDecor = {};
            state.stage.floralDecor.flowerTier = "dutch_roses_hydrangea";
            state.stage.floralDecor.flowerType = "dutch_roses_hydrangea";
            state.stage.floralDecor.primaryColor = 7475489;
          }
        });
      } else if (curFloral === "dutch_roses_hydrangea") {
        steps.push({
          id: "floral_to_carnations",
          category: "decor",
          group: "stage_decor",
          label: "Tune Floral Tier (Dutch Roses → White Carnations & Baby's Breath)",
          dollarSavingUSD: 230.0,
          qualityPainScore: 1.6,
          efficiency: 230.0 / 1.6,
          apply: () => {
            if (!state.stage.floralDecor) state.stage.floralDecor = {};
            state.stage.floralDecor.flowerTier = "carnations_gypsophila";
            state.stage.floralDecor.flowerType = "carnations_gypsophila";
            state.stage.floralDecor.primaryColor = 16777215;
          }
        });
      } else if (curFloral === "carnations_gypsophila") {
        steps.push({
          id: "floral_to_marigold",
          category: "decor",
          group: "stage_decor",
          label: "Tune Floral Tier (White Carnations → Heritage Vedic Marigold & Jasmine)",
          dollarSavingUSD: 100.0,
          qualityPainScore: 1.8,
          efficiency: 100.0 / 1.8,
          apply: () => {
            if (!state.stage.floralDecor) state.stage.floralDecor = {};
            state.stage.floralDecor.flowerTier = "marigold_jasmine";
            state.stage.floralDecor.flowerType = "marigold_jasmine";
            state.stage.floralDecor.primaryColor = 16104971;
          }
        });
      }
    }

    // ─── 4. ARCHITECTURAL LIGHTING PACKAGES (Elastic Lighting Tier) ───
    const curLight = (state.lighting && state.lighting.tier) ? state.lighting.tier : "palace_chandeliers";
    if (!protectedCats.lighting) {
      if (curLight === "palace_chandeliers") {
        steps.push({
          id: "light_to_dmx",
          category: "lighting",
          group: "lighting_walkway",
          label: "Tune Lighting Package (Palace Crystal Chandeliers → Intelligent DMX Moving Beams)",
          dollarSavingUSD: 1200.0,
          qualityPainScore: 1.5,
          efficiency: 1200.0 / 1.5,
          apply: () => {
            state.lighting.tier = "dmx_moving_beams";
            state.chandeliers.style = "modern_rings";
            state.chandeliers.count = 5;
          }
        });
      } else if (curLight === "dmx_moving_beams") {
        steps.push({
          id: "light_to_pinspots",
          category: "lighting",
          group: "lighting_walkway",
          label: "Tune Lighting Package (DMX Moving Beams → Warm Golden Banquet Pinspots)",
          dollarSavingUSD: 750.0,
          qualityPainScore: 1.7,
          efficiency: 750.0 / 1.7,
          apply: () => {
            state.lighting.tier = "golden_pinspots";
            state.chandeliers.style = "classic_crystal";
            state.chandeliers.count = 3;
          }
        });
      } else if (curLight === "golden_pinspots") {
        steps.push({
          id: "light_to_ambient",
          category: "lighting",
          group: "lighting_walkway",
          label: "Tune Lighting Package (Golden Pinspots → Ambient Perimeter LED)",
          dollarSavingUSD: 450.0,
          qualityPainScore: 1.9,
          efficiency: 450.0 / 1.9,
          apply: () => {
            state.lighting.tier = "ambient_led";
            state.chandeliers.style = "classic_crystal";
            state.chandeliers.count = 2;
          }
        });
      }
    }

    // ─── 5. VENUE FLOORING MATERIALS (Elastic Surface Material Layer) ───
    const curFloor = state.room.floorStyle || "italian_white_marble";
    const floorArea = 120; // 120 m² main banquet focal zone
    if (!protectedCats.stage && !protectedCats.decor) {
      if (curFloor === "italian_white_marble" || curFloor === "white_marble") {
        const saving = floorArea * (45.0 - 38.0);
        steps.push({
          id: "floor_to_hardwood",
          category: "stage",
          group: "stage_decor",
          label: "Tune Venue Flooring (Italian Carrara Marble → Artisan Walnut Parquet)",
          dollarSavingUSD: saving,
          qualityPainScore: 1.6,
          efficiency: saving / 1.6,
          apply: () => { state.room.floorStyle = "hardwood_walnut"; }
        });
      } else if (curFloor === "hardwood_walnut" || curFloor === "polished_wood") {
        const saving = floorArea * (38.0 - 30.0);
        steps.push({
          id: "floor_to_floral_carpet",
          category: "stage",
          group: "stage_decor",
          label: "Tune Venue Flooring (Walnut Parquet → Heritage Royal Floral Woven Carpet)",
          dollarSavingUSD: saving,
          qualityPainScore: 1.8,
          efficiency: saving / 1.8,
          apply: () => { state.room.floorStyle = "heritage_floral_carpet"; }
        });
      } else if (curFloor === "heritage_floral_carpet") {
        const saving = floorArea * (30.0 - 22.0);
        steps.push({
          id: "floor_to_red_velvet",
          category: "stage",
          group: "stage_decor",
          label: "Tune Venue Flooring (Heritage Floral → Plush Royal Red Velvet Carpet)",
          dollarSavingUSD: saving,
          qualityPainScore: 2.0,
          efficiency: saving / 2.0,
          apply: () => { state.room.floorStyle = "red_velvet_carpet"; }
        });
      } else if (curFloor === "red_velvet_carpet") {
        const saving = floorArea * (22.0 - 14.0);
        steps.push({
          id: "floor_to_standard_carpet",
          category: "stage",
          group: "stage_decor",
          label: "Tune Venue Flooring (Red Velvet Carpet → Commercial Event Carpet)",
          dollarSavingUSD: saving,
          qualityPainScore: 2.3,
          efficiency: saving / 2.3,
          apply: () => { state.room.floorStyle = "standard_carpet"; }
        });
      }
    }

    // ─── 6. Walkway Material (Inlaid marble -> Red carpet) - Pain: 1.5 ───
    if (!protectedCats.walkway && state.walkway.style !== "red_carpet") {
      const wArea = (state.walkway.width || 4.0) * (state.walkway.length || 32.0);
      const oldRate = state.walkway.style === "wood_runner" ? 36.0 : 55.0;
      const saving = wArea * (oldRate - 22.0);
      if (saving > 0) {
        steps.push({
          id: "walkway_material",
          category: "walkway",
          group: "lighting_walkway",
          label: `Switch Aisle Runner (${(state.walkway.style || '').replace(/_/g, ' ')} → Royal Red Carpet)`,
          dollarSavingUSD: saving,
          qualityPainScore: 1.5,
          efficiency: saving / 1.5,
          apply: () => { state.walkway.style = "red_carpet"; }
        });
      }
    }

    // ─── 7. Walkway Width (Streamline to 2.5m) - Pain: 1.7 ───
    if (!protectedCats.walkway && (state.walkway.width || 4.0) > 2.5) {
      const oldW = state.walkway.width || 4.0;
      const rate = state.walkway.style === "red_carpet" ? 22.0 : 55.0;
      const saving = (oldW - 2.5) * (state.walkway.length || 32.0) * rate;
      if (saving > 0) {
        steps.push({
          id: "walkway_width_25",
          category: "walkway",
          group: "lighting_walkway",
          label: `Streamline Aisle Width (${oldW.toFixed(1)}m → 2.5m)`,
          dollarSavingUSD: saving,
          qualityPainScore: 1.7,
          efficiency: saving / 1.7,
          apply: () => { state.walkway.width = 2.5; }
        });
      }
    }

    // ─── 7b. Walkway Length (Streamline to 20m) - Pain: 1.9 ───
    if (!protectedCats.walkway && (state.walkway.length || 32.0) > 20.0) {
      const oldLen = state.walkway.length || 32.0;
      const rate = state.walkway.style === "red_carpet" ? 22.0 : 55.0;
      const saving = (state.walkway.width || 2.5) * (oldLen - 20.0) * rate;
      if (saving > 0) {
        steps.push({
          id: "walkway_length_20",
          category: "walkway",
          group: "lighting_walkway",
          label: `Streamline Aisle Length (${oldLen.toFixed(0)}m → 20m)`,
          dollarSavingUSD: saving,
          qualityPainScore: 1.9,
          efficiency: saving / 1.9,
          apply: () => { state.walkway.length = 20.0; }
        });
      }
    }

    // ─── 8. Stage Curtains Drop (6.5m -> 4.5m) - Pain: 1.8 ───
    if (!protectedCats.stage && state.stage.curtains && (state.stage.curtains.length || 6.5) > 4.5) {
      const oldLen = state.stage.curtains.length || 6.5;
      const saving = (oldLen - 4.5) * 65.0;
      steps.push({
        id: "curtains_drop_45",
        category: "stage",
        group: "stage_decor",
        label: `Adjust Velvet Stage Drapery Drop (${oldLen}m → 4.5m)`,
        dollarSavingUSD: saving,
        qualityPainScore: 1.8,
        efficiency: saving / 1.8,
        apply: () => { state.stage.curtains.length = 4.5; }
      });
    }

    // ─── 9. Stage Sofa Count (3 -> 1) - Pain: 2.0 ───
    if (!protectedCats.stage && state.stage.sofa && state.stage.sofa.count > 1) {
      const oldCount = state.stage.sofa.count;
      const saving = oldCount === 3 ? (950.0 - 480.0) : (720.0 - 480.0);
      steps.push({
        id: "sofa_count_1",
        category: "stage",
        group: "stage_decor",
        label: `Refine Throne Set to Central Grand Maharaja Loveseat`,
        dollarSavingUSD: saving,
        qualityPainScore: 2.0,
        efficiency: saving / 2.0,
        apply: () => { state.stage.sofa.count = 1; }
      });
    }

    // ─── 10. Stage Platform Footprint (12x6m -> 8x4m -> 6x3.5m) - Pain: 2.5 ───
    if (!protectedCats.stage && (state.stage.width > 8.0 || state.stage.depth > 4.0)) {
      const oldArea = (state.stage.width || 12.0) * (state.stage.depth || 6.0);
      const newArea = 8.0 * 4.0;
      const saving = (oldArea - newArea) * 42.0;
      if (saving > 0) {
        steps.push({
          id: "stage_platform_8x4",
          category: "stage",
          group: "stage_decor",
          label: `Optimize Stage Platform Footprint (${state.stage.width}m×${state.stage.depth}m → 8m×4m)`,
          dollarSavingUSD: saving,
          qualityPainScore: 2.5,
          efficiency: saving / 2.5,
          apply: () => { state.stage.width = 8.0; state.stage.depth = 4.0; }
        });
      }
    } else if (!protectedCats.stage && (state.stage.width > 6.0 || state.stage.depth > 3.5)) {
      const oldArea = (state.stage.width || 8.0) * (state.stage.depth || 4.0);
      const newArea = 6.0 * 3.5;
      const saving = (oldArea - newArea) * 42.0;
      if (saving > 0) {
        steps.push({
          id: "stage_platform_6x35",
          category: "stage",
          group: "stage_decor",
          label: `Optimize Stage Platform Footprint (${state.stage.width}m×${state.stage.depth}m → 6m×3.5m)`,
          dollarSavingUSD: saving,
          qualityPainScore: 2.7,
          efficiency: saving / 2.7,
          apply: () => { state.stage.width = 6.0; state.stage.depth = 3.5; }
        });
      }
    }

    // ─── 11. Chair Model & Variant Downgrades (Preserving 100% Guest Count!) ───
    if (!protectedCats.chairs) {
      if (state.chairs.style === "velvet_armchair") {
        const saving = cTotalCount * (98.0 - 52.0);
        steps.push({
          id: "chair_model_to_chiavari_gold",
          category: "chairs",
          group: "seating",
          label: `Switch Chair Model (Royal Velvet Armchair → Imperial Gold Chiavari)`,
          dollarSavingUSD: saving,
          qualityPainScore: 2.1,
          efficiency: saving / 2.1,
          apply: () => {
            state.chairs.style = "chiavari";
            state.chairs.frameColor = 0xd4af37;
            const curCurtain = state.stage?.curtainColor;
            if (curCurtain === 0x1e3a8a) state.chairs.cushionColor = 0x1e3a8a;
            else if (curCurtain === 0x143622) state.chairs.cushionColor = 0x143622;
            else if (curCurtain === 0xc97a7e) state.chairs.cushionColor = 0xc97a7e;
            else state.chairs.cushionColor = 7475489;
          }
        });
      } else if (state.chairs.style === "crossback") {
        const saving = cTotalCount * (61.0 - 35.0);
        steps.push({
          id: "chair_model_to_chiavari_silver",
          category: "chairs",
          group: "seating",
          label: `Switch Chair Model (French Crossback Wood → Chiavari Chrome Silver)`,
          dollarSavingUSD: saving,
          qualityPainScore: 2.3,
          efficiency: saving / 2.3,
          apply: () => {
            state.chairs.style = "chiavari";
            state.chairs.frameColor = 0xc0c0c0;
            const curCurtain = state.stage?.curtainColor;
            if (curCurtain === 0x1e3a8a) state.chairs.cushionColor = 0x1e3a8a;
            else if (curCurtain === 0x143622) state.chairs.cushionColor = 0x143622;
            else if (curCurtain === 0xc97a7e) state.chairs.cushionColor = 0xc97a7e;
            else state.chairs.cushionColor = 16645111;
          }
        });
      } else if (state.chairs.style === "chiavari" && state.chairs.frameColor === 13938487) {
        // Gold Leaf -> Matte Black Onyx
        const saving = cTotalCount * (52.0 - 40.0);
        steps.push({
          id: "chair_frame_onyx",
          category: "chairs",
          group: "seating",
          label: `Switch Chair Finish (Imperial Gold Leaf → Sleek Matte Black Onyx)`,
          dollarSavingUSD: saving,
          qualityPainScore: 2.4,
          efficiency: saving / 2.4,
          apply: () => {
            state.chairs.frameColor = 0x1c1917;
          }
        });
      } else if (state.chairs.style === "chiavari" && state.chairs.frameColor === 0x1c1917) {
        // Matte Black Onyx -> Value Chrome Silver
        const saving = cTotalCount * (40.0 - 35.0);
        steps.push({
          id: "chair_frame_chrome_silver",
          category: "chairs",
          group: "seating",
          label: `Switch Chair Finish (Matte Black Onyx → Polished Chrome Silver)`,
          dollarSavingUSD: saving,
          qualityPainScore: 2.6,
          efficiency: saving / 2.6,
          apply: () => {
            state.chairs.frameColor = 0xc0c0c0;
            const curCurtain = state.stage?.curtainColor;
            if (curCurtain === 0x1e3a8a) state.chairs.cushionColor = 0x1e3a8a;
            else if (curCurtain === 0x143622) state.chairs.cushionColor = 0x143622;
            else if (curCurtain === 0xc97a7e) state.chairs.cushionColor = 0xc97a7e;
            else state.chairs.cushionColor = 16645111;
          }
        });
      }
    }

    // ─── 12. Table Model Size Scaling (Preserving 100% Table Count!) ───
    if (!protectedCats.tables) {
      const curRad = state.tables.radius || 0.9;
      if (curRad >= 2.4) {
        const saving = tCount * (160.0 - 95.0);
        steps.push({
          id: "table_scale_to_executive",
          category: "tables",
          group: "seating",
          label: `Scale Table Dimensions (Grand Imperial 2.6m → Executive Banquet 1.8m)`,
          dollarSavingUSD: saving,
          qualityPainScore: 2.5,
          efficiency: saving / 2.5,
          apply: () => {
            state.tables.radius = 1.8;
          }
        });
      } else if (curRad >= 1.6) {
        const saving = tCount * (95.0 - 45.0);
        steps.push({
          id: "table_scale_to_standard",
          category: "tables",
          group: "seating",
          label: `Scale Table Dimensions (Executive Banquet 1.8m → Standard Banquet 0.9m)`,
          dollarSavingUSD: saving,
          qualityPainScore: 2.8,
          efficiency: saving / 2.8,
          apply: () => {
            state.tables.radius = 0.9;
          }
        });
      }
    }
  }

  // ==========================================================================
  // MODERN OFFICE ARCHETYPE STEPS
  // ==========================================================================
  else {
    state.office = state.office || {};
    if (!protectedCats.decor && state.office.hasFountain !== false) {
      steps.push({
        id: "office_fountain",
        category: "office",
        group: "workstations",
        label: "Streamline Biophilic Feature (Remove Corner Fountain)",
        dollarSavingUSD: 850.0,
        qualityPainScore: 1.5,
        efficiency: 850.0 / 1.5,
        apply: () => { state.office.hasFountain = false; }
      });
    }

    if (!protectedCats.chairs && state.office.chairFinish !== "breathable_mesh") {
      const count = state.office.chairCount || 10;
      steps.push({
        id: "office_chair_mesh",
        category: "office",
        group: "workstations",
        label: "Switch Executive Chairs to Breathable Ergonomic Mesh",
        dollarSavingUSD: count * 40.0,
        qualityPainScore: 2.0,
        efficiency: (count * 40.0) / 2.0,
        apply: () => { state.office.chairFinish = "breathable_mesh"; }
      });
    }

    if (!protectedCats.tables && (state.office.deskCount || 6) > 4) {
      steps.push({
        id: "office_desk_count_4",
        category: "office",
        group: "workstations",
        label: "Reconfigure Open-Plan Workstations (6 → 4 Desks)",
        dollarSavingUSD: 2 * 280.0,
        qualityPainScore: 4.2,
        efficiency: 560.0 / 4.2,
        apply: () => { state.office.deskCount = 4; }
      });
    }
  }

  return steps;
}

function runGreedyKnapsack(targetUSD, currency, protectedCats = {}, allowedGroups = null) {
  const logs = [];
  let maxIterations = 25;

  while (maxIterations-- > 0) {
    const currentCost = calculateSceneTotalCost("USD").totalUSD;
    if (currentCost <= targetUSD) break;

    let steps = getDowngradeSteps(sceneState, protectedCats);
    if (allowedGroups) {
      steps = steps.filter(s => allowedGroups.includes(s.group));
    }

    if (steps.length === 0) break;

    // Sort by efficiency descending (highest dollar saved per unit of pain!)
    steps.sort((a, b) => b.efficiency - a.efficiency);

    const bestStep = steps[0];
    if (bestStep.dollarSavingUSD <= 0) break;

    bestStep.apply();
    logs.push(`${bestStep.label} (Saved ${formatPrice(bestStep.dollarSavingUSD, currency)})`);
  }

  return logs;
}

function optimizeWithCategoryBudgets(totalTargetUSD, currency, strategy) {
  const logs = [];
  const groups = sceneState.archetype === "modern_office"
    ? ["workstations"]
    : ["lighting_walkway", "stage_decor", "seating"];

  const categoryBudgets = {
    seating: totalTargetUSD * (categoryBudgetSplits.seating || 0.45),
    stage_decor: totalTargetUSD * (categoryBudgetSplits.stage_decor || 0.35),
    lighting_walkway: totalTargetUSD * (categoryBudgetSplits.lighting_walkway || 0.20),
    workstations: totalTargetUSD
  };

  // PASS 1: Optimize each category group against its allocated sub-budget
  for (let grp of groups) {
    const grpTarget = categoryBudgets[grp];
    const grpCost = getCategoryGroupCost(grp);
    if (grpCost > grpTarget) {
      const pass1Logs = runGreedyKnapsack(grpTarget, currency, protectedCategories, [grp]);
      logs.push(...pass1Logs);
    }
  }

  // PASS 2: Cross-Category Surplus Reallocation (Pool surpluses to close any remaining deficits)
  let totalCost = calculateSceneTotalCost("USD").totalUSD;
  if (totalCost > totalTargetUSD) {
    const pass2Logs = runGreedyKnapsack(totalTargetUSD, currency, protectedCategories, null);
    logs.push(...pass2Logs);
  }

  return logs;
}

// ============================================================================
// 🎨 STRATEGY CONFIGURATION & COLOR TEMPLATE HARMONIZATION
// ============================================================================
function configureSceneByStrategy(strategy, targetUSD, currency) {
  const logs = [];
  
  // 1. Select & Apply Coordinated AI Color Template based on strategy tier
  let templateId = "sapphire_silver_elegance";
  if (strategy === "economy") {
    templateId = (sceneState.theme && sceneState.theme.includes("vedic")) ? "vedic_saffron_marigold" : "blush_rose_pearl";
  } else if (strategy === "luxury") {
    templateId = (sceneState.theme && sceneState.theme.includes("emerald")) ? "emerald_champagne_brass" : "royal_crimson_gold";
  } else {
    templateId = "sapphire_silver_elegance";
  }

  applyColorTemplate(templateId, false);
  const tpl = AI_COLOR_TEMPLATES.find(t => t.id === templateId);
  if (tpl) {
    logs.push(`Applied AI Color Template: "${tpl.name}" (${tpl.vibe})`);
  }

  // 2. Hardware / Material Specifications (100% Fixed Seating Capacity Preserved)
  if (strategy === "economy") {
    // Economy Tier: Crisp Cotton Linen wraps ($8/table), Chrome Silver chairs ($35/chair), 3x LED Modern Rings ($960), Loveseat ($480), Ambient LED ($400)
    sceneState.tables.radius = 0.9;
    sceneState.tables.wrapType = "cotton_linen";
    sceneState.tables.clothColor = tpl ? (tpl.swatches.find(s => s.role === 'Base')?.color || 0xfffdf9) : 0xfffdf9;

    sceneState.chairs.model = "standard_banquet";
    sceneState.chairs.frameColor = 0xc0c0c0; // Chrome Silver
    sceneState.chairs.sashType = "standard_poly";

    sceneState.chandeliers.style = "modern_rings";
    sceneState.chandeliers.count = 3;

    sceneState.stage.sofa = sceneState.stage.sofa || {};
    sceneState.stage.sofa.count = 1;

    sceneState.lighting = { tier: "ambient_led" };
    sceneState.floralDecor = { flowerTier: "carnations_gypsophila", flowerType: "carnations_gypsophila" };

    logs.push(`Economy Strategy: Preserved 100% seating capacity with Cotton Linen wraps ($8), Chrome Silver chairs ($35), and 3x LED Modern Rings ($960)`);
  } else if (strategy === "luxury") {
    // Luxury Tier: VIP 1.8m banquet tables ($95), Gold Brocade Zari ($48), Imperial Gold chairs ($52-$98), 7x Cascading Chandeliers ($3,150), 3-Piece Maharaja Throne ($950)
    sceneState.tables.radius = 1.8;
    sceneState.tables.wrapType = "gold_brocade_zari";
    sceneState.tables.clothColor = tpl ? (tpl.swatches.find(s => s.role === 'Accent')?.color || 0x721121) : 0x721121;

    sceneState.chairs.model = "chiavari";
    sceneState.chairs.frameColor = 0xd4af37; // Imperial Gold
    sceneState.chairs.sashType = "gold_organza";

    sceneState.chandeliers.style = "cascading";
    sceneState.chandeliers.count = 7;

    sceneState.stage.sofa = sceneState.stage.sofa || {};
    sceneState.stage.sofa.count = 3;

    sceneState.lighting = { tier: "palace_chandeliers" };
    sceneState.floralDecor = { flowerTier: "dutch_roses_hydrangea", flowerType: "dutch_roses_hydrangea" };

    logs.push(`Royal Luxury Strategy: VIP 1.8m banquet tables, Gold Brocade Zari ($48), 7x Cascading Crystal Chandeliers ($3,150), and 3-Piece Maharaja Throne ($950)`);
  } else {
    // Balanced Tier: 1.2m banquet tables, Pleated Silk wraps ($18), Gold Chiavari chairs ($52), 5x Cascading Chandeliers ($2,250), Double Thrones ($720)
    sceneState.tables.radius = 1.2;
    sceneState.tables.wrapType = "ivory_silk";
    sceneState.tables.clothColor = tpl ? (tpl.swatches.find(s => s.role === 'Base')?.color || 0xfdfbf7) : 0xfdfbf7;

    sceneState.chairs.model = "chiavari";
    sceneState.chairs.frameColor = 0xd4af37;
    sceneState.chairs.sashType = "gold_organza";

    sceneState.chandeliers.style = "cascading";
    sceneState.chandeliers.count = 5;

    sceneState.stage.sofa = sceneState.stage.sofa || {};
    sceneState.stage.sofa.count = 2;

    sceneState.lighting = { tier: "golden_pinspots" };
    sceneState.floralDecor = { flowerTier: "dutch_roses_hydrangea", flowerType: "dutch_roses_hydrangea" };

    logs.push(`Balanced Strategy: Pleated Silk wraps ($18), Gold Chiavari chairs ($52), 5x Cascading Crystal Chandeliers ($2,250), and Double Imperial Thrones ($720)`);
  }

  ensureSpatialCoordinates(true);
  return logs;
}

// ============================================================================
// 🤝 INTERACTIVE TRADE-OFF NEGOTIATION LOOP (OPTIONS GENERATOR)
// ============================================================================
function generateTradeoffOptions(targetBudget, currency) {
  const targetUSD = currency === "INR" ? targetBudget / USD_TO_INR : targetBudget;
  const savedState = JSON.parse(JSON.stringify(sceneState));
  const tCount = sceneState.tables.count || 40;
  const cCount = sceneState.chairs.countPerTable || 10;
  const totalGuests = tCount * cCount;

  // PLAN A: Max Guest Seating (Economy Tier + Preserved Seating + Economy Color Template)
  const stateA = JSON.parse(JSON.stringify(savedState));
  sceneState = stateA;
  const logsA = configureSceneByStrategy("economy", targetUSD, currency);
  const costA = calculateSceneTotalCost("USD").totalUSD;
  const deltaA = Math.abs(costA - targetUSD);
  const descA = `AI Strategy: Strictly safeguards 100% capacity for all ${totalGuests} guests across ${tCount} tables. Streamlines to breathable Cotton Linen wraps ($8/table), Chrome Silver seating ($35), and 3x LED Modern Rings ($960). Saves ${formatPrice(deltaA, currency)} vs budget limit.`;

  // PLAN B: Luxury Aesthetics (Royal Luxury Tier + 7x Chandeliers + Luxury Color Template)
  const stateB = JSON.parse(JSON.stringify(savedState));
  sceneState = stateB;
  const logsB = configureSceneByStrategy("luxury", targetUSD, currency);
  const costB = calculateSceneTotalCost("USD").totalUSD;
  const descB = `AI Strategy: Opulent royal palace atmosphere for ${totalGuests} guests with VIP 1.8m Executive tables, heavy Gold Brocade Zari ($48), 7x Cascading Crystal chandeliers ($3,150), and 3-Piece Maharaja Throne ($950).`;

  // PLAN C: Balanced Smart Fit (Balanced Tier + Silk Wraps + Balanced Color Template)
  const stateC = JSON.parse(JSON.stringify(savedState));
  sceneState = stateC;
  const logsC = configureSceneByStrategy("balanced", targetUSD, currency);
  const costC = calculateSceneTotalCost("USD").totalUSD;
  const descC = `AI Strategy: Balanced elegance: Pleated Silk wraps ($18) with gold sashes, Gold Chiavari chairs ($52), 5x Cascading Crystal chandeliers ($2,250), and Double Imperial Thrones ($720) for ${totalGuests} guests.`;

  // Restore original state
  sceneState = savedState;
  ensureSpatialCoordinates(true);
  renderSceneFromState();

  return [
    { id: "capacity", title: "👥 Plan A: Max Seating", badge: "CAPACITY FIRST", costUSD: costA, desc: descA, state: stateA, logs: logsA, colorTemplateId: "blush_rose_pearl" },
    { id: "luxury", title: "💎 Plan B: Luxury Aesthetics", badge: "LUXURY FIRST", costUSD: costB, desc: descB, state: stateB, logs: logsB, colorTemplateId: "royal_crimson_gold" },
    { id: "balanced", title: "⚖️ Plan C: Balanced Fit", badge: "RECOMMENDED", costUSD: costC, desc: descC, state: stateC, logs: logsC, colorTemplateId: "sapphire_silver_elegance" }
  ];
}

function renderTradeoffCards(options, currency, targetBudget = userTargetBudget) {
  const box = document.getElementById('ai-tradeoff-box');
  const container = document.getElementById('tradeoff-cards-container');
  if (!box || !container) return;

  container.innerHTML = '';
  options.forEach((opt, idx) => {
    const card = document.createElement('div');
    card.className = `tradeoff-plan-card ${idx === 2 ? 'active' : ''}`;
    card.dataset.planId = opt.id;
    card.innerHTML = `
      <div class="tradeoff-plan-top">
        <span class="tradeoff-plan-title">${opt.title}</span>
        <span class="tradeoff-plan-cost">${formatPrice(opt.costUSD, currency)}</span>
      </div>
      <div class="tradeoff-plan-desc">${opt.desc}</div>
    `;

    card.addEventListener('click', () => {
      document.querySelectorAll('.tradeoff-plan-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      applyTradeoffPlan(opt, currency);
    });

    container.appendChild(card);
  });

  box.classList.remove('hidden');

  // ✨ Real-Time Groq LLM Dynamic Strategy Enrichment
  const badgeText = document.getElementById('tradeoff-ai-badge-text');
  if (badgeText) badgeText.textContent = "✨ Groq AI Generating Contextual Advice...";

  fetch('/api/ai-tradeoffs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      target_budget: targetBudget,
      currency: currency,
      current_scene_state: {
        tables: { count: sceneState.tables.count, radius: sceneState.tables.radius },
        chairs: { countPerTable: sceneState.chairs.countPerTable, frameColor: sceneState.chairs.frameColor },
        stage: { curtainColor: sceneState.stage.curtainColor },
        chandeliers: { style: sceneState.chandeliers.style, count: sceneState.chandeliers.count },
        room: { floorStyle: sceneState.room.floorStyle },
        theme: sceneState.theme || "Grand Banquet"
      }
    })
  })
  .then(res => res.json())
  .then(json => {
    if (json && json.status === 'success' && json.data && json.data.plans) {
      json.data.plans.forEach(aiPlan => {
        const opt = options.find(o => o.id === aiPlan.id);
        if (opt) {
          if (aiPlan.desc) opt.desc = aiPlan.desc;
          if (aiPlan.title) opt.title = aiPlan.title;
          if (aiPlan.ai_highlights && Array.isArray(aiPlan.ai_highlights)) {
            opt.logs = aiPlan.ai_highlights;
          }
          if (aiPlan.color_template) {
            opt.colorTemplateId = aiPlan.color_template;
          }

          const card = container.querySelector(`[data-plan-id="${aiPlan.id}"]`);
          if (card) {
            const titleEl = card.querySelector('.tradeoff-plan-title');
            const descEl = card.querySelector('.tradeoff-plan-desc');
            if (titleEl && aiPlan.title) titleEl.textContent = aiPlan.title;
            if (descEl && aiPlan.desc) descEl.textContent = aiPlan.desc;
          }
        }
      });
      if (badgeText) badgeText.textContent = "✨ AI Tailored by Llama-3.3-70B";
    }
  })
  .catch(err => {
    console.warn("[GROQ TRADEOFF CLIENT] Fallback to local dynamic generator:", err);
    if (badgeText) badgeText.textContent = "✨ AI Dynamic Engine Active";
  });
}

function applyTradeoffPlan(plan, currency) {
  sceneState = JSON.parse(JSON.stringify(plan.state));

  // Apply coordinated color template if specified by AI
  if (plan.colorTemplateId) {
    applyColorTemplate(plan.colorTemplateId, false);
  }

  ensureSpatialCoordinates(true);
  renderSceneFromState();
  updateUIStats();
  syncDimensionSlidersFromState();
  updateBudgetUI();

  const finalCost = calculateSceneTotalCost("USD").totalUSD;
  showGlobalToast("⚡ Trade-Off Applied", `Applied ${plan.title}: Venue updated to ${formatPrice(finalCost, currency)}`);

  const rationaleBox = document.getElementById('ai-rationale-box');
  const rationaleContent = document.getElementById('ai-rationale-content');
  if (rationaleBox && rationaleContent) {
    let html = `<strong>⚡ Applied ${plan.title} (${formatPrice(finalCost, currency)}):</strong><ul>`;
    plan.logs.forEach(l => { html += `<li>• ${l}</li>`; });
    html += `</ul>`;
    rationaleContent.innerHTML = html;
    rationaleBox.classList.remove('hidden');
  }
}

function optimizeSceneToBudget(targetBudget, currency = activeCurrency, strategy = currentBudgetStrategy) {
  const targetUSD = currency === "INR" ? (targetBudget / USD_TO_INR) : targetBudget;
  const initialCost = calculateSceneTotalCost("USD").totalUSD;
  const logs = [];

  console.log(`[AI BUDGET OPTIMIZER - DATA DRIVEN] Target: $${targetUSD.toFixed(0)} | Initial: $${initialCost.toFixed(0)} | Strategy: ${strategy}`);

  // 1. Apply selected Strategy specifications & coordinated Color Template
  const stratLogs = configureSceneByStrategy(strategy, targetUSD, currency);
  logs.push(...stratLogs);

  // 2. Fine-tune with knapsack if initial target constraint requires further adjustments
  const currentCost = calculateSceneTotalCost("USD").totalUSD;
  if (currentCost > targetUSD && strategy === "economy") {
    const optLogs = optimizeWithCategoryBudgets(targetUSD, currency, strategy);
    logs.push(...optLogs);
  }

  // 3. Always generate & display the 3 differentiated Trade-Off plans
  const tradeoffOptions = generateTradeoffOptions(targetBudget, currency);
  renderTradeoffCards(tradeoffOptions, currency);

  ensureSpatialCoordinates(true);
  renderSceneFromState();
  updateUIStats();
  syncDimensionSlidersFromState();
  updateBudgetUI();

  const finalCost = calculateSceneTotalCost("USD").totalUSD;
  const isWithin = finalCost <= targetUSD;
  const variance = Math.abs(finalCost - targetUSD);

  const harmony = calculateAestheticHarmonyScore();
  const summary = isWithin
    ? `⚡ AI Adjusted Scene to ${formatPrice(finalCost, currency)} (${formatPrice(variance, currency)} within budget limit)! Color Harmony: ${harmony.score}% (${harmony.verdict})`
    : `⚡ AI Optimized Scene to ${formatPrice(finalCost, currency)} (Closest fit to budget)! Color Harmony: ${harmony.score}% (${harmony.verdict})`;

  const rationaleBox = document.getElementById('ai-rationale-box');
  const rationaleContent = document.getElementById('ai-rationale-content');
  if (rationaleBox && rationaleContent) {
    let html = `<strong>${summary}</strong><ul>`;
    logs.forEach(l => { html += `<li>• ${l}</li>`; });
    html += `</ul>`;
    rationaleContent.innerHTML = html;
    rationaleBox.classList.remove('hidden');
  }

  return {
    initialCostUSD: initialCost,
    finalCostUSD: finalCost,
    isWithin: isWithin,
    summary: summary,
    logs: logs
  };
}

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

  const diff = currentCost - target;
  if (diff > 0) {
    const diffStr = `+${formatPrice(diff / (activeCurrency === 'INR' ? USD_TO_INR : 1.0), activeCurrency)} Over`;
    if (heroDelta) {
      heroDelta.textContent = diffStr;
      heroDelta.className = 'budget-delta-badge positive';
      heroDelta.style.background = 'rgba(239, 68, 68, 0.2)';
      heroDelta.style.color = '#f87171';
      heroDelta.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    }
    if (statDelta) {
      statDelta.textContent = `(${diffStr})`;
      statDelta.style.color = '#f87171';
    }
    if (varianceText) {
      varianceText.textContent = `⚠️ Over Budget by ${formatPrice(diff / (activeCurrency === 'INR' ? USD_TO_INR : 1.0), activeCurrency)}`;
      varianceText.style.color = '#f87171';
    }
  } else {
    const diffStr = `${formatPrice(Math.abs(diff) / (activeCurrency === 'INR' ? USD_TO_INR : 1.0), activeCurrency)} Surplus`;
    if (heroDelta) {
      heroDelta.textContent = `✅ ${diffStr}`;
      heroDelta.className = 'budget-delta-badge negative';
      heroDelta.style.background = 'rgba(34, 197, 94, 0.2)';
      heroDelta.style.color = '#4ade80';
      heroDelta.style.borderColor = 'rgba(34, 197, 94, 0.4)';
    }
    if (statDelta) {
      statDelta.textContent = `(✅ ${diffStr})`;
      statDelta.style.color = '#4ade80';
    }
    if (varianceText) {
      varianceText.textContent = `✅ Within Budget (${diffStr} remaining)`;
      varianceText.style.color = '#4ade80';
    }
  }

  // Update Category Sub-Budget Allocations
  const totalTargetUSD = activeCurrency === 'INR' ? (target / USD_TO_INR) : target;
  const seatingAllocUSD = totalTargetUSD * (categoryBudgetSplits.seating || 0.45);
  const stageAllocUSD = totalTargetUSD * (categoryBudgetSplits.stage_decor || 0.35);
  const lightingAllocUSD = totalTargetUSD * (categoryBudgetSplits.lighting_walkway || 0.20);

  const seatingCostUSD = getCategoryGroupCost("seating");
  const stageCostUSD = getCategoryGroupCost("stage_decor");
  const lightingCostUSD = getCategoryGroupCost("lighting_walkway");

  const elSeat = document.getElementById('cat-alloc-seating');
  const barSeat = document.getElementById('cat-bar-seating');
  if (elSeat) elSeat.textContent = `${formatPrice(seatingCostUSD, activeCurrency)} / ${formatPrice(seatingAllocUSD, activeCurrency)}`;
  if (barSeat) {
    const p = seatingAllocUSD > 0 ? Math.min(100, Math.round((seatingCostUSD / seatingAllocUSD) * 100)) : 100;
    barSeat.style.width = `${p}%`;
    barSeat.style.background = (seatingCostUSD > seatingAllocUSD) ? '#ef4444' : '#4ade80';
  }

  const elStage = document.getElementById('cat-alloc-stage');
  const barStage = document.getElementById('cat-bar-stage');
  if (elStage) elStage.textContent = `${formatPrice(stageCostUSD, activeCurrency)} / ${formatPrice(stageAllocUSD, activeCurrency)}`;
  if (barStage) {
    const p = stageAllocUSD > 0 ? Math.min(100, Math.round((stageCostUSD / stageAllocUSD) * 100)) : 100;
    barStage.style.width = `${p}%`;
    barStage.style.background = (stageCostUSD > stageAllocUSD) ? '#ef4444' : '#4ade80';
  }

  const elLight = document.getElementById('cat-alloc-lighting');
  const barLight = document.getElementById('cat-bar-lighting');
  if (elLight) elLight.textContent = `${formatPrice(lightingCostUSD, activeCurrency)} / ${formatPrice(lightingAllocUSD, activeCurrency)}`;
  if (barLight) {
    const p = lightingAllocUSD > 0 ? Math.min(100, Math.round((lightingCostUSD / lightingAllocUSD) * 100)) : 100;
    barLight.style.width = `${p}%`;
    barLight.style.background = (lightingCostUSD > lightingAllocUSD) ? '#ef4444' : '#4ade80';
  }

  // Sync Category Protect Chips UI
  document.querySelectorAll('.btn-protect-chip').forEach(chip => {
    const cat = chip.dataset.cat;
    chip.classList.toggle('active', !!protectedCategories[cat]);
  });

  renderReceiptTable(costData);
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
      <td><strong>${item.name}</strong></td>
      <td style="color: rgba(255,255,255,0.6);">${item.specs}</td>
      <td class="receipt-num">${formatPrice(item.unitRateUSD, activeCurrency)}</td>
      <td class="receipt-num">${item.count}</td>
      <td class="receipt-num" style="color: #4ade80;">${formatPrice(item.subtotalUSD, activeCurrency)}</td>
    `;
    tbody.appendChild(tr);
  });

  tfoot.innerHTML = `
    <tr>
      <td colspan="4"><strong>GRAND TOTAL ESTIMATED VENUE COST</strong></td>
      <td class="receipt-num" style="font-size: 13px; font-weight: 800; color: #4ade80;">${formatPrice(data.totalUSD, activeCurrency)}</td>
    </tr>
  `;
}

function renderCatalogTab() {
  const container = document.getElementById('catalog-items-container');
  if (!container) return;
  container.innerHTML = '';

  const db = itemCatalogDB || DEFAULT_CATALOG_DB;
  const items = db.items || {};

  Object.values(items).forEach(item => {
    const card = document.createElement('div');
    card.className = 'catalog-item-card';

    let variantsHtml = '';
    if (item.dimension_variants && item.dimension_variants.length > 0) {
      variantsHtml = '<div class="catalog-variants-row">' +
        item.dimension_variants.map(v => `<span class="variant-pill">${v.name}</span>`).join('') +
        '</div>';
    } else if (item.variants && item.variants.length > 0) {
      variantsHtml = '<div class="catalog-variants-row">' +
        item.variants.map(v => `<span class="variant-pill">${v.name}: $${v.price_usd || v.price}</span>`).join('') +
        '</div>';
    }

    let formulaHtml = '';
    if (item.pricing && item.pricing.formula) {
      formulaHtml = `<div class="catalog-formula-box">📐 Formula: ${item.pricing.formula}</div>`;
    } else if (item.pricing && item.pricing.base_price_usd) {
      formulaHtml = `<div class="catalog-formula-box">💵 Base Price: $${item.pricing.base_price_usd}</div>`;
    }

    card.innerHTML = `
      <div class="catalog-item-top">
        <div class="catalog-title-group">
          <span class="catalog-icon">${item.category === 'tables' ? '🍽️' : (item.category === 'chairs' ? '🪑' : (item.category === 'lighting' ? '✨' : '👑'))}</span>
          <div>
            <h4>${item.name}</h4>
            <span class="catalog-cat-badge">${item.category || 'VENUE'}</span>
          </div>
        </div>
      </div>
      <p class="catalog-desc">${item.description || ''}</p>
      ${variantsHtml}
      ${formulaHtml}
    `;
    container.appendChild(card);
  });
}

function syncDimensionSlidersFromState() {
  const r = sceneState.tables.radius || 0.9;
  const sRadius = document.getElementById('slider-table-radius');
  const vRadius = document.getElementById('val-table-radius');
  const pTable = document.getElementById('price-table-unit');
  if (sRadius) sRadius.value = r;
  if (vRadius) vRadius.textContent = `${r.toFixed(2)}m (${(r * 2).toFixed(1)}m dia)`;
  if (pTable) pTable.textContent = `${formatPrice(calculateTableUnitPrice(r, sceneState.tables.clothColor), activeCurrency)} / table`;

  const tCount = sceneState.tables.count || 40;
  const sTCount = document.getElementById('slider-table-count');
  const vTCount = document.getElementById('val-table-count');
  if (sTCount) sTCount.value = tCount;
  if (vTCount) vTCount.textContent = `${tCount} Tables`;

  const cCount = sceneState.chairs.countPerTable || 10;
  const sCCount = document.getElementById('slider-chair-count');
  const vCCount = document.getElementById('val-chair-count');
  const pChair = document.getElementById('price-chair-unit');
  if (sCCount) sCCount.value = cCount;
  if (vCCount) vCCount.textContent = `${cCount} Chairs`;
  if (pChair) pChair.textContent = `${formatPrice(calculateChairUnitPrice(sceneState.chairs.style, sceneState.chairs.frameColor, sceneState.chairs.cushionColor), activeCurrency)} / chair`;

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
  if (pStage) pStage.textContent = `${formatPrice(450.0 + (stgW * stgD * 42.0) + 180.0, activeCurrency)} stage`;

  const curtLen = (sceneState.stage.curtains && sceneState.stage.curtains.length) ? sceneState.stage.curtains.length : 6.5;
  const sCurt = document.getElementById('slider-curtain-length');
  const vCurt = document.getElementById('val-curtain-length');
  const pCurt = document.getElementById('price-curtain-total');
  if (sCurt) sCurt.value = curtLen;
  if (vCurt) vCurt.textContent = `${curtLen.toFixed(1)}m drop`;
  if (pCurt) pCurt.textContent = `${formatPrice(300.0 + (curtLen * 65.0), activeCurrency)} drapes`;

  const chCount = sceneState.chandeliers.count || 5;
  const sCh = document.getElementById('slider-chandelier-count');
  const vCh = document.getElementById('val-chandelier-count');
  const pCh = document.getElementById('price-chandelier-unit');
  if (sCh) sCh.value = chCount;
  if (vCh) vCh.textContent = `${chCount} Jhumer`;
  if (pCh) pCh.textContent = `${formatPrice(sceneState.chandeliers.style === 'modern_rings' ? 320.0 : 450.0, activeCurrency)} / unit`;

  const wwW = sceneState.walkway.width || 4.0;
  const sWw = document.getElementById('slider-walkway-width');
  const vWw = document.getElementById('val-walkway-width');
  const pWw = document.getElementById('price-walkway-total');
  if (sWw) sWw.value = wwW;
  if (vWw) vWw.textContent = `${wwW.toFixed(1)}m`;
  if (pWw) pWw.textContent = `${formatPrice(wwW * 32.0 * 55.0, activeCurrency)} runner`;
}

function setCurrency(curr) {
  if (curr === activeCurrency) return;
  const oldCurr = activeCurrency;
  activeCurrency = curr;

  if (curr === "INR" && oldCurr === "USD") {
    userTargetBudget = Math.round(userTargetBudget * USD_TO_INR);
  } else if (curr === "USD" && oldCurr === "INR") {
    userTargetBudget = Math.round(userTargetBudget / USD_TO_INR);
  }

  const input = document.getElementById('input-target-budget');
  if (input) input.value = userTargetBudget;

  const symLabel = document.getElementById('curr-symbol-label');
  if (symLabel) symLabel.textContent = curr === "INR" ? "₹" : "$";

  renderQuickChips();
  updateBudgetUI();
  syncDimensionSlidersFromState();
}

function renderQuickChips() {
  const container = document.getElementById('target-quick-chips');
  if (!container) return;
  container.innerHTML = '';

  const presets = activeCurrency === "INR"
    ? [
        { label: "₹5 Lakh", val: 500000 },
        { label: "₹10 Lakh", val: 1000000 },
        { label: "₹15 Lakh", val: 1500000 },
        { label: "₹25 Lakh", val: 2500000 },
        { label: "₹40 Lakh", val: 4000000 }
      ]
    : [
        { label: "$8,000", val: 8000 },
        { label: "$12,000", val: 12000 },
        { label: "$15,000", val: 15000 },
        { label: "$20,000", val: 20000 },
        { label: "$30,000", val: 30000 },
        { label: "$50,000", val: 50000 }
      ];

  presets.forEach(p => {
    const chip = document.createElement('button');
    chip.className = `b-chip ${userTargetBudget === p.val ? 'active' : ''}`;
    chip.textContent = p.label;
    chip.addEventListener('click', () => {
      userTargetBudget = p.val;
      const input = document.getElementById('input-target-budget');
      if (input) input.value = p.val;
      renderQuickChips();
      updateBudgetUI();
    });
    container.appendChild(chip);
  });
}

function setupBudgetEventListeners() {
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

      if (tabKey === 'dimensions') syncDimensionSlidersFromState();
      if (tabKey === 'catalog') renderCatalogTab();
      if (tabKey === 'quote') renderReceiptTable();
    });
  });

  // Currency Toggle
  document.querySelectorAll('.curr-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.curr-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const newCurr = btn.dataset.currency;
      setCurrency(newCurr);
    });
  });

  // Strategy Selector
  document.querySelectorAll('.strat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.strat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentBudgetStrategy = btn.dataset.strategy;
      const opt = optimizeSceneToBudget(userTargetBudget, activeCurrency, currentBudgetStrategy);
      showGlobalToast(
        "⚡ Strategy Applied",
        `Switched to ${btn.textContent.trim()} Strategy: ${formatPrice(opt.finalCostUSD, activeCurrency)}`
      );
    });
  });

  // Category Protection Toggle Chips
  document.querySelectorAll('.btn-protect-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const cat = chip.dataset.cat;
      if (cat && protectedCategories[cat] !== undefined) {
        protectedCategories[cat] = !protectedCategories[cat];
        chip.classList.toggle('active', !!protectedCategories[cat]);
        showGlobalToast(
          protectedCategories[cat] ? "🔒 Category Protected" : "🔓 Protection Removed",
          protectedCategories[cat]
            ? `${cat.toUpperCase()} locked! AI Knapsack will exclude it from cuts.`
            : `${cat.toUpperCase()} unlocked for AI optimization.`
        );
        updateBudgetUI();
      }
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
      }
    });
  }

  // 1-Click AI Auto Adjust Button with Instant Visual Feedback
  const btnRunAdjust = document.getElementById('btn-run-ai-adjust');
  if (btnRunAdjust) {
    btnRunAdjust.addEventListener('click', () => {
      btnRunAdjust.classList.add('loading');
      const origHtml = btnRunAdjust.innerHTML;
      btnRunAdjust.innerHTML = `<span>⏳</span><span>AI Optimizing Venue to Budget...</span>`;
      btnRunAdjust.disabled = true;

      setTimeout(() => {
        const result = optimizeSceneToBudget(userTargetBudget, activeCurrency, currentBudgetStrategy);
        btnRunAdjust.classList.remove('loading');
        btnRunAdjust.classList.add('success');
        btnRunAdjust.innerHTML = `<span>✅</span><span>Scene Optimized to ${formatPrice(result.finalCostUSD, activeCurrency)}!</span>`;

        // ⚡ Floating global toast notification
        showGlobalToast("⚡ AI Auto-Adjust Applied", result.summary);

        // Scroll rationale box into view smoothly inside drawer
        const rationaleBox = document.getElementById('ai-rationale-box');
        if (rationaleBox) {
          rationaleBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        setTimeout(() => {
          btnRunAdjust.classList.remove('success');
          btnRunAdjust.innerHTML = origHtml;
          btnRunAdjust.disabled = false;
        }, 2200);
      }, 300);
    });
  }

  // Header Navigation ⚡ AI Auto-Budget Quick Action Button
  const btnHeaderAdjust = document.getElementById('btn-header-auto-adjust');
  if (btnHeaderAdjust) {
    btnHeaderAdjust.addEventListener('click', () => {
      if (typeof window.openBudgetDrawer === 'function') window.openBudgetDrawer();
      if (btnRunAdjust) {
        btnRunAdjust.click();
      } else {
        const result = optimizeSceneToBudget(userTargetBudget, activeCurrency, currentBudgetStrategy);
        showGlobalToast("⚡ AI Auto-Adjust Applied", result.summary);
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
      const val = parseInt(e.target.value);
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
      let quoteText = `========================================\nEVENT VENUE BUDGET QUOTE (${costData.currency})\n========================================\n`;
      costData.lineItems.forEach(item => {
        quoteText += `${item.name} (${item.specs})\n  Qty: ${item.count} @ ${formatPrice(item.unitRateUSD, activeCurrency)} = ${formatPrice(item.subtotalUSD, activeCurrency)}\n`;
      });
      quoteText += `========================================\nTOTAL ESTIMATED: ${formatPrice(costData.totalUSD, activeCurrency)}\n========================================\n`;
      navigator.clipboard.writeText(quoteText);
      alert("Itemized budget quote copied to clipboard!");
    });
  }

  const btnExport = document.getElementById('btn-export-quote-json');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const costData = calculateSceneTotalCost(activeCurrency);
      const blob = new Blob([JSON.stringify(costData, null, 2)], { type: 'application/json' });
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

function updateUIStats() {
  const { width, length, height } = sceneState.room;
  document.getElementById('stat-dim').textContent = `${width}m × ${length}m × ${height}m`;

  if (sceneState.archetype === "modern_office") {
    document.getElementById('stat-tables-count').textContent = "6 Workstations";
    document.getElementById('stat-chairs-count').textContent = "10 Ergonomic Chairs";
    const curtainElem = document.getElementById('stat-curtain-color');
    curtainElem.textContent = "Glass Wall";
    curtainElem.style.color = "#38bdf8";
    const clothElem = document.getElementById('stat-cloth-color');
    clothElem.textContent = "Polished Oak";
    clothElem.style.color = "#fbbf24";
    document.getElementById('stat-ch-style').textContent = "CORNER FOUNTAIN";
    document.getElementById('scene-specs-badge').textContent = "Modern Open-Plan Office Diorama";
  } else {
    document.getElementById('stat-tables-count').textContent = `${sceneState.tables.count} Tables`;
    document.getElementById('stat-chairs-count').textContent = `${sceneState.tables.count * sceneState.chairs.countPerTable} Chairs`;
    document.getElementById('scene-specs-badge').textContent = "Neoclassical Banquet Hall";

    const curtainHex = sceneState.stage.curtainColor;
    const curtainElem = document.getElementById('stat-curtain-color');
    if (curtainHex === 0x143622) { curtainElem.textContent = "Emerald"; curtainElem.style.color = "#10b981"; }
    else if (curtainHex === 0x0e1f3d) { curtainElem.textContent = "Navy Blue"; curtainElem.style.color = "#3b82f6"; }
    else if (curtainHex === 0xd4af37) { curtainElem.textContent = "Gold"; curtainElem.style.color = "#fbbf24"; }
    else if (curtainHex === 0x4a154b) { curtainElem.textContent = "Purple"; curtainElem.style.color = "#a855f7"; }
    else { curtainElem.textContent = "Crimson"; curtainElem.style.color = "#f43f5e"; }

    const clothHex = sceneState.tables.clothColor;
    const clothElem = document.getElementById('stat-cloth-color');
    if (clothHex === 0x111317) { clothElem.textContent = "Black Velvet"; clothElem.style.color = "#cbd5e1"; }
    else if (clothHex === 0x721121) { clothElem.textContent = "Burgundy"; clothElem.style.color = "#f43f5e"; }
    else if (clothHex === 0x0e1f3d) { clothElem.textContent = "Navy Blue"; clothElem.style.color = "#3b82f6"; }
    else if (clothHex === 0x143622) { clothElem.textContent = "Emerald"; clothElem.style.color = "#10b981"; }
    else { clothElem.textContent = "Ivory Silk"; clothElem.style.color = "#fdfbf7"; }

    document.getElementById('stat-ch-style').textContent = sceneState.chandeliers.style.replace('_', ' ').toUpperCase();
  }

  // Update budget status and line items
  updateBudgetUI();
}

function setupUIEventListeners() {
  const genBtn = document.getElementById('btn-generate-3d');
  const input = document.getElementById('ai-prompt-input');

  const triggerGen = () => {
    const text = input.value.trim();
    if (text) processConversationalPrompt(text);
  };

  genBtn.addEventListener('click', triggerGen);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerGen();
    }
  });

  // Quick Voice / Edit Chips
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const editMsg = chip.dataset.edit;
      if (editMsg) {
        input.value = editMsg;
        processConversationalPrompt(editMsg);
      }
    });
  });

  // 🎨 AI Color Templates Modal Trigger
  const btnColorTpl = document.getElementById('btn-color-templates');
  if (btnColorTpl) btnColorTpl.addEventListener('click', openColorTemplatesModal);
  const chipColorTpl = document.getElementById('chip-color-templates');
  if (chipColorTpl) chipColorTpl.addEventListener('click', openColorTemplatesModal);
  const ctCloseBtn = document.getElementById('ct-close-btn');
  if (ctCloseBtn) ctCloseBtn.addEventListener('click', closeColorTemplatesModal);
  const ctBackdrop = document.getElementById('ct-modal-backdrop');
  if (ctBackdrop) ctBackdrop.addEventListener('click', closeColorTemplatesModal);

  // Camera Presets
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const cam = btn.dataset.cam;
      const h = sceneState.room.height;
      const l = sceneState.room.length;

      if (cam === 'stage') {
        const stgZ = (sceneState.stage && sceneState.stage.position && typeof sceneState.stage.position.z === 'number') ? sceneState.stage.position.z : -17.0;
        camera.position.set(0, 2.2, stgZ + 7.5);
        controls.target.set(0, 1.8, stgZ);
      } else if (cam === 'diorama') {
        camera.position.set(9.5, 7.2, 10.5);
        controls.target.set(0, 1.2, 0);
      } else if (cam === 'workstation') {
        camera.position.set(-2.0, 2.2, 3.5);
        controls.target.set(-2.0, 0.9, 1.2);
      } else if (cam === 'meeting') {
        camera.position.set(4.5, 2.5, -1.0);
        controls.target.set(2.4, 0.8, -3.0);
      } else if (cam === 'fountain') {
        camera.position.set(-2.2, 1.8, -2.0);
        controls.target.set(-3.8, 1.0, -3.2);
      } else if (cam === 'walkthrough') {
        camera.position.set(0, 2.2, l * 0.46);
        controls.target.set(0, 2.0, -l * 0.35);
      } else if (cam === 'overview') {
        camera.position.set(0, h * 3.0, l * 0.9);
        controls.target.set(0, 2.0, 0);
      }
      controls.update();
    });
  });

  // Drawers Toggle
  const customizer = document.getElementById('customizer-drawer');
  const jsonDrawer = document.getElementById('json-drawer');
  const budgetDrawer = document.getElementById('budget-drawer');
  const trellisDrawer = document.getElementById('trellis-drawer');
  const btnToggleBudget = document.getElementById('btn-toggle-budget');
  const btnQuickBudget = document.getElementById('btn-quick-budget');
  const btnCloseBudget = document.getElementById('btn-close-budget');

  const openBudgetDrawer = () => {
    budgetDrawer.classList.remove('hidden');
    if (customizer) customizer.classList.add('hidden');
    if (jsonDrawer) jsonDrawer.classList.add('hidden');
    if (trellisDrawer) trellisDrawer.classList.add('hidden');
    updateBudgetUI();
    syncDimensionSlidersFromState();
  };
  window.openBudgetDrawer = openBudgetDrawer;

  if (btnToggleBudget) {
    btnToggleBudget.addEventListener('click', () => {
      if (budgetDrawer.classList.contains('hidden')) {
        openBudgetDrawer();
      } else {
        budgetDrawer.classList.add('hidden');
      }
    });
  }

  if (btnQuickBudget) {
    btnQuickBudget.addEventListener('click', openBudgetDrawer);
  }

  if (btnCloseBudget) {
    btnCloseBudget.addEventListener('click', () => {
      budgetDrawer.classList.add('hidden');
    });
  }

  setupBudgetEventListeners();

  document.getElementById('btn-toggle-customizer').addEventListener('click', () => {
    customizer.classList.toggle('hidden');
    jsonDrawer.classList.add('hidden');
    if (budgetDrawer) budgetDrawer.classList.add('hidden');
    if (trellisDrawer) trellisDrawer.classList.add('hidden');
  });
  document.getElementById('btn-close-customizer').addEventListener('click', () => {
    customizer.classList.add('hidden');
  });

  document.getElementById('btn-toggle-json').addEventListener('click', () => {
    jsonDrawer.classList.toggle('hidden');
    customizer.classList.add('hidden');
    if (budgetDrawer) budgetDrawer.classList.add('hidden');
    if (trellisDrawer) trellisDrawer.classList.add('hidden');
  });
  document.getElementById('btn-close-json').addEventListener('click', () => {
    jsonDrawer.classList.add('hidden');
  });

  // Apply JSON Changes
  document.getElementById('btn-apply-json').addEventListener('click', () => {
    try {
      const parsed = JSON.parse(document.getElementById('json-editor-area').value);
      sceneState = parsed;
      renderSceneFromState();
      updateUIStats();
    } catch (err) {
      alert("Invalid JSON format: " + err.message);
    }
  });

  document.getElementById('btn-copy-json').addEventListener('click', () => {
    navigator.clipboard.writeText(document.getElementById('json-editor-area').value);
    alert("Scene Graph JSON copied to clipboard!");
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
      sceneState.chairs.cushionColor = parseInt(dot.dataset.cushion.replace('#', '0x'));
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

  // Toggles
  document.getElementById('toggle-ceiling').addEventListener('change', (e) => {
    if (ceilingGroup) ceilingGroup.visible = e.target.checked;
  });
  document.getElementById('toggle-walls').addEventListener('change', (e) => {
    if (wallsGroup) wallsGroup.visible = e.target.checked;
    if (windowsGroup) windowsGroup.visible = e.target.checked;
  });
  document.getElementById('toggle-grid').addEventListener('change', (e) => {
    if (gridHelper) gridHelper.visible = e.target.checked;
  });

  // Export GLB
  document.getElementById('btn-export-glb').addEventListener('click', exportSceneToGLB);

  // Setup TRELLIS Text-to-3D Drawer & Drag-Drop
  setupTrellisUI();
}

function applyLightingTheme(theme) {
  sceneState.lighting.theme = theme;
  switch (theme) {
    case 'evening':
      ambientLight.color.setHex(0xffecd2); ambientLight.intensity = 0.7;
      dirLight.color.setHex(0xfff8ee); scene.background.setHex(0x0a0d14);
      break;
    case 'daylight':
      ambientLight.color.setHex(0xffffff); ambientLight.intensity = 1.0;
      dirLight.color.setHex(0xffffff); scene.background.setHex(0x181f2a);
      break;
    case 'royal':
      ambientLight.color.setHex(0x8b1e3f); ambientLight.intensity = 0.55;
      dirLight.color.setHex(0xffd700); scene.background.setHex(0x0e060c);
      break;
    case 'cyber':
      ambientLight.color.setHex(0x2b0938); ambientLight.intensity = 0.85;
      dirLight.color.setHex(0x00d2ff); scene.background.setHex(0x05040a);
      break;
  }
}

function exportSceneToGLB() {
  const exporter = new THREE.GLTFExporter();
  const exportGroup = new THREE.Group();

  active3DObjects.forEach(obj => exportGroup.add(obj.clone()));
  if (ceilingGroup) exportGroup.add(ceilingGroup.clone());
  if (wallsGroup) exportGroup.add(wallsGroup.clone());
  if (windowsGroup) exportGroup.add(windowsGroup.clone());

  exporter.parse(
    exportGroup,
    function (gltf) {
      const blob = new Blob([gltf], { type: 'model/gltf-binary' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `3d_${sceneState.archetype}_model.glb`;
      link.click();
    },
    { binary: true }
  );
}

// ============================================================================
// 🤖 TRELLIS AI UI & MODEL NORMALIZER
// ============================================================================
let currentTrellisTarget = 'chair';

function setupTrellisUI() {
  const trellisDrawer = document.getElementById('trellis-drawer');
  const customizer = document.getElementById('customizer-drawer');
  const jsonDrawer = document.getElementById('json-drawer');
  const btnToggleTrellis = document.getElementById('btn-toggle-trellis');
  const btnCloseTrellis = document.getElementById('btn-close-trellis');

  if (btnToggleTrellis) {
    btnToggleTrellis.addEventListener('click', () => {
      trellisDrawer.classList.toggle('hidden');
      if (customizer) customizer.classList.add('hidden');
      if (jsonDrawer) jsonDrawer.classList.add('hidden');
    });
  }

  if (btnCloseTrellis) {
    btnCloseTrellis.addEventListener('click', () => {
      trellisDrawer.classList.add('hidden');
    });
  }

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
          groqBadge.textContent = "Llama-3.3-70B Active";
          groqBadge.style.background = "rgba(52, 211, 153, 0.2)";
          groqBadge.style.color = "#34d399";
          groqBadge.style.borderColor = "rgba(52, 211, 153, 0.4)";
        } else {
          groqBadge.textContent = "Heuristic Active";
          groqBadge.style.background = "rgba(251, 191, 36, 0.2)";
          groqBadge.style.color = "#fbbf24";
          groqBadge.style.borderColor = "rgba(251, 191, 36, 0.4)";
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
        alert("Please enter a valid Groq API Key (gsk_...)");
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
          alert("Groq API Key saved successfully! Llama-3.3-70B is now active.");
        } else {
          alert("Error saving key: " + d.message);
        }
      } catch (err) {
        alert("Network error: " + err.message);
      } finally {
        btnSaveGroqKey.disabled = false;
        btnSaveGroqKey.textContent = "Save Key";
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
        alert("Please enter a description for the 3D model first.");
        return;
      }

      btnDeconstruct.disabled = true;
      btnDeconstruct.innerHTML = "<span>⏳ Extracting...</span>";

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
        btnDeconstruct.innerHTML = "<span>✨ Deconstruct to Nodes</span>";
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
        alert("Please enter a description for the 3D model.");
        return;
      }

      const statusBox = document.getElementById('trellis-status-box');
      const statusTitle = document.getElementById('trellis-status-title');
      const statusDesc = document.getElementById('trellis-status-desc');

      if (statusBox) statusBox.classList.remove('hidden');
      if (statusTitle) statusTitle.textContent = "Deconstructing Nodes & Connecting GPU...";
      if (statusDesc) statusDesc.textContent = "Synthesizing prompt nodes & generating 3D Neural Gaussians";
      btnRun.disabled = true;

      try {
        const resp = await fetch("/api/generate-3d", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: promptText,
            asset_type: currentTrellisTarget,
            use_groq_enhancer: true
          })
        });

        const data = await resp.json();

        if (data.status === "success" && data.glb_url) {
          if (statusTitle) statusTitle.textContent = "Loading 3D Mesh into Scene...";
          normalizeAndLoadGLB(data.glb_url, currentTrellisTarget, promptText);
          setTimeout(() => {
            if (statusBox) statusBox.classList.add('hidden');
            btnRun.disabled = false;
          }, 1500);
        } else {
          if (statusTitle) statusTitle.textContent = "AI Queue Status";
          if (statusDesc) statusDesc.textContent = data.message || "Generating in background queue...";
          setTimeout(() => {
            if (statusBox) statusBox.classList.add('hidden');
            btnRun.disabled = false;
          }, 3000);
        }
      } catch (err) {
        if (statusTitle) statusTitle.textContent = "Server Notice";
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

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) handleGLBFile(file);
    });
  }

  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.style.borderColor = '#818cf8';
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.style.borderColor = 'rgba(255,255,255,0.1)';
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.style.borderColor = 'rgba(255,255,255,0.1)';
      const file = e.dataTransfer.files[0];
      if (file && file.name.match(/\.(glb|gltf)$/i)) {
        handleGLBFile(file);
      }
    });
  }
}

function handleGLBFile(file) {
  const reader = new FileReader();
  reader.onload = function(e) {
    const contents = e.target.result;
    gltfLoader.parse(contents, '', (gltf) => {
      applyProcessedGLFModel(gltf.scene, currentTrellisTarget, file.name);
    }, (err) => {
      alert("Error parsing GLB: " + err.message);
    });
  };
  reader.readAsArrayBuffer(file);
}

function normalizeAndLoadGLB(url, assetType, displayName) {
  gltfLoader.load(
    url,
    (gltf) => {
      applyProcessedGLFModel(gltf.scene, assetType, displayName);
    },
    undefined,
    (err) => {
      console.error("Error loading GLB from url:", err);
    }
  );
}

function applyProcessedGLFModel(model, assetType, displayName) {
  const bbox = new THREE.Box3().setFromObject(model);
  const size = bbox.getSize(new THREE.Vector3());
  const center = bbox.getCenter(new THREE.Vector3());

  let targetH = 0.95, targetW = 0.5;
  if (assetType === 'table') { targetH = 0.78; targetW = 1.8; }
  else if (assetType === 'chandelier') { targetH = 2.2; targetW = 2.0; }
  else if (assetType === 'stage_decor') { targetH = 3.5; targetW = 3.0; }

  const maxDim = Math.max(size.x / targetW, size.y / targetH, size.z / targetW);
  const scale = 1 / (maxDim > 0 ? maxDim : 1);
  model.scale.set(scale, scale, scale);

  model.position.x = -center.x * scale;
  model.position.z = -center.z * scale;
  model.position.y = -bbox.min.y * scale;

  const wrapper = new THREE.Group();
  wrapper.add(model);

  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  sceneState.customModels[assetType] = wrapper;
  renderSceneFromState();
  updateUIStats();

  const list = document.getElementById('active-custom-models-list');
  if (list) {
    const item = document.createElement('div');
    item.className = 'model-badge';
    item.innerHTML = `<span><strong>${assetType.toUpperCase()}</strong>: ${displayName}</span><span class="badge-tag">INSTANCED</span>`;
    list.prepend(item);
  }

  const toast = document.getElementById('ai-action-toast');
  const toastMsg = document.getElementById('toast-message');
  if (toast && toastMsg) {
    toastMsg.textContent = `⚡ 3D Model applied: Instanced ${assetType} across scene!`;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
  }
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

function init() {
  const container = document.getElementById('canvas-container');

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0d14);
  scene.fog = new THREE.FogExp2(0x0a0d14, 0.008);

  camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 250);
  camera.position.set(0, 2.2, sceneState.room.length * 0.46);

  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.outputEncoding = THREE.sRGBEncoding;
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
  generateProceduralPBRTextures();
  loadItemDatabase();
  setupUIEventListeners();
  setupVariantPickerUI();
  setupRaycasterClickDetection();
  window.addEventListener('resize', onWindowResize);

  renderSceneFromState();
  updateUIStats();
  renderAISuggestions(getDefaultAISuggestions());

  window.scene = scene;
  window.camera = camera;
  window.active3DObjects = active3DObjects;
  window.sceneState = sceneState;
  window.vpOpenPicker = vpOpenPicker;
  window.vpClosePicker = vpClosePicker;
  window.openColorTemplatesModal = openColorTemplatesModal;
  window.closeColorTemplatesModal = closeColorTemplatesModal;
  window.applyColorTemplate = applyColorTemplate;
  window.calculateAestheticHarmonyScore = calculateAestheticHarmonyScore;
  window.AI_COLOR_TEMPLATES = AI_COLOR_TEMPLATES;

  animate();
}

window.addEventListener('DOMContentLoaded', init);
