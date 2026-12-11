import { Sequence } from './sequence.mjs';
import {WebGLRenderer, SRGBColorSpace, Scene, PerspectiveCamera, Vector3, HemisphereLight, DirectionalLight, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, MeshStandardMaterial, CanvasTexture, Mesh, PlaneGeometry, MeshBasicMaterial, Sprite, SpriteMaterial, AdditiveBlending, Raycaster, Vector2, Shape, Path, Group, ExtrudeGeometry, CylinderGeometry, SphereGeometry, IcosahedronGeometry, TorusGeometry, CircleGeometry, DoubleSide} from './vendor/three.js';

var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)"),
  prefersReducedMotion = motionQuery.matches,
  params = new URLSearchParams(location.search),
  reducedMotion = prefersReducedMotion || params.get("nofx") === "1";
reducedMotion && document.body.classList.add("nofx");
motionQuery.addEventListener("change", i => {
  prefersReducedMotion = i.matches, reducedMotion = prefersReducedMotion || params.get("nofx") === "1", document.body.classList.toggle("nofx", reducedMotion);
});
var stage = document.getElementById("stage"),
  renderer = new WebGLRenderer({
    antialias: !0,
    alpha: !0
  });
function refreshResolution(){
  const ratio=devicePixelRatio*(window.visualViewport?.scale||1);
  if(renderer.getPixelRatio()!==ratio){renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight);renderer.lastPaint=0;}
}
refreshResolution();
window.visualViewport?.addEventListener('resize',refreshResolution);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = 2;
renderer.shadowMap.autoUpdate = false;
stage.appendChild(renderer.domElement);
var scene = new Scene(),
  camera = new PerspectiveCamera(38, innerWidth / innerHeight, .1, 200),
  lookAt = new Vector3(0, .9, 0);
