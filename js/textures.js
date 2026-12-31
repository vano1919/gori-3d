import * as THREE from 'three';

/**
 * Real Poly Haven CC0 photo-scanned PBR texture engine for Gori 3D (1:1 Metric Scale).
 *
 * Key architectural rules:
 * - Upper-floor repeatable facade textures NEVER contain ground-floor shopfronts.
 * - Dedicated `shopfront` material (3.4m tall, 3 bays = 11.4m wide) is applied ONLY
 *   to the ground floor (maxY .. maxY + 3.4m) of multi-story urban buildings.
 * - Dedicated `plinth` material covers slope foundation skirts (minY-2.5 .. maxY)
 *   so terrain slope NEVER stretches or distorts above-ground window proportions.
 * - Every facade exports exact metric dimensions via FACADE_METRICS:
 *     { bayW: meters per horizontal window bay, cols: bays per tile, tileH: meters per full tile height }
 */

const texLoader = new THREE.TextureLoader();

function loadRepeatTex(url, isColor = false, repeat = 1) {
  const t = texLoader.load(url);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat !== 1) t.repeat.set(repeat, repeat);
  return t;
}

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483647;
  };
}

function finalizeTex(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawRealisticWindow(ctx, emCtx, wx, wy, ww, wh, cfg, rand) {
  // Subtle recessed reveal shadow
  ctx.fillStyle = 'rgba(22,16,12,0.36)';
  ctx.fillRect(wx - 3, wy - 2, ww + 6, wh + 5);
  // Outer window frame
  ctx.fillStyle = cfg.frame;
  ctx.fillRect(wx - 1.5, wy - 1.5, ww + 3, wh + 3);
  // Projecting sill
  ctx.fillStyle = cfg.trim;
  ctx.fillRect(wx - 5, wy + wh, ww + 10, 5.5);

  // Sky-reflecting glass
  const gGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
  gGrad.addColorStop(0.0, '#80a3bf');
  gGrad.addColorStop(0.38, '#4e6c87');
  gGrad.addColorStop(0.76, '#364b5d');
  gGrad.addColorStop(1.0, '#28333d');
  ctx.fillStyle = gGrad;
  ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);

  // Diagonal sky sheen
  ctx.fillStyle = 'rgba(235,245,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(wx + 2, wy + 2);
  ctx.lineTo(wx + ww * 0.56, wy + 2);
  ctx.lineTo(wx + ww * 0.20, wy + wh - 2);
  ctx.lineTo(wx + 2, wy + wh - 2);
  ctx.closePath();
  ctx.fill();

  // Curtains / blinds
  if (rand() < 0.58) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(240,232,214,0.42)' : 'rgba(198,186,166,0.34)';
    const cw = ww * (0.18 + rand() * 0.14);
    ctx.fillRect(wx + 2, wy + 2, cw, wh - 4);
    ctx.fillRect(wx + ww - 2 - cw, wy + 2, cw, wh - 4);
  }

  // Mullions
  ctx.fillStyle = cfg.frame;
  ctx.fillRect(wx + ww * 0.5 - 1.2, wy + 2, 2.4, wh - 4);
  ctx.fillRect(wx + 2, wy + wh * 0.42, ww - 4, 2.2);

  // Occasional AC unit under sill
  if (rand() < 0.16 && ww > 28) {
    ctx.fillStyle = '#dddad2';
    ctx.fillRect(wx + ww * 0.58, wy + wh + 5, 16, 10);
    ctx.fillStyle = '#555b60';
    ctx.fillRect(wx + ww * 0.58 + 2.5, wy + wh + 6.5, 8, 7);
  }

  if (rand() < (cfg.litChance ?? 0.36)) {
    emCtx.fillStyle = rand() < 0.72 ? '#ffcf86' : '#ffe8b8';
    emCtx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
    emCtx.fillStyle = 'rgba(0,0,0,0.48)';
    emCtx.fillRect(wx + ww * 0.5 - 1.2, wy + 2, 2.4, wh - 4);
  }
}

