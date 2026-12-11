import * as THREE from './vendor/three.module.js';
import { BEATS, primaryLabel, strokeProgress, cyclePhase } from './sequence.mjs';

const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let REDUCED = mqReduce.matches, motionOverride = null;
mqReduce.addEventListener('change', e => { if (motionOverride === null) setReduced(e.matches, false); });
const params = new URLSearchParams(location.search);

/* ---------- basics ---------- */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200);
const camTarget = new THREE.Vector3(0, 1.4, 0);

const skyLight = new THREE.HemisphereLight(0xe5f4f0, 0x78908d, 1.6);
scene.add(skyLight);
const fillLight = new THREE.AmbientLight(0xe5f1ed, .9);
scene.add(fillLight);
const sun = new THREE.DirectionalLight(0xffd9a8, 1.35);
sun.position.set(5, 4, 4);
scene.add(sun);

const easeOut = t => 1 - Math.pow(1 - t, 3);
const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
function castAt(e, obj) {
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  return ray.intersectObject(obj, true).length > 0;
}
function glowSprite(size, color) {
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

/* ---------- materials ---------- */
const MAT = {
  cream: new THREE.MeshStandardMaterial({ color: 0xe8dcc6, roughness: .55, metalness: .15 }),
  piston: new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: .38, metalness: .4 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: .7, metalness: .25 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x241708, roughness: .85, metalness: .1 }),
  plate: new THREE.MeshStandardMaterial({ color: 0x2c1f10, roughness: .95 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xb4762a, roughness: .5, metalness: .35 }),
  terra: new THREE.MeshStandardMaterial({ color: 0xc96f4a, roughness: .75 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: .85 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: .95 }),
};

/* ---------- beat 1: the truck ---------- */
const truckGroup = new THREE.Group();
const ground = new THREE.Mesh(new THREE.BoxGeometry(40, 0.06, 8), MAT.plate);
ground.position.y = -0.03;
ground.visible = false;
scene.add(ground);
const wheels = [];
const loadGroup = new THREE.Group();
{
  const cab = new THREE.Mesh(new THREE.BoxGeometry(.55, .58, .6), MAT.cream);
  cab.position.set(-1.15, .62, 0);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .56), MAT.cream);
  nose.position.set(-1.55, .48, 0);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, .12, .66), MAT.terra);
  bed.position.set(.15, .48, 0);
  truckGroup.add(cab, nose, bed);
  const wheelGeo = new THREE.CylinderGeometry(.22, .22, .12, 20);
  [-1.3, -.35, .55, 1.0].forEach(x => {
    [-.33, .33].forEach(z => {
      const w = new THREE.Mesh(wheelGeo, MAT.dark);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, .22, z);
      wheels.push(w); truckGroup.add(w);
    });
  });
  const crateGeo = new THREE.BoxGeometry(.5, .45, .5);
  [[-.42, 0], [.13, 0], [.68, 0]].forEach(([x, z]) => {
    const c = new THREE.Mesh(crateGeo, MAT.wood);
    c.position.set(x, .78, z);
    loadGroup.add(c);
  });
  [[-.14, 0], [.41, 0]].forEach(([x, z]) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(.45, .42, .45), MAT.wood);
    c.position.set(x, 1.22, z);
    loadGroup.add(c);
  });
  const boulder = new THREE.Mesh(new THREE.IcosahedronGeometry(.42, 1), MAT.rock);
  boulder.position.set(.12, 1.72, 0); boulder.scale.y = .82;
  loadGroup.add(boulder);
  loadGroup.position.set(0, 0, 0);
  truckGroup.add(loadGroup);
  truckGroup.position.x = 0.0;
  truckGroup.visible = false;
  scene.add(truckGroup);
}

/* ---------- the engine rig ---------- */
const CR = 0.5;                       // cylinder inner radius
const CRANK_R = 0.55, ROD_L = 1.75;
const TDC = CRANK_R + ROD_L;          // 2.30 piston-top height at top
const BDC = -CRANK_R + ROD_L;         // 1.20 at bottom
const HEAD_Y = 2.45;                  // underside of the head
function pistonTopY(theta) {
  const s = Math.sin(theta);
  return CRANK_R * Math.cos(theta) + Math.sqrt(Math.max(1e-4, ROD_L * ROD_L - (CRANK_R * s) * (CRANK_R * s)));
}

const engine = new THREE.Group();
engine.rotation.y = -0.26;
engine.position.set(0, -0.1, 0);
engine.visible = false;
scene.add(engine);

