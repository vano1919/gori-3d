import * as THREE from 'three';
import { SIDEWALK_Y_OFFSET } from './roads.js';

const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 6.2, 6);
poleGeo.translate(0, 2.95, 0);

const bulbGeo = new THREE.SphereGeometry(0.20, 6, 6);
bulbGeo.translate(0, 6.1, 0);

const sigPoleGeo = new THREE.CylinderGeometry(0.08, 0.10, 4.6, 6);
sigPoleGeo.translate(0, 2.15, 0);

const sigBoxGeo = new THREE.BoxGeometry(0.34, 0.95, 0.28);
sigBoxGeo.translate(0, 4.05, 0);
const lensGeo = new THREE.SphereGeometry(0.085, 6, 6);

const bollardGeo = new THREE.SphereGeometry(0.26, 8, 7);
bollardGeo.translate(0, 0.20, 0);

const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.65, metalness: 0.5 });
export const lampBulbMat = new THREE.MeshStandardMaterial({
  color: 0xe6e6dc,
  emissive: new THREE.Color(0xffd288),
  emissiveIntensity: 0.15,
  roughness: 0.3,
});
const sigBoxMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.7, metalness: 0.3 });
const lensRedMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: new THREE.Color(0xff3b30), emissiveIntensity: 1.4 });
const lensAmbMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, emissive: new THREE.Color(0xffcc00), emissiveIntensity: 0.8 });
const lensGrnMat = new THREE.MeshStandardMaterial({ color: 0x34c759, emissive: new THREE.Color(0x34c759), emissiveIntensity: 1.4 });
const bollardMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.88, metalness: 0.02 });

function makeFenceMat() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c3c2e';
  ctx.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(255,235,215,0.12)' : 'rgba(20,10,6,0.22)';
    ctx.fillRect(x, 0, 4, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: t,
    roughness: 0.78,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });
}
const fenceMat = makeFenceMat();

export function setPropsNight(isNight) {
  lampBulbMat.emissiveIntensity = isNight ? 2.4 : 0.15;
}

/**
 * Generate grounded streetlamps, glowing traffic signals, sidewalk stone bollards,
 * and continuous Georgian yard fences along residential streets.
 */
