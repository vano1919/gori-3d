// Single height authority for Gori 3D (terrain, roads, buildings, trees, bike, camera)

export class Terrain {
  constructor(meta, buffer) {
    this.meta = meta;
    this.width = meta.width;
    this.height = meta.height;
    this.xMin = meta.xMin;
    this.zMin = meta.zMin;
    this.cellSize = meta.cellSize;
    this.elevMin = meta.elevMin;
    this.elevScale = meta.elevScale;
    this.data = new Uint16Array(buffer);
    this.xMax = this.xMin + (this.width - 1) * this.cellSize;
    this.zMax = this.zMin + (this.height - 1) * this.cellSize;
  }

  static async load() {
    const [metaRes, binRes] = await Promise.all([
      fetch('./data/terrain.json'),
      fetch('./data/terrain.bin'),
    ]);
    if (!metaRes.ok || !binRes.ok) {
      throw new Error('Failed to load terrain data');
    }
    const meta = await metaRes.json();
    const buffer = await binRes.arrayBuffer();
    return new Terrain(meta, buffer);
  }

  _sampleGrid(ix, iz) {
    const cx = Math.max(0, Math.min(this.width - 1, ix));
    const cz = Math.max(0, Math.min(this.height - 1, iz));
    return this.elevMin + this.data[cz * this.width + cx] * this.elevScale;
  }

  /** Bilinear height in metres (y up) relative to sea level. */
  getHeight(x, z) {
    const fx = (x - this.xMin) / this.cellSize;
    const fz = (z - this.zMin) / this.cellSize;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = Math.max(0, Math.min(1, fx - ix));
    const tz = Math.max(0, Math.min(1, fz - iz));
    const h00 = this._sampleGrid(ix, iz);
    const h10 = this._sampleGrid(ix + 1, iz);
    const h01 = this._sampleGrid(ix, iz + 1);
    const h11 = this._sampleGrid(ix + 1, iz + 1);
    const h0 = h00 + (h10 - h00) * tx;
    const h1 = h01 + (h11 - h01) * tx;
    return h0 + (h1 - h0) * tz;
  }

  /** Approximate surface normal (unit vector) at (x, z). */
  getNormal(x, z, step = 4) {
    const hL = this.getHeight(x - step, z);
    const hR = this.getHeight(x + step, z);
    const hD = this.getHeight(x, z - step);
    const hU = this.getHeight(x, z + step);
    const nx = hL - hR;
    const ny = 2 * step;
    const nz = hD - hU;
    const len = Math.hypot(nx, ny, nz) || 1;
    return { x: nx / len, y: ny / len, z: nz / len };
  }
}
