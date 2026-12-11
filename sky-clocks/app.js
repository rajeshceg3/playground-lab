import * as THREE from './vendor/three.module.js';

let REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{REDUCED=e.matches;});
const params = new URLSearchParams(location.search);

/* ---------- basics ---------- */
const stage = document.getElementById('stage');
const view=()=>stage.getBoundingClientRect();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(view().width, view().height);
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, view().width / view().height, 0.05, 200);
const camTarget = new THREE.Vector3(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xf7e8d0, 0x2a1c10, 0.95));
const sunLight = new THREE.DirectionalLight(0xffd9a8, 1.35);
sunLight.position.set(5, 3, 4);
scene.add(sunLight);

/* ---------- stars ---------- */
{
  const N = 850, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(70 + Math.random() * 40);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(g, new THREE.PointsMaterial({
    color: 0xf7e6c8, size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0.75
  }));
  stars.name = 'stars';
  scene.add(stars);
}

/* ---------- Earth ---------- */
function earthTexture() {
  const W = 2048, H = 1024, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const oc = x.createLinearGradient(0, 0, 0, H);
  oc.addColorStop(0, '#3d7286'); oc.addColorStop(0.5, '#33667c'); oc.addColorStop(1, '#274b5e');
  x.fillStyle = oc; x.fillRect(0, 0, W, H);
  const px = (lon, lat) => [(lon + 180) / 360 * W, (90 - lat) / 180 * H];
  const blob = (lon, lat, r, col) => {
    const [cx, cy] = px(lon, lat);
    x.fillStyle = col;
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r * 0.55;
      x.beginPath();
      x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, r * (0.45 + Math.random() * 0.4), 0, 7);
      x.fill();
    }
  };
  const L1 = '#d9a35f', L2 = '#c98d52', L3 = '#b56a48';
  blob(-100, 46, 95, L1); blob(-105, 30, 45, L2);
  blob(-60, -14, 55, L2); blob(-64, -32, 30, L1);
  blob(18, 6, 62, L1); blob(20, -22, 42, L3); blob(8, 38, 26, L2);
  blob(46, 52, 100, L2); blob(95, 55, 70, L1); blob(78, 21, 30, L3);
  blob(135, -25, 34, L3);
  x.fillStyle = '#efe4cd';
  x.fillRect(0, H - 46, W, 46);
  x.fillStyle = 'rgba(239,228,205,.6)'; x.fillRect(0, 0, W, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const earth = new THREE.Mesh(
  new THREE.SphereGeometry(1, 72, 48),
  new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.85, metalness: 0.05 })
);
scene.add(earth);

/* soft atmosphere */
{
  const g = new THREE.SphereGeometry(1.09, 48, 32);
  const m = new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, depthWrite: false,
    uniforms: { c: { value: new THREE.Color(0xf0a63c) } },
    vertexShader: `varying vec3 vN; varying vec3 vP;
      void main(){ vN = normalize(normalMatrix * normal); vP = (modelViewMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 c; varying vec3 vN; varying vec3 vP;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(-vP))), 3.2);
        gl_FragColor = vec4(c, f * .38); }`
  });
  scene.add(new THREE.Mesh(g, m));
}

/* ---------- porch frame (everything happens at the flag) ---------- */
const FLAG_LON = 0.9;
function surfPoint(lon, r = 1) {
  return new THREE.Vector3(Math.cos(lon) * r, 0, Math.sin(lon) * r);
}
const PORCH = surfPoint(FLAG_LON, 1);
const UP = PORCH.clone().normalize();                 // radial
const EAST = new THREE.Vector3(-Math.sin(FLAG_LON), 0, Math.cos(FLAG_LON)); // tangent
const NORTH = new THREE.Vector3(0, 1, 0);
function at(east, up, north) {
  return PORCH.clone().addScaledVector(EAST, east).addScaledVector(UP, up).addScaledVector(NORTH, north);
}
function placeOnSurface(obj, lon, r = 1) {
  const p = surfPoint(lon, r);
  obj.position.copy(p);
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), surfPoint(lon, 1).normalize());
}

/* ground patch the porch stands on */
const groundPatch = new THREE.Mesh(new THREE.CircleGeometry(0.34, 40),
  new THREE.MeshStandardMaterial({ color: 0x6b5136, roughness: 1 }));
{
  groundPatch.position.copy(surfPoint(FLAG_LON, 1.002));
  groundPatch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), UP);
}
scene.add(groundPatch);

/* flag */
const flag = new THREE.Group();
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: .8 }));
  pole.position.y = 0.07;
  const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 3),
    new THREE.MeshStandardMaterial({ color: 0xf0a63c, roughness: .6, emissive: 0x532f08 }));
  cloth.rotation.z = -Math.PI / 2; cloth.position.set(0.022, 0.118, 0);
  flag.add(pole, cloth);
  flag.scale.setScalar(0.85);
  flag.position.copy(at(0.14, 0, -0.04));
  flag.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), UP);
}
scene.add(flag);