const backplate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.6, 0.12), MAT.plate);
backplate.position.set(0, 1.3, -0.52);
engine.add(backplate);
const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.0), MAT.dark);
base.position.set(0, -0.98, 0);
engine.add(base);

const glass = new THREE.Mesh(
  new THREE.CylinderGeometry(CR + .06, CR + .06, 1.55, 48, 1, true),
  new THREE.MeshStandardMaterial({ color: 0xf3e7d3, transparent: true, opacity: .13, side: THREE.DoubleSide, roughness: .12, metalness: 0, depthWrite: false }));
glass.position.y = 1.85;
engine.add(glass);
const rimGeo = new THREE.TorusGeometry(CR + .06, .022, 8, 48);
[HEAD_Y].forEach(y => {
  const rim = new THREE.Mesh(rimGeo, MAT.cream);
  rim.rotation.x = Math.PI / 2; rim.position.y = y;
  engine.add(rim);
});

const head = new THREE.Mesh(new THREE.CylinderGeometry(CR + .18, CR + .18, .2, 48), MAT.bronze);
head.position.y = HEAD_Y + .1;
engine.add(head);

/* valves: left = intake, right = exhaust */
function makeValve(side) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, .5, 10), MAT.bronze);
  stem.position.y = .25;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .05, 12), MAT.dark);
  cap.position.y = .52;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.11, .13, .05, 16), MAT.piston);
  disc.position.y = -.04;
  g.add(stem, cap, disc);
  g.position.set(side * .26, HEAD_Y, 0);
  engine.add(g);
  return g;
}
const valveIn = makeValve(-1);
const valveEx = makeValve(1);

/* pipes on the head */
function makePipe(side) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .5, 14), MAT.bronze);
  p.position.set(side * .58, HEAD_Y + .18, 0);
  p.rotation.z = side * -0.72;
  engine.add(p);
  return p;
}
makePipe(-1); makePipe(1);

/* injector (center) */
const injector = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .42, 12), MAT.amber);
  body.position.y = .21;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.05, .14, 12), MAT.amber);
  tip.rotation.x = Math.PI; tip.position.y = -.05;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .07, 12), MAT.dark);
  cap.position.y = .45;
  injector.add(body, tip, cap);
  injector.position.set(0, HEAD_Y + .02, 0);
  engine.add(injector);
}
const injectorHit = new THREE.Mesh(new THREE.SphereGeometry(.45, 8, 8),
  new THREE.MeshBasicMaterial({ visible: false }));
injectorHit.position.set(0, HEAD_Y + .25, 0);
engine.add(injectorHit);

/* guide layer spotlights: one glow on the exact thing to touch per step */
const guideGlows = {
  truck: glowSprite(2.6, 'rgba(240,166,60,'),
  piston: glowSprite(1.6, 'rgba(240,166,60,'),
  injector: glowSprite(.9, 'rgba(240,166,60,')
};
guideGlows.truck.position.set(.45, .85, .45);
guideGlows.piston.position.set(0, .1, .3);
guideGlows.injector.position.set(0, HEAD_Y + .05, .18);
Object.values(guideGlows).forEach(g => { g.visible = false; });
scene.add(guideGlows.truck);
engine.add(guideGlows.piston, guideGlows.injector);

/* piston, rod, crank, flywheel */
const piston = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.CylinderGeometry(CR - .03, CR - .03, .3, 40), MAT.piston);
  piston.add(body);
  const ringGeo = new THREE.TorusGeometry(CR - .028, .012, 6, 40);
  [-.08, .08].forEach(y => {
    const r = new THREE.Mesh(ringGeo, MAT.dark);
    r.rotation.x = Math.PI / 2; r.position.y = y;
    piston.add(r);
  });
  engine.add(piston);
}
const crankGroup = new THREE.Group();
engine.add(crankGroup);
{
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .16, 32), MAT.bronze);
  disc.rotation.x = Math.PI / 2;
  crankGroup.add(disc);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .3, 10), MAT.amber);
  pin.rotation.x = Math.PI / 2;
  pin.position.set(0, CRANK_R, .1);
  crankGroup.add(pin);
}
const flywheel = new THREE.Mesh(new THREE.TorusGeometry(.68, .09, 10, 44), MAT.bronze);
flywheel.position.z = -.3;
engine.add(flywheel);
const rod = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, ROD_L, 10), MAT.piston);
engine.add(rod);

let theta = Math.PI;          // crank angle, continuous, increases with the cycle
function setCrank(th) {
  theta = th;
  crankGroup.rotation.z = th;
  flywheel.rotation.z = th;
  const px = -CRANK_R * Math.sin(th), py = CRANK_R * Math.cos(th);
  const pTop = pistonTopY(th);
  piston.position.y = pTop - .15;
  const ppy = pTop - .28;                     // piston pin height
  rod.position.set(px / 2, (py + ppy) / 2, .1);
  rod.rotation.z = Math.atan2(-(px - 0), py - ppy);
}

