import {BEATS,primaryLabel,complete,ease,actionKey,duration} from './sequence.mjs';
import {createBridge} from './geometry.js';
import {roundMaterials} from './materials.js';
const {C,Ee,Gt,Qt,es,ns,rr,ue,tr,er,be,cr,lr,hr,bt}=window.BridgeThree;
const params=new URLSearchParams(location.search),mq=matchMedia('(prefers-reduced-motion: reduce)');
let still=mq.matches||params.has('nofx'),override=null,dark=false,step=0,counts=Array(7).fill(0),action=null,previousFocus=null,last=performance.now(),riverPhase=0;
const renderer=new tr({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=window.BridgeThree.Re;renderer.shadowMap.enabled=true;renderer.shadowMap.type=2;
const canvas=renderer.domElement;document.getElementById('stage').append(canvas);canvas.tabIndex=0;canvas.setAttribute('role','img');
const scene=new er(),camera=new be(38,innerWidth/innerHeight,.1,200),hemisphere=new cr(0xf3f7ed,0x6e877e,1.7),sun=new lr(0xfff1da,1.8),fill=new lr(0xc5e9ed,.85);
sun.position.set(4,6,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-5,right:5,top:4,bottom:-3,far:30});sun.shadow.bias=-.0015;sun.shadow.normalBias=.02;fill.position.set(-5,3.5,2);scene.add(hemisphere,sun,fill);
const sn={brass:new Ee({color:0x5c8992,metalness:.4,roughness:.35}),cream:new Ee({color:0xf2e8d2,roughness:.6}),wood:new Ee({color:0xc77b3d,roughness:.85}),stone:new Ee({color:0x93a8b4,roughness:.95}),amber:new Ee({color:0xf0a63c,roughness:.5}),dark:new Ee({color:0x3a2a18,roughness:.9})};
const K=createBridge(scene,sn),materialOriginals=roundMaterials(K);
const skyDisc=K.root.children.find(o=>o.isMesh&&o.position.y===2.15);
if(skyDisc){skyDisc.position.set(1.3,1.25,-3.4);skyDisc.scale.setScalar(.7)}
// Close the triangular cells with a real upper chord and connecting lower chord.
const trussExtra=new Qt();K.truss.add(trussExtra);
function bar(a,b,r,material,parent){const av=new C(...a),bv=new C(...b),v=bv.clone().sub(av);const m=new Gt(new ns(r,r,v.length(),8),material);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new C(0,1,0),v.normalize());m.castShadow=m.receiveShadow=true;parent.add(m);return m}
let trussCells=[],bottomLinks=[];
function buildTruss(span){
 for(const o of [...trussExtra.children]){trussExtra.remove(o);o.geometry?.dispose()}
 trussCells=[];bottomLinks=[];
 for(let i=0;i<3;i++){const cell=new Qt(),l=-span/2+i*span/3,r=l+span/3;trussExtra.add(cell);bar([l,.02,0],[r,.02,0],.027,sn.brass,cell);trussCells.push(cell);if(i>0)bottomLinks.push(bar([l-span/6,-.22,0],[l+span/6,-.22,0],.024,sn.brass,trussExtra))}
}
// A deck and upright supports make the arch's load path visible.
const archRoad=new Qt();K.root.add(archRoad);
const archDeck=new Gt(new ue(1.96,.07,.32),sn.wood);archDeck.position.y=.065;archRoad.add(archDeck);
// Keep the keystone crown below the road rather than piercing its surface.
const keystone=K.stones[3];keystone.geometry=keystone.geometry.clone();const crown=keystone.geometry.attributes.position;for(let i=0;i<crown.count;i++)if(crown.getY(i)>.018)crown.setY(i,.018);crown.needsUpdate=true;keystone.geometry.computeVertexNormals();
const archSupports=[];
for(const x of [-.76,-.5,-.25,0,.25,.5,.76]){const y=Math.sqrt(Math.max(0,.954*.954-x*x))-.95+.075;const top=.03,h=Math.max(.02,top-y);const m=new Gt(new ue(.045,h,.24),sn.stone);m.position.set(x,(top+y)/2,0);archRoad.add(m);archSupports.push(m)}
const abutments=[-1,1].map(sign=>{const m=new Gt(new ue(.18,.64,.42),sn.stone);m.position.set(sign*.94,-.28,0);archRoad.add(m);return m});
archRoad.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
// Rebuild suspension around visible cable endpoints, hangers and ground anchors.
const oldSusp=K.susp;K.root.remove(oldSusp);K.susp=new Qt();K.root.add(K.susp);
const suspDeck=new Gt(new ue(1.94,.06,.32),sn.wood);suspDeck.position.y=.065;K.susp.add(suspDeck);
const towers=[],anchors=[],hangers=[];
for(const sign of [-1,1]){const t=new Gt(new ue(.10,.95,.12),sn.stone);t.position.set(sign*.9,.5,0);K.susp.add(t);towers.push(t);const a=new Gt(new ue(.22,.24,.34),sn.stone);a.position.set(sign*1.34,-.01,0);K.susp.add(a);anchors.push(a)}
const cableCurve=new es([new C(-1.34,.11,0),new C(-.9,.98,0),new C(0,.35,0),new C(.9,.98,0),new C(1.34,.11,0)]);
const cable=new Gt(new rr(cableCurve,80,.028,8),sn.brass);K.susp.add(cable);
for(let i=0;i<=10;i++){const p=cableCurve.getPoint(.25+.5*i/10);hangers.push(bar([p.x,.095,0],[p.x,p.y,0],.014,sn.brass,K.susp))}
K.susp.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
const button=document.getElementById('btnNext'),label=document.getElementById('nextLabel'),back=document.getElementById('btnBack'),callout=document.getElementById('callout'),hint=document.getElementById('hint'),sheet=document.getElementById('sheet');
const paletteMap={light:{'4a3a26':'9fb4bd','6a5a44':'7ba36a','5c4630':'a8bcc4','3e251d':'8fa7b2','8c9362':'b3c6cd','2a2015':'9db8c0','4a3a2e':'4e8a5e','6b6d49':'8fadb8','8a6a45':'c98242','9a8f80':'bccbd1','3a2a18':'324f55','2e4a56':'4e929e','526b7c':'a2c4cc'},dark:{'4a3a26':'41596a','6a5a44':'6b8793','5c4630':'536a78','3e251d':'354a57','8c9362':'7b929c','2a2015':'2b4553','4a3a2e':'427966','6b6d49':'58787f','8a6a45':'b8946a','9a8f80':'8a9fa6','3a2a18':'172c37','2e4a56':'27576c','526b7c':'74a9b9'}};
function applyPalette(){const mode=dark?'dark':'light';document.documentElement.dataset.palette=mode;for(const[m,original]of materialOriginals)m.color.set('#'+(paletteMap[mode][original]||original));sn.brass.color.set(dark?0x90c8d2:0x316a77);sn.cream.color.set(dark?0xd6e7e6:0xe8f2f5);K.water.material.color.set(dark?0x28576b:0x3f7fae);sun.intensity=dark?1.6:1.8;hemisphere.intensity=dark?1.55:1.7;hemisphere.color.set(dark?0xd1e5f0:0xf3f7ed);fill.intensity=.85;if(skyDisc){skyDisc.material.color.set(dark?0xc6e2ec:0xe4b15d);skyDisc.material.emissive.set(dark?0x7596a4:0xe4b15d);skyDisc.material.emissiveIntensity=.15}const b=document.getElementById('btnPalette');b.innerHTML=dark?'&#9788;':'&#9790;';b.setAttribute('aria-pressed',String(dark));b.setAttribute('aria-label',dark?'Switch to Light palette':'Switch to Dark palette');b.setAttribute('aria-pressed',String(dark))}
let pendingPrimaryFocus=false;
function available(el,on){el.inert=!on;el.classList.toggle('not-ready',!on);el.setAttribute('aria-hidden',String(!on))}
function renderUI(){available(button,!action&&!(step===6&&complete(step,counts[step])));available(document.getElementById('btnReset'),!!action||step>0||counts.some(Boolean));button.setAttribute('aria-busy',String(!!action));label.textContent=primaryLabel(step,counts[step],!!action);available(back,step>0);callout.innerHTML=counts[step]?BEATS[step].results[counts[step]-1]:BEATS[step].intro;hint.textContent='';document.getElementById('dots').innerHTML=BEATS.map((_,i)=>`<i class="${i<step?'done':i===step?'now':''}"></i>`).join('');canvas.setAttribute('aria-label',BEATS[step].intro+' '+directHint());if(step===6&&complete(step,counts[step]))startFinale()}
function directHint(){const key=actionKey(step,counts[step]);return key==='drive'?'What happens when the car crosses?':key==='square'?'What happens when the square is pushed?':key==='triangle'?'And when the triangle is pushed?':key==='bend'?'What happens when the plank is pressed?':key==='lay'?'What will the plank do?':key==='truss'?'What will the road do?':key==='arch'?'What will the stones do?':key==='suspension'?'What will carry the road?':'What will each section do?'}
let currentSpan=0;
function renderPose(){
 const n=counts[step],k=action?.key,t=action?ease(action.elapsed/action.duration):0;
 const progress=(key,threshold=1)=>n>=threshold?1:k===key?t:0;
 const wide=step===6,span=wide?2.9:1.9;
 if(currentSpan!==span){K.setSpan(span/2,wide?1.6:2.2);K.span=span;K.layTruss(span);K.segs.forEach(o=>o.scale.x=span/9/.24);buildTruss(span);currentSpan=span}
 K.root.visible=true;K.root.scale.setScalar(1);K.car.scale.setScalar(1.15);
 K.plank.visible=[0,1,2,6].includes(step)&&(step!==0||n>0||k==='lay');
 const lay=step===0?progress('lay'):1;K.plank.scale.y=step===0?Math.max(.001,lay):1;
 let braces=step===2?progress('truss'):wide?Math.min(3,n)+(k==='brace'?t:0):0;braces=Math.min(3,step===2?braces*3:braces);
 K.truss.visible=braces>0;for(let i=0;i<6;i++){const v=Math.max(0,Math.min(1,braces-Math.floor(i/2)));K.truss.children[i].visible=v>0;K.truss.children[i].scale.y=Math.max(.001,v);K.truss.children[i].scale.z=Math.max(.001,v)}
 for(let i=6;i<18;i++)if(K.truss.children[i])K.truss.children[i].visible=braces===3;
 trussExtra.visible=true;trussCells.forEach((o,i)=>{o.visible=braces>i;o.scale.y=Math.max(.001,Math.min(1,braces-i))});bottomLinks.forEach((o,i)=>o.visible=braces>=i+2);
 let sag=step===1?(n?1:k==='bend'?.25+.75*t:.25):0;
 const driveIndex=BEATS[step].actions.length-1,driven=actionKey(step,driveIndex)==='drive'&&n>driveIndex;
 let drive=driven?1:k==='drive'?t:0;
 if(step===0&&drive>0&&drive<1)sag=Math.sin(Math.PI*drive);else if(step===0&&driven)sag=.35;
 K.setSag(sag);
 K.car.position.set((-span/2-.65)+drive*(span+1.3),.10,0);
 if(K.plank.visible&&Math.abs(K.car.position.x)<span/2)K.car.position.y=.10-sag*.22*Math.sin(Math.PI*(K.car.position.x+span/2)/span);
 K.car.visible=step!==3;
 K.lab.visible=step===3;const sq=step===3?progress('square'):0,a=sq*.55;K.square.children[1].rotation.z=-a;K.square.children[2].position.set(.6+.6*Math.sin(a),.6*Math.cos(a),0);K.square.children[3].position.set(.6*Math.sin(a),.6*Math.cos(a),0);K.square.children[3].rotation.z=-a;K.tri.rotation.z=k==='triangle'&&!still?Math.sin(t*Math.PI*6)*.025*(1-t):0;
 const arch=step===4?progress('arch'):0;K.arch.visible=arch>0;archRoad.visible=arch>0;archRoad.scale.y=Math.max(.001,arch);
 K.stones.forEach((o,i)=>{const h=o.userData.home,q=still?arch:Math.max(0,Math.min(1,arch*1.5-i*.07));o.position.set(h.x,h.y+(1-q)*.7,0);o.rotation.z=h.rot*q;o.visible=q>0});
 const susp=step===5?progress('suspension'):0;K.susp.visible=step===5;K.susp.scale.y=Math.max(.001,susp);K.susp.children.forEach(o=>{o.visible=susp>0});
}
function start(){Sfx.click();if(action||complete(step,counts[step])||!sheet.hidden)return;const key=actionKey(step,counts[step]);pendingPrimaryFocus=document.activeElement===button;action={key,elapsed:0,duration:duration(key)};renderUI();if(still)finish()}
function finish(){Sfx.chime();if(!action)return;action.elapsed=action.duration;counts[step]++;action=null;renderPose();renderUI();fitCamera();if(pendingPrimaryFocus&&(document.activeElement===document.body||document.activeElement===button))button.focus({preventScroll:true});pendingPrimaryFocus=false}
function primary(){if(action||!sheet.hidden)return;if(complete(step,counts[step])){if(step===6){return}else go(step+1)}else start()}
function go(i){if(typeof finEl!=='undefined'&&finEl){finOn=false;finEl.hidden=true;document.getElementById('dockAgain').hidden=true}pendingPrimaryFocus=false;action=null;step=Math.max(0,Math.min(6,i));renderPose();renderUI();fitCamera()}
function reset(){counts=Array(7).fill(0);go(0)}
button.addEventListener('click',primary);back.addEventListener('click',()=>go(step-1));document.getElementById('btnReset').addEventListener('click',reset);
const ray=new hr(),pointer=new bt();function hit(e,o){scene.updateMatrixWorld(true);pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(pointer,camera);return ray.intersectObject(o,true).length>0}
canvas.addEventListener('pointerdown',e=>{if(action||!sheet.hidden)return;const key=actionKey(step,counts[step]);if(key==='drive'&&hit(e,K.car)||key==='square'&&hit(e,K.sqHit)||key==='triangle'&&hit(e,K.triHit)||key==='bend'&&hit(e,K.plank)||['lay','truss','arch','suspension','brace'].includes(key)&&(hit(e,K.water)||hit(e,K.plank)||hit(e,K.susp)))start()});
document.getElementById('btnPalette').addEventListener('click',()=>{dark=!dark;applyPalette()});
function motion(value,manual=true){still=value;if(manual)override=value;document.documentElement.dataset.motion=still?'still':'on';if(still&&action)finish();const b=document.getElementById('btnMotionSheet');b.textContent=still?'Play the motion':'Pause the motion';b.setAttribute('aria-pressed',String(still))}
document.getElementById('btnMotionSheet').addEventListener('click',()=>motion(!still));mq.addEventListener('change',e=>{if(override===null)motion(e.matches,false)});
function closeSheet(){sheet.hidden=true;for(const id of ['stage','hud','dock'])document.getElementById(id).inert=false;previousFocus?.focus()}
document.getElementById('btnInfo').addEventListener('click',()=>{previousFocus=document.activeElement;sheet.hidden=false;for(const id of ['stage','hud','dock'])document.getElementById(id).inert=true;document.getElementById('btnCloseSheet').focus()});document.getElementById('btnCloseSheet').addEventListener('click',closeSheet);sheet.addEventListener('click',e=>{if(e.target===sheet)closeSheet()});
addEventListener('keydown',e=>{if(!sheet.hidden){if(e.key==='Escape'){e.preventDefault();closeSheet()}if(e.key==='Tab'){const a=[...sheet.querySelectorAll('a,button')],f=a[0],l=a.at(-1);if(e.shiftKey&&document.activeElement===f){e.preventDefault();l.focus()}else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus()}}return}if(e.altKey||e.ctrlKey||e.metaKey)return;if(e.repeat&&['ArrowRight','ArrowLeft','Enter',' '].includes(e.key)){e.preventDefault();return}if(e.key==='ArrowRight'){e.preventDefault();primary()}if(e.key==='ArrowLeft'&&step>0){e.preventDefault();go(step-1)}if((e.key==='Enter'||e.key===' ')&&e.target===canvas){e.preventDefault();primary()}});
// A three-quarter portrait view gives the load path height without losing either end.
// Decorative distant hills are omitted only in this view, not fitted as lesson content.
const portraitHills=K.root.children.filter(o=>o.isMesh&&o.geometry.type==='CylinderGeometry'&&o.geometry.parameters.radiusBottom>1);
const dir=new C(.08,.18,1).normalize(),v=new C();
function subjects(){const a=[];const selected=step===3?[K.lab]:[K.plank,K.truss,K.arch,archRoad,K.susp,K.car];for(const root of selected){if(!root.visible)continue;root.traverseVisible(o=>{if(o.isMesh&&o.material.visible!==false)a.push(o)})}return a}
function fitCamera(){const portrait=innerWidth<=600&&innerHeight/innerWidth>1.9;dir.set(...(portrait&&step!==3?[1,.38,1]:[.08,.18,1])).normalize();camera.up.set(portrait&&step!==3?-.45:0,1,0).normalize();portraitHills.forEach(o=>o.visible=!portrait);scene.updateMatrixWorld(true);const span=K.span,dockR=document.getElementById('dock').getBoundingClientRect(),split=dockR.left>8,top=document.getElementById('hud').getBoundingClientRect().bottom+20,bottom=split?innerHeight-16:dockR.top-20,available=Math.max(60,bottom-top),wide=(split?dockR.left:innerWidth)-40,cx=split?dockR.left/2:innerWidth/2;const points=[];
 if(step===3){for(const o of subjects()){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)points.push(new C().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld))}}
 else{for(const x of [-span/2-.95,span/2+.95])for(const y of [-.7,step===5?1.15:.7])for(const z of [-.45,.45])points.push(new C(x,y,z))}
 if(innerWidth<=600&&step===3){for(const x of [-1.6,1.6])for(const y of [-.3,1.6])points.push(new C(x,y,0))} const center=step===3?new C(.1,.65,0):new C(0,.1,0),target=center.clone();function place(d){camera.position.copy(target).addScaledVector(dir,d);camera.lookAt(target);camera.updateMatrixWorld(true)}function rect(){const a=points.map(p=>p.clone().project(camera));return{l:Math.min(...a.map(p=>(p.x+1)*innerWidth/2)),r:Math.max(...a.map(p=>(p.x+1)*innerWidth/2)),t:Math.min(...a.map(p=>(1-p.y)*innerHeight/2)),b:Math.max(...a.map(p=>(1-p.y)*innerHeight/2))}}
 let lo=2,hi=80;for(let i=0;i<16;i++){const d=(lo+hi)/2;place(d);const r=rect();if(r.r-r.l>wide||r.b-r.t>available)lo=d;else hi=d}const distance=hi*1.025;place(distance);const up=new C(0,1,0).applyQuaternion(camera.quaternion),right=new C(1,0,0).applyQuaternion(camera.quaternion),factor=2*distance*Math.tan(camera.fov*Math.PI/360)/innerHeight;
 for(let i=0;i<4;i++){const r=rect(),shift=right.clone().multiplyScalar(((r.l+r.r)/2-cx)*factor).addScaledVector(up,-((r.t+r.b)/2-(top+bottom)/2)*factor);camera.position.add(shift);target.add(shift);camera.lookAt(target);camera.updateMatrixWorld(true)}
}
function bounds(){scene.updateMatrixWorld(true);return subjects().map((o,i)=>{const a=o.geometry.attributes.position;let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(let j=0;j<a.count;j++){v.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld).project(camera);const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}return{name:o.name||'mesh-'+i,points:[{x:l,y:t},{x:r,y:b}]}})}
function loop(now){requestAnimationFrame(loop);const dt=sheet.hidden?Math.min(.05,(now-last)/1000):0;last=now;if(action){action.elapsed=Math.min(action.duration,action.elapsed+dt);if(action.elapsed>=action.duration)finish()}renderPose();if(finAnim){const k=Math.min(1,(performance.now()-finAnim.t0)/1800),e=ease(k),span=K.span;K.car.position.x=(-span/2-.65)+e*(span+1.3);K.car.position.y=.10;K.car.visible=true;K.root.position.y=.04*Math.sin(k*Math.PI*2);if(k>=1){finAnim=null;K.root.position.y=0;showFinaleCard()}}if(!still)riverPhase+=dt;K.water.material.roughness=.4+Math.sin(riverPhase*.7)*.025;fitCamera();renderer.render(scene,camera)}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);fitCamera()});
// ---- batch finale + sound, shared v2: WebAudio cues armed on first tap, mute pill, end motion beat, completion card ----
const Sfx=(()=>{let ctx=null,on=false,muted=false;
function arm(){if(!on){try{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(ctx&&ctx.state==='suspended')ctx.resume();on=!!ctx}catch(e){on=false}}}
function tone(f,t0,dur,g,type){if(!on||!ctx||muted)return;try{const o=ctx.createOscillator(),gn=ctx.createGain(),s=ctx.currentTime+t0;o.type=type||'sine';o.frequency.value=f;gn.gain.setValueAtTime(0,s);gn.gain.linearRampToValueAtTime(g,s+.012);gn.gain.exponentialRampToValueAtTime(.0001,s+dur);o.connect(gn);gn.connect(ctx.destination);o.start(s);o.stop(s+dur+.05)}catch(e){}}
return{arm,isOn:()=>on,isMuted:()=>muted,toggleMute:()=>{muted=!muted;return muted},
click(){tone(1250,0,.06,.07,'triangle')},
chime(){tone(660,0,.18,.08,'triangle');tone(880,.14,.26,.07,'triangle')},
tone}})();
addEventListener('pointerdown',()=>Sfx.arm(),{capture:true});
const finEl=document.getElementById('finaleDone'),dockAgain=document.getElementById('dockAgain');
let finOn=false,finAnim=null;
const btnSound=document.getElementById('btnSound');
if(btnSound)btnSound.addEventListener('click',()=>{Sfx.arm();const m=Sfx.toggleMute();
btnSound.setAttribute('aria-pressed',String(!m));btnSound.setAttribute('aria-label',m?'Turn sound on':'Turn sound off');
btnSound.innerHTML=m?'&#128263;':'&#128266;';if(!m)Sfx.chime()});
function startFinale(){if(finOn)return;finOn=true;Sfx.chime();setTimeout(()=>Sfx.chime(),650);
 if(still){showFinaleCard();return}
 finAnim={t0:performance.now()};}
