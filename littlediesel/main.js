import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { STEPS, createJourney, reduce } from "./learning.js";

/* ---------------- palette: warm workshop, drawn in ink ---------------- */
const LIGHT = {
  paper: "#FAF1DF", ground: "#E8D3AE", ink: "#33241C",
  clay: "#D2603F", clayDark: "#B04A31", brass: "#CE8F45", brassDark: "#9C6526",
  steel: "#9E9484", steelLight: "#DCD3C2", gold: "#E7B24A", teal: "#487D88",
  inlet: "#3F9C6B", exhaust: "#8468A6", fuel: "#E8863C", copper: "#B5713A",
  wood: "#C79A67", woodDark: "#A87B4C", air: "#8FC3E0", smoke: "#B0A091", heat: "#FF8A3D",
};
const DARK = {
  paper: "#211E1B", ground: "#2E2A26", ink: "#F6EADA",
  clay: "#E4795A", clayDark: "#C25C41", brass: "#DBA25B", brassDark: "#B07C3C",
  steel: "#B0A693", steelLight: "#E6DDCC", gold: "#F0C264", teal: "#6FA6B0",
  inlet: "#5CB884", exhaust: "#A08AC2", fuel: "#F29A50", copper: "#C98450",
  wood: "#8A6A47", woodDark: "#6F5236", air: "#9BCDE8", smoke: "#8E8175", heat: "#FF9A52",
};
let PAL = { ...LIGHT };
const dark = () => document.documentElement.dataset.theme === "dark";

const canvas = document.getElementById("engine");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
scene.background = new THREE.Color(PAL.paper);
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120);

/* ---------------- lights: one warm key, cool fill, warm rim ---------------- */
const hemi = new THREE.HemisphereLight(0xFFF6E8, 0xD9B98C, 0.85);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xFFF0D2, 2.35);
key.position.set(4.5, 8.5, 6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -4; key.shadow.camera.right = 4;
key.shadow.camera.top = 5; key.shadow.camera.bottom = -2;
key.shadow.camera.near = 1; key.shadow.camera.far = 24;
key.shadow.bias = -0.0012; key.shadow.radius = 3.2;
scene.add(key);
const fill = new THREE.DirectionalLight(0xD6E8F6, 0.75);
fill.position.set(-6, 3.5, 3.5);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xFFD9A8, 1.1);
rim.position.set(-3.5, 5.5, -6);
scene.add(rim);

/* ---------------- helpers ---------------- */
const M = (color, o = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.62, metalness: o.metal ?? 0.05, ...o });
function ink(mesh, t = 1.05) {
  const hull = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide }));
  hull.scale.setScalar(t);
  hull.raycast = () => {};
  hull.userData.hull = true;
  mesh.add(hull);
  return hull;
}
function rb(w, h, d, r, mat) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rB, h, seg, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rB, h, seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function lathe(pts, seg, mat) {
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------------- the bench: one slab, warm wood ---------------- */
const bench = new THREE.Group();
scene.add(bench);
const slab = rb(3.7, 0.24, 2.5, 0.12, M(PAL.wood, { rough: 0.86 }));
slab.position.y = -0.12;
bench.add(slab);
const slabTop = rb(3.6, 0.05, 2.4, 0.1, M("#D8AD79", { rough: 0.9 }));
slabTop.position.y = 0.0;
bench.add(slabTop);
/* wood grain: a few quiet ink lines drawn on the top face */
for (let i = 0; i < 7; i++) {
  const g = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 26 }, (_, k) => {
      const x = -1.7 + (k / 25) * 3.4;
      return V(x, 0.028, -1.0 + i * 0.34 + Math.sin(k * 0.6 + i) * 0.03);
    }),
  );
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: PAL.woodDark, transparent: true, opacity: 0.35 }));
  bench.add(l);
}
/* soft pool of shadow under the bench */
const poolTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const rg = g.createRadialGradient(128, 128, 10, 128, 128, 126);
  rg.addColorStop(0, "rgba(120,84,48,.42)"); rg.addColorStop(0.55, "rgba(120,84,48,.16)"); rg.addColorStop(1, "rgba(120,84,48,0)");
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
})();
const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 4.6), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false }));
pool.rotation.x = -Math.PI / 2; pool.position.y = -0.25;
scene.add(pool);

/* ---------------- the engine ---------------- */
const engine = new THREE.Group();
scene.add(engine);
const CRANK_Y = 1.05, R = 0.36, L = 1.35;

/* crankcase: an open section, so the crank and rod can be seen working */
const caseMat = M(PAL.clay, { rough: 0.55 });
const CASE_H = 1.1, CASE_Y = 1.02;
for (const x of [-0.76, 0.76]) {
  const wall = rb(0.2, CASE_H, 1.24, 0.07, caseMat);
  wall.position.set(x, CASE_Y, 0); engine.add(wall);
}
const backWallCase = rb(1.52, CASE_H, 0.2, 0.07, caseMat);
backWallCase.position.set(0, CASE_Y, -0.52); engine.add(backWallCase);
const caseFloor = rb(1.72, 0.18, 1.24, 0.06, M(PAL.clayDark, { rough: 0.62 }));
caseFloor.position.set(0, 0.5, 0); engine.add(caseFloor);
const deckTop = rb(1.62, 0.1, 1.26, 0.04, M("#6F5B49", { rough: 0.62, metal: 0.15 }));
deckTop.position.y = 1.64; engine.add(deckTop);
const sump = rb(1.3, 0.24, 0.94, 0.08, M(PAL.clayDark, { rough: 0.62 })); sump.position.y = 0.34; engine.add(sump);
const foot = rb(1.92, 0.12, 1.36, 0.05, M(PAL.clayDark, { rough: 0.7 })); foot.position.y = 0.19; engine.add(foot);
/* bearing cover on the far side, bolt heads round it */
const cover = cyl(0.34, 0.34, 0.1, 32, M(PAL.brass, { rough: 0.5, metal: 0.25 }));
cover.rotation.z = Math.PI / 2; cover.position.set(-0.88, CRANK_Y, 0); engine.add(cover);
for (let i = 0; i < 6; i++) {
  const b = cyl(0.04, 0.04, 0.06, 6, M(PAL.brassDark, { metal: 0.3 }));
  b.rotation.z = Math.PI / 2;
  b.position.set(-0.92, CRANK_Y + Math.cos((i * Math.PI) / 3) * 0.26, Math.sin((i * Math.PI) / 3) * 0.26);
  engine.add(b);
}
/* cast ribs down the outside of the walls */
for (const x of [-0.87, 0.87]) for (let i = 0; i < 3; i++) {
  const rib = rb(0.05, 0.86, 0.09, 0.02, M(PAL.clayDark, { rough: 0.7 }));
  rib.position.set(x, CASE_Y, -0.36 + i * 0.34); engine.add(rib);
}
[backWallCase, caseFloor, deckTop, sump, foot, cover].forEach((m) => ink(m, 1.035));

