import * as THREE from './vendor/three.module.js';

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('reduced');
/* The cue waits for the sentence: reading-time floor, the fleet formula. */
const cueDelay = (q) => REDUCED ? 1800 : Math.min(4600, Math.max(2200, 1000 + (q || '').length * 1000 / 26));
const Q = new URLSearchParams(location.search);

/* ---------- renderer ---------- */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: Q.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.02, 200);

const hemi = new THREE.HemisphereLight(0xf7e8d0, 0x3a2c1e, 1.05);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffd9a8, 1.1);
sunLight.position.set(-3.8,2.8,-1.2);
scene.add(sunLight);
sunLight.castShadow=true;
Object.assign(sunLight.shadow.camera,{left:-3.2,right:3.2,top:3.5,bottom:-3.5,near:.5,far:14});
sunLight.shadow.mapSize.set(1024,1024);
sunLight.shadow.bias=-.0006;sunLight.shadow.normalBias=.012;

const fillLight = new THREE.DirectionalLight(0xc2dfeb, 0.65);
fillLight.position.set(3, 2.5, -3); scene.add(fillLight);
let sceneMode = 'light', terrainMesh, skirtMesh, terrainPalette;
scene.fog = new THREE.FogExp2(0xe9eddf, 0.025);


/* ---------- helpers ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smoothTo = (cur, tgt, dt, rate) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));

function glowTex(rgb, hard) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, `rgba(${rgb},${hard ? 1 : 0.95})`);
  g.addColorStop(0.4, `rgba(${rgb},${hard ? 0.85 : 0.3})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function streakTex() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 64;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(200,226,235,0)');
  g.addColorStop(0.55, 'rgba(200,226,235,0.9)');
  g.addColorStop(1, 'rgba(230,244,250,0.95)');
  x.fillStyle = g; x.fillRect(3, 0, 10, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- terrain: sea basin left, beach, hill and mountain right ---------- */
function footprint(x,z) {
  const cx=-.15,hx=2.8,hz=2.7;
  const nx=(x-cx)/hx,nz=z/hz,r=Math.hypot(nx,nz);
  const angle=Math.atan2(nz,nx),edge=1;
  if(r>edge){x=cx+nx*hx*edge/r;z=nz*hz*edge/r;}
  return {x,z};
}
function groundH(x, z) {
  const beach = smoothstep(-1.05, -0.42, x+.16*Math.sin(z*1.8)+.06*Math.sin(z*4.1));          // 0 in sea -> 1 on land
  let h = -0.30 * (1 - beach) + 0.02 * beach;
  h += beach * 0.22 * smoothstep(-0.4, 0.85, x);      // gentle upslope
  const dx = x - 1.0, dz = z;
  // Three connected ridges. The same ground function carries the river and props.
  h += 1.20 * Math.exp(-(dx * dx / .60 + dz * dz / .48));
  h += .62 * Math.exp(-((x-1.95)**2/.30+(z+1.12)**2/.50));
  h += .39 * Math.exp(-((x-.08)**2/.32+(z+1.28)**2/.45));
  h += beach*.09*Math.sin(x*10.5+z*3.1)*Math.sin(z*7.2)*Math.exp(-((x-1.05)**2+z*z)/1.5);  // the mountain
  h += beach*.045*Math.sin(x*24+z*5)*Math.sin(z*17)*Math.exp(-((x-1.1)**2+z*z)/1.2);
  const peak=Math.exp(-((x-1.05)**2/.7+z*z/.7));h+=peak*.075*Math.sin(Math.atan2(z,x-1.05)*6+Math.hypot(x-1.05,z)*5)*smoothstep(.03,.19,Math.hypot(x-1.05,z))*(1-smoothstep(.7,1.7,Math.hypot(x-1.05,z)));
  h += 0.018 * Math.sin(x * 3.1) * Math.sin(z * 2.7); // gentle noise
  const basin=1-smoothstep(.62,.9,Math.hypot(x-.55,z-1.35));h=lerp(h,.135,basin);
  return h;
}
{
  const g = new THREE.PlaneGeometry(5.6, 5.4, 72, 48);
  g.translate(-0.15, 0, 0);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const C_SEABED = new THREE.Color(0x6b8078), C_SAND = new THREE.Color(0xe3c48c),
    C_OCHRE = new THREE.Color(0xcf9a58), C_TERRA = new THREE.Color(0xa95f43),
    C_SNOW = new THREE.Color(0xf0e6d0);
  const tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const edge=footprint(p.getX(i),p.getZ(i));const x=edge.x,z=edge.z;p.setX(i,x);p.setZ(i,z);
    const h = groundH(x, z);
    p.setY(i, h);
    if (h < -0.06) tmp.copy(C_SEABED);
    else if (h < 0.09) tmp.copy(C_SAND);
    else if (h < 0.5) tmp.copy(C_SAND).lerp(C_OCHRE, smoothstep(0.09, 0.5, h));
    else tmp.copy(C_OCHRE).lerp(C_TERRA, smoothstep(0.5, 1.15, h));
    tmp.lerp(C_SNOW, smoothstep(1.05, 1.3, h));
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  terrainMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 })); terrainMesh.receiveShadow=true; scene.add(terrainMesh);
}

/* Fine soil grain and small, instanced watershed context. */
function soilGrain() {
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  const im=x.createImageData(128,128);let seed=91;
  for(let i=0;i<im.data.length;i+=4){seed=(seed*16807)%2147483647;const v=224+seed%32;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}
  x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(9,9);return t;
}
terrainMesh.material.bumpMap=soilGrain();terrainMesh.material.bumpScale=.027;
const contextMaterials={
  wood:new THREE.MeshStandardMaterial({color:0x84715a,roughness:.92}),
  leaf:new THREE.MeshStandardMaterial({color:0x497e68,roughness:.92}),
  stone:new THREE.MeshStandardMaterial({color:0x8b9fa2,roughness:.88})
};
const treeSites=[[.32,.63,.92],[1.64,.72,1.1],[2.05,-.52,.85],[.24,-1.16,.90],[1.38,-1.53,.76],[2.28,.42,.74],[1.9,.6,.57],[1.75,.9,.64],[2.1,.3,.58],[.12,-1.4,.55],[.38,-1.65,.65],[1.1,-1.7,.5],[2.22,-.8,.62],[.04,.8,.52],[1.55,1.42,.63],[1.89,1.16,.71],[2.04,.99,.55],[1.3,1.8,.48],[.42,-1.85,.51],[.67,-1.9,.72],[.91,-1.82,.57]];
const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.025,.036,.22,8),contextMaterials.wood,treeSites.length);
const crownProfile=[[0,0],[.12,.01],[.14,.035],[.09,.08],[.04,.16],[.012,.22],[0,.24]].map(v=>new THREE.Vector2(...v));
const crowns=new THREE.InstancedMesh(new THREE.LatheGeometry(crownProfile,12),contextMaterials.leaf,treeSites.length*3);
// Branch-tier silhouette with uneven tips, not perfectly turned cone rings.
{const g=crowns.geometry,p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),f=1+.14*Math.sin(a*5+y*43)+.065*Math.cos(a*9-y*29);p.setXYZ(i,x*f,y+.007*Math.sin(a*7+y*21),z*f);const v=.83+.17*(.5+.5*Math.cos(a*3+y*37));c.push(v,v,v);}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();contextMaterials.leaf.vertexColors=true;contextMaterials.leaf.roughness=.84;}
const dummy=new THREE.Object3D();
for(let i=0;i<treeSites.length;i++){
  const [x,z,k]=treeSites[i],y=groundH(x,z);
  dummy.position.set(x,y+.11*k,z);dummy.scale.setScalar(k);dummy.rotation.set(0,0,0);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
  for(let j=0;j<3;j++){
    const f=k*(1-j*.22);dummy.position.set(x,y+k*(.12+j*.12),z);dummy.scale.set(f,f,f);dummy.updateMatrix();crowns.setMatrixAt(i*3+j,dummy.matrix);crowns.setColorAt(i*3+j,new THREE.Color().setHSL(.39+(i%3)*.012,.14,.82+(i%4)*.04));
  }
}
trunks.castShadow=crowns.castShadow=true;trunks.receiveShadow=crowns.receiveShadow=true;scene.add(trunks,crowns);
const rockSites=[[-.50,.64,.075],[-.16,.82,.054],[.24,.58,.063],[.01,1.45,.056],[.8,1.95,.051],[1.16,1.22,.066],[.97,.42,.085],[1.24,.53,.06],[1.85,.95,.09],[2.12,.77,.055]];
const rocks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),contextMaterials.stone,rockSites.length);
rockSites.forEach(([x,z,k],i)=>{
  dummy.position.set(x,groundH(x,z)+k*.35,z);dummy.scale.set(k,k*.6,k*.8);dummy.rotation.set(.15*i,.7*i,.12*i);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);
});rocks.castShadow=rocks.receiveShadow=true;scene.add(rocks);

/* ---------- the sea ---------- */
const SEA = { x0: -2.90, x1: -0.38, z: 2.65 };
let seaMesh, seaBase;
{
  const nx = 44, nz = 32;
  const ps=[],ix=[];
  for(let j=0;j<=nz;j++) {const z=-2.7+5.4*j/nz,left=-.15-2.8*Math.sqrt(Math.max(0,1-(z/2.7)**2)),right=Math.max(left,Math.min(-.15+2.8*Math.sqrt(Math.max(0,1-(z/2.7)**2)),coastX(z)));
    for(let i=0;i<=nx;i++){const x=lerp(left,right,i/nx);ps.push(x,0,z);}
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;ix.push(a,c,b,b,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setIndex(ix);g.computeVertexNormals();
  seaBase = g.attributes.position.array.slice();
  const colors=[];for(let i=0;i<g.attributes.position.count;i++){const p=g.attributes.position,x=p.getX(i),z=p.getZ(i),depth=smoothstep(-.48,-.12,groundH(x,z)),v=.72+.3*depth+.07*Math.sin(z*3+x*2);const shallow=smoothstep(-.29,-.06,groundH(x,z));const shore=1-smoothstep(.02,.48,coastX(z)-x);colors.push(lerp(v*(.74+.35*shallow),.68,shore*.62),lerp(v*(.92+.13*shallow),1.28,shore*.62),lerp(v*(1.03-.05*shallow),1.18,shore*.62));}
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  seaMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    color: 0x3d8299, vertexColors:true, roughness: 0.28, metalness: 0.26, transparent: true, opacity: 0.98, emissive: 0x0d2733,
  }));
  seaMesh.position.y = 0.0;
  seaMesh.receiveShadow=true;
  scene.add(seaMesh);
}
function updateSea(t, shimmer) {
  const p = seaMesh.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = seaBase[i * 3], z = seaBase[i * 3 + 2];
    p.setY(i, 0.009 * Math.sin(x * 6.4 + t * 0.9) * Math.sin(z * 5.9 + t * 0.7) * (REDUCED ? 0.35 : 1)
      + shimmer * 0.006 * Math.sin(x * 9 + t * 3.2) * Math.sin(z * 7 - t * 2.6));
  }
  p.needsUpdate = true;
  seaMesh.geometry.computeVertexNormals();
}

