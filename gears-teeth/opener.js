
/* ---------- opener cover scene: modeled gear pair, crank and hoist stone ----------
   Drawn on plain canvas so it boots before and independently of the playground.
   Reduced motion draws one still frame and never animates. */
(() => {
  const cv = document.getElementById('openerStage');
  const ctx = cv.getContext('2d');
  const openerEl = document.getElementById('opener');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, raf = 0, ang = 0, last = 0, drawn = false;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ang);
  }

  /* toothed wheel path: trapezoid teeth on a root circle */
  function gearPath(r, teeth) {
    const tip = r, root = r * 0.84;
    const step = Math.PI * 2 / teeth;
    ctx.beginPath();
    let first = true;
    for (let i = 0; i < teeth; i++) {
      const a = i * step;
      const pts = [
        [a, root], [a + step * 0.26, root],
        [a + step * 0.36, tip], [a + step * 0.62, tip],
        [a + step * 0.72, root], [a + step, root],
      ];
      for (const [pa, pr] of pts) {
        const px = Math.cos(pa) * pr, py = Math.sin(pa) * pr;
        if (first) { ctx.moveTo(px, py); first = false; } else ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
  }

  /* one modeled gear: brass radial shading, rim light, spokes, hub */
  function gear(x, y, r, teeth, a, crank) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
    body.addColorStop(0, '#f6d392');
    body.addColorStop(0.45, '#d9a854');
    body.addColorStop(0.8, '#9c6a2c');
    body.addColorStop(1, '#6d4519');
    gearPath(r, teeth);
    ctx.fillStyle = body;
    ctx.shadowColor = 'rgba(0,0,0,.5)';
    ctx.shadowBlur = r * 0.14;
    ctx.shadowOffsetY = r * 0.05;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    /* rim light along the upper-left tooth tips */
    ctx.save();
    gearPath(r, teeth);
    ctx.clip();
    const rim = ctx.createLinearGradient(-r, -r, r * 0.6, r * 0.7);
    rim.addColorStop(0, 'rgba(255,232,180,.55)');
    rim.addColorStop(0.35, 'rgba(255,232,180,0)');
    ctx.fillStyle = rim;
    ctx.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
    /* tooth-root groove */
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(60,36,12,.5)';
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.stroke();
    /* spokes: five rounded bars, slightly darker than the face */
    const spoke = ctx.createLinearGradient(0, -r, 0, r);
    spoke.addColorStop(0, '#bd8636');
    spoke.addColorStop(1, '#7c4f1e');
    ctx.fillStyle = spoke;
    for (let i = 0; i < 5; i++) {
      const sa = i * Math.PI * 2 / 5 + 0.3;
      ctx.save();
      ctx.rotate(sa);
      const w = r * 0.13;
      roundRect(-w / 2, -r * 0.72, w, r * 0.6, w / 2);
      ctx.fill();
      ctx.restore();
    }
    /* hub */
    const hub = ctx.createRadialGradient(-r * 0.06, -r * 0.08, r * 0.02, 0, 0, r * 0.24);
    hub.addColorStop(0, '#f6d896');
    hub.addColorStop(0.7, '#a5712e');
    hub.addColorStop(1, '#5f3c16');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = hub;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.055, 0, Math.PI * 2);
    ctx.fillStyle = '#3a2408';
    ctx.fill();
    ctx.restore();
    /* crank handle on the drive wheel's face */
    if (crank) {
      const cr = r * 0.52;
      const px = Math.cos(0.7) * cr, py = Math.sin(0.7) * cr;
      ctx.strokeStyle = '#7c4f1e';
      ctx.lineWidth = r * 0.06;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(px, py);
      ctx.stroke();
      const knob = ctx.createRadialGradient(px - r * 0.03, py - r * 0.04, r * 0.02, px, py, r * 0.12);
      knob.addColorStop(0, '#f6d896');
      knob.addColorStop(1, '#7c4f1e');
      ctx.beginPath();
      ctx.arc(px, py, r * 0.11, 0, Math.PI * 2);
      ctx.fillStyle = knob;
      ctx.fill();
    }
    ctx.restore();
  }

  function roundRect(x, y, w, h, rad) {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /* the hanging stone the gears will lift: heavy, faceted, rope over the axle */
  function stone(x, y, s, sway) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    /* rope */
    ctx.strokeStyle = 'rgba(201,183,149,.8)';
    ctx.lineWidth = Math.max(1.5, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.9);
    ctx.lineTo(0, -s * 0.28);
    ctx.stroke();
    /* body: rough hexagon, granite shading */
    const g = ctx.createLinearGradient(-s * 0.5, -s * 0.4, s * 0.5, s * 0.6);
    g.addColorStop(0, '#8d8578');
    g.addColorStop(0.5, '#5d564b');
    g.addColorStop(1, '#35302a');
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, -s * 0.3);
    ctx.lineTo(s * 0.34, -s * 0.38);
    ctx.lineTo(s * 0.5, s * 0.05);
    ctx.lineTo(s * 0.3, s * 0.45);
    ctx.lineTo(-s * 0.36, s * 0.4);
    ctx.lineTo(-s * 0.52, -s * 0.02);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = s * 0.3;
    ctx.shadowOffsetY = s * 0.1;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    /* facet highlight */
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, -s * 0.3);
    ctx.lineTo(s * 0.05, -s * 0.36);
    ctx.lineTo(-s * 0.1, s * 0.05);
    ctx.closePath();
    ctx.fillStyle = 'rgba(220,210,190,.16)';
    ctx.fill();
    ctx.restore();
  }

  function draw(a) {
    ctx.clearRect(0, 0, W, H);
    if (W < 40 || H < 40) return;
    /* layout: drive gear left-of-centre, pinion upper right, stone below it */
    const portrait = H > W * 1.15;
    const bigR = Math.max(34, Math.min(H * (portrait ? 0.34 : 0.31), W * (portrait ? 0.3 : 0.26)));
    const cx = W * 0.46, cy = H * (portrait ? 0.58 : 0.5);
    const ratio = 0.55;
    const smallR = bigR * ratio;
    const meshA = -0.62; /* contact direction from the drive wheel */
    const d = bigR * 0.84 + smallR * 0.84; /* root circles tangent */
    const sx = cx + Math.cos(meshA) * d, sy = cy + Math.sin(meshA) * d;
    const smallAng = -(a * bigR / smallR) + Math.PI / 18 + 0.28;

    /* bench shadow */
    const benchY = Math.min(H * 0.9, cy + bigR * 1.28);
    const sh = ctx.createRadialGradient(cx, benchY, 4, cx, benchY, bigR * 1.9);
    sh.addColorStop(0, 'rgba(0,0,0,.42)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(cx, benchY);
    ctx.scale(1, 0.22);
    ctx.translate(-cx, -benchY);
    ctx.fillStyle = sh;
    ctx.fillRect(cx - bigR * 2.2, benchY - bigR * 2, bigR * 4.4, bigR * 4);
    ctx.restore();

    /* stone hangs from the pinion's axle line */
    const stoneS = bigR * 0.52;
    stone(sx + smallR * 0.1, sy + stoneS * 1.9, stoneS, reduced ? 0.12 : Math.sin(a * 2.2) * 0.05 + 0.08);

    gear(sx, sy, smallR, 12, smallAng, false);
    gear(cx, cy, bigR, 18, a, true);

    drawn = true;
    window.__cover = {
      drawn: true,
      dismissed: false,
      scale: +(bigR / H).toFixed(3),
      w: W, h: H,
    };
  }

  function tick(t) {
    if (!last) last = t;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    ang += dt * 0.45;
    draw(ang);
    raf = requestAnimationFrame(tick);
  }

  resize();
  addEventListener('resize', resize);
  if (!reduced) raf = requestAnimationFrame(tick);

  const startBtn = document.getElementById('openerStart');
  startBtn.focus({ preventScroll: true });
  startBtn.addEventListener('click', () => {
    cancelAnimationFrame(raf);
    if (window.__cover) window.__cover.dismissed = true;
    openerEl.classList.add('bye');
    setTimeout(() => openerEl.remove(), reduced ? 0 : 520);
  });
})();

