import {createController} from './controller.js';
import {bindPlaygroundTheme} from './theme-adapter.js';
import {WebGLRenderer, SRGBColorSpace, Scene, PerspectiveCamera, Vector3, HemisphereLight, DirectionalLight, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, MeshStandardMaterial, CanvasTexture, Mesh, PlaneGeometry, MeshBasicMaterial, Sprite, SpriteMaterial, AdditiveBlending, Raycaster, Vector2, Group, BoxGeometry, Shape, ExtrudeGeometry, RingGeometry, DoubleSide, CylinderGeometry, SphereGeometry} from './vendor/three.js';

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
const hemisphere=new HemisphereLight(16246992, 2759696, .95);scene.add(hemisphere);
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
const hillLeft=-2;

function roundedBox(width,height,depth,radius){
 const x=-width/2,z=-depth/2,w=width,d=depth,r=radius,shape=new Shape();
 shape.moveTo(x+r,z);shape.lineTo(x+w-r,z);shape.quadraticCurveTo(x+w,z,x+w,z+r);shape.lineTo(x+w,z+d-r);shape.quadraticCurveTo(x+w,z+d,x+w-r,z+d);shape.lineTo(x+r,z+d);shape.quadraticCurveTo(x,z+d,x,z+d-r);shape.lineTo(x,z+r);shape.quadraticCurveTo(x,z,x+r,z);
 const geometry=new ExtrudeGeometry(shape,{depth:height,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.006,curveSegments:4});geometry.translate(0,0,-height/2);geometry.rotateX(-Math.PI/2);return geometry;
}
function runner(){const shape=new Shape();shape.moveTo(-.28,-.025);shape.lineTo(.22,-.025);shape.quadraticCurveTo(.34,-.015,.36,.105);shape.lineTo(.325,.11);shape.quadraticCurveTo(.30,.025,.21,.025);shape.lineTo(-.28,.025);shape.closePath();const g=new ExtrudeGeometry(shape,{depth:.04,bevelEnabled:true,bevelSegments:2,bevelSize:.005,bevelThickness:.004});g.translate(0,0,-.02);return g;}