/* ---------- glow sprite helper ---------- */
function glowSprite(size = 0.5, color = 'rgba(240,166,60,') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, color + '0.9)'); g.addColorStop(0.4, color + '0.28)'); g.addColorStop(1, color + '0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}

/* ---------- the map pin (step 1 & 6) ---------- */
const pin = new THREE.Group();
{
  const headMat = new THREE.MeshStandardMaterial({ color: 0xc96f4a, roughness: .4, emissive: 0x38160c });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 16), headMat);
  head.position.y = 0.055;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.075, 20), headMat);
  tip.rotation.x = Math.PI; tip.position.y = -0.005;
  pin.add(head, tip, glowSprite(0.34));
  pin.scale.setScalar(0.85);
  pin.position.copy(at(0, 0.11, 0));
  pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), UP);
}
pin.visible = false;
scene.add(pin);
/* dashed drift trail on the ground */
const trailMat = new THREE.LineDashedMaterial({ color: 0xf0a63c, dashSize: 0.02, gapSize: 0.014, transparent: true, opacity: 0 });
const trailGeo = new THREE.BufferGeometry().setFromPoints([at(0, 0.012, 0), at(0.001, 0.012, 0)]);
const trail = new THREE.Line(trailGeo, trailMat);
scene.add(trail);
function layTrail(east) {
  trail.geometry.setFromPoints([at(0, 0.012, 0), at(east, 0.012, 0)]);
  trail.computeLineDistances();
}

/* ---------- the sun (a tap = a day) ---------- */
const sun = new THREE.Group();
{
  const disc = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xffd9a8 }));
  sun.add(disc, glowSprite(0.28));
  sun.position.copy(at(-0.09, 0.22, 0));
}
sun.visible = false;
scene.add(sun);

/* ---------- clocks ---------- */
const TICKS_PER_SEC = 3;          // base tick speed on screen
const TICKS_PER_REV = 12;         // hand revolution every 12 ticks
const CLOCK_R = 0.045;

function drawClockFace(c) {
  const x = c.ctx, S = 256, R = S / 2;
  x.clearRect(0, 0, S, S);
  // face
  x.beginPath(); x.arc(R, R, R - 4, 0, 7);
  x.fillStyle = c.faceColor; x.fill();
  // tick marks
  x.strokeStyle = 'rgba(60,38,16,.5)'; x.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    x.beginPath();
    x.moveTo(R + Math.sin(a) * (R - 16), R - Math.cos(a) * (R - 16));
    x.lineTo(R + Math.sin(a) * (R - 30), R - Math.cos(a) * (R - 30));
    x.stroke();
  }
  // wind-back target arc (step 6 only)
  if (c.targetArc) {
    x.strokeStyle = 'rgba(240,166,60,.85)'; x.lineWidth = 7;
    x.beginPath();
    x.arc(R, R, R - 44, -Math.PI / 2 + c.targetArc[0], -Math.PI / 2 + c.targetArc[1]);
    x.stroke();
  }
  // hand
  const frac = ((c.ticks % TICKS_PER_REV) + TICKS_PER_REV) % TICKS_PER_REV;
  const a = frac / TICKS_PER_REV * Math.PI * 2;
  x.strokeStyle = '#241708'; x.lineWidth = 7; x.lineCap = 'round';
  x.beginPath(); x.moveTo(R, R);
  x.lineTo(R + Math.sin(a) * (R - 52), R - Math.cos(a) * (R - 52));
  x.stroke();
  x.beginPath(); x.arc(R, R, 9, 0, 7); x.fillStyle = '#241708'; x.fill();
  // tick count
  x.fillStyle = 'rgba(60,38,16,.85)';
  x.font = '600 26px system-ui, sans-serif';
  x.textAlign = 'center';
  // Readable numerical comparison is shown in the dock, not tiny texture text.
  x.font = 'italic 15px Georgia, serif';
  x.fillStyle = 'rgba(60,38,16,.55)';

  c.tex.needsUpdate = true;
}
function makeClock(name, faceColor, rimColor) {
  const g = new THREE.Group();
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(CLOCK_R, 48),
    new THREE.MeshBasicMaterial({ map: tex }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(CLOCK_R, 0.012, 12, 48),
    new THREE.MeshStandardMaterial({ color: rimColor, metalness: .55, roughness: .35 }));
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8),
    new THREE.MeshStandardMaterial({ color: rimColor, metalness: .55, roughness: .35 }));
  crown.position.y = CLOCK_R + 0.016;
  const c = { name, tex, ctx: cv.getContext('2d'), faceColor, ticks: 0, rate: 1, running: false, targetArc: null };
  g.userData.clock = c;
  drawClockFace(c);
  g.add(face, rim, crown);
  // generous invisible hit sphere
  const hit = new THREE.Mesh(new THREE.SphereGeometry(CLOCK_R * 1.9, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false }));
  hit.name = 'hit';
  g.add(hit);
  return g;
}
const homeClock = makeClock('home', '#f3e7d3', 0xd9a35f);
const tripClock = makeClock('trip', '#f7d9a6', 0xc96f4a);
const clockStand = new THREE.Group();
{
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: .8 });
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.009, 0.045, 6), mat);
  const s2 = s1.clone();
  clockStand.add(s1, s2);
}
scene.add(clockStand);
const HOME_POS = at(0.075, 0.1, 0);
const TRIP_POS = at(-0.075, 0.1, 0);
function standsShow(v) {
  clockStand.visible = v;
  clockStand.children[0].position.copy(HOME_POS).addScaledVector(UP, -0.055);
  clockStand.children[1].position.copy(TRIP_POS).addScaledVector(UP, -0.055);
  clockStand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), UP);
}
scene.add(homeClock, tripClock);
function clockToStand() {
  homeClock.position.copy(HOME_POS);
  tripClock.position.copy(TRIP_POS);
}
function setTicks(clock, t) {
  const c = clock.userData.clock;
  c.ticks = t; drawClockFace(c);
}
function bothRunning(v) {
  homeClock.userData.clock.running = v;
  tripClock.userData.clock.running = v;
}

