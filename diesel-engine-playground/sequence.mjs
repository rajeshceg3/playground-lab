export const BEATS = [
  { action: 'Drive the truck', watching: 'Watch the truck', intro: 'This engine hauls a heavy load without a spark plug.', result: 'The secret starts with a squeeze of air.', hint: 'Or tap the truck.' },
  { action: 'Squeeze the air', watching: 'Watch the air heat up', start: 1, end: 2, intro: 'There is energy hiding in plain air.', result: 'Squeezed air gets hot enough to light the fuel.', hint: 'Or push the piston up.' },
  { action: 'Draw in air', watching: 'Watch the air come in', start: 2, end: 3, intro: 'First, make room for a fresh breath.', result: 'Air in. This is the intake stroke.', hint: 'Or pull the piston down.' },
  { action: 'Compress the air', watching: 'Watch the air heat up', start: 3, end: 4, intro: 'Close the valves. Now squeeze that fresh air.', result: 'Compression heats the trapped air. No spark plug needed.', hint: 'Or push the piston up.' },
  { action: 'Inject fuel', watching: 'Watch the power stroke', start: 4, end: 5, intro: 'Bring fuel into the hot, compressed air.', result: 'The hot air lights the fuel. It pushes the piston down: power.', hint: 'Or tap the injector.' },
  { action: 'Push out exhaust', watching: 'Watch the exhaust leave', start: 5, end: 6, intro: 'Clear out the burnt gases for the next breath.', result: 'Exhaust leaves through the open valve. Room to breathe again.', hint: 'Or push the piston up.' },
  { action: 'Run one cycle', watching: 'Watch one complete cycle', start: 0, end: 4, intro: 'Join the four strokes into one complete cycle.', result: 'Intake. Compression. Power. Exhaust. One cycle, held here.', hint: 'Or tap the engine.' }
];
export function primaryLabel(step, done, busy, phase = -1) {
  if (busy) return step === 6 && phase >= 0 ? ['Watch the intake', 'Watch compression', 'Watch the power stroke', 'Watch the exhaust'][Math.min(3, phase)] : BEATS[step].watching;
  return done ? (step === BEATS.length - 1 ? 'Play again' : 'Next') : BEATS[step].action;
}
export function strokeProgress(step, angle) {
  const beat = BEATS[step];
  return Math.max(0, Math.min(1, (angle / Math.PI - beat.start) / (beat.end - beat.start)));
}
export function cyclePhase(angle) { return Math.min(3, Math.max(0, Math.floor(angle / Math.PI))); }
