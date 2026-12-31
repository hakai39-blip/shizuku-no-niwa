// 3Dの箱庭。描画・視点操作・飾りの配置・動物の動き。
import * as THREE from '../vendor/three.module.min.js';
import { itemModel, edgeModel, animalModel } from './items3d.js';
import { LAND, ANIMALS } from './catalog.js';
import { inLand } from './economy.js';
import { clamp, makeRng } from './rng.js';

const THEME = [
  { dry: '#b9a878', grass: ['#a7b56a', '#79b84f'], soil: '#9a7352', rock: '#7d6a5b', tuft: '#8ac45a', bloom: ['#ffffff', '#ffd76a', '#ff9fbf'], fall: '#ffffff' },
  { dry: '#c9b48c', grass: ['#e3cf9c', '#f0dba2'], soil: '#cfa873', rock: '#a58d74', tuft: '#8fc479', bloom: ['#ffb199', '#ffffff', '#8fd8de'], fall: '#ffffff' },
  { dry: '#a08c6c', grass: ['#b79c58', '#a9a34c'], soil: '#85604a', rock: '#6c5a50', tuft: '#c9a545', bloom: ['#e65c36', '#f2b035', '#d9434e'], fall: '#e8663a' },
  { dry: '#9ba6a8', grass: ['#d3e0e6', '#f3f9ff'], soil: '#8a8f9c', rock: '#707789', tuft: '#a9cfd0', bloom: ['#ffffff', '#cbe8ff', '#e3dcff'], fall: '#ffffff' },
  { dry: '#6c6a86', grass: ['#6f79ad', '#6a8fc4'], soil: '#5b527f', rock: '#494273', tuft: '#86c9c4', bloom: ['#fff1a6', '#e2b1ff', '#9df0ff'], fall: '#fff1a6' },
];
const PHASE = {
  day: { sun: '#fff3dc', si: 2.7, sky: '#d5ecff', gnd: '#b39a78', hi: 1.55, pos: [6, 11, 5], glow: 0.75, halo: 0 },
  dusk: { sun: '#ffa766', si: 2.5, sky: '#f2c9d3', gnd: '#a5808a', hi: 1.9, pos: [9, 5.5, 3], glow: 1, halo: 0.55 },
  night: { sun: '#9fb4ff', si: 1.9, sky: '#8fa2f0', gnd: '#5b5490', hi: 2.1, pos: [-5, 10, 5], glow: 1.15, halo: 1 },
};
export const phaseNow = () => { const h = new Date().getHours(); return h >= 6 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night'; };

export class Garden {
  constructor(canvas, cb) {
    this.cb = cb; this.canvas = canvas; this.time = { value: 0 }; this.running = false; this.tool = null;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(28, 1, 0.5, 200);
    this.view = { yaw: 0.7, pitch: 0.74, dist: 20, tx: 0, tz: 0 };
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); this.sun = new THREE.DirectionalLight('#fff', 2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1536, 1536); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.025;
    Object.assign(this.sun.shadow.camera, { left: -8.5, right: 8.5, top: 8.5, bottom: -8.5, near: 1, far: 34 });
    this.scene.add(this.hemi, this.sun);
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true }); this.sway(this.mat);
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true }); this.sway(this.glow);
    this.world = new THREE.Group(); this.items = new THREE.Group(); this.pets = new THREE.Group();
    this.scene.add(this.world, this.items, this.pets);
    this.tex = radial(); this.pop = new Map();
    this.cursor = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 1), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.55 }));
    this.cursor.visible = false; this.scene.add(this.cursor);
    this.grid = new THREE.Group(); this.scene.add(this.grid);
    this.input(); addEventListener('resize', () => this.resize());
  }
  quality(q) { this.low = q === 'low'; this.r.setPixelRatio(this.low ? 1 : Math.min(devicePixelRatio || 1, 2)); this.sun.castShadow = !this.low; this.r.shadowMap.needsUpdate = true; this.resize(); }
  sway(m) {
    m.onBeforeCompile = s => {
      s.uniforms.uT = this.time;
      s.vertexShader = 'attribute float sway; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 0.9;
        #else
        float ph = 0.0;
        #endif
        transformed.x += sin(uT * 1.6 + ph) * 0.035 * sway * position.y;
        transformed.z += cos(uT * 1.2 + ph) * 0.025 * sway * position.y;`);
    };
  }
  resize() {
    if (this.over) return this.over.resize();
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.frame1();
  }
  fit() { // 開拓した土地が横幅に収まる距離
    const w = LAND[this.data.land] + 2.4, a = this.cam.aspect || 0.5;
    this.view.dist = clamp(w * 1.08 / (2 * Math.tan(14 * Math.PI / 180) * Math.min(a, 0.95)), 12, 58);
    this.view.tx = this.view.tz = 0;
  }
  show(g, data, level, phase, refit = true) {
    this.g = g; this.data = data; this.level = level; this.buildWorld(); this.setPhase(phase); this.sync(); this.spawnPets();
    this.resize(); if (refit) this.fit(); this.frame1();
  }
  setPhase(phase) {
    this.phase = phase; const p = PHASE[phase];
    this.sun.color.set(p.sun); this.sun.intensity = p.si; this.sun.position.set(...p.pos);
    this.hemi.color.set(p.sky); this.hemi.groundColor.set(p.gnd); this.hemi.intensity = p.hi;
    this.glow.color.setScalar(p.glow); this.r.shadowMap.needsUpdate = true;
    if (this.halos) this.halos.material.opacity = 0.75 * p.halo;
    if (this.pools) this.pools.material.opacity = 0.5 * p.halo * this.poolDim;
    if (this.flies) this.flies.visible = phase !== 'day';
  }
  buildWorld() {
    dispose(this.world);
    const T = THEME[this.g], rng = makeRng(77 + this.g), k = (this.level - 1) / 9;
    const m4 = new THREE.Matrix4(), c = new THREE.Color(), lush = new THREE.Color(T.grass[0]).lerp(new THREE.Color(T.grass[1]), k);
    const mat = new THREE.MeshLambertMaterial({ flatShading: true });
    const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.4, 1), mat, 121); let i = 0;
    const tufts = [];
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
      const ok = inLand(this.data, x, z), h = ok ? 0 : -0.05 - rng() * 0.05;
      tiles.setMatrixAt(i, m4.makeTranslation(x, -0.2 + h, z));
      c.copy(ok ? lush : new THREE.Color(T.dry)).multiplyScalar((ok ? 0.97 : 0.86) + rng() * 0.1 + ((x + z) & 1 ? 0.025 : 0));
      tiles.setColorAt(i++, c);
      const n = ok ? Math.round(rng() * (1 + k * 5)) : 0;
      for (let j = 0; j < n; j++) tufts.push({ x: x + rng() * 0.9 - 0.45, z: z + rng() * 0.9 - 0.45, cell: x + ',' + z, s: 0.6 + rng() * 0.7, bloom: rng() < k * 0.45, r: rng() });
    }
    tiles.receiveShadow = true; this.world.add(tiles); this.tufts = tufts;
    // 島の下側
    const under = new THREE.CylinderGeometry(7.1, 1.2, 5, 9, 5), a = under.attributes.position;
    for (let v = 0; v < a.count; v++) {
      const y = a.getY(v), t = (2.5 - y) / 5; // 上端は正方形に寄せる
      let x = a.getX(v), z = a.getZ(v); const L = Math.max(Math.abs(x), Math.abs(z)) || 1;
      const n = Math.sin(x * 3.1 + y * 2) * Math.cos(z * 2.7 - y) * 0.5 * (t > 0 ? 1 : 0), sq = (5.42 * (1 - t) ** 0.8 + 0.5) / L;
      x = x * (t < 0.02 ? 5.46 / L : sq) + n * 0.7; z = z * (t < 0.02 ? 5.46 / L : sq) + n * 0.6;
      if (t < 0.02) { x = clamp(x, -5.46, 5.46); z = clamp(z, -5.46, 5.46); }
      a.setXYZ(v, x, y, z);
    }
    const box = new THREE.Mesh(new THREE.BoxGeometry(11.02, 0.7, 11.02), new THREE.MeshLambertMaterial({ color: T.soil })); box.position.y = -0.74; this.world.add(box);
    const rock = new THREE.Mesh(under, new THREE.MeshLambertMaterial({ color: T.rock, flatShading: true })); rock.position.y = -3.55; this.world.add(rock);
    // 雲
    const cg = new THREE.IcosahedronGeometry(1, 1), cl = this.clouds = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: '#fff', flatShading: true, transparent: true, opacity: 0.82 }), 24);
    cl.userData.p = []; for (let j = 0; j < 6; j++) { const A = j * 1.05 + rng(), R = 10 + rng() * 5, Y = -5 - rng() * 5; for (let q = 0; q < 4; q++) cl.userData.p.push([A, R, Y, (q - 1.5) * 1.1, 0.6 + rng() * 0.8]); }
    cl.frustumCulled = false; this.world.add(cl);
    // 舞うもの
    const n = 40, pos = new Float32Array(n * 3); for (let j = 0; j < n; j++) { pos[j * 3] = rng() * 13 - 6.5; pos[j * 3 + 1] = rng() * 6; pos[j * 3 + 2] = rng() * 13 - 6.5; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.fall = new THREE.Points(pg, new THREE.PointsMaterial({ color: T.fall, size: this.g === 3 ? 0.13 : 0.09, map: this.tex, transparent: true, depthWrite: false, opacity: this.g < 2 ? 0.35 : 0.9 }));
    this.fall.frustumCulled = false; this.world.add(this.fall);
    this.flies = new THREE.Points(pg.clone(), new THREE.PointsMaterial({ color: '#f6ff9a', size: 0.17, map: this.tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.flies.frustumCulled = false; this.flies.geometry.setDrawRange(0, Math.round(6 + k * 24)); this.world.add(this.flies);
  }
  // data.cells を見た目に反映
  sync(popKey) {
    dispose(this.items, true); this.grid.clear();
    const by = {}, halo = [], pool = [], m = new THREE.Matrix4(), m2 = new THREE.Matrix4();
    const place = (key, rot, extra = 1) => { const [x, z] = key.split(',').map(Number); return m.makeRotationY(rot * Math.PI / 2).scale(new THREE.Vector3(extra, extra, extra)).setPosition(x, 0, z); };
    const cells = this.data.cells;
    for (const k in cells) (by[cells[k].id] ||= []).push(k);
    this.popping = null;
    const inst = (geo, mat, keys, shadow, id) => {
      const im = new THREE.InstancedMesh(geo, mat, keys.length); im.frustumCulled = false;
      keys.forEach((k, i) => im.setMatrixAt(i, place(k[0], k[1]))); im.castShadow = shadow; im.receiveShadow = shadow;
      im.userData = { keys: keys.map(k => k[0]), id }; this.items.add(im);
      const pi = keys.findIndex(k => k[0] === popKey);
      if (pi >= 0) (this.popping ||= { t: 0, list: [] }).list.push([im, pi, keys[pi]]);
    };
    for (const id in by) {
      const mo = itemModel(id), ks = by[id].map(k => [k, cells[k].r || 0]);
      if (mo.solid) inst(mo.solid, this.mat, ks, true, id);
      if (mo.glow) inst(mo.glow, this.glow, ks, false, id);
      const e = edgeModel(id);
      if (e) {
        const ek = [];
        for (const k of by[id]) { const [x, z] = k.split(',').map(Number); [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([dx, dz], r) => { const same = cells[(x + dx) + ',' + (z + dz)]?.id === id; if (same === (e.mode === 'join')) ek.push([k, r]); }); }
        if (ek.length) inst(e.solid, this.mat, ek, true, id);
      }
      for (const L of mo.lights) for (const [k, r] of ks) {
        const v = new THREE.Vector3(L.x, L.y, L.z).applyMatrix4(place(k, r)); const c = new THREE.Color(L.color);
        halo.push([v, c, L.size]); pool.push([v, c, L.size]);
      }
    }
    // 草むら（飾りのないマスだけ）
    const T = THEME[this.g], tf = this.tufts.filter(t => !cells[t.cell]);
    if (tf.length) {
      const im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.16, 4), new THREE.MeshLambertMaterial({ flatShading: true }), tf.length * 3), c = new THREE.Color(); im.userData.own = true;
      const bl = tf.filter(t => t.bloom), fm = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshLambertMaterial({ flatShading: true }), Math.max(1, bl.length)); fm.userData.own = true; fm.count = bl.length;
      tf.forEach((t, i) => { for (let j = 0; j < 3; j++) { m.makeRotationZ((j - 1) * 0.4).scale(new THREE.Vector3(t.s, t.s, t.s)).setPosition(t.x + (j - 1) * 0.04, 0.06 * t.s, t.z); im.setMatrixAt(i * 3 + j, m2.copy(m)); im.setColorAt(i * 3 + j, c.set(T.tuft).multiplyScalar(0.85 + t.r * 0.3)); } });
      bl.forEach((t, i) => { fm.setMatrixAt(i, m.makeTranslation(t.x, 0.17 * t.s, t.z)); fm.setColorAt(i, c.set(T.bloom[Math.floor(t.r * 3)])); });
      im.frustumCulled = fm.frustumCulled = false; this.items.add(im, fm);
    }
    this.halos = this.pools = null;
    if (halo.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(halo.flatMap(h => h[0].toArray()), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(halo.flatMap(h => h[1].toArray()), 3));
      this.halos = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, map: this.tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.halos.userData.own = true; this.halos.frustumCulled = false;
      const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
      this.pools = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), pool.length); this.pools.userData.own = true; this.pools.frustumCulled = false;
      pool.forEach(([v, c, s], i) => { this.pools.setMatrixAt(i, m.makeScale(s * 2.2, 1, s * 2.2).setPosition(v.x, 0.012 + i * 0.0004, v.z)); this.pools.setColorAt(i, c); });
      const p = PHASE[this.phase]; this.halos.material.opacity = 0.75 * p.halo; this.poolDim = clamp(7 / pool.length, 0.2, 1) * (this.g > 2 ? 0.7 : 1); this.pools.material.opacity = 0.5 * p.halo * this.poolDim;
      this.items.add(this.pools, this.halos);
    }
    this.showGrid(); this.r.shadowMap.needsUpdate = true;
  }
  setTool(t) { this.tool = t; this.showGrid(); this.mark(null); }
  showGrid() {
    this.grid.clear(); if (!this.tool) return;
    const g = new THREE.PlaneGeometry(0.88, 0.88); g.rotateX(-Math.PI / 2); const free = [];
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) if (inLand(this.data, x, z) && !this.data.cells[x + ',' + z]) free.push([x, z]);
    const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.28, depthWrite: false }), Math.max(1, free.length)), m = new THREE.Matrix4();
    im.count = free.length; free.forEach(([x, z], i) => im.setMatrixAt(i, m.makeTranslation(x, 0.02, z))); im.frustumCulled = false; this.grid.add(im);
  }
  mark(key) { this.cursor.visible = !!key; if (key) { const [x, z] = key.split(',').map(Number); this.cursor.position.set(x, 0.03, z); } }

  spawnPets() {
    this.pets.clear(); this.petList = [];
    for (const a of ANIMALS) if (a.g === this.g && this.level >= a.lv) {
      const m = animalModel(a.id), o = new THREE.Group(); o.add(new THREE.Mesh(m.solid, this.mat)); if (m.glow) o.add(new THREE.Mesh(m.glow, this.glow));
      const p = { a, o, x: 0, z: 0, t: Math.random() * 2, wait: 1, from: null };
      if (a.id !== 'whale') {
        o.scale.setScalar(1.15);
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: this.tex, color: '#000', transparent: true, opacity: 0.3, depthWrite: false })); sh.rotation.x = -Math.PI / 2; p.sh = sh; this.pets.add(sh);
        const f = this.free(); const c = f[Math.floor(Math.random() * f.length)] || [0, 0]; [p.x, p.z] = c; o.position.set(p.x, 0, p.z); sh.position.set(p.x, 0.015, p.z);
      }
      this.pets.add(o); this.petList.push(p);
    }
  }
  walk(x, z) { const c = this.data.cells[x + ',' + z]; return inLand(this.data, x, z) && (!c || c.id === 'path' || c.id === 'clover'); }
  free() { const o = []; for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) if (this.walk(x, z)) o.push([x, z]); return o; }
  movePets(dt) {
    for (const p of this.petList || []) {
      if (p.a.id === 'whale') { p.t += dt * 0.12; p.o.position.set(Math.cos(p.t) * 7, 4.2 + Math.sin(p.t * 3) * 0.5, Math.sin(p.t) * 7); p.o.rotation.y = -p.t; continue; }
      if (p.joy > 0) { p.joy -= dt; p.o.position.y = Math.abs(Math.sin(p.joy * 9)) * 0.28; if (p.joy <= 0) p.o.position.y = 0; continue; }
      if (p.from) {
        p.t += dt * 1.1; const t = Math.min(1, p.t);
        p.o.position.set(p.from[0] + (p.x - p.from[0]) * t, Math.abs(Math.sin(t * Math.PI * 3)) * 0.09, p.from[1] + (p.z - p.from[1]) * t);
        p.sh.position.set(p.o.position.x, 0.015, p.o.position.z);
        const want = Math.atan2(p.x - p.from[0], p.z - p.from[1]); let d = want - p.o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.o.rotation.y += d * Math.min(1, dt * 9);
        if (t >= 1) { p.from = null; p.wait = Math.random() < 0.5 ? 0 : 1 + Math.random() * 4; }
      } else if ((p.wait -= dt) <= 0) {
        if (!this.walk(p.x, p.z)) { const f = this.free(); if (f.length) { f.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z)); p.from = [p.x, p.z]; [p.x, p.z] = f[0]; p.t = 0; } else p.wait = 5; continue; }
        const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => this.walk(p.x + dx, p.z + dz));
        if (!o.length) { p.wait = 3; continue; }
        const [dx, dz] = o[Math.floor(Math.random() * o.length)]; p.from = [p.x, p.z]; p.x += dx; p.z += dz; p.t = 0;
      }
    }
  }
  start() { if (this.running) return; this.running = true; this.last = 0; const loop = t => { if (!this.running) return; requestAnimationFrame(loop); if (t - this.last < (this.low ? 48 : 30)) return; const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; if (!document.hidden) this.frame(dt); }; requestAnimationFrame(loop); }
  stop() { this.running = false; }
  frame1() { if (this.data && !this.over) this.frame(0); }
  frame(dt) {
    this.time.value += dt; const T = this.time.value, v = this.view;
    if (this.autoSpin && !this.ptr?.size) v.yaw += dt * 0.05;
    this.movePets(dt);
    if (this.popping) {
      const P = this.popping; P.t += dt * 2.6; const t = Math.min(1, P.t), s = t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2, m = new THREE.Matrix4();
      for (const [im, i, [k, r]] of P.list) { const [x, z] = k.split(',').map(Number); im.setMatrixAt(i, m.makeRotationY(r * Math.PI / 2).scale(new THREE.Vector3(Math.max(0.01, s), Math.max(0.01, s), Math.max(0.01, s))).setPosition(x, 0, z)); im.instanceMatrix.needsUpdate = true; }
      this.r.shadowMap.needsUpdate = true; if (t >= 1) this.popping = null;
    }
    const m = new THREE.Matrix4();
    this.clouds.userData.p.forEach(([A, R, Y, o, s], i) => { const a = A + T * 0.012; this.clouds.setMatrixAt(i, m.makeScale(s * 1.3, s * 0.65, s).setPosition(Math.cos(a) * R - Math.sin(a) * o, Y, Math.sin(a) * R + Math.cos(a) * o)); }); this.clouds.instanceMatrix.needsUpdate = true;
    const fp = this.fall.geometry.attributes.position; for (let i = 0; i < fp.count; i++) { let y = fp.getY(i) - dt * (0.25 + (i % 5) * 0.05); if (y < 0) y = 6; fp.setY(i, y); fp.setX(i, fp.getX(i) + Math.sin(T + i) * dt * 0.2); } fp.needsUpdate = true;
    if (this.flies.visible) { const p = this.flies.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, Math.sin(T * 0.3 + i * 2.4) * (2 + i % 4), 0.6 + Math.sin(T * 0.9 + i) * 0.35, Math.cos(T * 0.24 + i * 1.7) * (2 + (i + 2) % 4)); p.needsUpdate = true; }
    if (this.cursor.visible) this.cursor.material.opacity = 0.4 + Math.sin(T * 5) * 0.2;
    const cp = Math.cos(v.pitch); this.cam.position.set(v.tx + Math.sin(v.yaw) * cp * v.dist, Math.sin(v.pitch) * v.dist, v.tz + Math.cos(v.yaw) * cp * v.dist); this.cam.lookAt(v.tx, 0.1, v.tz);
    this.r.render(this.scene, this.cam);
  }
  screen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam), r = this.canvas.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }
  input() {
    const c = this.canvas, P = this.ptr = new Map(); let moved = 0, pd = 0;
    c.addEventListener('pointerdown', e => { try { c.setPointerCapture(e.pointerId); } catch {} P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; else { moved = 99; pd = gap(); } });
    const gap = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    c.addEventListener('pointermove', e => {
      const o = P.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]); const v = this.view;
      if (P.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { v.yaw -= dx * 0.008; v.pitch = clamp(v.pitch + dy * 0.005, 0.25, 1.4); } }
      else if (P.size === 2) { const g = gap(); v.dist = clamp(v.dist * pd / g, 7, 62); pd = g; const s = v.dist * 0.0006, cy = Math.cos(v.yaw), sy = Math.sin(v.yaw); v.tx = clamp(v.tx - (dx * cy + dy * sy) * s, -5, 5); v.tz = clamp(v.tz - (-dx * sy + dy * cy) * s, -5, 5); }
    });
    c.addEventListener('pointerup', e => { if (!P.delete(e.pointerId)) return; if (moved <= 8 && !P.size) this.tap(e.clientX, e.clientY); });
    c.addEventListener('pointercancel', e => P.delete(e.pointerId));
    c.addEventListener('wheel', e => { e.preventDefault(); this.view.dist = clamp(this.view.dist * (1 + e.deltaY * 0.001), 7, 62); }, { passive: false });
  }
  tap(px, py) {
    if (!this.data) return;
    const r = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2), this.cam);
    if (!this.tool) {
      let best = null; for (const p of this.petList) { const [x, y] = this.screen(p.o.position.x, p.o.position.y + 0.25, p.o.position.z), d = Math.hypot(x - px, y - py); if (d < (p.a.id === 'whale' ? 60 : 26) && (!best || d < best.d)) best = { p, d, x, y }; }
      if (best) { best.p.joy = 1.05; return this.cb.pet(best.p.a, best.x, best.y); }
      const hits = ray.intersectObjects(this.items.children.filter(o => o.userData.keys), false);
      if (hits.length) return this.cb.item(hits[0].object.userData.keys[hits[0].instanceId]);
    }
    const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return;
    const x = Math.round(p.x), z = Math.round(p.z); this.cb.tile(Math.abs(x) <= 5 && Math.abs(z) <= 5 ? x + ',' + z : null, x, z);
  }
  // 図鑑・お店用の小さな絵。1枚ずつ描いて使い回す
  thumb(kind, id) {
    const key = kind + id; this.th ||= {}; if (this.th[key]) return this.th[key];
    if (!this.tr) { this.tc = document.createElement('canvas'); this.tr = new THREE.WebGLRenderer({ canvas: this.tc, alpha: true, antialias: true, preserveDrawingBuffer: true }); this.tr.setSize(144, 144, false); this.ts = new THREE.Scene(); const s = new THREE.DirectionalLight('#fff3dc', 2.7); s.position.set(3, 6, 4); this.ts.add(new THREE.HemisphereLight('#e4f2ff', '#b39a78', 1.7), s); this.tcam = new THREE.PerspectiveCamera(24, 1, 0.1, 50); this.tm = new THREE.MeshLambertMaterial({ vertexColors: true }); this.tg = new THREE.MeshBasicMaterial({ vertexColors: true }); }
    const m = kind === 'a' ? animalModel(id) : itemModel(id), g = new THREE.Group(); if (m.solid) g.add(new THREE.Mesh(m.solid, this.tm)); if (m.glow) g.add(new THREE.Mesh(m.glow, this.tg));
    const e = edgeModel(id); if (e) for (const r of e.mode === 'join' ? [1, 3] : [0, 1, 2, 3]) { const x = new THREE.Mesh(e.solid, this.tm); x.rotation.y = r * Math.PI / 2; g.add(x); }
    this.ts.add(g); const s = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()), d = s.radius / Math.sin(12.5 * Math.PI / 180);
    this.tcam.position.set(s.center.x + d * 0.42, s.center.y + d * 0.42, s.center.z + d * 0.8); this.tcam.lookAt(s.center); this.tr.render(this.ts, this.tcam); this.ts.remove(g);
    return this.th[key] = this.tc.toDataURL('image/png');
  }
  photo() { this.frame(0); return new Promise(r => this.canvas.toBlob(r, 'image/png')); }
}
function radial() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
// ownOnly: 使い回すジオメトリ(飾りの形)は残す
function dispose(group, ownOnly) { for (const o of [...group.children]) { group.remove(o); if (o.isInstancedMesh) o.dispose(); if (!ownOnly || o.userData.own) { o.geometry.dispose(); o.material.dispose(); } } }
