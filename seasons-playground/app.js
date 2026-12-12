import * as THREE from './vendor/three.module.js';

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let REDUCED = motionQuery.matches;
motionQuery.addEventListener('change', e => { REDUCED = e.matches; });
const params = new URLSearchParams(location.search);
const D2R = Math.PI / 180;

/* ---------- constants (not to scale) ---------- */
const R = 2.7;               // orbit radius
const ER = 0.6;              // Earth radius
const EPS = 23.44 * D2R;     // Earth's axial tilt
const LAT = 40 * D2R;        // the watched patch (north) and its mirror (south)

/* ---------- helpers ---------- */
function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (dt, rate) => (REDUCED ? 1 : 1 - Math.exp(-dt * rate));
function glowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.35, outer); g.addColorStop(1, 'rgba(255,170,60,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/* ---------- a view = one canvas + its own scene ---------- */
class View {
  constructor(el, fov) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
    this.w = 1; this.h = 1;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
  }
  resize() {
    const w = Math.max(1, this.el.clientWidth), h = Math.max(1, this.el.clientHeight);
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  get aspect() { return this.w / this.h; }
}

/* =====================================================================
   SPACE VIEW: Sun, orbit, Earth
   ===================================================================== */
const stageEl = document.getElementById('stage');
const space = new View(stageEl, 36);
const scene = space.scene;

const spaceHemi = new THREE.HemisphereLight(0xe8f2fb, 0x14202e, 0.6);
scene.add(spaceHemi);
const sunLight = new THREE.PointLight(0xffe2b8, 2.6, 0, 0);
scene.add(sunLight);

{ // stars
  const N = 800, pos = new Float32Array(N * 3), rnd = seeded(7);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(60 + rnd() * 40);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xeaf2ff, size: 0.22, transparent: true, opacity: 0.7 }));
  scene.add(stars);
}

// Sun
const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
scene.add(sunMesh);
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture('rgba(255,236,190,.95)', 'rgba(255,170,60,.28)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true
}));
sunGlow.scale.set(3.8, 3.8, 1);
scene.add(sunGlow);

// orbit ring
const orbit = new THREE.LineLoop(
  new THREE.BufferGeometry().setFromPoints(Array.from({ length: 200 }, (_, i) => {
    const a = i / 200 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * R, 0, -Math.sin(a) * R);
  })),
  new THREE.LineBasicMaterial({ color: 0xdfeaf7, transparent: true, opacity: 0.22 })
);
scene.add(orbit);

// sunbeam line Sun -> Earth
const beamLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]),
  new THREE.LineBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0.28 }));
scene.add(beamLine);

/* Earth texture (seeded so it never changes) */
function earthTexture() {
  const W = 2048, H = 1024, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d'), rnd = seeded(42);
  const oc = x.createLinearGradient(0, 0, 0, H);
  oc.addColorStop(0, '#3d7286'); oc.addColorStop(0.5, '#33667c'); oc.addColorStop(1, '#274b5e');
  x.fillStyle = oc; x.fillRect(0, 0, W, H);
  const px = (lon, lat) => [(lon + 180) / 360 * W, (90 - lat) / 180 * H];
  const blob = (lon, lat, r, col) => {
    const [cx, cy] = px(lon, lat); x.fillStyle = col;
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * r * 0.55;
      x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, r * (0.45 + rnd() * 0.4), 0, 7); x.fill();
    }
  };
  const L1 = '#5f9e5a', L2 = '#4c8a4e', L3 = '#3d7458';
  blob(-100, 46, 95, L1); blob(-105, 30, 45, L2);
  blob(-60, -14, 55, L2); blob(-64, -32, 30, L1);
  blob(18, 6, 62, L1); blob(20, -22, 42, L3); blob(8, 38, 26, L2);
  blob(46, 52, 100, L2); blob(95, 55, 70, L1); blob(78, 21, 30, L3);
  blob(135, -25, 34, L3);
  x.fillStyle = '#efe4cd';
  x.fillRect(0, H - 40, W, 40); x.fillRect(0, 0, W, 40);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const earth = new THREE.Group();            // position = E, orientation = tilt + noon-facing
scene.add(earth);
earth.add(new THREE.Mesh(new THREE.SphereGeometry(ER, 64, 40),
  new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.85, metalness: 0.05 })));

// axis line through Earth (local +Y is north)
let orbitBase = 0xdfeaf7, axisBase = 0xdfeaf7;
const AX = 0.98;
const axisMat = new THREE.MeshBasicMaterial({ color: 0xdfeaf7, transparent: true, opacity: 0.85 });
const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, AX * 2, 8), axisMat);
earth.add(axis);
const northTip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 12), new THREE.MeshBasicMaterial({ color: 0xf0a63c }));
northTip.position.y = AX + 0.03; earth.add(northTip);

// patch markers: ring + flag, in Earth-local coordinates (+X = noon meridian, +Y = north)
function patchMarker(lat) {
  const g = new THREE.Group();
  const n = new THREE.Vector3(Math.cos(lat), Math.sin(lat), 0);
  g.position.copy(n).multiplyScalar(ER * 1.004);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.1, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd48a, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 6), new THREE.MeshBasicMaterial({ color: 0xffe6b8 }));
  stick.position.y = 0.07;
  g.add(ring, stick);
  earth.add(g);
  return g;
}
const markN = patchMarker(LAT);
const markS = patchMarker(-LAT);

