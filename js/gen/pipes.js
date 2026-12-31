// 水路: 全マスをつなぐ木を作り、タイルを回してばらす。
import { clamp } from '../rng.js';
// 方向ビット 上1 右2 下4 左8
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const rot = (m, k) => { for (let i = 0; i < (k & 3); i++) m = ((m << 1) | (m >> 3)) & 15; return m; };
const deg = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);

export function neighbor(p, i, d) {
  let x = i % p.w + DX[d], y = Math.floor(i / p.w) + DY[d];
  if (p.wrap) { x = (x + p.w) % p.w; y = (y + p.h) % p.h; }
  else if (x < 0 || y < 0 || x >= p.w || y >= p.h) return -1;
  return y * p.w + x;
}

export function params(d) {
  return {
    w: clamp(4 + Math.floor(d / 4), 4, 8),
    h: clamp(5 + Math.floor((d + 1) / 3), 5, 11),
    corridor: clamp(0.3 + d * 0.025, 0.3, 0.85), // 高いほど一本道が長く、行き止まりの手がかりが減る
    twinChance: d < 7 ? 0 : 0.5,
    wrapChance: d < 14 ? 0 : clamp((d - 12) * 0.06, 0, 0.6),
  };
}

export const pickRules = (d, rng) => { const q = params(d); return { wrap: rng() < q.wrapChance, twin: rng() < q.twinChance }; };
export function generate(d, rng) {
  const q = params(d), R = pickRules(d, rng);
  const p = { w: q.w, h: q.h, wrap: R.wrap };
  const n = p.w * p.h;
  let sol;
  for (let attempt = 0; attempt < 60; attempt++) {
    const maxDeg = attempt < 50 ? 3 : 4;
    sol = new Array(n).fill(0);
    const src = Math.floor(p.h / 2) * p.w + Math.floor(p.w / 2);
    p.src = src;
    const active = [src], seen = new Set([src]);
    while (active.length) {
      const ai = rng() < q.corridor ? active.length - 1 : rng.int(active.length);
      const c = active[ai];
      const opts = [];
      if (deg(sol[c]) < maxDeg) for (let k = 0; k < 4; k++) {
        const nb = neighbor(p, c, k);
        if (nb >= 0 && !seen.has(nb)) opts.push([k, nb]);
      }
      if (!opts.length) { active.splice(ai, 1); continue; }
      const [k, nb] = rng.pick(opts);
      sol[c] |= 1 << k; sol[nb] |= 1 << ((k + 2) & 3);
      seen.add(nb); active.push(nb);
    }
    if (seen.size === n) break;
  }
  p.sol = sol;
  if (R.twin) { // 2枚1組で同時に回るタイル
    p.twin = new Array(n).fill(0); const c = rng.shuffle([...Array(n).keys()].filter(i => i !== p.src)), k = clamp(2 + Math.floor(d / 5), 2, 8);
    for (let i = 0; i < k; i++) { p.twin[c[i * 2]] = p.twin[c[i * 2 + 1]] = i + 1; }
  }
  do { const pr = {}; p.start = sol.map((m, i) => { const t = p.twin?.[i]; return rot(m, t ? (pr[t] ??= rng.int(4)) : rng.int(4)); }); } while (isSolved(p, p.start));
  return p;
}

export function reach(p, tiles) {
  const seen = new Uint8Array(tiles.length), order = [];
  const st = [p.src]; seen[p.src] = 1;
  for (let qi = 0; qi < st.length; qi++) {
    const c = st[qi]; order.push(c);
    for (let k = 0; k < 4; k++) if (tiles[c] >> k & 1) {
      const nb = neighbor(p, c, k);
      if (nb >= 0 && !seen[nb] && (tiles[nb] >> ((k + 2) & 3) & 1)) { seen[nb] = 1; st.push(nb); }
    }
  }
  return { seen, order };
}
export const isSolved = (p, tiles) => reach(p, tiles).order.length === tiles.length;
