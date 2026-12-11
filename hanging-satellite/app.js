import { primaryLabel, nextHeight } from './sequence.mjs';
import * as THREE from './vendor/three.module.js';

const params = new URLSearchParams(location.search);
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
let osReduced = motionPreference.matches;
let userOverride = params.get('still') === '1' ? false : null;  // null: follow OS; true: motion on; false: still
let REDUCED = userOverride === null ? osReduced : !userOverride;
function applyMotionPref() {
  REDUCED = userOverride === null ? osReduced : !userOverride;
  spin.vel = 0;
  if (REDUCED && throw_.flight) { throw_.fi = throw_.flight.pts.length; throw_.update(0); }
  if (camTo) { camera.position.copy(camTo.p); camTarget.copy(camTo.t); camT = 1; camFrom = null; }
  if (REDUCED) clearCueVisuals();
  if (REDUCED && actionTween) finishAction();
  updateMotionButton(); renderSceneActions();
}
motionPreference.addEventListener('change', e => { osReduced = e.matches; applyMotionPref(); });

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

scene.add(new THREE.HemisphereLight(0xf7e8d0, 0x2a1c10, 0.95));
const sun = new THREE.DirectionalLight(0xffd9a8, 1.35);
sun.position.set(5, 3, 4);
scene.add(sun);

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
  // rough warm continents
  blob(-100, 46, 95, L1); blob(-105, 30, 45, L2);            // N America
  blob(-60, -14, 55, L2); blob(-64, -32, 30, L1);            // S America
  blob(18, 6, 62, L1); blob(20, -22, 42, L3); blob(8, 38, 26, L2);   // Africa
  blob(46, 52, 100, L2); blob(95, 55, 70, L1); blob(78, 21, 30, L3); // Eurasia + India
  blob(135, -25, 34, L3);                                     // Australia
  x.fillStyle = '#efe4cd';
  x.fillRect(0, H - 46, W, 46);                               // Antarctic ice
  x.fillStyle = 'rgba(239,228,205,.6)'; x.fillRect(0, 0, W, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const earth = new THREE.Mesh(
  new THREE.SphereGeometry(1, 72, 48),
  new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.85, metalness: 0.05 })
);
const earthSpin = new THREE.Group();          // rotates about Y; holds Earth + flag + house
earthSpin.add(earth);
scene.add(earthSpin);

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

/* equator guide (shown on the magic-height step) */
const equatorRing = new THREE.Mesh(
  new THREE.TorusGeometry(1.012, 0.004, 8, 128),
  new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0 })
);
equatorRing.rotation.x = Math.PI / 2;
earthSpin.add(equatorRing);

/* flag on the equator (the spot) */
const FLAG_LON = 0.9;                        // radians, facing the default camera
function surfPoint(lon, r = 1) {
  return new THREE.Vector3(Math.cos(lon) * r, 0, Math.sin(lon) * r);
}
// Use Earth's actual transform. Positive Y rotation decreases atan2(z,x).
function earthFixedPoint(lon, r = 1) {
  earthSpin.updateWorldMatrix(true, false);
  return earthSpin.localToWorld(surfPoint(lon, r));
}
function placeOnSurface(obj, lon, r = 1) {
  const p = surfPoint(lon, r);
  obj.position.copy(p);
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
}
const flag = new THREE.Group();
{
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.16, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: .8 }));
  pole.position.y = 0.08;
  const cloth = new THREE.Mesh(
    new THREE.ConeGeometry(0.034, 0.07, 3),
    new THREE.MeshStandardMaterial({ color: 0xf0a63c, roughness: .6, emissive: 0x532f08 }));
  cloth.rotation.z = -Math.PI / 2; cloth.position.set(0.026, 0.135, 0);
  flag.add(pole, cloth);
  placeOnSurface(flag, FLAG_LON, 1.005);
  earthSpin.add(flag);
}

/* ---------- satellite ---------- */
function makeSatellite(scale = 1) {
  const s = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a35f, metalness: .55, roughness: .35 });
  const bus = new THREE.Mesh(new THREE.BoxGeometry(.09, .12, .09), gold);
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x2b3a55, metalness: .3, roughness: .5 });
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
const satellite = makeSatellite(1.8);
satellite.visible = false;
scene.add(satellite);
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
satellite.add(glowSprite(0.55));

/* orbit ring */
const ringMat = new THREE.MeshBasicMaterial({ color: 0xf3e7d3, transparent: true, opacity: .3 });
const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.0045, 8, 160), ringMat);
orbitRing.rotation.x = Math.PI / 2; orbitRing.visible = false;
scene.add(orbitRing);
function setRing(r) { orbitRing.scale.set(r, 1, r); orbitRing.scale.y = 1; }
// torus lies in XY before rotation; after rot.x=90 the ring spans XZ. Scale x/y of torus local -> use set(r,r,1):
function setRingR(r) { orbitRing.scale.set(r, r, 1); }

/* tether line flag -> satellite (lock moment) */
const tether = new THREE.Mesh(
  new THREE.CylinderGeometry(0.0035, 0.0035, 1, 6, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0 }));
scene.add(tether);
function layTether(a, b) {
  const mid = a.clone().add(b).multiplyScalar(.5);
  tether.position.copy(mid);
  tether.scale.y = a.distanceTo(b);
  tether.lookAt(b); tether.rotateX(Math.PI / 2);
}

/* ---------- physics of height (shared) ---------- */
const R_GEO = 1 + 35786 / 6371;                    // scene units: (6371+35786)/6371
const DAY_SEC = 12;     // one Earth spin on screen, seconds
const periodSec = r => DAY_SEC * Math.pow(r / R_GEO, 1.5);
const periodHours = r => 24 * Math.pow(r / R_GEO, 1.5);
function tripLabel(r) {
  const h = periodHours(r);
  if (h > 23 && h < 25) return 'one trip: one day';
  if (h >= 10) return `one trip: ${Math.round(h)} hours`;
  return `one trip: ${h.toFixed(1)} hours`;
}
const kmLabel = r => `${Math.round((r - 1) * 6371).toLocaleString('en-US')} km up`;

