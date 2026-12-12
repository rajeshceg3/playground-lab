import * as THREE from './vendor/three.module.js';
import { BEATS, actionKind, primaryLabel, actionDuration, ease } from './sequence.mjs';

const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let REDUCED = mqReduce.matches;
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
const camTarget = new THREE.Vector3(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xf7faf7, 0x698188, 1.5));
const sun = new THREE.DirectionalLight(0xffd9a8, 1.35);
sun.position.set(5, 3, 4);
scene.add(sun);
const flash = new THREE.PointLight(0xffa040, 0, 8);
flash.position.set(0.28, 0.1, 0);
scene.add(flash);

/* ---------- helpers ---------- */
function glowSprite(size = 0.5, rgb = '240,166,60') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},.95)`);
  g.addColorStop(0.4, `rgba(${rgb},.32)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  s.scale.setScalar(size);
  return s;
}
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 1, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const smooth = t => t * t * (3 - 2 * t);
const clamp01 = v => Math.max(0, Math.min(1, v));

/* ---------- the engine ---------- */
const engineGroup = new THREE.Group();
scene.add(engineGroup);

const CREAM = 0xb7c7cc, SAND = 0x809ba2, WOOD = 0x50646c,
      AMBER = 0xd69a39, TERRA = 0xc56d42;

const casingGroup = new THREE.Group();
engineGroup.add(casingGroup);
const casingMats = [];
function casingMat(color, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .08, side: THREE.DoubleSide, transparent: true, ...extra });
  casingMats.push(m);
  return m;
}

/* main tube: intake at x=-1.25, chamber ends x=0.55, nozzle exit x=1.15 */
{
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.75, 48, 1, true), casingMat(CREAM));
  tube.geometry.rotateZ(Math.PI / 2);
  tube.position.x = -0.375;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 12, 48), casingMat(SAND, { roughness: .4 }));
  lip.geometry.rotateY(Math.PI / 2);
  lip.position.x = -1.25;
  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.55, 48, 1, true), casingMat(TERRA, { roughness: .6 }));
  chamber.geometry.rotateZ(Math.PI / 2);
  chamber.position.x = 0.275;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.56, 0.6, 48, 1, true), casingMat(CREAM));
  nozzle.geometry.rotateZ(-Math.PI / 2);   // small end toward +X
  nozzle.position.x = 0.85;
  casingGroup.add(tube, lip, chamber, nozzle);
}

/* spool: shaft + spinner + compressor rows + turbine rows, spins about X */
const spool = new THREE.Group();
engineGroup.add(spool);
{
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.72, 12),
    new THREE.MeshStandardMaterial({ color: WOOD, roughness: .5 }));
  shaft.geometry.rotateZ(Math.PI / 2);
  shaft.position.x = -0.26;
  spool.add(shaft);

  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 24),
    new THREE.MeshStandardMaterial({ color: AMBER, roughness: .35, metalness: .15 }));
  spinner.geometry.rotateZ(Math.PI / 2);   // point toward -X (into the wind)
  spinner.position.x = -1.08;
  spool.add(spinner);
}
function bladeRow(x, outerR, count, color) {
  const row = new THREE.Group();
  const len = outerR - 0.07;
  const geo = new THREE.BoxGeometry(0.018, len, 0.05);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: .45, metalness: .2 });
  for (let i = 0; i < count; i++) {
    const b = new THREE.Mesh(geo, mat);
    const a = (i / count) * Math.PI * 2;
    b.position.set(0, Math.cos(a) * (0.07 + len / 2), Math.sin(a) * (0.07 + len / 2));
    b.rotation.x = -a;
    b.rotation.y = 0.42;                   // swept, blade-like
    row.add(b);
  }
  row.position.x = x;
  return row;
}
const compressorRows = [];
for (let i = 0; i < 6; i++) {
  const r = 0.46 - i * 0.028;
  const row = bladeRow(-0.85 + i * 0.17, r, 12, SAND);
  compressorRows.push(row); spool.add(row);
}
const turbineRows = [bladeRow(0.42, 0.34, 12, AMBER), bladeRow(0.52, 0.32, 12, AMBER)];
turbineRows.forEach(r => spool.add(r));
/* the back wheel sleeps until the fire wakes it: keep it dim pre-ignition so
   the front rows read on their own (one active zone at a time) */
const turbineMats = turbineRows.map(r => r.children[0].material);
turbineMats.forEach(m => { m.transparent = true; });

/* combustor internals (static): fuel ring + spark */
const fuelRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 10, 36),
  new THREE.MeshStandardMaterial({ color: AMBER, roughness: .4, emissive: 0x3a2408 }));
