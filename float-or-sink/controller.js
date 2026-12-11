import {FloatLesson,specs,equilibrium,raftCapacity,canCarryBoat,BOAT_MASS,WATER_Y,FLOOR_Y} from './lesson.mjs';
export function createController(rig){
  const {world,camera,renderer,Vector3}=rig,query=new URLSearchParams(location.search),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const requested=Number.parseInt(query.get('beat')||query.get('step')||'0',10);
  const lesson=new FloatLesson({reduced:motion.matches||query.get('nofx')==='1',discovery:Number.isFinite(requested)?Math.max(0,Math.min(5,requested)):0});
  const primary=document.getElementById('btnNext'),label=document.getElementById('nextLabel'),back=document.getElementById('btnBack'),dock=document.getElementById('dock'),choices=document.getElementById('choices'),sheet=document.getElementById('sheet'),info=document.getElementById('btnInfo');
  let pendingPrimary=false,lastView='',lastMain=-Infinity,lastFrame=performance.now(),frameId=0,fitQueued=false;
  let rect={left:16,right:innerWidth-16,top:124,bottom:innerHeight-220};
  const ease=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t;
  function fit(){
    const header=document.getElementById('hud').getBoundingClientRect(),theme=document.getElementById('btnTheme').getBoundingClientRect(),notice=document.getElementById('themeNotice');
    const top=Math.max(header.bottom,theme.bottom,notice.hidden?0:notice.getBoundingClientRect().bottom)+16;
    const sideways=innerHeight<500&&innerWidth>innerHeight,bottom=sideways?innerHeight-20:dock.getBoundingClientRect().top-18,right=sideways?dock.getBoundingClientRect().left-18:innerWidth-16;
    rect={left:16,right,top,bottom};camera.aspect=innerWidth/innerHeight;
    const target=new Vector3(.15,.85,0),direction=new Vector3(.18,.24,1).normalize(),corners=[];
    for(const x of [-1.45,1.75])for(const y of [-.20,2.05])for(const z of [-.9,.9])corners.push(new Vector3(x,y,z));
    let distance=10,box;
    for(let pass=0;pass<12;pass++){
      camera.position.copy(target).addScaledVector(direction,distance);camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
      const p=corners.map(v=>v.clone().project(camera));box={left:Math.min(...p.map(v=>v.x)),right:Math.max(...p.map(v=>v.x)),top:Math.max(...p.map(v=>v.y)),bottom:Math.min(...p.map(v=>v.y))};
      const ratio=Math.max((box.right-box.left)/((right-16)/innerWidth*2),(box.top-box.bottom)/((bottom-top)/innerHeight*2));if(Math.abs(ratio-.98)<.0001)break;distance*=ratio/.98;
    }
    camera.projectionMatrix.elements[8]=-(16+right)/innerWidth+1+(box.left+box.right)/2;
    camera.projectionMatrix.elements[9]=-1+(top+bottom)/innerHeight+(box.top+box.bottom)/2;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();renderer.setSize(innerWidth,innerHeight);fitQueued=false;
  }
  function queueFit(){if(fitQueued)return;fitQueued=true;requestAnimationFrame(fit);}
  function syncScene(){
    const s=lesson.state;world.shelf.visible=s.phase==='ready'&&s.discovery!==3;for(const item of Object.values(world.items))item.visible=false;
    world.splash.visible=false;world.splash.material.opacity=0;world.raftSpot.visible=s.discovery===5;world.raftGlow.visible=false;world.boat.visible=s.boatVisible;
    for(const b of s.items){const item=world.items[b.key];item.visible=true;item.position.set(b.x,b.y,0);item.rotation.set(0,0,0);}
    if(s.discovery===5&&s.boatVisible){
      const t=ease(Math.min(1,s.boatProgress*2)),load=ease(Math.max(0,(s.boatProgress-.5)*2)),carried=canCarryBoat(s.parts);
      let deckY=WATER_Y;
      if(s.parts.length===2){
        const mass=s.parts.reduce((v,k)=>v+specs[k].volume*specs[k].rho,0)+BOAT_MASS*load;
        const top=WATER_Y+specs.plank.h-(mass-specs.cork.volume)/(.85*.5);
        for(const k of s.parts){const b=s.items.find(v=>v.key===k),item=world.items[k];item.position.x=lerp(b.x,-.25,t);item.position.y=lerp(equilibrium(k),k==='plank'?top-.045:top-.09-.11,t);}
        deckY=top;
      }else{
        const k=s.parts[0],b=s.items.find(v=>v.key===k),item=world.items[k],y=lerp(equilibrium(k),FLOOR_Y+specs[k].h/2,load);
        item.position.x=lerp(b.x,-.25,t);item.position.y=y;deckY=y+specs[k].h/2;
      }
      world.boat.position.set(-.25,lerp(1.64,deckY+.0935,load),0);
      world.boat.rotation.z=carried?0:load*.12;
    }
    world.raftSpot.position.set(-.25,WATER_Y+.006,.05);world.root.updateMatrixWorld(true);
  }
  function paint(){
    const view=lesson.view(),key=JSON.stringify(view);if(key===lastView)return;lastView=key;
    const focused=document.activeElement?.dataset?.choice;
    document.getElementById('callout').textContent=view.caption;document.getElementById('callout').classList.add('show');document.getElementById('hint').textContent=view.hint;
    const primaryFocused=document.activeElement===primary;
    if(view.disabled&&primaryFocused)pendingPrimary=true;
    function available(el,on){el.disabled=!on;el.inert=!on;el.classList.toggle('not-ready',!on);el.setAttribute('aria-hidden',String(!on));}
    available(primary,!view.disabled);label.textContent=view.label;available(back,view.back);
    available(document.getElementById('btnReset'),view.back||view.discovery>0);
    if(!view.disabled&&pendingPrimary){if(document.activeElement===document.body||document.activeElement===primary)primary.focus({preventScroll:true});pendingPrimary=false;}dock.dataset.phase=view.phase;dock.dataset.discovery=String(view.discovery);dock.setAttribute('aria-label',`Discovery ${view.discovery+1} of 6: ${view.title}`);
    document.getElementById('dots').innerHTML=Array.from({length:6},(_,i)=>`<i class="${i<view.discovery?'done':i===view.discovery?'now':''}"></i>`).join('');
    choices.replaceChildren(...view.choices.map(c=>{const b=document.createElement('button');b.type='button';b.dataset.choice=c.value;b.textContent=c.label;b.setAttribute('aria-pressed',String(view.choice===c.value));return b;}));choices.hidden=!view.choices.length;
    if(focused){const replacement=[...choices.children].find(b=>b.dataset.choice===focused);if(replacement)replacement.focus();else if(!view.disabled)primary.focus();}
    document.body.classList.toggle('nofx',lesson.reduced);fit();
  }
  function act(){if(!sheet.hidden)return;const now=performance.now();if(now-lastMain<240)return;if(lesson.action()){lastMain=now;syncScene();paint();}}
  function choose(value){if(sheet.hidden&&lesson.choose(value)){syncScene();paint();}}
  function goBack(){if(sheet.hidden&&lesson.back()){lastMain=performance.now();syncScene();paint();}}
  function reset(){if(!sheet.hidden)return;lesson.reset();lastMain=performance.now();syncScene();paint();}
  function showInfo(){sheet.hidden=false;for(const id of ['dock','hud','btnTheme','stage'])document.getElementById(id).inert=true;document.getElementById('btnCloseSheet').focus();}
  function closeInfo(){sheet.hidden=true;for(const id of ['dock','hud','btnTheme','stage'])document.getElementById(id).inert=false;info.focus();}
  function tick(now){const dt=Math.min(.1,(now-lastFrame)/1000);lastFrame=now;if(sheet.hidden){lesson.tick(dt);syncScene();paint();}renderer.render(rig.scene,camera);frameId=requestAnimationFrame(tick);}
  primary.addEventListener('click',act);back.addEventListener('click',goBack);choices.addEventListener('click',e=>{const b=e.target.closest('[data-choice]');if(b)choose(b.dataset.choice);});
  document.getElementById('btnReset').addEventListener('click',reset);info.addEventListener('click',showInfo);document.getElementById('btnCloseSheet').addEventListener('click',closeInfo);sheet.addEventListener('click',e=>{if(e.target===sheet)closeInfo();});
  addEventListener('keydown',e=>{
    if(e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();return;}
    if(!sheet.hidden){if(e.key==='Escape'){e.preventDefault();closeInfo();}if(e.key==='Tab'){const a=[...sheet.querySelectorAll('button,a[href]')].filter(n=>n.getClientRects().length),first=a[0],last=a.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
  });
  renderer.domElement.addEventListener('pointerdown',e=>{
    const s=lesson.state;if(e.button!==0||!sheet.hidden||s.paused||s.phase!=='ready')return;
    const candidates=s.items.filter(b=>s.discovery!==5||!s.tested.includes(b.key)).map(b=>{const p=rig.project(world.items[b.key].position);return {b,d:Math.hypot(e.clientX-p.x,e.clientY-p.y)};}).sort((a,b)=>a.d-b.d);
    const picked=candidates.find(v=>rig.hitTest(e,world.items[v.b.key]))||candidates.find(v=>v.d<=24);if(!picked)return;
    if(s.discovery===5)choose(picked.b.key);act();
  });
  motion.addEventListener('change',()=>{lesson.setReduced(motion.matches||query.get('nofx')==='1');syncScene();paint();});addEventListener('resize',fit);
  new ResizeObserver(queueFit).observe(dock);new ResizeObserver(queueFit).observe(document.getElementById('themeNotice'));
  function bounds(){
    const roots={tank:world.tank,table:world.base,shelf:world.shelf,...world.items,boat:world.boat},result={};
    for(const[name,root]of Object.entries(roots)){if(!root.visible)continue;const points=[];root.traverse(o=>{if(!o.isMesh||!o.visible||o.material?.visible===false)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(rig.project(new Vector3(x,y,z).applyMatrix4(o.matrixWorld)));});if(points.length)result[name]={left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};}return result;
  }
  window.__float={get step(){return lesson.state.discovery;},get phase(){return lesson.state.phase;},get state(){return lesson.snapshot();},get view(){return lesson.view();},get sceneBounds(){return bounds();},get usableRect(){return {...rect};},nextDisabled:()=>primary.disabled,project:(x,y,z)=>rig.project(new Vector3(x,y,z)),toy:world};
  return {fit,start(){syncScene();paint();fit();frameId=requestAnimationFrame(tick);},stop(){cancelAnimationFrame(frameId);}};
}
