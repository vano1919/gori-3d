import { ll, unll } from './coords.js';

export const GORI_SPOTS = [
  { id: 'stalin_ave',  name: 'სტალინის გამზირი',     lon: 44.1114, lat: 41.98163, h: 18 },
  { id: 'fortress',    name: 'გორის ციხე',           lon: 44.1090, lat: 41.9841,  h: 330 },
  { id: 'museum',      name: 'სტალინის მუზეუმი',     lon: 44.1137, lat: 41.9862,  h: 0 },
  { id: 'cathedral',   name: 'საკათედრო ტაძარი',      lon: 44.1111, lat: 41.98365, h: 15 },
  { id: 'city_hall',   name: 'გორის მერია და მოედანი',lon: 44.1118, lat: 41.98135, h: 0 },
  { id: 'theatre',     name: 'ერისთავის თეატრი',      lon: 44.1131, lat: 41.9816,  h: 0 },
  { id: 'warriors',    name: '8 მეომრის მემორიალი',   lon: 44.1086, lat: 41.9845,  h: 335 },
  { id: 'bridge',      name: 'ლიახვის ხიდი',          lon: 44.1039, lat: 41.9810,  h: 65 },
  { id: 'station',     name: 'რკინიგზის სადგური',     lon: 44.1149, lat: 41.9721,  h: 0 },
  { id: 'kombinati',   name: 'კომბინატის ტუფის ბინები',lon: 44.1140, lat: 41.9725, h: 350 },
];

export class UI {
  constructor(indexMeta, bike, sky, renderer, tileStreamer) {
    this.indexMeta = indexMeta;
    this.bike = bike;
    this.sky = sky;
    this.renderer = renderer;
    this.tileStreamer = tileStreamer;

    this.streetNameEl = document.getElementById('street-name');
    this.searchInput = document.getElementById('search-input');
    this.searchResults = document.getElementById('search-results');
    this.btnPlaces = document.getElementById('btn-places');
    this.placesMenu = document.getElementById('places-menu');
    this.btnMode = document.getElementById('btn-mode');
    this.btnDay = document.getElementById('btn-day');
    this.btnCredits = document.getElementById('btn-credits');
    this.creditsModal = document.getElementById('credits-modal');
    this.creditsClose = document.getElementById('credits-close');
    this.creditsBody = document.getElementById('credits-body');

    this.discToast = document.getElementById('discovery-toast');
    this.discTitle = document.getElementById('disc-title');
    this.discCount = document.getElementById('disc-count');
    this.discovered = new Set();
    this.discTimer = null;

    this.statSpeed = document.getElementById('stat-speed');
    this.statElev = document.getElementById('stat-elev');
    this.statCoord = document.getElementById('stat-coord');
    this.statPerf = document.getElementById('stat-perf');

    this.mmCanvas = document.getElementById('minimap');
    this.mmCtx = this.mmCanvas.getContext('2d');

    this.frameCount = 0;
    this.fpsTimer = performance.now();
    this.fps = 60;

    this._bind();
    this._populatePlaces();
    this._loadCredits();
  }

  _populatePlaces() {
    if (!this.placesMenu) return;
    this.placesMenu.innerHTML = '';
    for (const sp of GORI_SPOTS) {
      const div = document.createElement('div');
      div.className = 'place-item';
      div.textContent = sp.name;
      div.addEventListener('click', () => {
        const p = ll(sp.lon, sp.lat);
        this.bike.teleport(p.x, p.z, -(sp.h * Math.PI) / 180);
        this.placesMenu.classList.add('hidden');
        this._markDiscovered(sp);
      });
      this.placesMenu.appendChild(div);
    }
  }

  _markDiscovered(sp) {
    if (this.discovered.has(sp.id)) return;
    this.discovered.add(sp.id);
    if (!this.discToast) return;
    this.discTitle.textContent = sp.name;
    this.discCount.textContent = `${this.discovered.size} / ${GORI_SPOTS.length}`;
    this.discToast.classList.remove('hidden');
    clearTimeout(this.discTimer);
    this.discTimer = setTimeout(() => this.discToast.classList.add('hidden'), 4200);
  }

