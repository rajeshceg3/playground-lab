// A Leaf Makes Food From Light - a 3D playground. No build step: plain ES modules + vendored three.js.
import * as THREE from './vendor/three.module.js';

const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduced = mqReduce.matches;
mqReduce.addEventListener?.('change', (e) => { reduced = e.matches; if (reduced && acting) finishAction(); });

/* ---------- small helpers ---------- */
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const seg = (a, s, e) => clamp01((a - s) / (e - s));
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, flatShading: true, ...o });
const along = (pts, t) => {
  const n = pts.length - 1; const f = clamp01(t) * n; const i = Math.min(n - 1, Math.floor(f));
  return pts[i].clone().lerp(pts[i + 1], f - i);
};

/* ---------- renderer ---------- */
const stage = document.getElementById('stage');
const legendEl = document.getElementById('legend');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);
const scene3 = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
const hemi = new THREE.HemisphereLight(0xfff4e0, 0x9a8a70, 1.25);
const sun = new THREE.DirectionalLight(0xfff0d0, 1.45); sun.position.set(4, 8, 6);
const flashLight = new THREE.PointLight(0xfff0b0, 0, 6);
scene3.add(hemi, sun, flashLight);

/* =====================================================================
   TREE SCENE : a big pot, soil, a tree that grows
   ===================================================================== */
const treeG = new THREE.Group(); scene3.add(treeG);
const SOIL_TOP = -0.02;
const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.3, 1.1, 24, 1, true), M(0xb0603c, { side: THREE.DoubleSide })); pot.position.y = -0.55; treeG.add(pot);
const rim = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.08, 8, 28), M(0xc26f45)); rim.rotation.x = Math.PI / 2; rim.position.y = 0; treeG.add(rim);
const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.9, 24), M(0x5e3f27)); treeG.add(soil);
const mark = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.022, 6, 40), new THREE.MeshBasicMaterial({ color: 0xf3e7d3 }));
mark.rotation.x = Math.PI / 2; mark.position.y = SOIL_TOP; treeG.add(mark);
const ground = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.1, 40), M(0xdcc5a0)); ground.position.y = -1.15; treeG.add(ground);
const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 1, 8); trunkGeo.translate(0, 0.5, 0);
const trunk = new THREE.Mesh(trunkGeo, M(0x7a5233)); treeG.add(trunk);
const crown = new THREE.Group(); treeG.add(crown);
[[0, 0, 0, 1, 0x5f9a45], [0.75, -0.25, 0.2, 0.72, 0x7bb256], [-0.7, -0.2, -0.15, 0.75, 0x4c8a3d], [0.1, 0.6, -0.2, 0.7, 0x6fae4e], [-0.2, 0.05, 0.7, 0.6, 0x82b85c]]
  .forEach(([x, y, z, s, c]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), M(c)); m.position.set(x, y, z); m.scale.setScalar(s); crown.add(m); });

/* =====================================================================
   LEAF SCENE : a cut-open leaf slab, stalk, tubes, cells, doors
   ===================================================================== */
