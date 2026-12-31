// あかり絵: お絵かきロジック。1列ずつの推理だけで必ず解ける問題に限定。
import { clamp } from '../rng.js';
export const sizeFor = d => clamp(5 + Math.floor(d / 3), 5, 10);

export const clueOf = line => {
  const o = []; let c = 0;
  for (const v of line) if (v) c++; else if (c) { o.push(c); c = 0; }
  if (c) o.push(c);
  return o.length ? o : [0];
};
const cache = new Map(), all = {};
export const pickRules = (d, rng) => ({ hide: rng() < (d < 8 ? 0 : 0.55) });
function masksFor(n, clue) {
  if (!clue) return (all[n] ||= [...Array(1 << n).keys()]); // かくれた数字
  if (!cache.has(n)) {
    const m = new Map();
    for (let b = 0; b < 1 << n; b++) {
      const k = clueOf(Array.from({ length: n }, (_, i) => b >> i & 1)).join();
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(b);
    }
    cache.set(n, m);
  }
  return cache.get(n).get(clue.join()) || [];
}

// 列ごとの確定を繰り返す。effort = 手間の大きさ。解けなければ null
export function solve(n, rows, cols) {
  const on = new Int32Array(2 * n), off = new Int32Array(2 * n); // 0..n-1 行, n.. 列
  const full = (1 << n) - 1; let effort = 0, known = 0;
  for (let pass = 1; ; pass++) {
    let gained = 0;
    for (let l = 0; l < 2 * n; l++) {
      let and = full, or = 0, cnt = 0;
      for (const m of masksFor(n, l < n ? rows[l] : cols[l - n])) if ((m & on[l]) === on[l] && !(m & off[l])) { and &= m; or |= m; cnt++; }
      if (!cnt) return null;
      const newOn = and & ~on[l], newOff = full & ~or & ~off[l];
      for (let i = 0; i < n; i++) {
        const o = l < n ? n + i : i, bit = 1 << (l < n ? l : l - n);
        if (newOn >> i & 1) { on[l] |= 1 << i; on[o] |= bit; gained++; }
        else if (newOff >> i & 1) { off[l] |= 1 << i; off[o] |= bit; gained++; }
      }
    }
    known += gained; effort += gained * pass;
    if (known === n * n) return { effort: effort / (n * n), on };
    if (!gained) return null;
  }
}

function picture(n, rng, density) {
  // 左右対称をベースに、かたまりのある絵を作る
  const sym = rng() < 0.55, g = Array.from({ length: n * n }, () => rng() < density ? 1 : 0);
  const s = g.map((v, i) => {
    const x = i % n, y = Math.floor(i / n); let c = 0, t = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
      const w = dx || dy ? 1 : 3; c += g[Y * n + X] * w; t += w;
    }
    return c / t > density - 0.02 ? 1 : 0;
  });
  if (sym) for (let y = 0; y < n; y++) for (let x = 0; x < n >> 1; x++) s[y * n + n - 1 - x] = s[y * n + x];
  for (let k = 0; k < n * 0.5; k++) s[rng.int(n * n)] ^= 1;
  return s;
}

export function generate(d, rng, opt = {}) {
  const rules = opt.rules || pickRules(d, rng);
  const n = sizeFor(d), pool = [], want = d >= 15 ? 14 : 7;
  const density = clamp(0.62 - d * 0.006, 0.47, 0.62);
  for (let t = 0; t < 900 && pool.length < want; t++) {
    const sol = picture(n, rng, density);
    const rows = [], cols = [];
    for (let i = 0; i < n; i++) { rows.push(clueOf(sol.slice(i * n, i * n + n))); cols.push(clueOf(sol.filter((_, j) => j % n === i))); }
    if (rows.filter(r => r[0] === 0).length + cols.filter(r => r[0] === 0).length > 1) continue;
    const s = solve(n, rows, cols);
    if (s) pool.push({ n, sol, rows, cols, effort: s.effort });
  }
  if (!pool.length) return generate(Math.max(0, d - 3), rng, { rules });
  pool.sort((a, b) => a.effort - b.effort);
  const f = d >= 15 ? clamp((d - 15) / 12, 0, 1) : (d % 3) / 3;
  const p = pool[Math.round(f * (pool.length - 1))];
  if (rules.hide) { let left = Math.round(n * clamp(0.3 + d * 0.015, 0.3, 0.8)); for (const l of rng.shuffle([...Array(2 * n).keys()])) { if (!left) break; const A = l < n ? p.rows : p.cols, i = l % n, o = A[i]; A[i] = null; if (solve(n, p.rows, p.cols)) left--; else A[i] = o; } p.hide = true; }
  return p;
}
