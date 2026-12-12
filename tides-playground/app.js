import * as THREE from './vendor/three.module.js';

let REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => {
  REDUCED = e.matches;
  if (REDUCED) { camFrom = null; camT = 1; blinkUntil = 0; }
});
const Q = new URLSearchParams(location.search);

/* ---------- renderer ---------- */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: Q.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
let mode = LearningTheme.mode;
let coastColor=new THREE.Color(0x6bb5ba);
const waterUniforms = { tideTime:{value:0}, tideMode:{value:mode==='dark'?1:0},tideSun:{value:new THREE.Vector3(-6,3.3,-13)},tideLevel:{value:0},tideBeach:{value:0},tideSpin:{value:0},tideMoon:{value:new THREE.Vector3(1,0,0)} };
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.02, 200);
const Y = new THREE.Vector3(0, 1, 0);

const hemi = new THREE.HemisphereLight(0xf7e8d0, 0x4a3524, 1.15);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffd9a8, 1.5);
scene.add(sunLight);scene.add(sunLight.target);
sunLight.castShadow=true;sunLight.shadow.mapSize.set(1024,1024);sunLight.shadow.camera.left=-12;sunLight.shadow.camera.right=12;sunLight.shadow.camera.top=12;sunLight.shadow.camera.bottom=-12;sunLight.shadow.bias=-.0003;

/* ---------- constants ---------- */
const R0 = 1.03;            // calm sea level
const AM = 0.10;           // moon tide height (greatly exaggerated)
const AS = AM * 0.5;        // sun tide height: about half the moon's (NOAA)
const RM = 1.5;            // toy moon orbit radius
const RS = 1.9;             // toy sun distance
const dirOf = (lon, lat) => new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
const P2 = c => (3 * c * c - 1) / 2;
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- stars ---------- */
{
  const N = 700, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 40);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf7e6c8, size: 0.2, transparent: true, opacity: 0.7 })));
}

/* ---------- land ---------- */
const BLOBS = [
  [-0.55, 0.62, 0.62],   // the beach continent
  [-.02,.36,.075],[.07,.28,.052],[.14,.20,.035],[-2.02,.18,.055],[-1.94,.12,.035],
  [2.5, 0.35, 0.34], [-2.4, 0.55, 0.38], [1.4, -0.55, 0.26], [-1.0, -0.8, 0.3], [2.9, -0.3, 0.2],
].map(([lo, la, r],i) => ({ c: dirOf(lo, la), r, east:new THREE.Vector3(-Math.sin(lo),0,Math.cos(lo)), elong:i===0?1.15:(i%2?1.45:1.25) }));
function fieldF(d) {
  let f = -9;
  for (const b of BLOBS) {
    const a = Math.acos(Math.min(1, Math.max(-1, d.dot(b.c))));
    const tangent=Math.max(.001,Math.sin(a)),across=d.dot(b.east)/tangent;
    const stretch=Math.sqrt(Math.max(.1,1.-across*across*(1.-1./(b.elong*b.elong))));
    f = Math.max(f, 1 - a*stretch / b.r);
  }
  const coast = .12*Math.sin(d.x*23+d.z*11)*Math.sin(d.y*27-d.x*9)+.045*Math.sin(d.z*47+d.y*19);
  const bays=.16*Math.sin(d.x*9+d.y*3)*Math.cos(d.z*8-d.y*4)+.08*Math.sin(d.y*13+d.x*4);
  return f+coast+bays;
}
function terrainNoise(x,y,z){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);const h=(x,y,z)=>{const q=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return q-Math.floor(q);};const m=(x,y,t)=>x+(y-x)*t;return m(m(m(h(i,j,k),h(i+1,j,k),a),m(h(i,j+1,k),h(i+1,j+1,k),a),b),m(m(h(i,j,k+1),h(i+1,j,k+1),a),m(h(i,j+1,k+1),h(i+1,j+1,k+1),a),b),c);}
const landH = f => 0.93 + 0.17 * smoothstep(-0.25, 0.45, f);
const Hat = d => {const f=fieldF(d),upland=smoothstep(.12,.62,f),n=(k)=>terrainNoise(d.x*k,d.y*k,d.z*k);const ridge=terrainNoise(d.x*3.5+n(2),d.y*4.,d.z*3.5);return landH(f)+upland*(.004+.028*ridge*ridge);};

const spin = new THREE.Group();           // Earth turns about Y; holds land, flag, stake
scene.add(spin);
const C_SEABED = new THREE.Color(0x547e81), C_SAND = new THREE.Color(0xe6d3a4),
  C_OCHRE = new THREE.Color(0x67865b), C_TERRA = new THREE.Color(0x344d3c), C_ICE = new THREE.Color(0xe8f1ec);
{
  const g = new THREE.SphereGeometry(1, 160, 100);
  const p = g.attributes.position, n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const d = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), tmp = new THREE.Color();
  const eps = 0.004;
  const surf = (dir) => dir.clone().normalize().multiplyScalar(Hat(dir.clone().normalize()));
  for (let i = 0; i < p.count; i++) {
    d.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    const f = fieldF(d);
    let h = Hat(d);
    const ice = smoothstep(1.27, 1.49, Math.abs(Math.asin(d.y)));
    // Polar land omitted in this schematic world, keeping the tidal outline clear.
    p.setXYZ(i, d.x * h, d.y * h, d.z * h);
    // normal from neighbours
    t1.crossVectors(d, Y); if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0); t1.normalize();
    t2.crossVectors(d, t1).normalize();
    a.copy(d).multiplyScalar(h);
    b.copy(d).addScaledVector(t1, eps).normalize(); b.multiplyScalar(Hat(b));
    c.copy(d).addScaledVector(t2, eps).normalize(); c.multiplyScalar(Hat(c));
    b.sub(a); c.sub(a);
    const nn = new THREE.Vector3().crossVectors(b, c).normalize();
    if (nn.dot(d) < 0) nn.negate();
    n.setXYZ(i, nn.x, nn.y, nn.z);
    // colour by field
    if (f < -0.02) tmp.copy(C_SEABED);
    else if (f < 0.2) tmp.copy(C_SAND).lerp(C_OCHRE, smoothstep(0.01, 0.15, f));
    else {const ridge=smoothstep(1.115,1.16,h);tmp.copy(C_OCHRE).lerp(C_TERRA,.20+.40*terrainNoise(d.x*12,d.y*12,d.z*12));tmp.lerp(new THREE.Color(0xb7b29b),ridge*.6);tmp.multiplyScalar(.95+.12*terrainNoise(d.x*64,d.y*64,d.z*64));}
    if (f >= -0.02 && f < 0) tmp.lerp(C_SAND, 0.5);
    // No small polar disk competing with the tide.
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const landMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96});
  landMat.onBeforeCompile=sh=>{
   sh.vertexShader='varying vec3 landP;\n'+sh.vertexShader;
   sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n landP=position;');
   sh.uniforms.tideSun=waterUniforms.tideSun;sh.uniforms.tideMode=waterUniforms.tideMode;sh.uniforms.tideSpin=waterUniforms.tideSpin;
   sh.fragmentShader='uniform vec3 tideSun;uniform float tideMode;uniform float tideSpin;varying vec3 landP;\n'+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float grain=sin(landP.x*460.+sin(landP.z*270.))*sin(landP.y*410.+sin(landP.x*310.));
    float region=.5+.5*sin(landP.x*4.7+landP.z*3.1)*cos(landP.y*5.2-landP.z*2.);
    float interior=smoothstep(1.075,1.115,length(landP));
    float dry=interior*(.38+.62*region);
    float forest=.5+.5*sin(landP.x*37.+landP.y*29.)*sin(landP.z*33.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.27,.13),smoothstep(.30,.78,dry)*.35);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.90,.75),(1.-interior)*.34);
    diffuseColor.rgb*=1.-smoothstep(.60,.90,forest)*.07;
    diffuseColor.rgb*=.97+.022*grain;
    float co=cos(tideSpin),si=sin(tideSpin);vec3 worldN=normalize(vec3(co*landP.x+si*landP.z,landP.y,-si*landP.x+co*landP.z));
    float day=smoothstep(-.30,.32,dot(worldN,normalize(tideSun)));
    diffuseColor.rgb*=mix(mix(.8,.65,tideMode),1.,day);`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float nc=cos(tideSpin),ns=sin(tideSpin);vec3 radial=normalize(vec3(nc*landP.x+ns*landP.z,landP.y,-ns*landP.x+nc*landP.z));normal=normalize(mix(normalize((viewMatrix*vec4(radial,0.)).xyz),normal,.68));`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`float lc=cos(tideSpin),ls=sin(tideSpin);vec3 ln=normalize(vec3(lc*landP.x+ls*landP.z,landP.y,-ls*landP.x+lc*landP.z));float ld=smoothstep(-.32,.35,dot(ln,normalize(tideSun)));outgoingLight*=mix(mix(.9,.75,tideMode),1.,ld);
#include <opaque_fragment>`);
  };
  spin.add(new THREE.Mesh(g,landMat));
}

