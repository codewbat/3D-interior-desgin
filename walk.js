// ============================================================================
// WALK MODE: through the room at eye level.
//
// While walking, a clear layer lies over the picture and takes every press, so
// clicking, dragging items and the orbit controls never see one. The camera the
// user left is kept aside; that one is saved with the design, never the walk.
// ============================================================================
const WALK = { eye: 1.6, speed: 1.4, fast: 2.8, turn: 1.6, wallGap: 0.25, body: 0.18, step: 0.1, maxPitch: 1.2 };

// Everything on the floor you cannot walk through: { x, z, w, d, r?, round?, gap }.
// r turns a rectangle (degrees); gap is how close the eye may come. Inner walls
// from wallObstacles() join here.
function walkBlocks() {
  const roundTables = !sceneState.tables.shape || sceneState.tables.shape === 'round';
  const out = hallObstacles().filter(o => o.name !== 'the aisle').map(o => ({ ...o, gap: WALK.body, round: roundTables && o.name === 'a dining table' }));
  sceneState.items.forEach(it => {
    if (layer(it) !== 'floor') return;
    const [w, d] = itemDef(it).size;
    out.push({ x: it.x, z: it.z, w, d, r: it.r, gap: WALK.body });
  });
  if (typeof wallObstacles === 'function') wallObstacles().forEach(o => out.push({ ...o, gap: WALK.wallGap }));
  return out;
}

// The shortest way out of a block as [x, z], or null when the point is not in it
function walkPush(x, z, o) {
  const dx = x - o.x, dz = z - o.z;
  if (o.round) {
    const far = Math.hypot(dx, dz), depth = o.w / 2 + o.gap - far;
    if (depth < 1e-4) return null;
    return far ? [dx / far * depth, dz / far * depth] : [depth, 0];
  }
  const a = (o.r || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), lx = dx * c - dz * s, lz = dx * s + dz * c;
  const px = o.w / 2 + o.gap - Math.abs(lx), pz = o.d / 2 + o.gap - Math.abs(lz);
  if (px < 1e-4 || pz < 1e-4) return null;
  const sx = lx < 0 ? -px : px, sz = lz < 0 ? -pz : pz;
  return px < pz ? [sx * c, -sx * s] : [sz * s, sz * c];
}

function walkInside(x, z) {
  const { width: W, length: L } = sceneState.room, g = WALK.wallGap - 1e-6;
  if (Math.abs(x) > W / 2 - g || Math.abs(z) > L / 2 - g) return false;
  return typeof insideRoom !== 'function' || !!insideRoom(x, z, g);
}
const walkBlocked = (x, z, blocks = walkBlocks()) => !walkInside(x, z) || blocks.some(o => walkPush(x, z, o));

// Where a move of (dx, dz) ends: stopped by blocks and walls, sliding along them.
// Whatever already surrounds the starting point is ignored, so there is always a way out.
function walkMove(from, dx, dz, blocks = walkBlocks()) {
  const { width: W, length: L } = sceneState.room, hw = Math.max(0, W / 2 - WALK.wallGap), hd = Math.max(0, L / 2 - WALK.wallGap);
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / WALK.step)); // short steps cannot jump over a thin wall
  let { x, z } = from;
  for (let i = 0; i < n; i++) {
    const solid = blocks.filter(o => !walkPush(x, z, o)), wasInside = walkInside(x, z);
    const free = (px, pz) => !solid.some(o => walkPush(px, pz, o)) && (!wasInside || walkInside(px, pz));
    let nx = clamp(x + dx / n, -hw, hw), nz = clamp(z + dz / n, -hd, hd);
    const straight = [nx, nz];
    for (let k = 0; k < 4; k++) solid.forEach(o => {
      const p = walkPush(nx, nz, o);
      if (p) { nx = clamp(nx + p[0], -hw, hw); nz = clamp(nz + p[1], -hd, hd); }
    });
    // The other tries follow the walls of a room that is not a plain rectangle
    const to = [[nx, nz], [straight[0], z], [x, straight[1]]].find(p => free(p[0], p[1]));
    if (!to) break;
    [x, z] = to;
  }
  return { x, z };
}

