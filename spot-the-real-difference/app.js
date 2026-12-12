(function(){
'use strict';
var $=Kit.$;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var TEST=/[?&]test/.test(location.search);
var NS='http://www.w3.org/2000/svg';
var STEPS=[
 {q:'Two plants, and one is taller. Why?',b:'The pots, the water and the light all differ. Any of them could be the reason, so this test cannot tell which one.',ctl:'button',act:'Look closer',label:'Look closer'},
 {q:'What if only one thing differs?',b:'With the pot and the water matched, only the light is different. Now the taller plant can be explained by the light.',ctl:'button',act:'Make them match',label:'Make them match'},
 {q:'How much does light change the growth?',b:'Everything else stays the same while the light changes. More light grows a taller plant in this test.',ctl:'slider',label:'Light'},
 {q:'Can you make a fair test of water?',b:'',ctl:'none',label:''}
];
var WIN='A fair test changes exactly one thing and names it. Here the pot and the light match, so only the water can explain the difference.';
var N=STEPS.length,DUR=[3.6,4.6,0,0];
var CARDS=['Pot','Light','Water'];
var S={step:0,T:-1,L:1,lmin:1,lmax:1,m:[false,false,false],ready:[],rev:false,done:false,clock:0,note:'',msg:''};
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
var bg=el('rect',{rx:16,fill:'#1d4e5f'});
function plant(){
 var g=el('g',{});
 var o={g:g,sun:el('circle',{},g),rays:[],cloud:el('ellipse',{},g),drops:[],stem:el('line',{'stroke-width':5,'stroke-linecap':'round',stroke:'#3fae5a'},g),leaves:[],pot:el('path',{'stroke-width':2.5,'stroke-linejoin':'round'},g),ring:[]};
 for(var i=0;i<6;i++)o.rays.push(el('line',{'stroke-width':3,'stroke-linecap':'round'},g));
 for(i=0;i<3;i++)o.drops.push(el('circle',{},g));
 for(i=0;i<6;i++)o.leaves.push(el('ellipse',{fill:'#52c46e',stroke:'#1f7a3a','stroke-width':1.5},g));
 for(i=0;i<3;i++)o.ring.push(el('rect',{fill:'none',stroke:'#ffb347','stroke-width':3,rx:8},g));
 return o;
}
var PA=plant(),PB=plant();
var cards=[];for(i=0;i<3;i++){var cg=el('g',{});cards.push({g:cg,r:el('rect',{rx:12,'stroke-width':2.5},cg),t:el('text',{class:'tx','text-anchor':'middle'},cg),x:0,y:0,w:0,h:0})}
var FREE=null,U=1,HIT=[];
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
 draw();mark();
}
/* p: {x, base, h 0..1, pot 0 small|1 big, water 0..1, sun 0..1 (0 shade), ring:[a,b,c] 0..1} */
function drawPlant(o,p,sc,ck){
 var potW=(p.pot>=1?58:42)*sc,potH=(p.pot>=1?40:28)*sc;
 var potW2=(32+36*p.pot)*sc,potH2=(22+24*p.pot)*sc;
 var x=p.x,b=p.base,hgt=(14+86*p.h)*sc;
 A(o.pot,{d:'M'+(x-potW2/2)+' '+(b-potH2)+' L'+(x+potW2/2)+' '+(b-potH2)+' L'+(x+potW2*.38)+' '+b+' L'+(x-potW2*.38)+' '+b+'Z',fill:'#c7633a',stroke:'#7a2f14'});
 A(o.stem,{x1:x,y1:b-potH2,x2:x,y2:b-potH2-hgt});
 var n=2+Math.round(p.h*4);
 o.leaves.forEach(function(l,i){
  if(i>=n){l.style.display='none';return}
  var side=i%2?1:-1,ly=b-potH2-hgt*(.3+.7*(i/6+.1));
  l.style.display='';A(l,{cx:x+side*11*sc,cy:ly,rx:10*sc,ry:5*sc,transform:'rotate('+(side*-22)+' '+(x+side*11*sc)+' '+ly+')'});
 });
 var top=b-potH2-hgt;
 var sy=FREE.y+18*sc+6;
 var sr=9*sc;
 A(o.sun,{cx:x,cy:sy+sr,r:sr,fill:'#ffd23f',opacity:p.sun});o.sun.style.display=p.sun>.02?'':'none';
 o.rays.forEach(function(r,i){if(p.sun<=.02){r.style.display='none';return}var a=i*Math.PI/3+(RM?0:ck*.4),r1=sr*1.35,r2=sr*(1.35+.5*p.sun);r.style.display='';A(r,{x1:x+Math.cos(a)*r1,y1:sy+sr+Math.sin(a)*r1,x2:x+Math.cos(a)*r2,y2:sy+sr+Math.sin(a)*r2,stroke:'#ffd23f',opacity:p.sun})});
 A(o.cloud,{cx:x,cy:sy+sr,rx:sr*1.6,ry:sr*.8,fill:'#8aa0ae',opacity:clamp(1-p.sun*1.5,0,.9)});
 o.drops.forEach(function(d,i){
  if(p.water<=.02){d.style.display='none';return}
  var ph=RM?.5:((ck*.7+i*.33)%1),dy=sy+sr*2+8+ph*(top-sy-sr*2-8);
  d.style.display='';A(d,{cx:x+(i-1)*10*sc,cy:Math.max(sy+sr*2+8,Math.min(dy,b-potH2-10)),r:3.2*sc,fill:'#6ec6ff',opacity:p.water*(1-ph*.5)})});
 o.ring.forEach(function(r,i){
  var v=p.ring?p.ring[i]:0;
  if(v<=0){r.style.display='none';return}
  r.style.display='';
  if(i===0)A(r,{x:x-potW2/2-5,y:b-potH2-5,width:potW2+10,height:potH2+10,opacity:v});
  if(i===1)A(r,{x:x-20*sc,y:b-potH2-hgt*.6-17*sc,width:40*sc,height:34*sc,opacity:v});
  if(i===2)A(r,{x:x-sr*2,y:sy-3,width:sr*4,height:sr*2+6,opacity:v});
 });
}
function plantsAt(){
 var cx=FREE.x+FREE.w/2,gap=Math.min(FREE.w*.27,80);
 var sc=clamp(Math.min(FREE.w/190,(FREE.h-150)/110),.62,1.5);
 return{xa:cx-gap*1.05,xb:cx+gap*1.05,sc:sc,sc2:sc};
}
function growth(st,T){return 0}
function draw(){
 if(!FREE)return;
 var st=S.step,T=S.T,ck=S.clock,lab='';
 HIT=[];A(bg,{x:FREE.x,y:FREE.y,width:FREE.w,height:FREE.h});
 var P=plantsAt(),sc=P.sc,base=FREE.y+FREE.h-(st===3?92:48);
 var a={x:P.xa,base:base,h:1,pot:1,water:1,sun:1,ring:null},b={x:P.xb,base:base,h:.45,pot:0,water:0,sun:0,ring:null};
 cards.forEach(function(c){c.g.style.display='none'});
 if(st===0){
  var rv=T<0?0:T,r=[clamp((rv-.3)/.6,0,1),clamp((rv-1.3)/.6,0,1),clamp((rv-2.3)/.6,0,1)];
  a.ring=r;b.ring=r;
  var nf=r.filter(function(v){return v>=.99}).length;
  lab=T<0?'Differences found: 0 of 3':'Differences found: '+nf+' of 3';
 }else if(st===1){
  var m=T<0?0:ease(T/1.2),g=T<0?0:ease((T-1.2)/3.2);
  b.pot=m;b.water=m;a.h=.3+.7*g;b.h=.3+.3*g;if(T<0){a.h=.45*0+1;b.h=.45}
  if(T<0)lab='Differences left: 3';else if(m<1)lab='Differences left: '+(m<.5?3:2);else lab=g<1?'Differences left: 1':'Only the light differs';
  if(T>=DUR[1])lab='Only the light differs';
 }else if(st===2){
  a.h=.3+.075*5;b.h=.3+.075*S.L;b.pot=1;b.water=1;b.sun=S.L/10;a.sun=.5;
  lab=S.L<5?'Shorter than the other plant':S.L>5?'Taller than the other plant':'Same height as the other plant';
  ctlLab.textContent='Light '+S.L;
 }else{
  var mm=S.m;
  a.h=.8;b.h=.5+(mm[0]?.1:0)+(mm[1]?.1:0)+(mm[2]?.1:0);
  b.pot=mm[0]?1:0;b.sun=mm[1]?1:0;b.water=mm[2]?1:0;
  var nm=mm.map(function(v,i){return v?CARDS[i].toLowerCase():null}).filter(Boolean);
  lab=S.done?'Only water differs':(mm[0]&&mm[1]&&mm[2])?'Nothing differs, nothing to test':nm.length?'Matched: '+nm.join(', '):'Matched: none';
  var cw=Math.min(76,(FREE.w-24)/3),ch=44,y0=FREE.y+FREE.h-48-ch;
  cards.forEach(function(c,i){c.g.style.display='';var x=FREE.x+(FREE.w-(3*cw+16))/2+i*(cw+8);
   var on=mm[i];A(c.r,{x:x,y:y0,width:cw,height:ch,fill:on?'#d8f5e0':'#eaf6fb',stroke:on?'#2f9e6e':'#9fd8e8'});
   A(c.t,{x:x+cw/2,y:y0+ch/2+5,fill:'#10243f','font-size':15,'font-weight':800});c.t.textContent=CARDS[i];
   HIT.push({i:i,n:CARDS[i]+(on?', matched':', not matched'),x:x,y:y0,w:cw,h:ch})});
  a.base=b.base=FREE.y+FREE.h-48-ch-14;
 }
 drawPlant(PA,a,sc,ck);drawPlant(PB,b,sc,ck);
 S.note=lab;label();
 svg.setAttribute('aria-label',lab||STEPS[st].q);
}
function label(){
 var txt=S.note;
 if(txt!==rd.textContent)rd.textContent=txt;
 rd.classList.toggle('on',!!txt);
 rd.style.maxWidth=Math.max(120,FREE.w-16)+'px';
 var rw=rd.offsetWidth,lo=FREE.x+8,rx=clamp(FREE.x+FREE.w/2,lo+rw/2,FREE.x+FREE.w-8-rw/2);
 rd.style.transform='translate('+Math.round(rx)+'px,'+Math.round(FREE.y+FREE.h-6)+'px) translate(-50%,-100%)';
}
function activate(h){
 S.m[h.i]=!S.m[h.i];Kit.audio.play('plant',.35);
 if(S.m[0]&&S.m[1]&&!S.m[2]){S.done=true;S.ready[3]=true;callout.textContent=WIN;Kit.audio.play('win',1)}
 changed();
}
stage.addEventListener('pointerdown',function(e){
 if(S.step!==3||S.done)return;e.preventDefault();
 var x=e.clientX,y=e.clientY;
 for(var k=0;k<HIT.length;k++){var h=HIT[k];if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h){activate(h);return}}
});
/* keyboard: one tab stop, arrows move a ring across the same hit list, Enter or Space acts */
var KF=-1,kring=document.createElementNS(NS,'g'),kst=document.createElement('div');
stage.setAttribute('tabindex','0');stage.setAttribute('role','group');
kst.setAttribute('aria-live','polite');kst.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';stage.appendChild(kst);
['#10243f:7','#ffffff:3.5'].forEach(function(v){var r=document.createElementNS(NS,'rect');var a=v.split(':');r.setAttribute('fill','none');r.setAttribute('stroke',a[0]);r.setAttribute('stroke-width',a[1]);r.setAttribute('rx','8');kring.appendChild(r)});
kring.style.display='none';kring.setAttribute('pointer-events','none');svg.appendChild(kring);
function say(t){kst.textContent='';setTimeout(function(){kst.textContent=t},30)}
function paintFocus(){
 var can=HIT.length>0&&!S.done&&S.step===3;stage.setAttribute('tabindex',can?'0':'-1');
 var on=document.activeElement===stage&&can;
 if(!on){kring.style.display='none';return}
 if(KF<0)KF=0;if(KF>=HIT.length)KF=HIT.length-1;
 var h=HIT[KF];
 for(var k=0;k<kring.childNodes.length;k++){var r=kring.childNodes[k];r.setAttribute('x',h.x-5);r.setAttribute('y',h.y-5);r.setAttribute('width',h.w+10);r.setAttribute('height',h.h+10)}
 kring.style.display='';svg.appendChild(kring);
}
var _draw=draw;draw=function(){_draw();paintFocus()};
stage.addEventListener('focus',function(){KF=0;paintFocus();if(HIT.length&&S.step===3)say('Choice 1 of '+HIT.length+': '+HIT[0].n)});
stage.addEventListener('blur',function(){paintFocus()});
stage.addEventListener('keydown',function(e){
 var k=e.key,L=HIT.length;
 if(k==='ArrowLeft'||k==='ArrowRight'||k==='ArrowUp'||k==='ArrowDown'){
  e.preventDefault();e.stopPropagation();if(!L||S.step!==3||S.done)return;
  KF=(KF+(k==='ArrowLeft'||k==='ArrowUp'?-1:1)+L)%L;paintFocus();say('Choice '+(KF+1)+' of '+L+': '+HIT[KF].n);return}
 if(k==='Enter'||k===' '){
  e.preventDefault();e.stopPropagation();if(!L||S.done||S.step!==3)return;
  activate(HIT[KF]);paintFocus();
  setTimeout(function(){say(HIT[KF]?HIT[KF].n+'. '+(svg.getAttribute('aria-label')||''):(svg.getAttribute('aria-label')||''))},60)}
});
function actLabel(){
 var st=S.step,t=STEPS[st].act||'';
 if(DUR[st]&&S.T>=DUR[st])t='Watch again';
 btnAct.textContent=t;btnAct.setAttribute('aria-label',t||'Action');
}
function enter(n,instant){
 S.step=n;S.rev=false;S.done=false;S.T=(DUR[n]&&S.ready[n])?DUR[n]:-1;S.m=[false,false,false];
 if(n===2){S.L=1;S.lmin=S.lmax=1;ctl.value=1}
 if(n===3)S.ready[3]=false;
 var d=STEPS[n];
 actLabel();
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
ctl.addEventListener('input',function(){
 if(S.step!==2)return;
 S.L=+ctl.value;S.lmin=Math.min(S.lmin,S.L);S.lmax=Math.max(S.lmax,S.L);ctl.classList.remove('cue');
 if(!S.ready[2]&&S.lmax-S.lmin>=5){S.ready[2]=true;Kit.audio.play('hear',.4)}
 changed();
});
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
 if(!RM)markDirty();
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
if(TEST){window.TG={S:S,enter:enter,layout:layout,HIT:function(){return HIT},tick:function(n,dt){for(var i=0;i<n;i++)tick(dt,function(){},function(){return true})}}}
})();