/* ---------- air particles ---------- */
const AIR_N = 110;
const airPos = new Float32Array(AIR_N * 3);
const airVel = new Float32Array(AIR_N * 3);
const airCol = new Float32Array(AIR_N * 3);
const airGeo = new THREE.BufferGeometry();
airGeo.setAttribute('position', new THREE.BufferAttribute(airPos, 3));
airGeo.setAttribute('color', new THREE.BufferAttribute(airCol, 3));
const airPts = new THREE.Points(airGeo, new THREE.PointsMaterial({
  size: .055, vertexColors: true, transparent: true, opacity: .95, depthWrite: false }));
airPts.frustumCulled = false;
engine.add(airPts);
let airCount = 0;
let airBurnt = 0, airBurntTarget = 0;
let heat = 0;
let intakeOpen = false, exhaustOpen = false;

const C_FRESH = new THREE.Color(0xf3e7d3);
const C_HOT = new THREE.Color(0xff8a3d);
const C_BURNT = new THREE.Color(0x9a8f7c);
const tmpC = new THREE.Color();

function spawnAir(i, scatter) {
  if (scatter) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (CR - .1);
    airPos[i * 3] = Math.cos(a) * r;
    airPos[i * 3 + 1] = pistonTopY(theta) + .08 + Math.random() * Math.max(.1, HEAD_Y - pistonTopY(theta) - .16);
    airPos[i * 3 + 2] = Math.sin(a) * r;
    airVel[i * 3] = (Math.random() - .5) * .6;
    airVel[i * 3 + 1] = (Math.random() - .5) * .6;
    airVel[i * 3 + 2] = (Math.random() - .5) * .6;
  } else {
    airPos[i * 3] = -.26 + (Math.random() - .5) * .1;
    airPos[i * 3 + 1] = HEAD_Y - .08;
    airPos[i * 3 + 2] = (Math.random() - .5) * .1;
    airVel[i * 3] = (Math.random() - .5) * .3;
    airVel[i * 3 + 1] = -.8 - Math.random() * .8;
    airVel[i * 3 + 2] = (Math.random() - .5) * .3;
  }
}
function airSetTarget(want, puffsOut, scatter) {
  want = clamp(Math.round(want), 0, AIR_N);
  while (airCount < want) { spawnAir(airCount, scatter); airCount++; }
  while (airCount > want) {
    airCount--;
    if (puffsOut && airCount % 3 === 0) puff();
  }
  airGeo.setDrawRange(0, airCount);
}
function updateAir(dt, pTop) {
  airBurnt += (airBurntTarget - airBurnt) * Math.min(1, 4 * dt);
  const speed = (REDUCED ? .35 : 1) * (.8 + heat * 2.6);
  const bot = pTop + .04, top = HEAD_Y - .06, rr = CR - .06;
  for (let i = 0; i < airCount; i++) {
    const j = i * 3;
    airVel[j] += (Math.random() - .5) * speed * dt * 14;
    airVel[j + 1] += (Math.random() - .5) * speed * dt * 14;
    airVel[j + 2] += (Math.random() - .5) * speed * dt * 14;
    const damp = Math.pow(.3, dt);
    airVel[j] *= damp; airVel[j + 1] *= damp; airVel[j + 2] *= damp;
    airPos[j] += airVel[j] * dt; airPos[j + 1] += airVel[j + 1] * dt; airPos[j + 2] += airVel[j + 2] * dt;
    const r2 = airPos[j] * airPos[j] + airPos[j + 2] * airPos[j + 2];
    if (r2 > rr * rr) {
      const r = Math.sqrt(r2), nx = airPos[j] / r, nz = airPos[j + 2] / r;
      airPos[j] = nx * rr; airPos[j + 2] = nz * rr;
      const d = airVel[j] * nx + airVel[j + 2] * nz;
      airVel[j] -= 2 * d * nx; airVel[j + 2] -= 2 * d * nz;
    }
    if (airPos[j + 1] < bot) { airPos[j + 1] = bot; airVel[j + 1] = Math.abs(airVel[j + 1]); }
    if (airPos[j + 1] > top) { airPos[j + 1] = top; airVel[j + 1] = -Math.abs(airVel[j + 1]); }
    tmpC.copy(C_FRESH).lerp(C_HOT, heat).lerp(C_BURNT, airBurnt);
    airCol[j] = tmpC.r; airCol[j + 1] = tmpC.g; airCol[j + 2] = tmpC.b;
  }
  airGeo.attributes.position.needsUpdate = true;
  airGeo.attributes.color.needsUpdate = true;
}

