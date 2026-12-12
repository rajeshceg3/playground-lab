export function primaryLabel(step, done, state = {}) {
  if (state.busy) return state.busyLabel || 'Watching...';
  if (done) return step === 5 ? 'Play again' : 'Next';
  return [state.tried ? 'Try a faster throw' : 'Throw the ball',
    'Raise the orbit', 'Turn Earth once',
    state.aboveDay ? 'Lower the orbit' : 'Raise the orbit',
    state.fired ? 'Follow the signal' : 'Point the dish',
    state.placed ? 'Place the last satellite' : 'Place a satellite'][step];
}
export function nextHeight(step, radius, geo) {
  if (step === 1) return Math.min(5.5, radius + 2.1);
  const gap = geo - radius;
  return Math.abs(gap) <= 2.15 ? geo : radius + Math.sign(gap) * 2;
}