function showFinaleCard(){finEl.hidden=false;Sfx.chime();fitCamera();}
document.getElementById('btnDone').addEventListener('click',()=>{if(finEl.hidden)return;finEl.hidden=true;callout.textContent='Beam, truss, arch, cable. You built every one across the river.';dockAgain.hidden=false;Sfx.click();fitCamera()});
document.getElementById('btnAgain').addEventListener('click',()=>{if(finEl.hidden)return;finEl.hidden=true;finOn=false;reset()});
dockAgain.addEventListener('click',()=>{if(dockAgain.hidden)return;dockAgain.hidden=true;finOn=false;reset()});
applyPalette();motion(still,false);go(Math.max(0,Math.min(6,parseInt(params.get('step')||'0')||0)));
if(params.has('qa'))window.__qa={sfx:()=>Sfx.isOn(),muted:()=>Sfx.isMuted(),finale:()=>!finEl.hidden,state:()=>({step,count:counts[step],counts:[...counts],busy:!!action,kind:action?.key,progress:action?action.elapsed/action.duration:null,palette:dark?'dark':'light',reduced:still,label:label.textContent,car:{x:K.car.position.x,y:K.car.position.y},span:K.span}),subjects:bounds,ambient:()=>({riverPhase,roughness:K.water.material.roughness}),point:key=>{scene.updateMatrixWorld(true);const o={water:K.water,plank:K.plank,car:K.car,square:K.sqHit,triangle:K.triHit}[key];const p=o.getWorldPosition(new C());if(key==='car')p.y+=.15;p.project(camera);return{x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2}},connections:()=>({hangers:hangers.map(o=>({x:o.position.x,low:o.position.y-o.geometry.parameters.height/2,high:o.position.y+o.geometry.parameters.height/2})),cablePoints:Array.from({length:11},(_,i)=>cableCurve.getPoint(.25+.5*i/10).toArray()),anchors:anchors.map(o=>o.position.toArray())})};
requestAnimationFrame(loop);