/* Low coastal forest canopies follow the spherical terrain. */
{
 const geo=new THREE.IcosahedronGeometry(1,0),mat=new THREE.MeshStandardMaterial({color:0x315a3b,roughness:1});
 const sites=[];
 for(let i=0;i<1900;i++){
  const d=dirOf(i*2.399963,Math.asin(-.97+1.94*((i*.618034)%1))),f=fieldF(d);
  if(f<.23||f>.69||terrainNoise(d.x*9,d.y*9,d.z*9)<.46)continue;
  sites.push({d,i});
 }
 const canopy=new THREE.InstancedMesh(geo,mat,sites.length),dummy=new THREE.Object3D(),shade=new THREE.Color();
 sites.forEach(({d,i},j)=>{placeOnSurface(dummy,d,Hat(d)+.010);dummy.scale.set(.012+(i%3)*.002,.018+(i%5)*.002,.012);dummy.updateMatrix();canopy.setMatrixAt(j,dummy.matrix);shade.setHSL(.27+(i%5)*.009,.24,.19+(i%7)*.012);canopy.setColorAt(j,shade);});spin.add(canopy);
}

/* the beach spot: top of the beach, just above the highest tide line */
const PIN_LAT = 0.62;
let PIN_LON = 0;
for (let lo = -0.55; lo < 1.4; lo += 0.002) {
  if (fieldF(dirOf(lo, PIN_LAT)) <= 0.24) { PIN_LON = lo; break; }
}
const pinDir = dirOf(PIN_LON, PIN_LAT);
const pinH = Hat(pinDir);
const east = new THREE.Vector3(-Math.sin(PIN_LON), 0, Math.cos(PIN_LON));      // toward the sea
const north = new THREE.Vector3().crossVectors(east, pinDir).negate().normalize();
function placeOnSurface(obj, dir, h) {
  obj.position.copy(dir).multiplyScalar(h);
  obj.quaternion.setFromUnitVectors(Y, dir);
}
const flag = new THREE.Group();
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.8 }));
  pole.position.y = 0.045;
  const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.045, 3), new THREE.MeshStandardMaterial({ color: 0xf0a63c, roughness: 0.6, emissive: 0x532f08 }));
  cloth.rotation.z = -Math.PI / 2; cloth.position.set(0.016, 0.075, 0);
  flag.add(pole, cloth);
  placeOnSurface(flag, pinDir, pinH); flag.scale.setScalar(0.75);
  spin.add(flag);
}
/* tide stake down the beach: striped, so the waterline reads against it */
{
  const d = dirOf(PIN_LON + 0.13, PIN_LAT);
  const stake = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.016, 8),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf3e7d3 : 0xc96f4a, roughness: 0.7 }));
    seg.position.y = 0.008 + i * 0.016; stake.add(seg);
  }
  placeOnSurface(stake, d, Hat(d) - 0.004);
  spin.add(stake);
}
/* soft marker so the beach can be found from far away */
function glowTex(rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, `rgba(${rgb},0.95)`); g.addColorStop(0.4, `rgba(${rgb},0.3)`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const pinGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('240,166,60'), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 }));
pinGlow.material.depthTest=true;pinGlow.scale.setScalar(0.18); pinGlow.renderOrder = 0;
pinGlow.position.copy(pinDir).multiplyScalar(pinH + 0.03);
spin.add(pinGlow);

