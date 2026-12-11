// Deterministic lesson state. No DOM, network, timers, storage, or rendering.
export const GOAL_X=1.35;
export const GOAL_TOLERANCE=.15;
export const names=['A first push','A smoother path','A pull','An opposing push','Small pushes','Your landing'];
const starts=[-1.3,.2,-1.35,-.2,-.2,-.6];
export function initial(discovery=0){return {discovery,phase:'ready',x:starts[discovery],v:0,cartX:1.7,cartTilt:0,towerTilt:0,elapsed:0,goalHold:0,pushes:0,stops:0,bumpWait:0,bumps:0,paused:false,lastAction:''};}
export function physics(s,dt){
  if(s.v===0)return;
  const sign=Math.sign(s.v),friction=s.x<.4?2.2:.35;
  s.v-=sign*friction*dt;
  if(Math.sign(s.v)!==sign)s.v=0;
  s.x+=s.v*dt;
  if(s.x>2){s.x=2;s.v=-s.v*.4;if(Math.abs(s.v)<.3)s.v=0;}
  if(s.x< -2.2){s.x=-2.2;s.v=-s.v*.4;if(Math.abs(s.v)<.3)s.v=0;}
}
export class PushLesson{
  constructor({reduced=false,discovery=0}={}){this.reduced=reduced;this.state=initial(discovery);this.history=[];}
  get canBack(){return this.history.length>0;}
  snapshot(){return structuredClone(this.state);}
  back(){if(!this.canBack)return false;this.state=this.history.pop();if(this.state.v!==0||(this.state.discovery===2&&this.state.phase==='active'))this.state.paused=true;return true;}
  reset(){this.state=initial();this.history=[];}
  setReduced(value){this.reduced=Boolean(value);const s=this.state;if(this.reduced&&s.phase==='active'){if(s.discovery<2){s.v=0;s.phase='result-ready';}if(s.discovery===2){s.cartX=.5;s.cartTilt=0;s.phase='result-ready';}if(s.discovery===4)s.v=0;}}
  action(){
    const s=this.state,d=s.discovery;
    if(s.paused){s.paused=false;return true;}
    if(s.phase==='active'&&d<3)return false;
    this.history.push(this.snapshot());
    if(s.phase==='result-ready'){s.phase='observation';return true;}
    if(s.phase==='observation'){if(d===5)this.reset();else this.state=initial(d+1);return true;}
    s.phase='active';s.elapsed=0;
    if(d===0){s.pushes++;s.lastAction='push';if(this.reduced){s.x=-.2;s.v=0;s.phase='result-ready';}else s.v=2.2;}
    if(d===1){s.pushes++;s.lastAction='push';if(this.reduced){s.x=1.18;s.v=0;s.phase='result-ready';}else s.v=2.2;}
    if(d===2){s.lastAction='pull';if(this.reduced){s.cartX=.5;s.phase='result-ready';}}
    if(d===3){if(s.lastAction==='start'){s.v=0;s.stops++;s.lastAction='stop';s.bumpWait=0;s.towerTilt=0;s.phase='result-ready';}else{s.lastAction='start';s.v=1.9;if(this.reduced)s.x=.9;}}
    if(d===4){s.pushes++;s.lastAction='push';if(this.reduced)s.x=Math.min(s.x+.4,1.4);else s.v=Math.min(s.v+1.5,3.2);if(s.x>=1.32){s.v=0;s.phase='result-ready';}}
    if(d===5){if(s.v===0){s.pushes++;s.lastAction='push';s.v=1.1;if(this.reduced)s.x=Math.min(s.x+.25,1.9);}else{s.v=0;s.stops++;s.lastAction='stop';this.checkGoal();}}
    return true;
  }
  checkGoal(){const s=this.state;if(s.discovery===5&&s.phase==='active'&&s.v===0&&s.pushes>0&&Math.abs(s.x-GOAL_X)<GOAL_TOLERANCE){s.phase='result-ready';return true;}return false;}
  tick(dt){
    const s=this.state;if(s.paused||s.phase!=='active')return;
    dt=Math.min(.05,Math.max(0,dt));s.elapsed+=dt;
    if(!this.reduced)physics(s,dt);
    if(s.discovery<2&&s.v===0)s.phase='result-ready';
    if(s.discovery===2){s.cartX=Math.max(.5,s.cartX-1.8*dt);s.cartTilt=s.cartX>.5?-.05:0;if(s.cartX===.5)s.phase='result-ready';}
    if(s.discovery===3&&!this.reduced){
      if(s.bumpWait>0){s.bumpWait=Math.max(0,s.bumpWait-dt);if(s.bumpWait<1)s.towerTilt=0;if(s.bumpWait===0){s.x=-.2;s.v=1.9;}}
      else if(s.x>1.18){s.v=-1.2;s.towerTilt=.12;s.bumps++;s.bumpWait=1.6;}
    }
    if(s.discovery===4&&s.x>=1.32){s.v=0;s.phase='result-ready';}
    if(s.discovery===5){if(s.v===0&&Math.abs(s.x-GOAL_X)<GOAL_TOLERANCE&&s.pushes>0){s.goalHold+=dt;if(s.goalHold>.2)this.checkGoal();}else s.goalHold=0;}
  }
  view(){
    const s=this.state,d=s.discovery,p=s.phase;
    const intro=[
      'A ball sits in the grass. Nothing here moves on its own.',
      'Now try the same push on the smooth wooden path.',
      'The toy cart is far away. Its rope can bring it closer.',
      'The blocks are ahead. Start the ball, then choose when to stop it.',
      'The flag is far away. Try several small pushes.',
      'Land the ball inside the ring, then stop it there.'
    ];
    const observation=[
      'Your push started the ball. A force can set a still object in motion.',
      'The smooth path grips less. This grip between surfaces is friction.',
      'The cart came toward you. A pull is a force too.',
      'Your opposing push stopped the ball. Forces can change motion.',
      'Several small pushes carried the ball to the flag.',
      'A push starts motion. An opposing push can stop it. You chose the landing.'
    ];
    const next=['Try the smooth path','Try pulling','Try a stop','Try small pushes','Try the ring','Play again'];
    let caption=intro[d],hint='',label=['Push the ball','Push the same way','Pull the cart','Start the ball','Push the ball','Push the ball'][d],disabled=false;
    if(p==='active'){
      if(d<2){caption='Your push started the ball. Watch where it stops.';label='Watch the ball';disabled=true;}
      if(d===2){caption='The rope is bringing the cart toward you.';label='Pulling the cart';disabled=true;}
      if(d===3){caption=s.bumps?'The ball reached the blocks. Choose when to stop the next roll.':'The ball is moving. Apply an opposing push when you choose.';label='Stop the ball';}
      if(d===4){caption='You choose when to add another small push.';label='Push again';}
      if(d===5){caption=s.v!==0?'Choose when to stop the ball inside the ring.':'The ball is still. Another push can move it closer.';label=s.v!==0?'Stop the ball':'Push again';}
    }
    if(p==='result-ready'){caption=d===5?'The ball is still inside the ring. Take a look at what changed.':'The action has finished. Take a look at what changed.';label='See what happened';}
    if(p==='observation'){caption=observation[d];label=next[d];}
    if(this.reduced&&(p==='ready'||p==='active'))hint=d===5?'Motion paused. Each push shows one small step.':'Motion paused. Actions show still positions.';
    if(s.paused){hint='The scene is paused at its saved position.';label='Resume the action';disabled=false;}
    return {caption,hint,label,disabled,discovery:d,phase:p,title:names[d],back:this.canBack};
  }
}