/* ---------- the rocket ---------- */
const rocket = new THREE.Group();
{
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc6, roughness: .5, metalness: .15 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 16), bodyMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.07, 16),
    new THREE.MeshStandardMaterial({ color: 0xc96f4a, roughness: .5 }));
  nose.position.y = 0.115;
  const finMat = new THREE.MeshStandardMaterial({ color: 0xc96f4a, roughness: .6 });
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.06, 0.045), finMat);
    const a = i / 3 * Math.PI * 2;
    fin.position.set(Math.cos(a) * 0.055, -0.075, Math.sin(a) * 0.055);
    fin.rotation.y = -a;
    rocket.add(fin);
  }
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xd9a35f, metalness: .5, roughness: .4, emissive: 0x3a2a10 }));
  seat.rotation.x = Math.PI / 2; seat.position.y = 0.02; seat.name = 'seat';
  const seatGlow = glowSprite(0.5);
  seatGlow.position.y = 0.05; seatGlow.name = 'seatGlow'; seatGlow.visible = false;
  rocket.add(seatGlow);
  const flame = glowSprite(0.3, 'rgba(255,170,80,');
  flame.position.y = -0.14; flame.name = 'flame'; flame.visible = false;
  rocket.add(body, nose, seat, flame);
}
rocket.visible = false;
rocket.scale.setScalar(0.55);
scene.add(rocket);
const ROCKET_PARK = at(-0.19, 0.05, 0.18);   // clear of the trip clock's silhouette from the porch camera

/* ---------- the mountain ---------- */
const mountain = new THREE.Group();
{
  const rock = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 9),
    new THREE.MeshStandardMaterial({ color: 0xb56a48, roughness: .9 }));
  rock.position.y = 0.15;
  const snow = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 9),
    new THREE.MeshStandardMaterial({ color: 0xefe4cd, roughness: .8 }));
  snow.position.y = 0.27;
  mountain.add(rock, snow);
}
mountain.visible = false;
mountain.scale.setScalar(0.6);
scene.add(mountain);
const MOUNTAIN_BASE = at(0.19, 0, 0.44);
const SUMMIT_LOCAL = new THREE.Vector3(0, 0.3, 0);
const summitGlow = glowSprite(0.42);
summitGlow.name = 'summitGlow';
summitGlow.position.copy(SUMMIT_LOCAL);
summitGlow.visible = false;
mountain.add(summitGlow);

/* ---------- the satellite ---------- */
function makeSatellite(scale = 1) {
  const s = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a35f, metalness: .55, roughness: .35, emissive: 0x2e2210 });
  const bus = new THREE.Mesh(new THREE.BoxGeometry(.09, .12, .09), gold);
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x3d5478, metalness: .3, roughness: .5, emissive: 0x101c30 });
  const w1 = new THREE.Mesh(new THREE.BoxGeometry(.24, .004, .1), panelMat); w1.position.x = .17;
  const w2 = w1.clone(); w2.position.x = -.17;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .08, 6), gold);
  ant.position.y = -.09;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd9a8 }));
  beacon.position.y = .075; beacon.name = 'beacon';
  s.add(bus, w1, w2, ant, beacon);
  s.scale.setScalar(scale);
  return s;
}
const satellite = makeSatellite(0.55);
satellite.rotation.set(0.45, 0.5, 0.15);
satellite.add(glowSprite(0.26));
satellite.visible = false;
scene.add(satellite);
const SAT_R = 2.05;
const SAT_PARK_R = 1.65;

/* orbit ring for the satellite */
const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(SAT_R, 0.0045, 8, 160),
  new THREE.MeshBasicMaterial({ color: 0xf3e7d3, transparent: true, opacity: .25 }));
orbitRing.rotation.x = Math.PI / 2;
orbitRing.visible = false;
scene.add(orbitRing);

