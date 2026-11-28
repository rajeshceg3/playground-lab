import {createController} from './controller.js';
import {bindPlaygroundTheme} from './theme-adapter.js';
import {WebGLRenderer, SRGBColorSpace, Scene, PerspectiveCamera, Vector3, HemisphereLight, DirectionalLight, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, MeshStandardMaterial, CanvasTexture, Sprite, SpriteMaterial, AdditiveBlending, Raycaster, Vector2, Group, Mesh, BoxGeometry, PlaneGeometry, RingGeometry, MeshBasicMaterial, DoubleSide, IcosahedronGeometry, CylinderGeometry, SphereGeometry, ConeGeometry} from './vendor/three.js';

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
const hemisphere=new HemisphereLight(16246992,2759696,.95);scene.add(hemisphere);
const fillLight=new DirectionalLight(0xc5e5f1,.85);fillLight.position.set(-4,3,-2);scene.add(fillLight);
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
function makeGlow(i = .5, t = "rgba(240,166,60,") {
  let e = document.createElement("canvas");
  e.width = e.height = 128;
  let n = e.getContext("2d"),
    s = n.createRadialGradient(64, 64, 2, 64, 64, 64);
  s.addColorStop(0, t + "0.9)"), s.addColorStop(.4, t + "0.28)"), s.addColorStop(1, t + "0)"), n.fillStyle = s, n.fillRect(0, 0, 128, 128);
  let r = new CanvasTexture(e);
  r.colorSpace = SRGBColorSpace;
  let o = new Sprite(new SpriteMaterial({
    map: r,
    transparent: !0,
    depthWrite: !1,
    blending: AdditiveBlending
  }));
  return o.scale.setScalar(i), o;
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
var waterHeight = .72,
  floorY = .06;
var shelfHeight = 1.62,
  tankX = .15;
function makeWorld() {
  let i = new Group();
  scene.add(i);
  let t = new Mesh(new BoxGeometry(3.15, .16, 1.75), new MeshStandardMaterial({
    color: 4864038,
    roughness: .95
  }));
  t.position.set(tankX,-.11,0), i.add(t);
  let e = new Group();
  e.position.x = tankX, i.add(e);
  let n = new MeshStandardMaterial({
      color: 12572904,
      transparent: !0,
      opacity: .16,
      roughness: .1,
      metalness: .1
    }),
    s = 2.7,
    r = 1.25,
    o = 1.15,
    a = new Mesh(new BoxGeometry(s + .12, .06, r + .12), new MeshStandardMaterial({
      color: 6967608,
      roughness: .8
    }));
  a.position.y = 0, e.add(a);
  let c = [new BoxGeometry(s + .12, o, .05), new BoxGeometry(.05, o, r)],
    l = new Mesh(c[0], n);
  l.position.set(0, o / 2, -r / 2);
  let u = new Mesh(c[0], n);
  u.position.set(0, o / 2, r / 2);
  let f = new Mesh(c[1], n);
  f.position.set(-s / 2, o / 2, 0);
  let d = new Mesh(c[1], n);
  d.position.set(s / 2, o / 2, 0), e.add(l, u, f, d);
  const rimMaterial=new MeshStandardMaterial({color:0x9eb5c0,roughness:.42,metalness:.22});
  const rim=(w,h,d,x,y,z)=>{const mesh=new Mesh(new BoxGeometry(w,h,d),rimMaterial);mesh.position.set(x,y,z);e.add(mesh);};
  for(const x of [-s/2-.025,s/2+.025])for(const z of [-r/2-.025,r/2+.025])rim(.015,o,.015,x,o/2,z);
  for(const z of [-r/2-.025,r/2+.025])rim(s+.065,.015,.015,0,o,z);
  for(const x of [-s/2-.025,s/2+.025])rim(.015,.015,r+.065,x,o,0);
  let m = new Mesh(new BoxGeometry(s, waterHeight, r), new MeshStandardMaterial({
    color: 5208730,
    transparent: !0,
    opacity: .42,
    roughness: .3
  }));
  m.position.y = waterHeight / 2 + .03, e.add(m);
  let g = new Mesh(new PlaneGeometry(s, r), new MeshStandardMaterial({
    color: 9418968,
    transparent: !0,
    opacity: .35,
    roughness: .15
  }));
  g.rotation.x = -Math.PI / 2, g.position.y = waterHeight + .032, e.add(g);
  let M = new Mesh(new BoxGeometry(2.4, .07, .9), materials.wood);
  M.position.set(tankX - .25, shelfHeight - .035, 0), i.add(M);
  let p = new Mesh(new RingGeometry(.16, .2, 28), new MeshBasicMaterial({
    color: 13624562,
    transparent: !0,
    opacity: 0,
    side: DoubleSide
  }));
  p.rotation.x = -Math.PI / 2, p.position.y = waterHeight + .04, i.add(p);
  function woodGrain(){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const c=canvas.getContext('2d');c.fillStyle='#f4ebdb';c.fillRect(0,0,256,128);
    for(let j=0;j<28;j++){c.strokeStyle=j%4?'rgba(108,67,29,.15)':'rgba(108,67,29,.24)';c.lineWidth=j%4?1:1.7;c.beginPath();for(let x=0;x<=256;x+=4){const y=j*5+Math.sin(x*.035+j*.61)*1.8;x?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();}
    const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;return map;
  }
  const grain=woodGrain();materials.wood.map=grain;t.material.map=grain;
  function h() {
    let H = new Mesh(new BoxGeometry(.34, .34, .34), materials.wood);
    return H.userData = {
      rho: .42,
      h: .34,
      name: "block"
    }, H;
  }
  function E() {
    let H = new Mesh(new IcosahedronGeometry(.19, 0), new MeshStandardMaterial({
      color: 9274744,
      roughness: .95
    }));
    H.scale.y=.38/.3232473134994507;
    return H.userData = {
      rho: 2.6,
      h: .38,
      name: "rock"
    }, H;
  }
  function b() {
    let H = new Group(),
      G = new Mesh(new CylinderGeometry(.15, .15, .95, 14), materials.wood);
    return G.rotation.z = Math.PI / 2, H.add(G), H.userData = {
      rho: .55,
      h: .3,
      name: "log"
    }, H;
  }
  function y(H) {
    let G = new Mesh(new SphereGeometry(.17, 18, 14), new MeshStandardMaterial({
      color: 14258239,
      roughness: H ? .35 : .7
    }));
    return G.userData = {
      rho: H ? 2.2 : .35,
      h: .34,
      name: H ? "solidBall" : "hollowBall"
    }, G;
  }
  function D() {
    let H = new Mesh(new BoxGeometry(.85, .09, .5), materials.wood);
    return H.userData = {
      rho: .5,
      h: .09,
      name: "plank"
    }, H;
  }
  function T() {
    let H = new Mesh(new CylinderGeometry(.16, .16, .22, 14), new MeshStandardMaterial({
      color: 14266474,
      roughness: .9
    }));
    return H.userData = {
      rho: .24,
      h: .22,
      name: "cork"
    }, H;
  }
  function A() {
    let H = new Mesh(new BoxGeometry(.55, .1, .4), new MeshStandardMaterial({
      color: 9274744,
      roughness: .95
    }));
    return H.userData = {
      rho: 2.4,
      h: .1,
      name: "stone"
    }, H;
  }
  let C = new Group(),
    S = new Mesh(new ConeGeometry(.16, .34, 4), new MeshStandardMaterial({
      color: 15260870,
      roughness: .6
    }));
  S.rotation.z = Math.PI, S.rotation.y = Math.PI / 4, S.scale.y = .55;
  let x = new Mesh(new PlaneGeometry(.16, .2), new MeshBasicMaterial({
    color: 15771196,
    side: DoubleSide
  }));
  x.position.set(.02, .2, 0), C.add(S, x), C.visible = !1, i.add(C);
  let R = new Mesh(new RingGeometry(.38, .46, 28), new MeshBasicMaterial({
    color: 16234837,
    transparent: !0,
    opacity: .9,
    side: DoubleSide
  }));
  R.rotation.x = -Math.PI / 2, R.position.set(tankX + .35, waterHeight + .035, 0), R.visible = !1;
  let k = makeGlow(.8);
  k.position.copy(R.position), k.visible = !1, i.add(R, k);
  let O = new Mesh(new BoxGeometry(.9, .9, .9), new MeshBasicMaterial({
    visible: !1
  }));
  i.add(O);
  let V = {
    block: h(),
    rock: E(),
    log: b(),
    hollowBall: y(!1),
    solidBall: y(!0),
    plank: D(),
    cork: T(),
    stone: A()
  };
  for (let H of Object.keys(V)) V[H].visible = !1, i.add(V[H]);
  return i.traverse(H => {
    H.frustumCulled = !1;
  }), {
    root: i,
    rimMaterial,
    base:t,
    glass:n,
    tank: e,
    water: m,
    surf: g,
    shelf: M,
    splash: p,
    boat: C,
    raftSpot: R,
    raftGlow: k,
    dropHit: O,
    items: V,
    state: {
      drops: []
    }
  };
}

const world=makeWorld();
const controller=createController({world,camera,renderer,scene,Vector3,hitTest,project});
bindPlaygroundTheme({scene,renderer,hemisphere,keyLight,fillLight,world,materials,refit:controller.fit});
controller.start();
