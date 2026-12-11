import { moments, createJourney, firstMomentForBeat } from './lesson.mjs';
/* The Round Path - a battery, a lamp, and the circle the push must run.
   Readable source. Three color modes via playground-design-system.js.
   Teaching flow (7 beats) and copy are the shipped ones; the scene is a real
   workbench setting: wooden board on a desk, light rig with shadows. */

import * as THREE from 'three';

const DS = window.PlaygroundDesignSystem;

/* ---------- reduced motion: media query or ?nofx=1, live ---------- */
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
let nofx = motionQuery.matches || params.get('nofx') === '1';
if (nofx) document.body.classList.add('nofx');
function applyMotionPref(matches) {
  nofx = matches || params.get('nofx') === '1';
  document.body.classList.toggle('nofx', nofx);
  // a real freeze the moment the preference flips: fan spin and bead
  // velocities zeroed immediately, never coasted down (gate Nov 21)
  const c = window.__ckt && window.__ckt.circuit;
  if (c) {
    c.flow.frozen = nofx;
    if (nofx) {
      c.fan.userData.spin = 0;
      for (const b of c.flow.parts) b.userData.v = 0;
    }
  }
}
motionQuery.addEventListener('change', (e) => applyMotionPref(e.matches));

/* ---------- renderer, camera, stage ---------- */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, DS.performance.pixelRatioCap));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200);
const lookTarget = new THREE.Vector3(0, 0.9, 0);

/* light rig: hemisphere wash + warm key with shadows + cool fill.
   Mode-tuned by applyColorMode from the design contract. */
const hemi = new THREE.HemisphereLight(0xfff7eb, 0xb6b8ae, 1.7);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff8ec, 1.8);
key.position.set(4, 6, 5);
key.castShadow = true;
key.shadow.mapSize.setScalar(DS.performance.shadowMap);
key.shadow.camera.left = -3; key.shadow.camera.right = 3;
key.shadow.camera.top = 3.5; key.shadow.camera.bottom = -2;
key.shadow.camera.far = 20;
key.shadow.bias = -0.0015;
scene.add(key);
const fill = new THREE.DirectionalLight(0xc2e5eb, 0.9);
fill.position.set(-4, 2.5, 3);
scene.add(fill);
scene.fog = new THREE.Fog(0xedd9b6, 9, 24);

/* ---------- shared helpers ---------- */
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);

function glowSprite(scale = 0.5, rgb = 'rgba(240,166,60,') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, rgb + '0.9)');
  grad.addColorStop(0.4, rgb + '0.28)');
  grad.addColorStop(1, rgb + '0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sprite.scale.setScalar(scale);
  return sprite;
}

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
function hitObject(ev, obj) {
  pointerNdc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointerNdc, camera);
  return raycaster.intersectObject(obj, true).length > 0;
}
function projectToScreen(v) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
}

/* ---------- camera rig with soft tweens ---------- */
let camFrom = null, camTo = null, camT = 1, camDur = 1.4, camStarted = false;
function flyTo(pos, target, dur = 1.4) {
  if (!camStarted || nofx) {
    camStarted = true;
    camera.position.copy(pos); lookTarget.copy(target);
    camFrom = null; camT = 1;
    return;
  }
  camFrom = { p: camera.position.clone(), t: lookTarget.clone() };
  camTo = { p: pos.clone(), t: target.clone() };
  camT = 0; camDur = dur;
}
function tickCamera(dt) {
  if (camT < 1 && camFrom && camTo) {
    camT = Math.min(1, camT + dt / camDur);
    const k = smooth(camT);
    camera.position.lerpVectors(camFrom.p, camTo.p, k);
    lookTarget.lerpVectors(camFrom.t, camTo.t, k);
  }
  camera.lookAt(lookTarget);
}

let portraitSet = [], desktopSet = [], patchMat = null, patchBarMat = null;
/* dressing is aspect-appropriate: the upper set only in tall portrait frames,
   the side set only on wide desktops, never half-clipped either way (gate g5) */
function dressFor(aspect) {
  for (const o of portraitSet) o.visible = aspect < 0.75;
  for (const o of desktopSet) o.visible = aspect >= 1.45;
}

/* frame the board: fit its width and height at any aspect, floor at z 3.2 */
function fitCamera(zoom = 1) {
  const tanHalf = Math.tan(19 * Math.PI / 180);
  const aspect = innerWidth / innerHeight;
  const tanWide = tanHalf * aspect;
  // portrait (gate-2): trim the width margin and bias the look-target up so the
  // board fills more of the tall frame instead of floating between empty bands
  const portrait = aspect < 0.75;
  dressFor(aspect);
  const fitW = (1.9 / Math.min(tanWide, tanHalf)) * (portrait ? 0.97 : 1.06) * zoom;
  const fitH = (1.75 * 1.02) / tanHalf;
  const dist = Math.max(3.2, fitW, fitH);
  const halfH = dist * tanHalf;
  let cy = Math.min(0.2 * halfH, Math.max(0.55 - 0.3 * halfH, -0.3));
  if (portrait) cy = Math.min(0.55, cy + 0.16 * halfH);
  flyTo(V3(0, cy + dist * 0.07, dist), V3(0, cy, 0), 1.5);
}

/* ---------- the setting: desk, upright board, backdrop ---------- */
const mats = {
  desk: new THREE.MeshStandardMaterial({ color: 0xddc29b, roughness: 0.82 }),
  deskEdge: new THREE.MeshStandardMaterial({ color: 0xbc9568, roughness: 0.8 }),
  board: new THREE.MeshStandardMaterial({ color: 0xe8d0a6, roughness: 0.85 }),
  boardEdge: new THREE.MeshStandardMaterial({ color: 0xbc9568, roughness: 0.8 }),
  batteryBody: new THREE.MeshStandardMaterial({ color: 0xa85a2c, roughness: 0.55 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc98a4a, roughness: 0.4, metalness: 0.5 }),
  wire: new THREE.MeshStandardMaterial({ color: 0xa8742f, roughness: 0.4, metalness: 0.5 }),
  bulbGlass: new THREE.MeshStandardMaterial({ color: 0xf2ead6, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.95 }),
  fanBlades: new THREE.MeshStandardMaterial({ color: 0xf6e8cd, roughness: 0.6 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x3a2018, roughness: 0.9 }),
};

