import * as THREE from 'three';
import { ll } from '../coords.js';
import { createGeorgianFlag } from '../flag.js';
import { attachLandmarkGLB } from './glb_loader.js';

/**
 * Gori Fortress (გორის ციხე) — Blender 5.2.3 LTS PBR hero model (`gori_fortress.glb`)
 * mounted on Gori's hill summit with animated Georgian 5-cross flag.
 */
export function buildGoriFortress(terrain) {
  const group = new THREE.Group();
  const c = ll(44.1079, 41.9862);
  const y0 = terrain.getHeight(c.x, c.z);

  const fortGroup = new THREE.Group();
  fortGroup.position.set(c.x, y0 - 2.2, c.z);
  attachLandmarkGLB(fortGroup, './models/gori_fortress.glb');
  group.add(fortGroup);

  const keepY = terrain.getHeight(c.x - 10, c.z - 2);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 16, 6),
    new THREE.MeshStandardMaterial({ color: 0xe2e5e8, metalness: 0.7 })
  );
  pole.position.set(c.x - 10, keepY + 15.5, c.z - 2);
  group.add(pole);
  const flag = createGeorgianFlag(5.6, 3.7);
  flag.position.set(c.x - 10, keepY + 21.8, c.z - 2);
  group.add(flag);

  return { group, exclude: [{ x: c.x, z: c.z, r: 85 }] };
}
