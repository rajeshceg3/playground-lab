import {createController} from './controller.js';
import {bindPlaygroundTheme} from './theme-adapter.js';
import {WebGLRenderer, SRGBColorSpace, Scene, PerspectiveCamera, Vector3, HemisphereLight, DirectionalLight, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, MeshStandardMaterial, CanvasTexture, Mesh, PlaneGeometry, MeshBasicMaterial, Sprite, SpriteMaterial, AdditiveBlending, Raycaster, Vector2, Group, BoxGeometry, SphereGeometry, TorusGeometry, CylinderGeometry, ConeGeometry, RingGeometry, DoubleSide} from './vendor/three.js';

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
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = SRGBColorSpace;
stage.appendChild(renderer.domElement);
var scene = new Scene(),
  camera = new PerspectiveCamera(38, innerWidth / innerHeight, .1, 200),
  lookAt = new Vector3(0, .9, 0);
const hemisphere=new HemisphereLight(16246992,2759696,.95);
scene.add(hemisphere);
const fillLight=new DirectionalLight(0xc5e5f1,.85);
fillLight.position.set(-4,3,-2);scene.add(fillLight);
var keyLight = new DirectionalLight(16767400, 1.35);
keyLight.position.set(4, 6, 5);
scene.add(keyLight);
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
function project(i) {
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
function makeWorld() {
  let i = new Group();
  scene.add(i);
  let t = new Mesh(new BoxGeometry(9, .3, 3), new MeshStandardMaterial({
    color: 4864038,
    roughness: .9
  }));
  t.position.y = -.16, i.add(t);
  let e = new Mesh(new BoxGeometry(3.6, .06, 2.4), new MeshStandardMaterial({
    color: 5925690,
    roughness: 1
  }));
  e.position.set(-1.4, .02, 0), i.add(e);
  let n = new Mesh(new BoxGeometry(4.6, .06, 1.1), new MeshStandardMaterial({
    color: 10122312,
    roughness: .5
  }));
  n.position.set(1.5, .02, 0), i.add(n);
  let s = new Mesh(new SphereGeometry(.42, 20, 16), new MeshStandardMaterial({
      color: 15260870,
      roughness: .4
    })),
    r = new Mesh(new TorusGeometry(.40, .025, 8, 24), new MeshStandardMaterial({
      color: 15771196,
      roughness: .5
    }));
  r.rotation.y = Math.PI / 2, s.add(r), i.add(s);
  let a = makeShadow(.55, .5);
  i.add(a);
  let o = new Mesh(new BoxGeometry(1.3, 1.3, 1.3), new MeshBasicMaterial({
    visible: !1
  }));
  i.add(o);
  let c = new Group(),
    l = new Mesh(new BoxGeometry(.95, .55, .62), materials.wood);
  l.position.y = .47;
  let u = new CylinderGeometry(.16, .16, .09, 12);
  for (let [N, T] of [[-.3, .32], [.3, .32], [-.3, -.32], [.3, -.32]]) {
    let A = new Mesh(u, materials.dark);
    A.rotation.x = Math.PI / 2, A.position.set(N, .16, T), c.add(A);
  }
  c.add(l), i.add(c);
  let d = new Mesh(new CylinderGeometry(.025, .025, .95, 6), new MeshStandardMaterial({
    color: 14272936,
    roughness: .9
  }));
  d.rotation.z = Math.PI / 2 - .25;d.position.set(-.7,.44,0);c.add(d);
  let f = new Mesh(new BoxGeometry(1.5, .9, 1), new MeshBasicMaterial({
    visible: !1
  }));
  i.add(f);
  let m = new Group();
  for (let N = 0; N < 3; N++) {
    let T = new Mesh(new BoxGeometry(.55, .34, .55), new MeshStandardMaterial({
      color: [15771196, 14263135, 15260870][N],
      roughness: .7
    }));
    T.position.y = .18 + N * .35, m.add(T);
  }
  i.add(m);
  let g = new Group(),
    v = new Mesh(new CylinderGeometry(.03, .03, 1.25, 8), materials.dark);
  v.position.y = .62;
  let p = new Mesh(new ConeGeometry(.2, .44, 4), new MeshStandardMaterial({
    color: 15771196,
    roughness: .6
  }));
  p.rotation.z = -Math.PI / 2, p.position.set(.22, 1.05, 0), g.add(v, p), i.add(g);
  let h = new Group(),
    w = new Mesh(new RingGeometry(.58, .7, 28), new MeshBasicMaterial({
      color: 16234837,
      transparent: !0,
      opacity: .9,
      side: DoubleSide
    }));
  w.position.y = .7;
  let E = makeGlow(.55),
    M = typeof innerWidth < "u" && innerWidth > innerHeight;
  return E.position.set(M ? .44 : 0, M ? .64 : .62, M ? -2.43 : 0), h.add(w, E), i.add(h), i.traverse(N => {
    N.frustumCulled = !1;
  }), {
    root: i,
    platform:t,
    grass: e,
    path: n,
    ball: s,
    ballStripe: r,
    ballHit: o,
    ballShadow: a,
    cart: c,
    rope: d,
    ropeHit: f,
    tower: m,
    flag: g,
    goal: h,
    state: {
      x: -1.6,
      v: 0,
      cartX: 1.9
    }
  };
}

const world=makeWorld();
const controller=createController({world,scene,camera,renderer,Vector3,project,hitTest});
bindPlaygroundTheme({scene,renderer,hemisphere,keyLight,fillLight,world,materials,refit:controller.fit});
controller.start();