var hemiLight = new HemisphereLight(16246992, 2759696, .95);
scene.add(hemiLight);
var keyLight = new DirectionalLight(16767400, 1.35);
keyLight.position.set(-4.5, 6, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(512, 512);
Object.assign(keyLight.shadow.camera, {left:-6,right:6,top:7,bottom:-3,near:.5,far:25});
keyLight.shadow.bias = -.0003; keyLight.shadow.normalBias = .012;
keyLight.shadow.radius = 3;
keyLight.shadow.blurSamples = 8;
scene.add(keyLight);
var fillLight = new DirectionalLight(13685574, .45);
fillLight.position.set(5, 2, 4.5);
scene.add(fillLight);
var rimLight = new DirectionalLight(16763072, .8);
rimLight.position.set(-1.5, 5, -6);
scene.add(rimLight);
{
  let t = new Float32Array(720);
  for (let s = 0; s < 240; s++) t.set([(Math.random() - .5) * 14, Math.random() * 7 - 1, (Math.random() - .5) * 8], s * 3);
  let e = new BufferGeometry();
  e.setAttribute("position", new Float32BufferAttribute(t, 3));
  let n = new Points(e, new PointsMaterial({
    color: 16246472,
    size: .03,
    sizeAttenuation: !0,
    transparent: !0,
    opacity: .4
  }));
  n.name = "motes", scene.add(n);
}
// A small procedural studio environment puts broad reflected windows in the brass.
// It is generated locally, with no remote assets or requests.
{
 const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#d6dcec');g.addColorStop(.42,'#5f5140');g.addColorStop(.58,'#c5ac7c');g.addColorStop(1,'#30271e');x.fillStyle=g;x.fillRect(0,0,1024,512);
 const windowLight=(cx,cy,rx,ry,color)=>{x.save();x.translate(cx,cy);x.scale(rx,ry);const a=x.createRadialGradient(0,0,.1,0,0,1);a.addColorStop(0,color);a.addColorStop(.45,color);a.addColorStop(1,'rgba(255,250,229,0)');x.fillStyle=a;x.fillRect(-1,-1,2,2);x.restore();};
 windowLight(220,150,115,145,'rgba(255,250,232,1)');windowLight(760,190,70,175,'rgba(226,239,255,.9)');windowLight(980,270,120,35,'rgba(255,215,137,.7)');
 const env=new CanvasTexture(c);env.colorSpace=SRGBColorSpace;env.mapping=303;scene.environment=env;scene.environmentIntensity=1.1;
}
var materials = {
  brass: new MeshStandardMaterial({
    color: 14263135,
    metalness: .55,
    roughness: .35
  }),
  cream: new MeshStandardMaterial({
    color: 15260870,
    metalness: .1,
    roughness: .6
  }),
  wood: new MeshStandardMaterial({
    color: 9071173,
    roughness: .85
  }),
  stone: new MeshStandardMaterial({
    color: 10129280,
    roughness: .95
  }),
  amber: new MeshStandardMaterial({
    color: 15771196,
    roughness: .5,
    emissive: 3810312
  }),
  dark: new MeshStandardMaterial({
    color: 3811864,
    roughness: .9
  })
};
materials.standBase = new MeshStandardMaterial({color:0x3a2a18, roughness:.9});
function makeGearFaceTexture() {
  const cnv = document.createElement('canvas'); cnv.width = cnv.height = 512;
  const x = cnv.getContext('2d');
  let g = x.createRadialGradient(198, 182, 20, 256, 256, 258);
  g.addColorStop(0, '#fffdf6'); g.addColorStop(.3, '#f7efdd');
  g.addColorStop(.62, '#e4d8bf'); g.addColorStop(.86, '#bcae93'); g.addColorStop(1, '#948a76');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = 22; r < 250; r += 4 + rnd() * 6) {
    x.beginPath(); x.arc(256, 256, r, 0, Math.PI * 2);
    x.strokeStyle = `rgba(66,54,36,${.02 + rnd() * .04})`;
    x.lineWidth = .7 + rnd() * 1.7; x.stroke();
  }
  x.beginPath(); x.arc(256, 256, 233, 0, Math.PI * 2);
  x.strokeStyle = 'rgba(48,36,20,.4)'; x.lineWidth = 8; x.stroke();
  x.beginPath(); x.arc(256, 256, 224, 0, Math.PI * 2);
  x.strokeStyle = 'rgba(255,248,228,.2)'; x.lineWidth = 2.5; x.stroke();
  const rim = x.createLinearGradient(50, 30, 310, 340);
  rim.addColorStop(0, 'rgba(255,244,214,.32)'); rim.addColorStop(.45, 'rgba(255,244,214,0)');
  x.fillStyle = rim;
  x.beginPath(); x.arc(256, 256, 252, 0, Math.PI * 2); x.arc(256, 256, 200, 0, Math.PI * 2, !0); x.fill();
  const tex = new CanvasTexture(cnv); tex.colorSpace = SRGBColorSpace;
  return tex;
}
function makeWoodTexture() {
  const cnv = document.createElement('canvas'); cnv.width = 128; cnv.height = 256;
  const x = cnv.getContext('2d');
  let g = x.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, '#cbbcA2'.toLowerCase()); g.addColorStop(.5, '#e6dbc4'); g.addColorStop(1, '#c2b298');
  x.fillStyle = g; x.fillRect(0, 0, 128, 256);
  let seed = 13; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const px = rnd() * 128, dark = rnd() > .45;
    x.strokeStyle = dark ? `rgba(74,56,34,${.05 + rnd() * .09})` : `rgba(255,248,236,${.05 + rnd() * .06})`;
    x.lineWidth = .6 + rnd() * 1.8; x.beginPath(); x.moveTo(px, -8);
    for (let y = 0; y <= 264; y += 24) x.lineTo(px + Math.sin(y * .04 + i) * 3 + (rnd() - .5) * 4, y);
    x.stroke();
  }
  const tex = new CanvasTexture(cnv); tex.colorSpace = SRGBColorSpace; tex.wrapS = tex.wrapT = 1000;
  return tex;
}
function makeContactShadowTexture() {
  const cnv = document.createElement('canvas'); cnv.width = cnv.height = 128;
  const x = cnv.getContext('2d');
  const g = x.createRadialGradient(64, 64, 6, 64, 64, 64);
  g.addColorStop(0, 'rgba(24,15,6,.72)'); g.addColorStop(.55, 'rgba(24,15,6,.42)'); g.addColorStop(1, 'rgba(24,15,6,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new CanvasTexture(cnv);
}
const gearFaceTex = makeGearFaceTexture(), woodTex = makeWoodTexture();
materials.brassFace = new MeshStandardMaterial({color:0xe8c07e, map:gearFaceTex, metalness:.3, roughness:.48});
materials.brassSide = new MeshStandardMaterial({color:0xd0a25e, metalness:.5, roughness:.4});
materials.brassTrim = new MeshStandardMaterial({color:0xd9ab62, metalness:.55, roughness:.32});
materials.brassDark = new MeshStandardMaterial({color:0x8a6a34, metalness:.5, roughness:.42});
materials.axle = new MeshStandardMaterial({color:0xcfc7b8, metalness:.85, roughness:.26});
materials.woodGrain = new MeshStandardMaterial({color:0xb8905c, map:woodTex, roughness:.8});
for(const name of ['brass','wood','standBase','brassFace','brassSide','brassTrim','brassDark','axle','woodGrain']) materials[name].name = name;
function faceMaterialFor(R, unit) {
  const tex = gearFaceTex.clone(); tex.needsUpdate = !0;
  if (!unit) { tex.repeat.set(1 / (2 * R), 1 / (2 * R)); tex.offset.set(.5, .5); }
  const m = materials.brassFace.clone(); m.map = tex; m.name = 'brassFace';
  return m;
}
const themeButton = document.getElementById('theme-toggle');
function applyTheme(theme, persist = false) {
  const light = theme !== 'dark';
  document.documentElement.dataset.theme = light ? '' : 'dark';
  themeButton.setAttribute('aria-pressed', String(!light));
  themeButton.textContent = light ? '☾' : '☀';
  themeButton.title = light ? 'Switch to dark' : 'Switch to light';
  themeButton.setAttribute('aria-label', themeButton.title);
  function palette(m) {
    if(m.name === 'brass') {m.color.set(light ? 0xdfb271 : 0xd9a35f);m.metalness=light?.1:.55;m.roughness=light?.5:.35;}
    if(m.name === 'brassFace') {m.color.set(light ? 0xe8c07e : 0xd9a35f);m.metalness=light?.75:.8;m.roughness=light?.27:.26;}
    if(m.name === 'brassSide') {m.color.set(light ? 0xd0a25e : 0xa4743a);m.metalness=light?.5:.62;m.roughness=light?.4:.3;}
    if(m.name === 'brassTrim') {m.color.set(light ? 0xd9ab62 : 0xc19052);m.metalness=.8;m.roughness=.23;}
    if(m.name === 'brassDark') m.color.set(light ? 0x8a6a34 : 0x6f5226);
    if(m.name === 'axle') m.color.set(light ? 0xcfc7b8 : 0x9d9484);
    if(m.name === 'wood') m.color.set(light ? 0xb08a52 : 0x8a6a45);
    if(m.name === 'woodGrain') m.color.set(light ? 0xb8905c : 0x8a6a45);
    if(m.name === 'standBase') m.color.set(light ? 0xa9855a : 0x3a2a18);
    if(m.name === 'workshopFloor') m.color.set(light ? 0xd8c4a0 : 0x292015);
  }
  Object.values(materials).forEach(palette);
  scene.traverse(node => {if(node.material) (Array.isArray(node.material)?node.material:[node.material]).forEach(palette);});
  hemiLight.intensity=light?1.15:.8; keyLight.intensity=light?2.4:2;
  fillLight.intensity=light?.45:.3; rimLight.intensity=light?.8:.55;
  if(persist) try {localStorage.setItem('gt-theme', light?'light':'dark');} catch {}
}
let savedTheme; try {savedTheme=localStorage.getItem('gt-theme');} catch {}
applyTheme(savedTheme);
themeButton.addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark',true));
function makeShadow(i, t = .5) {
  let e = document.createElement("canvas");
  e.width = e.height = 128;
  let n = e.getContext("2d"),
    s = n.createRadialGradient(64, 64, 4, 64, 64, 64);
  s.addColorStop(0, `rgba(0,0,0,${t})`), s.addColorStop(1, "rgba(0,0,0,0)"), n.fillStyle = s, n.fillRect(0, 0, 128, 128);
  let r = new CanvasTexture(e),
    a = new Mesh(new PlaneGeometry(i * 2, i * 2), new MeshBasicMaterial({
      map: r,
      transparent: !0,
      depthWrite: !1
    }));
  return a.rotation.x = -Math.PI / 2, a;
}
function makeGlow(i = .5, t = "rgba(240,166,60,") {
  let e = document.createElement("canvas");
  e.width = e.height = 128;
  let n = e.getContext("2d"),
    s = n.createRadialGradient(64, 64, 2, 64, 64, 64);
  s.addColorStop(0, t + "0.9)"), s.addColorStop(.4, t + "0.28)"), s.addColorStop(1, t + "0)"), n.fillStyle = s, n.fillRect(0, 0, 128, 128);
  let r = new CanvasTexture(e);
  r.colorSpace = SRGBColorSpace;
  let a = new Sprite(new SpriteMaterial({
    map: r,
    transparent: !0,
    depthWrite: !1,
    blending: AdditiveBlending
  }));
  return a.scale.setScalar(i), a;
}
var ease = i => i * i * (3 - 2 * i),
  raycaster = new Raycaster(),
  pointerNDC = new Vector2();
function hitTest(i, t) {
  return pointerNDC.set(i.clientX / innerWidth * 2 - 1, -(i.clientY / innerHeight) * 2 + 1), raycaster.setFromCamera(pointerNDC, camera), raycaster.intersectObject(t, !0).length > 0;
}
function projectPoint(i) {
  let t = i.clone().project(camera);
  return {
    x: (t.x * .5 + .5) * innerWidth,
    y: (-t.y * .5 + .5) * innerHeight
  };
}
var cameraFrom = null,
  cameraTo = null,
  cameraProgress = 1,
  cameraDuration = 1.4,
  cameraReady = !1;
function moveCamera(i, t, e = 1.4) {
  if (!cameraReady || reducedMotion) {
    cameraReady = !0, camera.position.copy(i), lookAt.copy(t), cameraProgress = 1, cameraFrom = null;
    return;
  }
  cameraFrom = {
    p: camera.position.clone(),
    t: lookAt.clone()
  }, cameraTo = {
    p: i.clone(),
    t: t.clone()
  }, cameraProgress = 0, cameraDuration = e;
}
function updateCamera(i) {
  if (cameraProgress < 1 && cameraFrom && cameraTo) {
    cameraProgress = Math.min(1, cameraProgress + i / cameraDuration);
    let t = ease(cameraProgress);
    camera.position.lerpVectors(cameraFrom.p, cameraTo.p, t), lookAt.lerpVectors(cameraFrom.t, cameraTo.t, t);
  }
  camera.lookAt(lookAt);
}
var TAU = Math.PI * 2,
  toothPitch = .052,
  pitchRadius = i => toothPitch * i;
function gearShape(i) {
  let t = pitchRadius(i),
    e = .052,
    n = .044,
    s = t + e,
    r = t - n,
    a = new Shape(),
    o = i * 4;
  for (let l = 0; l < o; l++) {
    let h = Math.floor(l / 4),
      u = l % 4,
      d = h * TAU / i,
      p = [0, .28, .5, .78][u],
      g = [.28, .5, .78, 1][u],
      y = u === 1 || u === 2 ? s : r,
      m = u === 1 || u === 2 ? s : r,
      f = 3;
    for (let E = 0; E <= f; E++) {
      let S = d + (p + (g - p) * E / f) * TAU / i,
        _ = y + (m - y) * E / f,
        D = Math.cos(S) * _,
        A = Math.sin(S) * _;
      l === 0 && E === 0 ? a.moveTo(D, A) : a.lineTo(D, A);
    }
  }
  a.closePath();
  let c = new Path();
  c.absarc(0,0,Math.max(.05,r*.24),0,TAU,true);a.holes.push(c);
  if(i>=20){
    const inner=Math.max(.05,r*.24)+.17,outer=r*.79;
    for(let k=0;k<4;k++){
      const h=new Path(),center=k*TAU/4,half=.48;
      h.absarc(0,0,outer,center+half,center-half,true);
      h.lineTo(Math.cos(center-half)*inner,Math.sin(center-half)*inner);
      h.absarc(0,0,inner,center-half,center+half,false);h.closePath();a.holes.push(h);
    }
  }
  return a;
}
function makeGear({
  teeth: i,
  mat: t = materials.brass,
  dot: e = !0,
  peg: n = !1,
  thickness: s = .12
}) {
  let r = new Group(),
    tipR = pitchRadius(i) + .052,
    a = new ExtrudeGeometry(gearShape(i), {
      depth: s,
      bevelEnabled: !0,
      bevelThickness: .014,
      bevelSize: .012,
      bevelSegments: 3,
      curveSegments: 4
    });
  a.translate(0, 0, -s / 2);
  let o = new Mesh(a, [faceMaterialFor(tipR), materials.brassSide]);
  r.add(o);
  let c = pitchRadius(i),
    rootR = c - .044,
    holeR = Math.max(.05, rootR * .24),
    faceZ = s / 2 + .014,
    collar = new Mesh(new CylinderGeometry(holeR + .032, holeR + .042, .1, 24), materials.brassTrim);
  collar.rotation.x = Math.PI / 2, collar.position.z = faceZ + .05, r.add(collar);
  let step = new Mesh(new CylinderGeometry(holeR * .58 + .018, holeR * .58 + .018, .07, 20), materials.brassDark);
  step.rotation.x = Math.PI / 2, step.position.z = faceZ + .1 + .035, r.add(step);
  let bore = new Mesh(new CylinderGeometry(.04, .04, s + .2, 14), materials.dark);
  bore.rotation.x = Math.PI / 2, bore.position.z = .04, r.add(bore);
  let rear = new Mesh(new CylinderGeometry(.045, .045, .22, 14), materials.axle);
  rear.rotation.x = Math.PI / 2, rear.position.z = -s / 2 - .1, r.add(rear);
  let rearCollar = new Mesh(new TorusGeometry(.06, .017, 10, 22), materials.brassDark);
  if (rearCollar.position.z = -s / 2 - .05, r.add(rearCollar), i >= 20) {
    let spokeLen = rootR - holeR - .22;
    for (let k = 0; k < 4; k++) {
      let sg = new Group(),
        bar = new Mesh(new CylinderGeometry(.042, .052, spokeLen, 10), materials.brassTrim);
      bar.position.y = holeR + .1 + spokeLen / 2, sg.add(bar), sg.rotation.z = k * TAU / 4 + TAU / 8, sg.position.z = faceZ + .042, r.add(sg);
    }
  }
  const rim=new Mesh(new TorusGeometry(rootR-.045,.009,6,72),materials.brassTrim);
  rim.position.z=faceZ+.012;r.add(rim);
  for(let k=0;k<4;k++){
    const angle=k*TAU/4+TAU/8;
    const pin=new Mesh(new SphereGeometry(.019,10,6),materials.axle);
    pin.scale.z=.3;pin.position.set(Math.cos(angle)*(rootR-.12),Math.sin(angle)*(rootR-.12),faceZ+.012);r.add(pin);
  }
  if (e) {
    let h = new Mesh(new SphereGeometry(.038, 12, 10), materials.cream);
    h.position.set(c * (i>=20 ? .88 : .66), 0, s / 2 + .035), h.name = "marker", r.add(h);
  }
  if (n) {
    let h = new Mesh(new CylinderGeometry(.045, .045, .22, 12), materials.amber);
    h.rotation.x = Math.PI / 2, h.position.set(c * .62, 0, s / 2 + .12), h.name = "peg", r.add(h);
    let u = makeGlow(.34);
    u.position.copy(h.position), u.name = "pegGlow", r.add(u);
  }
  return r.userData.teeth = i, r.userData.rp = c, r;
}
function meshPhase(i, t, e = 0) {
  let n = Math.atan2(t.position.y - i.position.y, t.position.x - i.position.x),
    s = i.userData.teeth,
    r = t.userData.teeth;
  return Math.round((n - e) * s / TAU) * TAU / s + e + Math.PI - Math.PI / r + s / r * e;
}
function makeHoist(i = 1) {
  let t = new Group(),
    e = .055,
    n = new Mesh(new CylinderGeometry(.012, .012, 1, 6), materials.cream);
  n.position.x = 0;
  let s = new Mesh(new IcosahedronGeometry(.16 * i, 0), materials.stone);
  return s.scale.y = .85, t.add(n, s), t.userData = {
    string: n,
    rock: s,
    r: e
  }, t;
}
function syncHoist(i, t, e) {
  let {
    string: n,
    rock: s
  } = i.userData;
  i.position.copy(t), n.scale.y = e, n.position.y = -e / 2, s.position.y = -e - .12;
}
var crank = {
    target: null,
    active: !1,
    lastA: 0,
    vel: 0,
    angle: 0,
    gain: 1,
    center: new Vector3(),
    begin(i) {
      turnSeq++; turnDelay = false;
      if (!this.target) return !1;
      this.target.getWorldPosition(this.center);
      let t = projectPoint(this.center);
      return Math.hypot(i.clientX - t.x, i.clientY - t.y) > Math.max(70, this.target.userData.rp * 260) ? !1 : (this.active = !0, this.lastA = Math.atan2(i.clientY - t.y, i.clientX - t.x), !0);
    },
    move(i) {
      if (!this.active) return;
      let t = projectPoint(this.center),
        e = Math.atan2(i.clientY - t.y, i.clientX - t.x),
        n = e - this.lastA;
      for (; n > Math.PI;) n -= TAU;
      for (; n < -Math.PI;) n += TAU;
      this.lastA = e, n *= this.gain, this.angle += n, this.vel = n * 60;
    },
    end() {
      this.active = !1;
    },
    tick(i, t) {
      if (reducedMotion) {
        this.vel = 0;
        return;
      }
      !t && Math.abs(this.vel) > .02 && (this.angle += this.vel * i * this.gain, this.vel *= Math.pow(.1, i));
    }
  },
  callout = document.getElementById("callout"),
  hint = document.getElementById("hint"),
  dots = document.getElementById("dots"),
  primary = document.getElementById("btnNext"),
  primaryLabel = document.getElementById("nextLabel"),
  backButton = document.getElementById("btnBack"),
  discoveries = [],
  discoveryIndex = 0,
  completed = [];
function setDiscoveries(i) {
  discoveries = i;
}

/* ---------- three-beat focus: approved question premises (parent ruling 12:27) ---------- */
var questions = [
  "The crank spins in your hand. Will the flag wheel across the gap spin too?",
  "When the edges touch, which way does the far wheel roll?",
  "Can smooth edges wind up the stone?",
  "What changes when the edges grow teeth?",
  "Will the big wheel turn faster, or lift more?",
  "Swapped around: what does one slow turn of the big wheel do now?",
  "Two more wheels snap into the middle, locked as one. Where does your turning go now?",
  "The pair is locked in. What do your turns become now?"
];
const flow = new Sequence(7);
const snapshots = new Map(), inputTimes = new WeakMap();
let returnFocusToPrimary = false;
let elapsed = 0, sayTimer = 0, previousFocus = null, coverOpen = !!document.getElementById('opener');
const prompts = [];
function say(text) {
  clearTimeout(sayTimer);
  callout.textContent = text || '';
  callout.classList.toggle('show', !!text);
}
function setHint() { hint.textContent = ''; }
function paintDots() {
  dots.innerHTML = discoveries.map((_, n) => `<i class="${n < discoveryIndex ? 'done' : n === discoveryIndex ? 'now' : ''}"></i>`).join('');
}
function setReady() { paintPrimary(); }
function paintPrimary() {
  const placing = discoveryIndex === 6 && !compoundDiscovery.placed;
  primaryLabel.textContent = (flow.busy || turnDelay) ? (flow.turn && flow.turn.kind === 'rewind' ? 'Rewinding...' : (turnDelay && !flow.busy && discoveryIndex === 6 && !compoundDiscovery.placed ? 'Placing...' : 'Turning...')) : flow.phase === 'result-ready' ? 'See what happened' : flow.phase === 'feedback' ? (discoveryIndex === 6 ? 'Play again' : 'Next discovery') : placing ? 'Place the gear pair' : 'Turn the crank';
  function available(el,on){el.inert=!on;el.classList.toggle('not-ready',!on);el.setAttribute('aria-hidden',String(!on));}
  available(primary,!(flow.busy || turnDelay || flow.paused || coverOpen));
  primary.setAttribute('aria-busy', String(flow.busy));
  primary.classList.remove('ready');
  available(backButton,!coverOpen&&!flow.paused&&!(flow.turn?.kind === 'rewind' || (discoveryIndex === 0 && flow.phase === 'active' && !flow.busy)));
  available(document.getElementById('btnReset'),!coverOpen&&!flow.paused&&(flow.busy||discoveryIndex>0||flow.phase!=='active'||Math.abs(crank.angle)>1e-8));
  stage.style.cursor = flow.phase === 'active' && !flow.busy ? 'grab' : 'default';
  constrainScene();
}
function complete(index, text) {
  if (index !== discoveryIndex || !flow.achieve(text)) return;
  completed[index] = true;playCue('result');
  crank.active = false; crank.vel = 0;
  pendingReveal = true; paintPrimary();
}
function rigs() { return [smoothRig, equalRig, slowRig, fastRig, compoundRig]; }
function capture() {
  const nodes = [];
  for (const rig of rigs()) rig.root.traverse(n => nodes.push({node:n, p:n.position.clone(), q:n.quaternion.clone(), s:n.scale.clone(), v:n.visible, opacity:n.material?.opacity, pop:n.userData.pop}));
  const props = {};
  for (const [key, value] of Object.entries(discoveries[discoveryIndex])) if (typeof value !== 'function') props[key] = value;
  return {nodes, props, phase:flow.phase, angle:crank.angle, elapsed, text:callout.textContent, hoists:rigs().flatMap(r=>r.hoists.map(h=>({h,len:h.len,lift:h.lift}))), target:crank.target};
}
function restore(snapshot) {
  for (const n of snapshot.nodes) { n.node.position.copy(n.p); n.node.quaternion.copy(n.q); n.node.scale.copy(n.s); n.node.visible = n.v; if(n.node.material && n.opacity !== undefined)n.node.material.opacity=n.opacity; if(n.pop === undefined)delete n.node.userData.pop;else n.node.userData.pop=n.pop; }
  Object.assign(discoveries[discoveryIndex], snapshot.props);
  for(const h of snapshot.hoists){h.h.len=h.len;h.h.lift=h.lift;}
  crank.angle = snapshot.angle; crank.target = snapshot.target; crank.vel = 0; crank.active = false;
  elapsed = snapshot.elapsed; flow.phase = snapshot.phase; say(snapshot.text);
}
function cleanScene() {
  for(const rig of rigs()) { resetHoists(rig); for(const wheel of rig.wheels) {wheel.rotation.z=0;wheel.scale.setScalar(1);delete wheel.userData.pop;} }
  crank.angle = 0; crank.vel = 0; crank.active = false; crank.gain = 1;
}
function enterDiscovery(index, save = true) {
  if(save && discoveries[discoveryIndex]) snapshots.set(discoveryIndex, capture());
  discoveries[discoveryIndex]?.exit?.();
  flow.turn = null; discoveryIndex = index; flow.index = index; flow.phase = 'active'; elapsed = 0;
  cleanScene(); say(''); cameraReady=false;
  discoveries[index].enter();
  if(index!==6&&!reducedMotion&&!coverOpen){const destination=camera.position.clone(),target=lookAt.clone();camera.position.add(destination.clone().sub(target).multiplyScalar(.06));moveCamera(destination,target,.7);} prompts[index] = callout.textContent;
  const saved = snapshots.get(index); if(saved)restore(saved);
  paintDots(); paintPrimary();
}
function reset() {
  returnFocusToPrimary=false; snapshots.clear(); inputTimes.delete(primary); completed = []; flow.reset();
  discoveries.forEach(d=>d.reset?.()); enterDiscovery(0, false);
}
function placePair() {
  if (compoundDiscovery.placed || flow.phase !== 'active' || flow.busy || turnDelay) return;
  const tk = ++turnSeq; turnDelay = true; paintPrimary();
  setTimeout(() => {
    turnDelay = false;
    if (tk !== turnSeq || compoundDiscovery.placed || flow.phase !== 'active' || flow.busy) { paintPrimary(); return; }
    compoundDiscovery.placed = true; ghostPair(false);
    for(const wheel of [compoundRig.wheels[1],compoundRig.wheels[2]]) {wheel.userData.pop = reducedMotion ? 1 : .001;wheel.scale.setScalar(reducedMotion ? 1 : .6);}
    crank.target = compoundRig.wheels[0]; crank.gain = 1; compoundDiscovery.a0 = crank.angle;
    say(questions[7]); paintPrimary();
  }, reducedMotion ? 150 : 550);
}
function acceptInput(event) {
  const control=event?.currentTarget || primary, now=performance.now();
  if(event?.detail > 1 || now - (inputTimes.get(control) ?? -Infinity) < 260 || coverOpen || flow.paused) return false;
  inputTimes.set(control,now); return true;
}
// Quiet mechanical cues begin only after a learner's gesture.
let soundContext;
let muted=true;try{muted=localStorage.getItem('gt-mute')!=='0'}catch(e){}
function playCue(kind='turn'){
  if(muted)return;
  try{
    soundContext ||= new (window.AudioContext||window.webkitAudioContext)();
    soundContext.resume();
    const t=soundContext.currentTime;
    const tones=kind==='lock'?[[420,0],[630,.065]]:kind==='result'?[[520,0],[780,.085]]:[[180,0]];
    for(const [frequency,delay] of tones){
      const tone=soundContext.createOscillator(),gain=soundContext.createGain();
      tone.type='sine';tone.frequency.setValueAtTime(frequency,t+delay);tone.frequency.exponentialRampToValueAtTime(frequency*.7,t+delay+.14);
      gain.gain.setValueAtTime(0,t+delay);gain.gain.linearRampToValueAtTime(.045,t+delay+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+delay+.2);
      tone.connect(gain);gain.connect(soundContext.destination);tone.start(t+delay);tone.stop(t+delay+.22);
    }
  }catch{}
}
function primaryAction(event) {
  if(!acceptInput(event) || flow.busy) return;
  playCue(discoveryIndex===6?'lock':'turn');
  if(flow.phase === 'result-ready') {if(flow.reveal())say(flow.results[discoveryIndex]);}
  else if(flow.phase === 'feedback') {if(discoveryIndex === 6)reset();else enterDiscovery(discoveryIndex + 1);}
  else if(discoveryIndex === 6 && !compoundDiscovery.placed) placePair();
  else tapTurn();
  paintPrimary();
}
function goBack() {
  turnSeq++; turnDelay = false;
  if(coverOpen || flow.paused)return;
  if(flow.busy && discoveryIndex===0){if(flow.rewindFirst(crank.angle,reducedMotion)){returnFocusToPrimary=true;completed[0]=false;snapshots.delete(0);crank.active=false;crank.vel=0;say(prompts[0]);paintPrimary();}return;}
  if(flow.busy) {flow.turn=null;crank.vel=0;}
  if(flow.phase !== 'active') {
    flow.phase = 'active'; completed[discoveryIndex] = false; snapshots.delete(discoveryIndex);
    enterDiscovery(discoveryIndex, false);
  } else if(discoveryIndex > 0) enterDiscovery(discoveryIndex-1);
  paintPrimary();
}
function setBackgroundInert(value) {for(const id of ['stage','hud','dock']) document.getElementById(id).inert=value;}
function closeSheet() {
  const sheet = document.getElementById('sheet'); if(sheet.hidden)return;
  sheet.hidden=true;flow.paused=false;setBackgroundInert(coverOpen);paintPrimary();previousFocus?.focus({preventScroll:true});
}
function bindUI() {
  primary.addEventListener('click', primaryAction);
  backButton.addEventListener('click', e=>{if(acceptInput(e))goBack();});
  document.getElementById('btnReset').addEventListener('click', e=>{if(acceptInput(e))reset();});
  const sheet=document.getElementById('sheet'), close=document.getElementById('btnCloseSheet');
  document.getElementById('btnInfo').addEventListener('click',()=>{previousFocus=document.activeElement;flow.paused=true;crank.active=false;crank.vel=0;sheet.hidden=false;setBackgroundInert(true);close.focus();paintPrimary();});
  close.addEventListener('click',closeSheet);sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet();});
  addEventListener('keydown',e=>{
    if((e.key==='Enter'||e.key===' ')&&e.repeat){e.preventDefault();return;}
    if(e.key==='ArrowRight'){
      if(coverOpen||flow.paused)return;
      e.preventDefault();
      if(flow.phase==='feedback'){if(discoveryIndex===6)reset();else enterDiscovery(discoveryIndex+1);}
      else if(flow.phase==='active'&&!flow.busy){if(discoveryIndex===6&&!compoundDiscovery.placed)placePair();else tapTurn();}
      return;
    }
    if(e.key==='ArrowLeft'){if(coverOpen||flow.paused)return;e.preventDefault();goBack();return;}
    if(coverOpen&&e.key==='Tab'){e.preventDefault();document.getElementById('openerStart')?.focus();return;}
    if(e.key==='Escape')closeSheet();
    if(e.key==='Tab'&&!sheet.hidden){const items=[...sheet.querySelectorAll('a,button')];if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}}
  });
  setBackgroundInert(coverOpen);
  document.getElementById('openerStart')?.addEventListener('click',()=>{coverOpen=false;playCue('turn');setBackgroundInert(false);paintPrimary();primary.focus({preventScroll:true});});
}
function project(i, t, e) {
  return projectPoint(new Vector3(i, t, e));
}
function crankPos() {
  if (!crank.target) return null;
  let i = new Vector3();
  return crank.target.getWorldPosition(i), projectPoint(i);
}
function bindPointer(canvas) {
  const allowed = () => !coverOpen && !flow.paused && !flow.busy && flow.phase === 'active';
  canvas.addEventListener('pointerdown',event=>{
    if(!allowed())return;
    if(discoveryIndex===6&&!compoundDiscovery.placed){if(hitTest(event,compoundRig.wheels[1])||hitTest(event,compoundRig.wheels[2]))placePair();return;}
    if(crank.begin(event)){playCue('turn');canvas.setPointerCapture(event.pointerId);}
  });
  canvas.addEventListener('pointermove',event=>{if(allowed()&&crank.active)crank.move(event);});
  const release=()=>crank.end();
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
  addEventListener('blur',()=>{crank.active=false;crank.vel=0;});
}
var groundY = 0;
function makeSmoothWheel(i, {
  mat: t = materials.brass,
  peg: e = !1,
  flag: n = !1
} = {}) {
  let s = new Group(),
    r = new Mesh(new CylinderGeometry(i, i, .1, 48), [materials.brassSide, faceMaterialFor(i, !0), faceMaterialFor(i, !0)]);
  r.rotation.x = Math.PI / 2, s.add(r);
  let a = new Mesh(new TorusGeometry(i, .02, 10, 48), materials.brassTrim);
  s.add(a);
  let hubC = new Mesh(new CylinderGeometry(i * .2 + .02, i * .2 + .03, .1, 20), materials.brassTrim);
  hubC.rotation.x = Math.PI / 2, hubC.position.z = .06, s.add(hubC);
  let o = new Mesh(new CylinderGeometry(.05, .05, .22, 16), materials.dark);
  o.rotation.x = Math.PI / 2, o.position.z = .03, s.add(o);
  let srear = new Mesh(new CylinderGeometry(.045, .045, .22, 14), materials.axle);
  srear.rotation.x = Math.PI / 2, srear.position.z = -.14, s.add(srear);
  let scollar = new Mesh(new TorusGeometry(.06, .017, 10, 22), materials.brassDark);
  scollar.position.z = -.09, s.add(scollar);
  let c = new Mesh(new SphereGeometry(.038, 12, 10), materials.cream);
  if (c.position.set(i * .66, 0, .08), s.add(c), e) {
    let l = new Mesh(new CylinderGeometry(.045, .045, .22, 12), materials.amber);
    l.rotation.x = Math.PI / 2, l.position.set(i * .6, 0, .16), s.add(l);
    let h = makeGlow(.34);
    h.position.copy(l.position), h.name = "pegGlow", s.add(h);
  }
  if (n) {
    let l = new Mesh(new CylinderGeometry(.016, .016, .62, 8), materials.wood);
    l.position.set(0, i * .3, .09);
    let h = new Mesh(new CircleGeometry(.1, .24, 3), materials.amber);
    h.rotation.z = -Math.PI / 2, h.position.set(.13, i * .3 + .26, .09), s.add(l, h);
  }
  return s.userData.rp = i, s.userData.teeth = 0, s;
}
function makePost(i, clearY = i * .5) {
  let t = new Group(),
    e = new Mesh(new CylinderGeometry(.05, .068, i, 12), materials.woodGrain);
  e.position.y = i / 2;
  let capY = Math.min(i - .06, Math.max(i * .4, clearY)),
    capCollar = new Mesh(new TorusGeometry(.062, .018, 10, 22), materials.brassTrim);
  capCollar.rotation.x = Math.PI / 2, capCollar.position.y = capY;
  let cap = new Mesh(new CylinderGeometry(.07, .058, .06, 12), materials.woodGrain);
  cap.position.y = capY + .05;
  let dowel = new Mesh(new CylinderGeometry(.019, .019, .17, 10), materials.brassDark);
  dowel.rotation.z = Math.PI / 2, dowel.position.y = i * .38;
  let shoulder = new Mesh(new CylinderGeometry(.08, .09, .07, 12), materials.woodGrain);
  shoulder.position.y = .145;
  let n = new Mesh(new CylinderGeometry(.15, .19, .06, 14), materials.standBase);
  n.position.y = .085;
  let plinth = new Mesh(new CylinderGeometry(.2, .24, .05, 16), materials.standBase);
  plinth.position.y = .025;
  let band = new Mesh(new TorusGeometry(.185, .012, 8, 24), materials.brassTrim);
  return band.rotation.x = Math.PI / 2, band.position.y = .055, t.add(e, capCollar, cap, dowel, shoulder, n, plinth, band, makeShadow(.38, .5)), t;
}
function makePinwheel(i = .3) {
  let t = new Group();
  for (let n = 0; n < 4; n++) {
    let s = new Mesh(new PlaneGeometry(i, i * .42), new MeshStandardMaterial({
      color: n % 2 ? 15771196 : 15260870,
      roughness: .6,
      side: DoubleSide
    }));
    s.position.x = i * .5, s.rotation.y = .6;
    let r = new Group();
    r.add(s), r.rotation.z = n * TAU / 4, t.add(r);
  }
  let e = new Mesh(new SphereGeometry(.05, 12, 10), materials.dark);
  return t.add(e), t;
}
function makeRig(i) {
  let t = new Group(),
    e = i.wheels.map(s => {
      let r = s.smooth ? makeSmoothWheel(s.r, {
        peg: s.peg,
        flag: s.flag,
        mat: s.mat || materials.brass
      }) : makeGear({
        teeth: s.teeth,
        peg: s.peg,
        mat: s.mat || materials.brass
      });
      if (r.position.set(s.x, s.y, s.z || 0), s.pinwheel) {
        let a = s.smooth ? s.r : pitchRadius(s.teeth),
          o = makePinwheel(a * .95);
        o.position.z = .16, r.add(o);
      }
      if (t.add(r), s.post !== !1) {
        let a = makePost(s.y, s.y - (s.smooth ? s.r : pitchRadius(s.teeth)) - .07);
        a.position.set(s.x, groundY, (s.z || 0) - .16), t.add(a);
      }
      const rad=s.smooth?s.r:pitchRadius(s.teeth);
      const glint=makeGlow(.19,"rgba(255,237,191,");
      glint.position.set(s.x-rad*.58,s.y+rad*.74,(s.z||0)+.09);
      glint.material.opacity=.16;t.add(glint);
      return r;
    }),
    haloX = i.wheels.reduce((a, s) => a + s.x, 0) / i.wheels.length,
    halo = makeGlow(5, "rgba(255,196,120,"),
    n = (i.hoists || []).map(s => {
      let r = makeHoist(s.mass || 1);
      return t.add(r), {
        obj: r,
        wheel: e[s.wheel],
        len0: s.len0,
        len: s.len0
      };
    });
  // A real receiving surface gives each elevated wheel a directional cast shadow.
  // Its feathered edge avoids a visible rectangular stage behind the mechanism.
  const floorCanvas=document.createElement('canvas');floorCanvas.width=floorCanvas.height=256;
  const ctx=floorCanvas.getContext('2d'), falloff=ctx.createRadialGradient(128,128,18,128,128,126);
  falloff.addColorStop(0,'rgba(255,255,255,1)');falloff.addColorStop(.6,'rgba(255,255,255,.8)');falloff.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=falloff;ctx.fillRect(0,0,256,256);
  const floorMaterial=new MeshStandardMaterial({color:0xd8c4a0,map:new CanvasTexture(floorCanvas),transparent:true,depthWrite:false,roughness:1});
  floorMaterial.name='workshopFloor';
  const floor=new Mesh(new PlaneGeometry(12,9),floorMaterial);
  floor.rotation.x=-Math.PI/2;floor.position.set(haloX,-.11,-1);floor.receiveShadow=true;
  t.traverse(node=>{if(node.isMesh){node.castShadow=node.geometry?.type==='ExtrudeGeometry'||node.geometry?.type==='CylinderGeometry';node.receiveShadow=true;}});
  t.add(floor);
  halo.position.set(haloX, 1.05, -1.6), halo.material.opacity = .18, t.add(halo);
  return t.visible = !1, scene.add(t), {
    root: t,
    wheels: e,
    hoists: n
  };
}
function showRig(i, t) {
  i.root.visible = t;
}
function rigBounds(i) {
  let t = 1e9,
    e = -1e9,
    n = 0;
  return i.wheels.forEach(s => {
    let r = s.userData.rp || .3;
    t = Math.min(t, s.position.x - r), e = Math.max(e, s.position.x + r), n = Math.max(n, s.position.y + r + .14);
  }), {
    min: t,
    max: e,
    w: e - t,
    cx: (t + e) / 2,
    top: n
  };
}
function popScale(i, t) {
  let e = t < 1 ? .6 + .4 * (1 - Math.pow(1 - t, 3)) : 1;
  i.scale.setScalar(e);
}
var baseCameraScale = 1.15,
  minimumRope = .24;
