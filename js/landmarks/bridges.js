import * as THREE from 'three';
import { ll } from '../coords.js';

/**
 * Iconic arched concrete/stone bridges with cast-iron railings, stone bridgehead pylons
 * & piers over Liakhvi and Mtkvari rivers (verified via Mapillary).
 */
export function buildBridges(terrain) {
  const group = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9b9890, roughness: 0.88 });
  const stonePylon = new THREE.MeshStandardMaterial({ color: 0x8a7d6c, roughness: 0.90 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.55, metalness: 0.62 });

  const defs = [
    // [lon, lat, length, width, rotYdeg, hasPylons]
    [44.1045, 41.9815, 78, 13, 18, false],  // Main Liakhvi bridge
    [44.1089, 41.9754, 118, 15, 8, true],   // Mtkvari central bridge (Mapillary-verified pylons!)
    [44.1012, 41.9890, 68, 10, 22, false],  // Upper Liakhvi bridge
  ];

  for (const [lon, lat, len, width, rotDeg, hasPylons] of defs) {
    const c = ll(lon, lat);
    const y0 = terrain.getHeight(c.x, c.z);
    const bg = new THREE.Group();
    bg.position.set(c.x, y0 + 3.2, c.z);
    bg.rotation.y = (rotDeg * Math.PI) / 180;

    // Deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 1.3, width), concrete);
    deck.castShadow = true;
    deck.receiveShadow = true;
    bg.add(deck);

    // Side cast-iron railings + stone bridgehead pylons
    for (const side of [-1, 1]) {
      const par = new THREE.Mesh(new THREE.BoxGeometry(len, 1.15, 0.35), railMat);
      par.position.set(0, 1.2, side * (width * 0.5 - 0.25));
      bg.add(par);

      if (hasPylons) {
        for (const endX of [-len * 0.49, len * 0.49]) {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 1.8), stonePylon);
          pylon.position.set(endX, 2.2, side * (width * 0.5 - 0.3));
          pylon.castShadow = true;
          bg.add(pylon);
        }
      }
    }

    // River piers reaching firmly into riverbed
    const pierCount = len > 90 ? 4 : 2;
    for (let i = 0; i < pierCount; i++) {
      const t = (i + 0.5) / pierCount - 0.5;
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 9.0, 8), concrete);
      pier.position.set(t * len * 0.78, -4.6, 0);
      bg.add(pier);
    }

    group.add(bg);
  }

  return { group, exclude: [] };
}
