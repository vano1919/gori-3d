import * as THREE from 'three';
import { getTextures } from '../textures.js';
import { createGeorgianFlag } from '../flag.js';
import { attachLandmarkGLB } from './glb_loader.js';

/**
 * Stalin State Museum Complex — Blender 5.2.3 LTS PBR hero model (`stalin_museum.glb`):
 * Includes Main Venetian-Gothic Palace + Bolnisi tuff Birthplace Pavilion + Armored Railcar
 * in exact Overture/OSM relative coordinates, plus formal concrete-paver plaza & Georgian flag.
 */
export function buildStalinMuseum(terrain) {
  const { sidewalk } = getTextures();
  const group = new THREE.Group();

  const mx = -774.9, mz = 331.5;
  const my = terrain.getHeight(mx, mz);

  // Formal light-grey concrete paver plaza covering museum + pavilion grounds
  const plazaX = -785, plazaZ = 355;
  const plazaY = terrain.getHeight(plazaX, plazaZ);
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(92, 3.0, 108), sidewalk);
  plaza.position.set(plazaX, plazaY - 1.32, plazaZ);
  plaza.rotation.y = -0.32;
  plaza.receiveShadow = true;
  group.add(plaza);

  const museumGroup = new THREE.Group();
  museumGroup.position.set(mx, my - 0.1, mz);
  attachLandmarkGLB(museumGroup, './models/stalin_museum.glb');
  group.add(museumGroup);

  // Animated Georgian 5-cross flag atop the iconic offset square tower
  const tLocalX = 16, tLocalZ = -1;
  const cosR = Math.cos(-0.321), sinR = Math.sin(-0.321);
  const fx = mx + tLocalX * cosR + tLocalZ * sinR;
  const fz = mz - tLocalX * sinR + tLocalZ * cosR;
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.45, metalness: 0.72 });
  const tPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 8.0, 6), steel);
  tPole.position.set(fx, my + 29.8, fz);
  group.add(tPole);
  const tFlag = createGeorgianFlag(3.8, 2.5);
  tFlag.position.set(fx, my + 32.5, fz);
  group.add(tFlag);

  return {
    group,
    exclude: [
      { x: mx, z: mz, r: 46 },
      { x: -795.3, z: 378.1, r: 22 },
      { x: -819.6, z: 313.4, r: 16 },
    ],
  };
}