/* ---------- ocean ---------- */
const ocean = (() => {
  const g = new THREE.SphereGeometry(1, 96, 64);
  const p = g.attributes.position;
  const dirs = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    dirs.set([v.x, v.y, v.z], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05, transparent: false, opacity: 1 }));
  scene.add(m);
  return { mesh: m, dirs };
})();
ocean.mesh.material.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,waterUniforms);
 shader.vertexShader='varying vec3 tideWorld;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
 tideWorld=(modelMatrix*vec4(transformed,1.)).xyz;`);
 shader.fragmentShader=`uniform float tideTime; uniform float tideMode; uniform float tideBeach; uniform float tideSpin;uniform vec3 tideSun;uniform vec3 tideMoon;varying vec3 tideWorld;
 float tideHash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float tideNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(tideHash(i),tideHash(i+vec3(1,0,0)),f.x),mix(tideHash(i+vec3(0,1,0)),tideHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(tideHash(i+vec3(0,0,1)),tideHash(i+vec3(1,0,1)),f.x),mix(tideHash(i+vec3(0,1,1)),tideHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
 `+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 if(tideBeach<.5){
 vec3 wd=normalize(tideWorld);float co=cos(tideSpin),si=sin(tideSpin);
 vec3 d=vec3(co*wd.x-si*wd.z,wd.y,si*wd.x+co*wd.z);float f=-9.;
 ${BLOBS.map(b=>`{float a=acos(clamp(dot(d,vec3(${b.c.x.toFixed(7)},${b.c.y.toFixed(7)},${b.c.z.toFixed(7)})),-1.,1.));float across=dot(d,vec3(${b.east.x.toFixed(7)},0.,${b.east.z.toFixed(7)}))/max(.001,sin(a));f=max(f,1.-a*sqrt(max(.1,1.-across*across*${(1-1/(b.elong*b.elong)).toFixed(7)}))/${b.r.toFixed(5)});}`).join('\n')}
 f+=.12*sin(d.x*23.+d.z*11.)*sin(d.y*27.-d.x*9.)+.045*sin(d.z*47.+d.y*19.);
 f+=.16*sin(d.x*9.+d.y*3.)*cos(d.z*8.-d.y*4.)+.08*sin(d.y*13.+d.x*4.);
 float shelfWidth=.03+.34*tideNoise(d*13.+vec3(tideNoise(d*31.)));float rim=smoothstep(-shelfWidth,.17,f);rim*=.25+.75*tideNoise(d*29.);
 vec3 deep=mix(vec3(.022,.16,.36),vec3(.008,.065,.15),tideMode);
 vec3 shallow=mix(vec3(.20,.58,.65),vec3(.08,.29,.40),tideMode);
 float basin=tideNoise(d*7.+vec3(tideNoise(d*13.)));deep*=.97+.04*basin;float eddy=tideNoise(d*24.+vec3(tideNoise(d*11.)*1.6));deep*=.985+.03*eddy;
 float crown=pow(abs(dot(wd,normalize(tideMoon))),5.);deep*=1.-crown*.26;deep=mix(deep,shallow*.65,(1.-crown)*.16);
 diffuseColor.rgb=mix(deep,shallow,rim*.35);
 float facing=max(0.,dot(wd,normalize(tideSun-tideWorld)));
 float day=smoothstep(-.30,.32,dot(wd,normalize(tideSun)));diffuseColor.rgb*=mix(mix(.8,.65,tideMode),1.,day);
 float edge=.995+.0010*sin(atan(d.z,d.x)*5.)+.0007*sin(atan(d.z,d.x)*9.);
 // No polar paint patch in this schematic world.
 }
 `);
 shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec2 waterCoord=vec2(tideWorld.x+tideWorld.y*.7,tideWorld.z+tideWorld.y*.4);
 float rip=(tideNoise(vec3(waterCoord.x*25.,waterCoord.y*15.,tideTime*.18))-.5)*1.3+(tideNoise(vec3(waterCoord*61.,tideTime*.23))-.5)*.5;
 float dist=length(cameraPosition-tideWorld);
 float waveFade=mix(1.,clamp(8./max(dist,1.),.1,1.),tideBeach);
 normal=normalize(normal+vec3(rip*.085,sin(waterCoord.x*13.-tideTime)*.06,0.)*waveFade);`);
 shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 vec3 V=normalize(cameraPosition-tideWorld),L=normalize(tideSun-tideWorld);
 vec3 H=normalize(V+L);
 float shine=pow(max(0.,dot(normal,normalize((viewMatrix*vec4(H,0.)).xyz))),95.);
 float flicker=.48+.52*sin(tideWorld.x*31.+tideWorld.z*23.+sin(tideWorld.z*11.)+tideTime);
 float glint=shine*flicker*.3;
 if(tideBeach<.5){
 vec3 N=normalize(normalize(tideWorld));float fres=pow(1.-max(0.,dot(N,V)),4.);
 totalEmissiveRadiance+=mix(vec3(.06,.15,.20),vec3(.035,.10,.16),tideMode)*fres*1.5;
 vec3 reflection=H;
 float streak=pow(max(0.,dot(N,reflection)),62.);
 float fleck=.35+.65*tideNoise(tideWorld*72.+vec3(tideTime*.13,0.,0.));
 glint=streak*fleck*.045+pow(max(0.,dot(N,H)),55.)*.02;
 float sky=pow(max(0.,dot(N,L)),5.);
 totalEmissiveRadiance+=mix(vec3(.018,.035,.04),vec3(.004,.012,.02),tideMode)*sky;
 }
 totalEmissiveRadiance+=mix(vec3(.86,.59,.25),vec3(.55,.78,.94),tideMode)*glint;`);
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`if(tideBeach<.5){float day=smoothstep(-.32,.35,dot(normalize(tideWorld),normalize(tideSun)));outgoingLight*=mix(mix(.9,.75,tideMode),1.,day);}
#include <opaque_fragment>`);
};
ocean.mesh.material.roughness=.68;ocean.mesh.material.metalness=0;
const cLow = new THREE.Color(0x163f59), cMid = new THREE.Color(0x327e99), cHigh = new THREE.Color(0x90ced3);
const tmpC = new THREE.Color();

/* the state of the sky and the water */
const S = {
  m: 0,            // moon angle (lon, in the equator plane)
  mT: 0,           // moon target while dragging
  sun: 1.5,        // sun angle
  sunT: 1.5,
  naive: 0,        // 1 = "moon pulls only the near water" first idea, 0 = real
  sunAmt: 0,       // how much the sun's pull counts
  spin: 2.1, spinRate: 0, spinTarget: 0,
  tug: 0,
  moonVis: 0, sunVis: 0, arrowVis: 0, pinVis: 0,
};
function tideAt(d, st = S) {
  const M = dirOf(st.m, 0), Sn = dirOf(st.sun, 0);
  const cm = d.dot(M), cs = d.dot(Sn);
  const real = AM * P2(cm);
  const near = AM * Math.pow(Math.max(0, cm), 1.4);
  return st.naive * near + (1 - st.naive) * real + st.sunAmt * AS * P2(cs);
}
const _d = new THREE.Vector3();
function updateOcean() {
  const p = ocean.mesh.geometry.attributes.position, n = ocean.mesh.geometry.attributes.normal, c = ocean.mesh.geometry.attributes.color;
  const M = dirOf(S.m, 0), Sn = dirOf(S.sun, 0);
  const dr = ocean.dirs;
  for (let i = 0; i < p.count; i++) {
    const x = dr[i * 3], y = dr[i * 3 + 1], z = dr[i * 3 + 2];
    const cm = x * M.x + y * M.y + z * M.z, cs = x * Sn.x + y * Sn.y + z * Sn.z;
    const h = S.naive * AM * Math.pow(Math.max(0, cm), 1.4) + (1 - S.naive) * AM * P2(cm) + S.sunAmt * AS * P2(cs);
    // Extra display-only stretch is confined to the visible ocean limb.
    // Physical tideAt remains unchanged for the beach and learning gates.
    const viewDot=(x*camera.position.x+y*camera.position.y+z*camera.position.z)/camera.position.length();
    const limb=Math.pow(Math.max(0,1-viewDot*viewDot),4);
    
    const displayLift=.10*Math.pow(Math.abs(cm),5)*(1-S.naive)+.10*Math.pow(Math.max(0,cm),5)*S.naive;
    const r = R0 + h + displayLift*limb;
    p.setXYZ(i, x * r, y * r, z * r);
    const gm=AM*(S.naive*1.4*Math.pow(Math.max(0,cm),.4)+(1-S.naive)*3*cm),gs=S.sunAmt*AS*3*cs;
    const nx=x-(gm*(M.x-cm*x)+gs*(Sn.x-cs*x))/r,ny=y-(gm*(M.y-cm*y)+gs*(Sn.y-cs*y))/r,nz=z-(gm*(M.z-cm*z)+gs*(Sn.z-cs*z))/r,nl=Math.hypot(nx,ny,nz);
    n.setXYZ(i,nx/nl,ny/nl,nz/nl);

  }
  p.needsUpdate = true; n.needsUpdate = true;
}

/* atmosphere */
{
  const m = new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(0x83c7d3) } },
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec3 vN; uniform vec3 c; void main(){ float i = pow(max(0.0,0.62 - dot(vN, vec3(0.0,0.0,1.0))), 3.0); gl_FragColor = vec4(c*i*0.35, i*0.2);}'
  });
  const a = new THREE.Mesh(new THREE.SphereGeometry(1.25, 48, 32), m); a.renderOrder = -1;
  scene.add(a);
}

/* Sparse high cloud wisps follow the tidal surface. */
let cloudShell;
{
 const haze=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{dark:waterUniforms.tideMode},vertexShader:'varying vec3 p;varying vec3 n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float dark;varying vec3 p;varying vec3 n;void main(){float rim=pow(1.-max(0.,n.z),5.);float band=exp(-pow((p.y-.48-.05*sin(p.x*11.+p.z*7.))/.018,2.));float fade=smoothstep(.3,.65,p.x)*smoothstep(.96,.65,p.x);float shred=.5+.5*sin(p.x*79.+sin(p.y*51.)*2.);float band2=exp(-pow((p.y-.40-.05*sin(p.x*10.+p.z*7.))/.009,2.));float band3=exp(-pow((p.y-.57-.04*sin(p.x*10.+p.z*9.))/.008,2.));float cloud=(band+band2*.6+band3*.5)*fade*shred*.15;vec3 c=mix(vec3(.57,.78,.83),vec3(.23,.51,.67),dark);gl_FragColor=vec4(mix(c,vec3(.9,.94,.93),cloud),cloud);}' });
 cloudShell=new THREE.Mesh(new THREE.SphereGeometry(1,40,24),haze);scene.add(cloudShell);
}