function fitScene(i, t, e = baseCameraScale) {
  camera.clearViewOffset();
  let n = rigBounds(i),
    s = Math.tan(19 * Math.PI / 180),
    r = s * (innerWidth / innerHeight),
    a = (n.w + .7) / 2 / Math.min(r, s) * 1.08,
    o = n.top * 1.02 / s,
    c = Math.max(3.4, a, o),
    l = c * s,
    h = n.top / 2 + .1,
    u = Math.min(.2 * l, Math.max(n.top - .8 * l, h - .1));
  moveCamera(new Vector3(n.cx + (t || 0) + c*.25, u + c * .18, c), new Vector3(n.cx + (t || 0), u, 0), 1.5);
  updateCamera(0);constrainScene();
}
function hoistAnchor(i) {
  let t = new Vector3();
  return i.getWorldPosition(t), t.z += .14, t;
}
var smoothRadius = .55,
  smoothRig = makeRig({
    wheels: [{
      smooth: !0,
      r: smoothRadius,
      peg: !0,
      x: -.9,
      y: 1.35
    }, {
      smooth: !0,
      r: smoothRadius,
      flag: !0,
      x: .9,
      y: 1.35
    }],
    hoists: [{
      wheel: 1,
      len0: 1,
      mass: 1
    }]
  }),
  equalRig = makeRig({
    wheels: [{
      teeth: 16,
      peg: !0,
      x: -pitchRadius(16),
      y: 1.35
    }, {
      teeth: 16,
      flag: !1,
      x: pitchRadius(16),
      y: 1.35
    }],
    hoists: [{
      wheel: 1,
      len0: 1,
      mass: 1
    }]
  }),
  slowRig = makeRig({
    wheels: [{
      teeth: 12,
      peg: !0,
      x: -(pitchRadius(12) + pitchRadius(24)) / 2,
      y: 1.2
    }, {
      teeth: 24,
      x: (pitchRadius(12) + pitchRadius(24)) / 2,
      y: 1.2
    }],
    hoists: [{
      wheel: 1,
      len0: .85,
      mass: 1
    }]
  }),
  fastRig = makeRig({
    wheels: [{
      teeth: 24,
      peg: !0,
      x: -(pitchRadius(12) + pitchRadius(24)) / 2,
      y: 1.2
    }, {
      teeth: 12,
      pinwheel: !0,
      x: (pitchRadius(12) + pitchRadius(24)) / 2,
      y: 1.2
    }],
    hoists: [{
      wheel: 1,
      len0: .85,
      mass: .7
    }]
  }),
  compoundRig = makeRig({
    wheels: [{
      teeth: 10,
      peg: !0,
      x: -.75,
      y: .95
    }, {
      teeth: 20,
      x: -.75 + (pitchRadius(10) + pitchRadius(20)) * Math.cos(.96),
      y: .95 + (pitchRadius(10) + pitchRadius(20)) * Math.sin(.96)
    }, {
      teeth: 10,
      x: -.75 + (pitchRadius(10) + pitchRadius(20)) * Math.cos(.96),
      y: .95 + (pitchRadius(10) + pitchRadius(20)) * Math.sin(.96),
      z: .18,
      post: !1
    }, {
      teeth: 20,
      x: -.75 + 2 * (pitchRadius(10) + pitchRadius(20)) * Math.cos(.96),
      y: .95,
      z: .18
    }],
    hoists: [{
      wheel: 3,
      len0: .62,
      mass: 1.5
    }]
  }),
  smoothGlow = makeGlow(.3);