// "drag me" ring
const hintRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.74, 48),
  new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthTest: false }));
scene.add(hintRing);

// naming step: tilt arc + vertical reference + orbit-plane ring (placed at Earth)
const tiltGuide = new THREE.Group();
scene.add(tiltGuide);
const guideMat = new THREE.LineBasicMaterial({ color: 0xdfeaf7, transparent: true, opacity: 0 });
const arcMat = new THREE.LineBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0 });
const vertLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -AX, 0), new THREE.Vector3(0, AX, 0)]), guideMat);
const planeRing = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
  Array.from({ length: 96 }, (_, i) => { const a = i / 96 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * ER * 1.9, 0, Math.sin(a) * ER * 1.9); })), guideMat);
const arcLine = new THREE.Line(new THREE.BufferGeometry(), arcMat);
tiltGuide.add(vertLine, planeRing, arcLine);
let arcSign = 1;
function buildArc(sign, ang) {
  const pts = [], rr = ER * 1.5;
  const n = 24;
  for (let i = 0; i <= n; i++) { const a = ang * i / n; pts.push(new THREE.Vector3(-sign * Math.sin(a) * rr, Math.cos(a) * rr, 0)); }
  arcLine.geometry.dispose(); arcLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
}


/* =====================================================================
   GROUND VIEW: one patch of ground at noon
   ===================================================================== */
class Ground {
  constructor(el) {
    this.view = new View(el, 40);
    const s = this.scene = this.view.scene;
    this.sky = document.createElement('canvas'); this.sky.width = 4; this.sky.height = 128;
    this.skyTex = new THREE.CanvasTexture(this.sky); this.skyTex.colorSpace = THREE.SRGBColorSpace;
    s.background = this.skyTex;
    this.hemi = new THREE.HemisphereLight(0xf0f7ff, 0x4a5a40, 0.9); s.add(this.hemi);
    this.dir = new THREE.DirectionalLight(0xffe2b8, 1.2); s.add(this.dir);
    this.groundMat = new THREE.MeshStandardMaterial({ color: 0x7fae6e, roughness: 1 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 64), this.groundMat);
    ground.rotation.x = -Math.PI / 2; s.add(ground);
    // stick + shadow (little view)
    this.stick = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .8 }));
    rod.position.y = 0.4;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xc96f4a, roughness: .6 }));
    ball.position.y = 0.84;
    this.stick.add(rod, ball); s.add(this.stick);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.11), new THREE.MeshBasicMaterial({ color: 0x0e1a26, transparent: true, opacity: 0.45 }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.006; s.add(this.shadow);
    // sun disc
    this.sun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }));
    this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,236,190,.9)', 'rgba(255,170,60,.25)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.sunGlow.scale.set(1.5, 1.5, 1);
    s.add(this.sun, this.sunGlow);
    // beam mode objects
    this.beamGroup = new THREE.Group(); this.beamGroup.visible = false; s.add(this.beamGroup);
    this.grid = new THREE.GridHelper(6, 24, 0xdfeaf7, 0xdfeaf7);
    this.grid.position.y = 0.003; this.grid.material.transparent = true; this.grid.material.opacity = 0.22;
    this.grid.visible = false; s.add(this.grid);
    this.foot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffb43c, transparent: true, opacity: 0.85 }));
    this.foot.rotation.x = -Math.PI / 2; this.foot.position.y = 0.008; this.beamGroup.add(this.foot);
    this.beamMesh = null; this.beamEdges = null;
    // v9.3: amber trail of the Sun's noon height over the year (little window, year beats only)
    this.trailMax = 600; this.trailPos = new Float32Array(this.trailMax * 3); this.trailN = 0; this.trailOn = false;
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3)); tg.setDrawRange(0, 0);
    this.trail = new THREE.Points(tg, new THREE.PointsMaterial({ color: 0xf0a63c, size: 0.16, transparent: true, opacity: 0.95, depthWrite: false }));
    this.trail.frustumCulled = false; s.add(this.trail);
    this.big = false; this.zeta = 0; this.lastKey = '';
    this.cam = { dist: 7, y: 1.2, oy: 0 };
  }
  setBig(b) { this.big = b; this.beamGroup.visible = b; this.grid.visible = b; this.stick.visible = !b; this.shadow.visible = !b; this.lastKey = ''; }
  update(zetaDeg, dt) {
    const z = zetaDeg;
    const alt = (90 - Math.abs(z)) * D2R;
    const sgn = z >= 0 ? 1 : -1;            // +1: sun toward -x ("south" side of a northern patch)
    const sa = Math.sin(alt), ca = Math.cos(alt);
    const dirv = new THREE.Vector3(-sgn * ca, sa, 0);
    if (!this.trailOn && this.trailN) { this.trailN = 0; this.trail.geometry.setDrawRange(0, 0); }
    const key = z.toFixed(2) + (this.big ? 'b' : 's');
    if (key !== this.lastKey) {
      this.lastKey = key;
      const t = clamp((sa - 0.4) / 0.6, 0, 1);          // 0 low sun .. 1 high sun
      // sky
      const x = this.sky.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
      const top = new THREE.Color().lerpColors(new THREE.Color(0x2c3e55), new THREE.Color(0x6f9fba), t);
      const bot = new THREE.Color().lerpColors(new THREE.Color(0x9fb8c8), new THREE.Color(0xe8f2f8), t);
      g.addColorStop(0, '#' + top.getHexString()); g.addColorStop(1, '#' + bot.getHexString());
      x.fillStyle = g; x.fillRect(0, 0, 4, 128); this.skyTex.needsUpdate = true;
      this.groundMat.color.lerpColors(new THREE.Color(0x8fa896), new THREE.Color(0x5fae6a), t);
      this.hemi.intensity = lerp(0.5, 0.95, t);
      this.dir.intensity = lerp(0.55, 1.35, t);
      this.dir.position.copy(dirv).multiplyScalar(6);
      const sd = dirv.clone().multiplyScalar(this.big ? 2.1 : 2.7);
      this.sun.position.copy(sd); this.sunGlow.position.copy(sd);
      if (!this.big && this.trailOn) {
        const n = this.trailN, last = n ? new THREE.Vector3(this.trailPos[(n-1)*3], this.trailPos[(n-1)*3+1], this.trailPos[(n-1)*3+2]) : null;
        if (!last || last.distanceTo(sd) > 0.05) { if (n < this.trailMax) { this.trailPos.set([sd.x, sd.y, sd.z - 0.01], n * 3); this.trailN++; } this.trail.geometry.attributes.position.needsUpdate = true; this.trail.geometry.setDrawRange(0, this.trailN); }
      }
      // shadow
      const len = clamp(0.84 / Math.tan(alt), 0.2, 3.2);
      this.shadow.scale.x = len; this.shadow.position.x = sgn * len / 2;
      // beam
      if (this.big) this.buildBeam(alt, sgn, t);
    }
    this.frame();
  }
  buildBeam(alt, sgn, t) {
    const w = 0.5, depth = 0.5, len = 3.0;
    const sa = Math.sin(alt), L = w / sa;
    const dx = -sgn * Math.cos(alt) * len, dy = sa * len;
    const shp = new THREE.Shape();
    shp.moveTo(-L / 2, 0); shp.lineTo(L / 2, 0); shp.lineTo(L / 2 + dx, dy); shp.lineTo(-L / 2 + dx, dy); shp.closePath();
    const geo = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: false });
    geo.translate(0, 0, -depth / 2);
    if (this.beamMesh) { this.beamMesh.geometry.dispose(); this.beamGroup.remove(this.beamMesh, this.beamEdges); this.beamEdges.geometry.dispose(); }
    this.beamMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffc058, transparent: true, opacity: 0.26, depthWrite: false }));
    this.beamEdges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.7 }));
    this.beamGroup.add(this.beamMesh, this.beamEdges);
    this.foot.scale.set(L, depth, 1);
    this.foot.material.color.lerpColors(new THREE.Color(0x5f7a4a), new THREE.Color(0xffb02e), t);
    this.foot.material.opacity = lerp(0.55, 0.95, t);
  }
  frame() {
    const v = this.view, c = v.camera, a = v.aspect;
    const th = Math.tan(c.fov * D2R / 2);
    let dist, ty, oy;
    if (this.big) {
      const halfW = 2.6, halfH = 2.9;
      dist = Math.max(halfW / (th * a), halfH / th);
      ty = 0.55 * dist * th * 0.0 + 1.0; oy = -v.h * 0.02;
    } else {
      dist = 7.2; ty = 1.25; oy = 0;
    }
    c.position.set(0, ty, dist);
    c.lookAt(0, ty, 0);
    if (this.big) c.setViewOffset(v.w, v.h, 0, -v.h * 0.06, v.w, v.h); else c.clearViewOffset();
    c.updateProjectionMatrix();
    v.renderer.render(this.scene, c);
  }
}
const g1el = document.getElementById('g1'), g2el = document.getElementById('g2');
const gN = new Ground(g1el), gS = new Ground(g2el);