  _bind() {
    if (this.btnPlaces) {
      this.btnPlaces.addEventListener('click', () => this.placesMenu.classList.toggle('hidden'));
    }

    this.btnMode.addEventListener('click', () => {
      const m = this.bike.toggleMode();
      this.btnMode.textContent = m === 'bike' ? '🚲 ველო' : '🕊️ ფრენა';
    });
    window.addEventListener('gori-mode-change', (e) => {
      this.btnMode.textContent = e.detail === 'bike' ? '🚲 ველო' : '🕊️ ფრენა';
    });

    const toggleDay = () => {
      const night = this.sky.toggle();
      this.btnDay.textContent = night ? '🌙 ღამე' : '☀️ დღე';
    };
    this.btnDay.addEventListener('click', toggleDay);
    window.addEventListener('gori-day-toggle', toggleDay);

    this.btnCredits.addEventListener('click', () => this.creditsModal.classList.remove('hidden'));
    this.creditsClose.addEventListener('click', () => this.creditsModal.classList.add('hidden'));
    this.creditsModal.addEventListener('click', (e) => {
      if (e.target === this.creditsModal) this.creditsModal.classList.add('hidden');
    });

    const searchItems = this.indexMeta.search || [];
    this.searchInput.addEventListener('input', () => {
      const q = this.searchInput.value.trim().toLowerCase();
      if (!q) {
        this.searchResults.classList.add('hidden');
        return;
      }
      const matches = searchItems.filter((it) => it.name.toLowerCase().includes(q)).slice(0, 12);
      this.searchResults.innerHTML = '';
      if (!matches.length) {
        this.searchResults.innerHTML = '<div class="search-item">ვერ მოიძებნა</div>';
      } else {
        for (const m of matches) {
          const div = document.createElement('div');
          div.className = 'search-item';
          div.innerHTML = `<span>${m.name}</span><span class="type">${m.type === 'road' ? 'ქუჩა' : 'ადგილი'}</span>`;
          div.addEventListener('click', () => {
            const p = ll(m.lon, m.lat);
            this.bike.teleport(p.x, p.z);
            this.searchResults.classList.add('hidden');
            this.searchInput.value = m.name;
          });
          this.searchResults.appendChild(div);
        }
      }
      this.searchResults.classList.remove('hidden');
    });
  }

  async _loadCredits() {
    try {
      const res = await fetch('./credits.json');
      if (!res.ok) return;
      const data = await res.json();
      let html = `<p style="margin-bottom:10px;color:#b7c4d6;"><strong>${data.project || 'გორი 3D'}</strong> — ყველა გამოყენებული ღია წყარო:</p>`;
      for (const s of data.sources || []) {
        html += `
          <div class="credit-item">
            <div><strong>${s.name}</strong>${s.version ? ` <span class="badge">${s.version}</span>` : ''}</div>
            <div class="credit-meta">ავტორი: ${s.author} | ლიცენზია: ${s.license}</div>
            <div class="credit-meta"><a href="${s.url}" target="_blank" rel="noopener">${s.url}</a></div>
            <div>${s.changes || ''}</div>
          </div>
        `;
      }
      this.creditsBody.innerHTML = html;
    } catch {
      this.creditsBody.textContent = 'წყაროების ფაილი ვერ ჩაიტვირთა.';
    }
  }

