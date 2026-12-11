const {C,ue}=window.BridgeThree;
export function roundMaterials(K){
const worldMaterials = new Map();
K.root.traverse((o) => {
  if (!o.isMesh) return;
  for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
    if (m.color && !worldMaterials.has(m))
      worldMaterials.set(m, m.color.getHexString());
  }
  if (o.geometry.type === "BoxGeometry" && o.material.visible !== false) {
    const old = o.geometry,
      p = old.parameters;
    old.computeBoundingBox();
    const center = old.boundingBox.getCenter(new C());
    const w = p.width,
      h = p.height,
      d = p.depth;
    const radius = Math.min(w, h, d) * 0.16;
    const g = new ue(w, h, d, 2, 2, 2),
      v = g.attributes.position;
    for (let j = 0; j < v.count; j++) {
      let x = v.getX(j),
        y = v.getY(j),
        z = v.getZ(j);
      let qx = Math.max(-w / 2 + radius, Math.min(w / 2 - radius, x)),
        qy = Math.max(-h / 2 + radius, Math.min(h / 2 - radius, y)),
        qz = Math.max(-d / 2 + radius, Math.min(d / 2 - radius, z));
      let nx = x - qx,
        ny = y - qy,
        nz = z - qz,
        len = Math.hypot(nx, ny, nz) || 1;
      v.setXYZ(
        j,
        qx + (nx / len) * radius + center.x,
        qy + (ny / len) * radius + center.y,
        qz + (nz / len) * radius + center.z,
      );
      g.attributes.normal.setXYZ(j, nx / len, ny / len, nz / len);
    }
    o.geometry = g;
  }
});

return worldMaterials;
}
