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
    floorStyle: "white_marble"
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
      flowerType: "white_roses_hydrangea", // "white_roses_hydrangea" | "red_roses_orchid" | "blush_peony" | "marigold_jasmine"
      primaryColor: 16777215, // White
      secondaryColor: 16766432, // Blush/Gold
      greeneryDensity: "lush"
    },
    lighting: {
      spotlightColor: 16772306,
      intensity: 2.2
    },
    hasFloralArches: true,
    curtainColor: 7475489,
    curtainPosition: { x: 0, y: 4.0, z: -19.2 }
  },
  tables: {
    count: 40,
    pattern: "dual_wing", // "dual_wing" | "honeycomb" | "dancefloor" | "radial_ring"
    style: "silk_pleated",
    clothColor: 16645111, // 0xfdfbf7 Ivory Silk
    radius: 0.9,
    height: 0.76,
    positions: [] // Array of { id, x, y, z } for each table
  },
  chairs: {
    countPerTable: 10,
    style: "chiavari",
    cushionColor: 7475489, // 0x721121
    frameColor: 13938487,  // 0xd4af37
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

  const floorColor = floorStyle === 'dark_marble' ? 0x141822 : (floorStyle === 'polished_wood' ? 0x2a1a12 : 0xf4f3f0);
  const floorMat = new THREE.MeshStandardMaterial({
    color: floorColor,
    roughness: floorStyle === 'polished_wood' ? 0.35 : 0.16,
    metalness: 0.18,
    normalMap: pbrTextures.marbleNormal,
    roughnessMap: pbrTextures.woodRoughness
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, length), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  active3DObjects.push(floor);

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
    group.add(mainBox);

    const apron = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.5, width * 0.5, height, 32, 1, false, 0, Math.PI), stageFloorMat);
    apron.position.set(0, height / 2, depth * 0.25);
    apron.rotation.y = Math.PI;
    apron.scale.set(1, 1, 0.45);
    apron.receiveShadow = true;
    group.add(apron);
  } else if (shape === "tiered_oval") {
    const oval = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.5, width * 0.52, height, 36), stageFloorMat);
    oval.position.set(0, height / 2, 0);
    oval.scale.set(1, 1, depth / width);
    oval.receiveShadow = true;
    group.add(oval);
  } else {
    // Rectangular base
    const riser = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), stageFloorMat);
    riser.position.y = height / 2;
    riser.receiveShadow = true;
    riser.castShadow = true;
    group.add(riser);
  }

  // Gold Trim Nosing along perimeter
  const nosing = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.04, depth + 0.1), goldTrimMat);
  nosing.position.y = height + 0.02;
  group.add(nosing);

  // Front Entrance Steps (2 steps)
  const stepCount = (stg.steps && stg.steps.count) || 2;
  const stepW = (stg.steps && stg.steps.width) || (width * 0.5);
  for (let s = 1; s <= stepCount; s++) {
    const sH = (height / (stepCount + 1)) * s;
    const sDepth = 0.55;
    const step = new THREE.Mesh(new THREE.BoxGeometry(stepW + (stepCount - s) * 0.4, sH, sDepth), stageFloorMat);
    step.position.set(0, sH / 2, depth / 2 + (stepCount - s + 1) * sDepth - 0.2);
    step.receiveShadow = true;
    group.add(step);

    const stepNose = new THREE.Mesh(new THREE.BoxGeometry(stepW + (stepCount - s) * 0.4 + 0.04, 0.025, 0.04), goldTrimMat);
    stepNose.position.set(0, sH + 0.012, step.position.z + sDepth / 2);
    group.add(stepNose);
  }

  // Plush Stage Runner / Velvet Carpet on Platform
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x8b1526, roughness: 0.82 });
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.7, depth * 0.75), carpetMat);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, height + 0.005, 0);
  runner.receiveShadow = true;
  group.add(runner);

  // 2. Royal Wedding Sofa / Mandap Thrones
  const sofaConfig = stg.sofa || { count: 1, style: "royal_maharaja" };
  const sofaObj = buildRoyalWeddingSofa(sofaConfig, height);
  group.add(sofaObj);

  // 3. Stage Curtains & Backdrop
  const curtainConfig = stg.curtains || { color: stg.curtainColor || 0x721121, length: 6.5, style: "swag_valance" };
  const curtainObj = buildStageCurtains(curtainConfig, width, height, roomHeight);
  group.add(curtainObj);

  // 4. Floral Arch & Floral Installations
  const floralConfig = stg.floralDecor || { hasFloralArches: true, archType: "double_corinthian_arch", flowerType: "white_roses_hydrangea" };
  if (floralConfig.hasFloralArches !== false) {
    const floralObj = buildFloralArchInstallation(floralConfig, width, height);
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
    return group;
  }

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.95, roughness: 0.08 });

  if (style === "modern_rings") {
    [1.8, 1.2, 0.7].forEach((radius, idx) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.05, 16, 64), goldMat);
      ring.position.y = -idx * 0.45;
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
    });
  } else {
    for (let r = 0; r < 4; r++) {
      const tierRadius = 1.6 - r * 0.38;
      const tierY = -r * 0.45;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(tierRadius, 0.04, 16, 48), goldMat);
      ring.position.y = tierY;
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
    }
  }

  const light = new THREE.PointLight(sceneState.chandeliers.lightColor, 2.2, 18, 2);
  light.position.set(0, -1.5, 0);
  light.castShadow = true;
  group.add(light);
  pointLights.push(light);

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

  const clothMat = new THREE.MeshStandardMaterial({ color: sceneState.tables.clothColor, roughness: 0.65 });
  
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

  if (sceneState.customModels && sceneState.customModels.table) {
    const customTable = sceneState.customModels.table.clone();
    customTable.scale.set(tableRadius / 0.9, 1, tableRadius / 0.9);
    group.add(customTable);
  } else if (tStyle === "glass_gold") {
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.92, transparent: true, roughness: 0.05, ior: 1.5 });
    const glassTop = new THREE.Mesh(topGeom, glassMat);
    glassTop.position.y = tableHeight;
    group.add(glassTop);
  } else {
    const top = new THREE.Mesh(topGeom, clothMat);
    top.position.y = tableHeight;
    top.castShadow = true;
    group.add(top);

    const skirt = new THREE.Mesh(skirtGeom, clothMat);
    skirt.position.y = tableHeight / 2;
    group.add(skirt);

    // Elegant gold floral centerpiece for large banquet tables
    if (tableRadius > 1.2) {
      const centerpieceMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.88, roughness: 0.18 });
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(tableRadius * 0.15, tableRadius * 0.1, 0.28, 24), centerpieceMat);
      vase.position.y = tableHeight + 0.14;
      group.add(vase);

      let tcHex = 0xffe4e6;
      if (sceneState.tables.flowerColorHex) tcHex = parseInt(sceneState.tables.flowerColorHex.replace('#', '0x'));
      else if (sceneState.stage.floralDecor && sceneState.stage.floralDecor.flowerColorHex) tcHex = parseInt(sceneState.stage.floralDecor.flowerColorHex.replace('#', '0x'));

      const flowerMat = new THREE.MeshStandardMaterial({ color: tcHex, roughness: 0.7 });
      const flowers = new THREE.Mesh(new THREE.SphereGeometry(tableRadius * 0.22, 16, 16), flowerMat);
      flowers.position.y = tableHeight + 0.36;
      group.add(flowers);
    }
  }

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

  return chair;
}