/* ---------- small helpers ---------- */
const smooth = t => t * t * (3 - 2 * t);
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
function castAt(e, obj) {
  ptr.set(((e.clientX-view().x) / view().width) * 2 - 1, -((e.clientY-view().y) / view().height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  return ray.intersectObject(obj, true).length > 0;
}
function screenPos(obj) {
  const p = obj.getWorldPosition ? obj.getWorldPosition(new THREE.Vector3()) : obj.position.clone();
  p.project(camera);
  return [view().x+(p.x * .5 + .5) * view().width, view().y+(-p.y * .5 + .5) * view().height];
}

/* tweens */
const tweens = [];
function tween(obj, to, dur, done) {
  tweens.push({ obj, from: obj.position.clone(), to: to.clone(), t: 0, dur: REDUCED ? Math.min(dur, 0.4) : dur, done });
}
function stepTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt / tw.dur;
    const k = smooth(Math.min(1, tw.t));
    tw.obj.position.lerpVectors(tw.from, tw.to, k);
    if (tw.t >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
}

/* ---------- step machine ---------- */
const calloutEl = document.getElementById('callout');
const hintEl = document.getElementById('hint');
const dotsEl = document.getElementById('dots');
const btnNext = document.getElementById('btnNext');
const nextLabel = document.getElementById('nextLabel');
const btnBack = document.getElementById('btnBack');

let stepIx = 0, gateDone = [], camFrom = null, camTo = null, camT = 1, camDur = 1.4;

function setCallout(text){calloutEl.textContent=text||'';calloutEl.classList.toggle('show',!!text);}
function setHint(t) { hintEl.textContent = t || ''; }
function renderDots() {
  dotsEl.innerHTML = STEPS.map((_, i) =>
    `<i class="${i < stepIx ? 'done' : i === stepIx ? 'now' : ''}"></i>`).join('');
}
function setGate(ok) {
  renderRoute();
}
let camInit = false;
const UP_Y = new THREE.Vector3(0, 1, 0);
function moveCamera(pos, tgt, dur = 1.4, up = null) {
  if (up) camera.up.copy(up);
  if (!camInit) { camInit = true; camera.position.copy(pos); camTarget.copy(tgt); camT = 1; camFrom = null; return; }
  camFrom = { p: camera.position.clone(), t: camTarget.clone() };
  camTo = { p: pos.clone(), t: tgt.clone() };
  camT = REDUCED ? 0.999 : 0;
  camDur = dur;
}
const driftP = new THREE.Vector3(), driftT = new THREE.Vector3();
function moveCamToward(p, t, dt) {
  driftP.copy(p); driftT.copy(t);
  const k = 1 - Math.pow(0.05, dt);
  camera.position.lerp(driftP, k); camTarget.lerp(driftT, k);
  camT = 1; camFrom = null;
}
function frameDist(r) {
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const halfW = halfH * camera.aspect;
  return Math.max(3.4, r / Math.min(halfH, halfW) * 1.08);
}
function wideCam(lift = 0.34) {
  const d = frameDist(SAT_R);
  const a = FLAG_LON;
  return new THREE.Vector3(Math.cos(a) * d * (1 - lift * .4), d * lift, Math.sin(a) * d * (1 - lift * .4));
}
function porchCam(back = 0.7, height = 0.34) {
  return PORCH.clone().addScaledVector(NORTH, -back).addScaledVector(UP, height);
}
function lookPorch(back, height, tgt, dur = 1.4) {
  if (view().width / view().height > 2) { back *= 1.1; }   // squarer screens: widen so the scene clears the dock
  moveCamera(porchCam(back, height), tgt || PORCH_TGT, dur, UP);
}
const PORCH_TGT = at(0.02, 0.11, 0);

/* tick the clocks */
function tickClocks(dt) {
  [homeClock, tripClock].forEach(cl => {
    const c = cl.userData.clock;
    if (!c.running) return;
    const before = Math.floor(c.ticks * 2);
    c.ticks += dt * TICKS_PER_SEC * c.rate;
    if (Math.floor(c.ticks * 2) !== before) drawClockFace(c);
  });
  // billboard faces to camera
  homeClock.quaternion.copy(camera.quaternion);
  tripClock.quaternion.copy(camera.quaternion);
}
function pulse(clock) {
  if (REDUCED) return;
  clock.userData.pulse = 1;
}

/* Deliberate route. Model time advances only during a requested action. */
let routePhase='action', part=0, activeAction=null, observedText='', sheetOpen=false,sequenceFocus=false;
const intro=[
 'Stand at the flag and look up. No clock, no phone. Could the sun tell you the time?',
 'Two clocks, fresh from the same box. Will they tick at the same rate?',
 'One clock rides a fast rocket and comes home. Will the two clocks still agree?',
 'Same clocks, a different trip: one waits high on a mountain. What changes up there?',
 'A GPS clock is both fast and high at once. Which effect wins?',
 'GPS clocks drift a little every day. How can engineers keep the map pin still?'
];
const observed=[
 'The Sun can mark a day, but it cannot supply the precise satellite timing a map needs. This drifting pin is an exaggerated illustration of timing error, not a measurement from the Sun.',
 'Same conditions, same rate: the two clocks have counted the same ticks.',
 'The travelling clock counted fewer ticks. Motion made it run slower relative to the ground clock. The gap is exaggerated.',
 'The high clock counted more ticks. Higher in the gravity field of Earth, it runs faster relative to the ground clock. The gap is exaggerated.',
 'At GPS height and speed, the height effect is larger: the clock gains about 38 millionths of a second per day. These tick gaps are exaggerated.',
 'A slower preset clock rate cancels the average gain in GPS orbit. The clocks keep pace and the map pin stays put. Real GPS also applies ongoing corrections.'
];
function hold(){routePhase='held';activeAction=null;bothRunning(false);if(stepIx>0)lookPorch(.62,.26,null,.6,UP);else lookPorch(1.5,.5,at(-.13,.1,0),.6);renderRoute();}
function runAction(duration,update,done){routePhase='moving';activeAction={elapsed:0,duration,update,done,focus:sequenceFocus};renderRoute();}
function moveObject(obj,to,duration,done){const from=obj.position.clone();runAction(duration,(k)=>obj.position.lerpVectors(from,to,smooth(k)),done);}
function startPart(){
 sequenceFocus=document.activeElement===btnNext;const i=stepIx;
 if(i===0){const from=pin.position.clone(),to=at(-.27,.11,0);runAction(3,(k)=>{pin.position.lerpVectors(from,to,k);layTrail(-.27*k);pinStep.days=Math.floor(k*3);},()=>{pinStep.days=3;hold();});}
 if(i===1){bothRunning(true);runAction(3,()=>{},hold);}
 if(i===2&&part===0){const seat=rocket.getObjectByName('seat').getWorldPosition(new THREE.Vector3());moveObject(tripClock,seat,.7,()=>{rocket.attach(tripClock);rocket.getObjectByName('seatGlow').visible=false;part=1;routePhase='action';renderRoute();});}
 else if(i===2){tripClock.userData.clock.rate=.45;bothRunning(true);rocket.getObjectByName('flame').visible=!REDUCED;const a=Math.atan2(rocket.position.z,rocket.position.x);moveCamera(wideCam(.3),new THREE.Vector3(),1,UP_Y);runAction(4,(k)=>{const ang=a+(REDUCED?Math.PI:Math.PI*4)*k;rocket.position.set(Math.cos(ang)*1.55,.12,Math.sin(ang)*1.55);rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(-Math.sin(ang),0,Math.cos(ang)));},()=>{bothRunning(false);rocket.getObjectByName('flame').visible=false;scene.attach(tripClock);moveObject(tripClock,TRIP_POS,.7,()=>{lookPorch(.95,.36,null,1,UP);hold();});});}
 if(i===3&&part===0){const top=mountain.localToWorld(SUMMIT_LOCAL.clone());moveObject(tripClock,top,.8,()=>{summitGlow.visible=false;tripClock.userData.clock.rate=1.6;bothRunning(true);runAction(3,()=>{},()=>{bothRunning(false);part=1;routePhase='action';renderRoute();});});}
 else if(i===3){moveObject(tripClock,TRIP_POS,.8,hold);}
 if(i===4){satellite.attach(tripClock);tripClock.position.set(0,.12,0);tripClock.userData.clock.rate=1.25;bothRunning(true);orbitRing.visible=true;moveCamera(wideCam(.26),new THREE.Vector3(0,.2,0),1,UP_Y);runAction(4,(k)=>{satellite.position.copy(surfPoint(FLAG_LON+(REDUCED?Math.PI:Math.PI*2)*k,SAT_PARK_R+(SAT_R-SAT_PARK_R)*k));},()=>{bothRunning(false);scene.attach(tripClock);moveObject(tripClock,TRIP_POS,.8,()=>{lookPorch(.95,.36,null,1,UP);hold();});});}
 if(i===5&&part===0){const c=tripClock.userData.clock;const from=c.preset??1;runAction(1,(k)=>{c.preset=from+(.8-from)*k;drawClockFace(c);},()=>{c.preset=.8;c.targetArc=null;drawClockFace(c);part=1;routePhase='action';renderRoute();});}
 else if(i===5&&part===1){satellite.attach(tripClock);tripClock.position.set(0,.12,0);tripClock.userData.clock.rate=tripClock.userData.clock.preset*1.25;bothRunning(true);orbitRing.visible=true;moveCamera(wideCam(.26),new THREE.Vector3(0,.2,0),1,UP_Y);runAction(4,(k)=>{satellite.position.copy(surfPoint(FLAG_LON+(REDUCED?Math.PI:Math.PI*2)*k,SAT_PARK_R+(SAT_R-SAT_PARK_R)*k));},()=>{bothRunning(false);scene.attach(tripClock);moveObject(tripClock,TRIP_POS,.8,()=>{lookPorch(1,.4,null,1,UP);sun.visible=true;part=2;routePhase='action';renderRoute();});});}
 else if(i===5){bothRunning(true);runAction(3,()=>{},()=>{theFix.days=3;hold();});}
}
function renderRoute(){
 const labels=[['Pass three days'],['Run both clocks'],['Load the clock','Fly and compare'],['Raise the clock','Bring it home'],['Fly fast and high'],['Slow the clock rate','Launch the clock','Pass three days']];
 const available=routePhase!=='moving';control(btnNext,available);control(btnBack,stepIx>0&&available);nextLabel.textContent=routePhase==='held'?'What happened?':routePhase==='observed'?(stepIx===5?'Replay':'Next'):labels[stepIx][part];hintEl.textContent='';
}
function control(el,on){el.inert=!on;el.classList.toggle('not-ready',!on);el.setAttribute('aria-hidden',String(!on));}
function setupStep(i){
 if(tripClock.parent!==scene)scene.attach(tripClock);activeAction=null;tweens.length=0;routePhase='action';part=0;theFix.winding=false;endDrag();bothRunning(false);clockToStand();
 rocket.visible=i===2;mountain.visible=i===3;satellite.visible=i>=4;orbitRing.visible=false;sun.visible=i===0;pin.visible=i===0||i===5;trailMat.opacity=pin.visible?.8:0;layTrail(.001);
 flag.position.copy(at(.14,0,-.04));flag.scale.setScalar(.85);pin.scale.setScalar(.85);pin.position.copy(at(0,.11,0));pinStep.days=0;theFix.days=0;
 homeClock.visible=tripClock.visible=i>0;standsShow(i>0);
 for(const cl of [homeClock,tripClock]){const c=cl.userData.clock;c.ticks=0;c.rate=1;c.running=false;c.preset=1;c.targetArc=null;drawClockFace(c);}
 rocket.position.copy(ROCKET_PARK);rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),UP);rocket.getObjectByName('flame').visible=false;rocket.getObjectByName('seatGlow').visible=i===2;
 mountain.position.copy(MOUNTAIN_BASE);mountain.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),UP);mountain.traverse(o=>{if(o.material){o.material.transparent=true;o.material.opacity=1;}});summitGlow.visible=i===3;
 satellite.position.copy(surfPoint(FLAG_LON,SAT_PARK_R));
 if(i===0)lookPorch(1,.4,null,1);else if(i===3)lookPorch(1.5,.38,at(.01,.13,0),1);else if(i>=4)lookPorch(1.4,.55,at(0,.3,0),1);else lookPorch(.9,.36,at(-.05,.11,0),1);
 setCallout(intro[i]);renderRoute();
}
function directDown(e){
 if(routePhase!=='action')return 'wait';
 if((stepIx===0||stepIx===5&&part===2)&&castAt(e,sun)){startPart();return true;}
 if(stepIx===1&&(castAt(e,homeClock)||castAt(e,tripClock))){startPart();return true;}
 if(stepIx===2&&part===1&&castAt(e,rocket)){startPart();return true;}
 if(stepIx===5&&part===1&&castAt(e,satellite)){startPart();return true;}
 if(stepIx===3&&part===1&&castAt(e,tripClock)){startPart();return true;}
 if(stepIx===5&&part===0&&castAt(e,tripClock)){theFix.winding=true;theFix.windMove(e);return true;}
 if([2,3,4].includes(stepIx)&&part===0&&castAt(e,tripClock)){
  startDrag(e,tripClock,p=>{const goal=stepIx===2?rocket.getObjectByName('seat').getWorldPosition(new THREE.Vector3()):stepIx===3?mountain.localToWorld(SUMMIT_LOCAL.clone()):satellite.getWorldPosition(new THREE.Vector3());const a=goal.clone().project(camera),b=p.clone().project(camera);if(Math.hypot((a.x-b.x)*view().width/2,(a.y-b.y)*view().height/2)<64){endDrag();startPart();}});return true;
 }
}
const pinStep={days:0},twoClocks={},fastTrip={},highPerch={},satTrip={},theFix={days:0,winding:false,windMove(e){const[cx,cy]=screenPos(tripClock),a=Math.atan2(e.clientX-cx,-(e.clientY-cy));let v=a/(Math.PI*2)*TICKS_PER_REV;while(v>.5)v-=TICKS_PER_REV;tripClock.userData.clock.preset=1+.2*Math.max(-5,Math.min(0,v))/5;drawClockFace(tripClock.userData.clock);},move(e){if(this.winding)this.windMove(e);},up(){if(!this.winding)return;this.winding=false;if(tripClock.userData.clock.preset<=.82)startPart();}};
for(const obj of [pinStep,twoClocks,fastTrip,highPerch,satTrip,theFix]){obj.enter=()=>setupStep(stepIx);obj.exit=()=>{};obj.down=directDown;}
/* ---------- drag machinery ---------- */
let dragClock = null, dragOnRelease = null;
const dragPlane = new THREE.Plane();
const dragHit = new THREE.Vector3();
function startDrag(e, clock, onRelease) {
  dragClock = clock; dragOnRelease = onRelease;
  const n = new THREE.Vector3();
  camera.getWorldDirection(n);
  dragPlane.setFromNormalAndCoplanarPoint(n, clock.getWorldPosition(new THREE.Vector3()));
  dragMove(e);
}
function dragMove(e) {
  if (!dragClock) return;
  ptr.set(((e.clientX-view().x) / view().width) * 2 - 1, -((e.clientY-view().y) / view().height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  if (ray.ray.intersectPlane(dragPlane, dragHit)) {
    // keep it above ground and inside the playground
    if (dragHit.length() < 1.05) dragHit.setLength(1.05);
    if (dragHit.length() > 3.1) dragHit.setLength(3.1);
    if (dragClock.parent === scene) dragClock.position.copy(dragHit);
    else {
      // riding a carrier: convert to carrier-local
      dragClock.parent.worldToLocal(dragHit);
      dragClock.position.copy(dragHit);
    }
  }
}
function endDrag() {
  dragClock = null; dragOnRelease = null;
}

/* ---------- interaction cues: idle nudge + wrong-tap ---------- */
let lastAct = performance.now(), lastNudge = 0;
function currentCueTarget(){if(routePhase!=='action')return null;if(stepIx===0||stepIx===5&&part===2)return sun;if(stepIx===2&&part===1)return rocket;if(stepIx===5&&part===1)return satellite;return tripClock;}
function cueWrong() {
  hintEl.classList.remove('chip-flash'); void hintEl.offsetWidth; hintEl.classList.add('chip-flash');
  setTimeout(() => hintEl.classList.remove('chip-flash'), 900);
}

const STEPS = [pinStep, twoClocks, fastTrip, highPerch, satTrip, theFix];

/* ---------- navigation ---------- */
function goto(i) {
  lastAct = performance.now(); lastNudge = 0;
  const prev = STEPS[stepIx];
  if (prev && prev.exit) prev.exit();
  stepIx = i;
  endDrag();
  renderDots();
  control(btnBack,i>0);
  nextLabel.textContent = i === STEPS.length - 1 ? 'Play again' : 'Next';
  setCallout(''); setHint('');
  setGate(!!gateDone[i]);
  STEPS[i].enter();
  scrollTo(0, 0);
}
function resetAll() {
  gateDone = [];
  rocket.visible = false; mountain.visible = false;
  satellite.visible = false; orbitRing.visible = false; sun.visible = false;
  trailMat.opacity = 0;
  const flame = rocket.getObjectByName('flame'); if (flame) flame.visible = false;
  if (tripClock.parent !== scene) scene.attach(tripClock);
  goto(0);
}
btnNext.addEventListener('click',()=>{if(routePhase==='moving')return;if(routePhase==='held'){routePhase='observed';setCallout(observed[stepIx]);renderRoute();return;}if(routePhase==='observed'){if(stepIx===5)resetAll();else goto(stepIx+1);return;}startPart();});
btnBack.addEventListener('click',()=>{if(stepIx>0)goto(stepIx-1);});
// Arrow-key journey (standing rule): ArrowRight = Next, ArrowLeft = Back. Keys mirror
// the buttons, so they no-op wherever a button is unavailable. Repeats and modifiers
// are ignored; inert in editable controls and while the sheet is open.
addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  const t=e.target;
  if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.tagName==='BUTTON'||t.isContentEditable))return;
  if(sheetOpen)return;
  if(e.key==='ArrowRight'){if(!btnNext.classList.contains('not-ready')){e.preventDefault();btnNext.click();}}
  else if(stepIx>0&&!btnBack.classList.contains('not-ready')){e.preventDefault();btnBack.click();}
});
document.getElementById('btnReset').addEventListener('click',resetAll);
const sheet=document.getElementById('sheet'),sheetCard=document.getElementById('sheetCard'),sheetTitle=sheetCard.querySelector('h2');sheetTitle.tabIndex=-1;let returnFocus=null;
function closeSheet(){sheet.hidden=true;sheetOpen=false;document.getElementById('hud').inert=false;document.getElementById('dock').inert=false;stage.inert=false;returnFocus?.focus();}
document.getElementById('btnInfo').addEventListener('click',()=>{returnFocus=document.activeElement;sheet.hidden=false;sheetOpen=true;sheetCard.scrollTop=0;document.getElementById('hud').inert=true;document.getElementById('dock').inert=true;stage.inert=true;sheetTitle.focus({preventScroll:true});});
document.getElementById('btnCloseSheet').addEventListener('click',closeSheet);sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet();});
addEventListener('keydown',e=>{if(!sheetOpen)return;if(e.key==='Escape'){closeSheet();return;}if(e.key==='Tab'){const list=[...sheetCard.querySelectorAll('a[href],button')],first=list[0],last=list.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===sheetTitle)){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});