const leafG = new THREE.Group(); scene3.add(leafG);
const skinMat = M(0x79b355, { transparent: true, opacity: 0.62, depthWrite: false });
const topSkin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.6), skinMat); topSkin.position.y = 0.8; leafG.add(topSkin);
[[-1.3, 0.6], [0.05, 0.9], [1.35, 0.5]].forEach(([x, w]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 1.6), skinMat); b.position.set(x, -0.8, 0); leafG.add(b); });
const STOMA_X = [-0.7, 0.8];
const guards = [];
STOMA_X.forEach((sx) => [-1, 1].forEach((side) => {
  const g = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), M(0xd6e07a, { emissive: 0x4a4f12, emissiveIntensity: 0.6 }));
  g.scale.set(0.16, 0.14, 0.7); g.position.set(sx, -0.8, 0); g.userData = { sx, side }; leafG.add(g); guards.push(g);
}));
const cellMat = M(0x8fc06f, { transparent: true, opacity: 0.32, depthWrite: false });
const chloroGeo = new THREE.IcosahedronGeometry(1, 1);
const chloroMat = M(0x58b24c, { emissive: 0x2f8f2f, emissiveIntensity: 0.15 });
const chloroInst = new THREE.InstancedMesh(chloroGeo, chloroMat, 60); leafG.add(chloroInst);
let ci = 0; const dummy = new THREE.Object3D();
for (let ix = 0; ix < 6; ix++) for (const z of [-0.35, 0.35]) {
  const x = -1.25 + ix * 0.5;
  const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), cellMat); c.scale.set(0.21, 0.33, 0.28); c.position.set(x, 0.4, z); leafG.add(c);
  for (let k = 0; k < 4; k++) {
    dummy.position.set(x + (rnd() - 0.5) * 0.22, 0.4 + (rnd() - 0.5) * 0.4, z + (rnd() - 0.5) * 0.3);
    dummy.scale.set(0.06, 0.035, 0.05); dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); dummy.updateMatrix(); chloroInst.setMatrixAt(ci++, dummy.matrix);
  }
}
chloroInst.count = ci;
for (let ix = 0; ix < 5; ix++) for (const z of [-0.3, 0.3]) {
  const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), cellMat);
  c.scale.set(0.27, 0.25, 0.27); c.position.set(-1.2 + ix * 0.6 + (rnd() - 0.5) * 0.1, -0.4 + (rnd() - 0.5) * 0.12, z); leafG.add(c);
}
const HERO = V(-0.25, 0.4, 0.5);
const hero = new THREE.Mesh(chloroGeo, M(0x6fd05e, { emissive: 0x3fb43f, emissiveIntensity: 0.2 }));
hero.scale.set(0.17, 0.1, 0.1); hero.position.copy(HERO); leafG.add(hero);
// stalk + tubes
const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.1, 10, 1, true), M(0x8fc06f, { transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
stalk.rotation.z = Math.PI / 2; stalk.position.set(-2.15, 0, 0); leafG.add(stalk);
const tubeGeo = new THREE.CylinderGeometry(0.075, 0.075, 3.3, 10); tubeGeo.rotateZ(Math.PI / 2);
const xylem = new THREE.Mesh(tubeGeo, M(0x5fb4e8, { transparent: true, opacity: 0.5, depthWrite: false })); xylem.position.set(-1.05, 0.07, 0); leafG.add(xylem);
const phloem = new THREE.Mesh(tubeGeo, M(0xe8a53c, { transparent: true, opacity: 0.5, depthWrite: false })); phloem.position.set(-1.05, -0.09, 0); leafG.add(phloem);

// air bits (carbon dioxide)
const N_CO2 = 10;
const co2 = [];
for (let i = 0; i < N_CO2; i++) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), M(0x474b57, { emissive: 0x101218 }));
  const o1 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), M(0xe0523f, { emissive: 0x4a1208, transparent: true })); o1.position.x = 0.16;
  const o2 = o1.clone(); o2.position.x = -0.16;
  g.add(c, o1, o2); g.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); leafG.add(g);
  const sx = STOMA_X[i % 2];
  const start = V(sx + (rnd() - 0.5) * 0.5, -1.65 - (i % 5) * 0.2, (rnd() - 0.5) * 0.9);
  const rest = V(-1.2 + rnd() * 2.4, -0.62 + rnd() * 0.5, (rnd() - 0.5) * 0.7);
  co2.push({ g, path: [start, V(sx, -1.25, 0), V(sx, -0.8, 0), V(sx, -0.45, 0), rest], rest, i });
}
// water molecules: one red oxygen + two white hydrogens (same atom code as the air bits)
const N_W = 8;
const water = [];
for (let j = 0; j < N_W; j++) {
  const g = new THREE.Group();
  const o = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), M(0xe0523f, { emissive: 0x4a1208, transparent: true }));
  const h1 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), M(0xf7f3e8, { emissive: 0x55503f, emissiveIntensity: 0.35 })); h1.position.set(0.085, 0.05, 0);
  const h2 = h1.clone(); h2.position.set(-0.085, 0.05, 0);
  g.add(o, h1, h2); g.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); leafG.add(g);
  const rest = V(-0.9 + rnd() * 1.3, -0.1 + rnd() * 0.3, (rnd() - 0.5) * 0.7);
  water.push({ m: g, rest, path: [V(-2.6 + j * 0.09, 0.07, 0), V(-1.6, 0.07, 0), V(-0.6, 0.07, 0), rest], j });
}
// hydrogens freed when water is split; they hover at the chloroplast until the sugar is built
const N_H = 6;
const hydrogens = [];
for (let k = 0; k < N_H; k++) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), M(0xf7f3e8, { emissive: 0x55503f, emissiveIntensity: 0.4 }));
  m.visible = false; leafG.add(m); hydrogens.push({ m, off: rnd() * Math.PI * 2, k });
}
// light: beams + photons
const beams = [];
for (let k = 0; k < 5; k++) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.15, 1.3, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xf0b73f, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
  b.position.set(-1.2 + k * 0.6, 1.55, (k % 2 ? 0.3 : -0.2)); leafG.add(b); beams.push(b);
}
const N_PH = 20;
const photons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 6, 5), new THREE.MeshBasicMaterial({ color: 0xe8a020 }), N_PH); leafG.add(photons);
const phData = []; for (let p = 0; p < N_PH; p++) phData.push({ x: -1.45 + rnd() * 2.9, z: -0.6 + rnd() * 1.2, off: rnd() });
// sugar
function makeSugar() {
  const g = new THREE.Group();
  // bonds stay warm amber; atoms follow the one color code: slate carbon, red oxygen, white hydrogen
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.026, 6, 6), M(0xf0a63c, { emissive: 0x8a4c10, emissiveIntensity: 0.8 })); g.add(ring);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const isO = k === 0; // a real glucose ring is five carbons and one oxygen
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), isO ? M(0xe0523f, { emissive: 0x4a1208, transparent: true }) : M(0x474b57, { emissive: 0x101218 }));
    v.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0); g.add(v);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xf7f3e8, { emissive: 0x55503f, emissiveIntensity: 0.35 })); h.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0); g.add(h);
  }
  return g;
}
const N_SUG = 7;
const sugars = [];
for (let s = 0; s < N_SUG; s++) { const g = makeSugar(); leafG.add(g); sugars.push(g); }
const SUG_REST = V(-0.25, 0.4, 0.92);
const SUG_PATH = [V(-0.25, 0.4, 0.92), V(-0.25, -0.09, 0.0), V(-1.6, -0.09, 0), V(-2.7, -0.09, 0), V(-3.8, -0.09, 0)];
// oxygen pairs leaving
const N_O2 = 6;
const o2s = [];
for (let k = 0; k < N_O2; k++) {
  const g = new THREE.Group();
  [-1, 1].forEach((s) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), M(0xe0523f, { emissive: 0x4a1208, transparent: true })); o.position.x = s * 0.07; g.add(o); });
  g.rotation.z = rnd() * 3; leafG.add(g);
  const sx = STOMA_X[k % 2];
  const out = V(sx + ((k % 3) - 1) * 0.4, -1.3 - (k % 2) * 0.14, ((k % 2) ? 0.25 : -0.25));
  o2s.push({ g, path: [HERO.clone(), V(sx, -0.45, 0), V(sx, -0.85, 0), out], out });
}
const flashSphere = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffcf5e, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false }));
flashSphere.position.copy(HERO); leafG.add(flashSphere);

// a visible sun above the leaf once the light beat runs
const leafSun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), M(0xffc63c, { emissive: 0xffb62e, emissiveIntensity: 1.1 }));
leafSun.position.set(0.7, 1.9, -0.4);;