fuelRing.geometry.rotateY(Math.PI / 2);
fuelRing.position.x = 0.12;
engineGroup.add(fuelRing);

const sparkDot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12),
  new THREE.MeshStandardMaterial({ color: 0xffca7a, emissive: 0xff9a3c, emissiveIntensity: 0.9 }));
sparkDot.position.set(0.32, 0.3, 0);
engineGroup.add(sparkDot);

/* flame (hidden until lit) */
const flameGroup = new THREE.Group();
{
  const mat = new THREE.MeshBasicMaterial({ color: 0xff8c3a, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false });
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 20), mat);
  inner.geometry.rotateZ(-Math.PI / 2);
  inner.position.x = 0.38;
  const mid = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 20),
    new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false }));
  mid.geometry.rotateZ(-Math.PI / 2);
  mid.position.x = 0.32;
  flameGroup.add(mid, inner, glowSprite(0.5, '255,150,60'));
  flameGroup.children[2].position.x = 0.32;
  flameGroup.scale.setScalar(0.0001);
  flameGroup.visible = false;
}
engineGroup.add(flameGroup);

/* plume (grows with thrust) */
const plumeGroup = new THREE.Group();
{
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.7, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: .12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  cone.geometry.rotateZ(Math.PI / 2);      // flares toward +X
  cone.position.x = 1.15 + 0.85;
  const glow = glowSprite(0.8, '255,150,60');
  glow.position.x = 1.2;
  plumeGroup.add(cone, glow);
  plumeGroup.scale.setScalar(0.0001);
  plumeGroup.visible = false;
}
engineGroup.add(plumeGroup);

/* soft ground shadow, stays in world so the lunge reads */
{
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 32, 4, 128, 32, 120);
  g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.save(); x.scale(1, 0.25); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.restore();
  const t = new THREE.CanvasTexture(c);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.78;
  scene.add(shadow);
}

/* ---------- air particles ---------- */
const AIR_N = 380;
const airGeo = new THREE.BufferGeometry();
const airPos = new Float32Array(AIR_N * 3);
const airCol = new Float32Array(AIR_N * 3);
const airP = [];   // {x, r, a}
for (let i = 0; i < AIR_N; i++) {
  airP.push({ x: -3.6 + Math.random() * 7.2, r: 0.35 + Math.random() * 0.65, a: Math.random() * Math.PI * 2 });
}
airGeo.setAttribute('position', new THREE.BufferAttribute(airPos, 3));
airGeo.setAttribute('color', new THREE.BufferAttribute(airCol, 3));
const air = new THREE.Points(airGeo, new THREE.PointsMaterial({
  size: 0.045, map: dotTexture(), vertexColors: true, transparent: true,
  opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending
}));
engineGroup.add(air);

/* fuel mist in the chamber */
const MIST_N = 60;
const mistGeo = new THREE.BufferGeometry();
const mistPos = new Float32Array(MIST_N * 3);
const mistP = [];
for (let i = 0; i < MIST_N; i++) {
  mistP.push({ x: 0.05 + Math.random() * 0.4, r: 0.1 + Math.random() * 0.28, a: Math.random() * Math.PI * 2, s: 0.6 + Math.random() });
}
mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
const mist = new THREE.Points(mistGeo, new THREE.PointsMaterial({
  size: 0.045, map: dotTexture(), color: 0xf0a63c, transparent: true,
  opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
}));
engineGroup.add(mist);

/* ---------- attention glows (one active zone at a time) ---------- */
const glows = {
  casing: glowSprite(1.5), spin: glowSprite(1.1), squeeze: glowSprite(1.1),
  fuel: glowSprite(0.7), spark: glowSprite(0.6), nozzle: glowSprite(0.9, '243,231,211')
};
glows.casing.position.set(-0.1, 0, 0);
glows.spin.position.set(-1.1, 0, 0);
glows.squeeze.position.set(-0.4, 0, 0);
glows.fuel.position.set(0.12, 0, 0);
glows.spark.position.copy(sparkDot.position);
glows.nozzle.position.set(1.15, 0, 0);
Object.values(glows).forEach(g => { g.visible = false; engineGroup.add(g); });

/* invisible tap proxies */
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
const fuelProxy = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), proxyMat);
fuelProxy.position.copy(fuelRing.position);
const sparkProxy = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), proxyMat);
sparkProxy.position.copy(sparkDot.position);
const nozzleProxy = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), proxyMat);
nozzleProxy.position.set(1.15, 0, 0);
const casingProxy = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), proxyMat);
casingProxy.position.set(-0.1, 0, 0);
engineGroup.add(fuelProxy, sparkProxy, nozzleProxy, casingProxy);

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function castAt(e, obj) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObject(obj, false).length > 0;
}

