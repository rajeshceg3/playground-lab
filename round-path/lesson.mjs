// The route separates a circuit action from its observation. It adds no quiz.
const loop = {loop:true, flowOn:true};
const switched = {...loop, sw:true};
export const moments = [
  {beat:0, phase:'action', text:'A lamp. A battery full of push. And yet, dark. What is missing?', action:'Try the battery', target:'battery', scene:{}},
  {beat:0, phase:'result', why:'The battery is full of push, and still the lamp is dark. Where can the charge go?', action:'Next discovery', scene:{}, pulse:true},
  {beat:1, phase:'action', text:'The charge needs a road to the lamp. Which wire goes first?', action:'Connect one wire', target:'battery', scene:{}},
  {beat:1, phase:'result', why:'One wire reaches the lamp, and still it is dark. What is the charge missing now?', action:'Next discovery', scene:{wireA:true}},
  {beat:2, phase:'action', text:'The lamp has one wire. Where does the charge go home?', action:'Connect the return wire', target:'return', scene:{wireA:true}},
  {beat:2, phase:'result', why:'The lamp lights. A complete path around and back is called a circuit.', action:'Next discovery', scene:loop},
  {beat:3, phase:'action', text:'The lamp is lit. Can one small gap stop the whole circuit?', action:'Snip the wire', target:'snip', scene:loop},
  {beat:3, phase:'result', why:'One little gap stops the whole circuit. The lamp goes dark.', action:'Mend the wire', target:'snip', scene:{...loop,gap:true}},
  {beat:3, phase:'result', why:'The path is whole again. The lamp lights again.', action:'Next discovery', scene:loop},
  {beat:4, phase:'action', text:'A switch makes a gap you can open and close. What happens when the gap opens?', action:'Open the switch', target:'switch', scene:switched},
  {beat:4, phase:'result', why:'An open switch is a gap. The lamp is dark.', action:'Close the switch', target:'switch', scene:{...switched,swClosed:false}},
  {beat:4, phase:'result', why:'The switch is closed and the circuit is complete. The lamp lights again.', action:'Next discovery', scene:switched},
  {beat:5, phase:'action', text:'One lamp gets the whole push. What if two lamps share it?', action:'Add the second lamp', target:'lamp2', scene:{...switched,bulb2Parked:true}},
  {beat:5, phase:'result', why:'Two lamps share the same push. In this circuit, each glows less.', action:'Next discovery', scene:{...switched,bulb2:true}},
  {beat:6, phase:'action', text:'One last worker waits: a little fan. Can it join the same round path?', action:'Connect the fan', target:'fan', zoom:1.12, scene:{...switched,swClosed:false,bulb2:true,fanParked:true}},
  {beat:6, phase:'action', text:'The fan is connected. The switch is still open. What is the fan waiting for?', action:'Close the switch', target:'switch', zoom:1.12, scene:{...switched,swClosed:false,bulb2:true,fan:true}},
  {beat:6, phase:'result', why:'The lamps glow and the fan turns. You built a complete circuit.', reducedText:'The lamps glow and the fan is powered. You built a complete circuit.', action:'Play again', zoom:1.12, scene:{...switched,bulb2:true,fan:true}},
].map(m=>Object.freeze({...m,scene:Object.freeze({...m.scene})}));
Object.freeze(moments);

export function firstMomentForBeat(beat) {
  const b=Math.max(0,Math.min(6,Number.isFinite(beat)?Math.trunc(beat):0));
  return moments.findIndex(m=>m.beat===b);
}
export function createJourney(start=0) {
  let index=Math.max(0,Math.min(moments.length-1,Number.isFinite(start)?Math.trunc(start):0));
  let history=[];
  return {
    get index(){return index;},
    get canBack(){return history.length>0;},
    get depth(){return history.length;},
    advance(snapshot) {
      if(index===moments.length-1){index=0;history=[];return {index,restarted:true};}
      history.push({index,snapshot}); index++;
      return {index,restarted:false};
    },
    back(){if(!history.length)return null;const previous=history.pop();index=previous.index;return previous;},
    restart(){index=0;history=[];},
  };
}
