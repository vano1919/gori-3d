import * as THREE from 'three';
import { ll } from '../coords.js';
import { getTextures } from '../textures.js';
import { createGeorgianFlag } from '../flag.js';
import { attachLandmarkGLB } from './glb_loader.js';

/**
 * Gori City Hall & Central Square — Blender 5.2.3 LTS PBR hero model (`gori_city_hall.glb`)
 * plus seamless concrete-paver Central Square, stepped fountain & waving Georgian flags.
 */
export function buildCityHall(terrain) {
  const { sidewalk } = getTextures();
  const group = new THREE.Group();
  const c = ll(44.1118, 41.9818);
  const y0 = terrain.getHeight(c.x, c.z);

  const trim = new THREE.MeshStandardMaterial({ color: 0xe3d6bd, roughness: 0.78 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x8f8574, roughness: 0.86 });
  const water = new THREE.MeshStandardMaterial({ color: 0x3b8fb0, roughness: 0.14, metalness: 0.25 });

  // Seamless paved Central Square from City Hall steps south past the starting bike spot
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(88, 3.0, 128), sidewalk);
  plaza.position.set(c.x, y0 - 1.02, c.z + 24);
  plaza.receiveShadow = true;
  group.add(plaza);

  const curbN = new THREE.Mesh(new THREE.BoxGeometry(84, 0.35, 0.8), darkTrim);
  curbN.position.set(c.x, y0 + 0.18, c.z - 37.6);
  group.add(curbN);

  // Central multi-tier stepped fountain
  const fStep = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.6, 0.45, 24), darkTrim);
  fStep.position.set(c.x, y0 + 0.38, c.z);
  group.add(fStep);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 7.0, 1.0, 24), trim);
  basin.position.set(c.x, y0 + 0.95, c.z);
  group.add(basin);
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 1.05, 24), water);
  pool.position.set(c.x, y0 + 0.98, c.z);
  group.add(pool);
  const jetBase = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.6, 2.2, 12), trim);
  jetBase.position.set(c.x, y0 + 1.85, c.z);
  group.add(jetBase);

  // Blender-exported City Hall GLB on north side of square
  const bx = c.x, bz = c.z - 32;
  const by = terrain.getHeight(bx, bz);
  const hallGroup = new THREE.Group();
  hallGroup.position.set(bx, by - 0.1, bz);
  attachLandmarkGLB(hallGroup, './models/gori_city_hall.glb');
  group.add(hallGroup);

  // Georgian 5-cross flagpoles flanking Central Square
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 0.7 });
  for (const dx of [-19, 19]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 13.5, 6), poleMat);
    pole.position.set(c.x + dx, y0 + 6.75, c.z - 14);
    group.add(pole);
    const flag = createGeorgianFlag(3.4, 2.25);
    flag.position.set(c.x + dx, y0 + 12.2, c.z - 14);
    group.add(flag);
  }

  return { group, exclude: [{ x: bx, z: bz, r: 30 }, { x: c.x, z: c.z, r: 22 }] };
}