/* procedural wood grain: a grayscale canvas of long grain strokes and a few
   knots. Grayscale so the three color modes retint it with the material
   color, like a stain (gate-2: real material, not flat plastic). */
function woodTexture(strokes = 46) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#cfc2ae'; g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < strokes; i++) {
    g.strokeStyle = '#8f7a5c';
    g.globalAlpha = 0.08 + rnd() * 0.12;
    g.lineWidth = 0.8 + rnd() * 2.2;
    const y = rnd() * 256, amp = 2 + rnd() * 7, ph = rnd() * 6.28;
    g.beginPath();
    for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x / 46 + ph) * amp);
    g.stroke();
  }
  for (let i = 0; i < 4; i++) {
    g.globalAlpha = 0.12;
    g.beginPath();
    g.ellipse(rnd() * 256, rnd() * 256, 4 + rnd() * 7, 2.5 + rnd() * 4, rnd() * 3, 0, 7);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// grain as both tint and relief, so it survives the dark mode's deep stains
// (gate Nov 21: dark mode lost the board's material texture)
const deskTex = woodTexture(52);
mats.desk.map = deskTex; mats.desk.bumpMap = deskTex; mats.desk.bumpScale = 0.025;
const boardTex = woodTexture(38);
mats.board.map = boardTex; mats.board.bumpMap = boardTex; mats.board.bumpScale = 0.02;

/* wall + floor backdrop: a painted wall with a baseboard, a wooden floor,
   desk legs, and wall dressing (shelf + framed chart) that fills the tall
   portrait frame (gate Nov 21: fill and ground the scene) */
mats.wall = new THREE.MeshStandardMaterial({ color: 0xe2d3b4, roughness: 0.95 });
mats.floor = new THREE.MeshStandardMaterial({ color: 0xc9a878, roughness: 0.85 });
mats.baseboard = new THREE.MeshStandardMaterial({ color: 0xbc9568, roughness: 0.8 });
function wallTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#d8cbb2'); grad.addColorStop(0.75, '#c4b294'); grad.addColorStop(1, '#b3a184');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  // faint plaster mottling
  let seed = 31;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) {
    g.globalAlpha = 0.04 + rnd() * 0.05;
    g.fillStyle = rnd() > 0.5 ? '#8f7f66' : '#efe6d2';
    g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 12 + rnd() * 30, 8 + rnd() * 20, rnd() * 3, 0, 7); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
mats.wall.map = wallTexture();
const floorTex = woodTexture(60);
floorTex.repeat.set(3, 2);
mats.floor.map = floorTex; mats.floor.bumpMap = floorTex; mats.floor.bumpScale = 0.02;