smoothRig.root.add(smoothGlow);
var equalGlow = makeGlow(.3);
equalRig.root.add(equalGlow);
var slowGlow = makeGlow(.3);
slowRig.root.add(slowGlow);
var fastGlow = makeGlow(.3);
fastRig.root.add(fastGlow);
var compoundGlowA = makeGlow(.3);
compoundRig.root.add(compoundGlowA);
var compoundGlowB = makeGlow(.3);
compoundRig.root.add(compoundGlowB);
function positionMeshGlow(i, t, e) {
  let n = t.userData.rp,
    s = e.userData.rp,
    r = n / (n + s);
  i.position.set(t.position.x + (e.position.x - t.position.x) * r, t.position.y + (e.position.y - t.position.y) * r, .2);
}
positionMeshGlow(slowGlow, slowRig.wheels[0], slowRig.wheels[1]);
positionMeshGlow(fastGlow, fastRig.wheels[0], fastRig.wheels[1]);
positionMeshGlow(compoundGlowA, compoundRig.wheels[0], compoundRig.wheels[1]);
positionMeshGlow(compoundGlowB, compoundRig.wheels[2], compoundRig.wheels[3]);
function positionTouchGlow(i, t, e) {
  i.position.set((t.position.x + e.position.x) / 2, (t.position.y + e.position.y) / 2, .14);
}
positionTouchGlow(smoothGlow, smoothRig.wheels[0], smoothRig.wheels[1]);
positionTouchGlow(equalGlow, equalRig.wheels[0], equalRig.wheels[1]);
function resetHoists(i) {
  i.hoists.forEach(t => {
    t.len = t.len0, t.lift = 0;
  });
}
[smoothRig, equalRig, slowRig, fastRig, compoundRig].forEach(resetHoists);
{
  const big = compoundRig.wheels[1], small = compoundRig.wheels[2];
  const seat = new Mesh(new TorusGeometry(pitchRadius(10) + .06, .019, 10, 40), new MeshStandardMaterial({
    color: 0x4a3418,
    roughness: .9
  }));
  seat.position.z = .083, big.add(seat);
  const spacer = new Mesh(new CylinderGeometry(.07, .07, .06, 18), materials.brassDark);
  spacer.rotation.x = Math.PI / 2, spacer.position.z = -.098, small.add(spacer);
  const lockCollar = new Mesh(new TorusGeometry(.175, .028, 10, 24), materials.brassTrim);
  lockCollar.position.z = -.045, small.add(lockCollar);
}
// The locked hub has one restrained pool of light, not a full-scene flash.
const lockGlow=makeGlow(1.15,"rgba(255,208,111,");
lockGlow.position.copy(compoundRig.wheels[2].position);lockGlow.position.z=.49;
lockGlow.material.opacity=0;compoundRig.root.add(lockGlow);
function setRevealLight(amount){
  const light=document.documentElement.dataset.theme!=='dark';
  keyLight.intensity=(light?2.4:2)+amount*.85;
  rimLight.intensity=(light?.8:.55)+amount*.8;
  fillLight.intensity=(light?.45:.3)*(1-amount*.2);
}
function eachMaterial(node, fn) {
  node.material && (Array.isArray(node.material) ? node.material : [node.material]).forEach(fn);
}
function cloneTransparent(node) {
  if (!node.material) return;
  const list = (Array.isArray(node.material) ? node.material : [node.material]).map(m => {
    const c = m.clone(); return c.transparent = !0, c;
  });
  node.material = Array.isArray(node.material) ? list : list[0];
}
compoundRig.wheels[1].traverse(cloneTransparent);
compoundRig.wheels[2].traverse(cloneTransparent);
function ghostPair(i) {
  [compoundRig.wheels[1], compoundRig.wheels[2]].forEach(t => t.traverse(e => {
    eachMaterial(e, m => { m.transparent = !!i; m.opacity = i ? .35 : 1; });
  }));
}
smoothRig.hoists[0].obj.visible = !1;
var gapDiscovery = {
    enter() {
      showRig(smoothRig, !0), smoothRig.hoists[0].obj.visible = !1, smoothRig.wheels[0].position.x = -.9, smoothRig.wheels[1].position.x = .9, positionTouchGlow(smoothGlow, smoothRig.wheels[0], smoothRig.wheels[1]), this.a0 = crank.angle, this.w0 = 0, crank.target = smoothRig.wheels[0], crank.gain = 1, say(questions[0]), setHint(""), fitScene(smoothRig);
    },
    exit() {
      showRig(smoothRig, !1);
    },
    update(i, t) {
      let e = crank.angle - this.a0;
      smoothRig.wheels[0].rotation.z = e, smoothGlow.material.opacity = 0, e >= TAU * 1.2 && complete(0, "Your turning stops at the crank. A turn cannot hop across empty air.");
    },
    reset() {
      smoothRig.wheels[0].rotation.z = 0, smoothRig.wheels[1].rotation.z = 0, resetHoists(smoothRig);
    }
  },
  touchDiscovery = {
    enter() {
      showRig(smoothRig, !0), smoothRig.hoists[0].obj.visible = !1, this.slide = 0, this.a0 = crank.angle, crank.target = smoothRig.wheels[0], crank.gain = 1, say(questions[1]), setHint("Turn the crank again."), fitScene(smoothRig, 0, baseCameraScale + .05);
    },
    exit() {
      showRig(smoothRig, !1), smoothGlow.material.opacity = 0;
    },
    update(i, t) {
      if (this.slide < 1) {
        this.slide = Math.min(1, this.slide + i / (reducedMotion ? .01 : .9));
        let n = 1 - Math.pow(1 - this.slide, 3);
        smoothRig.wheels[0].position.x = -.9 + n * .345, smoothRig.wheels[1].position.x = .9 - n * .345, positionTouchGlow(smoothGlow, smoothRig.wheels[0], smoothRig.wheels[1]);
      }
      let e = crank.angle - this.a0;
      smoothRig.wheels[0].rotation.z = e, smoothRig.wheels[1].rotation.z = -e, smoothGlow.material.opacity = Math.abs(crank.vel) > .3 || crank.active ? .5 + .3 * Math.sin(t * 6) : 0, e >= TAU && complete(1, "Where they touch, the edges grip and must move together - so the far wheel rolls the other way.");
    },
    reset() {}
  },
  slipDiscovery = {
    enter() {
      showRig(smoothRig, !0), smoothRig.hoists[0].obj.visible = !0, smoothRig.wheels[0].position.x = -.555, smoothRig.wheels[1].position.x = .555, positionTouchGlow(smoothGlow, smoothRig.wheels[0], smoothRig.wheels[1]), this.a0 = crank.angle, this.lift = 0, this.fl = 0, crank.target = smoothRig.wheels[0], crank.gain = 1, say(questions[2]), setHint("Turn hard and lift it."), fitScene(smoothRig, 0, baseCameraScale - .1);
    },
    exit() {
      showRig(smoothRig, !1), smoothGlow.material.opacity = 0;
    },
    update(i, t) {
      let e = crank.angle - this.a0;
      smoothRig.wheels[0].rotation.z = e;
      let n = Math.max(0, .45 + .55 * Math.sin(t * 5.2)),
        s = -e * n;
      this.fl += (s - this.fl) * Math.min(1, i * 10), smoothRig.wheels[1].rotation.z = this.fl, this.lift = Math.max(0, -this.fl * .16 - .12 * Math.max(0, Math.sin(t * 5.2 + 1))), this.lift = Math.min(this.lift, .34);
      let r = smoothRig.hoists[0];
      r.len = r.len0 - this.lift, syncHoist(r.obj, hoistAnchor(smoothRig.wheels[1]), r.len), smoothGlow.material.opacity = crank.active || Math.abs(crank.vel) > .5 ? .35 + .45 * Math.abs(Math.sin(t * 14)) : 0, e >= TAU * 2 && complete(2, "The stone is too heavy for smooth edges. The push slides off - they slip.");
    },
    reset() {}
  },
  teethDiscovery = {
    enter() {
      showRig(equalRig, !0), this.pop = 0, this.a0 = crank.angle, this.C = meshPhase(equalRig.wheels[0], equalRig.wheels[1]), crank.target = equalRig.wheels[0], crank.gain = 1, say(questions[3]), setHint("Wind the stone up now."), fitScene(equalRig, 0, baseCameraScale - .1);
    },
    exit() {
      showRig(equalRig, !1), equalGlow.material.opacity = 0;
    },
    update(i, t) {
      this.pop < 1 && (this.pop = Math.min(1, this.pop + i / (reducedMotion ? .01 : .7)), equalRig.wheels.forEach(s => popScale(s, this.pop)));
      let e = crank.angle - this.a0;
      equalRig.wheels[0].rotation.z = e, equalRig.wheels[1].rotation.z = -e + this.C;
      let n = equalRig.hoists[0];
      n.lift = Math.max(n.lift || 0, e * .121), n.len = Math.max(minimumRope, n.len0 - n.lift), syncHoist(n.obj, hoistAnchor(equalRig.wheels[1]), n.len), equalGlow.material.opacity = crank.active || Math.abs(crank.vel) > .5 ? .5 : 0, n.len <= minimumRope + .001 && complete(3, "Teeth cannot slip. One tooth pushes exactly one tooth, around and around.");
    },
    reset() {
      resetHoists(equalRig);
    }
  },
  firstDiscoveries = [gapDiscovery, touchDiscovery, slipDiscovery, teethDiscovery];