/* ---------- one carbon we follow (gold) ---------- */
function glowTexture(color) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, color); g.addColorStop(0.45, color + 'aa'); g.addColorStop(1, color + '00');
  cx.fillStyle = g; cx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
const goldC = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 12), M(0xffc93c, { emissive: 0xb57a10, emissiveIntensity: 0.9 }));
const goldHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#ffd25e'), transparent: true, opacity: 0.9, depthTest: false }));
goldHalo.scale.setScalar(0.42); goldHalo.renderOrder = 9;
goldC.add(goldHalo); goldC.visible = false;
leafG.add(goldC);
const GOLD_VERTEX = V(Math.cos(Math.PI / 3) * 0.16, Math.sin(Math.PI / 3) * 0.16, 0.05);
const heroCo2Pos = V(0, 0, 0).copy(co2[0].rest);

/* ---------- in-scene labels: each appears only after its idea has been felt ---------- */
function textTexture(text) {
  const pad = 22, fs = 40;
  const cv = document.createElement('canvas'); const cx = cv.getContext('2d');
  cx.font = `600 ${fs}px 'Fraunces', Georgia, serif`;
  const w = Math.ceil(cx.measureText(text).width) + pad * 2, h = Math.round(fs + pad * 1.6);
  cv.width = w; cv.height = h;
  cx.fillStyle = 'rgba(255,250,238,.94)'; cx.strokeStyle = 'rgba(122,90,40,.4)'; cx.lineWidth = 2.5;
  cx.beginPath();
  if (cx.roundRect) cx.roundRect(2, 2, w - 4, h - 4, h / 2 - 2); else cx.rect(2, 2, w - 4, h - 4);
  cx.fill(); cx.stroke();
  cx.font = `600 ${fs}px 'Fraunces', Georgia, serif`; cx.fillStyle = '#4a3419'; cx.textBaseline = 'middle';
  cx.fillText(text, pad, h / 2 + 2);
  const tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4; return { tx, aspect: w / h };
}
function makeLabel(text, hWorld = 0.17) {
  const { tx, aspect } = textTexture(text);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, opacity: 0, depthTest: false }));
  sp.scale.set(hWorld * aspect, hWorld, 1); sp.userData.base = sp.scale.clone(); sp.renderOrder = 10; sp.visible = false;
  return sp;
}
const labels = {
  stomata: makeLabel('stomata: the doors'),
  co2: makeLabel('carbon dioxide'),
  waterTube: makeLabel('water tube'),
  chloro: makeLabel('chloroplast'),
  oxygen: makeLabel('oxygen out'),
  sugar: makeLabel('sugar'),
  sugarTube: makeLabel('sugar tube'),
  gold: makeLabel('one carbon we follow'),
  goldWood: makeLabel('that carbon is wood now')
};
labels.stomata.position.set(STOMA_X[0], -1.14, 0.55); leafG.add(labels.stomata);
labels.co2.position.set(co2[1].rest.x, co2[1].rest.y - 0.24, co2[1].rest.z + 0.3); leafG.add(labels.co2);
labels.waterTube.position.set(-1.45, 0.32, 0.25); leafG.add(labels.waterTube);
labels.chloro.position.set(HERO.x + 0.1, HERO.y + 0.52, HERO.z + 0.35); leafG.add(labels.chloro);
labels.oxygen.position.set(STOMA_X[1] + 0.25, -1.35, 0.55); leafG.add(labels.oxygen);
labels.sugar.position.set(SUG_REST.x + 0.42, SUG_REST.y + 0.3, SUG_REST.z); leafG.add(labels.sugar);
labels.sugarTube.position.set(-1.85, -0.34, 0.25); leafG.add(labels.sugarTube);
scene3.add(labels.gold);
scene3.add(labels.goldWood);
leafG.position.set(0, 0, 0);

/* =====================================================================
   WOOD SCENE : a trunk slice with rings
   ===================================================================== */
const woodG = new THREE.Group(); scene3.add(woodG);
const logG = new THREE.Group(); logG.rotation.x = Math.PI / 2; woodG.add(logG);
const RINGS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5];
const ringCols = [0x8d5e3b, 0xd9b27c, 0xb9895a, 0xd9b27c, 0xb9895a, 0xd9b27c];
RINGS.forEach((r, k) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.2 + (5 - k) * 0.035 + 0.07, 36), M(ringCols[k])); logG.add(c); });
logG.children.reverse();
const newWood = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.18, 40), M(0xa8764a, { emissive: 0x6a3a10, emissiveIntensity: 0.35 }));
const bark = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.12, 40), M(0x4a3322));
logG.add(bark, newWood);
// draw order: outer thin ones must sit under inner ones; bark/newWood are shorter so inner rings show through at faces
const woodSugars = []; for (let b = 0; b < 8; b++) { const g = makeSugar(); woodG.add(g); woodSugars.push(g); }
woodG.rotation.y = 0;
const woodStart = [], woodEnd = [];
for (let b = 0; b < 8; b++) { const a = -0.9 + (b / 7) * 1.8; woodStart.push(V(Math.sin(a) * 1.3 + 0.1, 2.35 + (b % 3) * 0.12, 0.2)); woodEnd.push(V(Math.sin(a) * 1.55, Math.cos(a) * 1.55, 0.7)); }

/* =====================================================================
   BEATS
   ===================================================================== */