/* ---------- pointer dispatch on the scene ---------- */
{
  const el = renderer.domElement;
  let downXY = null;
  el.addEventListener('pointerdown', e => {
    if(sheetOpen||routePhase!=='action')return;el.setPointerCapture(e.pointerId);downXY = [e.clientX, e.clientY];
    const s = STEPS[stepIx];
    const acted = s.down && s.down(e);
    lastAct = performance.now();
    if (!acted && !gateDone[stepIx]) cueWrong();
  });
  el.addEventListener('pointermove', e => {
    if (dragClock) { dragMove(e); return; }
    const s = STEPS[stepIx]; s.move && s.move(e);
  });
  el.addEventListener('pointerup', e => {
    if (dragClock && dragOnRelease) {
      const p = dragClock.getWorldPosition(new THREE.Vector3());
      const cb = dragOnRelease; endDrag();
      cb(p);
      // if not accepted, ease home
      if (tripClock.parent === scene && ![TRIP_POS].some(h => tripClock.position.distanceTo(h) < 0.02)) {
        if (routePhase === 'action' && part === 0) tween(tripClock, TRIP_POS, 0.6);
      }
    }
    const s = STEPS[stepIx]; s.up && s.up(e);
    downXY = null;
  });
  el.addEventListener('pointercancel',()=>{if(dragClock){endDrag();tween(tripClock,TRIP_POS,.3);}theFix.winding=false;downXY=null;});
}