function paintUpperFacade(colCtx, emCtx, W, H, cfg, baseImg) {
  const rand = seededRand(cfg.seed);

  if (baseImg) {
    const rep = cfg.pbrRepeat || 2;
    const tw = W / rep;
    const th = H / rep;
    for (let y = 0; y < rep; y++) {
      for (let x = 0; x < rep; x++) {
        colCtx.drawImage(baseImg, x * tw, y * th, tw, th);
      }
    }
    if (cfg.tint) {
      colCtx.fillStyle = cfg.tint;
      colCtx.fillRect(0, 0, W, H);
    }
  } else {
    colCtx.fillStyle = cfg.base;
    colCtx.fillRect(0, 0, W, H);
  }

  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, W, H);

  // Subtle horizontal floor slab shadow lines
  const cellW = W / cfg.cols;
  const cellH = H / cfg.rows;
  for (let j = 0; j < cfg.rows; j++) {
    const y = j * cellH;
    colCtx.fillStyle = 'rgba(28,22,16,0.10)';
    colCtx.fillRect(0, y, W, 3);
  }

  if (cfg.panelSeams) {
    colCtx.strokeStyle = 'rgba(42,38,34,0.34)';
    colCtx.lineWidth = 2;
    for (let i = 0; i <= cfg.cols; i++) {
      const x = i * cellW;
      colCtx.beginPath(); colCtx.moveTo(x, 0); colCtx.lineTo(x, H); colCtx.stroke();
    }
    for (let j = 0; j <= cfg.rows; j++) {
      const y = j * cellH;
      colCtx.beginPath(); colCtx.moveTo(0, y); colCtx.lineTo(W, y); colCtx.stroke();
    }
  }

  if (cfg.cornices) {
    for (let j = 0; j <= cfg.rows; j++) {
      const y = j * cellH;
      colCtx.fillStyle = cfg.trim;
      colCtx.fillRect(0, y - 3, W, 6);
    }
  }

  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      if (cfg.skipChance && rand() < cfg.skipChance) continue;
      const ww = cellW * cfg.winW;
      const wh = cellH * cfg.winH;
      const wx = c * cellW + (cellW - ww) * 0.5;
      const wy = r * cellH + (cellH - wh) * (cfg.winY || 0.42);
      drawRealisticWindow(colCtx, emCtx, wx, wy, ww, wh, cfg, rand);
    }
  }
}

function buildFacadeSet(cfg) {
  const W = 512, H = 512;
  const colC = makeCanvas(W, H), colCtx = colC.getContext('2d');
  const emC = makeCanvas(W, H), emCtx = emC.getContext('2d');

  paintUpperFacade(colCtx, emCtx, W, H, cfg, null);
  const colTex = finalizeTex(colC, true);
  const emTex = finalizeTex(emC, true);

  if (cfg.pbrSlot) {
    const img = new Image();
    img.onload = () => {
      paintUpperFacade(colCtx, emCtx, W, H, cfg, img);
      colTex.needsUpdate = true;
      emTex.needsUpdate = true;
    };
    img.src = `./tex/pbr/${cfg.pbrSlot}_diff.jpg`;
  }

  const mat = new THREE.MeshStandardMaterial({
    map: colTex,
    emissiveMap: emTex,
    emissive: new THREE.Color(0xffdfa8),
    emissiveIntensity: 0.0,
    roughness: cfg.roughness || 0.88,
    metalness: cfg.metalness || 0.03,
    vertexColors: true,
  });

  if (cfg.pbrSlot) {
    mat.normalMap = loadRepeatTex(`./tex/pbr/${cfg.pbrSlot}_nor.jpg`, false, cfg.pbrRepeat || 2);
    mat.normalScale = new THREE.Vector2(cfg.norScale || 0.5, cfg.norScale || 0.5);
    mat.roughnessMap = loadRepeatTex(`./tex/pbr/${cfg.pbrSlot}_rough.jpg`, false, cfg.pbrRepeat || 2);
  }
  return mat;
}

