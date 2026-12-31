import * as THREE from 'three';
import { ll } from './coords.js';
import { lampBulbMat } from './props.js';
import { trunkGeo, trunkMat, platanusGeo, leafMatWide, leafDepthWide } from './trees.js';

/**
 * Stalin Avenue signature boulevard promenade:
 * Lush whitewashed-trunk Platanus plane trees casting dappled leaf shadows,
 * wooden benches & classic lamps running from Central Square to Stalin Park.
 */
export function buildStalinBoulevard(terrain) {
  const group = new THREE.Group();
  const start = ll(44.1117, 41.9825);
  const end = ll(44.1132, 41.9854);
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const nx = -uz;
  const nz = ux;
  const yaw = Math.atan2(ux, uz);

  const count = 18;
  const benchGeo = new THREE.BoxGeometry(1.9, 0.44, 0.55);
  benchGeo.translate(0, 0.34, 0);
  const benchBackGeo = new THREE.BoxGeometry(1.9, 0.44, 0.12);
  benchBackGeo.translate(0, 0.72, -0.22);
  const lampPostGeo = new THREE.CylinderGeometry(0.07, 0.11, 5.4, 6);
  lampPostGeo.translate(0, 2.7, 0);
  const lampHeadGeo = new THREE.SphereGeometry(0.22, 6, 6);
  lampHeadGeo.translate(0, 5.55, 0);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4a30, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.6, metalness: 0.55 });

  const benches = new THREE.InstancedMesh(benchGeo, woodMat, count);
  const backs = new THREE.InstancedMesh(benchBackGeo, woodMat, count);
  const posts = new THREE.InstancedMesh(lampPostGeo, ironMat, count);
  const bulbs = new THREE.InstancedMesh(lampHeadGeo, lampBulbMat, count);

  const treeCount = 24;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(platanusGeo, leafMatWide, treeCount);
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  crowns.customDepthMaterial = leafDepthWide;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const side = i % 2 === 0 ? 1 : -1;
    const bx = start.x + dx * t + nx * side * 6.5;
    const bz = start.z + dz * t + nz * side * 6.5;
    const by = terrain.getHeight(bx, bz) + 0.18;

    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, yaw + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benches.setMatrixAt(i, dummy.matrix);
    backs.setMatrixAt(i, dummy.matrix);

    const lx = start.x + dx * t + nx * side * 5.8;
    const lz = start.z + dz * t + nz * side * 5.8;
    const ly = terrain.getHeight(lx, lz) + 0.15;
    dummy.position.set(lx, ly, lz);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    bulbs.setMatrixAt(i, dummy.matrix);
  }

  for (let i = 0; i < treeCount; i++) {
    const t = (i + 0.5) / treeCount;
    const side = i % 2 === 0 ? 1 : -1;
    const tx = start.x + dx * t + nx * side * 7.8;
    const tz = start.z + dz * t + nz * side * 7.8;
    const ty = terrain.getHeight(tx, tz) - 0.1;
    const sc = 1.05 + (i % 3) * 0.14;
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, (i * 2.1) % (Math.PI * 2), 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);
  }

  benches.instanceMatrix.needsUpdate = true;
  backs.instanceMatrix.needsUpdate = true;
  posts.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;

  group.add(benches, backs, posts, bulbs, trunks, crowns);
  return group;
}