const setting = new THREE.Group();
{
  // desk: a thick slab the board stands on, reaching toward the viewer -
  // beveled edges and wood grain so it reads as timber (gate-2)
  const deskShape = new THREE.Shape();
  deskShape.moveTo(-4, -2.2); deskShape.lineTo(4, -2.2); deskShape.lineTo(4, 2.2); deskShape.lineTo(-4, 2.2); deskShape.closePath();
  const deskGeo = new THREE.ExtrudeGeometry(deskShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  deskGeo.rotateX(-Math.PI / 2);
  deskGeo.computeBoundingBox();
  deskGeo.translate(0, -0.78 - deskGeo.boundingBox.max.y, 0); // desk top at the shipped height
  const desk = new THREE.Mesh(deskGeo, mats.desk);
  desk.position.set(0, 0, 0.9);
  const deskEdge = new THREE.Mesh(new THREE.BoxGeometry(8, 0.06, 4.4), mats.deskEdge);
  deskEdge.position.set(0, -0.79, 0.9);
  setting.add(desk, deskEdge);

  // the upright board the circuit is mounted on, standing on the desk -
  // beveled edge, wood grain, same shipped centre (gate-2)
  const boardShape = new THREE.Shape();
  boardShape.moveTo(-1.65, -1.325); boardShape.lineTo(1.65, -1.325);
  boardShape.lineTo(1.65, 1.325); boardShape.lineTo(-1.65, 1.325); boardShape.closePath();
  const boardGeo = new THREE.ExtrudeGeometry(boardShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  boardGeo.center();
  const board = new THREE.Mesh(boardGeo, mats.board);
  board.position.set(0, 0.53, -0.02);
  const boardFootL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.34), mats.boardEdge);
  boardFootL.position.set(-1.25, -0.75, 0.02);
  const boardFootR = boardFootL.clone();
  boardFootR.position.x = 1.25;
  setting.add(board, boardFootL, boardFootR);

  // soft contact shadow under the board on the desk
  const contact = glowSprite(3.4, 'rgba(38,25,10,');
  contact.material.blending = THREE.NormalBlending;
  contact.material.opacity = 0.5;
  contact.position.set(0, -0.76, 0.7);
  contact.rotation.x = 0; // sprites face the camera; flat look comes from the gradient
  setting.add(contact);

  // the room: wall behind, baseboard, floor below, legs under the desk, and
  // wall dressing that fills the tall portrait frame (gate Nov 21)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(28, 13), mats.wall);
  wall.position.set(0, 2.6, -1.6);
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(28, 0.22, 0.08), mats.baseboard);
  baseboard.position.set(0, -1.12, -1.56);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -2.32, 3.4);
  setting.add(wall, baseboard, floor);
  for (const lx of [-2.5, 2.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.38, 0.34), mats.deskEdge);
    leg.position.set(lx, -1.63, 0.9);
    setting.add(leg);
  }
  // a wall shelf with jars and a spare cell, upper left (portrait fill)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 0.5), mats.deskEdge);
  shelf.position.set(-1.8, 2.42, -1.3);
  setting.add(shelf);
  const jarGlass = new THREE.MeshStandardMaterial({ color: 0xd8e2e2, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.6 });
  const jar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 12), jarGlass);
  jar1.position.set(-2.2, 2.63, -1.3);
  const jar1Lid = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 12), mats.brass);
  jar1Lid.position.set(-2.2, 2.82, -1.3);
  const jar2 = jar1.clone(); jar2.scale.setScalar(0.75); jar2.position.set(-1.75, 2.57, -1.3);
  const jar2Lid = jar1Lid.clone(); jar2Lid.scale.setScalar(0.75); jar2Lid.position.set(-1.75, 2.72, -1.3);
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 12), mats.batteryBody);
  spare.position.set(-1.28, 2.61, -1.3);
  const spareCap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), mats.brass);
  spareCap.position.set(-1.28, 2.78, -1.3);
  setting.add(jar1, jar1Lid, jar2, jar2Lid, spare, spareCap);
  // a framed chart of a round path, upper right (portrait fill)
  const chartFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 0.06), mats.dark);
  chartFrame.position.set(1.7, 2.85, -1.55);
  const chartPaperTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 196;
    const g = c.getContext('2d');
    g.fillStyle = '#efe6d0'; g.fillRect(0, 0, 256, 196);
    g.strokeStyle = '#6a5334'; g.lineWidth = 5;
    g.strokeRect(34, 28, 188, 132);
    g.strokeStyle = '#a8742f'; g.lineWidth = 4;
    g.beginPath(); g.arc(128, 94, 52, 0, 7); g.stroke();
    g.fillStyle = '#a85a2c';
    g.fillRect(70, 84, 16, 20);
    g.beginPath(); g.arc(170, 70, 10, 0, 7); g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const chartPaper = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.0),
    new THREE.MeshStandardMaterial({ map: chartPaperTex, roughness: 0.9 }));
  chartPaper.position.set(1.7, 2.85, -1.51);
  setting.add(chartFrame, chartPaper);
  // the upper set is portrait dressing: it renders only in tall portrait
  // frames, never as a cropped bar along a desktop viewport top (gate g5)
  portraitSet = [shelf, jar1, jar1Lid, jar2, jar2Lid, spare, spareCap, chartFrame, chartPaper];
  for (const o of portraitSet) o.userData.noShadow = true;
  // the desktop set: a smaller chart and shelf fully inside the 1440 frame,
  // right and left of the board (gate Nov 21: nothing half-clipped at 1440)
  const chart2 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.8, 0.05), mats.dark);
  chart2.position.set(3.15, 1.16, -1.55);
  const chart2Paper = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68),
    new THREE.MeshStandardMaterial({ map: chartPaperTex, roughness: 0.9 }));
  chart2Paper.position.set(3.15, 1.16, -1.51);
  const shelf2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.42), mats.deskEdge);
  shelf2.position.set(-3.1, 1.0, -1.3);
  const jar3 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 12), jarGlass);
  jar3.position.set(-3.37, 1.16, -1.3);
  const jar3Lid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), mats.brass);
  jar3Lid.position.set(-3.37, 1.31, -1.3);
  const spare2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 12), mats.batteryBody);
  spare2.position.set(-2.93, 1.15, -1.3);
  const spare2Cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), mats.brass);
  spare2Cap.position.set(-2.93, 1.28, -1.3);
  setting.add(chart2, chart2Paper, shelf2, jar3, jar3Lid, spare2, spare2Cap);
  desktopSet = [chart2, chart2Paper, shelf2, jar3, jar3Lid, spare2, spare2Cap];

  // a window light patch on the desk: one soft warm quadrilateral with two
  // mullion bars, unlit and shadowless, cool moonlight in dark mode (gate g5)
  patchMat = new THREE.MeshBasicMaterial({ color: 0xffe9bd, transparent: true, opacity: 0.2, depthWrite: false });
  patchBarMat = new THREE.MeshBasicMaterial({ color: 0xffe9bd, transparent: true, opacity: 0.12, depthWrite: false });
  const windowPatch = new THREE.Group();
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1), patchMat);
  patch.rotation.x = -Math.PI / 2;
  patch.renderOrder = 1;
  windowPatch.add(patch);
  for (const off of [-0.3, 0.3]) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1.1), patchBarMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(off, 0.004, 0);
    bar.renderOrder = 2;
    windowPatch.add(bar);
  }
  windowPatch.position.set(-1.5, -0.752, 1.6);
  windowPatch.rotation.y = 0.28;
  windowPatch.traverse((o) => { o.userData.noShadow = true; });
  setting.add(windowPatch);

  setting.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noShadow; o.receiveShadow = true; } });
  contact.castShadow = contact.receiveShadow = false;
}
scene.add(setting);

/* ambient motes: dust in the light, named so modes can retint them */
{
  const pos = new Float32Array(240 * 3);
  for (let i = 0; i < 240; i++) {
    pos.set([(Math.random() - 0.5) * 14, Math.random() * 7 - 1, (Math.random() - 0.5) * 8], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xa59580, size: 0.03, sizeAttenuation: true, transparent: true, opacity: 0.4,
  }));
  motes.name = 'motes';
  scene.add(motes);
}

/* ---------- the circuit on the board (shipped layout) ---------- */
const TOP = 0.85, BOT = -0.55, LEFT = -1, RIGHT = 1;

function wireSeg(x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 8), mats.wire);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.05);
  m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  m.castShadow = true;
  return m;
}

function makeBulb() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mats.bulbGlass.clone());
  glass.position.y = 0.13;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.09, 10), mats.brass);
  const glow = glowSprite(0.9, 'rgba(255,200,90,');
  glow.material.opacity = 0;
  glow.position.y = 0.13;
  g.add(glass, base, glow);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { glass, glow };
  return g;
}

