(function(){
'use strict';
var $=Kit.$;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var TEST=/[?&]test/.test(location.search);
var NS='http://www.w3.org/2000/svg';
var STEPS=[
 {q:'How do you lift something too heavy?',b:'A ramp spreads the lift over a long slope. The push gets smaller, but the crate travels farther.',ctl:'button',act:'Roll it up',label:'Roll it up'},
 {q:'What if there is no room for a ramp?',b:'A lever with a long arm turns a small push over a long distance into a big lift over a short distance.',ctl:'slider',label:'Push'},
 {q:'What if you can only pull down?',b:'A pulley changes the direction of the pull, so pulling down lifts the crate up.',ctl:'button',act:'Pull the rope',label:'Pull the rope'},
 {q:'Can two machines work together?',b:'The pulley lifts the crate onto the ledge, then the ramp carries it the rest of the way to the truck.',ctl:'button',act:'Use both',label:'Use both'},
 {q:'Can you load the truck with the machine you pick?',b:'',ctl:'none',label:''}
];
var WIN='The crate is on the truck. Ramps, levers and pulleys trade a smaller effort for more distance, or turn a pull into a better direction.';
var N=STEPS.length,DUR=[3.6,0,3,5.6,0],FDUR={ramp:3.6,pulley:3.8,lever:3.1};
var S={step:0,T:-1,v:0,ready:[],rev:false,done:false,clock:0,fa:null,fk:'',msg:'',note:''};
function clamp(v,a,b){return v<a?a:v>b?b:v}
function ease(t){t=clamp(t,0,1);return t*t*(3-2*t)}
function lerp(a,b,t){return a+(b-a)*t}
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
var G=el('g',{});
var truckBody=el('rect',{x:252,y:80,width:48,height:58,rx:3},G),truckBed=el('rect',{x:252,y:70,width:48,height:10,rx:2},G),tw1=el('circle',{cx:268,cy:142,r:11},G),tw2=el('circle',{cx:288,cy:142,r:11},G),tcab=el('rect',{x:252,y:96,width:0,height:0},G);
var ramp=el('path',{'stroke-width':2,'stroke-linejoin':'round'},G);
var fulc=el('path',{d:'M120 150 L130 132 L140 150Z'},G),bar=el('rect',{x:86,y:129,width:154,height:6,rx:3},G);
var post=el('line',{'stroke-width':6,'stroke-linecap':'round'},G),beam=el('line',{'stroke-width':6,'stroke-linecap':'round'},G),wheel=el('circle',{r:10,'stroke-width':4,fill:'none'},G),rope=el('path',{fill:'none','stroke-width':3,'stroke-linecap':'round'},G),hand=el('circle',{r:7},G);
var crate=el('g',{},G),cr=el('rect',{x:-17,y:-14,width:34,height:28,rx:3,'stroke-width':2.5},crate),cl1=el('line',{x1:-17,y1:-14,x2:17,y2:14,'stroke-width':2},crate),cl2=el('line',{x1:17,y1:-14,x2:-17,y2:14,'stroke-width':2},crate);
var cards=[];
['Ramp','Lever','Pulley'].forEach(function(n,i){var cg=el('g',{style:'cursor:pointer'}),r=el('rect',{rx:12,'stroke-width':2.5},cg),t=el('text',{class:'tx','text-anchor':'middle','pointer-events':'none'},cg);cards.push({g:cg,r:r,t:t,i:i,name:n,x:0,y:0,w:0,h:0})});
var FREE=null,GY=0,K=1;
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
 if(S.step===N-1)cand=[s.q,WIN];
 cand.forEach(function(c){callout.textContent=c;h=Math.max(h,Math.ceil(callout.getBoundingClientRect().height))});
 callout.textContent=save;callout.style.minHeight=h+'px';
}
function layout(){
 reserveCallout();FREE=fitFree();
 svg.setAttribute('viewBox','0 0 '+FREE.W+' '+FREE.H);
 sky.setAttribute('width',FREE.W);sky.setAttribute('height',FREE.H);
 GY=FREE.y+FREE.h-38;
 draw();mark();
}
function cols(){
 var dk=Kit.theme.get()==='dark';
 return dk?{a:'#26384f',b:'#3b5575',t:'#4a5563',te:'#6d7a8a',truck:'#c9a227',tb:'#8a6d12',wheel:'#1b1f26',crate:'#c1773a',ce:'#7a4519',metal:'#aab6c4',ramp:'#8a96a6',re:'#c8d2de',hand:'#ffcf9e',rope:'#e9edf2',ink:'#e9f1fc',face:'#16345a',edge:'#7fa6d8',sel:'#ffb454'}
 :{a:'#bfe3ff',b:'#eaf6ff',t:'#7b8794',te:'#4f5a66',truck:'#f2c230',tb:'#b8901a',wheel:'#2b2f36',crate:'#d8873f',ce:'#8a4f1d',metal:'#5c6b7c',ramp:'#aab6c4',re:'#6f7d8d',hand:'#f2b98a',rope:'#3a4350',ink:'#10243f',face:'#f6fbff',edge:'#4f7fb0',sel:'#b4421b'};
}
/* scene model in a 300 x 150 space, ground at y=150 */
var RA=Math.atan2(-80,225),R0=[25,150,250,70];
function slopePos(x0,y0,x1,y1,s){var a=Math.atan2(y1-y0,x1-x0),px=lerp(x0,x1,s),py=lerp(y0,y1,s);return{x:px+Math.sin(a)*14,y:py-Math.cos(a)*14,r:a*180/Math.PI}}
function keys(ks,u){ /* ks: array of [x,y,r], u 0..1 equal share */
 var n=ks.length-1,f=clamp(u,0,1)*n,i=Math.min(n-1,Math.floor(f)),t=f-i;
 return{x:lerp(ks[i][0],ks[i+1][0],t),y:lerp(ks[i][1],ks[i+1][1],t),r:lerp(ks[i][2],ks[i+1][2],t)}
}
function rampCrate(e){ /* e 0..1 along the whole ride */
 var s0=.12,top=slopePos(R0[0],R0[1],R0[2],R0[3],1);
 if(e<.84){return slopePos(R0[0],R0[1],R0[2],R0[3],s0+(1-s0)*ease(e/.84))}
 var t=ease((e-.84)/.16);return{x:lerp(top.x,272,t),y:lerp(top.y,56,t),r:lerp(top.r,0,t)}
}
function pulleyRig(m,wx,wy,px,cx,y){ /* returns rope path and hand */
 var rx=wx+10,lx=wx-10,hy=206-y-12;
 m.post={x1:px,y1:150,x2:px,y2:wy-10};m.beam={x1:px,y1:wy-10,x2:wx,y2:wy-10};m.wheel={cx:wx,cy:wy};
 m.rope='M'+cx+' '+(y-14)+' L'+rx+' '+wy+' A10 10 0 0 0 '+lx+' '+wy+' L'+lx+' '+hy;m.hand={x:lx,y:hy+6};
}
function model(){
 var st=S.step,T=S.T,m={ramp:null,lever:null,post:null,rope:null,hand:null,wheel:null,crate:{x:46,y:125,r:-19.6},cards:false,lab:''};
 var RAMP='M25 150 L250 150 L250 70Z';
 if(st===0){
  m.ramp=RAMP;var e=T<0?0:clamp(T/3.6,0,1);m.crate=rampCrate(e);
  m.lab=T<0?'Crate at the bottom, truck up high':T>=DUR[0]?'Push: small. Distance: long':'Rolling up the ramp';
 }else if(st===1){
  var v=S.v/100,al=-8+v*28,ar=al*Math.PI/180,px=130,py=132;
  m.lever={a:al};
  function rot(dx,dy){return{x:px+dx*Math.cos(ar)-dy*Math.sin(ar),y:py+dx*Math.sin(ar)+dy*Math.cos(ar)}}
  var c=rot(-44,-17);m.crate={x:c.x,y:c.y,r:al};
  var h=rot(110,-8);m.hand={x:h.x,y:h.y};
  var d=110*(Math.sin(ar)-Math.sin(-8*Math.PI/180));
  m.lab=S.v<=0?'Long arm, short arm':'Hand '+Math.round(d)+' cm, load '+Math.round(d*44/110)+' cm';
 }else if(st===2){
  var p=T<0?0:ease(T/3),y=136-70*p;
  m.crate={x:180,y:y,r:0};pulleyRig(m,170,35,215,180,y);
  m.lab=T<0?'A rope over a wheel':T>=DUR[2]?'Pull down, the crate goes up':'Pulling down';
 }else if(st===3){
  m.ramp='M105 150 L105 95 L155 95 L250 70 L250 150Z';
  var t=T<0?0:T;
  if(t<2){var p3=ease(t/2),y3=136-55*p3;m.crate={x:70,y:y3,r:0};pulleyRig(m,60,35,30,70,y3)}
  else{
   var ks=[[70,81,0],[130,81,0],[155,81,0]],sp=slopePos(155,95,250,70,.08),top=slopePos(155,95,250,70,1);
   var ru=clamp((t-2)/3.6,0,1);
   if(ru<.2){m.crate=keys([[70,81,0],[sp.x,sp.y,sp.r]],ease(ru/.2)); }
   else if(ru<.85){var e2=(ru-.2)/.65;m.crate=slopePos(155,95,250,70,.08+.92*ease(e2))}
   else{var e3=ease((ru-.85)/.15);m.crate={x:lerp(top.x,272,e3),y:lerp(top.y,56,e3),r:lerp(top.r,0,e3)}}
  }
  m.lab=T<0?'Hoist first, then the ramp':T>=DUR[3]?'Two machines, one easy job':t<2?'The pulley is lifting':'The ramp carries it up';
 }else{
  m.cards=true;
  var F=S.fa,k=F?F.k:S.fk,t4=F?F.t:99,F0={x:60,y:136,r:0};
  m.crate=F0;
  if(k==='ramp'){m.ramp=RAMP;m.crate=rampCrate(clamp(t4/3.6,0,1))}
  else if(k==='pulley'){
   var cx=225,y=136;
   if(t4<1)m.crate={x:lerp(60,cx,ease(t4)),y:136,r:0};
   else if(t4<3){var pp=ease((t4-1)/2);y=136-80*pp;m.crate={x:cx,y:y,r:0};pulleyRig(m,215,35,185,cx,y)}
   else{var s2=ease((t4-3)/.8);m.crate={x:lerp(cx,272,s2),y:lerp(56,56,s2),r:0};}
   if(t4<1)pulleyRig(m,215,35,185,cx,136);
  }else if(k==='lever'){
   var px2=130,py2=132,al2,u;
   if(t4<.7){al2=-8;u=ease(t4/.7)}
   else if(t4<2.2){al2=-8+28*ease((t4-.7)/1.5);u=1}
   else{al2=20;u=1}
   var a2=al2*Math.PI/180;
   var lc={x:px2+(-44)*Math.cos(a2)-(-17)*Math.sin(a2),y:py2+(-44)*Math.sin(a2)+(-17)*Math.cos(a2)};
   m.lever={a:al2};
   var cp={x:lerp(60,lc.x,u),y:lerp(136,lc.y,u),r:lerp(0,al2,u)};
   if(t4>=2.6){var bk=ease((t4-2.6)/.5);cp={x:lerp(lc.x,60,bk),y:lerp(lc.y,136,bk),r:lerp(al2,0,bk)};if(bk>.99)m.lever=null}
   m.crate=cp;
   if(m.lever){var hh={x:px2+110*Math.cos(a2)+8*Math.sin(a2),y:py2+110*Math.sin(a2)-8*Math.cos(a2)};m.hand={x:hh.x,y:hh.y}}
  }
  if(k==='ramp'||k==='pulley'){ if(t4>=FDUR[k]||S.done)m.crate=(k==='ramp')?{x:272,y:56,r:0}:{x:272,y:56,r:0} }
  m.lab=S.done?'The crate is on the truck':S.msg||'Pick a machine for the crate';
 }
 return m;
}
function draw(){
 if(!FREE)return;
 var c=cols(),m=model();
 st1.style.stopColor=c.a;st2.style.stopColor=c.b;table.setAttribute('fill',c.t);tedge.setAttribute('stroke',c.te);
 A(table,{y:GY,width:FREE.W,height:FREE.H-GY+4});A(tedge,{x1:0,x2:FREE.W,y1:GY,y2:GY});
 var cardH=m.cards?52:0,availH=GY-FREE.y-cardH-6;
 K=Math.max(.3,Math.min(FREE.w/300,availH/150));
 var gx=FREE.x+(FREE.w-300*K)/2,gy=GY-cardH-150*K;
 G.setAttribute('transform','translate('+gx.toFixed(1)+' '+gy.toFixed(1)+') scale('+K.toFixed(3)+')');
 truckBody.setAttribute('fill',c.truck);truckBody.setAttribute('stroke',c.tb);truckBed.setAttribute('fill',c.tb);truckBody.setAttribute('stroke-width',2);
 [tw1,tw2].forEach(function(w){w.setAttribute('fill',c.wheel)});
 if(m.ramp){ramp.style.display='';ramp.setAttribute('d',m.ramp);ramp.setAttribute('fill',c.ramp);ramp.setAttribute('stroke',c.re)}else ramp.style.display='none';
 if(m.lever){fulc.style.display=bar.style.display='';fulc.setAttribute('fill',c.metal);bar.setAttribute('fill',c.metal);bar.setAttribute('transform','rotate('+m.lever.a.toFixed(1)+' 130 132)')}else{fulc.style.display=bar.style.display='none'}
 if(m.post){[post,beam,wheel,rope].forEach(function(e){e.style.display=''});A(post,m.post);A(beam,m.beam);A(wheel,{cx:m.wheel.cx,cy:m.wheel.cy,stroke:c.metal});post.setAttribute('stroke',c.metal);beam.setAttribute('stroke',c.metal);rope.setAttribute('d',m.rope);rope.setAttribute('stroke',c.rope)}
 else[post,beam,wheel,rope].forEach(function(e){e.style.display='none'});
 if(m.hand){hand.style.display='';A(hand,{cx:m.hand.x,cy:m.hand.y});hand.setAttribute('fill',c.hand)}else hand.style.display='none';
 crate.setAttribute('transform','translate('+m.crate.x.toFixed(1)+' '+m.crate.y.toFixed(1)+') rotate('+m.crate.r.toFixed(1)+')');
 cr.setAttribute('fill',c.crate);cr.setAttribute('stroke',c.ce);cl1.setAttribute('stroke',c.ce);cl2.setAttribute('stroke',c.ce);
 var gap=8,cw=Math.min(100,(FREE.w-8-gap*2)/3),tot=cw*3+gap*2,x0=FREE.x+(FREE.w-tot)/2;
 cards.forEach(function(o,i){
  if(!m.cards){o.g.style.display='none';return}
  o.g.style.display='';o.x=x0+i*(cw+gap);o.y=GY-4-44;o.w=cw;o.h=44;
  var used=(S.fa&&S.fa.k.toLowerCase()===o.name.toLowerCase())||(S.done&&S.fk.toLowerCase()===o.name.toLowerCase());
  A(o.r,{x:o.x,y:o.y,width:cw,height:44,fill:S.done&&used?(Kit.theme.get()==='dark'?'#245a3a':'#d6f4de'):c.face,stroke:used?(S.done?'#2f9a4a':c.sel):c.edge,'stroke-width':used&&!S.done?5:2.5});
  A(o.t,{x:o.x+cw/2,y:o.y+27,fill:c.ink,'font-size':15,'font-weight':800});o.t.textContent=o.name;
 });
 S.note=m.lab;label();
 svg.setAttribute('aria-label',m.lab||STEPS[S.step].q);
}
function pickCard(i){
 if(S.step!==4||S.done||S.fa)return;
 var k=['ramp','lever','pulley'][i];
 S.fa={k:k,t:0};S.msg='';S.fk=k;Kit.audio.play('plant',.5);
 if(RM){S.fa.t=FDUR[k];finish()}
 changed();
}
function finish(){
 var F=S.fa;if(!F)return;
 if(F.k==='lever'){S.msg='The lever lifted it only a little';S.fa=null;S.fk='';Kit.audio.play('plant',.2)}
 else{S.fa=null;S.done=true;S.ready[4]=true;Kit.audio.play('win',1);callout.textContent=WIN;sync()}
}
cards.forEach(function(o){o.g.addEventListener('pointerdown',function(e){e.preventDefault();pickCard(o.i)})});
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
function ctlText(){if(S.step===1)ctlLab.textContent='Push: '+Math.round(ctl.value)}
function setCtl(){if(S.step===1){ctl.min=0;ctl.max=100;ctl.step=1;ctl.value=S.v}}
ctl.addEventListener('input',function(){
 var v=Math.round(+ctl.value);ctl.classList.remove('cue');
 if(S.step===1){S.v=v;if(v>=95)S.ready[1]=true;if(v>0)Kit.audio.play('plant',.2)}
 ctlText();changed();
});
function enter(n,instant){
 S.step=n;S.rev=false;S.done=false;S.T=(DUR[n]&&S.ready[n])?DUR[n]:-1;S.msg='';S.note='';S.v=(n===1&&S.ready[1])?100:0;S.fa=null;S.fk='';
 var d=STEPS[n];
 setCtl();actLabel();ctlText();
 btnAct.style.display=d.ctl==='button'?'':'none';
 ctl.style.display=ctlLab.style.display=d.ctl==='slider'?'':'none';
 ctl.setAttribute('aria-label',d.label||'Control');
 ctl.classList.toggle('cue',d.ctl==='slider'&&!RM&&!S.ready[n]);
 btnAct.classList.toggle('cue',d.ctl==='button'&&!RM&&!S.ready[n]);
 var go=function(){
  callout.textContent=(S.ready[n]&&n<N-1)?d.q+' '+d.b:d.q;callout.classList.remove('swap');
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
 if(st===4&&S.fa){S.fa.t+=dt;if(S.fa.t>=FDUR[S.fa.k]+(S.fa.k==='lever'?0:0)){S.fa.t=FDUR[S.fa.k];finish()}markDirty()}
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