const KEYS = ['grow', 'door', 'co2', 'water', 'light', 'split', 'make', 'flow', 'wood'];
const CAM = {
  tree: { dir: V(0, 0.12, 1), halfW: 2.4, halfH: 3.45 },
  leaf: { dir: V(0.1, 0.08, 1), halfW: 2.3, halfH: 1.65 },
  wood: { dir: V(0.1, 0.14, 1), halfW: 2.3, halfH: 2.5 }
};
const BEATS = [
  { scene: 'tree', key: 'grow', dur: 4600, label: 'Let five years pass',
    pre: 'A sapling in a pot of soil. In five years it will gain a huge amount of wood. <span class="q">Where does all that wood come from?</span>',
    post: 'Heaps of new wood, yet the soil under it barely shrank. So the wood is <b>not made of soil</b>. Then from where? Let\u2019s shrink into a leaf and watch.', cam: [0, 2.0, 0] },
  { scene: 'leaf', key: 'co2', dur: 3800, label: 'Open the doors',
    pre: 'Inside a leaf now. Its underside has tiny shut doors, and the air outside holds invisible bits. <span class="q">Could the air be feeding the tree?</span>',
    post: 'The doors swing open and air bits drift in. Each bit is one grey carbon holding two red oxygens: <b>carbon dioxide</b>. One carbon is painted gold so we can follow it. The doors are <b>stomata</b>.', cam: [-0.55, 0.2, 0] },
  { scene: 'leaf', key: 'water', dur: 3600, label: 'Let the water climb',
    pre: 'Air bits alone can\u2019t build wood. <span class="q">What else flows into a leaf?</span>',
    post: '<b>Water</b>: one red oxygen carrying two white hydrogens. The roots drink it and it climbs the stalk in its own thin tube. Air and water are inside now, but nothing happens yet.', cam: [-0.55, 0.2, 0] },
  { scene: 'leaf', key: 'light', dur: 3200, label: 'Switch on the sun',
    pre: 'Air and water sit side by side, and nothing happens. <span class="q">What are they waiting for?</span>',
    post: '<b>Sunlight</b>. It lands on tiny green specks inside the cells, the <b>chloroplasts</b>, and they catch its energy.', cam: [-0.55, 0.5, 0] },
  { scene: 'leaf', key: 'split', dur: 4200, label: 'Split the water',
    pre: 'The speck has caught light, with air bits and water at hand. <span class="q">What does it do with the water?</span>',
    post: 'It uses the light\u2019s energy to <b>split water apart</b>. The white hydrogens stay as building material. The red oxygens pair up and slip out the doors: that leftover is the <b>oxygen</b> we breathe.', cam: [-0.55, 0.2, 0] },
  { scene: 'leaf', key: 'make', dur: 5200, label: 'Build the sugar',
    pre: 'Hydrogen waits, and the air bits are still here. <span class="q">What does the leaf build, and from what?</span>',
    post: 'The grey carbons leave their air bits and join the white hydrogens to build <b>sugar</b>. Watch the gold carbon: a moment ago it was air outside the leaf. Now it is food.', cam: [-0.55, 0.2, 0] },
  { scene: 'leaf', key: 'flow', dur: 5000, label: 'Send the sugar',
    pre: 'The trunk and roots sit in the dark and cannot make sugar. <span class="q">How do they eat?</span>',
    post: 'Sugar flows down its own tube toward trunk and roots, and the gold carbon rides along. The leaf keeps making more.', cam: [-0.55, 0.2, 0] },
  { scene: 'wood', key: 'wood', dur: 5200, label: 'Let a year pass',
    pre: '<span class="q">What does the trunk do with all that sugar?</span>',
    post: 'It stacks the sugar into wood, ring by ring, and the gold carbon is locked in. Most of the tree is <b>carbon that used to be air</b>, joined with water\u2019s parts, built by light.', cam: [0, 0.3, 0] }
];

function stateFor(i, a) {
  const s = { grow: 0, door: 0, co2: 0, water: 0, light: 0, split: 0, make: 0, flow: 0, wood: 0, wait: i >= 2 ? 1 : 0 };
  for (let j = 0; j < i; j++) { if (j === 1) { s.door = 1; s.co2 = 1; } else s[BEATS[j].key] = 1; }
  const e = ease(a);
  if (i === 1) { s.door = ease(seg(a, 0, 0.3)); s.co2 = ease(seg(a, 0.2, 1)); } else s[BEATS[i].key] = e;
  const b = BEATS[i];
  s.tx = b.cam[0]; s.ty = b.cam[1]; s.tz = b.cam[2]; s.zoom = 1;
  return s;
}

const S = { ...stateFor(0, 0) };
let T = { ...S };
const NUMKEYS = [...KEYS, 'wait', 'tx', 'ty', 'tz', 'zoom'];
let sceneName = 'tree';
let cur = 0, done = false, busy = false, acting = false, actStart = 0, actDur = 1, actA = 0;

/* ---------- view ---------- */
let yaw = 0, pitch = 0, dragging = false, lx = 0, ly = 0;
renderer.domElement.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; renderer.domElement.setPointerCapture?.(e.pointerId); });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  yaw = Math.max(-0.7, Math.min(0.7, yaw + (e.clientX - lx) * 0.006));
  pitch = Math.max(-0.25, Math.min(0.35, pitch + (e.clientY - ly) * 0.004)); lx = e.clientX; ly = e.clientY;
});
const endDrag = () => { dragging = false; };
renderer.domElement.addEventListener('pointerup', (e) => {
  endDrag();
  if (Math.hypot(e.clientX - lx, e.clientY - ly) < 8 && !done && !busy) {
    showHint('Press \u201C' + BEATS[cur].label + '\u201D \u2014 the big button below'); pokeButton();
  }
});
renderer.domElement.addEventListener('pointercancel', endDrag);

/* frame the teaching object in the open area between the hud and the dock:
   measure the real overlays instead of guessing a fixed shift (desktop audit:
   the fixed fraction let the pot sink behind the callout/dock) */