/* flow beads: the push made visible, running the closed loop */
const BEAD = new THREE.Color(0xffb36a);
class FlowBeads {
  constructor(curve, n = 30, size = 0.04) {
    this.curve = curve;
    this.group = new THREE.Group();
    this.parts = [];
    for (let i = 0; i < n; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(size, 10, 8),
        new THREE.MeshStandardMaterial({ color: BEAD.clone(), roughness: 0.4, emissive: 0x3a2008 }),
      );
      b.userData.t = i / n + Math.random() * 0.012;
      b.userData.v = 0;
      this.group.add(b);
      this.parts.push(b);
    }
    // place every bead on the path immediately: a load-time freeze must find
    // them distributed along the rails, never piled at the origin (gate Nov 21)
    for (const b of this.parts) b.position.copy(this.curve.getPointAt(b.userData.t));
  }
  update(dt, speed = 0) {
    if (this.frozen) return; // reduced motion: a freeze, not a crawl (gate Nov 21)
    for (const b of this.parts) {
      b.userData.v *= Math.pow(0.25, dt);
      b.userData.t = (b.userData.t + (speed + b.userData.v) * dt + 1) % 1;
      b.position.copy(this.curve.getPointAt(b.userData.t));
    }
  }
}

function buildCircuit() {
  const root = new THREE.Group();
  const w = {};
  // rail corner radius: wires end short of the corners and rounded corner
  // caps bridge them, exactly where the beads round the bend (gate-2)
  const RC = 0.14;
  w.LA = wireSeg(LEFT, BOT + RC, LEFT, -0.12);
  w.LB = wireSeg(LEFT, 0.22, LEFT, TOP - RC);
  w.T1 = wireSeg(LEFT + RC, TOP, -0.43, TOP);
  w.T2full = wireSeg(-0.17, TOP, RIGHT - RC, TOP);
  w.T2a = wireSeg(-0.17, TOP, 0.37, TOP);
  w.T2b = wireSeg(0.63, TOP, RIGHT - RC, TOP);
  w.R = wireSeg(RIGHT, TOP - RC, RIGHT, BOT + RC);
  w.BM1 = wireSeg(RIGHT - RC, BOT, 0.62, BOT);
  w.SWplain = wireSeg(0.62, BOT, 0.28, BOT);
  w.BM2 = wireSeg(0.28, BOT, -0.25, BOT);
  w.GAP = wireSeg(-0.25, BOT, -0.5, BOT);
  w.BM3 = wireSeg(-0.5, BOT, LEFT + RC, BOT);
  w.FAN = wireSeg(0.85, TOP, 0.85, TOP + 0.5);
  for (const k of Object.keys(w)) { w[k].visible = false; root.add(w[k]); }

  // invisible padded hit region for the wire-snip beat: the thin wire cylinders
  // fail the 44px touch floor, so taps land on this box instead (gate Nov 22).
  // Covers the snippable run (BM2 + GAP + BM3); the visible wire is unchanged.
  const snipHit = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 0.4), new THREE.MeshBasicMaterial({ visible: false }));
  snipHit.position.set(-0.29, BOT + 0.06, 0.08);
  root.add(snipHit);

  // corner caps: the rail visibly rounds each bend, on the same quadratic the
  // bead path follows, so the beads ride the rails through the corners
  const railCap = (p0, c, p1) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, c, p1), 12, 0.028, 8, false), mats.wire);
    m.castShadow = true;
    return m;
  };
  w.capLT = railCap(V3(LEFT, TOP - RC, 0.05), V3(LEFT, TOP, 0.05), V3(LEFT + RC, TOP, 0.05));
  w.capRT = railCap(V3(RIGHT - RC, TOP, 0.05), V3(RIGHT, TOP, 0.05), V3(RIGHT, TOP - RC, 0.05));
  w.capRB = railCap(V3(RIGHT, BOT + RC, 0.05), V3(RIGHT, BOT, 0.05), V3(RIGHT - RC, BOT, 0.05));
  w.capLB = railCap(V3(LEFT + RC, BOT, 0.05), V3(LEFT, BOT, 0.05), V3(LEFT, BOT + RC, 0.05));
  for (const k of ['capLT', 'capRT', 'capRB', 'capLB']) { w[k].visible = false; root.add(w[k]); }

  // battery: a real cell (gate-2) - can body, kraft label band, brass terminal
  // caps with a positive nub, a stamped '+', and the glow the taps wake.
  // The body keeps the dark contrast against the light board.
  const battery = new THREE.Group();
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 20), mats.batteryBody);
  const bBand = new THREE.Mesh(new THREE.CylinderGeometry(0.103, 0.103, 0.12, 20),
    new THREE.MeshStandardMaterial({ color: 0xd8b98a, roughness: 0.72 }));
  const bCapT = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.092, 0.035, 16), mats.brass);
  bCapT.position.y = 0.157;
  const bNub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.028, 12), mats.brass);
  bNub.position.y = 0.186;
  const bCapB = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20),
    new THREE.MeshStandardMaterial({ color: 0x6e5433, roughness: 0.45, metalness: 0.5 }));
  bCapB.position.y = -0.15;
  const plusV = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.008), mats.brass);
  plusV.position.set(0, 0, 0.105);
  const plusH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.008), mats.brass);
  plusH.position.set(0, 0, 0.105);
  const bGlow = glowSprite(0.7);
  bGlow.material.opacity = 0;
  battery.add(bBody, bBand, bCapT, bNub, bCapB, plusV, plusH, bGlow);
  battery.position.set(LEFT, 0.05, 0.09);
  battery.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.add(battery);

  const bulb1 = makeBulb();
  bulb1.position.set(-0.3, TOP, 0.09);
  root.add(bulb1);
  const bulb2 = makeBulb();
  bulb2.position.set(0.5, TOP + 0.5, 0.09);
  root.add(bulb2);

  // switch (gate-2, enlarged Nov 21): a knife switch that reads at phone
  // size - a bolted insulator plate, two brass contact posts, jaw clips at
  // the receiving post, a pivot pin with a dark cap, a long lever arm and a
  // fat insulating handle barrel
  const sw = new THREE.Group();
  const swBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 }));
  swBase.position.set(0.45, BOT, 0.04);
  for (const [bxm, bym] of [[0.16, -0.06], [0.16, 0.06], [0.74, -0.06], [0.74, 0.06]]) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.07, 8), mats.brass);
    bolt.rotation.x = Math.PI / 2; bolt.position.set(bxm, BOT + bym, 0.055);
    sw.add(bolt);
  }
  const postGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.11, 12);
  const postA = new THREE.Mesh(postGeo, mats.brass);
  postA.rotation.x = Math.PI / 2; postA.position.set(0.28, BOT, 0.11);
  const postB = postA.clone(); postB.position.set(0.62, BOT, 0.11);
  // jaw clips at the receiving post: the lever visibly seats between them
  const jawGeo = new THREE.BoxGeometry(0.1, 0.06, 0.02);
  const jaw1 = new THREE.Mesh(jawGeo, mats.brass);
  jaw1.position.set(0.62, BOT, 0.17); jaw1.rotation.y = 0.4;
  const jaw2 = jaw1.clone(); jaw2.rotation.y = -0.4;
  // the pivot pin the arm turns on, with a dark cap on its face
  const swPin = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.5, metalness: 0.4 }));
  swPin.rotation.x = Math.PI / 2; swPin.position.set(0.28, BOT, 0.17);
  const swArm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.045), mats.wire);
  swArm.geometry = swArm.geometry.clone();
  swArm.geometry.translate(0.22, 0, 0);
  swArm.position.set(0.28, BOT, 0.17);
  // the insulating handle barrel at the arm's free end (rides the arm)
  const swKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0x6e4326, roughness: 0.6 }));
  swKnob.rotation.x = Math.PI / 2;
  swKnob.position.set(0.41, 0, 0.05);
  swArm.add(swKnob);
  const swHit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 0.4), new THREE.MeshBasicMaterial({ visible: false }));
  swHit.position.set(0.45, BOT + 0.18, 0.1);
  sw.add(swBase, postA, postB, jaw1, jaw2, swPin, swArm, swHit);
  sw.visible = false;
  root.add(sw);

  // fan (gate-2): a motor can behind, a housing ring on struts, a hub cap, and
  // three shaped paddle blades (wider at the tip, pitched to catch the push)
  const fan = new THREE.Group();
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.55, metalness: 0.3 }));
  motor.rotation.x = Math.PI / 2; motor.position.z = -0.06;
  fan.add(motor);
  const fanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 10), mats.brass);
  fanBase.rotation.x = Math.PI / 2;
  fan.add(fanBase);
  const housing = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.018, 8, 44), mats.wire);
  housing.position.z = 0.02;
  fan.add(housing);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + Math.PI / 6;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), mats.wire);
    strut.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.02);
    strut.rotation.z = a - Math.PI / 2;
    fan.add(strut);
  }
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.028, 0.05);
  bladeShape.lineTo(-0.062, 0.28);
  bladeShape.quadraticCurveTo(-0.062, 0.33, 0, 0.33);
  bladeShape.quadraticCurveTo(0.062, 0.33, 0.062, 0.28);
  bladeShape.lineTo(0.028, 0.05);
  bladeShape.quadraticCurveTo(0, 0.04, -0.028, 0.05);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.024, bevelEnabled: false });
  bladeGeo.translate(0, 0, -0.012);
  const blades = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, mats.fanBlades);
    blade.rotation.y = 0.5; // pitched to catch the push
    const armG = new THREE.Group();
    armG.rotation.z = i * Math.PI * 2 / 3;
    armG.add(blade);
    blades.add(armG);
  }
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mats.brass);
  hub.position.z = 0.03;
  fan.add(blades, hub);
  fan.position.set(0.85, 1.5, 0.1);
  fan.userData = { blades, spin: 0 };
  fan.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.add(fan);

  // the closed loop the beads run: the exact rails - straight segments plus
  // the same quadratic bends the corner caps draw - so the beads ride the
  // rails through the rounded corners instead of drifting beside them (gate-2)
  const curve = new THREE.CurvePath();
  curve.add(new THREE.LineCurve3(V3(LEFT, 0.05, 0.08), V3(LEFT, TOP - RC, 0.08)));
  curve.add(new THREE.QuadraticBezierCurve3(V3(LEFT, TOP - RC, 0.08), V3(LEFT, TOP, 0.08), V3(LEFT + RC, TOP, 0.08)));
  curve.add(new THREE.LineCurve3(V3(LEFT + RC, TOP, 0.08), V3(RIGHT - RC, TOP, 0.08)));
  curve.add(new THREE.QuadraticBezierCurve3(V3(RIGHT - RC, TOP, 0.08), V3(RIGHT, TOP, 0.08), V3(RIGHT, TOP - RC, 0.08)));
  curve.add(new THREE.LineCurve3(V3(RIGHT, TOP - RC, 0.08), V3(RIGHT, BOT + RC, 0.08)));
  curve.add(new THREE.QuadraticBezierCurve3(V3(RIGHT, BOT + RC, 0.08), V3(RIGHT, BOT, 0.08), V3(RIGHT - RC, BOT, 0.08)));
  curve.add(new THREE.LineCurve3(V3(RIGHT - RC, BOT, 0.08), V3(LEFT + RC, BOT, 0.08)));
  curve.add(new THREE.QuadraticBezierCurve3(V3(LEFT + RC, BOT, 0.08), V3(LEFT, BOT, 0.08), V3(LEFT, BOT + RC, 0.08)));
  curve.add(new THREE.LineCurve3(V3(LEFT, BOT + RC, 0.08), V3(LEFT, 0.05, 0.08)));
  const flow = new FlowBeads(curve, 30, 0.04);
  flow.group.visible = false;
  root.add(flow.group);

  // padded invisible hit regions for every tappable model: the battery, lamps
  // and fan are smaller than the 44px touch floor at 320px, so taps land on
  // these boxes (children of each model group, so layout moves carry them).
  const hitBox = (w, h, d) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  const battHit = hitBox(0.55, 0.6, 0.4); battHit.position.set(0, 0.12, 0); battery.add(battHit);
  const bulbHit1 = hitBox(0.5, 0.5, 0.4); bulbHit1.position.set(0, 0.06, 0); bulb1.add(bulbHit1);
  const bulbHit2 = hitBox(0.5, 0.5, 0.4); bulbHit2.position.set(0, 0.06, 0); bulb2.add(bulbHit2);
  const fanHit = hitBox(0.6, 0.6, 0.4); fan.add(fanHit);

  root.visible = false;
  scene.add(root);
  return {
    root, wires: w, battery, bGlow, bulb1, bulb2, sw, swArm, swHit, snipHit, battHit, bulbHit1, bulbHit2, fanHit, fan, flow, curve,
    state: { I: 0 },
  };
}