/* ---------- engine state ---------- */
const ST = {
  flow: 0,          // master air movement 0..1
  spoolSpin: 0,     // rad/s
  windmill: false,  // latched after intake spin
  squeeze: 0,       // 0..1
  squeezeLatched: false,
  fuelOn: false,
  lit: false,
  thrust: 0,
  thrustOn: false,
  turbineWake: 0,   // 0 = back wheel asleep, 1 = lit
  ghost: 1,         // casing opacity 1 -> 0.09
  ghostTarget: 1,
  flash: 0,
};

/* air flow field */
function airSpeed(x) {
  const s = ST.flow;
  if (x < -1.25) {                      // approach: accelerates toward the mouth
    const k = smooth(clamp01((x + 3.6) / 2.35));
    return (0.25 + s * (0.4 + 1.7 * k));
  }
  if (x < 0.0) {                        // compressor: slows as squeeze rises -> bunches
    const k = clamp01((x + 1.25) / 1.25);
    const vIn = 0.9 + s * 0.6, vOut = vIn * (1 - 0.6 * ST.squeeze);
    return vIn + (vOut - vIn) * k;
  }
  if (x < 0.55) {                       // chamber
    return ST.lit ? 0.5 + (x / 0.55) * 2.4 : 0.4 + s * 0.3;
  }
  if (x < 1.15) {                       // turbine + nozzle
    return ST.lit ? 3.0 : 0.45 + s * 0.3;
  }
  const k = smooth(clamp01((x - 1.15) / 2.45));
  return ST.lit ? (3.4 + ST.thrust * 1.6) * (1 - k) + 0.6 * k : 0.5;
}
/* absolute stream-tube radius along the axis; each particle keeps a jitter 0.35..1 */
function airRadius(x, r0) {
  let R;
  if (x < -1.25) R = 0.95 + (0.44 - 0.95) * smooth(clamp01((x + 3.6) / 2.35));
  else if (x < 0.0) R = 0.42 * (1 - 0.3 * ST.squeeze * clamp01((x + 1.25) / 1.25));
  else if (x < 0.55) R = ST.lit ? 0.45 : 0.42 * (0.72 + 0.28 * (1 - ST.squeeze));
  else if (x < 1.15) { const k = clamp01((x - 0.55) / 0.6); R = (ST.lit ? 0.45 : 0.3) * (1 - k) + 0.2 * k; }
  else R = 0.2 + 0.55 * smooth(clamp01((x - 1.15) / 2.2));
  return R * r0;
}
const cCool = new THREE.Color(0x8f8674), cWarm = new THREE.Color(0xf0a63c), cHot = new THREE.Color(0xff7a30);
const tmpC = new THREE.Color();
function airColor(x, out) {
  if (ST.lit && x > 0.0) {
    out.copy(cHot).lerp(cWarm, clamp01((x - 1.4) / 2.2));
  } else if (x > -1.25 && x < 0.0 && ST.squeeze > 0.03) {
    out.copy(cCool).lerp(cWarm, ST.squeeze * clamp01((x + 1.25) / 1.25) * 0.85);
  } else {
    out.copy(cCool);
  }
}
/* v9.1 stage tube: one coloured stream along the axis so every stage reads as its own picture:
   blue = cool inlet air, red = squeezed air, yellow = fuel, orange = burning, grey-orange = jet */