function buildShopfrontMat() {
  // Dedicated ground-floor strip: 3 storefront bays = 11.4m wide x 3.4m tall
  const W = 512, H = 192;
  const colC = makeCanvas(W, H), ctx = colC.getContext('2d');
  const emC = makeCanvas(W, H), emCtx = emC.getContext('2d');

  ctx.fillStyle = '#ddd6c8';
  ctx.fillRect(0, 0, W, H);
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, W, H);

  // Stone base plinth strip
  ctx.fillStyle = '#7c7468';
  ctx.fillRect(0, H - 20, W, 20);

  const SHOP_SIGNS = ['მარკეტი', 'აფთიაქი', 'თონე', 'კაფე', 'საცხობი'];
  const AWNING_COLS = ['#1f6d6e', '#7c2624', '#2b4a70'];
  const cols = 3;
  const cellW = W / cols;

  for (let c = 0; c < cols; c++) {
    const sx = c * cellW + 10;
    const sw = cellW - 20;
    const sy = 50;
    const sh = H - 70;
    const awCol = AWNING_COLS[c % AWNING_COLS.length];

    // Upper fascia signboard
    ctx.fillStyle = awCol;
    ctx.fillRect(sx - 2, 12, sw + 4, 28);
    ctx.fillStyle = '#fff8ea';
    ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(SHOP_SIGNS[c % SHOP_SIGNS.length], sx + sw * 0.5, 32);

    // Striped awning
    for (let st = 0; st < 8; st++) {
      const stw = (sw + 8) / 8;
      ctx.fillStyle = st % 2 === 0 ? awCol : '#f4efe2';
      ctx.fillRect(sx - 4 + st * stw, sy - 10, stw, 12);
    }

    // Display glass interior
    const sg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    sg.addColorStop(0, '#96b1c8');
    sg.addColorStop(0.45, '#556876');
    sg.addColorStop(1, '#342c22');
    ctx.fillStyle = sg;
    ctx.fillRect(sx, sy, sw, sh);

    // Subtle interior lit shelf hints
    ctx.fillStyle = 'rgba(255,222,168,0.24)';
    ctx.fillRect(sx + 8, sy + sh * 0.42, sw - 16, 4);
    ctx.fillRect(sx + 8, sy + sh * 0.68, sw - 16, 4);

    // Glass frame + door divider
    ctx.strokeStyle = '#3d3730';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.66, sy);
    ctx.lineTo(sx + sw * 0.66, sy + sh);
    ctx.stroke();

    emCtx.fillStyle = '#ffdaa0';
    emCtx.fillRect(sx + 3, sy + 3, sw - 6, sh - 6);
  }

  return new THREE.MeshStandardMaterial({
    map: finalizeTex(colC, true),
    emissiveMap: finalizeTex(emC, true),
    emissive: new THREE.Color(0xffdfa8),
    emissiveIntensity: 0.0,
    roughness: 0.72,
    metalness: 0.08,
    vertexColors: true,
  });
}

function buildMetalRoofMat() {
  const W = 256, H = 256;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#737c82';
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, 0, 4, H);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 12, 0, 4, H);
  }
  return new THREE.MeshStandardMaterial({
    map: finalizeTex(c, true),
    roughness: 0.52,
    metalness: 0.35,
    vertexColors: true,
  });
}

/**
 * Exact 1:1 metric scale per facade tile (meters).
 * bayW = meters between adjacent window centers (~3.2m–4.0m)
 * cols = number of bays painted horizontally inside 512px
 * tileH = rows * realistic floor height (3.0m–3.25m)
 */