/* current model: I eases toward 1 when the loop is closed; two lamps halve it */
function runCurrent(ckt, { closed, bulbs = 1, dt = 0 }) {
  const target = closed ? 1 : 0;
  ckt.state.I += (target - ckt.state.I) * Math.min(1, dt * 8);
  const I = ckt.state.I;
  const share = bulbs === 2 ? 0.5 : 1;
  for (const [bulb, on] of [[ckt.bulb1, true], [ckt.bulb2, bulbs === 2]]) {
    const level = on ? I * share : 0;
    bulb.userData.glow.material.opacity = level * 0.85;
    const glass = bulb.userData.glass.material;
    glass.emissive = glass.emissive || new THREE.Color();
    glass.emissive.setHex(0xffc06a);
    glass.emissiveIntensity = level * 1.1;
  }
  return I;
}

const ckt = buildCircuit();
ckt.flow.frozen = nofx;

/* ---------- scene layout per beat (shipped truth table) ---------- */
function layout({
  wireA = false, loop = false, gap = false, sw = false, swClosed = true,
  bulb2 = false, bulb2Parked = false, fan = false, fanParked = false, flowOn = false,
} = {}) {
  const w = ckt.wires;
  w.LB.visible = w.T1.visible = wireA || loop;
  w.LA.visible = w.R.visible = w.BM1.visible = w.BM2.visible = w.BM3.visible = loop;
  w.GAP.visible = loop && !gap;
  w.SWplain.visible = loop && !sw;
  w.T2full.visible = loop && !bulb2;
  w.T2a.visible = w.T2b.visible = loop && bulb2;
  w.FAN.visible = fan;
  w.capLT.visible = w.LB.visible && w.T1.visible;
  w.capRT.visible = (w.T2full.visible || w.T2b.visible) && w.R.visible;
  w.capRB.visible = w.R.visible && w.BM1.visible;
  w.capLB.visible = w.LA.visible && w.BM3.visible;
  ckt.sw.visible = sw;
  ckt.swArm.rotation.z = swClosed ? 0 : -0.6;
  ckt.bulb2.visible = bulb2 || bulb2Parked;
  ckt.bulb2.position.set(0.5, bulb2 ? TOP : TOP + 0.5, 0.09);
  ckt.fan.visible = fan || fanParked;
  ckt.fan.position.set(0.85, fan ? 1.35 : 1.5, 0.1);
  ckt.flow.group.visible = flowOn;
  ckt.state.I = 0;
}