/* ---------- altitude dial (DOM) ---------- */
const dialWrap = document.getElementById('dialWrap');
const dial = document.getElementById('dial');
const dialKnob = document.getElementById('dialKnob');
const dialReadout = document.getElementById('dialReadout');
const DIAL_MIN = 1.35, DIAL_MAX = 8.2;
let dialR = DIAL_MIN, dialActive = false, onDial = null;
function dialToR(t) { return DIAL_MIN + (1 - t) * (DIAL_MAX - DIAL_MIN); } // t: 0 bottom .. 1 top
function rToDialT(r) { return 1 - (r - DIAL_MIN) / (DIAL_MAX - DIAL_MIN); }
function renderDial() {
  const t = rToDialT(dialR);
  const h = dial.clientHeight;
  dialKnob.style.top = `${t * h}px`; // CSS translate(-50%,-50%) centers the knob on the value
  dial.setAttribute('aria-valuenow', String(Math.round((1 - t) * 100)));
  dialReadout.innerHTML = `${tripLabel(dialR)}<small>${kmLabel(dialR)}</small>`;
  dialReadout.hidden = !(stepIx === 1 || stepIx === 3);
  dial.setAttribute('aria-valuetext', `${kmLabel(dialR)}, ${tripLabel(dialR)}`);
  if (typeof updatePrimary === 'function') updatePrimary();
  if (onDial) onDial(dialR);
}
function dialFromEvent(e) {
  const rect = dial.getBoundingClientRect();
  const t = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
  let r = dialToR(t);
  // soft snap near the magic height
  if (Math.abs(r - R_GEO) < 0.22) r = R_GEO;
  dialR = r; renderDial();
}
dial.addEventListener('pointerdown', e => { dialActive = true; dial.setPointerCapture(e.pointerId); poke(); dialFromEvent(e); });
dial.addEventListener('pointermove', e => { if (dialActive) { poke(); dialFromEvent(e); } });
dial.addEventListener('pointerup', () => dialActive = false);
dial.addEventListener('keydown', e => {
  const d = 0.25;
  if (e.key === 'ArrowUp') { dialR = Math.min(DIAL_MAX, dialR + d); renderDial(); e.preventDefault(); }
  if (e.key === 'ArrowDown') { dialR = Math.max(DIAL_MIN, dialR - d); renderDial(); e.preventDefault(); }
});
// position the notch at GEO
document.getElementById('dialNotch').style.top = `${rToDialT(R_GEO) * 100}%`;

/* ---------- small helpers ---------- */
const easeOut = t => 1 - Math.pow(1 - t, 3);
const smooth = t => t * t * (3 - 2 * t);
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
function castAt(e, obj) {
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  return ray.intersectObject(obj, true).length > 0;
}

/* ---------- shared props for step scenes ---------- */
// mountain + ball for the throw
const mountain = new THREE.Group();
{
  const rock = new THREE.Mesh(new THREE.ConeGeometry(.09, .16, 7),
    new THREE.MeshStandardMaterial({ color: 0xb56a48, roughness: .9 }));
  rock.position.y = .08;
  mountain.add(rock);
  placeOnSurface(mountain, FLAG_LON, 0.99);
  mountain.visible = false;
  earthSpin.add(mountain);
}
const ball = new THREE.Mesh(new THREE.SphereGeometry(.045, 20, 16),
  new THREE.MeshStandardMaterial({ color: 0xf3e7d3, roughness: .4, emissive: 0x2a1c10 }));
ball.visible = false;
scene.add(ball);

const trailDots = new THREE.Group(); scene.add(trailDots);
function clearTrail() { while (trailDots.children.length) trailDots.remove(trailDots.children[0]); }
function dotAt(p, col = undefined, s = .012, op = .65) {
  const d = new THREE.Mesh(new THREE.SphereGeometry(s, 6, 6),
    new THREE.MeshBasicMaterial({ color: col === undefined ? (document.documentElement.dataset.palette === 'dark' ? 0xf3e7d3 : 0x624325) : col, transparent: true, opacity: op }));
  d.position.copy(p); trailDots.add(d);
}

// house + dish for step 5
const house = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.BoxGeometry(.13, .09, .1),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc6, roughness: .85 }));
  body.position.y = .045;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(.1, .045, 4),
    new THREE.MeshStandardMaterial({ color: 0xc96f4a, roughness: .8 }));
  roof.position.y = .113; roof.rotation.y = Math.PI / 4;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(.03, .03),
    new THREE.MeshBasicMaterial({ color: 0x1c130b }));
  win.position.set(-.02, .05, .051); win.name = 'window';
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.005, .006, .17, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a6a45 }));
  pole.position.set(.11, .085, 0);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(.05, 20, 12, 0, Math.PI * 2, 0, .75),
    new THREE.MeshStandardMaterial({ color: 0xf3e7d3, roughness: .35, side: THREE.DoubleSide }));
  dish.position.set(.11, .175, 0); dish.rotation.z = -Math.PI * .62; dish.name = 'dish';
  house.add(body, roof, win, pole, dish);
  placeOnSurface(house, FLAG_LON, 0.995);
  house.scale.setScalar(1.0);
  // a little patch of ground so the hut stands on something
  const ground = new THREE.Mesh(new THREE.CircleGeometry(.5, 40),
    new THREE.MeshStandardMaterial({ color: 0x6b5136, roughness: 1 }));
  ground.name = 'ground';
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.002;
  house.add(ground);
  house.visible = false;
  earthSpin.add(house);
}
const beam = new THREE.Mesh(new THREE.ConeGeometry(.05, 1, 20, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
scene.add(beam);

// coverage discs + equator band for step 6
const coverage = new THREE.Group(); scene.add(coverage);
const equatorBand = new THREE.Mesh(new THREE.TorusGeometry(1.02, .055, 10, 128),
  new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0, depthWrite: false }));
equatorBand.rotation.x = Math.PI / 2; scene.add(equatorBand);
function coverageDisc(lon) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(.98, 40),
    new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: .18, depthWrite: false }));
  const edge = new THREE.Mesh(new THREE.TorusGeometry(.98, .008, 6, 60),
    new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: .45, depthWrite: false }));
  const g = new THREE.Group(); g.add(disc, edge);
  g.position.copy(surfPoint(lon, 1.004));
  g.lookAt(surfPoint(lon, 2));
  return g;
}