/* dark ground skirt so the terrain edge never shows void */
{
  const skirt = new THREE.Mesh(
    new THREE.CircleGeometry(18, 32),
    new THREE.MeshBasicMaterial({ color: 0xe9eddf, fog: false, toneMapped:false })
  );
  skirtMesh = skirt;skirt.visible=false;
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.y = -0.68;
  scene.add(skirt);
}

/* Rounded cutaway sides make land and sea volumes meet, not floating films. */
const cliffMaterial=new THREE.MeshStandardMaterial({color:0x8e9d92,vertexColors:true,roughness:.98,flatShading:false});
const waterSideMaterial=new THREE.MeshStandardMaterial({color:0x438ea2,vertexColors:true,roughness:.4,metalness:.03});
function strataTexture(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#d4ccb8';x.fillRect(0,0,256,256);for(let i=0;i<21;i++){const y=i*12.7;x.fillStyle=i%4===0?'rgba(88,74,49,.12)':'rgba(250,237,194,.1)';x.beginPath();x.moveTo(0,y);for(let j=0;j<=256;j+=4)x.lineTo(j,y+2*Math.sin(j*.04+i*.8));x.lineTo(256,y+3);x.lineTo(0,y+4);x.closePath();x.fill();}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
cliffMaterial.map=strataTexture();cliffMaterial.bumpMap=cliffMaterial.map;cliffMaterial.bumpScale=.008;
function sideMesh(points,water) {
  const positions=[],colors=[];
  for(let i=0;i<points.length-1;i++){
    const a=footprint(...points[i]),b=footprint(...points[i+1]);
    const at=water?0:groundH(a.x,a.z),bt=water?0:groundH(b.x,b.z);
    const ab=water?groundH(a.x,a.z)-.008:-.39,bb=water?groundH(b.x,b.z)-.008:-.39;
    const vs=[[a.x,ab,a.z,.70],[b.x,bb,b.z,.70],[b.x,bt,b.z,1],[a.x,ab,a.z,.70],[b.x,bt,b.z,1],[a.x,at,a.z,1]];
    for(const[x,y,z,c]of vs){positions.push(x,y,z);const grain=.025*Math.sin(x*21+z*13)+.02*Math.sin(y*65);colors.push(c+grain,c+grain,c+grain);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(positions.flatMap((v,i)=>i%3===0?[v*.5,positions[i+1]*2]:[]),2));g.computeVertexNormals();
  const n=g.attributes.normal,groups=new Map();
  for(let i=0;i<g.attributes.position.count;i++){const p=g.attributes.position,k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(4)).join(',');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);}
  for(const ids of groups.values()){const v=new THREE.Vector3();ids.forEach(i=>v.add(new THREE.Vector3(n.getX(i),n.getY(i),n.getZ(i))));v.normalize();ids.forEach(i=>n.setXYZ(i,v.x,v.y,v.z));}n.needsUpdate=true;

  const m=new THREE.Mesh(g,water?waterSideMaterial:cliffMaterial);m.material.side=THREE.DoubleSide;m.receiveShadow=true;scene.add(m);return m;
}
const boundary=[];
for(let i=0;i<=150;i++)boundary.push([-2.95+5.6*i/150,2.7]);
for(let i=1;i<=100;i++)boundary.push([2.65,2.7-5.4*i/100]);
for(let i=1;i<=150;i++)boundary.push([2.65-5.6*i/150,-2.7]);
for(let i=1;i<=100;i++)boundary.push([-2.95,-2.7+5.4*i/100]);
sideMesh(boundary,false);
const wetEdge=[];
for(let i=0;i<=120;i++){const z=2.7-5.4*i/120;wetEdge.push([-.15-2.8*Math.sqrt(Math.max(0,1-(z/2.7)**2)),z]);}
// A shallow translucent edge follows the curved sea boundary.
{
  const ps=[],cs=[];
  for(let i=0;i<wetEdge.length-1;i++) for(let band=0;band<1;band++) {
    const vertex=(pt,t)=>{
      const edge={x:pt[0],z:pt[1]}, inset=0;
      const x=lerp(edge.x,-1.6,inset),z=edge.z*(1-inset);
      return [x,lerp(0,groundH(edge.x,edge.z)-.003,t),z];
    };
    const a=vertex(wetEdge[i],band),b=vertex(wetEdge[i+1],band),c=vertex(wetEdge[i+1],(band+1)),d=vertex(wetEdge[i],(band+1));
    for(const v of [a,b,c,a,c,d]){ps.push(...v);const shade=v[1]<-.2?.7:1;cs.push(shade,shade,shade);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));g.computeVertexNormals();
  waterSideMaterial.transparent=true;waterSideMaterial.opacity=.87;waterSideMaterial.side=THREE.DoubleSide;
  scene.add(new THREE.Mesh(g,waterSideMaterial));
}

/* Shoreline ribbons and reed clumps explain where sea meets land. */
const shoreMat=new THREE.MeshStandardMaterial({color:0xd3e6da,roughness:.52,transparent:true,opacity:.7,depthWrite:false});
const shoreGeo=new THREE.BufferGeometry(),shorePos=[];
function coastX(z) {let lo=-1,hi=-.25;for(let n=0;n<18;n++){const m=(lo+hi)/2;if(groundH(m,z)<.008)lo=m;else hi=m;}return(lo+hi)/2;}
for(let i=0;i<100;i++) {
  const z=-2.35+i*.047,z2=z+.038,x=coastX(z),x2=coastX(z2);
  for(const v of [[x-.012,.016,z],[x+.045,.016,z],[x2+.045,.016,z2],[x-.012,.016,z],[x2+.045,.016,z2],[x2-.012,.016,z2]])shorePos.push(...v);
}
shoreGeo.setAttribute('position',new THREE.Float32BufferAttribute(shorePos,3));shoreGeo.computeVertexNormals();scene.add(new THREE.Mesh(shoreGeo,shoreMat));
const reeds=new THREE.InstancedMesh(new THREE.CylinderGeometry(.006,.009,.17,5),new THREE.MeshStandardMaterial({color:0x55735a,roughness:.9}),54);
for(let i=0;i<54;i++) {
  const cluster=Math.floor(i/6),n=i%6,z=-2.1+cluster*.51+.06*Math.cos(n*2.4),x=coastX(z)+.12+.07*Math.sin(n*2.4);
  dummy.position.set(x,groundH(x,z)+.07,z);dummy.rotation.set(.2*Math.sin(n),0,.18*Math.cos(n));dummy.scale.setScalar(.7+(n%3)*.3);dummy.updateMatrix();if(cluster===1||cluster===4||cluster===7)dummy.scale.multiplyScalar(.08);dummy.updateMatrix();reeds.setMatrixAt(i,dummy.matrix);
}reeds.castShadow=true;scene.add(reeds);


const shoreStones=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),contextMaterials.stone,64);
for(let i=0;i<64;i++){const z=-2.25+i*.071,x=coastX(z)+.04+.12*Math.sin(i*2.7)**2,k=.014+(i%7)*.006;dummy.position.set(x,groundH(x,z)+k*.3,z);dummy.rotation.set(i*.2,i*.7,0);dummy.scale.set(k*1.3,k*.55,k);dummy.updateMatrix();shoreStones.setMatrixAt(i,dummy.matrix);}shoreStones.castShadow=false;shoreStones.receiveShadow=true;scene.add(shoreStones);

/* Fine instanced ground cover breaks the broad slope into a living watershed. */
const grass=new THREE.InstancedMesh(new THREE.ConeGeometry(.008,.045,3),new THREE.MeshStandardMaterial({color:0x65866b,roughness:.98}),240);
for(let i=0;i<240;i++) {
 const x=-.14+2.6*((i*.61803398875)%1),z=-2.35+4.7*((i*.41421356237)%1),y=groundH(x,z);
 const edge=footprint(x,z);const k=(y>.9||Math.hypot(edge.x-x,edge.z-z)>.01||Math.hypot(x-.55,z-1.35)<.75)?0:.6+(i%5)*.16;
 dummy.position.set(x,y+.025*k,z);dummy.rotation.set(0,i*2.4,.15*Math.sin(i));dummy.scale.set(k,k,k);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);
}grass.receiveShadow=true;scene.add(grass);
function seaTexture(){
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#96b8bf';x.fillRect(0,0,256,256);
 let seed=19;for(let i=0;i<280;i++){seed=seed*16807%2147483647;const a=seed%256;seed=seed*16807%2147483647;const b=seed%256;const l=4+i%14;x.strokeStyle=i%3?'rgba(220,241,237,.16)':'rgba(24,78,109,.12)';x.lineWidth=.6;x.beginPath();x.moveTo(a,b);x.bezierCurveTo(a+l*.3,b-2,a+l*.7,b+2,a+l,b);x.stroke();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,4);return t;
}
seaMesh.material.map=seaTexture();seaMesh.material.bumpMap=seaMesh.material.map;seaMesh.material.bumpScale=.028;
// Surface UVs keep the micro-ripples crisp at every viewport.
{const p=seaMesh.geometry.attributes.position,uv=[];for(let i=0;i<p.count;i++)uv.push((p.getX(i)+3)/3,(p.getZ(i)+2.7)/5.4);seaMesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));}
const glintMat=new THREE.MeshBasicMaterial({color:0xd2eff0,transparent:true,opacity:.6,depthWrite:false});
const glints=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),glintMat,26);
for(let i=0;i<26;i++) {const z=-2.2+(i*.414%1)*4.4,x=-2.35+(i*.618%1)*1.4,e=footprint(x,z);dummy.rotation.set(-Math.PI/2,0,0);dummy.position.set(e.x,.022,e.z);dummy.scale.set(.045+(i%4)*.025,.006,1);dummy.updateMatrix();glints.setMatrixAt(i,dummy.matrix);}scene.add(glints);

const foamGeometry=new THREE.PlaneGeometry(1,1,1,1),foamMaterial=new THREE.MeshBasicMaterial({color:0xe0efdf,transparent:true,opacity:.38,depthWrite:false});
const foam=new THREE.InstancedMesh(foamGeometry,foamMaterial,100);
for(let i=0;i<100;i++){const z=-2.26+i*.045,x=coastX(z)-.035-.025*Math.sin(i*.42);dummy.position.set(x,.019,z);dummy.rotation.set(-Math.PI/2,0,.12*Math.sin(i*.6));dummy.scale.set(.014+.013*Math.sin(i*.7)**2,.025+.015*Math.cos(i*.6)**2,1);dummy.updateMatrix();foam.setMatrixAt(i,dummy.matrix);}scene.add(foam);