const isClosed = () => {
  const w = ckt.wires;
  return w.LB.visible && w.LA.visible && w.GAP.visible &&
    (w.SWplain.visible || (ckt.sw.visible && ckt.swArm.rotation.z > -0.1));
};

/* ---------- beat chrome: callout, hint, dots, Next ---------- */
const calloutEl = document.getElementById('callout');
const hintEl = document.getElementById('hint');
const dotsEl = document.getElementById('dots');
const btnNext = document.getElementById('btnNext');
const nextLabel = document.getElementById('nextLabel');
const btnBack = document.getElementById('btnBack');
const rawBeat = Number.parseInt(params.get('beat') || params.get('step') || '0', 10);
const journey = createJourney(firstMomentForBeat(rawBeat));
let pulse = 0, presentedZoom = null;
const currentMoment = () => moments[journey.index];

function paintChrome(animate = false) {
  const m = currentMoment();
  document.body.dataset.moment = String(journey.index);
  document.body.dataset.lessonBeat = String(m.beat);
  document.body.dataset.lessonPhase = m.phase;
  calloutEl.getAnimations().forEach(a => a.cancel());
  calloutEl.textContent = nofx && m.reducedText ? m.reducedText : (m.text || m.why);
  calloutEl.classList.add('show');
  if (animate && !nofx) calloutEl.animate([
    {opacity:.3, transform:'translateY(3px)'},
    {opacity:1, transform:'translateY(0)'},
  ], {duration:220,easing:'cubic-bezier(.2,.7,.2,1)'});
  hintEl.textContent = '';
  nextLabel.textContent = m.action;
  btnBack.classList.toggle('not-ready', !journey.canBack);
  btnBack.inert = !journey.canBack;
  btnBack.setAttribute('aria-hidden', String(!journey.canBack));
  btnBack.setAttribute('aria-label','Back to the previous moment');
  dotsEl.replaceChildren(...Array.from({length:7},(_,i)=>{
    const dot=document.createElement('i');
    dot.className=i<m.beat?'done':i===m.beat?'now':'';
    return dot;
  }));
  renderer.domElement.style.cursor = m.target ? 'pointer' : 'default';
}
function snapshotScene() {
  return {
    I:ckt.state.I, pulse, glow:ckt.bGlow.material.opacity,
    spin:ckt.fan.userData.spin, angle:ckt.fan.userData.blades.rotation.z,
    beads:ckt.flow.parts.map(b=>({t:b.userData.t,v:b.userData.v})),
  };
}
function present(snapshot) {
  const m=currentMoment();
  const previousClosed=!!isClosed(),previousI=ckt.state.I;
  layout(m.scene);
  if(previousClosed===!!isClosed())ckt.state.I=previousI;
  pulse=m.pulse?1:0;
  ckt.fan.userData.spin=0;
  ckt.fan.userData.blades.rotation.z=0;
  ckt.bGlow.material.opacity=0;
  if(snapshot){
    ckt.state.I=snapshot.I; pulse=snapshot.pulse;
    ckt.bGlow.material.opacity=snapshot.glow;
    ckt.fan.userData.spin=snapshot.spin;
    ckt.fan.userData.blades.rotation.z=snapshot.angle;
    ckt.flow.parts.forEach((b,i)=>{
      Object.assign(b.userData,snapshot.beads[i]);
      b.position.copy(ckt.curve.getPointAt(b.userData.t));
    });
  }
  if(nofx){
    ckt.state.I=isClosed()?1:0;
    ckt.fan.userData.spin=0;
    ckt.flow.parts.forEach(b=>{b.userData.v=0;});
  }
  const zoom=m.zoom||1;
  if(presentedZoom!==zoom){fitCamera(zoom);presentedZoom=zoom;}
  paintChrome(true);
}
function advance() {
  const change=journey.advance(snapshotScene());
  if(change.restarted){
    ckt.flow.parts.forEach((b,i)=>{
      b.userData.t=i/ckt.flow.parts.length; b.userData.v=0;
      b.position.copy(ckt.curve.getPointAt(b.userData.t));
    });
  }
  present();
}
function back() {
  const previous=journey.back();
  if(!previous)return;
  present(previous.snapshot);
}
function replay() {
  journey.restart();present();
}
btnNext.addEventListener('click',e=>{if(e.detail<=1)advance();});
btnBack.addEventListener('click',back);
for(const button of [btnNext,btnBack])button.addEventListener('keydown',e=>{
  if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
});
// Arrow-key journey (standing rule): ArrowRight = Next, ArrowLeft = Back. Keys mirror
// the buttons, so they no-op wherever a button is unavailable. Repeats and modifiers
// are ignored; inert in editable controls and while any sheet is open.
window.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  const t=e.target;
  if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.tagName==='BUTTON'||t.isContentEditable))return;
  if(document.querySelector('dialog[open], .sheet-open'))return;
  if(e.key==='ArrowRight'){
    if(!btnNext.classList.contains('not-ready')){e.preventDefault();advance();}
  }else if(journey.canBack){e.preventDefault();back();}
});

