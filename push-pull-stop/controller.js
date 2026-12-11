import {PushLesson} from './lesson.mjs';

export function createController(rig){
  const {world,camera,renderer,Vector3}=rig;
  const query=new URLSearchParams(location.search);
  const requested=Number.parseInt(query.get('beat')||query.get('step')||'0',10);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const lesson=new PushLesson({reduced:motion.matches||query.get('nofx')==='1',discovery:Number.isFinite(requested)?Math.max(0,Math.min(5,requested)):0});
  const primary=document.getElementById('btnNext'),label=document.getElementById('nextLabel'),back=document.getElementById('btnBack');
  const callout=document.getElementById('callout'),hint=document.getElementById('hint'),dock=document.getElementById('dock');
  const sheet=document.getElementById('sheet'),info=document.getElementById('btnInfo');
  let lastView='',lastStructural=-Infinity,lastFrame=performance.now(),fitQueued=false,frameId=0;
  let rect={left:16,right:innerWidth-16,top:120,bottom:innerHeight-200};
  function fit(){
    const header=document.getElementById('hud').getBoundingClientRect();
    const theme=document.getElementById('btnTheme').getBoundingClientRect();
    const notice=document.getElementById('themeNotice');
    const noticeBottom=notice.hidden?0:notice.getBoundingClientRect().bottom;
    const top=Math.max(header.bottom,theme.bottom,noticeBottom)+16;
    const sideways=innerHeight<500&&innerWidth>innerHeight;
    const bottom=sideways?innerHeight-20:dock.getBoundingClientRect().top-18;
    const right=sideways?dock.getBoundingClientRect().left-16:innerWidth-16;
    rect={left:16,right,top,bottom};
    const range=[[-1.95,.45],[-.4,2.6],[-2.1,2.5],[-.9,2.1],[-.9,2.2],[-1.45,2.7]][lesson.state.discovery];
    const scale=Math.max(8,Math.min((right-16)/(range[1]-range[0]),Math.max(32,bottom-top)/1.9));
    const distance=innerHeight/(2*Math.tan(19*Math.PI/180)*scale);
    const cy=.55+((top+bottom)/2-innerHeight/2)/scale;
    camera.aspect=innerWidth/innerHeight;
    const cx=(range[0]+range[1])/2+(innerWidth/2-(16+right)/2)/scale;
    camera.position.set(cx,cy,distance);camera.lookAt(new Vector3(cx,cy,0));camera.updateProjectionMatrix();camera.updateMatrixWorld();
    renderer.setSize(innerWidth,innerHeight);fitQueued=false;
  }
  function queueFit(){if(fitQueued)return;fitQueued=true;requestAnimationFrame(fit);}
  function syncScene(){
    const s=lesson.state;
    world.ball.position.set(s.x,.48,0);world.ballHit.position.copy(world.ball.position);world.ballShadow.position.set(s.x,.06,0);
    world.ballStripe.rotation.x=-s.x/.42;
    world.cart.visible=s.discovery===2;world.ropeHit.visible=world.cart.visible;
    world.cart.position.set(s.cartX,0,.2);world.cart.rotation.z=s.cartTilt;
    world.ropeHit.position.set(s.cartX-.7,.44,.2);
    world.tower.visible=s.discovery===3;world.tower.position.set(1.5,0,0);world.tower.rotation.z=s.towerTilt;
    world.flag.visible=s.discovery===4;world.flag.position.set(1.5,0,0);
    world.goal.visible=s.discovery===5;world.goal.scale.setScalar(1);world.goal.position.set(1.35,0,0);
    world.goal.children[1].position.set(0,.7,.01);
    world.state.x=s.x;world.state.v=s.v;world.state.cartX=s.cartX;
    world.root.updateMatrixWorld(true);
  }
  function paint(){
    const view=lesson.view(),key=JSON.stringify(view);
    if(key===lastView)return;
    lastView=key;callout.textContent=view.caption;callout.classList.add('show');hint.textContent=view.hint;
    primary.disabled=view.disabled;label.textContent=view.label;back.disabled=!view.back;
    for(const button of document.querySelectorAll('button')){
      const unavailable=button.disabled;
      button.classList.toggle('not-ready',unavailable);button.inert=unavailable;
      if(unavailable)button.setAttribute('aria-hidden','true');else button.removeAttribute('aria-hidden');
    }
    dock.dataset.phase=view.phase;dock.dataset.discovery=String(view.discovery);dock.setAttribute('aria-label',`Discovery ${view.discovery+1} of 6: ${view.title}`);
    document.getElementById('dots').innerHTML=Array.from({length:6},(_,i)=>`<i class="${i<view.discovery?'done':i===view.discovery?'now':''}"></i>`).join('');
    document.body.classList.toggle('nofx',lesson.reduced);fit();
  }
  function act(){
    if(!sheet.hidden)return;
    const phase=lesson.state.phase;
    const structural=phase==='result-ready'||phase==='observation';
    const now=performance.now();
    if(structural&&now-lastStructural<300)return;
    if(lesson.action()){if(structural)lastStructural=now;syncScene();paint();}
  }
  function goBack(){if(!sheet.hidden)return;if(lesson.back()){lastStructural=performance.now();syncScene();paint();}}
  function reset(){lesson.reset();lastStructural=performance.now();syncScene();paint();}
  function showInfo(){sheet.hidden=false;dock.inert=true;document.getElementById('hud').inert=true;document.getElementById('btnTheme').inert=true;document.getElementById('btnCloseSheet').focus();}
  function closeInfo(){sheet.hidden=true;dock.inert=false;document.getElementById('hud').inert=false;document.getElementById('btnTheme').inert=false;info.focus();}
  function tick(now){
    const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now;
    if(sheet.hidden){lesson.tick(dt);syncScene();paint();}
    renderer.render(rig.scene,camera);frameId=requestAnimationFrame(tick);
  }
  primary.addEventListener('click',act);back.addEventListener('click',goBack);
  document.getElementById('btnReset').addEventListener('click',reset);
  info.addEventListener('click',showInfo);document.getElementById('btnCloseSheet').addEventListener('click',closeInfo);
  sheet.addEventListener('click',e=>{if(e.target===sheet)closeInfo();});
  addEventListener('keydown',e=>{
    if(e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();return;}
    if(!sheet.hidden){if(e.key==='Escape'){e.preventDefault();closeInfo();}if(e.key==='Tab'){const a=[...sheet.querySelectorAll('button,a[href]')].filter(n=>n.getClientRects().length);const first=a[0],last=a.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
  });
  renderer.domElement.addEventListener('pointerdown',e=>{
    if(e.button!==0||!sheet.hidden)return;
    const s=lesson.state;if(s.phase!=='ready'&&s.phase!=='active')return;
    const target=s.discovery===2?world.ropeHit:world.ballHit;
    if(rig.hitTest(e,target))act();
  });
  motion.addEventListener('change',()=>{lesson.setReduced(motion.matches||query.get('nofx')==='1');syncScene();paint();});
  addEventListener('resize',fit);
  new ResizeObserver(queueFit).observe(dock);new ResizeObserver(queueFit).observe(document.getElementById('themeNotice'));
  function bounds(){
    const objects={ball:world.ball,cart:world.cart,tower:world.tower,flag:world.flag,goal:world.goal};const result={};
    for(const [name,root]of Object.entries(objects)){if(!root.visible)continue;const points=[];root.traverse(o=>{if(!o.isMesh||!o.visible||o.material?.visible===false)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(rig.project(new Vector3(x,y,z).applyMatrix4(o.matrixWorld)));});if(points.length)result[name]={left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};}
    return result;
  }
  window.__push={get step(){return lesson.state.discovery;},get phase(){return lesson.state.phase;},get state(){return lesson.snapshot();},get view(){return lesson.view();},get sceneBounds(){return bounds();},get usableRect(){return {...rect};},get ringCenter(){return rig.project(new Vector3(1.35,.7,0));},nextDisabled:()=>primary.disabled,project:(x,y,z)=>rig.project(new Vector3(x,y,z)),toy:world};
  return {fit,start(){syncScene();paint();fit();frameId=requestAnimationFrame(tick);},stop(){cancelAnimationFrame(frameId);}};
}
