import * as THREE from 'three';

/**
 * Authentic Flag of Georgia (Five-Cross Flag) with procedural 512×340 canvas texture
 * and subtle waving cloth animation. Zero external images.
 */

let flagTex = null;
const wavingFlags = [];

function drawBolnisiCross(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  // Flared curved-end Georgian Bolnisi cross approximation
  const armW = r * 0.44;
  // Horizontal arm
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - armW * 0.92);
  ctx.quadraticCurveTo(cx, cy - armW * 0.28, cx + r, cy - armW * 0.92);
  ctx.lineTo(cx + r, cy + armW * 0.92);
  ctx.quadraticCurveTo(cx, cy + armW * 0.28, cx - r, cy + armW * 0.92);
  ctx.closePath();
  ctx.fill();

  // Vertical arm
  ctx.beginPath();
  ctx.moveTo(cx - armW * 0.92, cy - r);
  ctx.quadraticCurveTo(cx - armW * 0.28, cy, cx - armW * 0.92, cy + r);
  ctx.lineTo(cx + armW * 0.92, cy + r);
  ctx.quadraticCurveTo(cx + armW * 0.28, cy, cx + armW * 0.92, cy - r);
  ctx.closePath();
  ctx.fill();
}

function getFlagTexture() {
  if (flagTex) return flagTex;
  const W = 512, H = 340;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const red = '#FF0000';

  // Crisp white field
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Main St. George cross (proportional: ~20% width)
  const cw = Math.round(H * 0.20);
  ctx.fillStyle = red;
  ctx.fillRect(0, (H - cw) * 0.5, W, cw);
  ctx.fillRect((W - cw) * 0.5, 0, cw, H);

  // 4 Bolnisi crosses centered in the 4 white quadrants
  const qxL = (W - cw) * 0.25;
  const qxR = W - qxL;
  const qyT = (H - cw) * 0.25;
  const qyB = H - qyT;
  const cr = Math.round(H * 0.115);

  drawBolnisiCross(ctx, qxL, qyT, cr, red);
  drawBolnisiCross(ctx, qxR, qyT, cr, red);
  drawBolnisiCross(ctx, qxL, qyB, cr, red);
  drawBolnisiCross(ctx, qxR, qyB, cr, red);

  flagTex = new THREE.CanvasTexture(c);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  flagTex.anisotropy = 4;
  flagTex.needsUpdate = true;
  return flagTex;
}

export function createGeorgianFlag(width = 4.6, height = 3.0) {
  const geo = new THREE.PlaneGeometry(width, height, 10, 4);
  // Anchor left edge at x=0 so flag attaches cleanly to flagpole
  geo.translate(width * 0.5, 0, 0);
  const basePos = new Float32Array(geo.attributes.position.array);
  const mat = new THREE.MeshStandardMaterial({
    map: getFlagTexture(),
    roughness: 0.62,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  wavingFlags.push({ mesh, basePos, width, phase: wavingFlags.length * 1.7 });
  return mesh;
}

export function updateFlags(timeSec) {
  for (const f of wavingFlags) {
    const pos = f.mesh.geometry.attributes.position;
    const arr = pos.array;
    const bp = f.basePos;
    const w = f.width;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = bp[i];
      const by = bp[i + 1];
      const u = Math.max(0, bx / w);
      arr[i + 2] = Math.sin(u * 5.2 - timeSec * 3.4 + f.phase) * 0.22 * u
                 + Math.cos(by * 1.5 - timeSec * 2.2 + f.phase) * 0.05 * u;
    }
    pos.needsUpdate = true;
    f.mesh.geometry.computeVertexNormals();
  }
}
