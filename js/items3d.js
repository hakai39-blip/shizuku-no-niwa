// 飾りと動物の形。小さな立体を1つのジオメトリに焼き込む（色は頂点カラー）。
import * as THREE from '../vendor/three.module.min.js';

const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Eu = new THREE.Euler(), C = new THREE.Color();
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

class Build {
  constructor() { this.s = { p: [], c: [], w: [] }; this.g = { p: [], c: [], w: [] }; this.lights = []; }
  add(geo, color, x, y, z, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes.position;
    M.compose(new THREE.Vector3(x, y, z), Qn.setFromEuler(Eu.set(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1));
    const t = o.glow ? this.g : this.s, v = new THREE.Vector3(), jit = o.jit || 0;
    for (let i = 0; i < a.count; i += 3) {
      const sh = 1 + (hash(i, x * 9 + y, z) - 0.5) * (o.tone ?? 0.1);
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(a, i + k);
        if (jit) { const h = hash(v.x.toFixed(3) * 1, v.y.toFixed(3) * 1, v.z.toFixed(3) * 1 + x); v.multiplyScalar(1 + (h - 0.5) * jit); }
        v.applyMatrix4(M); t.p.push(v.x, v.y, v.z);
        C.set(color); t.c.push(C.r * sh, C.g * sh, C.b * sh); t.w.push(o.sway || 0);
      }
    }
    return this;
  }
  // y は底面の高さ
  box(x, y, z, w, h, d, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, o); }
  cyl(x, y, z, r1, r2, h, c, o = {}) { return this.add(new THREE.CylinderGeometry(r2, r1, h, o.seg || 8), c, x, y + h / 2, z, o); }
  cone(x, y, z, r, h, c, o = {}) { return this.add(new THREE.ConeGeometry(r, h, o.seg || 8), c, x, y + h / 2, z, o); }
  ball(x, y, z, r, c, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.d ?? 1), c, x, y, z, o); }
  gem(x, y, z, r, c, o = {}) { return this.add(new THREE.OctahedronGeometry(r), c, x, y, z, o); }
  ring(x, y, z, r, t, c, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 6, o.seg || 14, o.arc || Math.PI * 2), c, x, y, z, o); }
  leaf(x, y, z, r, c, o = {}) { return this.ball(x, y, z, r, c, { jit: 0.28, tone: 0.22, sway: 1, ...o }); }
  roof(x, y, z, w, h, d, c, o) { // 切妻屋根
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
    return this.add(g, c, x, y, z, o);
  }
  light(x, y, z, size, color) { this.lights.push({ x, y, z, size, color }); return this; }
  geo(part) {
    const t = this[part]; if (!t.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(t.c, 3));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(t.w, 1));
    g.computeVertexNormals(); return g;
  }
}
const around = (n, f, off = 0) => { for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; f(Math.cos(a), Math.sin(a), a, i); } };

const flower = (b, x, z, h, petal, core, r = 0.055) => {
  b.cyl(x, 0, z, 0.012, 0.012, h, '#4c8a3a', { seg: 4, sway: 1 });
  around(5, (c, s) => b.ball(x + c * r, h, z + s * r, r * 0.72, petal, { d: 0, sy: 0.6, sway: 1 }));
  b.ball(x, h + 0.015, z, r * 0.6, core, { d: 0, sway: 1 });
};
const fir = (b, c, snow) => {
  b.cyl(0, 0, 0, 0.07, 0.05, 0.25, '#7a5237');
  [[0.38, 0.5, 0.18], [0.3, 0.46, 0.46], [0.21, 0.42, 0.74]].forEach(([r, h, y], i) => {
    b.cone(0, y, 0, r, h, c, { sway: 0.6, tone: 0.2, ry: i });
    if (snow) b.cone(0, y + h * 0.42, 0, r * 0.62, h * 0.6, '#f4f9ff', { sway: 0.6, ry: i });
  });
};
const house = (b, wall, roof, { w = 0.66, d = 0.56, h = 0.38, rh = 0.32, chimney = true } = {}) => {
  b.box(0, 0, 0, w + 0.06, 0.05, d + 0.06, '#a79c8c').box(0, 0.05, 0, w, h, d, wall);
  b.roof(0, h + 0.05, 0, w, rh, d - 0.01, wall);
  const L = Math.hypot(w / 2 + 0.09, rh + 0.06), a = Math.atan2(rh + 0.02, w / 2 + 0.02);
  for (const s of [-1, 1]) b.box(s * (w / 4 + 0.03), h + 0.05 + rh / 2 - 0.015, 0, L, 0.055, d + 0.16, roof, { rz: -s * a, tone: 0.14 });
  b.box(-0.12, 0.05, d / 2 + 0.005, 0.15, 0.26, 0.03, '#7b4a33').ball(-0.08, 0.17, d / 2 + 0.03, 0.013, '#f0cf6a', { d: 0 });
  b.box(0.15, 0.17, d / 2 + 0.004, 0.17, 0.15, 0.03, '#ffd98a', { glow: 1 }).box(w / 2 + 0.004, 0.18, 0, 0.03, 0.15, 0.2, '#ffd98a', { glow: 1 });
  b.box(0.15, 0.15, d / 2 + 0.02, 0.21, 0.025, 0.05, '#fff6e4');
  if (chimney) b.box(0.18, h + 0.1, -0.12, 0.1, 0.34, 0.1, '#b0705a').box(0.18, h + 0.44, -0.12, 0.13, 0.04, 0.13, '#8d5445');
  b.light(0.15, 0.3, d / 2 + 0.1, 0.9, '#ffbf66');
};
const stone = (b, x, z, r, c = '#a9aba4') => b.ball(x, r * 0.35, z, r, c, { d: 0, jit: 0.4, sy: 0.7, tone: 0.2 });

