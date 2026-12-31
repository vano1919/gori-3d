import * as THREE from 'three';

/**
 * Dense Georgian boulevard & park trees (Platanus, Poplar/Cypress, Walnut/Oak)
 * with authentic Georgian WHITEWASHED lower trunks and dappled alpha-cutout leaf shadows.
 */

function makeLeafTex(seed, baseCols) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  for (let i = 0; i < 230; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.58) * (S * 0.44);
    const lx = S * 0.5 + Math.cos(ang) * rad * (seed === 2 ? 0.50 : 1.0);
    const ly = S * 0.5 + Math.sin(ang) * rad;
    const rx = 11 + rnd() * 14;
    const ry = 7 + rnd() * 9;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rnd() * Math.PI * 2);
    ctx.fillStyle = baseCols[Math.floor(rnd() * baseCols.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeWhitewashedBarkTex() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const ctx = c.getContext('2d');
  // Upper natural mottled Platanus/walnut bark
  ctx.fillStyle = '#5c4b3b';
  ctx.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(138,124,104,0.38)' : 'rgba(38,30,22,0.34)';
    ctx.fillRect((i * 19) % 64, (i * 23) % 88, 6 + (i % 8), 8 + (i % 12));
  }
  // Traditional Georgian lime whitewash on lower 38% of trunk
  ctx.fillStyle = '#ebe8df';
  ctx.fillRect(0, 80, 64, 48);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(205,200,188,0.45)' : 'rgba(255,255,250,0.5)';
    ctx.fillRect((i * 11) % 64, 78 + (i % 48), 5 + (i % 7), 4 + (i % 6));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCrossedCardGeo(w, h, cy, layers = 4) {
  const pos = [], norm = [], uv = [], idx = [];
  for (let i = 0; i < layers; i++) {
    const a = (i / layers) * Math.PI;
    const ca = Math.cos(a) * w * 0.5;
    const sa = Math.sin(a) * w * 0.5;
    const nx = -Math.sin(a);
    const nz = Math.cos(a);
    const vb = pos.length / 3;
    pos.push(
      -ca, cy - h * 0.5, -sa,
       ca, cy - h * 0.5,  sa,
       ca, cy + h * 0.5,  sa,
      -ca, cy + h * 0.5, -sa,
    );
    for (let k = 0; k < 4; k++) norm.push(nx, 0.35, nz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(vb, vb + 1, vb + 2, vb, vb + 2, vb + 3);
  }
  // Horizontal crown cap card for dappled overhead shadow & aerial view
  const vb = pos.length / 3;
  pos.push(-w * 0.45, cy + h * 0.08, -w * 0.45, w * 0.45, cy + h * 0.08, -w * 0.45, w * 0.45, cy + h * 0.08, w * 0.45, -w * 0.45, cy + h * 0.08, w * 0.45);
  for (let k = 0; k < 4; k++) norm.push(0, 1, 0);
  uv.push(0, 0, 1, 0, 1, 1, 0, 1);
  idx.push(vb, vb + 2, vb + 1, vb, vb + 3, vb + 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

export const trunkGeo = new THREE.CylinderGeometry(0.16, 0.30, 3.8, 7);
trunkGeo.translate(0, 1.9, 0);

export const platanusGeo = makeCrossedCardGeo(7.6, 5.8, 5.2, 4);
const poplarGeo          = makeCrossedCardGeo(3.6, 8.2, 5.8, 3);
const oakGeo             = makeCrossedCardGeo(6.2, 5.2, 4.7, 4);

const leafTexWide = makeLeafTex(11, ['#355f2b', '#467636', '#58893f', '#2d4e24', '#6d9946', '#7aa44e']);
const leafTexPoplar = makeLeafTex(2, ['#264728', '#315732', '#3f6a39', '#1e3820']);

export const trunkMat = new THREE.MeshStandardMaterial({
  map: makeWhitewashedBarkTex(),
  roughness: 0.94,
  metalness: 0.0,
});

export const leafMatWide = new THREE.MeshStandardMaterial({
  map: leafTexWide,
  alphaTest: 0.40,
  side: THREE.DoubleSide,
  roughness: 0.86,
});

export const leafMatPoplar = new THREE.MeshStandardMaterial({
  map: leafTexPoplar,
  alphaTest: 0.40,
  side: THREE.DoubleSide,
  roughness: 0.88,
});

// Alpha-tested depth materials so tree shadows cast DAPPLED LEAF patterns onto asphalt!
export const leafDepthWide = new THREE.MeshDepthMaterial({
  depthPacking: THREE.RGBADepthPacking,
  map: leafTexWide,
  alphaTest: 0.42,
});
export const leafDepthPoplar = new THREE.MeshDepthMaterial({
  depthPacking: THREE.RGBADepthPacking,
  map: leafTexPoplar,
  alphaTest: 0.42,
});

export function buildTreesMeshes(rawTrees, terrain, isExcluded = null) {
  if (!rawTrees || !rawTrees.length) return [];
  const trees = isExcluded ? rawTrees.filter(([x, z]) => !isExcluded(x, z)) : rawTrees;
  if (!trees.length) return [];
  const platanus = [], poplar = [], oak = [];
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    const kind = t[3] ?? 0;
    if (kind === 1) poplar.push(t);
    else if (i % 3 === 0) platanus.push(t);
    else oak.push(t);
  }

  const out = [];
  const dummy = new THREE.Object3D();

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
  trunks.castShadow = true;
  for (let i = 0; i < trees.length; i++) {
    const [x, z, scale = 1.0] = trees[i];
    dummy.position.set(x, terrain.getHeight(x, z) - 0.15, z);
    dummy.rotation.set(0, (i * 2.3999) % (Math.PI * 2), 0);
    dummy.scale.set(scale * 0.9, scale, scale * 0.9);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  out.push(trunks);

  const emit = (list, geo, mat, depthMat) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.customDepthMaterial = depthMat;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (let i = 0; i < list.length; i++) {
      const [x, z, scale = 1.0] = list[i];
      dummy.position.set(x, terrain.getHeight(x, z) - 0.15, z);
      dummy.rotation.set(0, (i * 1.97) % (Math.PI * 2), 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    out.push(mesh);
  };

  emit(platanus, platanusGeo, leafMatWide, leafDepthWide);
  emit(poplar, poplarGeo, leafMatPoplar, leafDepthPoplar);
  emit(oak, oakGeo, leafMatWide, leafDepthWide);
  return out;
}
