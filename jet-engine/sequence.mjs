export const BEATS = [
  { action: 'Peek inside', busy: 'Opening the engine', intro: 'A plane races along the runway. Where does the push come from?', result: 'Inside the tube: rows of blades, a fuel ring and a shared shaft.', hint: 'Or tap the engine.' },
  { action: 'Spin the blades', busy: 'Drawing air in', intro: 'The engine needs a steady stream of air. What brings it inside?', result: 'The front blades draw air into the engine. This is the compressor.', hint: 'Or drag across the front blades.' },
  { action: 'Compress the air', busy: 'Squeezing the air', intro: 'Air is coming in. How can we pack more of it into the burning chamber?', result: 'Each compressor row raises the pressure. The air becomes denser and warmer.', hint: 'Or hold the compressor blades.' },
  { action: 'Add fuel', busy: 'Adding fuel', intro: 'The compressed air needs more energy. A little fuel goes into the chamber.', result: 'Burning fuel heats the air. The hot flow turns the turbine, which drives the compressor through the shaft.', hint: 'Or tap the fuel ring, then the spark.' },
  { action: 'Feel the thrust', busy: 'Following the exhaust', intro: 'The turbine takes some energy. The nozzle turns the rest into a fast jet.', result: 'Air leaves faster than it arrived. The engine is pushed the other way. That push is thrust.', hint: 'Or tap the exhaust.' },
  { action: 'Play again', busy: '', intro: 'A piston repeats its strokes. In a jet, fresh air flows through these stages continuously.', result: 'A piston repeats its strokes. In a jet, fresh air flows through these stages continuously.', hint: '' }
];
export function actionKind(step, fuelAdded = false) { return ['peek', 'spin', 'compress', fuelAdded ? 'ignite' : 'fuel', 'thrust', 'replay'][step]; }
export function primaryLabel(step, complete, busy, fuelAdded = false) {
  if (busy) return step === 3 && fuelAdded ? 'Lighting the fuel' : BEATS[step].busy;
  if (step === BEATS.length - 1) return 'Play again';
  if (complete) return 'Next';
  return step === 3 && fuelAdded ? 'Ignite the fuel' : BEATS[step].action;
}
export function actionDuration(kind) { return {peek:1.6,spin:2,compress:2.4,fuel:1,ignite:1.8,thrust:2.8}[kind] || 0; }
export function ease(t) { t = Math.max(0, Math.min(1, t)); return t*t*(3-2*t); }
