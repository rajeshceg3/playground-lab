/** Learner-paced navigation only. Gear geometry and relationships live in main.js. */
export class Sequence {
  constructor(count = 7) { this.count = count; this.reset(); }
  reset() { this.index = 0; this.phase = 'active'; this.results = []; this.turn = null; this.paused = false; }
  get busy() { return this.turn !== null; }
  beginTurn(angle, reduced = false) {
    if (this.paused || this.busy || this.phase !== 'active') return false;
    this.turn = { from: angle, to: angle + Math.PI * 2, elapsed: 0, duration: reduced ? 0 : 1.4 };
    return true;
  }
  rewindFirst(angle, reduced = false) {
    if (this.index !== 0 || !this.busy || this.paused || this.turn.kind === 'rewind') return false;
    this.phase = 'active'; delete this.results[0];
    this.turn = { from: angle, to: 0, elapsed: 0, duration: reduced ? 0 : Math.min(.7, .18 + Math.abs(angle) * .12), kind: 'rewind' };
    return true;
  }
  tickTurn(dt) {
    if (!this.turn || this.paused) return null;
    const t = this.turn; t.elapsed = Math.min(t.duration, t.elapsed + dt);
    const u = t.duration ? t.elapsed / t.duration : 1, ease = u * u * (3 - 2 * u);
    const value = t.from + (t.to - t.from) * ease;
    if (u >= 1) this.turn = null;
    return value;
  }
  achieve(text) {
    if (this.phase !== 'active' || this.turn?.kind === 'rewind') return false;
    this.results[this.index] = text; this.phase = 'result-ready'; return true;
  }
  reveal() { if (this.phase !== 'result-ready' || this.busy || this.paused) return false; this.phase = 'feedback'; return true; }
  advance() { if (this.phase !== 'feedback' || this.busy || this.paused || this.index === this.count - 1) return false; this.index++; this.phase = 'active'; return true; }
}