var slowDiscovery = {
    enter() {
      showRig(slowRig, !0), this.a0 = crank.angle, this.C = meshPhase(slowRig.wheels[0], slowRig.wheels[1]), crank.target = slowRig.wheels[0], crank.gain = 1, say(questions[4]), setHint("Keep turning - watch your dot and its dot."), fitScene(slowRig, 0, 1.05);
    },
    exit() {
      showRig(slowRig, !1), slowGlow.material.opacity = 0;
    },
    update(i, t) {
      let e = crank.angle - this.a0;
      slowRig.wheels[0].rotation.z = e, slowRig.wheels[1].rotation.z = -(12 / 24) * e + this.C;
      let n = slowRig.hoists[0];
      n.lift = Math.max(n.lift || 0, 12 / 24 * e * .097), n.len = Math.max(minimumRope, n.len0 - n.lift), syncHoist(n.obj, hoistAnchor(slowRig.wheels[1]), n.len), slowGlow.material.opacity = crank.active || Math.abs(crank.vel) > .5 ? .5 : 0, n.len <= minimumRope + .001 && complete(4, "Count it: two crank turns make one big-wheel turn. Half the speed gives about twice the turning force, not free energy.");
    },
    reset() {
      resetHoists(slowRig);
    }
  },
  fastDiscovery = {
    enter() {
      showRig(fastRig, !0), this.a0 = crank.angle, this.C = meshPhase(fastRig.wheels[0], fastRig.wheels[1]), crank.target = fastRig.wheels[0], crank.gain = 1, say(questions[5]), setHint("One slow turn - watch the pinwheel."), fitScene(fastRig, 0, 1.05);
    },
    exit() {
      showRig(fastRig, !1), fastGlow.material.opacity = 0;
    },
    update(i, t) {
      let e = crank.angle - this.a0;
      fastRig.wheels[0].rotation.z = e, fastRig.wheels[1].rotation.z = -(24 / 12) * e + this.C;
      let n = fastRig.hoists[0];
      n.lift = Math.max(n.lift || 0, 24 / 12 * e * .02), n.len = Math.max(n.len0 - .12, n.len0 - n.lift), syncHoist(n.obj, hoistAnchor(fastRig.wheels[1]), n.len), fastGlow.material.opacity = crank.active || Math.abs(crank.vel) > .5 ? .5 : 0, e >= TAU && complete(5, "One slow trip became two quick ones. The pinwheel whirs - but the stone barely stirs. Quick wheels have no strength to spare.");
    },
    reset() {
      resetHoists(fastRig);
    }
  },
  compoundDiscovery = {
    enter() {
      showRig(compoundRig, !0), this.placed = !0, this.a0 = crank.angle, ghostPair(!1), this.C1 = meshPhase(compoundRig.wheels[0], compoundRig.wheels[1]), this.C2 = meshPhase(compoundRig.wheels[2], compoundRig.wheels[3], this.C1), crank.target = compoundRig.wheels[0], crank.gain = 1, say(questions[6]), setHint("Turn the crank - slow and steady."), fitScene(compoundRig, 0, 1.32), this.pulse = 0;
      this.revealTime=0;this.revealActive=!reducedMotion;
      lockGlow.material.opacity=reducedMotion?.13:0;
      if(this.revealActive){
        const destination=camera.position.clone(),target=lookAt.clone();
        camera.position.add(destination.clone().sub(target).multiplyScalar(.1));
        moveCamera(destination,target,1.65);
        compoundRig.wheels[1].scale.setScalar(.82);compoundRig.wheels[2].scale.setScalar(.58);
      }
    },
    exit() {
      this.revealActive=false;lockGlow.material.opacity=0;applyTheme(document.documentElement.dataset.theme);
      showRig(compoundRig, !1), ghostPair(!1), compoundGlowA.material.opacity = 0, compoundGlowB.material.opacity = 0;
    },
    down(i) {
      this.placed || (hitTest(i, compoundRig.wheels[1]) || hitTest(i, compoundRig.wheels[2])) && (this.placed = !0, ghostPair(!1), reducedMotion || (compoundRig.wheels[1].userData.pop = .001, compoundRig.wheels[2].userData.pop = .001), crank.target = compoundRig.wheels[0], crank.gain = 1, this.a0 = crank.angle, say(questions[7]), setHint(""));
    },
    update(i, t) {
      if (!this.placed) {
        let l = .3 + .12 * Math.sin(t * 3);
        compoundGlowA.material.opacity = reducedMotion ? .4 : .25 + .25 * Math.sin(t * 3), [compoundRig.wheels[1], compoundRig.wheels[2]].forEach(h => h.traverse(u => {
          eachMaterial(u, m => m.opacity = reducedMotion ? .35 : l);
        }));
        return;
      }
      if(this.revealActive){
        this.revealTime+=i;const time=this.revealTime;
        const settle=(delay,start)=>{const p=Math.max(0,Math.min(1,(time-delay)/.75));return start+(1-start)*(1-Math.pow(1-p,3));};
        compoundRig.wheels[1].scale.setScalar(settle(0,.82));
        compoundRig.wheels[2].scale.setScalar(settle(.3,.58));
        const lock=Math.max(0,1-Math.abs(time-.95)/.6);
        lockGlow.material.opacity=.1+.48*lock;
        setRevealLight(Math.sin(Math.min(1,time/1.65)*Math.PI)*.85);
        if(time>=1.65||reducedMotion){this.revealActive=false;compoundRig.wheels[1].scale.setScalar(1);compoundRig.wheels[2].scale.setScalar(1);lockGlow.material.opacity=.13;applyTheme(document.documentElement.dataset.theme);}
      }
      let e = crank.angle - this.a0,
        n = compoundRig.wheels[0],
        s = compoundRig.wheels[1],
        r = compoundRig.wheels[2],
        a = compoundRig.wheels[3];
      n.rotation.z = e, s.rotation.z = -(10 / 20) * e + this.C1, r.rotation.z = s.rotation.z, a.rotation.z = -(10 / 20) * r.rotation.z + this.C2;
      let o = crank.active || Math.abs(crank.vel) > .5 ? .5 : 0;
      compoundGlowA.material.opacity = o, compoundGlowB.material.opacity = o;
      let c = compoundRig.hoists[0];
      c.lift = Math.max(c.lift || 0, 10 / 20 * (10 / 20) * e * .06), c.len = Math.max(minimumRope, c.len0 - c.lift), syncHoist(c.obj, hoistAnchor(a), c.len), c.len <= minimumRope + .001 && complete(6, "Four crank turns make one output turn: slower, with more turning force. Gears do not create energy - only trade.");
    },
    reset() {
      resetHoists(compoundRig), this.placed = !1;
    }
  },
  lastDiscoveries = [slowDiscovery, fastDiscovery, compoundDiscovery];
