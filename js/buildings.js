import * as THREE from 'three';
import { getTextures, FACADE_METRICS } from './textures.js';

const WALL_TINTS = {
  private_house:  [[1.0, 0.96, 0.90], [0.95, 0.89, 0.80], [0.98, 0.92, 0.85], [0.92, 0.83, 0.75]],
  old_balcony:    [[1.0, 0.94, 0.84], [0.95, 0.86, 0.72], [0.92, 0.79, 0.68], [0.97, 0.92, 0.84]],
  soviet_panel:   [[0.96, 0.96, 0.95], [0.90, 0.91, 0.90], [0.95, 0.92, 0.88], [0.87, 0.89, 0.88]],
  kombinati_tufa: [[1.0, 0.94, 0.90], [0.96, 0.88, 0.82], [0.98, 0.86, 0.80]],
  brick_4_5:      [[1.0, 0.95, 0.88], [0.94, 0.86, 0.78], [0.98, 0.88, 0.78], [0.90, 0.82, 0.74]],
  soviet_9:       [[0.96, 0.96, 0.94], [0.90, 0.91, 0.90], [0.94, 0.90, 0.86]],
  modern_apt:     [[0.98, 0.98, 0.97], [0.92, 0.94, 0.96], [0.96, 0.93, 0.89]],
  school_civic:   [[1.0, 0.97, 0.90], [0.94, 0.89, 0.80]],
  warehouse:      [[0.94, 0.95, 0.97], [0.88, 0.89, 0.90]],
};

const ROOF_TINTS = {
  tile:  [[0.96, 0.86, 0.80], [0.88, 0.76, 0.70], [1.0, 0.90, 0.82]],
  metal: [[0.85, 0.88, 0.92], [0.76, 0.82, 0.78], [0.90, 0.84, 0.80]],
  flat:  [[0.92, 0.92, 0.90], [0.85, 0.85, 0.84]],
};

const balconyMat = new THREE.MeshStandardMaterial({
  color: 0x6f5540,
  roughness: 0.82,
  metalness: 0.12,
});

// Iconic Gori Stalin Ave painted teal-green balcony parapet bands (verified in Wikimedia photos)
const tealBalconyMat = new THREE.MeshStandardMaterial({
  color: 0x1f7276,
  roughness: 0.78,
  metalness: 0.08,
});

const concreteBalconyMat = new THREE.MeshStandardMaterial({
  color: 0xaab0ad,
  roughness: 0.88,
  metalness: 0.04,
});

function signedAreaXZ(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a * 0.5;
}

function appendWallQuad(bk, x0, z0, x1, z1, yBot, yTop, uMax, vMin, vMax, r, g, b, botDim = 0.90) {
  const vBase = bk.pos.length / 3;
  bk.pos.push(x0, yBot, z0, x1, yBot, z1, x1, yTop, z1, x0, yTop, z0);
  bk.uv.push(0, vMin, uMax, vMin, uMax, vMax, 0, vMax);
  bk.col.push(
    r * botDim, g * botDim, b * botDim,
    r * botDim, g * botDim, b * botDim,
    r, g, b,
    r, g, b
  );
  // Outward-facing CCW winding in right-handed (x east, y up, z south) for CW XZ ring
  bk.idx.push(vBase, vBase + 2, vBase + 1, vBase, vBase + 3, vBase + 2);
}