/* ---------- step machine ---------- */
const calloutEl = document.getElementById('callout');
const hintEl = document.getElementById('hint');
const dotsEl = document.getElementById('dots');
const btnNext = document.getElementById('btnNext');
const nextLabel = document.getElementById('nextLabel');
const btnBack = document.getElementById('btnBack');
const btnMotion = document.getElementById('btnMotion');
function updateMotionButton() {
  if (!btnMotion) return;
  btnMotion.setAttribute('aria-pressed', String(!REDUCED));
  btnMotion.innerHTML = REDUCED ? '&#9654;' : '&#10074;&#10074;';
  btnMotion.setAttribute('aria-label', REDUCED ? 'Turn motion on' : 'Turn motion off');
  btnMotion.title = REDUCED ? 'Turn motion on' : 'Turn motion off';
}
btnMotion && btnMotion.addEventListener('click', () => { userOverride = REDUCED ? true : false; applyMotionPref(); });

let stepIx = 0, stepState = {}, gateDone = [], camFrom = null, camTo = null, camT = 1;
let actionTween = null, actionBusy = false, busyLabel = '';
let throwTried = false, pendingPrimaryFocus = false;

function setCallout(text) {
  calloutEl.textContent = text || '';
  calloutEl.classList.toggle('show', !!text);
}
function setHint(t) { hintEl.textContent = t || ''; }
function renderDots() {
  document.getElementById('stepCount').textContent = `Step ${stepIx + 1} of ${STEPS.length}`;
  dotsEl.innerHTML = STEPS.map((_, i) =>
    `<i class="${i < stepIx ? 'done' : i === stepIx ? 'now' : ''}"></i>`).join('');
}
function updatePrimary() {
  if(actionBusy&&document.activeElement===btnNext)pendingPrimaryFocus=true;
  function available(el,on){el.disabled=!on;el.inert=!on;el.classList.toggle('not-ready',!on);el.setAttribute('aria-hidden',String(!on));}
  available(btnNext,!actionBusy);
  available(btnBack,stepIx>0);
  available(document.getElementById('btnReset'),stepIx>0||throwTried||actionBusy||gateDone.some(Boolean));
  if(!actionBusy&&pendingPrimaryFocus){if(document.activeElement===document.body||document.activeElement===btnNext)btnNext.focus({preventScroll:true});pendingPrimaryFocus=false;}
  btnNext.classList.toggle('ready', !!gateDone[stepIx] && !actionBusy);
  btnNext.setAttribute('aria-busy', String(actionBusy));
  nextLabel.textContent = primaryLabel(stepIx, !!gateDone[stepIx], {
    busy: actionBusy, busyLabel, tried: throwTried,
    aboveDay: dialR > R_GEO, fired: dish_.fired, placed: three_.placed || 0
  });
}
function setGate(ok) {
  if (ok) setCue(null);
  updatePrimary();
}
function animateAction(duration, label, update, done = () => {}) {
  if (actionBusy) return;
  actionBusy = true; busyLabel = label;
  actionTween = { elapsed: 0, duration, update, done };
  updatePrimary();
  if (REDUCED) finishAction();
}
function finishAction() {
  const a = actionTween;
  if (!a) return;
  actionTween = null;
  a.update(1); a.done();
  actionBusy = false; busyLabel = ''; updatePrimary();
}
function tickAction(dt) {
  if (!actionTween) return;
  const a = actionTween;
  a.elapsed += dt;
  if (a.elapsed >= a.duration) finishAction();
  else a.update(smooth(a.elapsed / a.duration));
}

/* ---------- visual cue: pulse the target, never extra text ---------- */
function ringTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.strokeStyle = 'rgba(240,166,60,.95)'; x.lineWidth = 7;
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const cueGlow = glowSprite(0.5); cueGlow.visible = false; scene.add(cueGlow);
const cueRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTexture(), transparent: true, depthWrite: false, opacity: 0 }));
cueRing.visible = false; scene.add(cueRing);
let cueObj = null, cueDial = false, cueLevel = 0, idleT = 0, cueBase = 0.5;
function setCue(obj, dial, base = 0.5) {
  cueObj = obj || null; cueDial = !!dial; cueLevel = 0; idleT = 0; cueBase = base;
  clearCueVisuals();
}
function clearCueVisuals() {
  cueGlow.visible = false; cueRing.visible = false;
  if (dialKnob) dialKnob.classList.remove('cue1', 'cue2');
}
function poke() { idleT = 0; }
function bumpCue(level) {
  if (REDUCED || (!cueObj && !cueDial)) return;
  cueLevel = Math.max(cueLevel, level);
}
function updateCue(dt, t) {
  if (REDUCED || (!cueObj && !cueDial)) return;
  idleT += dt;
  if (idleT > 9) cueLevel = Math.max(cueLevel, 2);
  else if (idleT > 3.5) cueLevel = Math.max(cueLevel, 1);
  if (cueLevel < 1) { clearCueVisuals(); return; }
  if (cueDial) {
    dialKnob.classList.toggle('cue1', cueLevel === 1);
    dialKnob.classList.toggle('cue2', cueLevel === 2);
    return;
  }
  const p = cueObj.getWorldPosition(new THREE.Vector3());
  cueGlow.visible = true;
  cueGlow.position.copy(p);
  const breathe = 1 + 0.16 * Math.sin(t * 2.6);
  const k = cueLevel === 2 ? 1.3 : 1;
  cueGlow.scale.setScalar(cueBase * breathe * k);
  cueGlow.material.opacity = 0.55 + 0.3 * Math.sin(t * 2.6);
  if (cueLevel === 2) {
    cueRing.visible = true;
    const ph = (t % 1.2) / 1.2;
    cueRing.position.copy(p);
    cueRing.scale.setScalar(cueBase * (1.1 + ph * 1.6));
    cueRing.material.opacity = (1 - ph) * 0.85;
  } else cueRing.visible = false;
}
let camInit = false;
function moveCamera(pos, tgt, dur = 1.4) {
  if (!camInit) { camInit = true; camera.position.copy(pos); camTarget.copy(tgt); camT = 1; camFrom = null; return; }
  camFrom = { p: camera.position.clone(), t: camTarget.clone() };
  camTo = { p: pos.clone(), t: tgt.clone() };
  if (REDUCED) { camera.position.copy(pos); camTarget.copy(tgt); camT = 1; camFrom = null; return; }
  camT = 0;
  camDur = dur;
}
let camDur = 1.4;

