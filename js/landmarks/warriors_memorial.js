import * as THREE from 'three';
import { ll } from '../coords.js';
import { attachLandmarkGLB } from './glb_loader.js';

/**
 * Memorial of Georgian Warriors — Blender 5.2.3 LTS PBR hero model (`warriors_memorial.glb`)
 * with 8 sculpted seated bronze warrior figures & curved stone retaining wall.
 */
export function buildWarriorsMemorial(terrain) {
  const group = new THREE.Group();
  const c = ll(44.1086, 41.9848);
  const y0 = terrain.getHeight(c.x, c.z);

  const memGroup = new THREE.Group();
  memGroup.position.set(c.x, y0 - 0.1, c.z);
  attachLandmarkGLB(memGroup, './models/warriors_memorial.glb');
  group.add(memGroup);

  return { group, exclude: [{ x: c.x, z: c.z, r: 20 }] };
}