setDiscoveries([...firstDiscoveries, ...lastDiscoveries]);
bindUI();
bindPointer(renderer.domElement);
var lastFrame = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  refreshResolution();
  const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now;
  if(!coverOpen&&!flow.paused){
    updateCamera(dt);
    if(flow.phase==='active'||flow.busy){
      elapsed += dt;
      const turning=flow.busy, rewinding=flow.turn?.kind==='rewind', angle=flow.tickTurn(dt);
      if(angle!==null){crank.angle=angle;crank.vel=flow.busy?1:0;}
      else if(flow.phase==='active')crank.tick(dt,crank.active);
      discoveries[discoveryIndex].update?.(dt,elapsed);
      if(pendingReveal&&!flow.busy){pendingReveal=false;if(flow.reveal())say(flow.results[discoveryIndex]);paintPrimary();}
      if(turning&&!flow.busy){if(rewinding)elapsed=0;crank.vel=0;paintPrimary();if(returnFocusToPrimary&&(document.activeElement===document.body||document.activeElement===backButton))primary.focus({preventScroll:true});returnFocusToPrimary=false;}
    }
    const motes=scene.getObjectByName('motes');if(motes&&!reducedMotion)motes.rotation.y+=dt*.006;
  }
  const shadowState=[discoveryIndex,compoundDiscovery.revealActive?Math.round(compoundDiscovery.revealTime*12):0,Math.round(crank.angle*8),flow.phase,innerWidth,innerHeight,document.documentElement.dataset.theme].join(':');
  if(renderer.userDataShadow!==shadowState){renderer.shadowMap.needsUpdate=true;renderer.userDataShadow=shadowState;}
  // A 30 fps render ceiling avoids burning battery on the quiet workshop backdrop.
  if(!renderer.lastPaint || renderer.lastState!==shadowState || cameraProgress<1 || (!reducedMotion && now-renderer.lastPaint>32)){renderer.render(scene,camera);renderer.lastPaint=now;renderer.lastState=shadowState;}
}
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
  cameraReady=false; fitScene(rigs().find(r=>r.root.visible) || smoothRig); updateCamera(0);
});
{
  let i = parseInt(params.get("beat") || params.get("step") || "0", 10);
  enterDiscovery(Math.max(0, Math.min(discoveries.length - 1, isNaN(i) ? 0 : i)), false), requestAnimationFrame(frame);
}
function constrainScene() {
  const b=sceneFraming(); if(!b)return;
  const left=12,right=innerWidth-12,top=document.getElementById('hud').getBoundingClientRect().bottom+12,bottom=document.getElementById('callout').getBoundingClientRect().top-12;
  if(b.left>=left&&b.right<=right&&b.top>=top&&b.bottom<=bottom)return;
  const scale=Math.max(1,(b.right-b.left)/(right-left),(b.bottom-b.top)/Math.max(80,bottom-top))*1.025;
  camera.position.sub(lookAt).multiplyScalar(scale).add(lookAt);camera.lookAt(lookAt);camera.updateMatrixWorld(true);
  const next=sceneFraming(),oldX=camera.view?.enabled?camera.view.offsetX:0,oldY=camera.view?.enabled?camera.view.offsetY:0;
  camera.setViewOffset(innerWidth,innerHeight,oldX+(next.left+next.right-left-right)/2,oldY+(next.top+next.bottom-top-bottom)/2,innerWidth,innerHeight);
  cameraProgress=1;cameraFrom=null;
}
function sceneFraming() {
  const rig=rigs().find(r=>r.root.visible), points=[];
  if(!rig)return null;
  rig.root.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  for(const wheel of rig.wheels){
    const r=wheel.userData.rp+.07;
    for(let i=0;i<48;i++)for(const z of [-.1,.3])points.push(projectPoint(wheel.localToWorld(new Vector3(Math.cos(i*Math.PI/24)*r,Math.sin(i*Math.PI/24)*r,z))));
  }
  rig.root.traverse(node=>{
    if(!node.isMesh||node.material?.map)return;
    for(let n=node;n;n=n.parent){if(!n.visible||rig.wheels.includes(n))return;}
    node.geometry.computeBoundingBox();const b=node.geometry.boundingBox;
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(projectPoint(node.localToWorld(new Vector3(x,y,z))));
  });
  return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
}
window.__gears = {
  get framing() {return sceneFraming();},
  pairPos() {return projectPoint(compoundRig.wheels[1].position);},
  get step() {
    return discoveryIndex;
  },
  get phase() { return flow.phase; },
  get busy() { return flow.busy; },
  get paused() { return flow.paused; },
  get elapsed() { return elapsed; },
  get placed() { return compoundDiscovery.placed; },
  get state() { return {index:discoveryIndex,phase:flow.phase,angle:crank.angle,elapsed,busy:flow.busy,rigs:rigs().map(r=>({wheels:r.wheels.map(w=>w.rotation.z),hoists:r.hoists.map(h=>({len:h.len,lift:h.lift}))}))}; },
  get crankAngle() {
    return crank.angle;
  },
  nextDisabled() {
    return document.getElementById("btnNext").classList.contains("not-ready");
  },
  crankPos: crankPos,
  project: project,
  reset: reset
};
window.__scene = scene;

