// A deterministic, illustrative sled model. Coordinates are scene units, not measurements.
export const GOAL_X=1.28, GOAL_TOLERANCE=.16;
export const names=['A grassy hill','The same hill, icy','A steeper hill','A rough brake','Choose a mat','Choose a start'];
export const friction={grass:.55,ice:.06,dew:.3,rough:2.5,shiny:.02};
export const height=(x,A)=>x>=0?0:x<=-2?A:A*(-x/2);
export const slope=(x,A)=>x>=0||x<=-2?0:A/2;
export function initial(discovery=0){return {discovery,phase:'ready',x:-1.85,v:0,A:discovery<3?.7:1.3,surface:discovery===1||discovery===3||discovery===4?'ice':discovery===5?'dew':'grass',mat:'none',choice:'',released:false,raised:false,paused:false,elapsed:0,flowerTilt:0,outcome:'',startX:-1.85};}
export function physics(s,dt){
  const k=slope(s.x,s.A),mu=s.mat!=='none'&&s.x>=.6&&s.x<=1.2?friction[s.mat]:friction[s.surface];
  // v is speed along the track. Project forces along it, then convert travel to x.
  const projection=Math.sqrt(1+k*k),drive=2.4*k/projection,resist=2.4*mu/projection;
  if(s.v===0){if(s.released&&drive>resist)s.v=.0001;else return;}
  const old=s.v;s.v+=(drive-Math.sign(old)*resist)*dt;
  if(Math.sign(s.v)!==Math.sign(old))s.v=drive>resist?.0001:0;
  s.x+=s.v*dt/projection;
  if(s.x>=2.3){s.x=2.3;s.v=0;s.released=false;}
  if(s.x< -2){s.x=-2;s.v=0;s.released=false;}
}
export class SlopeLesson{
  constructor({reduced=false,discovery=0}={}){this.reduced=reduced;this.state=initial(discovery);this.history=[];this.accumulator=0;}
  snapshot(){return structuredClone(this.state);}
  get canBack(){return this.history.length>0;}
  save(){this.history.push(this.snapshot());}
  back(){if(!this.canBack)return false;this.state=this.history.pop();if(this.state.phase==='active')this.state.paused=true;this.accumulator=0;return true;}
  reset(){this.state=initial();this.history=[];this.accumulator=0;}
  choose(choice){const s=this.state;if(s.phase!=='ready'||s.paused)return false;const valid=s.discovery===4?['rough','shiny']:s.discovery===5?['low','high']:[];if(!valid.includes(choice)||s.choice===choice)return false;this.save();s.choice=choice;if(s.discovery===5){s.x=choice==='low'?-1.1:-1.9;s.startX=s.x;}return true;}
  setReduced(value){this.reduced=!!value;if(this.reduced&&this.state.phase==='active'&&!this.state.paused)this.staticOutcome();}
  action(){
    const s=this.state,d=s.discovery,p=s.phase;
    if(s.paused){s.paused=false;if(this.reduced&&s.phase==='active')this.staticOutcome();return true;}
    if(p==='active'){
      if(d!==3||s.mat!=='none')return false;
      this.save();s.mat='rough';if(this.reduced)this.staticOutcome();return true;
    }
    if(p==='result-ready'){this.save();s.phase='observation';return true;}
    if(p==='observation'){
      this.save();if(s.outcome==='miss'||s.outcome==='shiny'){this.state=initial(d);if(d===2){this.state.A=1.3;this.state.raised=true;}}
      else if(d===5)this.reset();else this.state=initial(d+1);
      this.accumulator=0;return true;
    }
    if(d===2&&!s.raised){this.save();s.raised=true;s.A=1.3;return true;}
    if((d===4||d===5)&&!s.choice)return false;
    this.save();s.phase='active';s.elapsed=0;s.released=true;s.startX=s.x;
    if(d<3)s.v=.8;
    if(d===4)s.mat=s.choice;
    if(this.reduced)this.staticOutcome();return true;
  }
  staticOutcome(){
    const s=this.state;if(s.discovery===3&&s.mat==='none'){s.x=.1;s.v=0;return;}
    // Solve the same model offscreen, then show its still outcome. No invented landing.
    const result={...s,paused:false};if(s.discovery===3)result.x=-1.85;
    for(let i=0;i<240*40;i++){physics(result,1/240);if((s.discovery===3||s.discovery===4)&&result.x>=1.72){result.x=1.72;result.v=0;result.released=false;}if(result.v===0&&(!result.released||slope(result.x,result.A)<=friction[result.surface]))break;}
    s.x=result.x;s.v=0;s.released=false;this.finish();
  }
  finish(){
    const s=this.state,d=s.discovery;
    if(d===3||d===4){s.outcome=s.mat==='rough'&&s.x<1.7?'stopped':s.mat==='shiny'?'shiny':'miss';s.flowerTilt=s.outcome==='stopped'?0:.14;}
    else if(d===5)s.outcome=Math.abs(s.x-GOAL_X)<GOAL_TOLERANCE-1e-9?'landed':'miss';
    else s.outcome='seen';
    s.phase='result-ready';s.v=0;s.released=false;
  }
  tick(dt){
    const s=this.state;if(s.paused||s.phase!=='active'||this.reduced)return;
    this.accumulator+=Math.min(.1,Math.max(0,dt));
    while(this.accumulator>=1/240&&s.phase==='active'){
      const h=1/240;s.elapsed+=h;physics(s,h);this.accumulator-=h;
      if((s.discovery===3||s.discovery===4)&&s.x>=1.72){s.x=1.72;this.finish();}
      else if(s.v===0&&s.elapsed>.02)this.finish();
    }
  }
  view(){
    const s=this.state,d=s.discovery,p=s.phase;
    const intros=[
      'The grassy hill holds the sled still. What will a small nudge do?',
      'Same hill. Same sled. Same nudge. Only the surface is different.',
      s.raised?'The grass is the same. Try the same nudge on the steeper hill.':'The grass held the sled on a gentle hill. What if the hill were steeper?',
      'The flowers are ahead. Release the sled, then choose when to lay a rough mat.',
      'Scratchy jute or shiny plastic. Which mat will stop the sled?',
      'Land the sled at the ring. Choose a higher or lower start, then let go.'
    ];
    const observations=[
      'The nudge moved the sled, but grass slowed it to a stop. This rubbing is friction.',
      'The same nudge went farther on ice, until the end stop caught it. Ice makes less friction than grass.',
      'On a steeper hill, more of gravity pulls downhill. The same grass cannot hold it.',
      s.outcome==='stopped'?'The rough mat made more friction and stopped the sled before the flowers.':'The sled reached the flowers before the mat could stop it. Try laying it earlier.',
      s.outcome==='stopped'?'Scratchy jute made enough friction to stop the sled. Shiny plastic grips less.':'The shiny mat did not stop the sled. It grips almost as little as ice.',
      s.outcome==='landed'?'A lower start gave the sled less speed. Friction brought it to rest at the ring.':'A higher start gave the sled more speed. It slid past the ring.'
    ];
    let caption=intros[d],label=['Nudge the sled','Nudge the same way',s.raised?'Nudge the same way':'Raise the hill','Release the sled',s.choice?`Test ${s.choice==='rough'?'scratchy jute':'shiny plastic'}`:'Choose a mat',s.choice?`Release from ${s.choice==='low'?'lower':'higher'} start`:'Choose a start'][d],disabled=(d===4||d===5)&&!s.choice,hint='';
    const choices=p==='ready'&&(d===4||d===5)?(d===4?[{value:'rough',label:'Scratchy jute'},{value:'shiny',label:'Shiny plastic'}]:[{value:'low',label:'Lower start'},{value:'high',label:'Higher start'}]):[];
    if(p==='active'){
      caption=d===3?'The sled is sliding toward the flowers. You choose when the mat goes down.':'Watch where the sled comes to rest.';
      label=d===3&&s.mat==='none'?'Lay the rough mat':'Watch the sled';disabled=!(d===3&&s.mat==='none');
    }
    if(p==='result-ready'){caption=s.outcome==='miss'||s.outcome==='shiny'?'The ride has finished. What changed?':'The sled has stopped. What changed?';label='See what happened';disabled=false;}
    if(p==='observation'){caption=observations[d];label=s.outcome==='miss'||s.outcome==='shiny'?'Try again':['Try ice','Try a steeper hill','Try a brake','Choose a mat','Choose a start','Play again'][d];disabled=false;}
    if(this.reduced&&(p==='ready'||p==='active'))hint=d===3?'Still view. Lay the mat to see the result.':'Still view. Actions show the same model at rest.';
    if(s.paused){hint='Paused at the saved position.';label='Resume the ride';disabled=false;}
    return {caption,label,disabled,hint,choices,choice:s.choice,title:names[d],discovery:d,phase:p,back:this.canBack};
  }
}