/* camera framing helper: pull far enough out for a ring of radius r to fit */
function frameDist(r) {
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const halfW = halfH * camera.aspect;
  return Math.max(camera.aspect < .7 ? 4.4 : 7.2, r / Math.min(halfH, halfW) * (camera.aspect < .7 ? 1.60 : 1.30)) * Math.max(1, 600 / innerHeight);
}
function camPosFor(dist, lift = 0.34) {
  const a = FLAG_LON;
  return new THREE.Vector3(Math.cos(a) * dist * (1 - lift * .4), dist * lift, Math.sin(a) * dist * (1 - lift * .4));
}

/* ---------- step 1: the throw ---------- */
const GM = 1.35, LAUNCH_R = 1.12;
function launchState() {
  const p = new THREE.Vector3(); mountain.getWorldPosition(p);
  p.y = 0; p.normalize().multiplyScalar(LAUNCH_R);   // launch in the equatorial plane
  const tangent = new THREE.Vector3(p.z, 0, -p.x).normalize();
  return { p, tangent };
}
function flyPath(v, maxSteps = 20000) {
  const { p, tangent } = launchState();
  const pos = p.clone(), vel = tangent.clone().multiplyScalar(v);
  const pts = [pos.clone()];
  let swept = 0, prevA = Math.atan2(pos.z, pos.x);
  const dt = 1 / 240;
  for (let i = 0; i < maxSteps; i++) {
    const r = pos.length();
    const a = pos.clone().multiplyScalar(-GM / (r * r * r));
    vel.addScaledVector(a, dt); pos.addScaledVector(vel, dt);
    pts.push(pos.clone());
    const na = Math.atan2(pos.z, pos.x);
    let d = na - prevA; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    swept += Math.abs(d); prevA = na;
    if (pos.length() < 1.012) return { pts, end: 'splash' };
    if (pos.length() > 30) return { pts, end: 'escape' };
    if (swept >= Math.PI * 2) return { pts, end: 'orbit' };
  }
  return { pts, end: 'long' };
}
const throw_ = {
  startsDone: false,
  enter() {
    mountain.visible = true; ball.visible = true;
    resetBall();
    if (gateDone[0] && this.loop) ball.position.copy(this.loop[this.loop.length - 1]);
    setHint(gateDone[0] ? 'You can also try a different pull.' : 'Or pull the ball back and let go.');
    setCue(ball, false, 0.45);
    setCallout(gateDone[0] ? 'Fast enough: it keeps missing the ground. That falling-around is an orbit.' : 'Things we throw come back down. How could we keep this ball up?');
    moveCamera(camPosFor(frameDist(1.32), 0.3), new THREE.Vector3(0, -0.22, 0));
  },
  exit() { clearTrail(); mountain.visible = false; ball.visible = false; },
  aiming: false, power: 0, flight: null, fi: 0,
  down(e) {
    if (this.flight) return;
    const bp = ball.position.clone().project(camera);
    const bx = (bp.x * .5 + .5) * innerWidth, by = (-bp.y * .5 + .5) * innerHeight;
    if (Math.hypot(e.clientX - bx, e.clientY - by) < 70) { this.aiming = true; this.sx = e.clientX; this.sy = e.clientY; clearCueVisuals(); cueLevel = 0; }
    else if (!gateDone[0]) bumpCue(2);
  },
  move(e) {
    if (!this.aiming) return;
    const drag = Math.hypot(e.clientX - this.sx, e.clientY - this.sy);
    const cap = Math.min(240, Math.max(150, innerHeight * 0.3)); // same fraction of screen on every phone
    this.power = 0.35 + (Math.min(cap, drag) / cap) * 1.4;
    clearTrail();
    const { pts } = flyPath(this.power, 900);
    for (let i = 0; i < pts.length; i += 22) dotAt(pts[i]);
  },
  up() {
    if (!this.aiming) return;
    this.aiming = false; clearTrail();
    if (this.power < 0.45) return;               // too small a pull: ignore
    this.loop = null; this.loopT = 0;
    actionBusy = true; busyLabel = 'Watch the throw'; updatePrimary();
    this.flight = flyPath(this.power); this.fi = REDUCED ? this.flight.pts.length : 0;
    if (REDUCED) this.update(0);
    renderSceneActions();
  },
  update(dt) {
    if (!this.flight) return;
    this.fi += dt * 120 * (this.flight.pts.length / 720);
    const pts = this.flight.pts;
    const i = Math.min(Math.floor(this.fi), pts.length - 1);
    ball.position.copy(pts[i]);
    if (i % 30 === 0) dotAt(pts[i], 0xf3e7d3, .008, .3);
    if (this.fi >= pts.length - 1) {
      const end = this.flight.end; this.flight = null; actionBusy = false; throwTried = true; updatePrimary();
      clearTrail();
      for (let j = 0; j < pts.length; j += Math.max(1, Math.ceil(pts.length / 120))) dotAt(pts[j], undefined, .012, .8);
      if (end === 'orbit') {
        this.loop = pts; gateDone[0] = true; setGate(true);
        setCallout('Fast enough - it keeps missing the ground. That falling-around is an orbit.');
        setHint('');
      } else {
        setCallout(end === 'splash'
          ? 'Not fast enough - down it comes.'
          : 'Too hard - it flew away and never came back.');
        setHint('Try a faster throw, or pull the ball yourself.');
        updatePrimary();
      }
    }
  },
  loop: null, loopT: 0
};
function resetBall() {
  const { p } = launchState(); ball.position.copy(p); clearTrail();
}

