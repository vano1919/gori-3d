import * as THREE from 'three';
import { ll } from '../coords.js';
import { attachLandmarkGLB } from './glb_loader.js';

/**
 * Gorijvari St. George Church — Blender 5.2.3 LTS hero GLB (`gorijvari_church.glb`)
 * Hilltop stone church overlooking Gori from the west ridge.
 */
export function buildGorijvariChurch(terrain) {
  const group = new THREE.Group();
  const c = ll(44.08439, 41.97546);
  const y0 = terrain.getHeight(c.x, c.z);

  const gg = new THREE.Group();
  gg.position.set(c.x, y0 - 0.4, c.z);
  attachLandmarkGLB(gg, './models/gorijvari_church.glb');
  group.add(gg);

  return { group, exclude: [{ x: c.x, z: c.z, r: 22 }] };
}