export const FACADE_METRICS = {
  private_house:  { bayW: 3.4, cols: 3, tileH: 6.2  }, // 2 floors × 3.1m
  old_balcony:    { bayW: 3.4, cols: 3, tileH: 6.5  }, // 2 floors × 3.25m
  soviet_panel:   { bayW: 3.2, cols: 4, tileH: 12.2 }, // 4 floors × 3.05m
  kombinati_tufa: { bayW: 3.5, cols: 3, tileH: 9.45 }, // 3 floors × 3.15m
  brick_4_5:      { bayW: 3.4, cols: 4, tileH: 12.4 }, // 4 floors × 3.1m
  soviet_9:       { bayW: 3.2, cols: 4, tileH: 12.0 }, // 4 floors × 3.0m
  modern_apt:     { bayW: 3.6, cols: 4, tileH: 12.8 }, // 4 floors × 3.2m
  school_civic:   { bayW: 3.8, cols: 4, tileH: 11.4 }, // 3 floors × 3.8m
  warehouse:      { bayW: 4.5, cols: 3, tileH: 7.0  }, // 2 rows × 3.5m
  shopfront:      { bayW: 3.8, cols: 3, tileH: 3.4  }, // 1 ground floor × 3.4m
};

let cached = null;

export function getTextures() {
  if (cached) return cached;

  const facades = {
    private_house: buildFacadeSet({
      seed: 11, base: '#e6d8c0', frame: '#f5f1e8', trim: '#c7b59a',
      pbrSlot: 'plaster', pbrRepeat: 2, tint: 'rgba(232,212,180,0.42)', norScale: 0.48,
      cols: 3, rows: 2, winW: 0.36, winH: 0.44, litChance: 0.40,
    }),
    old_balcony: buildFacadeSet({
      seed: 22, base: '#dfbfa0', frame: '#634029', trim: '#eedcc2',
      pbrSlot: 'plaster', pbrRepeat: 2, tint: 'rgba(224,182,140,0.46)', norScale: 0.55,
      cornices: true, cols: 3, rows: 2, winW: 0.36, winH: 0.50, litChance: 0.42,
    }),
    soviet_panel: buildFacadeSet({
      seed: 33, base: '#c9c4ba', frame: '#ebe8e2', trim: '#a09b91',
      pbrSlot: 'concrete', pbrRepeat: 2, tint: 'rgba(205,200,190,0.32)', norScale: 0.48,
      panelSeams: true, cols: 4, rows: 4, winW: 0.42, winH: 0.48, litChance: 0.36,
    }),
    kombinati_tufa: buildFacadeSet({
      seed: 71, base: '#d99e86', frame: '#f4eee4', trim: '#c4836c',
      pbrSlot: 'fortress_stone', pbrRepeat: 2, tint: 'rgba(222,146,120,0.52)', norScale: 0.60,
      cornices: true, cols: 3, rows: 3, winW: 0.38, winH: 0.48, litChance: 0.38,
    }),
    brick_4_5: buildFacadeSet({
      seed: 82, base: '#d6ac80', frame: '#f0ebe2', trim: '#b38964',
      pbrSlot: 'brick', pbrRepeat: 2, tint: 'rgba(220,180,132,0.40)', norScale: 0.65,
      cols: 4, rows: 4, winW: 0.40, winH: 0.46, litChance: 0.38,
    }),
    soviet_9: buildFacadeSet({
      seed: 93, base: '#bdbbb5', frame: '#e6e4df', trim: '#92918b',
      pbrSlot: 'concrete', pbrRepeat: 2, tint: 'rgba(186,184,178,0.34)', norScale: 0.52,
      panelSeams: true, cols: 4, rows: 4, winW: 0.44, winH: 0.50, litChance: 0.34,
    }),
    modern_apt: buildFacadeSet({
      seed: 44, base: '#e8e4dc', frame: '#3d454d', trim: '#bab5ab',
      pbrSlot: 'plaster', pbrRepeat: 2, tint: 'rgba(232,232,230,0.55)', norScale: 0.35,
      cornices: true, cols: 4, rows: 4, winW: 0.52, winH: 0.52, litChance: 0.44, roughness: 0.74,
    }),
    school_civic: buildFacadeSet({
      seed: 55, base: '#ece0c7', frame: '#f2efe7', trim: '#cfbda0',
      pbrSlot: 'plaster', pbrRepeat: 2, tint: 'rgba(236,222,194,0.54)', norScale: 0.42,
      cornices: true, cols: 4, rows: 3, winW: 0.38, winH: 0.54, litChance: 0.28,
    }),
    warehouse: buildFacadeSet({
      seed: 66, base: '#babab6', frame: '#454a4f', trim: '#8c8f8f',
      pbrSlot: 'concrete', pbrRepeat: 2, tint: 'rgba(176,180,184,0.35)', norScale: 0.48,
      cols: 3, rows: 2, winW: 0.36, winH: 0.26, winY: 0.28, skipChance: 0.35, litChance: 0.14, roughness: 0.72, metalness: 0.18,
    }),
    shopfront: buildShopfrontMat(),
  };

  const plinth = new THREE.MeshStandardMaterial({
    map: loadRepeatTex('./tex/pbr/concrete_diff.jpg', true, 1),
    normalMap: loadRepeatTex('./tex/pbr/concrete_nor.jpg', false, 1),
    normalScale: new THREE.Vector2(0.5, 0.5),
    color: new THREE.Color(0x888176),
    roughness: 0.94,
    vertexColors: true,
  });

  const roofs = {
    tile: new THREE.MeshStandardMaterial({
      map: loadRepeatTex('./tex/pbr/roof_tile_diff.jpg', true, 1),
      normalMap: loadRepeatTex('./tex/pbr/roof_tile_nor.jpg', false, 1),
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: loadRepeatTex('./tex/pbr/roof_tile_rough.jpg', false, 1),
      roughness: 0.9,
      vertexColors: true,
    }),
    metal: buildMetalRoofMat(),
    flat: new THREE.MeshStandardMaterial({
      map: loadRepeatTex('./tex/pbr/concrete_diff.jpg', true, 1),
      normalMap: loadRepeatTex('./tex/pbr/concrete_nor.jpg', false, 1),
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: loadRepeatTex('./tex/pbr/concrete_rough.jpg', false, 1),
      roughness: 0.92,
      vertexColors: true,
    }),
  };

  const asphalt = new THREE.MeshStandardMaterial({
    map: loadRepeatTex('./tex/pbr/asphalt_diff.jpg', true, 1),
    normalMap: loadRepeatTex('./tex/pbr/asphalt_nor.jpg', false, 1),
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: loadRepeatTex('./tex/pbr/asphalt_rough.jpg', false, 1),
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const sidewalk = new THREE.MeshStandardMaterial({
    map: loadRepeatTex('./tex/pbr/paver_diff.jpg', true, 1),
    normalMap: loadRepeatTex('./tex/pbr/paver_nor.jpg', false, 1),
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: loadRepeatTex('./tex/pbr/paver_rough.jpg', false, 1),
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const stone = new THREE.MeshStandardMaterial({
    map: loadRepeatTex('./tex/pbr/fortress_stone_diff.jpg', true, 2),
    normalMap: loadRepeatTex('./tex/pbr/fortress_stone_nor.jpg', false, 2),
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: loadRepeatTex('./tex/pbr/fortress_stone_rough.jpg', false, 2),
    roughness: 0.92,
    color: new THREE.Color(0xdccdb4),
  });

  cached = {
    facades,
    plinth,
    roofs,
    asphalt,
    sidewalk,
    stone,
    setNight(isNight) {
      for (const m of Object.values(facades)) {
        m.emissiveIntensity = isNight ? 1.15 : 0.0;
      }
    },
  };
  return cached;
}