/* mute control (Blueprint shell pattern) */
const muteBtn=document.getElementById('mute');
function paintMute(){if(!muteBtn)return;muteBtn.classList.toggle('off',muted);muteBtn.setAttribute('aria-pressed',String(muted));muteBtn.setAttribute('aria-label',muted?'Sound is off, tap to unmute':'Sound is on, tap to mute');}
muteBtn&&muteBtn.addEventListener('click',()=>{muted=!muted;try{localStorage.setItem('gt-mute',muted?'1':'0')}catch(e){}paintMute();if(!muted)playCue('turn');});
paintMute();

/* tap-triggered canned turn: +0.55s (+0.15 RM) after the tap, cancellable by a real drag */
var turnDelay = false, turnSeq = 0, pendingReveal = false;
function tapTurn() {
  if (turnDelay || flow.busy || flow.phase !== 'active') return;
  const tk = ++turnSeq; turnDelay = true; paintPrimary();
  setTimeout(() => {
    turnDelay = false;
    if (tk !== turnSeq) { paintPrimary(); return; }
    if (flow.beginTurn(crank.angle, reducedMotion)) { returnFocusToPrimary = document.activeElement === primary; crank.active = false; crank.vel = 0; }
    paintPrimary();
  }, reducedMotion ? 150 : 550);
}