/* ---------- step 2: higher is slower ---------- */
const higher = {
  startsDone: false,
  enter() {
    satellite.visible = true; orbitRing.visible = true;
    dialWrap.hidden = false;
    dialR = gateDone[1] ? 5.5 : DIAL_MIN; renderDial();
    ringMat.color.set(document.documentElement.dataset.palette === 'dark' ? 0xf3e7d3 : 0x624325);
    this.ang = 0; this.raised = gateDone[1];
    setHint('Or move the height dial.');
    setCue(null, true);
    setCallout(gateDone[1] ? 'Higher up, one trip takes much longer. Height buys time.' : 'Low down, a satellite hustles around in minutes.');
    moveCamera(camPosFor(frameDist(2.2), 0.3), new THREE.Vector3(0, 0, 0));
  },
  exit() { dialWrap.hidden = true; },
  update(dt) {
    this.ang -= dt * Math.PI * 2 / periodSec(dialR);
    satellite.position.copy(surfPoint(this.ang, dialR));
    setRingR(dialR);
    if (!this.raised && dialR > DIAL_MIN + .3) setCallout(`One trip now takes ${periodHours(dialR).toFixed(1)} hours. Higher means slower.`);
    if (!this.raised && dialR >= 5.0) {
      this.raised = true; gateDone[2 - 1] = true; setGate(true);
      setCallout('Higher up, one trip takes much longer. Height buys time.');
      setHint('');
    }
    const d = frameDist(dialR);
    moveCamToward(camPosFor(d, 0.3), new THREE.Vector3(0, 0, 0), dt);
  }
};

/* ---------- step 3: one spin is a day ---------- */
const spin = {
  startsDone: false,
  enter() {
    satellite.visible = false; orbitRing.visible = false;
    this.spun = 0; this.vel = 0; this.dragging = false;
    setHint('Or turn Earth with a drag.');
    setCue(null);
    setCallout(gateDone[2] ? 'One full turn: that was a whole day down here.' : 'Meanwhile, down on the ground...');
    moveCamera(camPosFor(frameDist(1.32), 0.3), new THREE.Vector3(0, .18, 0));
  },
  exit() {},
  down() { this.dragging = true; this.lx = null; },
  move(e) {
    if (!this.dragging) return;
    if (this.lx !== null) {
      const d = (e.clientX - this.lx) * 0.006;
      earthSpin.rotation.y += d; this.spun += Math.abs(d); this.vel = d * 60;
    }
    this.lx = e.clientX;
  },
  up() { this.dragging = false; this.vel = 0; },
  update(dt) {
    if (this.spun >= Math.PI * 2 && !gateDone[2]) {
      gateDone[2] = true; setGate(true);
      setCallout('One full turn - that was a whole day down here.');
      setHint('');
    }
  }
};

/* gentle continuous camera drift toward a target pose (for dial zoom) */
const driftP = new THREE.Vector3(), driftT = new THREE.Vector3();
function moveCamToward(p, t, dt) {
  driftP.copy(p); driftT.copy(t);
  // A growing orbit must never outrun its frame. The guided radius itself is eased.
  if (REDUCED || p.length() > camera.position.length()) { camera.position.copy(p); camTarget.copy(t); camT = 1; camFrom = null; return; }
  const k = 1 - Math.pow(0.05, dt);
  camera.position.lerp(driftP, k); camTarget.lerp(driftT, k);
  camT = 1; camFrom = null;
}

/* ---------- step 4: the magic height ---------- */
const magic = {
  startsDone: false,
  enter() {
    satellite.visible = true; orbitRing.visible = true; dialWrap.hidden = false;
    dialWrap.classList.add('notch');
    dialR = gateDone[3] ? R_GEO : 2.6; renderDial();
    this.ang = FLAG_LON; this.locked = gateDone[3];
    equatorRing.material.opacity = .35;
    setHint('Or explore with the height dial.');
    setCue(null, true);
    if (!gateDone[3]) setCallout('Higher is slower - you felt it. The day is one turn - you spun it.');
    else lockFX();
    moveCamera(camPosFor(frameDist(dialR), 0.3), new THREE.Vector3(0, 0, 0));
  },
  exit() {
    dialWrap.hidden = true; dialWrap.classList.remove('notch');
    equatorRing.material.opacity = 0; tether.material.opacity = 0;
  },
  update(dt) {
    const spinRate = Math.PI * 2 / DAY_SEC;
    earthSpin.rotation.y += spinRate * dt;
    if (this.locked || Math.abs(dialR - R_GEO) < 0.18) {
      if (!this.locked) { this.locked = true; gateDone[3] = true; lockFX(); }
      this.ang = FLAG_LON - earthSpin.rotation.y;
      satellite.position.copy(earthFixedPoint(FLAG_LON, R_GEO));
      if (dialR !== R_GEO) { dialR = R_GEO; renderDial(); } // hold the lock: readout and caption never disagree
      const fp = new THREE.Vector3(); flag.getWorldPosition(fp);
      layTether(fp, satellite.position);
    } else {
      this.ang -= dt * Math.PI * 2 / periodSec(dialR);
      satellite.position.copy(surfPoint(this.ang, dialR));
      tether.material.opacity = 0;
    }
    setRingR(dialR);
    const dark = document.documentElement.dataset.palette === 'dark';
    ringMat.color.set(this.locked ? (dark ? 0xf0a63c : 0x8d4b0a) : (dark ? 0xf3e7d3 : 0x624325));
    ringMat.opacity = .8;
    moveCamToward(camPosFor(frameDist(dialR), 0.3), new THREE.Vector3(0, 0, 0), dt);
  }
};
function lockFX() {
  dialReadout.hidden = false;
  tether.material.opacity = .8;
  setCallout('35,786 km. One trip takes exactly one day - so it hangs over this spot. Geostationary.');
  setHint(''); setGate(true);
  satellite.userData.pulse = REDUCED ? 0 : 1;
}