/* ---------- moon, sun, orbit ring, arrows ---------- */
function moonTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#e6dcc6'; x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(150,135,110,${0.15 + Math.random() * 0.2})`;
    x.beginPath(); x.arc(Math.random() * 256, 20 + Math.random() * 88, 3 + Math.random() * 11, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const moon = new THREE.Group();
const moonGeo=new THREE.SphereGeometry(.17,48,32);{
 const p=moonGeo.attributes.position,craters=[];for(let i=0;i<18;i++){const d=dirOf(i*2.39996,Math.asin(-.9+1.8*((i*.618034)%1)));craters.push({d,r:.1+(i%4)*.035});}
 for(let i=0;i<p.count;i++){const d=new THREE.Vector3(p.getX(i),p.getY(i),p.getZ(i)).normalize();let h=.17;for(const c of craters){const a=Math.acos(Math.max(-1,Math.min(1,d.dot(c.d))));h-=.005*Math.exp(-((a/c.r)**4));h+=.003*Math.exp(-(((a-c.r)/.035)**2));}p.setXYZ(i,d.x*h,d.y*h,d.z*h);}moonGeo.computeVertexNormals();
}
const moonBall = new THREE.Mesh(moonGeo, new THREE.MeshStandardMaterial({ map: moonTexture(), roughness: 1, emissive: 0x2a2418 }));
const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('243,231,211'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
moonGlow.scale.setScalar(0.62);
moon.add(moonBall, moonGlow);
moon.visible = false; scene.add(moon);

const sunObj = new THREE.Group();
const sunSurface=new THREE.ShaderMaterial({vertexShader:'varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 vP;varying vec3 vN;void main(){float face=max(0.,vN.z);float cell=.5+.5*sin(vP.x*320.+sin(vP.z*220.))*sin(vP.y*310.+sin(vP.x*200.));vec3 c=mix(vec3(1.,.29,.035),vec3(1.,.81,.31),pow(face,.45));c*=.94+.06*cell;gl_FragColor=vec4(c,1.);}'});
sunObj.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24),sunSurface));
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('240,166,60'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
sunGlow.scale.setScalar(1.1);
sunObj.add(sunGlow);
sunObj.visible = false; scene.add(sunObj);

/* interaction cues: one breathing spotlight on the thing to touch */
function cueSprite(scale) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('240,166,60'), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  s.scale.setScalar(scale); s.renderOrder = 9; s.visible = false; return s;
}
const earthCue = cueSprite(3.6); scene.add(earthCue);
const sunCue = cueSprite(1.7); sunObj.add(sunCue);

const ring = new THREE.Mesh(new THREE.TorusGeometry(RM, 0.0035, 6, 200), new THREE.MeshBasicMaterial({ color: 0xf3e7d3, transparent: true, opacity: 0 }));
ring.rotation.x = Math.PI / 2; scene.add(ring);

/* three pull arrows (near water, Earth, far water): lengths show the pull */
const arrows = new THREE.Group(); scene.add(arrows);
const ARROW = [{ at: 1.1, len: 0.5 }, { at: 0, len: 0.34 }, { at: -1.1, len: 0.2 }];
const arrowMats = [];
ARROW.forEach(a => {
  const mat = new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0, depthTest: false });
  arrowMats.push(mat);
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, a.len - 0.07, 8), mat);
  shaft.rotation.z = -Math.PI / 2; shaft.position.x = (a.len - 0.07) / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 12), mat);
  head.rotation.z = -Math.PI / 2; head.position.x = a.len - 0.035;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), mat);
  g.add(shaft, head, dot);
  g.renderOrder = 9; g.children.forEach(c => c.renderOrder = 9);
  a.obj = g; arrows.add(g);
});
function placeArrows() {
  // local +x of each arrow points at the moon
  ARROW.forEach(a => {
    a.obj.position.copy(dirOf(S.m, 0)).multiplyScalar(a.at * (a.at ? 1 + (a.at > 0 ? AM * S.tug * 0 : 0) : 0));
    a.obj.rotation.y = -S.m;
    a.obj.scale.setScalar(0.35 + 0.65 * Math.min(1, S.tug * 1.15));
    a.obj.visible = S.arrowVis > 0.01;
  });
  arrowMats.forEach(m => m.opacity = S.arrowVis * 0.9);
}