/* ---------- main loop ---------- */
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
  if (!sheetOpen && camT < 1 && camFrom && camTo) {
    camT = Math.min(1, camT + dt / camDur);
    const k = smooth(camT);
    camera.position.lerpVectors(camFrom.p, camTo.p, k);
    camTarget.lerpVectors(camFrom.t, camTo.t, k);
  }
  camera.lookAt(camTarget);
  if(sheetOpen){renderer.render(scene,camera);return;}
  stepTweens(dt);
  if(activeAction){const a=activeAction;const previous=a.elapsed;a.elapsed=REDUCED?a.duration:Math.min(a.duration,a.elapsed+dt);tickClocks(a.elapsed-previous);a.update(a.elapsed/a.duration);if(a.elapsed>=a.duration){const focus=a.focus;activeAction=null;a.done();if((focus||sequenceFocus)&&routePhase!=='moving'&&(document.activeElement===document.body||document.activeElement===btnNext))btnNext.focus({preventScroll:true});}}
  else{homeClock.quaternion.copy(camera.quaternion);tripClock.quaternion.copy(camera.quaternion);}
  const s = STEPS[stepIx];
  // pulses
  [homeClock, tripClock, sun, rocket, satellite].forEach(o => {
    if (o.userData.pulse) {
      o.userData.pulse = Math.max(0, o.userData.pulse - dt / 1.1);
      const k = o.userData.pulse;
      o.scale.setScalar(1 + Math.sin(k * Math.PI * 3) * k * .3);
      if (!o.userData.pulse) o.scale.setScalar(1);
    }
  });
  // idle nudge: pulse the one current target after 6.5s quiet, re-flash every 8s
  {
    const cueT = currentCueTarget();
    if (cueT && !REDUCED && now - lastAct > 6500 && now - lastNudge > 8000) { lastNudge = now; pulse(cueT); }
  }
  // idle sun breathing (invites the tap), pin bob
  const t = now / 1000;
  if (sun.visible && !REDUCED) sun.children[0].scale.setScalar(1 + 0.08 * Math.sin(t * 2.2));
  if (pin.visible && !REDUCED && routePhase==='action' && STEPS[stepIx] === pinStep && pinStep.days === 0) {
    pin.position.y = at(0, 0.11, 0).y + 0.012 * Math.sin(t * 2);
  }
  const stars = scene.getObjectByName('stars');
  if (stars && !REDUCED) stars.rotation.y += dt * 0.004;
  if (params.get('zoom') === 'trip') {
    camera.position.copy(tripClock.getWorldPosition(new THREE.Vector3()).addScaledVector(NORTH, -0.3).addScaledVector(UP, 0.05));
    camTarget.copy(tripClock.getWorldPosition(new THREE.Vector3()));
    camT = 1; camFrom = null;
  }
  if (params.get('debug')) {
    const d = camera.position.distanceTo(tripClock.getWorldPosition(new THREE.Vector3()));
    document.title = JSON.stringify({ cam: camera.position.toArray().map(v => +v.toFixed(2)), tgt: camTarget.toArray().map(v => +v.toFixed(2)), dtrip: +d.toFixed(2) });
  }
  document.getElementById('clockReadout').textContent=stepIx===0?'':`Ground ${homeClock.userData.clock.ticks.toFixed(1)} · Travel ${tripClock.userData.clock.ticks.toFixed(1)} ticks${stepIx===5?' · preset '+(tripClock.userData.clock.preset*100).toFixed(0)+'%':''}`;
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = view().width / view().height;
  camera.updateProjectionMatrix();
  renderer.setSize(view().width, view().height);
});