/* ---------- step 5: the dish ---------- */
const dish_ = {
  startsDone: false,
  enter() {
    house.visible = true; satellite.visible = true; flag.visible = false;
    orbitRing.visible = false; dialWrap.hidden = true;
    earthSpin.rotation.y = 0;
    satellite.position.copy(earthFixedPoint(FLAG_LON, R_GEO));
    this.fired = gateDone[4]; this.beamT = 0;
    if (this.fired) glowWindow();
    setHint(this.fired ? '' : 'Or tap the little dish.');
    if (!this.fired) setCue(house.getObjectByName('dish'), false, 0.4); else setCue(null);
    setCallout(this.fired
      ? 'Still hanging right where the dish points.'
      : 'Back on the ground, someone wants TV.');
    const hp = new THREE.Vector3(); house.getWorldPosition(hp);
    const up = hp.clone().normalize();
    camera.up.copy(up);                      // screen-up = away from the ground here
    const tan = new THREE.Vector3(-Math.sin(FLAG_LON), 0, Math.cos(FLAG_LON));
    this.reveal = gateDone[4];
    if (this.reveal) {
      camera.up.set(0, 1, 0);
      moveCamera(camPosFor(frameDist(R_GEO) * 1.05, 0.3), new THREE.Vector3(0, 0, 0), 1.6);
    } else {
      moveCamera(hp.clone().addScaledVector(tan, innerHeight < 600 ? 1.55 : 1.10).addScaledVector(up, innerHeight < 600 ? .52 : .36),
                 hp.clone().addScaledVector(up, 0.12), 1.6);
    }
  },
  exit() { house.visible = false; flag.visible = true; beam.material.opacity = 0; camera.up.set(0, 1, 0); },
  down(e) {
    if (!this.fired && !castAt(e, house)) { bumpCue(2); return; }
    if (!this.fired && castAt(e, house)) {
      this.fired = true;
      setHint('');
      setCallout('The dish points at the same spot. Follow its signal up into space.');
      glowWindow();
      updatePrimary();
    }
  },
  update(dt) {
    if (!this.fired) return;
    const a = new THREE.Vector3(); house.getWorldPosition(a);
    a.addScaledVector(a.clone().normalize(), .12);
    const b = satellite.position;
    beam.position.copy(a.clone().add(b).multiplyScalar(.5));
    beam.scale.set(1, a.distanceTo(b), 1);
    beam.lookAt(b); beam.rotateX(Math.PI / 2);
    const t = performance.now() / 1000;
    beam.material.opacity = this.reveal
      ? .14
      : Math.min(.5, (this.beamT = (this.beamT || 0) + dt), this.beamT * .8);
  }
};
function glowWindow() {
  const w = house.getObjectByName('window');
  if (w) w.material.color.set(0xffca7a);
}

/* ---------- step 6: three cover the world ---------- */
const three_ = {
  startsDone: false,
  enter() {
    satellite.visible = true; orbitRing.visible = false;
    house.visible = false;
    earthSpin.rotation.y = 0;
    satellite.position.copy(earthFixedPoint(FLAG_LON, R_GEO));
    this.placed = gateDone[5] ? 2 : 0;
    this.ghosts = []; this.placedMeshes = [];
    [FLAG_LON + Math.PI * 2 / 3, FLAG_LON - Math.PI * 2 / 3].forEach((lon, i) => {
      const g = makeSatellite(1.8);
      g.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .55; } });
      g.add(glowSprite(0.5));
      g.position.copy(surfPoint(lon, R_GEO));
      g.userData.lon = lon;
      if (this.placed === 2) {
        const s = makeSatellite(1.8); s.position.copy(g.position); s.add(glowSprite(0.55)); scene.add(s); this.placedMeshes.push(s);
        finishSix(g.position, lon);
      } else { scene.add(g); this.ghosts.push(g); }
    });
    if (this.placed === 2) equatorBand.material.opacity = .16;
    coverage.add(coverageDisc(FLAG_LON));             // the main satellite's third, from the start
    setHint(this.placed === 2 ? '' : 'Or tap a waiting satellite.');
    if (this.placed < 2) setCue(this.ghosts[0], false, 0.55); else setCue(null);
    setCallout(this.placed === 2
      ? 'Three of them, hung just so, cover a wide belt around Earth.'
      : 'One satellite watches a broad patch of Earth. It has two friends waiting.');
    moveCamera(camPosFor(frameDist(R_GEO) * (camera.aspect < .7 ? .86 : 1.12), 0.42), new THREE.Vector3(0, 0, 0), 1.8);
  },
  exit() {
    (this.ghosts || []).forEach(g => scene.remove(g));
    (this.placedMeshes || []).forEach(g => scene.remove(g));
    while (coverage.children.length) coverage.remove(coverage.children[0]);
    equatorBand.material.opacity = 0;
  },
  down(e) {
    let hit = false;
    const near = g => { const p = scenePoint(g); return Math.hypot(e.clientX - p.clientX, e.clientY - p.clientY) <= 28; };
    for (const g of [...this.ghosts]) { if (castAt(e, g) || near(g)) { hit = true; break; } }
    if (!hit) { if (this.ghosts.length && !gateDone[5]) bumpCue(2); return; }
    const g = this.ghosts.find(g => castAt(e, g) || near(g));
    if (g) this.place(g);
  },
  place(g) {
    if (!g || !this.ghosts.includes(g)) return;
    scene.remove(g); this.ghosts.splice(this.ghosts.indexOf(g), 1);
    const s = makeSatellite(1.8); s.position.copy(g.position); scene.add(s);
    s.add(glowSprite(0.55)); this.placedMeshes.push(s);
    finishSix(g.position, g.userData.lon); this.placed++;
    if (this.placed >= 2) {
      gateDone[5] = true; equatorBand.material.opacity = .16;
      setCallout('Three of them, hung just so, cover a wide belt around Earth. That is the trick.');
      setHint(''); setCue(null);
    } else {
      setCallout('Two satellites cover more of the wide belt. There is room for one more.');
      setHint('Or tap the waiting satellite.'); setCue(this.ghosts[0], false, 0.55);
    }
    updatePrimary();
  }
};
function finishSix(pos, lon) { coverage.add(coverageDisc(lon)); }

const STEPS = [throw_, higher, spin, magic, dish_, three_];


const sceneActions = document.getElementById('sceneActions');
function scenePoint(o) { const p = o.getWorldPosition(new THREE.Vector3()).project(camera); return { clientX:(p.x*.5+.5)*innerWidth, clientY:(-p.y*.5+.5)*innerHeight }; }
function renderSceneActions() {
  sceneActions.replaceChildren();
  sceneActions.hidden = true;
  updatePrimary();
}
function runPrimary() {
  if (actionBusy) return;
  if (gateDone[stepIx]) {
    if (stepIx === 5) resetAll(); else goto(stepIx + 1);
    return;
  }
  if (stepIx === 0) {
    resetBall(); throw_.power = throwTried ? Math.sqrt(GM / LAUNCH_R) : 0.7;
    throw_.aiming = true; throw_.up();
  } else if (stepIx === 1 || stepIx === 3) {
    const from = dialR, to = nextHeight(stepIx, dialR, R_GEO);
    animateAction(1.4, to >= from ? 'Watch the higher orbit' : 'Watch the lower orbit', k => {
      dialR = from + (to - from) * k; renderDial();
      STEPS[stepIx].update(0);
    });
  } else if (stepIx === 2) {
    const from = earthSpin.rotation.y, start = spin.spun;
    animateAction(2.8, 'Watch one Earth day', k => {
      const d = Math.PI * 2 * k;
      earthSpin.rotation.y = from + d; spin.spun = start + d;
    }, () => spin.update(0));
  } else if (stepIx === 4) {
    if (!dish_.fired) dish_.down(scenePoint(house.getObjectByName('dish')));
    else {
      dish_.reveal = true; camera.up.set(0, 1, 0);
      moveCamera(camPosFor(frameDist(R_GEO) * 1.05, 0.3), new THREE.Vector3(), 2.2);
      animateAction(2.2, 'Follow the signal', () => {}, () => {
        gateDone[4] = true; setGate(true);
        setCallout('The satellite stays over the same spot, so the dish can keep pointing there.');
      });
    }
  } else if (stepIx === 5) three_.place(three_.ghosts[0]);
}