function appendBoxQuad(pos, norm, idx, cx, cy, cz, ux, uz, nx, nz, halfW, h, depth) {
  const fx = nx * depth;
  const fz = nz * depth;
  const wx = ux * halfW;
  const wz = uz * halfW;
  const vb = pos.length / 3;
  pos.push(
    cx - wx + fx, cy,     cz - wz + fz,
    cx + wx + fx, cy,     cz + wz + fz,
    cx + wx + fx, cy + h, cz + wz + fz,
    cx - wx + fx, cy + h, cz - wz + fz,
  );
  for (let k = 0; k < 4; k++) norm.push(nx, 0, nz);
  idx.push(vb, vb + 1, vb + 2, vb, vb + 2, vb + 3);
  const vb2 = pos.length / 3;
  pos.push(
    cx - wx,      cy, cz - wz,
    cx + wx,      cy, cz + wz,
    cx + wx + fx, cy, cz + wz + fz,
    cx - wx + fx, cy, cz - wz + fz,
  );
  for (let k = 0; k < 4; k++) norm.push(0, -1, 0);
  idx.push(vb2, vb2 + 2, vb2 + 1, vb2, vb2 + 3, vb2 + 2);
  const vb3 = pos.length / 3;
  pos.push(
    cx - wx,      cy,     cz - wz,
    cx - wx + fx, cy,     cz - wz + fz,
    cx - wx + fx, cy + h, cz - wz + fz,
    cx - wx,      cy + h, cz - wz,
  );
  for (let k = 0; k < 4; k++) norm.push(-ux, 0, -uz);
  idx.push(vb3, vb3 + 1, vb3 + 2, vb3, vb3 + 2, vb3 + 3);
  const vb4 = pos.length / 3;
  pos.push(
    cx + wx + fx, cy,     cz + wz + fz,
    cx + wx,      cy,     cz + wz,
    cx + wx,      cy + h, cz + wz,
    cx + wx + fx, cy + h, cz + wz + fz,
  );
  for (let k = 0; k < 4; k++) norm.push(ux, 0, uz);
  idx.push(vb4, vb4 + 1, vb4 + 2, vb4, vb4 + 2, vb4 + 3);
}

/**
 * Build merged 1:1 metric-UV PBR building meshes grouped by Gori archetype + roof type.
 * - Separates foundation skirts (`minY-2.5 .. maxY`) into `plinth` so slopes never distort windows.
 * - Splits ground-floor `shopfront` (`maxY .. maxY+3.4m`) ONLY on multi-story urban buildings.
 * - Adds 0.35m eave overhang on pitched roofs and 0.55m parapet rim on flat roofs.
 */