// Scene taps are optional equivalents, never a hidden prerequisite.
function activeTarget() {
  return ({battery:ckt.battHit,return:ckt.bulbHit1,snip:ckt.snipHit,
    switch:ckt.swHit,lamp2:ckt.bulbHit2,fan:ckt.fanHit})[currentMoment().target]||null;
}
function screenBox(object, minimum=0) {
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(object);
  const points=[];
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(projectToScreen(V3(x,y,z)));
  let left=Math.min(...points.map(p=>p.x)),right=Math.max(...points.map(p=>p.x));
  let top=Math.min(...points.map(p=>p.y)),bottom=Math.max(...points.map(p=>p.y));
  const cx=(left+right)/2,cy=(top+bottom)/2;
  const w=Math.max(minimum,right-left),h=Math.max(minimum,bottom-top);
  left=cx-w/2;top=cy-h/2;
  return {x:left,y:top,width:w,height:h,right:left+w,bottom:top+h};
}
// Keep the accepted padded meshes as the real raycast targets. Refit their
// invisible padding to the current camera, rather than a fixed world size.
function padActiveTarget() {
  const target=activeTarget();if(!target)return;
  target.scale.set(1,1,1);
  const r=screenBox(target);
  target.scale.set(Math.max(1,48/r.width),Math.max(1,48/r.height),1);
  target.updateWorldMatrix(true,false);
}
function targetSquareHits() {
  const target=activeTarget();if(!target)return null;
  const r=screenBox(target),cx=r.x+r.width/2,cy=r.y+r.height/2;
  return [-22,0,22].every(dx=>[-22,0,22].every(dy=>hitObject({clientX:cx+dx,clientY:cy+dy},target)));
}
function criticalBounds() {
  const box=new THREE.Box3();
  scene.updateMatrixWorld(true);
  ckt.root.traverseVisible(o=>{
    if(o.isMesh&&o.material.visible!==false){
      o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    }
  });
  const pts=[];
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])pts.push(projectToScreen(V3(x,y,z)));
  return {left:Math.min(...pts.map(p=>p.x)),right:Math.max(...pts.map(p=>p.x)),top:Math.min(...pts.map(p=>p.y)),bottom:Math.max(...pts.map(p=>p.y))};
}
function wirePointer(canvas) {
  let down=null;
  canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};});
  canvas.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>8){down=null;return;}
    down=null;
    const target=activeTarget(); if(!target)return;
    if(hitObject(e,target))advance();
  });
  canvas.addEventListener('pointercancel',()=>{down=null;});
}
function updateCircuit(dt) {
  const m=currentMoment();
  const I=runCurrent(ckt,{closed:isClosed(),bulbs:m.scene.bulb2?2:1,dt});
  ckt.flow.update(dt,I*(nofx?0:.22));
  ckt.bGlow.material.opacity=pulse*(nofx?.3:.5);
  if(!nofx)pulse=Math.max(0,pulse-dt/.9);
  if(m.scene.fan){
    if(nofx)ckt.fan.userData.spin=0;
    else{
      ckt.fan.userData.spin+=(I*7-ckt.fan.userData.spin)*Math.min(1,dt*3);
      ckt.fan.userData.blades.rotation.z+=ckt.fan.userData.spin*dt;
    }
  }
}