/* =====================================================================
   STATE
   ===================================================================== */
const st = {
  step: 0,
  theta: 13 * D2R, thetaT: 13 * D2R,          // orbit angle (June solstice = 0)
  eps: EPS, epsT: EPS,                          // tilt amount shown in orbit view
  tau: 0, tauT: 0,                              // lean toward the Sun in the beam steps
  A: new THREE.Vector3(-Math.sin(EPS), Math.cos(EPS), 0),
  E: new THREE.Vector3(R * Math.cos(13 * D2R), 0, -R * Math.sin(13 * D2R)),
  cam: { pos: new THREE.Vector3(0, 10, 10), tgt: new THREE.Vector3(), oy: 0 },
  camMode: 'orbit',
  cum: 0, dragEnabled: false, dragging: false, dragged: false,
  thMin: 0, thMax: 0, lastAct: performance.now(), lastNudge: 0, nudgeUntil: 0,
  tauMax: 0, tauMin: 0, zeroSeen: false, done: false, dialMode: null, v: 0.5, hintRingOn: false,
};

let routePhase = 'action', autoAction = null, leanPass = 0, zeroRun = false;
const STEPS = [
  { text: 'Northern summer is not caused by being closer to the Sun.<br>Earth is farthest away in July.<br><em>So what makes summer?</em>', next: 'Show me', ready: true },
  { text: 'What happens to one patch of ground through a year?', done: 'The same patch: the Sun climbs high, drops low, climbs again.', gate: 300 * D2R },
  { text: 'What changes when Earth has no tilt?', done: 'No tilt. The Sun never changes height. No seasons.', gate: 270 * D2R },
  { text: 'One beam of sunlight. What changes when the ground leans?', done: 'Straight on: small and strong. Slanted: spread thin and weak.' },
  { text: 'That lean has a name: <strong>axial tilt</strong>.<br>23.4\u00b0, always pointing the same way in space.', ready: true },
  { text: 'When the north has summer, what season does the south get?', done: 'When the north leans toward the Sun, the south leans away. Opposite seasons.', gate: 300 * D2R, final: true },
];