/* ---------- a beach at human scale: the same tide, not a second model ---------- */
const beach=new THREE.Group();beach.position.x=30;scene.add(beach);
const sandGeo=new THREE.PlaneGeometry(60,60,120,120);sandGeo.rotateX(-Math.PI/2);
const sandPos=sandGeo.attributes.position, sandColors=[];
const sandShade=new THREE.Color();
function beachHeight(x,z){return -.24+z*.145+.12*Math.sin(x*.55+z*.2)*smoothstep(0,5,z)+.48*Math.exp(-((x+5)**2/10+(z-4)**2/8));}
for(let i=0;i<sandPos.count;i++){const x=sandPos.getX(i),z=sandPos.getZ(i),y=beachHeight(x,z);sandPos.setY(i,y);sandShade.set(0xdfc998).lerp(new THREE.Color(0x698561),smoothstep(.45,1.15,y)*.68);sandShade.multiplyScalar(1+.025*Math.sin(x*29)*Math.sin(z*31));sandColors.push(sandShade.r,sandShade.g,sandShade.b);}
sandGeo.setAttribute('color',new THREE.Float32BufferAttribute(sandColors,3));sandGeo.computeVertexNormals();
const beachLand=new THREE.Mesh(sandGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}));beachLand.receiveShadow=true;beach.add(beachLand);
beachLand.material.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,waterUniforms);
 shader.vertexShader='varying vec3 shoreP;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 shoreP=position;`);
 shader.fragmentShader='uniform float tideLevel;varying vec3 shoreP;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float wet=1.-smoothstep(tideLevel+.03,tideLevel+.19,shoreP.y);
 diffuseColor.rgb*=mix(1.,.63,wet);
 float grain=sin(shoreP.x*180.)*sin(shoreP.z*173.);
 diffuseColor.rgb*=1.+grain*.025;`);
 shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=mix(.93,.52,wet);`);
};
const beachSeaMat=new THREE.MeshStandardMaterial({color:0x3b8b9f,roughness:.67,metalness:0,transparent:false,opacity:1});
beachSeaMat.onBeforeCompile=ocean.mesh.material.onBeforeCompile;
const beachSea=new THREE.Mesh(new THREE.PlaneGeometry(500,500,1,1),beachSeaMat);beachSea.rotation.x=-Math.PI/2;beachSea.position.z=-120;beach.add(beachSea);
const beachStake=new THREE.Group();beachStake.position.set(.2,beachHeight(.2,.55),.55);beach.add(beachStake);
for(let i=0;i<12;i++){const seg=new THREE.Mesh(new THREE.CylinderGeometry(.045,.046,.13,12),new THREE.MeshStandardMaterial({color:i%2?0xf3efe0:0x8d4f3e,roughness:.85}));seg.position.y=i*.13;seg.castShadow=true;beachStake.add(seg);}
const stakeTop=new THREE.Mesh(new THREE.ConeGeometry(.07,.12,12),new THREE.MeshStandardMaterial({color:0x6c685a,roughness:.8}));stakeTop.position.y=1.54;beachStake.add(stakeTop);
const stakeRim=new THREE.Mesh(new THREE.TorusGeometry(.065,.012,8,32),new THREE.MeshStandardMaterial({color:0xd9b768,metalness:.65,roughness:.28}));stakeRim.rotation.x=Math.PI/2;stakeRim.position.y=1.49;beachStake.add(stakeRim);
const beachRocks=new THREE.MeshStandardMaterial({color:0x8e9589,roughness:.95}),pebbleGeo=new THREE.IcosahedronGeometry(1,1);
const instanceDummy=new THREE.Object3D();
const pebbles=new THREE.InstancedMesh(pebbleGeo,beachRocks,82);pebbles.castShadow=true;pebbles.receiveShadow=true;beach.add(pebbles);
for(let i=0;i<82;i++){const x=-8+(i*3.79)%16,z=1+(i*1.618)%5;instanceDummy.position.set(x,beachHeight(x,z)+.04,z);instanceDummy.scale.set(.06+(i%4)*.025,.045+(i%3)*.03,.07);instanceDummy.rotation.set(i*.8,i*.45,i*.1);instanceDummy.updateMatrix();pebbles.setMatrixAt(i,instanceDummy.matrix);}
const grassMat=new THREE.MeshStandardMaterial({color:0x6e8052,roughness:1,side:THREE.DoubleSide}),grassGeo=new THREE.BufferGeometry();grassGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.025,0,0,.025,0,0,.055,.35,0],3));grassGeo.computeVertexNormals();
const grasses=new THREE.InstancedMesh(grassGeo,grassMat,120);grasses.castShadow=true;beach.add(grasses);
for(let i=0;i<120;i++){const x=-8+(i*2.39996)%16,z=3+(i*1.618)%3;instanceDummy.position.set(x,beachHeight(x,z),z);instanceDummy.rotation.set(0,i*2.4,.15*Math.sin(i));instanceDummy.scale.set(.7,.3+(i%7)*.065,.7);instanceDummy.updateMatrix();grasses.setMatrixAt(i,instanceDummy.matrix);}
const foamMat=new THREE.MeshBasicMaterial({color:0xe7f2e8,transparent:true,opacity:.4,depthWrite:false});
const seaFoam=new THREE.InstancedMesh(new THREE.SphereGeometry(.026,5,3),foamMat,72);beach.add(seaFoam);
function updateFoam(height){seaFoam.position.y=height+.008;for(let i=0;i<72;i++){const x=-9+i*.25;instanceDummy.position.set(x,0,(height+.24)/.145+.05*Math.sin(i*.75+(REDUCED?0:ts)));instanceDummy.rotation.set(0,0,0);instanceDummy.scale.set(2.7*(1.5+Math.sin(i*2.1+(REDUCED?0:ts))*.6),.3,1);instanceDummy.updateMatrix();seaFoam.setMatrixAt(i,instanceDummy.matrix);}seaFoam.instanceMatrix.needsUpdate=true;}
/* Rounded offshore rocks and a small headland frame the measuring stake. */
const islandMat=new THREE.MeshStandardMaterial({color:0x657d72,roughness:.93});
for(let i=0;i<5;i++){const rock=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),islandMat);rock.position.set(-11-i*1.5,-.3,-15-i*2.2);rock.scale.set(1.5+i*.3,.38+i*.1,1.3+i*.2);rock.castShadow=true;rock.receiveShadow=true;beach.add(rock);}
/* Tiny waterbirds, modeled as paired curved wings. */
const birdMat=new THREE.LineBasicMaterial({color:0x55747e});
for(let i=0;i<5;i++){const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.15,0,0),new THREE.Vector3(-.07,.045,0),new THREE.Vector3(0,0,0),new THREE.Vector3(.07,.045,0),new THREE.Vector3(.15,0,0)]);const gull=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(16)),birdMat);gull.position.set(-3+i*.7,1.6+(i%2)*.22,-7-i*.7);beach.add(gull);}
/* Soft horizon clouds are shaped volumes, not labels or painted UI. */
const cloudMat=new THREE.MeshStandardMaterial({color:0xe8eeea,roughness:1,transparent:false,opacity:1,depthWrite:true});
cloudMat.onBeforeCompile=sh=>{
 sh.vertexShader='varying vec3 cloudN;\n'+sh.vertexShader;
 sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n cloudN=normal;');
 sh.fragmentShader='varying vec3 cloudN;\n'+sh.fragmentShader;
 sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 diffuseColor.rgb*=mix(vec3(.86,.69,.50),vec3(1.),smoothstep(-.6,.6,cloudN.y));`);
};
const cloudGeo=new THREE.SphereGeometry(1,20,12);
for(const [cx,cy,cz,scale] of [[-48,8,-118,1.2],[2,12,-130,.9],[70,7,-110,.7]]){
 const bank=new THREE.Group();bank.position.set(cx,cy,cz);bank.scale.setScalar(scale*.75);
 for(let i=0;i<7;i++){const puff=new THREE.Mesh(cloudGeo,cloudMat);puff.position.set((i-3)*1.8,Math.sin(i*.6)*.8,Math.cos(i)*.5);puff.scale.set(2.2,1.1+(i%3)*.7,1.8);bank.add(puff);}beach.add(bank);
}
const beachSun=new THREE.Mesh(new THREE.SphereGeometry(1.25,24,16),new THREE.MeshBasicMaterial({color:0xffd28a}));beachSun.position.set(-35,3.8,-100);beach.add(beachSun);
const beachSunGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex('255,216,145'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.35}));beachSunGlow.position.copy(beachSun.position);beachSunGlow.scale.setScalar(6);beach.add(beachSunGlow);

/* ---------- camera ---------- */
let camFrom = null, camT = 1, camDur = 1.8;
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
function fitDist(r, elev) {
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const halfW = halfH * camera.aspect;
  const margin=camera.aspect<.8?1.08:1.08;
  return Math.max(r * margin / Math.sin(Math.atan(halfW)), Math.max(1.68,r*1.08) * 1.08 / halfH, 2.6);
}
function worldView(r, elevDeg) {
  const e = THREE.MathUtils.degToRad(elevDeg), d = fitDist(r, e);
  const target=new THREE.Vector3(0,-.12,0);
  return { p: new THREE.Vector3(0, Math.sin(e) * d, Math.cos(e) * d).add(target), t: target };
}
function beachView() {
  const tall=camera.aspect<.8;
  return {p:new THREE.Vector3(30+(tall?2.5:6),tall?3.1:2.7,tall?8.3:7),t:new THREE.Vector3(30,.35,-2.4)};
}
let viewKind = 'beach';
function desiredView() {
  if (viewKind === 'beach') return beachView();
  if (viewKind === 'sun') return worldView(RS + 0.12, 44);
  return worldView(RM + 0.05, 62);
}
function setView(kind, instant) {
  const snap = { p: camera.position.clone(), t: camTgt.clone() };
  viewKind = kind;
  if (instant) { camFrom = null; camT = 1; return; }
  camFrom = snap; camT = REDUCED ? 0.999 : 0; camDur = 1.9;
}
function applyCamera(dt) {
  const des = desiredView();
  if (camFrom && camT < 1) {
    camT = Math.min(1, camT + dt / camDur);
    const k = smoothstep(0, 1, camT);
    camPos.lerpVectors(camFrom.p, des.p, k); camTgt.lerpVectors(camFrom.t, des.t, k);
    if (camT >= 1) camFrom = null;
  } else { camPos.copy(des.p); camTgt.copy(des.t); }
  camera.position.copy(camPos);
  camera.up.set(0, 1, 0);
  if (viewKind === 'beach' && (!camFrom)) camera.up.set(0,1,0);
  else if (camFrom && viewKind === 'beach') {
    const up = new THREE.Vector3(0,1,0);
    camera.up.lerp(up, smoothstep(0, 1, camT)).normalize();
  }
  camera.lookAt(camTgt);
}
function resize() {
  const dock=document.getElementById('dock').getBoundingClientRect();
  const h=Math.max(180,Math.floor(dock.top-12));
  document.documentElement.style.setProperty('--stage-height',h+'px');
  renderer.setSize(innerWidth,h);
  camera.aspect=innerWidth/h;
  camera.clearViewOffset();camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- input: one pointer, meaning depends on the step ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let dragging = false, lastX = 0, lastAng = null, holding = false;
const cv = renderer.domElement;
cv.tabIndex=0;cv.setAttribute('role','application');cv.setAttribute('aria-label','Tidal world. Arrow keys move the Moon, Earth or Sun. Hold Space to reveal the second bulge.');
cv.addEventListener('keydown',e=>{
 if(!sheet.hidden)return;
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();
 if(stepIx===1&&e.key.startsWith('Arrow')){S.mT+=(e.key==='ArrowLeft'||e.key==='ArrowDown'?-.18:.18);stepState.travel+=.18;}
 if(stepIx===2&&e.key===' ')holding=true;
 if(stepIx===3&&e.key.startsWith('Arrow')){const delta=e.key==='ArrowLeft'||e.key==='ArrowDown'?-.18:.18;S.spin+=delta;stepState.turned=(stepState.turned||0)+Math.abs(delta);}
 if(stepIx===4&&e.key.startsWith('Arrow'))S.sunT+=(e.key==='ArrowLeft'||e.key==='ArrowDown'?-.18:.18);
 e.stopPropagation();lastAct=performance.now();
});cv.addEventListener('keyup',e=>{if(e.key===' ')holding=false;});cv.addEventListener('blur',()=>holding=false);

function pointerAngle(e) {
  const rect=cv.getBoundingClientRect();
  ptr.set(((e.clientX-rect.left) / rect.width) * 2 - 1, -((e.clientY-rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = new THREE.Vector3();
  if (!ray.ray.intersectPlane(plane, hit)) return null;
  return Math.atan2(hit.z, hit.x);
}
cv.addEventListener('pointerdown', e => {
  dragging = true; lastX = e.clientX; lastAng = null;
  lastAct = performance.now();
  tapSig = { m: S.mT, sun: S.sunT, spin: S.spin, tug: S.tug, t: lastAct };
  cv.setPointerCapture(e.pointerId);
  if (stepIx === 2) holding = true;

});
cv.addEventListener('pointermove', e => {
  if (!dragging) return;
  if (stepIx === 1 || stepIx === 4) {
    const a = pointerAngle(e); if (a === null) return;
    if (stepIx === 1) S.mT = a; else S.sunT = a;
    lastAct = performance.now();
  } else if (stepIx === 3) {
    const dx = e.clientX - lastX; lastX = e.clientX;
    S.spin += dx * 0.012; S.spinRate = 0; stepState.turned = (stepState.turned || 0) + Math.abs(dx * 0.012);
    lastAct = performance.now();
  }
});
const endDrag = () => { dragging = false; holding = false; };
cv.addEventListener('pointerup', () => {
  endDrag();
  if (!tapSig || gateDone[stepIx]) { tapSig = null; return; }
  // per-step signature: only the field this step's gesture moves (spin creeps on every step)
  const eps = 1e-4;
  const unchanged = stepIx === 0 ? true
    : stepIx === 1 ? Math.abs(wrapPi(S.mT - tapSig.m)) < 0.02
    : stepIx === 2 ? Math.abs(S.tug - tapSig.tug) < eps
    : stepIx === 3 ? Math.abs(S.spin - tapSig.spin) < eps
    : Math.abs(wrapPi(S.sunT - tapSig.sun)) < 0.02;
  const quickRelease = stepIx === 2 && S.tug < 0.97 && performance.now() - tapSig.t < 600;
  if (unchanged || quickRelease) wrongTap();
  tapSig = null;
});
cv.addEventListener('pointercancel', () => { endDrag(); tapSig = null; });

/* ---------- steps ---------- */
const calloutEl = document.getElementById('callout');
const dotsEl = document.getElementById('dots');
const btnNext = document.getElementById('btnNext');
const nextLabel = document.getElementById('nextLabel');
const btnBack = document.getElementById('btnBack');
const btnReset = document.getElementById('btnReset');
const hintEl = document.getElementById('hint');
let stepIx = 0, stepState = {}, gateDone = [], touched = [], calloutText = '';

function setCallout(text) {
  if (text === calloutText) return;
  calloutText = text;
  calloutEl.classList.remove('show');
  if (!text) return;
  setTimeout(() => { if (calloutText === text) { calloutEl.textContent = text; calloutEl.classList.add('show'); } }, REDUCED ? 0 : 200);
}
function setGate(ok) {
  const was = !btnNext.hidden;
  if (!ok && document.activeElement===btnNext) document.getElementById('btnInfo').focus({preventScroll:true});
  btnNext.hidden = !ok;
  calloutEl.classList.toggle('complete',ok);
  btnNext.classList.toggle('ready', ok);
  if (ok && !was) { btnNext.classList.remove('ready'); void btnNext.offsetWidth; btnNext.classList.add('ready'); }
}
const TXT = {
  why: 'Watch the striped tide marker. The sea climbs, then slips back. What pulls it?',
  moon: 'Your beach is at the flag. Drag the Moon around Earth and watch the sea rise.',
  moonDone: 'The water heaps up on the side the Moon is on.',
  tug: 'One heap would mean one high tide a day. Your beach had two. Press and hold on the Earth.',
  tugDone: 'The Moon tugs the Earth harder than it tugs the far water. The far water is left behind: a second heap.',
  name: 'These are tidal bulges. Turn the Earth: your beach passes through two high tides.',
  high: 'High tide at the flag. It sits inside a bulge.',
  low: 'Low tide at the flag. It sits between the bulges.',
  sun: 'The Sun pulls too, about half as hard. Slide it around the Earth.',
  spring: 'Sun and Moon pull along one line. The bulges grow: spring tides.',
  neap: 'Sun and Moon pull from the sides. Their bulges fight, so the tides stay small: neap tides.',
};
const STEPS = [
  { // 0 why
    enter() {
      S.spinTarget = REDUCED ? 0 : 0.4; stepState = { day: 0 };
      if(REDUCED){S.spinRate=0;S.spin=0;gateDone[0]=true;}
      setView('beach'); setCallout(TXT.why); setGate(!!gateDone[0]);
    },
    update(dt) {
      stepState.day = (stepState.day || 0) + Math.abs(S.spinRate) * dt;
      if (stepState.day > Math.PI * 2 * 0.95 && !gateDone[0]) { gateDone[0] = true; setGate(true); }
    },
    exit() {},
  },
  { // 1 drag the moon
    enter() {
      S.spinTarget = 0; stepState = { travel: 0, last: S.m };
      S.mT = S.m; setView('world');
      setCallout(gateDone[1] ? TXT.moonDone : TXT.moon); setGate(!!gateDone[1]);
    },
    update(dt) {
      if (dragging) stepState.travel += Math.abs(wrapPi(S.m - stepState.last)); stepState.last = S.m;
      if (stepState.travel > 1.5 && !gateDone[1]) { gateDone[1] = true; setCallout(TXT.moonDone); setGate(true); }
    },
  },
  { // 2 tug
    enter() {
      S.spinTarget = 0; S.mT = 0; setView('world');
      setCallout(gateDone[2] ? TXT.tugDone : TXT.tug); setGate(!!gateDone[2]);
    },
    update(dt) {
      if (holding && S.tug < 1) S.tug = Math.min(1, S.tug + dt * (REDUCED ? 0.4 : 0.38));
      if (S.tug > 0.97 && !gateDone[2]) { gateDone[2] = true; setCallout(TXT.tugDone); setGate(true); }
    },
  },
  { // 3 name the bulges, turn the earth
    enter() {
      S.spinTarget = 0; S.tug = 1; setView('world');
      stepState = { turned: stepState.turned || 0, mode: '' };
      setCallout(gateDone[3] ? TXT.high : TXT.name); setGate(!!gateDone[3]);
    },
    update(dt) {
      const g = tideAt(pinWorld()) / AM;      // -0.5 .. 0.5 at this latitude
      if (stepState.turned > 0.25) {
        if (g > 0.3 && stepState.mode !== 'h') { stepState.mode = 'h'; setCallout(TXT.high); }
        else if (g < -0.2 && stepState.mode !== 'l') { stepState.mode = 'l'; setCallout(TXT.low); }
      }
      if (stepState.turned > 2.4 && !gateDone[3]) { gateDone[3] = true; setGate(true); }
    },
  },
  { // 4 the sun
    enter() {
      S.spinTarget = 0; setView('sun'); stepState = { spring: gateDone[4], neap: gateDone[4], mode: '' };
      S.sunT = S.sun;
      setCallout(gateDone[4] ? TXT.sun : TXT.sun); setGate(!!gateDone[4]);
    },
    update(dt) {
      const a = Math.abs(Math.cos(S.sun - S.m));
      if (a > 0.93 && stepState.mode !== 's') { stepState.mode = 's'; stepState.spring = true; setCallout(TXT.spring); }
      else if (a < 0.28 && stepState.mode !== 'n') { stepState.mode = 'n'; stepState.neap = true; setCallout(TXT.neap); }
      else if (a > 0.4 && a < 0.8 && stepState.mode !== '') { stepState.mode = ''; setCallout(TXT.sun); }
      if (stepState.spring && stepState.neap && !gateDone[4]) { gateDone[4] = true; setGate(true); nextLabel.textContent = 'Ride the tide again'; finaleBeat(); }
    },
  },
];
/* ---------- interaction cues: spotlight, idle urge, wrong-tap ---------- */
const HINTS = [
  'No tapping needed. Watch one full day go by.',
  'Drag the Moon around the Earth.',
  'Press and hold on the Earth.',
  'Drag sideways to turn the Earth.',
  'Slide the Sun around the Earth.',
];
let lastAct = performance.now(), urgeOn = false, urgeAt = 0, blinkUntil = 0, tapSig = null;
function hideHint() { hintEl.classList.remove('show', 'urge'); urgeOn = false; }
function showHint(urge) {
  hintEl.textContent = HINTS[stepIx];
  hintEl.classList.add('show'); hintEl.classList.toggle('urge', !!urge);
  urgeOn = !!urge; urgeAt = performance.now();
}
function wrongTap() {
  lastAct = performance.now();
  if (!REDUCED) blinkUntil = lastAct + 1050;
  showHint(true);
}
function updateCues() {
  const nowMs = performance.now();
  const active = !gateDone[stepIx];
  if (!active) { if (urgeOn || hintEl.classList.contains('show')) hideHint(); }
  else if (!urgeOn && nowMs - lastAct > 6500) showHint(true);
  else if (urgeOn && nowMs - urgeAt > 8000) { urgeAt = nowMs; if (!REDUCED) blinkUntil = nowMs + 1050; }
  const cue = (stepIx === 2 || stepIx === 3) ? earthCue : stepIx === 4 ? sunCue : null;
  for (const s of [earthCue, sunCue]) {
    const on = active && s === cue;
    if (on) {
      s.visible = true;
      const t = nowMs / 1000;
      s.material.opacity = nowMs < blinkUntil ? (Math.sin(t * 18) > 0 ? 0.95 : 0.15)
        : REDUCED ? 0.55 : 0.45 + 0.3 * Math.sin(t * (urgeOn ? 5.2 : 1.8));
    } else if (s.visible) {
      s.material.opacity *= 0.85; if (s.material.opacity < 0.02) s.visible = false;
    }
  }
}
function pinWorld() { return pinDir.clone().applyAxisAngle(Y, S.spin); }
const targets = (ix) => ({
  moonVis: ix >= 1 ? 1 : 0,
  naive: ix === 1 ? 1 : ix === 2 ? 1 - S.tug : 0,
  sunAmt: ix === 4 ? 1 : 0,
  sunVis: ix === 4 ? 1 : 0,
  arrowVis: ix === 2 ? 1 : 0,
  pinVis: ix >= 1 ? 1 : 0,
  ringVis: ix >= 1 ? 1 : 0,
});
function renderDots() {
  dotsEl.innerHTML = STEPS.map((_, i) => `<i class="${i < stepIx ? 'done' : i === stepIx ? 'now' : ''}"></i>`).join('');
  if(stepIx===0&&document.activeElement===btnBack)document.getElementById('btnInfo').focus({preventScroll:true});
  btnBack.hidden = stepIx === 0;
  nextLabel.textContent = ['Meet the Moon','Find the second bulge','Turn the Earth','Bring in the Sun','Ride the tide again'][stepIx];
}
function goto(ix, instant) {
  stage.classList.remove("finale");btnNext.classList.remove("finale-ready");finaleAt=-1;
  stepIx = Math.max(0, Math.min(STEPS.length - 1, ix));
  renderDots();
  STEPS[stepIx].enter();
  hideHint(); lastAct = performance.now(); blinkUntil = 0;
  if (instant || REDUCED) { setView(viewKind, true); }
  if(REDUCED){const t=targets(stepIx);Object.assign(S,{moonVis:t.moonVis,sunVis:t.sunVis,sunAmt:t.sunAmt,arrowVis:t.arrowVis,pinVis:t.pinVis,naive:t.naive});}
  if (stepIx === STEPS.length - 1 && gateDone[4]) {setGate(true);finaleBeat();}
}
btnNext.addEventListener('click', () => {
  if (btnNext.hidden) return;
  if (stepIx === STEPS.length - 1) return fullReset();
  goto(stepIx + 1);
});
btnBack.addEventListener('click', () => goto(stepIx - 1));
function fullReset() {
  gateDone = []; touched = []; stepState = {};
  Object.assign(S, { m: 0, mT: 0, sun: 1.5, sunT: 1.5, naive: 0, sunAmt: 0, tug: 0, spin: 2.1, spinRate: 0 });
  goto(0);
}
btnReset.addEventListener('click', ()=>{ closeSheet(); fullReset(); });
const sheet = document.getElementById('sheet');
let restoreFocus=null;
function closeSheet(){sheet.hidden=true;restoreFocus?.focus({preventScroll:true});}
document.getElementById('btnInfo').addEventListener('click',()=>{restoreFocus=document.activeElement;sheet.hidden=false;document.getElementById('btnCloseSheet').focus();});
document.getElementById('btnCloseSheet').addEventListener('click',closeSheet);
sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet();});
addEventListener('keydown',e=>{
 if(!sheet.hidden){if(e.key==='Escape'){e.preventDefault();closeSheet();}if(e.key==='Tab'){const f=[...sheet.querySelectorAll('button,a[href]')],i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f.at(-1).focus();}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus();}}return;}
 if(e.target===cv)return;
 if(e.key==='ArrowRight'&&!btnNext.hidden){e.preventDefault();btnNext.click();}
 if(e.key==='ArrowLeft'&&!btnBack.hidden){e.preventDefault();btnBack.click();}
});
LearningTheme.bind('#btnTheme');
LearningTheme.subscribe(st=>{
 mode=st.mode;const dark=mode==='dark';
 waterUniforms.tideMode.value=dark?1:0;
 hemi.color.set(dark?0xc7e2f0:0xe9f5ef);hemi.groundColor.set(dark?0x263b48:0x899b87);hemi.intensity=dark?.65:.85;
 sunLight.color.set(dark?0xc0def1:0xffd18d);sunLight.intensity=dark?1.8:2.4;
 moonBall.material.emissive.set(dark?0x172b39:0x191e1c);
 coastColor.set(dark?0x448a9d:0x6bb5ba);beachSeaMat.color.set(dark?0x226d8a:0x438fa0);beachSun.material.color.set(dark?0xe6f0f0:0xffd28a);cloudMat.color.set(dark?0x7895a6:0xfff4de);cloudMat.emissive.set(dark?0x14202b:0x806d51);beachSunGlow.material.color.set(dark?0xb9e0ed:0xffdda3);

 scene.traverse(o=>{if(o.isPoints)o.material.opacity=dark?.7:.08;});
 ring.material.color.set(dark?0xb6d6e1:0x597c8a);
});

/* ---------- loop ---------- */
const clock = new THREE.Clock();
function smoothTo(cur, tgt, dt, rate) { return cur + (tgt - cur) * (1 - Math.exp(-rate * dt)); }
let ts = 0;
let finaleAt = -1;
function finaleBeat(){finaleAt=ts;stage.classList.add("finale");btnNext.classList.add("finale-ready");setView("beach",true);}
function frame() {
  const dt = Math.max(0, Math.min(0.1, clock.getDelta())) * (Q.has('fast') ? 4 : 1);
  ts += dt;
  waterUniforms.tideTime.value=REDUCED?0:ts;
  const celebrating=stepIx===4&&!!gateDone[4]&&finaleAt>=0;
  const beachOn=stepIx===0||celebrating;stage.classList.toggle('shore-view',beachOn);waterUniforms.tideBeach.value=beachOn?1:0;beach.visible=beachOn;spin.visible=!beachOn;ocean.mesh.visible=!beachOn;
  if(beachOn){const elapsed=Math.max(0,ts-finaleAt);const surge=REDUCED?1:Math.min(1,elapsed/2.4);const height=celebrating? .08+.48*(surge*surge*(3-2*surge)):.08+tideAt(pinWorld())*4;waterUniforms.tideLevel.value=height;beachSea.position.y=height;updateFoam(height);}

  // moon follows the finger with a soft lag
  S.m += wrapPi(S.mT - S.m) * (1 - Math.exp(-14 * dt));
  S.sun += wrapPi(S.sunT - S.sun) * (1 - Math.exp(-14 * dt));
  S.spinRate = smoothTo(S.spinRate, S.spinTarget, dt, 1.6);
  if (stepIx !== 3 || !dragging) S.spin += S.spinRate * dt;
  spin.rotation.y = S.spin;waterUniforms.tideSpin.value=S.spin;

  const T = targets(stepIx);
  const k = (a, b, r = 3) => smoothTo(a, b, dt, r);
  S.naive = stepIx === 2 ? 1 - S.tug : k(S.naive, T.naive, 2.2);
  S.sunAmt = k(S.sunAmt, T.sunAmt, 2.2);
  S.moonVis = k(S.moonVis, T.moonVis, 3);
  S.sunVis = k(S.sunVis, T.sunVis, 3);
  S.arrowVis = k(S.arrowVis, T.arrowVis, 4);
  S.pinVis = k(S.pinVis, T.pinVis, 3);

  STEPS[stepIx].update(dt);
  updateCues();

  // sky
  const Md = dirOf(S.m, 0), Sd = dirOf(S.sun, 0);waterUniforms.tideMoon.value.copy(Md);
  moon.position.copy(Md).multiplyScalar(RM);
  moon.visible = !beachOn && S.moonVis > 0.01; moon.scale.setScalar(Math.max(0.001, S.moonVis));
  {
    const nowMs = performance.now(), t = nowMs / 1000;
    const on = stepIx === 1 && !gateDone[1];
    moonGlow.material.opacity = !on ? 0.45 * S.moonVis
      : nowMs < blinkUntil ? (Math.sin(t * 18) > 0 ? 0.95 : 0.15)
      : REDUCED ? 0.7 : 0.55 + 0.3 * Math.sin(t * (urgeOn ? 5.2 : 1.8));
  }
  sunObj.position.copy(Sd).multiplyScalar(RS);
  sunObj.visible = !beachOn && S.sunVis > 0.01; sunObj.scale.setScalar(Math.max(0.001, S.sunVis));
  ring.visible=!beachOn;ring.material.opacity = 0.18 * S.moonVis;
  if(beachOn){sunLight.position.copy(beachSun.position).add(beach.position);sunLight.target.position.set(30,0,1);waterUniforms.tideSun.value.copy(sunLight.position);}else{sunLight.position.set(Sd.x*10,.6,Sd.z*10);sunLight.target.position.set(0,0,0);waterUniforms.tideSun.value.copy(sunLight.position);}
  pinGlow.visible=false;
  flag.scale.setScalar(lerp(0.75, 2.8, S.pinVis));
  placeArrows();

  if(!beachOn){updateOcean();const p=cloudShell.geometry.attributes.position;for(let i=0;i<p.count;i++){_d.set(p.getX(i),p.getY(i),p.getZ(i)).normalize();const r=R0+tideAt(_d)+.008;p.setXYZ(i,_d.x*r,_d.y*r,_d.z*r);}p.needsUpdate=true;}
  cloudShell.visible=!beachOn;
  hemi.intensity=beachOn?(mode==='dark'?.65:.85):(mode==='dark'?.48:.65);
  applyCamera(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ---------- boot ---------- */
if (Q.has('m')) { S.m = S.mT = parseFloat(Q.get('m')); }
if (Q.has('sun')) { S.sun = S.sunT = parseFloat(Q.get('sun')); }
if (Q.has('tug')) { S.tug = parseFloat(Q.get('tug')); }
if (Q.has('spin')) { S.spin = parseFloat(Q.get('spin')); }
const startStep = Q.has('step') ? parseInt(Q.get('step'), 10) : 0;
if (Q.has('pass')) for (let i = 0; i < 5; i++) gateDone[i] = true;
if (Q.has('freeze')) { S.spinTarget = 0; }
renderDots();
goto(startStep, Q.has('step'));
if (Q.has('freeze')) { S.spinTarget = 0; S.spinRate = 0; }
// first frame: skip camera tween and settle states for step jumps
if (Q.has('step')) {
  const T = targets(stepIx);
  Object.assign(S, { moonVis: T.moonVis, sunAmt: T.sunAmt, sunVis: T.sunVis, arrowVis: T.arrowVis, pinVis: T.pinVis, naive: stepIx === 1 ? 1 : stepIx === 2 ? 1 - S.tug : 0 });
}
window.__tides = { S, goto, renderer, scene, camera, objects:{moon,sunObj,pinGlow,flag,beach,beachSea,beachStake}, get view(){return viewKind;}, resources:()=>({geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,programs:renderer.info.programs.length}), get step() { return stepIx; }, tideAt, pinWorld, get gateDone(){return gateDone;}, get urge() { return urgeOn; }, poke() { lastAct -= 10000; }, hint: () => hintEl.textContent };
requestAnimationFrame(frame);
