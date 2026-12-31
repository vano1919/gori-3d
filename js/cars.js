import * as THREE from 'three';
import { ROAD_Y_OFFSET } from './roads.js';

const MAX_MOVING = 40;
const MAX_PARKED = 28;
const MAX_CARS = MAX_MOVING + MAX_PARKED;

// Soft radial-gradient contact shadow texture glued to asphalt beneath every car
function makeShadowTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  return t;
}

// Sculpted lower sedan body (slightly rounded nose & trunk, bottom sits at y=0.22 above road)
const bodyGeo = new THREE.BoxGeometry(1.78, 0.56, 4.25);
bodyGeo.translate(0, 0.54, 0);

// Tapered cabin greenhouse (smaller top than base for real windshield/rear-glass rake)
function makeCabinGeo() {
  const g = new THREE.BoxGeometry(1.52, 0.54, 2.25);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > 0) {
      p.setX(i, p.getX(i) * 0.86);
      p.setZ(i, p.getZ(i) * 0.72);
    }
  }
  g.computeVertexNormals();
  g.translate(0, 1.07, -0.14);
  return g;
}
const cabinGeo = makeCabinGeo();

// 4 real cylindrical wheels merged into one single BufferGeometry (bottom touches y=0.0!)
function makeFourWheelsGeo() {
  const base = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 10);
  base.rotateZ(Math.PI * 0.5);
  const offsets = [
    [-0.84, 0.31,  1.28],
    [ 0.84, 0.31,  1.28],
    [-0.84, 0.31, -1.24],
    [ 0.84, 0.31, -1.24],
  ];
  const pos = [], norm = [], idx = [];
  let vBase = 0;
  const bp = base.attributes.position;
  const bn = base.attributes.normal;
  const bi = base.index;
  for (const [ox, oy, oz] of offsets) {
    for (let i = 0; i < bp.count; i++) {
      pos.push(bp.getX(i) + ox, bp.getY(i) + oy, bp.getZ(i) + oz);
      norm.push(bn.getX(i), bn.getY(i), bn.getZ(i));
    }
    for (let i = 0; i < bi.count; i++) {
      idx.push(vBase + bi.getX(i));
    }
    vBase += bp.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  merged.setIndex(idx);
  return merged;
}
const wheelsGeo = makeFourWheelsGeo();

const shadowGeo = new THREE.PlaneGeometry(2.35, 4.85);
shadowGeo.rotateX(-Math.PI * 0.5);
shadowGeo.translate(0, 0.025, 0);

const headLightGeo = new THREE.BoxGeometry(1.36, 0.14, 0.10);
headLightGeo.translate(0, 0.56, 2.13);
const tailLightGeo = new THREE.BoxGeometry(1.40, 0.14, 0.10);
tailLightGeo.translate(0, 0.58, -2.13);
const plateGeo = new THREE.BoxGeometry(0.52, 0.12, 0.06);
plateGeo.translate(0, 0.39, 2.14);

const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.42 });
const cabinMat = new THREE.MeshStandardMaterial({ color: 0x263442, roughness: 0.18, metalness: 0.72 });
const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.92, metalness: 0.08 });
const shadowMat = new THREE.MeshBasicMaterial({
  map: makeShadowTex(),
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -4,
  polygonOffsetUnits: -4,
});
const headLightMat = new THREE.MeshStandardMaterial({
  color: 0xffffe8,
  emissive: new THREE.Color(0xfff1c4),
  emissiveIntensity: 0.2,
});
const tailLightMat = new THREE.MeshStandardMaterial({
  color: 0xd92626,
  emissive: new THREE.Color(0xff2e24),
  emissiveIntensity: 0.35,
});
const plateMat = new THREE.MeshBasicMaterial({ color: 0xf6f6f2 });

const CAR_COLORS = [
  new THREE.Color(0xe5e8eb), // white
  new THREE.Color(0x9ca4ac), // silver
  new THREE.Color(0x323840), // graphite
  new THREE.Color(0x7c2624), // burgundy
  new THREE.Color(0x284b70), // navy
  new THREE.Color(0xe6b838), // yellow taxi / marshrutka
  new THREE.Color(0x3d5948), // forest green
];