/* ---------- init ---------- */
{
  const s = parseInt(params.get('step') || '0', 10);
  if (params.get('gates') === '1') gateDone = [1, 1, 1, 1, 1, 1].map(Boolean);
  goto(Math.max(0, Math.min(STEPS.length - 1, s)));
  requestAnimationFrame(loop);
}

/* ---------- test hooks (fleet gate probes; no effect on play) ---------- */
window.__sky = {
  get step() { return stepIx; },
  get gates() { return STEPS.map((_, i) => !!gateDone[i]); },
  nextDisabled() { return btnNext.classList.contains('not-ready'); },
  goto,
  world(name) {
    const v = new THREE.Vector3();
    if (name === 'summit') mountain.localToWorld(v.copy(SUMMIT_LOCAL));
    else if (name === 'seat') rocket.getObjectByName('seat').getWorldPosition(v);
    else if (name === 'satellite') satellite.getWorldPosition(v);
    else if (name === 'sun') sun.getWorldPosition(v);
    else if (name === 'home') homeClock.getWorldPosition(v);
    else if (name === 'trip') tripClock.getWorldPosition(v);
    else if (name === 'rocket') rocket.getWorldPosition(v);
    else if (name === 'camdir') { camera.getWorldDirection(v); }
    else return null;
    return v.toArray();
  },
  xy(name) {
    const v = new THREE.Vector3();
    if (name === 'summit') mountain.localToWorld(v.copy(SUMMIT_LOCAL));
    else if (name === 'seat') rocket.getObjectByName('seat').getWorldPosition(v);
    else if (name === 'satellite') satellite.getWorldPosition(v);
    else if (name === 'sun') sun.getWorldPosition(v);
    else if (name === 'home') homeClock.getWorldPosition(v);
    else if (name === 'trip') tripClock.getWorldPosition(v);
    else if (name === 'rocket') rocket.getWorldPosition(v);
    else if (name === 'pin') pin.getWorldPosition(v);
    else return null;
    const p = v.project(camera);
    return { x: view().x+(p.x * 0.5 + 0.5) * view().width, y: view().y+(-p.y * 0.5 + 0.5) * view().height };
  },
  state(){return{step:stepIx,phase:routePhase,part,days:stepIx===0?pinStep.days:theFix.days,home:homeClock.userData.clock.ticks,trip:tripClock.userData.clock.ticks,rate:tripClock.userData.clock.rate,preset:tripClock.userData.clock.preset,action:!!activeAction};},
  dbgCast(x, y) { return castAt({ clientX: x, clientY: y }, sun); },
  dbgSun() { return { visible: sun.visible, parent: !!sun.parent, pos: sun.getWorldPosition(new THREE.Vector3()).toArray().map(v=>+v.toFixed(2)), kids: sun.children.map(c=>c.type+':'+c.visible) }; },
  dbgAuto() { const s = STEPS[5]; return { dayAuto: !!s.dayAuto, dayT: s.dayT, days: s.days, phase: s.phase }; },
};