/* exhaust puffs */
const puffs = [];
for (let i = 0; i < 12; i++) {
  const s = glowSprite(.3, 'rgba(190,178,158,');
  s.visible = false; engine.add(s);
  puffs.push({ s, t: 1 });
}
let puffIx = 0;
function puff() {
  const p = puffs[puffIx++ % puffs.length];
  p.t = 0;
  p.s.position.set(.74, HEAD_Y + .3, 0);
  p.s.visible = true;
}
function updatePuffs(dt) {
  for (const p of puffs) {
    if (p.t >= 1) { p.s.visible = false; continue; }
    p.t = Math.min(1, p.t + dt / (REDUCED ? .5 : 1.3));
    p.s.position.y += dt * .5;
    p.s.position.x += dt * .3;
    p.s.scale.setScalar(.25 + p.t * .5);
    p.s.material.opacity = (1 - p.t) * .5;
  }
}

/* fuel mist + combustion flash */
const MIST_N = 26;
const mistPos = new Float32Array(MIST_N * 3);
const mistVel = new Float32Array(MIST_N * 3);
const mistGeo = new THREE.BufferGeometry();
mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
const mistPts = new THREE.Points(mistGeo, new THREE.PointsMaterial({
  size: .045, color: 0xf0a63c, transparent: true, opacity: 0, depthWrite: false }));
mistPts.frustumCulled = false;
engine.add(mistPts);
airGeo.setDrawRange(0, 0);
let mistT = 1;
function mist() {
  for (let i = 0; i < MIST_N; i++) {
    const j = i * 3;
    mistPos[j] = 0; mistPos[j + 1] = HEAD_Y - .06; mistPos[j + 2] = 0;
    const a = Math.random() * Math.PI * 2, r = .5 + Math.random() * 1.2;
    mistVel[j] = Math.cos(a) * r * .55;
    mistVel[j + 1] = -1.2 - Math.random() * 1.2;
    mistVel[j + 2] = Math.sin(a) * r * .55;
  }
  mistT = 0;
}
function updateMist(dt) {
  if (mistT >= .4) { mistPts.material.opacity = 0; return; }
  mistT += dt;
  for (let i = 0; i < MIST_N * 3; i++) mistPos[i] += mistVel[i] * dt;
  mistGeo.attributes.position.needsUpdate = true;
  mistPts.material.opacity = Math.max(0, .9 - mistT * 2.6);
}

const flash = glowSprite(.8, 'rgba(255,170,80,');
flash.visible = false; engine.add(flash);
let flashT = 1;
const flashLight = new THREE.PointLight(0xffa050, 0, 8);
engine.add(flashLight);
function boom_() { flashT = 0; }
function updateFlash(dt, pTop) {
  const midY = (pTop + HEAD_Y) / 2;
  flash.position.set(0, midY, 0);
  flashLight.position.set(0, midY, .4);
  if (flashT >= 1) { flash.visible = false; flashLight.intensity = 0; return; }
  flashT = Math.min(1, flashT + dt / (REDUCED ? .3 : .6));
  flash.visible = true;
  flash.scale.setScalar(.6 + flashT * 1.4);
  flash.material.opacity = (1 - flashT) * .95;
  flashLight.intensity = (1 - flashT) * 26;
}

/* warm glow of hot squeezed air */
const heatGlow = glowSprite(.9, 'rgba(240,150,60,');
heatGlow.visible = false; engine.add(heatGlow);
function updateHeat(dt, pTop) {
  const closed = !intakeOpen && !exhaustOpen;
  const c = clamp((pTop - BDC) / (TDC - BDC), 0, 1);
  const target = closed ? c * c : 0;
  heat += (target - heat) * Math.min(1, 6 * dt);
  heatGlow.visible = heat > .03;
  heatGlow.position.set(0, (pTop + HEAD_Y) / 2, 0);
  heatGlow.material.opacity = heat * .5 * (1 - airBurnt * .6);
}

/* valve animation */
function updateValves(dt) {
  const k = Math.min(1, 10 * dt);
  valveIn.position.y += ((intakeOpen ? HEAD_Y - .13 : HEAD_Y) - valveIn.position.y) * k;
  valveEx.position.y += ((exhaustOpen ? HEAD_Y - .13 : HEAD_Y) - valveEx.position.y) * k;
}

