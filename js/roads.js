import * as THREE from 'three';
import { getTextures } from './textures.js';

export const ROAD_Y_OFFSET = 0.14;
export const SIDEWALK_Y_OFFSET = 0.28;

const markingMat = new THREE.MeshBasicMaterial({
  color: 0xf0ede2,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -3,
});

const curbMat = new THREE.MeshStandardMaterial({
  color: 0x7d7e7c,
  roughness: 0.9,
  metalness: 0.02,
});

const bridgeDeckMat = new THREE.MeshStandardMaterial({
  color: 0x676b70,
  roughness: 0.86,
  metalness: 0.05,
});

function appendRibbon(posArr, uvArr, idxArr, pts, halfW, yOffset, terrain, extraLiftFn) {
  if (pts.length < 2) return;
  const vBase = posArr.length / 3;
  let dist = 0;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i > 0) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    const pPrev = i > 0 ? pts[i - 1] : pts[i];
    const pNext = i < pts.length - 1 ? pts[i + 1] : pts[i];
    let dx = pNext[0] - pPrev[0];
    let dz = pNext[1] - pPrev[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const nx = -dz;
    const nz = dx;

    const lx = p[0] + nx * halfW;
    const lz = p[1] + nz * halfW;
    const rx = p[0] - nx * halfW;
    const rz = p[1] - nz * halfW;
    const extra = extraLiftFn ? extraLiftFn(i, pts.length) : 0;
    const yc = terrain.getHeight(p[0], p[1]) + yOffset + extra;
    const yl = extra > 0.2 ? yc : terrain.getHeight(lx, lz) + yOffset;
    const yr = extra > 0.2 ? yc : terrain.getHeight(rx, rz) + yOffset;

    posArr.push(lx, yl, lz);
    posArr.push(rx, yr, rz);
    const vCoord = dist * 0.16;
    uvArr.push(0, vCoord, 1, vCoord);
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = vBase + i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    idxArr.push(a, c, b);
    idxArr.push(b, c, d);
  }
}

/**
 * Real 3D vertical basalt curb face + bevel along both sides of asphalt where sidewalks meet the road.
 */
function appendCurbs(posArr, idxArr, pts, halfW, terrain) {
  if (pts.length < 2) return;
  const curbH = SIDEWALK_Y_OFFSET + 0.02;
  const botH = ROAD_Y_OFFSET - 0.03;

  for (const side of [-1, 1]) {
    const vBase = posArr.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const pPrev = i > 0 ? pts[i - 1] : pts[i];
      const pNext = i < pts.length - 1 ? pts[i + 1] : pts[i];
      let dx = pNext[0] - pPrev[0];
      let dz = pNext[1] - pPrev[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const nx = -dz * side;
      const nz = dx * side;

      const x = p[0] + nx * halfW;
      const z = p[1] + nz * halfW;
      const yt = terrain.getHeight(x, z);
      posArr.push(x, yt + botH, z);
      posArr.push(x, yt + curbH, z);
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const a = vBase + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (side > 0) {
        idxArr.push(a, b, c, b, d, c);
      } else {
        idxArr.push(a, c, b, b, c, d);
      }
    }
  }
}

function appendCenterDashes(posArr, idxArr, pts, terrain, yOffset, extraLiftFn) {
  const dashLen = 3.0;
  const gapLen = 4.0;
  const period = dashLen + gapLen;
  const hw = 0.085;
  let dist = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.2) continue;
    const ux = dx / segLen;
    const uz = dz / segLen;
    const nx = -uz;
    const nz = ux;

    let s = 0;
    while (s < segLen) {
      const mod = (dist + s) % period;
      if (mod < dashLen) {
        const endS = Math.min(segLen, s + (dashLen - mod));
        const ax = x0 + ux * s;
        const az = z0 + uz * s;
        const bx = x0 + ux * endS;
        const bz = z0 + uz * endS;
        const tA = (i + s / segLen) / (pts.length - 1);
        const tB = (i + endS / segLen) / (pts.length - 1);
        const liftA = extraLiftFn ? extraLiftFn(tA * (pts.length - 1), pts.length) : 0;
        const liftB = extraLiftFn ? extraLiftFn(tB * (pts.length - 1), pts.length) : 0;
        const ya = terrain.getHeight(ax, az) + yOffset + liftA;
        const yb = terrain.getHeight(bx, bz) + yOffset + liftB;
        const vBase = posArr.length / 3;
        posArr.push(
          ax + nx * hw, ya, az + nz * hw,
          ax - nx * hw, ya, az - nz * hw,
          bx + nx * hw, yb, bz + nz * hw,
          bx - nx * hw, yb, bz - nz * hw
        );
        idxArr.push(vBase, vBase + 2, vBase + 1, vBase + 1, vBase + 2, vBase + 3);
        s = endS + 0.01;
      } else {
        s += period - mod;
      }
    }
    dist += segLen;
  }
}

