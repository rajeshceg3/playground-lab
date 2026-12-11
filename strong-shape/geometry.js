const {C,Ee,Gt,Qt,es,ni,ns,rr,ue,yn}=window.BridgeThree;
export function createBridge(ri,sn){
var ng = new Ee({ color: 3033686, roughness: 0.4, metalness: 0.1 });
function Bl() {
  let i = new Qt(),
    t = new Gt(new ni(6, 1), ng);
  (t.position.set(0, -0.62, -0.2), i.add(t));
  let foam = new Gt(
    new ue(6, 0.06, 0.02),
    new Ee({ color: 5401468, roughness: 0.5 }),
  );
  foam.position.set(0, -0.15, -0.19);
  i.add(foam);
  let e = () => {
      let g = new Qt(),
        I = new Gt(
          new ue(1, 1.1, 0.5),
          new Ee({ color: 4864550, roughness: 0.95 }),
        );
      I.position.y = -0.55;
      let W = new Gt(
        new ue(1, 0.07, 0.52),
        new Ee({ color: 6969924, roughness: 0.9 }),
      );
      W.position.y = 0.035;
      g.add(I, W);
      let B = new Gt(
        new ue(1.004, 0.15, 0.504),
        new Ee({ color: 6047280, roughness: 0.95 }),
      );
      B.position.y = -0.3;
      g.add(B);
      let B2 = new Gt(
        new ue(1.004, 0.12, 0.504),
        new Ee({ color: 4072733, roughness: 0.95 }),
      );
      B2.position.y = -0.62;
      g.add(B2);
      for (let P = 0; P < 4; P++) {
        let peb = new Gt(
          new ue(0.06, 0.045, 0.02),
          new Ee({ color: 9212770, roughness: 0.9 }),
        );
        peb.position.set(-0.32 + P * 0.21, -0.45 + (P % 2) * 0.16, 0.25);
        g.add(peb);
      }
      return (i.add(g), g);
    },
    n = e(),
    s = e();
  function r(g, I = 2.2) {
    ((n.scale.x = s.scale.x = I),
      (n.position.x = -(g + I / 2)),
      (s.position.x = g + I / 2));
  }
  r(0.95);
  {
    let hspec = [
      [-2.7, 1.5, 0.9, -3.1],
      [2.8, 1.9, 1.15, -3.5],
    ];
    for (let [hx, hr, hh2, hz] of hspec) {
      let hm = new Gt(
        new ns(0.001, hr, hh2, 24),
        new Ee({ color: 2760725, roughness: 1 }),
      );
      hm.position.set(hx, hh2 / 2 - 0.14, hz);
      i.add(hm);
    }
    let moon = new Gt(
      new ns(0.26, 0.26, 0.03, 28),
      new Ee({
        color: 15260870,
        emissive: 15260870,
        emissiveIntensity: 0.5,
        roughness: 0.85,
      }),
    );
    moon.rotation.x = Math.PI / 2;
    moon.position.set(2.3, 2.15, -3.4);
    i.add(moon);
    for (let [tx, tz, ts] of [
      [-2.55, -0.55, 1],
      [2.45, -0.65, 0.8],
    ]) {
      let trk = new Gt(new ns(0.035, 0.05, 0.26, 8), sn.wood);
      trk.position.set(tx, 0.07 + 0.13 * ts, tz);
      trk.scale.setScalar(ts);
      let fol = new Gt(
        new ns(0.001, 0.24, 0.55, 8),
        new Ee({ color: 4864558, roughness: 1 }),
      );
      fol.position.set(tx, 0.07 + 0.42 * ts, tz);
      fol.scale.setScalar(ts);
      i.add(trk, fol);
    }
    let rk1 = new Gt(
      new ue(0.13, 0.09, 0.11),
      new Ee({ color: 7040329, roughness: 0.95 }),
    );
    rk1.rotation.z = 0.35;
    rk1.position.set(-1.15, -0.08, 0.3);
    i.add(rk1);
    let rk2 = new Gt(
      new ue(0.08, 0.06, 0.08),
      new Ee({ color: 7040329, roughness: 0.95 }),
    );
    rk2.rotation.z = -0.25;
    rk2.position.set(1.2, -0.12, 0.28);
    i.add(rk2);
  }
  let a = new Qt(),
    o = 9,
    c = [];
  for (let g = 0; g < o; g++) {
    let I = new Gt(new ue(0.24, 0.07, 0.34), sn.wood);
    let sm = new Gt(
      new ue(0.014, 0.072, 0.344),
      new Ee({ color: 4865064, roughness: 1 }),
    );
    sm.position.x = 0.113;
    let lp = new Gt(new ue(0.244, 0.016, 0.022), sn.dark);
    lp.position.set(0, 0.042, 0.168);
    I.add(sm, lp);
    (a.add(I), c.push(I));
  }
  ((a.visible = !1), i.add(a));
  let l = 1.9;
  function h(g) {
    for (let I = 0; I < o; I++) {
      let W = (I + 0.5) / o,
        J = -l / 2 + W * l,
        q = -g * 0.22 * Math.sin(Math.PI * W),
        dt = (-g * 0.22 * Math.PI * Math.cos(Math.PI * W)) / l;
      (c[I].position.set(J, q + 0.06, 0), (c[I].rotation.z = Math.atan(dt)));
    }
  }
  h(0);
  let f = new Qt(),
    d = new Gt(
      new ue(0.34, 0.12, 0.2),
      new Ee({ color: 14263135, roughness: 0.4, metalness: 0.3 }),
    );
  d.position.y = 0.105;
  let tl = new Gt(
    new ue(0.12, 0.1, 0.2),
    new Ee({ color: 14263135, roughness: 0.4, metalness: 0.3 }),
  );
  tl.position.set(-0.19, 0.112, 0);
  tl.rotation.z = 0.26;
  let hd = new Gt(
    new ue(0.13, 0.06, 0.19),
    new Ee({ color: 14263135, roughness: 0.4, metalness: 0.3 }),
  );
  hd.position.set(0.2, 0.112, 0);
  hd.rotation.z = -0.2;
  let gr = new Gt(new ue(0.02, 0.06, 0.15), sn.dark);
  gr.position.set(0.256, 0.085, 0);
  let p = new Gt(
    new ns(0.1, 0.14, 0.12, 4),
    new Ee({ color: 15784360, roughness: 0.5 }),
  );
  p.rotation.y = Math.PI / 4;
  p.scale.set(0.85, 1, 0.95);
  p.position.set(-0.05, 0.22, 0);
  let wsh = new Gt(
    new ue(0.02, 0.07, 0.16),
    new Ee({ color: 2759680, roughness: 0.2, metalness: 0.4 }),
  );
  wsh.position.set(0.05, 0.21, 0);
  wsh.rotation.z = -0.22;
  let hl1 = new Gt(new ue(0.025, 0.035, 0.035), sn.amber);
  hl1.position.set(0.25, 0.1, 0.06);
  let hl2 = hl1.clone();
  hl2.position.z = -0.06;
  let _ = new ns(0.065, 0.065, 0.05, 16);
  _.rotateX(Math.PI / 2);
  let v = new Gt(_, sn.dark);
  v.position.set(-0.12, 0.065, 0.1);
  let m = new Gt(_, sn.dark);
  m.position.set(0.12, 0.065, 0.1);
  let u = v.clone();
  u.position.z = -0.1;
  let w = m.clone();
  w.position.z = -0.1;
  let hb = new Gt(_, sn.cream);
  hb.scale.set(0.55, 0.55, 1.32);
  hb.position.set(-0.12, 0.065, 0.1);
  let hb2 = hb.clone();
  hb2.position.x = 0.12;
  let hb3 = hb.clone();
  hb3.position.z = -0.1;
  let hb4 = hb.clone();
  hb4.position.set(0.12, 0.065, -0.1);
  let fg = new ns(0.086, 0.086, 0.058, 14, 1, true, Math.PI / 2, Math.PI);
  fg.rotateX(Math.PI / 2);
  let fdm = new Ee({
    color: 14263135,
    roughness: 0.4,
    metalness: 0.3,
    side: 2,
  });
  let fd1 = new Gt(fg, fdm);
  fd1.position.set(-0.12, 0.078, 0.1);
  let fd2 = fd1.clone();
  fd2.position.x = 0.12;
  let fd3 = fd1.clone();
  fd3.position.z = -0.1;
  let fd4 = fd1.clone();
  fd4.position.set(0.12, 0.078, -0.1);
  let spg = new ue(0.085, 0.016, 0.074);
  let sp1 = new Gt(spg, sn.dark);
  sp1.position.set(-0.12, 0.065, 0.1);
  let sp2 = new Gt(spg, sn.dark);
  sp2.rotation.z = Math.PI / 2;
  sp2.position.set(-0.12, 0.065, 0.1);
  let sp3 = sp1.clone();
  sp3.position.set(0.12, 0.065, 0.1);
  let sp4 = sp2.clone();
  sp4.position.set(0.12, 0.065, 0.1);
  let sp5 = sp1.clone();
  sp5.position.set(-0.12, 0.065, -0.1);
  let sp6 = sp2.clone();
  sp6.position.set(-0.12, 0.065, -0.1);
  let sp7 = sp1.clone();
  sp7.position.set(0.12, 0.065, -0.1);
  let sp8 = sp2.clone();
  sp8.position.set(0.12, 0.065, -0.1);
  (f.add(
    d,
    tl,
    hd,
    gr,
    p,
    wsh,
    hl1,
    hl2,
    v,
    m,
    u,
    w,
    hb,
    hb2,
    hb3,
    hb4,
    fd1,
    fd2,
    fd3,
    fd4,
    sp1,
    sp2,
    sp3,
    sp4,
    sp5,
    sp6,
    sp7,
    sp8,
  ),
    f.position.set(-2.2, 0.07, 0),
    i.add(f));
  let E = new Qt(),
    M = new ue(0.5, 0.075, 0.075),
    F = [];
  for (let g = 0; g < 6; g++) {
    let I = new Gt(M, sn.brass);
    (F.push(I), E.add(I));
  }
  let gg = new ue(0.1, 0.1, 0.03),
    Gs = [],
    Ps = [];
  for (let g = 0; g < 7; g++) {
    let I = new Gt(gg, sn.cream);
    I.rotation.z = Math.PI / 4;
    (Gs.push(I), E.add(I));
  }
  for (let g = 0; g < 4; g++) {
    let I = new Gt(new ue(0.024, 0.15, 0.024), sn.brass);
    (Ps.push(I), E.add(I));
  }
  let rl = new Gt(new ue(1.94, 0.022, 0.022), sn.brass);
  E.add(rl);
  ((E.visible = !1), i.add(E));
  function T(g) {
    let W = g / 3,
      J = 0.24,
      q = 0;
    for (let dt = 0; dt < 3; dt++) {
      let nt = -g / 2 + dt * W;
      for (let [lt, Ot] of [
        [
          [nt, 0],
          [nt + W / 2, -J],
        ],
        [
          [nt + W / 2, -J],
          [nt + W, 0],
        ],
      ]) {
        let j = Ot[0] - lt[0],
          ft = Ot[1] - lt[1],
          wt = Math.hypot(j, ft),
          Tt = F[q++];
        (Tt.position.set((lt[0] + Ot[0]) / 2, (lt[1] + Ot[1]) / 2 + 0.02, 0),
          (Tt.rotation.z = Math.atan2(ft, j)),
          (Tt.scale.x = wt / 0.5));
      }
    }
    for (let dt = 0; dt < 4; dt++)
      Gs[dt].position.set(-g / 2 + dt * W, 0.02, 0);
    for (let dt = 0; dt < 3; dt++)
      Gs[4 + dt].position.set(-g / 2 + W / 2 + dt * W, -J + 0.02, 0);
    for (let dt = 0; dt < 4; dt++)
      Ps[dt].position.set(-g / 2 + dt * W, 0.165, -0.145);
    ((rl.scale.x = (g + 0.04) / 1.94), rl.position.set(0, 0.245, -0.145));
  }
  T(l);
  let A = new Qt(),
    U = [];
  for (let g = 0; g < 7; g++) {
    let I = new Gt(new ue(0.38, 0.16, 0.3), sn.stone),
      W = Math.PI * (0.15 + 0.7 * (g / 6));
    g === 3 && ((I.material = sn.cream), I.scale.set(1.12, 1.3, 1.02));
    ((I.userData.home = {
      x: Math.cos(W) * 0.954,
      y: Math.sin(W) * 0.954 - 0.95,
      rot: W - Math.PI / 2,
    }),
      A.add(I),
      U.push(I));
  }
  ((A.visible = !1), i.add(A));
  let S = new Qt(),
    y = [-0.9, 0.9].map((g) => {
      let I = new Gt(new ue(0.09, 0.95, 0.09), sn.stone);
      I.position.set(g, 0.475, 0);
      let cap = new Gt(new ue(0.15, 0.06, 0.15), sn.dark);
      cap.position.y = 0.5;
      I.add(cap);
      if (g < 0) {
        let bar = new Gt(new ue(1.86, 0.055, 0.12), sn.stone);
        bar.position.set(0.9, 0.505, 0);
        I.add(bar);
      }
      let anc = new Gt(new ue(0.11, 0.17, 0.15), sn.stone);
      anc.position.set(Math.sign(g) * 0.2, -0.345, 0);
      I.add(anc);
      return (S.add(I), I);
    }),
    R = new es([
      new C(-1.1, 0.12, 0),
      new C(-0.9, 0.92, 0),
      new C(0, 0.3, 0),
      new C(0.9, 0.92, 0),
      new C(1.1, 0.12, 0),
    ]),
    H = new Gt(new rr(R, 32, 0.034, 6), sn.brass);
  S.add(H);
  let O = new Gt(new ue(1.85, 0.06, 0.3), sn.wood);
  (O.position.set(0, 0.06, 0), S.add(O));
  let X = [];
  for (let g = 0; g < 7; g++) {
    let I = 0.3 + 0.4 * (g / 6),
      W = R.getPoint(I),
      J = W.y,
      q = 0.09,
      dt = new Gt(new ue(0.027, Math.max(0.05, J - q), 0.027), sn.brass);
    (dt.position.set(W.x, (J + q) / 2, 0), X.push(dt), S.add(dt));
  }
  ((S.visible = !1),
    S.children.forEach((g) => {
      g.userData.baseScale = g.scale.clone();
    }),
    i.add(S));
  let Z = new Qt();
  function k(g) {
    let I = new Gt(new ue(g, 0.06, 0.06), sn.brass);
    return (I.geometry.translate(g / 2, 0, 0), I);
  }
  let tt = new Qt(),
    V = k(0.6),
    rt = new Qt();
  rt.position.x = 0.6;
  let ut = k(0.6);
  ut.rotation.z = Math.PI / 2;
  let vt = new Qt();
  vt.position.y = 0.6;
  let Lt = k(0.6);
  Lt.rotation.z = Math.PI;
  let Jt = new Qt(),
    Y = k(0.6);
  ((Y.rotation.z = -Math.PI / 2),
    rt.add(ut),
    vt.add(Lt),
    (vt.position.x = 0),
    tt.add(V),
    Z.add(tt),
    Z.remove(tt));
  let Q = new Qt(),
    mt = k(0.6);
  Q.add(mt);
  let it = new Qt();
  it.position.set(0.6, 0, 0);
  let Et = k(0.6);
  ((Et.rotation.z = Math.PI / 2), it.add(Et), Q.add(it));
  let At = new Qt();
  At.position.set(0.6, 0.6, 0);
  let Dt = k(0.6);
  ((Dt.rotation.z = Math.PI), At.add(Dt), Q.add(At));
  let Kt = new Qt();
  Kt.position.set(0, 0.6, 0);
  let Bt = k(0.6);
  ((Bt.rotation.z = -Math.PI / 2),
    Kt.add(Bt),
    Q.add(Kt),
    Q.position.set(-0.95, 0.35, 0),
    Z.add(Q));
  let se = new yn({ visible: !1 }),
    L = new Gt(new ue(0.9, 0.9, 0.4), se);
  (L.position.set(-0.65, 0.65, 0), Z.add(L));
  let he = new Qt(),
    zt = k(0.66);
  he.add(zt);
  let Ft = new Qt();
  Ft.position.set(0.66, 0, 0);
  let St = k(0.66);
  ((St.rotation.z = (2 * Math.PI) / 3), Ft.add(St), he.add(Ft));
  let Yt = new Qt();
  Yt.position.set(0.33, 0.66 * Math.sin(Math.PI / 3), 0);
  let Mt = k(0.66);
  ((Mt.rotation.z = -(2 * Math.PI) / 3),
    Yt.add(Mt),
    he.add(Yt),
    he.position.set(0.45, 0.35, 0),
    Z.add(he));
  let b = new Gt(new ue(0.9, 0.8, 0.4), se);
  return (
    b.position.set(0.78, 0.62, 0),
    Z.add(b),
    (Z.visible = !1),
    i.add(Z),
    (i.visible = !1),
    ri.add(i),
    {
      root: i,
      water: t,
      bankL: n,
      bankR: s,
      plank: a,
      segs: c,
      setSag: h,
      setSpan: r,
      car: f,
      truss: E,
      layTruss: T,
      arch: A,
      stones: U,
      susp: S,
      lab: Z,
      square: Q,
      tri: he,
      sqHit: L,
      triHit: b,
      get span() {
        return l;
      },
      set span(g) {
        ((l = g), h(0));
      },
    }
  );
}
var K = Bl();
K.root.traverse((g) => {
  g.isMesh && ((g.castShadow = !0), (g.receiveShadow = !0));
});
K.sqHit.castShadow = K.triHit.castShadow = !1;

return K;
}