const DEF = {
  clover(b) {
    [[-0.25, -0.2], [0.22, -0.26], [0.02, 0.04], [-0.2, 0.26], [0.28, 0.2]].forEach(([x, z], i) => {
      b.leaf(x, 0.04, z, 0.12, '#74b04e', { sy: 0.6, d: 0 });
      flower(b, x + 0.03, z, 0.14 + (i % 3) * 0.04, ['#ffffff', '#ffd3e2', '#fff0a8'][i % 3], '#f3b53c', 0.045);
    });
  },
  path(b) { [[-0.24, -0.25, 0.2], [0.22, -0.2, 0.23], [-0.2, 0.2, 0.24], [0.26, 0.27, 0.18], [0.02, 0.01, 0.12]].forEach(([x, z, r], i) => b.cyl(x, 0, z, r, r * 0.92, 0.045, i % 2 ? '#c9c2b4' : '#b8b1a4', { seg: 7, ry: i })); },
  tree(b) {
    b.cyl(0, 0, 0, 0.08, 0.05, 0.5, '#8a5f40', { seg: 6 });
    b.leaf(0, 0.74, 0, 0.32, '#6fb24a').leaf(0.2, 0.6, 0.08, 0.2, '#62a343').leaf(-0.18, 0.62, -0.08, 0.21, '#7fbf56').leaf(0.02, 0.97, 0.02, 0.2, '#86c65e');
  },
  tulip(b) {
    const cs = ['#ee5a5f', '#ffb53d', '#f58ab4', '#fff1d8', '#b07be0'];
    for (let i = 0; i < 9; i++) {
      const x = (i % 3 - 1) * 0.27 + (hash(i, 1, 2) - 0.5) * 0.08, z = (Math.floor(i / 3) - 1) * 0.27 + (hash(i, 3, 1) - 0.5) * 0.08, h = 0.2 + hash(i, 5, 5) * 0.08;
      b.cyl(x, 0, z, 0.012, 0.012, h, '#4c8a3a', { seg: 4, sway: 1 });
      b.box(x + 0.035, 0, z, 0.03, 0.15, 0.012, '#5c9d43', { rz: -0.35, sway: 1 });
      b.cyl(x, h, z, 0.03, 0.058, 0.09, cs[i % 5], { seg: 6, sway: 1 });
    }
  },
  pond(b) { b.box(0, -0.02, 0, 1, 0.05, 1, '#4db4d6', { tone: 0.12 }); b.cyl(0.2, 0.03, -0.15, 0.12, 0.12, 0.012, '#5fae57', { seg: 9 }).cyl(-0.2, 0.03, 0.2, 0.09, 0.09, 0.012, '#6fbb60', { seg: 9 }); b.gem(0.2, 0.07, -0.15, 0.05, '#ffc4da'); },
  fence(b) { b.box(0, 0, 0, 0.09, 0.36, 0.09, '#b98a5c').cone(0, 0.36, 0, 0.075, 0.07, '#a4764b', { seg: 4, ry: Math.PI / 4 }); },
  bench(b) {
    for (const x of [-0.27, 0.27]) b.box(x, 0, 0.1, 0.05, 0.2, 0.05, '#4a5550').box(x, 0, -0.12, 0.05, 0.45, 0.05, '#4a5550');
    for (const z of [-0.07, 0.02, 0.11]) b.box(0, 0.2, z, 0.72, 0.035, 0.075, '#c58d58');
    for (const y of [0.29, 0.39]) b.box(0, y, -0.11, 0.72, 0.065, 0.03, '#c58d58', { rx: -0.1 });
  },
  lamp(b) {
    b.cyl(0, 0, 0, 0.1, 0.07, 0.07, '#33443f').cyl(0, 0.07, 0, 0.03, 0.024, 0.8, '#3d504a', { seg: 6 });
    b.cyl(0, 0.87, 0, 0.06, 0.1, 0.17, '#ffdf8c', { seg: 6, glow: 1 }).cone(0, 1.04, 0, 0.14, 0.11, '#33443f', { seg: 6 });
    b.light(0, 0.95, 0, 1.5, '#ffc56b');
  },
  sunflower(b) {
    [[-0.24, -0.15, 0.62], [0.2, -0.22, 0.72], [0.04, 0.2, 0.52], [-0.25, 0.28, 0.42], [0.32, 0.18, 0.6]].forEach(([x, z, h]) => {
      b.cyl(x, 0, z, 0.02, 0.016, h, '#4f8c39', { seg: 5, sway: 1 });
      b.leaf(x + 0.06, h * 0.5, z, 0.07, '#5d9d43', { d: 0, sy: 0.35 });
      around(9, (c, s) => b.ball(x + c * 0.1, h + s * 0.1, z + 0.02, 0.045, '#ffc62e', { d: 0, sz: 0.5, sway: 1 }));
      b.ball(x, h, z + 0.03, 0.075, '#6b4327', { sz: 0.6, sway: 1 });
    });
  },
  apple(b) {
    b.cyl(0, 0, 0, 0.09, 0.06, 0.45, '#80583b', { seg: 6 });
    b.leaf(0, 0.76, 0, 0.36, '#549a42').leaf(0.22, 0.62, -0.1, 0.23, '#4b8d3b').leaf(-0.22, 0.65, 0.08, 0.24, '#62a94c');
    [[0.2, 0.7, 0.28], [-0.14, 0.62, 0.32], [0.38, 0.62, 0.02], [-0.36, 0.78, 0.12], [0.03, 0.92, 0.3], [-0.2, 0.85, -0.28], [0.22, 0.88, -0.24]].forEach(p => b.ball(...p, 0.055, '#e5403c', { sway: 1 }));
  },
  well(b) {
    b.cyl(0, 0, 0, 0.3, 0.28, 0.28, '#a7a79f', { seg: 10, tone: 0.3 }).cyl(0, 0.28, 0, 0.22, 0.22, 0.012, '#3f8fb5', { seg: 10 });
    for (const x of [-0.26, 0.26]) b.box(x, 0.2, 0, 0.05, 0.55, 0.05, '#86603f');
    b.cyl(0, 0.62, 0, 0.03, 0.03, 0.5, '#6f4d33', { rz: Math.PI / 2, seg: 6 }).cyl(0, 0.4, 0, 0.05, 0.06, 0.09, '#a4764b');
    for (const s of [-1, 1]) b.box(0, 0.79, s * 0.12, 0.72, 0.04, 0.3, '#c25a44', { rx: s * 0.6 });
  },
  cottage(b) { house(b, '#fbeedb', '#d9694c'); b.leaf(-0.36, 0.08, 0.34, 0.09, '#63a546', { d: 0 }).leaf(0.36, 0.08, 0.34, 0.08, '#74b352', { d: 0 }); },
  windmill(b) {
    b.cyl(0, 0, 0, 0.33, 0.2, 0.95, '#fbf1e0', { seg: 8 }).cone(0, 0.95, 0, 0.26, 0.26, '#4f7fa3', { seg: 8 });
    b.box(0, 0, 0.29, 0.15, 0.26, 0.06, '#7b4a33').box(0, 0.52, 0.225, 0.12, 0.13, 0.05, '#ffd98a', { glow: 1 });
    b.cyl(0, 0.86, 0.26, 0.04, 0.04, 0.12, '#6f4d33', { rx: Math.PI / 2 });
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4, c = Math.cos(a), s = Math.sin(a);
      b.box(c * 0.27, 0.9 + s * 0.27 - 0.015, 0.33, 0.52, 0.03, 0.025, '#8a5f40', { rz: a });
      b.box(c * 0.32 - s * 0.055, 0.9 + s * 0.32 + c * 0.055 - 0.05, 0.325, 0.38, 0.1, 0.012, '#fffaf0', { rz: a });
    }
    b.light(0, 0.6, 0.35, 0.8, '#ffbf66');
  },
  fountain(b) {
    b.cyl(0, 0, 0, 0.46, 0.44, 0.16, '#d8d6cc', { seg: 12 }).cyl(0, 0.155, 0, 0.39, 0.39, 0.012, '#58bfe0', { seg: 12 });
    b.cyl(0, 0.1, 0, 0.07, 0.05, 0.36, '#d8d6cc').cyl(0, 0.44, 0, 0.08, 0.21, 0.08, '#e6e4da', { seg: 10 }).cyl(0, 0.515, 0, 0.17, 0.17, 0.012, '#7fd3ec', { seg: 10 });
    b.cone(0, 0.52, 0, 0.05, 0.26, '#d9f5ff', { glow: 1, seg: 6 });
    around(6, (c, s) => { b.ball(c * 0.16, 0.62, s * 0.16, 0.026, '#d9f5ff', { glow: 1, d: 0 }); b.ball(c * 0.25, 0.42, s * 0.25, 0.03, '#d9f5ff', { glow: 1, d: 0 }); });
    b.light(0, 0.5, 0, 1.1, '#8fe0ff');
  },

  shell(b) {
    around(5, (c, s, a) => b.cone(-0.15 + c * 0.1, 0.03, -0.1 + s * 0.1, 0.05, 0.17, '#ff9f7d', { rz: -c * 1.5, rx: s * 1.5, seg: 4, sy: 1 }));
    for (let i = 0; i < 6; i++) b.ball(0.22 + (i - 2.5) * 0.045, 0.08 + Math.sin(i / 5 * 3.14) * 0.03, 0.18, 0.06, i % 2 ? '#ffe3d6' : '#f7bfb0', { d: 0, sy: 1.3 });
    b.ball(0.25, 0.05, -0.25, 0.07, '#fff5e6', { sy: 0.6 }).ball(-0.25, 0.04, 0.28, 0.05, '#cfe6ea', { sy: 0.6 });
  },
  palm(b) {
    let x = 0; for (let i = 0; i < 6; i++) { b.cyl(x, i * 0.17, 0, 0.075 - i * 0.005, 0.06 - i * 0.005, 0.19, i % 2 ? '#a97c50' : '#b98b5d', { seg: 6 }); x += 0.012 * i; }
    around(8, (c, s, a) => { for (let k = 0; k < 4; k++) b.box(x + c * (0.1 + k * 0.12), 1.03 - k * k * 0.035, s * (0.1 + k * 0.12), 0.15, 0.025, 0.13 - k * 0.025, k % 2 ? '#55a550' : '#63b45a', { ry: -a, sway: 1 }); });
    b.ball(x + 0.07, 0.96, 0.05, 0.06, '#7a5237').ball(x - 0.05, 0.96, 0.07, 0.055, '#7a5237');
  },
  coral(b) {
    stone(b, 0, 0, 0.25, '#b8a48f');
    [[-0.12, 0.05, '#ff7f8b'], [0.16, -0.08, '#ff9d5c'], [0.04, 0.2, '#e56bb0']].forEach(([x, z, c]) => around(4, (p, s, a, i) => { b.cyl(x + p * 0.06, 0.08, z + s * 0.06, 0.035, 0.025, 0.3 + i * 0.05, c, { rz: -p * 0.35, rx: s * 0.35, seg: 5 }); b.ball(x + p * 0.12, 0.36 + i * 0.05, z + s * 0.12, 0.04, c, { d: 0 }); }));
  },
  parasol(b) {
    b.cyl(0, 0, 0, 0.022, 0.022, 0.85, '#f5efe2', { seg: 6 });
    for (let i = 0; i < 8; i++) { const g = new THREE.ConeGeometry(0.46, 0.24, 1, 1, true, i * Math.PI / 4, Math.PI / 4); const k = new THREE.ConeGeometry(0.46, 0.24, 1, 1, false, i * Math.PI / 4, Math.PI / 4); b.add(k, i % 2 ? '#fffaf0' : '#f0703f', 0, 0.86, 0); }
    b.box(0.16, 0.05, 0.18, 0.26, 0.04, 0.5, '#57b5c9').box(0.16, 0.08, -0.08, 0.26, 0.04, 0.2, '#57b5c9', { rx: 0.7 }).ball(-0.25, 0.09, 0.2, 0.09, '#ffd44f');
  },
  boat(b) {
    b.box(0, 0.06, 0, 0.36, 0.05, 0.6, '#8a5f40');
    for (const s of [-1, 1]) b.box(s * 0.19, 0.07, 0, 0.04, 0.16, 0.62, '#f4f0e6', { rz: -s * 0.25 }).box(s * 0.21, 0.22, 0, 0.05, 0.03, 0.64, '#3f86a8');
    b.box(0.0, 0.07, -0.31, 0.38, 0.16, 0.04, '#f4f0e6').cone(0, 0.0, 0.4, 0.19, 0.26, '#f4f0e6', { rx: Math.PI / 2, seg: 4, sy: 0.8 });
    b.box(0, 0.16, -0.05, 0.36, 0.03, 0.1, '#c58d58').cyl(0, 0.1, 0.08, 0.02, 0.018, 0.85, '#8a5f40', { seg: 5 });
    b.add(new THREE.ConeGeometry(0.3, 0.6, 3), '#fff3dc', 0, 0.62, -0.06, { sx: 0.06, sway: 0.4 });
  },
  castle(b) {
    const c = '#e8c98d'; b.box(0, 0, 0, 0.7, 0.1, 0.7, '#dcb977').box(0, 0.1, 0, 0.44, 0.24, 0.44, c);
    for (const x of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) { b.cyl(x, 0.08, z, 0.12, 0.1, 0.36, c).cone(x, 0.44, z, 0.12, 0.16, '#d6ae69'); }
    b.cyl(0, 0.3, 0, 0.15, 0.12, 0.32, c).cone(0, 0.62, 0, 0.15, 0.2, '#d6ae69').cyl(0, 0.8, 0, 0.01, 0.01, 0.18, '#7a5237', { seg: 4 }).box(0.06, 0.9, 0, 0.12, 0.07, 0.01, '#ef5f55', { sway: 1 });
    b.box(0, 0.1, 0.225, 0.13, 0.16, 0.02, '#a88349');
  },
  hut(b) {
    for (const x of [-0.27, 0.27]) for (const z of [-0.22, 0.22]) b.cyl(x, 0, z, 0.03, 0.03, 0.2, '#86603f', { seg: 5 });
    b.box(0, 0.16, 0, 0.72, 0.05, 0.66, '#c79a68').box(0, 0.21, -0.05, 0.56, 0.32, 0.42, '#8fd0cf').box(-0.1, 0.21, 0.165, 0.15, 0.25, 0.02, '#fff6e4').box(0.13, 0.32, 0.165, 0.15, 0.12, 0.02, '#ffe09a', { glow: 1 });
    b.cone(0, 0.5, -0.03, 0.54, 0.42, '#d8b169', { seg: 8, tone: 0.25 }).cone(0, 0.72, -0.03, 0.3, 0.27, '#c79d55', { seg: 8, tone: 0.25 });
    b.light(0.13, 0.4, 0.3, 0.8, '#ffbf66');
  },
  lighthouse(b) {
    stone(b, 0.3, 0.25, 0.14); stone(b, -0.32, 0.2, 0.12);
    b.cyl(0, 0, 0, 0.32, 0.3, 0.12, '#b9b4a8', { seg: 10 });
    for (let i = 0; i < 5; i++) b.cyl(0, 0.12 + i * 0.22, 0, 0.23 - i * 0.02, 0.21 - i * 0.02, 0.22, i % 2 ? '#ea5a4c' : '#fffaf2', { seg: 10 });
    b.cyl(0, 1.22, 0, 0.2, 0.2, 0.04, '#3d504a', { seg: 10 }).cyl(0, 1.26, 0, 0.1, 0.1, 0.18, '#fff0b0', { seg: 8, glow: 1 }).cone(0, 1.44, 0, 0.17, 0.16, '#ea5a4c', { seg: 10 });
    b.box(0, 0.12, 0.22, 0.13, 0.24, 0.04, '#5b4334').light(0, 1.35, 0, 2.6, '#ffe39a');
  },

  susuki(b) { for (let i = 0; i < 16; i++) { const x = (hash(i, 1, 1) - 0.5) * 0.7, z = (hash(i, 2, 1) - 0.5) * 0.7, h = 0.4 + hash(i, 3, 1) * 0.3, t = (hash(i, 4, 1) - 0.5) * 0.4; b.cyl(x, 0, z, 0.012, 0.008, h, '#b9a45a', { seg: 4, rz: t, sway: 1 }); b.ball(x - t * h * 0.55, h + 0.03, z, 0.035, '#f6ead0', { d: 0, sy: 2.6, rz: t * 1.6, sway: 1 }); } },
  maple(b) {
    b.cyl(0, 0, 0, 0.09, 0.05, 0.5, '#6d4a35', { seg: 6 }).cyl(0.1, 0.35, 0, 0.04, 0.03, 0.3, '#6d4a35', { rz: -0.7, seg: 5 });
    b.leaf(0, 0.8, 0, 0.32, '#dc4a32').leaf(0.26, 0.68, 0.06, 0.22, '#ef7034').leaf(-0.24, 0.66, -0.04, 0.23, '#c93a33').leaf(0, 0.68, 0.24, 0.18, '#f08a3c').leaf(0.05, 1.02, -0.04, 0.2, '#e65c36');
    for (let i = 0; i < 8; i++) b.box((hash(i, 7, 1) - 0.5) * 0.85, 0, (hash(i, 8, 1) - 0.5) * 0.85, 0.06, 0.012, 0.06, i % 2 ? '#e65c36' : '#f0963c', { ry: i });
  },
  bamboo(b) { [[-0.25, -0.2, 1.1], [0.05, -0.28, 1.3], [0.27, -0.05, 1.05], [-0.08, 0.06, 1.35], [-0.3, 0.22, 0.95], [0.2, 0.28, 1.15]].forEach(([x, z, h], i) => { for (let k = 0; k < 5; k++) b.cyl(x, k * h / 5, z, 0.035, 0.032, h / 5 - 0.012, k % 2 ? '#7fb857' : '#8cc463', { seg: 6, sway: 0.5 }); around(4, (c, s, a) => b.leaf(x + c * 0.1, h * (0.72 + (a % 1) * 0.25), z + s * 0.1, 0.09, '#6aa84a', { d: 0, sy: 0.35, ry: a }), i); }); },
  ginkgo(b) { b.cyl(0, 0, 0, 0.09, 0.05, 0.5, '#7a5a40', { seg: 6 }); b.leaf(0, 0.6, 0, 0.32, '#f2bb2e').leaf(0, 0.88, 0, 0.27, '#f9cc45').leaf(0, 1.12, 0, 0.18, '#ffd95e').leaf(0.17, 0.62, 0.16, 0.18, '#e8ab24'); for (let i = 0; i < 9; i++) b.box((hash(i, 5, 1) - 0.5) * 0.9, 0, (hash(i, 6, 1) - 0.5) * 0.9, 0.06, 0.012, 0.05, '#f7c93f', { ry: i }); },
  toro(b) { const c = '#a6a89f'; b.cyl(0, 0, 0, 0.2, 0.17, 0.09, c, { seg: 6 }).cyl(0, 0.09, 0, 0.075, 0.065, 0.36, c, { seg: 6 }).cyl(0, 0.45, 0, 0.09, 0.18, 0.08, c, { seg: 6 }).cyl(0, 0.53, 0, 0.11, 0.11, 0.16, '#ffc873', { seg: 6, glow: 1 }); around(6, (x, z) => b.box(x * 0.12, 0.53, z * 0.12, 0.03, 0.16, 0.03, c)); b.cone(0, 0.69, 0, 0.27, 0.17, '#8f928a', { seg: 6 }).ball(0, 0.88, 0, 0.05, c).leaf(0.2, 0.03, 0.15, 0.1, '#6f9b4d', { d: 0, sy: 0.4, sway: 0 }).light(0, 0.6, 0, 1.2, '#ffb35c'); },
  bridge(b) {
    b.box(0, -0.02, 0, 0.62, 0.04, 1, '#4db4d6');
    for (let i = 0; i < 9; i++) { const t = (i - 4) / 4, y = 0.26 - t * t * 0.2, a = t * 0.42; b.box(t * 0.45, y, 0, 0.13, 0.04, 0.5, '#c8553a', { rz: -a }); for (const z of [-0.24, 0.24]) { b.box(t * 0.45, y + 0.2, z, 0.13, 0.035, 0.035, '#e0513a', { rz: -a }); if (i % 2 === 0) b.box(t * 0.45, y, z, 0.04, 0.24, 0.04, '#d3452f'); } }
  },
  torii(b) { const c = '#e04e36'; for (const x of [-0.3, 0.3]) b.cyl(x, 0, 0, 0.055, 0.045, 0.95, c, { rz: x > 0 ? 0.05 : -0.05 }).cyl(x, 0, 0, 0.075, 0.07, 0.1, '#3a3a3a'); b.box(0, 0.7, 0, 0.72, 0.06, 0.06, c).box(0, 0.9, 0, 0.88, 0.07, 0.09, c).box(0, 0.97, 0, 0.98, 0.05, 0.13, '#33312f').box(0, 0.76, 0, 0.08, 0.14, 0.04, '#33312f').cyl(0, 0.64, 0.01, 0.025, 0.025, 0.55, '#efe2b8', { rz: Math.PI / 2, seg: 6 }); for (const x of [-0.14, 0, 0.14]) b.gem(x, 0.56, 0.02, 0.045, '#ffffff', { sy: 1.4, sway: 0.5 }); },
  teahouse(b) {
    b.box(0, 0, 0, 0.9, 0.1, 0.82, '#a98058').box(0, 0.1, -0.08, 0.68, 0.36, 0.5, '#f5ead2');
    for (const x of [-0.17, 0.17]) { b.box(x, 0.12, 0.175, 0.28, 0.3, 0.015, '#ffe5ad', { glow: 1 }); for (const k of [-0.07, 0, 0.07]) b.box(x + k, 0.12, 0.185, 0.012, 0.3, 0.012, '#6d4a35'); }
    for (const x of [-0.36, 0, 0.36]) b.box(x, 0.1, 0.2, 0.045, 0.38, 0.045, '#6d4a35');
    b.add(new THREE.ConeGeometry(0.76, 0.34, 4), '#5d6b63', 0, 0.62, -0.02, { ry: Math.PI / 4, tone: 0.2 }).box(0, 0.74, -0.02, 0.32, 0.07, 0.09, '#46534c');
    b.cyl(-0.42, 0.24, 0.34, 0.05, 0.05, 0.12, '#ef5f45', { glow: 1 }).cyl(0.42, 0.24, 0.34, 0.05, 0.05, 0.12, '#ef5f45', { glow: 1 });
    b.box(0.0, 0.1, 0.33, 0.4, 0.07, 0.12, '#d3452f').light(0, 0.3, 0.45, 1.4, '#ffb866');
  },

  snowfir(b) { fir(b, '#4b8a6c', true); },
  snowman(b) { b.ball(0, 0.2, 0, 0.23, '#f7fbff').ball(0, 0.5, 0, 0.17, '#ffffff').ball(0, 0.73, 0, 0.13, '#ffffff'); b.cone(0, 0.68, 0.17, 0.028, 0.13, '#f58a3a', { rx: Math.PI / 2, seg: 5 }); for (const x of [-0.05, 0.05]) b.ball(x, 0.76, 0.115, 0.018, '#2b3434', { d: 0 }); b.cyl(0, 0.82, 0, 0.15, 0.15, 0.02, '#3c5a80').cyl(0, 0.84, 0, 0.1, 0.09, 0.13, '#3c5a80').ring(0, 0.62, 0, 0.115, 0.035, '#e5534b', { rx: Math.PI / 2 }).box(0.08, 0.42, 0.15, 0.06, 0.18, 0.03, '#e5534b', { rz: 0.2 }); for (const s of [-1, 1]) b.cyl(s * 0.26, 0.45, 0, 0.012, 0.01, 0.26, '#6f4d33', { rz: -s * 1, seg: 4 }); },
  icicle(b) { around(6, (c, s, a) => b.gem(c * 0.17, 0.2, s * 0.17, 0.09, '#a9dcf5', { sy: 2.3, rz: -c * 0.6, rx: s * 0.6, tone: 0.3 })); b.gem(0, 0.36, 0, 0.12, '#d4f1ff', { sy: 2.8, glow: 1 }).light(0, 0.4, 0, 0.9, '#9fdcff'); around(4, (c, s) => b.gem(c * 0.34, 0.07, s * 0.34, 0.06, '#c5e9fa', { sy: 1.5 }), 0.5); },
  kamakura(b) { b.ball(0, 0.02, 0, 0.46, '#f4f9ff', { d: 2, sy: 0.95, tone: 0.06 }).cyl(0, 0, 0.33, 0.17, 0.17, 0.2, '#ffcf7d', { glow: 1, seg: 10 }).ball(0, 0.2, 0.33, 0.168, '#ffcf7d', { glow: 1 }); around(7, (c, s, a) => { if (s > -0.3) b.ball(c * 0.22, 0.18 + s * 0.22, 0.43, 0.065, '#ffffff', { d: 0 }); }); b.light(0, 0.2, 0.6, 1.2, '#ffb75c'); },
  litfir(b) { fir(b, '#3f7d58', false); const cs = ['#ffd15c', '#ff7a6b', '#7ad0ff', '#ffa9d6']; for (let i = 0; i < 22; i++) { const t = i / 22, a = i * 2.4, y = 0.22 + t * 0.8, r = 0.35 * (1 - t * 0.8); b.ball(Math.cos(a) * r, y, Math.sin(a) * r, 0.032, cs[i % 4], { glow: 1, d: 0, sway: 0.6 }); } b.gem(0, 1.2, 0, 0.09, '#ffe27a', { glow: 1 }).light(0, 0.7, 0, 1.6, '#ffc976'); },
  onsen(b) { b.cyl(0, 0, 0, 0.4, 0.4, 0.06, '#8fd8d6', { seg: 12 }); around(11, (c, s, a, i) => b.ball(c * 0.4, 0.05, s * 0.4, 0.1 + (i % 3) * 0.02, i % 2 ? '#8b908c' : '#a3a7a1', { d: 0, jit: 0.4 })); [[0, 0.26, 0.1], [0.13, 0.42, 0.075], [-0.1, 0.52, 0.06]].forEach(([x, y, r]) => b.ball(x, y, 0, r, '#ffffff', { sway: 1 })); b.cyl(0.18, 0.06, 0.12, 0.07, 0.08, 0.05, '#c79a68').light(0, 0.2, 0, 0.8, '#a6efe6'); },
  lodge(b) { house(b, '#a8744a', '#eef5fb', { w: 0.74, d: 0.62, h: 0.42, rh: 0.4 }); for (let i = 0; i < 4; i++) b.box(0, 0.09 + i * 0.1, 0, 0.77, 0.02, 0.65, '#8a5b38'); b.cone(-0.4, 0, 0.32, 0.09, 0.26, '#4b8a6c', { seg: 6 }); b.ball(0.18, 0.93, -0.12, 0.06, '#ffffff', { sway: 1 }); },

  mushroom(b) { [[0, 0, 0.42, 0.22, '#6fe3d2'], [0.27, 0.18, 0.24, 0.13, '#b797ff'], [-0.25, 0.2, 0.28, 0.14, '#ff9ed2'], [-0.2, -0.25, 0.18, 0.1, '#6fe3d2']].forEach(([x, z, h, r, c]) => { b.cyl(x, 0, z, r * 0.3, r * 0.22, h, '#f0eaff', { seg: 6 }).cone(x, h - 0.02, z, r, r * 0.85, c, { seg: 9, glow: 1 }); }); b.light(0, 0.4, 0, 1.3, '#7ff0df'); },
  crystal(b) { [[0, 0, 0.17, 3, '#9d86f5', 0], [0.2, 0.1, 0.11, 2.6, '#7fc4ff', -0.4], [-0.2, 0.08, 0.12, 2.5, '#d79bff', 0.4], [0.03, -0.24, 0.1, 2.3, '#8fa2ff', 0]].forEach(([x, z, r, s, c, t], i) => b.gem(x, r * s * 0.55, z, r, c, { sy: s, rz: t, glow: i % 2 === 0, tone: 0.45 })); stone(b, 0.28, -0.2, 0.1, '#6e6a8c'); b.light(0, 0.4, 0, 1.2, '#a893ff'); },
  startree(b) { b.cyl(0, 0, 0, 0.09, 0.05, 0.55, '#5b4a78', { seg: 6 }).leaf(0, 0.82, 0, 0.32, '#5a6fd0').leaf(0.22, 0.68, 0.06, 0.2, '#7a62d6').leaf(-0.2, 0.7, -0.05, 0.22, '#4e8bd8'); for (let i = 0; i < 13; i++) { const a = i * 2.4, y = 0.62 + i * 0.04; const r = 0.36 - Math.abs(y - 0.78) * 0.5; b.gem(Math.cos(a) * r, y, Math.sin(a) * r, 0.042, '#fff1a6', { glow: 1, sway: 1 }); } b.light(0, 0.8, 0, 1.5, '#ffe9a0'); },
  floatrock(b) { b.ball(0, 0.5, 0, 0.3, '#8580a8', { d: 0, jit: 0.4, sy: 0.7, tone: 0.3 }).cone(0, 0.12, 0, 0.23, 0.32, '#6f6a92', { rx: Math.PI, seg: 6 }).cyl(0, 0.62, 0, 0.24, 0.2, 0.07, '#8fd6a0', { seg: 7 }); b.cyl(0.03, 0.68, 0, 0.02, 0.015, 0.16, '#5b4a78', { seg: 5 }).leaf(0.03, 0.9, 0, 0.11, '#b8a0f5'); b.gem(0.34, 0.3, 0.2, 0.05, '#c4b8ff', { glow: 1 }).gem(-0.32, 0.45, 0.16, 0.04, '#c4b8ff', { glow: 1 }).light(0, 0.15, 0, 0.9, '#b3a4ff'); },
  moonarch(b) { around(18, (c, s, a) => { if (s > -0.75) b.box(c * 0.4, 0.44 + s * 0.4, 0, 0.13, 0.15, 0.13, '#e9e6ff', { rz: a }); }); b.ring(0, 0.52, 0, 0.31, 0.018, '#fff3b8', { glow: 1, seg: 24 }).ball(0.18, 0.86, 0.08, 0.05, '#fff3b8', { glow: 1 }).box(0, 0, 0, 0.7, 0.09, 0.3, '#cfcaf0').light(0, 0.55, 0, 1.7, '#fff0b5'); },
  starfall(b) { [[0, 0, -0.2, 0.36], [0.24, 0, -0.14, 0.24], [-0.24, 0, -0.16, 0.25]].forEach(([x, y, z, r]) => b.ball(x, r, z, r * 0.9, '#7c78a4', { d: 0, sy: 1.4, jit: 0.3, tone: 0.3 })); b.box(0, 0.05, 0.13, 0.2, 0.72, 0.04, '#9fe3ff', { glow: 1, rx: -0.12 }).box(0.03, 0.05, 0.155, 0.06, 0.68, 0.03, '#ffffff', { glow: 1, rx: -0.12 }).cyl(0, 0, 0.26, 0.24, 0.24, 0.04, '#7fd0f5', { glow: 1, seg: 10 }); for (let i = 0; i < 7; i++) b.gem((hash(i, 1, 9) - 0.5) * 0.5, 0.1 + i * 0.12, 0.26, 0.03, '#fff1a6', { glow: 1 }); b.light(0, 0.4, 0.3, 1.7, '#9fe3ff'); },
  observatory(b) { b.cyl(0, 0, 0, 0.44, 0.42, 0.1, '#8f8ab8', { seg: 12 }).cyl(0, 0.1, 0, 0.34, 0.34, 0.46, '#f0edff', { seg: 12 }).cyl(0, 0.54, 0, 0.38, 0.38, 0.05, '#d9b95c', { seg: 12 }).ball(0, 0.57, 0, 0.345, '#4f5aa8', { d: 2 }); b.box(0, 0.66, 0.16, 0.12, 0.3, 0.3, '#2c3268', { rx: 0.2 }).cyl(0, 0.72, 0.27, 0.05, 0.065, 0.42, '#d9b95c', { rx: 0.85 }).cyl(0, 0.93, 0.44, 0.05, 0.05, 0.02, '#bfe9ff', { rx: 0.85, glow: 1 }); b.box(0, 0.1, 0.335, 0.15, 0.27, 0.03, '#5b4a78'); around(6, (c, s) => { if (s < 0.8) b.box(c * 0.34, 0.27, s * 0.34, 0.1, 0.13, 0.1, '#ffe39a', { glow: 1 }); }, 0.52); b.light(0, 0.5, 0.4, 1.8, '#ffdc8f'); },
};
// となりとつながる飾り: open=同じ物がない辺に縁, join=同じ物がある辺に渡し
const EDGE = {
  pond: { mode: 'open', make(b) { for (let i = 0; i < 5; i++) b.ball((i - 2) * 0.22, 0.03, 0.46, 0.1 + hash(i, 1, 1) * 0.035, i % 2 ? '#b4b5ab' : '#9fa199', { d: 0, sy: 0.7, jit: 0.35, tone: 0.2 }); } },
  fence: { mode: 'join', make(b) { for (const y of [0.11, 0.24]) b.box(0, y, 0.25, 0.035, 0.05, 0.5, '#c99a6a'); b.box(0, 0.03, 0.33, 0.045, 0.31, 0.07, '#d6aa7b'); } },
};