function appendCrosswalk(posArr, idxArr, pts, halfW, terrain, yOffset, atStart = true) {
  if (pts.length < 2) return;
  const p0 = atStart ? pts[0] : pts[pts.length - 1];
  const p1 = atStart ? pts[1] : pts[pts.length - 2];
  const dx = p1[0] - p0[0];
  const dz = p1[1] - p0[1];
  const len = Math.hypot(dx, dz);
  if (len < 12) return;
  const ux = dx / len;
  const uz = dz / len;
  const nx = -uz;
  const nz = ux;
  const cx = p0[0] + ux * 3.2;
  const cz = p0[1] + uz * 3.2;
  const barLen = 2.6;
  const barW = 0.48;
  const gap = 0.95;
  const usable = halfW * 2 - 1.2;
  const count = Math.max(2, Math.floor(usable / gap));
  for (let i = 0; i < count; i++) {
    const off = -usable * 0.5 + (i + 0.5) * (usable / count);
    const bx = cx + nx * off;
    const bz = cz + nz * off;
    const y = terrain.getHeight(bx, bz) + yOffset;
    const vBase = posArr.length / 3;
    posArr.push(
      bx - nx * barW * 0.5 - ux * barLen * 0.5, y, bz - nz * barW * 0.5 - uz * barLen * 0.5,
      bx + nx * barW * 0.5 - ux * barLen * 0.5, y, bz + nz * barW * 0.5 - uz * barLen * 0.5,
      bx + nx * barW * 0.5 + ux * barLen * 0.5, y, bz + nz * barW * 0.5 + uz * barLen * 0.5,
      bx - nx * barW * 0.5 + ux * barLen * 0.5, y, bz - nz * barW * 0.5 + uz * barLen * 0.5,
    );
    idxArr.push(vBase, vBase + 2, vBase + 1, vBase, vBase + 3, vBase + 2);
  }
}

export function buildRoadsMesh(roads, terrain, detailed = true) {
  if (!roads || !roads.length) return [];
  const tex = getTextures();

  const aPos = [], aUv = [], aIdx = [];
  const sPos = [], sUv = [], sIdx = [];
  const cPos = [], cIdx = [];
  const mPos = [], mIdx = [];
  const bPos = [], bUv = [], bIdx = [];

  for (const r of roads) {
    const pts = r.p;
    if (!pts || pts.length < 2) continue;
    const width = r.w || 6;
    if (!detailed && width < 5.5) continue;
    const sw = detailed ? (r.sw || 0) : 0;
    const isBridge = !!r.br;
    if (r.tn) continue;

    const liftFn = isBridge
      ? (i, n) => {
          const t = n > 1 ? i / (n - 1) : 0.5;
          return 2.8 + Math.sin(t * Math.PI) * 1.3;
        }
      : null;

    if (sw > 0 && !isBridge) {
      appendRibbon(sPos, sUv, sIdx, pts, width * 0.5 + sw, SIDEWALK_Y_OFFSET, terrain, null);
      if ((r.cls || 4) <= 2) {
        appendCurbs(cPos, cIdx, pts, width * 0.5 + 0.04, terrain);
      }
    }
    if (isBridge) {
      appendRibbon(bPos, bUv, bIdx, pts, width * 0.5 + (sw > 0 ? sw : 1.0), 0.1, terrain, liftFn);
      appendRibbon(aPos, aUv, aIdx, pts, width * 0.5, 0.34, terrain, liftFn);
    } else {
      appendRibbon(aPos, aUv, aIdx, pts, width * 0.5, ROAD_Y_OFFSET, terrain, null);
    }

    if (detailed && width >= 7.0) {
      appendCenterDashes(mPos, mIdx, pts, terrain, isBridge ? 0.38 : ROAD_Y_OFFSET + 0.035, liftFn);
      if (width >= 7.5 && !isBridge) {
        appendCrosswalk(mPos, mIdx, pts, width * 0.5, terrain, ROAD_Y_OFFSET + 0.04, true);
      }
    }
  }

  const meshes = [];
  const make = (pos, uv, idx, mat, recv = true) => {
    if (!pos.length || !idx.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = recv;
    meshes.push(mesh);
  };

  make(sPos, sUv, sIdx, tex.sidewalk, true);
  make(cPos, null, cIdx, curbMat, true);
  make(bPos, bUv, bIdx, bridgeDeckMat, true);
  make(aPos, aUv, aIdx, tex.asphalt, true);
  make(mPos, null, mIdx, markingMat, false);
  return meshes;
}