  _updateStreetAndDiscovery() {
    const px = this.bike.pos.x;
    const pz = this.bike.pos.z;
    // Check nearest named road from loaded near tiles
    let bestName = null;
    let bestD = 32;
    if (this.tileStreamer) {
      for (const entry of this.tileStreamer.loaded.values()) {
        if (entry.level !== 'near' || !entry.data || !entry.data.r) continue;
        for (const r of entry.data.r) {
          if (!r.n || !r.p) continue;
          for (let i = 0; i < r.p.length; i++) {
            const d = Math.hypot(r.p[i][0] - px, r.p[i][1] - pz);
            if (d < bestD) { bestD = d; bestName = r.n; }
          }
        }
      }
    }
    if (bestName && this.streetNameEl) this.streetNameEl.textContent = bestName;

    // Auto-discover nearby iconic Gori landmarks
    for (const sp of GORI_SPOTS) {
      if (this.discovered.has(sp.id)) continue;
      const p = ll(sp.lon, sp.lat);
      if (Math.hypot(px - p.x, pz - p.z) < 55) {
        this._markDiscovered(sp);
        break;
      }
    }
  }

  update() {
    this.frameCount++;
    const now = performance.now();
    if (now - this.fpsTimer >= 500) {
      this.fps = Math.round((this.frameCount * 1000) / (now - this.fpsTimer));
      this.frameCount = 0;
      this.fpsTimer = now;

      const info = this.renderer.info.render;
      this.statPerf.textContent = `FPS ${this.fps} | DC ${info.calls} | Tri ${(info.triangles / 1000).toFixed(0)}k`;

      const { lon, lat } = unll(this.bike.pos.x, this.bike.pos.z);
      this.statSpeed.textContent = String(Math.round(Math.abs(this.bike.speed) * 3.6));
      this.statElev.textContent = this.bike.pos.y.toFixed(0);
      this.statCoord.textContent = `${lon.toFixed(4)}, ${lat.toFixed(4)}`;

      this._updateStreetAndDiscovery();
      this._drawCircularMinimap();
    }
  }

  _drawCircularMinimap() {
    const ctx = this.mmCtx;
    const W = this.mmCanvas.width;
    const H = this.mmCanvas.height;
    const cx = W * 0.5, cy = H * 0.5;
    const scale = 0.28; // ~300m radius view around rider (Batumi-style crisp local map!)

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    // Warm cream Georgian paper-map background
    ctx.fillStyle = '#efe8d8';
    ctx.fillRect(0, 0, W, H);

    const px = this.bike.pos.x;
    const pz = this.bike.pos.z;
    const mapX = (x) => cx + (x - px) * scale;
    const mapZ = (z) => cy + (z - pz) * scale;

    if (this.tileStreamer) {
      // Subtle buildings
      ctx.fillStyle = '#d7cbb2';
      for (const entry of this.tileStreamer.loaded.values()) {
        if (!entry.data || !entry.data.b) continue;
        for (const b of entry.data.b) {
          if (!b.p || b.p.length < 3) continue;
          ctx.beginPath();
          ctx.moveTo(mapX(b.p[0][0]), mapZ(b.p[0][1]));
          for (let i = 1; i < b.p.length; i++) ctx.lineTo(mapX(b.p[i][0]), mapZ(b.p[i][1]));
          ctx.closePath();
          ctx.fill();
        }
      }

      // Roads
      for (const entry of this.tileStreamer.loaded.values()) {
        if (!entry.data || !entry.data.r) continue;
        for (const r of entry.data.r) {
          if (!r.p || r.p.length < 2) continue;
          ctx.strokeStyle = (r.cls || 4) <= 2 ? '#e0b04e' : '#ffffff';
          ctx.lineWidth = (r.cls || 4) <= 1 ? 4.5 : ((r.cls || 4) === 2 ? 3.2 : 2.0);
          ctx.beginPath();
          ctx.moveTo(mapX(r.p[0][0]), mapZ(r.p[0][1]));
          for (let i = 1; i < r.p.length; i++) ctx.lineTo(mapX(r.p[i][0]), mapZ(r.p[i][1]));
          ctx.stroke();
        }
      }
    }

    // Rider heading pin
    ctx.translate(cx, cy);
    ctx.rotate(-this.bike.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fillStyle = '#7c2624';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }
}