const four = (b, c, w, l, h, r = 0.03) => { for (const x of [-w, w]) for (const z of [-l, l]) b.cyl(x, 0, z, r, r, h, c, { seg: 5 }); };
const eyes = (b, x, y, z, r = 0.017) => { for (const s of [-1, 1]) b.ball(s * x, y, z, r, '#26302e', { d: 0 }); };
const ANI = { // +z が前
  rabbit(b) { b.ball(0, 0.13, -0.02, 0.13, '#fff8ee', { sz: 1.2 }).ball(0, 0.26, 0.11, 0.09, '#fff8ee').ball(0, 0.13, -0.19, 0.045, '#ffffff'); for (const s of [-1, 1]) b.ball(s * 0.04, 0.41, 0.08, 0.03, '#ffd6d6', { sy: 3, rz: -s * 0.15 }).ball(s * 0.07, 0.03, 0.08, 0.035, '#fff8ee', { sz: 1.5 }); eyes(b, 0.05, 0.28, 0.185); b.ball(0, 0.25, 0.2, 0.013, '#f08c9b', { d: 0 }); },
  cat(b) { four(b, '#f0a657', 0.06, 0.1, 0.12); b.ball(0, 0.18, 0, 0.11, '#f0a657', { sz: 1.6 }).ball(0, 0.32, 0.17, 0.1, '#f5b36a').ball(0, 0.28, 0.25, 0.04, '#fff6e6'); for (const s of [-1, 1]) b.cone(s * 0.06, 0.38, 0.16, 0.035, 0.08, '#e08f3c', { seg: 4 }); b.cyl(0, 0.2, -0.17, 0.025, 0.02, 0.24, '#e08f3c', { rx: -0.4, seg: 5 }); eyes(b, 0.045, 0.34, 0.25); },
  duck(b) { b.ball(0, 0.12, 0, 0.13, '#fffdf4', { sz: 1.35, sy: 0.85 }).ball(0, 0.29, 0.12, 0.08, '#fffdf4').cone(0, 0.24, 0.21, 0.035, 0.08, '#ff9d2e', { rx: Math.PI / 2, seg: 5 }).cone(0, 0.12, -0.2, 0.05, 0.1, '#fffdf4', { rx: -0.9, seg: 5 }); eyes(b, 0.045, 0.31, 0.185); },
  crab(b) { b.ball(0, 0.1, 0, 0.13, '#ee5b45', { sy: 0.6, sx: 1.3 }); for (const s of [-1, 1]) { for (const z of [-0.08, 0, 0.08]) b.cyl(s * 0.19, 0, z, 0.014, 0.014, 0.13, '#d8452f', { rz: s * 0.7, seg: 4 }); b.ball(s * 0.2, 0.17, 0.12, 0.06, '#f4765c', { d: 0 }).cyl(s * 0.05, 0.15, 0.08, 0.01, 0.01, 0.08, '#ee5b45', { seg: 4 }); } eyes(b, 0.05, 0.24, 0.085, 0.022); },
  turtle(b) { b.ball(0, 0.1, 0, 0.17, '#4f8f5b', { sy: 0.75, tone: 0.35, d: 1 }).cyl(0, 0.05, 0, 0.18, 0.17, 0.04, '#e6d59a', { seg: 9 }).ball(0, 0.13, 0.22, 0.06, '#94c973'); for (const x of [-0.14, 0.14]) for (const z of [-0.1, 0.12]) b.ball(x, 0.03, z, 0.045, '#94c973', { d: 0 }); eyes(b, 0.032, 0.15, 0.265, 0.013); },
  fox(b) { four(b, '#5a3a2c', 0.055, 0.11, 0.13); b.ball(0, 0.19, 0, 0.1, '#e9772f', { sz: 1.8 }).ball(0, 0.32, 0.2, 0.09, '#ef8339').cone(0, 0.26, 0.29, 0.045, 0.1, '#fff4e4', { rx: Math.PI / 2, seg: 5 }); for (const s of [-1, 1]) b.cone(s * 0.055, 0.37, 0.18, 0.035, 0.1, '#c85f22', { seg: 4 }); b.ball(0, 0.25, -0.25, 0.075, '#ef8339', { sz: 1.9, rx: 0.5 }).ball(0, 0.32, -0.37, 0.045, '#fff4e4'); eyes(b, 0.045, 0.34, 0.275); },
  tanuki(b) { four(b, '#4c3a30', 0.07, 0.08, 0.1, 0.035); b.ball(0, 0.2, 0, 0.15, '#9a7654', { sz: 1.2 }).ball(0, 0.17, 0.07, 0.115, '#e9d8b8').ball(0, 0.38, 0.1, 0.11, '#a5815d').ball(0, 0.35, 0.19, 0.045, '#e9d8b8'); for (const s of [-1, 1]) b.ball(s * 0.055, 0.39, 0.17, 0.04, '#4c3a30', { d: 0 }).ball(s * 0.08, 0.48, 0.08, 0.035, '#4c3a30', { d: 0 }); eyes(b, 0.05, 0.4, 0.205, 0.014); b.ball(0, 0.17, -0.2, 0.07, '#7b5b40', { sz: 1.5 }).box(0.03, 0.49, 0.1, 0.09, 0.012, 0.06, '#69a84c', { ry: 0.5 }); },
  penguin(b) { b.ball(0, 0.2, 0, 0.14, '#36465e', { sy: 1.35 }).ball(0, 0.18, 0.04, 0.115, '#ffffff', { sy: 1.25 }).ball(0, 0.41, 0.01, 0.095, '#36465e').ball(0, 0.4, 0.045, 0.07, '#ffffff').cone(0, 0.36, 0.13, 0.025, 0.06, '#ffa832', { rx: Math.PI / 2, seg: 5 }); for (const s of [-1, 1]) b.ball(s * 0.14, 0.21, 0, 0.05, '#36465e', { sy: 2, sx: 0.5, rz: s * 0.25 }).ball(s * 0.06, 0.015, 0.06, 0.04, '#ffa832', { d: 0, sy: 0.5 }); eyes(b, 0.035, 0.43, 0.105, 0.014); },
  bear(b) { four(b, '#eef4f7', 0.09, 0.13, 0.14, 0.05); b.ball(0, 0.24, 0, 0.17, '#f8fbfd', { sz: 1.5 }).ball(0, 0.36, 0.25, 0.12, '#ffffff').ball(0, 0.32, 0.35, 0.055, '#eef4f7').ball(0, 0.345, 0.4, 0.02, '#26302e', { d: 0 }); for (const s of [-1, 1]) b.ball(s * 0.09, 0.47, 0.22, 0.04, '#eef4f7', { d: 0 }); eyes(b, 0.05, 0.39, 0.345); },
  sheep(b) { four(b, '#5d5478', 0.07, 0.1, 0.14); b.ball(0, 0.25, 0, 0.16, '#e6dcff', { sz: 1.3, jit: 0.4 }).ball(0, 0.33, 0.21, 0.075, '#5d5478', { sy: 1.2 }).ball(0, 0.41, 0.18, 0.07, '#f4efff', { jit: 0.4 }); for (const s of [-1, 1]) b.ball(s * 0.09, 0.34, 0.2, 0.03, '#5d5478', { d: 0, sx: 1.6 }).ball(s * 0.035, 0.35, 0.28, 0.014, '#fff1a6', { d: 0, glow: 1 }); },
  whale(b) { b.ball(0, 0, 0, 0.7, '#5167c4', { d: 2, sz: 1.7, sy: 0.8, tone: 0.08 }).ball(0, -0.16, 0.1, 0.6, '#c9d6ff', { d: 2, sz: 1.6, sy: 0.75, tone: 0.05 }).ball(0, 0.12, -1.2, 0.3, '#5167c4', { sz: 1.5, sy: 0.6 }); for (const s of [-1, 1]) b.ball(s * 0.32, 0.25, -1.62, 0.3, '#465ab3', { sy: 0.2, sz: 0.6, ry: s * 0.5 }).ball(s * 0.72, -0.2, 0.25, 0.32, '#465ab3', { sy: 0.2, sz: 0.55, rz: -s * 0.4, ry: s * 0.4 }).ball(s * 0.55, 0.02, 0.72, 0.04, '#26302e'); for (let i = 0; i < 14; i++) { const a = hash(i, 1, 4) * 2 - 1, z = hash(i, 2, 4) * 1.8 - 1; b.gem(a * 0.45, 0.57 * Math.sqrt(Math.max(0, 1 - a * a * 0.4 - z * z * 0.7)), z, 0.045, '#fff1a6', { glow: 1 }); } },
};

const finish = f => { const b = new Build(); f(b); return { solid: b.geo('s'), glow: b.geo('g'), lights: b.lights }; };
const memo = new Map();
const get = (k, f) => { if (!memo.has(k)) memo.set(k, finish(f)); return memo.get(k); };
export const itemModel = id => get('i:' + id, DEF[id]);
export const animalModel = id => get('a:' + id, ANI[id]);
export const edgeModel = id => EDGE[id] && { mode: EDGE[id].mode, ...get('e:' + id, EDGE[id].make) };
export const hasModel = id => !!DEF[id];
export const hasAnimal = id => !!ANI[id];