/* ---------- three-beat cue: premise alone -> cue after dwell -> stop on first interaction ---------- */
window.__cue = { on: false, fade: 0 };
{
  const cueRing = document.createElement('div');
  cueRing.className = 'cueRing3'; cueRing.hidden = true; document.body.appendChild(cueRing);
  const CUE_DWELL = reducedMotion ? 900 : 1500, CUE_FADE = reducedMotion ? 400 : 600;
  /* gate fix: the wait scales with the sentence, so a slow reader is not beaten by the ring */
  const cueDelay = (q) => reducedMotion ? 1800 : Math.min(4600, Math.max(2200, 1000 + (q || '').length * 1000 / 26));
  const calloutEl = document.getElementById('callout');
  let cueOnAt = Infinity, prevCueText = '', stoppedText = null, prevStep = -1, latchedR = 0, latchDX = 0, latchDY = 0, wasCovered = false;
  new MutationObserver(() => { prevCueText = calloutEl.textContent; stoppedText = null; cueOnAt = performance.now() + cueDelay(calloutEl.textContent); window.__cue.on = false; window.__cue.fade = 0; cueRing.hidden = true; }).observe(calloutEl, { childList: true, characterData: true, subtree: true });
  const cueShowing = () => window.__cue.on || !cueRing.hidden;
  function stopCue() { if (!cueShowing()) return; cueOnAt = Infinity; stoppedText = calloutEl.textContent; cueRing.hidden = true; window.__cue.on = false; window.__cue.fade = 0; }
  renderer.domElement.addEventListener('pointerdown', stopCue, true);
  primary.addEventListener('pointerdown', stopCue, true);
  addEventListener('keydown', function (e) { if (e.key.indexOf('Arrow') === 0) stopCue(); }, true);
  function cueTick() {
    requestAnimationFrame(cueTick);
    const ct = calloutEl.textContent;
    if (ct !== prevCueText) { prevCueText = ct; cueOnAt = performance.now() + cueDelay(calloutEl.textContent); }
    if (discoveryIndex !== prevStep) { prevStep = discoveryIndex; stoppedText = null; cueOnAt = performance.now() + cueDelay(calloutEl.textContent); }
    if (coverOpen || flow.paused) wasCovered = true;
    else if (wasCovered) { wasCovered = false; cueOnAt = performance.now() + cueDelay(calloutEl.textContent); }
    const past = performance.now() >= cueOnAt;
    const gateOk = flow.phase === 'feedback';
    let need = flow.phase === 'active' && !gateOk && !flow.busy && !turnDelay && !flow.paused && !coverOpen && stoppedText !== ct;
    need = need && ct.trim().length > 0;
    const rad = (Math.min(120, innerWidth * 0.4) - 6) / 2.28;
    window.__cue.on = need && past;
    calloutEl.classList.toggle('muted', window.__cue.on);
    window.__cue.fade = window.__cue.on ? Math.min(1, (performance.now() - cueOnAt) / CUE_FADE) : 0;
    if (!window.__cue.on) { cueRing.hidden = true; return; }
    const raw = (discoveryIndex === 6 && !compoundDiscovery.placed) ? window.__gears.pairPos() : crankPos();
    let pos = raw && isFinite(raw.x) && isFinite(raw.y) ? { x: raw.x, y: raw.y } : null;
    if (!pos) { cueRing.hidden = true; return; }
    const topEdge = document.getElementById('hud').getBoundingClientRect().bottom;
    const botEdge = document.getElementById('callout').getBoundingClientRect().top;
    if (cueRing.hidden) {
      latchedR = Math.min(rad, (pos.x - 20) / 1.14, (innerWidth - 20 - pos.x) / 1.14, (pos.y - topEdge - 12) / 1.14, (botEdge - 12 - pos.y) / 1.14);
      if (latchedR < 26) {
        latchedR = 26;
        latchDX = Math.max(20 + 26 * 1.14, Math.min(innerWidth - 20 - 26 * 1.14, pos.x)) - pos.x;
        latchDY = Math.max(topEdge + 12 + 26 * 1.14, Math.min(botEdge - 12 - 26 * 1.14, pos.y)) - pos.y;
      } else { latchDX = 0; latchDY = 0; }
    }
    const rr = latchedR;
    pos = { x: pos.x + latchDX, y: pos.y + latchDY };
    pos = { x: Math.max(20 + rr * 1.14, Math.min(innerWidth - 20 - rr * 1.14, pos.x)), y: Math.max(topEdge + 12 + rr * 1.14, Math.min(botEdge - 12 - rr * 1.14, pos.y)) };
    cueRing.hidden = false;
    cueRing.style.opacity = window.__cue.fade;
    cueRing.style.left = pos.x + 'px'; cueRing.style.top = pos.y + 'px';
    cueRing.style.width = (rr * 2) + 'px'; cueRing.style.height = (rr * 2) + 'px';
  }
  requestAnimationFrame(cueTick);
}