/* crankshaft: axle, webs, journal, counterweights */
const crank = new THREE.Group(); engine.add(crank);
crank.position.set(0, CRANK_Y, 0);
const axle = cyl(0.14, 0.14, 2.3, 24, M(PAL.steel, { rough: 0.42, metal: 0.35 }));
axle.rotation.z = Math.PI / 2; crank.add(axle);
for (const x of [-0.24, 0.24]) {
  const web = rb(0.15, 0.92, 0.42, 0.09, M(PAL.gold, { rough: 0.48, metal: 0.2 }));
  web.position.set(x, 0.12, 0); crank.add(web);
  const cw = cyl(0.23, 0.23, 0.13, 24, M(PAL.gold, { rough: 0.45, metal: 0.25 }));
  cw.rotation.z = Math.PI / 2; cw.position.set(x, -0.3, 0); crank.add(cw);
}
const journal = cyl(0.1, 0.1, 0.5, 20, M(PAL.steelLight, { rough: 0.3, metal: 0.5 }));
journal.rotation.z = Math.PI / 2; journal.position.set(0, R, 0); crank.add(journal);

/* flywheel with lightening holes and a starting peg */
const flywheel = new THREE.Group();
flywheel.position.set(0.98, CRANK_Y, 0);
engine.add(flywheel);
const wheel = cyl(0.66, 0.66, 0.16, 56, M(PAL.teal, { rough: 0.5, metal: 0.15 }));
wheel.rotation.z = Math.PI / 2; flywheel.add(wheel);
const hub = cyl(0.2, 0.2, 0.24, 24, M(PAL.brass, { rough: 0.45, metal: 0.3 }));
hub.rotation.z = Math.PI / 2; flywheel.add(hub);
for (let i = 0; i < 6; i++) {
  const hole = cyl(0.095, 0.095, 0.18, 20, M(PAL.ink, { rough: 0.9 }));
  hole.rotation.z = Math.PI / 2;
  hole.position.set(0, Math.cos((i * Math.PI) / 3) * 0.42, Math.sin((i * Math.PI) / 3) * 0.42);
  flywheel.add(hole);
}
const peg = cyl(0.06, 0.06, 0.2, 14, M(PAL.brass, { rough: 0.4, metal: 0.4 }));
peg.rotation.z = Math.PI / 2; peg.position.set(0.14, 0.5, 0); flywheel.add(peg);
const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 56), M(PAL.teal, { rough: 0.45, metal: 0.2 }));
rimRing.rotation.y = Math.PI / 2; flywheel.add(rimRing);
[slab, wheel, rimRing].forEach((m) => ink(m, 1.03));

/* ---------------- barrel: drawn as a cutaway so the piston is visible ---------------- */
const BAR_TOP = 3.1, BAR_BOT = 1.72, BAR_H = BAR_TOP - BAR_BOT, BAR_MID = (BAR_TOP + BAR_BOT) / 2;
const GAP = 0.28 * Math.PI;                  // the front window
const ARC = Math.PI * 2 - GAP * 2;
const barrelMat = M(PAL.brass, { rough: 0.55, side: THREE.DoubleSide });
const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, BAR_H, 56, 1, true, GAP, ARC), barrelMat);
barrel.position.y = BAR_MID; barrel.castShadow = true; barrel.receiveShadow = true; engine.add(barrel);
const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, BAR_H, 56, 1, true, GAP, ARC), M('#6B6054', { rough: 0.55, metal: 0.2, side: THREE.DoubleSide }));
bore.position.y = BAR_MID; engine.add(bore);
/* the window itself: a soft glass panel, so the barrel still reads as one round part */
const glassMat = new THREE.MeshPhysicalMaterial({ color: "#DCEEF5", transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
const windowPane = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, BAR_H - 0.02, 24, 1, true, -GAP, GAP * 2), glassMat);
windowPane.position.y = BAR_MID; engine.add(windowPane);
/* cooling fins wrap the whole barrel now */
for (let i = 0; i < 6; i++) {
  const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.655, 0.655, 0.045, 56), M(PAL.brassDark, { rough: 0.55, metal: 0.12 }));
  fin.position.y = 1.86 + i * 0.24; fin.castShadow = true; fin.receiveShadow = true; engine.add(fin);
}
/* inked edges of the cut, so the opening reads as a drawn section */
const edgeMat = new THREE.LineBasicMaterial({ color: PAL.ink, transparent: true, opacity: 0.85 });
for (const y of [BAR_TOP, BAR_BOT]) {
  const pts = Array.from({ length: 41 }, (_, k) => {
    const a = GAP + (k / 40) * ARC;
    return V(Math.sin(a) * 0.6, y, Math.cos(a) * 0.6);
  });
  engine.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), edgeMat));
}
for (const a of [GAP, GAP + ARC]) {
  engine.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(Math.sin(a) * 0.6, BAR_BOT, Math.cos(a) * 0.6), V(Math.sin(a) * 0.6, BAR_TOP, Math.cos(a) * 0.6)]), edgeMat));
}

/* ---------------- cylinder head: a cutaway box carrying the two valves ---------------- */
const head = new THREE.Group(); engine.add(head);
const headMat = M("#B4763A", { rough: 0.56 });
const deck = rb(1.32, 0.12, 1.16, 0.06, headMat); deck.position.y = BAR_TOP + 0.04; head.add(deck);
const wallL = rb(0.24, 0.5, 1.16, 0.11, headMat.clone()); wallL.position.set(-0.54, BAR_TOP + 0.35, 0); head.add(wallL);
const wallR = rb(0.24, 0.5, 1.16, 0.11, headMat.clone()); wallR.position.set(0.54, BAR_TOP + 0.35, 0); head.add(wallR);
const backWall = rb(1.34, 0.5, 0.22, 0.08, headMat); backWall.position.set(0, BAR_TOP + 0.35, -0.47); head.add(backWall);
const headGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.46), glassMat);
headGlass.position.set(0, BAR_TOP + 0.35, 0.47); head.add(headGlass);
const topPlate = rb(1.24, 0.13, 1.18, 0.07, M("#9C6428", { rough: 0.55 })); topPlate.position.y = BAR_TOP + 0.66; head.add(topPlate);

[deck, backWall, topPlate].forEach((m) => ink(m, 1.03));

