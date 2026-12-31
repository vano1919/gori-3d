import * as THREE from 'three';
import { SIDEWALK_Y_OFFSET } from './roads.js';

const MAX_PEOPLE = 56;
const MAX_DOGS = 14;

function makeShadowTex() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(0,0,0,0.52)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const legsGeo = new THREE.BoxGeometry(0.28, 0.72, 0.18);
legsGeo.translate(0, 0.36, 0);
const torsoGeo = new THREE.BoxGeometry(0.36, 0.56, 0.22);
torsoGeo.translate(0, 1.00, 0);
const headGeo = new THREE.SphereGeometry(0.145, 7, 6);
headGeo.translate(0, 1.46, 0);

function buildDogGeo() {
  // Simple grounded 4-legged dog silhouette merged into one geometry (zero extra draw calls!)
  const parts = [];
  const addBox = (w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    parts.push(g);
  };
  addBox(0.28, 0.24, 0.66, 0, 0.34, 0);        // torso
  addBox(0.20, 0.18, 0.24, 0, 0.44, 0.38);     // head
  addBox(0.08, 0.24, 0.08, -0.09, 0.12, 0.22); // front-left leg
  addBox(0.08, 0.24, 0.08,  0.09, 0.12, 0.22); // front-right leg
  addBox(0.08, 0.24, 0.08, -0.09, 0.12,-0.22); // back-left leg
  addBox(0.08, 0.24, 0.08,  0.09, 0.12,-0.22); // back-right leg
  addBox(0.06, 0.20, 0.06,  0,    0.46,-0.34); // tail

  let vCount = 0;
  for (const g of parts) vCount += g.attributes.position.count;
  const pos = new Float32Array(vCount * 3);
  const nrm = new Float32Array(vCount * 3);
  const idx = [];
  let off = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, off * 3);
    nrm.set(g.attributes.normal.array, off * 3);
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx.push(gi[i] + off);
    off += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setIndex(idx);
  return merged;
}

const dogBodyGeo = buildDogGeo();
const dogHeadGeo = new THREE.BoxGeometry(0.01, 0.01, 0.01); // unused placeholder kept for API compatibility

const shadowGeo = new THREE.PlaneGeometry(0.75, 0.75);
shadowGeo.rotateX(-Math.PI * 0.5);
shadowGeo.translate(0, 0.03, 0);

const legsMat = new THREE.MeshStandardMaterial({ color: 0x26313f, roughness: 0.88 });
const torsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xdfb898, roughness: 0.78 });
const dogMat = new THREE.MeshStandardMaterial({ color: 0x9b7448, roughness: 0.9 });
const shadowMat = new THREE.MeshBasicMaterial({ map: makeShadowTex(), transparent: true, depthWrite: false });

const JACKET_COLORS = [
  new THREE.Color(0x283546),
  new THREE.Color(0x80322e),
  new THREE.Color(0x3a5442),
  new THREE.Color(0x52565c),
  new THREE.Color(0xb88f58),
  new THREE.Color(0x365272),
  new THREE.Color(0xd2cbc0),
];

/**
 * Grounded pedestrians with legs, torso, head & contact shadow strolling on Gori sidewalks,
 * plus friendly Georgian street dogs.
 */
export class PeopleSystem {
  constructor(scene, terrain, centerX, centerZ) {
    this.terrain = terrain;
    this.dummy = new THREE.Object3D();
    this.agents = [];
    this.dogs = [];

    this.legs = new THREE.InstancedMesh(legsGeo, legsMat, MAX_PEOPLE);
    this.torsos = new THREE.InstancedMesh(torsoGeo, torsoMat, MAX_PEOPLE);
    this.heads = new THREE.InstancedMesh(headGeo, headMat, MAX_PEOPLE);
    this.pShadows = new THREE.InstancedMesh(shadowGeo, shadowMat, MAX_PEOPLE);
    this.legs.frustumCulled = this.torsos.frustumCulled = this.heads.frustumCulled = this.pShadows.frustumCulled = false;

    for (let i = 0; i < MAX_PEOPLE; i++) {
      const ang = (i / MAX_PEOPLE) * Math.PI * 2;
      const rad = 26 + (i % 8) * 28;
      const x = centerX + Math.cos(ang) * rad;
      const z = centerZ + Math.sin(ang) * rad;
      this.agents.push({
        x, z, homeX: x, homeZ: z, dir: ang + Math.PI * 0.5, speed: 0.85 + (i % 4) * 0.22, phase: i * 1.1,
      });
      this.torsos.setColorAt(i, JACKET_COLORS[i % JACKET_COLORS.length]);
    }
    if (this.torsos.instanceColor) this.torsos.instanceColor.needsUpdate = true;
    scene.add(this.pShadows, this.legs, this.torsos, this.heads);

    this.dogBodies = new THREE.InstancedMesh(dogBodyGeo, dogMat, MAX_DOGS);
    this.dogHeads = new THREE.InstancedMesh(dogHeadGeo, dogMat, MAX_DOGS);
    this.dogBodies.frustumCulled = this.dogHeads.frustumCulled = false;
    for (let i = 0; i < MAX_DOGS; i++) {
      const ang = (i / MAX_DOGS) * Math.PI * 2 + 0.3;
      const rad = 22 + (i % 5) * 26;
      const x = centerX + Math.cos(ang) * rad;
      const z = centerZ + Math.sin(ang) * rad;
      this.dogs.push({ x, z, homeX: x, homeZ: z, dir: ang, speed: 1.3 + (i % 3) * 0.3, phase: i * 1.7 });
    }
    scene.add(this.dogBodies, this.dogHeads);
  }

