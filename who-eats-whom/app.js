(function(){
var NS='http://www.w3.org/2000/svg';
var svg=document.getElementById('stage');
function el(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e}
var KIND=['sun','grass','hopper','frog','heron'],NAME=['Sun','Grass','Grasshopper','Frog','Heron'];
function draw(kind,g,o){o=o||{};
 if(kind==='sun'){el('circle',{r:26,fill:'var(--sun)',opacity:.2},g);el('circle',{r:15,fill:'var(--sun)'},g);for(var i=0;i<8;i++){var a=i*Math.PI/4;el('line',{x1:Math.cos(a)*19,y1:Math.sin(a)*19,x2:Math.cos(a)*25,y2:Math.sin(a)*25,stroke:'var(--sun)','stroke-width':3,'stroke-linecap':'round'},g)}}
 if(kind==='grass'){el('ellipse',{cx:0,cy:14,rx:30,ry:5,fill:'var(--soil2)'},g);[-16,-8,0,8,16].forEach(function(x,i){el('path',{d:'M'+x+' 14 Q'+(x+(i%2?-5:5))+' '+(-4-i%3*4)+' '+(x+(i%2?-8:8))+' '+(-14-i%3*3),stroke:'var(--leaf)','stroke-width':5,'stroke-linecap':'round',fill:'none'},g)})}
 if(kind==='hopper'){el('path',{d:'M-8 6 L-20 -8 L-26 14',stroke:'#3f8f55','stroke-width':4,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'},g);el('ellipse',{cx:0,cy:2,rx:22,ry:9,fill:'#6fbf6a'},g);el('circle',{cx:22,cy:-3,r:8,fill:'#6fbf6a'},g);el('circle',{cx:25,cy:-5,r:2.4,fill:'#2b2622'},g);el('path',{d:'M24 -10 Q30 -22 38 -20',stroke:'#3f8f55','stroke-width':2.5,fill:'none','stroke-linecap':'round'},g)}
 if(kind==='frog'){el('ellipse',{cx:0,cy:6,rx:26,ry:15,fill:'#4fa36f'},g);el('circle',{cx:-11,cy:-8,r:8,fill:'#4fa36f'},g);el('circle',{cx:11,cy:-8,r:8,fill:'#4fa36f'},g);el('circle',{cx:-11,cy:-9,r:3.2,fill:'#fff'},g);el('circle',{cx:11,cy:-9,r:3.2,fill:'#fff'},g);el('circle',{cx:-11,cy:-9,r:1.6,fill:'#2b2622'},g);el('circle',{cx:11,cy:-9,r:1.6,fill:'#2b2622'},g);el('path',{d:'M-12 10 Q0 18 12 10',stroke:'#2d6a47','stroke-width':2.5,fill:'none','stroke-linecap':'round'},g)}
 if(kind==='heron'){el('path',{d:'M-4 10 L-4 28 M6 10 L6 28',stroke:'#c98d3f','stroke-width':3.5,'stroke-linecap':'round'},g);el('ellipse',{cx:0,cy:2,rx:20,ry:11,fill:'#9aa3ad'},g);el('path',{d:'M12 -2 Q26 -4 24 -20 Q23 -26 28 -28',stroke:'#9aa3ad','stroke-width':6,fill:'none','stroke-linecap':'round'},g);el('circle',{cx:28,cy:-28,r:6,fill:'#b6bec7'},g);el('path',{d:'M32 -29 L46 -26 L33 -24 Z',fill:'#e0a03a'},g);el('circle',{cx:29,cy:-29,r:1.6,fill:'#2b2622'},g);el('path',{d:'M-20 0 Q-30 4 -26 12 Q-14 6 -6 6 Z',fill:'#7f8892'},g)}
}
var S=[
 {a:'Every food chain starts with the sun.',b:'Sunlight helps grass grow. The arrow points to what gets the energy.'},
 {a:'Who eats the grass?',b:'Pick the one that eats it.',pick:{o:[1,2,4],ans:2,done:'A grasshopper eats grass. The arrow points to the grasshopper.'}},
 {a:'Who eats the grasshopper?',b:'Pick the one that eats it.',pick:{o:[4,3,1],ans:3,done:'A frog eats grasshoppers. The arrow points to the frog.'}},
 {a:'Who eats the frog?',b:'Pick the one that eats it.',pick:{o:[2,4,3],ans:4,done:'A heron eats frogs. The arrow points to the heron.'}},
 {a:'That is the whole chain.',b:'Sun, grass, grasshopper, frog, heron. Real chains have many more links.'},
 {a:'What if the frogs disappear?',b:'Tap to take the frog away and watch.',brk:1},
 {a:'Say it in your own words.',b:'What happens to the other links when one link is gone?',teach:1}
];
var step=0,ans=[],wrong=-1,broke=false,shown=false;
var L={};
function slotsOf(){if(step>=4)return 5;if(step===0)return 2;var p=S[step].pick;return ans[step]?step+2:step+1}
var geo={vh:400};
function layout(){
 var r=svg.getBoundingClientRect();if(!r.width||!r.height)return;
 var vh=300*r.height/r.width,vw=300;if(vh<300){vh=300;vw=300*r.width/r.height}
 var x0=(300-vw)/2;svg.setAttribute('viewBox',x0+' 0 '+vw+' '+vh);geo={vh:vh,x0:x0,vw:vw};
 drawStage()
}
function drawStage(){
 svg.textContent='';var vh=geo.vh,x0=geo.x0,vw=geo.vw;
 var h=el('path',{d:'M'+(x0-4)+' '+vh+' L'+(x0-4)+' '+(vh-30)+' Q'+(x0+vw*.3)+' '+(vh-56)+' '+(x0+vw*.6)+' '+(vh-30)+' T'+(x0+vw+4)+' '+(vh-34)+' L'+(x0+vw+4)+' '+vh+' Z',fill:'var(--hill)'});
 var n=slotsOf(),m=36,gapY=(vh-2*m-30)/4,k=Math.max(.8,Math.min(1.4,gapY/66)),pos=[];
 for(var i=0;i<5;i++)pos.push(m+i*gapY+14);
 var cx=150;
 var gone=broke&&step>=5;
 for(i=0;i<n;i++){
  var g=el('g',{transform:'translate('+cx+' '+pos[i]+') scale('+k+')'});
  if(gone&&i===1)g.setAttribute('transform','translate('+cx+' '+pos[i]+') scale('+k*.6+')');
  if(gone&&i===3){el('ellipse',{cx:0,cy:6,rx:26,ry:15,fill:'none',stroke:'var(--warn)','stroke-width':3,'stroke-dasharray':'6 5'},g);el('path',{d:'M-14 -8 L14 20 M14 -8 L-14 20',stroke:'var(--warn)','stroke-width':4,'stroke-linecap':'round'},g);continue}
  draw(KIND[i],g);
  if(gone&&i===4)g.setAttribute('opacity',.35);
  if(gone&&i===2){[[-70,0],[70,-15],[70,16]].forEach(function(d){var g2=el('g',{transform:'translate('+(cx+d[0]*k)+' '+(pos[2]+d[1]*k)+') scale('+k*.7+')'});draw('hopper',g2)})}
  if(i>0){var y1=pos[i-1]+22*k+6,y2=pos[i]-22*k-2;
   if(i===4)y2=pos[i]-34*k;
   var bad=gone&&(i===3||i===4);
   el('path',{d:'M'+cx+' '+y1+' L'+cx+' '+y2,stroke:bad?'var(--warn)':'var(--ink)','stroke-width':3,'stroke-linecap':'round','stroke-dasharray':bad?'4 6':'none',opacity:bad?.7:.9});
   el('path',{d:'M'+(cx-7)+' '+(y2-9)+' L'+cx+' '+y2+' L'+(cx+7)+' '+(y2-9),stroke:bad?'var(--warn)':'var(--ink)','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none',opacity:bad?.7:.9})}
 }
 for(i=n;i<5;i++){var q=el('ellipse',{cx:cx,cy:pos[i]+4,rx:26*k,ry:20*k,fill:'none',stroke:'var(--mute)','stroke-width':2.5,'stroke-dasharray':'6 6',opacity:.55});if(i>0){var yy=pos[i-1]+22*k+6;el('path',{d:'M'+cx+' '+(pos[i]-18*k-12)+' L'+cx+' '+(pos[i]-18*k-2),stroke:'var(--mute)','stroke-width':3,'stroke-linecap':'round',opacity:.0})}}
 svg.insertBefore(h,svg.firstChild)
}
function icon(i,b){var s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','-34 -34 68 68');s.setAttribute('aria-hidden','true');var g=document.createElementNS(NS,'g');s.appendChild(g);var save=svg;
 // draw into small svg using el with parent g
 (function(){var o=el;})();
 var tmp=document.createElementNS(NS,'g');drawInto(i,g);b.appendChild(s)}
function drawInto(i,g){var real=svg;var f=function(n,a,p){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);(p||g).appendChild(e);return e};
 var oldEl=el;el=f;draw(KIND[i],g);el=oldEl}
function render(){
 var s=S[step];
 var line2=s.b,line1=s.a;
 if(s.pick&&ans[step])line2=s.pick.done;
 if(s.teach&&shown)line2='When one link is gone, the link before it grows and the link after it goes hungry. Every link needs the others.';
 document.getElementById('line1').textContent=line1;document.getElementById('line2').textContent=line2;
 var t=document.getElementById('tester'),sw=document.getElementById('switches'),vd=document.getElementById('verdict');
 sw.textContent='';vd.textContent='';vd.className='';
 var has=!!(s.pick||s.brk||s.teach);t.hidden=!has;document.getElementById('card').className=has?(s.brk&&broke?'t tight':s.teach&&shown?'t tw':'t'):'';
 if(s.pick){
  s.pick.o.forEach(function(o){var b=document.createElement('button');b.className='sw pk';b.type='button';icon(o,b);var sp=document.createElement('span');sp.textContent=NAME[o];b.appendChild(sp);
   if(ans[step]===1&&o===s.pick.ans)b.className+=' good';if(ans[step]===2&&o===s.pick.ans)b.className+=' rev';if(wrong===o&&!ans[step])b.className+=' bad';
   b.onclick=function(){if(ans[step])return;if(o===s.pick.ans){ans[step]=1;wrong=-1}else wrong=o;drawStage();render()};sw.appendChild(b)});
  if(wrong>=0&&!ans[step]){vd.className='no';vd.textContent='Have another look.'}
  if(ans[step]===1){vd.className='ok';vd.textContent='Yes.'}
 }
 if(s.brk){var b=document.createElement('button');b.type='button';b.className='sw act';b.setAttribute('aria-pressed',broke);b.textContent=broke?'Put the frog back':'Take the frog away';b.onclick=function(){broke=!broke;drawStage();render()};sw.appendChild(b);
  if(broke){vd.className='no';vd.textContent='More grasshoppers, less grass. Herons eat other food too, but this chain gets thin.'}}
 if(s.teach){var b2=document.createElement('button');b2.type='button';b2.className='sw act';b2.textContent=shown?'Hide it':'Show one way';b2.onclick=function(){shown=!shown;render()};sw.appendChild(b2)}
 document.getElementById('btnBack').style.visibility=step?'visible':'hidden';
 document.getElementById('btnNext').textContent=step===S.length-1?'Again':(s.pick&&!ans[step]?'Show me':'Next');
 var d=document.getElementById('dots').children;for(var j=0;j<d.length;j++)d[j].className=j===step?'on':'';
}
function go(n){step=Math.max(0,Math.min(S.length-1,n));wrong=-1;shown=false;if(step<5)broke=false;drawStage();render()}
function next(){var s=S[step];if(step===S.length-1){ans=[];broke=false;go(0);return}
 if(s.pick&&!ans[step]){ans[step]=2;wrong=-1;drawStage();render();return}
 go(step+1)}
var dots=document.getElementById('dots');S.forEach(function(){dots.appendChild(document.createElement('i'))});
document.getElementById('btnNext').onclick=next;
document.getElementById('btnBack').onclick=function(){go(step-1)};
document.getElementById('btnReset').onclick=function(){ans=[];broke=false;go(0)};
document.addEventListener('keydown',function(e){if(e.key==='ArrowRight')next();if(e.key==='ArrowLeft')go(step-1)});
var rootEl=document.documentElement,bt=document.getElementById('btnTheme');
function themeUI(){var d=rootEl.getAttribute('data-theme')==='dark';bt.innerHTML=d?'&#9728;':'&#9790;';bt.setAttribute('aria-label',d?'Switch to light theme':'Switch to dark theme')}
bt.onclick=function(){var d=rootEl.getAttribute('data-theme')==='dark';if(d)rootEl.removeAttribute('data-theme');else rootEl.setAttribute('data-theme','dark');try{localStorage.setItem('theme',d?'light':'dark')}catch(e){}themeUI()};
themeUI();
if(window.ResizeObserver)new ResizeObserver(layout).observe(svg);window.addEventListener('resize',layout);
window.__ir={go:go,next:next,state:function(){return step},steps:S.length};
layout();render();
})();