/* valves: poppet face, stem, coil spring, guide boss */
function makeValve(x, color) {
  const g = new THREE.Group();
  const stem = cyl(0.04, 0.04, 0.46, 14, M(PAL.steelLight, { rough: 0.35, metal: 0.5 }));
  stem.position.y = 0.23; g.add(stem);
  const face = lathe([[0, 0], [0.1, 0.0], [0.17, 0.05], [0.2, 0.1], [0.11, 0.13], [0.04, 0.13], [0, 0.13]], 32, M(color, { rough: 0.4 }));
  face.position.y = -0.04; g.add(face);
  g.userData.face = face;
  g.userData.loud = color;
  const pts = Array.from({ length: 109 }, (_, i) => {
    const a = (i / 108) * Math.PI * 7;
    return V(Math.cos(a) * 0.085, 0.16 + (i / 108) * 0.22, Math.sin(a) * 0.085);
  });
  const spring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 108, 0.017, 6, false), M(PAL.steel, { rough: 0.4, metal: 0.45 }));
  spring.castShadow = true; g.add(spring);
  const cap = cyl(0.075, 0.06, 0.05, 16, M(PAL.steelLight, { rough: 0.35, metal: 0.5 }));
  cap.position.y = 0.42; g.add(cap);
  g.position.set(x, BAR_TOP + 0.1, 0);
  head.add(g);
  return g;
}
const valveIn = makeValve(-0.32, PAL.inlet);
const valveOut = makeValve(0.32, PAL.exhaust);

/* injector: body, collar, nozzle, and a copper fuel line to a filter can */
const injector = new THREE.Group();
injector.position.set(0, BAR_TOP - 0.04, -0.04);
head.add(injector);
const injBody = lathe([[0, 0], [0.075, 0], [0.085, 0.05], [0.095, 0.1], [0.085, 0.3], [0.055, 0.36], [0.04, 0.44], [0, 0.44]], 24, M('#8C6A55', { rough: 0.4, metal: 0.35 }));
injBody.position.y = 0.36; injector.add(injBody);
const nozzle = cyl(0.042, 0.024, 0.22, 16, M(PAL.steelLight, { rough: 0.3, metal: 0.55 }));
nozzle.position.y = 0.22; injector.add(nozzle);
const collar = cyl(0.11, 0.11, 0.06, 8, M(PAL.fuel, { rough: 0.45, metal: 0.2 }));
collar.position.y = 0.46; injector.add(collar);
ink(injBody, 1.05);

/* intake tract and exhaust stub: the two props that make it read as a real engine */
const intake = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  V(-0.32, BAR_TOP + 0.48, -0.12), V(-0.6, BAR_TOP + 0.44, -0.34), V(-0.84, BAR_TOP + 0.3, -0.56), V(-0.9, BAR_TOP + 0.2, -0.62),
]), 48, 0.075, 12, false), M(PAL.steel, { rough: 0.45, metal: 0.35 }));
intake.castShadow = true; engine.add(intake);
const airBox = cyl(0.2, 0.2, 0.1, 24, M(PAL.teal, { rough: 0.5, metal: 0.2 }));
airBox.rotation.z = Math.PI / 2; airBox.position.set(-0.92, BAR_TOP + 0.18, -0.62); engine.add(airBox);
const exhaustPipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  V(0.32, BAR_TOP + 0.48, -0.1), V(0.62, BAR_TOP + 0.44, -0.34), V(0.74, BAR_TOP + 0.02, -0.5), V(0.74, BAR_TOP - 0.34, -0.52),
]), 48, 0.06, 12, false), M("#7C6A5C", { rough: 0.55, metal: 0.3 }));
exhaustPipe.castShadow = true; engine.add(exhaustPipe);
const filter = cyl(0.14, 0.14, 0.34, 20, M(PAL.copper, { rough: 0.45, metal: 0.25 }));
filter.position.set(0.62, 2.36, -0.72); engine.add(filter);
ink(filter, 1.05);
const linePts = new THREE.CatmullRomCurve3([
  V(0, BAR_TOP + 0.6, -0.1), V(0.04, BAR_TOP + 0.74, -0.3), V(0.34, 3.62, -0.66),
  V(0.66, 3.1, -0.76), V(0.64, 2.62, -0.74),
]);
const fuelLine = new THREE.Mesh(new THREE.TubeGeometry(linePts, 64, 0.028, 8, false), M(PAL.copper, { rough: 0.4, metal: 0.35 }));
fuelLine.castShadow = true; engine.add(fuelLine);

/* The mobile head plate ends at the deck. Keep the full lower assembly
   on the squeeze, the whole cycle and the desktop plate. */
const underDeck = engine.children.filter((o) => o === crank || o === flywheel || (o !== deckTop && o.position.y > 0 && o.position.y < deckTop.position.y));

/* ---------------- piston, rings, wrist pin ---------------- */
const piston = new THREE.Group(); engine.add(piston);
const skirt = cyl(0.5, 0.5, 0.56, 40, M('#BDB2A1', { rough: 0.34, metal: 0.35 }));
piston.add(skirt);
const crown = cyl(0.44, 0.5, 0.12, 40, M('#DED4C2', { rough: 0.3, metal: 0.4 }));
crown.position.y = 0.32; piston.add(crown);
const crownRim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.028, 8, 40), M(PAL.steelLight, { rough: 0.3, metal: 0.4 }));
crownRim.rotation.x = Math.PI / 2; crownRim.position.y = 0.37; piston.add(crownRim);
for (const y of [0.22, 0.15, 0.08]) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.503, 0.022, 8, 40), M("#4A4036", { rough: 0.5, metal: 0.4 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = y; piston.add(ring);
}
const pin = cyl(0.07, 0.07, 1.02, 16, M(PAL.steelLight, { rough: 0.3, metal: 0.5 }));
pin.rotation.z = Math.PI / 2; pin.position.y = -0.06; piston.add(pin);
ink(skirt, 1.035);

/* ---------------- connecting rod: small end, shank, big end ---------------- */
const rod = new THREE.Group(); engine.add(rod);
const shank = rb(0.16, 1, 0.22, 0.07, M(PAL.steel, { rough: 0.4, metal: 0.35 }));
rod.add(shank);
const bigEnd = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.06, 10, 28), M(PAL.steelLight, { rough: 0.34, metal: 0.45 }));
bigEnd.rotation.y = Math.PI / 2; bigEnd.position.y = -0.5; rod.add(bigEnd);
const smallEnd = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.05, 10, 24), M(PAL.steelLight, { rough: 0.34, metal: 0.45 }));
smallEnd.rotation.y = Math.PI / 2; smallEnd.position.y = 0.5; rod.add(smallEnd);

