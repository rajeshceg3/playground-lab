(function(){
'use strict';
var $=Kit.$;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var TEST=/[?&]test/.test(location.search);
var NS='http://www.w3.org/2000/svg';
var STEPS=[
 {q:'Where did the ice cube go?',b:'The cube shrank, turned into a puddle, and then the puddle vanished too. Scientists begin with a question just like this one.',ctl:'button',act:'Wait and watch',label:'Wait and watch'},
 {q:'What is your guess?',b:'A guess is an idea that can be tested. It may turn out right, or it may need a change.',ctl:'none',label:''},
 {q:'How could a test tell the guesses apart?',b:'Under the cover the water stayed. Nobody took it and the plate did not drink it, so those guesses need a change.',ctl:'button',act:'Cover one plate',label:'Cover one plate'},
 {q:'So what really happened to the ice?',b:'The ice melted into water, then the water dried into the air as an invisible gas called water vapor.',ctl:'button',act:'Change my guess',label:'Change my guess'},
 {q:'Can you solve a new mystery?',b:'',ctl:'none',label:''}
];
var GUESS=['Someone took it','The plate drank it','It melted away'];
var FQ=['A puddle on the path was gone by noon. What is your guess?','How could a test tell your guess from the other ideas?'];
var FG=['The sun dried it up','A bird drank it'],FT=['Cover and compare','Look at one once'];
var WIN='Every scientist follows this loop: ask, guess, run a fair test, and change the guess when the test says so. The covered puddle stayed and the open one dried, so the sun dried it up.';
var N=STEPS.length,DUR=[4.4,0,4.4,2.6,0];
var S={step:0,T:-1,guess:-1,ready:[],rev:false,done:false,clock:0,fp:0,fg:-1,msg:'',note:''};
function clamp(v,a,b){return v<a?a:v>b?b:v}
function ease(t){t=clamp(t,0,1);return t*t*(3-2*t)}
var progress=$('progress'),callout=$('callout'),ctl=$('ctl'),ctlLab=$('ctlLab'),btnNext=$('btnNext'),btnBack=$('btnBack'),btnAct=$('btnAct'),actions=$('actions'),finale=$('finale'),labelsEl=$('labels'),stage=$('stage');
for(var i=0;i<N;i++)progress.appendChild(document.createElement('i'));
var rd=document.createElement('div');rd.className='lab';labelsEl.appendChild(rd);
Kit.audio.init();
var dlg=Kit.dialog();
var mark=function(){};
var svg=document.createElementNS(NS,'svg');svg.setAttribute('role','img');stage.appendChild(svg);
function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e}
function A(e,a){for(var k in a)e.setAttribute(k,typeof a[k]==='number'?+a[k].toFixed(2):a[k])}
var defs=el('defs',{});
var grad=el('linearGradient',{id:'skyg',x1:0,y1:0,x2:0,y2:1},defs);
var st1=el('stop',{offset:'0'},grad),st2=el('stop',{offset:'1'},grad);
var sky=el('rect',{x:0,y:0,fill:'url(#skyg)'});
var table=el('rect',{x:0}),tedge=el('line',{'stroke-width':4});
/* a station = plate + cube + puddle + dome + drops + vapor */
function station(){
 var g=el('g',{});
 var o={g:g};
 o.plate=el('ellipse',{'stroke-width':2},g);o.plate2=el('ellipse',{},g);
 o.puddle=el('ellipse',{},g);
 o.cube=el('rect',{'stroke-width':2.5,rx:5},g);o.shine=el('path',{fill:'none','stroke-width':2.5,'stroke-linecap':'round'},g);
 o.dome=el('path',{'stroke-width':3},g);o.drops=[];for(var i=0;i<4;i++)o.drops.push(el('circle',{},g));
 o.vap=[];for(i=0;i<5;i++)o.vap.push(el('path',{fill:'none','stroke-width':3,'stroke-linecap':'round'},g));
 return o;
}
var ST=[station(),station()];
var cards=[];
for(i=0;i<3;i++){var cg=el('g',{style:'cursor:pointer'}),cr=el('rect',{rx:12,'stroke-width':2.5},cg),ct=el('text',{class:'tx','text-anchor':'middle'},cg);cards.push({g:cg,r:cr,t:ct,i:i,x:0,y:0,w:0,h:0})}
var FREE=null,GY=0,U=1;
function fitFree(){
 var W=innerWidth,H=innerHeight,d=$('dock').getBoundingClientRect(),h=$('hud').getBoundingClientRect();
 var side=d.left>W*.25,sm=innerHeight<=450;
 if(side)return{x:(sm?62:8),y:h.bottom+6,w:Math.max(80,d.left-16-(sm?54:0)),h:H-h.bottom-18,side:true,W:W,H:H};
 return{x:8,y:h.bottom+4,w:W-16,h:Math.max(80,d.top-h.bottom-12),side:false,W:W,H:H};
}

function reserveCallout(){
 var save=callout.textContent,h=0;callout.classList.remove('swap');
 var s=STEPS[S.step];callout.style.minHeight='0';
 var cand=[s.q+' '+s.b];
 if(S.step===N-1)cand=[FQ[0],FQ[1],WIN];
 cand.forEach(function(c){callout.textContent=c;h=Math.max(h,Math.ceil(callout.getBoundingClientRect().height))});
 callout.textContent=save;callout.style.minHeight=h+'px';
}
function layout(){
 reserveCallout();FREE=fitFree();
 svg.setAttribute('viewBox','0 0 '+FREE.W+' '+FREE.H);
 sky.setAttribute('width',FREE.W);sky.setAttribute('height',FREE.H);
 GY=FREE.y+FREE.h-38;
 U=clamp(Math.min(FREE.w/250,(GY-FREE.y)/150),.65,2.2);
 
 draw();mark();
}
function cols(){
 var dk=Kit.theme.get()==='dark';
 return dk?{a:'#2a3a52',b:'#3a4e6a',t:'#1d5753',te:'#2f8f8a',plate:'#cfd8e2',pe:'#7d8a99',cube:'#a9defa',ce:'#e8f8ff',water:'#58a8e0',dome:'#e8f6ff',ink:'#e9f1fc',face:'#16345a',edge:'#7fa6d8',sel:'#ffb454'}
 :{a:'#f6c9cc',b:'#fde9e9',t:'#2f8f8a',te:'#1f6f6a',plate:'#ffffff',pe:'#9aa8b8',cube:'#bfe9ff',ce:'#4a9ccc',water:'#5eb0e8',dome:'#9ad0ee',ink:'#10243f',face:'#f6fbff',edge:'#4f7fb0',sel:'#b4421b'};
}
function setTable(y){A(table,{y:y,width:FREE.W,height:FREE.H-y+4});A(tedge,{x1:0,x2:FREE.W,y1:y,y2:y})}
function drawStation(o,cx,base,sc,p,c){
 /* p: {cube:0..1, puddle:0..1, dome:-1 none|0..1 dropping, drops:0..1, vap:0..1, t:clock} */
 var rx=50*sc,ry=14*sc;
 o.g.style.display='';
 o.plate.style.display=o.plate2.style.display=p.np?'none':'';
 A(o.plate,{cx:cx,cy:base,rx:rx,ry:ry,fill:c.plate,stroke:c.pe});A(o.plate2,{cx:cx,cy:base,rx:rx*.68,ry:ry*.62,fill:'none',stroke:c.pe,'stroke-width':1.5});
 o.plate2.setAttribute('opacity',.7);
 A(o.puddle,{cx:cx,cy:base,rx:Math.max(.01,rx*.62*p.puddle),ry:Math.max(.01,ry*.5*p.puddle),fill:c.water,opacity:.85});
 var side=36*sc*p.cube;
 if(p.cube>.02){o.cube.style.display='';o.shine.style.display='';A(o.cube,{x:cx-side/2,y:base-side*.95+ry*.2,width:side,height:side,fill:c.cube,stroke:c.ce,opacity:.92});A(o.shine,{d:'M'+(cx-side*.3)+' '+(base-side*.7)+' L'+(cx-side*.3)+' '+(base-side*.3),stroke:'#fff'})}
 else{o.cube.style.display='none';o.shine.style.display='none'}
 if(p.dome>=0){
  var dy=-(1-p.dome)*50*sc,hh=46*sc;
  o.dome.style.display='';A(o.dome,{d:'M'+(cx-rx*.88)+' '+(base+ry*.2+dy)+' Q'+(cx-rx*.88)+' '+(base-hh*1.7+dy)+' '+cx+' '+(base-hh*1.7+dy)+' Q'+(cx+rx*.88)+' '+(base-hh*1.7+dy)+' '+(cx+rx*.88)+' '+(base+ry*.2+dy)+'Z',fill:c.dome,'fill-opacity':.28,stroke:c.dome});
  o.drops.forEach(function(d,i){
   if(p.drops<=0){d.style.display='none';return}
   d.style.display='';A(d,{cx:cx+(i-1.5)*rx*.3,cy:base-hh*(1.05+(i%2)*.25)+dy,r:Math.max(3,3.4*sc)*p.drops,fill:c.dome})});
 }else{o.dome.style.display='none';o.drops.forEach(function(d){d.style.display='none'})}
 o.vap.forEach(function(v,i){
  if(p.vap<=0){v.style.display='none';return}
  var ph=RM?(i*.2):((p.t*.5+i*.2)%1),x=cx+(i-2)*rx*.34,y=base-ph*70*sc-12*sc,al=Math.sin(ph*Math.PI)*p.vap;
  v.style.display='';A(v,{d:'M'+x+' '+y+' q'+(5*sc)+' '+(-6*sc)+' 0 '+(-12*sc)+' t0 '+(-12*sc),stroke:c.ce,opacity:.15+.7*al})});
}
function hideSt(o){o.g.style.display='none'}
function cardRows(n,items,sel,done){
 var ch=44,gp=8,w=Math.min(300,FREE.w-8),x=FREE.x+(FREE.w-w)/2,tot=n*ch+(n-1)*gp,y0=GY-4-tot;
 return {w:w,x:x,y0:y0,ch:ch,gp:gp,tot:tot};
}
function draw(){
 if(!FREE)return;
 var st=S.step,c=cols(),T=S.T;
 st1.style.stopColor=c.a;st2.style.stopColor=c.b;table.setAttribute('fill',c.t);tedge.setAttribute('stroke',c.te);
 hideSt(ST[0]);hideSt(ST[1]);setTable(GY);
 var nc=0,items=[],lab='',cy=0;
 if(st===0||st===2||st===3){
  var cty=GY-(GY-FREE.y)*.34;setTable(cty);var base=cty+12*U,cx=FREE.x+FREE.w/2;
  var cube,pud;
  function life(t){var cb=t<0?1:1-ease(t/2.2),pd=t<0?0:t<.4?0:t<2.6?ease((t-.4)/1.8):1-ease((t-2.6)/1.6);return[cb,pd]}
  if(st===0){var L=life(T);drawStation(ST[0],cx,base,Math.min(U*1.5,(FREE.w-12)/110),{cube:L[0],puddle:L[1],dome:-1,drops:0,vap:0,t:S.clock},c);
   lab=T<0?'1 plate, 1 ice cube':T>=DUR[0]?'The plate is empty':'The cube is shrinking'}
  else if(st===2){
   var sc2=Math.min(U*1.1,(FREE.w-12)/215),dx=sc2*50*1.12;
   var L2=life(T),dt=T<0?-1:clamp(T/.5,0,1),pb=T<0?0:ease((T-.4)/1.8);
   drawStation(ST[0],cx-dx,base,sc2,{cube:L2[0],puddle:L2[1],dome:-1,drops:0,vap:0,t:S.clock},c);
   drawStation(ST[1],cx+dx,base,sc2,{cube:L2[0],puddle:T<0?0:Math.min(1,pb),dome:dt,drops:T<1.8?0:clamp((T-1.8)/.8,0,1),vap:0,t:S.clock},c);
   lab=T<0?'Open plate and covered plate':T>=DUR[2]?'Open plate dry, covered plate still wet':'Both cubes are melting';
  }else{
   var f=T<0?0:ease(T/2.2);
   drawStation(ST[0],cx,base,Math.min(U*1.5,(FREE.w-12)/110),{cube:0,puddle:1-f,dome:-1,drops:0,vap:T<0?0:Math.min(1,T/.8),t:S.clock},c);
   lab=T<0?'A puddle on an open plate':T>=DUR[3]?'The water went up into the air':'The puddle is drying';
  }
 }
 /* cards */
 var cardItems=[],cardSel=-1;
 if(st===1){cardItems=GUESS;cardSel=S.guess;lab=S.guess>=0?'My guess: '+GUESS[S.guess]:''}
 else if(st===4){
  if(S.fp===0){cardItems=FG;cardSel=S.fg}else if(S.fp===1)cardItems=FT;
  var done=S.done,bs=GY-14*U-0,sc3=U*.8,cx3=FREE.x+FREE.w/2,dx3=Math.min(FREE.w*.24,60*sc3*1.05),rowsH=cardItems.length?cardItems.length*44+(cardItems.length-1)*8+8:0,sceneBase=Math.min(GY-14*U,GY-4-rowsH-(S.fp>=0&&cardItems.length?10:0));
  sceneBase=cardItems.length?GY-4-rowsH-8:GY-14*U;
  var op=S.fp===2?1:0;
  /* two puddles: left open, right covered (bowl) */
  var pu0=op?0:1,pu1=1;
  var sc4=Math.min(U*1.1,Math.max(.5,(sceneBase-FREE.y-10)/70));
  drawStation(ST[0],cx3-dx3,sceneBase,sc4,{np:1,cube:0,puddle:pu0,dome:-1,drops:0,vap:op?0:0,t:S.clock},c);
  drawStation(ST[1],cx3+dx3,sceneBase,sc4,{np:1,cube:0,puddle:pu1,dome:S.fp===2?1:-1,drops:S.fp===2?1:0,vap:0,t:S.clock},c);
  lab=S.done?'Covered stayed, open dried':S.msg||(S.fp===0?'A puddle on the path':'Two puddles to compare');
 }
 var ro=cardRows(cardItems.length,cardItems);
 cards.forEach(function(o,i){
  if(i>=cardItems.length){o.g.style.display='none';return}
  o.g.style.display='';o.x=ro.x;o.w=ro.w;o.h=ro.ch;o.y=ro.y0+i*(ro.ch+ro.gp);
  var sel=cardSel===i;
  A(o.r,{x:o.x,y:o.y,width:o.w,height:o.h,fill:c.face,stroke:sel?c.sel:c.edge,'stroke-width':sel?5:2.5});
  A(o.t,{x:o.x+o.w/2,y:o.y+o.h/2+5,fill:c.ink,'font-size':16,'font-weight':800});o.t.textContent=cardItems[i];
 });
 S.note=lab;label();
 svg.setAttribute('aria-label',lab||STEPS[st].q);
}
function pickCard(i){
 var st=S.step;
 if(st===1){S.guess=i;S.ready[1]=true;Kit.audio.play('plant',.4);changed();return}
 if(st===4&&!S.done){
  if(S.fp===0){S.fg=i;S.fp=1;S.msg='';callout.textContent=FQ[1];Kit.audio.play('plant',.4);changed();return}
  if(S.fp===1){
   if(i===0){S.fp=2;S.done=true;S.ready[4]=true;S.msg='';Kit.audio.play('win',1);callout.textContent=WIN;sync();changed();return}
   S.msg='A test needs two to compare';Kit.audio.play('plant',.2);changed();
  }
 }
}
cards.forEach(function(o){o.g.addEventListener('pointerdown',function(e){e.preventDefault();pickCard(o.i)});o.t.setAttribute('pointer-events','none')});
function label(){
 var txt=S.step===4&&S.try&&!S.done?S.try:S.note;
 if(txt!==rd.textContent)rd.textContent=txt;
 rd.classList.toggle('on',!!txt);
 rd.style.maxWidth=Math.max(120,FREE.x+FREE.w-16)+'px';
 var rw=rd.offsetWidth,lo=8,rx=Math.min(clamp(FREE.x+FREE.w/2,lo+rw/2,FREE.x+FREE.w-8-rw/2),FREE.x+FREE.w-8-rw/2);
 rd.style.transform='translate('+Math.round(rx)+'px,'+Math.round(FREE.y+FREE.h-4)+'px) translate(-50%,-100%)';
}


function actLabel(){
 var st=S.step,t=STEPS[st].act||'';
 if(DUR[st]&&S.T>=DUR[st])t='Watch again';
 btnAct.textContent=t;btnAct.setAttribute('aria-label',t||'Action');
}
function enter(n,instant){
 S.step=n;S.rev=false;S.done=false;S.T=(DUR[n]&&S.ready[n])?DUR[n]:-1;S.msg='';S.note='';
 if(n===4){S.fp=0;S.fg=-1}
 var d=STEPS[n];
 actLabel();
 btnAct.style.display=d.ctl==='button'?'':'none';
 ctl.style.display=ctlLab.style.display=d.ctl==='slider'?'':'none';
 ctl.setAttribute('aria-label',d.label||'Control');
 ctl.classList.toggle('cue',d.ctl==='slider'&&!RM&&!S.ready[n]);
 btnAct.classList.toggle('cue',d.ctl==='button'&&!RM&&!S.ready[n]);
 var go=function(){
  callout.textContent=n===N-1?FQ[0]:(S.ready[n]&&n<N-1)?d.q+' '+d.b:d.q;callout.classList.remove('swap');
  var kids=progress.children;for(var i=0;i<kids.length;i++)kids[i].className=i<n?'past':i===n?'on':'';
  progress.setAttribute('aria-label','Step '+(n+1)+' of '+N);
 };
 if(instant||RM)go();else{callout.classList.add('swap');setTimeout(go,180)}
 layout();sync();mark();
}
function sync(){
 var n=S.step,ready=!!S.ready[n],fin=n===N-1&&S.done;
 if(ready&&!S.rev&&!fin&&n<N-1){S.rev=true;callout.textContent=STEPS[n].q+' '+STEPS[n].b}
 btnBack.classList.toggle('gone',n===0||fin);
 var nv=ready&&n<N-1;
 btnNext.classList.toggle('gone',!nv);
 actions.classList.toggle('gone',fin);finale.classList.toggle('gone',!fin);
 if(nv&&!btnNext.dataset.lit){btnNext.dataset.lit='1';if(!RM){btnNext.classList.remove('pulse');void btnNext.offsetWidth;btnNext.classList.add('pulse')}}
 if(!nv)delete btnNext.dataset.lit;
}
function goNext(){if(!S.ready[S.step]||S.step>=N-1)return;enter(S.step+1)}
function goBack(){if(S.step<=0)return;S.done=false;enter(S.step-1)}
var nextBtn=btnNext;nextBtn.addEventListener('click',goNext);
btnBack.addEventListener('click',goBack);
$('btnAgain').addEventListener('click',function(){S.ready=[];enter(0)});
document.addEventListener('keydown',function(e){
 if(dlg.isOpen())return;
 if(document.activeElement===ctl)return;
 if(e.key==='ArrowRight'){e.preventDefault();goNext()}
 else if(e.key==='ArrowLeft'){e.preventDefault();goBack()}
});
['change','pointerup','touchend'].forEach(function(n){ctl.addEventListener(n,function(){if(n!=='change'||!ctl.matches(':focus-visible'))ctl.blur()})});
function changed(){draw();sync();mark()}
btnAct.addEventListener('click',function(){
 var st=S.step;btnAct.classList.remove('cue');
 if(DUR[st]){
  if(S.T>=0&&S.T<DUR[st]&&!RM)return;
  S.T=RM?DUR[st]:0;Kit.audio.play('plant',.6);
  if(RM){S.ready[st]=true}
  actLabel();changed();
 }
});
function tick(dt,markDirty,take){
 S.clock+=dt;var st=S.step;
 if(DUR[st]&&S.T>=0&&S.T<DUR[st]){
  S.T+=dt;if(S.T>=DUR[st]){S.T=DUR[st];S.ready[st]=true;Kit.audio.play('hear',.4);actLabel()}
  markDirty();
 }
 if(st===3&&S.T>=DUR[3]&&!RM)markDirty();
 sync();
 if(take())draw();
}
Kit.theme.init(function(){mark()});
var loop=Kit.loop(tick);
mark=loop.mark;
layout();
enter(0,true);
addEventListener('resize',function(){layout();mark()});
if(window.visualViewport)visualViewport.addEventListener('resize',function(){layout();mark()});
if(!/[?&]noloop/.test(location.search))loop.start();
if(TEST){window.TG={S:S,enter:enter,layout:layout,pick:pickCard,cards:cards,tick:function(n,dt){for(var i=0;i<n;i++)tick(dt,function(){},function(){return true})}}}
})();
