import * as THREE from 'three';
import { ll } from '../coords.js';

/**
 * Gori Agrarian Market covered pavilion & traditional old-town carved-balcony houses.
 */
export function buildMarketAndOldTown(terrain) {
  const group = new THREE.Group();
  const c = ll(44.1065, 41.9845);
  const y0 = terrain.getHeight(c.x, c.z);

  const roofBlue = new THREE.MeshStandardMaterial({ color: 0x3b6380, roughness: 0.6, metalness: 0.3 });
  const roofRed = new THREE.MeshStandardMaterial({ color: 0x9c4835, roughness: 0.78 });
  const plaster = new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.85 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b452c, roughness: 0.82 });

  // Covered market halls
  for (let i = 0; i < 2; i++) {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(34, 5.2, 12), plaster);
    hall.position.set(c.x, y0 + 1.8, c.z + i * 16);
    hall.castShadow = true;
    group.add(hall);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(36, 1.4, 14), i === 0 ? roofBlue : roofRed);
    roof.position.set(c.x, y0 + 5.1, c.z + i * 16);
    group.add(roof);
  }

  // Old balcony showcase houses near fortress foot (Tsikhisdziri)
  const ot = ll(44.1102, 41.9882);
  for (let i = 0; i < 4; i++) {
    const hx = ot.x + (i - 1.5) * 14;
    const hz = ot.z;
    const hy = terrain.getHeight(hx, hz);
    const house = new THREE.Mesh(new THREE.BoxGeometry(11, 7.2, 9), plaster);
    house.position.set(hx, hy + 2.8, hz);
    group.add(house);
    const bal = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.1, 2.2), wood);
    bal.position.set(hx, hy + 4.2, hz + 5.2);
    group.add(bal);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(7.8, 2.8, 4), roofRed);
    rf.rotation.y = Math.PI * 0.25;
    rf.position.set(hx, hy + 7.8, hz);
    group.add(rf);
  }

  return {
    group,
    exclude: [
      { x: c.x, z: c.z + 8, r: 24 },
      { x: ot.x, z: ot.z, r: 22 },
    ],
  };
}