/**
 * Zero-float multi-part 3D traffic (moving sedans/taxis/marshrutkas + parked curb cars).
 * Every car hugs terrain slope pitch and sits firmly at ROAD_Y_OFFSET with ground contact shadow.
 */
export class TrafficSystem {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.moving = [];
    this.parked = [];
    this.dummy = new THREE.Object3D();

    const makePool = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, MAX_CARS);
      m.count = 0;
      m.frustumCulled = false;
      return m;
    };

    this.bodies = makePool(bodyGeo, bodyMat);
    this.cabins = makePool(cabinGeo, cabinMat);
    this.wheels = makePool(wheelsGeo, wheelMat);
    this.shadows = makePool(shadowGeo, shadowMat);
    this.lights = makePool(headLightGeo, headLightMat);
    this.tails = makePool(tailLightGeo, tailLightMat);
    this.plates = makePool(plateGeo, plateMat);

    this.bodies.castShadow = true;
    this.cabins.castShadow = true;

    scene.add(this.shadows, this.bodies, this.cabins, this.wheels, this.lights, this.tails, this.plates);
  }

  setNight(isNight) {
    headLightMat.emissiveIntensity = isNight ? 2.8 : 0.2;
    tailLightMat.emissiveIntensity = isNight ? 2.4 : 0.35;
  }

  refreshRoutes(tileStreamer) {
    const routes = [];
    for (const entry of tileStreamer.loaded.values()) {
      if (entry.level !== 'near' || !entry.data || !entry.data.r) continue;
      for (const r of entry.data.r) {
        if ((r.w || 0) >= 6.0 && !r.tn && !r.br && r.p && r.p.length >= 2) {
          let len = 0;
          for (let i = 0; i < r.p.length - 1; i++) {
            len += Math.hypot(r.p[i + 1][0] - r.p[i][0], r.p[i + 1][1] - r.p[i][1]);
          }
          if (len >= 28) routes.push({ pts: r.p, len, w: r.w, cls: r.cls || 3 });
        }
      }
    }
    if (!routes.length) return;

    // Moving cars on main roads
    const mainRoutes = routes.filter((rt) => rt.w >= 7.0);
    const activeRoutes = mainRoutes.length ? mainRoutes : routes;
    this.moving = [];
    const nMov = Math.min(MAX_MOVING, activeRoutes.length * 2);
    for (let i = 0; i < nMov; i++) {
      const rt = activeRoutes[i % activeRoutes.length];
      const isVan = i % 7 === 0;
      this.moving.push({
        rt,
        s: (i * 31.7) % rt.len,
        dir: i % 2 === 0 ? 1 : -1,
        speed: isVan ? 6.0 : (6.8 + (i % 4) * 1.4),
        isVan,
        color: isVan ? new THREE.Color(0xf0ede2) : CAR_COLORS[i % CAR_COLORS.length],
      });
    }

    // Parked cars neatly aligned along curbs
    this.parked = [];
    const nPark = Math.min(MAX_PARKED, routes.length * 2);
    for (let i = 0; i < nPark; i++) {
      const rt = routes[(i * 3 + 1) % routes.length];
      const s = 10 + ((i * 19.3) % Math.max(8, rt.len - 20));
      const sp = this._sample(rt.pts, s);
      const len = Math.hypot(sp.dx, sp.dz) || 1;
      const side = i % 2 === 0 ? 1 : -1;
      const ux = (sp.dx / len) * side;
      const uz = (sp.dz / len) * side;
      const nx = -uz;
      const nz = ux;
      const curbOff = Math.max(1.8, rt.w * 0.5 - 1.05);
      this.parked.push({
        x: sp.x + nx * curbOff,
        z: sp.z + nz * curbOff,
        ux,
        uz,
        isVan: i % 8 === 0,
        color: CAR_COLORS[(i + 2) % CAR_COLORS.length],
      });
    }

    const total = this.moving.length + this.parked.length;
    for (let i = 0; i < this.moving.length; i++) {
      this.bodies.setColorAt(i, this.moving[i].color);
    }
    for (let i = 0; i < this.parked.length; i++) {
      this.bodies.setColorAt(this.moving.length + i, this.parked[i].color);
    }
    if (this.bodies.instanceColor) this.bodies.instanceColor.needsUpdate = true;
    this.bodies.count = total;
    this.cabins.count = total;
    this.wheels.count = total;
    this.shadows.count = total;
    this.lights.count = total;
    this.tails.count = total;
    this.plates.count = total;
    this._applyParkedMatrices();
  }

  _sample(pts, dist) {
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const seg = Math.hypot(x1 - x0, z1 - z0);
      if (acc + seg >= dist) {
        const t = seg > 0 ? (dist - acc) / seg : 0;
        return { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, dx: x1 - x0, dz: z1 - z0 };
      }
      acc += seg;
    }
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    return { x: last[0], z: last[1], dx: last[0] - prev[0], dz: last[1] - prev[1] };
  }

  _placeCar(idx, x, z, ux, uz, isVan) {
    const yC = this.terrain.getHeight(x, z) + ROAD_Y_OFFSET;
    const yF = this.terrain.getHeight(x + ux * 1.8, z + uz * 1.8) + ROAD_Y_OFFSET;
    const yB = this.terrain.getHeight(x - ux * 1.8, z - uz * 1.8) + ROAD_Y_OFFSET;
    const pitch = -Math.atan2(yF - yB, 3.6);
    const yaw = Math.atan2(ux, uz);

    this.dummy.position.set(x, yC, z);
    this.dummy.rotation.order = 'YXZ';
    this.dummy.rotation.set(pitch, yaw, 0);
    this.dummy.scale.set(isVan ? 1.08 : 1.0, isVan ? 1.32 : 1.0, isVan ? 1.18 : 1.0);
    this.dummy.updateMatrix();

    this.bodies.setMatrixAt(idx, this.dummy.matrix);
    this.cabins.setMatrixAt(idx, this.dummy.matrix);
    this.wheels.setMatrixAt(idx, this.dummy.matrix);
    this.shadows.setMatrixAt(idx, this.dummy.matrix);
    this.lights.setMatrixAt(idx, this.dummy.matrix);
    this.tails.setMatrixAt(idx, this.dummy.matrix);
    this.plates.setMatrixAt(idx, this.dummy.matrix);
  }

  _applyParkedMatrices() {
    const base = this.moving.length;
    for (let i = 0; i < this.parked.length; i++) {
      const p = this.parked[i];
      this._placeCar(base + i, p.x, p.z, p.ux, p.uz, p.isVan);
    }
    this._flushMatrices();
  }

  _flushMatrices() {
    this.bodies.instanceMatrix.needsUpdate = true;
    this.cabins.instanceMatrix.needsUpdate = true;
    this.wheels.instanceMatrix.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
    this.lights.instanceMatrix.needsUpdate = true;
    this.tails.instanceMatrix.needsUpdate = true;
    this.plates.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    if (!this.moving.length) return;
    for (let i = 0; i < this.moving.length; i++) {
      const c = this.moving[i];
      c.s += c.speed * c.dir * dt;
      if (c.s > c.rt.len) c.s = 0;
      if (c.s < 0) c.s = c.rt.len;

      const sp = this._sample(c.rt.pts, c.s);
      const len = Math.hypot(sp.dx, sp.dz) || 1;
      const ux = (sp.dx / len) * c.dir;
      const uz = (sp.dz / len) * c.dir;
      const nx = -uz;
      const nz = ux;
      const laneOff = Math.min(2.1, c.rt.w * 0.22);
      this._placeCar(i, sp.x + nx * laneOff, sp.z + nz * laneOff, ux, uz, c.isVan);
    }
    this._flushMatrices();
  }
}
