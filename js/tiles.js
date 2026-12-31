import * as THREE from 'three';
import { TILE_SIZE } from './coords.js';
import { buildTerrainTile, buildWaterMesh, buildLandCoverMeshes } from './ground.js';
import { buildRoadsMesh } from './roads.js';
import { buildBuildingsMeshes } from './buildings.js';
import { buildTreesMeshes } from './trees.js';
import { buildPropsMeshes } from './props.js';

/**
 * 200m × 200m tile streamer with incremental build queue (< 6ms per frame budget)
 * and near/far LOD switching to stay within 450 draw calls & 2.2M triangles.
 */
export class TileStreamer {
  constructor(scene, terrain, indexMeta, isExcluded = null) {
    this.scene = scene;
    this.terrain = terrain;
    this.isExcluded = isExcluded;
    this.tileMap = new Map(); // key "tx_tz" -> { tx, tz, bCount, rCount }
    for (const t of indexMeta.tiles || []) {
      this.tileMap.set(`${t.tx}_${t.tz}`, t);
    }

    this.loaded = new Map();   // key -> { group, level, data, tx, tz }
    this.fetching = new Set(); // key
    this.dataCache = new Map();// key -> parsed JSON
    this.buildQueue = [];      // { key, tx, tz, level, data }
    this.nearRadius = 1;       // 3×3 ultra-detailed tiles around player
    this.farRadius = 2;        // integer radius, pruned by dist <= 2.05 (~13 tiles) for DC <= 450
    this.lastCenter = { tx: 99999, tz: 99999 };
    this.collisionBuildings = []; // cached nearby buildings for bike collision
    this.collisionDirty = true;
    this.onInitialReady = null;
    this.initialSent = false;
  }

  _key(tx, tz) {
    return `${tx}_${tz}`;
  }

  _disposeGroup(group) {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    this.scene.remove(group);
  }

  update(playerX, playerZ, force = false) {
    const ctx = Math.floor(playerX / TILE_SIZE);
    const ctz = Math.floor(playerZ / TILE_SIZE);

    if (force || ctx !== this.lastCenter.tx || ctz !== this.lastCenter.tz) {
      this.lastCenter = { tx: ctx, tz: ctz };
      this._refreshDesired(ctx, ctz);
      this.collisionDirty = true;
    }

    // Incremental build queue: strictly budgeted < 6ms per frame
    const tStart = performance.now();
    let built = 0;
    while (this.buildQueue.length > 0) {
      const job = this.buildQueue.shift();
      const existing = this.loaded.get(job.key);
      if (existing && existing.level === job.level) continue;
      this._buildTileSync(job);
      built++;
      if (performance.now() - tStart > 5.5) break;
    }

    if (built > 0) this.collisionDirty = true;

    if (!this.initialSent && this.fetching.size === 0 && this.buildQueue.length === 0) {
      this.initialSent = true;
      if (this.onInitialReady) this.onInitialReady();
    }
  }

  _refreshDesired(ctx, ctz) {
    const desired = new Map();
    for (let dz = -this.farRadius; dz <= this.farRadius; dz++) {
      for (let dx = -this.farRadius; dx <= this.farRadius; dx++) {
        const dist = Math.hypot(dx, dz);
        if (dist > 2.05) continue;
        const tx = ctx + dx;
        const tz = ctz + dz;
        const key = this._key(tx, tz);
        if (!this.tileMap.has(key)) continue;
        const level = dist <= this.nearRadius + 0.4 ? 'near' : 'far';
        desired.set(key, { tx, tz, level, dist });
      }
    }

    // Unload tiles outside farRadius
    for (const [key, entry] of this.loaded.entries()) {
      if (!desired.has(key)) {
        this._disposeGroup(entry.group);
        this.loaded.delete(key);
      }
    }

    // Sort by distance so closest tiles build first
    const list = Array.from(desired.entries()).sort((a, b) => a[1].dist - b[1].dist);
    this.buildQueue = this.buildQueue.filter((j) => desired.has(j.key));
    const queuedKeys = new Set(this.buildQueue.map((j) => j.key));

    for (const [key, info] of list) {
      const existing = this.loaded.get(key);
      if (existing && existing.level === info.level) continue;
      if (queuedKeys.has(key)) continue;

      if (this.dataCache.has(key)) {
        this.buildQueue.push({
          key,
          tx: info.tx,
          tz: info.tz,
          level: info.level,
          data: this.dataCache.get(key),
        });
      } else if (!this.fetching.has(key)) {
        this._fetchTile(key, info.tx, info.tz, info.level);
      }
    }
  }

  async _fetchTile(key, tx, tz, level) {
    this.fetching.add(key);
    try {
      const res = await fetch(`./data/tiles/${key}.json`);
      if (!res.ok) return;
      const data = await res.json();
      this.dataCache.set(key, data);
      this.buildQueue.push({ key, tx, tz, level, data });
    } catch {
      // Ignore transient missing tile
    } finally {
      this.fetching.delete(key);
    }
  }

  _buildTileSync(job) {
    const { key, tx, tz, level, data } = job;
    const detailed = level === 'near';
    const existing = this.loaded.get(key);
    if (existing) {
      this._disposeGroup(existing.group);
    }

    const group = new THREE.Group();
    const bCount = (data.b && data.b.length) || 0;

    // Terrain grid
    group.add(buildTerrainTile(this.terrain, tx, tz, detailed ? 12 : 4, bCount));

    const isCross = (Math.abs(tx - this.lastCenter.tx) + Math.abs(tz - this.lastCenter.tz)) <= 1;

    // Land cover & water (detailed land cover only on closest 5 cross tiles to keep DC <= 450)
    if (detailed && isCross && data.lc && data.lc.length) {
      for (const m of buildLandCoverMeshes(data.lc, this.terrain)) group.add(m);
    }
    if (data.w && data.w.length) {
      const wm = buildWaterMesh(data.w, this.terrain);
      if (wm) group.add(wm);
    }

    // Roads
    if (data.r && data.r.length) {
      for (const m of buildRoadsMesh(data.r, this.terrain, detailed)) group.add(m);
    }

    // Buildings
    if (data.b && data.b.length) {
      for (const m of buildBuildingsMeshes(data.b, this.terrain, detailed, this.isExcluded)) group.add(m);
    }

    // Trees & street props (trees on all near tiles, street props on closest 5 cross tiles)
    if (detailed) {
      if (data.t && data.t.length) {
        for (const m of buildTreesMeshes(data.t, this.terrain, this.isExcluded)) group.add(m);
      }
      if (isCross) {
        for (const m of buildPropsMeshes(data, this.terrain)) group.add(m);
      }
    }

    this.scene.add(group);
    this.loaded.set(key, { group, level, data, tx, tz });
  }

  /**
   * Collect building footprints within 1 tile of player for bike collision response.
   */
  getNearbyBuildings(x, z) {
    const ctx = Math.floor(x / TILE_SIZE);
    const ctz = Math.floor(z / TILE_SIZE);
    if (!this.collisionDirty && this._collTx === ctx && this._collTz === ctz) {
      return this.collisionBuildings;
    }
    this._collTx = ctx;
    this._collTz = ctz;
    this.collisionDirty = false;
    const out = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const entry = this.loaded.get(this._key(ctx + dx, ctz + dz));
        if (!entry || !entry.data || !entry.data.b) continue;
        for (const b of entry.data.b) {
          out.push(b);
        }
      }
    }
    this.collisionBuildings = out;
    return out;
  }

  getLoadedCount() {
    return this.loaded.size;
  }
}
