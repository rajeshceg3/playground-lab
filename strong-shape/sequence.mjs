export const BEATS = [
  {intro:'A river cuts the road. How can the car reach the other side?',actions:['Lay the plank','Send the car'],results:['The plank reaches both banks. Will it hold the car?','The thin plank bends under the car. The banks support its ends.']},
  {intro:'The car crossed, but the middle bent. How much can a thin beam take?',actions:['Bend the beam'],results:['This thin beam bends under a load. A deeper beam or a shorter gap would bend less.']},
  {intro:'What could keep the road level?',actions:['Add the truss','Send the car'],results:['The connected triangles brace the road. Will the same car cross now?','The braced road stays level in this model. This is a truss bridge.']},
  {intro:'Why triangles? Two frames with joints that can turn: which one holds its shape?',actions:['Push the square','Push the triangle'],results:['The square changes shape while its four bars keep their lengths.','The triangle holds its shape. Changing it would mean bending or stretching a bar.']},
  {intro:'Stone is strong when squeezed. What shape could carry a road made of stone?',actions:['Build the arch','Send the car'],results:['The road rests on the arch through supports. Its ends press against the banks.','The load passes through the stones into the supports at both ends. This is an arch bridge.']},
  {intro:'A frame can hold a road from below. What other way could a road cross?',actions:['Hang the road','Send the car'],results:['Hangers join the road to the cable. Towers and anchored cable ends carry the load.','The cable pulls, the towers carry the load down, and the anchors resist the pull. A suspension bridge.']},
  {intro:'A wider river needs a longer road. What could brace the whole span?',actions:['Add triangle 1 of 3','Add triangle 2 of 3','Add triangle 3 of 3','Send the car'],results:['One section is braced. Two more sections still need support.','Two sections are braced. One more to go.','The connected truss reaches both banks. Will the car make it across?','The car crosses the wide gap. <span class="recap">Shape, material and strong connections work together.</span>']}
];
export function primaryLabel(step,count,busy=false){if(busy)return 'Watching the result';return BEATS[step].actions[count]||(step===BEATS.length-1?'Play again':'Next')}
export function complete(step,count){return count>=BEATS[step].actions.length}
export function ease(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
export function actionKey(step,count){return [['lay','drive'],['bend'],['truss','drive'],['square','triangle'],['arch','drive'],['suspension','drive'],['brace','brace','brace','drive']][step][count]}
export function duration(key){return {lay:1.2,drive:3,bend:1.8,truss:1.8,square:1.4,triangle:1.4,arch:2.2,suspension:2.2,brace:1.2}[key]||1}
