import { buildGoriFortress } from './gori_fortress.js';
import { buildStalinMuseum } from './stalin_museum.js';
import { buildGoriCathedral } from './gori_cathedral.js';
import { buildDramaTheatre } from './drama_theatre.js';
import { buildWarriorsMemorial } from './warriors_memorial.js';
import { buildCityHall } from './city_hall.js';
import { buildRailwayStation } from './railway_station.js';
import { buildBridges } from './bridges.js';
import { buildGorijvariChurch } from './gorijvari_church.js';
import { buildMarketAndOldTown } from './market_oldtown.js';

/**
 * Instantiate all 10 iconic Gori landmarks and expose exclusion checker
 * so generic Overture buildings never overlap custom landmarks.
 */
export function buildAllLandmarks(scene, terrain) {
  const builders = [
    buildGoriFortress,
    buildStalinMuseum,
    buildGoriCathedral,
    buildDramaTheatre,
    buildWarriorsMemorial,
    buildCityHall,
    buildRailwayStation,
    buildBridges,
    buildGorijvariChurch,
    buildMarketAndOldTown,
  ];

  const excludes = [];
  for (const fn of builders) {
    const res = fn(terrain);
    if (res.group) scene.add(res.group);
    if (res.exclude) excludes.push(...res.exclude);
  }

  return {
    isExcluded(x, z) {
      for (let i = 0; i < excludes.length; i++) {
        const e = excludes[i];
        const dx = x - e.x;
        const dz = z - e.z;
        if (dx * dx + dz * dz < e.r * e.r) return true;
      }
      return false;
    },
    count: builders.length,
  };
}