const OA = { top: 70, bottom: 570, h: 500 };
function measureOpen() {
  const h = window.innerHeight;
  const hudR = document.getElementById('hud').getBoundingClientRect();
  const dockR = document.getElementById('dock').getBoundingClientRect();
  OA.top = Math.max(0, hudR.bottom, sceneName === 'leaf' ? legendEl.getBoundingClientRect().bottom : 0) + 16;
  OA.bottom = Math.min(h, dockR.top) - 16;
  OA.h = Math.max(140, OA.bottom - OA.top);
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h); camera.aspect = w / h;
  measureOpen();
  const shift = h / 2 - (OA.top + OA.bottom) / 2; // positive shift moves the picture up
  camera.setViewOffset(w, h, 0, shift, w, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(document.getElementById('dock'));
function scaleLabels() {
  const f = window.innerWidth <= 350 ? 1.5 : 1;
  Object.values(labels).forEach((sp) => { if (sp.userData.base) sp.scale.copy(sp.userData.base).multiplyScalar(f); });
}
window.addEventListener('resize', scaleLabels);
new ResizeObserver(scaleLabels).observe(document.getElementById('dock'));
resize();
scaleLabels();

function placeCamera() {
  const f = CAM[sceneName];
  const th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const thV = th * (OA.h / Math.max(1, window.innerHeight)); // the object gets the open band, not the full canvas
  let dist = Math.max(f.halfH / thV, f.halfW / (th * camera.aspect)) * S.zoom;
  const aspectNow = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspectNow < 0.75) dist *= 1.08; // retain the full teaching object on tall phones
  const dir = f.dir.clone().normalize();
  const e = new THREE.Euler(-pitch, yaw, 0, 'YXZ'); dir.applyEuler(e);
  const t = V(S.tx, S.ty, S.tz);
  camera.position.copy(t).addScaledVector(dir, dist);
  camera.lookAt(t);
}

/* ---------- world update ---------- */
function updateWorld(time) {
  treeG.visible = sceneName === 'tree'; leafG.visible = sceneName === 'leaf'; woodG.visible = sceneName === 'wood';
  const idle = reduced ? 0 : 1;
  legendEl.classList.toggle('off', sceneName !== 'leaf');
  legendEl.setAttribute('aria-hidden', String(sceneName !== 'leaf'));
  if (treeG.visible) {
    const g = ease(S.grow);
    const h = 0.7 + 2.9 * g, r = 0.16 + 0.52 * g;
    trunk.scale.set(r, h, r);
    crown.position.y = h * 0.95 + 0.1; crown.scale.setScalar(0.3 + 1.1 * g);
    soil.position.y = SOIL_TOP - 0.45 - 0.07 * S.grow;
  }
  if (leafG.visible) updateLeaf(time, idle);
  if (woodG.visible) updateWood(time, idle);
  updateGold(time, idle);
  const lt = sceneName === 'leaf' ? S.light : 1;
  const night = document.documentElement.dataset.theme === 'dark';
  sun.intensity = (sceneName === 'leaf' ? 0.7 + 1.0 * lt : 1.45) * (night ? 1.12 : 1);
  hemi.intensity = (sceneName === 'leaf' ? 1.0 + 0.35 * lt : 1.25) * (night ? 1.05 : 1);
}

const goldPosTmp = V(0, 0, 0);
function updateGold(time, idle) {
  const haloPulse = 0.38 + (reduced ? 0 : 0.07 * Math.sin(time * 2.2));
  goldHalo.scale.setScalar(haloPulse);
  if (S.co2 < 0.95) { goldC.visible = false; labels.gold.visible = false; labels.goldWood.visible = false; return; }
  goldC.visible = true;
  const m = S.make;
  if (sceneName === 'leaf') {
    if (m < 0.8) {
      if (goldC.parent !== leafG) leafG.add(goldC);
      const leave = ease(seg(m, 0.05, 0.4));
      const toSugar = ease(seg(m, 0.5, 0.78));
      goldPosTmp.copy(heroCo2Pos).lerp(HERO, leave).lerp(V(SUG_REST.x + 0.08, SUG_REST.y + 0.14, SUG_REST.z + 0.05), toSugar);
      goldC.position.copy(goldPosTmp);
      goldC.scale.setScalar(1 - 0.25 * toSugar);
      labels.gold.position.copy(goldC.position).add(V(0.35, 0.24, 0.15));
    } else {
      if (goldC.parent !== sugars[0]) { sugars[0].add(goldC); goldC.position.copy(GOLD_VERTEX); goldC.scale.setScalar(1); }
      labels.gold.position.copy(goldC.getWorldPosition(goldPosTmp)).add(V(0.3, 0.26, 0.15));
    }
  } else if (sceneName === 'wood') {
    if (S.wood < 0.82) {
      if (goldC.parent !== woodSugars[0]) { woodSugars[0].add(goldC); goldC.position.copy(GOLD_VERTEX); goldC.scale.setScalar(1); }
      labels.gold.position.copy(goldC.getWorldPosition(goldPosTmp)).add(V(0.25, 0.3, 0.15));
    } else {
      if (goldC.parent !== woodG) { woodG.add(goldC); goldC.position.copy(woodEnd[0]).add(V(0, 0, 0.12)); goldC.scale.setScalar(0.8); }
    }
  }
  const base = ease(seg(S.co2, 0.85, 1));
  labels.gold.material.opacity = sceneName === 'wood' ? (S.wood < 0.82 ? base : 0) : base;
  labels.goldWood.position.copy(goldC.getWorldPosition(goldPosTmp)).add(V(0.1, 0.3, 0.1));
  labels.goldWood.material.opacity = sceneName === 'wood' ? ease(seg(S.wood, 0.85, 1)) : 0;
  labels.gold.visible = labels.gold.material.opacity > 0.02;
  labels.goldWood.visible = labels.goldWood.material.opacity > 0.02;
}