const ZN = 64, ZS = 20, ZX0 = -1.5, ZX1 = 1.7;
const zonePos = new Float32Array(ZN * ZS * 3), zoneCol = new Float32Array(ZN * ZS * 3);
const zoneIdx = [];
for (let i = 0; i < ZN - 1; i++) for (let j = 0; j < ZS; j++) {
  const a0 = i * ZS + j, a1 = i * ZS + (j + 1) % ZS, b0 = (i + 1) * ZS + j, b1 = (i + 1) * ZS + (j + 1) % ZS;
  zoneIdx.push(a0, b0, a1, a1, b0, b1);
}
const zoneGeo = new THREE.BufferGeometry();
zoneGeo.setAttribute('position', new THREE.BufferAttribute(zonePos, 3));
zoneGeo.setAttribute('color', new THREE.BufferAttribute(zoneCol, 3));
zoneGeo.setIndex(zoneIdx);
const zoneMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .0, depthWrite: false, side: THREE.DoubleSide });
const zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
zoneMesh.frustumCulled = false; zoneMesh.renderOrder = 1; engineGroup.add(zoneMesh);
const zBlue = new THREE.Color(0x7fb8e6), zRed = new THREE.Color(0xff5a44), zYel = new THREE.Color(0xffd45a), zFire = new THREE.Color(0xff9a30), zJet = new THREE.Color(0xc9a27a);
const zTmp = new THREE.Color();
function updateZone() {
  const on = ST.flow > .02 || ST.lit;
  zoneMesh.visible = on;
  if (!on) return;
  zoneMat.opacity = .3 + .25 * Math.max(ST.squeeze, ST.lit ? 1 : 0) + (ST.lit ? .06 * ST.thrust : 0);
  for (let i = 0; i < ZN; i++) {
    const x = ZX0 + (ZX1 - ZX0) * i / (ZN - 1), R = Math.min(.5, airRadius(x, .98) * .92);
    if (x < -1.25) zTmp.copy(zBlue);
    else if (x < 0) zTmp.copy(zBlue).lerp(zRed, ST.squeeze * clamp01((x + 1.25) / 1.25));
    else if (x < .55) {
      if (ST.lit) zTmp.copy(zFire); else if (ST.fuelOn) zTmp.copy(zRed).lerp(zYel, .75); else zTmp.copy(zBlue).lerp(zRed, ST.squeeze);
    } else if (x < 1.15) { if (ST.lit) zTmp.copy(zFire); else zTmp.copy(zBlue).lerp(zRed, ST.squeeze); }
    else if (ST.lit) zTmp.copy(zFire).lerp(zJet, clamp01((x - 1.4) / 2.2)); else zTmp.copy(zBlue).lerp(zRed, ST.squeeze * .5);
    for (let j = 0; j < ZS; j++) {
      const k = (i * ZS + j) * 3, a = j / ZS * Math.PI * 2;
      zonePos[k] = x; zonePos[k + 1] = Math.cos(a) * R; zonePos[k + 2] = Math.sin(a) * R;
      zoneCol[k] = zTmp.r; zoneCol[k + 1] = zTmp.g; zoneCol[k + 2] = zTmp.b;
    }
  }
  zoneGeo.attributes.position.needsUpdate = true; zoneGeo.attributes.color.needsUpdate = true;
}
function updateAir(dt) {
  for (let i = 0; i < AIR_N; i++) {
    const p = airP[i];
    p.x += airSpeed(p.x) * dt * (0.4 + 0.6 * Math.max(ST.flow, ST.lit ? 1 : 0));
    if (p.x > 3.6) { p.x = -3.6; p.r = 0.35 + Math.random() * 0.65; p.a = Math.random() * Math.PI * 2; }
    const r = airRadius(p.x, p.r);
    airPos[i * 3] = p.x;
    airPos[i * 3 + 1] = Math.cos(p.a) * r;
    airPos[i * 3 + 2] = Math.sin(p.a) * r;
    airColor(p.x, tmpC);
    airCol[i * 3] = tmpC.r; airCol[i * 3 + 1] = tmpC.g; airCol[i * 3 + 2] = tmpC.b;
  }
  airGeo.attributes.position.needsUpdate = true;
  airGeo.attributes.color.needsUpdate = true;
  updateZone();
}
function updateMist(dt) {
  if (ST.fuelOn && !ST.lit) mist.material.opacity = Math.min(0.9, mist.material.opacity + dt * 1.5);
  if (ST.lit) mist.material.opacity = Math.max(0, mist.material.opacity - dt * 3);
  for (let i = 0; i < MIST_N; i++) {
    const p = mistP[i];
    p.a += dt * p.s;
    mistPos[i * 3] = p.x;
    mistPos[i * 3 + 1] = Math.cos(p.a) * p.r;
    mistPos[i * 3 + 2] = Math.sin(p.a) * p.r;
  }
  mistGeo.attributes.position.needsUpdate = true;
}