function makeWorld() {
  let i = new Group();
  scene.add(i);
  let t = new Mesh(new BoxGeometry(6.05, .3, 2.6), new MeshStandardMaterial({
    color: 4864038,
    roughness: .95
  }));
  t.position.y = -.18, i.add(t);
  let e = new MeshStandardMaterial({
      color: 7309900,
      roughness: .9
    }),
    n = new MeshStandardMaterial({
      color: 14674418,
      roughness: .25,
      metalness: .15
    }),
    s = null;
  function r(R, H) {
    s && (i.remove(s), s.geometry.dispose());
    let F = new Shape();
    F.moveTo(-2.7, -.05), F.lineTo(hillLeft, -.05), F.lineTo(hillLeft, R), F.lineTo(0,0), F.lineTo(2.9, 0), F.lineTo(2.9, -.05), F.closePath();
    let B = new ExtrudeGeometry(F, {
      depth: 1.3,
      bevelEnabled: !1
    });
    B.translate(0, 0, -.65), s = new Mesh(B, H === "ice" ? n : e), i.add(s);
  }
  let a = new Group(),
    o = new Mesh(roundedBox(.5,.08,.3,.06), materials.amber);
  o.position.y = .1;
  let c = runner(),
    l = new Mesh(c, materials.dark);
  l.position.set(0, .025, .12);
  let h = new Mesh(c, materials.dark);
  h.position.set(0, .025, -.12);
  let u = new Mesh(roundedBox(.2,.16,.2,.025), materials.cream);
  u.position.set(-.08, .22, 0), a.add(o, l, h, u), i.add(a);
  a.scale.setScalar(1.25);
  for(const x of [-.16,.16])for(const z of [-.12,.12]){const post=new Mesh(new BoxGeometry(.04,.055,.04),materials.dark);post.position.set(x,.065,z);a.add(post);}
  for(const z of [-.105,0,.105]){const slat=new Mesh(new BoxGeometry(.52,.018,.085),materials.wood);slat.position.set(0,.151,z);a.add(slat);}
  for(const z of [-.104,.104]){const strap=new Mesh(new BoxGeometry(.027,.164,.009),materials.brass);strap.position.set(-.08,.224,z);a.add(strap);}
  const topStrap=new Mesh(new BoxGeometry(.027,.009,.21),materials.brass);topStrap.position.set(-.08,.306,0);a.add(topStrap);
  const stop=new Mesh(new BoxGeometry(.10,.30,1.20),materials.wood);stop.position.set(2.84,.12,0);i.add(stop);
  const frost=[],tufts=[];
  for(let j=0;j<12;j++){const x=-1.8+j*.36,z=(j%3-1)*.38;const flake=new Mesh(new BoxGeometry(.10,.008,.024),new MeshBasicMaterial({color:0xd8f1f5}));flake.userData.x=x;flake.userData.z=z;frost.push(flake);i.add(flake);}
  for(let j=0;j<13;j++){const x=-1.85+j*.34,z=j%2?.48:-.48;const blade=new Mesh(new CylinderGeometry(0,.018,.12,3),materials.wood.clone());blade.userData.x=x;blade.userData.z=z;tufts.push(blade);i.add(blade);}
  const weave=document.createElement('canvas');weave.width=weave.height=128;const ctx=weave.getContext('2d');ctx.fillStyle='#c6ad7c';ctx.fillRect(0,0,128,128);for(let j=0;j<128;j+=8){ctx.fillStyle='#8b7049';ctx.fillRect(j,0,2,128);ctx.fillStyle='#e1cda6';ctx.fillRect(0,j,128,3);}const weaveMap=new CanvasTexture(weave);weaveMap.colorSpace=SRGBColorSpace;
  let f = new Mesh(new BoxGeometry(1.2, 1.2, 1.2), new MeshBasicMaterial({
    visible: !1
  }));
  i.add(f);
  let p = makeShadow(.42, .5);
  i.add(p);
  function g(R = .17) {
    let H = new Mesh(new RingGeometry(R * .55, R, 28), new MeshBasicMaterial({
      color: 16234837,
      transparent: !0,
      opacity: .95,
      side: DoubleSide
    }));
    H.rotation.x = -Math.PI / 2 + .35;
    let F = new Mesh(new BoxGeometry(.7, .7, .7), new MeshBasicMaterial({
        visible: !1
      })),
      B = new Group();
    return B.add(H, makeGlow(R * 2), F), B.userData.hit = F, B;
  }
  let x = g(),
    m = g(),
    d = g(.15),
    T = g(.15);
  i.add(x, m, d, T);
  let b = new Mesh(new BoxGeometry(.6, .035, .55), new MeshStandardMaterial({
      color: 9071173,
      roughness: 1
    })),
    y = new Mesh(new BoxGeometry(.6, .035, .55), new MeshStandardMaterial({
      color: 10471144,
      roughness: .15,
      metalness: .2
    }));
  b.material.map=weaveMap;
  b.position.set(.9, .04, 0), y.position.set(.9, .04, 0), i.add(b, y);
  let N = new Group();
  for (let [R, H, F] of [[1.95, .1, 15239842], [2.15, -.15, 15909198], [2.05, .32, 14254773]]) {
    let B = new Mesh(new CylinderGeometry(.015, .015, .3, 6), new MeshStandardMaterial({
      color: 5929530
    }));
    B.position.set(R, .15, H);
    let Z = new Mesh(new SphereGeometry(.07, 10, 8), new MeshStandardMaterial({
      color: F,
      roughness: .6
    }));
    Z.position.set(R, .34, H), N.add(B, Z);
  }
  i.add(N);
  let A = new Group(),
    C = new Mesh(new RingGeometry(.58, .7, 28), new MeshBasicMaterial({
      color: 16234837,
      transparent: !0,
      opacity: .9,
      side: DoubleSide
    }));
  C.position.y = .7;
  let L = makeGlow(.55);
  return L.visible=false, A.add(C,L), i.add(A), i.traverse(R => {
    R.frustumCulled = !1;
  }), {
    root: i,endStop:stop,frost,tufts,
    base: t, hillGrass:e,hillIce:n,
    buildHill: r,
    hillMesh: () => s,
    sled: a,
    sledHit: f,
    sledShadow: p,
    spotRaise: x,
    spotMat: m,
    spotLow: d,
    spotHigh: T,
    matRough: b,
    matShiny: y,
    flowers: N,
    hoop: A,
    state: {
      x: -1.85,
      v: 0,
      A: .7,
      surface: "grass",
      mat: "none",
      released: !1
    }
  };
}

const world=makeWorld();
const controller=createController({world,scene,camera,renderer,Vector3,project,hitTest});
bindPlaygroundTheme({scene,renderer,hemisphere,keyLight,fillLight,world,materials,refit:controller.fit});
controller.start();
