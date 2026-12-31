import * as THREE from 'three';
import { ll } from '../coords.js';
import { attachLandmarkGLB } from './glb_loader.js';

/**
 * Gori Cathedral (Church of the Dormition of the Mother of God / ღვთისმშობლის მიძინების ტაძარი)
 * Blender 5.2.3 LTS PBR hero model (`gori_cathedral.glb`) at exact OSM coordinates.
 */
export function buildGoriCathedral(terrain) {
  const group = new THREE.Group();
  const c = ll(44.11057, 41.98640);
  const y0 = terrain.getHeight(c.x, c.z);

  const cathGroup = new THREE.Group();
  cathGroup.position.set(c.x, y0 - 0.15, c.z);
  attachLandmarkGLB(cathGroup, './models/gori_cathedral.glb');
  group.add(cathGroup);

  return { group, exclude: [{ x: c.x, z: c.z, r: 28 }] };
}