/* ---------- deliberate learner-paced sequence ---------- */
const calloutEl = document.getElementById('callout');
const dotsEl = document.getElementById('dots'), btnNext = document.getElementById('btnNext');
const nextLabel = document.getElementById('nextLabel'), btnBack = document.getElementById('btnBack');
const motionButton = document.getElementById('btnMotion'), paletteButton = document.getElementById('btnPalette');
const sheet = document.getElementById('sheet'), canvas = renderer.domElement;
canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
let stepIx = 0, stepDone = Array(6).fill(false), fuelAdded = false, action = null, drag = null, holding = false;
let pendingPrimaryFocus=false;
let dark = false, motionOverride = null, previousFocus = null, last = performance.now();
const CAM_DIR = new THREE.Vector3(-.6,.26,.76).normalize(), tmpV = new THREE.Vector3();
const busyLabels = {peek:'Opening the engine',spin:'Drawing air in',compress:'Squeezing the air',fuel:'Adding fuel',ignite:'Lighting the fuel',thrust:'Following the exhaust'};
function renderUI() {
  const busy = !!action || !!drag || holding;
  nextLabel.textContent = action ? busyLabels[action.kind] : primaryLabel(stepIx,stepDone[stepIx],busy,fuelAdded);
  if(busy&&document.activeElement===btnNext)pendingPrimaryFocus=true;
  function available(el,on){el.disabled=!on;el.inert=!on;el.classList.toggle('not-ready',!on);el.setAttribute('aria-hidden',String(!on));}
  available(btnNext,!busy);
  available(document.getElementById('btnReset'),stepIx>0||busy||fuelAdded||stepDone.some(Boolean));
  if(!busy&&pendingPrimaryFocus){if(document.activeElement===document.body||document.activeElement===btnNext)btnNext.focus({preventScroll:true});pendingPrimaryFocus=false;} btnNext.setAttribute('aria-busy', String(busy));
  available(btnBack,stepIx>0);
  const fuelView = stepIx === 3 && fuelAdded && !stepDone[3];
  calloutEl.textContent = stepDone[stepIx] ? BEATS[stepIx].result : fuelView ? 'Fuel mixes with the compressed air. A spark starts the burning.' : BEATS[stepIx].intro;
  /* the callout carries the lesson line; the class is what paints it, and nothing ever added it */
  calloutEl.classList.toggle('show', !!calloutEl.textContent.trim());
  dotsEl.innerHTML = BEATS.map((_,i)=>`<i class="${i<stepIx?'done':i===stepIx?'now':''}"></i>`).join('');
  canvas.setAttribute('aria-label', BEATS[stepIx].intro);
  scheduleNudge();
  Object.values(glows).forEach(g=>g.visible=false);
  if (stepIx < 5 && !busy && !stepDone[stepIx]) glows[['casing','spin','squeeze',fuelAdded?'spark':'fuel','nozzle'][stepIx]].visible=true;
}
/* One instruction per step: the primary control names the action and nothing else is written on screen.
   If the learner has not acted after a while, the only extra cue is a quiet pulse on that same control. */
let nudgeTimer = null;
function scheduleNudge() {
  clearTimeout(nudgeTimer); btnNext.classList.remove('nudge');
  if (action || drag || holding || stepDone[stepIx]) return;
  const at = stepIx;
  nudgeTimer = setTimeout(() => { if (at === stepIx && !action && !drag && !holding && !stepDone[stepIx]) btnNext.classList.add('nudge'); }, 6000);
}
function refreshVisualState() {
  ST.flow = clamp01(Math.max(Math.abs(ST.spoolSpin)/6,ST.lit?1:0));
  casingMats.forEach(m=>m.opacity=ST.ghost);
  turbineMats.forEach(m=>m.opacity=.22+.78*ST.turbineWake);
  flameGroup.visible = plumeGroup.visible = ST.lit;
  flameGroup.scale.setScalar(ST.lit?1:.0001);
  const ps = ST.lit ? .3 + ST.thrust*.7 : .0001;
  plumeGroup.scale.set(ps,ps*.9,ps*.9);
  plumeGroup.children[0].material.opacity = .05+ST.thrust*.09;
  engineGroup.position.set(-.5*smooth(ST.thrust),0,0);
  flash.intensity = REDUCED ? 0 : ST.flash*24;
  updateAir(0); updateMist(0);
}
function restorePose() {
  const done = stepDone[stepIx], squeezed = stepIx>2 || stepIx===2&&done;
  const lit = stepIx>3 || stepIx===3&&done, spinning = stepIx>1 || stepIx===1&&done;
  Object.assign(ST,{flow:0,spoolSpin:lit?9:spinning?6:0,windmill:spinning,squeeze:squeezed?1:0,squeezeLatched:squeezed,
    fuelOn:lit || stepIx===3&&fuelAdded,lit,thrust:stepIx>4 || stepIx===4&&done?1:0,thrustOn:stepIx>4 || stepIx===4&&done,
    turbineWake:lit?1:0,ghost:stepIx>0||done?.1:1,ghostTarget:stepIx>0||done?.1:1,flash:0});
  mist.material.opacity = ST.fuelOn&&!ST.lit?.75:0;
  refreshVisualState();
}
function goto(i) {
  pendingPrimaryFocus=false;action=null;drag=null;holding=false;stepIx=Math.max(0,Math.min(5,i));
  restorePose();renderUI();fitCamera();
}
function resetAll() { stepDone=Array(6).fill(false);fuelAdded=false;spool.rotation.x=0;goto(0); }
function applyAction(t) {
  if(!action)return;
  const k=ease(t),from=action.from;
  if(action.kind==='peek') ST.ghost=from.ghost+(.1-from.ghost)*k;
  if(action.kind==='spin') {ST.spoolSpin=from.spoolSpin+(8-from.spoolSpin)*k;ST.windmill=true;}
  if(action.kind==='compress') {ST.squeeze=from.squeeze+(1-from.squeeze)*k;ST.spoolSpin=6+2*k;}
  if(action.kind==='fuel') {ST.fuelOn=true;mist.material.opacity=.75*k;}
  if(action.kind==='ignite') {ST.lit=true;ST.turbineWake=k;ST.spoolSpin=8+k;ST.flash=Math.sin(t*Math.PI)*.45;mist.material.opacity=.75*(1-k);}
  if(action.kind==='thrust') {ST.thrustOn=true;ST.thrust=from.thrust+(1-from.thrust)*k;}
  refreshVisualState();
}
function finishAction() {
  if(!action)return;const kind=action.kind;applyAction(1);
  if(kind==='fuel')fuelAdded=true;else stepDone[stepIx]=true;
  if(kind==='compress')ST.squeezeLatched=true;
  ST.flash=0;action=null;renderUI();refreshVisualState();fitCamera();
}
function startAction(kind=actionKind(stepIx,fuelAdded)) {
  if(action||drag||holding||stepDone[stepIx])return;
  action={kind,elapsed:0,duration:actionDuration(kind),from:{ghost:ST.ghost,spoolSpin:ST.spoolSpin,squeeze:ST.squeeze,thrust:ST.thrust}};
  if(kind==='fuel')ST.fuelOn=true;
  if(kind==='ignite')ST.lit=true;
  if(kind==='thrust')ST.thrustOn=true;
  renderUI();if(REDUCED)finishAction();
}
function primary() {
  if(!sheet.hidden||action||drag||holding)return;
  if(stepIx===5)resetAll();else if(stepDone[stepIx])goto(stepIx+1);else startAction();
}
function advanceAction(dt) {
  if(!action)return;
  action.elapsed=Math.min(action.duration,action.elapsed+dt);applyAction(action.elapsed/action.duration);
  if(action.elapsed>=action.duration)finishAction();
}