  /** Align pedestrians along real sidewalks of nearby loaded roads so nobody walks mid-asphalt. */
  bindToSidewalks(tileStreamer) {
    const spots = [];
    for (const entry of tileStreamer.loaded.values()) {
      if (entry.level !== 'near' || !entry.data || !entry.data.r) continue;
      for (const r of entry.data.r) {
        if ((r.sw || 0) >= 1.2 && !r.br && !r.tn && r.p && r.p.length >= 2) {
          const [x0, z0] = r.p[0];
          const [x1, z1] = r.p[1];
          const seg = Math.hypot(x1 - x0, z1 - z0);
          if (seg < 6) continue;
          const ux = (x1 - x0) / seg;
          const uz = (z1 - z0) / seg;
          const nx = -uz;
          const nz = ux;
          const off = r.w * 0.5 + r.sw * 0.55;
          spots.push({ x: (x0 + x1) * 0.5 + nx * off, z: (z0 + z1) * 0.5 + nz * off, dir: Math.atan2(uz, ux) });
          spots.push({ x: (x0 + x1) * 0.5 - nx * off, z: (z0 + z1) * 0.5 - nz * off, dir: Math.atan2(-uz, -ux) });
        }
      }
    }
    if (!spots.length) return;
    for (let i = 0; i < this.agents.length; i++) {
      const s = spots[i % spots.length];
      this.agents[i].x = this.agents[i].homeX = s.x + (Math.sin(i * 3.1) * 2.0);
      this.agents[i].z = this.agents[i].homeZ = s.z + (Math.cos(i * 2.7) * 2.0);
      this.agents[i].dir = s.dir;
    }
  }

  update(dt, timeSec) {
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      a.x += Math.cos(a.dir) * a.speed * dt;
      a.z += Math.sin(a.dir) * a.speed * dt;
      if (Math.hypot(a.x - a.homeX, a.z - a.homeZ) > 14) a.dir += Math.PI;

      const bob = Math.abs(Math.sin(timeSec * 4.5 + a.phase)) * 0.04;
      const gy = this.terrain.getHeight(a.x, a.z) + SIDEWALK_Y_OFFSET - 0.04;
      this.dummy.position.set(a.x, gy + bob, a.z);
      this.dummy.rotation.order = 'YXZ';
      this.dummy.rotation.set(0, -a.dir, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.legs.setMatrixAt(i, this.dummy.matrix);
      this.torsos.setMatrixAt(i, this.dummy.matrix);
      this.heads.setMatrixAt(i, this.dummy.matrix);

      this.dummy.position.set(a.x, gy, a.z);
      this.dummy.updateMatrix();
      this.pShadows.setMatrixAt(i, this.dummy.matrix);
    }
    this.legs.instanceMatrix.needsUpdate = true;
    this.torsos.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
    this.pShadows.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.dogs.length; i++) {
      const d = this.dogs[i];
      d.x += Math.sin(d.dir) * d.speed * dt;
      d.z += Math.cos(d.dir) * d.speed * dt;
      if (Math.hypot(d.x - d.homeX, d.z - d.homeZ) > 18) d.dir += Math.PI * 0.85;
      const bob = Math.abs(Math.sin(timeSec * 7.2 + d.phase)) * 0.03;
      const y = this.terrain.getHeight(d.x, d.z) + 0.16 + bob;
      this.dummy.position.set(d.x, y, d.z);
      this.dummy.rotation.set(0, d.dir, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.dogBodies.setMatrixAt(i, this.dummy.matrix);
      this.dogHeads.setMatrixAt(i, this.dummy.matrix);
    }
    this.dogBodies.instanceMatrix.needsUpdate = true;
    this.dogHeads.instanceMatrix.needsUpdate = true;
  }
}