function updateLeaf(time, idle) {
  guards.forEach((g) => { g.position.x = g.userData.sx + g.userData.side * (0.14 + 0.17 * S.door); });
  // water is split in the split beat, sugar assembled in the make beat
  const m = S.make;
  const sp = S.split;
  co2.forEach((c) => {
    const e = clamp01((S.co2 - (c.i / N_CO2) * 0.6) / 0.4);
    const p = along(c.path, ease(e));
    const bob = idle * Math.sin(time * 1.1 + c.i * 1.7);
    p.y += bob * 0.04; p.x += idle * Math.sin(time * 0.6 + c.i * 2.1) * 0.04;
    let sc = 1;
    if (c.i < 5) { const k = ease(seg(m, 0.05 + c.i * 0.05, 0.5 + c.i * 0.05)); p.lerp(HERO, k); sc = 1 - ease(seg(k, 0.6, 1)); }
    c.g.position.copy(p); c.g.scale.setScalar(Math.max(0.0001, sc)); c.g.visible = sc > 0.02;
    c.g.rotation.x += idle * 0.004;
    if (c.i === 0) heroCo2Pos.copy(p);
  });
  water.forEach((w) => {
    const e = clamp01((S.water - (w.j / N_W) * 0.5) / 0.5);
    const p = along(w.path, ease(e));
    p.y += idle * Math.sin(time * 1.3 + w.j) * 0.02;
    let sc = 1;
    if (w.j < 3) { const k = ease(seg(sp, 0.05 + w.j * 0.08, 0.5 + w.j * 0.08)); p.lerp(HERO, k); sc = 1 - ease(seg(k, 0.55, 1)); }
    w.m.position.copy(p); w.m.scale.setScalar(Math.max(0.0001, sc));
    w.m.visible = sc > 0.02 && (S.wait > 0.5 || e > 0.001);
  });
  // freed hydrogens hover at the chloroplast, then join the sugar being built
  hydrogens.forEach((h) => {
    const born = ease(seg(sp, 0.35 + h.k * 0.04, 0.6 + h.k * 0.04));
    const join = ease(seg(m, 0.35 + h.k * 0.03, 0.68 + h.k * 0.03));
    const ang = h.off + (idle ? time * 0.5 : 0);
    const p = V(HERO.x + Math.cos(ang) * 0.34, HERO.y + Math.sin(ang) * 0.22, HERO.z + 0.15).lerp(SUG_REST, join);
    const sc = born * (1 - join);
    h.m.position.copy(p); h.m.scale.setScalar(Math.max(0.0001, sc)); h.m.visible = sc > 0.02;
  });
  // light
  const L = S.light;
  beams.forEach((b, k) => { b.material.opacity = L * (0.1 + idle * 0.03 * Math.sin(time * 1.5 + k)); b.visible = L > 0.01; });
  for (let p = 0; p < N_PH; p++) {
    const d = phData[p];
    const f = idle ? (time * 0.25 + d.off) % 1 : d.off;
    dummy.position.set(d.x, lerp(2.3, 1.0, f), d.z); dummy.scale.setScalar(L > 0.01 ? L : 0.0001); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); photons.setMatrixAt(p, dummy.matrix);
  }
  photons.instanceMatrix.needsUpdate = true;
  const flash = Math.sin(Math.PI * seg(sp, 0.3, 0.6));
  const flash2 = Math.sin(Math.PI * seg(m, 0.4, 0.75));
  chloroMat.emissiveIntensity = 0.12 + 0.75 * L + 0.4 * flash + 0.3 * flash2;
  hero.material.emissiveIntensity = 0.2 + 1.0 * L + 1.6 * Math.max(flash, flash2);
  flashSphere.scale.setScalar(0.1 + 0.55 * Math.max(seg(sp, 0.3, 0.6), seg(m, 0.4, 0.75)));
  flashSphere.material.opacity = 0.45 * Math.max(flash, flash2);
  flashLight.position.copy(HERO).add(V(0, 0, 0.6)); flashLight.intensity = 4 * flash + 3 * flash2;
  leafSun.visible = L > 0.02; leafSun.scale.setScalar(0.4 + 0.6 * ease(L));
  labels.stomata.material.opacity = ease(seg(S.co2, 0.78, 0.97)) * (1 - ease(seg(m, 0.05, 0.4)));
  labels.co2.material.opacity = ease(seg(S.co2, 0.82, 1)) * (1 - ease(seg(m, 0.05, 0.3)));
  labels.waterTube.material.opacity = ease(seg(S.water, 0.78, 0.97)) * (1 - ease(seg(sp, 0.5, 0.95)));
  labels.chloro.material.opacity = ease(seg(S.light, 0.7, 0.95)) * (1 - ease(seg(S.flow, 0.1, 0.5)));
  labels.oxygen.material.opacity = ease(seg(sp, 0.85, 1)) * (1 - ease(seg(m, 0.4, 0.8)));
  labels.sugar.material.opacity = ease(seg(m, 0.85, 1)) * (1 - ease(seg(S.flow, 0.1, 0.45)));
  labels.sugarTube.material.opacity = ease(seg(S.flow, 0.45, 0.8));
  for (const k of ['stomata', 'co2', 'waterTube', 'chloro', 'oxygen', 'sugar', 'sugarTube']) labels[k].visible = labels[k].material.opacity > 0.02;
  // sugar
  const F = S.flow;
  sugars.forEach((g, s) => {
    let p, sc;
    if (s === 0) {
      const born = ease(seg(m, 0.55, 0.85));
      if (F <= 0) { p = SUG_REST.clone(); sc = born; }
      else { const e = F < 1 ? clamp01((F - 0.0) / 0.55) : null; p = F < 1 ? along(SUG_PATH, ease(e)) : null; }
    }
    if (s > 0 || F > 0) {
      let e;
      if (F >= 1) e = idle ? (time * 0.09 + s / N_SUG) % 1 : (s + 0.5) / (N_SUG + 0.5);
      else e = clamp01((F - s * 0.1) / 0.5);
      p = along(SUG_PATH, ease(e));
      sc = 0.001 + 0.001; if (F > 0 && (e > 0 || F >= 1)) sc = clamp01(e / 0.12);
      if (s === 0) sc = 1;
    }
    const inTube = p.z < 0.2 && p.y < 0.1 && p.x < -0.5;
    g.position.copy(p); g.scale.setScalar(Math.max(0.0001, (inTube ? 0.55 : 1) * sc)); g.rotation.set(0, 0, idle * time * 0.3 * (s % 2 ? 1 : -1)); g.visible = sc > 0.02;
    if (s === 0 && F <= 0) g.rotation.z = idle * time * 0.3;
  });
  // oxygen pairs form from the split water and slip out the doors
  o2s.forEach((o, k) => {
    const e = clamp01((sp - 0.5 - k * 0.06) / 0.32);
    const p = along(o.path, ease(e));
    if (e >= 1) { p.y += idle * Math.sin(time * 0.9 + k) * 0.05; p.x += idle * Math.sin(time * 0.5 + k * 2) * 0.05; }
    const fade = 1 - seg(e, 0.72, 0.97);
    o.g.children.forEach((c) => { c.material.opacity = fade; });
    o.g.position.copy(p); o.g.visible = e > 0.001 && fade > 0.02; o.g.scale.setScalar(clamp01(e / 0.08) || 0.0001);
  });
}