/* The same shared state is driven by either the primary action or the scene. */
canvas.addEventListener('pointerdown',e=>{
  if(!sheet.hidden||action)return;
  if(stepIx===0&&!stepDone[0]&&castAt(e,casingProxy))startAction('peek');
  else if(stepIx===1){drag={id:e.pointerId,x:e.clientX};canvas.setPointerCapture(e.pointerId);renderUI();}
  else if(stepIx===2&&!stepDone[2]){holding=true;canvas.setPointerCapture(e.pointerId);renderUI();}
  else if(stepIx===3&&!stepDone[3]){
    if(!fuelAdded&&castAt(e,fuelProxy))startAction('fuel');
    else if(fuelAdded&&castAt(e,sparkProxy))startAction('ignite');
  } else if(stepIx===4&&!stepDone[4]&&castAt(e,nozzleProxy))startAction('thrust');
});
canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  ST.spoolSpin=Math.max(-14,Math.min(14,ST.spoolSpin+(e.clientX-drag.x)*.045));drag.x=e.clientX;
  if(Math.abs(ST.spoolSpin)>5){stepDone[1]=true;ST.windmill=true;}
  refreshVisualState();renderUI();
});
function releasePointer(){if(!drag&&!holding)return;drag=null;holding=false;renderUI();}
canvas.addEventListener('pointerup',releasePointer);canvas.addEventListener('pointercancel',releasePointer);canvas.addEventListener('lostpointercapture',releasePointer);
btnNext.addEventListener('click',primary);btnBack.addEventListener('click',()=>{if(stepIx>0)goto(stepIx-1)});
document.getElementById('btnReset').addEventListener('click',resetAll);
function applyPalette(){
  document.documentElement.dataset.palette=dark?'dark':'light';
  paletteButton.textContent=dark?'Light palette':'Dark palette';paletteButton.setAttribute('aria-label',dark?'Switch to Light palette':'Switch to Dark palette');paletteButton.setAttribute('aria-pressed',String(dark));
  scene.children.find(o=>o.isHemisphereLight).intensity=dark?1.65:1.5;
  sun.color.set(0xf4fbff);sun.intensity=dark?1.65:1.8;
  cCool.set(dark?0x92d3df:0x285b6a);air.material.blending=dark?THREE.AdditiveBlending:THREE.NormalBlending;
  air.material.opacity=dark?.8:.9;updateAir(0);
}
paletteButton.addEventListener('click',()=>{dark=!dark;applyPalette()});
function setReduced(value,manual=true){
  REDUCED=value;if(manual)motionOverride=value;
  if(REDUCED&&action)finishAction();
  document.documentElement.dataset.motion=REDUCED?'still':'on';motionButton.textContent=REDUCED?'Enable motion':'Pause motion';
  motionButton.setAttribute('aria-label',REDUCED?'Enable motion':'Switch to still view');motionButton.setAttribute('aria-pressed',String(REDUCED));
  ST.flash=0;refreshVisualState();
}
motionButton.addEventListener('click',()=>setReduced(!REDUCED));
mqReduce.addEventListener('change',e=>{if(motionOverride===null)setReduced(e.matches,false)});
function closeSheet(){sheet.hidden=true;for(const id of ['stage','hud','dock'])document.getElementById(id).inert=false;if(previousFocus?.isConnected)previousFocus.focus();}
document.getElementById('btnInfo').addEventListener('click',()=>{
  previousFocus=document.activeElement;sheet.hidden=false;for(const id of ['stage','hud','dock'])document.getElementById(id).inert=true;
  document.getElementById('btnCloseSheet').focus();
});
document.getElementById('btnCloseSheet').addEventListener('click',closeSheet);
sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet()});
addEventListener('keydown',e=>{
  if(!sheet.hidden){
    if(e.key==='Escape'){e.preventDefault();closeSheet();return;}
    if(e.key==='Tab'){
      const all=[...sheet.querySelectorAll('a,button')].filter(e=>e.checkVisibility()),first=all[0],last=all.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }return;
  }
  if(e.repeat){if(['Enter',' ','ArrowRight','ArrowLeft'].includes(e.key))e.preventDefault();return;}
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowRight'){e.preventDefault();primary()}
  if(e.key==='ArrowLeft'&&stepIx>0){e.preventDefault();goto(stepIx-1)}
  if((e.key===' '||e.key==='Enter')&&e.target===canvas){e.preventDefault();primary()}
});