/* ---------- one deliberate action per observation ---------- */
const calloutEl = document.getElementById('callout');
const dotsEl = document.getElementById('dots');
const btnNext = document.getElementById('btnNext');
const nextLabel = document.getElementById('nextLabel');
const btnBack = document.getElementById('btnBack');
const paletteButton = document.getElementById('btnPalette');
const motionButton = document.getElementById('btnMotion');
const sheet = document.getElementById('sheet');
const canvas = renderer.domElement;
canvas.tabIndex = 0;
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Diesel engine model.');
let stepIx = 0, gateDone = Array(7).fill(false), motion = null, drag = null, dark = false;
let pendingPrimaryFocus=false;
let last = performance.now(), previousFocus = null, fitPending = true;
const tmpV = new THREE.Vector3();
const motionNames = ['Intake: fresh air enters.', 'Compression: the trapped air heats up.', 'Power: fuel lights in the hot air.', 'Exhaust: burnt gases leave.'];

function renderUI() {
  const busy = !!motion || !!drag;
  const phase = stepIx === 6 && motion ? cyclePhase(theta) : -1;
  nextLabel.textContent = primaryLabel(stepIx, gateDone[stepIx], busy, phase);
  if(busy&&document.activeElement===btnNext)pendingPrimaryFocus=true;
  function available(el,on){el.disabled=!on;el.inert=!on;el.classList.toggle('not-ready',!on);el.setAttribute('aria-hidden',String(!on));}
  available(btnNext,!busy);
  available(document.getElementById('btnReset'),stepIx>0||busy||gateDone.some(Boolean));
  if(!busy&&pendingPrimaryFocus){if(document.activeElement===document.body||document.activeElement===btnNext)btnNext.focus({preventScroll:true});pendingPrimaryFocus=false;}
  btnNext.setAttribute('aria-busy', String(busy));
  available(btnBack,stepIx>0);
  calloutEl.textContent = stepIx === 6 && motion ? motionNames[phase] : gateDone[stepIx] ? BEATS[stepIx].result : BEATS[stepIx].intro;
  dotsEl.innerHTML = BEATS.map((_, i) => `<i class="${i < stepIx ? 'done' : i === stepIx ? 'now' : ''}"></i>`).join('');
  canvas.setAttribute('aria-label', stepIx === 0 ? 'A loaded diesel truck.' : BEATS[stepIx].intro);
  scheduleNudge();
}
/* One instruction per step: the primary control names the action and nothing else is written on screen.
   If the learner has not acted after a while, the only extra cue is a quiet pulse on that same control. */
