/* Small shared helpers: theme, opt-in sound, about dialog, paused-when-hidden 30fps loop. */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var ICON={
 soundOff:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>',
 soundOn:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
 sun:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
 moon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
 info:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.5M12 7.6v.2"/></svg>'
};
var Kit={ICON:ICON,$:$};

/* theme */
Kit.theme=(function(){
 var cur='light',cbs=[];
 function apply(t,save){
  cur=t;document.documentElement.setAttribute('data-theme',t);
  var b=$('btnTheme');b.innerHTML=t==='dark'?ICON.sun:ICON.moon;
  b.setAttribute('aria-label',t==='dark'?'Switch to light colors':'Switch to dark colors');
  if(save){try{localStorage.setItem('rd-theme',t)}catch(e){}}
  cbs.forEach(function(f){f(t)});
 }
 return{
  init:function(f){
   if(f)cbs.push(f);
   var s=null;try{s=localStorage.getItem('rd-theme')}catch(e){}
   if(!s)s=(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';
   apply(s,false);
   $('btnTheme').addEventListener('click',function(){apply(cur==='dark'?'light':'dark',true)});
  },
  get:function(){return cur}
 };
})();

/* sound: off until the child taps the speaker */
Kit.audio=(function(){
 var ctx=null,on=false,master=null;
 function ensure(){
  if(ctx)return ctx;
  var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  ctx=new AC();master=ctx.createGain();master.gain.value=.5;master.connect(ctx.destination);return ctx;
 }
 /* cue(ctx,dest,when,name,gain) draws one sound into any AudioContext, so it can be rendered offline */
 function cue(c,dest,t,name,g){
  var o=c.createOscillator(),e=c.createGain(),f=c.createBiquadFilter();
  f.type='lowpass';f.frequency.value=name==='bat'?9000:name==='echo'?1100:2400;
  o.connect(f);f.connect(e);e.connect(dest);
  var d=.22,f0=300,f1=190,type='triangle';
  if(name==='echo'){f0=260;f1=170;d=.3}
  if(name==='plant'){f0=420;f1=700;d=.12;type='sine'}
  if(name==='bird'){f0=2200;f1=3400;d=.14;type='sine'}
  if(name==='bat'){f0=5200;f1=3600;d=.07;type='sine'}
  if(name==='hear'){f0=520;f1=780;d=.16;type='sine'}
  if(name==='win'){f0=520;f1=1040;d=.5;type='sine'}
  o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);
  var a=Math.min(.35,.35*g);
  e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(Math.max(a,.0002),t+.015);
  e.gain.exponentialRampToValueAtTime(.0001,t+d+.08);
  o.start(t);o.stop(t+d+.12);
 }
 return{
  cue:cue,
  isOn:function(){return on},
  play:function(name,g,delay){
   if(!on||!ctx)return;
   cue(ctx,master,ctx.currentTime+(delay||0)+.005,name,g==null?1:g);
  },
  toggle:function(){
   on=!on;var b=$('btnSound');
   if(on){var c=ensure();if(c&&c.state==='suspended')c.resume()}
   b.innerHTML=on?ICON.soundOn:ICON.soundOff;
   b.setAttribute('aria-pressed',on?'true':'false');
   b.setAttribute('aria-label',on?'Sound is on. Turn sound off':'Sound is off. Turn sound on');
   if(on)this.play('hear',.8);
  },
  init:function(){var s=this;$('btnSound').innerHTML=ICON.soundOff;$('btnSound').addEventListener('click',function(){s.toggle()})}
 };
})();

/* about dialog, Esc returns focus */
Kit.dialog=function(){
 var sheet=$('sheet'),opener=null;
 function open(){opener=document.activeElement;sheet.hidden=false;$('btnCloseSheet').focus()}
 function close(){sheet.hidden=true;if(opener&&opener.focus)opener.focus();else $('btnInfo').focus()}
 $('btnInfo').innerHTML=ICON.info;
 $('btnInfo').addEventListener('click',open);
 $('btnCloseSheet').addEventListener('click',close);
 sheet.addEventListener('pointerdown',function(e){if(e.target===sheet)close()});
 document.addEventListener('keydown',function(e){
  if(sheet.hidden)return;
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.key==='Tab'){e.preventDefault();$('btnCloseSheet').focus()}
 });
 return{open:open,close:close,isOpen:function(){return !sheet.hidden}};
};

/* dirty-flag loop, 30fps cap, paused while hidden */
Kit.loop=function(tick){
 var last=0,dirty=true,raf=0,running=false;
 function frame(ts){
  raf=0;if(document.hidden){running=false;return}
  raf=requestAnimationFrame(frame);
  if(ts-last<32)return;
  var dt=Math.min(.1,(ts-last)/1000);last=ts;
  tick(dt,function(){dirty=true},function(){var d=dirty;dirty=false;return d});
 }
 function start(){if(running||document.hidden)return;running=true;last=performance.now();raf=requestAnimationFrame(frame)}
 document.addEventListener('visibilitychange',function(){if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;running=false}else start()});
 return{start:start,mark:function(){dirty=true}};
};
window.Kit=Kit;
})();