/* ---------------- particles: air, spray, smoke, heat ---------------- */
function dots(color, n, size) {
  const g = new THREE.Group(); const geo = new THREE.SphereGeometry(size, 8, 6);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    m.userData.seed = i; g.add(m);
  }
  engine.add(g); return g;
}
const airDots = dots(PAL.air, 12, 0.12);
const smokeDots = dots(PAL.smoke, 10, 0.13);
const sprayDots = dots(PAL.fuel, 7, 0.04);
const heat = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), new THREE.MeshBasicMaterial({ color: PAL.heat, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
engine.add(heat);
const flash = new THREE.PointLight(0xFFB259, 0, 6, 2);
engine.add(flash);

/* ---------------- props on the bench ---------------- */
const oilCan = new THREE.Group();
oilCan.position.set(1.42, 0.03, 0.95); oilCan.rotation.y = -0.5; engine.add(oilCan);
const canBody = cyl(0.2, 0.22, 0.32, 24, M(PAL.teal, { rough: 0.45, metal: 0.2 }));
canBody.position.y = 0.16; oilCan.add(canBody);
const canTop = cyl(0.07, 0.12, 0.09, 18, M(PAL.teal, { rough: 0.45, metal: 0.2 }));
canTop.position.y = 0.36; oilCan.add(canTop);
const spout = cyl(0.035, 0.05, 0.42, 12, M(PAL.steelLight, { rough: 0.35, metal: 0.5 }));
spout.position.set(0.17, 0.4, 0); spout.rotation.z = -0.55; oilCan.add(spout);
ink(canBody, 1.04);
const wrench = new THREE.Group();
wrench.position.set(-1.35, 0.05, 0.92); wrench.rotation.y = 0.6; engine.add(wrench);
const handle = rb(0.11, 0.06, 0.78, 0.02, M(PAL.steel, { rough: 0.42, metal: 0.45 }));
wrench.add(handle);
for (const z of [-0.42, 0.42]) {
  const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 8, 20, Math.PI * 1.4), M(PAL.steel, { rough: 0.42, metal: 0.45 }));
  jaw.rotation.x = Math.PI / 2; jaw.position.z = z; wrench.add(jaw);
}

/* ---------------- shared ink material (recoloured by theme) ---------------- */
const inkMat = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide });
scene.traverse((o) => {
  if (o.userData.hull) { o.material.dispose(); o.material = inkMat; }
});