let nudgeTimer = null;
function scheduleNudge() {
  clearTimeout(nudgeTimer); btnNext.classList.remove('nudge');
  if (motion || drag || gateDone[stepIx]) return;
  const at = stepIx;
  nudgeTimer = setTimeout(() => { if (at === stepIx && !motion && !drag && !gateDone[stepIx]) btnNext.classList.add('nudge'); }, 6000);
}
function clearEffects() {
  flashT = 1; flash.visible = false; flashLight.intensity = 0;
  mistT = 1; mistPts.material.opacity = 0;
  for (const p of puffs) { p.t = 1; p.s.visible = false; }
  Object.values(guideGlows).forEach(g => { g.visible = false; });
  injector.scale.setScalar(1);
}
function setCyclePose(angle, allowFlash = false) {
  const phase = cyclePhase(angle), fraction = clamp(angle / Math.PI - phase, 0, 1);
  intakeOpen = phase === 0; exhaustOpen = phase === 3;
  if (phase === 0) { airBurnt = airBurntTarget = 0; airSetTarget(AIR_N * fraction, false); }
  else if (phase === 1) { airSetTarget(AIR_N, false, true); airBurnt = airBurntTarget = 0; }
  else if (phase === 2) {
    airSetTarget(AIR_N, false, true); airBurntTarget = 1;
    if (allowFlash && motion && !motion.fired) { motion.fired = true; mist(); boom_(); }
  } else { airBurnt = airBurntTarget = 1; airSetTarget(AIR_N * (1 - fraction), !REDUCED); }
}
function setObservationPose() {
  const done = gateDone[stepIx];
  truckGroup.visible = stepIx === 0; ground.visible = stepIx === 0; engine.visible = stepIx !== 0;
  intakeOpen = exhaustOpen = false; airBurnt = airBurntTarget = heat = 0;
  truckGroup.position.x = stepIx === 0 && done ? 1 : 0; loadGroup.rotation.z = 0;
  if (stepIx === 0) { airSetTarget(0, false); return; }
  const beat = BEATS[stepIx];
  setCrank((done ? beat.end : beat.start) * Math.PI);
  if (stepIx === 6) { setCyclePose(theta); return; }
  intakeOpen = stepIx === 2; exhaustOpen = stepIx === 5;
  airBurnt = airBurntTarget = stepIx === 5 || (stepIx === 4 && done) ? 1 : 0;
  airSetTarget(stepIx === 2 ? (done ? AIR_N : 0) : stepIx === 5 && done ? 0 : AIR_N, false, true);
  heat = !intakeOpen && !exhaustOpen ? Math.pow(strokeFrac(), 2) : 0;
}
function strokeFrac() { return clamp((pistonTopY(theta) - BDC) / (TDC - BDC), 0, 1); }
function goto(i) {
  pendingPrimaryFocus=false; motion = null; drag = null; clearEffects(); stepIx = clamp(i, 0, 6);
  setObservationPose(); renderUI(); fitPending = true; fitCamera();
}
function resetAll() { gateDone = Array(7).fill(false); goto(0); }
function finishAction() {
  if (stepIx === 0) { truckGroup.position.x = 1; loadGroup.rotation.z = 0; }
  else { setCrank(BEATS[stepIx].end * Math.PI); if (stepIx === 6) setCyclePose(theta); }
  if (stepIx === 2) airSetTarget(AIR_N, false, true);
  if (stepIx === 5) airSetTarget(0, false);
  if (stepIx === 4) airBurnt = airBurntTarget = 1;
  gateDone[stepIx] = true; motion = null; drag = null; renderUI();
}
function startAction() {
  if (motion || drag || gateDone[stepIx]) return;
  clearEffects();
  motion = { elapsed: 0, from: theta, to: BEATS[stepIx].end * Math.PI, duration: stepIx === 0 ? 2.1 : stepIx === 6 ? 8 : stepIx === 4 ? 1.8 : 2.2, fired: false };
  if (REDUCED) finishAction();
  else if (stepIx === 4) mist();
  renderUI();
}
function primary() {
  if (motion || drag) return;
  if (gateDone[stepIx]) { if (stepIx === 6) resetAll(); else goto(stepIx + 1); }
  else startAction();
}
function advanceMotion(dt) {
  if (!motion) return;
  motion.elapsed = Math.min(motion.duration, motion.elapsed + dt);
  const t = motion.elapsed / motion.duration;
  if (stepIx === 0) {
    const old = truckGroup.position.x; truckGroup.position.x = smooth(t);
    wheels.forEach(w => { w.rotateY(-(truckGroup.position.x - old) / .22); });
    loadGroup.rotation.z = Math.sin(t * Math.PI) * .035;
  } else if (stepIx === 4) {
    if (motion.elapsed >= .14 && !motion.fired) { motion.fired = true; boom_(); airBurntTarget = 1; }
    theta = motion.from + (motion.to - motion.from) * smooth(clamp((motion.elapsed - .14) / (motion.duration - .14), 0, 1));
  } else {
    theta = motion.from + (motion.to - motion.from) * (stepIx === 6 ? t : smooth(t));
    if (stepIx === 6) { setCyclePose(theta, true); const phase=cyclePhase(theta); if(motion.phase!==phase){motion.phase=phase;renderUI();} }
    if (stepIx === 2) airSetTarget(AIR_N * strokeProgress(2, theta), false);
    if (stepIx === 5) airSetTarget(AIR_N * (1 - strokeProgress(5, theta)), true);
  }
  if (t >= 1) finishAction();
}

