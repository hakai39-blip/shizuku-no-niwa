// 水路の発展形。どれも「マスに4つの口があり、口どうしがつながる網」として同じ仕組みで扱う。
//  hue=いろ水路  slide=穴あき水路  deep=二重水路  cube=水の立方体
import { clamp } from '../rng.js';
import { rot } from './pipes.js';
const deg = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1), DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
// 立方体の面: 法線 n・右 u・下 v
export const FACES = [[[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], neg = a => a.map(v => -v);
export const dirs = f => [neg(FACES[f][2]), FACES[f][1], FACES[f][2], neg(FACES[f][1])];
const memo = new Map();
function cubeTable(n) {
  if (memo.has(n)) return memo.get(n); const T = [];
  for (let i = 0; i < 6 * n * n; i++) { const f = Math.floor(i / n / n), x = i % n, y = Math.floor(i / n) % n, [N, U, V] = FACES[f]; T.push(dirs(f).map((D, d) => {
    const X = x + DX[d], Y = y + DY[d]; if (X >= 0 && Y >= 0 && X < n && Y < n) return [f * n * n + Y * n + X, (d + 2) & 3];
    const g = FACES.findIndex(F => dot(F[0], D) === 1), e = 1 - 1 / n, c = k => U[k] * ((x + 0.5) / n * 2 - 1) + V[k] * ((y + 0.5) / n * 2 - 1), P = [0, 1, 2].map(k => D[k] ? 0 : N[k] ? N[k] * e : c(k)); // 辺を越えた先のマスの中心
    const [, U2, V2] = FACES[g]; return [g * n * n + Math.round((dot(P, V2) + 1) / 2 * n - 0.5) * n + Math.round((dot(P, U2) + 1) / 2 * n - 0.5), dirs(g).findIndex(q => dot(q, N) === 1)]; })); }
  memo.set(n, T); return T;
}
export const count = p => p.type === 'cube' ? 6 * p.n * p.n : p.w * p.h * (p.type === 'deep' ? 2 : 1);
export function nb(p, i, d) { // となりのマスと、向かい合う口
  if (p.type === 'cube') return cubeTable(p.n)[i][d]; const b = p.w * p.h, o = Math.floor(i / b) * b, k = i - o, x = k % p.w + DX[d], y = Math.floor(k / p.w) + DY[d];
  return x < 0 || y < 0 || x >= p.w || y >= p.h ? null : [o + y * p.w + x, (d + 2) & 3];
}
const other = (p, i) => p.shaft?.includes(i % (p.w * p.h)) ? (i + p.w * p.h) % (2 * p.w * p.h) : -1;
// 各マスに届いた色(1赤 2青 4黄 の和)
export function flow(p, t) {
  const m = new Array(t.length).fill(0);
  for (const s of p.src) { const seen = new Set([s.i]), q = [s.i]; for (const c of q) { m[c] |= s.c; const go = j => { if (!seen.has(j)) { seen.add(j); q.push(j); } }; for (let d = 0; d < 4; d++) if (t[c] >> d & 1) { const r = nb(p, c, d); if (r && t[r[0]] >> r[1] & 1) go(r[0]); } const o = other(p, c); if (o >= 0) go(o); } }
  return m;
}
export const start = p => ({ t: p.start.slice(), id: p.id.slice() });
export const solved = (p, s, m = flow(p, s.t)) => m.every((v, i) => s.id[i] < 0 || (v && (!p.need[s.id[i]] || p.need[s.id[i]] === v)));
export function slide(p, s, i) { // i のタイルを穴へ。成功なら穴の新しい位置
  const h = s.id.indexOf(-1); if (h < 0 || p.src.some(x => x.i === i)) return false; if (![0, 1, 2, 3].some(d => nb(p, h, d)?.[0] === i)) return false;
  s.t[h] = s.t[i]; s.id[h] = s.id[i]; s.t[i] = 0; s.id[i] = -1; return true;
}
export function pickRules(type, d, rng, opt = {}) {
  const r = { color: type === 'hue' || !!opt.odd || (d >= 24 && rng() < 0.5), axis: type === 'deep' && d >= 9, mix: false }; if (opt.mini) return { color: type === 'hue', axis: false, mix: false, ...opt.force };
  r.mix = r.color && type !== 'slide' && d >= 16 && rng() < 0.7; return r;
}
function size(type, d, mini) {
  if (type === 'hue') return mini ? [4, 4] : [clamp(4 + Math.floor(d / 6), 4, 8), clamp(5 + Math.floor(d / 5), 5, 10)]; if (type === 'slide') return mini ? [3, 3] : [clamp(3 + Math.floor(d / 14), 3, 5), clamp(3 + Math.floor((d + 7) / 12), 3, 6)];
  if (type === 'deep') return mini ? [4, 3] : [clamp(4 + Math.floor(d / 8), 4, 7), clamp(3 + Math.floor(d / 9), 3, 6)]; return mini ? 2 : d < 7 ? 2 : d < 30 ? 3 : 4;
}
export function generate(type, d, rng, opt = {}) {
  const R = opt.rules || pickRules(type, d, rng, opt), z = size(type, d, opt.mini), p = type === 'cube' ? { type, n: z } : { type, w: z[0], h: z[1] }; p.rules = R; const N = count(p), B = p.w * p.h;
  const comps = !R.color ? [[1]] : R.mix ? (type !== 'cube' && d < 28 ? [[1], [1, 2]] : [[1], [2], [1, 2]]) : type === 'hue' && d >= 8 ? [[1], [2], [4]] : [[1], [2]];
  for (let att = 0; att < 4000; att++) {
    const own = new Array(N).fill(-1), sol = new Array(N).fill(0), subs = comps.flatMap((c, k) => c.map(col => ({ k, col }))), cells = rng.shuffle([...Array(type === 'deep' ? B : N).keys()]); p.src = []; let left = N;
    p.shaft = type === 'deep' ? rng.shuffle([...Array(B).keys()]).slice(0, clamp(2 + Math.floor(B / 9), 2, 5) + (R.color ? 1 : 0)) : null;
    const act = subs.map(() => []), claim = (i, a) => { own[i] = a; act[a].push(i); left--; const o = other(p, i); if (o >= 0 && own[o] < 0) { own[o] = a; act[a].push(o); left--; } };
    let hole = -1; if (type === 'slide') { hole = cells.pop(); own[hole] = 99; left--; }
    for (const [a, s] of subs.entries()) { const i = cells.find(c => own[c] < 0); if (i == null) break; claim(i, a); p.src.push({ i, c: s.col }); } if (p.src.length < subs.length) continue;
    while (left) { const live = act.map((l, a) => l.length ? a : -1).filter(a => a >= 0); if (!live.length) break; const a = rng.pick(live), l = act[a], ai = rng() < 0.55 ? l.length - 1 : rng.int(l.length), c = l[ai], o = []; if (deg(sol[c]) < 3) for (let k = 0; k < 4; k++) { const r = nb(p, c, k); if (r && own[r[0]] < 0) o.push([k, ...r]); } if (!o.length) { l.splice(ai, 1); continue; } const [k, j, b] = rng.pick(o); sol[c] |= 1 << k; sol[j] |= 1 << b; claim(j, a); }
    if (left) continue;
    let ok = true; for (let a = 1; a < subs.length && ok; a++) if (subs[a].k === subs[a - 1].k) { const e = []; for (let i = 0; i < N; i++) if (own[i] === a) for (let k = 0; k < 4; k++) { const r = nb(p, i, k); if (r && own[r[0]] === a - 1 && deg(sol[i]) < 4 && deg(sol[r[0]]) < 4) e.push([i, k, ...r]); } if (!e.length) ok = false; else { const [i, k, j, b] = rng.pick(e); sol[i] |= 1 << k; sol[j] |= 1 << b; } }
    if (!ok || sol.some((m, i) => !m && i !== hole)) continue;
    p.sol = sol; const m = flow(p, sol); p.need = sol.map((x, i) => R.color && deg(x) === 1 && !p.src.some(s => s.i === i) ? m[i] : 0); if (R.color && comps.some((c, k) => !p.need.some((v, i) => v && subs[own[i]].k === k))) continue;
    p.id = sol.map((_, i) => i === hole ? -1 : i); p.twin = null;
    if (R.axis) { p.twin = new Array(N).fill(0); rng.shuffle([...Array(B).keys()]).slice(0, clamp(2 + Math.floor(d / 7), 2, 7)).forEach((c, k) => { p.twin[c] = p.twin[c + B] = k + 1; }); }
    if (!solved(p, { t: sol, id: p.id })) continue;
    const s = { t: null, id: p.id.slice() }, pr = {}; s.t = sol.map((x, i) => { const t = p.twin?.[i]; return rot(x, opt.mini && type === 'slide' ? 0 : t ? (pr[t] ??= rng.int(4)) : rng.int(4)); });
    if (type === 'slide') { p.seq = []; let last = -1; const k = opt.mini ? 2 : 6 + Math.round(d * 2.2); for (let q = 0; q < k; q++) { const h = s.id.indexOf(-1), o = [0, 1, 2, 3].map(x => nb(p, h, x)?.[0]).filter(x => x != null && x !== last && !p.src.some(y => y.i === x)); if (!o.length) break; const i = rng.pick(o); slide(p, s, i); last = h; p.seq.unshift(h); } if (p.seq.length < 2 || s.id.every((v, i) => v === p.id[i])) continue; }
    p.goal = p.id; p.id = s.id; p.start = s.t; if (solved(p, start(p))) continue; return p;
  }
  return generate(type, Math.max(0, d - 4), rng, { ...opt, rules: R });
}
export const make = type => ({ generate: (d, rng, opt) => generate(type, d, rng, opt), pickRules: (d, rng, opt) => pickRules(type, d, rng, opt) });