/* ---------- navigation ---------- */
function goto(i) {
  actionTween = null; actionBusy = false; busyLabel = '';
  throw_.flight = null; throw_.aiming = false; spin.dragging = false;
  const prev = STEPS[stepIx];
  if (prev && prev.exit) prev.exit();
  satellite.visible = orbitRing.visible = house.visible = mountain.visible = ball.visible = false;
  dialWrap.hidden = true; beam.material.opacity = 0; flag.visible = true;
  stepIx = i;
  renderDots();
  pendingPrimaryFocus = false;
  nextLabel.textContent = i === STEPS.length - 1 ? 'Play again' : 'Next';
  setCallout(''); setHint('');
  setGate(!!gateDone[i] || !!STEPS[i].startsDone);
  STEPS[i].enter();
  renderSceneActions();
  scrollTo(0, 0);
}
function resetAll() {
  gateDone = []; throwTried = false;
  earthSpin.rotation.y = 0;
  throw_.loop = null; throw_.flight = null;
  beam.material.opacity = 0;
  const w = house.getObjectByName('window'); if (w) w.material.color.set(0x1c130b);
  ringMat.color.set(document.documentElement.dataset.palette === 'dark' ? 0xf3e7d3 : 0x624325); ringMat.opacity = .8;
  goto(0);
}
btnNext.addEventListener('click', runPrimary);
btnBack.addEventListener('click', () => { if (stepIx > 0) goto(stepIx - 1); });
document.getElementById('btnReset').addEventListener('click', resetAll);
const sheet = document.getElementById('sheet');
const infoButton = document.getElementById('btnInfo');
const closeButton = document.getElementById('btnCloseSheet');
const pageParts = [stage, document.getElementById('hud'), document.getElementById('dock'), dialWrap];
function closeSheet() { sheet.hidden = true; pageParts.forEach(e => e.inert = false); infoButton.focus(); }
infoButton.addEventListener('click', () => { sheet.hidden = false; pageParts.forEach(e => e.inert = true); closeButton.focus(); });
closeButton.addEventListener('click', closeSheet);
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
addEventListener('keydown', e => {
  if (sheet.hidden) return;
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'Tab') {
    const items = [...sheet.querySelectorAll('a,button')];
    if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0].focus(); }
  }
});

/* ---------- pointer dispatch on the scene ---------- */
{
  const el = renderer.domElement;
  let downPos = null;
  el.addEventListener('pointerdown', e => {
    if (actionBusy) return;
    el.setPointerCapture(e.pointerId);
    downPos = [e.clientX, e.clientY];
    poke();
    const s = STEPS[stepIx]; s.down && s.down(e);
    if (cueDial && !gateDone[stepIx]) bumpCue(2);
  });
  el.addEventListener('pointermove', e => {
    if (actionBusy) return;
    const s = STEPS[stepIx]; s.move && s.move(e);
  });
  el.addEventListener('pointercancel', () => { throw_.aiming = false; spin.dragging = false; });
  el.addEventListener('pointerup', e => {
    const s = STEPS[stepIx]; s.up && s.up(e);
    downPos = null;
  });
}


let viewFrameKey = '';
function fitDialAboveDock() {
  if (dialWrap.hidden) return;
  const top = document.getElementById('hud').getBoundingClientRect().bottom + 12;
  const bottom = document.getElementById('dock').getBoundingClientRect().top - 12;
  const row = innerHeight <= 540;
  const readout = dialReadout.hidden ? 0 : dialReadout.getBoundingClientRect().height;
  const extra = row ? 0 : readout + (readout ? 10 : 0);
  const height = Math.max(44, Math.min(innerHeight * (row ? .24 : .28), 240, bottom - top - extra - 44));
  const total = (row ? Math.max(readout, height) : extra + height) + 44;
  dial.style.height = `${height}px`;
  dialWrap.style.top = `${Math.max(top, Math.min(innerHeight * .46 - total / 2, bottom - total))}px`;
  dialKnob.style.top = `${rToDialT(dialR) * height}px`;
}
function updateViewFrame() {
  fitDialAboveDock();
  const top = document.getElementById('hud').getBoundingClientRect().bottom + 8;
  const bottom = document.getElementById('dock').getBoundingClientRect().top - 12;
  const offset = innerHeight / 2 - (top + bottom) / 2;
  const key = `${innerWidth},${innerHeight},${offset}`;
  if (key === viewFrameKey) return;
  viewFrameKey = key;
  camera.setViewOffset(innerWidth, innerHeight, 0, offset, innerWidth, innerHeight);
}
function reframeScene() {
  let pos, target = new THREE.Vector3();
  if (stepIx === 0 || stepIx === 2) {
    pos = camPosFor(frameDist(1.32), .3); target.y = stepIx === 0 ? -.22 : .18;
  } else if (stepIx === 1 || stepIx === 3) pos = camPosFor(frameDist(dialR), .3);
  else if (stepIx === 4 && !dish_.reveal) {
    const hp = new THREE.Vector3(); house.getWorldPosition(hp);
    const up=hp.clone().normalize(), tan=new THREE.Vector3(-Math.sin(FLAG_LON),0,Math.cos(FLAG_LON));
    const small = innerHeight < 600;
    pos=hp.clone().addScaledVector(tan,small?1.55:1.10).addScaledVector(up,small?.52:.36);
    target=hp.clone().addScaledVector(up,.12);
  } else pos = camPosFor(frameDist(R_GEO) * (stepIx === 5 ? (camera.aspect < .7 ? .86 : 1.12) : 1.05), stepIx === 5 ? .42 : .3);
  camera.position.copy(pos); camTarget.copy(target); camT=1; camFrom=null;
  updateViewFrame();
}