/* =====================================================================
   UI
   ===================================================================== */
const $ = id => document.getElementById(id);

/* ---- shared sound, v2.1: WebAudio cues armed on first real tap, session mute pill ---- */
const Sfx=(()=>{let ctx=null,on=false,muted=false;
function arm(){if(!on){try{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(ctx&&ctx.state==='suspended')ctx.resume();on=!!ctx}catch(e){on=false}}}
function tone(f,t0,dur,g,type){if(!on||!ctx||muted)return;try{const o=ctx.createOscillator(),gn=ctx.createGain(),s=ctx.currentTime+t0;o.type=type||'sine';o.frequency.value=f;gn.gain.setValueAtTime(0,s);gn.gain.linearRampToValueAtTime(g,s+.012);gn.gain.exponentialRampToValueAtTime(.0001,s+dur);o.connect(gn);gn.connect(ctx.destination);o.start(s);o.stop(s+dur+.05)}catch(e){}}
return{arm,isOn:()=>on,isMuted:()=>muted,toggleMute:()=>{muted=!muted;return muted},
click(){tone(1250,0,.06,.07,'triangle')},
chime(){tone(660,0,.18,.08,'triangle');tone(880,.14,.26,.07,'triangle')},
zap(){tone(220,0,.3,.09,'sawtooth');tone(110,.05,.35,.07,'sawtooth')},
tone}})();
addEventListener('pointerdown',()=>Sfx.arm(),{capture:true});
const callout = $('callout'), btnNext = $('btnNext'), nextLabel = $('nextLabel');
const btnBack = $('btnBack'), btnReset = $('btnReset'), btnInfo = $('btnInfo');
const dialWrap = $('dialWrap'), dial = $('dial'), knob = $('dialKnob'), sheet = $('sheet');

let sayTimer;
/* gate fix: the wait scales with the sentence, so a slow reader is not beaten by the ring */
const cueDelay = (q) => REDUCED ? 1800 : Math.min(4600, Math.max(2200, 1000 + (q || '').length * 1000 / 26));
function say(html) {
  clearTimeout(sayTimer);
  callout.classList.remove('show');
  sayTimer = setTimeout(() => { callout.innerHTML = '<span>' + html + '</span>'; callout.classList.add('show'); st.cueAt = performance.now() + cueDelay(html.replace(/<[^>]+>/g, '')); }, REDUCED ? 0 : 160);
}
function showControl(button, ready) {
  button.classList.toggle('not-ready', !ready);
  button.inert = !ready;
  button.setAttribute('aria-hidden', String(!ready));
}
function setReady(r) { showControl(btnNext, r); }
function paintRoute() {
  const s = STEPS[st.step];
  let label = s.next || 'Continue';
  if (!s.ready) {
    if (routePhase === 'held') label = 'What happened?';
    else if (routePhase === 'observed') label = s.final ? 'Again' : 'Continue';
    else if (st.step === 2 && !zeroRun) label = 'Remove the tilt';
    else if (st.step === 3) label = leanPass ? 'Lean away from the Sun' : 'Lean toward the Sun';
    else label = REDUCED ? (st.step === 5 ? 'Next season, both halves' : 'Next season') : (st.step === 5 ? 'Follow both halves' : 'Follow a year');
  }
  nextLabel.textContent = label;
  setReady(routePhase !== 'moving');
  const dialReady = routePhase === 'action' && !st.done;
  dial.inert = !dialReady; dial.style.visibility = dialReady ? '' : 'hidden';
  dial.setAttribute('aria-hidden', String(!dialReady));
  showControl(btnBack, st.step > 0 && routePhase !== 'moving');
}
function startAction(kind, target) {
  endDrag(); dialDrag = false;
  autoAction = {kind, from: kind === 'orbit' ? st.thetaT : st.v, target, elapsed: 0, restoreFocus: document.activeElement === btnNext, duration: kind === 'orbit' ? 8 : 1.4};
  routePhase = 'moving'; paintRoute();
}
function swap(el) { if (REDUCED) return; el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }

/* interaction cues: wrong-tap chip flash + idle nudge */
function chipFlash() {
  callout.classList.remove('chip-flash'); void callout.offsetWidth; callout.classList.add('chip-flash');
  setTimeout(() => callout.classList.remove('chip-flash'), 900);
}
function cueWrong() { chipFlash(); }

