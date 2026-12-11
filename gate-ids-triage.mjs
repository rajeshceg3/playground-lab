// Render + click triage for the ids the static gate could not trace.
// Reads the gate's JSON, writes one record per app:
//   absent   - no element with that id after load: a leftover in the markup
//   hidden   - exists but does not render at the app's own phone size
//   visible  - renders; then, if it is a control, one click is tried
//                wired            - the click changed something observable
//                listener-only    - a click listener exists, nothing observable moved
//                could-not-tell   - no listener found and nothing moved
//              a visible non-control (a container or a block of copy) is recorded
//              as such and not clicked.
// A click that changes nothing proves a control is not wired to anything
// observable. It does not prove the control is broken.
//
// Usage: node gate-ids-triage.mjs gate.json triage.json [minutes]
// Needs playwright and a Chrome binary; the gate runs it only if both are there.
import { chromium } from 'playwright';
import fs from 'fs';

const [, , gatePath, outPath, minutesArg] = process.argv;
if (!gatePath || !outPath) { console.error('usage: node gate-ids-triage.mjs gate.json triage.json [minutes]'); process.exit(2); }
const gate = JSON.parse(fs.readFileSync(gatePath, 'utf8'));
const apps = gate.filter((r) => !r.skipped && r.orphan && r.orphan.length);
const done = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : {};
const deadline = Date.now() + (Number(minutesArg || 8)) * 60 * 1000;
const CHROME = process.env.GATE_CHROME || '/usr/bin/google-chrome';

const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
for (const app of apps) {
  if (done[app.id]) continue;
  if (Date.now() > deadline) { console.log('time budget reached'); break; }
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 80)));
  try {
    await p.goto(app.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await p.waitForTimeout(1600);
  } catch (e) {
    done[app.id] = { url: app.url, error: 'load failed', ids: {} };
    fs.writeFileSync(outPath, JSON.stringify(done, null, 1));
    await ctx.close();
    continue;
  }
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Runtime.enable');

  const state = () => p.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    return {
      theme: document.documentElement.dataset.theme || '',
      cls: document.documentElement.className.slice(0, 60) + '|' + (document.body.className || '').slice(0, 60),
      bg: getComputedStyle(document.body).backgroundColor,
      open: [...document.querySelectorAll('dialog')].map((d) => (d.open ? 1 : 0)).join(''),
      panels: [...document.querySelectorAll('dialog, .modal, .panel, .sheet, aside')].filter(vis).length,
      scrollY: Math.round(scrollY),
      text: (document.body.innerText || '').length,
    };
  });

  const render = await p.evaluate((ids) => {
    const out = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) { out[id] = { state: 'absent' }; continue; }
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const vis = (typeof el.checkVisibility === 'function')
        ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
        : (cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0');
      const tag = el.tagName.toLowerCase();
      const control = ['button', 'a', 'input', 'select', 'textarea', 'summary'].includes(tag)
        || el.getAttribute('role') === 'button' || !!el.onclick;
      out[id] = {
        state: vis && r.width > 0 && r.height > 0 ? 'visible' : 'hidden',
        tag, control,
        text: (el.textContent || '').trim().slice(0, 30),
        rect: [Math.round(r.width), Math.round(r.height)],
        inDialog: !!el.closest('dialog'),
      };
    }
    return out;
  }, app.orphan);

  const ids = {};
  for (const id of app.orphan) {
    const r0 = render[id];
    if (!r0 || r0.state !== 'visible' || !r0.control) { ids[id] = { ...r0 }; continue; }
    const before = await state();
    let own = [], ancestorClick = false;
    try {
      const { result } = await cdp.send('Runtime.evaluate', { expression: `document.getElementById(${JSON.stringify(id)})` });
      const L = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
      own = (L.listeners || []).map((l) => l.type);
      for (let hop = 1; hop < 8; hop++) {
        const a = await cdp.send('Runtime.evaluate', { expression: `document.getElementById(${JSON.stringify(id)})${'.parentElement'.repeat(hop)}` });
        if (!a.result || !a.result.objectId) break;
        const AL = await cdp.send('DOMDebugger.getEventListeners', { objectId: a.result.objectId });
        if ((AL.listeners || []).some((l) => l.type === 'click')) { ancestorClick = true; break; }
      }
    } catch (e) { /* listener probe is best effort */ }
    try { await p.evaluate((i) => { const el = document.getElementById(i); if (el) el.click(); }, id); } catch (e) { /* ignore */ }
    await p.waitForTimeout(700);
    const after = await state();
    const moved = JSON.stringify(before) !== JSON.stringify(after);
    const any = own.length > 0 || ancestorClick;
    ids[id] = {
      ...r0,
      verdict: moved ? 'wired' : (any ? 'listener-only' : 'could-not-tell'),
      listeners: own.slice(0, 4),
      ancestorClick,
    };
  }
  done[app.id] = { url: app.url, errors: errs.slice(0, 3), ids };
  fs.writeFileSync(outPath, JSON.stringify(done, null, 1));
  console.log(app.id, Object.entries(ids).map(([k, v]) => `${k}:${v.verdict || v.state}`).join(' '));
  await ctx.close();
}
await b.close();
console.log('triaged', Object.keys(done).length, 'of', apps.length, 'apps');