function updateWood(time, idle) {
  const w = ease(S.wood);
  const r = lerp(1.5, 1.85, w);
  newWood.scale.set(r, 1, r); bark.scale.set(r + 0.1 + 0.05 * w, 1, r + 0.1 + 0.05 * w);
  newWood.visible = w > 0.001;
  newWood.material.emissiveIntensity = 0.35 * (1 - w) + 0.05;
  woodSugars.forEach((g, b) => {
    const e = clamp01((S.wood - b * 0.05) / 0.5);
    const p = along([woodStart[b], woodEnd[b]], ease(e));
    if (e <= 0 && idle) p.y += Math.sin(time * 1.2 + b) * 0.06;
    g.position.copy(p); g.rotation.set(0, 0, idle * time * 0.3 + b);
    const sc = 0.9 * (1 - ease(seg(e, 0.8, 1))); g.scale.setScalar(Math.max(0.0001, sc)); g.visible = sc > 0.02;
  });
  woodG.rotation.y = idle * Math.sin(time * 0.25) * 0.05;
}

/* Preserve semantic atom colors; change leaf/wood materials and the light rig. */
const themeMaterials = new Map();
[treeG, leafG, woodG].forEach(g => g.traverse(o => {
  const ms = Array.isArray(o.material) ? o.material : [o.material];
  ms.forEach(m => { if (m?.isMeshStandardMaterial && !themeMaterials.has(m)) themeMaterials.set(m, {color:m.color.clone(),roughness:m.roughness}); });
}));
const themeButton = document.getElementById('btnTheme');
function applyTheme(night) {
  document.documentElement.dataset.theme = night ? 'dark' : 'light';
  themeButton.textContent = night ? 'Light' : 'Dark';
  themeButton.setAttribute('aria-label', night ? 'Switch to Light' : 'Switch to Dark');
  themeButton.setAttribute('aria-pressed', String(night));
  hemi.color.set(night ? 0xcbdcce : 0xfff4e0);
  hemi.groundColor.set(night ? 0x607256 : 0x9a8a70);
  ground.scale.set(0.7,1,0.7);
  sun.color.set(night ? 0xffd89b : 0xfff0d0);
  themeMaterials.forEach((base,m) => {
    m.color.copy(base.color);
    // Only natural surfaces change. Molecules and the gold tracking atom keep their code.
    if ([skinMat,cellMat,chloroMat,pot.material,rim.material,soil.material,trunk.material,ground.material].includes(m)) {
      if (night) m.color.multiplyScalar(m === ground.material ? 0.3 : m === chloroMat ? 1.08 : 1);
      m.roughness = night ? Math.min(1,base.roughness + 0.1) : base.roughness;
    }
  });
}
applyTheme(document.documentElement.dataset.theme === 'dark');
themeButton.addEventListener('click', () => {
  const night = document.documentElement.dataset.theme !== 'dark';
  applyTheme(night);
  try { localStorage.setItem('leaf-theme',night ? 'dark' : 'light'); } catch {}
});

/* ---------- UI ---------- */
const $ = (id) => document.getElementById(id);
const callout = $('callout'), calloutText = $('calloutText'), btnNext = $('btnNext'), nextLabel = $('nextLabel'), btnBack = $('btnBack'), btnReset = $('btnReset'), btnInfo = $('btnInfo'), veil = $('veil'), dotsEl = $('dots');
/* guide layer: spotlight on the one control, plain-words nudge when idle or lost */
const hintEl = $('hint'); let nudgeT = 0;
function showHint(msg) { hintEl.textContent = msg; hintEl.classList.add('show'); }
function hideHint() { hintEl.classList.remove('show'); }
function pokeButton() {}
function armNudge() { clearTimeout(nudgeT); }
BEATS.forEach(() => dotsEl.appendChild(document.createElement('i')));
let capTimer = 0;
function setCaption(html, instant) {
  clearTimeout(capTimer);
  if (instant || reduced) { calloutText.innerHTML = html; callout.classList.remove('fade'); return; }
  callout.classList.add('fade');
  capTimer = setTimeout(() => { calloutText.innerHTML = html; callout.classList.remove('fade'); }, 260);
}
function refreshUI(instant) {
  const b = BEATS[cur];
  setCaption(done ? b.post : b.pre, instant);
  const last = cur === BEATS.length - 1;
  nextLabel.textContent = !done ? b.label : last ? 'Start again' : 'Next';
  if (busy && document.activeElement === btnNext) (acting ? btnReset : btnInfo).focus();
  btnNext.hidden = busy;
  btnBack.hidden = busy || (cur === 0 && !done);
  btnReset.hidden = busy && !acting;
  btnNext.classList.toggle('cue', !done && !busy);
  hideHint(); armNudge();
  [...dotsEl.children].forEach((d, i) => { d.className = i < cur || (i === cur && done) ? 'done' : ''; if (i === cur) d.className = 'now'; });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));

