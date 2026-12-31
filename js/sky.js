import * as THREE from 'three';
import { getTextures } from './textures.js';

function makeDaySkyTex() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  // Rich Georgian daytime sky gradient (deep azure zenith -> luminous warm horizon)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.00, '#2c68b8');
  g.addColorStop(0.28, '#5a94d1');
  g.addColorStop(0.46, '#b8d3eb');
  g.addColorStop(0.52, '#e8e6df');
  g.addColorStop(0.65, '#c2c4bc');
  g.addColorStop(1.00, '#8d948d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Layered soft sunlit cumulus clouds across upper hemisphere
  let s = 417;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < 160; i++) {
    const cx = rnd() * W;
    const cy = 60 + rnd() * (H * 0.38);
    const rx = 28 + rnd() * 78;
    const ry = 8 + rnd() * 22;
    const puffs = 3 + Math.floor(rnd() * 4);
    for (let p = 0; p < puffs; p++) {
      const px = cx + (rnd() - 0.5) * rx * 1.1;
      const py = cy + (rnd() - 0.5) * ry * 0.9;
      const r = ry * (0.9 + rnd() * 0.9);
      // Warm sunlit top puff
      const cg = ctx.createRadialGradient(px, py - r * 0.25, r * 0.1, px, py, r);
      cg.addColorStop(0.0, 'rgba(255,253,246,0.52)');
      cg.addColorStop(0.55, 'rgba(242,246,252,0.28)');
      cg.addColorStop(1.0, 'rgba(220,232,245,0.0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.9, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle blue-grey cloud belly shadow
    ctx.fillStyle = 'rgba(130,152,178,0.10)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.45, rx * 0.85, ry * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft sun glow disc
  const sunG = ctx.createRadialGradient(W * 0.22, H * 0.31, 4, W * 0.22, H * 0.31, 95);
  sunG.addColorStop(0.0, 'rgba(255,250,226,0.95)');
  sunG.addColorStop(0.22, 'rgba(255,238,188,0.48)');
  sunG.addColorStop(1.0, 'rgba(255,238,188,0.0)');
  ctx.fillStyle = sunG;
  ctx.fillRect(W * 0.22 - 100, H * 0.31 - 100, 200, 200);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNightSkyTex() {
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#050a16');
  g.addColorStop(0.45, '#13223b');
  g.addColorStop(0.55, '#1a2740');
  g.addColorStop(1.0, '#090f1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 240; i++) {
    const x = (i * 197) % W;
    const y = (i * 83) % (H * 0.45);
    const r = (i % 7 === 0) ? 1.4 : 0.8;
    ctx.fillStyle = `rgba(255,250,235,${0.4 + (i % 6) * 0.1})`;
    ctx.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Cloudy photorealistic sky dome, crisp directional sunlight with tight dappled shadow frustum,
 * atmospheric haze, and day/night switch.
 */
export class SkySystem {
  constructor(scene) {
    this.scene = scene;
    this.isNight = false;

    this.fog = new THREE.FogExp2(0xdce2e4, 0.00030);
    scene.fog = this.fog;

    this.hemi = new THREE.HemisphereLight(0xcde6ff, 0x7e7660, 0.96);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff1d2, 2.2);
    this.sun.position.set(220, 310, 140);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 30;
    this.sun.shadow.camera.far = 850;
    const d = 140;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0004;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.dayTex = makeDaySkyTex();
    this.nightTex = makeNightSkyTex();

    const skyGeo = new THREE.SphereGeometry(6200, 32, 18);
    this.skyMat = new THREE.MeshBasicMaterial({
      map: this.dayTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.dome = new THREE.Mesh(skyGeo, this.skyMat);
    scene.add(this.dome);

    this.applyMode();
  }

  toggle() {
    this.isNight = !this.isNight;
    this.applyMode();
    return this.isNight;
  }

  applyMode() {
    if (!this.isNight) {
      this.skyMat.map = this.dayTex;
      this.skyMat.needsUpdate = true;
      this.fog.color.setHex(0xdce2e4);
      this.fog.density = 0.00030;
      this.hemi.color.setHex(0xcde6ff);
      this.hemi.groundColor.setHex(0x7e7660);
      this.hemi.intensity = 0.96;
      this.sun.color.setHex(0xfff1d2);
      this.sun.intensity = 2.2;
      this.scene.background = new THREE.Color(0xdce2e4);
    } else {
      this.skyMat.map = this.nightTex;
      this.skyMat.needsUpdate = true;
      this.fog.color.setHex(0x10192b);
      this.fog.density = 0.00060;
      this.hemi.color.setHex(0x3f5b8e);
      this.hemi.groundColor.setHex(0x191d24);
      this.hemi.intensity = 0.50;
      this.sun.color.setHex(0x8fb5f0);
      this.sun.intensity = 0.65;
      this.scene.background = new THREE.Color(0x0d1626);
    }
    try {
      getTextures().setNight(this.isNight);
    } catch {
      // ignore during early init
    }
  }

  update(playerPos) {
    this.dome.position.set(playerPos.x, playerPos.y, playerPos.z);
    if (!this.isNight) {
      this.sun.position.set(playerPos.x + 190, playerPos.y + 290, playerPos.z + 135);
    } else {
      this.sun.position.set(playerPos.x - 160, playerPos.y + 260, playerPos.z + 120);
    }
    this.sun.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    this.sun.target.updateMatrixWorld();
  }
}