/* ---------------- camera ---------------- */
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minPolarAngle = 0.55;
controls.maxPolarAngle = Math.PI * 0.62;
controls.rotateSpeed = 0.75;
controls.zoomSpeed = 0.7;
controls.target.set(0, 2.0, 0);
const VIEW_DIR = V(0.3, 0.26, 1).normalize();
let fitted = 9, userTouched = false;
const stage = document.getElementById("stage");
let stageSize = { w: 1, h: 1 };
const bounds = new THREE.Box3().setFromObject(engine);
bounds.expandByScalar(0.12);
const centre = bounds.getCenter(V(0, 0, 0));
function fitCamera() {
  const size = bounds.getSize(new THREE.Vector3());
  const vFov = (camera.fov * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const distW = size.x / 2 / Math.tan(hFov / 2);
  const distH = size.y / 2 / Math.tan(vFov / 2);
  const dist = Math.max(distW, distH);
  fitted = dist * 1.06;
  controls.target.copy(centre);
  camera.position.copy(centre).addScaledVector(VIEW_DIR, fitted);
  controls.minDistance = 1.5;
  controls.maxDistance = fitted * 1.7;
  if (j.i === 0) TOP_FRAC = coverGapFrac();   /* captured on the cover, reused by every move frame */
  controls.update();
}
function coverGapFrac() {
  probeCam.aspect = camera.aspect;
  probeCam.updateProjectionMatrix();
  probeCam.position.copy(centre).addScaledVector(VIEW_DIR, fitted);
  probeCam.up.set(0, 1, 0);
  probeCam.lookAt(centre);
  probeCam.updateMatrixWorld(true);
  const v = new THREE.Vector3(centre.x, HEAD_TOP, centre.z).project(probeCam);
  return Math.min(0.25, Math.max(0.01, (1 - v.y) / 2));
}
function resize() {
  const r = canvas.getBoundingClientRect();
  stageSize = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
  renderer.setSize(stageSize.w, stageSize.h, false);
  camera.aspect = stageSize.w / stageSize.h;
  camera.updateProjectionMatrix();
}
const HEAD_TOP = new THREE.Box3().setFromObject(head).max.y;
let TOP_FRAC = 0.069;                /* set from the cover's own top gap, so a move frame pays the same paper at the top */
const probeCam = camera.clone();
function distForRadius(r) {
  const vFov = (camera.fov * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const half = Math.min(vFov, hFov) / 2;
  return (r / Math.tan(half)) * 1.02;
}
function fracFor(ty, f, d) {
  probeCam.aspect = camera.aspect;
  probeCam.updateProjectionMatrix();
  probeCam.position.set(f.p.x, ty, f.p.z).addScaledVector(VIEW_DIR, d);
  probeCam.up.set(0, 1, 0);
  probeCam.lookAt(f.p.x, ty, f.p.z);
  probeCam.updateMatrixWorld(true);
  const v = new THREE.Vector3(f.p.x, f.top, f.p.z).project(probeCam);
  return (1 - v.y) / 2;
}
function anchorFocus(f) {
  if (f.top == null) return;
  const d = distForRadius(f.r);
  let lo = f.p.y - 3.5, hi = f.p.y + 3.5;
  const flo = fracFor(lo, f, d), fhi = fracFor(hi, f, d);
  if (!(flo < fhi)) return;                 /* no monotone root: leave the target centred */
  if (TOP_FRAC <= flo) { f.p.y = lo; return; }
  if (TOP_FRAC >= fhi) { f.p.y = hi; return; }
  for (let k = 0; k < 26; k++) {
    const mid = (lo + hi) / 2;
    if (fracFor(mid, f, d) < TOP_FRAC) lo = mid; else hi = mid;
  }
  f.p.y = (lo + hi) / 2;
}
/* Place two model landmarks at fixed positions in the paper plate. */
const DECK_FRONT = V(0, deckTop.position.y - 0.05, 0.63);
const VIEW_UP = V(0, 1, 0).addScaledVector(VIEW_DIR, -VIEW_DIR.y).normalize();
function anchorHeadPlate(f) {
  const headTop = V(f.p.x, f.top, f.p.z);
  const row = (point, screenY) => {
    const k = (1 - 2 * screenY) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const projected = VIEW_UP.clone().addScaledVector(VIEW_DIR, k);
    return { y: projected.y, k, rhs: projected.dot(point.clone().sub(V(f.p.x, 0, f.p.z))) };
  };
  const top = row(headTop, TOP_FRAC), bottom = row(DECK_FRONT, 0.99);
  const det = top.y * bottom.k - bottom.y * top.k;
  if (Math.abs(det) < 1e-5) return;
  const d = (top.y * bottom.rhs - bottom.y * top.rhs) / det;
  if (d < distForRadius(f.r)) { anchorFocus(f); return; }
  f.dist = d;
  f.p.y = (top.rhs * bottom.k - bottom.rhs * top.k) / det;
}
function focusDistance() { return focus.dist ?? (focus.r ? distForRadius(focus.r) : fitted); }
new ResizeObserver(() => { resize(); fitCamera(); focusFor(j.i); }).observe(stage);
controls.addEventListener("start", () => { userTouched = true; });

/* ---------------- pose ---------------- */
let theta = 0, vin = 0, vout = 0, heatAmt = 0, sprayPhase = -1, leakPhase = -1, flow = 0;
let headOpen = 0, headOpenWant = 0;
const TOP_Y = BAR_TOP + 0.66, WALL_X = 0.54;
function pinY(th) { const a = R * Math.sin(th); return CRANK_Y + R * Math.cos(th) + Math.sqrt(L * L - a * a); }
function applyPose(th) {
  crank.rotation.x = th;
  flywheel.rotation.x = th;
  const py = pinY(th);
  piston.position.y = py + 0.06;
  const pin = V(0, CRANK_Y + R * Math.cos(th), R * Math.sin(th));
  const wrist = V(0, py, 0);
  const dir = wrist.clone().sub(pin);
  const len = dir.length();
  rod.position.copy(pin).add(wrist).multiplyScalar(0.5);
  rod.scale.set(1, len, 1);
  rod.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  valveIn.position.y = BAR_TOP + 0.2 - vin * 0.17;
  valveOut.position.y = BAR_TOP + 0.2 - vout * 0.17;
  const crownY = piston.position.y + 0.37;
  const chamber = Math.max(0.06, BAR_TOP + 0.16 - crownY);
  heat.position.set(0, crownY + chamber * 0.5, 0);
  heat.scale.setScalar(Math.max(0.35, Math.min(1.25, chamber / 0.5)));
  heat.material.opacity = heatAmt * 0.55;
  heat.material.color.set(heatAmt > 0.55 ? PAL.heat : "#FFD79A");
  wallR.position.x = WALL_X + headOpen * 0.3;
  wallR.position.y = BAR_TOP + 0.35 + headOpen * 0.06;
  wallL.position.x = -WALL_X - headOpen * 0.22;
  topPlate.position.y = TOP_Y + headOpen * 0.22;
  wallR.visible = wallL.visible = topPlate.visible = headOpen < 0.55;
  intake.visible = airBox.visible = exhaustPipe.visible = headOpen < 0.55;
  headGlass.material.opacity = 0.26 * (1 - headOpen);
  headGlass.visible = headOpen < 0.6;
}
applyPose(0);

/* ---------------- tween ---------------- */
let anim = null;
function tween(from, to, dur, opts = {}) {
  anim = { t: 0, dur, from, to, ...opts };
}
function stepAnim(dt) {
  if (!anim) return;
  anim.t += dt;
  const k = Math.min(1, anim.t / anim.dur);
  const e = anim.ease ? anim.ease(k) : k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  theta = anim.from + (anim.to - anim.from) * e;
  if (anim.inlet !== undefined) vin = anim.inlet(k);
  if (anim.exhaust !== undefined) vout = anim.exhaust(k);
  if (anim.heat !== undefined) heatAmt = anim.heat(k);
  applyPose(theta);
  if (k >= 1) { const done = anim.onDone; anim = null; done && done(); }
}

/* ---------------- cue markers ---------------- */
const cueRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.022, 8, 64), new THREE.MeshBasicMaterial({ color: "#D2603F", transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
cueRing.renderOrder = 20;
scene.add(cueRing);
const cueArc = new THREE.Group();
const arc = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.042, 8, 64, Math.PI * 1.45), new THREE.MeshBasicMaterial({ color: "#D2603F", transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
arc.renderOrder = 20;
cueArc.add(arc);
const arcTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 12), new THREE.MeshBasicMaterial({ color: "#D2603F", transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
arcTip.renderOrder = 20;
const ae = Math.PI * 1.45;
arcTip.position.set(Math.cos(ae) * 0.8, Math.sin(ae) * 0.8, 0);
arcTip.rotation.z = ae - Math.PI / 2;
cueArc.add(arcTip);
cueArc.position.set(1.12, CRANK_Y, 0);
cueArc.rotation.y = Math.PI / 2;
scene.add(cueArc);
const CUE = {
  inlet: { kind: "tap", at: () => valveIn.userData.face.getWorldPosition(V(0, 0, 0)), r: 0.24 },
  exhaust: { kind: "tap", at: () => valveOut.userData.face.getWorldPosition(V(0, 0, 0)), r: 0.24 },
  injector: { kind: "tap", at: () => injector.getWorldPosition(V(0, 0, 0)).add(V(0, 0.3, 0)), r: 0.19 },
  crank: { kind: "turn" },
};
function updateCue(t) {
  const s = STEPS[j.i];
  const show = !j.done && !j.running && s.act;
  cueRing.visible = show && CUE[s.act]?.kind === "tap";
  cueArc.visible = show && CUE[s.act]?.kind === "turn";
  const pulse = 0.55 + Math.sin(t * 3.2) * 0.45;
  if (cueRing.visible) {
    const c = CUE[s.act];
    cueRing.position.copy(c.at());
    cueRing.scale.setScalar((c.r / 0.44) * (1 + Math.sin(t * 3.2) * 0.06));
    cueRing.quaternion.copy(camera.quaternion);
    cueRing.material.opacity = 0.35 + pulse * 0.5;
  }
  if (cueArc.visible) {
    arc.material.opacity = 0.3 + pulse * 0.5;
    arcTip.material.opacity = 0.3 + pulse * 0.5;
    cueArc.scale.setScalar(1 + Math.sin(t * 3.2) * 0.04);
  }
}

/* ---------------- the journey ---------------- */
let j = createJourney();
const $ = (id) => document.getElementById(id);
const POSE = [0, 0, Math.PI, 2 * Math.PI, 3 * Math.PI, 0, 0, 0];
const RUN_KICK = ["Air in", "Squeeze", "Push", "Out"];
let hintTimer = null, hintUp = false, runningStroke = -1;

function focusFor(i) {
  const HEAD = V(0, BAR_TOP + 0.06, 0);
  const wide = camera.aspect > 1.05;          /* desktop: fit more of the machine, not the same crop scaled up */
  const narrowR = 0.86 * Math.max(1, 380 / Math.max(1, stageSize.w));   /* 390 keeps its crop; 320 gets the width it needs */
  const near = {
    1: { at: HEAD, r: wide ? 2.0 : narrowR, top: HEAD_TOP },
    2: { at: flywheel.getWorldPosition(V(0, 0, 0)), r: wide ? 2.0 : 1.45, top: null },
    3: { at: HEAD, r: wide ? 2.0 : narrowR, top: HEAD_TOP },
    4: { at: HEAD, r: wide ? 2.0 : narrowR, top: HEAD_TOP },
    5: { at: HEAD, r: wide ? 2.0 : narrowR, top: HEAD_TOP },
  }[i];
  const closePlate = [1, 3, 4, 5].includes(i) && matchMedia('(max-width:899px)').matches;
  if (near) {
    focus = { p: near.at.clone(), r: near.r, top: near.top };
    if (closePlate) anchorHeadPlate(focus); else anchorFocus(focus);
  } else {
    focus = { p: centre.clone(), r: 0, top: null };
  }
  headOpenWant = [1, 3, 4, 5].includes(i) ? 1 : 0;
  underDeck.forEach((o) => { o.visible = !closePlate; });
  rod.visible = !closePlate;
  /* colour spotlight: the valve a move names keeps its colour, the other waits its turn */
  const MUTE = "#98907F";
  const loudIn = [1, 5].includes(i), loudOut = i === 4;
  valveIn.userData.face.material.color.set(loudIn ? valveIn.userData.loud : MUTE);
  valveOut.userData.face.material.color.set(loudOut ? valveOut.userData.loud : MUTE);
  const anyMute = !(loudIn && loudOut) && i !== 0 && i !== 6 && i !== 7;
  userTouched = false;
}
let focus = { p: centre.clone(), r: 0, top: null };

function renderUI() {
  const s = STEPS[j.i];
  $("kicker").textContent = j.running && runningStroke >= 0 ? `Running · ${RUN_KICK[runningStroke]}` : s.kicker;
  $("title").textContent = s.title;
  $("copy").textContent = s.copy || "";
  const after = $("after");
  after.hidden = !(j.done && s.after);
  after.textContent = s.after || "";
  const next = $("next");
  const needsAct = !!s.act && !j.done && !s.optional;
  next.hidden = needsAct;
  next.textContent = j.running ? "Stop" : s.next;
  $("back").hidden = j.i === 0 || j.running;
  $("hint").hidden = !(needsAct && hintUp);
  $("hint").textContent = s.hint || "";
  const bars = $("progress").children;
  const fill = j.i <= 0 ? 0 : j.i >= 5 ? 4 : Math.min(4, j.i);
  for (let i = 0; i < bars.length; i++) bars[i].classList.toggle("on", i < fill);
  if (needsAct) armHint(); else { clearTimeout(hintTimer); hintUp = false; }
}
function armHint() {
  clearTimeout(hintTimer);
  hintUp = false;
  hintTimer = setTimeout(() => { hintUp = true; $("hint").hidden = false; }, 5200);
}
function poseStep() {
  anim = null; theta = POSE[j.i]; vin = 0; vout = 0; heatAmt = 0;
  sprayPhase = -1; airFlow = 0; smokeFlow = 0; leakFlow = 0; flash.intensity = 0;
  applyPose(theta); focusFor(j.i); renderUI();
}
let airFlow = 0, smokeFlow = 0, leakFlow = 0;

function finish() {
  j = reduce(j, { type: "did" });
  airFlow = 0; smokeFlow = 0; leakFlow = 0;
  hintUp = false; clearTimeout(hintTimer);
  renderUI();
}

function doStep(id) {
  if (anim) return;
  hintUp = false; clearTimeout(hintTimer); renderUI();
  if (id === "air") {
    airFlow = 1;
    tween(0, Math.PI, 2.5, {
      inlet: (k) => (k < 0.14 ? k / 0.14 : k > 0.9 ? Math.max(0, (1 - k) / 0.1) : 1),
      heat: () => 0,
      onDone: () => { airFlow = 0; finish(); },
    });
  } else if (id === "squeeze") {
    tween(theta, 2 * Math.PI, 2.2, { heat: (k) => Math.min(1, k * 1.25), onDone: finish });
  } else if (id === "power") {
    sprayPhase = 0; flash.intensity = 26;
    tween(2 * Math.PI, 3 * Math.PI, 1.6, {
      heat: (k) => Math.max(0, 1 - k * 1.4),
      ease: (k) => 1 - Math.pow(1 - k, 2.4),
      onDone: finish,
    });
  } else if (id === "exhaust") {
    smokeFlow = 1;
    tween(3 * Math.PI, 4 * Math.PI, 2.4, {
      exhaust: (k) => (k < 0.14 ? k / 0.14 : k > 0.88 ? Math.max(0, (1 - k) / 0.12) : 1),
      onDone: () => { smokeFlow = 0; finish(); },
    });
  } else if (id === "trial") {
    vin = 1; leakFlow = 1; applyPose(theta);
    tween(0, 2 * Math.PI, 3.8, {
      inlet: () => 1,
      heat: () => 0,
      onDone: () => { leakFlow = 0; vin = 0; finish(); },
    });
  }
}

/* ---------------- pointer: the engine is the control ---------------- */
[valveIn, valveOut, injector, flywheel].forEach((g) => {
  const act = g === valveIn ? "inlet" : g === valveOut ? "exhaust" : g === injector ? "injector" : "crank";
  g.userData.act = act;
  g.traverse((o) => { o.userData.act = act; });
});
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const targets = [valveIn, valveOut, injector, flywheel];
function pick(ev) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(targets, true)[0];
  if (!hit) return null;
  let o = hit.object;
  while (o && !o.userData.act) o = o.parent;
  return o ? o.userData.act : null;
}
let downAt = null, dragging = false, lastX = 0, lastY = 0, dragCompletes = false;
let dragC = { x: 0, y: 0 };
function wheelOnScreen() {
  const r = canvas.getBoundingClientRect();
  const v = flywheel.getWorldPosition(V(0, 0, 0)).project(camera);
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
}
canvas.addEventListener("pointerdown", (e) => {
  const kind = pick(e);
  downAt = { x: e.clientX, y: e.clientY, t: performance.now(), kind };
  if (kind === "crank" && STEPS[j.i].act === "crank" && !j.done && !anim) {
    dragCompletes = STEPS[j.i].id === "squeeze";
    dragging = true; controls.enabled = false;
    lastX = e.clientX; lastY = e.clientY;
    dragC = wheelOnScreen();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  const fromC = Math.hypot(e.clientX - dragC.x, e.clientY - dragC.y);
  let turn;
  if (fromC > 26) {
    /* a finger going round the wheel turns the wheel: measure the angle it sweeps, not the ground it covers */
    const a0 = Math.atan2(lastY - dragC.y, lastX - dragC.x);
    const a1 = Math.atan2(e.clientY - dragC.y, e.clientX - dragC.x);
    let da = a1 - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    turn = da;
  } else {
    turn = (dx * 0.9 + dy * 0.55) * 0.012;   /* close to the hub: fall back to a straight push */
  }
  lastX = e.clientX; lastY = e.clientY;
  const lo = dragCompletes ? Math.PI : -Math.PI;
  theta = Math.min(2 * Math.PI, Math.max(lo, theta + turn));
  applyPose(theta);
  heatAmt = Math.min(1, Math.max(0, (theta - Math.PI) / (Math.PI * 0.92)));
  heat.material.opacity = heatAmt * 0.55;
  if (dragCompletes && theta >= 2 * Math.PI - 0.06) {
    dragging = false; controls.enabled = true;
    theta = 2 * Math.PI - 0.06;
    doStep("squeeze");
  }
});
function endDrag(e) {
  if (dragging) {
    dragging = false; controls.enabled = true;
    if (dragCompletes && theta < Math.PI + 0.12) { theta = Math.PI; heatAmt = 0; applyPose(theta); }
    return;
  }
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  const quick = performance.now() - downAt.t < 600;
  const kind = downAt.kind;
  downAt = null;
  if (moved < 12 && quick && kind) tap(kind);
}
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
function tap(kind) {
  const s = STEPS[j.i];
  if (!s.act || j.done || anim || j.running) return;
  if (kind !== s.act) { hintUp = true; $("hint").hidden = false; armHint(); return; }
  doStep(s.id);
}

/* ---------------- buttons ---------------- */
$("next").addEventListener("click", () => {
  const s = STEPS[j.i];
  if (j.running) { j.running = false; j.i = 7; poseStep(); return; }
  if (s.id === "recap") {
    j = reduce(j, { type: "run" });
    theta = 0; vin = 0; vout = 0; heatAmt = 0; applyPose(0);
    renderUI();
    return;
  }
  if (s.id === "end") { j = createJourney(); poseStep(); return; }
  j = reduce(j, { type: "next" });
  poseStep();
});
$("back").addEventListener("click", () => {
  if (anim) return;
  j = reduce(j, { type: "back" });
  poseStep();
});
/* the hint tells you what to do; it never does it for you */
addEventListener("keydown", (e) => {
  if (document.querySelector("dialog[open]")) return;
  if (e.key === "ArrowRight") { if (!$("next").hidden) $("next").click(); }
  else if (e.key === "ArrowLeft") { if (!$("back").hidden) $("back").click(); }
  else if (e.key === "Enter" || e.key === " ") {
    const s = STEPS[j.i];
    if (s.act && !j.done) {
      /* keyboard shows the instruction and puts you on the engine; the move itself stays a move */
      e.preventDefault();
      hintUp = true; clearTimeout(hintTimer); $("hint").hidden = false;
      canvas.focus({ preventScroll: true });
    }
  }
});

/* ---------------- sheets: more ways to look, one part at a time ---------------- */
const PARTS = [
  { n: "Piston", at: () => piston.getWorldPosition(V(0, 0, 0)), d: 0.62,
    t: "The sliding plug. Hot gas pushes its flat top, and it slides straight down the barrel." },
  { n: "Barrel", at: () => V(0, BAR_MID, 0), d: 0.66,
    t: "The tube the piston slides in. The front is cut away so you can watch the air get squeezed." },
  { n: "Inlet valve", at: () => valveIn.getWorldPosition(V(0, 0, 0)), d: 0.5,
    t: "The air door. It opens while the piston drops, then shuts to trap the air in." },
  { n: "Exhaust valve", at: () => valveOut.getWorldPosition(V(0, 0, 0)), d: 0.5,
    t: "The gas door. It opens on the last upward move so the burnt gas can leave." },
  { n: "Fuel injector", at: () => injector.getWorldPosition(V(0, 0, 0)), d: 0.55,
    t: "The spray can. It squirts a fine mist of fuel into air that is already hot." },
  { n: "Cylinder head", at: () => V(0, BAR_TOP + 0.4, 0), d: 0.72,
    t: "The lid. It seals the top of the barrel and holds the two valves and the injector." },
  { n: "Engine block", at: () => V(0, 1.0, 0), d: 0.86,
    t: "The strong body. It holds the barrel and the crankshaft in line so everything can push and turn." },
  { n: "Crankshaft and flywheel", at: () => V(0.55, CRANK_Y, 0), d: 0.8,
    t: "The turning part. The rod pushes a pin set off-centre, so the straight push becomes a spin. The heavy wheel keeps it turning." },
  { n: "Connecting rod", at: () => rod.position.clone(), d: 0.7,
    t: "The jointed arm. One end follows the piston, the other rides the crank pin, so it tilts as it goes." },
];
const list = $("part-list");
PARTS.forEach((p) => {
  const b = document.createElement("button");
  b.textContent = p.n;
  b.onclick = () => {
    focus = { p: p.at(), r: 0, top: null }; userTouched = false;
    $("part-title").textContent = p.n;
    $("part-copy").textContent = p.t;
    $("sheet").close();
    $("part").showModal();
  };
  list.append(b);
});
$("more").addEventListener("click", () => $("sheet").showModal());
$("limits-open").addEventListener("click", () => { $("sheet").close(); $("limits").showModal(); });
document.querySelectorAll("dialog [data-close]").forEach((b) =>
  b.addEventListener("click", () => b.closest("dialog").close()));
$("theme").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme === "dark";
  document.documentElement.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("ld-theme", dark ? "light" : "dark"); } catch (_) {}
  applyTheme();
});
$("zoom-in").addEventListener("click", () => {
  camera.position.sub(controls.target).multiplyScalar(0.86).add(controls.target); controls.update(); userTouched = true;
});
$("zoom-out").addEventListener("click", () => {
  camera.position.sub(controls.target).multiplyScalar(1.16).add(controls.target); controls.update(); userTouched = true;
});
$("reset-view").addEventListener("click", () => { fitCamera(); focusFor(j.i); userTouched = false; });
$("fullscreen").addEventListener("click", async () => {
  const el = document.getElementById("workshop");
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (el.requestFullscreen) await el.requestFullscreen();
    else el.classList.toggle("pseudo-full");
  } catch (_) { el.classList.toggle("pseudo-full"); }
  setTimeout(() => { resize(); fitCamera(); }, 120);
});

/* ---------------- theme ---------------- */
function applyTheme() {
  const d = dark();
  PAL = d ? { ...DARK } : { ...LIGHT };
  scene.background.set(PAL.paper);
  inkMat.color.set(PAL.ink);
  edgeMat.color.set(PAL.ink);
  hemi.color.set(d ? 0x3B4550 : 0xFFF6E8);
  hemi.groundColor.set(d ? 0x1E1915 : 0xD9B98C);
  hemi.intensity = d ? 0.6 : 0.85;
  key.intensity = d ? 1.9 : 2.35;
  fill.intensity = d ? 0.45 : 0.75;
  rim.intensity = d ? 0.95 : 1.1;
  pool.material.opacity = d ? 0.45 : 1;
  $("theme").textContent = d ? "☀ Light" : "☾ Dark";
  cueRing.material.color.set(d ? "#F09274" : "#D2603F");
  arc.material.color.set(d ? "#F09274" : "#D2603F");
  arcTip.material.color.set(d ? "#F09274" : "#D2603F");
}
try {
  const t = localStorage.getItem("ld-theme");
  if (t) document.documentElement.dataset.theme = t;
} catch (_) {}
applyTheme();

/* ---------------- particles ---------------- */
function updateParticles(dt, t) {
  if (sprayPhase >= 0) { sprayPhase += dt; if (sprayPhase > 0.55) sprayPhase = -1; }
  const crownY = piston.position.y + 0.37;
  const top = BAR_TOP + 0.14;
  airDots.children.forEach((d, i) => {
    const leak = leakFlow > 0;
    if (!(airFlow > 0 && vin > 0.08) && !leak) { d.material.opacity = Math.max(0, d.material.opacity - dt * 3); return; }
    const u = (t * 0.7 + i * 0.11) % 1;
    if (leak) {
      const rise = Math.min(1, theta / (2 * Math.PI));
      d.position.set(-0.3 + u * 0.1, top - 0.2 + rise * 0.45 + u * 0.45, 0.06 + u * 0.3 + Math.cos(i * 2.3) * 0.07);
    } else {
      const y = top - 0.08 - u * Math.max(0.05, top - crownY - 0.04);
      d.position.set(-0.3 + u * 0.16 + Math.sin(i * 2.1) * 0.07, y, 0.04 + u * 0.36 + Math.cos(i * 1.7) * 0.06);
    }
    d.material.opacity = 0.95 * Math.sin(u * Math.PI);
  });
  smokeDots.children.forEach((d, i) => {
    if (!(smokeFlow > 0 && vout > 0.08)) { d.material.opacity = Math.max(0, d.material.opacity - dt * 2.6); return; }
    const u = (t * 0.5 + i * 0.13) % 1;
    d.position.set(0.3 + u * 0.55 + Math.sin(i * 1.9) * 0.08, top + 0.05 + u * 0.85, u * 0.3 + Math.cos(i * 2.4) * 0.08);
    d.material.opacity = 0.55 * Math.sin(u * Math.PI);
    d.scale.setScalar(1 + u * 1.5);
  });
  sprayDots.children.forEach((d, i) => {
    if (sprayPhase < 0) { d.material.opacity = 0; return; }
    const u = Math.min(1, sprayPhase / 0.5);
    const spread = 0.05 + u * 0.3;
    const a = i * 2.4;
    d.position.set(Math.cos(a) * spread * 0.7, BAR_TOP + 0.12 - u * 0.2, -0.02 + u * 0.26 + Math.sin(a) * spread * 0.7);
    d.material.opacity = 0.9 * (1 - u);
  });
}

/* ---------------- run the whole cycle ---------------- */
function runTick(dt) {
  const prev = theta;
  theta += dt * (Math.PI / 2);
  const s = Math.min(3, Math.floor(theta / Math.PI));
  const f = theta / Math.PI - s;
  if (s !== runningStroke) { runningStroke = s; renderUI(); }
  vin = s === 0 ? Math.sin(f * Math.PI) : 0;
  vout = s === 3 ? Math.sin(f * Math.PI) : 0;
  heatAmt = s === 1 ? Math.min(1, f * 1.5) : s === 2 ? Math.max(0, 1 - f * 2.5) : 0;
  if (prev < 2 * Math.PI && theta >= 2 * Math.PI) { sprayPhase = 0; flash.intensity = 30; }
  airFlow = s === 0 ? 1 : 0;
  smokeFlow = s === 3 ? 1 : 0;
  applyPose(theta);
  if (theta >= 4 * Math.PI) {
    theta = 4 * Math.PI; applyPose(theta);
    airFlow = smokeFlow = 0; vin = vout = 0; heatAmt = 0; applyPose(theta);
    j = { i: 7, done: true, running: false };
    runningStroke = -1; focusFor(7); renderUI();
  }
}

/* ---------------- loop ---------------- */
const clock = new THREE.Clock();
let elapsed = 0;
function tick() {
  const dt = Math.max(0, Math.min(clock.getDelta(), 0.05));
  elapsed += dt;
  stepAnim(dt);
  if (j.running) runTick(dt);
  if (Math.abs(headOpenWant - headOpen) > 0.001) {
    headOpen += (headOpenWant - headOpen) * Math.min(1, dt * 4);
    applyPose(theta);
  }
  if (!userTouched) {
    controls.target.lerp(focus.p, Math.min(1, dt * 3.2));
    const off = camera.position.clone().sub(controls.target);
    const want = focusDistance();
    const len = off.length();
    if (Math.abs(len - want) > 0.001) camera.position.copy(controls.target).add(off.setLength(len + (want - len) * Math.min(1, dt * 3.2)));
  }
  flash.intensity *= Math.exp(-7 * dt);
  updateParticles(dt, elapsed);
  updateCue(elapsed);
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

resize();
fitCamera();
poseStep();
tick();
if (new URLSearchParams(location.search).has("test")) {
  window.__act = (k) => tap(k);
  window.__part = (k) => {
    const r = canvas.getBoundingClientRect();
    const at = { inlet: valveIn.userData.face, exhaust: valveOut.userData.face, injector, crank: flywheel }[k];
    if (!at) return null;
    const v = at.getWorldPosition(V(0, 0, 0)).project(camera);
    return { x: Math.round(r.left + ((v.x + 1) / 2) * r.width), y: Math.round(r.top + ((1 - v.y) / 2) * r.height) };
  };
  window.__pick = (x, y) => pick({ clientX: x, clientY: y });
  window.__dragState = () => ({ dragging, theta: +theta.toFixed(3), down: downAt ? downAt.kind : null });
  window.__jump = (i) => { j.i = i; j.done = false; poseStep(); };
  window.__snap = () => { controls.target.copy(focus.p); camera.position.copy(controls.target).addScaledVector(VIEW_DIR, focusDistance()); controls.update(); };
  window.__next = () => document.getElementById("next").click();
  window.__back = () => document.getElementById("back").click();
}
window.__frame = () => {
  const r = canvas.getBoundingClientRect();
  const b = new THREE.Box3().setFromObject(engine);
  let minY = 1e9, maxY = -1e9, minX = 1e9, maxX = -1e9;
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
    const v = V(x, y, z).project(camera);
    const px = ((v.x + 1) / 2) * r.width, py = ((1 - v.y) / 2) * r.height;
    minY = Math.min(minY, py); maxY = Math.max(maxY, py);
    minX = Math.min(minX, px); maxX = Math.max(maxX, px);
  }
  const hv = V(focus.p.x, HEAD_TOP, focus.p.z).project(camera);
  const headTopPx = Math.round(((1 - hv.y) / 2) * r.height);
  const deckEdgePx = Math.round(((1 - DECK_FRONT.clone().project(camera).y) / 2) * r.height);
  return { deckEdgePx, fitMode: focus.dist == null ? "radius" : "landmarks", w: Math.round(r.width), h: Math.round(r.height), top: Math.round(minY), bottom: Math.round(maxY), left: Math.round(minX), right: Math.round(maxX), dist: +camera.position.distanceTo(controls.target).toFixed(2), headTopPx, headTop: +HEAD_TOP.toFixed(2), boundsTop: +bounds.max.y.toFixed(2), topFrac: +TOP_FRAC.toFixed(4), probeFrac: +fracFor(controls.target.y, focus, focus.r ? distForRadius(focus.r) : fitted).toFixed(4), realFrac: +((headTopPx) / r.height).toFixed(4), aspect: +camera.aspect.toFixed(3), targetY: +controls.target.y.toFixed(2), focusY: +focus.p.y.toFixed(2), r: focus.r };
};
window.__diesel = () => ({ step: STEPS[j.i].id, i: j.i, done: j.done, running: j.running, theta: +theta.toFixed(3), vin: +vin.toFixed(2), vout: +vout.toFixed(2), heat: +heatAmt.toFixed(2), pistonY: +piston.position.y.toFixed(2) });
