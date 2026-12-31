import * as THREE from 'three';
import { ll } from '../coords.js';
import { attachLandmarkGLB } from './glb_loader.js';

/**
 * Gori Railway Station — Mapillary-verified Blender 5.2.3 LTS hero GLB (`railway_station.glb`)
 * Twin pale-yellow stucco pavilion wings with mustard pilasters & standing-seam metal roofs.
 */
export function buildRailwayStation(terrain) {
  const group = new THREE.Group();
  const c = ll(44.1084, 41.9732);
  const y0 = terrain.getHeight(c.x, c.z);

  const sg = new THREE.Group();
  sg.position.set(c.x, y0 - 0.1, c.z);
  sg.rotation.y = 0.25;
  attachLandmarkGLB(sg, './models/railway_station.glb');
  group.add(sg);

  return { group, exclude: [{ x: c.x, z: c.z, r: 34 }] };
}