// Narrow, broken sun reflections ride the water, with no extra transparent slab.
const sunPathMaterial=new THREE.MeshBasicMaterial({color:0xf1ead0,transparent:true,opacity:.34,depthWrite:false});
const sunPath=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),sunPathMaterial,72);
const shimmerSites=[];
for(let i=0;i<72;i++){const z=-1.75+(i/72)*3.75,x=-1.88+.22*Math.sin(i*5.7),w=(.025+.11*(i%7)/7)*(.5+.5*i/72);shimmerSites.push([x,z,w]);}
function updateSunPath(t){for(let i=0;i<shimmerSites.length;i++){const [x,z,w]=shimmerSites[i],phase=.65+.35*Math.sin(t*1.7+i*2.1);dummy.position.set(x,.017+.002*Math.sin(t+i),z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(w*phase,.004+(i%3)*.002,1);dummy.updateMatrix();sunPath.setMatrixAt(i,dummy.matrix);}sunPath.instanceMatrix.needsUpdate=true;}
updateSunPath(0);scene.add(sunPath);

// Small pale flowers occur in meadow pockets, not on bare alpine rock.
const flowerStem=new THREE.InstancedMesh(new THREE.CylinderGeometry(.002,.002,.04,3),grass.material,72);
const flowerMaterial=new THREE.MeshStandardMaterial({color:0xf0d9a4,roughness:.8});
const flowers=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.009,0),flowerMaterial,72);
for(let i=0;i<72;i++){const cluster=Math.floor(i/18),a=i*2.4,r=.04+.19*Math.sqrt((i%18)/18),cx=[.18,1.35,1.73,.46][cluster],cz=[1.94,1.87,-1.73,-1.75][cluster],x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,y=groundH(x,z),e=footprint(x,z),k=Math.hypot(e.x-x,e.z-z)<.005?1:0;dummy.rotation.set(0,0,0);dummy.scale.setScalar(k);dummy.position.set(x,y+.023,z);dummy.updateMatrix();flowerStem.setMatrixAt(i,dummy.matrix);dummy.position.y+=.023;dummy.updateMatrix();flowers.setMatrixAt(i,dummy.matrix);}scene.add(flowerStem,flowers);
const seedMat=new THREE.MeshStandardMaterial({color:0xbcab69,roughness:.87});
const seeds=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.018,0),seedMat,15);
const pondReeds=new THREE.InstancedMesh(new THREE.CylinderGeometry(.004,.006,.13,4),reeds.material,15);
for(let i=0;i<15;i++){const a=2.28+Math.floor(i/5)*.34+(i%5)*.019,r=.70+.055*Math.sin(i*2.6),x=.55+Math.cos(a)*r,z=1.35+Math.sin(a)*r,y=groundH(x,z);dummy.rotation.set(.1*Math.sin(i),0,.1*Math.cos(i));dummy.scale.setScalar(.7+(i%4)*.1);dummy.position.set(x,y+.055,z);dummy.updateMatrix();pondReeds.setMatrixAt(i,dummy.matrix);dummy.position.y+=.063;dummy.scale.set(.7,1.7,.7);dummy.updateMatrix();seeds.setMatrixAt(i,dummy.matrix);}pondReeds.castShadow=true;scene.add(pondReeds,seeds);

function puddleReflection(){
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
 x.fillStyle='#4e879e';x.fillRect(0,0,256,256);
 const g=x.createLinearGradient(0,0,256,256);g.addColorStop(0,'rgba(245,249,222,1)');g.addColorStop(.38,'rgba(200,232,234,.28)');g.addColorStop(.62,'rgba(35,89,114,.05)');g.addColorStop(1,'rgba(18,59,80,.45)');x.fillStyle=g;x.fillRect(0,0,256,256);

 let seed=101;for(let i=0;i<110;i++){seed=seed*16807%2147483647;const cx=seed%256;seed=seed*16807%2147483647;const y=seed%256,w=2+i%12;x.strokeStyle=i%3?'rgba(233,247,235,.16)':'rgba(22,67,87,.09)';x.lineWidth=.65;x.beginPath();x.moveTo(cx-w,y);x.bezierCurveTo(cx-w*.3,y-.7,cx+w*.3,y+.7,cx+w,y);x.stroke();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function puddleGeometry(){
 const ps=[0,0,0],uv=[.5,.5],ix=[],segments=72,rings=10;
 for(let r=1;r<=rings;r++)for(let j=0;j<segments;j++){const a=j/segments*Math.PI*2,k=.64*r/rings;ps.push(Math.cos(a)*k,Math.sin(a)*k,0);uv.push(.5+Math.cos(a)*r/rings*.5,.5+Math.sin(a)*r/rings*.5);}
 for(let j=0;j<segments;j++)ix.push(0,1+j,1+(j+1)%segments);
 for(let r=1;r<rings;r++)for(let j=0;j<segments;j++){const a=1+(r-1)*segments+j,b=1+(r-1)*segments+(j+1)%segments,c=a+segments,d=b+segments;ix.push(a,c,d,a,d,b);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
/* the puddle on the beach (beat 0) */
const puddle = new THREE.Mesh(
  puddleGeometry(),
  new THREE.MeshStandardMaterial({color:0xffffff,map:puddleReflection(),roughness:.18,metalness:.12,transparent:true,opacity:.95,emissive:0x163849,emissiveIntensity:.2})
);
puddle.rotation.x = -Math.PI / 2;
puddle.position.set(.55, groundH(.55, 1.35) + 0.006, 1.35);
scene.add(puddle);
// Keep the puddle on the sloping beach rather than clipping a flat disc into it.
puddle.geometry.rotateX(-Math.PI/2);puddle.rotation.x=0;
const puddleBase=puddle.geometry.attributes.position.array.slice();
function setPuddleSize(k){
  const a=puddle.geometry.attributes.position;
  for(let i=0;i<a.count;i++){
    const angle=Math.atan2(puddleBase[i*3+2],puddleBase[i*3]),edge=1+.08*Math.sin(angle*3)+.05*Math.cos(angle*5);const x=puddleBase[i*3]*k*edge,z=puddleBase[i*3+2]*k*edge;
    a.setXYZ(i,x,groundH(puddle.position.x+x,puddle.position.z+z)-puddle.position.y+.008,z);
  }
  a.needsUpdate=true;puddle.geometry.computeVertexNormals();
}
const wetLip=new THREE.Mesh(new THREE.RingGeometry(.628,.66,72,4),new THREE.MeshStandardMaterial({color:0x7c8c73,roughness:.72,transparent:true,opacity:.2,side:THREE.DoubleSide}));
wetLip.geometry.rotateX(-Math.PI/2);wetLip.position.copy(puddle.position);
{const p=wetLip.geometry.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),e=1+.08*Math.sin(a*3)+.05*Math.cos(a*5),x=p.getX(i)*e,z=p.getZ(i)*e;p.setXYZ(i,x,groundH(puddle.position.x+x,puddle.position.z+z)-puddle.position.y+.005,z);}wetLip.geometry.computeVertexNormals();}scene.add(wetLip);
const updatePuddleSurface=setPuddleSize;
setPuddleSize=function(k){updatePuddleSurface(k);wetLip.material.opacity=k>.05?.16:.04;};
setPuddleSize(1);


/* ---------- sun ---------- */
const sunObj = new THREE.Group();
sunObj.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped:false })));
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('240,166,60'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
sunGlow.scale.setScalar(0.9);
sunObj.add(sunGlow);
sunObj.position.set(-1.15, 2.0, -0.7);sunGlow.scale.setScalar(1.5);
scene.add(sunObj);

const birdPositions=[];
for(let i=0;i<5;i++){const x=-1.5+i*.22,y=1.5+Math.sin(i)*.14,z=-1.65;const k=.035+i*.003;for(const p of [[x-k,y+.012,z],[x,y,z+.012],[x+k,y+.012,z],[x-k,y+.012,z],[x,y+.006,z],[x,y,z+.012]])birdPositions.push(...p);}
const birdGeo=new THREE.BufferGeometry();birdGeo.setAttribute('position',new THREE.Float32BufferAttribute(birdPositions,3));birdGeo.computeVertexNormals();scene.add(new THREE.Mesh(birdGeo,new THREE.MeshBasicMaterial({color:0x456978,side:THREE.DoubleSide})));

/* cold tint high in the sky (beat 2 feedback) */
const coldVeil = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('150,190,220'), transparent: true, depthWrite: false, depthTest: true, blending: THREE.NormalBlending, opacity: 0 }));
coldVeil.scale.set(2.2, 1.2, 1);
coldVeil.position.set(0.2, 2.0, -1.6);
coldVeil.renderOrder = 0;
scene.add(coldVeil);

/* ---------- vapor wisps ---------- */
const VN = 170;
const vapor = { cur: new Float32Array(VN * 3), vel: new Float32Array(VN * 3), live: new Uint8Array(VN), born: new Float32Array(VN) };
const vaporGeo = new THREE.BufferGeometry();
vaporGeo.setAttribute('position', new THREE.BufferAttribute(vapor.cur, 3));
const vaporMat = new THREE.PointsMaterial({
  map: glowTex('225,240,245'), size: 0.12, transparent: true, opacity: 0.62,
  depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true,
});
const vaporPts = new THREE.Points(vaporGeo, vaporMat);
vaporPts.frustumCulled = false;
scene.add(vaporPts);
for (let i = 0; i < VN; i++) vapor.cur[i * 3 + 1] = -50;
const COLD_Y = 1.35;   // above this, the air is cold

function spawnVapor(i, t) {
  vapor.live[i] = 1; vapor.born[i] = t;
  const x = SEA.x0 + 0.35 + Math.random() * (SEA.x1 - SEA.x0 - 0.6);
  vapor.cur[i * 3] = x; vapor.cur[i * 3 + 1] = 0.02; vapor.cur[i * 3 + 2] = (Math.random() - 0.5) * 3.4;
  vapor.vel[i * 3] = 0.08 + Math.random() * 0.1;      // drift toward the mountain
  vapor.vel[i * 3 + 1] = 0.3 + Math.random() * 0.22;  // climb
  vapor.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.06;
}

