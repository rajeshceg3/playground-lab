// Illustrative fresh-water model. Lengths and masses are scene units, not measurements.
export const WATER_Y=.75,FLOOR_Y=.03;
export const specs={block:{rho:.42,h:.34,shape:'box',volume:.34**3},rock:{rho:2.6,h:.38,shape:'sphere',volume:4/3*Math.PI*.19**3},log:{rho:.55,h:.3,shape:'horizontal-cylinder',volume:Math.PI*.15**2*.95},hollowBall:{rho:.35,h:.34,shape:'sphere',volume:4/3*Math.PI*.17**3},solidBall:{rho:2.2,h:.34,shape:'sphere',volume:4/3*Math.PI*.17**3},plank:{rho:.5,h:.09,shape:'box',volume:.85*.09*.5},cork:{rho:.24,h:.22,shape:'box',volume:Math.PI*.16**2*.22},stone:{rho:2.4,h:.1,shape:'box',volume:.55*.1*.4}};
export function submergedFraction(spec,y){
  const u=Math.max(0,Math.min(1,(WATER_Y-y+spec.h/2)/spec.h));
  if(spec.shape==='sphere')return 3*u*u-2*u*u*u;
  if(spec.shape==='horizontal-cylinder'){const q=1-2*u;return (Math.acos(q)-q*Math.sqrt(Math.max(0,1-q*q)))/Math.PI;}
  return u;
}
export function equilibrium(key){const s=specs[key];if(s.rho>1)return FLOOR_Y+s.h/2;let low=0,high=s.h;for(let i=0;i<60;i++){const d=(low+high)/2,y=WATER_Y+s.h/2-d;if(submergedFraction(s,y)<s.rho)low=d;else high=d;}return WATER_Y+s.h/2-(low+high)/2;}
export function body(key,x=0,shelf=true){const s=specs[key];return {key,x,y:shelf?1.62+s.h/2:equilibrium(key),v:0,settled:true};}
export function stepBody(b,dt){
  if(b.settled)return;const s=specs[b.key],fraction=submergedFraction(s,b.y),floor=FLOOR_Y+s.h/2;
  b.v+=(6*(fraction/s.rho-1)-8*fraction*b.v)*dt;b.y+=b.v*dt;
  if(b.y<=floor){b.y=floor;b.v=0;b.settled=true;return;}
  const target=equilibrium(b.key);if(s.rho<1&&Math.abs(b.y-target)<.001&&Math.abs(b.v)<.008){b.y=target;b.v=0;b.settled=true;}
}
export const BOAT_MASS=.027,BOAT_HULL_VOLUME=2*.16**2*(.34*.55)/3;
export const canCarryBoat=parts=>raftCapacity(parts)+BOAT_HULL_VOLUME>=BOAT_MASS;
export function raftCapacity(parts){return parts.reduce((sum,k)=>sum+specs[k].volume*(1-specs[k].rho),0);}
export function initial(discovery=0){return {discovery,phase:'ready',paused:false,items:[],choice:'',parts:[],tested:[],trial:'drop',outcome:'',elapsed:0,boatProgress:0,boatVisible:false};}
const labels=['The wooden block','The rock','A bigger log','Push it under','Two equal-size balls','Build a raft'];
export class FloatLesson{
  constructor({reduced=false,discovery=0}={}){this.reduced=reduced;this.history=[];this.accumulator=0;this.state=initial(discovery);this.prepare();}
  prepare(){const s=this.state,d=s.discovery;if(d<3)s.items=[body(['block','rock','log'][d],-.35)];else if(d===3)s.items=[body('block',-.35,false)];else if(d===4)s.items=[body('hollowBall',-.35),body('solidBall',.35)];else s.items=['plank','cork','stone'].map((k,i)=>body(k,-.8+i*.8));}
  snapshot(){return structuredClone(this.state);}
  save(){this.history.push(this.snapshot());}
  get canBack(){return !!this.history.length;}
  back(){if(!this.canBack)return false;this.state=this.history.pop();if(this.state.phase==='active')this.state.paused=true;this.accumulator=0;return true;}
  reset(){this.state=initial();this.history=[];this.accumulator=0;this.prepare();}
  choose(key){const s=this.state;if(s.discovery!==5||s.phase!=='ready'||s.paused||!['plank','cork','stone'].includes(key)||s.tested.includes(key)||s.choice===key)return false;this.save();s.choice=key;return true;}
  setReduced(value){this.reduced=!!value;if(this.reduced&&this.state.phase==='active'&&!this.state.paused)this.solveStill();}
  action(){
    const s=this.state,d=s.discovery;
    if(s.paused){s.paused=false;if(this.reduced&&s.phase==='active')this.solveStill();return true;}
    if(s.phase==='active')return false;
    if(s.phase==='result-ready'){this.save();s.phase='observation';return true;}
    if(s.phase==='observation'){
      this.save();if(d<5){this.state=initial(d+1);this.prepare();return true;}
      if(s.trial==='boat'){
        if(s.outcome==='carried'){this.reset();return true;}
        s.phase='ready';s.boatVisible=false;s.boatProgress=0;s.choice='';s.items.forEach(b=>{if(s.parts.includes(b.key)){b.y=equilibrium(b.key);b.settled=true;}});return true;
      }
      if(s.outcome==='sank'){s.phase='ready';s.choice='';return true;}
      s.trial='boat';s.phase='active';s.elapsed=0;s.boatProgress=0;s.boatVisible=true;if(this.reduced)this.solveStill();return true;
    }
    if(d===5&&!s.choice)return false;
    this.save();s.phase='active';s.elapsed=0;s.trial='drop';
    if(d===3){const b=s.items[0];b.y=WATER_Y-.3;b.v=0;b.settled=false;}
    else for(const b of s.items)if(d!==5||b.key===s.choice){b.settled=false;b.v=0;}
    if(this.reduced)this.solveStill();return true;
  }
  finish(){const s=this.state;if(s.discovery===5){if(s.trial==='boat')s.outcome=canCarryBoat(s.parts)?'carried':'too-small';else{const k=s.choice;s.tested.push(k);s.outcome=specs[k].rho<1?'floated':'sank';if(s.outcome==='floated')s.parts.push(k);}}else s.outcome='seen';s.phase='result-ready';}
  substep(dt){
    const s=this.state;s.elapsed+=dt;
    if(s.trial==='boat'){s.boatProgress=Math.min(1,s.elapsed/1.8);if(s.boatProgress>=1)this.finish();return;}
    for(const b of s.items)stepBody(b,dt);
    if(s.items.every(b=>b.settled))this.finish();
  }
  tick(dt){if(this.reduced||this.state.paused||this.state.phase!=='active')return;this.accumulator+=Math.min(.1,Math.max(0,dt));while(this.accumulator>=1/240&&this.state.phase==='active'){this.substep(1/240);this.accumulator-=1/240;}}
  solveStill(){for(let i=0;i<240*40&&this.state.phase==='active';i++)this.substep(1/240);}
  view(){
    const s=this.state,d=s.discovery,p=s.phase;
    const intros=['Will this wooden block float or sink?','Same water. A rock this time. Will it float?','This log is bigger than the rock. Does bigger mean sink?','The block floats. What happens if you push it under?','Two balls, the same size. Will they do the same thing?','Make a raft for the little boat. Which piece will you try?'];
    const explanations=['The block floats. It is less dense than water: less mass in the same space.','The rock sinks. Water pushes up on it, but not enough to balance its weight.','The bigger log still floats. Size alone does not decide whether something floats.','The block rose again. Under water, the upward push was greater than its weight.','The hollow ball floats and the solid one sinks. Trapped air lowers the hollow ball\'s average density.'];
    let caption=intros[d],label=['Drop the block','Drop the rock','Drop the log','Push the block under','Drop both balls',s.choice?`Drop the ${s.choice}`:'Choose a piece'][d],disabled=d===5&&!s.choice;
    if(p==='active'){caption=s.trial==='boat'?'Watch what happens when the raft carries the boat.':'Watch where it comes to rest.';label=s.trial==='boat'?'Testing the raft':'Watch the water';disabled=true;}
    if(p==='result-ready'){caption=s.trial==='boat'?'The boat trial has finished. What happened?':'The water is still again. What happened?';label='See what happened';disabled=false;}
    if(p==='observation'){
      disabled=false;
      if(d<5){caption=explanations[d];label=['Try a rock','Try a bigger log','Push the block under','Compare two balls','Build a raft'][d];}
      else if(s.trial==='boat'){caption=s.outcome==='carried'?'Both pieces together support this boat. Adding a load makes the raft sit lower.':'This piece floats on its own, but it cannot carry this boat. Add another floating piece.';label=s.outcome==='carried'?'Play again':'Add another piece';}
      else if(s.outcome==='sank'){caption='The stone sank. It cannot add floating support to this raft.';label='Choose another piece';}
      else{caption=`The ${s.choice} floats on its own. Can it carry the little boat?`;label='Test with the boat';}
    }
    let hint=this.reduced?'Still view. Actions show the same model at rest.':'';
    if(s.paused){label='Resume the trial';disabled=false;hint='Paused at the saved position.';}
    return {caption,label,disabled,hint,phase:p,discovery:d,title:labels[d],back:this.canBack,choice:s.choice,choices:d===5&&p==='ready'?['plank','cork','stone'].filter(k=>!s.tested.includes(k)).map(k=>({value:k,label:k[0].toUpperCase()+k.slice(1)})):[]};
  }
}