// Theme and material slots below are inherited from the gated baseline.
const MODE_SCENE = {
  light: {
    desk: '#ddc29b', deskEdge: '#bc9568', board: '#e8d0a6', boardEdge: '#bc9568',
    batteryBody: '#a85a2c', wire: '#a8742f', bulbGlass: '#f2ead6', fanBlades: '#f6e8cd',
    motes: '#a59580', fog: '#edd9b6', wall: '#e2d3b4', floor: '#c9a878', baseboard: '#bc9568',
  },
  dark: {
    desk: '#405b6b', deskEdge: '#2b4557', board: '#2b4557', boardEdge: '#22394a',
    batteryBody: '#b99b69', wire: '#d9a35f', bulbGlass: '#e8dcc6', fanBlades: '#f4e5bf',
    motes: '#d6e7ef', fog: '#102235', wall: '#33506a', floor: '#2b4557', baseboard: '#22394a',
  },
  kids: {
    desk: '#e6bc8d', deskEdge: '#bd7756', board: '#f3ddba', boardEdge: '#bd7756',
    batteryBody: '#e8735a', wire: '#bd7756', bulbGlass: '#fff2cf', fanBlades: '#368c8b',
    motes: '#a59580', fog: '#f3e6d0', wall: '#f0dfc0', floor: '#dab98c', baseboard: '#bd7756',
  },
};

function applyColorMode(mode, save = false) {
  const design = DS.modes[mode];
  const slots = MODE_SCENE[mode];
  const rig = design.lighting;

  for (const [k, v] of Object.entries(design.tokens)) {
    document.documentElement.style.setProperty(k, v);
  }
  document.documentElement.dataset.theme = mode;

  mats.desk.color.set(slots.desk);
  mats.deskEdge.color.set(slots.deskEdge);
  mats.board.color.set(slots.board);
  mats.boardEdge.color.set(slots.boardEdge);
  mats.batteryBody.color.set(slots.batteryBody);
  mats.wire.color.set(slots.wire);
  mats.bulbGlass.color.set(slots.bulbGlass);
  for (const bulb of [ckt.bulb1, ckt.bulb2]) bulb.userData.glass.material.color.set(slots.bulbGlass);
  mats.fanBlades.color.set(slots.fanBlades);
  mats.wall.color.set(slots.wall);
  mats.floor.color.set(slots.floor);
  mats.baseboard.color.set(slots.baseboard);

  hemi.color.set(rig.sky);
  hemi.groundColor.set(rig.ground);
  hemi.intensity = rig.hemisphere;
  key.color.set(rig.key); key.intensity = rig.keyPower;
  fill.color.set(rig.fill); fill.intensity = rig.fillPower;
  scene.fog.color.set(slots.fog);
  const motes = scene.getObjectByName('motes');
  if (motes) motes.material.color.set(slots.motes);
  if (patchMat) {
    const dark = mode === 'dark';
    patchMat.color.set(dark ? '#a8c4e8' : '#ffe9bd');
    patchMat.opacity = dark ? 0.12 : 0.2;
    patchBarMat.color.set(dark ? '#a8c4e8' : '#ffe9bd');
    patchBarMat.opacity = dark ? 0.07 : 0.12;
  }

  const names = { light: 'Light', dark: 'Dark', kids: 'Kids' };
  const next = { light: 'Dark', dark: 'Light', kids: 'Light' };
  const btn = document.getElementById('btnTheme');
  if (btn) {
    btn.setAttribute('aria-label', 'Color mode: ' + names[mode] + '. Switch to ' + next[mode]);
    btn.querySelector('.theme-icon').textContent = mode === 'dark' ? '\u263e' : '\u2600';
    document.getElementById('themeLabel').textContent = names[mode];
  }

  if (save) {
    const notice = document.getElementById('modeNotice');
    notice.textContent = names[mode] + ' mode';
    notice.classList.add('show');
    clearTimeout(window.modeNoticeTimer);
    window.modeNoticeTimer = setTimeout(() => notice.classList.remove('show'), DS.spacing.noticeMs);
    try { localStorage.setItem(DS.storageKey, mode); } catch {}
  }
}
/* kid-friendly light rule: light by default plus a saved Dark toggle.
   The saved choice wins on boot; no device listener (following the phone
   would break the light default). Presentation only, no journey reset. */
document.getElementById('btnTheme').addEventListener('click', () => {
  const mode = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyColorMode(mode, true);
});
let bootMode = DS.defaultMode;
try { bootMode = localStorage.getItem(DS.storageKey) || DS.defaultMode; } catch {}
if (!DS.modes[bootMode]) bootMode = DS.defaultMode;
applyColorMode(bootMode);

/* ---------- boot, loop, resize ---------- */
wirePointer(renderer.domElement);
ckt.root.visible=true;
let lastT=performance.now(),previousMotion=nofx;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.max(0,Math.min(.05,(now-lastT)/1000));lastT=now;
  if(previousMotion!==nofx){
    previousMotion=nofx;
    if(nofx&&camT<1&&camTo){camera.position.copy(camTo.p);lookTarget.copy(camTo.t);camT=1;camFrom=null;}
    paintChrome();
  }
  tickCamera(dt);padActiveTarget();updateCircuit(dt);renderer.render(scene,camera);
}
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  camStarted=false;fitCamera(currentMoment().zoom||1);
});
present();requestAnimationFrame(frame);
window.__ckt={
  get step(){return currentMoment().beat;},
  get moment(){return journey.index;},
  get phase(){return currentMoment().phase;},
  nextDisabled(){return btnNext.classList.contains('not-ready');},
  project:(x,y,z)=>projectToScreen(V3(x,y,z)),
  reset:replay,circuit:ckt,
  evidence(){
    const target=activeTarget();
    return {moment:journey.index,beat:currentMoment().beat,phase:currentMoment().phase,
      closed:!!isClosed(),bulbs:currentMoment().scene.bulb2?2:1,
      fan:!!currentMoment().scene.fan,history:journey.depth,reduced:nofx,
      target:target?screenBox(target):null,targetSquareHits:targetSquareHits(),art:criticalBounds(),
      I:ckt.state.I,cameraSettled:camT>=1,
      lamp1:ckt.bulb1.userData.glow.material.opacity,
      lamp2:ckt.bulb2.userData.glow.material.opacity};
  },
};