// Just inside the door, or at the start of the aisle, looking in
function walkStart(blocks = walkBlocks()) {
  const { width: W, length: L } = sceneState.room, door = !isHall() && sceneState.items.find(it => it.t === 'door');
  const wall = door && roomWalls().find(w => w.id === door.wall), at = wall ? wallPoint(wall, door.u, 0.7) : [0, isHall() ? L * 0.46 : L / 2 - 0.7];
  let spot = null;
  for (let r = 0; r < Math.hypot(W, L) && !spot; r += 0.2) {
    const n = Math.max(1, Math.round(r * 20));
    for (let i = 0; i < n && !spot; i++) {
      const x = at[0] + Math.cos(i / n * 2 * Math.PI) * r, z = at[1] + Math.sin(i / n * 2 * Math.PI) * r;
      if (!walkBlocked(x, z, blocks)) spot = { x, z };
    }
  }
  if (!spot) spot = { x: 0, z: 0 }; // a room packed full: start in the middle, any way out is open
  let yaw = isHall() || Math.hypot(spot.x, spot.z) < 0.3 ? 0 : Math.atan2(spot.x, spot.z);
  // With a wall right in front, look where the room is longest instead
  const walls = blocks.filter(o => o.gap === WALK.wallGap), clear = a => { let d = 0; while (d < 8 && !walkBlocked(spot.x - Math.sin(a) * d, spot.z - Math.cos(a) * d, walls)) d += 0.2; return d; };
  if (!isHall() && clear(yaw) < 2) yaw = Array.from({ length: 16 }, (_, i) => i * Math.PI / 8).reduce((best, a) => (clear(a) > clear(best) + 0.1 ? a : best), yaw);
  return { ...spot, yaw };
}