export function buildPropsMeshes(tileData, terrain) {
  const lampPts = [];
  const sigPts = [];
  const bollardPts = [];
  const fPos = [], fUv = [], fIdx = [];

  if (tileData.pr) {
    for (const [x, z, kind] of tileData.pr) {
      if (kind === 1) sigPts.push([x, z]);
      else lampPts.push([x, z]);
    }
  }

  if (tileData.r) {
    for (const r of tileData.r) {
      if (!r.p || r.p.length < 2 || r.tn || r.br) continue;
      const w = r.w || 6;
      const sw = r.sw || 0;
      const cls = r.cls || 4;

      // Streetlamps on wider roads every ~36m
      if (w >= 7.0) {
        const hw = w * 0.5 + 0.72;
        let acc = 10;
        let side = 1;
        for (let i = 0; i < r.p.length - 1; i++) {
          const [x0, z0] = r.p[i];
          const [x1, z1] = r.p[i + 1];
          const segLen = Math.hypot(x1 - x0, z1 - z0);
          if (segLen < 1) continue;
          const ux = (x1 - x0) / segLen;
          const uz = (z1 - z0) / segLen;
          const nx = -uz;
          const nz = ux;
          let s = acc;
          while (s < segLen && lampPts.length < 24) {
            lampPts.push([x0 + ux * s + nx * hw * side, z0 + uz * s + nz * hw * side]);
            side = -side;
            s += 36;
          }
          acc = Math.max(0, s - segLen);
        }
      }

      // Spherical stone sidewalk bollards on central avenues (cls <= 2)
      if (cls <= 2 && sw >= 1.5) {
        const hw = w * 0.5 + 0.55;
        for (let i = 0; i < r.p.length - 1; i++) {
          const [x0, z0] = r.p[i];
          const [x1, z1] = r.p[i + 1];
          const segLen = Math.hypot(x1 - x0, z1 - z0);
          if (segLen < 6) continue;
          const ux = (x1 - x0) / segLen;
          const uz = (z1 - z0) / segLen;
          const nx = -uz;
          const nz = ux;
          for (let s = 4; s < segLen - 4 && bollardPts.length < 48; s += 8) {
            bollardPts.push([x0 + ux * s + nx * hw, z0 + uz * s + nz * hw]);
            bollardPts.push([x0 + ux * s - nx * hw, z0 + uz * s - nz * hw]);
          }
        }
      }

      // Low residential yard walls ONLY outside the central historic core (no brown canyon in Old Town!)
      if (cls === 3 && sw >= 0.8) {
        const fOff = w * 0.5 + sw + 0.35;
        const fenceH = 1.15;
        for (const side of [-1, 1]) {
          for (let i = 0; i < r.p.length - 1; i++) {
            const [x0, z0] = r.p[i];
            const [x1, z1] = r.p[i + 1];
            const mx = (x0 + x1) * 0.5;
            const mz = (z0 + z1) * 0.5;
            if (Math.hypot(mx - (-935), mz - 945) < 750) continue;
            const segLen = Math.hypot(x1 - x0, z1 - z0);
            if (segLen < 12.0) continue;
            const ux = (x1 - x0) / segLen;
            const uz = (z1 - z0) / segLen;
            const nx = -uz * side;
            const nz = ux * side;
            const ax = x0 + ux * 4.5 + nx * fOff;
            const az = z0 + uz * 4.5 + nz * fOff;
            const bx = x1 - ux * 4.5 + nx * fOff;
            const bz = z1 - uz * 4.5 + nz * fOff;
            const ya = terrain.getHeight(ax, az);
            const yb = terrain.getHeight(bx, bz);
            const uLen = Math.max(1, (segLen - 9) / 2.2);
            const vb = fPos.length / 3;
            fPos.push(
              ax, ya - 0.25, az,
              bx, yb - 0.25, bz,
              bx, yb + fenceH, bz,
              ax, ya + fenceH, az
            );
            fUv.push(0, 0, uLen, 0, uLen, 1, 0, 1);
            fIdx.push(vb, vb + 1, vb + 2, vb, vb + 2, vb + 3);
          }
        }
      }
    }
  }

  const out = [];
  const dummy = new THREE.Object3D();

  if (fPos.length >= 24) {
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
    fGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fUv, 2));
    fGeo.setIndex(fIdx);
    fGeo.computeVertexNormals();
    const fMesh = new THREE.Mesh(fGeo, fenceMat);
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    out.push(fMesh);
  }

  if (bollardPts.length > 0) {
    const bMesh = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardPts.length);
    for (let i = 0; i < bollardPts.length; i++) {
      const [x, z] = bollardPts[i];
      dummy.position.set(x, terrain.getHeight(x, z) + SIDEWALK_Y_OFFSET, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);
    }
    bMesh.instanceMatrix.needsUpdate = true;
    out.push(bMesh);
  }

  if (lampPts.length > 0) {
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPts.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPts.length);
    for (let i = 0; i < lampPts.length; i++) {
      const [x, z] = lampPts[i];
      dummy.position.set(x, terrain.getHeight(x, z) + SIDEWALK_Y_OFFSET - 0.1, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      bulbs.setMatrixAt(i, dummy.matrix);
    }
    poles.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    out.push(poles, bulbs);
  }

  if (sigPts.length > 0) {
    const sPoles = new THREE.InstancedMesh(sigPoleGeo, poleMat, sigPts.length);
    const sBoxes = new THREE.InstancedMesh(sigBoxGeo, sigBoxMat, sigPts.length);
    const sRed = new THREE.InstancedMesh(lensGeo, lensRedMat, sigPts.length);
    const sAmb = new THREE.InstancedMesh(lensGeo, lensAmbMat, sigPts.length);
    const sGrn = new THREE.InstancedMesh(lensGeo, lensGrnMat, sigPts.length);
    for (let i = 0; i < sigPts.length; i++) {
      const [x, z] = sigPts[i];
      const y = terrain.getHeight(x, z) + SIDEWALK_Y_OFFSET - 0.1;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sPoles.setMatrixAt(i, dummy.matrix);
      sBoxes.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, y + 4.33, z + 0.15); dummy.updateMatrix(); sRed.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, y + 4.05, z + 0.15); dummy.updateMatrix(); sAmb.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, y + 3.77, z + 0.15); dummy.updateMatrix(); sGrn.setMatrixAt(i, dummy.matrix);
    }
    sPoles.instanceMatrix.needsUpdate = true;
    sBoxes.instanceMatrix.needsUpdate = true;
    sRed.instanceMatrix.needsUpdate = true;
    sAmb.instanceMatrix.needsUpdate = true;
    sGrn.instanceMatrix.needsUpdate = true;
    out.push(sPoles, sBoxes, sRed, sAmb, sGrn);
  }

  return out;
}