/* Fit the real meshes between the header and the fixed action, including the truck's full load. */
function meshes() {
  const root = stepIx === 0 ? truckGroup : engine, found = [];
  root.traverse(o => { if (o.isMesh && o.visible && o.material.visible !== false) found.push(o); });
  return found;
}
function boxPoints(object) {
  if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
  const b = object.geometry.boundingBox, points = [];
  for (const x of [b.min.x,b.max.x]) for (const y of [b.min.y,b.max.y]) for (const z of [b.min.z,b.max.z]) points.push(new THREE.Vector3(x,y,z).applyMatrix4(object.matrixWorld));
  return points;
}
function fitCamera() {
  scene.updateMatrixWorld(true);
  const all = meshes().flatMap(boxPoints), box = new THREE.Box3().setFromPoints(all), center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const hud = document.getElementById('hud').getBoundingClientRect(), dock = document.getElementById('dock').getBoundingClientRect();
  const top = hud.bottom + 26, bottom = Math.max(top + 80, dock.top - 24), available = bottom - top;
  const f = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let distance = Math.max(size.y / (2*f) * innerHeight / available, size.x / (2*f*camera.aspect) * innerWidth / Math.max(80, innerWidth - 48)) + size.z;
  camera.position.set(center.x,center.y+.4,center.z+distance); camTarget.copy(center); camera.lookAt(camTarget); camera.updateMatrixWorld(true);
  for (let pass=0;pass<4;pass++) {
    const projected=all.map(p=>p.clone().project(camera));
    const ys=projected.map(p=>(1-p.y)*innerHeight/2), xs=projected.map(p=>(1+p.x)*innerWidth/2);
    const minY=Math.min(...ys),maxY=Math.max(...ys),minX=Math.min(...xs),maxX=Math.max(...xs);
    const scale=Math.max((maxY-minY)/available,(maxX-minX)/Math.max(80,innerWidth-48),1);
    if(scale>1.001){distance*=scale*1.02;camera.position.z=center.z+distance;}
    const offset=((minY+maxY)/2-(top+bottom)/2)*2*distance*f/innerHeight;
    camera.position.y-=offset;camTarget.y-=offset;camera.lookAt(camTarget);camera.updateMatrixWorld(true);
  }
  fitPending=false;
}
function subjectBounds() {
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  return meshes().map((o,i)=>{const a=o.geometry.attributes.position;let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(let k=0;k<a.count;k++){tmpV.fromBufferAttribute(a,k).applyMatrix4(o.matrixWorld).project(camera);const x=(tmpV.x+1)*innerWidth/2,y=(1-tmpV.y)*innerHeight/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    return {name:o.name||`mesh-${i}`,points:[{x:left,y:top},{x:right,y:bottom}]};});
}

function applyPalette() {
  document.documentElement.dataset.palette = dark ? 'dark' : 'light';
  paletteButton.textContent = dark ? 'Light palette' : 'Dark palette';
  paletteButton.setAttribute('aria-label', dark ? 'Switch to Light palette' : 'Switch to Dark palette');
  paletteButton.setAttribute('aria-pressed', String(dark));
  skyLight.groundColor.set(dark ? 0x3a565f : 0xa7bcb8); skyLight.intensity = dark ? 1.4 : 1.6;
  fillLight.intensity = dark ? .75 : .9; sun.color.set(0xf2fcff); sun.intensity = 1.8;
  const colors=dark?{cream:0xc5d9d7,piston:0xd9e7e4,bronze:0x6e98a2,dark:0x14292e,plate:0x1a343a,amber:0xc47d3b,terra:0x896147,wood:0x8d795c,rock:0x93a49f}:{cream:0xcbd7d3,piston:0xd5e2e0,bronze:0x5c7b85,dark:0x17363c,plate:0x9db2b1,amber:0xae632c,terra:0x996242,wood:0x8a7659,rock:0x778e88};
  for(const [key,color]of Object.entries(colors))MAT[key].color.set(color);
  C_FRESH.set(dark?0xdbeae5:0x164f60);C_HOT.set(0xf18a3c);C_BURNT.set(dark?0x97b2b1:0x526c6a);
  glass.material.color.set(dark?0xcfe7e5:0x547c80);
}
function applyMotion() {
  document.documentElement.dataset.motion = REDUCED ? 'still' : 'on';
  motionButton.textContent = REDUCED ? 'Enable motion' : 'Pause motion';
  motionButton.setAttribute('aria-label', REDUCED ? 'Enable motion' : 'Switch to still view');
  motionButton.setAttribute('aria-pressed', String(REDUCED));
}
function setReduced(value, manual = true) {
  REDUCED=value;if(manual)motionOverride=value;
  if(REDUCED&&motion)finishAction();
  applyMotion();clearEffects();
}
btnNext.addEventListener('click', primary);
btnNext.addEventListener('keydown',e=>{if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault()});
btnBack.addEventListener('click',()=>{if(stepIx>0)goto(stepIx-1)});
document.getElementById('btnReset').addEventListener('click',()=>{closeSheet();resetAll()});
paletteButton.addEventListener('click',()=>{dark=!dark;applyPalette()});
motionButton.addEventListener('click',()=>setReduced(!REDUCED));
function closeSheet(){sheet.hidden=true;previousFocus?.focus();}
document.getElementById('btnInfo').addEventListener('click',()=>{previousFocus=document.activeElement;sheet.hidden=false;document.getElementById('btnCloseSheet').focus()});
document.getElementById('btnCloseSheet').addEventListener('click',closeSheet);
sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet()});
addEventListener('keydown',e=>{
  if(!sheet.hidden){
    if(e.key==='Escape'){e.preventDefault();closeSheet();return;}
    if(e.key==='Tab'){const controls=[...sheet.querySelectorAll('a,button')],first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
    return;
  }
  if(e.target.closest('button,a,input,[role=slider]'))return;
  if(e.key==='ArrowRight'||e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)primary();return;}
  if(e.key==='ArrowLeft'){e.preventDefault();if(stepIx>0)goto(stepIx-1);return;}
  if((e.key==='ArrowUp'||e.key==='ArrowDown')&&[1,2,3,5].includes(stepIx)&&!motion&&!gateDone[stepIx]){
    e.preventDefault();const dir=stepIx===2?1:-1,sign=e.key==='ArrowDown'?1:-1;
    theta=clamp(theta+dir*sign*Math.PI*.08,BEATS[stepIx].start*Math.PI,BEATS[stepIx].end*Math.PI);updateDirect();
  }
});
function updateDirect(){
  setCrank(theta);
  if(stepIx===2)airSetTarget(AIR_N*strokeProgress(stepIx,theta),false);
  if(stepIx===5)airSetTarget(AIR_N*(1-strokeProgress(stepIx,theta)),!REDUCED);
  if(strokeProgress(stepIx,theta)>=.985)finishAction();
}
canvas.addEventListener('pointerdown',e=>{
  if(!sheet.hidden||motion||gateDone[stepIx])return;
  if(stepIx===0){if(castAt(e,truckGroup))startAction();return;}
  if(stepIx===4){if(castAt(e,injectorHit))startAction();return;}
  if(stepIx===6){if(castAt(e,engine))startAction();return;}
  if(!castAt(e,piston))return;
  drag={id:e.pointerId,y:e.clientY,angle:theta};canvas.setPointerCapture(e.pointerId);renderUI();
});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dir=stepIx===2?1:-1;theta=clamp(drag.angle+dir*(e.clientY-drag.y)/Math.max(180,innerHeight*.36)*Math.PI,BEATS[stepIx].start*Math.PI,BEATS[stepIx].end*Math.PI);updateDirect()});
function releaseDrag(){if(!drag)return;drag=null;renderUI()}
canvas.addEventListener('pointerup',releaseDrag);canvas.addEventListener('pointercancel',releaseDrag);canvas.addEventListener('lostpointercapture',releaseDrag);