function setLayout(stepIdx) {
  // which element is the big one, and which windows show
  const big = stepIdx === 3 ? 'ground' : stepIdx === 4 ? 'earth' : 'space';
  const prev = setLayout.prev; setLayout.prev = big + stepIdx;
  stageEl.className = big === 'ground' ? 'pip' : (big === 'earth' ? 'big' : 'big');
  if (big === 'space') stageEl.className = 'big';
  stageEl.classList.toggle('orbitview', big === 'space');
  g1el.hidden = stepIdx < 1;
  g2el.hidden = stepIdx !== 5;
  g1el.classList.toggle('big', big === 'ground');
  gN.setBig(big === 'ground');
  gS.setBig(false);
  if (prev !== setLayout.prev) { swap(stageEl); swap(g1el); }
}

function setDial(mode) {
  st.dialMode = mode;
  dialWrap.hidden = !mode;
  if (mode === 'amount') st.v = 1;
  if (mode === 'lean') st.v = 0.5;
  placeKnob(); requestAnimationFrame(placeKnob);
}
function placeKnob() {
  const h = dial.clientHeight || 1;
  knob.style.top = ((1 - st.v) * h) + 'px';
  dial.setAttribute('aria-valuenow', Math.round(st.v * 100));
}
function applyDial() {
  if (st.dialMode === 'amount') {
    st.epsT = st.v * EPS;
    const zero = st.epsT < 0.2 * D2R;
    if (zero !== zeroRun) { zeroRun = zero; st.zeroSeen = false; st.thMin = st.thMax = st.thetaT; }
    if (!autoAction) paintRoute();
  }
  if (st.dialMode === 'lean') {
    st.tauT = (st.v * 2 - 1) * EPS;
  }
  placeKnob();
}
let dialDrag = false;
function dialPtr(e) {
  const r = dial.getBoundingClientRect();
  st.v = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
  if (Math.abs(st.v - 0.5) < 0.025 && st.dialMode === 'lean') st.v = 0.5;
  applyDial(); check();
}
dial.addEventListener('pointerdown', e => { if (autoAction || st.done || !sheet.hidden) return; e.preventDefault(); st.lastAct = performance.now(); dialDrag = true; dial.setPointerCapture(e.pointerId); dialPtr(e); });
dial.addEventListener('pointermove', e => { if (dialDrag) dialPtr(e); });
dial.addEventListener('pointerup', e => { if (dialDrag) dialPtr(e); dialDrag = false; });
dial.addEventListener('pointercancel', () => { dialDrag = false; });
dial.addEventListener('keydown', e => {
  if ((e.key === 'Home' || e.key === 'End') && !autoAction && !st.done && sheet.hidden) { e.preventDefault(); st.v = e.key === 'Home' ? 0 : 1; applyDial(); check(); return; }
  const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 0.04 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -0.04 : 0;
  if (!d || autoAction || st.done || !sheet.hidden) return; e.preventDefault(); st.lastAct = performance.now(); st.v = clamp(st.v + d, 0, 1); applyDial(); check();
});