export function buildBuildingsMeshes(buildings, terrain, detailed = true, isExcluded = null) {
  if (!buildings || !buildings.length) return [];
  const tex = getTextures();

  const wBuckets = {};
  for (const k of Object.keys(tex.facades)) wBuckets[k] = { pos: [], uv: [], col: [], idx: [] };
  const plinthBucket = { pos: [], uv: [], col: [], idx: [] };
  const rBuckets = {};
  for (const k of Object.keys(tex.roofs)) rBuckets[k] = { pos: [], uv: [], col: [], idx: [] };

  const balWood = { pos: [], norm: [], idx: [] };
  const balConc = { pos: [], norm: [], idx: [] };
  const balTeal = { pos: [], norm: [], idx: [] };

  for (const b of buildings) {
    let ring = b.p;
    if (!ring || ring.length < 3) continue;

    if (isExcluded) {
      let cx = 0, cz = 0;
      for (let i = 0; i < ring.length; i++) { cx += ring[i][0]; cz += ring[i][1]; }
      cx /= ring.length; cz /= ring.length;
      if (isExcluded(cx, cz)) continue;
    }

    if (signedAreaXZ(ring) < 0) ring = ring.slice().reverse();

    const h = b.h || 6.5;
    const seed = b.s || 0;
    const arch = detailed
      ? (tex.facades[b.a] ? b.a : (h >= 12.5 ? 'soviet_panel' : 'private_house'))
      : 'private_house';
    const rfKey = detailed
      ? (tex.roofs[b.rf] ? b.rf : (h >= 12 ? 'flat' : 'tile'))
      : 'flat';

    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < ring.length; i++) {
      const y = terrain.getHeight(ring[i][0], ring[i][1]);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const baseY = minY - 2.5;
    const topY = maxY + h;

    const wb = wBuckets[arch];
    const shopBk = wBuckets.shopfront;
    const wtList = WALL_TINTS[arch] || WALL_TINTS.private_house;
    const [wr, wg, wbC] = wtList[seed % wtList.length];

    const m = FACADE_METRICS[arch] || FACADE_METRICS.private_house;
    const sm = FACADE_METRICS.shopfront;
    const hasShopGround = detailed && h >= 9.0 && (
      arch === 'brick_4_5' || arch === 'kombinati_tufa' || arch === 'old_balcony' || arch === 'modern_apt'
    );
    const shopH = hasShopGround ? sm.tileH : 0;
    const upperStart = maxY + shopH;
    const upperH = Math.max(0.5, topY - upperStart);
    const upperV = upperH / m.tileH;

    // Centroid for eave overhang
    let rcx = 0, rcz = 0;
    for (const [x, z] of ring) { rcx += x; rcz += z; }
    rcx /= ring.length; rcz /= ring.length;

    const useTealBal = (arch === 'brick_4_5' || arch === 'soviet_panel') && (seed % 5 === 0);

    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i];
      const [x1, z1] = ring[(i + 1) % ring.length];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen < 0.3) continue;

      // 1) Underground/slope foundation plinth skirt (prevents slope stretching!)
      const pU = edgeLen / 4.0;
      const pV = (maxY - baseY) / 3.0;
      appendWallQuad(plinthBucket, x0, z0, x1, z1, baseY, maxY, pU, 0, pV, 0.92, 0.90, 0.86, 0.78);

      // 2) Optional ground-floor Georgian shopfront strip (3.4m tall, exact bay count)
      if (hasShopGround && edgeLen >= 5.5) {
        const sbays = Math.max(1, Math.round(edgeLen / sm.bayW));
        const su = sbays / sm.cols;
        appendWallQuad(shopBk, x0, z0, x1, z1, maxY, upperStart, su, 0, 1.0, 1.0, 1.0, 1.0, 0.92);
      } else if (hasShopGround) {
        // Narrow return wall uses upper facade cleanly
        const ub = Math.max(1, Math.round(edgeLen / m.bayW));
        appendWallQuad(wb, x0, z0, x1, z1, maxY, upperStart, ub / m.cols, 0, shopH / m.tileH, wr, wg, wbC, 0.88);
      }

      // 3) Upper floors with exact 1:1 metric UV bay snapping
      const bays = Math.max(1, Math.round(edgeLen / m.bayW));
      const uMax = bays / m.cols;
      appendWallQuad(wb, x0, z0, x1, z1, upperStart, topY, uMax, 0, upperV, wr, wg, wbC, 0.92);

      // 4) 3D balconies / Stalin Ave teal loggia bands
      if (detailed && edgeLen >= 6.5 && h >= 5.8 && (
        arch === 'old_balcony' || arch === 'brick_4_5' || arch === 'kombinati_tufa' || arch === 'soviet_9' || arch === 'soviet_panel'
      )) {
        const ux = dx / edgeLen;
        const uz = dz / edgeLen;
        const nx = uz;
        const nz = -ux;
        const floors = Math.max(1, Math.floor(h / 3.1));
        const bucket = arch === 'old_balcony' ? balWood : (useTealBal ? balTeal : balConc);
        const maxFl = Math.min(floors - 1, arch === 'old_balcony' ? 2 : (arch === 'soviet_9' ? 8 : 4));
        const midX = (x0 + x1) * 0.5;
        const midZ = (z0 + z1) * 0.5;
        for (let fl = 1; fl <= maxFl; fl++) {
          const by = maxY + fl * 3.1;
          if (by + 1.0 > topY) break;
          if (useTealBal && edgeLen >= 12) {
            // Iconic continuous horizontal balcony parapet band (like Stalin Ave real photo!)
            appendBoxQuad(bucket.pos, bucket.norm, bucket.idx, midX, by, midZ, ux, uz, nx, nz, edgeLen * 0.48, 0.96, 0.62);
          } else {
            if ((arch === 'soviet_panel' || arch === 'soviet_9' || arch === 'brick_4_5') && (fl + seed + i) % 2 === 0 && edgeLen < 12) continue;
            const bw = Math.min(1.4, edgeLen * 0.20);
            appendBoxQuad(bucket.pos, bucket.norm, bucket.idx, midX, by, midZ, ux, uz, nx, nz, bw, 0.92, arch === 'old_balcony' ? 0.72 : 0.56);
          }
        }
      }

      // 5) Flat-roof parapet rim (0.55m tall) so buildings have real crisp silhouettes
      if (detailed && rfKey === 'flat' && edgeLen >= 3.0) {
        const ux = dx / edgeLen;
        const uz = dz / edgeLen;
        const nx = uz;
        const nz = -ux;
        appendBoxQuad(balConc.pos, balConc.norm, balConc.idx, (x0 + x1) * 0.5, topY, (z0 + z1) * 0.5, ux, uz, nx, nz, edgeLen * 0.5, 0.52, -0.35);
      }
    }

    // Roof
    const rb = rBuckets[rfKey];
    const rtList = ROOF_TINTS[rfKey] || ROOF_TINTS.flat;
    const [rr, rg, rbC] = rtList[(seed * 3 + 1) % rtList.length];

    if (detailed && h < 12 && ring.length >= 4 && ring.length <= 10 && rfKey !== 'flat') {
      const ridgeH = Math.min(2.6, Math.max(1.2, h * 0.24));
      const vApex = rb.pos.length / 3;
      rb.pos.push(rcx, topY + ridgeH, rcz);
      rb.uv.push(0.5, 0.5);
      rb.col.push(rr * 1.06, rg * 1.06, rbC * 1.06);
      const eavePad = 0.35;
      for (let i = 0; i < ring.length; i++) {
        const [x0, z0] = ring[i];
        const [x1, z1] = ring[(i + 1) % ring.length];
        const d0 = Math.hypot(x0 - rcx, z0 - rcz) || 1;
        const d1 = Math.hypot(x1 - rcx, z1 - rcz) || 1;
        const ex0 = x0 + ((x0 - rcx) / d0) * eavePad;
        const ez0 = z0 + ((z0 - rcz) / d0) * eavePad;
        const ex1 = x1 + ((x1 - rcx) / d1) * eavePad;
        const ez1 = z1 + ((z1 - rcz) / d1) * eavePad;
        const vb = rb.pos.length / 3;
        rb.pos.push(ex0, topY - 0.08, ez0, ex1, topY - 0.08, ez1);
        rb.uv.push((ex0 - rcx) * 0.22, (ez0 - rcz) * 0.22, (ex1 - rcx) * 0.22, (ez1 - rcz) * 0.22);
        rb.col.push(rr, rg, rbC, rr, rg, rbC);
        rb.idx.push(vb, vApex, vb + 1);
      }
    } else {
      const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
      let tris;
      try {
        tris = THREE.ShapeUtils.triangulateShape(contour, []);
      } catch {
        continue;
      }
      if (!tris || !tris.length) continue;
      const vb = rb.pos.length / 3;
      for (const [x, z] of ring) {
        rb.pos.push(x, topY, z);
        rb.uv.push(x * 0.14, z * 0.14);
        rb.col.push(rr, rg, rbC);
      }
      for (const [a, b2, c] of tris) {
        rb.idx.push(vb + a, vb + c, vb + b2);
      }

      if (detailed && arch === 'soviet_9' && h >= 21) {
        const pw = 2.4, pd = 2.2, ph = 3.0;
        const faces = [
          [[-pw, 0,  pd], [ pw, 0,  pd], [ pw, ph,  pd], [-pw, ph,  pd], [ 0, 0,  1]],
          [[ pw, 0, -pd], [-pw, 0, -pd], [-pw, ph, -pd], [ pw, ph, -pd], [ 0, 0, -1]],
          [[-pw, 0, -pd], [-pw, 0,  pd], [-pw, ph,  pd], [-pw, ph, -pd], [-1, 0,  0]],
          [[ pw, 0,  pd], [ pw, 0, -pd], [ pw, ph, -pd], [ pw, ph,  pd], [ 1, 0,  0]],
          [[-pw, ph,  pd], [ pw, ph,  pd], [ pw, ph, -pd], [-pw, ph, -pd], [0, 1,  0]],
        ];
        for (const [p0, p1, p2, p3, nrm] of faces) {
          const base = balConc.pos.length / 3;
          for (const p of [p0, p1, p2, p3]) {
            balConc.pos.push(rcx + p[0], topY + p[1], rcz + p[2]);
            balConc.norm.push(nrm[0], nrm[1], nrm[2]);
          }
          balConc.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  const out = [];
  const emitTextured = (bk, mat, castShadow) => {
    if (!bk.pos.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(bk.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(bk.col, 3));
    geo.setIndex(bk.idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    out.push(m);
  };

  for (const [k, bk] of Object.entries(wBuckets)) emitTextured(bk, tex.facades[k], detailed && k !== 'shopfront');
  emitTextured(plinthBucket, tex.plinth, false);
  for (const [k, bk] of Object.entries(rBuckets)) emitTextured(bk, tex.roofs[k], detailed);

  const emitBal = (bk, mat) => {
    if (!bk.pos.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(bk.norm, 3));
    geo.setIndex(bk.idx);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false;
    m.receiveShadow = true;
    out.push(m);
  };
  emitBal(balWood, balconyMat);
  emitBal(balConc, concreteBalconyMat);
  emitBal(balTeal, tealBalconyMat);
  return out;
}