/* ---------- cloud ---------- */
const cloud = new THREE.Group();
const cloudBlobs = [];
{
  const mat = new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 1, transparent: true, opacity: 0, emissive: 0x99907e, emissiveIntensity: 0.5 });
  // A joined implicit surface avoids the overlapping-ball seams of the old cloud.
  const lobes=[[-.38,0,.02,.22],[-.15,.08,.02,.27],[.09,.14,-.03,.28],[.34,.02,.02,.24],[.12,-.09,.12,.23],[-.20,-.09,.13,.22],[.30,-.08,-.13,.20],[-.10,.07,-.17,.22],[.02,.25,-.01,.23],[-.29,.15,-.04,.19]];
  function field(x,y,z){let f=0;for(const[a,b,c,r]of lobes){const d=((x-a)**2+(y-b)**2+(z-c)**2)/(r*r);f+=Math.exp(-d*2.5);}return f-.65;}
  const ps=[],ns=[],nx=28,ny=18,nz=18;
  const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]],edges=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
  const offsets=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
  function normal(v){const e=.001;return new THREE.Vector3(field(v.x-e,v.y,v.z)-field(v.x+e,v.y,v.z),field(v.x,v.y-e,v.z)-field(v.x,v.y+e,v.z),field(v.x,v.y,v.z-e)-field(v.x,v.y,v.z+e)).normalize();}
  function tri(a,b,c){const n=normal(a),cross=b.clone().sub(a).cross(c.clone().sub(a));if(cross.dot(n)<0)[b,c]=[c,b];for(const v of[a,b,c]){ps.push(v.x,v.y,v.z);const n=normal(v);ns.push(n.x,n.y,n.z);}}
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
    const vs=offsets.map(([a,b,c])=>new THREE.Vector3(-.73+(i+a)*1.46/nx,-.42+(j+b)*.92/ny,-.47+(k+c)*.94/nz)),fs=vs.map(v=>field(v.x,v.y,v.z));
    for(const ids of tetra){const points=[];for(const[a,b]of edges){const ia=ids[a],ib=ids[b];if((fs[ia]>0)===(fs[ib]>0))continue;points.push(vs[ia].clone().lerp(vs[ib],fs[ia]/(fs[ia]-fs[ib])));}if(points.length===3)tri(...points);else if(points.length===4){const center=points.reduce((s,v)=>s.add(v),new THREE.Vector3()).multiplyScalar(.25),n=normal(center),u=points[0].clone().sub(center).normalize(),v=n.clone().cross(u);points.sort((a,b)=>Math.atan2(a.clone().sub(center).dot(v),a.clone().sub(center).dot(u))-Math.atan2(b.clone().sub(center).dot(v),b.clone().sub(center).dot(u)));tri(points[0],points[1],points[2]);tri(points[0],points[2],points[3]);}}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(ns,3));
  const b=new THREE.Mesh(g,mat);b.userData.s=1;b.castShadow=false;b.receiveShadow=false;b.material.depthWrite=false;cloud.add(b);cloudBlobs.push(b);

}
cloud.position.set(0.25, 1.66, -0.15);
scene.add(cloud);

/* ---------- rain ---------- */
const RN = 240;
const rain = { cur: new Float32Array(RN * 3), live: new Uint8Array(RN) };
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RN*6), 3));
const rainPts = new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xb7dce9,transparent:true,opacity:.85,depthWrite:false}));
rainPts.frustumCulled = false;
scene.add(rainPts);
for (let i = 0; i < RN; i++) rain.cur[i * 3 + 1] = -50;

/* ---------- river ---------- */
const riverPts3 = [];
for (let i = 0; i <= 24; i++) {
  const t = i / 24;
  const x = lerp(0.82, -0.55, t);
  const z = 0.3 * Math.sin(t * 5.2) * (1 - t * 0.55);
  riverPts3.push(new THREE.Vector3(x, groundH(x, z) + 0.012, z));
}
const riverCurve = new THREE.CatmullRomCurve3(riverPts3);
const riverMat = new THREE.MeshStandardMaterial({color:0x5fabb9,roughness:.25,metalness:.16,transparent:true,opacity:0,emissive:0x174558,emissiveIntensity:.4});
{
 const ps=[],cs=[],ix=[];
 for(let i=0;i<=100;i++){const t=i/100,p=riverCurve.getPoint(t),d=riverCurve.getTangent(t),n=new THREE.Vector3(-d.z,0,d.x).normalize(),w=.024+.008*Math.sin(t*27)**2+.012*t;for(const k of[-1,0,1]){const x=p.x+n.x*w*k,z=p.z+n.z*w*k;ps.push(x,groundH(x,z)+.017,z);const c=k===0?.72:1.05;cs.push(c,c,c);}if(i<100){const a=i*3;for(let k=0;k<2;k++)ix.push(a+k,a+k+3,a+k+1,a+k+1,a+k+3,a+k+4);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));g.setIndex(ix);g.computeVertexNormals();riverMat.vertexColors=true;riverMat.side=THREE.DoubleSide;scene.add(new THREE.Mesh(g,riverMat));
}
// Pale broken riffles catch the current, while the water remains one continuous stream.
const riffleMaterial=new THREE.MeshBasicMaterial({color:0xd1eee8,transparent:true,opacity:0,depthWrite:false});
const riffles=new THREE.InstancedMesh(new THREE.SphereGeometry(.012,5,3),riffleMaterial,18);
for(let i=0;i<18;i++){const t=.1+i*.047,pt=riverCurve.getPoint(t),dir=riverCurve.getTangent(t);dummy.position.copy(pt);dummy.position.y+=.024;dummy.rotation.set(0,Math.atan2(dir.x,dir.z),0);dummy.scale.set(1.7,.25,.6);dummy.updateMatrix();riffles.setMatrixAt(i,dummy.matrix);}scene.add(riffles);
/* beads flowing down the river */
const BN = 34;
const beads = [];
{
  const g = new THREE.SphereGeometry(0.014, 8, 6);
  const m = new THREE.MeshBasicMaterial({ color: 0xcfeeea, transparent: true, opacity: 0 });
  for (let i = 0; i < BN; i++) {
    const b = new THREE.Mesh(g, m.clone());
    b.userData.t = Math.random();
    scene.add(b); beads.push(b);
  }
}
/* the guided drop the learner walks home (beat 4) */
const drop = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshBasicMaterial({ color: 0xf0a63c, transparent: true, opacity: 0 }));
const dropGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('240,166,60'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
dropGlow.scale.setScalar(0.3);
scene.add(drop, dropGlow);

/* A quiet, unbounded sky. The same sky lights the water through a filtered environment. */
const backdropMaterial=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{night:{value:0}},vertexShader:`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,1.,1.);}`,fragmentShader:`varying vec2 uv0;uniform float night;void main(){vec3 low=mix(vec3(.925,.957,.973),vec3(.078,.180,.251),night);vec3 high=mix(vec3(.71,.83,.86),vec3(.035,.095,.16),night);vec3 c=mix(low,high,smoothstep(.1,1.,uv0.y)*.65);gl_FragColor=vec4(c,1.);}`});
const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(2,2),backdropMaterial);backdrop.frustumCulled=false;backdrop.renderOrder=-100;scene.add(backdrop);
function waterEnvironment(night){
 const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,night?'#254c70':'#6fabbf');g.addColorStop(.46,night?'#8caab0':'#e3ecd9');g.addColorStop(.53,night?'#28494a':'#9eae85');g.addColorStop(1,night?'#122d35':'#627d71');x.fillStyle=g;x.fillRect(0,0,512,256);
 const sun=x.createRadialGradient(150,87,2,150,87,72);sun.addColorStop(0,night?'rgba(210,229,225,.95)':'rgba(255,250,215,1)');sun.addColorStop(.09,night?'rgba(210,229,225,.8)':'rgba(255,250,215,.9)');sun.addColorStop(.55,'rgba(244,235,196,.13)');sun.addColorStop(1,'rgba(244,235,196,0)');x.fillStyle=sun;x.fillRect(0,0,512,256);
 const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;const pm=new THREE.PMREMGenerator(renderer),env=pm.fromEquirectangular(t).texture;t.dispose();pm.dispose();return env;
}
const waterEnvironments={light:waterEnvironment(false),dark:waterEnvironment(true)};
seaMesh.material.envMapIntensity=.5;puddle.material.envMapIntensity=.3;
puddle.material.map=puddleReflection();puddle.material.bumpMap=seaMesh.material.map;puddle.material.bumpScale=.009;

/* A small reflection-only scene keeps the actual mountain/cloud reflection cheap. */
const reflectionTarget=new THREE.WebGLRenderTarget(384,256,{depthBuffer:true});
const reflectionScene=new THREE.Scene();reflectionScene.background=new THREE.Color('#c5d9d8');
reflectionScene.add(new THREE.HemisphereLight(0xeaf0e4,0x64847e,1.1));
const reflectionKey=new THREE.DirectionalLight(0xffe3b9,2);reflectionKey.position.copy(sunLight.position);reflectionScene.add(reflectionKey);
const reflectGeo=new THREE.PlaneGeometry(5.6,5.4,32,22);reflectGeo.translate(-.15,0,0);reflectGeo.rotateX(-Math.PI/2);
{const p=reflectGeo.attributes.position;for(let i=0;i<p.count;i++){const q=footprint(p.getX(i),p.getZ(i));p.setXYZ(i,q.x,groundH(q.x,q.z),q.z);}reflectGeo.computeVertexNormals();const cs=[];for(let i=0;i<p.count;i++){const h=p.getY(i),c=new THREE.Color(h>1.05?'#e7eee1':h>.55?'#77968a':h>.12?'#619278':'#b5b79b');cs.push(c.r,c.g,c.b);}reflectGeo.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));}
const reflectionTerrain=new THREE.Mesh(reflectGeo,terrainMesh.material.clone());reflectionTerrain.material.side=THREE.DoubleSide;reflectionScene.add(reflectionTerrain);
const reflectionCloud=new THREE.Mesh(new THREE.SphereGeometry(.38,12,8),new THREE.MeshStandardMaterial({color:0xe8eeeb,roughness:1}));reflectionScene.add(reflectionCloud);
const reflectionSun=new THREE.Mesh(new THREE.SphereGeometry(.16,12,8),new THREE.MeshBasicMaterial({color:0xffe4b1}));reflectionScene.add(reflectionSun);
const reflectionCamera=new THREE.PerspectiveCamera(),reflectionMatrix={value:new THREE.Matrix4()},reflectionMap={value:reflectionTarget.texture};
const reflectionPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-.015);
function renderWaterReflection(){
 reflectionScene.background.set(sceneMode==='light'?'#c5d9d8':'#244250');reflectionKey.intensity=sceneMode==='light'?1.7:1.1;
 reflectionSun.position.copy(sunObj.position);reflectionSun.material.color.set(sceneMode==='light'?'#ffe4b1':'#d2e7ee');
 reflectionCloud.position.copy(cloud.position);reflectionCloud.scale.copy(cloud.scale).multiply(new THREE.Vector3(1.4,.65,.8));reflectionCloud.quaternion.copy(cloud.quaternion);
 reflectionCamera.copy(camera);reflectionCamera.position.y=-camera.position.y;reflectionCamera.up.set(0,-1,0);reflectionCamera.lookAt(camTgt.x,-camTgt.y,camTgt.z);reflectionCamera.updateMatrixWorld();
 reflectionMatrix.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(reflectionCamera.projectionMatrix).multiply(reflectionCamera.matrixWorldInverse);
 const old=renderer.getRenderTarget(),planes=renderer.clippingPlanes;renderer.clippingPlanes=[reflectionPlane];renderer.setRenderTarget(reflectionTarget);renderer.render(reflectionScene,reflectionCamera);renderer.setRenderTarget(old);renderer.clippingPlanes=planes;
}

