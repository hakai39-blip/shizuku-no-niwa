// ほたる花壇: 花壇 × ほたるさがし。色の一部が消え、かわりに「まわり8マスの花の数」が手がかりになる。
import { clamp, timer } from '../rng.js';
import { candidate } from './queens.js';
export const sizeFor = d => clamp(5 + Math.floor((d + 2) / 8), 5, 9);
const memo = new Map();
export function placements(n) { if (!memo.has(n)) { const o = [], a = []; const go = (r, u) => { if (r === n) { o.push(a.slice()); return; } for (let c = 0; c < n; c++) if (!(u >> c & 1) && !(r && Math.abs(a[r - 1] - c) < 2)) { a[r] = c; go(r + 1, u | 1 << c); } }; go(0, 0); memo.set(n, o); } return memo.get(n); }
export const around = (n, i, a) => { const x = i % n, y = Math.floor(i / n); let c = 0; for (let r = Math.max(0, y - 1); r <= Math.min(n - 1, y + 1); r++) if (Math.abs(a[r] - x) <= 1) c++; return c; };
const okReg = (n, reg, g, a) => a.filter((c, r) => reg[r * n + c] === g).length === 1, okClue = (n, i, v, a) => a[Math.floor(i / n)] !== i % n && around(n, i, a) === v;
export function answers(p) { let L = placements(p.n); for (const g of new Set(p.reg)) if (g >= 0) L = L.filter(a => okReg(p.n, p.reg, g, a)); p.clue.forEach((v, i) => { if (v != null) L = L.filter(a => okClue(p.n, i, v, a)); }); return L; }
export function generate(d, rng, opt = {}) {
  const n = opt.mini ? 5 : opt.odd ? 9 : sizeFor(d), late = timer(); let c = null; for (let t = 0; t < 300 && !c; t++) c = candidate(n, rng);
  const { sol, reg } = c, P = placements(n), out = reg.slice(), hide = opt.mini ? 2 : clamp(Math.round(n * (0.4 + d * 0.012)), 2, n - 1);
  const gone = new Set(rng.shuffle([...Array(n).keys()]).slice(0, hide)); for (let i = 0; i < n * n; i++) if (gone.has(out[i])) out[i] = -1;
  let L = P; for (let g = 0; g < n; g++) if (!gone.has(g)) L = L.filter(a => okReg(n, out, g, a));
  const free = rng.shuffle([...Array(n * n).keys()].filter(i => sol[Math.floor(i / n)] !== i % n)), clue = new Array(n * n).fill(null), base = L;
  for (const i of free) { if (L.length === 1) break; const v = around(n, i, sol), M = L.filter(a => okClue(n, i, v, a)); if (M.length < L.length) { clue[i] = v; L = M; } }
  if (!opt.mini) for (const i of rng.shuffle([...Array(n * n).keys()].filter(i => clue[i] != null))) { if (late(1200)) break; const v = clue[i]; clue[i] = null; let k = 0; const cs = clue.flatMap((x, j) => x == null ? [] : [[j, x]]); for (const a of base) if (cs.every(([j, x]) => okClue(n, j, x, a)) && ++k > 1) break; if (k > 1) clue[i] = v; }
  return { n, sol, reg: out, clue };
}
