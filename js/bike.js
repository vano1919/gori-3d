import * as THREE from 'three';
import { ROAD_Y_OFFSET } from './roads.js';

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    const intersect = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * First-person bicycle controller with Batumi-grade cockpit:
 * - Curved ergonomic handlebars, brake levers, gloved rider hands
 * - Brass bell (B key triggers chime)
 * - Live digital speedometer CanvasTexture between the grips
 * - Slope physics, collision, mobile touch controls, and flyover mode (F key)
 */
export class BikeController {
  constructor(camera, scene, terrain, tileStreamer, startX, startZ, startYaw) {
    this.camera = camera;
    this.terrain = terrain;
    this.tileStreamer = tileStreamer;

    this.mode = 'bike'; // 'bike' | 'fly'
    this.eyeHeight = 1.66;
    this.pos = new THREE.Vector3(startX, terrain.getHeight(startX, startZ) + ROAD_Y_OFFSET + this.eyeHeight, startZ);
    this.yaw = startYaw;     // radians, 0 = north (-z)
    this.pitch = -0.02;
    this.speed = 0;          // m/s
    this.steerAngle = 0;
    this.lastSpeedShown = -1;

    this.keys = new Set();
    this.touch = { left: false, right: false, pedal: false, brake: false };
    this.dragging = false;
    this.lastMouse = { x: 0, y: 0 };

    // Live digital handlebar speedometer canvas
    this.speedCanvas = document.createElement('canvas');
    this.speedCanvas.width = 160;
    this.speedCanvas.height = 96;
    this.speedCtx = this.speedCanvas.getContext('2d');
    this.speedTex = new THREE.CanvasTexture(this.speedCanvas);
    this.speedTex.colorSpace = THREE.SRGBColorSpace;
    this._drawSpeedo(0);

    this.handlebar = this._createCockpit();
    this.camera.add(this.handlebar);
    scene.add(this.camera);

    this._bindEvents();
  }