/* Water catches its own moving light, rather than carrying a flat teal fill. */
const waterTime={value:0},waterNight={value:0},waterSun={value:new THREE.Vector3(-1.7,2.1,-1.4)};
function liveWater(material,strength){
 material.roughness=.26;material.metalness=.12;material.envMapIntensity=.28;
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{waterTime,waterNight,waterSun,reflectionMatrix,reflectionMap,waterStrength:{value:strength}});
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 waterWorld;varying vec4 waterReflection;uniform mat4 reflectionMatrix;').replace('#include <begin_vertex>','#include <begin_vertex>\nwaterWorld=(modelMatrix*vec4(transformed,1.)).xyz;waterReflection=reflectionMatrix*vec4(waterWorld.x,0.,waterWorld.z,1.);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 waterWorld;varying vec4 waterReflection;uniform sampler2D reflectionMap;uniform float waterTime;uniform float waterNight;uniform float waterStrength;uniform vec3 waterSun;
   float waveHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float waveNoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(waveHash(i),waveHash(i+vec2(1,0)),u.x),mix(waveHash(i+vec2(0,1)),waveHash(i+vec2(1,1)),u.x),u.y);}
   vec3 waterNormal(vec2 p){float t=waterTime;float n=waveNoise(p*8.+vec2(t*.025,0.));p+=vec2(sin(p.y*4.2+p.x*2.1),sin(p.x*3.1-p.y*1.7))*.23;float dx=.045*cos(p.x*14.+p.y*8.+t*.8+n*5.)+.026*cos(p.x*29.-p.y*17.-t*1.1)+.025*sin(p.y*44.+t+n*3.);float dz=.037*cos(p.x*14.+p.y*8.+t*.8+n*5.)-.023*cos(p.x*29.-p.y*17.-t*1.1)+.022*cos(p.x*38.+p.y*27.+t*.6);return normalize(vec3(-dx*waterStrength,1.,-dz*waterStrength));}
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 liveNormal=waterNormal(waterWorld.xz);normal=normalize(mat3(viewMatrix)*liveNormal);
  `).replace('#include <opaque_fragment>',`
    vec3 eye=normalize(cameraPosition-waterWorld);
    float fresnel=pow(1.-max(dot(liveNormal,eye),0.),3.);
    vec3 halfLight=normalize(normalize(waterSun-waterWorld)+eye);
    float sparkle=pow(max(dot(liveNormal,halfLight),0.),180.);
    float broad=pow(max(dot(liveNormal,halfLight),0.),35.);
    float ripples=waveNoise(waterWorld.xz*43.+waterTime*.03);
    vec2 reflectUV=waterReflection.xy/waterReflection.w+liveNormal.xz*.016;
    vec3 reflectedWorld=texture2D(reflectionMap,reflectUV).rgb;
    outgoingLight=mix(outgoingLight,reflectedWorld,.065+fresnel*.11);
    vec3 skyWater=mix(vec3(.20,.47,.53),vec3(.12,.29,.42),waterNight);
    outgoingLight=mix(outgoingLight,outgoingLight*.67+skyWater*.20,fresnel*.8);
    outgoingLight+=mix(vec3(1.4,1.05,.54),vec3(.60,.85,1.1),waterNight)*(sparkle*.16+broad*.02)*(.55+ripples*.45);
    float along=clamp((waterWorld.z+2.1)/4.6,0.,1.);
    float stripeX=waterSun.x+(cameraPosition.x-waterSun.x)*clamp((waterWorld.z-waterSun.z)/(cameraPosition.z-waterSun.z),0.,1.);
    float stripeWidth=.040+.17*along;
    float stripe=exp(-pow((waterWorld.x-stripeX)/stripeWidth,2.));
    float broken=pow(waveNoise(waterWorld.xz*vec2(53.,79.)+vec2(waterTime*.05,0.)),3.);
    float waveLit=pow(max(dot(liveNormal,normalize(vec3(-.2,1.,.15))),0.),38.);
    outgoingLight+=mix(vec3(2.1,1.02,.22),vec3(.58,.92,1.28),waterNight)*stripe*broken*waveLit*.95;
    #include <opaque_fragment>
  `);
 };
 material.customProgramCacheKey=()=> 'living-water-v1-'+strength;
}
liveWater(seaMesh.material,1);liveWater(puddle.material,.48);

/* App-local semantic scene adapter. Shared module stays unchanged. */
const waterModes = {
  light: {
    background:'#e1edf2', sea:'#438ea2', puddle:'#1f6377', river:'#4095ad', bead:'#c8e7ed',
    vapor:'#c3dedc', rain:'#215e80', drop:'#19758d', cloud:'#f5f3e8', cloudEmissive:'#c6d7df',
    terrain:['#718e91','#e2cca0','#5d9776','#758f9a','#f0eadb']
  },
  dark: {
    background:'#142e40', sea:'#377f9e', puddle:'#256985', river:'#8ac9db', bead:'#d6edf2',
    vapor:'#aeced6', rain:'#b7dce9', drop:'#b4e5ea', cloud:'#d5e4eb', cloudEmissive:'#4e6d80',
    terrain:['#3d6570','#a2a38b','#55866d','#69838b','#d3e2e6']
  }
};
function paintTerrain(colors) {
  const [bed,sand,hill,rock,snow] = colors.map(c=>new THREE.Color(c));
  const g=terrainMesh.geometry, p=g.attributes.position, a=g.attributes.color, c=new THREE.Color();
  for(let i=0;i<p.count;i++) {
    const h=p.getY(i);
    if(h<-.06)c.copy(bed); else if(h<.09)c.copy(sand);
    else if(h<.5)c.copy(sand).lerp(hill,smoothstep(.055,.26,h));
    else c.copy(hill).lerp(rock,smoothstep(.5,1.15,h));
    const x=p.getX(i),z=p.getZ(i),slope=1-g.attributes.normal.getY(i);
    // Weathered rock is exposed on steep faces; sheltered shelves keep vegetation.
    const exposure=smoothstep(.12,.48,slope)*smoothstep(.28,.62,h);
    c.lerp(rock,exposure*.76);
    const meadow=.5+.5*Math.sin(x*5+Math.sin(z*3))*Math.sin(z*4-x);
    if(h>.10&&h<.48)c.lerp(hill,meadow*.15*(1-exposure));
    const grain=.025*Math.sin(p.getX(i)*27+p.getZ(i)*9)*Math.sin(p.getZ(i)*19);const wetDistance=Math.hypot(p.getX(i)-.55,p.getZ(i)-1.35);c.multiplyScalar(1+grain-.06*Math.exp(-(((wetDistance-.68)/.1)**2)));const snowline=1.03+.075*Math.sin(p.getX(i)*18+p.getZ(i)*6)+.035*Math.sin(p.getZ(i)*27);c.lerp(snow,smoothstep(snowline,snowline+.25,h));// Soft terrain self-shadow from the low celestial light, baked into vertex colors.
    let shade=0;for(let k=1;k<=12;k++){const t=k*.15,lx=x-t*.84,lz=z-t*.27,ly=h+t*.50;shade=Math.max(shade,smoothstep(-.025,.12,groundH(lx,lz)-ly));}
    c.multiplyScalar(1-shade*(sceneMode==='light'?.13:.08));a.setXYZ(i,c.r,c.g,c.b);
  }
  a.needsUpdate=true;
}
LearningTheme.bind('#btnTheme');
LearningTheme.bindScene({ scene, renderer, hemisphere:hemi, key:sunLight, fill:fillLight,
  update(state) {
    sceneMode=state.mode;waterNight.value=sceneMode==='dark'?1:0;sunPathMaterial.opacity=sceneMode==='light'?.72:.38;backdropMaterial.uniforms.night.value=sceneMode==='dark'?1:0; const t=waterModes[sceneMode];
    renderer.toneMappingExposure=sceneMode==='light'?1.1:1.15;sunLight.color.set(sceneMode==='light'?'#ffddb0':'#d2e5f0');sunObj.children[0].material.color.set(sceneMode==='light'?'#ffc363':'#e5eef0');
    hemi.color.set(sceneMode==='light'?'#e4f0ef':'#c4dfed');
    hemi.groundColor.set(sceneMode==='light'?'#96aaa3':'#4a6474');hemi.intensity=sceneMode==='light'?.65:.86;fillLight.intensity=sceneMode==='light'?.38:.55;seaMesh.material.envMap=puddle.material.envMap=waterEnvironments[sceneMode];
    scene.fog.color.set(t.background); skirtMesh.material.color.set(t.background);
    contextMaterials.wood.color.set(sceneMode==='light'?'#84715a':'#ad9276');
    contextMaterials.leaf.color.set(sceneMode==='light'?'#2e715d':'#6b947c');
    contextMaterials.stone.color.set(sceneMode==='light'?'#8b9fa2':'#97adb5');
    cliffMaterial.color.set(sceneMode==='light'?'#c7b491':'#7b969c');cliffMaterial.emissive.set(sceneMode==='light'?'#171b15':'#1e3440');cliffMaterial.emissiveIntensity=.3;waterSideMaterial.color.set(t.sea);
    renderer.setClearColor(t.background,0); paintTerrain(t.terrain);
    seaMesh.material.color.set(t.sea); seaMesh.material.emissive.set(sceneMode==='light'?'#163e4a':'#0e344c');
    puddle.material.color.set(sceneMode==='light'?'#b7dae0':'#6c9fb6'); riverMat.color.set(t.river);
    beads.forEach(b=>b.material.color.set(t.bead));
    vaporMat.color.set(t.vapor); rainPts.material.color.set(t.rain);
    cloudBlobs.forEach(b=>{b.material.color.set(t.cloud);b.material.emissive.set(t.cloudEmissive);b.material.emissiveIntensity=.22;});
    drop.material.color.set(t.drop); dropGlow.material.color.set(t.drop);
  }
});

/* A rain-and-sun payoff, revealed only when the final rain has returned home. */
const finaleRainbow=new THREE.Group();finaleRainbow.visible=false;scene.add(finaleRainbow);
const rainbowMat=new THREE.MeshBasicMaterial({transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,fog:true});
rainbowMat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 rainbowP;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rainbowP=position.xy;');
  shader.fragmentShader='varying vec2 rainbowP;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float r=length(rainbowP),a=atan(rainbowP.y,rainbowP.x);
  float edge=smoothstep(1.15,1.17,r)*(1.-smoothstep(1.37,1.39,r))*smoothstep(.18,.26,a)*(1.-smoothstep(2.88,2.96,a));
  if(edge<.001)discard;
  float t=clamp((1.38-r)/.215,0.,1.);vec3 c;
  if(t<.1667)c=mix(vec3(.91,.64,.62),vec3(.91,.73,.53),t*6.);
  else if(t<.3333)c=mix(vec3(.91,.73,.53),vec3(.90,.85,.58),(t-.1667)*6.);
  else if(t<.5)c=mix(vec3(.90,.85,.58),vec3(.65,.78,.63),(t-.3333)*6.);
  else if(t<.6667)c=mix(vec3(.65,.78,.63),vec3(.56,.76,.81),(t-.5)*6.);
  else if(t<.8333)c=mix(vec3(.56,.76,.81),vec3(.64,.68,.82),(t-.6667)*6.);
  else c=mix(vec3(.64,.68,.82),vec3(.73,.65,.80),(t-.8333)*6.);
  float gray=dot(c,vec3(.2126,.7152,.0722));c=clamp(vec3(gray)+(c-gray)*2.8,0.,1.);diffuseColor.rgb=c;diffuseColor.a*=edge;
  `);
};
const rainbowArc=new THREE.Mesh(new THREE.PlaneGeometry(2.8,2.8),rainbowMat);rainbowArc.position.set(.45,.53,-.85);finaleRainbow.add(rainbowArc);