const Walk = (() => {
  const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }, TURN = { KeyQ: 1, KeyE: -1 };
  const held = new Set();
  let home = null; // what to put back on exit; set only while walking
  let ui, bar, pad, knob, button;
  let at = { x: 0, z: 0 }, yaw = 0, pitch = 0, vx = 0, vz = 0, fast = false, stick = [0, 0], padFinger = null;
  const fingers = new Map(); // pointer id -> last place, for looking around

  function aim() {
    camera.position.set(at.x, Math.min(WALK.eye, sceneState.room.height - 0.3), at.z);
    camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  }
  function lens() {
    if (!home) return;
    camera.fov = camera.aspect < 0.9 ? 78 : 65; // a phone held upright sees too thin a slice at 65
    camera.updateProjectionMatrix();
    invalidate();
  }
  const markers = () => [selectionBox, _vpIndicatorMesh].filter(Boolean);
  function letGo() { held.clear(); fast = false; fingers.clear(); padFinger = null; stick = [0, 0]; knob.style.transform = ''; }

  function enter() {
    if (home) return;
    const start = walkStart(); // first, so that an error cannot leave the view locked
    home = { ring: !!_vpIndicatorMesh && _vpIndicatorMesh.visible, p: camera.position.clone(), t: controls.target.clone(), wide: camera.aspect >= 0.9, fov: camera.fov, low: _lowDetail, enabled: controls.enabled, update: controls.update };
    // Use up leftover glide now, or the old view would drift after coming back
    controls.enableDamping = false; controls.update(); controls.enableDamping = true;
    controls.enabled = false;
    controls.update = () => false; // the draw loop calls it, and it would turn the camera back
    ({ x: at.x, z: at.z, yaw } = start);
    pitch = -0.06; vx = vz = 0;
    letGo();
    document.body.classList.add('walking');
    ui.classList.remove('hidden');
    bar.focus({ preventScroll: true });
    aim();
    lens();
  }

  function exit() {
    if (!home) return;
    const h = home;
    home = null;
    letGo();
    controls.update = h.update;
    controls.enabled = h.enabled;
    camera.position.copy(h.p);
    controls.target.copy(h.t);
    camera.fov = h.fov;
    camera.updateProjectionMatrix();
    controls.update();
    if (selectionBox) selectionBox.visible = true;
    if (_vpIndicatorMesh) _vpIndicatorMesh.visible = h.ring;
    if (_lowDetail !== h.low) setDetail(h.low);
    document.body.classList.remove('walking');
    ui.classList.add('hidden');
    button.focus({ preventScroll: true });
    invalidate();
  }

  function frame(sec) {
    if (!home) return false;
    markers().forEach(o => { o.visible = false; });
    let right = stick[0], ahead = stick[1], turn = 0;
    held.forEach(k => { if (KEYS[k]) { right += KEYS[k][0]; ahead += KEYS[k][1]; } else turn += TURN[k]; });
    const size = Math.hypot(right, ahead), speed = (fast ? WALK.fast : WALK.speed) / Math.max(1, size), s = Math.sin(yaw), c = Math.cos(yaw);
    const wx = (right * c - ahead * s) * speed, wz = (-right * s - ahead * c) * speed, ease = 1 - Math.exp(-sec * 10);
    vx += (wx - vx) * ease; vz += (wz - vz) * ease;
    if (!size && Math.hypot(vx, vz) < 0.02) vx = vz = 0;
    if (!vx && !vz && !turn) return false;
    yaw += turn * WALK.turn * sec;
    const to = walkMove(at, vx * sec, vz * sec), moved = Math.hypot(to.x - at.x, to.z - at.z) > 1e-5;
    at = to;
    if (!moved && !turn) return false; // pressed against a wall: nothing new to draw
    aim();
    return true;
  }

  // Runs before every other key handler; only Tab, Enter and Space keep their usual meaning
  function onKey(e) {
    if (!home) return;
    e.stopImmediatePropagation();
    const down = e.type === 'keydown';
    fast = e.shiftKey;
    if (down && e.key === 'Escape') { e.preventDefault(); exit(); return; }
    if (!KEYS[e.code] && !TURN[e.code]) return;
    if (!down) { held.delete(e.code); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    held.add(e.code);
  }

  function moveStick(e) {
    const r = pad.getBoundingClientRect(), reach = r.width / 2 - 24;
    let x = (e.clientX - r.left - r.width / 2) / reach, y = (e.clientY - r.top - r.height / 2) / reach;
    const far = Math.max(1, Math.hypot(x, y));
    x /= far; y /= far;
    knob.style.transform = `translate(${x * reach}px, ${y * reach}px)`;
    stick = Math.hypot(x, y) < 0.15 ? [0, 0] : [x, -y];
  }

  function onPress(e) {
    if (e.target.closest('.walk-bar')) return;
    e.preventDefault();
    try { ui.setPointerCapture(e.pointerId); } catch (err) { /* the finger is already up */ }
    ui.classList.toggle('touch', e.pointerType === 'touch'); // a touch laptop shows the pad only while touch is used
    if (padFinger === null && pad.contains(e.target)) { padFinger = e.pointerId; moveStick(e); } else fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function onMove(e) {
    if (e.pointerId === padFinger) { moveStick(e); return; }
    const last = fingers.get(e.pointerId);
    if (!last) return;
    const k = e.pointerType === 'touch' ? 0.005 : 0.003;
    yaw += (e.clientX - last.x) * k; // the room follows the hand, as it does outside
    pitch = clamp(pitch + (e.clientY - last.y) * k, -WALK.maxPitch, WALK.maxPitch);
    last.x = e.clientX; last.y = e.clientY;
    aim();
    invalidate();
  }
  function onRelease(e) {
    fingers.delete(e.pointerId);
    if (e.pointerId === padFinger) { padFinger = null; stick = [0, 0]; knob.style.transform = ''; }
  }

  Hooks.setup.push(() => {
    button = el('button', { className: 'btn btn-outline walk-enter', on: { click: enter } }, icon('walk'), 'Walk inside');
    $('mount-walk').append(button);
    knob = el('span', { className: 'walk-knob' });
    pad = el('div', { className: 'walk-pad', 'aria-hidden': 'true' }, knob);
    bar = el('div', { className: 'walk-bar panel', role: 'region', 'aria-label': 'Walking inside the room', tabIndex: -1 },
      el('span', { className: 'walk-hint-keys', text: 'W A S D or arrows to walk, Shift to go faster. Drag, or Q and E, to look around.' }),
      el('span', { className: 'walk-hint-touch', text: 'Use the pad to walk. Drag to look around.' }),
      el('button', { className: 'btn btn-primary', title: 'Exit (Esc)', text: 'Exit', on: { click: exit } }));
    ui = el('div', { className: 'walk-ui hidden', on: { pointerdown: onPress, pointermove: onMove, pointerup: onRelease, pointercancel: onRelease, lostpointercapture: onRelease, contextmenu: e => e.preventDefault() } }, pad, bar);
    document.body.append(ui);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    window.addEventListener('blur', letGo); // a key let go in another window is never reported
    document.addEventListener('visibilitychange', letGo);
    window.addEventListener('resize', lens);
  });
  Hooks.frame.push(frame);

  return { exit, savedCamera: () => home && { p: home.p, t: home.t, wide: home.wide } };
})();