  _drawSpeedo(kmh) {
    const ctx = this.speedCtx;
    ctx.fillStyle = '#0d141d';
    ctx.fillRect(0, 0, 160, 96);
    ctx.strokeStyle = '#33465a';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 152, 88);
    ctx.fillStyle = '#e8f7ff';
    ctx.font = 'bold 46px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(kmh)), 80, 56);
    ctx.fillStyle = '#7cd8d5';
    ctx.font = '600 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('კმ/სთ', 80, 80);
    this.speedTex.needsUpdate = true;
  }

  _createCockpit() {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.38, metalness: 0.65 });
    const grip = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.92, metalness: 0.0 });
    const glove = new THREE.MeshStandardMaterial({ color: 0x5c4230, roughness: 0.85, metalness: 0.04 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd9b34a, roughness: 0.22, metalness: 0.88 });
    const screenMat = new THREE.MeshBasicMaterial({ map: this.speedTex });

    // Main bar
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 10), metal);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, -0.32, -0.58);
    g.add(bar);

    // Stem + mount
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.05, 0.20), metal);
    stem.position.set(0, -0.34, -0.50);
    g.add(stem);

    // Center digital speedometer display
    const dashBody = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.072, 0.022), metal);
    dashBody.position.set(0, -0.275, -0.555);
    dashBody.rotation.x = -0.35;
    g.add(dashBody);
    const dashScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.098, 0.058), screenMat);
    dashScreen.position.set(0, -0.273, -0.542);
    dashScreen.rotation.x = -0.35;
    g.add(dashScreen);

    // Grips, brake levers & gloved rider hands
    for (const side of [-1, 1]) {
      const grp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.145, 10), grip);
      grp.rotation.z = Math.PI / 2;
      grp.position.set(side * 0.30, -0.32, -0.58);
      g.add(grp);

      // Brake lever
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.014), metal);
      lever.position.set(side * 0.24, -0.325, -0.62);
      lever.rotation.y = side * 0.22;
      g.add(lever);

      // Leather cycling glove gripping bar
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), glove);
      hand.scale.set(1.22, 0.85, 1.15);
      hand.position.set(side * 0.305, -0.312, -0.568);
      g.add(hand);

      // Forearm / wrist cuff angling back toward rider
      const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.22, 8), glove);
      wrist.rotation.x = Math.PI * 0.44;
      wrist.rotation.z = side * -0.24;
      wrist.position.set(side * 0.335, -0.348, -0.45);
      g.add(wrist);
    }

    // Classic brass bell on left bar
    const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.65), brass);
    bellDome.position.set(-0.145, -0.296, -0.575);
    g.add(bellDome);
    const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10), metal);
    bellBase.position.set(-0.145, -0.302, -0.575);
    g.add(bellBase);

    return g;
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'KeyF') {
        this.toggleMode();
        window.dispatchEvent(new CustomEvent('gori-mode-change', { detail: this.mode }));
      }
      if (e.code === 'KeyN') {
        window.dispatchEvent(new CustomEvent('gori-day-toggle'));
      }
      if (e.code === 'KeyB') {
        window.dispatchEvent(new CustomEvent('gori-bell'));
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    const canvas = document.getElementById('scene-canvas');
    canvas.addEventListener('mousedown', (e) => {
      this.dragging = true;
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      this.yaw -= dx * 0.004;
      this.pitch = Math.max(-1.2, Math.min(1.0, this.pitch - dy * 0.004));
    });

    document.querySelectorAll('[data-ctrl]').forEach((btn) => {
      const ctrl = btn.dataset.ctrl;
      const down = (e) => { e.preventDefault(); this.touch[ctrl] = true; };
      const up = (e) => { e.preventDefault(); this.touch[ctrl] = false; };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('mousedown', down);
      btn.addEventListener('mouseup', up);
      btn.addEventListener('mouseleave', up);
    });
  }

  toggleMode() {
    this.mode = this.mode === 'bike' ? 'fly' : 'bike';
    this.handlebar.visible = this.mode === 'bike';
    if (this.mode === 'fly') {
      this.pos.y = Math.max(this.pos.y + 85, this.terrain.getHeight(this.pos.x, this.pos.z) + 95);
      this.pitch = -0.35;
    } else {
      this.pos.y = this.terrain.getHeight(this.pos.x, this.pos.z) + ROAD_Y_OFFSET + this.eyeHeight;
      this.pitch = -0.02;
      this.speed = 0;
    }
    return this.mode;
  }

  teleport(x, z, yaw = null) {
    this.pos.x = x;
    this.pos.z = z;
    if (yaw !== null) this.yaw = yaw;
    this.speed = 0;
    const h = this.terrain.getHeight(x, z);
    this.pos.y = this.mode === 'bike' ? h + ROAD_Y_OFFSET + this.eyeHeight : Math.max(h + 95, this.pos.y);
  }

  update(dt) {
    dt = Math.min(0.05, dt);
    const fwd = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.pedal;
    const back = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.brake;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touch.left;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touch.right;
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    if (this.mode === 'bike') {
      const targetSteer = (left ? 1 : 0) - (right ? 1 : 0);
      this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 8);

      const maxSpeed = sprint ? 11.5 : 7.5;
      const dirX = -Math.sin(this.yaw);
      const dirZ = -Math.cos(this.yaw);

      const hHere = this.terrain.getHeight(this.pos.x, this.pos.z);
      const hAhead = this.terrain.getHeight(this.pos.x + dirX * 2, this.pos.z + dirZ * 2);
      const slope = (hAhead - hHere) / 2;

      let accel = -slope * 9.8 * 0.55;
      if (fwd) accel += sprint ? 7.5 : 5.2;
      if (back) accel -= this.speed > 0.2 ? 9.0 : 3.2;

      this.speed += accel * dt;
      this.speed *= Math.max(0, 1 - (fwd || back ? 0.55 : 1.4) * dt);
      this.speed = Math.max(-2.5, Math.min(maxSpeed + (slope < 0 ? -slope * 18 : 0), this.speed));

      const turnFactor = Math.abs(this.speed) > 0.4 ? Math.sign(this.speed) * Math.min(1, Math.abs(this.speed) / 3) : 0.7;
      this.yaw += this.steerAngle * 1.45 * turnFactor * dt;

      const nx = this.pos.x + (-Math.sin(this.yaw)) * this.speed * dt;
      const nz = this.pos.z + (-Math.cos(this.yaw)) * this.speed * dt;

      const nearby = this.tileStreamer.getNearbyBuildings(nx, nz);
      let blocked = false;
      for (const b of nearby) {
        if (b.p && b.p.length >= 3 && pointInPoly(nx, nz, b.p)) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        this.pos.x = nx;
        this.pos.z = nz;
      } else {
        this.speed *= -0.2;
      }

      this.pos.x = Math.max(this.terrain.xMin + 50, Math.min(this.terrain.xMax - 50, this.pos.x));
      this.pos.z = Math.max(this.terrain.zMin + 50, Math.min(this.terrain.zMax - 50, this.pos.z));

      const groundY = this.terrain.getHeight(this.pos.x, this.pos.z) + ROAD_Y_OFFSET;
      this.pos.y += (groundY + this.eyeHeight - this.pos.y) * Math.min(1, dt * 14);

      this.camera.position.copy(this.pos);
      const lean = this.steerAngle * Math.min(0.08, Math.abs(this.speed) * 0.01);
      const slopePitch = Math.max(-0.25, Math.min(0.25, Math.atan(slope) * 0.65));
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.pitch + slopePitch, this.yaw, lean);

      this.handlebar.rotation.y = this.steerAngle * 0.22;
      this.handlebar.position.y = Math.sin(performance.now() * 0.014) * Math.min(0.012, Math.abs(this.speed) * 0.0015);

      const kmh = Math.round(Math.abs(this.speed) * 3.6);
      if (kmh !== this.lastSpeedShown) {
        this.lastSpeedShown = kmh;
        this._drawSpeedo(kmh);
      }
    } else {
      const flySpeed = (sprint ? 160 : 65) * dt;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      if (fwd) { this.pos.x -= sinY * flySpeed; this.pos.z -= cosY * flySpeed; }
      if (back) { this.pos.x += sinY * flySpeed; this.pos.z += cosY * flySpeed; }
      if (left) { this.pos.x -= cosY * flySpeed; this.pos.z += sinY * flySpeed; }
      if (right) { this.pos.x += cosY * flySpeed; this.pos.z -= sinY * flySpeed; }
      if (this.keys.has('KeyE') || this.keys.has('Space')) this.pos.y += flySpeed;
      if (this.keys.has('KeyQ')) this.pos.y -= flySpeed;

      const minH = this.terrain.getHeight(this.pos.x, this.pos.z) + 4;
      this.pos.y = Math.max(minH, Math.min(1800, this.pos.y));
      this.pos.x = Math.max(this.terrain.xMin + 50, Math.min(this.terrain.xMax - 50, this.pos.x));
      this.pos.z = Math.max(this.terrain.zMin + 50, Math.min(this.terrain.zMax - 50, this.pos.z));

      this.camera.position.copy(this.pos);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      this.speed = (fwd || back || left || right) ? (sprint ? 160 : 65) : 0;
    }
  }
}