// ============================================================================
// 💡 PROACTIVE AI SUGGESTIONS ENGINE (GROQ DRIVEN)
// ============================================================================
function getDefaultAISuggestions() {
  return [
    {
      id: "sugg_black_gold",
      title: "🖤 Black Velvet & Gold Gala",
      description: "Midnight black velvet tablecloths with polished gold chairs and dark marble flooring",
      icon: "🖤",
      patch: {
        tables: { clothColor: 0x111317 },
        chairs: { cushionColor: 0x111317, frameColor: 0xd4af37 },
        room: { floorStyle: "dark_marble" }
      }
    },
    {
      id: "sugg_emerald_royal",
      title: "🟢 Imperial Emerald & Ivory",
      description: "Rich emerald green velvet stage curtains with pure ivory silk banquet tables",
      icon: "🟢",
      patch: {
        stage: { curtainColor: 0x143622 },
        tables: { clothColor: 0xfdfbf7 },
        chairs: { cushionColor: 0x143622, frameColor: 0xd4af37 }
      }
    },
    {
      id: "sugg_radial_layout",
      title: "💫 Radial Dancefloor Spacing",
      description: "Positions tables in a graceful radial ring around an open central dancefloor",
      icon: "💫",
      patch: {
        tables: { pattern: "radial_ring" },
        walkway: { width: 5.0 }
      }
    },
    {
      id: "sugg_stage_forward",
      title: "🎭 Stage Forward & Grand Curtains",
      description: "Moves stage closer to seating area (z: -14m) with dramatic velvet drapery",
      icon: "🎭",
      patch: {
        stage: { position: { x: 0, y: 0.3, z: -14.0 }, curtainPosition: { x: 0, y: 4.0, z: -16.2 } }
      }
    },
    {
      id: "sugg_ring_chandeliers",
      title: "✨ Modern Gold Ring Hoops",
      description: "Installs multi-tier geometric LED gold ring chandeliers with warm 2700K ambient light",
      icon: "✨",
      patch: {
        chandeliers: { style: "modern_rings", lightColor: 0xffecd2 }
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

  showGeneratingHUD(true);
  updateHUDProgress(15, "🧠 Groq LLM: Analyzing natural language & 3D spatial intent...");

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
      if (se.tables_count !== undefined && se.tables_count !== null) {
        const tc = parseInt(se.tables_count);
        if (!isNaN(tc) && tc > 0) {
          sceneState.tables.count = tc;
          tableStructureChanged = true;
          appliedChanges.push(`Tables: ${tc}`);
        }
      }

      // Room-area aware chair allotment
      if (se.chairs_per_table !== undefined && se.chairs_per_table !== null) {
        const cc = parseInt(se.chairs_per_table);
        if (!isNaN(cc) && cc > 0) {
          sceneState.chairs.countPerTable = cc;
          appliedChanges.push(`Chairs per table: ${cc}`);
        }
      } else if (sceneState.tables.count === 6) {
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
      input.value = editMsg;
      processConversationalPrompt(editMsg);
    });
  });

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

  document.getElementById('btn-toggle-customizer').addEventListener('click', () => {
    customizer.classList.toggle('hidden');
    jsonDrawer.classList.add('hidden');
  });
  document.getElementById('btn-close-customizer').addEventListener('click', () => {
    customizer.classList.add('hidden');
  });

  document.getElementById('btn-toggle-json').addEventListener('click', () => {
    jsonDrawer.classList.toggle('hidden');
    customizer.classList.add('hidden');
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
  setupUIEventListeners();
  window.addEventListener('resize', onWindowResize);

  renderSceneFromState();
  updateUIStats();
  renderAISuggestions(getDefaultAISuggestions());

  animate();
}

window.addEventListener('DOMContentLoaded', init);
