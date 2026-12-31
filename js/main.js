import * as THREE from 'three';
import { ll, unll, headingToYaw, parseStartParam } from './coords.js';
import { Terrain } from './terrain.js';
import { buildOuterSkirt, updateWater } from './ground.js';
import { updateFlags } from './flag.js';
import { buildStalinBoulevard } from './boulevard.js';
import { SkySystem } from './sky.js';
import { TileStreamer } from './tiles.js';
import { BikeController } from './bike.js';
import { UI } from './ui.js';
import { buildAllLandmarks } from './landmarks/index.js';
import { TrafficSystem } from './cars.js';
import { PeopleSystem } from './people.js';
import { SoundSystem } from './sound.js';
import { setPropsNight } from './props.js';

const loadingOverlay = document.getElementById('loading-overlay');
const loadingStatus = document.getElementById('loading-status');
const loadingBar = document.getElementById('loading-bar');
const splashOverlay = document.getElementById('splash-overlay');

async function boot() {
  const canvas = document.getElementById('scene-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.25, 8000);

  loadingStatus.textContent = 'რელიეფისა და რუკის ჩატვირთვა…';
  loadingBar.style.width = '28%';
  const [terrain, indexRes] = await Promise.all([
    Terrain.load(),
    fetch('./data/index.json'),
  ]);
  const indexMeta = await indexRes.json();

  loadingStatus.textContent = 'ღირსშესანიშნაობებისა და ქუჩების აწყობა…';
  loadingBar.style.width = '60%';

  const sky = new SkySystem(scene);
  scene.add(buildOuterSkirt(terrain));

  const landmarks = buildAllLandmarks(scene, terrain);
  scene.add(buildStalinBoulevard(terrain));

  const hasAtParam = new URLSearchParams(window.location.search).has('at');
  const startGeo = parseStartParam();
  const startLocal = ll(startGeo.lon, startGeo.lat);
  const startYaw = headingToYaw(startGeo.heading);

  const tiles = new TileStreamer(scene, terrain, indexMeta, landmarks.isExcluded);
  const bike = new BikeController(camera, scene, terrain, tiles, startLocal.x, startLocal.z, startYaw);
  const traffic = new TrafficSystem(scene, terrain);
  const centerLocal = ll(44.1114, 41.98163);
  const people = new PeopleSystem(scene, terrain, centerLocal.x, centerLocal.z);
  const sound = new SoundSystem();

  // Splash Intro Screen only on bare URL (skipped when ?at= is provided for region linking & screenshots)
  let inSplash = !hasAtParam;
  if (inSplash && splashOverlay) {
    splashOverlay.classList.remove('hidden');
    bike.mode = 'fly';
    bike.handlebar.visible = false;
    const overview = ll(44.1165, 41.9765);
    bike.pos.set(overview.x, terrain.getHeight(overview.x, overview.z) + 190, overview.z);
    bike.yaw = headingToYaw(335);
    bike.pitch = -0.34;

    document.getElementById('splash-fly')?.addEventListener('click', () => {
      inSplash = false;
      splashOverlay.classList.add('hidden');
      window.dispatchEvent(new CustomEvent('gori-mode-change', { detail: 'fly' }));
    });
    document.getElementById('splash-bike')?.addEventListener('click', () => {
      inSplash = false;
      splashOverlay.classList.add('hidden');
      bike.mode = 'bike';
      bike.handlebar.visible = true;
      bike.teleport(startLocal.x, startLocal.z, startYaw);
      bike.pitch = -0.02;
      window.dispatchEvent(new CustomEvent('gori-mode-change', { detail: 'bike' }));
    });
  }

  if (startGeo.fly && hasAtParam) {
    bike.mode = 'fly';
    bike.handlebar.visible = false;
    const alt = Number.isFinite(startGeo.alt) && startGeo.alt > 0 ? startGeo.alt : 95;
    bike.pos.y = terrain.getHeight(bike.pos.x, bike.pos.z) + alt;
    bike.pitch = Number.isFinite(startGeo.pitch) ? (startGeo.pitch * Math.PI) / 180 : -0.35;
  }
  if (startGeo.night) {
    sky.toggle();
    setPropsNight(true);
    traffic.setNight(true);
  }

  const ui = new UI(indexMeta, bike, sky, renderer, tiles);
  if (bike.mode === 'fly') {
    const bm = document.getElementById('btn-mode');
    if (bm) bm.textContent = '🕊️ ფრენა';
  }
  if (startGeo.night) {
    const bd = document.getElementById('btn-day');
    if (bd) bd.textContent = '🌙 ღამე';
  }

  const btnSound = document.getElementById('btn-sound');
  if (btnSound) {
    btnSound.addEventListener('click', () => {
      const on = sound.toggle();
      btnSound.textContent = on ? '🔊 ხმა' : '🔇 ხმა';
    });
  }
  window.addEventListener('gori-bell', () => sound.ringBell());

  window.addEventListener('gori-day-toggle', () => {
    setPropsNight(sky.isNight);
    traffic.setNight(sky.isNight);
  });
  document.getElementById('btn-day').addEventListener('click', () => {
    setPropsNight(sky.isNight);
    traffic.setNight(sky.isNight);
  });

  window.__GORI3D__ = {
    get stats() {
      return {
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        loadedTiles: tiles.getLoadedCount(),
        landmarks: landmarks.count,
        mode: bike.mode,
        pos: { x: bike.pos.x, y: bike.pos.y, z: bike.pos.z },
      };
    },
    teleport(lon, lat, heading = 0) {
      const p = ll(lon, lat);
      bike.teleport(p.x, p.z, headingToYaw(heading));
      tiles.update(bike.pos.x, bike.pos.z, true);
    },
  };

  let trafficRefreshCount = 0;
  let peopleBound = false;
  tiles.onInitialReady = () => {
    traffic.refreshRoutes(tiles);
    if (!peopleBound) {
      people.bindToSidewalks(tiles);
      peopleBound = true;
    }
    loadingBar.style.width = '100%';
    loadingOverlay.classList.add('fade-out');
    setTimeout(() => loadingOverlay.remove(), 450);
  };

  tiles.update(bike.pos.x, bike.pos.z, true);
  setTimeout(() => {
    if (document.body.contains(loadingOverlay)) {
      traffic.refreshRoutes(tiles);
      if (!peopleBound) {
        people.bindToSidewalks(tiles);
        peopleBound = true;
      }
      loadingBar.style.width = '100%';
      loadingOverlay.classList.add('fade-out');
      setTimeout(() => loadingOverlay.remove(), 450);
    }
  }, 3500);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let prevTime = performance.now();
  let frameNum = 0;
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = (now - prevTime) / 1000;
    prevTime = now;
    frameNum++;

    if (!inSplash) {
      bike.update(dt);
    } else {
      const ang = now * 0.00008;
      const target = ll(44.1105, 41.9845);
      bike.pos.x = target.x + Math.cos(ang) * 520;
      bike.pos.z = target.z + Math.sin(ang) * 520;
      bike.pos.y = terrain.getHeight(target.x, target.z) + 195;
      camera.position.copy(bike.pos);
      camera.lookAt(target.x, terrain.getHeight(target.x, target.z) + 12, target.z);
    }

    tiles.update(bike.pos.x, bike.pos.z);
    if (frameNum % 120 === 0 && trafficRefreshCount < 10) {
      traffic.refreshRoutes(tiles);
      if (!peopleBound) { people.bindToSidewalks(tiles); peopleBound = true; }
      trafficRefreshCount++;
    }
    traffic.update(dt);
    people.update(dt, now * 0.001);
    updateFlags(now * 0.001);
    updateWater(dt);
    sky.update(bike.pos);
    const geo = unll(bike.pos.x, bike.pos.z);
    sound.update(dt, bike.speed, sky.isNight, geo.lon, geo.lat);

    renderer.render(scene, camera);
    ui.update();
  }
  requestAnimationFrame(animate);
}

boot().catch((err) => {
  console.error(err);
  loadingStatus.textContent = `შეცდომა: ${err.message}`;
});