function snapTo(i, a) {
  cur = i; done = a >= 1; T = stateFor(i, a); Object.assign(S, T);
  sceneName = BEATS[i].scene;
}
async function swapScene(toScene, dolly) {
  if (sceneName === toScene) return;
  if (!reduced) {
    if (dolly) { T.zoom = 0.4; T.ty = 2.7; }
    veil.classList.add('on'); await sleep(600);
  }
  sceneName = toScene;
  if (!reduced) { await sleep(60); veil.classList.remove('on'); }
}
async function goTo(i, a) {
  busy = true; refreshUI();
  const fromScene = sceneName; const toScene = BEATS[i].scene;
  if (fromScene !== toScene) {
    await swapScene(toScene, fromScene === 'tree' && toScene === 'leaf');
    cur = i; done = a >= 1; T = stateFor(i, a); Object.assign(S, T);
  } else { cur = i; done = a >= 1; T = stateFor(i, a); if (reduced) Object.assign(S, T); }
  busy = false; refreshUI(); resize();
}
function runAction() {
  busy = true; acting = true; actStart = performance.now(); actDur = reduced ? 1 : BEATS[cur].dur; refreshUI();
}
function finishAction() {
  acting = false; busy = false; done = true; actA = 1; T = stateFor(cur, 1); Object.assign(S, T); refreshUI();
}
btnNext.addEventListener('click', () => {
  if (busy || btnNext.hidden) return;
  if (!done) runAction();
  else if (cur < BEATS.length - 1) goTo(cur + 1, 0);
  else goTo(0, 0);
});
btnBack.addEventListener('click', () => {
  if (busy) return;
  if (done) goTo(cur, 0);
  else if (cur > 0) goTo(cur - 1, 1);
});
btnReset.addEventListener('click', () => { if (!busy || acting) { acting = false; busy = false; goTo(0, 0); } });
const sheet = $('sheet');
let priorFocus = null;
function closeSheet() { sheet.hidden = true; if (priorFocus && !priorFocus.hidden) priorFocus.focus(); else btnInfo.focus(); }
btnInfo.addEventListener('click', () => { priorFocus = document.activeElement; sheet.hidden = false; $('sheetCard').scrollTop = 0; $('sheetCard').focus({preventScroll:true}); });
$('btnCloseSheet').addEventListener('click', closeSheet);
sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });
sheet.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeSheet(); e.preventDefault(); }
  if (e.key === 'Tab') {
    const a = [...sheet.querySelectorAll('a,button')], i = a.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { a[a.length - 1].focus(); e.preventDefault(); }
    else if (!e.shiftKey && i === a.length - 1) { a[0].focus(); e.preventDefault(); }
  }
});

/* ---------- loop ---------- */
let last = performance.now();
// keep in-scene labels fully inside the viewport at every size: clamp each label's
// center along the camera-right axis so the sprite never crosses the screen edge
const _v = new THREE.Vector3(), _dir = new THREE.Vector3(), _right = new THREE.Vector3(), _off = new THREE.Vector3(), _p = new THREE.Vector3();
function clampLabels() {
  const th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  camera.getWorldDirection(_dir);
  _right.setFromMatrixColumn(camera.matrixWorld, 0);
  for (const sp of Object.values(labels)) {
    if (!sp.userData.pos) sp.userData.pos = sp.position.clone();
    sp.position.copy(sp.userData.pos);
    sp.updateWorldMatrix(true, false);
    sp.getWorldPosition(_v);
    const d = camera.position.distanceTo(_v);
    const halfW = th * d * camera.aspect * 0.94;
    const hw = sp.scale.x / 2;
    const max = Math.max(0, halfW - hw);
    _off.copy(_v).sub(camera.position);
    const along = _off.dot(_dir);
    _off.addScaledVector(_dir, -along); // offset from the view axis
    const x = _off.dot(_right);
    if (Math.abs(x) > max) {
      const shift = -Math.sign(x) * (Math.abs(x) - max);
      _p.copy(_v).addScaledVector(_right, shift);
      sp.parent.updateWorldMatrix(true, false);
      sp.position.copy(sp.parent.worldToLocal(_p));
    }
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (acting) {
    const a = clamp01((now - actStart) / actDur); actA = a;
    const t2 = stateFor(cur, a);
    for (const k of KEYS) S[k] = t2[k];
    S.wait = t2.wait;
    for (const k of ['tx', 'ty', 'tz', 'zoom']) S[k] += (T[k] - S[k]) * Math.min(1, dt * 6);
    if (a >= 1) finishAction();
  } else {
    const r = reduced ? 1 : Math.min(1, dt * 5);
    for (const k of NUMKEYS) S[k] += (T[k] - S[k]) * r;
  }
  if (!dragging && !reduced) { yaw *= 1 - Math.min(1, dt * 0.8); pitch *= 1 - Math.min(1, dt * 0.8); }
  updateWorld(now / 1000);
  placeCamera();
  // Teaching names are readable DOM text in the caption, never tiny sprite text.
  Object.values(labels).forEach(sp => { sp.visible = false; });
  renderer.render(scene3, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Optional deep link for testing frames, e.g. index.html#beat=3&a=1
const hp = new URLSearchParams(location.hash.slice(1));
if (hp.has('beat')) { snapTo(Math.min(BEATS.length - 1, +hp.get('beat') || 0), +(hp.get('a') ?? 0)); }
refreshUI(true);

// Read-only verification hooks, no progression bypass.
Object.defineProperty(window, '__leaf', { value:Object.freeze({
  state:()=>({cur,done,busy,acting,scene:sceneName}),
  stats:()=>({...renderer.info.render}),
  labels:()=>Object.values(labels).filter(sp=>sp.visible).length
}) });