function loop(now) {
  requestAnimationFrame(loop);const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;
  if(!sheet.hidden){renderer.render(scene,camera);return;}
  advanceMotion(dt);setCrank(theta);
  const pTop=pistonTopY(theta);
  if(REDUCED){heat=!intakeOpen&&!exhaustOpen?Math.pow(strokeFrac(),2):0;airBurnt=airBurntTarget;updateAir(0,pTop);updateHeat(0,pTop);updateValves(1)}
  else{updateHeat(dt,pTop);updateAir(dt,pTop);updateValves(dt);updatePuffs(dt);updateMist(dt);updateFlash(dt,pTop)}
  if(fitPending||stepIx===0)fitCamera();
  renderer.render(scene,camera);
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);fitPending=true;fitCamera()});
document.fonts.ready.then(()=>{fitPending=true});
window.__qa={state:()=>({step:stepIx,done:!!gateDone[stepIx],gates:[...gateDone],busy:!!motion||!!drag,cameraMoving:false,theta,pistonTop:pistonTopY(theta),airCount,heat,intakeOpen,exhaustOpen,airBurnt,label:nextLabel.textContent,palette:dark?'dark':'light',reduced:REDUCED,motionProgress:motion?motion.elapsed/motion.duration:null}),subjects:subjectBounds,piston:()=>{const p=piston.getWorldPosition(new THREE.Vector3()).project(camera);return{clientX:(p.x+1)*innerWidth/2,clientY:(1-p.y)*innerHeight/2}},injector:()=>{const p=injectorHit.getWorldPosition(new THREE.Vector3()).project(camera);return{clientX:(p.x+1)*innerWidth/2,clientY:(1-p.y)*innerHeight/2}},truck:()=>{const p=truckGroup.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.8,0)).project(camera);return{clientX:(p.x+1)*innerWidth/2,clientY:(1-p.y)*innerHeight/2}}};
applyPalette();applyMotion();
if(params.get('gates')==='1')gateDone.fill(true);
goto(clamp(parseInt(params.get('step')||'0',10)||0,0,6));
const pose=parseFloat(params.get('pose')||'NaN');if(!isNaN(pose)&&[1,2,3,5].includes(stepIx)){theta=(BEATS[stepIx].start+clamp(pose,0,1))*Math.PI;updateDirect()}
requestAnimationFrame(loop);
