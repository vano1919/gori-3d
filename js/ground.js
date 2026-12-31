import * as THREE from 'three';
import { TILE_SIZE } from './coords.js';

const texLoader = new THREE.TextureLoader();
const satTex = texLoader.load('./tex/gori_sat.jpg');
satTex.colorSpace = THREE.SRGBColorSpace;
satTex.anisotropy = 8;
satTex.wrapS = THREE.ClampToEdgeWrapping;
satTex.wrapT = THREE.ClampToEdgeWrapping;

function makeMicroBumpTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    const x = (i * 73) % 256;
    const y = (i * 41) % 256;
    const v = 96 + ((i * 29) % 64);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2 + (i % 3), 2 + ((i * 7) % 3));
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(160, 160);
  return t;
}

const microBump = makeMicroBumpTex();

// Shared Sentinel-2 satellite terrain materials (real Gori hills, riverbeds, parks, courtyards!)
const terrainMatNear = new THREE.MeshStandardMaterial({
  map: satTex,
  bumpMap: microBump,
  bumpScale: 0.18,
  roughness: 0.94,
  metalness: 0.0,
});

const terrainMatFar = new THREE.MeshStandardMaterial({
  map: satTex,
  roughness: 0.98,
  metalness: 0.0,
});

const skirtMat = new THREE.MeshStandardMaterial({
  map: satTex,
  roughness: 0.98,
  metalness: 0.0,
});

function makeWaterTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3c778e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const x = (i * 47) % 256;
    const y = (i * 29) % 256;
    const w = 18 + (i % 26);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,225,240,0.20)' : 'rgba(22,56,74,0.22)';
    ctx.fillRect(x, y, w, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const waterTex = makeWaterTex();

const waterMat = new THREE.MeshStandardMaterial({
  map: waterTex,
  color: 0xffffff,
  roughness: 0.16,
  metalness: 0.28,
  transparent: true,
  opacity: 0.86,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});

export function updateWater(dt) {
  waterTex.offset.x = (waterTex.offset.x + dt * 0.08) % 1;
  waterTex.offset.y = (waterTex.offset.y + dt * 0.03) % 1;
}

/**
 * Compute world-aligned UV inside gori_sat.jpg matching terrain.json bounds.
 */
function satUV(terrain, x, z) {
  const u = (x - terrain.xMin) / (terrain.xMax - terrain.xMin);
  // Three.js flips Canvas/Image Y so v=1 is top (zMin = north)
  const v = 1.0 - (z - terrain.zMin) / (terrain.zMax - terrain.zMin);
  return [Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v))];
}

/**
 * Build a single 200×200m terrain tile mesh draped with real Sentinel-2 imagery.
 */
export function buildTerrainTile(terrain, tx, tz, segs) {
  const x0 = tx * TILE_SIZE;
  const z0 = tz * TILE_SIZE;
  const n = segs + 1;
  const positions = new Float32Array(n * n * 3);
  const uvs = new Float32Array(n * n * 2);
  const indices = new Uint32Array(segs * segs * 6);

  let vi = 0;
  for (let j = 0; j < n; j++) {
    const z = z0 + (j / segs) * TILE_SIZE;
    for (let i = 0; i < n; i++) {
      const x = x0 + (i / segs) * TILE_SIZE;
      const y = terrain.getHeight(x, z);
      const [u, v] = satUV(terrain, x, z);
      positions[vi * 3] = x;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = z;
      uvs[vi * 2] = u;
      uvs[vi * 2 + 1] = v;
      vi++;
    }
  }

  let ii = 0;
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      indices[ii++] = a;
      indices[ii++] = c;
      indices[ii++] = b;
      indices[ii++] = b;
      indices[ii++] = c;
      indices[ii++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, segs >= 8 ? terrainMatNear : terrainMatFar);
  mesh.receiveShadow = segs >= 8;
  return mesh;
}

function buildDrapedPolygonsMesh(polys, terrain, lift, material) {
  if (!polys || !polys.length) return null;
  const posArr = [];
  const uvArr = [];
  const idxArr = [];
  let vBase = 0;

  for (const poly of polys) {
    if (!poly || poly.length < 3) continue;
    const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
    let tris;
    try {
      tris = THREE.ShapeUtils.triangulateShape(contour, []);
    } catch {
      continue;
    }
    if (!tris || !tris.length) continue;

    for (const [x, z] of poly) {
      posArr.push(x, terrain.getHeight(x, z) + lift, z);
      uvArr.push(x * 0.035, z * 0.035);
    }
    for (const [a, b, c] of tris) {
      idxArr.push(vBase + a, vBase + c, vBase + b);
    }
    vBase += poly.length;
  }

  if (posArr.length === 0 || idxArr.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex(idxArr);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildWaterMesh(waterPolys, terrain) {
  return buildDrapedPolygonsMesh(waterPolys, terrain, 0.30, waterMat);
}

// Keep export for compatibility (real Sentinel-2 imagery replaces flat polygon land cover)
export function buildLandCoverMeshes() {
  return [];
}

/**
 * Full-extent Sentinel-2 outer skirt recessed below fine terrain tiles so no world edge ever shows.
 */
export function buildOuterSkirt(terrain) {
  const segsX = 96;
  const segsZ = 84;
  const xMin = terrain.xMin;
  const zMin = terrain.zMin;
  const spanX = terrain.xMax - terrain.xMin;
  const spanZ = terrain.zMax - terrain.zMin;

  const nx = segsX + 1;
  const nz = segsZ + 1;
  const positions = new Float32Array(nx * nz * 3);
  const uvs = new Float32Array(nx * nz * 2);
  const indices = new Uint32Array(segsX * segsZ * 6);

  let vi = 0;
  for (let j = 0; j < nz; j++) {
    const z = zMin + (j / segsZ) * spanZ;
    for (let i = 0; i < nx; i++) {
      const x = xMin + (i / segsX) * spanX;
      const y = terrain.getHeight(x, z) - 6.0;
      const [u, v] = satUV(terrain, x, z);
      positions[vi * 3] = x;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = z;
      uvs[vi * 2] = u;
      uvs[vi * 2 + 1] = v;
      vi++;
    }
  }

  let ii = 0;
  for (let j = 0; j < segsZ; j++) {
    for (let i = 0; i < segsX; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      indices[ii++] = a;
      indices[ii++] = c;
      indices[ii++] = b;
      indices[ii++] = b;
      indices[ii++] = c;
      indices[ii++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, skirtMat);
}