/* Fit actual visible geometry, including the exhaust, above the fixed dock. */
function meshes(){const a=[];engineGroup.traverseVisible(o=>{if(o.isMesh&&o!==zoneMesh&&o.material.visible!==false)a.push(o)});return a;}
function boxPoints(o){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox,a=[];
  for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,b.max.y])for(const z of[b.min.z,b.max.z])a.push(new THREE.Vector3(x,y,z).applyMatrix4(o.matrixWorld));return a;}
let breatheZoom=1;let lastTouch=performance.now();addEventListener('pointerdown',()=>{lastTouch=performance.now()},{capture:true});
function fitCamera(){
  scene.updateMatrixWorld(true);const all=meshes().flatMap(boxPoints);if(!all.length)return;
  const box=new THREE.Box3().setFromPoints(all),center=box.getCenter(new THREE.Vector3());
  const hud=document.getElementById('hud').getBoundingClientRect(),dock=document.getElementById('dock').getBoundingClientRect();
  const land=innerWidth>innerHeight*1.15;const top=land?8:hud.bottom+24,bottom=land?Math.min(innerHeight-60,dock.top-6):Math.max(top+70,dock.top-24),available=bottom-top,wide=Math.max(80,innerWidth-(land?24:48));
  const f=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  function place(d){camera.position.copy(center).addScaledVector(CAM_DIR,d);camTarget.copy(center);camera.lookAt(camTarget);camera.updateMatrixWorld(true)}
  function rect(){const a=all.map(p=>p.clone().project(camera)),xs=a.map(p=>(p.x+1)*innerWidth/2),ys=a.map(p=>(1-p.y)*innerHeight/2);return{l:Math.min(...xs),r:Math.max(...xs),t:Math.min(...ys),b:Math.max(...ys)}}
  let lo=2,hi=60;for(let n=0;n<15;n++){const d=(lo+hi)/2;place(d);const r=rect();if(r.r-r.l>wide||r.b-r.t>available)lo=d;else hi=d}
  let distance=hi*1.025;place(distance);
  const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);
  for(let pass=0;pass<5;pass++){
    const r=rect(),scale=Math.max((r.r-r.l)/wide,(r.b-r.t)/available,1);
    if(scale>1.001){distance*=scale*1.025;camera.position.copy(camTarget).addScaledVector(CAM_DIR,distance);camera.updateMatrixWorld(true)}
    const q=rect(),factor=2*distance*f/innerHeight;
    const shift=right.clone().multiplyScalar(((q.l+q.r)/2-innerWidth/2)*factor).addScaledVector(up,-((q.t+q.b)/2-(top+bottom)/2)*factor);
    camera.position.add(shift);camTarget.add(shift);camera.lookAt(camTarget);camera.updateMatrixWorld(true);
  }
  if(breatheZoom!==1){const dz=camera.position.distanceTo(camTarget)/breatheZoom;camera.position.copy(camTarget).addScaledVector(CAM_DIR,dz);camera.lookAt(camTarget);camera.updateMatrixWorld(true);}
}
function subjectBounds(){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);return meshes().map((o,i)=>{const a=o.geometry.attributes.position;let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  for(let k=0;k<a.count;k++){tmpV.fromBufferAttribute(a,k).applyMatrix4(o.matrixWorld).project(camera);const x=(tmpV.x+1)*innerWidth/2,y=(1-tmpV.y)*innerHeight/2;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}return{name:o.name||'mesh-'+i,points:[{x:l,y:t},{x:r,y:b}]}})}
function loop(now){requestAnimationFrame(loop);const raw=Math.min(.05,(now-last)/1000);last=now;const dt=sheet.hidden?raw:0;
  advanceAction(dt);
  if(holding&&!stepDone[2]){ST.squeeze=Math.min(1,ST.squeeze+dt/2.2);ST.spoolSpin=Math.min(9,ST.spoolSpin+dt*6);if(ST.squeeze>=.97){ST.squeeze=1;ST.squeezeLatched=true;stepDone[2]=true;renderUI()}}
  else if(stepIx===2&&!ST.squeezeLatched&&!action)ST.squeeze=Math.max(0,ST.squeeze-dt/1.5);
  if(!drag&&!action&&!ST.lit&&ST.windmill)ST.spoolSpin+=(2.2-ST.spoolSpin)*(1-Math.pow(.3,dt));
  const visual=REDUCED?0:dt;spool.rotation.x+=ST.spoolSpin*visual;
  if(!action)ST.flash=Math.max(0,ST.flash-dt*2.2);
  refreshVisualState();updateAir(visual);updateMist(visual);
  const seconds=now/1000;
  { // v9.5 start-of-step cues: large, slow loops, visual only, never while an action runs
    const quiet=!action&&!drag&&!holding&&!REDUCED, w=.5+.5*Math.sin(seconds*2.0);
    if(stepIx===2&&!stepDone[2]&&!ST.squeezeLatched&&ST.squeeze<.8&&!action) ST.squeeze=quiet?.7*w:0;
    fuelRing.scale.setScalar(quiet&&stepIx===3&&!fuelAdded?1+.45*w:1);
    sparkDot.scale.setScalar(quiet&&stepIx===3&&fuelAdded&&!stepDone[3]?1+.8*w:1);
    breatheZoom=quiet&&stepIx===5?1+.12*w:1;
  }
  Object.values(glows).forEach((g,i)=>{if(!g.visible)return;if(!g.userData.base)g.userData.base=g.scale.x;const idle=(performance.now()-lastTouch)>3500;g.material.opacity=REDUCED?(idle?.95:.75):idle?.8+.2*Math.sin(seconds*5+i):.65+.2*Math.sin(seconds*2+i);g.scale.setScalar(g.userData.base*(REDUCED?1:idle?1.12+.1*Math.sin(seconds*5+i):1+.04*Math.sin(seconds*2+i)))});
  fitCamera();renderer.render(scene,camera);
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);fitCamera()});
const initial=Math.max(0,Math.min(5,parseInt(params.get('step')||'0',10)||0));
for(let i=0;i<initial;i++)stepDone[i]=true;
if(params.get('all')==='1')stepDone=Array(6).fill(true);
if(params.get('fuel')==='1')fuelAdded=true;
applyPalette();setReduced(mqReduce.matches,false);goto(initial);
if(params.has('qa'))window.__qa={state:()=>({step:stepIx,busy:!!action,dragging:!!drag,holding,done:!!stepDone[stepIx],fuelAdded,reduced:REDUCED,palette:dark?'dark':'light',kind:action?.kind,progress:action?action.elapsed/action.duration:null,label:nextLabel.textContent,...ST}),subjects:subjectBounds,
  point:name=>{scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);const o={tube:casingProxy,front:casingProxy,fuel:fuelRing,spark:sparkDot,nozzle:nozzleProxy}[name];const p=o.getWorldPosition(new THREE.Vector3()).project(camera);return{x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2}},
  ambient:()=>({angle:spool.rotation.x,air:Array.from(airGeo.attributes.position.array.slice(0,12)),mist:Array.from(mistGeo.attributes.position.array.slice(0,12))})};
requestAnimationFrame(loop);