/* ---------- state ---------- */
const S = {
  heat: 0.18, heatT: 0.18,   // warmth dial
  chill: 0,                  // 1 while the learner cools the sky
  vaporUp: 0,                // how much vapor has climbed this beat
  cloud: 0,                  // cloud mass 0..1
  tip: 0,                    // 1 while the learner tips the cloud
  rainDone: 0,               // rain fallen this beat
  river: 0,                  // river visibility
  dropT: 0,                  // guided drop position along the river
  loopPhase: 0,              // beat 5 auto-cycle
};

/* ---------- camera ---------- */
let camFrom = null, camT = 1, camDur = 1.8;
const camPos = new THREE.Vector3(0, 2.0, 5.4), camTgt = new THREE.Vector3(-0.2, 0.7, 0);
const VIEWS = {
  puddle: { p:[-1.3,3.65,6.15], t:[.1,.48,.35], w0:1.18,cap:2.4 },
  sea:    { p:[-1.5,2.65,6.5],t:[-.48,.83,.0],w0:.82,cap:1.8 },
  sky:    { p: [0.0, 1.7, 5.6],    t: [-0.1, 1.25, -0.1], w0: 0.66, cap: 1.5 },
  hill:   { p:[-.75,2.8,6.65],t:[.38,1.03,.05],w0:.80,cap:1.7 },
  river:  { p:[-1.2,3.1,6.5],t:[.0,.75,.1],w0:.83,cap:1.8 },
  wide:   { p: [-1.15,3.15,7.2], t:[.0,.92,.1],w0:1.10,cap:2.2 },
};
let viewKind = 'wide';
const fittedViews=new Map();
function setView(kind, instant) {
  const snap = { p: camera.position.clone(), t: camTgt.clone() };
  viewKind = kind;
  if (instant || REDUCED) { camFrom = null; camT = 1; const v = VIEWS[kind]; camPos.set(...v.p); camTgt.set(...v.t); return; }
  camFrom = snap; camT = REDUCED ? 0.999 : 0; camDur = 1.9;
}
function applyCamera(dt) {
  const key=viewKind+':'+camera.aspect+':'+camera.fov;
  let des=fittedViews.get(key);
  if(!des){
  const v = VIEWS[viewKind];
  /* pull back on narrower screens so nothing clips the edges or the controls */
  const f = clamp((v.w0 || 0.5) / camera.aspect, 1, v.cap || 1.32);
  const t = new THREE.Vector3(...v.t);
  des = { p: t.clone().add(new THREE.Vector3(...v.p).sub(t).multiplyScalar(f)), t };
  // Tall phones: use the available scene lane instead of parking the disc at its top.
  if (camera.aspect < .8 && (viewKind === 'puddle' || viewKind === 'wide')) {
    const lift=.90;des.p.y+=lift;des.t.y+=lift;
  }
  // Short landscape: fit the entire disc, including its underside, with a clear margin.
  // Width-only fitting misses the nearer bottom rim when the caption lane is tall.
  if (camera.aspect > 2) {
    const offset=des.p.clone().sub(des.t),probe=new THREE.PerspectiveCamera(camera.fov,camera.aspect,camera.near,camera.far);
    for(let pass=0;pass<5;pass++){
      probe.position.copy(des.p);probe.lookAt(des.t);probe.updateMatrixWorld();let extent=0;
      for(let i=0;i<96;i++){
        const a=i*Math.PI*2/96,x=-.15+2.8*Math.cos(a),z=2.7*Math.sin(a);
        for(const y of [-.39,groundH(x,z)]){const q=new THREE.Vector3(x,y,z).project(probe);extent=Math.max(extent,Math.abs(q.x),Math.abs(q.y));}
      }
      const peak=new THREE.Vector3(1.02,groundH(1.02,-.65),-.65).project(probe);extent=Math.max(extent,Math.abs(peak.y));
      if(extent<=.92)break;offset.multiplyScalar(extent/.92);des.p.copy(des.t).add(offset);
    }
  }
  fittedViews.set(key,des);
  }
  if (camFrom && camT < 1) {
    camT = Math.min(1, camT + dt / camDur);
    const k = smoothstep(0, 1, camT);
    camPos.lerpVectors(camFrom.p, des.p, k); camTgt.lerpVectors(camFrom.t, des.t, k);
    if (camT >= 1) camFrom = null;
  } else { camPos.copy(des.p); camTgt.copy(des.t); }
  camera.position.copy(camPos);
  camera.lookAt(camTgt);
}
function resize() {
  const floor=Math.ceil(document.getElementById('dock').getBoundingClientRect().height)+24;
  document.documentElement.style.setProperty('--scene-floor',floor+'px');
  const h=Math.max(180,innerHeight-floor);
  renderer.setSize(innerWidth,h);
  camera.aspect=innerWidth/h;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
new ResizeObserver(resize).observe(document.getElementById('dock'));

/* ---------- dock, callout, gates ---------- */
const calloutEl = document.getElementById('callout');
const dotsEl = document.getElementById('dots');
const btnNext = document.getElementById('btnNext');
const nextLabel = document.getElementById('nextLabel');
const btnBack = document.getElementById('btnBack');
let stepIx = 0, stepState = {}, gateDone = [], calloutText = '', progressionReady = false;
let cueAt = 0, dialNudged = false;
const loopEvents=[];

function setCallout(text) {
  if (text === calloutText) return;
  calloutText = text;
  calloutEl.classList.remove('show');
  if (!text) return;
  setTimeout(() => { if (calloutText === text) { calloutEl.textContent = text; calloutEl.classList.add('show'); } }, REDUCED ? 0 : 200);
}
function setGate(ok) {
  progressionReady = !!ok;
  if (!ok && document.activeElement === btnNext) document.getElementById('btnInfo').focus();
  btnNext.hidden = !ok;
  calloutEl.classList.toggle('complete',ok);
}

const TXT = {
  why: 'After the rain, the puddles dry up. The sea never overflows, and the rain never runs out. Where does the water go?',
  heat: 'The sea just sits there on a cold grey morning. What could lift water off it? Slide the warmth up.',
  heatDone: 'Heat lifts water off the sea into the air, as vapor too fine to see. Watch it climb.',
  chill: 'The vapor climbs higher and higher. What happens to it up where the air is cold? Tap the cold sky.',
  chillDone: 'Cold turns the vapor back into tiny drops. A million drops huddle together: a cloud.',
  tip: 'A million drops huddle together in the cloud. What makes them fall back down? Tap the cloud.',
  tipDone: 'Down it comes. Water falling out of a cloud is rain.',
  river: 'Rain on the hill has to go somewhere. Where does the rain go next? Drag the bright drop down the river.',
  riverDone: 'The river carries the rain home to the sea. Nothing lost, nothing new.',
  loop: 'Heat lifts it. Cold gathers it. Rain brings it home. Round and round. Now you can explain where rain comes from.',
  loopWarm: 'Watch one full trip from the start. First the Sun warms the sea, and water lifts off as vapor.',
  loopCool: 'High up, the cold turns the climbing vapor back into tiny drops. A cloud gathers.',
  loopRain: 'The drops bump, join and grow too heavy to float. Down comes the rain.',
  loopFlow: 'The river carries the rain home to the sea. Nothing lost, nothing new - ready to go round again.',
};

/* ---------- steps ---------- */
const dialWrap = document.getElementById('dialWrap');
/* beat 5 loop transitions: one path for natural advances AND the stall
   fallback, so callouts and the gate can never be skipped */
function loopTo(n) {
  const st = stepState;
  loopEvents.push({stage:n,total:st.t,previousStageDuration:st.stageT,wall:performance.now()});
  st.stageT = 0;
  if (n === 1) { st.stage = 1; setCallout(TXT.loopCool); }
  else if (n === 2) { st.stage = 2; setCallout(TXT.loopRain); }
  else if (n === 3) { st.stage = 3; setCallout(TXT.loopFlow); }
  else {
    st.stage = 4; S.loopPhase = 0;
    if (!gateDone[5]) { gateDone[5] = true; setGate(true); }
    setCallout(TXT.loop);
  }
}
const STEPS = [
  { // 0 why: watch the puddle dry
    enter() {
      stepState = { t: 0 };
      setPuddleSize(1); puddle.material.opacity = .95;
      S.heatT = 0.35;
      setView('puddle', true); setCallout(TXT.why); setGate(!!gateDone[0]);
    },
    update(dt) {
      stepState.t += dt;
      const k = clamp((stepState.t-1.2) / 5, 0, 1);
      setPuddleSize(Math.max(0, 1 - k));
      puddle.material.opacity = .95;
      if (k >= 1 && !gateDone[0]) { gateDone[0] = true; setGate(true); }
    },
  },
  { // 1 heat the sea
    enter() {
      stepState = {};
      S.heatT = S.heat = 0.18;
      dialWrap.hidden = false;
      dialNudged = false; dialKnob.classList.remove('cue', 'nudge'); dialLabel.classList.remove('cue');
      setDial(S.heat);
      setView('sea'); setCallout(gateDone[1] ? TXT.heatDone : TXT.heat); setGate(!!gateDone[1]);
    },
    update(dt) {
      if (S.heat > 0.72 && S.vaporUp > 26 && !gateDone[1]) {
        gateDone[1] = true; setCallout(TXT.heatDone); setGate(true);
      }
    },
    exit() { dialWrap.hidden = true; dialKnob.classList.remove('cue', 'nudge'); dialLabel.classList.remove('cue'); },
  },
  { // 2 chill the sky: vapor to cloud
    enter() {
      stepState = {};
      setView('sky'); setCallout(gateDone[2] ? TXT.chillDone : TXT.chill); setGate(!!gateDone[2]);
    },
    update(dt) {
      if (S.cloud > 0.85 && !gateDone[2]) {
        gateDone[2] = true; setCallout(TXT.chillDone); setGate(true);
      }
    },
  },
  { // 3 tip the cloud: rain
    enter() {
      stepState = {};
      setView('hill'); setCallout(gateDone[3] ? TXT.tipDone : TXT.tip); setGate(!!gateDone[3]);
    },
    update(dt) {
      if (S.rainDone > 0.9 && !gateDone[3]) {
        gateDone[3] = true; setCallout(TXT.tipDone); setGate(true);
      }
    },
  },
  { // 4 walk a drop down the river
    enter() {
      stepState = {};
      S.dropT = gateDone[4] ? 1 : 0;
      S.river = Math.max(S.river, 0.9);
      setView('river'); setCallout(gateDone[4] ? TXT.riverDone : TXT.river); setGate(!!gateDone[4]);
    },
    update(dt) {
      if (S.dropT >= 0.985 && !gateDone[4]) {
        gateDone[4] = true; setCallout(TXT.riverDone); setGate(true);
      }
    },
  },
  { // 5 the loop runs itself, one stage after another in causal order
    enter() {
      stepState = { t: 0, stage: 0, stageT: 0 };
      loopEvents.length=0;loopEvents.push({stage:0,total:0,previousStageDuration:0,wall:performance.now()});
      dialWrap.hidden = true;
      S.heat = S.heatT = 0.12; S.chill = 0; S.tip = 0;
      S.cloud = 0; S.river = 0; S.vaporUp = 0; S.rainDone = 0; S.loopPhase = 0;
      for (let i = 0; i < VN; i++) { vapor.live[i] = 0; vapor.cur[i * 3 + 1] = -50; }
      for (let i = 0; i < RN; i++) { rain.live[i] = 0; rain.cur[i * 3 + 1] = -50; }
      setView('wide'); setCallout(gateDone[5] ? TXT.loop : TXT.loopWarm); setGate(!!gateDone[5]);
      nextLabel.textContent = 'Follow the water again';
    },
    update(dt) {
      stepState.t += dt; stepState.stageT += dt;
      /* safety: never soft-lock a stage - fallback uses the same transition
         path, so callouts stay in sync and a stalled flow stage still opens the gate */
      if (stepState.stageT > 30 && stepState.stage < 4) loopTo(stepState.stage + 1);
    },
  },
];
function renderDots() {
  dotsEl.innerHTML = STEPS.map((_, i) => `<i class="${i < stepIx ? 'done' : i === stepIx ? 'now' : ''}"></i>`).join('');
  if (stepIx === 0 && document.activeElement === btnBack) document.getElementById('btnInfo').focus();
  btnBack.hidden = stepIx === 0;
  nextLabel.textContent = stepIx === 0 ? 'Show me' : stepIx === STEPS.length - 1 ? 'Follow the water again' : 'Next';
}
function goto(ix, instant) {
  if (STEPS[stepIx] && STEPS[stepIx].exit) STEPS[stepIx].exit();
  stepIx = clamp(ix, 0, STEPS.length - 1);
  renderDots();
  STEPS[stepIx].enter();
  cueAt = performance.now() + cueDelay(calloutText);
  if (instant) setView(viewKind, true);
  if (gateDone[stepIx]) setGate(true);
}
btnNext.addEventListener('click', () => {
  if (!progressionReady || btnNext.hidden) return;
  if (stepIx === STEPS.length - 1) return fullReset();
  goto(stepIx + 1);
});
btnBack.addEventListener('click', () => { if (stepIx > 0) goto(stepIx - 1); });
function fullReset() {
  gateDone = []; stepState = {};
  Object.assign(S, { heat: 0.18, heatT: 0.18, chill: 0, vaporUp: 0, cloud: 0, tip: 0, rainDone: 0, river: 0, dropT: 0, loopPhase: 0 });
  for (let i = 0; i < VN; i++) { vapor.live[i] = 0; vapor.cur[i * 3 + 1] = -50; }
  for (let i = 0; i < RN; i++) { rain.live[i] = 0; rain.cur[i * 3 + 1] = -50; }
  goto(0);
}
document.getElementById('btnReset').addEventListener('click', ()=>{ sheet.hidden=true; fullReset(); });
const sheet = document.getElementById('sheet');
let priorFocus=null;
const sheetClose=document.getElementById('btnCloseSheet');
function closeSheet(){sheet.hidden=true;if(priorFocus)priorFocus.focus();}
document.getElementById('btnInfo').addEventListener('click',()=>{priorFocus=document.activeElement;sheet.hidden=false;sheetClose.focus();});
sheet.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeSheet();return;}
  if(e.key==='Tab'){
    const a=[...sheet.querySelectorAll('a,button')],i=a.indexOf(document.activeElement);
    if(e.shiftKey&&i<=0){a[a.length-1].focus();e.preventDefault();}
    else if(!e.shiftKey&&i===a.length-1){a[0].focus();e.preventDefault();}
  }
});
sheetClose.addEventListener('click',closeSheet);
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });

/* ---------- warmth dial ---------- */
const dial = document.getElementById('dial');
const dialKnob = document.getElementById('dialKnob');
const dialLabel = document.getElementById('dialLabel');
function setDial(v) {
  S.heatT = clamp(v, 0, 1);
  const h = dial.clientHeight || 200;
  dialKnob.style.top = `${(1 - S.heatT) * (h - 44) + 22}px`;
  dial.setAttribute('aria-valuenow', Math.round(S.heatT * 100));
}
function dialFromEvent(e) {
  const r = dial.getBoundingClientRect();
  setDial(1 - (e.clientY - r.top - 22) / (r.height - 44));
}
let dialDrag = false;
dial.addEventListener('pointerdown', e => { dialDrag = true; dial.setPointerCapture(e.pointerId); dialFromEvent(e); });
dial.addEventListener('pointermove', e => { if (dialDrag) dialFromEvent(e); });
const dialEnd = () => { dialDrag = false; };
dial.addEventListener('pointerup', dialEnd); dial.addEventListener('pointercancel', dialEnd);
dial.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { setDial(S.heatT + 0.08); e.preventDefault(); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { setDial(S.heatT - 0.08); e.preventDefault(); }
});

/* ---------- canvas input: meaning depends on the step ---------- */
const cv = renderer.domElement;
let dragging=false, riverDragging=false;
const targetButton=document.getElementById('sceneTarget');
function projectPoint(v) { const p=v.clone().project(camera); return {x:(p.x*.5+.5)*innerWidth,y:(-.5*p.y+.5)*cv.clientHeight}; }
function targetPoint() {
  if(stepIx===2)return projectPoint(new THREE.Vector3(-.08,1.85,-.1));
  if(stepIx===3)return projectPoint(cloud.position);
  const v=riverCurve.getPoint(clamp(S.dropT,0,1));v.y+=.035;return projectPoint(v);
}
function riverFromPointer(e) {
  let best=Infinity,t=S.dropT;
  for(let i=0;i<=100;i++) {
    const p=projectPoint(riverCurve.getPoint(i/100)),d=(p.x-e.clientX)**2+(p.y-e.clientY)**2;
    if(d<best){best=d;t=i/100;}
  }
  S.dropT=t;
}
function activate() {
  if(stepIx===2||stepIx===3)stepState.activated=true;
  if(stepIx===4)stepState.keyboardFlow=true;
}
function beginPointer(e) {
  if(sheet.hidden===false)return;
  if(stepIx===2||stepIx===3) {
    const p=targetPoint(); if(Math.hypot(p.x-e.clientX,p.y-e.clientY)<=54)activate();
  }
  if(stepIx===4) {
    const p=targetPoint(); riverDragging=Math.hypot(p.x-e.clientX,p.y-e.clientY)<=48;
  }
  dragging=true;e.currentTarget.setPointerCapture(e.pointerId);
}
function movePointer(e) {if(dragging&&riverDragging&&stepIx===4)riverFromPointer(e);}
function endPointer() {dragging=false;riverDragging=false;}
for(const el of [cv,targetButton]) {
  el.addEventListener('pointerdown',beginPointer); el.addEventListener('pointermove',movePointer);
  el.addEventListener('pointerup',endPointer); el.addEventListener('pointercancel',endPointer);
}
targetButton.addEventListener('click',e=>{if(e.detail===0)activate();});
function updateTarget() {
  targetButton.hidden=stepIx<2||stepIx>4||!!gateDone[stepIx]||!!stepState.activated||performance.now()<cueAt;
  if(targetButton.hidden)return;
  const p=targetPoint(); targetButton.style.left=p.x+'px';targetButton.style.top=p.y+'px';
  targetButton.setAttribute('aria-label',stepIx===2?'Cool the sky':stepIx===3?'Let the cloud rain':'Water drop. Drag along the river, or press Enter to follow it home');
}
/* Step 1's cue is the knob itself: a ring on the control, then one nudge up.
   A hotspot button here would sit on the knob and swallow the drag. */
function updateDialCue() {
  const on = stepIx === 1 && !gateDone[1] && performance.now() >= cueAt;
  dialKnob.classList.toggle('cue', on);
  dialLabel.classList.toggle('cue', on);
  if (on && !dialNudged) {
    dialNudged = true;
    dialKnob.classList.add('nudge');
    setTimeout(() => dialKnob.classList.remove('nudge'), 900);
  }
}
// Native slider keeps its continuous warmth control, with one-key endpoints.
dial.addEventListener('keydown',e=>{if(e.key==='Home'||e.key==='End'){setDial(e.key==='End'?1:0);e.preventDefault();}});
addEventListener('keydown',e=>{
  if(!sheet.hidden)return;
  if(e.target.matches('input,textarea,[role=slider]'))return;
  if(e.key==='ArrowRight'){if(progressionReady&&!btnNext.hidden)btnNext.click();e.preventDefault();}
  if(e.key==='ArrowLeft'&&stepIx>0){btnBack.click();e.preventDefault();}
});

