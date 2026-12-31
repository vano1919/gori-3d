// Shared coordinate conversion matching CONTRACT.md (georgia-3d/1)
export const ORIGIN_LON = 44.1231;
export const ORIGIN_LAT = 41.9903;
export const START_DEFAULT = { lon: 44.1118, lat: 41.98135, heading: 0 };
export const TILE_SIZE = 200;

const R = 6378137;
const DEG = Math.PI / 180;
const COS_LAT0 = Math.cos(ORIGIN_LAT * DEG);

/**
 * Convert [lon, lat] (degrees) to local metric { x (east), z (south) }.
 */
export function ll(lon, lat) {
  return {
    x: (lon - ORIGIN_LON) * DEG * R * COS_LAT0,
    z: -(lat - ORIGIN_LAT) * DEG * R,
  };
}

/**
 * Convert local metric (x, z) back to { lon, lat } (degrees).
 */
export function unll(x, z) {
  return {
    lon: ORIGIN_LON + x / (DEG * R * COS_LAT0),
    lat: ORIGIN_LAT - z / (DEG * R),
  };
}

/**
 * Convert heading (degrees clockwise from north, 0 = -z) to Three.js yaw (radians).
 */
export function headingToYaw(headingDeg) {
  return -headingDeg * DEG;
}

/**
 * Parse URL query param ?at=lon,lat,heading
 */
export function parseStartParam() {
  const params = new URLSearchParams(window.location.search);
  const at = params.get('at');
  let lon = START_DEFAULT.lon;
  let lat = START_DEFAULT.lat;
  let heading = START_DEFAULT.heading;
  if (at) {
    const parts = at.split(',').map(Number);
    if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      lon = parts[0];
      lat = parts[1];
      heading = parts.length >= 3 && Number.isFinite(parts[2]) ? parts[2] : 0;
    }
  }
  return {
    lon,
    lat,
    heading,
    fly: params.get('fly') === '1',
    alt: params.has('alt') ? Number(params.get('alt')) : null,
    pitch: params.has('pitch') ? Number(params.get('pitch')) : null,
    night: params.get('night') === '1',
  };
}