/* ---------- main loop ---------- */
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
  tickAction(dt);
  // camera transitions
  if (camT < 1 && camFrom && camTo) {
    camT = Math.min(1, camT + dt / camDur);
    const k = smooth(camT);
    camera.position.lerpVectors(camFrom.p, camTo.p, k);
    camTarget.lerpVectors(camFrom.t, camTo.t, k);
  }
  updateViewFrame();
  camera.lookAt(camTarget);
  const s = STEPS[stepIx];
  s.update && s.update(REDUCED ? 0 : dt);
  if (!REDUCED && s.tick) s.tick(dt);
  // Successful throws keep a still orbit trace instead of perpetual motion.
  // satellite spring pulse + beacon blink
  const t = now / 1000;
  [satellite, ...scene.children.filter(o => o.userData && o.userData.pulse)].forEach(o => {
    if (o.userData.pulse && !REDUCED) {
      o.userData.pulse = Math.max(0, o.userData.pulse - dt / 1.1);
      const k = o.userData.pulse;
      o.scale.setScalar(1 + Math.sin(k * Math.PI * 3) * k * .35);
      if (!o.userData.pulse) o.scale.setScalar(1);
    }
  });
  const beacon = satellite.getObjectByName('beacon');
  if (beacon) beacon.scale.setScalar(REDUCED ? 1 : 1 + 0.3 * Math.max(0, Math.sin(t * 2.4)));
  updateCue(dt, t);
  // Stars stay still.
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  reframeScene();
});

/* ---------- init ---------- */
{
  updateMotionButton();
  window.__qa = {
    step: () => stepIx,
    gates: () => [0, 1, 2, 3, 4, 5].map(i => !!gateDone[i]),
    ball: () => scenePoint(ball),
    dish: () => scenePoint(house.getObjectByName('dish')),
    ghost: () => (three_.ghosts && three_.ghosts[0]) ? scenePoint(three_.ghosts[0]) : null,
    dialRect: () => { const r = dial.getBoundingClientRect(); return { top: r.top, left: r.left, width: r.width, height: r.height }; },
    geoT: () => rToDialT(R_GEO),
    reduced: () => REDUCED,
    state: () => ({ step: stepIx, busy: actionBusy, cameraMoving: camT < 1, animationProgress: actionTween ? actionTween.elapsed / actionTween.duration : (throw_.flight ? throw_.fi / throw_.flight.pts.length : null), earthRotation: earthSpin.rotation.y, throwTried, dialR, geo: R_GEO, fired: !!dish_.fired, reveal: !!dish_.reveal, placed: three_.placed || 0, label: nextLabel.textContent, palette: document.documentElement.dataset.palette }),
    relativeFrame: () => {
      earthSpin.updateWorldMatrix(true, true); satellite.updateWorldMatrix(true, true);
      const fp = flag.getWorldPosition(new THREE.Vector3()), sp = satellite.getWorldPosition(new THREE.Vector3());
      const local = earthSpin.worldToLocal(sp.clone());
      return { flag: fp.toArray(), satellite: sp.toArray(), satelliteEarthLocal: local.toArray(), earthRotation: earthSpin.rotation.y, locked: !!magic.locked, step: stepIx, radius: R_GEO };
    },
    subjects: () => {
      const objects = stepIx === 4 && !dish_.reveal
        ? house.children.filter(o => o.name !== 'ground')
        : [earth, ...(stepIx === 0 ? [ball] : []), ...(satellite.visible ? [satellite] : []), ...(stepIx === 5 ? [...(three_.placedMeshes || []), ...(three_.ghosts || [])] : [])];
      return objects.filter(o => o.visible).map(o => {
        const bounds = {minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity};
        o.updateWorldMatrix(true, true);
        o.traverse(mesh => {
          if (!mesh.isMesh || !mesh.geometry.attributes.position) return;
          const positions = mesh.geometry.attributes.position;
          for (let i=0; i<positions.count; i++) {
            const v = new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).project(camera);
            const x=(v.x*.5+.5)*innerWidth, y=(-.5*v.y+.5)*innerHeight;
            bounds.minX=Math.min(bounds.minX,x); bounds.maxX=Math.max(bounds.maxX,x);
            bounds.minY=Math.min(bounds.minY,y); bounds.maxY=Math.max(bounds.maxY,y);
          }
        });
        return { name: o.name || o.type, points: [{x:bounds.minX,y:bounds.minY},{x:bounds.maxX,y:bounds.maxY}] };
      });
    },
  };
  const s = parseInt(params.get('step') || '0', 10);
  if (params.get('gates') === '1') gateDone = [1, 1, 1, 1, 1, 1].map(Boolean);
  goto(Math.max(0, Math.min(STEPS.length - 1, s)));
  requestAnimationFrame(loop);
}

// Light is the starting palette. A learner's choice lasts for this page session.
let paletteOverride = false;
const paletteButton = document.getElementById('btnPalette');
function applyPalette() {
  const dark = paletteOverride;
  document.documentElement.dataset.palette = dark ? 'dark' : 'light';
  paletteButton.textContent = dark ? 'Light' : 'Dark';
  paletteButton.setAttribute('aria-label', dark ? 'Switch to Light palette' : 'Switch to Dark palette');
  const stars = scene.getObjectByName('stars'); stars.material.opacity = dark ? .75 : .3;
  stars.material.color.set(dark ? 0xf7e6c8 : 0x6d4525);
  ringMat.opacity = .8;
  tether.material.color.set(dark ? 0xf0a63c : 0x8d4b0a);
  ringMat.color.set(stepIx === 3 && magic.locked ? (dark ? 0xf0a63c : 0x8d4b0a) : (dark ? 0xf3e7d3 : 0x624325));
}
paletteButton.addEventListener('click', () => { paletteOverride = document.documentElement.dataset.palette !== 'dark'; applyPalette(); });
applyPalette();
