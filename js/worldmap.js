// 旅の地図。1本の土地がずっと続いていて、終えた旅はうしろに、つぎの旅は前に見える。描画は庭と同じ画面を使う。
import * as THREE from '../vendor/three.module.min.js';
import { itemModel } from './items3d.js';
import { makeRng, clamp } from './rng.js';
import { shape, nextOf } from './trail.js';
const G = 3.7, W = 2.75;
const LANDS = [
  { grass: '#8fc65f', hill: '#6fae52', soil: '#c9b37c', items: ['tree', 'apple', 'tulip', 'sunflower', 'clover', 'fence', 'tree'], big: ['cottage', 'windmill'] },
  { grass: '#efdda6', hill: '#dfc583', soil: '#e9d3a0', items: ['palm', 'shell', 'coral', 'palm', 'parasol'], big: ['lighthouse', 'hut'] },
  { grass: '#c2b05c', hill: '#c08a48', soil: '#a98259', items: ['maple', 'ginkgo', 'bamboo', 'susuki', 'maple', 'toro'], big: ['teahouse', 'torii'] },
  { grass: '#eaf3f8', hill: '#cfdfea', soil: '#b9c6d2', items: ['snowfir', 'snowfir', 'icicle', 'snowman', 'litfir'], big: ['lodge', 'kamakura'] },
  { grass: '#8b93cc', hill: '#6f74b4', soil: '#6a63a0', items: ['mushroom', 'crystal', 'startree', 'mushroom', 'floatrock'], big: ['observatory', 'moonarch'] },
];
export const landOf = n => Math.floor(Math.max(0, n) / 3) % 5;
const LOOK = { day: ['#fff3dc', 2.5, '#d9eeff', '#a99a78', 1.5, '#cfe8ea', [6, 11, 7], 1], dusk: ['#ffc59a', 2.1, '#f7dfe6', '#b99aa4', 1.75, '#f0c3ab', [9, 6, 4], 1], night: ['#c3cdf2', 1.15, '#a9b5e2', '#6d6a94', 1.35, '#434c7c', [-5, 10, 6], 1.15] };
const len = n => ((n < 0 ? 4 : shape(n).length) + 1) * G, memoZ = [0]; // 旅 n の始まりの位置（奥がマイナス）
const Z0 = n => { if (n < 0) return -n * len(-1); while (memoZ.length <= n) memoZ.push(memoZ.at(-1) - len(memoZ.length - 1)); return memoZ[n]; };
const cx = z => Math.sin(z * 0.105) * 1.3, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (a, b, c) => { const s = Math.sin(a * 91.7 + b * 47.3 + c * 13.1) * 4375.85; return s - Math.floor(s); };
const edgeZ = n => Z0(n) + G * 0.62, WATER = -0.42; // 旅と旅の境目には小川
function high(x, z) {
  const d = Math.abs(x - cx(z)), y = 0.16 * Math.sin(x * 0.7 + z * 0.4) + 0.12 * Math.sin(z * 0.9 - x * 0.3) + sm(4.3, 9.5, d) * (1.5 + Math.sin(z * 0.33 + x * 0.2) * 0.8 + Math.sin(x * 0.9 - z * 0.7) * 0.35) + sm(10, 24, d) * 3.5;
  let n = 0; while (Z0(n + 1) + G * 0.62 > z + 3) n++; let r = 0; for (const k of [n, n + 1]) r = Math.max(r, Math.exp(-(((z - edgeZ(k) - Math.sin(x * 0.5) * 0.35) / 0.75) ** 2))); return y - r * (0.95 + Math.max(0, y) * 0.9);
}
export const nodeAt = (n, l, i) => { const w = shape(n)[l], z = Z0(n) - l * G + (w > 1 ? (hash(n, l, i) - 0.5) * 0.9 : 0), x = cx(z) + (i - (w - 1) / 2) * W + (w > 1 ? (hash(i, n, l) - 0.5) * 0.45 : 0); return [x, z]; };
export class WorldMap {
  constructor(garden, el) {
    this.gd = garden; this.r = garden.r; this.el = el; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, 1, 160); this.zoom = 1; this.pad = 0; this.f = { x: 0, z: 0 }; this.to = null; this.on = false; this.labels = [];
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); this.sun = new THREE.DirectionalLight('#fff', 2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1536, 1536); this.sun.shadow.bias = -0.001; this.sun.shadow.normalBias = 0.04; Object.assign(this.sun.shadow.camera, { left: -15, right: 15, top: 19, bottom: -19, near: 1, far: 60 });
    this.scene.add(this.hemi, this.sun, this.sun.target); this.scene.fog = new THREE.Fog('#cfe8ea', 20, 60); this.chunks = new Map(); this.road = new THREE.Group(); this.scene.add(this.road);
    this.pota = avatar(); this.scene.add(this.pota); this.input();
  }
  chunk(n) { // 土地と景色
    const g = new THREE.Group(), T = LANDS[landOf(n)], U = LANDS[landOf(n + 1)], z1 = Z0(n) + G * 0.62, z2 = Z0(n + 1) + G * 0.62, xs = []; for (let x = -27; x < -10; x += 3.4) xs.push(x); for (let x = -10; x <= 10; x += 0.8) xs.push(x); for (let x = 13.4; x <= 28; x += 3.4) xs.push(x);
    const rows = Math.round((z1 - z2) / 0.8), P = [], C = [], c = new THREE.Color(), a = new THREE.Color(), V = (x, j) => { const z = z1 + (z2 - z1) * j / rows, q = j && j < rows ? (hash(x, z, 3) - 0.5) * 0.3 : 0; return [x + (Math.abs(x) < 10 ? q : 0), high(x, z), z]; };
    const tri = (...v) => { const y = (v[0][1] + v[1][1] + v[2][1]) / 3, x = (v[0][0] + v[1][0] + v[2][0]) / 3, z = (v[0][2] + v[1][2] + v[2][2]) / 3, t = sm(0.86, 1, (z1 - z) / (z1 - z2)) * 0.5; c.set(T.grass).lerp(a.set(U.grass), t); c.lerp(a.set(T.hill), sm(0.5, 2.4, y)); if (y < WATER + 0.3) c.lerp(a.set(T.soil), sm(WATER + 0.3, WATER + 0.02, y)); c.multiplyScalar(0.95 + hash(x, z, 1) * 0.09); for (const p of v) { P.push(...p); C.push(c.r, c.g, c.b); } };
    for (let j = 0; j < rows; j++) for (let i = 0; i + 1 < xs.length; i++) { const p = V(xs[i], j), q = V(xs[i + 1], j), r = V(xs[i], j + 1), s = V(xs[i + 1], j + 1); tri(p, q, r); tri(q, s, r); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.receiveShadow = true; m.userData.own = true; g.add(m);
    const wg = new THREE.PlaneGeometry(56, 4.4); wg.rotateX(-Math.PI / 2); const w = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ color: landOf(n) === 3 ? '#a9d9ee' : '#4fb3d9', transparent: true, opacity: 0.88 })); w.position.set(0, WATER, z1); w.userData.own = true; g.add(w);
    const rng = makeRng(900 + n * 7), by = {}, spots = [], add = (id, x, z, s) => (by[id] ||= []).push([x, z, s, rng() * 6.28]);
    const near = (x, z, r) => spots.some(p => Math.hypot(p[0] - x, p[1] - z) < r) || [n, n + 1].some(k => Math.abs(z - edgeZ(k)) < 1.5);
    for (let k = 0, t = 0; k < 2 && t < 40; t++) { const sd = k ? 1 : -1, z = z1 - 3 - rng() * (z1 - z2 - 6), x = cx(z) + sd * (6.4 + rng() * 1.2); if (near(x, z, 3)) continue; spots.push([x, z]); add(T.big[k], x, z, 1.7); k++; }
    for (let t = 0; t < 130 && spots.length < 44; t++) { const z = z1 - rng() * (z1 - z2), d = (4.5 + rng() ** 1.4 * 9) * (rng() < 0.5 ? -1 : 1), x = cx(z) + d; if (near(x, z, 1.25)) continue; spots.push([x, z]); add(rng.pick(T.items), x, z, 0.95 + rng() * 0.6); }
    // 道のあいだの小さな草花。場所と道には重ねない
    const sp = shape(Math.max(0, n)), segs = [], pts = []; if (n >= 0) sp.forEach((w, l) => { for (let i = 0; i < w; i++) { const p = nodeAt(n, l, i); pts.push(p); if (sp[l + 1]) for (const j of nextOf(w, sp[l + 1], i)) segs.push([p, nodeAt(n, l + 1, j)]); else for (let j = 0; j < shape(n + 1)[0]; j++) segs.push([p, nodeAt(n + 1, 0, j)]); if (!l && n > 0) segs.push([nodeAt(n - 1, shape(n - 1).length - 1, 0), p]); } });
    const segD = (x, z, [a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], u = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z); }, small = [];
    for (let t = 0; t < 260 && small.length < 34; t++) { const z = z1 - rng() * (z1 - z2), x = cx(z) + (rng() * 2 - 1) * 5.2; if ([n, n + 1].some(k => Math.abs(z - edgeZ(k)) < 1.3) || pts.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.55) || segs.some(q => segD(x, z, q) < 0.75) || small.some(p => Math.hypot(p[0] - x, p[1] - z) < 0.8) || spots.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.6)) continue; small.push([x, z]); add(rng.pick(T.items), x, z, 0.62 + rng() * 0.3); }
    const m4 = new THREE.Matrix4(); for (const id in by) { const mo = itemModel(id); for (const [ge, mt] of [[mo.solid, this.gd.mat], [mo.glow, this.gd.glow]]) if (ge) { const im = new THREE.InstancedMesh(ge, mt, by[id].length); by[id].forEach(([x, z, s, r], i) => im.setMatrixAt(i, m4.makeRotationY(r).scale(new THREE.Vector3(s, s, s)).setPosition(x, high(x, z) - 0.04, z))); im.castShadow = mt === this.gd.mat; im.frustumCulled = false; g.add(im); } }
    return g;
  }
  // t: いまの旅, n: 何番目の旅か, road: 終えた旅の道すじ
  show(t, n, can, road, colors, phase, labels) {
    this.n = n; this.labels = labels; const keep = new Set(); for (let k = Math.max(-1, n - 2); k <= n + 2; k++) keep.add(k);
    for (const [k, g] of this.chunks) if (!keep.has(k)) { this.scene.remove(g); wipe(g); this.chunks.delete(k); } for (const k of keep) if (!this.chunks.has(k)) { const g = this.chunk(k); this.chunks.set(k, g); this.scene.add(g); }
    wipe(this.road); this.road.clear(); const st = { past: [], go: [], far: [] }, disc = [], gates = [];
    const link = (a, b, kind) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]), q = Math.max(3, Math.round(L / 0.42)); for (let i = 0; i <= q; i++) { const u = i / q, off = u * L; if (off < 0.85 || L - off < 0.85) continue; const x = a[0] + (b[0] - a[0]) * u + Math.sin(u * Math.PI) * (hash(a[0], b[0], 5) - 0.5) * 0.6, z = a[1] + (b[1] - a[1]) * u; st[kind].push([x, Math.max(high(x, z), WATER + 0.06) + 0.05, z]); } };
    const old = new Map(road || []), pastOf = k => old.get(k) || shape(k).map(w => Math.floor((w - 1) / 2)); let prev = null;
    for (let k = Math.max(0, n - 2); k < n; k++) { const p = pastOf(k); p.forEach((i, l) => { const a = nodeAt(k, l, i); if (prev) link(prev, a, 'past'); disc.push([a, '#7da98a', 0.62]); prev = a; }); gates.push([prev, 1]); }
    const home = prev || [cx(Z0(0) + G), Z0(0) + G * 0.95 + 1.1]; this.home = home;
    t.layers.forEach((L, l) => L.forEach((x, i) => { const a = nodeAt(n, l, i), was = t.path[l] === i, now = l === t.pos && can.includes(i); disc.push([a, was ? '#7da98a' : now || l > t.pos ? colors[x.t] : '#a9b3a8', now ? 0.86 : 0.72, now]); if (l === 0) link(home, a, was ? 'past' : t.pos === 0 ? 'go' : 'far'); const nx = t.layers[l + 1]; if (nx) for (const j of nextOf(L.length, nx.length, i)) link(a, nodeAt(n, l + 1, j), was && t.path[l + 1] === j ? 'past' : was && l + 1 === t.pos ? 'go' : 'far'); if (x.k === 'gate') gates.push([a, 0]); }));
    const gt = nodeAt(n, t.layers.length - 1, 0), S2 = shape(n + 1); S2.forEach((w, l) => { for (let i = 0; i < w; i++) { const a = nodeAt(n + 1, l, i); disc.push([a, '#c3cdc6', 0.6]); if (!l) link(gt, a, 'far'); else for (let q = 0; q < S2[l - 1]; q++) if (nextOf(S2[l - 1], w, q).includes(i)) link(nodeAt(n + 1, l - 1, q), a, 'far'); } });
    const m = new THREE.Matrix4(), c = new THREE.Color(), own = o => { o.userData.own = true; o.frustumCulled = false; this.road.add(o); return o; };
    for (const [k, col, r] of [['past', '#fff7dc', 0.17], ['go', '#ff7a3c', 0.2], ['far', '#e9e2c8', 0.12]]) if (st[k].length) { const im = own(new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r * 1.1, 0.1, 7), new THREE.MeshLambertMaterial({ color: col, flatShading: true }), st[k].length)); st[k].forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(...p))); im.receiveShadow = true; }
    const base = own(new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.12, 0.26, 20), new THREE.MeshLambertMaterial(), disc.length * 2)); base.castShadow = base.receiveShadow = true;
    disc.forEach(([[x, z], col, r], i) => { const y = Math.max(high(x, z), high(x + 0.5, z), high(x - 0.5, z), high(x, z + 0.5)); base.setMatrixAt(i * 2, m.makeScale(r * 1.14, 1, r * 1.14).setPosition(x, y, z)); base.setColorAt(i * 2, c.set('#fdf8e6')); base.setMatrixAt(i * 2 + 1, m.makeScale(r, 1, r).setPosition(x, y + 0.08, z)); base.setColorAt(i * 2 + 1, c.set(col)); });
    for (const [a, open] of gates) { const g = new THREE.Group(), add = (w, h, d, x, y, z, col) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col, flatShading: true })); b.position.set(x, y, z); b.castShadow = true; b.userData.own = true; g.add(b); return b; }; for (const s of [-1, 1]) add(0.24, 2, 0.24, s * 1.15, 1, 0, '#fdf8e6'); add(2.9, 0.24, 0.34, 0, 2.05, 0, '#7d58d0'); add(2.4, 0.16, 0.26, 0, 1.68, 0, '#fdf8e6'); add(0.7, 0.34, 0.46, 0, 0.36, -0.5, '#a8702f'); const lid = add(0.74, 0.2, 0.5, 0, open ? 0.76 : 0.62, open ? -0.74 : -0.5, '#d79a45'); lid.rotation.x = open ? -1 : 0; g.position.set(a[0], high(...a), a[1] - 0.35); g.userData.own = true; this.road.add(g); }
    this.phase(phase); this.stand = t.pos ? nodeAt(n, t.pos - 1, t.path[t.pos - 1]) : home; const g = this.ground(this.stand); this.pota.position.set(g[0], g[1], g[2]);
    const fz = t.pos < t.layers.length ? Z0(n) - t.pos * G : gt[1]; this.goal = [cx(fz) * 0.8, fz + 1.1]; this.lim = [Z0(Math.max(0, n - 2)) + 2, gt[1] - 5];
  }
  ground([x, z]) { return [x, high(x, z) + 0.2, z]; }
  phase(k) { const [s, si, a, b, hi, fog, pos, gl] = LOOK[k]; this.sun.color.set(s); this.sun.intensity = si; this.hemi.color.set(a); this.hemi.groundColor.set(b); this.hemi.intensity = hi; this.scene.fog.color.set(fog); this.off = pos; this.gd.glow.color.setScalar(gl); this.shAt = null; }
  center(jump) { this.to = this.goal.slice(); if (jump) { [this.f.x, this.f.z] = this.goal; this.to = null; } }
  hop(from, to, ms = 620) { return new Promise(done => { this.jump = { a: this.ground(from), b: this.ground(to), t: 0, d: ms / 1000, done }; if (!this.on) { this.jump = null; done(); } }); }
  resize() { const w = this.gd.canvas.clientWidth, h = this.gd.canvas.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.w = w; this.h = h; this.cam.aspect = w / h; this.view(); if (this.on) this.frame(0); }
  view() { this.cam.setViewOffset(this.w, this.h, 0, this.pad / 2, this.w, this.h); }
  setPad(p) { if (p !== this.pad) { this.pad = p; if (this.w) this.view(); } }
  start() { this.gd.over = this; if (this.on) return this.resize(); this.on = true; this.shAt = null; this.resize(); let last = 0; const loop = t => { if (!this.on) return; requestAnimationFrame(loop); if (t - last < (this.gd.low ? 40 : 15)) return; const dt = Math.min(0.1, (t - last) / 1000); last = t; if (!document.hidden) this.frame(dt); }; requestAnimationFrame(loop); }
  stop() { this.on = false; if (this.jump) { const j = this.jump; this.jump = null; j.done(); } this.gd.over = null; this.r.shadowMap.needsUpdate = true; }
  frame(dt) {
    this.gd.time.value += dt; const T = this.gd.time.value, f = this.f; if (this.to) { const k = 1 - Math.exp(-dt * 6); f.x += (this.to[0] - f.x) * k; f.z += (this.to[1] - f.z) * k; if (Math.hypot(this.to[0] - f.x, this.to[1] - f.z) < 0.02) this.to = null; }
    else if (this.vz && !this.ptr.size) { f.z = clamp(f.z + this.vz * dt, this.lim[1], this.lim[0]); this.vz *= Math.exp(-dt * 4); if (Math.abs(this.vz) < 0.05) this.vz = 0; }
    const P = this.pota; if (this.jump) { const j = this.jump; j.t = Math.min(1, j.t + dt / j.d); const u = j.t; P.position.set(j.a[0] + (j.b[0] - j.a[0]) * u, j.a[1] + (j.b[1] - j.a[1]) * u + Math.abs(Math.sin(u * Math.PI * 3)) * 0.55, j.a[2] + (j.b[2] - j.a[2]) * u); if (u >= 1) { this.jump = null; j.done(); } } else P.scale.set(1 + Math.sin(T * 3) * 0.03, 1 - Math.sin(T * 3) * 0.04, 1 + Math.sin(T * 3) * 0.03);
    const pitch = 0.86, tan = Math.tan(19 * Math.PI / 180), d = clamp(4.85 / (tan * Math.min(this.cam.aspect, 1.1)), 13, 27) * this.zoom, y = 0.3; this.d = d; this.cam.position.set(f.x, y + Math.sin(pitch) * d, f.z + Math.cos(pitch) * d); this.cam.lookAt(f.x, y, f.z); this.scene.fog.near = d + 9; this.scene.fog.far = d + 34;
    const sz = Math.round(f.z / 3) * 3; if (this.shAt !== sz && !this.gd.low) { this.shAt = sz; this.sun.target.position.set(0, 0, sz - 4); this.sun.position.set(this.off[0] * 2, this.off[1] * 2, sz - 4 + this.off[2] * 2); this.sun.target.updateMatrixWorld(); this.r.shadowMap.needsUpdate = true; } else if (this.gd.low) { this.sun.target.position.set(0, 0, f.z); this.sun.position.set(this.off[0], this.off[1], f.z + this.off[2]); }
    this.r.render(this.scene, this.cam); this.place();
  }
  place() { const v = new THREE.Vector3(); for (const [e, n, l, i] of this.labels) { const [x, z] = nodeAt(n, l, i); v.set(x, high(x, z) + 0.45, z).project(this.cam); const X = (v.x + 1) / 2 * this.w, Y = (1 - v.y) / 2 * this.h, out = X < -60 || X > this.w + 60 || Y < -60 || Y > this.h + 60; e.style.visibility = out ? 'hidden' : 'visible'; if (!out) e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; } const away = Math.abs(this.f.z - this.goal[1]) > 5 && !this.to; if (away !== this.away) { this.away = away; this.onaway?.(away); } }
  input() {
    const P = this.ptr = new Map(), e = this.el; let moved = 0, pd = 0, lt = 0; const gap = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    e.addEventListener('pointerdown', v => { P.set(v.pointerId, [v.clientX, v.clientY]); if (P.size === 1) { moved = 0; this.vz = 0; } else { moved = 99; pd = gap(); } });
    addEventListener('pointermove', v => { const o = P.get(v.pointerId); if (!o || !this.on) return; const dx = v.clientX - o[0], dy = v.clientY - o[1]; P.set(v.pointerId, [v.clientX, v.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (P.size === 2) { const g = gap(); this.zoom = clamp(this.zoom * pd / g, 0.7, 1.5); pd = g; return; } if (moved < 9) return; this.to = null; const s = 2 * this.d * Math.tan(19 * Math.PI / 180) / this.h, n = performance.now(), mz = -dy * s / 0.76; this.f.z = clamp(this.f.z + mz, this.lim[1], this.lim[0]); this.f.x = clamp(this.f.x - dx * s, -4, 4); this.vz = mz / Math.max(0.008, (n - lt) / 1000) * 0.5; if (Math.abs(this.vz) > 40) this.vz = Math.sign(this.vz) * 40; lt = n; });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, v => { P.delete(v.pointerId); if (performance.now() - lt > 80) this.vz = 0; });
    e.addEventListener('click', v => { if (moved >= 9) { v.stopPropagation(); v.preventDefault(); } }, true); e.addEventListener('wheel', v => { v.preventDefault(); this.to = null; this.f.z = clamp(this.f.z + v.deltaY * 0.012, this.lim[1], this.lim[0]); }, { passive: false });
  }
}
function avatar() { // ぽた
  const g = new THREE.Group(), add = (ge, col, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) => { const m = new THREE.Mesh(ge, new THREE.MeshLambertMaterial({ color: col })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.z = rz; m.castShadow = true; g.add(m); return m; }, s = new THREE.SphereGeometry(1, 20, 14);
  const pts = [[0, 0], [0.3, 0.02], [0.46, 0.16], [0.5, 0.34], [0.43, 0.54], [0.27, 0.76], [0.11, 0.98], [0, 1.12]].map(p => new THREE.Vector2(...p)); add(new THREE.LatheGeometry(pts, 22), '#7fd0ee', 0, 0, 0);
  add(s, '#1f3f38', -0.16, 0.44, 0.42, 0.055, 0.07, 0.04); add(s, '#1f3f38', 0.16, 0.44, 0.42, 0.055, 0.07, 0.04); add(s, '#f79aa0', -0.28, 0.32, 0.38, 0.065, 0.045, 0.03); add(s, '#f79aa0', 0.28, 0.32, 0.38, 0.065, 0.045, 0.03); add(s, '#62a93f', -0.15, 1.24, 0, 0.19, 0.08, 0.1, -0.5); add(s, '#85c65b', 0.15, 1.24, 0, 0.19, 0.08, 0.1, 0.5); return g;
}
function wipe(g) { g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own && o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); }
