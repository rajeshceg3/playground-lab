import {SlopeLesson,height,slope,GOAL_X} from './lesson.mjs';

export function createController(rig){
  const {world,camera,renderer,Vector3}=rig,query=new URLSearchParams(location.search);
  const requested=Number.parseInt(query.get('beat')||query.get('step')||'0',10),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const lesson=new SlopeLesson({reduced:motion.matches||query.get('nofx')==='1',discovery:Number.isFinite(requested)?Math.max(0,Math.min(5,requested)):0});
  const primary=document.getElementById('btnNext'),label=document.getElementById('nextLabel'),back=document.getElementById('btnBack');
  const callout=document.getElementById('callout'),hint=document.getElementById('hint'),dock=document.getElementById('dock'),choices=document.getElementById('choices');
  const sheet=document.getElementById('sheet'),info=document.getElementById('btnInfo');
  let pendingPrimary=false,lastView='',lastMain=-Infinity,lastFrame=performance.now(),fitQueued=false,frameId=0,lastHill='',visualA=lesson.state.A;
  let rect={left:16,right:innerWidth-16,top:120,bottom:innerHeight-200};
  function fit(){
    const header=document.getElementById('hud').getBoundingClientRect(),theme=document.getElementById('btnTheme').getBoundingClientRect(),notice=document.getElementById('themeNotice');
    const top=Math.max(header.bottom,theme.bottom,notice.hidden?0:notice.getBoundingClientRect().bottom)+16;
    const sideways=innerHeight<500&&innerWidth>innerHeight,bottom=sideways?innerHeight-20:dock.getBoundingClientRect().top-18,right=sideways?dock.getBoundingClientRect().left-18:innerWidth-16;
    rect={left:16,right,top,bottom};
    // Fit the full motion envelope in the safe scene region, including depth.
    camera.aspect=innerWidth/innerHeight;
    const target=new Vector3(.2,.80,0),direction=new Vector3(.18,.13,1).normalize(),corners=[];
    for(const x of [-2.35,2.94])for(const y of [-.15,1.88])for(const z of [-.72,.72])corners.push(new Vector3(x,y,z));
    let distance=10,box;
    for(let pass=0;pass<10;pass++){
      camera.position.copy(target).addScaledVector(direction,distance);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
      const p=corners.map(v=>v.clone().project(camera));box={left:Math.min(...p.map(v=>v.x)),right:Math.max(...p.map(v=>v.x)),top:Math.max(...p.map(v=>v.y)),bottom:Math.min(...p.map(v=>v.y))};
      const ratio=Math.max((box.right-box.left)/((right-16)/innerWidth*2),(box.top-box.bottom)/((bottom-top)/innerHeight*2));
      if(Math.abs(ratio-0.98)<.0001)break;distance*=ratio/0.98;
    }
    const centerX=(16+right)/innerWidth-1,centerY=1-(top+bottom)/innerHeight;
    camera.projectionMatrix.elements[8]=-centerX+(box.left+box.right)/2;
    camera.projectionMatrix.elements[9]=-centerY+(box.top+box.bottom)/2;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setSize(innerWidth,innerHeight);fitQueued=false;
  }
  function queueFit(){if(fitQueued)return;fitQueued=true;requestAnimationFrame(fit);}
  function syncScene(dt=0){
    const s=lesson.state,key=s.A+'-'+s.surface;
    if(key!==lastHill){world.buildHill(s.A,s.surface);lastHill=key;}
    if(lesson.reduced)visualA=s.A;else if(dt>0)visualA+=(s.A-visualA)*(1-Math.exp(-dt*10));
    world.hillMesh().scale.y=visualA/s.A;
    for(const flake of world.frost){const x=flake.userData.x;flake.visible=s.surface==='ice';flake.position.set(x,height(x,visualA)+.013,flake.userData.z);flake.rotation.z=-Math.atan(slope(x,visualA));}
    for(const blade of world.tufts){const x=blade.userData.x;blade.visible=s.surface!=='ice';blade.position.set(x,height(x,visualA)+.055,blade.userData.z);blade.rotation.z=-Math.atan(slope(x,visualA));}
    const y=height(s.x,visualA);world.sled.position.set(s.x,y+.002,0);world.sled.rotation.z=-Math.atan(slope(s.x,visualA));
    world.sledHit.position.set(s.x,y+.24,0);world.sledShadow.position.set(s.x,y+.015,0);
    world.state={...s};world.flowers.visible=s.discovery===3||s.discovery===4;world.flowers.rotation.z=s.flowerTilt;
    world.hoop.visible=s.discovery===5;world.hoop.position.set(GOAL_X,0,-.25);world.hoop.scale.set(0.79,.50,1);world.hoop.children[0].position.y=.70;
    world.spotRaise.visible=s.discovery===2&&!s.raised;world.spotRaise.position.set(-2.0,visualA+.20,0);
    world.spotMat.visible=s.discovery===3&&s.mat==='none';world.spotMat.position.set(.9,.08,0);
    world.spotLow.visible=s.discovery===5&&s.phase==='ready';world.spotHigh.visible=world.spotLow.visible;
    world.spotLow.position.set(-1.1,height(-1.1,visualA)+.12,.15);world.spotHigh.position.set(-1.9,height(-1.9,visualA)+.12,.15);
    const picking=s.discovery===4&&s.phase==='ready';
    world.matRough.visible=picking||s.mat==='rough';world.matShiny.visible=picking||s.mat==='shiny';
    world.matRough.position.set(picking?-.25:.9,picking?.38:.045,picking?.15:0);world.matRough.rotation.z=picking?.10:0;
    world.matShiny.position.set(picking?.65:.9,picking?.38:.045,picking?.15:0);world.matShiny.rotation.z=picking?-.1:0;
    world.root.updateMatrixWorld(true);
  }
  function paint(){
    const view=lesson.view(),key=JSON.stringify(view);if(key===lastView)return;
    const focused=document.activeElement?.dataset?.choice;lastView=key;callout.textContent=view.caption;callout.classList.add('show');hint.textContent=view.hint;
    const primaryFocused=document.activeElement===primary;
    if(view.disabled&&primaryFocused)pendingPrimary=true;
    function available(el,on){el.disabled=!on;el.inert=!on;el.classList.toggle('not-ready',!on);el.setAttribute('aria-hidden',String(!on));}
    available(primary,!view.disabled);label.textContent=view.label;available(back,view.back);
    available(document.getElementById('btnReset'),view.back||view.discovery>0);
    if(!view.disabled&&pendingPrimary){if(document.activeElement===document.body||document.activeElement===primary)primary.focus({preventScroll:true});pendingPrimary=false;}
    dock.dataset.phase=view.phase;dock.dataset.discovery=String(view.discovery);dock.setAttribute('aria-label',`Discovery ${view.discovery+1} of 6: ${view.title}`);
    document.getElementById('dots').innerHTML=Array.from({length:6},(_,i)=>`<i class="${i<view.discovery?'done':i===view.discovery?'now':''}"></i>`).join('');
    choices.replaceChildren(...view.choices.map(choice=>{const b=document.createElement('button');b.type='button';b.dataset.choice=choice.value;b.textContent=choice.label;b.setAttribute('aria-pressed',String(view.choice===choice.value));return b;}));choices.hidden=!view.choices.length;
    choices.setAttribute('aria-label',view.discovery===4?'Choose a mat':'Choose a start');
    if(focused){const replacement=[...choices.children].find(b=>b.dataset.choice===focused);if(replacement)replacement.focus();else if(!view.disabled)primary.focus();}
    document.body.classList.toggle('nofx',lesson.reduced);fit();
  }
  function act(){
    if(!sheet.hidden)return;const now=performance.now();if(now-lastMain<240)return;
    if(lesson.action()){lastMain=now;syncScene();paint();}
  }
  function choose(value){if(!sheet.hidden)return;if(lesson.choose(value)){syncScene();paint();}}
  function goBack(){if(!sheet.hidden)return;if(lesson.back()){lastMain=performance.now();syncScene();paint();}}
  function reset(){lesson.reset();lastMain=performance.now();syncScene();paint();}
  function showInfo(){sheet.hidden=false;dock.inert=true;document.getElementById('hud').inert=true;document.getElementById('btnTheme').inert=true;document.getElementById('btnCloseSheet').focus();}
  function closeInfo(){sheet.hidden=true;dock.inert=false;document.getElementById('hud').inert=false;document.getElementById('btnTheme').inert=false;info.focus();}
  function tick(now){const dt=Math.min(.1,(now-lastFrame)/1000);lastFrame=now;if(sheet.hidden){lesson.tick(dt);syncScene(dt);paint();}renderer.render(rig.scene,camera);frameId=requestAnimationFrame(tick);}
  primary.addEventListener('click',act);back.addEventListener('click',goBack);choices.addEventListener('click',e=>{const b=e.target.closest('[data-choice]');if(b)choose(b.dataset.choice);});
  document.getElementById('btnReset').addEventListener('click',reset);info.addEventListener('click',showInfo);document.getElementById('btnCloseSheet').addEventListener('click',closeInfo);sheet.addEventListener('click',e=>{if(e.target===sheet)closeInfo();});
  addEventListener('keydown',e=>{
    if(e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();return;}
    if(!sheet.hidden){if(e.key==='Escape'){e.preventDefault();closeInfo();}if(e.key==='Tab'){const a=[...sheet.querySelectorAll('button,a[href]')].filter(n=>n.getClientRects().length),first=a[0],last=a.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
  });
  renderer.domElement.addEventListener('pointerdown',e=>{
    if(e.button!==0||!sheet.hidden||lesson.state.paused)return;
    const s=lesson.state;
    if(s.phase==='ready'&&s.discovery===4){if(rig.hitTest(e,world.matRough))choose('rough');else if(rig.hitTest(e,world.matShiny))choose('shiny');return;}
    if(s.phase==='ready'&&s.discovery===5){if(rig.hitTest(e,world.spotLow.userData.hit))choose('low');else if(rig.hitTest(e,world.spotHigh.userData.hit))choose('high');else if(s.choice&&rig.hitTest(e,world.sledHit))act();return;}
    const target=s.discovery===2&&!s.raised?world.spotRaise.userData.hit:s.discovery===3&&s.phase==='active'?world.spotMat.userData.hit:world.sledHit;
    if((s.phase==='ready'||s.discovery===3&&s.phase==='active')&&rig.hitTest(e,target))act();
  });
  motion.addEventListener('change',()=>{lesson.setReduced(motion.matches||query.get('nofx')==='1');syncScene();paint();});addEventListener('resize',fit);
  new ResizeObserver(queueFit).observe(dock);new ResizeObserver(queueFit).observe(document.getElementById('themeNotice'));
  function bounds(){
    const objects={endStop:world.endStop,sled:world.sled,roughMat:world.matRough,shinyMat:world.matShiny,flowers:world.flowers,ring:world.hoop},result={};
    for(const [name,root]of Object.entries(objects)){if(!root.visible)continue;const points=[];root.traverse(o=>{if(!o.isMesh||!o.visible||o.material?.visible===false)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(rig.project(new Vector3(x,y,z).applyMatrix4(o.matrixWorld)));});if(points.length)result[name]={left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};}return result;
  }
  window.__slope={get step(){return lesson.state.discovery;},get phase(){return lesson.state.phase;},get state(){return lesson.snapshot();},get view(){return lesson.view();},get sceneBounds(){return bounds();},get usableRect(){return {...rect};},nextDisabled:()=>primary.disabled,project:(x,y,z)=>rig.project(new Vector3(x,y,z)),toy:world};
  return {fit,start(){syncScene();paint();fit();frameId=requestAnimationFrame(tick);},stop(){cancelAnimationFrame(frameId);}};
}