/* boot hook: ?step=N jumps straight to a step with earlier gates marked done */
{
  const s0 = parseInt(params.get('step') || '0', 10);
  if (s0 > 0 && s0 < STEPS.length) {
    for (let i = 0; i < s0; i++) gateDone[i] = true;
    goto(s0);
  }
}

/* ---------- theme: light by default, dark as saved toggle ---------- */
const THEME_KEY = 'sc-theme';
const hemiLight = scene.children.find(o => o.isHemisphereLight);
function applyTheme(mode, persist) {
  const day = mode !== 'dark';
  document.documentElement.dataset.theme = day ? '' : 'dark';
  const starPts = scene.getObjectByName('stars');
  if (starPts) { starPts.material.color.set(day ? 0x8a6d3b : 0xf7e6c8); starPts.material.opacity = day ? 0.45 : 0.75; }
  if (hemiLight) hemiLight.groundColor.set(day ? 0xd8c5a4 : 0x2a1c10);
  const b = document.getElementById('btnTheme');
  if (b) {
    b.innerHTML = day ? '&#9790;' : '&#9788;';
    b.setAttribute('aria-label', day ? 'Use dark theme' : 'Use light theme');
    b.setAttribute('aria-pressed', String(!day));
  }
  if (persist) try { localStorage.setItem(THEME_KEY, mode); } catch {}
}
document.getElementById('btnTheme').addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
});
applyTheme((() => { try { return localStorage.getItem(THEME_KEY) || 'light'; } catch { return 'light'; } })(), false);