/* ---------- frame loop ---------- */
const clock = new THREE.Clock();
let ts = 0, spawnAcc = 0, rainAcc = 0;
const cloudHome = new THREE.Vector3();
function frame() {
  let dt = Math.max(0, Math.min(0.1, clock.getDelta())) * (Q.has('fast') ? 4 : 1);
  if(REDUCED && gateDone[stepIx])dt=0;
  ts += dt;

  /* beat 5: the loop runs itself, stage by stage */
  let autoChill = 0, autoRain = 0;
  if (stepIx === 5) {
    let aloft = 0;
    for (let i = 0; i < VN; i++) if (vapor.live[i] && vapor.cur[i * 3 + 1] > COLD_Y) aloft++;
    const st = stepState;
    if (st.stage === 0) {            /* warm: vapor climbs */
      S.heatT = 1;
      if (aloft > 14) loopTo(1);
    } else if (st.stage === 1) {     /* cool: cloud gathers */
      autoChill = 1;
      if (S.cloud >= 0.98) loopTo(2);
    } else if (st.stage === 2) {     /* rain: cloud empties */
      autoRain = 1;
      if (S.cloud <= 0.3) loopTo(3);
    } else if (st.stage === 3) {     /* flow: river carries it home */
      S.heatT = 0.5;
      S.river = smoothTo(S.river, 1, dt, 1.5);
      if (S.river >= 0.98 && st.stageT >= 2.5) loopTo(4);
    } else {                         /* stage 4: keep going round and round */
      S.heatT = 1;
      S.river = smoothTo(S.river, 1, dt, 1.5);
      if (S.cloud < 1 && aloft > 14) autoChill = 1;
      if (S.cloud >= 0.98) S.loopPhase = 1;
      if (S.loopPhase === 1) { autoRain = 1; autoChill = 0; if (S.cloud <= 0.3) S.loopPhase = 0; }
    }
  }

  S.heat = smoothTo(S.heat, S.heatT, dt, 3);
  const chillT = (stepIx === 2 && stepState.activated) || autoChill ? 1 : 0;
  S.chill = smoothTo(S.chill, chillT, dt, 4);
  const tipT = (stepIx === 3 && stepState.activated) || autoRain ? 1 : 0;
  S.tip = smoothTo(S.tip, tipT, dt, 5);

  /* vapor */
  const wantVapor = stepIx === 0 ? 0.5 : stepIx === 1 || stepIx === 5 ? S.heat * 15 : stepIx === 2 ? 5.5 : 0;
  spawnAcc += wantVapor * dt;
  for (let i = 0; i < VN && spawnAcc >= 1; i++) {
    if (!vapor.live[i]) {
      if (stepIx === 0) { // from the puddle
        vapor.live[i] = 1; vapor.born[i] = ts;
        vapor.cur[i * 3] = puddle.position.x + (Math.random() - 0.5) * 0.2;
        vapor.cur[i * 3 + 1] = puddle.position.y;
        vapor.cur[i * 3 + 2] = puddle.position.z + (Math.random() - 0.5) * 0.2;
        vapor.vel[i * 3] = 0.03; vapor.vel[i * 3 + 1] = 0.22; vapor.vel[i * 3 + 2] = 0;
      } else spawnVapor(i, ts);
      spawnAcc -= 1;
    }
  }
  spawnAcc = Math.min(spawnAcc, 4);
  for (let i = 0; i < VN; i++) {
    if (!vapor.live[i]) continue;
    const slow = vapor.cur[i * 3 + 1] > COLD_Y ? 0.25 : 1;
    vapor.cur[i * 3] += vapor.vel[i * 3] * slow * dt * (REDUCED ? 1.4 : 1);
    vapor.cur[i * 3 + 1] += vapor.vel[i * 3 + 1] * slow * dt * (REDUCED ? 1.4 : 1);
    vapor.cur[i * 3 + 2] += vapor.vel[i * 3 + 2] * dt;
    const y = vapor.cur[i * 3 + 1];
    if (stepIx === 1 && y > 0.6 && vapor.born[i] > 0) { S.vaporUp++; vapor.born[i] = -1; }
    if (y > COLD_Y && S.chill > 0.5) {           // condense into the cloud
      vapor.live[i] = 0; vapor.cur[i * 3 + 1] = -50;
      S.cloud = Math.min(1, S.cloud + 0.022);
      continue;
    }
    if (y > 2.6 || ts - Math.abs(vapor.born[i]) > 14) { vapor.live[i] = 0; vapor.cur[i * 3 + 1] = -50; }
  }
  vaporGeo.attributes.position.needsUpdate = true;
  vaporMat.opacity = stepIx === 0 ? .20 : .16 + S.heat*.22;vaporMat.size=.19;

  /* cloud */
  const cloudTgtX = stepIx >= 3 ? 0.5 : 0.25;
  cloudHome.set(cloudTgtX, 1.66 + Math.sin(ts * 0.7) * 0.02 * (REDUCED ? 0 : 1), -0.15);
  cloud.position.lerp(cloudHome, 1 - Math.exp(-1.2 * dt));
  const cs = Math.max(0.001, S.cloud);
  cloud.scale.setScalar(cs);
  cloudBlobs.forEach((b, i) => {
    b.material.opacity = clamp(S.cloud * 1.4 - 0.08, 0, 0.96);
    b.scale.set(b.userData.s*1.04,b.userData.s*1.04,b.userData.s);
  });

  /* rain */
  if (S.tip > 0.4 && S.cloud > 0.12) {
    rainAcc += (30 + S.cloud * 60) * dt;
    for (let i = 0; i < RN && rainAcc >= 1; i++) {
      if (!rain.live[i]) {
        rain.live[i] = 1;
        rain.cur[i * 3] = cloud.position.x + (Math.random() - 0.5) * 0.85;
        rain.cur[i * 3 + 1] = cloud.position.y - 0.15;
        rain.cur[i * 3 + 2] = cloud.position.z + (Math.random() - 0.5) * 0.55;
        rainAcc -= 1;
        S.cloud = Math.max(0.1, S.cloud - 0.0016);
      }
    }
  }
  rainAcc = Math.min(rainAcc, 6);
  for (let i = 0; i < RN; i++) {
    if (!rain.live[i]) continue;
    rain.cur[i * 3 + 1] -= 2.6 * dt * (REDUCED ? 1.5 : 1);
    const x = rain.cur[i * 3], y = rain.cur[i * 3 + 1], z = rain.cur[i * 3 + 2];
    if (y <= groundH(x, z) + 0.02) {
      rain.live[i] = 0; rain.cur[i * 3 + 1] = -50;
      if (stepIx === 3) S.rainDone = Math.min(1, S.rainDone + 1 / 190);
      S.river = Math.min(1, S.river + 0.004);
    }
  }
  const rainLines=rainGeo.attributes.position;
  for(let i=0;i<RN;i++){
    const x=rain.cur[i*3],y=rain.cur[i*3+1],z=rain.cur[i*3+2];
    rainLines.setXYZ(i*2,x,y,z);rainLines.setXYZ(i*2+1,x,y+.1,z);
  }
  rainLines.needsUpdate=true;

  /* river + beads */
  riffleMaterial.opacity=riverMat.opacity*.65;
  riverMat.opacity = S.river * 0.8;
  const beadFlow = S.river > 0.3;
  beads.forEach(b => {
    b.material.opacity = beadFlow ? 0.55 : 0;
    if (!beadFlow) return;
    b.userData.t += dt * (0.045 + S.tip * 0.05);
    if (b.userData.t > 1) b.userData.t -= 1;
    b.position.copy(riverCurve.getPoint(b.userData.t));
    b.position.y += 0.01;
  });

  if(stepIx===4&&stepState.keyboardFlow)S.dropT=Math.min(1,S.dropT+dt*.35);

  /* guided drop */
  const dropOn = stepIx === 4;
  drop.material.opacity = smoothTo(drop.material.opacity, dropOn ? 1 : 0, dt, 5);
  dropGlow.material.opacity = drop.material.opacity * (0.55 + 0.2 * Math.sin(ts * 3));
  if (dropOn || drop.material.opacity > 0.02) {
    drop.position.copy(riverCurve.getPoint(clamp(S.dropT, 0, 1)));
    drop.position.y += 0.035;
    dropGlow.position.copy(drop.position);
  }

  /* sun + sky feedback */
  sunObj.position.y = 1.40 + S.heat * 0.5;
  sunGlow.scale.setScalar(.8 + S.heat * .8);
  sunGlow.material.opacity = (sceneMode==='light'?.20:.30) + S.heat*.22;
  sunLight.intensity = (sceneMode === 'light' ? 2.1 : 1.45) + S.heat * .8;
  hemi.intensity = (sceneMode === 'light' ? .68 : .95) + S.heat * 0.2;
  coldVeil.material.opacity = S.chill * 0.12;

  waterTime.value=REDUCED?0:ts;waterSun.value.copy(sunObj.position);updateSea(REDUCED ? 0 : ts, S.heat);updateSunPath(REDUCED?0:ts);
  STEPS[stepIx].update(dt);
  const rainbowOn=stepIx===5&&(stepState.stage>=3||gateDone[5]);
  finaleRainbow.visible=rainbowOn;
  if(rainbowOn){const fade=REDUCED||gateDone[5]?1:smoothstep(0,1.4,stepState.stageT);finaleRainbow.children.forEach(o=>o.material.opacity=fade*(sceneMode==='light'?.48:.40));}
  applyCamera(dt);
  updateTarget();
  updateDialCue();
  renderer.info.autoReset=false;renderer.info.reset();
  renderWaterReflection();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ---------- boot ---------- */
function settle(ix) {
  if (ix >= 1) { gateDone[0] = true; setPuddleSize(0.02); puddle.material.opacity = 0.05; }
  if (ix >= 2) { S.vaporUp = 30; S.heat = S.heatT = 0.9; S.cloud = 0.05;
    for (let i = 0; i < 40; i++) { spawnVapor(i, ts); vapor.cur[i * 3 + 1] = 0.4 + Math.random() * 1.8; } }
  if (ix >= 3) { S.cloud = Math.max(S.cloud, 0.9); }
  if (ix >= 4) { S.river = 0.95; S.rainDone = 1; }
  if (ix >= 5) { S.cloud = 0.7; S.river = 1; S.dropT = 1; }
}
if (Q.has('heat')) S.heat = S.heatT = parseFloat(Q.get('heat'));
if (Q.has('cloud')) S.cloud = parseFloat(Q.get('cloud'));
if (Q.has('river')) S.river = parseFloat(Q.get('river'));
const startStep = Q.has('step') ? parseInt(Q.get('step'), 10) : 0;
if (Q.has('pass')) for (let i = 0; i < STEPS.length; i++) gateDone[i] = true;
settle(startStep);
renderDots();
goto(startStep, true);
window.__water = {
  S,goto,get step(){return stepIx;},get gates(){return [...gateDone];},riverCurve,
  get phase(){return stepIx===5?{stage:stepState.stage,stageT:stepState.stageT,total:stepState.t}:null;},
  motion:()=>({state:{...S},cloud:cloud.position.toArray(),vapor:Array.from(vapor.cur.slice(0,15)),bead:beads[0].position.toArray(),sun:sunObj.position.toArray()}),
  finale:()=>({visible:finaleRainbow.visible,opacity:finaleRainbow.children[0].material.opacity,position:finaleRainbow.position.toArray()}),
  events:()=>loopEvents.map(e=>({...e})),
  target:targetPoint, riverPoint:t=>projectPoint(riverCurve.getPoint(t)),
  resources:()=>({...renderer.info.memory,programs:renderer.info.programs.length}),stats:()=>({...renderer.info.render}), geometry:()=>({trees:treeSites.length,rocks:rockSites.length,shadowMap:sunLight.shadow.mapSize.x,terrainVertices:terrainMesh.geometry.attributes.position.count,contextInstanced:true}), materials:()=>({mode:sceneMode,water:seaMesh.material.color.getHexString(),terrain:terrainMesh.geometry.attributes.color.array.slice(0,6),hemi:hemi.color.getHexString(),key:sunLight.color.getHexString(),skirt:skirtMesh.material.color.getHexString()}),
  viewport:()=>({width:innerWidth,height:innerHeight,pixelRatio:renderer.getPixelRatio()})
};
requestAnimationFrame(frame);
