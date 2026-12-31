import * as THREE from 'three';
import { ll } from '../coords.js';
import { attachLandmarkGLB } from './glb_loader.js';

/**
 * Giorgi Eristavi State Drama Theatre — Blender 5.2.3 LTS PBR hero model (`drama_theatre.glb`)
 * placed at exact OSM/Overture footprint (lon=44.10891, lat=41.98220, rotated 104.1°).
 */
export function buildDramaTheatre(terrain) {
  const group = new THREE.Group();
  const c = ll(44.10891, 41.98220);
  const y0 = terrain.getHeight(c.x, c.z);

  const thGroup = new THREE.Group();
  thGroup.position.set(c.x, y0 - 0.1, c.z);
  thGroup.rotation.y = -0.246;
  attachLandmarkGLB(thGroup, './models/drama_theatre.glb');
  group.add(thGroup);

  return { group, exclude: [{ x: c.x, z: c.z, r: 38 }] };
}