/* orbit dragging: pointer angle around the Sun, on the orbit plane */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), planeY0 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
function pointerAngle(e) {
  const r = stageEl.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  space.camera.updateMatrixWorld(); ray.setFromCamera(ndc, space.camera);
  if (!ray.ray.intersectPlane(planeY0, hit)) return null;
  return Math.atan2(-hit.z, hit.x);
}
let lastAng = null;
stageEl.addEventListener('pointerdown', e => {
  st.lastAct = performance.now();
  if (autoAction || st.done || !sheet.hidden) return;
  if (!st.dragEnabled) {
    if (st.dialMode && !st.done) cueWrong();
    return;
  }
  const a = pointerAngle(e); if (a == null) return;
  st.dragging = true; lastAng = a; stageEl.setPointerCapture(e.pointerId);
});
stageEl.addEventListener('pointermove', e => {
  if (!st.dragging || st.done || autoAction || !sheet.hidden) return;
  const a = pointerAngle(e); if (a == null) return;
  let d = a - lastAng; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  lastAng = a; nudgeTheta(d);
});
const endDrag = () => { st.dragging = false; lastAng = null; };
/* wrong-tap feedback on the ground windows too (they take no input) */
[g1el, g2el].forEach(elw => elw.addEventListener('pointerdown', () => {
  st.lastAct = performance.now();
  if (!autoAction && sheet.hidden && !st.done && (st.dragEnabled || st.dialMode)) cueWrong();
}));
stageEl.addEventListener('pointerup', endDrag); stageEl.addEventListener('pointercancel', endDrag);
window.addEventListener('keydown', e => {
  if (autoAction || st.done || !st.dragEnabled || sheet.hidden === false || document.activeElement === dial) return;
  if (['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(e.key)) { e.preventDefault(); nudgeTheta(e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.12 : -0.12); }
});
function nudgeTheta(d) {
  st.thetaT += d; st.dragged = true; st.lastAct = performance.now();
  if (st.step === 2 && (!zeroRun || st.eps >= 1.2 * D2R)) { st.thMin = st.thMax = st.thetaT; check(); return; }
  if (st.thetaT < st.thMin) st.thMin = st.thetaT;
  if (st.thetaT > st.thMax) st.thMax = st.thetaT;
  if (st.step !== 2 || st.eps < 1.2 * D2R) st.cum += Math.abs(d);
  if (st.step === 2 && zeroRun && st.eps < 1.2 * D2R) st.zeroSeen = true;
  check();
}

function check() {
  const s = STEPS[st.step];
  if (st.done || s.ready) return;
  let ok = false;
  const span = st.thMax - st.thMin;
  if (st.step === 1) ok = span >= s.gate;
  if (st.step === 2) ok = zeroRun && st.zeroSeen && span >= s.gate;
  if (st.step === 3) { st.tauMax = Math.max(st.tauMax, st.tauT); st.tauMin = Math.min(st.tauMin, st.tauT); ok = st.tauMax > 20 * D2R && st.tauMin < -20 * D2R; }
  if (st.step === 5) ok = span >= s.gate;
  if (ok) { st.done = true; routePhase = autoAction ? 'moving' : 'held'; paintRoute(); Sfx.chime(); }
}

function enter(i, silent) {
  autoAction = null; routePhase = 'action'; leanPass = 0; zeroRun = false; endDrag(); dialDrag = false;
  st.step = i; st.done = false; st.cum = 0; st.dragged = false; st.zeroSeen = false; st.tauMax = st.tauMin = 0;
  st.thMin = st.thMax = st.thetaT; st.lastAct = performance.now(); st.lastNudge = 0; st.nudgeUntil = 0;
  const s = STEPS[i];
  setLayout(i);
  stageEl.style.right = i === 2 ? '72px' : '';
  st.dragEnabled = i === 1 || i === 2 || i === 5;
  st.camMode = (i === 3 || i === 4) ? 'earth' : 'orbit';
  stageEl.style.touchAction = st.dragEnabled ? 'none' : 'auto';
  if (i === 0) { st.thetaT = st.theta = 13 * D2R; st.epsT = EPS; st.eps = EPS; }
  if (i === 1) { st.epsT = EPS; }
  if (i === 2) { st.epsT = EPS; }
  if (i === 3) {
    // carry Earth to the June position by the short way round, upright to start
    const k = Math.round(st.thetaT / (2 * Math.PI)); st.thetaT = k * 2 * Math.PI; st.tauT = 0;
  }
  if (i === 4) { st.tauT = (st.tauT >= 0 ? 1 : -1) * EPS; arcSign = st.tauT >= 0 ? 1 : -1; buildArc(arcSign, EPS); }
  if (i === 5) { st.epsT = EPS; const k = Math.round(st.thetaT / (2 * Math.PI)); st.thetaT = k * 2 * Math.PI; }
  setDial(i === 2 ? 'amount' : i === 3 ? 'lean' : null);
  st.hintRingOn = st.dragEnabled;
  nextLabel.textContent = s.final && st.done ? 'Again' : (s.next || (s.final ? 'Again' : 'Next'));
  if (s.final) nextLabel.textContent = 'Again';
  setReady(!!s.ready);
  say(s.text);
  st.thMin = st.thMax = st.thetaT;
  paintRoute();
}
btnNext.addEventListener('click', () => {
  if (btnNext.classList.contains('not-ready') || autoAction) return;
  Sfx.click();
  const s = STEPS[st.step];
  if (routePhase === 'held') { routePhase = 'observed'; say(s.done); paintRoute(); return; }
  if (s.ready || routePhase === 'observed') {
    if (s.final) { st.theta = st.thetaT = 13 * D2R; enter(0); }
    else enter(st.step + 1);
    return;
  }
  if (st.step === 2 && !zeroRun) { startAction('zero', 0); return; }
  if (st.step === 3) { startAction('lean', leanPass ? 0 : 1); return; }
  startAction('orbit', st.thetaT + (REDUCED ? 90 : 360) * D2R);
});
btnBack.addEventListener('click', () => { if (!btnBack.classList.contains('not-ready') && st.step > 0) enter(st.step - 1); });
btnReset.addEventListener('click', () => { st.theta = st.thetaT = 13 * D2R; st.eps = st.epsT = EPS; st.tau = st.tauT = 0; enter(0); });
const background = [stageEl, g1el, g2el, $('hud'), dialWrap, $('dock')];
let returnFocus = null;
function closeSheet() { sheet.hidden = true; background.forEach(e => e.inert = false); returnFocus?.focus(); }
btnInfo.addEventListener('click', () => { endDrag(); dialDrag = false; returnFocus = document.activeElement; sheet.hidden = false; background.forEach(e => e.inert = true); $('btnCloseSheet').focus(); });
$('btnCloseSheet').addEventListener('click', closeSheet);
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
sheet.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); closeSheet(); }
  if (e.key === 'Tab') {
    const items = [...sheet.querySelectorAll('a[href],button')]; const first = items[0], last = items[items.length-1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* =====================================================================
   LOOP
   ===================================================================== */
const tmpV = new THREE.Vector3(), mV = new THREE.Vector3(), zV = new THREE.Vector3(), basis = new THREE.Matrix4();
let last = performance.now();
let snap = 40;

function frame(now) {
  const dt = sheet.hidden ? Math.max(0, Math.min(0.05, (now - last) / 1000)) : 0; last = now;
  if (autoAction && sheet.hidden) {
    const a = autoAction; a.elapsed += dt;
    const t = REDUCED ? 1 : Math.min(1, a.elapsed / a.duration);
    const v = lerp(a.from, a.target, t);
    if (a.kind === 'orbit') nudgeTheta(v - st.thetaT);
    else { st.v = v; applyDial(); check(); }
    if (t >= 1) {
      autoAction = null;
      if (a.kind === 'zero') { st.eps = st.epsT; st.thMin = st.thMax = st.thetaT; st.zeroSeen = false; routePhase = 'action'; }
      else if (a.kind === 'lean') { leanPass = 1; routePhase = st.done ? 'held' : 'action'; }
      else routePhase = st.done ? 'held' : 'action';
      paintRoute();
      if (a.restoreFocus && (document.activeElement === document.body || document.activeElement === btnNext)) btnNext.focus({preventScroll:true});
    }
  }
  const k = ease(dt, st.dragging ? 22 : 9);
  st.theta += (st.thetaT - st.theta) * k;
  st.eps += (st.epsT - st.eps) * k;
  st.tau += (st.tauT - st.tau) * k;

  // Earth position and axis
  const E = tmpV.set(R * Math.cos(st.theta), 0, -R * Math.sin(st.theta));
  st.E.copy(E);
  const lean = (st.step === 3 || st.step === 4) ? st.tau : st.eps;
  const At = new THREE.Vector3(-Math.sin(lean), Math.cos(lean), 0);
  st.A.lerp(At, ease(dt, 10)).normalize();
  const A = st.A;
  earth.position.copy(E);
  /* v9.3: Earth reads larger in the orbit views; the no-tilt beat gets its own amber axis; the year beat tints the orbit */
  {const portrait = innerHeight > innerWidth, big = (st.step === 3 || st.step === 4);
   earth.scale.setScalar(big ? 1 : (portrait ? 1.5 : 1.2));
   const notilt = st.step === 2, year = st.step === 1 || st.step === 5;
   axis.scale.set(notilt ? 3.4 : 1.8, 1, notilt ? 3.4 : 1.8);
   if(notilt)axisMat.color.setHex(0xf0a63c);else axisMat.color.setHex(axisBase);
   if(year)orbit.material.color.setHex(0xf0a63c);else orbit.material.color.setHex(orbitBase);}
  const s = E.clone().multiplyScalar(-1 / R);          // unit vector Earth -> Sun
  mV.copy(s).addScaledVector(A, -s.dot(A)).normalize(); // noon meridian direction
  zV.crossVectors(mV, A);
  basis.makeBasis(mV, A, zV);
  earth.quaternion.setFromRotationMatrix(basis);
  const delta = Math.asin(clamp(s.dot(A), -1, 1)) / D2R;  // latitude with the Sun overhead
  const zetaN = 40 - delta, zetaS = -40 - delta;

  markS.visible = st.step === 5;
  beamLine.geometry.setFromPoints([new THREE.Vector3(), E]);
  sunLight.position.set(0, 0, 0);

  // naming step guides
  const showG = st.step === 4;
  guideMat.opacity += ((showG ? 0.55 : 0) - guideMat.opacity) * ease(dt, 6);
  arcMat.opacity += ((showG ? 1 : 0) - arcMat.opacity) * ease(dt, 6);
  tiltGuide.position.copy(E);
  beamLine.material.opacity = st.camMode === 'orbit' ? 0.28 : 0;
  orbit.material.opacity = st.camMode === 'orbit' ? ((st.step === 1 || st.step === 5) ? 0.8 : 0.22) : 0.0;

  // camera
  const cam = space.camera, a = space.aspect, th = Math.tan(cam.fov * D2R / 2);
  let pos, tgt, oy;
  if (st.camMode === 'orbit') {
    const el = 54 * D2R;
    const dW = (R + ER * 1.5) * 1.08 / (th * Math.min(a, 1.6));
    const dH = R * 1.0 / (th * 0.62);
    let dd = Math.max(dW, a < 1 ? 0 : dH);
    if (a >= 1 && space.h < 420) { // v9.3 short landscape: the orbit fills its stage box
      const dX = (R + ER * 1.25) * 1.0 / (th * a), dY = (R * Math.sin(el) + ER * 1.05) / th;
      dd = Math.max(dX, dY);
    }
    pos = tmpV.clone().set(0, Math.sin(el) * dd, Math.cos(el) * dd);
    tgt = new THREE.Vector3(0, 0, 0);
    oy = (a >= 1 && space.h < 420) ? 0 : (a < 1 ? -space.h * 0.05 : -space.h * 0.02);
  } else {
    const pip = stageEl.classList.contains('pip');
    const short = !pip && space.h < 420; // short landscape: shrink + lift the globe so the caption never crosses it
    const half = pip ? 1.75 * ER : (short ? 2.4 : 1.7) * ER;
    const dd = Math.max(half / (th * Math.min(a, 1)), half / th * (a < 1 ? 0 : 1));
    pos = E.clone().add(new THREE.Vector3(-0.34 * dd, 0.14 * dd, 0.93 * dd));
    tgt = E.clone();
    oy = pip ? 0 : space.h * (short ? 0.16 : 0.07);
  }
  const kc = snap-- > 0 ? 1 : ease(dt, 5);
  st.cam.pos.lerp(pos, kc); st.cam.tgt.lerp(tgt, kc); st.cam.oy += (oy - st.cam.oy) * kc;
  cam.position.copy(st.cam.pos); cam.lookAt(st.cam.tgt);
  cam.setViewOffset(space.w, space.h, 0, st.cam.oy, space.w, space.h);

  // idle nudge: re-flash the one current target after 6.5s quiet, every 8s
  if (!autoAction && sheet.hidden && !st.done && (st.dragEnabled || st.dialMode) && now - st.lastAct > 6500 && now - st.lastNudge > 8000) {
    st.lastNudge = now;
    if (st.dragEnabled && st.camMode === 'orbit') st.nudgeUntil = now + 1600;
    if (st.dialMode && !REDUCED) { dial.classList.remove('dial-pulse'); void dial.offsetWidth; dial.classList.add('dial-pulse'); }
    chipFlash();
  }
  // hint ring
  const showRing = st.hintRingOn && st.camMode === 'orbit' && (!st.dragged || now < st.nudgeUntil) && now >= (st.cueAt || 0);
  if (callout.classList.contains('muted') !== !!showRing) callout.classList.toggle('muted', !!showRing);
  hintRing.position.copy(E); hintRing.quaternion.copy(cam.quaternion);
  const target = showRing ? (REDUCED ? 0.8 : 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(now / 520))) : 0;
  hintRing.material.opacity += (target - hintRing.material.opacity) * ease(dt, 6);
  const rs = REDUCED ? 1 : 1 + 0.06 * Math.sin(now / 520); hintRing.scale.setScalar(rs * (st.camMode === 'orbit' ? 1 : 0.01));

  space.renderer.render(scene, cam);
  gN.trailOn = gS.trailOn = (st.step === 1 || st.step === 5) && st.eps > 1.2 * D2R;
  if (!g1el.hidden) gN.update(zetaN, dt);
  if (!g2el.hidden) gS.update(zetaS, dt);
  requestAnimationFrame(frame);
}

/* test hooks via URL: ?step=3&theta=90&v=0.9 */
const p0 = parseInt(params.get('step') || '0', 10);
if (params.has('theta')) { st.theta = st.thetaT = parseFloat(params.get('theta')) * D2R; }
enter(clamp(p0, 0, STEPS.length - 1));
if (params.has('theta')) { st.theta = st.thetaT = parseFloat(params.get('theta')) * D2R; }
if (params.has('v') && st.dialMode) { st.v = parseFloat(params.get('v')); applyDial(); st.tau = st.tauT; st.eps = st.epsT; st.A.set(-Math.sin(st.tau), Math.cos(st.tau), 0); }
if (st.step === 4) { st.tau = st.tauT; st.A.set(-Math.sin(st.tau), Math.cos(st.tau), 0); }
if (params.has('ready')) { setReady(true); }
placeKnob();
new ResizeObserver(placeKnob).observe(dial);
requestAnimationFrame(frame);
window.__st = st;
window.__seasons = {
  sceneBounds() {
    const r = stageEl.getBoundingClientRect(), cam = space.camera;
    const project = p => { const v = p.project(cam); return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2}; };
    const pts = [];
    for (let a=0;a<16;a++) for (let b=0;b<8;b++) { const u=a*Math.PI/8,v=b*Math.PI/7; pts.push(project(st.E.clone().add(new THREE.Vector3(Math.cos(u)*Math.sin(v),Math.cos(v),Math.sin(u)*Math.sin(v)).multiplyScalar(ER)))); }
    return {left:Math.min(...pts.map(p=>p.x)),right:Math.max(...pts.map(p=>p.x)),top:Math.min(...pts.map(p=>p.y)),bottom:Math.max(...pts.map(p=>p.y))};
  },
  earthXY() { const v = st.E.clone().project(space.camera); return [stageEl.getBoundingClientRect().left + (v.x + 1) / 2 * stageEl.clientWidth, stageEl.getBoundingClientRect().top + (1 - v.y) / 2 * stageEl.clientHeight]; },
  span() { return (st.thMax - st.thMin) / D2R; },
  done() { return st.done; },
  nextDisabled() { return btnNext.classList.contains('not-ready'); },
  phase() { return routePhase; },
  enter,
};
/* ---------- theme: light by default, dark only as a remembered choice ---------- */
const THEME_KEY = 'sp-theme';
function applyTheme(mode, persist) {
  const day = mode !== 'dark';
  if (day) delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = 'dark';
  const starPts = scene.children.find(o => o.isPoints);
  if (starPts) { starPts.material.color.set(day ? 0x4a6076 : 0xeaf2ff); starPts.material.opacity = day ? 0.5 : 0.7; }
  orbitBase = day ? 0x4a6076 : 0xdfeaf7; axisBase = day ? 0x2c4258 : 0xdfeaf7;
  orbit.material.color.setHex(orbitBase);
  axisMat.color.setHex(axisBase);
  guideMat.color.copy(axisMat.color);
  spaceHemi.groundColor.set(day ? 0x5a7050 : 0x14202e);
  const b = $('btnTheme');
  b.innerHTML = day ? '&#9790;' : '&#9788;';
  b.setAttribute('aria-label', day ? 'Switch to dark' : 'Switch to light');
  b.setAttribute('aria-pressed', String(!day));
  if (persist) try { localStorage.setItem(THEME_KEY, day ? 'light' : 'dark'); } catch (e) {}
}
$('btnTheme').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true));
$('btnSound').addEventListener('click', () => { Sfx.arm(); const m = Sfx.toggleMute(); const b = $('btnSound');
  b.setAttribute('aria-pressed', String(!m)); b.setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
  b.innerHTML = m ? '&#128263;' : '&#128266;'; if (!m) Sfx.chime(); });
{ let t = 'light'; try { t = localStorage.getItem(THEME_KEY) || 'light'; } catch (e) {} applyTheme(t, false); }
